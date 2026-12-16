import { execFile } from 'node:child_process';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import type { CommsMessage, CommsPriority } from '@virtual-office/shared-types';

export interface RawOutlookEmail {
  entryId: string;
  folderName: string;
  subject: string;
  senderName: string;
  senderEmail: string;
  to?: string;
  cc?: string;
  attachmentNames?: string[];
  receivedAt: string;
  unread: boolean;
  body: string;
}

export interface ClassifiedNotification {
  platform: 'jira' | 'bitbucket' | 'outlook';
  priority: CommsPriority;
  issueKeys: string[];
  prNumbers: number[];
  linkUrl: string | null;
  summaryBody: string;
  fullBody: string;
}

export interface OutlookSyncResult {
  ok: boolean;
  scannedFolders: string[];
  scannedCount: number;
  totalMatched: number;
  jiraCount: number;
  bitbucketCount: number;
  generalCount: number;
  syncedMessages: CommsMessage[];
  error: string | null;
}

export function classifyOutlookNotification(
  email: RawOutlookEmail,
  filterTerms: string[] = [
    'jira.schwarz',
    'bitbucket.mgm-tp.com',
    'jira',
    'bitbucket',
  ],
  options?: { includeGeneral?: boolean },
): ClassifiedNotification | null {
  const includeGeneral = options?.includeGeneral ?? true;
  const haystack =
    `${email.subject}\n${email.senderName}\n${email.senderEmail}\n${email.body}`.toLowerCase();
  const normalizedTerms = filterTerms
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const matchesTerm =
    normalizedTerms.length === 0 ||
    normalizedTerms.some((term) => haystack.includes(term));

  const isBitbucket =
    haystack.includes('bitbucket') ||
    haystack.includes('bitbucket.mgm-tp.com') ||
    /pull[- ]?request/i.test(email.subject);
  const isJira =
    haystack.includes('jira') || haystack.includes('jira.schwarz');

  if (!includeGeneral && !matchesTerm && !isBitbucket && !isJira) {
    return null;
  }
  if (!includeGeneral && !isBitbucket && !isJira) {
    return null;
  }

  const platform: 'jira' | 'bitbucket' | 'outlook' = isBitbucket
    ? 'bitbucket'
    : isJira
      ? 'jira'
      : 'outlook';

  // Extract Jira issue keys (e.g. PROJ-1234)
  const issueKeysSet = new Set<string>();
  const keyRe = /\b([A-Z][A-Z0-9_]{1,9}-\d+)\b/g;
  const keySource = `${email.subject}\n${email.body}`;
  for (const m of keySource.matchAll(keyRe)) {
    if (m[1]) {
      issueKeysSet.add(m[1]);
    }
  }
  const issueKeys = Array.from(issueKeysSet).slice(0, 6);

  // Extract PR numbers
  const prSet = new Set<number>();
  const prRe = /(?:PR|Pull Request)\s*#?(\d+)|pull-requests\/(\d+)/gi;
  for (const m of keySource.matchAll(prRe)) {
    const num = Number(m[1] ?? m[2]);
    if (Number.isFinite(num) && num > 0) {
      prSet.add(num);
    }
  }
  const prNumbers = Array.from(prSet).slice(0, 4);

  // Extract first matching Jira/Bitbucket link
  const urls = keySource.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
  const linkUrl =
    urls.find((u) => /jira|bitbucket/i.test(u)) ?? urls[0] ?? null;

  // Derive priority
  let priority: CommsPriority = 'normal';
  if (platform === 'outlook') {
    if (
      /\burgent\b|asap|action required|blocker|critical|deadline today|\beod\b/i.test(
        haystack,
      )
    ) {
      priority = 'urgent';
    } else if (
      /please review|please approve|mentioned you|follow[- ]?up|reminder|meeting|invite|question/i.test(
        haystack,
      )
    ) {
      priority = 'high';
    }
  } else if (
    /urgent|blocker|declined|failed|build broken|critical/i.test(haystack)
  ) {
    priority = 'urgent';
  } else if (
    /mentioned you|requested your review|assigned|approval|changes requested|commented/i.test(
      haystack,
    )
  ) {
    priority = 'high';
  }

  const fullBody = email.body
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 8000);

  const compactSnippet = fullBody
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);

  const summaryBody = compactSnippet
    ? `${email.subject} — ${compactSnippet}`
    : email.subject;

  return {
    platform,
    priority,
    issueKeys,
    prNumbers,
    linkUrl,
    summaryBody,
    fullBody,
  };
}

export async function readLocalOutlookNotifications(options?: {
  maxScan?: number;
  includeAllEmails?: boolean;
}): Promise<{
  ok: boolean;
  scannedFolders: string[];
  scannedCount: number;
  emails: RawOutlookEmail[];
  error: string | null;
}> {
  if (process.platform !== 'win32') {
    return {
      ok: false,
      scannedFolders: [],
      scannedCount: 0,
      emails: [],
      error: 'Local Classic Outlook COM sync is only supported on Windows.',
    };
  }

  const maxScan = Math.min(Math.max(options?.maxScan ?? 80, 10), 200);
  const includeAllEmails = options?.includeAllEmails ?? true;

  const psScript = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
  $outlook = $null
  try {
    $outlook = [Runtime.InteropServices.Marshal]::GetActiveObject('Outlook.Application')
  } catch {
    $outlook = New-Object -ComObject Outlook.Application
  }
  $ns = $outlook.GetNamespace('MAPI')
  $inbox = $ns.GetDefaultFolder(6)
  $folders = @($inbox)
  foreach ($sub in $inbox.Folders) {
    if ($sub.Name -match 'jira|bitbucket|atlassian|git|pr|notif') {
      $folders += $sub
    }
  }
  $emails = @()
  $scannedFolders = @()
  $scannedCount = 0
  $includeAll = ${includeAllEmails ? '$true' : '$false'}
  foreach ($folder in $folders) {
    $folderName = [string]$folder.Name
    $scannedFolders += $folderName
    $items = $folder.Items
    $total = [int]$items.Count
    $startIdx = [Math]::Max(1, $total - ${maxScan} + 1)
    for ($idx = $total; $idx -ge $startIdx; $idx--) {
      $scannedCount++
      try {
        $item = $items.Item($idx)
        if ($item.Class -ne 43) { continue }
        $subj = ''
        try { $subj = [string]$item.Subject } catch {}
        $senderName = ''
        try { $senderName = [string]$item.SenderName } catch {}
        $senderEmail = ''
        try { $senderEmail = [string]$item.SenderEmailAddress } catch {}
        $toField = ''
        try { $toField = [string]$item.To } catch {}
        $ccField = ''
        try { $ccField = [string]$item.CC } catch {}
        $body = ''
        try { $body = [string]$item.Body } catch {}
        if ($body.Length -gt 8000) { $body = $body.Substring(0, 8000) }
        $attNames = @()
        try {
          if ($item.Attachments -and $item.Attachments.Count -gt 0) {
            $attLimit = [Math]::Min(10, $item.Attachments.Count)
            for ($a = 1; $a -le $attLimit; $a++) {
              $attNames += [string]$item.Attachments.Item($a).FileName
            }
          }
        } catch {}
        $joined = ($subj + " " + $senderName + " " + $senderEmail + " " + $body)
        if ($includeAll -or ($joined -match 'jira|bitbucket|pull-requests|pull request')) {
          $emails += [PSCustomObject]@{
            entryId = [string]$item.EntryID
            folderName = $folderName
            subject = $subj
            senderName = $senderName
            senderEmail = $senderEmail
            to = $toField
            cc = $ccField
            attachmentNames = @($attNames)
            receivedAt = ([DateTime]$item.ReceivedTime).ToUniversalTime().ToString('o')
            unread = [bool]$item.UnRead
            body = $body
          }
        }
      } catch {}
    }
  }
  @{
    ok = $true
    scannedFolders = @($scannedFolders)
    scannedCount = $scannedCount
    emails = @($emails)
    error = $null
  } | ConvertTo-Json -Depth 5 -Compress
} catch {
  @{
    ok = $false
    scannedFolders = @()
    scannedCount = 0
    emails = @()
    error = $_.Exception.Message
  } | ConvertTo-Json -Depth 3 -Compress
}
`;

  const encodedCommand = Buffer.from(psScript, 'utf16le').toString('base64');

  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encodedCommand],
      { timeout: 25000, maxBuffer: 24 * 1024 * 1024 },
      (err, stdout) => {
        const trimmed = stdout.trim();
        if (trimmed) {
          try {
            const parsed = JSON.parse(trimmed) as {
              ok?: boolean;
              scannedFolders?: string[] | string;
              scannedCount?: number;
              emails?: RawOutlookEmail[] | RawOutlookEmail;
              error?: string | null;
            };
            const folders = Array.isArray(parsed.scannedFolders)
              ? parsed.scannedFolders
              : parsed.scannedFolders
                ? [parsed.scannedFolders]
                : [];
            const emails = Array.isArray(parsed.emails)
              ? parsed.emails
              : parsed.emails
                ? [parsed.emails]
                : [];
            resolve({
              ok: Boolean(parsed.ok),
              scannedFolders: folders,
              scannedCount: parsed.scannedCount ?? 0,
              emails,
              error: parsed.error ?? null,
            });
            return;
          } catch {
            // fall through to error
          }
        }
        resolve({
          ok: false,
          scannedFolders: [],
          scannedCount: 0,
          emails: [],
          error:
            err?.message ??
            'Failed to read Classic Outlook via PowerShell COM.',
        });
      },
    );
  });
}

export async function syncOutlookNotificationsToDb(
  db: VirtualOfficeDb,
  options?: { maxScan?: number; filterTerms?: string[]; includeAllEmails?: boolean },
): Promise<OutlookSyncResult> {
  const includeAllEmails = options?.includeAllEmails ?? true;
  const readResult = await readLocalOutlookNotifications({
    maxScan: options?.maxScan,
    includeAllEmails,
  });

  if (!readResult.ok) {
    return {
      ok: false,
      scannedFolders: readResult.scannedFolders,
      scannedCount: readResult.scannedCount,
      totalMatched: 0,
      jiraCount: 0,
      bitbucketCount: 0,
      generalCount: 0,
      syncedMessages: [],
      error: readResult.error,
    };
  }

  const syncedMessages: CommsMessage[] = [];
  let jiraCount = 0;
  let bitbucketCount = 0;
  let generalCount = 0;

  for (const email of readResult.emails) {
    const classified = classifyOutlookNotification(email, options?.filterTerms, {
      includeGeneral: includeAllEmails,
    });
    if (!classified) {
      continue;
    }
    if (classified.platform === 'jira') {
      jiraCount += 1;
    } else if (classified.platform === 'bitbucket') {
      bitbucketCount += 1;
    } else {
      generalCount += 1;
    }

    const threadId =
      classified.issueKeys[0] ??
      (classified.prNumbers[0] ? `PR-${classified.prNumbers[0]}` : null) ??
      (email.subject.slice(0, 64) || email.entryId);

    const attachmentNames = Array.isArray(email.attachmentNames)
      ? email.attachmentNames
      : email.attachmentNames
        ? [String(email.attachmentNames)]
        : [];

    const msg = db.inboxMessages.upsert({
      platform: classified.platform,
      externalId: email.entryId || `${classified.platform}-${email.receivedAt}`,
      threadId,
      senderId: email.senderEmail || email.senderName || classified.platform,
      senderName: email.senderName || classified.platform.toUpperCase(),
      direction: 'inbound',
      contentType: 'text',
      body: classified.summaryBody,
      triageStatus: email.unread ? 'unread' : 'triaged',
      priority: classified.priority,
      raw: {
        source: 'outlook-com',
        folderName: email.folderName,
        subject: email.subject,
        senderEmail: email.senderEmail,
        to: email.to ?? '',
        cc: email.cc ?? '',
        attachmentNames,
        fullBody: classified.fullBody,
        issueKeys: classified.issueKeys,
        prNumbers: classified.prNumbers,
        linkUrl: classified.linkUrl,
      },
      receivedAt: email.receivedAt,
    });
    syncedMessages.push(msg);
  }

  db.telemetry.record({
    serviceName: 'comms-bridge',
    eventType: 'comms.outlook_sync',
    payload: {
      scannedFolders: readResult.scannedFolders,
      scannedCount: readResult.scannedCount,
      totalMatched: syncedMessages.length,
      jiraCount,
      bitbucketCount,
      generalCount,
    },
  });

  return {
    ok: true,
    scannedFolders: readResult.scannedFolders,
    scannedCount: readResult.scannedCount,
    totalMatched: syncedMessages.length,
    jiraCount,
    bitbucketCount,
    generalCount,
    syncedMessages,
    error: null,
  };
}

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import type {
  SourceItem,
  SourcePriority,
  SourceSyncRun,
  SourceType,
} from '@virtual-office/shared-types';
import { readEnvState, verifyTelegramToken } from './env-store.js';
import {
  chatWithOmniRoute,
  resolveOmniRouteConfig,
  testOmniRouteConnection,
} from './omniroute.js';
import { syncOutlookNotificationsToDb } from './outlook-sync.js';

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|li|tr|h[1-6]|br)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function mapJiraPriority(name?: string): SourcePriority {
  const lower = (name ?? '').toLowerCase();
  if (/highest|blocker|critical|p0|urgent/.test(lower)) return 'urgent';
  if (/high|major|p1/.test(lower)) return 'high';
  if (/low|minor|trivial|p3|p4/.test(lower)) return 'low';
  return 'normal';
}

function execFileAsync(
  file: string,
  args: string[],
  cwd: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { cwd, timeout: 6000, shell: false },
      (err, stdout) => {
        if (err) reject(err);
        else resolve(stdout.trim());
      },
    );
  });
}

async function gatherJira(
  db: VirtualOfficeDb,
  env: Record<string, string>,
): Promise<SourceSyncRun> {
  const baseUrl = normalizeBaseUrl(env['JIRA_URL'] ?? '');
  const pat = (env['JIRA_PERSONAL_TOKEN'] ?? '').trim();
  const username = (env['JIRA_USERNAME'] ?? '').trim();
  const apiToken = (env['JIRA_API_TOKEN'] ?? '').trim();

  if (!baseUrl || (!pat && !(username && apiToken))) {
    return db.sourceItems.recordSyncRun({
      sourceType: 'jira',
      ok: false,
      itemCount: 0,
      accountLabel: null,
      sourceBaseUrl: baseUrl || null,
      lastError: 'Jira URL or PAT/API token not configured in .env.',
    });
  }

  const isCloud = /atlassian\.net/i.test(baseUrl) && !pat;
  const apiPrefix = isCloud ? '/rest/api/3' : '/rest/api/2';
  const authHeader = pat
    ? `Bearer ${pat}`
    : `Basic ${Buffer.from(`${username}:${apiToken}`).toString('base64')}`;

  try {
    const meRes = await fetch(`${baseUrl}${apiPrefix}/myself`, {
      headers: { Authorization: authHeader, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!meRes.ok) {
      return db.sourceItems.recordSyncRun({
        sourceType: 'jira',
        ok: false,
        itemCount: 0,
        accountLabel: null,
        sourceBaseUrl: baseUrl,
        lastError: `Jira /myself HTTP ${meRes.status}`,
      });
    }
    const meJson = (await meRes.json()) as {
      displayName?: string;
      name?: string;
      emailAddress?: string;
    };
    const accountLabel =
      meJson.displayName ?? meJson.name ?? meJson.emailAddress ?? 'Connected';

    const jql = encodeURIComponent(
      'assignee = currentUser() OR reporter = currentUser() OR watcher = currentUser() ORDER BY updated DESC',
    );
    const fields =
      'summary,status,priority,issuetype,project,assignee,reporter,updated,created,labels,description,comment';
    const searchRes = await fetch(
      `${baseUrl}${apiPrefix}/search?jql=${jql}&maxResults=50&fields=${fields}`,
      {
        headers: { Authorization: authHeader, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!searchRes.ok) {
      return db.sourceItems.recordSyncRun({
        sourceType: 'jira',
        ok: false,
        itemCount: 0,
        accountLabel,
        sourceBaseUrl: baseUrl,
        lastError: `Jira search HTTP ${searchRes.status}`,
      });
    }

    const searchJson = (await searchRes.json()) as {
      issues?: Array<{
        key: string;
        fields?: {
          summary?: string;
          status?: { name?: string };
          priority?: { name?: string };
          issuetype?: { name?: string };
          project?: { key?: string; name?: string };
          assignee?: { displayName?: string };
          reporter?: { displayName?: string };
          updated?: string;
          labels?: string[];
          description?: unknown;
          comment?: {
            comments?: Array<{
              author?: { displayName?: string };
              body?: unknown;
              updated?: string;
            }>;
          };
        };
      }>;
    };

    const issues = searchJson.issues ?? [];
    for (const issue of issues) {
      const f = issue.fields ?? {};
      const desc =
        typeof f.description === 'string'
          ? f.description
          : f.description
            ? JSON.stringify(f.description)
            : '';
      const comments = (f.comment?.comments ?? [])
        .slice(-5)
        .map((c) => {
          const bodyStr =
            typeof c.body === 'string' ? c.body : JSON.stringify(c.body ?? '');
          const when = c.updated
            ? new Date(c.updated).toLocaleDateString()
            : '';
          return `### ${c.author?.displayName ?? 'User'}${when ? ` · ${when}` : ''}\n${bodyStr.trim()}`;
        })
        .join('\n\n');

      const contentParts = [
        desc.trim(),
        comments ? `---\n## Recent Comments\n\n${comments}` : '',
      ].filter(Boolean);

      const cleanSummarySnippet = desc
        .replace(/h[1-6]\.\s*/gi, '')
        .replace(/\{\*?\}|\{_\}|\{\{|\}\}/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      const summaryLine = `${f.issuetype?.name ?? 'Issue'} · ${f.status?.name ?? 'Unknown'}${cleanSummarySnippet ? ` — ${cleanSummarySnippet}` : ''}`;

      db.sourceItems.upsert({
        sourceType: 'jira',
        itemKind: (f.issuetype?.name ?? 'issue').toLowerCase(),
        externalId: issue.key,
        title: f.summary ?? issue.key,
        subtitle: `${issue.key} · ${f.issuetype?.name ?? 'Issue'} · ${f.priority?.name ?? 'Normal'}`,
        status: f.status?.name ?? 'Open',
        priority: mapJiraPriority(f.priority?.name),
        author: f.reporter?.displayName ?? '',
        assignee: f.assignee?.displayName ?? '',
        projectOrSpace: f.project?.key ?? f.project?.name ?? '',
        sourceUrl: `${baseUrl}/browse/${issue.key}`,
        summary: summaryLine,
        contentText: contentParts.join('\n\n').slice(0, 10000),
        tags: f.labels ?? [],
        metadata: {
          issueKey: issue.key,
          issueType: f.issuetype?.name ?? null,
          priorityName: f.priority?.name ?? null,
          projectKey: f.project?.key ?? null,
          projectName: f.project?.name ?? null,
        },
        sourceUpdatedAt: f.updated ?? undefined,
      });
    }

    return db.sourceItems.recordSyncRun({
      sourceType: 'jira',
      ok: true,
      itemCount: issues.length,
      accountLabel,
      sourceBaseUrl: baseUrl,
      lastError: null,
    });
  } catch (err) {
    return db.sourceItems.recordSyncRun({
      sourceType: 'jira',
      ok: false,
      itemCount: 0,
      accountLabel: null,
      sourceBaseUrl: baseUrl,
      lastError: err instanceof Error ? err.message : String(err),
    });
  }
}

async function gatherConfluence(
  db: VirtualOfficeDb,
  env: Record<string, string>,
): Promise<SourceSyncRun> {
  const baseUrl = normalizeBaseUrl(env['CONFLUENCE_URL'] ?? '');
  const pat = (env['CONFLUENCE_PERSONAL_TOKEN'] ?? '').trim();
  const username = (env['CONFLUENCE_USERNAME'] ?? '').trim();
  const apiToken = (env['CONFLUENCE_API_TOKEN'] ?? '').trim();

  if (!baseUrl || (!pat && !(username && apiToken))) {
    return db.sourceItems.recordSyncRun({
      sourceType: 'confluence',
      ok: false,
      itemCount: 0,
      accountLabel: null,
      sourceBaseUrl: baseUrl || null,
      lastError: 'Confluence URL or token not configured in .env.',
    });
  }

  const authHeader = pat
    ? `Bearer ${pat}`
    : `Basic ${Buffer.from(`${username}:${apiToken}`).toString('base64')}`;

  try {
    const endpoints = [
      `${baseUrl}/rest/api/content?limit=25&expand=space,version,body.view`,
      `${baseUrl}/wiki/rest/api/content?limit=25&expand=space,version,body.view`,
    ];
    let res: Response | null = null;
    for (const ep of endpoints) {
      const attempt = await fetch(ep, {
        headers: { Authorization: authHeader, Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      });
      if (attempt.ok) {
        res = attempt;
        break;
      }
      res = attempt;
    }

    if (!res || !res.ok) {
      const hint =
        res?.status === 404 && /jira/i.test(baseUrl)
          ? `Confluence REST API returned 404 on ${baseUrl} (CONFLUENCE_URL currently points to the Jira host).`
          : `Confluence API HTTP ${res?.status ?? 'error'}`;
      return db.sourceItems.recordSyncRun({
        sourceType: 'confluence',
        ok: false,
        itemCount: 0,
        accountLabel: null,
        sourceBaseUrl: baseUrl,
        lastError: hint,
      });
    }

    const payload = (await res.json()) as {
      results?: Array<{
        id: string;
        type?: string;
        title?: string;
        space?: { key?: string; name?: string };
        version?: { when?: string; by?: { displayName?: string } };
        body?: { view?: { value?: string } };
        _links?: { webui?: string };
      }>;
    };

    const pages = payload.results ?? [];
    for (const page of pages) {
      const text = stripHtmlToText(page.body?.view?.value ?? '');
      const webui = page._links?.webui ?? '';
      const sourceUrl = webui ? `${baseUrl}${webui}` : baseUrl;
      db.sourceItems.upsert({
        sourceType: 'confluence',
        itemKind: page.type ?? 'page',
        externalId: `conf-${page.id}`,
        title: page.title ?? page.id,
        subtitle: `${page.space?.key ?? 'Space'} · Confluence ${page.type ?? 'page'}`,
        status: 'published',
        priority: 'normal',
        author: page.version?.by?.displayName ?? '',
        assignee: '',
        projectOrSpace: page.space?.key ?? page.space?.name ?? '',
        sourceUrl,
        summary: text.slice(0, 220) || page.title || '',
        contentText: text.slice(0, 10000),
        tags: page.space?.key ? [page.space.key] : [],
        metadata: {
          pageId: page.id,
          spaceKey: page.space?.key ?? null,
          spaceName: page.space?.name ?? null,
        },
        sourceUpdatedAt: page.version?.when ?? undefined,
      });
    }

    return db.sourceItems.recordSyncRun({
      sourceType: 'confluence',
      ok: true,
      itemCount: pages.length,
      accountLabel: 'Connected',
      sourceBaseUrl: baseUrl,
      lastError: null,
    });
  } catch (err) {
    return db.sourceItems.recordSyncRun({
      sourceType: 'confluence',
      ok: false,
      itemCount: 0,
      accountLabel: null,
      sourceBaseUrl: baseUrl,
      lastError: err instanceof Error ? err.message : String(err),
    });
  }
}

async function gatherBitbucket(
  db: VirtualOfficeDb,
  env: Record<string, string>,
): Promise<SourceSyncRun> {
  const baseUrl = normalizeBaseUrl(
    env['BITBUCKET_URL'] || 'https://bitbucket.org',
  );
  const token = (env['BITBUCKET_ACCESS_TOKEN'] ?? '').trim();
  const username = (env['BITBUCKET_USERNAME'] ?? '').trim();
  const appPassword = (env['BITBUCKET_APP_PASSWORD'] ?? '').trim();
  const isServer = !/bitbucket\.org$/i.test(new URL(baseUrl).hostname);

  let apiCount = 0;
  let accountLabel: string | null = null;
  let apiError: string | null = null;

  if (token || (username && appPassword)) {
    const authHeader = token
      ? `Bearer ${token}`
      : `Basic ${Buffer.from(`${username}:${appPassword}`).toString('base64')}`;
    try {
      if (isServer) {
        const prRes = await fetch(
          `${baseUrl}/rest/api/1.0/dashboard/pull-requests?limit=40&state=ALL`,
          {
            headers: { Authorization: authHeader, Accept: 'application/json' },
            signal: AbortSignal.timeout(10000),
          },
        );
        if (prRes.ok) {
          const data = (await prRes.json()) as {
            values?: Array<{
              id: number;
              title?: string;
              description?: string;
              state?: string;
              updatedDate?: number;
              author?: { user?: { displayName?: string; name?: string } };
              toRef?: {
                repository?: {
                  slug?: string;
                  project?: { key?: string };
                };
              };
              links?: { self?: Array<{ href?: string }> };
            }>;
          };
          for (const pr of data.values ?? []) {
            const proj = pr.toRef?.repository?.project?.key ?? '';
            const repo = pr.toRef?.repository?.slug ?? '';
            const href =
              pr.links?.self?.[0]?.href ??
              (proj && repo
                ? `${baseUrl}/projects/${proj}/repos/${repo}/pull-requests/${pr.id}`
                : baseUrl);
            db.sourceItems.upsert({
              sourceType: 'bitbucket',
              itemKind: 'pull_request',
              externalId: `bb-pr-${proj}-${repo}-${pr.id}`,
              title: `PR #${pr.id}: ${pr.title ?? 'Pull Request'}`,
              subtitle: `${proj}/${repo} · ${pr.state ?? 'OPEN'}`,
              status: (pr.state ?? 'OPEN').toLowerCase(),
              priority: pr.state === 'OPEN' ? 'high' : 'normal',
              author:
                pr.author?.user?.displayName ?? pr.author?.user?.name ?? '',
              assignee: '',
              projectOrSpace: proj && repo ? `${proj}/${repo}` : proj,
              sourceUrl: href,
              summary: (pr.description ?? pr.title ?? '').slice(0, 220),
              contentText: pr.description ?? pr.title ?? '',
              tags: ['pull-request', proj, repo].filter(Boolean),
              metadata: { prId: pr.id, projectKey: proj, repoSlug: repo },
              sourceUpdatedAt: pr.updatedDate
                ? new Date(pr.updatedDate).toISOString()
                : undefined,
            });
            apiCount += 1;
          }
          accountLabel = 'Bitbucket Server';
        } else {
          apiError = `Bitbucket Server HTTP ${prRes.status}`;
        }
      }
    } catch (err) {
      apiError = err instanceof Error ? err.message : String(err);
    }
  } else {
    apiError =
      'No BITBUCKET_ACCESS_TOKEN yet — showing Bitbucket PRs captured from Outlook emails.';
  }

  // Always enrich from Bitbucket PR notifications synced via Outlook
  const bbInbox = db.inboxMessages.list({ platform: 'bitbucket', limit: 60 });
  let emailEnriched = 0;
  for (const msg of bbInbox) {
    const raw = (msg.raw ?? {}) as Record<string, unknown>;
    const subject =
      typeof raw.subject === 'string' && raw.subject.trim()
        ? raw.subject.trim()
        : msg.threadId;
    const linkUrl =
      typeof raw.linkUrl === 'string' && raw.linkUrl ? raw.linkUrl : baseUrl;
    const prNums = Array.isArray(raw.prNumbers)
      ? raw.prNumbers.filter((n): n is number => typeof n === 'number')
      : [];
    const fullBody =
      typeof raw.fullBody === 'string' && raw.fullBody ? raw.fullBody : msg.body;

    db.sourceItems.upsert({
      sourceType: 'bitbucket',
      itemKind: prNums.length > 0 ? 'pull_request' : 'notification',
      externalId: `bb-mail-${msg.externalId}`,
      title: subject,
      subtitle: `${msg.senderName}${prNums[0] ? ` · PR #${prNums[0]}` : ''}`,
      status: msg.triageStatus,
      priority: msg.priority,
      author: msg.senderName,
      assignee: '',
      projectOrSpace: prNums[0] ? `PR #${prNums[0]}` : 'Bitbucket',
      sourceUrl: linkUrl,
      summary: msg.body.slice(0, 240),
      contentText: fullBody,
      tags: ['bitbucket', 'from-outlook', ...prNums.map((n) => `PR-${n}`)],
      metadata: {
        via: 'outlook-notification',
        prNumbers: prNums,
        inboxMessageId: msg.id,
      },
      sourceUpdatedAt: msg.receivedAt,
    });
    emailEnriched += 1;
  }

  const totalCount = apiCount + emailEnriched;
  return db.sourceItems.recordSyncRun({
    sourceType: 'bitbucket',
    ok: apiCount > 0 || emailEnriched > 0,
    itemCount: totalCount,
    accountLabel: accountLabel ?? (emailEnriched > 0 ? 'Via Outlook PRs' : null),
    sourceBaseUrl: baseUrl,
    lastError: apiError,
  });
}

async function gatherOutlook(
  db: VirtualOfficeDb,
  env: Record<string, string>,
): Promise<SourceSyncRun> {
  const webmailUrl = normalizeBaseUrl(
    env['OUTLOOK_WEBMAIL_URL'] || 'https://webmail.mgm-tp.com',
  );
  const enabled = env['OUTLOOK_SYNC_ENABLED'] !== 'false';
  let syncErr: string | null = null;

  if (enabled && process.platform === 'win32') {
    const syncRes = await syncOutlookNotificationsToDb(db, {
      maxScan: 80,
      includeAllEmails: true,
    });
    if (!syncRes.ok) {
      syncErr = syncRes.error;
    }
  }

  const inboxAll = db.inboxMessages.list({ limit: 100 });
  let count = 0;
  for (const msg of inboxAll) {
    const raw = (msg.raw ?? {}) as Record<string, unknown>;
    const subject =
      typeof raw.subject === 'string' && raw.subject.trim()
        ? raw.subject.trim()
        : msg.threadId || msg.body.slice(0, 80);
    const fullBody =
      typeof raw.fullBody === 'string' && raw.fullBody ? raw.fullBody : msg.body;
    const linkUrl =
      typeof raw.linkUrl === 'string' && raw.linkUrl
        ? raw.linkUrl
        : webmailUrl;
    const issueKeys = Array.isArray(raw.issueKeys)
      ? raw.issueKeys.filter((k): k is string => typeof k === 'string')
      : [];
    const folderName =
      typeof raw.folderName === 'string' ? raw.folderName : 'Inbox';

    db.sourceItems.upsert({
      sourceType: 'outlook',
      itemKind: 'email',
      externalId: msg.externalId,
      title: subject,
      subtitle: `${msg.senderName} · ${msg.platform.toUpperCase()} · ${folderName}`,
      status: msg.triageStatus,
      priority: msg.priority,
      author: msg.senderName,
      assignee: typeof raw.to === 'string' ? raw.to : '',
      projectOrSpace: folderName,
      sourceUrl: linkUrl,
      summary: msg.body.slice(0, 240),
      contentText: fullBody,
      tags: [msg.platform, folderName, ...issueKeys],
      metadata: {
        inboxMessageId: msg.id,
        senderEmail: raw.senderEmail ?? '',
        issueKeys,
        webmailUrl,
      },
      sourceUpdatedAt: msg.receivedAt,
    });
    count += 1;
  }

  return db.sourceItems.recordSyncRun({
    sourceType: 'outlook',
    ok: count > 0 || !syncErr,
    itemCount: count,
    accountLabel: 'Classic Outlook + OWA',
    sourceBaseUrl: webmailUrl,
    lastError: syncErr,
  });
}

async function gatherOmniRoute(
  db: VirtualOfficeDb,
  envFilePath: string,
): Promise<SourceSyncRun> {
  const cfg = resolveOmniRouteConfig(envFilePath);
  const status = await testOmniRouteConnection(cfg);

  if (status.ok) {
    const topModels = status.models.slice(0, 40).map((m) => `- ${m.id}`);
    db.sourceItems.upsert({
      sourceType: 'omniroute',
      itemKind: 'ai_gateway',
      externalId: 'omniroute-gateway',
      title: `OmniRoute AI Gateway (${status.models.length} models)`,
      subtitle: `${status.baseUrl} · default: ${status.defaultModel}`,
      status: 'online',
      priority: 'normal',
      author: 'OmniRoute Local',
      assignee: '',
      projectOrSpace: 'AI Gateway',
      sourceUrl: status.dashboardUrl,
      summary: `Connected in ${status.latencyMs ?? 0}ms with ${status.models.length} available models.`,
      contentText: [
        `Base URL: ${status.baseUrl}`,
        `Dashboard: ${status.dashboardUrl}`,
        `Default Model: ${status.defaultModel}`,
        `Latency: ${status.latencyMs ?? 0} ms`,
        '',
        `Sample Models (${status.models.length} total):`,
        ...topModels,
      ].join('\n'),
      tags: ['omniroute', 'llm', status.defaultModel],
      metadata: {
        modelCount: status.models.length,
        latencyMs: status.latencyMs,
        defaultModel: status.defaultModel,
      },
    });
  }

  return db.sourceItems.recordSyncRun({
    sourceType: 'omniroute',
    ok: status.ok,
    itemCount: status.ok ? 1 : 0,
    accountLabel: status.ok ? `${status.models.length} models` : null,
    sourceBaseUrl: status.dashboardUrl,
    lastError: status.error,
  });
}

async function gatherTelegram(
  db: VirtualOfficeDb,
  env: Record<string, string>,
): Promise<SourceSyncRun> {
  const token = (env['TELEGRAM_BOT_TOKEN'] ?? '').trim();
  if (!token) {
    return db.sourceItems.recordSyncRun({
      sourceType: 'telegram',
      ok: false,
      itemCount: 0,
      accountLabel: null,
      sourceBaseUrl: 'https://t.me/BotFather',
      lastError: 'TELEGRAM_BOT_TOKEN not configured.',
    });
  }

  const tg = await verifyTelegramToken(token);
  const botUrl = tg.botUsername
    ? `https://t.me/${tg.botUsername}`
    : 'https://t.me/BotFather';
  if (tg.ok) {
    const adminChat = env['TELEGRAM_ADMIN_CHAT_ID']?.trim() || 'Not set yet';
    db.sourceItems.upsert({
      sourceType: 'telegram',
      itemKind: 'bot',
      externalId: `tg-bot-${tg.botUsername ?? 'configured'}`,
      title: `Telegram Bot @${tg.botUsername ?? tg.botName ?? 'bot'}`,
      subtitle: `Admin Chat ID: ${adminChat}`,
      status: env['TELEGRAM_ADMIN_CHAT_ID']?.trim() ? 'ready' : 'needs_chat_id',
      priority: env['TELEGRAM_ADMIN_CHAT_ID']?.trim() ? 'normal' : 'high',
      author: tg.botName ?? 'Telegram Bot',
      assignee: '',
      projectOrSpace: 'Telegram HITL',
      sourceUrl: botUrl,
      summary: `Bot @${tg.botUsername} verified. Admin Chat ID: ${adminChat}.`,
      contentText: [
        `Bot Username: @${tg.botUsername ?? 'unknown'}`,
        `Bot Name: ${tg.botName ?? 'unknown'}`,
        `Admin Chat ID: ${adminChat}`,
        `Detected Recent Chats: ${tg.detectedChats.length}`,
        ...tg.detectedChats.map((c) => `- ${c.name} (${c.chatId})`),
      ].join('\n'),
      tags: ['telegram', 'hitl', tg.botUsername ?? 'bot'],
      metadata: {
        botUsername: tg.botUsername,
        adminChatConfigured: Boolean(env['TELEGRAM_ADMIN_CHAT_ID']?.trim()),
        detectedChatCount: tg.detectedChats.length,
      },
    });
  }

  return db.sourceItems.recordSyncRun({
    sourceType: 'telegram',
    ok: tg.ok,
    itemCount: tg.ok ? 1 : 0,
    accountLabel: tg.botUsername ? `@${tg.botUsername}` : null,
    sourceBaseUrl: botUrl,
    lastError: tg.error,
  });
}

async function gatherWorkspace(
  db: VirtualOfficeDb,
  workspaceRoot: string,
): Promise<SourceSyncRun> {
  try {
    let branch = 'main';
    let remoteUrl = '';
    let commitsText = '';
    try {
      branch = await execFileAsync('git', ['branch', '--show-current'], workspaceRoot);
    } catch {}
    try {
      remoteUrl = await execFileAsync('git', ['remote', 'get-url', 'origin'], workspaceRoot);
    } catch {}
    try {
      commitsText = await execFileAsync(
        'git',
        ['log', '-n', '10', '--pretty=format:%h | %ad | %an | %s', '--date=short'],
        workspaceRoot,
      );
    } catch {}

    let mcpServers: string[] = [];
    const mcpPath = path.join(workspaceRoot, 'mcp.json');
    if (fs.existsSync(mcpPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(mcpPath, 'utf8')) as {
          mcpServers?: Record<string, unknown>;
        };
        mcpServers = Object.keys(parsed.mcpServers ?? {});
      } catch {}
    }

    const sourceUrl = /^https?:\/\//i.test(remoteUrl)
      ? remoteUrl.replace(/\.git$/i, '')
      : `file:///${workspaceRoot.replace(/\\/g, '/')}`;

    db.sourceItems.upsert({
      sourceType: 'workspace',
      itemKind: 'repository',
      externalId: 'local-workspace',
      title: `${path.basename(workspaceRoot)} (branch: ${branch || 'HEAD'})`,
      subtitle: `${mcpServers.length} MCP server(s) · Local Git Workspace`,
      status: 'active',
      priority: 'normal',
      author: 'Local Repo',
      assignee: '',
      projectOrSpace: path.basename(workspaceRoot),
      sourceUrl,
      summary: `Branch ${branch || 'HEAD'} · MCP servers: ${mcpServers.join(', ') || 'none'}`,
      contentText: [
        `Workspace Root: ${workspaceRoot}`,
        `Branch: ${branch || 'HEAD'}`,
        remoteUrl ? `Remote: ${remoteUrl}` : '',
        `MCP Servers: ${mcpServers.join(', ') || 'none'}`,
        '',
        'Recent Commits:',
        commitsText || '(no commits found)',
      ]
        .filter(Boolean)
        .join('\n'),
      tags: ['workspace', 'git', branch, ...mcpServers].filter(Boolean),
      metadata: {
        branch,
        mcpServers,
      },
    });

    return db.sourceItems.recordSyncRun({
      sourceType: 'workspace',
      ok: true,
      itemCount: 1,
      accountLabel: branch || 'workspace',
      sourceBaseUrl: sourceUrl,
      lastError: null,
    });
  } catch (err) {
    return db.sourceItems.recordSyncRun({
      sourceType: 'workspace',
      ok: false,
      itemCount: 0,
      accountLabel: null,
      sourceBaseUrl: null,
      lastError: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function gatherAllSources(
  db: VirtualOfficeDb,
  envFilePath: string,
  workspaceRoot: string,
  options?: { sources?: SourceType[] },
): Promise<{
  ok: boolean;
  syncRuns: SourceSyncRun[];
  totalItems: number;
  countsBySource: Record<string, number>;
}> {
  const env = readEnvState(envFilePath).values;
  const targets = new Set<SourceType>(
    options?.sources?.length
      ? options.sources
      : [
          'jira',
          'outlook',
          'bitbucket',
          'confluence',
          'omniroute',
          'telegram',
          'workspace',
        ],
  );

  const tasks: Array<Promise<SourceSyncRun>> = [];
  if (targets.has('jira')) tasks.push(gatherJira(db, env));
  if (targets.has('outlook')) tasks.push(gatherOutlook(db, env));
  if (targets.has('bitbucket')) tasks.push(gatherBitbucket(db, env));
  if (targets.has('confluence')) tasks.push(gatherConfluence(db, env));
  if (targets.has('omniroute')) tasks.push(gatherOmniRoute(db, envFilePath));
  if (targets.has('telegram')) tasks.push(gatherTelegram(db, env));
  if (targets.has('workspace')) tasks.push(gatherWorkspace(db, workspaceRoot));

  await Promise.allSettled(tasks);

  const syncRuns = db.sourceItems.listSyncRuns();
  const countsBySource = db.sourceItems.countsBySource();
  const totalItems = Object.values(countsBySource).reduce((a, b) => a + b, 0);

  return {
    ok: true,
    syncRuns,
    totalItems,
    countsBySource,
  };
}

export async function summarizeSourceItem(
  db: VirtualOfficeDb,
  envFilePath: string,
  itemId: string,
): Promise<{
  ok: boolean;
  item: SourceItem | null;
  summary: string;
  nextSteps: string[];
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
  error?: string | null;
}> {
  const item = db.sourceItems.getById(itemId);
  if (!item) {
    return {
      ok: false,
      item: null,
      summary: '',
      nextSteps: [],
      engine: 'local-heuristic',
      model: null,
      error: `Source item ${itemId} not found`,
    };
  }

  let summary = item.summary || item.title;
  let nextSteps: string[] = [];
  let engine: 'omniroute' | 'local-heuristic' = 'local-heuristic';
  let model: string | null = null;

  const cfg = resolveOmniRouteConfig(envFilePath);
  if (cfg.baseUrl.trim()) {
    try {
      const aiRes = await chatWithOmniRoute(cfg, {
        messages: [
          {
            role: 'system',
            content:
              'You are Sage, Knowledge Librarian. Summarize the provided work item clearly and extract concrete next steps. Return ONLY valid JSON: {"summary": string, "nextSteps": string[]}.',
          },
          {
            role: 'user',
            content: `Source: ${item.sourceType.toUpperCase()} (${item.externalId})\nTitle: ${item.title}\nStatus: ${item.status}\nAuthor: ${item.author}\nAssignee: ${item.assignee}\n\nContent:\n${item.contentText.slice(0, 4500)}`,
          },
        ],
        temperature: 0.2,
        maxTokens: 500,
      });

      const match = aiRes.reply.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as {
          summary?: string;
          nextSteps?: string[];
        };
        if (parsed.summary?.trim()) {
          summary = parsed.summary.trim();
          nextSteps = Array.isArray(parsed.nextSteps)
            ? parsed.nextSteps.map(String).slice(0, 5)
            : [];
          engine = 'omniroute';
          model = aiRes.model;

          const run = db.agentRuns.create({
            agentName: 'knowledge-librarian',
            serviceName: 'knowledge-hub',
            taskTitle: `Summarize ${item.sourceType}: ${item.externalId}`,
            status: 'completed',
            model: aiRes.model,
          });
          db.agentRuns.recordUsage(run.id, {
            model: aiRes.model,
            inputTokens: aiRes.usage.promptTokens,
            outputTokens: aiRes.usage.completionTokens,
            latencyMs: aiRes.latencyMs,
          });
        }
      }
    } catch {
      // fall back to local summary below
    }
  }

  if (engine === 'local-heuristic') {
    const lines = item.contentText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 20);
    summary = lines.slice(0, 2).join(' ').slice(0, 320) || item.title;
    nextSteps = lines
      .filter((l) => /\b(please|review|approve|fix|todo|need|check)\b|\?$/i.test(l))
      .slice(0, 3);
  }

  const updated = db.sourceItems.updateMetadata(
    item.id,
    {
      aiSummary: summary,
      aiNextSteps: nextSteps,
      aiEngine: engine,
      aiModel: model,
      aiSummarizedAt: new Date().toISOString(),
    },
    summary,
  );

  return {
    ok: true,
    item: updated,
    summary,
    nextSteps,
    engine,
    model,
  };
}

export async function askAcrossSources(
  db: VirtualOfficeDb,
  envFilePath: string,
  question: string,
  sourceType?: SourceType | 'all',
): Promise<{
  ok: boolean;
  answer: string;
  citations: Array<{
    id: string;
    sourceType: SourceType;
    externalId: string;
    title: string;
    sourceUrl: string | null;
  }>;
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
}> {
  let hits = db.sourceItems.list({
    sourceType: sourceType ?? 'all',
    query: question,
    limit: 10,
  });
  if (hits.length === 0) {
    hits = db.sourceItems.list({
      sourceType: sourceType ?? 'all',
      limit: 10,
    });
  }

  const citations = hits.map((h) => ({
    id: h.id,
    sourceType: h.sourceType,
    externalId: h.externalId,
    title: h.title,
    sourceUrl: h.sourceUrl,
  }));

  if (hits.length === 0) {
    return {
      ok: true,
      answer:
        'No records are indexed yet. Click **Gather All Sources** to pull data from Jira, Outlook, Bitbucket, OmniRoute, Telegram, and Workspace.',
      citations: [],
      engine: 'local-heuristic',
      model: null,
    };
  }

  const cfg = resolveOmniRouteConfig(envFilePath);
  if (cfg.baseUrl.trim()) {
    try {
      const context = hits
        .map(
          (h, idx) =>
            `[${idx + 1}] (${h.sourceType.toUpperCase()} ${h.externalId} · ${h.status}) ${h.title}\nURL: ${h.sourceUrl ?? 'n/a'}\nSummary: ${h.summary}\nDetails: ${h.contentText.slice(0, 500)}`,
        )
        .join('\n\n');

      const aiRes = await chatWithOmniRoute(cfg, {
        messages: [
          {
            role: 'system',
            content:
              'You are Sage, Knowledge Librarian. Answer the user question using ONLY the provided indexed source items. Cite item IDs like SCOWFM-123 or PR #45 clearly.',
          },
          {
            role: 'user',
            content: `Question: ${question}\n\nIndexed Sources:\n${context}`,
          },
        ],
        temperature: 0.2,
        maxTokens: 700,
      });

      if (aiRes.reply.trim()) {
        return {
          ok: true,
          answer: aiRes.reply.trim(),
          citations,
          engine: 'omniroute',
          model: aiRes.model,
        };
      }
    } catch {
      // fall back to local extractive answer
    }
  }

  const bullets = hits
    .slice(0, 5)
    .map(
      (h) =>
        `- **[${h.sourceType.toUpperCase()}] ${h.externalId}**: ${h.title} (${h.status}) — ${h.summary.slice(0, 140)}`,
    );

  return {
    ok: true,
    answer: `Top ${bullets.length} matching records for "${question}":\n\n${bullets.join('\n')}`,
    citations,
    engine: 'local-heuristic',
    model: null,
  };
}

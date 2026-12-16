import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import type { CommsMessage } from '@virtual-office/shared-types';
import { chatWithOmniRoute, resolveOmniRouteConfig } from './omniroute.js';

export interface EmailSummaryResult {
  ok: boolean;
  messageId: string;
  tldr: string;
  keyPoints: string[];
  actionItems: string[];
  suggestedReply: string | null;
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
  note: string | null;
  summarizedAt: string;
  error?: string | null;
}

export interface InboxDigestResult {
  ok: boolean;
  emailCount: number;
  headline: string;
  markdown: string;
  urgentItems: Array<{
    id: string;
    subject: string;
    sender: string;
    reason: string;
  }>;
  engine: 'omniroute' | 'local-heuristic';
  model: string | null;
  note: string | null;
  generatedAt: string;
}

function getEmailRawFields(msg: CommsMessage) {
  const raw = (msg.raw ?? {}) as Record<string, unknown>;
  const subject =
    typeof raw.subject === 'string' && raw.subject.trim()
      ? raw.subject.trim()
      : msg.threadId || msg.body.slice(0, 80);
  const fullBody =
    typeof raw.fullBody === 'string' && raw.fullBody.trim()
      ? raw.fullBody
      : msg.body;
  const senderEmail =
    typeof raw.senderEmail === 'string' ? raw.senderEmail : '';
  const issueKeys = Array.isArray(raw.issueKeys)
    ? raw.issueKeys.filter((x): x is string => typeof x === 'string')
    : [];
  const prNumbers = Array.isArray(raw.prNumbers)
    ? raw.prNumbers.filter((x): x is number => typeof x === 'number')
    : [];
  return { subject, fullBody, senderEmail, issueKeys, prNumbers, raw };
}

export function cleanEmailForSummary(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n');
  const replySplit = normalized.split(
    /\n(?:-----Original Message-----|From:\s+[^\n]+\n(?:Sent|Date):|On .+ wrote:|________________________________)/i,
  );
  const primary = (replySplit[0] ?? normalized)
    .replace(
      /(?:This email and any attachments are confidential|CONFIDENTIALITY NOTICE|Please consider the environment before printing)[\s\S]*$/i,
      '',
    )
    .replace(/https?:\/\/[^\s]{90,}/g, '[link]')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return primary || normalized.trim();
}

function extractSentences(text: string): string[] {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (!compact) return [];
  const raw = compact.split(/(?<=[.!?])\s+(?=[A-Z0-9"([])/);
  return raw
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && !/^hi\b|^hello\b|^dear\b|^regards\b|^thanks[,!]?$/i.test(s));
}

export function buildLocalEmailSummary(
  msg: CommsMessage,
  mode: 'summary' | 'draft_reply' = 'summary',
): Omit<EmailSummaryResult, 'engine' | 'model' | 'note'> {
  const { subject, fullBody, issueKeys, prNumbers } = getEmailRawFields(msg);
  const cleaned = cleanEmailForSummary(fullBody);
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^(hi|hello|dear|best|thanks|regards|cheers)[,!]?$/i.test(l));
  const sentences = extractSentences(lines.join(' '));

  const tldr =
    sentences.slice(0, 2).join(' ') ||
    lines.slice(0, 2).join(' ') ||
    `${msg.senderName}: ${subject}`;

  const keyPointsSet = new Set<string>();
  for (const s of sentences.slice(0, 4)) {
    keyPointsSet.add(s.length > 180 ? `${s.slice(0, 177)}...` : s);
  }
  if (keyPointsSet.size === 0) {
    for (const l of lines.slice(0, 3)) {
      keyPointsSet.add(l.length > 180 ? `${l.slice(0, 177)}...` : l);
    }
  }
  if (issueKeys.length > 0) {
    keyPointsSet.add(`Referenced Jira issue(s): ${issueKeys.join(', ')}`);
  }
  if (prNumbers.length > 0) {
    keyPointsSet.add(
      `Referenced Bitbucket PR(s): ${prNumbers.map((n) => `#${n}`).join(', ')}`,
    );
  }

  const actionItems: string[] = [];
  const actionRe =
    /\b(please|could you|can you|need you|kindly|review|approve|confirm|update|send|reply|check|join|deadline|by eod|by tomorrow|asap|action required)\b|\?$/i;
  for (const candidate of [...lines, ...sentences]) {
    if (actionRe.test(candidate)) {
      const trimmed =
        candidate.length > 160 ? `${candidate.slice(0, 157)}...` : candidate;
      if (!actionItems.includes(trimmed)) {
        actionItems.push(trimmed);
      }
      if (actionItems.length >= 4) break;
    }
  }
  if (actionItems.length === 0 && msg.platform === 'bitbucket' && prNumbers[0]) {
    actionItems.push(`Review Bitbucket PR #${prNumbers[0]} when ready.`);
  } else if (actionItems.length === 0 && msg.platform === 'jira' && issueKeys[0]) {
    actionItems.push(`Check status/comments on Jira ${issueKeys[0]}.`);
  }

  let suggestedReply: string | null = msg.draftReply ?? null;
  if (mode === 'draft_reply') {
    const firstName = msg.senderName.split(/[\s,]+/)[0] || 'there';
    const refParts = [
      ...issueKeys,
      ...prNumbers.map((n) => `PR #${n}`),
    ];
    const refText = refParts.length > 0 ? ` regarding ${refParts.join(', ')}` : '';
    const askLine =
      actionItems[0] && !actionItems[0].startsWith('Check status')
        ? `I've noted your point ("${actionItems[0].slice(0, 90)}") and will follow up shortly.`
        : `Thanks for the update${refText}. I've reviewed this and will follow up shortly.`;
    suggestedReply = `Hi ${firstName},\n\nThank you for your email about "${subject}". ${askLine}\n\nBest regards,`;
  }

  return {
    ok: true,
    messageId: msg.id,
    tldr: tldr.slice(0, 320),
    keyPoints: Array.from(keyPointsSet).slice(0, 5),
    actionItems,
    suggestedReply,
    summarizedAt: new Date().toISOString(),
  };
}

function parseAiJsonBlock(text: string): {
  tldr?: string;
  keyPoints?: string[];
  actionItems?: string[];
  suggestedReply?: string | null;
} | null {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    return JSON.parse(jsonMatch[0]) as {
      tldr?: string;
      keyPoints?: string[];
      actionItems?: string[];
      suggestedReply?: string | null;
    };
  } catch {
    return null;
  }
}

export async function summarizeEmail(
  db: VirtualOfficeDb,
  envFilePath: string,
  messageId: string,
  options?: { mode?: 'summary' | 'draft_reply' },
): Promise<EmailSummaryResult> {
  const msg = db.inboxMessages.getById(messageId);
  if (!msg) {
    return {
      ok: false,
      messageId,
      tldr: '',
      keyPoints: [],
      actionItems: [],
      suggestedReply: null,
      engine: 'local-heuristic',
      model: null,
      note: null,
      summarizedAt: new Date().toISOString(),
      error: `Inbox message ${messageId} not found`,
    };
  }

  const mode = options?.mode ?? 'summary';
  const { subject, fullBody, issueKeys, prNumbers, raw } = getEmailRawFields(msg);
  const cleanedBody = cleanEmailForSummary(fullBody).slice(0, 4000);
  const cfg = resolveOmniRouteConfig(envFilePath);

  let engine: 'omniroute' | 'local-heuristic' = 'local-heuristic';
  let modelUsed: string | null = null;
  let note: string | null = null;
  let summary = buildLocalEmailSummary(msg, mode);

  if (cfg.baseUrl.trim()) {
    try {
      const prompt = [
        `Analyze this email and return ONLY valid JSON with keys: "tldr" (string, 1-2 sentences), "keyPoints" (string[], max 4 bullets), "actionItems" (string[], concrete next steps or empty array), "suggestedReply" (${mode === 'draft_reply' ? 'concise professional email reply string' : 'null'}).`,
        `Platform: ${msg.platform}`,
        `From: ${msg.senderName}`,
        `Subject: ${subject}`,
        issueKeys.length > 0 ? `Jira Keys: ${issueKeys.join(', ')}` : '',
        prNumbers.length > 0
          ? `PRs: ${prNumbers.map((n) => `#${n}`).join(', ')}`
          : '',
        '',
        'Email Body:',
        cleanedBody,
      ]
        .filter(Boolean)
        .join('\n');

      const aiRes = await chatWithOmniRoute(cfg, {
        messages: [
          {
            role: 'system',
            content:
              'You are Mina, Comms Triage Lead. Summarize corporate emails accurately and concisely. Output strict JSON only.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
        maxTokens: 600,
      });

      const parsed = parseAiJsonBlock(aiRes.reply);
      if (parsed?.tldr) {
        engine = 'omniroute';
        modelUsed = aiRes.model;
        summary = {
          ok: true,
          messageId: msg.id,
          tldr: parsed.tldr.trim(),
          keyPoints: Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints.map(String).slice(0, 5)
            : summary.keyPoints,
          actionItems: Array.isArray(parsed.actionItems)
            ? parsed.actionItems.map(String).slice(0, 5)
            : summary.actionItems,
          suggestedReply:
            typeof parsed.suggestedReply === 'string' &&
            parsed.suggestedReply.trim()
              ? parsed.suggestedReply.trim()
              : summary.suggestedReply,
          summarizedAt: new Date().toISOString(),
        };

        const run = db.agentRuns.create({
          agentName: 'comms-triage-lead',
          serviceName: 'comms-bridge',
          taskTitle: `Summarize email: ${subject.slice(0, 64)}`,
          status: 'completed',
          model: aiRes.model,
        });
        db.agentRuns.recordUsage(run.id, {
          model: aiRes.model,
          inputTokens: aiRes.usage.promptTokens,
          outputTokens: aiRes.usage.completionTokens,
          latencyMs: aiRes.latencyMs,
        });
      } else {
        note =
          'Used local fast summarizer (OmniRoute did not return structured JSON).';
      }
    } catch {
      note =
        'Generated with local fast summarizer (configure OMNIROUTE_API_KEY in Settings for full LLM summaries).';
    }
  } else {
    note =
      'Generated with local fast summarizer (configure OmniRoute in Settings for full LLM summaries).';
  }

  const nextRaw = {
    ...raw,
    aiSummary: summary.tldr,
    aiKeyPoints: summary.keyPoints,
    aiActionItems: summary.actionItems,
    aiEngine: engine,
    aiModel: modelUsed,
    aiNote: note,
    aiSummarizedAt: summary.summarizedAt,
  };

  db.sqlite
    .prepare('UPDATE inbox_messages SET raw_json = ? WHERE id = ?')
    .run(JSON.stringify(nextRaw), msg.id);

  if (summary.suggestedReply) {
    db.inboxMessages.updateTriage(msg.id, {
      draftReply: summary.suggestedReply,
      triageStatus: msg.triageStatus === 'unread' ? 'drafted' : msg.triageStatus,
    });
  }

  return {
    ...summary,
    engine,
    model: modelUsed,
    note,
  };
}

export async function summarizeInboxDigest(
  db: VirtualOfficeDb,
  envFilePath: string,
  options?: {
    filter?: 'all' | 'unread' | 'jira' | 'bitbucket' | 'outlook';
    limit?: number;
  },
): Promise<InboxDigestResult> {
  const filter = options?.filter ?? 'all';
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 30);

  const allMessages = db.inboxMessages.list({ limit: 120 });
  const matching = allMessages
    .filter((msg) => {
      if (filter === 'unread') return msg.triageStatus === 'unread';
      if (filter === 'jira') return msg.platform === 'jira';
      if (filter === 'bitbucket') return msg.platform === 'bitbucket';
      if (filter === 'outlook') return msg.platform === 'outlook';
      return true;
    })
    .slice(0, limit);

  if (matching.length === 0) {
    return {
      ok: true,
      emailCount: 0,
      headline: 'No matching emails to summarize.',
      markdown: 'Sync Outlook or widen your filter to generate an inbox briefing.',
      urgentItems: [],
      engine: 'local-heuristic',
      model: null,
      note: null,
      generatedAt: new Date().toISOString(),
    };
  }

  const urgentItems = matching
    .filter((m) => m.priority === 'urgent' || m.priority === 'high')
    .slice(0, 6)
    .map((m) => {
      const { subject } = getEmailRawFields(m);
      return {
        id: m.id,
        subject,
        sender: m.senderName,
        reason: m.priority === 'urgent' ? 'Urgent priority' : 'Action / review requested',
      };
    });

  const cfg = resolveOmniRouteConfig(envFilePath);
  if (cfg.baseUrl.trim()) {
    try {
      const digestInput = matching
        .map((m, idx) => {
          const { subject, fullBody, issueKeys, prNumbers } = getEmailRawFields(m);
          const snippet = cleanEmailForSummary(fullBody)
            .replace(/\s+/g, ' ')
            .slice(0, 260);
          return `${idx + 1}. [${m.platform.toUpperCase()}][${m.priority}][${m.triageStatus}] From: ${m.senderName} | Subject: ${subject}${issueKeys.length ? ` | Jira: ${issueKeys.join(',')}` : ''}${prNumbers.length ? ` | PR: ${prNumbers.map((n) => `#${n}`).join(',')}` : ''}\n   ${snippet}`;
        })
        .join('\n');

      const aiRes = await chatWithOmniRoute(cfg, {
        messages: [
          {
            role: 'system',
            content:
              'You are Mina, Comms Triage Lead. Write a crisp executive Markdown inbox briefing with sections: "### Needs Attention", "### Jira & Bitbucket", and "### General Mail". Be concise and actionable.',
          },
          {
            role: 'user',
            content: `Summarize these ${matching.length} inbox items:\n\n${digestInput}`,
          },
        ],
        temperature: 0.25,
        maxTokens: 700,
      });

      if (aiRes.reply.trim()) {
        return {
          ok: true,
          emailCount: matching.length,
          headline: `AI Briefing across ${matching.length} email(s) (${urgentItems.length} priority)`,
          markdown: aiRes.reply.trim(),
          urgentItems,
          engine: 'omniroute',
          model: aiRes.model,
          note: null,
          generatedAt: new Date().toISOString(),
        };
      }
    } catch {
      // fall back to local heuristic digest
    }
  }

  const unreadCount = matching.filter((m) => m.triageStatus === 'unread').length;
  const jiraItems = matching.filter((m) => m.platform === 'jira');
  const bbItems = matching.filter((m) => m.platform === 'bitbucket');
  const generalItems = matching.filter((m) => m.platform === 'outlook');

  const lines: string[] = [];
  if (urgentItems.length > 0) {
    lines.push('### Needs Attention');
    for (const u of urgentItems) {
      lines.push(`- **${u.subject}** (${u.sender}) — *${u.reason}*`);
    }
    lines.push('');
  }

  if (jiraItems.length > 0 || bbItems.length > 0) {
    lines.push('### Jira & Bitbucket');
    for (const m of [...jiraItems, ...bbItems].slice(0, 8)) {
      const { subject, issueKeys, prNumbers } = getEmailRawFields(m);
      const tags = [...issueKeys, ...prNumbers.map((n) => `PR #${n}`)].join(', ');
      lines.push(
        `- **${subject}** (${m.senderName})${tags ? ` · \`${tags}\`` : ''}`,
      );
    }
    lines.push('');
  }

  if (generalItems.length > 0) {
    lines.push('### General Mail');
    for (const m of generalItems.slice(0, 8)) {
      const { subject } = getEmailRawFields(m);
      const local = buildLocalEmailSummary(m, 'summary');
      lines.push(`- **${subject}** (${m.senderName}) — ${local.tldr.slice(0, 140)}`);
    }
  }

  return {
    ok: true,
    emailCount: matching.length,
    headline: `Inbox Briefing: ${matching.length} recent email(s) · ${unreadCount} unread · ${urgentItems.length} priority`,
    markdown: lines.join('\n').trim(),
    urgentItems,
    engine: 'local-heuristic',
    model: null,
    note: 'Generated with local fast summarizer (add OMNIROUTE_API_KEY in Settings for full LLM briefings).',
    generatedAt: new Date().toISOString(),
  };
}

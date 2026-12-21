import { type ChildProcess, execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { VillageAgentStatus } from '@virtual-office/shared-types';
import type {
  AgyActiveTurnState,
  AgyChecklistStep,
  AgyToolCallItem,
  AgyTranscriptEntry,
  AgyTranscriptResponse,
} from './agy-bridge.js';

const execFileAsync = promisify(execFile);

const SANDBOX_NAME_RE = /^[a-zA-Z0-9._-]+$/;
const SESSION_ID_RE = /^[a-zA-Z0-9_-]+$/;
const OPENCODE_PREFIX = 'opencode:';

function resolveSbxBin(): string {
  const fromEnv = process.env.SBX_BIN?.trim();
  if (fromEnv) return fromEnv;
  if (process.platform === 'win32') {
    const localBin = path.join(
      os.homedir(),
      'AppData',
      'Local',
      'DockerSandboxes',
      'bin',
      'sbx.exe',
    );
    if (fs.existsSync(localBin)) return localBin;
  }
  return 'sbx';
}

export function isOpencodeConversationId(id: string): boolean {
  return parseOpencodeConversationId(id) !== null;
}

export function parseOpencodeConversationId(
  id: string,
): { sandboxName: string; sessionId: string } | null {
  if (!id.startsWith(OPENCODE_PREFIX)) return null;
  const rest = id.slice(OPENCODE_PREFIX.length);
  const sep = rest.indexOf(':');
  if (sep <= 0) return null;
  const sandboxName = rest.slice(0, sep);
  const sessionId = rest.slice(sep + 1);
  if (!SANDBOX_NAME_RE.test(sandboxName) || !SESSION_ID_RE.test(sessionId)) {
    return null;
  }
  return { sandboxName, sessionId };
}

export interface OpencodeRawMessageRow {
  id: string;
  timeCreated: number;
  timeUpdated: number;
  data: Record<string, unknown>;
}

export interface OpencodeRawPartRow {
  id: string;
  messageId: string;
  timeCreated: number;
  timeUpdated: number;
  data: Record<string, unknown>;
}

export interface OpencodeRawTodoRow {
  content: string;
  status: string;
  priority?: string;
}

export interface OpencodeRawDbPayload {
  session: {
    id: string;
    title: string;
    directory?: string;
    timeCreated: number;
    timeUpdated: number;
    tokensInput?: number;
    tokensOutput?: number;
    model?: string | null;
    agent?: string | null;
  } | null;
  messages: OpencodeRawMessageRow[];
  parts: OpencodeRawPartRow[];
  todos: OpencodeRawTodoRow[];
  nowMs: number;
}

export interface OpencodeSandboxSummary {
  conversationId: string;
  sandboxName: string;
  sessionId: string;
  title: string;
  workspaceDir: string;
  modified: string;
  timeUpdatedMs: number;
  liveStatus: {
    status: VillageAgentStatus;
    currentTicket: string;
    isRunning: boolean;
  };
}

interface SbxLsJson {
  sandboxes?: Array<{
    name?: string;
    id?: string;
    agent?: string;
    status?: string;
    workspaces?: string[];
    last_used_at?: string;
  }>;
}

const SUMMARY_PY = `
import sqlite3, json, time, os
db_path = os.path.expanduser('~/.local/share/opencode/opencode.db')
if not os.path.exists(db_path):
    print(json.dumps({'session': None, 'messages': [], 'parts': [], 'todos': [], 'nowMs': int(time.time()*1000)}))
    raise SystemExit(0)
con = sqlite3.connect('file:' + db_path + '?mode=ro', uri=True, timeout=3.0)
cur = con.cursor()
row = cur.execute('''
    SELECT id, title, directory, time_created, time_updated, tokens_input, tokens_output, model, agent
    FROM session
    WHERE parent_id IS NULL AND time_archived IS NULL
    ORDER BY time_updated DESC LIMIT 1
''').fetchone()
if not row:
    print(json.dumps({'session': None, 'messages': [], 'parts': [], 'todos': [], 'nowMs': int(time.time()*1000)}))
    raise SystemExit(0)
sid = row[0]
msgs = cur.execute('SELECT id, time_created, time_updated, data FROM message WHERE session_id = ? ORDER BY time_created DESC LIMIT 3', (sid,)).fetchall()
parts = cur.execute('SELECT id, message_id, time_created, time_updated, data FROM part WHERE session_id = ? ORDER BY time_created DESC LIMIT 15', (sid,)).fetchall()
todos = cur.execute('SELECT content, status, priority FROM todo WHERE session_id = ? ORDER BY position ASC', (sid,)).fetchall()
out = {
    'session': {
        'id': row[0], 'title': row[1] or 'OpenCode Session', 'directory': row[2] or '',
        'timeCreated': row[3] or 0, 'timeUpdated': row[4] or 0,
        'tokensInput': row[5] or 0, 'tokensOutput': row[6] or 0,
        'model': row[7], 'agent': row[8],
    },
    'messages': [{'id': m[0], 'timeCreated': m[1] or 0, 'timeUpdated': m[2] or 0, 'data': json.loads(m[3])} for m in reversed(msgs)],
    'parts': [{'id': p[0], 'messageId': p[1], 'timeCreated': p[2] or 0, 'timeUpdated': p[3] or 0, 'data': json.loads(p[4])} for p in reversed(parts)],
    'todos': [{'content': t[0], 'status': t[1], 'priority': t[2]} for t in todos],
    'nowMs': int(time.time() * 1000),
}
print(json.dumps(out))
`;

const TRANSCRIPT_PY = `
import sqlite3, json, sys, time, os
sid = sys.argv[2]
db_path = os.path.expanduser('~/.local/share/opencode/opencode.db')
if not os.path.exists(db_path):
    print(json.dumps({'session': None, 'messages': [], 'parts': [], 'todos': [], 'nowMs': int(time.time()*1000)}))
    raise SystemExit(0)
con = sqlite3.connect('file:' + db_path + '?mode=ro', uri=True, timeout=3.0)
cur = con.cursor()
row = cur.execute('''
    SELECT id, title, directory, time_created, time_updated, tokens_input, tokens_output, model, agent
    FROM session WHERE id = ? LIMIT 1
''', (sid,)).fetchone()
if not row:
    print(json.dumps({'session': None, 'messages': [], 'parts': [], 'todos': [], 'nowMs': int(time.time()*1000)}))
    raise SystemExit(0)
msgs = cur.execute('SELECT id, time_created, time_updated, data FROM message WHERE session_id = ? ORDER BY time_created ASC', (sid,)).fetchall()
parts = cur.execute('SELECT id, message_id, time_created, time_updated, data FROM part WHERE session_id = ? ORDER BY time_created ASC', (sid,)).fetchall()
todos = cur.execute('SELECT content, status, priority FROM todo WHERE session_id = ? ORDER BY position ASC', (sid,)).fetchall()
out = {
    'session': {
        'id': row[0], 'title': row[1] or 'OpenCode Session', 'directory': row[2] or '',
        'timeCreated': row[3] or 0, 'timeUpdated': row[4] or 0,
        'tokensInput': row[5] or 0, 'tokensOutput': row[6] or 0,
        'model': row[7], 'agent': row[8],
    },
    'messages': [{'id': m[0], 'timeCreated': m[1] or 0, 'timeUpdated': m[2] or 0, 'data': json.loads(m[3])} for m in msgs],
    'parts': [{'id': p[0], 'messageId': p[1], 'timeCreated': p[2] or 0, 'timeUpdated': p[3] or 0, 'data': json.loads(p[4])} for p in parts],
    'todos': [{'content': t[0], 'status': t[1], 'priority': t[2]} for t in todos],
    'nowMs': int(time.time() * 1000),
}
print(json.dumps(out))
`;

const SIGNATURE_PY = `
import sqlite3, json, sys, os
sid = sys.argv[2]
db_path = os.path.expanduser('~/.local/share/opencode/opencode.db')
if not os.path.exists(db_path):
    print('missing')
    raise SystemExit(0)
con = sqlite3.connect('file:' + db_path + '?mode=ro', uri=True, timeout=2.0)
cur = con.cursor()
p = cur.execute('SELECT COALESCE(MAX(time_updated),0), COUNT(*) FROM part WHERE session_id = ?', (sid,)).fetchone()
m = cur.execute('SELECT COALESCE(MAX(time_updated),0), COUNT(*) FROM message WHERE session_id = ?', (sid,)).fetchone()
print(f'{p[0]}:{p[1]}:{m[0]}:{m[1]}')
`;

const SUMMARY_B64 = Buffer.from(SUMMARY_PY, 'utf8').toString('base64');
const TRANSCRIPT_B64 = Buffer.from(TRANSCRIPT_PY, 'utf8').toString('base64');
const SIGNATURE_B64 = Buffer.from(SIGNATURE_PY, 'utf8').toString('base64');

function formatClock(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function summarizeOpencodeTool(
  toolName: string,
  state: Record<string, unknown>,
): string {
  const title = typeof state.title === 'string' ? state.title.trim() : '';
  if (title) return title.length > 72 ? `${title.slice(0, 72)}...` : title;
  const input =
    state.input && typeof state.input === 'object'
      ? (state.input as Record<string, unknown>)
      : {};
  const cmd = typeof input.command === 'string' ? input.command.trim() : '';
  if (cmd) return cmd.length > 72 ? `${cmd.slice(0, 72)}...` : cmd;
  const fp = typeof input.filePath === 'string' ? input.filePath.trim() : '';
  if (fp) {
    const base = fp.split(/[\\/]/).filter(Boolean).pop() ?? fp;
    return base;
  }
  const pat = typeof input.pattern === 'string' ? input.pattern.trim() : '';
  if (pat) return pat;
  const desc = typeof input.description === 'string' ? input.description.trim() : '';
  if (desc) return desc.length > 72 ? `${desc.slice(0, 72)}...` : desc;
  return toolName;
}

export function deriveOpencodeLiveStatus(
  raw: OpencodeRawDbPayload,
  sandboxName = 'opencode',
): {
  status: VillageAgentStatus;
  currentTicket: string;
  isRunning: boolean;
} {
  const lastMsg = raw.messages[raw.messages.length - 1];
  const lastPart = raw.parts[raw.parts.length - 1];
  const latestActivityMs = Math.max(
    raw.session?.timeUpdated ?? 0,
    lastMsg?.timeUpdated ?? 0,
    lastPart?.timeUpdated ?? 0,
  );
  const ageSec =
    latestActivityMs > 0
      ? Math.max(0, (raw.nowMs - latestActivityMs) / 1000)
      : 9999;

  const idleClock = formatClock(latestActivityMs) || 'live';
  const defaultIdle = {
    status: 'idle' as VillageAgentStatus,
    currentTicket: `OpenCode · ${sandboxName} · ${idleClock}`,
    isRunning: false,
  };

  if (!lastMsg && !lastPart) {
    return defaultIdle;
  }

  // Check explicit error on latest message or latest tool part
  const msgError = lastMsg?.data?.error;
  const lastPartData = lastPart?.data ?? {};
  const lastPartType = String(lastPartData.type ?? '');
  const lastPartState =
    lastPartData.state && typeof lastPartData.state === 'object'
      ? (lastPartData.state as Record<string, unknown>)
      : {};
  const lastToolStatus = String(lastPartState.status ?? '');

  if (msgError || (lastPartType === 'tool' && lastToolStatus === 'error')) {
    const errText =
      typeof lastPartState.error === 'string'
        ? lastPartState.error.slice(0, 64)
        : 'Error in OpenCode turn';
    return {
      status: 'alert',
      currentTicket: errText,
      isRunning: false,
    };
  }

  // Check active question tool
  const activeQuestionPart = [...raw.parts].reverse().find((p) => {
    const d = p.data ?? {};
    if (d.type !== 'tool') return false;
    const tool = String(d.tool ?? '').toLowerCase();
    const st =
      d.state && typeof d.state === 'object'
        ? String((d.state as Record<string, unknown>).status ?? '')
        : '';
    return (
      (tool === 'question' || tool === 'ask_question') &&
      (st === 'pending' || st === 'running')
    );
  });
  if (activeQuestionPart) {
    return {
      status: 'input',
      currentTicket: 'Waiting for your answer in OpenCode',
      isRunning: false,
    };
  }

  // Check running/pending tool part
  const runningToolPart = [...raw.parts].reverse().find((p) => {
    const d = p.data ?? {};
    if (d.type !== 'tool') return false;
    const st =
      d.state && typeof d.state === 'object'
        ? String((d.state as Record<string, unknown>).status ?? '')
        : '';
    return st === 'running' || st === 'pending';
  });

  const lastRole = String(lastMsg?.data?.role ?? '');
  const msgTime =
    lastMsg?.data?.time && typeof lastMsg.data.time === 'object'
      ? (lastMsg.data.time as Record<string, unknown>)
      : {};
  const hasCompleted = typeof msgTime.completed === 'number' && msgTime.completed > 0;

  const isWorking =
    Boolean(runningToolPart) ||
    (lastRole === 'assistant' && !hasCompleted && ageSec < 180) ||
    (lastRole === 'user' && ageSec < 120) ||
    ((lastPartType === 'step-start' || lastPartType === 'reasoning') &&
      ageSec < 120);

  if (isWorking) {
    const inProgressTodo = raw.todos.find((t) => t.status === 'in_progress');
    if (inProgressTodo?.content) {
      return {
        status: 'working',
        currentTicket: `Working: ${inProgressTodo.content.slice(0, 72)}`,
        isRunning: true,
      };
    }
    if (runningToolPart) {
      const toolName = String(runningToolPart.data.tool ?? 'tool');
      const st =
        runningToolPart.data.state && typeof runningToolPart.data.state === 'object'
          ? (runningToolPart.data.state as Record<string, unknown>)
          : {};
      return {
        status: 'working',
        currentTicket: `Running ${toolName}: ${summarizeOpencodeTool(toolName, st)}`,
        isRunning: true,
      };
    }
    const latestToolPart = [...raw.parts]
      .reverse()
      .find((p) => p.data?.type === 'tool');
    if (latestToolPart) {
      const toolName = String(latestToolPart.data.tool ?? 'tool');
      const st =
        latestToolPart.data.state && typeof latestToolPart.data.state === 'object'
          ? (latestToolPart.data.state as Record<string, unknown>)
          : {};
      return {
        status: 'working',
        currentTicket: `${toolName}: ${summarizeOpencodeTool(toolName, st)}`,
        isRunning: true,
      };
    }
    const mode = String(lastMsg?.data?.mode ?? lastMsg?.data?.agent ?? 'agent');
    return {
      status: 'working',
      currentTicket: `Thinking (${mode})...`,
      isRunning: true,
    };
  }

  // Check if latest completed assistant text ends with a direct question
  if (lastRole === 'assistant' && hasCompleted) {
    const textParts = raw.parts
      .filter((p) => p.messageId === lastMsg?.id && p.data?.type === 'text')
      .map((p) => String(p.data.text ?? '').trim())
      .filter(Boolean);
    const fullText = textParts.join('\n').trim();
    const lastLine =
      fullText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .pop() ?? '';
    if (
      /\?$/.test(lastLine) ||
      /would you like|please confirm|which one|do you want/i.test(lastLine)
    ) {
      return {
        status: 'input',
        currentTicket: `Ask: ${lastLine.replace(/[*_`>#]/g, '').slice(0, 72)}`,
        isRunning: false,
      };
    }
  }

  return defaultIdle;
}

function mapTodoChecklist(todos: OpencodeRawTodoRow[]): AgyChecklistStep[] {
  return todos.map((t) => ({
    title: t.content,
    status:
      t.status === 'completed'
        ? 'done'
        : t.status === 'in_progress'
          ? 'in_progress'
          : t.status === 'cancelled'
            ? 'skipped'
            : 'pending',
  }));
}

export function parseOpencodeTranscriptPayload(
  conversationId: string,
  workspaceDir: string,
  raw: OpencodeRawDbPayload,
  limit = 80,
): AgyTranscriptResponse {
  const parsedId = parseOpencodeConversationId(conversationId);
  const sandboxName = parsedId?.sandboxName ?? 'opencode';

  if (!raw.session) {
    return {
      conversationId,
      exists: false,
      mtimeMs: 0,
      totalSteps: 0,
      totalEntries: 0,
      hasMore: false,
      isRunning: false,
      latestModel: null,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      latestChecklist: [],
      entries: [],
      workspaceDir,
    };
  }

  const partsByMsg = new Map<string, OpencodeRawPartRow[]>();
  for (const p of raw.parts) {
    const arr = partsByMsg.get(p.messageId);
    if (arr) arr.push(p);
    else partsByMsg.set(p.messageId, [p]);
  }

  const latestChecklist = mapTodoChecklist(raw.todos);
  const entries: AgyTranscriptEntry[] = [];
  let latestModel: string | null = raw.session.model ?? null;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  raw.messages.forEach((msg, idx) => {
    const data = msg.data ?? {};
    const role = String(data.role ?? '');
    const msgParts = partsByMsg.get(msg.id) ?? [];
    const createdAt = msg.timeCreated
      ? new Date(msg.timeCreated).toISOString()
      : '';

    const textChunks: string[] = [];
    const fileRefs: string[] = [];
    const reasoningChunks: string[] = [];
    const toolCalls: AgyToolCallItem[] = [];
    const patchedFiles = new Set<string>();

    for (const p of msgParts) {
      const pd = p.data ?? {};
      const ptype = String(pd.type ?? '');
      if (ptype === 'text' && typeof pd.text === 'string' && pd.text.trim()) {
        textChunks.push(pd.text.trim());
      } else if (ptype === 'file' && typeof pd.filename === 'string') {
        fileRefs.push(pd.filename);
      } else if (
        ptype === 'reasoning' &&
        typeof pd.text === 'string' &&
        pd.text.trim()
      ) {
        reasoningChunks.push(pd.text.trim());
      } else if (ptype === 'patch' && Array.isArray(pd.files)) {
        for (const f of pd.files) {
          if (typeof f === 'string') {
            patchedFiles.add(f.split(/[\\/]/).filter(Boolean).pop() ?? f);
          }
        }
      } else if (ptype === 'tool') {
        const toolName = String(pd.tool ?? 'tool');
        const st =
          pd.state && typeof pd.state === 'object'
            ? (pd.state as Record<string, unknown>)
            : {};
        const stStatus = String(st.status ?? 'completed');
        const args: Record<string, string> = {};
        if (st.input && typeof st.input === 'object') {
          for (const [k, v] of Object.entries(
            st.input as Record<string, unknown>,
          )) {
            const str = typeof v === 'string' ? v : JSON.stringify(v);
            args[k] = str.length > 800 ? `${str.slice(0, 800)}...` : str;
          }
        }
        const rawOut =
          typeof st.output === 'string'
            ? st.output
            : typeof st.error === 'string'
              ? st.error
              : '';
        const output =
          rawOut.length > 4000
            ? `${rawOut.slice(0, 4000)}\n\n... [truncated, ${rawOut.length.toLocaleString('en-US')} chars total]`
            : rawOut || undefined;

        toolCalls.push({
          name: toolName,
          summary: summarizeOpencodeTool(toolName, st),
          args,
          output,
          status:
            stStatus === 'running' || stStatus === 'pending'
              ? 'RUNNING'
              : stStatus === 'error'
                ? 'ERROR'
                : 'DONE',
        });
      }
    }

    if (role === 'user') {
      const content = [
        textChunks.join('\n\n'),
        fileRefs.length > 0 ? `Attached: ${fileRefs.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      if (!content) return;
      entries.push({
        id: msg.id,
        stepIndex: idx + 1,
        kind: 'user',
        createdAt,
        content,
      });
      return;
    }

    if (role === 'assistant') {
      const modelId =
        typeof data.modelID === 'string'
          ? data.modelID
          : typeof data.model === 'string'
            ? data.model
            : undefined;
      if (modelId) latestModel = modelId;

      const tokens =
        data.tokens && typeof data.tokens === 'object'
          ? (data.tokens as Record<string, unknown>)
          : {};
      const inTok = typeof tokens.input === 'number' ? tokens.input : 0;
      const outTok = typeof tokens.output === 'number' ? tokens.output : 0;
      const cacheObj =
        tokens.cache && typeof tokens.cache === 'object'
          ? (tokens.cache as Record<string, unknown>)
          : {};
      const cacheRead =
        typeof cacheObj.read === 'number' ? cacheObj.read : 0;

      totalInputTokens += inTok;
      totalOutputTokens += outTok;

      let content = textChunks.join('\n\n');
      if (!content && patchedFiles.size > 0 && toolCalls.length === 0) {
        content = `Updated files: ${Array.from(patchedFiles).join(', ')}`;
      }

      if (!content && reasoningChunks.length === 0 && toolCalls.length === 0) {
        return;
      }

      entries.push({
        id: msg.id,
        stepIndex: idx + 1,
        kind: 'assistant',
        createdAt,
        content,
        thinking: reasoningChunks.join('\n\n') || undefined,
        model: modelId,
        inputTokens: inTok || undefined,
        cacheReadTokens: cacheRead || undefined,
        outputTokens: outTok || undefined,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        checklist:
          idx === raw.messages.length - 1 && latestChecklist.length > 0
            ? latestChecklist
            : undefined,
      });
    }
  });

  const liveStatus = deriveOpencodeLiveStatus(raw, sandboxName);
  const sliced =
    limit > 0 && entries.length > limit
      ? entries.slice(entries.length - limit)
      : entries;

  return {
    conversationId,
    exists: true,
    mtimeMs: raw.session.timeUpdated,
    totalSteps: raw.messages.length,
    totalEntries: entries.length,
    hasMore: entries.length > sliced.length,
    isRunning: liveStatus.isRunning,
    latestModel,
    totalInputTokens,
    totalOutputTokens,
    latestChecklist,
    entries: sliced,
    workspaceDir,
    liveStatus,
  };
}

const sandboxWorkspaceCache = new Map<string, string>();
let rosterCache: { expiresAt: number; data: OpencodeSandboxSummary[] } | null = null;
let rosterInflight: Promise<OpencodeSandboxSummary[]> | null = null;

async function execSbxPython(
  sandboxName: string,
  scriptB64: string,
  args: string[] = [],
  timeout = 10000,
): Promise<string> {
  const sbxBin = resolveSbxBin();
  const { stdout } = await execFileAsync(
    sbxBin,
    [
      'exec',
      sandboxName,
      'python3',
      '-c',
      'import base64,sys;exec(base64.b64decode(sys.argv[1]))',
      scriptB64,
      ...args,
    ],
    {
      timeout,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    },
  );
  return stdout.trim();
}

export async function listRunningOpencodeSandboxes(): Promise<
  OpencodeSandboxSummary[]
> {
  const now = Date.now();
  if (rosterCache && now < rosterCache.expiresAt) {
    return rosterCache.data;
  }
  if (rosterInflight) {
    return rosterInflight;
  }

  rosterInflight = (async () => {
    try {
      const sbxBin = resolveSbxBin();
      const { stdout } = await execFileAsync(sbxBin, ['ls', '--json'], {
        timeout: 6000,
        maxBuffer: 2 * 1024 * 1024,
        windowsHide: true,
      });
      const parsed = JSON.parse(stdout) as SbxLsJson;
      const running = (parsed.sandboxes ?? []).filter(
        (s) =>
          s.status === 'running' &&
          typeof s.name === 'string' &&
          SANDBOX_NAME_RE.test(s.name),
      );

      const results = await Promise.all(
        running.map(async (sb): Promise<OpencodeSandboxSummary | null> => {
          const sandboxName = sb.name!;
          const workspaceDir = sb.workspaces?.[0] ?? '';
          if (workspaceDir) {
            sandboxWorkspaceCache.set(sandboxName, workspaceDir);
          }
          try {
            const rawJson = await execSbxPython(
              sandboxName,
              SUMMARY_B64,
              [],
              9000,
            );
            const rawDb = JSON.parse(rawJson) as OpencodeRawDbPayload;
            if (!rawDb.session) return null;
            const sessionId = rawDb.session.id;
            const conversationId = `${OPENCODE_PREFIX}${sandboxName}:${sessionId}`;
            const liveStatus = deriveOpencodeLiveStatus(rawDb, sandboxName);
            const updatedMs = rawDb.session.timeUpdated || Date.now();
            return {
              conversationId,
              sandboxName,
              sessionId,
              title: rawDb.session.title || sandboxName,
              workspaceDir: workspaceDir || rawDb.session.directory || sandboxName,
              modified: new Date(updatedMs).toISOString().slice(0, 16).replace('T', ' '),
              timeUpdatedMs: updatedMs,
              liveStatus,
            };
          } catch {
            return null;
          }
        }),
      );

      const clean = results.filter(
        (r): r is OpencodeSandboxSummary => r !== null,
      );
      rosterCache = { expiresAt: Date.now() + 3500, data: clean };
      return clean;
    } catch {
      return [];
    } finally {
      rosterInflight = null;
    }
  })();

  return rosterInflight;
}

export async function readOpencodeSandboxTranscript(
  conversationId: string,
  options?: { limit?: number },
): Promise<AgyTranscriptResponse> {
  const limit = options?.limit ?? 80;
  const parsed = parseOpencodeConversationId(conversationId);
  if (!parsed) {
    return {
      conversationId,
      exists: false,
      mtimeMs: 0,
      totalSteps: 0,
      totalEntries: 0,
      hasMore: false,
      isRunning: false,
      latestModel: null,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      latestChecklist: [],
      entries: [],
    };
  }

  let workspaceDir = sandboxWorkspaceCache.get(parsed.sandboxName) ?? '';
  try {
    const rawJson = await execSbxPython(
      parsed.sandboxName,
      TRANSCRIPT_B64,
      [parsed.sessionId],
      12000,
    );
    const rawDb = JSON.parse(rawJson) as OpencodeRawDbPayload;
    if (!workspaceDir && rawDb.session?.directory) {
      workspaceDir = rawDb.session.directory;
    }
    return parseOpencodeTranscriptPayload(
      conversationId,
      workspaceDir,
      rawDb,
      limit,
    );
  } catch {
    return {
      conversationId,
      exists: false,
      mtimeMs: 0,
      totalSteps: 0,
      totalEntries: 0,
      hasMore: false,
      isRunning: false,
      latestModel: null,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      latestChecklist: [],
      entries: [],
      workspaceDir: workspaceDir || undefined,
    };
  }
}

export function watchOpencodeSandboxTranscript(
  conversationId: string,
  onChange: () => void,
): () => void {
  const parsed = parseOpencodeConversationId(conversationId);
  if (!parsed) return () => {};

  let disposed = false;
  let polling = false;
  let lastSig = '';

  const timer = setInterval(async () => {
    if (disposed || polling) return;
    polling = true;
    try {
      const sig = await execSbxPython(
        parsed.sandboxName,
        SIGNATURE_B64,
        [parsed.sessionId],
        4000,
      );
      if (!disposed && sig && sig !== lastSig) {
        const hadPrev = lastSig !== '';
        lastSig = sig;
        if (hadPrev) {
          onChange();
        }
      }
    } catch {
      // Ignore transient poll errors
    } finally {
      polling = false;
    }
  }, 1500);

  return () => {
    disposed = true;
    clearInterval(timer);
  };
}

interface ActiveOpencodeTurnEntry {
  state: AgyActiveTurnState;
  child: ChildProcess;
}

const activeOpencodeTurns = new Map<string, ActiveOpencodeTurnEntry>();
const opencodeTurnListeners = new Map<
  string,
  Set<(turn: AgyActiveTurnState) => void>
>();

function emitOpencodeTurnState(
  conversationId: string,
  state: AgyActiveTurnState,
): void {
  const listeners = opencodeTurnListeners.get(conversationId);
  if (!listeners) return;
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {
      // Ignore listener errors
    }
  }
}

export function getActiveOpencodeTurn(
  conversationId: string,
): AgyActiveTurnState | null {
  return activeOpencodeTurns.get(conversationId)?.state ?? null;
}

export function subscribeOpencodeTurnEvents(
  conversationId: string,
  listener: (turn: AgyActiveTurnState) => void,
): () => void {
  let set = opencodeTurnListeners.get(conversationId);
  if (!set) {
    set = new Set();
    opencodeTurnListeners.set(conversationId, set);
  }
  set.add(listener);
  return () => {
    const cur = opencodeTurnListeners.get(conversationId);
    if (!cur) return;
    cur.delete(listener);
    if (cur.size === 0) {
      opencodeTurnListeners.delete(conversationId);
    }
  };
}

export function startOpencodeSandboxTurn(options: {
  conversationId: string;
  prompt: string;
}): {
  ok: boolean;
  conflict?: boolean;
  turn?: AgyActiveTurnState;
  error?: string;
} {
  const parsed = parseOpencodeConversationId(options.conversationId);
  if (!parsed) {
    return { ok: false, error: 'Invalid OpenCode sandbox conversation ID' };
  }
  const existing = activeOpencodeTurns.get(options.conversationId);
  if (existing && existing.state.running) {
    return {
      ok: false,
      conflict: true,
      turn: existing.state,
      error: 'A prompt turn is already running in this OpenCode sandbox.',
    };
  }

  const sbxBin = resolveSbxBin();
  const child = spawn(
    sbxBin,
    [
      'exec',
      parsed.sandboxName,
      'opencode',
      'run',
      '--session',
      parsed.sessionId,
      '--auto',
      '--format',
      'json',
      options.prompt,
    ],
    { windowsHide: true },
  );

  const workspaceDir =
    sandboxWorkspaceCache.get(parsed.sandboxName) ?? parsed.sandboxName;
  const state: AgyActiveTurnState = {
    runId: randomUUID(),
    conversationId: options.conversationId,
    prompt: options.prompt,
    workspaceDir,
    startedAt: new Date().toISOString(),
    running: true,
    error: null,
    exitCode: null,
  };

  activeOpencodeTurns.set(options.conversationId, { state, child });
  emitOpencodeTurnState(options.conversationId, { ...state });

  let stderrBuf = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrBuf = (stderrBuf + chunk.toString('utf8')).slice(-2000);
  });

  child.on('error', (err) => {
    const cur = activeOpencodeTurns.get(options.conversationId);
    if (!cur || cur.state.runId !== state.runId) return;
    cur.state.running = false;
    cur.state.error = err.message;
    cur.state.exitCode = -1;
    emitOpencodeTurnState(options.conversationId, { ...cur.state });
  });

  child.on('close', (code) => {
    const cur = activeOpencodeTurns.get(options.conversationId);
    if (!cur || cur.state.runId !== state.runId) return;
    cur.state.running = false;
    cur.state.exitCode = code;
    if (code !== 0 && code !== null && !cur.state.error) {
      cur.state.error =
        stderrBuf.trim() || `OpenCode exited with code ${code}`;
    }
    emitOpencodeTurnState(options.conversationId, { ...cur.state });
  });

  return { ok: true, turn: { ...state } };
}

export function cancelOpencodeSandboxTurn(conversationId: string): boolean {
  const entry = activeOpencodeTurns.get(conversationId);
  if (!entry || !entry.state.running) return false;
  entry.state.running = false;
  entry.state.error = 'Cancelled by user';
  try {
    entry.child.kill();
  } catch {
    // Ignore kill errors
  }
  emitOpencodeTurnState(conversationId, { ...entry.state });
  return true;
}

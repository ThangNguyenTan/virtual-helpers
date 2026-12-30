import fs from 'node:fs';
import path from 'node:path';

export type EnvGroupId = 'core' | 'omniroute' | 'telegram' | 'bitbucket' | 'atlassian';

export type EnvPhase = 1 | 2 | 3;

export interface EnvGroupMeta {
  id: EnvGroupId;
  title: string;
  phase: EnvPhase;
  description: string;
}

export interface EnvFieldMeta {
  key: string;
  group: EnvGroupId;
  phase: EnvPhase;
  label: string;
  description: string;
  howToGet: string;
  defaultValue: string;
  placeholder: string;
  secret?: boolean;
  required?: boolean;
  generatable?: boolean;
  options?: string[];
}

export const ENV_GROUPS: EnvGroupMeta[] = [
  {
    id: 'core',
    title: 'Core SQLite & HQ Control Room',
    phase: 1,
    description: 'Shared SQLite database path, local data directory, and HQ Control Room ports.',
  },
  {
    id: 'omniroute',
    title: 'OmniRoute AI API Gateway',
    phase: 1,
    description:
      'Unified local OpenAI/Anthropic-compatible gateway (default port 20128) for smart routing, fallbacks & cost tracking.',
  },
  {
    id: 'telegram',
    title: 'Telegram Hub (grammY)',
    phase: 1,
    description: 'Interactive HITL Approve/Reject bot, voice-note receiver, and daily briefings.',
  },
  {
    id: 'bitbucket',
    title: 'Bitbucket Cloud (vcs-bitbucket-mcp)',
    phase: 1,
    description: 'Read PRs/diffs/comments and queue HITL-gated PR comments via native fetch.',
  },
  {
    id: 'atlassian',
    title: 'Jira & Confluence (mcp-atlassian)',
    phase: 1,
    description: 'Credentials passed to the Atlassian MCP server in mcp.json (optional).',
  },
];

function envField(
  key: string,
  group: EnvGroupId,
  phase: EnvPhase,
  label: string,
  description: string,
  howToGet: string,
  defaultValue: string,
  placeholder: string,
  opts?: Pick<EnvFieldMeta, 'secret' | 'required' | 'generatable' | 'options'>,
): EnvFieldMeta {
  return { key, group, phase, label, description, howToGet, defaultValue, placeholder, ...opts };
}

export const ENV_VAR_CATALOG: EnvFieldMeta[] = [
  envField(
    'VIRTUAL_OFFICE_DB_PATH',
    'core',
    1,
    'SQLite Database Path',
    'Shared SQLite database path used by HQ Control Room, Telegram Hub, and MCP servers.',
    'Use an absolute path (click "Use Local Paths") so every workspace package shares one DB.',
    './data/virtual-office.db',
    './data/virtual-office.db',
    { required: true },
  ),
  envField(
    'VIRTUAL_OFFICE_DATA_DIR',
    'core',
    1,
    'Data Directory',
    'Local folder for Telegram voice notes, memory store, and runtime artifacts.',
    'Use an absolute path inside your workspace (auto-created on boot).',
    './data',
    './data',
    { required: true },
  ),
  envField(
    'HQ_API_HOST',
    'core',
    1,
    'HQ API Host',
    'Bind host for the local HQ API server.',
    'Keep 127.0.0.1 for local-only access.',
    '127.0.0.1',
    '127.0.0.1',
  ),
  envField(
    'HQ_API_PORT',
    'core',
    1,
    'HQ API Port',
    'Port for the local HQ Control Room API.',
    'Default is 4100.',
    '4100',
    '4100',
  ),
  envField(
    'HQ_UI_PORT',
    'core',
    1,
    'HQ UI Port',
    'Port for the Vite React dashboard dev server.',
    'Default is 5173.',
    '5173',
    '5173',
  ),
  envField(
    'HQ_EXTRA_PORTS',
    'core',
    1,
    'Extra Mirror Ports',
    'Optional comma-separated extra local ports serving the same HQ UI/API (e.g. 5174).',
    'Leave blank unless running an always-on mirror port.',
    '',
    '5174',
  ),
  envField(
    'VIRTUAL_OFFICE_REGION_MAP',
    'core',
    1,
    'Atlas Region Mapping',
    'Optional comma-separated region=repo overrides for mapping repositories to Runeterra islands.',
    'Format: demacia=my-app,ionia=my-web,noxus=my-api',
    '',
    'demacia=my-app,ionia=my-web',
  ),
  envField(
    'APPROVAL_WEBHOOK_URL',
    'core',
    1,
    'Approval Webhook URL',
    'Callback URL invoked whenever a pending action is approved or rejected.',
    'Points to the built-in HQ API webhook listener by default.',
    'http://127.0.0.1:4100/api/webhooks/approval',
    'http://127.0.0.1:4100/api/webhooks/approval',
  ),

  envField(
    'OMNIROUTE_BASE_URL',
    'omniroute',
    1,
    'OmniRoute Base API URL',
    'OpenAI-compatible /v1 endpoint exposed by your local OmniRoute gateway.',
    'Run `omniroute` locally (default http://127.0.0.1:20128/v1).',
    'http://127.0.0.1:20128/v1',
    'http://127.0.0.1:20128/v1',
    { required: true },
  ),
  envField(
    'OMNIROUTE_API_KEY',
    'omniroute',
    1,
    'OmniRoute API Key',
    'Local API key generated in OmniRoute -> Endpoints (optional if auth is disabled locally).',
    'Open http://127.0.0.1:20128 -> Endpoints -> Generate API Key.',
    '',
    'or-...',
    { secret: true },
  ),
  envField(
    'OMNIROUTE_DEFAULT_MODEL',
    'omniroute',
    1,
    'Default Routed Model',
    'Model alias or provider/model passed to OmniRoute (e.g. auto, auto/cheap, anthropic/claude-sonnet-4).',
    'Use `auto` for automatic fallback routing or pick a model discovered below.',
    'auto',
    'auto',
  ),
  envField(
    'OMNIROUTE_DASHBOARD_URL',
    'omniroute',
    1,
    'OmniRoute Dashboard URL',
    'Web dashboard URL for managing providers, quotas & logs.',
    'Default is http://127.0.0.1:20128.',
    'http://127.0.0.1:20128',
    'http://127.0.0.1:20128',
  ),
  envField(
    'OMNIROUTE_TIMEOUT_MS',
    'omniroute',
    1,
    'Gateway Timeout (ms)',
    'Request timeout in milliseconds for OmniRoute model discovery and completions.',
    'Milliseconds >= 1000 (default: 30000).',
    '30000',
    '30000',
  ),

  envField(
    'TELEGRAM_BOT_TOKEN',
    'telegram',
    1,
    'Telegram Bot Token',
    'Bot token for grammY HITL approvals, /status, and voice notes.',
    'Message @BotFather on Telegram -> /newbot -> copy the HTTP API token.',
    '',
    '7123456789:AAH...',
    { secret: true, required: true },
  ),
  envField(
    'TELEGRAM_ADMIN_CHAT_ID',
    'telegram',
    1,
    'Telegram Admin Chat ID',
    'Target chat ID for auto-pushed approval cards and daily briefings.',
    'Send /start to your bot, then click "Test & Detect Chat ID" below or check @userinfobot.',
    '',
    '123456789',
  ),
  envField(
    'TELEGRAM_ALLOWED_USER_IDS',
    'telegram',
    1,
    'Allowed Telegram User IDs',
    'Comma-separated numeric Telegram user IDs allowed to command the bot.',
    'Use your numeric Telegram user ID (comma-separated for multiple).',
    '',
    '123456789',
  ),
  envField(
    'DAILY_BRIEFING_CRON',
    'telegram',
    1,
    'Daily Briefing Cron',
    '5-field cron schedule for the morning Telegram summary.',
    'Standard cron syntax in local timezone (default: 0 8 * * * = 8:00 AM).',
    '0 8 * * *',
    '0 8 * * *',
  ),
  envField(
    'TELEGRAM_PENDING_POLL_MS',
    'telegram',
    1,
    'Pending Poll Interval (ms)',
    'How often telegram-hub checks SQLite for unnotified pending_actions.',
    'Milliseconds >= 1000 (default: 5000).',
    '5000',
    '5000',
  ),

  envField(
    'BITBUCKET_URL',
    'bitbucket',
    1,
    'Bitbucket URL',
    'Bitbucket Server / Data Center base URL (leave blank for Bitbucket Cloud).',
    'Example: https://bitbucket.example.com',
    '',
    'https://bitbucket.example.com',
  ),
  envField(
    'BITBUCKET_WORKSPACE',
    'bitbucket',
    1,
    'Bitbucket Workspace / Project Key',
    'Default Bitbucket Cloud workspace slug or Server project key.',
    'From URL: https://bitbucket.example.com/projects/<PROJECT>/repos/<repo>.',
    '',
    'my-project',
  ),
  envField(
    'BITBUCKET_ACCESS_TOKEN',
    'bitbucket',
    1,
    'Bitbucket Access Token',
    'Preferred Bearer token for Bitbucket Cloud (takes precedence over username/app password).',
    'Bitbucket Repository/Workspace Settings -> Access tokens -> Create (Repositories: Read, Pull requests: Read & Write).',
    '',
    'ATCTT3x...',
    { secret: true },
  ),
  envField(
    'BITBUCKET_USERNAME',
    'bitbucket',
    1,
    'Bitbucket Username',
    'Bitbucket username (only needed if not using BITBUCKET_ACCESS_TOKEN).',
    'Personal Bitbucket settings -> Account settings -> Username.',
    '',
    'your-bb-username',
  ),
  envField(
    'BITBUCKET_APP_PASSWORD',
    'bitbucket',
    1,
    'Bitbucket App Password',
    'Bitbucket App Password / API token (only needed if not using BITBUCKET_ACCESS_TOKEN).',
    'Personal Bitbucket settings -> App passwords -> Create.',
    '',
    'ATBB...',
    { secret: true },
  ),

  envField(
    'JIRA_URL',
    'atlassian',
    1,
    'Jira URL',
    'Base URL for your Jira Cloud or Data Center / Server instance.',
    'Example: https://jira.example.com or https://your-org.atlassian.net.',
    '',
    'https://jira.example.com',
  ),
  envField(
    'JIRA_PERSONAL_TOKEN',
    'atlassian',
    1,
    'Jira Personal Access Token (PAT)',
    'Personal Access Token for Jira Server / Data Center (e.g. https://jira.example.com).',
    'Open Jira Profile -> Personal Access Tokens -> Create token.',
    '',
    'Jira Data Center PAT',
    { secret: true },
  ),
  envField(
    'JIRA_USERNAME',
    'atlassian',
    1,
    'Jira Username / Email',
    'Atlassian account username/email (required for Cloud Basic auth).',
    'Your Jira login username or Atlassian email.',
    '',
    'you@company.com',
  ),
  envField(
    'JIRA_API_TOKEN',
    'atlassian',
    1,
    'Jira API Token (Cloud)',
    'Atlassian Cloud API token (use JIRA_PERSONAL_TOKEN for Jira Server/DC).',
    'Create at https://id.atlassian.com/manage-profile/security/api-tokens.',
    '',
    'ATATT3x...',
    { secret: true },
  ),
  envField(
    'CONFLUENCE_URL',
    'atlassian',
    1,
    'Confluence URL',
    'Base URL for your Confluence instance.',
    'Example: https://your-org.atlassian.net/wiki or internal Confluence URL.',
    '',
    'https://your-org.atlassian.net/wiki',
  ),
  envField(
    'CONFLUENCE_PERSONAL_TOKEN',
    'atlassian',
    1,
    'Confluence Personal Access Token (PAT)',
    'Personal Access Token for Confluence Server / Data Center.',
    'Open Confluence Profile -> Personal Access Tokens -> Create token.',
    '',
    'Confluence Data Center PAT',
    { secret: true },
  ),
  envField(
    'CONFLUENCE_USERNAME',
    'atlassian',
    1,
    'Confluence Username / Email',
    'Atlassian account email for Confluence MCP.',
    'Same Atlassian login email.',
    '',
    'you@company.com',
  ),
  envField(
    'CONFLUENCE_API_TOKEN',
    'atlassian',
    1,
    'Confluence API Token',
    'Atlassian API token for Confluence MCP.',
    'Can reuse the same token from id.atlassian.com.',
    '',
    'ATATT3x...',
    { secret: true },
  ),
];

const CATALOG_KEYS = new Set(ENV_VAR_CATALOG.map((item) => item.key));
const VALID_ENV_KEY_RE = /^[A-Z][A-Z0-9_]*$/;

export function findWorkspaceRoot(startDir = process.cwd()): string {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return path.resolve(startDir);
}

export function parseDotenvContent(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIndex = withoutExport.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = withoutExport.slice(0, eqIndex).trim();
    if (!VALID_ENV_KEY_RE.test(key)) {
      continue;
    }

    let value = withoutExport.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') {
        value = value.replaceAll('\\"', '"').replaceAll('\\\\', '\\');
      }
    }

    result[key] = value;
  }

  return result;
}

export function formatEnvValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error('Environment variable values cannot contain newlines.');
  }
  if (value === '') {
    return '';
  }
  if (/[\s#"']/.test(value)) {
    const escaped = value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
    return `"${escaped}"`;
  }
  return value;
}

export function serializeDotenv(values: Record<string, string>): string {
  const lines: string[] = [
    '# ==============================================================================',
    '# AI Virtual Office — Environment Configuration',
    '# Managed via HQ Control Room (.env)',
    '# ==============================================================================',
    '',
  ];

  for (const group of ENV_GROUPS) {
    lines.push(`# --- ${group.title} ---`);
    const groupFields = ENV_VAR_CATALOG.filter((f) => f.group === group.id);
    for (const field of groupFields) {
      const val = values[field.key] ?? field.defaultValue ?? '';
      lines.push(`${field.key}=${formatEnvValue(val)}`);
    }
    lines.push('');
  }

  const customKeys = Object.keys(values)
    .filter((key) => !CATALOG_KEYS.has(key))
    .sort();

  if (customKeys.length > 0) {
    lines.push('# --- Custom Variables ---');
    for (const key of customKeys) {
      lines.push(`${key}=${formatEnvValue(values[key] ?? '')}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export interface EnvStateResponse {
  envFilePath: string;
  workspaceRoot: string;
  exists: boolean;
  groups: EnvGroupMeta[];
  fields: EnvFieldMeta[];
  values: Record<string, string>;
  customKeys: string[];
}

export function readEnvState(envFilePath: string): EnvStateResponse {
  const resolvedEnvPath = path.resolve(envFilePath);
  const workspaceRoot = path.dirname(resolvedEnvPath);
  const exists = fs.existsSync(resolvedEnvPath);
  const parsed = exists ? parseDotenvContent(fs.readFileSync(resolvedEnvPath, 'utf8')) : {};

  const values: Record<string, string> = {};
  for (const field of ENV_VAR_CATALOG) {
    values[field.key] = parsed[field.key] ?? field.defaultValue;
  }

  const customKeys: string[] = [];
  for (const [key, val] of Object.entries(parsed)) {
    if (!CATALOG_KEYS.has(key)) {
      values[key] = val;
      customKeys.push(key);
    }
  }
  customKeys.sort();

  return {
    envFilePath: resolvedEnvPath,
    workspaceRoot,
    exists,
    groups: ENV_GROUPS,
    fields: ENV_VAR_CATALOG,
    values,
    customKeys,
  };
}

export interface SaveEnvResult {
  envFilePath: string;
  savedAt: string;
  updatedKeys: string[];
  state: EnvStateResponse;
}

export function saveEnvValues(envFilePath: string, updates: Record<string, string>): SaveEnvResult {
  const resolvedEnvPath = path.resolve(envFilePath);

  for (const [key, value] of Object.entries(updates)) {
    if (!VALID_ENV_KEY_RE.test(key)) {
      throw new Error(`Invalid environment key "${key}". Keys must match ^[A-Z][A-Z0-9_]*$.`);
    }
    if (/[\r\n]/.test(value)) {
      throw new Error(`Value for "${key}" cannot contain newline characters.`);
    }
  }

  const existing = fs.existsSync(resolvedEnvPath)
    ? parseDotenvContent(fs.readFileSync(resolvedEnvPath, 'utf8'))
    : {};

  const merged: Record<string, string> = {};
  for (const field of ENV_VAR_CATALOG) {
    merged[field.key] = existing[field.key] ?? field.defaultValue;
  }
  for (const [key, val] of Object.entries(existing)) {
    if (!CATALOG_KEYS.has(key)) {
      merged[key] = val;
    }
  }

  const updatedKeys: string[] = [];
  for (const [key, nextVal] of Object.entries(updates)) {
    if (merged[key] !== nextVal) {
      updatedKeys.push(key);
    }
    merged[key] = nextVal;
  }

  const serialized = serializeDotenv(merged);
  fs.mkdirSync(path.dirname(resolvedEnvPath), { recursive: true });
  const tempPath = `${resolvedEnvPath}.tmp`;
  fs.writeFileSync(tempPath, serialized, 'utf8');
  try {
    fs.renameSync(tempPath, resolvedEnvPath);
  } catch {
    fs.writeFileSync(resolvedEnvPath, serialized, 'utf8');
    fs.rmSync(tempPath, { force: true });
  }

  return {
    envFilePath: resolvedEnvPath,
    savedAt: new Date().toISOString(),
    updatedKeys,
    state: readEnvState(resolvedEnvPath),
  };
}

export interface DetectedTelegramChat {
  chatId: string;
  userId: string | null;
  name: string;
  type: string;
}

export interface VerifyTelegramResult {
  ok: boolean;
  botUsername: string | null;
  botName: string | null;
  detectedChats: DetectedTelegramChat[];
  error: string | null;
  warning?: string | null;
}

export async function verifyTelegramToken(
  botToken: string,
  fetchImpl: typeof fetch = globalThis.fetch,
  options?: { waitSeconds?: number },
): Promise<VerifyTelegramResult> {
  const trimmed = botToken.trim();
  if (!trimmed) {
    return {
      ok: false,
      botUsername: null,
      botName: null,
      detectedChats: [],
      error: 'TELEGRAM_BOT_TOKEN is empty.',
      warning: null,
    };
  }

  const waitSeconds = Math.max(0, Math.min(20, Math.floor(options?.waitSeconds ?? 0)));

  try {
    const meRes = await fetchImpl(`https://api.telegram.org/bot${trimmed}/getMe`, {
      signal: AbortSignal.timeout(8000),
    });
    const meJson = (await meRes.json()) as {
      ok?: boolean;
      description?: string;
      result?: { username?: string; first_name?: string };
    };

    if (!meRes.ok || !meJson.ok) {
      return {
        ok: false,
        botUsername: null,
        botName: null,
        detectedChats: [],
        error: meJson.description ?? `Telegram API HTTP ${meRes.status}`,
        warning: null,
      };
    }

    const allowedUpdates = encodeURIComponent(
      JSON.stringify([
        'message',
        'edited_message',
        'channel_post',
        'my_chat_member',
        'callback_query',
      ]),
    );
    const updatesRes = await fetchImpl(
      `https://api.telegram.org/bot${trimmed}/getUpdates?limit=100&timeout=${waitSeconds}&allowed_updates=${allowedUpdates}`,
      { signal: AbortSignal.timeout((waitSeconds + 10) * 1000) },
    );
    const detectedMap = new Map<string, DetectedTelegramChat>();
    let warning: string | null = null;

    if (updatesRes.ok) {
      type TgChat = {
        id: number;
        type?: string;
        title?: string;
        first_name?: string;
        username?: string;
      };
      type TgUser = {
        id: number;
        first_name?: string;
        username?: string;
      };
      type TgMsgLike = {
        chat?: TgChat;
        from?: TgUser;
      };
      const updatesJson = (await updatesRes.json()) as {
        ok?: boolean;
        result?: Array<{
          message?: TgMsgLike;
          edited_message?: TgMsgLike;
          channel_post?: TgMsgLike;
          my_chat_member?: TgMsgLike;
          callback_query?: {
            from?: TgUser;
            message?: { chat?: TgChat };
          };
        }>;
      };

      for (const item of updatesJson.result ?? []) {
        const msgLike =
          item.message ?? item.edited_message ?? item.channel_post ?? item.my_chat_member;
        const chat = msgLike?.chat ?? item.callback_query?.message?.chat;
        const from = msgLike?.from ?? item.callback_query?.from;
        if (!chat) {
          continue;
        }
        const chatId = String(chat.id);
        if (detectedMap.has(chatId)) {
          continue;
        }
        const name =
          chat.title ??
          chat.first_name ??
          chat.username ??
          from?.first_name ??
          from?.username ??
          `Chat ${chatId}`;
        detectedMap.set(chatId, {
          chatId,
          userId: from?.id ? String(from.id) : null,
          name,
          type: chat.type ?? 'private',
        });
      }
    } else {
      let desc = `Telegram getUpdates HTTP ${updatesRes.status}`;
      try {
        const errJson = (await updatesRes.json()) as { description?: string };
        if (errJson.description) {
          desc = errJson.description;
        }
      } catch {
        // ignore non-JSON body
      }
      warning =
        updatesRes.status === 409
          ? `Another bot instance or webhook is currently consuming updates (HTTP 409: ${desc}). Stop any running bot/webhook or paste your Chat ID manually from @userinfobot.`
          : `Could not read updates (${desc}).`;
    }

    return {
      ok: true,
      botUsername: meJson.result?.username ?? null,
      botName: meJson.result?.first_name ?? null,
      detectedChats: Array.from(detectedMap.values()),
      error: null,
      warning,
    };
  } catch (err) {
    return {
      ok: false,
      botUsername: null,
      botName: null,
      detectedChats: [],
      error: err instanceof Error ? err.message : String(err),
      warning: null,
    };
  }
}

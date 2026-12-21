import fs from 'node:fs';
import path from 'node:path';

export type EnvGroupId =
  | 'core'
  | 'omniroute'
  | 'telegram'
  | 'bitbucket'
  | 'atlassian'
  | 'code-runner'
  | 'comms-bridge'
  | 'media-worker';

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
    description:
      'Shared SQLite database path, local data directory, and HQ Control Room ports.',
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
    description:
      'Interactive HITL Approve/Reject bot, voice-note receiver, and daily briefings.',
  },
  {
    id: 'bitbucket',
    title: 'Bitbucket Cloud (vcs-bitbucket-mcp)',
    phase: 1,
    description:
      'Read PRs/diffs/comments and queue HITL-gated PR comments via native fetch.',
  },
  {
    id: 'atlassian',
    title: 'Jira & Confluence (mcp-atlassian)',
    phase: 1,
    description:
      'Credentials passed to the Atlassian MCP server in mcp.json (optional).',
  },
  {
    id: 'code-runner',
    title: 'Code Runner Worker',
    phase: 2,
    description:
      'Isolated Git worktree + Claude Code CLI worker configuration.',
  },
  {
    id: 'comms-bridge',
    title: 'Comms Bridge',
    phase: 2,
    description:
      'Telegram MTProto userbot (GramJS) plus Zalo & Messenger read-and-draft webhooks.',
  },
  {
    id: 'media-worker',
    title: 'Media Worker',
    phase: 3,
    description:
      'Local folder watcher, auto-editor, faster-whisper, and FFmpeg 9:16 renderer.',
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
  envField('VIRTUAL_OFFICE_DB_PATH', 'core', 1, 'SQLite Database Path', 'Shared SQLite database path used by HQ Control Room, Telegram Hub, and MCP servers.', 'Use an absolute path (click "Use Absolute Paths") so every workspace package shares one DB.', './data/virtual-office.db', 'C:/VirtualHelpers/data/virtual-office.db', { required: true }),
  envField('VIRTUAL_OFFICE_DATA_DIR', 'core', 1, 'Data Directory', 'Local folder for Telegram voice notes, memory store, and runtime artifacts.', 'Use an absolute path inside your workspace (auto-created on boot).', './data', 'C:/VirtualHelpers/data', { required: true }),
  envField('HQ_API_HOST', 'core', 1, 'HQ API Host', 'Bind host for the local HQ API server.', 'Keep 127.0.0.1 for local-only access.', '127.0.0.1', '127.0.0.1'),
  envField('HQ_API_PORT', 'core', 1, 'HQ API Port', 'Port for the local HQ Control Room API.', 'Default is 4100.', '4100', '4100'),
  envField('HQ_UI_PORT', 'core', 1, 'HQ UI Port', 'Port for the Vite React dashboard dev server.', 'Default is 5173.', '5173', '5173'),
  envField('APPROVAL_WEBHOOK_URL', 'core', 1, 'Approval Webhook URL', 'Callback URL invoked whenever a pending action is approved or rejected.', 'Points to the built-in HQ API webhook listener by default.', 'http://127.0.0.1:4100/api/webhooks/approval', 'http://127.0.0.1:4100/api/webhooks/approval'),

  envField('OMNIROUTE_BASE_URL', 'omniroute', 1, 'OmniRoute Base API URL', 'OpenAI-compatible /v1 endpoint exposed by your local OmniRoute gateway.', 'Run `omniroute` locally (default http://127.0.0.1:20128/v1).', 'http://127.0.0.1:20128/v1', 'http://127.0.0.1:20128/v1', { required: true }),
  envField('OMNIROUTE_API_KEY', 'omniroute', 1, 'OmniRoute API Key', 'Local API key generated in OmniRoute -> Endpoints (optional if auth is disabled locally).', 'Open http://127.0.0.1:20128 -> Endpoints -> Generate API Key.', '', 'or-...', { secret: true }),
  envField('OMNIROUTE_DEFAULT_MODEL', 'omniroute', 1, 'Default Routed Model', 'Model alias or provider/model passed to OmniRoute (e.g. auto, auto/cheap, anthropic/claude-sonnet-4).', 'Use `auto` for automatic fallback routing or pick a model discovered below.', 'auto', 'auto'),
  envField('OMNIROUTE_DASHBOARD_URL', 'omniroute', 1, 'OmniRoute Dashboard URL', 'Web dashboard URL for managing providers, quotas & logs.', 'Default is http://127.0.0.1:20128.', 'http://127.0.0.1:20128', 'http://127.0.0.1:20128'),
  envField('OMNIROUTE_TIMEOUT_MS', 'omniroute', 1, 'Gateway Timeout (ms)', 'Request timeout in milliseconds for OmniRoute model discovery and completions.', 'Milliseconds >= 1000 (default: 30000).', '30000', '30000'),

  envField('TELEGRAM_BOT_TOKEN', 'telegram', 1, 'Telegram Bot Token', 'Bot token for grammY HITL approvals, /status, and voice notes.', 'Message @BotFather on Telegram -> /newbot -> copy the HTTP API token.', '', '7123456789:AAH...', { secret: true, required: true }),
  envField('TELEGRAM_ADMIN_CHAT_ID', 'telegram', 1, 'Telegram Admin Chat ID', 'Target chat ID for auto-pushed approval cards and daily briefings.', 'Send /start to your bot, then click "Test & Detect Chat ID" below or check @userinfobot.', '', '123456789'),
  envField('TELEGRAM_ALLOWED_USER_IDS', 'telegram', 1, 'Allowed Telegram User IDs', 'Comma-separated numeric Telegram user IDs allowed to command the bot.', 'Use your numeric Telegram user ID (comma-separated for multiple).', '', '123456789'),
  envField('DAILY_BRIEFING_CRON', 'telegram', 1, 'Daily Briefing Cron', '5-field cron schedule for the morning Telegram summary.', 'Standard cron syntax in local timezone (default: 0 8 * * * = 8:00 AM).', '0 8 * * *', '0 8 * * *'),
  envField('TELEGRAM_PENDING_POLL_MS', 'telegram', 1, 'Pending Poll Interval (ms)', 'How often telegram-hub checks SQLite for unnotified pending_actions.', 'Milliseconds >= 1000 (default: 5000).', '5000', '5000'),

  envField('BITBUCKET_URL', 'bitbucket', 1, 'Bitbucket URL', 'Bitbucket Server / Data Center base URL (leave blank for Bitbucket Cloud).', 'Example: https://bitbucket.mgm-tp.com', '', 'https://bitbucket.mgm-tp.com'),
  envField('BITBUCKET_WORKSPACE', 'bitbucket', 1, 'Bitbucket Workspace / Project Key', 'Default Bitbucket Cloud workspace slug or Server project key.', 'From URL: https://bitbucket.mgm-tp.com/projects/<PROJECT>/repos/<repo>.', '', 'my-project'),
  envField('BITBUCKET_ACCESS_TOKEN', 'bitbucket', 1, 'Bitbucket Access Token', 'Preferred Bearer token for Bitbucket Cloud (takes precedence over username/app password).', 'Bitbucket Repository/Workspace Settings -> Access tokens -> Create (Repositories: Read, Pull requests: Read & Write).', '', 'ATCTT3x...', { secret: true }),
  envField('BITBUCKET_USERNAME', 'bitbucket', 1, 'Bitbucket Username', 'Bitbucket username (only needed if not using BITBUCKET_ACCESS_TOKEN).', 'Personal Bitbucket settings -> Account settings -> Username.', '', 'your-bb-username'),
  envField('BITBUCKET_APP_PASSWORD', 'bitbucket', 1, 'Bitbucket App Password', 'Bitbucket App Password / API token (only needed if not using BITBUCKET_ACCESS_TOKEN).', 'Personal Bitbucket settings -> App passwords -> Create.', '', 'ATBB...', { secret: true }),

  envField('JIRA_URL', 'atlassian', 1, 'Jira URL', 'Base URL for your Jira Cloud or Data Center / Server instance.', 'Example: https://jira.schwarz or https://your-org.atlassian.net.', '', 'https://jira.schwarz'),
  envField('JIRA_PERSONAL_TOKEN', 'atlassian', 1, 'Jira Personal Access Token (PAT)', 'Personal Access Token for Jira Server / Data Center (e.g. https://jira.schwarz).', 'Open Jira Profile -> Personal Access Tokens -> Create token.', '', 'Jira Data Center PAT', { secret: true }),
  envField('JIRA_USERNAME', 'atlassian', 1, 'Jira Username / Email', 'Atlassian account username/email (required for Cloud Basic auth).', 'Your Jira login username or Atlassian email.', '', 'you@company.com'),
  envField('JIRA_API_TOKEN', 'atlassian', 1, 'Jira API Token (Cloud)', 'Atlassian Cloud API token (use JIRA_PERSONAL_TOKEN for Jira Server/DC).', 'Create at https://id.atlassian.com/manage-profile/security/api-tokens.', '', 'ATATT3x...', { secret: true }),
  envField('CONFLUENCE_URL', 'atlassian', 1, 'Confluence URL', 'Base URL for your Confluence instance.', 'Example: https://your-org.atlassian.net/wiki or internal Confluence URL.', '', 'https://your-org.atlassian.net/wiki'),
  envField('CONFLUENCE_PERSONAL_TOKEN', 'atlassian', 1, 'Confluence Personal Access Token (PAT)', 'Personal Access Token for Confluence Server / Data Center.', 'Open Confluence Profile -> Personal Access Tokens -> Create token.', '', 'Confluence Data Center PAT', { secret: true }),
  envField('CONFLUENCE_USERNAME', 'atlassian', 1, 'Confluence Username / Email', 'Atlassian account email for Confluence MCP.', 'Same Atlassian login email.', '', 'you@company.com'),
  envField('CONFLUENCE_API_TOKEN', 'atlassian', 1, 'Confluence API Token', 'Atlassian API token for Confluence MCP.', 'Can reuse the same token from id.atlassian.com.', '', 'ATATT3x...', { secret: true }),

  envField('REDIS_URL', 'code-runner', 2, 'Redis URL', 'Optional local Redis connection for BullMQ job queues.', 'Start local Redis via "docker compose up -d" (docker-compose.yml).', 'redis://127.0.0.1:6379', 'redis://127.0.0.1:6379'),
  envField('WORKTREE_BASE_DIR', 'code-runner', 2, 'Worktree Base Directory', 'Directory where isolated git worktree checkouts are created.', 'Keep inside workspace (.worktrees is already gitignored).', './.worktrees', 'C:/VirtualHelpers/.worktrees'),
  envField('CLAUDE_CLI_BIN', 'code-runner', 2, 'Claude CLI Binary', 'Command or path for invoking Claude Code CLI (`claude -p`).', 'Verify "claude --version" works in your terminal.', 'claude', 'claude'),

  envField('TELEGRAM_API_ID', 'comms-bridge', 2, 'Telegram API ID (MTProto)', 'Numeric App api_id for GramJS personal inbox userbot.', 'Sign in at https://my.telegram.org -> API development tools.', '', '12345678'),
  envField('TELEGRAM_API_HASH', 'comms-bridge', 2, 'Telegram API Hash (MTProto)', 'App api_hash for GramJS personal inbox userbot.', 'From https://my.telegram.org -> API development tools.', '', '0123456789abcdef...', { secret: true }),
  envField('TELEGRAM_SESSION_STRING', 'comms-bridge', 2, 'Telegram Session String', 'Saved GramJS session string to avoid re-authenticating on restart.', 'Generated during your first interactive GramJS login.', '', '1BVtsOH...', { secret: true }),
  envField('ZALO_WEBHOOK_SECRET', 'comms-bridge', 2, 'Zalo Webhook Secret', 'OA Secret Key used to verify incoming Zalo webhook payloads.', 'From https://developers.zalo.me -> your App -> Webhook settings.', '', 'oa_secret_...', { secret: true }),
  envField('MESSENGER_VERIFY_TOKEN', 'comms-bridge', 2, 'Messenger Verify Token', 'Custom verification token matched during Meta webhook setup.', 'Click Generate, then paste the exact same token into Meta Developers.', '', 'random-verify-token', { secret: true, generatable: true }),
  envField('MESSENGER_APP_SECRET', 'comms-bridge', 2, 'Messenger App Secret', 'Meta App Secret used to validate X-Hub-Signature-256.', 'From https://developers.facebook.com -> App Settings -> Basic.', '', 'a1b2c3d4...', { secret: true }),
  envField('COMMS_BRIDGE_PORT', 'comms-bridge', 2, 'Comms Bridge Port', 'Local HTTP port for the Zalo/Messenger webhook receiver.', 'Default is 4200.', '4200', '4200'),
  envField('COMMS_DIGEST_CRON', 'comms-bridge', 2, 'Comms Digest Cron', '5-field cron schedule for comms triage digests.', 'Default "0 9,18 * * *" runs at 9:00 AM and 6:00 PM daily.', '0 9,18 * * *', '0 9,18 * * *'),
  envField('OUTLOOK_SYNC_ENABLED', 'comms-bridge', 2, 'Outlook Jira/Bitbucket Sync', 'Read-only local Classic Outlook COM scan for Jira & Bitbucket notification emails.', 'Set true to allow HQ Control Room to pull notifications from Classic Outlook.', 'true', 'true', { options: ['true', 'false'] }),
  envField('OUTLOOK_POLL_FOLDERS', 'comms-bridge', 2, 'Outlook Folders to Scan', 'Comma-separated Outlook folders (Inbox + Jira/Bitbucket subfolders are scanned automatically).', 'Default: Inbox.', 'Inbox', 'Inbox'),
  envField('OUTLOOK_FILTER_DOMAINS', 'comms-bridge', 2, 'Outlook Notification Filter Terms', 'Comma-separated domains or keywords used to classify Jira & Bitbucket emails.', 'Default: jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket', 'jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket', 'jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket'),
  envField('OUTLOOK_WEBMAIL_URL', 'comms-bridge', 2, 'Outlook Webmail (OWA) URL', 'Corporate Outlook Web Access URL used for quick-open links in the HQ Inbox and Setup Wizard.', 'Example: https://webmail.mgm-tp.com', 'https://webmail.mgm-tp.com', 'https://webmail.mgm-tp.com'),
  envField('OUTLOOK_POLL_INTERVAL_MS', 'comms-bridge', 2, 'Outlook Auto-Sync Interval (ms)', 'Background Classic Outlook polling interval in milliseconds (default 300000 = 5 min; 0 disables background polling).', 'Milliseconds >= 30000, or 0 to disable automatic background sync.', '300000', '300000'),

  envField('MEDIA_INBOX_DIR', 'media-worker', 3, 'Media Inbox Directory', 'Local folder watched for raw incoming video files.', 'Drop raw MP4/MOV clips here for automatic processing.', './media/inbox', 'C:/VirtualHelpers/media/inbox'),
  envField('MEDIA_OUTPUT_DIR', 'media-worker', 3, 'Media Output Directory', 'Destination folder for cleaned clips, subtitles, and 9:16 renders.', 'Outputs are staged here before HITL publish approval.', './media/output', 'C:/VirtualHelpers/media/output'),
  envField('AUTO_EDITOR_BIN', 'media-worker', 3, 'auto-editor Binary', 'Command or path to auto-editor for silence removal.', 'Install via "pip install auto-editor" or "uv tool install auto-editor".', 'auto-editor', 'auto-editor'),
  envField('FASTER_WHISPER_MODEL', 'media-worker', 3, 'faster-whisper Model', 'Offline Whisper transcription model size.', 'Use "base" or "small" on CPU; "large-v3" if you have a GPU.', 'base', 'base', { options: ['tiny', 'base', 'small', 'medium', 'large-v3'] }),
  envField('FFMPEG_BIN', 'media-worker', 3, 'FFmpeg Binary', 'Command or path to FFmpeg for 9:16 vertical caption rendering.', 'On Windows: "winget install Gyan.FFmpeg" then verify "ffmpeg -version".', 'ffmpeg', 'ffmpeg'),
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

    const withoutExport = trimmed.startsWith('export ')
      ? trimmed.slice(7).trim()
      : trimmed;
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
  const parsed = exists
    ? parseDotenvContent(fs.readFileSync(resolvedEnvPath, 'utf8'))
    : {};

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

export function saveEnvValues(
  envFilePath: string,
  updates: Record<string, string>,
): SaveEnvResult {
  const resolvedEnvPath = path.resolve(envFilePath);

  for (const [key, value] of Object.entries(updates)) {
    if (!VALID_ENV_KEY_RE.test(key)) {
      throw new Error(
        `Invalid environment key "${key}". Keys must match ^[A-Z][A-Z0-9_]*$.`,
      );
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

  const waitSeconds = Math.max(
    0,
    Math.min(20, Math.floor(options?.waitSeconds ?? 0)),
  );

  try {
    const meRes = await fetchImpl(
      `https://api.telegram.org/bot${trimmed}/getMe`,
      { signal: AbortSignal.timeout(8000) },
    );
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
          item.message ??
          item.edited_message ??
          item.channel_post ??
          item.my_chat_member;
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

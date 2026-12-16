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

export const ENV_VAR_CATALOG: EnvFieldMeta[] = [
  // --- Core ---
  {
    key: 'VIRTUAL_OFFICE_DB_PATH',
    group: 'core',
    phase: 1,
    label: 'SQLite Database Path',
    description:
      'Shared SQLite database path used by HQ Control Room, Telegram Hub, and MCP servers.',
    howToGet:
      'Use an absolute path (click "Use Absolute Paths") so every workspace package shares one DB.',
    defaultValue: './data/virtual-office.db',
    placeholder: 'C:/VirtualHelpers/data/virtual-office.db',
    required: true,
  },
  {
    key: 'VIRTUAL_OFFICE_DATA_DIR',
    group: 'core',
    phase: 1,
    label: 'Data Directory',
    description:
      'Local folder for Telegram voice notes, memory store, and runtime artifacts.',
    howToGet: 'Use an absolute path inside your workspace (auto-created on boot).',
    defaultValue: './data',
    placeholder: 'C:/VirtualHelpers/data',
    required: true,
  },
  {
    key: 'HQ_API_HOST',
    group: 'core',
    phase: 1,
    label: 'HQ API Host',
    description: 'Bind host for the local HQ API server.',
    howToGet: 'Keep 127.0.0.1 for local-only access.',
    defaultValue: '127.0.0.1',
    placeholder: '127.0.0.1',
  },
  {
    key: 'HQ_API_PORT',
    group: 'core',
    phase: 1,
    label: 'HQ API Port',
    description: 'Port for the local HQ Control Room API.',
    howToGet: 'Default is 4100.',
    defaultValue: '4100',
    placeholder: '4100',
  },
  {
    key: 'HQ_UI_PORT',
    group: 'core',
    phase: 1,
    label: 'HQ UI Port',
    description: 'Port for the Vite React dashboard dev server.',
    howToGet: 'Default is 5173.',
    defaultValue: '5173',
    placeholder: '5173',
  },
  {
    key: 'APPROVAL_WEBHOOK_URL',
    group: 'core',
    phase: 1,
    label: 'Approval Webhook URL',
    description:
      'Callback URL invoked whenever a pending action is approved or rejected.',
    howToGet: 'Points to the built-in HQ API webhook listener by default.',
    defaultValue: 'http://127.0.0.1:4100/api/webhooks/approval',
    placeholder: 'http://127.0.0.1:4100/api/webhooks/approval',
  },

  // --- OmniRoute AI API Gateway ---
  {
    key: 'OMNIROUTE_BASE_URL',
    group: 'omniroute',
    phase: 1,
    label: 'OmniRoute Base API URL',
    description:
      'OpenAI-compatible /v1 endpoint exposed by your local OmniRoute gateway.',
    howToGet:
      'Run `omniroute` locally (default http://127.0.0.1:20128/v1).',
    defaultValue: 'http://127.0.0.1:20128/v1',
    placeholder: 'http://127.0.0.1:20128/v1',
    required: true,
  },
  {
    key: 'OMNIROUTE_API_KEY',
    group: 'omniroute',
    phase: 1,
    label: 'OmniRoute API Key',
    description:
      'Local API key generated in OmniRoute -> Endpoints (optional if auth is disabled locally).',
    howToGet:
      'Open http://127.0.0.1:20128 -> Endpoints -> Generate API Key.',
    defaultValue: '',
    placeholder: 'or-...',
    secret: true,
  },
  {
    key: 'OMNIROUTE_DEFAULT_MODEL',
    group: 'omniroute',
    phase: 1,
    label: 'Default Routed Model',
    description:
      'Model alias or provider/model passed to OmniRoute (e.g. auto, auto/cheap, anthropic/claude-sonnet-4).',
    howToGet:
      'Use `auto` for automatic fallback routing or pick a model discovered below.',
    defaultValue: 'auto',
    placeholder: 'auto',
  },
  {
    key: 'OMNIROUTE_DASHBOARD_URL',
    group: 'omniroute',
    phase: 1,
    label: 'OmniRoute Dashboard URL',
    description: 'Web dashboard URL for managing providers, quotas & logs.',
    howToGet: 'Default is http://127.0.0.1:20128.',
    defaultValue: 'http://127.0.0.1:20128',
    placeholder: 'http://127.0.0.1:20128',
  },
  {
    key: 'OMNIROUTE_TIMEOUT_MS',
    group: 'omniroute',
    phase: 1,
    label: 'Gateway Timeout (ms)',
    description:
      'Request timeout in milliseconds for OmniRoute model discovery and completions.',
    howToGet: 'Milliseconds >= 1000 (default: 30000).',
    defaultValue: '30000',
    placeholder: '30000',
  },

  // --- Telegram Hub ---
  {
    key: 'TELEGRAM_BOT_TOKEN',
    group: 'telegram',
    phase: 1,
    label: 'Telegram Bot Token',
    description: 'Bot token for grammY HITL approvals, /status, and voice notes.',
    howToGet: 'Message @BotFather on Telegram -> /newbot -> copy the HTTP API token.',
    defaultValue: '',
    placeholder: '7123456789:AAH...',
    secret: true,
    required: true,
  },
  {
    key: 'TELEGRAM_ADMIN_CHAT_ID',
    group: 'telegram',
    phase: 1,
    label: 'Telegram Admin Chat ID',
    description:
      'Target chat ID for auto-pushed approval cards and daily briefings.',
    howToGet:
      'Send /start to your bot, then click "Test & Detect Chat ID" below or check @userinfobot.',
    defaultValue: '',
    placeholder: '123456789',
  },
  {
    key: 'TELEGRAM_ALLOWED_USER_IDS',
    group: 'telegram',
    phase: 1,
    label: 'Allowed Telegram User IDs',
    description:
      'Comma-separated numeric Telegram user IDs allowed to command the bot.',
    howToGet: 'Use your numeric Telegram user ID (comma-separated for multiple).',
    defaultValue: '',
    placeholder: '123456789',
  },
  {
    key: 'DAILY_BRIEFING_CRON',
    group: 'telegram',
    phase: 1,
    label: 'Daily Briefing Cron',
    description: '5-field cron schedule for the morning Telegram summary.',
    howToGet: 'Standard cron syntax in local timezone (default: 0 8 * * * = 8:00 AM).',
    defaultValue: '0 8 * * *',
    placeholder: '0 8 * * *',
  },
  {
    key: 'TELEGRAM_PENDING_POLL_MS',
    group: 'telegram',
    phase: 1,
    label: 'Pending Poll Interval (ms)',
    description:
      'How often telegram-hub checks SQLite for unnotified pending_actions.',
    howToGet: 'Milliseconds >= 1000 (default: 5000).',
    defaultValue: '5000',
    placeholder: '5000',
  },

  // --- Bitbucket ---
  {
    key: 'BITBUCKET_URL',
    group: 'bitbucket',
    phase: 1,
    label: 'Bitbucket URL',
    description:
      'Bitbucket Server / Data Center base URL (leave blank for Bitbucket Cloud).',
    howToGet: 'Example: https://bitbucket.mgm-tp.com',
    defaultValue: '',
    placeholder: 'https://bitbucket.mgm-tp.com',
  },
  {
    key: 'BITBUCKET_WORKSPACE',
    group: 'bitbucket',
    phase: 1,
    label: 'Bitbucket Workspace / Project Key',
    description: 'Default Bitbucket Cloud workspace slug or Server project key.',
    howToGet: 'From URL: https://bitbucket.mgm-tp.com/projects/<PROJECT>/repos/<repo>.',
    defaultValue: '',
    placeholder: 'my-project',
  },
  {
    key: 'BITBUCKET_ACCESS_TOKEN',
    group: 'bitbucket',
    phase: 1,
    label: 'Bitbucket Access Token',
    description:
      'Preferred Bearer token for Bitbucket Cloud (takes precedence over username/app password).',
    howToGet:
      'Bitbucket Repository/Workspace Settings -> Access tokens -> Create (Repositories: Read, Pull requests: Read & Write).',
    defaultValue: '',
    placeholder: 'ATCTT3x...',
    secret: true,
  },
  {
    key: 'BITBUCKET_USERNAME',
    group: 'bitbucket',
    phase: 1,
    label: 'Bitbucket Username',
    description: 'Bitbucket username (only needed if not using BITBUCKET_ACCESS_TOKEN).',
    howToGet: 'Personal Bitbucket settings -> Account settings -> Username.',
    defaultValue: '',
    placeholder: 'your-bb-username',
  },
  {
    key: 'BITBUCKET_APP_PASSWORD',
    group: 'bitbucket',
    phase: 1,
    label: 'Bitbucket App Password',
    description:
      'Bitbucket App Password / API token (only needed if not using BITBUCKET_ACCESS_TOKEN).',
    howToGet: 'Personal Bitbucket settings -> App passwords -> Create.',
    defaultValue: '',
    placeholder: 'ATBB...',
    secret: true,
  },

  // --- Atlassian ---
  {
    key: 'JIRA_URL',
    group: 'atlassian',
    phase: 1,
    label: 'Jira URL',
    description: 'Base URL for your Jira Cloud or Data Center / Server instance.',
    howToGet: 'Example: https://jira.schwarz or https://your-org.atlassian.net.',
    defaultValue: '',
    placeholder: 'https://jira.schwarz',
  },
  {
    key: 'JIRA_PERSONAL_TOKEN',
    group: 'atlassian',
    phase: 1,
    label: 'Jira Personal Access Token (PAT)',
    description:
      'Personal Access Token for Jira Server / Data Center (e.g. https://jira.schwarz).',
    howToGet: 'Open Jira Profile -> Personal Access Tokens -> Create token.',
    defaultValue: '',
    placeholder: 'Jira Data Center PAT',
    secret: true,
  },
  {
    key: 'JIRA_USERNAME',
    group: 'atlassian',
    phase: 1,
    label: 'Jira Username / Email',
    description: 'Atlassian account username/email (required for Cloud Basic auth).',
    howToGet: 'Your Jira login username or Atlassian email.',
    defaultValue: '',
    placeholder: 'you@company.com',
  },
  {
    key: 'JIRA_API_TOKEN',
    group: 'atlassian',
    phase: 1,
    label: 'Jira API Token (Cloud)',
    description: 'Atlassian Cloud API token (use JIRA_PERSONAL_TOKEN for Jira Server/DC).',
    howToGet: 'Create at https://id.atlassian.com/manage-profile/security/api-tokens.',
    defaultValue: '',
    placeholder: 'ATATT3x...',
    secret: true,
  },
  {
    key: 'CONFLUENCE_URL',
    group: 'atlassian',
    phase: 1,
    label: 'Confluence URL',
    description: 'Base URL for your Confluence instance.',
    howToGet: 'Example: https://your-org.atlassian.net/wiki or internal Confluence URL.',
    defaultValue: '',
    placeholder: 'https://your-org.atlassian.net/wiki',
  },
  {
    key: 'CONFLUENCE_PERSONAL_TOKEN',
    group: 'atlassian',
    phase: 1,
    label: 'Confluence Personal Access Token (PAT)',
    description:
      'Personal Access Token for Confluence Server / Data Center.',
    howToGet: 'Open Confluence Profile -> Personal Access Tokens -> Create token.',
    defaultValue: '',
    placeholder: 'Confluence Data Center PAT',
    secret: true,
  },
  {
    key: 'CONFLUENCE_USERNAME',
    group: 'atlassian',
    phase: 1,
    label: 'Confluence Username / Email',
    description: 'Atlassian account email for Confluence MCP.',
    howToGet: 'Same Atlassian login email.',
    defaultValue: '',
    placeholder: 'you@company.com',
  },
  {
    key: 'CONFLUENCE_API_TOKEN',
    group: 'atlassian',
    phase: 1,
    label: 'Confluence API Token',
    description: 'Atlassian API token for Confluence MCP.',
    howToGet: 'Can reuse the same token from id.atlassian.com.',
    defaultValue: '',
    placeholder: 'ATATT3x...',
    secret: true,
  },

  // --- Code Runner Worker ---
  {
    key: 'REDIS_URL',
    group: 'code-runner',
    phase: 2,
    label: 'Redis URL',
    description: 'Optional local Redis connection for BullMQ job queues.',
    howToGet: 'Start local Redis via "docker compose up -d" (docker-compose.yml).',
    defaultValue: 'redis://127.0.0.1:6379',
    placeholder: 'redis://127.0.0.1:6379',
  },
  {
    key: 'WORKTREE_BASE_DIR',
    group: 'code-runner',
    phase: 2,
    label: 'Worktree Base Directory',
    description: 'Directory where isolated git worktree checkouts are created.',
    howToGet: 'Keep inside workspace (.worktrees is already gitignored).',
    defaultValue: './.worktrees',
    placeholder: 'C:/VirtualHelpers/.worktrees',
  },
  {
    key: 'CLAUDE_CLI_BIN',
    group: 'code-runner',
    phase: 2,
    label: 'Claude CLI Binary',
    description: 'Command or path for invoking Claude Code CLI (`claude -p`).',
    howToGet: 'Verify "claude --version" works in your terminal.',
    defaultValue: 'claude',
    placeholder: 'claude',
  },

  // --- Comms Bridge ---
  {
    key: 'TELEGRAM_API_ID',
    group: 'comms-bridge',
    phase: 2,
    label: 'Telegram API ID (MTProto)',
    description: 'Numeric App api_id for GramJS personal inbox userbot.',
    howToGet: 'Sign in at https://my.telegram.org -> API development tools.',
    defaultValue: '',
    placeholder: '12345678',
  },
  {
    key: 'TELEGRAM_API_HASH',
    group: 'comms-bridge',
    phase: 2,
    label: 'Telegram API Hash (MTProto)',
    description: 'App api_hash for GramJS personal inbox userbot.',
    howToGet: 'From https://my.telegram.org -> API development tools.',
    defaultValue: '',
    placeholder: '0123456789abcdef...',
    secret: true,
  },
  {
    key: 'TELEGRAM_SESSION_STRING',
    group: 'comms-bridge',
    phase: 2,
    label: 'Telegram Session String',
    description: 'Saved GramJS session string to avoid re-authenticating on restart.',
    howToGet: 'Generated during your first interactive GramJS login.',
    defaultValue: '',
    placeholder: '1BVtsOH...',
    secret: true,
  },
  {
    key: 'ZALO_WEBHOOK_SECRET',
    group: 'comms-bridge',
    phase: 2,
    label: 'Zalo Webhook Secret',
    description: 'OA Secret Key used to verify incoming Zalo webhook payloads.',
    howToGet: 'From https://developers.zalo.me -> your App -> Webhook settings.',
    defaultValue: '',
    placeholder: 'oa_secret_...',
    secret: true,
  },
  {
    key: 'MESSENGER_VERIFY_TOKEN',
    group: 'comms-bridge',
    phase: 2,
    label: 'Messenger Verify Token',
    description: 'Custom verification token matched during Meta webhook setup.',
    howToGet: 'Click Generate, then paste the exact same token into Meta Developers.',
    defaultValue: '',
    placeholder: 'random-verify-token',
    secret: true,
    generatable: true,
  },
  {
    key: 'MESSENGER_APP_SECRET',
    group: 'comms-bridge',
    phase: 2,
    label: 'Messenger App Secret',
    description: 'Meta App Secret used to validate X-Hub-Signature-256.',
    howToGet: 'From https://developers.facebook.com -> App Settings -> Basic.',
    defaultValue: '',
    placeholder: 'a1b2c3d4...',
    secret: true,
  },
  {
    key: 'COMMS_BRIDGE_PORT',
    group: 'comms-bridge',
    phase: 2,
    label: 'Comms Bridge Port',
    description: 'Local HTTP port for the Zalo/Messenger webhook receiver.',
    howToGet: 'Default is 4200.',
    defaultValue: '4200',
    placeholder: '4200',
  },
  {
    key: 'COMMS_DIGEST_CRON',
    group: 'comms-bridge',
    phase: 2,
    label: 'Comms Digest Cron',
    description: '5-field cron schedule for comms triage digests.',
    howToGet: 'Default "0 9,18 * * *" runs at 9:00 AM and 6:00 PM daily.',
    defaultValue: '0 9,18 * * *',
    placeholder: '0 9,18 * * *',
  },
  {
    key: 'OUTLOOK_SYNC_ENABLED',
    group: 'comms-bridge',
    phase: 2,
    label: 'Outlook Jira/Bitbucket Sync',
    description:
      'Read-only local Classic Outlook COM scan for Jira & Bitbucket notification emails.',
    howToGet: 'Set true to allow HQ Control Room to pull notifications from Classic Outlook.',
    defaultValue: 'true',
    placeholder: 'true',
    options: ['true', 'false'],
  },
  {
    key: 'OUTLOOK_POLL_FOLDERS',
    group: 'comms-bridge',
    phase: 2,
    label: 'Outlook Folders to Scan',
    description: 'Comma-separated Outlook folders (Inbox + Jira/Bitbucket subfolders are scanned automatically).',
    howToGet: 'Default: Inbox.',
    defaultValue: 'Inbox',
    placeholder: 'Inbox',
  },
  {
    key: 'OUTLOOK_FILTER_DOMAINS',
    group: 'comms-bridge',
    phase: 2,
    label: 'Outlook Notification Filter Terms',
    description:
      'Comma-separated domains or keywords used to classify Jira & Bitbucket emails.',
    howToGet: 'Default: jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket',
    defaultValue: 'jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket',
    placeholder: 'jira.schwarz,bitbucket.mgm-tp.com,jira,bitbucket',
  },
  {
    key: 'OUTLOOK_WEBMAIL_URL',
    group: 'comms-bridge',
    phase: 2,
    label: 'Outlook Webmail (OWA) URL',
    description:
      'Corporate Outlook Web Access URL used for quick-open links in the HQ Inbox and Setup Wizard.',
    howToGet: 'Example: https://webmail.mgm-tp.com',
    defaultValue: 'https://webmail.mgm-tp.com',
    placeholder: 'https://webmail.mgm-tp.com',
  },
  {
    key: 'OUTLOOK_POLL_INTERVAL_MS',
    group: 'comms-bridge',
    phase: 2,
    label: 'Outlook Auto-Sync Interval (ms)',
    description:
      'Background Classic Outlook polling interval in milliseconds (default 300000 = 5 min; 0 disables background polling).',
    howToGet:
      'Milliseconds >= 30000, or 0 to disable automatic background sync.',
    defaultValue: '300000',
    placeholder: '300000',
  },

  // --- Media Worker ---
  {
    key: 'MEDIA_INBOX_DIR',
    group: 'media-worker',
    phase: 3,
    label: 'Media Inbox Directory',
    description: 'Local folder watched for raw incoming video files.',
    howToGet: 'Drop raw MP4/MOV clips here for automatic processing.',
    defaultValue: './media/inbox',
    placeholder: 'C:/VirtualHelpers/media/inbox',
  },
  {
    key: 'MEDIA_OUTPUT_DIR',
    group: 'media-worker',
    phase: 3,
    label: 'Media Output Directory',
    description: 'Destination folder for cleaned clips, subtitles, and 9:16 renders.',
    howToGet: 'Outputs are staged here before HITL publish approval.',
    defaultValue: './media/output',
    placeholder: 'C:/VirtualHelpers/media/output',
  },
  {
    key: 'AUTO_EDITOR_BIN',
    group: 'media-worker',
    phase: 3,
    label: 'auto-editor Binary',
    description: 'Command or path to auto-editor for silence removal.',
    howToGet: 'Install via "pip install auto-editor" or "uv tool install auto-editor".',
    defaultValue: 'auto-editor',
    placeholder: 'auto-editor',
  },
  {
    key: 'FASTER_WHISPER_MODEL',
    group: 'media-worker',
    phase: 3,
    label: 'faster-whisper Model',
    description: 'Offline Whisper transcription model size.',
    howToGet: 'Use "base" or "small" on CPU; "large-v3" if you have a GPU.',
    defaultValue: 'base',
    placeholder: 'base',
    options: ['tiny', 'base', 'small', 'medium', 'large-v3'],
  },
  {
    key: 'FFMPEG_BIN',
    group: 'media-worker',
    phase: 3,
    label: 'FFmpeg Binary',
    description: 'Command or path to FFmpeg for 9:16 vertical caption rendering.',
    howToGet: 'On Windows: "winget install Gyan.FFmpeg" then verify "ffmpeg -version".',
    defaultValue: 'ffmpeg',
    placeholder: 'ffmpeg',
  },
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

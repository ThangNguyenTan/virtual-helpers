import fs from 'node:fs';
import path from 'node:path';
import { config as loadDotenv } from 'dotenv';

export interface TelegramHubConfig {
  botToken: string;
  adminChatId: string | null;
  allowedUserIds: string[];
  approvalWebhookUrl: string;
  dailyBriefingCron: string;
  pendingPollMs: number;
  dataDir: string;
  dbPath?: string;
}

function findWorkspaceEnv(): string | undefined {
  let dir = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return undefined;
}

export function loadTelegramHubConfig(): TelegramHubConfig {
  const envPath = findWorkspaceEnv();
  if (envPath) {
    loadDotenv({ path: envPath });
  } else {
    loadDotenv();
  }

  const allowedRaw = process.env.TELEGRAM_ALLOWED_USER_IDS ?? '';
  const allowedUserIds = allowedRaw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const pollRaw = Number(process.env.TELEGRAM_PENDING_POLL_MS ?? '5000');
  const pendingPollMs =
    Number.isFinite(pollRaw) && pollRaw >= 1000 ? pollRaw : 5000;

  return {
    botToken: (process.env.TELEGRAM_BOT_TOKEN ?? '').trim(),
    adminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || null,
    allowedUserIds,
    approvalWebhookUrl:
      process.env.APPROVAL_WEBHOOK_URL?.trim() ||
      'http://127.0.0.1:4100/api/webhooks/approval',
    dailyBriefingCron:
      process.env.DAILY_BRIEFING_CRON?.trim() || '0 8 * * *',
    pendingPollMs,
    dataDir: path.resolve(
      process.env.VIRTUAL_OFFICE_DATA_DIR?.trim() || './data',
    ),
    dbPath: process.env.VIRTUAL_OFFICE_DB_PATH?.trim() || undefined,
  };
}

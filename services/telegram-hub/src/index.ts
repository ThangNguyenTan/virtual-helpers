import { openDatabase } from '@virtual-office/shared-db';
import { createTelegramHubBot } from './bot.js';
import { loadTelegramHubConfig } from './config.js';

async function main(): Promise<void> {
  const config = loadTelegramHubConfig();
  if (!config.botToken) {
    console.error(
      'Missing TELEGRAM_BOT_TOKEN. Set it in .env before starting @virtual-office/telegram-hub.',
    );
    process.exit(1);
  }

  const db = openDatabase(config.dbPath);
  const runtime = createTelegramHubBot(db, config);

  const shutdown = async () => {
    runtime.stopSchedulers();
    await runtime.bot.stop();
    db.close();
    process.exit(0);
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());

  runtime.startSchedulers();
  console.log(
    `Telegram Hub starting (DB: ${db.dbPath}, adminChatId: ${config.adminChatId ?? 'not set'})`,
  );
  await runtime.bot.start();
}

void main();

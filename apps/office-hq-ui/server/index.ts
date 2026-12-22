import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '@virtual-office/shared-db';
import { config as loadDotenv } from 'dotenv';
import { createHqApiServer } from './app.js';
import { findWorkspaceRoot } from './env-store.js';

const workspaceRoot = findWorkspaceRoot();
const envFilePath = path.join(workspaceRoot, '.env');
if (fs.existsSync(envFilePath)) {
  loadDotenv({ path: envFilePath, quiet: true });
} else {
  loadDotenv({ quiet: true });
}

const host = process.env.HQ_API_HOST?.trim() || '127.0.0.1';
const portRaw = Number(process.env.HQ_API_PORT ?? '4100');
const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 4100;

const db = openDatabase(process.env.VIRTUAL_OFFICE_DB_PATH?.trim() || undefined);
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const staticDir = path.resolve(currentDir, '../dist');

const server = createHqApiServer(db, {
  approvalWebhookUrl:
    process.env.APPROVAL_WEBHOOK_URL?.trim() ||
    `http://${host}:${port}/api/webhooks/approval`,
  staticDir,
  envFilePath,
});

const extraPorts = (process.env.HQ_EXTRA_PORTS ?? '')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((p) => Number.isFinite(p) && p > 0 && p !== port);

const extraServers: http.Server[] = [];

server.listen(port, host, () => {
  console.log(
    `[office-hq-api] listening on http://${host}:${port} (DB: ${db.dbPath})`,
  );

  for (const extraPort of extraPorts) {
    const extra = http.createServer((req, res) => {
      server.emit('request', req, res);
    });
    extra.on('error', (err) => {
      console.warn(
        `[office-hq-api] extra port :${extraPort} error: ${err instanceof Error ? err.message : String(err)}`,
      );
    });
    extra.listen(extraPort, host, () => {
      console.log(
        `[office-hq-api] UI/API mirror listening on http://${host}:${extraPort}`,
      );
    });
    extraServers.push(extra);
  }
});

const shutdown = () => {
  for (const extra of extraServers) {
    extra.close();
  }
  server.close(() => {
    db.close();
    process.exit(0);
  });
};

process.on('unhandledRejection', (reason) => {
  console.error('[office-hq-api] unhandledRejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[office-hq-api] uncaughtException:', err);
  process.exit(1);
});

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

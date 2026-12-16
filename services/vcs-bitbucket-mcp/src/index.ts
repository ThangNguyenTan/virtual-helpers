import fs from 'node:fs';
import path from 'node:path';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { openDatabase } from '@virtual-office/shared-db';
import { config as loadDotenv } from 'dotenv';
import { BitbucketClient } from './bitbucket-client.js';
import { createBitbucketMcpServer } from './server.js';

function loadWorkspaceEnv(): void {
  let dir = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) {
      loadDotenv({ path: candidate, quiet: true });
      return;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  loadDotenv({ quiet: true });
}

async function main(): Promise<void> {
  loadWorkspaceEnv();

  const db = openDatabase(process.env.VIRTUAL_OFFICE_DB_PATH?.trim() || undefined);
  const client = new BitbucketClient({
    baseUrl: process.env.BITBUCKET_URL?.trim() || undefined,
    username: process.env.BITBUCKET_USERNAME?.trim() || undefined,
    appPassword: process.env.BITBUCKET_APP_PASSWORD?.trim() || undefined,
    accessToken: process.env.BITBUCKET_ACCESS_TOKEN?.trim() || undefined,
  });

  const server = createBitbucketMcpServer({
    db,
    client,
    defaultWorkspace: process.env.BITBUCKET_WORKSPACE?.trim() || undefined,
    approvalWebhookUrl:
      process.env.APPROVAL_WEBHOOK_URL?.trim() ||
      'http://127.0.0.1:4100/api/webhooks/approval',
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(
    `[vcs-bitbucket-mcp] stdio MCP server ready (DB: ${db.dbPath})`,
  );

  const shutdown = async () => {
    await server.close();
    db.close();
    process.exit(0);
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

void main();

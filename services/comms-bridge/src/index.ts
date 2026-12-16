import http from 'node:http';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import {
  type CommsMessage,
  type CreateCommsMessage,
  CreateCommsMessageSchema,
} from '@virtual-office/shared-types';
import cron, { type ScheduledTask } from 'node-cron';

export function normalizeIncomingMessage(
  input: CreateCommsMessage,
): CreateCommsMessage {
  return CreateCommsMessageSchema.parse(input);
}

export function saveIncomingMessage(
  db: VirtualOfficeDb,
  input: CreateCommsMessage,
): CommsMessage {
  return db.inboxMessages.upsert(normalizeIncomingMessage(input));
}

export function buildDigestSummary(db: VirtualOfficeDb): string {
  const unread = db.inboxMessages.list({ triageStatus: 'unread', limit: 25 });
  if (unread.length === 0) {
    return 'Comms Digest: 0 unread messages.';
  }
  const lines = [`Comms Digest (${unread.length} unread):`];
  for (const msg of unread.slice(0, 10)) {
    lines.push(`- [${msg.platform}] ${msg.senderName}: ${msg.body.slice(0, 80)}`);
  }
  return lines.join('\n');
}

export function createCommsWebhookServer(db: VirtualOfficeDb): http.Server {
  return http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/webhooks/ingest') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      try {
        const parsed = JSON.parse(
          Buffer.concat(chunks).toString('utf8'),
        ) as CreateCommsMessage;
        const saved = saveIncomingMessage(db, parsed);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, message: saved }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });
}

export function startDigestScheduler(
  db: VirtualOfficeDb,
  cronExpr = '0 9,18 * * *',
  onDigest?: (summary: string) => void,
): ScheduledTask | null {
  if (!cron.validate(cronExpr)) {
    return null;
  }
  return cron.schedule(cronExpr, () => {
    const summary = buildDigestSummary(db);
    if (onDigest) {
      onDigest(summary);
    }
  });
}

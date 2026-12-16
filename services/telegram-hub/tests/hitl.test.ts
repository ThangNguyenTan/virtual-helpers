import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { openDatabase } from '@virtual-office/shared-db';
import { formatStatusReport } from '../src/formatters.js';
import { createSimulatedApproval, handleApprovalDecision } from '../src/hitl.js';

test('HITL approval flow updates SQLite, fires webhook, and prevents double decision', async () => {
  const receivedPayloads: Array<Record<string, unknown>> = [];
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      receivedPayloads.push(
        JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<
          string,
          unknown
        >,
      );
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const webhookUrl = `http://127.0.0.1:${address.port}/webhook`;

  const db = openDatabase(':memory:');
  try {
    const action = createSimulatedApproval(db, webhookUrl);
    assert.equal(action.status, 'pending');

    const first = await handleApprovalDecision(db, {
      actionId: action.id,
      decision: 'approved',
      decidedBy: 'telegram:42',
      webhookUrl,
    });
    assert.equal(first.updated, true);
    assert.equal(first.action?.status, 'approved');
    assert.equal(first.webhookResult?.delivered, true);
    assert.equal(receivedPayloads.length, 1);

    // Second click must not update or re-fire webhook
    const second = await handleApprovalDecision(db, {
      actionId: action.id,
      decision: 'rejected',
      decidedBy: 'telegram:42',
      webhookUrl,
    });
    assert.equal(second.updated, false);
    assert.equal(second.webhookResult, null);
    assert.equal(receivedPayloads.length, 1);
  } finally {
    db.close();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
});

test('formatStatusReport renders active runs and token spend cleanly', () => {
  const db = openDatabase(':memory:');
  try {
    const run = db.agentRuns.create({
      agentName: 'claude-pr-reviewer',
      serviceName: 'code-runner-worker',
      taskTitle: 'Review auth <session> & tokens',
    });
    db.agentRuns.recordUsage(run.id, {
      inputTokens: 500,
      outputTokens: 150,
      costUsd: 0.0045,
    });

    const summary = db.telemetry.getTodaySummary();
    const report = formatStatusReport(summary, db.agentRuns.listActive());
    assert.match(report, /Active Workers:<\/b> 1/);
    assert.match(report, /\$0\.0045/);
    assert.match(report, /auth &lt;session&gt; &amp; tokens/);
  } finally {
    db.close();
  }
});

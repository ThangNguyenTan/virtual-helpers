import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openDatabase } from '@virtual-office/shared-db';
import { assignUniqueChampions } from '../server/agy-bridge.js';
import { createHqApiServer } from '../server/app.js';
import {
  deriveOpencodeLiveStatus,
  parseOpencodeConversationId,
  parseOpencodeTranscriptPayload,
} from '../server/opencode-sandbox-bridge.js';

test('HQ API server supports health, webhook, and git-status endpoints', async () => {
  const db = openDatabase(':memory:');
  const server = createHqApiServer(db);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { ok: boolean; service: string };
    assert.equal(health.ok, true);
    assert.equal(health.service, 'office-hq-api');

    const hookRes = await fetch(`${baseUrl}/api/webhooks/approval`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actionId: 'test-1', decision: 'approved' }),
    });
    assert.equal(hookRes.status, 200);
    const events = db.telemetry.listRecent(10);
    assert.ok(events.some((e) => e.eventType === 'webhook.approval_received'));

    const gitRes = await fetch(`${baseUrl}/api/workspaces/git-status`);
    assert.equal(gitRes.status, 200);
    const gitBody = (await gitRes.json()) as {
      ok: boolean;
      statuses: Record<string, { branch: string; dirtyCount: number }>;
    };
    assert.equal(gitBody.ok, true);
    assert.ok(typeof gitBody.statuses === 'object');

    // Reject disallowed workspace open paths strictly (403)
    const denyRes = await fetch(`${baseUrl}/api/workspaces/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceDir: 'C:\\Windows\\System32', tool: 'explorer' }),
    });
    assert.equal(denyRes.status, 403);

    // git-diff endpoint enforces allowlist (403) and returns diff for workspace root (200)
    const denyDiffRes = await fetch(
      `${baseUrl}/api/workspaces/git-diff?workspaceDir=${encodeURIComponent('C:\\Windows\\System32')}`,
    );
    assert.equal(denyDiffRes.status, 403);

    const diffRes = await fetch(
      `${baseUrl}/api/workspaces/git-diff?workspaceDir=${encodeURIComponent(path.resolve(process.cwd(), '../..'))}`,
    );
    assert.equal(diffRes.status, 200);
    const diffBody = (await diffRes.json()) as {
      ok: boolean;
      branch: string;
      dirtyFiles: Array<{ status: string; path: string }>;
      diff: string;
    };
    assert.equal(diffBody.ok, true);
    assert.ok(typeof diffBody.branch === 'string');
    assert.ok(Array.isArray(diffBody.dirtyFiles));
    assert.ok(typeof diffBody.diff === 'string');

    // Malformed JSON returns 400 instead of 500
    const badJsonRes = await fetch(`${baseUrl}/api/env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJsonRes.status, 400);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
  }
});

test('HQ API /api/env reads, validates, and atomically writes .env without logging secrets', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-env-'));
  const envFilePath = path.join(tempDir, '.env');
  const db = openDatabase(':memory:');
  const server = createHqApiServer(db, { envFilePath });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const initialRes = await fetch(`${baseUrl}/api/env`);
    assert.equal(initialRes.status, 200);
    const initialBody = (await initialRes.json()) as {
      exists: boolean;
      values: Record<string, string>;
    };
    assert.equal(initialBody.exists, false);
    assert.equal(initialBody.values['HQ_API_PORT'], '4100');

    const saveRes = await fetch(`${baseUrl}/api/env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: {
          TELEGRAM_BOT_TOKEN: 'secret-token-value',
          CUSTOM_NOTE: 'hello world',
        },
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveBody = (await saveRes.json()) as {
      ok: boolean;
      state: { exists: boolean; values: Record<string, string> };
    };
    assert.equal(saveBody.ok, true);
    assert.equal(saveBody.state.exists, true);
    assert.equal(saveBody.state.values['TELEGRAM_BOT_TOKEN'], 'secret-token-value');

    const badRes = await fetch(`${baseUrl}/api/env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: { 'bad key': '123' } }),
    });
    assert.equal(badRes.status, 400);

    const events = db.telemetry.listRecent(10);
    const envEvt = events.find((e) => e.eventType === 'config.env_updated');
    assert.ok(envEvt);
    assert.equal(JSON.stringify(envEvt.payload).includes('secret-token-value'), false);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('HQ API PATCH /api/agents/:id renames an agent, resets, and switches champion', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-rename-test-'));
  const db = openDatabase(path.join(tempDir, 'test.db'));
  const seeded = db.village.seedDefaultsIfEmpty();
  const target = seeded.agents[0];
  assert.ok(target);
  const originalName = target.name;
  const server = createHqApiServer(db, { envFilePath: path.join(tempDir, '.env') });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const renameRes = await fetch(`${baseUrl}/api/agents/${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Checkout Bugfix' }),
    });
    assert.equal(renameRes.status, 200);
    const renamed = (await renameRes.json()) as {
      ok: boolean;
      agent: { name: string; metadata: Record<string, unknown> };
    };
    assert.equal(renamed.agent.name, 'Checkout Bugfix');
    assert.equal(renamed.agent.metadata.customName, 'Checkout Bugfix');

    const resetRes = await fetch(`${baseUrl}/api/agents/${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: null }),
    });
    assert.equal(resetRes.status, 200);
    const resetBody = (await resetRes.json()) as {
      agent: { name: string; metadata: Record<string, unknown> };
    };
    assert.equal(resetBody.agent.name, originalName);

    const spriteRes = await fetch(`${baseUrl}/api/agents/${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spriteId: 'mordekaiser' }),
    });
    assert.equal(spriteRes.status, 200);
    const spriteBody = (await spriteRes.json()) as {
      agent: { metadata: Record<string, unknown> };
    };
    assert.equal(spriteBody.agent.metadata.spriteId, 'mordekaiser');
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('assignUniqueChampions eliminates duplicates up to 10 sessions and balances overflow', () => {
  const demaciaSix = assignUniqueChampions(
    Array.from({ length: 6 }, (_, i) => ({
      id: `dem-${i}`,
      regionChampions: ['garen', 'fiora'] as const,
    })),
  );
  assert.equal(new Set(demaciaSix.values()).size, 6);
  assert.equal(demaciaSix.get('dem-0'), 'garen');
  assert.equal(demaciaSix.get('dem-1'), 'fiora');

  const twelve = assignUniqueChampions(
    Array.from({ length: 12 }, (_, i) => ({
      id: `ov-${i}`,
      regionChampions: ['garen', 'fiora'] as const,
    })),
  );
  const counts = new Map<string, number>();
  for (const cid of twelve.values()) counts.set(cid, (counts.get(cid) ?? 0) + 1);
  assert.equal(counts.size, 10);
  assert.equal(Math.max(...counts.values()), 2);
  assert.equal(Math.min(...counts.values()), 1);
});

test('OpenCode sandbox bridge parses conversation IDs, live status, and transcript parts', () => {
  const validId = 'opencode:wfm-bsd-client-next-v3:ses_d72784f77ffeuexFgaUBWq2xCO';
  assert.deepEqual(parseOpencodeConversationId(validId), {
    sandboxName: 'wfm-bsd-client-next-v3',
    sessionId: 'ses_d72784f77ffeuexFgaUBWq2xCO',
  });
  assert.equal(parseOpencodeConversationId('opencode:bad sandbox:ses_1'), null);
  assert.equal(parseOpencodeConversationId('agy:1234'), null);

  const nowMs = 1_797_672_350_000;
  const rawPayload = {
    session: {
      id: 'ses_d72784f77ffeuexFgaUBWq2xCO',
      title: 'Test session',
      directory: '/c/Users/local_thatnguyen/Projects/wfm-bsd-client-next',
      timeCreated: nowMs - 60_000,
      timeUpdated: nowMs - 2_000,
      tokensInput: 2907,
      tokensOutput: 836,
      model: 'gemini-4-hydrogen',
      agent: 'build',
    },
    messages: [
      {
        id: 'msg_1',
        timeCreated: nowMs - 55_000,
        timeUpdated: nowMs - 55_000,
        data: { role: 'user' },
      },
    ],
    parts: [
      {
        id: 'prt_1',
        messageId: 'msg_1',
        timeCreated: nowMs - 55_000,
        timeUpdated: nowMs - 55_000,
        data: { type: 'text', text: 'Hello' },
      },
    ],
    todos: [],
    nowMs,
  };
  const parsed = parseOpencodeTranscriptPayload(
    validId,
    rawPayload.session.directory,
    rawPayload,
    20,
  );
  assert.equal(parsed.exists, true);
  assert.equal(parsed.entries.length, 1);
  assert.equal(
    deriveOpencodeLiveStatus(
      {
        session: {
          id: 'ses_1',
          title: 'Working',
          directory: '/tmp',
          timeCreated: nowMs - 10_000,
          timeUpdated: nowMs - 1_000,
        },
        messages: [
          {
            id: 'msg_w',
            timeCreated: nowMs - 5_000,
            timeUpdated: nowMs - 1_000,
            data: { role: 'assistant', time: {} },
          },
        ],
        parts: [],
        todos: [],
        nowMs,
      },
      'wfm-bsd-client-next-v3',
    ).status,
    'working',
  );
});

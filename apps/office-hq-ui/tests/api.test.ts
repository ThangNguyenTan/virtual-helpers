import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openDatabase } from '@virtual-office/shared-db';
import { zipSync } from 'fflate';
import { assignUniqueChampions } from '../server/agy-bridge.js';
import { createHqApiServer } from '../server/app.js';
import {
  verifyAtlassianCredentials,
  verifyBitbucketCredentials,
} from '../server/env-wizard.js';
import { classifyOutlookNotification } from '../server/outlook-sync.js';
import {
  deriveOpencodeLiveStatus,
  parseOpencodeConversationId,
  parseOpencodeTranscriptPayload,
} from '../server/opencode-sandbox-bridge.js';

test('HQ API server supports health, simulate, dashboard, and atomic decision with webhook', async () => {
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
    const health = (await healthRes.json()) as { ok: boolean };
    assert.equal(health.ok, true);

    const simRes = await fetch(`${baseUrl}/api/approvals/simulate`, {
      method: 'POST',
    });
    assert.equal(simRes.status, 201);
    const simBody = (await simRes.json()) as { action: { id: string } };

    const dashRes = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(dashRes.status, 200);
    const dash = (await dashRes.json()) as {
      pendingActions: Array<{ id: string }>;
      agentRuns: Array<{ id: string }>;
      summary: { pendingApprovalsCount: number };
    };
    assert.equal(dash.pendingActions.length, 1);
    assert.equal(dash.agentRuns.length, 1);
    assert.equal(dash.summary.pendingApprovalsCount, 1);

    // Approve and dispatch webhook to our own /api/webhooks/approval endpoint
    db.sqlite
      .prepare('UPDATE pending_actions SET callback_url = ? WHERE id = ?')
      .run(`${baseUrl}/api/webhooks/approval`, simBody.action.id);

    const decRes = await fetch(
      `${baseUrl}/api/approvals/${simBody.action.id}/decision`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: 'approved',
          decidedBy: 'hq-ui',
          decisionNote: 'Verified in test',
        }),
      },
    );
    assert.equal(decRes.status, 200);
    const decBody = (await decRes.json()) as {
      updated: boolean;
      action: { status: string };
      webhookResult: { delivered: boolean };
    };
    assert.equal(decBody.updated, true);
    assert.equal(decBody.action.status, 'approved');
    assert.equal(decBody.webhookResult.delivered, true);

    // Second decision returns 409 conflict
    const secondRes = await fetch(
      `${baseUrl}/api/approvals/${simBody.action.id}/decision`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'rejected' }),
      },
    );
    assert.equal(secondRes.status, 409);

    const events = db.telemetry.listRecent(20);
    assert.ok(events.some((e) => e.eventType === 'webhook.approval_received'));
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
      fields: Array<{ key: string }>;
      values: Record<string, string>;
    };
    assert.equal(initialBody.exists, false);
    assert.equal(initialBody.fields.length, 50);
    assert.equal(initialBody.values['HQ_API_PORT'], '4100');

    const saveRes = await fetch(`${baseUrl}/api/env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: {
          TELEGRAM_BOT_TOKEN: 'secret-token-value',
          DAILY_BRIEFING_CRON: '0 8 * * *',
          CUSTOM_NOTE: 'hello world',
        },
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveBody = (await saveRes.json()) as {
      ok: boolean;
      updatedKeys: string[];
      state: { exists: boolean; values: Record<string, string> };
    };
    assert.equal(saveBody.ok, true);
    assert.equal(saveBody.state.exists, true);
    assert.equal(
      saveBody.state.values['TELEGRAM_BOT_TOKEN'],
      'secret-token-value',
    );
    assert.equal(saveBody.state.values['DAILY_BRIEFING_CRON'], '0 8 * * *');
    assert.equal(saveBody.state.values['CUSTOM_NOTE'], 'hello world');

    // Re-read from disk via GET /api/env
    const reloadRes = await fetch(`${baseUrl}/api/env`);
    assert.equal(reloadRes.status, 200);
    const reloadBody = (await reloadRes.json()) as {
      exists: boolean;
      values: Record<string, string>;
      customKeys: string[];
    };
    assert.equal(reloadBody.exists, true);
    assert.equal(
      reloadBody.values['TELEGRAM_BOT_TOKEN'],
      'secret-token-value',
    );
    assert.deepEqual(reloadBody.customKeys, ['CUSTOM_NOTE']);

    // Invalid key or newline value must return 400
    const invalidKeyRes = await fetch(`${baseUrl}/api/env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: { 'bad key': '123' } }),
    });
    assert.equal(invalidKeyRes.status, 400);

    const newlineRes = await fetch(`${baseUrl}/api/env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: { BITBUCKET_WORKSPACE: 'line1\nline2' } }),
    });
    assert.equal(newlineRes.status, 400);

    // Telemetry must record updatedKeys without secret values
    const events = db.telemetry.listRecent(10);
    const envEvt = events.find((e) => e.eventType === 'config.env_updated');
    assert.ok(envEvt);
    assert.equal(
      JSON.stringify(envEvt.payload).includes('secret-token-value'),
      false,
    );

    // POST /api/agents/simulate creates a running agent run and can complete it
    const simAgentRes = await fetch(`${baseUrl}/api/agents/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentName: 'claude-code-worker',
        serviceName: 'code-runner-worker',
        taskTitle: 'Refactor retry queue',
        status: 'running',
      }),
    });
    assert.equal(simAgentRes.status, 201);
    const simAgentBody = (await simAgentRes.json()) as {
      run: { id: string; status: string; inputTokens: number };
    };
    assert.equal(simAgentBody.run.status, 'running');
    assert.equal(simAgentBody.run.inputTokens, 920);

    const completeAgentRes = await fetch(`${baseUrl}/api/agents/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentName: 'claude-code-worker',
        status: 'completed',
      }),
    });
    assert.equal(completeAgentRes.status, 200);
    const completeBody = (await completeAgentRes.json()) as {
      run: { id: string; status: string };
    };
    assert.equal(completeBody.run.status, 'completed');

    // Knowledge Hub CRUD + consult endpoints
    const kListRes = await fetch(`${baseUrl}/api/knowledge`);
    assert.equal(kListRes.status, 200);
    const kListBody = (await kListRes.json()) as {
      docs: Array<{ id: string; title: string }>;
    };
    assert.equal(kListBody.docs.length, 4);

    const kCreateRes = await fetch(`${baseUrl}/api/knowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'API Design Standards',
        category: 'architecture',
        summary: 'Use native fetch and Zod validation',
        contentMd: '# Standards\nValidate all inputs with Zod.',
        tags: ['api', 'zod'],
        linkedServices: ['vcs-bitbucket-mcp'],
      }),
    });
    assert.equal(kCreateRes.status, 201);
    const kCreated = (await kCreateRes.json()) as { doc: { id: string } };

    const kConsultRes = await fetch(
      `${baseUrl}/api/knowledge/${kCreated.doc.id}/consult`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentName: 'Aria' }),
      },
    );
    assert.equal(kConsultRes.status, 200);
    const kConsulted = (await kConsultRes.json()) as {
      doc: { usageCount: number };
    };
    assert.equal(kConsulted.doc.usageCount, 1);

    const kUpdateRes = await fetch(
      `${baseUrl}/api/knowledge/${kCreated.doc.id}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned: true }),
      },
    );
    assert.equal(kUpdateRes.status, 200);

    const kDeleteRes = await fetch(
      `${baseUrl}/api/knowledge/${kCreated.doc.id}`,
      { method: 'DELETE' },
    );
    assert.equal(kDeleteRes.status, 200);

    // Upload a synthetic PPTX presentation & query it with Hybrid RAG
    const slideXml =
      '<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Q4 Deployment Checklist: Always run pnpm typecheck before merging.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
    const pptxBytes = zipSync({
      'ppt/slides/slide1.xml': Buffer.from(slideXml, 'utf8'),
    });
    const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-kdata-'));
    try {
      const uploadServer = createHqApiServer(db, { dataDir: tempDataDir });
      await new Promise<void>((resolve) => {
        uploadServer.listen(0, '127.0.0.1', resolve);
      });
      const uAddr = uploadServer.address();
      assert.ok(uAddr && typeof uAddr === 'object');
      const uBaseUrl = `http://127.0.0.1:${uAddr.port}`;

      const uploadRes = await fetch(`${uBaseUrl}/api/knowledge/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: 'Q4-Deployment-Deck.pptx',
          contentBase64: Buffer.from(pptxBytes).toString('base64'),
          category: 'runbooks',
          linkedServices: ['code-runner-worker'],
        }),
      });
      assert.equal(uploadRes.status, 201);
      const uploaded = (await uploadRes.json()) as {
        doc: { sourceType: string; chunkCount: number; contentMd: string };
      };
      assert.equal(uploaded.doc.sourceType, 'pptx');
      assert.ok(uploaded.doc.chunkCount >= 1);
      assert.match(uploaded.doc.contentMd, /pnpm typecheck/);

      const ragRes = await fetch(`${uBaseUrl}/api/knowledge/rag-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'Q4 deployment checklist typecheck before merging',
          topK: 3,
        }),
      });
      assert.equal(ragRes.status, 200);
      const ragBody = (await ragRes.json()) as {
        hits: Array<{ docTitle: string; sourceType: string; heading: string | null }>;
      };
      assert.ok(ragBody.hits.length >= 1);
      assert.equal(ragBody.hits[0]?.sourceType, 'pptx');
      assert.equal(ragBody.hits[0]?.heading, 'Slide 1');

      await new Promise<void>((resolve, reject) => {
        uploadServer.close((err) => (err ? reject(err) : resolve()));
      });
    } finally {
      fs.rmSync(tempDataDir, { recursive: true, force: true });
    }
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('HQ API OmniRoute endpoints test connection, discover models, and run RAG-augmented chat', async () => {
  let capturedSystemPrompt = '';
  const mockGateway = http.createServer(async (req, res) => {
    const url = req.url ?? '/';
    if (req.method === 'GET' && url === '/v1/models') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          data: [
            { id: 'auto', owned_by: 'omniroute' },
            { id: 'anthropic/claude-sonnet-4', owned_by: 'anthropic' },
          ],
        }),
      );
      return;
    }
    if (req.method === 'POST' && url === '/v1/chat/completions') {
      const chunks: Buffer[] = [];
      for await (const c of req) {
        chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        model: string;
        messages: Array<{ role: string; content: string }>;
      };
      capturedSystemPrompt =
        parsed.messages.find((m) => m.role === 'system')?.content ?? '';
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          model: 'anthropic/claude-sonnet-4',
          choices: [
            {
              message: {
                content: 'Worktree check passed via OmniRoute!',
              },
            },
          ],
          usage: {
            prompt_tokens: 120,
            completion_tokens: 34,
            total_tokens: 154,
          },
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => {
    mockGateway.listen(0, '127.0.0.1', resolve);
  });
  const gwAddr = mockGateway.address();
  assert.ok(gwAddr && typeof gwAddr === 'object');
  const gwBaseUrl = `http://127.0.0.1:${gwAddr.port}/v1`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-omni-'));
  const envFilePath = path.join(tempDir, '.env');
  fs.writeFileSync(
    envFilePath,
    `OMNIROUTE_BASE_URL=${gwBaseUrl}\nOMNIROUTE_DEFAULT_MODEL=auto\n`,
    'utf8',
  );
  const db = openDatabase(':memory:');
  const server = createHqApiServer(db, { envFilePath });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const testRes = await fetch(`${baseUrl}/api/omniroute/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseUrl: gwBaseUrl }),
    });
    assert.equal(testRes.status, 200);
    const testBody = (await testRes.json()) as {
      ok: boolean;
      models: Array<{ id: string }>;
    };
    assert.equal(testBody.ok, true);
    assert.deepEqual(
      testBody.models.map((m) => m.id),
      ['auto', 'anthropic/claude-sonnet-4'],
    );

    const chatRes = await fetch(`${baseUrl}/api/omniroute/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentName: 'claude-code-worker',
        serviceName: 'code-runner-worker',
        prompt: 'How should we handle git worktree isolation and HITL?',
        useRag: true,
      }),
    });
    assert.equal(chatRes.status, 200);
    const chatBody = (await chatRes.json()) as {
      ok: boolean;
      reply: string;
      model: string;
      usage: { totalTokens: number };
      ragHits: Array<{ docTitle: string }>;
    };
    assert.equal(chatBody.ok, true);
    assert.equal(chatBody.reply, 'Worktree check passed via OmniRoute!');
    assert.equal(chatBody.model, 'anthropic/claude-sonnet-4');
    assert.equal(chatBody.usage.totalTokens, 154);
    assert.ok(chatBody.ragHits.length >= 1);
    assert.match(capturedSystemPrompt, /Relevant Knowledge Hub context/i);

    const events = db.telemetry.listRecent(10);
    assert.ok(events.some((e) => e.eventType === 'omniroute.completion'));
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    await new Promise<void>((resolve, reject) => {
      mockGateway.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('HQ API /api/env/auto-detect fills local paths/secrets, open-portal enforces allowlist, and verifiers auto-fill', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-wizard-'));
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
    const detectRes = await fetch(`${baseUrl}/api/env/auto-detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ applyAndSave: true }),
    });
    assert.equal(detectRes.status, 200);
    const detectBody = (await detectRes.json()) as {
      saved: boolean;
      suggestedValues: Record<string, string>;
      checks: Array<{ id: string; ok: boolean }>;
      state: { exists: boolean; values: Record<string, string> };
    };
    assert.equal(detectBody.saved, true);
    assert.equal(detectBody.state.exists, true);
    assert.ok(detectBody.checks.length >= 5);
    assert.ok(
      (detectBody.state.values['ZALO_WEBHOOK_SECRET'] ?? '').length >= 32,
    );
    assert.ok(
      (detectBody.state.values['MESSENGER_VERIFY_TOKEN'] ?? '').length >= 32,
    );

    const badPortalRes = await fetch(`${baseUrl}/api/env/open-portal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ portalId: 'evil-site' }),
    });
    assert.equal(badPortalRes.status, 400);

    const bbRes = await verifyBitbucketCredentials(
      { accessToken: 'bb-tok' },
      (async (input: string | URL | Request) => {
        const u = String(input);
        if (u.includes('/workspaces')) {
          return new Response(
            JSON.stringify({
              values: [{ slug: 'acme-studio', name: 'Acme Studio' }],
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({ username: 'thatnguyen', display_name: 'That Nguyen' }),
          { status: 200 },
        );
      }) as typeof fetch,
    );
    assert.equal(bbRes.ok, true);
    assert.equal(bbRes.username, 'thatnguyen');
    assert.equal(bbRes.workspaces[0]?.slug, 'acme-studio');

    const atlRes = await verifyAtlassianCredentials(
      {
        url: 'acme.atlassian.net',
        username: 'dev@acme.com',
        apiToken: 'atl-tok',
        product: 'jira',
      },
      (async () =>
        new Response(
          JSON.stringify({
            displayName: 'Dev User',
            emailAddress: 'dev@acme.com',
          }),
          { status: 200 },
        )) as typeof fetch,
    );
    assert.equal(atlRes.ok, true);
    assert.equal(atlRes.normalizedUrl, 'https://acme.atlassian.net');
    assert.equal(atlRes.accountName, 'Dev User');

    let capturedAuth = '';
    let capturedEndpoint = '';
    const dcRes = await verifyAtlassianCredentials(
      {
        url: 'jira.schwarz',
        personalToken: 'pat-xyz',
        product: 'jira',
      },
      (async (input: string | URL | Request, init?: RequestInit) => {
        capturedEndpoint = String(input);
        const h = new Headers(init?.headers);
        capturedAuth = h.get('Authorization') ?? '';
        return new Response(
          JSON.stringify({
            name: 't.nguyen',
            displayName: 'That Nguyen',
            emailAddress: 't.nguyen@mail.schwarz',
          }),
          { status: 200 },
        );
      }) as typeof fetch,
    );
    assert.equal(dcRes.ok, true);
    assert.equal(dcRes.deployment, 'datacenter');
    assert.equal(dcRes.normalizedUrl, 'https://jira.schwarz');
    assert.equal(dcRes.username, 't.nguyen');
    assert.equal(capturedEndpoint, 'https://jira.schwarz/rest/api/2/myself');
    assert.equal(capturedAuth, 'Bearer pat-xyz');

    let bbDcEndpoint = '';
    const bbDcRes = await verifyBitbucketCredentials(
      { url: 'bitbucket.mgm-tp.com', accessToken: 'bb-pat' },
      (async (input: string | URL | Request) => {
        bbDcEndpoint = String(input);
        return new Response(
          JSON.stringify({
            values: [{ key: 'CORE', name: 'Core Platform' }],
          }),
          { status: 200 },
        );
      }) as typeof fetch,
    );
    assert.equal(bbDcRes.ok, true);
    assert.equal(bbDcRes.deployment, 'datacenter');
    assert.equal(bbDcRes.normalizedUrl, 'https://bitbucket.mgm-tp.com');
    assert.equal(bbDcRes.workspaces[0]?.slug, 'CORE');
    assert.equal(
      bbDcEndpoint,
      'https://bitbucket.mgm-tp.com/rest/api/1.0/projects?limit=25',
    );

    const jiraMail = classifyOutlookNotification({
      entryId: 'e-jira-1',
      folderName: 'Inbox',
      subject: '[JIRA] (SCHW-412) Mentioned you on API Gateway',
      senderName: 'Jira Schwarz',
      senderEmail: 'jira@jira.schwarz',
      receivedAt: new Date().toISOString(),
      unread: true,
      body: 'View issue at https://jira.schwarz/browse/SCHW-412',
    });
    assert.ok(jiraMail);
    assert.equal(jiraMail.platform, 'jira');
    assert.equal(jiraMail.priority, 'high');
    assert.deepEqual(jiraMail.issueKeys, ['SCHW-412']);
    assert.equal(jiraMail.linkUrl, 'https://jira.schwarz/browse/SCHW-412');

    const bbMail = classifyOutlookNotification({
      entryId: 'e-bb-1',
      folderName: 'Inbox',
      subject: 'Pull Request #88: Fix OAuth token refresh',
      senderName: 'Bitbucket',
      senderEmail: 'noreply@bitbucket.mgm-tp.com',
      receivedAt: new Date().toISOString(),
      unread: true,
      body: 'Review at https://bitbucket.mgm-tp.com/projects/CORE/repos/hq/pull-requests/88/overview',
    });
    assert.ok(bbMail);
    assert.equal(bbMail.platform, 'bitbucket');
    assert.deepEqual(bbMail.prNumbers, [88]);
    assert.match(bbMail.linkUrl ?? '', /bitbucket\.mgm-tp\.com/);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('HQ API PATCH /api/agents/:id renames an agent and resets when cleared', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vo-rename-test-'));
  const dbPath = path.join(tempDir, 'test.db');
  const db = openDatabase(dbPath);
  const seeded = db.village.seedDefaultsIfEmpty();
  const target = seeded.agents[0];
  assert.ok(target);
  const originalName = target.name;
  const server = createHqApiServer(db, {
    envFilePath: path.join(tempDir, '.env'),
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const renameRes = await fetch(
      `${baseUrl}/api/agents/${encodeURIComponent(target.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Checkout Bugfix' }),
      },
    );
    assert.equal(renameRes.status, 200);
    const renamed = (await renameRes.json()) as {
      ok: boolean;
      agent: { name: string; metadata: Record<string, unknown> };
    };
    assert.equal(renamed.ok, true);
    assert.equal(renamed.agent.name, 'Checkout Bugfix');
    assert.equal(renamed.agent.metadata.customName, 'Checkout Bugfix');
    assert.equal(renamed.agent.metadata.originalTitle, originalName);

    const resetRes = await fetch(
      `${baseUrl}/api/agents/${encodeURIComponent(target.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: null }),
      },
    );
    assert.equal(resetRes.status, 200);
    const resetBody = (await resetRes.json()) as {
      ok: boolean;
      agent: { name: string; metadata: Record<string, unknown> };
    };
    assert.equal(resetBody.ok, true);
    assert.equal(resetBody.agent.name, originalName);
    assert.equal(resetBody.agent.metadata.customName, null);

    const spriteRes = await fetch(
      `${baseUrl}/api/agents/${encodeURIComponent(target.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spriteId: 'mordekaiser' }),
      },
    );
    assert.equal(spriteRes.status, 200);
    const spriteBody = (await spriteRes.json()) as {
      ok: boolean;
      agent: { metadata: Record<string, unknown> };
    };
    assert.equal(spriteBody.ok, true);
    assert.equal(spriteBody.agent.metadata.customSpriteId, 'mordekaiser');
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
  // 1. 6 sessions all in Demacia receive 6 distinct champions, starting with garen & fiora
  const demaciaSix = assignUniqueChampions(
    Array.from({ length: 6 }, (_, i) => ({
      id: `dem-${i}`,
      regionChampions: ['garen', 'fiora'] as const,
    })),
  );
  const demValues = [...demaciaSix.values()];
  assert.equal(new Set(demValues).size, 6);
  assert.equal(demaciaSix.get('dem-0'), 'garen');
  assert.equal(demaciaSix.get('dem-1'), 'fiora');

  // 2. 10 sessions across mixed regions receive all 10 unique champions
  const mixedTen = assignUniqueChampions([
    { id: 's0', regionChampions: ['garen', 'fiora'] },
    { id: 's1', regionChampions: ['garen', 'fiora'] },
    { id: 's2', regionChampions: ['jax'] },
    { id: 's3', regionChampions: ['darius', 'riven'] },
    { id: 's4', regionChampions: ['darius', 'riven'] },
    { id: 's5', regionChampions: ['aatrox'] },
    { id: 's6', regionChampions: ['yasuo', 'sett', 'yone'] },
    { id: 's7', regionChampions: ['yasuo', 'sett', 'yone'] },
    { id: 's8', regionChampions: ['yasuo', 'sett', 'yone'] },
    { id: 's9', regionChampions: ['mordekaiser'] },
  ]);
  assert.equal(new Set(mixedTen.values()).size, 10);

  // 3. Explicit customSpriteId & pre-existing duplicate savedSpriteId get deduplicated
  const deduped = assignUniqueChampions([
    { id: 'a', regionChampions: ['garen', 'fiora'], savedSpriteId: 'garen' },
    { id: 'b', regionChampions: ['garen', 'fiora'], savedSpriteId: 'garen' },
    { id: 'c', regionChampions: ['jax'], customSpriteId: 'yasuo', savedSpriteId: 'jax' },
    { id: 'd', regionChampions: ['yasuo', 'sett'], savedSpriteId: 'yasuo' },
  ]);
  assert.equal(deduped.get('c'), 'yasuo');
  assert.equal(new Set(deduped.values()).size, 4);

  // 4. 12 sessions (> 10 pool) balance evenly: max 2 per champion, min 1
  const twelve = assignUniqueChampions(
    Array.from({ length: 12 }, (_, i) => ({
      id: `ov-${i}`,
      regionChampions: ['garen', 'fiora'] as const,
    })),
  );
  const counts = new Map<string, number>();
  for (const cid of twelve.values()) {
    counts.set(cid, (counts.get(cid) ?? 0) + 1);
  }
  assert.equal(counts.size, 10);
  assert.equal(Math.max(...counts.values()), 2);
  assert.equal(Math.min(...counts.values()), 1);
});

test('OpenCode sandbox bridge parses conversation IDs, live status, and transcript parts', () => {
  const validId = 'opencode:wfm-bsd-client-next-v3:ses_d72784f77ffeuexFgaUBWq2xCO';
  const parsed = parseOpencodeConversationId(validId);
  assert.deepEqual(parsed, {
    sandboxName: 'wfm-bsd-client-next-v3',
    sessionId: 'ses_d72784f77ffeuexFgaUBWq2xCO',
  });
  assert.equal(parseOpencodeConversationId('opencode:bad sandbox:ses_1'), null);
  assert.equal(parseOpencodeConversationId('agy:1234'), null);

  const nowMs = 1_797_672_350_000;
  const rawPayload = {
    session: {
      id: 'ses_d72784f77ffeuexFgaUBWq2xCO',
      title: 'TW1 Go and see feature implementation',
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
      {
        id: 'msg_2',
        timeCreated: nowMs - 40_000,
        timeUpdated: nowMs - 2_000,
        data: {
          role: 'assistant',
          mode: 'build',
          modelID: 'gemini-4-hydrogen',
          tokens: { input: 2907, output: 836, cache: { read: 162031 } },
          time: { created: nowMs - 40_000 },
        },
      },
    ],
    parts: [
      {
        id: 'prt_1',
        messageId: 'msg_1',
        timeCreated: nowMs - 55_000,
        timeUpdated: nowMs - 55_000,
        data: { type: 'text', text: 'Reimplement TW1 Go and see' },
      },
      {
        id: 'prt_2',
        messageId: 'msg_2',
        timeCreated: nowMs - 38_000,
        timeUpdated: nowMs - 38_000,
        data: { type: 'reasoning', text: 'Checking liveSalesDataSelector' },
      },
      {
        id: 'prt_3',
        messageId: 'msg_2',
        timeCreated: nowMs - 30_000,
        timeUpdated: nowMs - 25_000,
        data: {
          type: 'tool',
          tool: 'edit',
          state: {
            status: 'completed',
            title: 'client/src/config/constants.ts',
            input: { filePath: '/c/Users/local_thatnguyen/Projects/wfm-bsd-client-next/client/src/config/constants.ts' },
            output: 'Applied edit',
          },
        },
      },
      {
        id: 'prt_4',
        messageId: 'msg_2',
        timeCreated: nowMs - 5_000,
        timeUpdated: nowMs - 2_000,
        data: {
          type: 'tool',
          tool: 'bash',
          state: {
            status: 'running',
            title: 'npm run compile && npx vitest run',
            input: { command: 'npm run compile && npx vitest run' },
          },
        },
      },
    ],
    todos: [
      { content: 'Update constants and selectors', status: 'completed' },
      { content: 'Run vitest regression suite', status: 'in_progress' },
    ],
    nowMs,
  };

  const live = deriveOpencodeLiveStatus(rawPayload, 'wfm-bsd-client-next-v3');
  assert.equal(live.status, 'working');
  assert.equal(live.isRunning, true);
  assert.equal(live.currentTicket, 'Working: Run vitest regression suite');

  const transcript = parseOpencodeTranscriptPayload(
    validId,
    'C:\\Users\\local_thatnguyen\\Projects\\wfm-bsd-client-next',
    rawPayload,
    40,
  );
  assert.equal(transcript.exists, true);
  assert.equal(transcript.latestModel, 'gemini-4-hydrogen');
  assert.equal(transcript.entries.length, 2);
  assert.equal(transcript.entries[0]?.kind, 'user');
  assert.equal(transcript.entries[1]?.kind, 'assistant');
  assert.equal(transcript.entries[1]?.thinking, 'Checking liveSalesDataSelector');
  assert.equal(transcript.entries[1]?.toolCalls?.length, 2);
  assert.equal(transcript.entries[1]?.toolCalls?.[0]?.status, 'DONE');
  assert.equal(transcript.entries[1]?.toolCalls?.[1]?.status, 'RUNNING');
  assert.equal(transcript.latestChecklist.length, 2);
  assert.equal(transcript.latestChecklist[0]?.status, 'done');
  assert.equal(transcript.latestChecklist[1]?.status, 'in_progress');
});

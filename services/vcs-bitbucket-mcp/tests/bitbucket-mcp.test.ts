import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { openDatabase } from '@virtual-office/shared-db';
import { BitbucketClient } from '../src/bitbucket-client.js';
import { createBitbucketMcpServer } from '../src/server.js';

test('BitbucketClient lists PRs, fetches diffs/comments, and posts comments via native fetch', async () => {
  const calls: Array<{ url: string; method: string }> = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    calls.push({ url, method });

    if (url.endsWith('/diff')) {
      return new Response('diff --git a/a.ts b/a.ts\n+const x = 1;', {
        status: 200,
      });
    }
    if (url.includes('/comments') && method === 'GET') {
      return Response.json({
        values: [
          {
            id: 10,
            user: { display_name: 'Reviewer' },
            content: { raw: 'Nit: rename variable' },
            created_on: '2026-01-01T00:00:00Z',
          },
        ],
      });
    }
    if (url.includes('/comments') && method === 'POST') {
      return Response.json({
        id: 55,
        content: { raw: 'Looks good' },
        links: { html: { href: 'https://bitbucket.org/acme/api/pull-requests/7#comment-55' } },
      });
    }
    return Response.json({
      values: [
        {
          id: 7,
          title: 'Add healthcheck',
          state: 'OPEN',
          author: { display_name: 'Dev' },
          source: { branch: { name: 'feat/health' } },
          destination: { branch: { name: 'main' } },
          links: { html: { href: 'https://bitbucket.org/acme/api/pull-requests/7' } },
          created_on: '2026-01-01T00:00:00Z',
          updated_on: '2026-01-01T00:00:00Z',
        },
      ],
    });
  };

  const client = new BitbucketClient({
    accessToken: 'secret-token',
    fetchImpl: fakeFetch,
  });

  const prs = await client.listPrs({ workspace: 'acme', repoSlug: 'api' });
  assert.equal(prs.length, 1);
  assert.equal(prs[0]?.id, 7);

  const diff = await client.getDiff({
    workspace: 'acme',
    repoSlug: 'api',
    prId: 7,
  });
  assert.match(diff.diff, /\+const x = 1;/);

  const comments = await client.getComments({
    workspace: 'acme',
    repoSlug: 'api',
    prId: 7,
  });
  assert.equal(comments[0]?.author, 'Reviewer');

  const posted = await client.postComment({
    workspace: 'acme',
    repoSlug: 'api',
    prId: 7,
    content: 'Looks good',
  });
  assert.equal(posted.id, 55);
  assert.equal(calls.length, 4);
});

test('MCP server enforces strict HITL gate on post_comment and execute_approved_comment', async () => {
  let postCallCount = 0;
  const fakeFetch: typeof fetch = async (_input, init) => {
    if (init?.method === 'POST') {
      postCallCount += 1;
      return Response.json({
        id: 88,
        content: { raw: 'Approved comment' },
        links: { html: { href: 'https://bitbucket.org/acme/api/pull-requests/9#comment-88' } },
      });
    }
    return Response.json({ values: [] });
  };

  const db = openDatabase(':memory:');
  const client = new BitbucketClient({
    accessToken: 'tok',
    fetchImpl: fakeFetch,
  });
  const server = createBitbucketMcpServer({
    db,
    client,
    defaultWorkspace: 'acme',
  });

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const mcpClient = new Client({ name: 'test-client', version: '0.1.0' });

  await Promise.all([
    server.connect(serverTransport),
    mcpClient.connect(clientTransport),
  ]);

  try {
    // 1. post_comment must queue in SQLite and NOT call Bitbucket POST
    const queuedRes = await mcpClient.callTool({
      name: 'post_comment',
      arguments: {
        repoSlug: 'api',
        prId: 9,
        content: 'Approved comment',
      },
    });
    const queuedText = (
      queuedRes.content as Array<{ type: string; text: string }>
    )[0]?.text;
    assert.ok(queuedText);
    const queuedJson = JSON.parse(queuedText) as {
      status: string;
      pendingActionId: string;
    };
    assert.equal(queuedJson.status, 'pending_approval');
    assert.equal(postCallCount, 0);

    // 2. execute_approved_comment must refuse while pending
    const refusedRes = await mcpClient.callTool({
      name: 'execute_approved_comment',
      arguments: { pendingActionId: queuedJson.pendingActionId },
    });
    assert.equal(refusedRes.isError, true);
    assert.equal(postCallCount, 0);

    // 3. Approve in SQLite, then execute_approved_comment succeeds
    db.pendingActions.decide(queuedJson.pendingActionId, {
      decision: 'approved',
      decidedBy: 'test-human',
    });

    const execRes = await mcpClient.callTool({
      name: 'execute_approved_comment',
      arguments: { pendingActionId: queuedJson.pendingActionId },
    });
    assert.notEqual(execRes.isError, true);
    assert.equal(postCallCount, 1);

    const finalAction = db.pendingActions.getById(queuedJson.pendingActionId);
    assert.equal(finalAction?.status, 'executed');
  } finally {
    await mcpClient.close();
    await server.close();
    db.close();
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { openDatabase } from '../src/index.js';

test('openDatabase initializes tables and supports pendingActions HITL lifecycle', () => {
  const db = openDatabase(':memory:');
  try {
    const created = db.pendingActions.create({
      actionType: 'bitbucket.post_comment',
      sourceService: 'vcs-bitbucket-mcp',
      title: 'Comment on PR #12',
      summary: 'Suggest extracting retry helper',
      payload: { workspace: 'acme', repoSlug: 'core', prId: 12, content: 'LGTM' },
      previewType: 'diff',
      previewContent: '+ retryWithBackoff()',
      riskLevel: 'medium',
    });

    assert.equal(created.status, 'pending');
    assert.equal(db.pendingActions.listPendingWithoutTelegramMessage().length, 1);

    const attached = db.pendingActions.attachTelegramMessage(
      created.id,
      '12345',
      99,
    );
    assert.equal(attached?.telegramChatId, '12345');
    assert.equal(attached?.telegramMessageId, 99);
    assert.equal(db.pendingActions.listPendingWithoutTelegramMessage().length, 0);

    // First decision succeeds atomically
    const first = db.pendingActions.decide(created.id, {
      decision: 'approved',
      decidedBy: 'telegram:12345',
    });
    assert.equal(first.updated, true);
    assert.equal(first.action?.status, 'approved');

    // Second decision is rejected atomically (idempotent race guard)
    const second = db.pendingActions.decide(created.id, {
      decision: 'rejected',
      decidedBy: 'hq-ui',
    });
    assert.equal(second.updated, false);
    assert.equal(second.action?.status, 'approved');

    const executed = db.pendingActions.markExecuted(created.id, { commentId: 777 });
    assert.equal(executed?.status, 'executed');
    assert.deepEqual(executed?.executionResult, { commentId: 777 });
  } finally {
    db.close();
  }
});

test('agentRuns.recordUsage increments run totals and writes telemetry without double-counting', () => {
  const db = openDatabase(':memory:');
  try {
    const run = db.agentRuns.create({
      agentName: 'claude-worker-1',
      serviceName: 'code-runner-worker',
      taskTitle: 'Fix pagination bug',
      model: 'claude-sonnet-4',
    });

    db.agentRuns.recordUsage(run.id, {
      inputTokens: 1200,
      outputTokens: 350,
      costUsd: 0.012,
    });

    db.agentRuns.update(run.id, { status: 'completed' });

    const summary = db.telemetry.getTodaySummary();
    assert.equal(summary.inputTokens, 1200);
    assert.equal(summary.outputTokens, 350);
    assert.equal(summary.totalTokens, 1550);
    assert.ok(Math.abs(summary.costUsd - 0.012) < 1e-9);
    assert.equal(summary.completedRunsToday, 1);
    assert.equal(summary.activeRunsCount, 0);
  } finally {
    db.close();
  }
});

test('inboxMessages.upsert deduplicates by (platform, externalId) and mediaJobs tracks stages', () => {
  const db = openDatabase(':memory:');
  try {
    const first = db.inboxMessages.upsert({
      platform: 'zalo',
      externalId: 'zalo_1',
      threadId: 'thread_1',
      senderId: 'u_1',
      senderName: 'Minh',
      body: 'Initial text',
    });
    const second = db.inboxMessages.upsert({
      platform: 'zalo',
      externalId: 'zalo_1',
      threadId: 'thread_1',
      senderId: 'u_1',
      senderName: 'Minh',
      body: 'Updated text',
    });
    assert.equal(first.id, second.id);
    assert.equal(second.body, 'Updated text');
    assert.equal(db.inboxMessages.list().length, 1);

    const job = db.mediaJobs.create({ sourcePath: './media/inbox/demo.mp4' });
    const updatedJob = db.mediaJobs.update(job.id, {
      stage: 'render',
      status: 'processing',
    });
    assert.equal(updatedJob?.stage, 'render');
    assert.equal(updatedJob?.status, 'processing');

    const snapshot = db.getDashboardSnapshot();
    assert.equal(snapshot.mediaJobs.length, 1);
    assert.equal(snapshot.inboxMessages.length, 1);
  } finally {
    db.close();
  }
});

test('knowledge repository seeds defaults, searches, logs consultations, and deletes cleanly', () => {
  const db = openDatabase(':memory:');
  try {
    const seeded = db.knowledge.seedDefaultsIfEmpty();
    assert.equal(seeded.length, 4);

    // Calling seedDefaultsIfEmpty again is idempotent
    assert.equal(db.knowledge.seedDefaultsIfEmpty().length, 4);

    const created = db.knowledge.create({
      title: 'Bitbucket Retry Strategy',
      category: 'decisions',
      summary: 'Exponential backoff capped at 5s',
      contentMd: '# Retry\nUse 5s cap.',
      tags: ['bitbucket', 'resilience'],
      linkedServices: ['vcs-bitbucket-mcp'],
      pinned: true,
    });
    assert.equal(created.slug, 'bitbucket-retry-strategy');
    assert.equal(created.pinned, true);

    const filtered = db.knowledge.list({
      query: 'backoff',
      serviceName: 'vcs-bitbucket-mcp',
    });
    assert.equal(filtered.length, 1);

    const consulted = db.knowledge.recordConsultation(created.id, 'Aria');
    assert.equal(consulted?.usageCount, 1);

    const events = db.telemetry.listRecent(10);
    assert.ok(events.some((e) => e.eventType === 'knowledge.consulted'));

    assert.equal(db.knowledge.delete(created.id), true);
    assert.equal(db.knowledge.getById(created.id), null);

    // Hybrid RAG retrieval across chunked FTS5 BM25 + Vector similarity
    const ragMedia = db.knowledge.ragSearch({
      query: "what's the 9:16 / .ass ffmpeg caption pipeline?",
      topK: 3,
    });
    assert.ok(ragMedia.totalChunksIndexed >= 4);
    assert.ok(ragMedia.hits.length >= 1);
    assert.equal(ragMedia.hits[0]?.docTitle, '9:16 Vertical Media & Caption Pipeline');
    assert.match(ragMedia.assembledContext, /\[Source 1:/);

    const ragHitl = db.knowledge.ragSearch({
      query: 'human approval required before bitbucket comment',
      topK: 3,
    });
    assert.equal(ragHitl.hits[0]?.docTitle, 'HITL Approval Policy & Safety Gate');
  } finally {
    db.close();
  }
});

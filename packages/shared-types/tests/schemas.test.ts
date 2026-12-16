import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ApprovalDecisionRequestBodySchema,
  ApprovalRequestSchema,
  CommsMessageSchema,
  CreateAgentRunSchema,
  CreateMediaJobSchema,
  CreateTelemetryEventSchema,
} from '../src/index.js';

test('ApprovalRequestSchema validates and applies defaults', () => {
  const parsed = ApprovalRequestSchema.parse({
    actionType: 'bitbucket.post_comment',
    sourceService: 'vcs-bitbucket-mcp',
    title: 'Post review comment on PR #42',
    summary: 'Add null-check suggestion in auth handler',
    payload: { workspace: 'acme', repoSlug: 'api', prId: 42 },
  });

  assert.equal(parsed.previewType, 'json');
  assert.equal(parsed.riskLevel, 'medium');
  assert.deepEqual(parsed.payload, { workspace: 'acme', repoSlug: 'api', prId: 42 });
});

test('ApprovalDecisionRequestBodySchema defaults decidedBy to hq-ui', () => {
  const parsed = ApprovalDecisionRequestBodySchema.parse({
    decision: 'approved',
  });
  assert.equal(parsed.decidedBy, 'hq-ui');
});

test('CommsMessageSchema validates normalized message', () => {
  const parsed = CommsMessageSchema.parse({
    id: 'msg_1',
    platform: 'telegram',
    externalId: 'tg_999',
    threadId: 'chat_1',
    senderId: 'user_1',
    senderName: 'Alice',
    direction: 'inbound',
    contentType: 'voice',
    body: 'Voice note received',
    mediaPath: '/tmp/voice.ogg',
    triageStatus: 'unread',
    priority: 'normal',
    draftReply: null,
    raw: { duration: 4 },
    receivedAt: new Date().toISOString(),
  });
  assert.equal(parsed.platform, 'telegram');
  assert.equal(parsed.contentType, 'voice');
});

test('CreateAgentRunSchema, CreateMediaJobSchema, CreateTelemetryEventSchema apply defaults', () => {
  const run = CreateAgentRunSchema.parse({
    agentName: 'claude-worker-1',
    serviceName: 'code-runner-worker',
    taskTitle: 'Implement OAuth refresh',
  });
  assert.equal(run.status, 'running');
  assert.equal(run.inputTokens, 0);

  const media = CreateMediaJobSchema.parse({
    sourcePath: './media/inbox/clip.mp4',
  });
  assert.equal(media.stage, 'ingest');
  assert.equal(media.status, 'queued');

  const event = CreateTelemetryEventSchema.parse({
    serviceName: 'vcs-bitbucket-mcp',
    eventType: 'mcp.tool_call',
  });
  assert.equal(event.costUsd, 0);
});

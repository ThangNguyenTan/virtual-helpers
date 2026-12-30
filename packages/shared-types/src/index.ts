import { z } from 'zod';

// ============================================================================
// Comms Triage Schemas
// ============================================================================

export const CommsPlatformSchema = z.enum([
  'telegram',
  'zalo',
  'messenger',
  'jira',
  'bitbucket',
  'outlook',
]);
export type CommsPlatform = z.infer<typeof CommsPlatformSchema>;

export const CommsDirectionSchema = z.enum(['inbound', 'outbound']);
export type CommsDirection = z.infer<typeof CommsDirectionSchema>;

export const CommsContentTypeSchema = z.enum(['text', 'voice', 'image', 'file']);
export type CommsContentType = z.infer<typeof CommsContentTypeSchema>;

export const CommsTriageStatusSchema = z.enum(['unread', 'triaged', 'drafted', 'archived']);
export type CommsTriageStatus = z.infer<typeof CommsTriageStatusSchema>;

export const CommsPrioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);
export type CommsPriority = z.infer<typeof CommsPrioritySchema>;

export const CreateCommsMessageSchema = z.object({
  platform: CommsPlatformSchema,
  externalId: z.string().min(1),
  threadId: z.string().min(1),
  senderId: z.string().min(1),
  senderName: z.string().min(1),
  direction: CommsDirectionSchema.default('inbound'),
  contentType: CommsContentTypeSchema.default('text'),
  body: z.string(),
  mediaPath: z.string().nullable().optional(),
  triageStatus: CommsTriageStatusSchema.default('unread'),
  priority: CommsPrioritySchema.default('normal'),
  draftReply: z.string().nullable().optional(),
  raw: z.record(z.string(), z.unknown()).default({}),
  receivedAt: z.string().optional(),
});
export type CreateCommsMessage = z.input<typeof CreateCommsMessageSchema>;

export const CommsMessageSchema = z.object({
  id: z.string().min(1),
  platform: CommsPlatformSchema,
  externalId: z.string().min(1),
  threadId: z.string().min(1),
  senderId: z.string().min(1),
  senderName: z.string().min(1),
  direction: CommsDirectionSchema,
  contentType: CommsContentTypeSchema,
  body: z.string(),
  mediaPath: z.string().nullable(),
  triageStatus: CommsTriageStatusSchema,
  priority: CommsPrioritySchema,
  draftReply: z.string().nullable(),
  raw: z.record(z.string(), z.unknown()),
  receivedAt: z.string(),
});
export type CommsMessage = z.infer<typeof CommsMessageSchema>;

// ============================================================================
// Human-in-the-Loop (HITL) Approval Schemas
// ============================================================================

export const PreviewTypeSchema = z.enum(['diff', 'markdown', 'message', 'media', 'json']);
export type PreviewType = z.infer<typeof PreviewTypeSchema>;

export const RiskLevelSchema = z.enum(['low', 'medium', 'high']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const PendingActionStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'executed',
  'failed',
  'expired',
]);
export type PendingActionStatus = z.infer<typeof PendingActionStatusSchema>;

export const ApprovalRequestSchema = z.object({
  actionType: z.string().min(1),
  sourceService: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  previewType: PreviewTypeSchema.default('json'),
  previewContent: z.string().nullable().optional(),
  riskLevel: RiskLevelSchema.default('medium'),
  callbackUrl: z.string().url().nullable().optional(),
});
export type ApprovalRequest = z.input<typeof ApprovalRequestSchema>;

export const PendingActionSchema = z.object({
  id: z.string().min(1),
  actionType: z.string().min(1),
  sourceService: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  previewType: PreviewTypeSchema,
  previewContent: z.string().nullable(),
  riskLevel: RiskLevelSchema,
  status: PendingActionStatusSchema,
  callbackUrl: z.string().nullable(),
  telegramChatId: z.string().nullable(),
  telegramMessageId: z.number().int().nullable(),
  decidedBy: z.string().nullable(),
  decisionNote: z.string().nullable(),
  executionResult: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
  executedAt: z.string().nullable(),
});
export type PendingAction = z.infer<typeof PendingActionSchema>;

export const ApprovalDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  decidedBy: z.string().min(1),
  decisionNote: z.string().optional(),
});
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const ApprovalDecisionRequestBodySchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  decidedBy: z.string().min(1).default('hq-ui'),
  decisionNote: z.string().optional(),
});
export type ApprovalDecisionRequestBody = z.input<typeof ApprovalDecisionRequestBodySchema>;

// ============================================================================
// Agent Runs & Worker Floor Schemas
// ============================================================================

export const AgentRunStatusSchema = z.enum([
  'queued',
  'running',
  'waiting_approval',
  'completed',
  'failed',
]);
export type AgentRunStatus = z.infer<typeof AgentRunStatusSchema>;

export const CreateAgentRunSchema = z.object({
  agentName: z.string().min(1),
  serviceName: z.string().min(1),
  taskTitle: z.string().min(1),
  status: AgentRunStatusSchema.default('running'),
  model: z.string().nullable().optional(),
  inputTokens: z.number().int().nonnegative().default(0),
  outputTokens: z.number().int().nonnegative().default(0),
  cachedTokens: z.number().int().nonnegative().default(0),
  costUsd: z.number().nonnegative().default(0),
  worktreePath: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  errorMessage: z.string().nullable().optional(),
});
export type CreateAgentRun = z.input<typeof CreateAgentRunSchema>;

export const UpdateAgentRunSchema = z.object({
  status: AgentRunStatusSchema.optional(),
  model: z.string().nullable().optional(),
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  cachedTokens: z.number().int().nonnegative().optional(),
  costUsd: z.number().nonnegative().optional(),
  worktreePath: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  errorMessage: z.string().nullable().optional(),
  finishedAt: z.string().nullable().optional(),
});
export type UpdateAgentRun = z.infer<typeof UpdateAgentRunSchema>;

export const AgentRunSchema = z.object({
  id: z.string().min(1),
  agentName: z.string().min(1),
  serviceName: z.string().min(1),
  taskTitle: z.string().min(1),
  status: AgentRunStatusSchema,
  model: z.string().nullable(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cachedTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  worktreePath: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  errorMessage: z.string().nullable(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  updatedAt: z.string(),
});
export type AgentRun = z.infer<typeof AgentRunSchema>;

// ============================================================================
// Media Pipeline Schemas
// ============================================================================

export const MediaJobStageSchema = z.enum([
  'ingest',
  'auto_editor',
  'transcribe',
  'render',
  'ready_for_approval',
  'published',
]);
export type MediaJobStage = z.infer<typeof MediaJobStageSchema>;

export const MediaJobStatusSchema = z.enum(['queued', 'processing', 'completed', 'failed']);
export type MediaJobStatus = z.infer<typeof MediaJobStatusSchema>;

export const CreateMediaJobSchema = z.object({
  sourcePath: z.string().min(1),
  stage: MediaJobStageSchema.default('ingest'),
  status: MediaJobStatusSchema.default('queued'),
  cleanedVideoPath: z.string().nullable().optional(),
  transcriptPath: z.string().nullable().optional(),
  assSubtitlePath: z.string().nullable().optional(),
  outputVerticalPath: z.string().nullable().optional(),
  durationSeconds: z.number().nonnegative().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type CreateMediaJob = z.input<typeof CreateMediaJobSchema>;

export const UpdateMediaJobSchema = z.object({
  stage: MediaJobStageSchema.optional(),
  status: MediaJobStatusSchema.optional(),
  cleanedVideoPath: z.string().nullable().optional(),
  transcriptPath: z.string().nullable().optional(),
  assSubtitlePath: z.string().nullable().optional(),
  outputVerticalPath: z.string().nullable().optional(),
  durationSeconds: z.number().nonnegative().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type UpdateMediaJob = z.infer<typeof UpdateMediaJobSchema>;

export const MediaJobSchema = z.object({
  id: z.string().min(1),
  sourcePath: z.string().min(1),
  stage: MediaJobStageSchema,
  status: MediaJobStatusSchema,
  cleanedVideoPath: z.string().nullable(),
  transcriptPath: z.string().nullable(),
  assSubtitlePath: z.string().nullable(),
  outputVerticalPath: z.string().nullable(),
  durationSeconds: z.number().nonnegative().nullable(),
  errorMessage: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MediaJob = z.infer<typeof MediaJobSchema>;

// ============================================================================
// Telemetry & Dashboard Snapshot Schemas
// ============================================================================

export const CreateTelemetryEventSchema = z.object({
  serviceName: z.string().min(1),
  agentRunId: z.string().nullable().optional(),
  eventType: z.string().min(1),
  model: z.string().nullable().optional(),
  inputTokens: z.number().int().nonnegative().default(0),
  outputTokens: z.number().int().nonnegative().default(0),
  costUsd: z.number().nonnegative().default(0),
  latencyMs: z.number().int().nonnegative().nullable().optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
});
export type CreateTelemetryEvent = z.input<typeof CreateTelemetryEventSchema>;

export const TelemetryEventSchema = z.object({
  id: z.string().min(1),
  serviceName: z.string().min(1),
  agentRunId: z.string().nullable(),
  eventType: z.string().min(1),
  model: z.string().nullable(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  latencyMs: z.number().int().nonnegative().nullable(),
  payload: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;

export const ServiceTelemetryBreakdownSchema = z.object({
  serviceName: z.string(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  eventCount: z.number().int().nonnegative(),
});
export type ServiceTelemetryBreakdown = z.infer<typeof ServiceTelemetryBreakdownSchema>;

export const TelemetrySummarySchema = z.object({
  dateUtc: z.string(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  activeRunsCount: z.number().int().nonnegative(),
  completedRunsToday: z.number().int().nonnegative(),
  failedRunsToday: z.number().int().nonnegative(),
  pendingApprovalsCount: z.number().int().nonnegative(),
  unreadInboxCount: z.number().int().nonnegative(),
  byService: z.array(ServiceTelemetryBreakdownSchema),
});
export type TelemetrySummary = z.infer<typeof TelemetrySummarySchema>;

export const DashboardSnapshotSchema = z.object({
  generatedAt: z.string(),
  summary: TelemetrySummarySchema,
  pendingActions: z.array(PendingActionSchema),
  agentRuns: z.array(AgentRunSchema),
  inboxMessages: z.array(CommsMessageSchema),
  mediaJobs: z.array(MediaJobSchema),
  recentTelemetry: z.array(TelemetryEventSchema),
});
export type DashboardSnapshot = z.infer<typeof DashboardSnapshotSchema>;

// ============================================================================
// Knowledge Hub Schemas
// ============================================================================

export const KnowledgeCategorySchema = z.enum([
  'playbooks',
  'architecture',
  'decisions',
  'brand_voice',
  'runbooks',
  'meeting_notes',
]);
export type KnowledgeCategory = z.infer<typeof KnowledgeCategorySchema>;

export const KnowledgeSourceTypeSchema = z.enum([
  'markdown',
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'html',
  'csv',
  'code',
  'text',
  'url',
]);
export type KnowledgeSourceType = z.infer<typeof KnowledgeSourceTypeSchema>;

export const CreateKnowledgeDocSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1).optional(),
  category: KnowledgeCategorySchema.default('playbooks'),
  sourceType: KnowledgeSourceTypeSchema.default('markdown'),
  fileName: z.string().nullable().optional(),
  mimeType: z.string().nullable().optional(),
  fileSizeBytes: z.number().int().nonnegative().nullable().optional(),
  storagePath: z.string().nullable().optional(),
  summary: z.string().min(1),
  contentMd: z.string().min(1),
  tags: z.array(z.string()).default([]),
  linkedServices: z.array(z.string()).default([]),
  author: z.string().min(1).default('human'),
  pinned: z.boolean().default(false),
});
export type CreateKnowledgeDoc = z.input<typeof CreateKnowledgeDocSchema>;

export const UpdateKnowledgeDocSchema = z.object({
  title: z.string().min(1).optional(),
  category: KnowledgeCategorySchema.optional(),
  summary: z.string().min(1).optional(),
  contentMd: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  linkedServices: z.array(z.string()).optional(),
  pinned: z.boolean().optional(),
});
export type UpdateKnowledgeDoc = z.infer<typeof UpdateKnowledgeDocSchema>;

export const KnowledgeDocSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  slug: z.string().min(1),
  category: KnowledgeCategorySchema,
  sourceType: KnowledgeSourceTypeSchema,
  fileName: z.string().nullable(),
  mimeType: z.string().nullable(),
  fileSizeBytes: z.number().int().nonnegative().nullable(),
  storagePath: z.string().nullable(),
  chunkCount: z.number().int().nonnegative(),
  summary: z.string(),
  contentMd: z.string(),
  tags: z.array(z.string()),
  linkedServices: z.array(z.string()),
  author: z.string().min(1),
  pinned: z.boolean(),
  usageCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type KnowledgeDoc = z.infer<typeof KnowledgeDocSchema>;

export const RagSearchHitSchema = z.object({
  chunkId: z.string().min(1),
  docId: z.string().min(1),
  docTitle: z.string(),
  docCategory: KnowledgeCategorySchema,
  sourceType: KnowledgeSourceTypeSchema,
  fileName: z.string().nullable(),
  heading: z.string().nullable(),
  content: z.string(),
  score: z.number().min(0),
  vectorScore: z.number().min(0),
  bm25Matched: z.boolean(),
  linkedServices: z.array(z.string()),
  tags: z.array(z.string()),
});
export type RagSearchHit = z.infer<typeof RagSearchHitSchema>;

export const RagSearchResponseSchema = z.object({
  query: z.string(),
  engine: z.string(),
  totalChunksIndexed: z.number().int().nonnegative(),
  hits: z.array(RagSearchHitSchema),
  assembledContext: z.string(),
});
export type RagSearchResponse = z.infer<typeof RagSearchResponseSchema>;

// ============================================================================
// Runeterra World Atlas & LoL Champion Constants (Single Source of Truth)
// ============================================================================

export const LOL_CHAMPION_IDS = [
  'garen',
  'yasuo',
  'fiora',
  'jax',
  'darius',
  'aatrox',
  'mordekaiser',
  'riven',
  'sett',
  'yone',
] as const;

export type LolChampionId = (typeof LOL_CHAMPION_IDS)[number];

export const LOL_CHAMPION_NAMES: Record<LolChampionId, string> = {
  garen: 'Garen',
  yasuo: 'Yasuo',
  fiora: 'Fiora',
  jax: 'Jax',
  darius: 'Darius',
  aatrox: 'Aatrox',
  mordekaiser: 'Mordekaiser',
  riven: 'Riven',
  sett: 'Sett',
  yone: 'Yone',
};

export type RuneterraRegionId =
  | 'demacia'
  | 'icathia'
  | 'noxus'
  | 'shurima'
  | 'ionia'
  | 'shadowisles';

export interface RuneterraRegionSlot {
  id: RuneterraRegionId;
  name: string;
  repo: string;
  aliases: ReadonlyArray<string>;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  champions: ReadonlyArray<LolChampionId>;
  spawns: ReadonlyArray<readonly [number, number]>;
}

export const RUNETERRA_REGION_SLOTS: ReadonlyArray<RuneterraRegionSlot> = [
  {
    id: 'demacia',
    name: 'Demacia',
    repo: 'Core HQ',
    aliases: ['virtualhelpers', 'virtual-helpers', 'virtualoffice', 'core', 'hq'],
    cx: 18,
    cy: 82,
    rx: 16,
    ry: 16,
    champions: ['garen', 'fiora'],
    spawns: [
      [5, -4],
      [8, 1],
      [1, -8],
      [10, -5],
      [4, 4],
    ],
  },
  {
    id: 'icathia',
    name: 'Icathia',
    repo: 'Tools & CLI',
    aliases: ['cli', 'tools', 'scripts', 'mcp'],
    cx: 32,
    cy: 58,
    rx: 13,
    ry: 13,
    champions: ['jax'],
    spawns: [
      [0, 2],
      [-3, 4],
      [4, 1],
      [-4, -2],
    ],
  },
  {
    id: 'noxus',
    name: 'Noxus',
    repo: 'Backend',
    aliases: ['api', 'server', 'backend', 'service', 'worker'],
    cx: 82,
    cy: 18,
    rx: 16,
    ry: 16,
    champions: ['darius', 'riven'],
    spawns: [
      [-5, 4],
      [-8, -1],
      [-1, 8],
      [-10, 5],
      [-4, -4],
    ],
  },
  {
    id: 'shurima',
    name: 'Shurima',
    repo: 'Docs & Labs',
    aliases: ['docs', 'archives', 'wiki', 'research', 'lab'],
    cx: 68,
    cy: 42,
    rx: 13,
    ry: 13,
    champions: ['aatrox'],
    spawns: [
      [0, -2],
      [3, -4],
      [-4, -1],
      [4, 2],
    ],
  },
  {
    id: 'ionia',
    name: 'Ionia',
    repo: 'Frontend',
    aliases: ['web', 'ui', 'client', 'frontend', 'app', 'mobile'],
    cx: 50,
    cy: 50,
    rx: 14,
    ry: 14,
    champions: ['yasuo', 'sett', 'yone'],
    spawns: [
      [-4, 4],
      [4, -4],
      [-2, -3],
      [3, 3],
      [0, 0],
    ],
  },
  {
    id: 'shadowisles',
    name: 'Shadow Isles',
    repo: 'Infra & Ops',
    aliases: ['infra', 'ops', 'devops', 'deploy', 'db'],
    cx: 26,
    cy: 26,
    rx: 13,
    ry: 13,
    champions: ['mordekaiser'],
    spawns: [
      [4, 3],
      [2, 6],
      [6, 1],
      [-3, 5],
    ],
  },
];

// ============================================================================
// Village Agents & Persistent Agent Chat Schemas (Local SQLite -> Supabase)
// ============================================================================

export const VillageAgentStatusSchema = z.enum(['working', 'idle', 'input', 'setup', 'alert']);
export type VillageAgentStatus = z.infer<typeof VillageAgentStatusSchema>;

export const VillageSeasonSchema = z.enum(['spring', 'summer', 'autumn', 'winter']);
export type VillageSeason = z.infer<typeof VillageSeasonSchema>;

export const AgentProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  occupation: z.string().min(1),
  aiRole: z.string().min(1),
  zone: z.string().min(1),
  serviceName: z.string().min(1),
  status: VillageAgentStatusSchema,
  currentTicket: z.string(),
  homeX: z.number(),
  homeY: z.number(),
  posX: z.number(),
  posY: z.number(),
  metadata: z.record(z.string(), z.unknown()),
  updatedAt: z.string(),
});
export type AgentProfile = z.infer<typeof AgentProfileSchema>;

export const AgentChatSenderSchema = z.enum(['user', 'agent', 'system']);
export type AgentChatSender = z.infer<typeof AgentChatSenderSchema>;

export const CreateAgentChatMessageSchema = z.object({
  agentId: z.string().min(1),
  sender: AgentChatSenderSchema.default('user'),
  content: z.string().min(1),
  model: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type CreateAgentChatMessage = z.input<typeof CreateAgentChatMessageSchema>;

export const AgentChatMessageSchema = z.object({
  id: z.string().min(1),
  agentId: z.string().min(1),
  sender: AgentChatSenderSchema,
  content: z.string().min(1),
  model: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type AgentChatMessage = z.infer<typeof AgentChatMessageSchema>;

export const VillageStateSchema = z.object({
  id: z.string().min(1),
  season: VillageSeasonSchema,
  gold: z.number().int(),
  selectedAgentId: z.string().nullable(),
  updatedAt: z.string(),
});
export type VillageState = z.infer<typeof VillageStateSchema>;

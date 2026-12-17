import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  type AgentChatMessage,
  type AgentProfile,
  type AgentRun,
  type AgentRunStatus,
  ApprovalDecisionSchema,
  ApprovalRequestSchema,
  type ApprovalDecision,
  type ApprovalRequest,
  type CommsMessage,
  type CommsPlatform,
  type CommsTriageStatus,
  type CreateAgentChatMessage,
  CreateAgentChatMessageSchema,
  type CreateAgentRun,
  CreateAgentRunSchema,
  type CreateCommsMessage,
  CreateCommsMessageSchema,
  type CreateKnowledgeDoc,
  CreateKnowledgeDocSchema,
  type CreateMediaJob,
  CreateMediaJobSchema,
  type CreateTelemetryEvent,
  CreateTelemetryEventSchema,
  type DashboardSnapshot,
  DashboardSnapshotSchema,
  type KnowledgeCategory,
  type KnowledgeDoc,
  type KnowledgeSourceType,
  type MediaJob,
  type MediaJobStatus,
  type PendingAction,
  type PendingActionStatus,
  type RagSearchHit,
  type RagSearchResponse,
  type ServiceTelemetryBreakdown,
  type SourceItem,
  type SourcePriority,
  type SourceSyncRun,
  type SourceType,
  type TelemetryEvent,
  type TelemetrySummary,
  type UpdateAgentRun,
  UpdateAgentRunSchema,
  type UpdateKnowledgeDoc,
  UpdateKnowledgeDocSchema,
  type UpdateMediaJob,
  UpdateMediaJobSchema,
  type UpsertSourceItem,
  UpsertSourceItemSchema,
  type VillageAgentStatus,
  type VillageSeason,
  type VillageState,
} from '@virtual-office/shared-types';
import {
  assembleRagContext,
  buildFtsQuery,
  chunkDocument,
  cosineSimilarity,
  embedTextLocal,
} from './rag.js';
import { applyMigrations } from './schema.js';

interface PendingActionRow {
  id: string;
  action_type: string;
  source_service: string;
  title: string;
  summary: string;
  payload_json: string;
  preview_type: PendingAction['previewType'];
  preview_content: string | null;
  risk_level: PendingAction['riskLevel'];
  status: PendingActionStatus;
  callback_url: string | null;
  telegram_chat_id: string | null;
  telegram_message_id: number | null;
  decided_by: string | null;
  decision_note: string | null;
  execution_result_json: string | null;
  created_at: string;
  decided_at: string | null;
  executed_at: string | null;
}

interface AgentRunRow {
  id: string;
  agent_name: string;
  service_name: string;
  task_title: string;
  status: AgentRunStatus;
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  cost_usd: number;
  worktree_path: string | null;
  metadata_json: string;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
  updated_at: string;
}

interface InboxMessageRow {
  id: string;
  platform: CommsPlatform;
  external_id: string;
  thread_id: string;
  sender_id: string;
  sender_name: string;
  direction: CommsMessage['direction'];
  content_type: CommsMessage['contentType'];
  body: string;
  media_path: string | null;
  triage_status: CommsTriageStatus;
  priority: CommsMessage['priority'];
  draft_reply: string | null;
  raw_json: string;
  received_at: string;
}

interface MediaJobRow {
  id: string;
  source_path: string;
  stage: MediaJob['stage'];
  status: MediaJobStatus;
  cleaned_video_path: string | null;
  transcript_path: string | null;
  ass_subtitle_path: string | null;
  output_vertical_path: string | null;
  duration_seconds: number | null;
  error_message: string | null;
  metadata_json: string;
  created_at: string;
  updated_at: string;
}

interface TelemetryEventRow {
  id: string;
  service_name: string;
  agent_run_id: string | null;
  event_type: string;
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  latency_ms: number | null;
  payload_json: string;
  created_at: string;
}

interface KnowledgeDocRow {
  id: string;
  title: string;
  slug: string;
  category: KnowledgeCategory;
  source_type: KnowledgeSourceType;
  file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  storage_path: string | null;
  chunk_count: number;
  summary: string;
  content_md: string;
  tags_json: string;
  linked_services_json: string;
  author: string;
  pinned: number;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

interface KnowledgeChunkJoinedRow {
  chunk_id: string;
  doc_id: string;
  chunk_index: number;
  heading: string | null;
  content: string;
  embedding_json: string;
  doc_title: string;
  doc_category: KnowledgeCategory;
  source_type: KnowledgeSourceType;
  file_name: string | null;
  tags_json: string;
  linked_services_json: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function parseJsonRecord(raw: string | null): Record<string, unknown> {
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return { value: parsed };
  } catch {
    return {};
  }
}

function mapPendingActionRow(row: PendingActionRow): PendingAction {
  return {
    id: row.id,
    actionType: row.action_type,
    sourceService: row.source_service,
    title: row.title,
    summary: row.summary,
    payload: parseJsonRecord(row.payload_json),
    previewType: row.preview_type,
    previewContent: row.preview_content,
    riskLevel: row.risk_level,
    status: row.status,
    callbackUrl: row.callback_url,
    telegramChatId: row.telegram_chat_id,
    telegramMessageId: row.telegram_message_id,
    decidedBy: row.decided_by,
    decisionNote: row.decision_note,
    executionResult: row.execution_result_json
      ? parseJsonRecord(row.execution_result_json)
      : null,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
    executedAt: row.executed_at,
  };
}

function mapAgentRunRow(row: AgentRunRow): AgentRun {
  return {
    id: row.id,
    agentName: row.agent_name,
    serviceName: row.service_name,
    taskTitle: row.task_title,
    status: row.status,
    model: row.model,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    cachedTokens: row.cached_tokens,
    costUsd: row.cost_usd,
    worktreePath: row.worktree_path,
    metadata: parseJsonRecord(row.metadata_json),
    errorMessage: row.error_message,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    updatedAt: row.updated_at,
  };
}

function mapInboxMessageRow(row: InboxMessageRow): CommsMessage {
  return {
    id: row.id,
    platform: row.platform,
    externalId: row.external_id,
    threadId: row.thread_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    direction: row.direction,
    contentType: row.content_type,
    body: row.body,
    mediaPath: row.media_path,
    triageStatus: row.triage_status,
    priority: row.priority,
    draftReply: row.draft_reply,
    raw: parseJsonRecord(row.raw_json),
    receivedAt: row.received_at,
  };
}

function mapMediaJobRow(row: MediaJobRow): MediaJob {
  return {
    id: row.id,
    sourcePath: row.source_path,
    stage: row.stage,
    status: row.status,
    cleanedVideoPath: row.cleaned_video_path,
    transcriptPath: row.transcript_path,
    assSubtitlePath: row.ass_subtitle_path,
    outputVerticalPath: row.output_vertical_path,
    durationSeconds: row.duration_seconds,
    errorMessage: row.error_message,
    metadata: parseJsonRecord(row.metadata_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTelemetryEventRow(row: TelemetryEventRow): TelemetryEvent {
  return {
    id: row.id,
    serviceName: row.service_name,
    agentRunId: row.agent_run_id,
    eventType: row.event_type,
    model: row.model,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    costUsd: row.cost_usd,
    latencyMs: row.latency_ms,
    payload: parseJsonRecord(row.payload_json),
    createdAt: row.created_at,
  };
}

function parseJsonStringArray(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
    return [];
  } catch {
    return [];
  }
}

function mapKnowledgeDocRow(row: KnowledgeDocRow): KnowledgeDoc {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    category: row.category,
    sourceType: row.source_type ?? 'markdown',
    fileName: row.file_name ?? null,
    mimeType: row.mime_type ?? null,
    fileSizeBytes: row.file_size_bytes ?? null,
    storagePath: row.storage_path ?? null,
    chunkCount: row.chunk_count ?? 0,
    summary: row.summary,
    contentMd: row.content_md,
    tags: parseJsonStringArray(row.tags_json),
    linkedServices: parseJsonStringArray(row.linked_services_json),
    author: row.author,
    pinned: row.pinned === 1,
    usageCount: row.usage_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'knowledge-doc';
}

export function resolveDbPath(explicitPath?: string): string {
  const target =
    explicitPath ??
    process.env.VIRTUAL_OFFICE_DB_PATH ??
    path.resolve(process.cwd(), 'data', 'virtual-office.db');

  if (target === ':memory:' || target.startsWith('file::memory:')) {
    return target;
  }

  const resolved = path.resolve(target);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  return resolved;
}

export interface DecideActionResult {
  updated: boolean;
  action: PendingAction | null;
}

export interface RecordRunUsageInput {
  inputTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  costUsd?: number;
  model?: string | null;
  latencyMs?: number | null;
}

export interface VirtualOfficeDb {
  dbPath: string;
  sqlite: Database.Database;
  close(): void;
  pendingActions: {
    create(input: ApprovalRequest): PendingAction;
    getById(id: string): PendingAction | null;
    list(options?: {
      status?: PendingActionStatus | 'all';
      limit?: number;
    }): PendingAction[];
    listPendingWithoutTelegramMessage(limit?: number): PendingAction[];
    attachTelegramMessage(
      id: string,
      chatId: string,
      messageId: number,
    ): PendingAction | null;
    decide(id: string, input: ApprovalDecision): DecideActionResult;
    markExecuted(
      id: string,
      result: Record<string, unknown>,
    ): PendingAction | null;
    markFailed(id: string, errorMessage: string): PendingAction | null;
  };
  agentRuns: {
    create(input: CreateAgentRun): AgentRun;
    update(id: string, patch: UpdateAgentRun): AgentRun | null;
    recordUsage(id: string, usage: RecordRunUsageInput): AgentRun | null;
    getById(id: string): AgentRun | null;
    list(options?: {
      status?: AgentRunStatus | 'all';
      limit?: number;
    }): AgentRun[];
    listActive(): AgentRun[];
  };
  inboxMessages: {
    upsert(input: CreateCommsMessage): CommsMessage;
    getById(id: string): CommsMessage | null;
    list(options?: {
      platform?: CommsPlatform | 'all';
      triageStatus?: CommsTriageStatus | 'all';
      limit?: number;
    }): CommsMessage[];
    updateTriage(
      id: string,
      patch: {
        triageStatus?: CommsTriageStatus;
        priority?: CommsMessage['priority'];
        draftReply?: string | null;
      },
    ): CommsMessage | null;
  };
  mediaJobs: {
    create(input: CreateMediaJob): MediaJob;
    update(id: string, patch: UpdateMediaJob): MediaJob | null;
    getById(id: string): MediaJob | null;
    list(options?: {
      status?: MediaJobStatus | 'all';
      limit?: number;
    }): MediaJob[];
  };
  telemetry: {
    record(input: CreateTelemetryEvent): TelemetryEvent;
    listRecent(limit?: number): TelemetryEvent[];
    getTodaySummary(): TelemetrySummary;
  };
  knowledge: {
    create(input: CreateKnowledgeDoc): KnowledgeDoc;
    update(id: string, patch: UpdateKnowledgeDoc): KnowledgeDoc | null;
    delete(id: string): boolean;
    getById(id: string): KnowledgeDoc | null;
    list(options?: {
      category?: KnowledgeCategory | 'all';
      query?: string;
      serviceName?: string;
      pinnedOnly?: boolean;
      limit?: number;
    }): KnowledgeDoc[];
    recordConsultation(id: string, agentName: string): KnowledgeDoc | null;
    reindexMissing(): number;
    ragSearch(options: {
      query: string;
      topK?: number;
      category?: KnowledgeCategory | 'all';
      serviceName?: string;
    }): RagSearchResponse;
    seedDefaultsIfEmpty(): KnowledgeDoc[];
  };
  sourceItems: {
    upsert(input: UpsertSourceItem): SourceItem;
    getById(id: string): SourceItem | null;
    list(options?: {
      sourceType?: SourceType | 'all';
      query?: string;
      limit?: number;
    }): SourceItem[];
    updateMetadata(
      id: string,
      patch: Record<string, unknown>,
      nextSummary?: string,
    ): SourceItem | null;
    countsBySource(): Record<string, number>;
    recordSyncRun(
      run: Omit<SourceSyncRun, 'lastSyncedAt'> & { lastSyncedAt?: string },
    ): SourceSyncRun;
    listSyncRuns(): SourceSyncRun[];
  };
  village: {
    seedDefaultsIfEmpty(): {
      state: VillageState;
      agents: AgentProfile[];
    };
    getState(): VillageState;
    updateState(patch: {
      season?: VillageSeason;
      gold?: number;
      selectedAgentId?: string | null;
    }): VillageState;
    listAgents(): AgentProfile[];
    getAgent(id: string): AgentProfile | null;
    updateAgent(
      id: string,
      patch: {
        name?: string;
        status?: VillageAgentStatus;
        currentTicket?: string;
        posX?: number;
        posY?: number;
        metadata?: Record<string, unknown>;
      },
    ): AgentProfile | null;
    listMessages(agentId: string, limit?: number): AgentChatMessage[];
    appendMessage(input: CreateAgentChatMessage): AgentChatMessage;
    countMessagesByAgent(): Record<string, number>;
    exportSupabaseSnapshot(): {
      exportedAt: string;
      villageState: VillageState;
      agentProfiles: AgentProfile[];
      agentChatMessages: AgentChatMessage[];
    };
  };
  getDashboardSnapshot(): DashboardSnapshot;
}

export function openDatabase(explicitPath?: string): VirtualOfficeDb {
  const dbPath = resolveDbPath(explicitPath);
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');

  applyMigrations(sqlite);

  const insertTelemetryStmt = sqlite.prepare(
    `INSERT INTO telemetry_events (
      id, service_name, agent_run_id, event_type, model,
      input_tokens, output_tokens, cost_usd, latency_ms, payload_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  function recordTelemetryInternal(input: CreateTelemetryEvent): TelemetryEvent {
    const parsed = CreateTelemetryEventSchema.parse(input);
    const id = `evt_${randomUUID()}`;
    const createdAt = nowIso();
    insertTelemetryStmt.run(
      id,
      parsed.serviceName,
      parsed.agentRunId ?? null,
      parsed.eventType,
      parsed.model ?? null,
      parsed.inputTokens,
      parsed.outputTokens,
      parsed.costUsd,
      parsed.latencyMs ?? null,
      JSON.stringify(parsed.payload),
      createdAt,
    );
    return {
      id,
      serviceName: parsed.serviceName,
      agentRunId: parsed.agentRunId ?? null,
      eventType: parsed.eventType,
      model: parsed.model ?? null,
      inputTokens: parsed.inputTokens,
      outputTokens: parsed.outputTokens,
      costUsd: parsed.costUsd,
      latencyMs: parsed.latencyMs ?? null,
      payload: parsed.payload,
      createdAt,
    };
  }

  function getPendingActionById(id: string): PendingAction | null {
    const row = sqlite
      .prepare<[string], PendingActionRow>(
        'SELECT * FROM pending_actions WHERE id = ?',
      )
      .get(id);
    return row ? mapPendingActionRow(row) : null;
  }

  function getAgentRunById(id: string): AgentRun | null {
    const row = sqlite
      .prepare<[string], AgentRunRow>('SELECT * FROM agent_runs WHERE id = ?')
      .get(id);
    return row ? mapAgentRunRow(row) : null;
  }

  function getInboxMessageById(id: string): CommsMessage | null {
    const row = sqlite
      .prepare<[string], InboxMessageRow>(
        'SELECT * FROM inbox_messages WHERE id = ?',
      )
      .get(id);
    return row ? mapInboxMessageRow(row) : null;
  }

  function getMediaJobById(id: string): MediaJob | null {
    const row = sqlite
      .prepare<[string], MediaJobRow>('SELECT * FROM media_jobs WHERE id = ?')
      .get(id);
    return row ? mapMediaJobRow(row) : null;
  }

  function getKnowledgeDocById(id: string): KnowledgeDoc | null {
    const row = sqlite
      .prepare<[string], KnowledgeDocRow>(
        'SELECT * FROM knowledge_docs WHERE id = ?',
      )
      .get(id);
    return row ? mapKnowledgeDocRow(row) : null;
  }

  const dbApi: VirtualOfficeDb = {
    dbPath,
    sqlite,
    close() {
      sqlite.close();
    },

    pendingActions: {
      create(input) {
        const parsed = ApprovalRequestSchema.parse(input);
        const id = `act_${randomUUID()}`;
        const createdAt = nowIso();
        sqlite
          .prepare(
            `INSERT INTO pending_actions (
              id, action_type, source_service, title, summary,
              payload_json, preview_type, preview_content, risk_level,
              status, callback_url, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
          )
          .run(
            id,
            parsed.actionType,
            parsed.sourceService,
            parsed.title,
            parsed.summary,
            JSON.stringify(parsed.payload),
            parsed.previewType,
            parsed.previewContent ?? null,
            parsed.riskLevel,
            parsed.callbackUrl ?? null,
            createdAt,
          );

        recordTelemetryInternal({
          serviceName: parsed.sourceService,
          eventType: 'approval.requested',
          payload: {
            pendingActionId: id,
            actionType: parsed.actionType,
            riskLevel: parsed.riskLevel,
          },
        });

        const created = getPendingActionById(id);
        if (!created) {
          throw new Error(`Failed to load created pending action ${id}`);
        }
        return created;
      },

      getById: getPendingActionById,

      list(options = {}) {
        const limit = options.limit ?? 50;
        const status = options.status ?? 'all';
        const rows =
          status === 'all'
            ? sqlite
                .prepare<[number], PendingActionRow>(
                  'SELECT * FROM pending_actions ORDER BY created_at DESC LIMIT ?',
                )
                .all(limit)
            : sqlite
                .prepare<[string, number], PendingActionRow>(
                  'SELECT * FROM pending_actions WHERE status = ? ORDER BY created_at DESC LIMIT ?',
                )
                .all(status, limit);
        return rows.map(mapPendingActionRow);
      },

      listPendingWithoutTelegramMessage(limit = 20) {
        const rows = sqlite
          .prepare<[number], PendingActionRow>(
            `SELECT * FROM pending_actions
             WHERE status = 'pending' AND telegram_message_id IS NULL
             ORDER BY created_at ASC
             LIMIT ?`,
          )
          .all(limit);
        return rows.map(mapPendingActionRow);
      },

      attachTelegramMessage(id, chatId, messageId) {
        sqlite
          .prepare(
            `UPDATE pending_actions
             SET telegram_chat_id = ?, telegram_message_id = ?
             WHERE id = ?`,
          )
          .run(chatId, messageId, id);
        return getPendingActionById(id);
      },

      decide(id, input) {
        const parsed = ApprovalDecisionSchema.parse(input);
        const decidedAt = nowIso();

        const tx = sqlite.transaction((): DecideActionResult => {
          const info = sqlite
            .prepare(
              `UPDATE pending_actions
               SET status = ?, decided_by = ?, decision_note = ?, decided_at = ?
               WHERE id = ? AND status = 'pending'`,
            )
            .run(
              parsed.decision,
              parsed.decidedBy,
              parsed.decisionNote ?? null,
              decidedAt,
              id,
            );

          const action = getPendingActionById(id);
          if (info.changes === 0) {
            return { updated: false, action };
          }

          if (action) {
            recordTelemetryInternal({
              serviceName: action.sourceService,
              eventType: 'approval.decided',
              payload: {
                pendingActionId: id,
                decision: parsed.decision,
                decidedBy: parsed.decidedBy,
              },
            });
          }

          return { updated: true, action };
        });

        return tx();
      },

      markExecuted(id, result) {
        const executedAt = nowIso();
        sqlite
          .prepare(
            `UPDATE pending_actions
             SET status = 'executed', execution_result_json = ?, executed_at = ?
             WHERE id = ?`,
          )
          .run(JSON.stringify(result), executedAt, id);

        const updated = getPendingActionById(id);
        if (updated) {
          recordTelemetryInternal({
            serviceName: updated.sourceService,
            eventType: 'approval.executed',
            payload: { pendingActionId: id },
          });
        }
        return updated;
      },

      markFailed(id, errorMessage) {
        const executedAt = nowIso();
        sqlite
          .prepare(
            `UPDATE pending_actions
             SET status = 'failed', execution_result_json = ?, executed_at = ?
             WHERE id = ?`,
          )
          .run(JSON.stringify({ error: errorMessage }), executedAt, id);

        const updated = getPendingActionById(id);
        if (updated) {
          recordTelemetryInternal({
            serviceName: updated.sourceService,
            eventType: 'approval.failed',
            payload: { pendingActionId: id, error: errorMessage },
          });
        }
        return updated;
      },
    },

    agentRuns: {
      create(input) {
        const parsed = CreateAgentRunSchema.parse(input);
        const id = `run_${randomUUID()}`;
        const now = nowIso();
        sqlite
          .prepare(
            `INSERT INTO agent_runs (
              id, agent_name, service_name, task_title, status, model,
              input_tokens, output_tokens, cached_tokens, cost_usd,
              worktree_path, metadata_json, error_message, started_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            id,
            parsed.agentName,
            parsed.serviceName,
            parsed.taskTitle,
            parsed.status,
            parsed.model ?? null,
            parsed.inputTokens,
            parsed.outputTokens,
            parsed.cachedTokens,
            parsed.costUsd,
            parsed.worktreePath ?? null,
            JSON.stringify(parsed.metadata),
            parsed.errorMessage ?? null,
            now,
            now,
          );

        if (
          parsed.inputTokens > 0 ||
          parsed.outputTokens > 0 ||
          parsed.costUsd > 0
        ) {
          recordTelemetryInternal({
            serviceName: parsed.serviceName,
            agentRunId: id,
            eventType: 'llm.usage',
            model: parsed.model ?? null,
            inputTokens: parsed.inputTokens,
            outputTokens: parsed.outputTokens,
            costUsd: parsed.costUsd,
          });
        }

        const created = getAgentRunById(id);
        if (!created) {
          throw new Error(`Failed to load created agent run ${id}`);
        }
        return created;
      },

      update(id, patch) {
        const existing = getAgentRunById(id);
        if (!existing) {
          return null;
        }
        const parsed = UpdateAgentRunSchema.parse(patch);
        const updatedAt = nowIso();
        const nextStatus = parsed.status ?? existing.status;
        const finishedAt =
          parsed.finishedAt !== undefined
            ? parsed.finishedAt
            : (nextStatus === 'completed' || nextStatus === 'failed') &&
                !existing.finishedAt
              ? updatedAt
              : existing.finishedAt;

        sqlite
          .prepare(
            `UPDATE agent_runs
             SET status = ?,
                 model = ?,
                 input_tokens = ?,
                 output_tokens = ?,
                 cached_tokens = ?,
                 cost_usd = ?,
                 worktree_path = ?,
                 metadata_json = ?,
                 error_message = ?,
                 finished_at = ?,
                 updated_at = ?
             WHERE id = ?`,
          )
          .run(
            nextStatus,
            parsed.model !== undefined ? parsed.model : existing.model,
            parsed.inputTokens ?? existing.inputTokens,
            parsed.outputTokens ?? existing.outputTokens,
            parsed.cachedTokens ?? existing.cachedTokens,
            parsed.costUsd ?? existing.costUsd,
            parsed.worktreePath !== undefined
              ? parsed.worktreePath
              : existing.worktreePath,
            JSON.stringify(parsed.metadata ?? existing.metadata),
            parsed.errorMessage !== undefined
              ? parsed.errorMessage
              : existing.errorMessage,
            finishedAt,
            updatedAt,
            id,
          );

        return getAgentRunById(id);
      },

      recordUsage(id, usage) {
        const tx = sqlite.transaction((): AgentRun | null => {
          const existing = getAgentRunById(id);
          if (!existing) {
            return null;
          }

          const inputTokens = usage.inputTokens ?? 0;
          const outputTokens = usage.outputTokens ?? 0;
          const cachedTokens = usage.cachedTokens ?? 0;
          const costUsd = usage.costUsd ?? 0;
          const model =
            usage.model !== undefined ? usage.model : existing.model;
          const updatedAt = nowIso();

          sqlite
            .prepare(
              `UPDATE agent_runs
               SET model = ?,
                   input_tokens = input_tokens + ?,
                   output_tokens = output_tokens + ?,
                   cached_tokens = cached_tokens + ?,
                   cost_usd = cost_usd + ?,
                   updated_at = ?
               WHERE id = ?`,
            )
            .run(
              model,
              inputTokens,
              outputTokens,
              cachedTokens,
              costUsd,
              updatedAt,
              id,
            );

          recordTelemetryInternal({
            serviceName: existing.serviceName,
            agentRunId: id,
            eventType: 'llm.usage',
            model,
            inputTokens,
            outputTokens,
            costUsd,
            latencyMs: usage.latencyMs ?? null,
          });

          return getAgentRunById(id);
        });

        return tx();
      },

      getById: getAgentRunById,

      list(options = {}) {
        const limit = options.limit ?? 50;
        const status = options.status ?? 'all';
        const rows =
          status === 'all'
            ? sqlite
                .prepare<[number], AgentRunRow>(
                  'SELECT * FROM agent_runs ORDER BY started_at DESC LIMIT ?',
                )
                .all(limit)
            : sqlite
                .prepare<[string, number], AgentRunRow>(
                  'SELECT * FROM agent_runs WHERE status = ? ORDER BY started_at DESC LIMIT ?',
                )
                .all(status, limit);
        return rows.map(mapAgentRunRow);
      },

      listActive() {
        const rows = sqlite
          .prepare<[], AgentRunRow>(
            `SELECT * FROM agent_runs
             WHERE status IN ('queued', 'running', 'waiting_approval')
             ORDER BY started_at DESC`,
          )
          .all();
        return rows.map(mapAgentRunRow);
      },
    },

    inboxMessages: {
      upsert(input) {
        const parsed = CreateCommsMessageSchema.parse(input);
        const existing = sqlite
          .prepare<[string, string], InboxMessageRow>(
            'SELECT * FROM inbox_messages WHERE platform = ? AND external_id = ?',
          )
          .get(parsed.platform, parsed.externalId);

        if (existing) {
          let mergedRaw: Record<string, unknown> = { ...parsed.raw };
          try {
            const existingRaw = JSON.parse(existing.raw_json) as Record<
              string,
              unknown
            >;
            for (const key of [
              'aiSummary',
              'aiKeyPoints',
              'aiActionItems',
              'aiEngine',
              'aiModel',
              'aiNote',
              'aiSummarizedAt',
            ]) {
              if (existingRaw[key] !== undefined && mergedRaw[key] === undefined) {
                mergedRaw[key] = existingRaw[key];
              }
            }
          } catch {
            // ignore malformed existing raw_json
          }
          sqlite
            .prepare(
              `UPDATE inbox_messages
               SET sender_name = ?,
                   body = ?,
                   media_path = COALESCE(?, media_path),
                   raw_json = ?
               WHERE id = ?`,
            )
            .run(
              parsed.senderName,
              parsed.body,
              parsed.mediaPath ?? null,
              JSON.stringify(mergedRaw),
              existing.id,
            );
          const updated = getInboxMessageById(existing.id);
          if (!updated) {
            throw new Error(`Failed to load updated inbox message ${existing.id}`);
          }
          return updated;
        }

        const id = `msg_${randomUUID()}`;
        const receivedAt = parsed.receivedAt ?? nowIso();
        sqlite
          .prepare(
            `INSERT INTO inbox_messages (
              id, platform, external_id, thread_id, sender_id, sender_name,
              direction, content_type, body, media_path, triage_status,
              priority, draft_reply, raw_json, received_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            id,
            parsed.platform,
            parsed.externalId,
            parsed.threadId,
            parsed.senderId,
            parsed.senderName,
            parsed.direction,
            parsed.contentType,
            parsed.body,
            parsed.mediaPath ?? null,
            parsed.triageStatus,
            parsed.priority,
            parsed.draftReply ?? null,
            JSON.stringify(parsed.raw),
            receivedAt,
          );

        const created = getInboxMessageById(id);
        if (!created) {
          throw new Error(`Failed to load created inbox message ${id}`);
        }
        return created;
      },

      getById: getInboxMessageById,

      list(options = {}) {
        const limit = options.limit ?? 50;
        const clauses: string[] = [];
        const params: Array<string | number> = [];

        if (options.platform && options.platform !== 'all') {
          clauses.push('platform = ?');
          params.push(options.platform);
        }
        if (options.triageStatus && options.triageStatus !== 'all') {
          clauses.push('triage_status = ?');
          params.push(options.triageStatus);
        }

        const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
        params.push(limit);

        const rows = sqlite
          .prepare<Array<string | number>, InboxMessageRow>(
            `SELECT * FROM inbox_messages ${where} ORDER BY received_at DESC LIMIT ?`,
          )
          .all(...params);
        return rows.map(mapInboxMessageRow);
      },

      updateTriage(id, patch) {
        const existing = getInboxMessageById(id);
        if (!existing) {
          return null;
        }

        sqlite
          .prepare(
            `UPDATE inbox_messages
             SET triage_status = ?, priority = ?, draft_reply = ?
             WHERE id = ?`,
          )
          .run(
            patch.triageStatus ?? existing.triageStatus,
            patch.priority ?? existing.priority,
            patch.draftReply !== undefined
              ? patch.draftReply
              : existing.draftReply,
            id,
          );
        return getInboxMessageById(id);
      },
    },

    mediaJobs: {
      create(input) {
        const parsed = CreateMediaJobSchema.parse(input);
        const id = `media_${randomUUID()}`;
        const now = nowIso();
        sqlite
          .prepare(
            `INSERT INTO media_jobs (
              id, source_path, stage, status, cleaned_video_path,
              transcript_path, ass_subtitle_path, output_vertical_path,
              duration_seconds, error_message, metadata_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            id,
            parsed.sourcePath,
            parsed.stage,
            parsed.status,
            parsed.cleanedVideoPath ?? null,
            parsed.transcriptPath ?? null,
            parsed.assSubtitlePath ?? null,
            parsed.outputVerticalPath ?? null,
            parsed.durationSeconds ?? null,
            parsed.errorMessage ?? null,
            JSON.stringify(parsed.metadata),
            now,
            now,
          );

        const created = getMediaJobById(id);
        if (!created) {
          throw new Error(`Failed to load created media job ${id}`);
        }
        return created;
      },

      update(id, patch) {
        const existing = getMediaJobById(id);
        if (!existing) {
          return null;
        }
        const parsed = UpdateMediaJobSchema.parse(patch);
        const updatedAt = nowIso();

        sqlite
          .prepare(
            `UPDATE media_jobs
             SET stage = ?,
                 status = ?,
                 cleaned_video_path = ?,
                 transcript_path = ?,
                 ass_subtitle_path = ?,
                 output_vertical_path = ?,
                 duration_seconds = ?,
                 error_message = ?,
                 metadata_json = ?,
                 updated_at = ?
             WHERE id = ?`,
          )
          .run(
            parsed.stage ?? existing.stage,
            parsed.status ?? existing.status,
            parsed.cleanedVideoPath !== undefined
              ? parsed.cleanedVideoPath
              : existing.cleanedVideoPath,
            parsed.transcriptPath !== undefined
              ? parsed.transcriptPath
              : existing.transcriptPath,
            parsed.assSubtitlePath !== undefined
              ? parsed.assSubtitlePath
              : existing.assSubtitlePath,
            parsed.outputVerticalPath !== undefined
              ? parsed.outputVerticalPath
              : existing.outputVerticalPath,
            parsed.durationSeconds !== undefined
              ? parsed.durationSeconds
              : existing.durationSeconds,
            parsed.errorMessage !== undefined
              ? parsed.errorMessage
              : existing.errorMessage,
            JSON.stringify(parsed.metadata ?? existing.metadata),
            updatedAt,
            id,
          );
        return getMediaJobById(id);
      },

      getById: getMediaJobById,

      list(options = {}) {
        const limit = options.limit ?? 50;
        const status = options.status ?? 'all';
        const rows =
          status === 'all'
            ? sqlite
                .prepare<[number], MediaJobRow>(
                  'SELECT * FROM media_jobs ORDER BY updated_at DESC LIMIT ?',
                )
                .all(limit)
            : sqlite
                .prepare<[string, number], MediaJobRow>(
                  'SELECT * FROM media_jobs WHERE status = ? ORDER BY updated_at DESC LIMIT ?',
                )
                .all(status, limit);
        return rows.map(mapMediaJobRow);
      },
    },

    telemetry: {
      record: recordTelemetryInternal,

      listRecent(limit = 50) {
        const rows = sqlite
          .prepare<[number], TelemetryEventRow>(
            'SELECT * FROM telemetry_events ORDER BY created_at DESC LIMIT ?',
          )
          .all(limit);
        return rows.map(mapTelemetryEventRow);
      },

      getTodaySummary() {
        const dateUtc = new Date().toISOString().slice(0, 10);

        const totalsRow = sqlite
          .prepare<
            [string],
            {
              input_tokens: number;
              output_tokens: number;
              cost_usd: number;
            }
          >(
            `SELECT
               COALESCE(SUM(input_tokens), 0) AS input_tokens,
               COALESCE(SUM(output_tokens), 0) AS output_tokens,
               COALESCE(SUM(cost_usd), 0) AS cost_usd
             FROM telemetry_events
             WHERE substr(created_at, 1, 10) = ?`,
          )
          .get(dateUtc) ?? { input_tokens: 0, output_tokens: 0, cost_usd: 0 };

        const serviceRows = sqlite
          .prepare<
            [string],
            {
              service_name: string;
              input_tokens: number;
              output_tokens: number;
              cost_usd: number;
              event_count: number;
            }
          >(
            `SELECT
               service_name,
               COALESCE(SUM(input_tokens), 0) AS input_tokens,
               COALESCE(SUM(output_tokens), 0) AS output_tokens,
               COALESCE(SUM(cost_usd), 0) AS cost_usd,
               COUNT(*) AS event_count
             FROM telemetry_events
             WHERE substr(created_at, 1, 10) = ?
             GROUP BY service_name
             ORDER BY cost_usd DESC, event_count DESC`,
          )
          .all(dateUtc);

        const byService: ServiceTelemetryBreakdown[] = serviceRows.map((row) => ({
          serviceName: row.service_name,
          inputTokens: row.input_tokens,
          outputTokens: row.output_tokens,
          costUsd: row.cost_usd,
          eventCount: row.event_count,
        }));

        const activeRunsCount =
          sqlite
            .prepare<[], { cnt: number }>(
              `SELECT COUNT(*) AS cnt FROM agent_runs
               WHERE status IN ('queued', 'running', 'waiting_approval')`,
            )
            .get()?.cnt ?? 0;

        const completedRunsToday =
          sqlite
            .prepare<[string], { cnt: number }>(
              `SELECT COUNT(*) AS cnt FROM agent_runs
               WHERE status = 'completed' AND substr(started_at, 1, 10) = ?`,
            )
            .get(dateUtc)?.cnt ?? 0;

        const failedRunsToday =
          sqlite
            .prepare<[string], { cnt: number }>(
              `SELECT COUNT(*) AS cnt FROM agent_runs
               WHERE status = 'failed' AND substr(started_at, 1, 10) = ?`,
            )
            .get(dateUtc)?.cnt ?? 0;

        const pendingApprovalsCount =
          sqlite
            .prepare<[], { cnt: number }>(
              `SELECT COUNT(*) AS cnt FROM pending_actions WHERE status = 'pending'`,
            )
            .get()?.cnt ?? 0;

        const unreadInboxCount =
          sqlite
            .prepare<[], { cnt: number }>(
              `SELECT COUNT(*) AS cnt FROM inbox_messages WHERE triage_status = 'unread'`,
            )
            .get()?.cnt ?? 0;

        return {
          dateUtc,
          inputTokens: totalsRow.input_tokens,
          outputTokens: totalsRow.output_tokens,
          totalTokens: totalsRow.input_tokens + totalsRow.output_tokens,
          costUsd: totalsRow.cost_usd,
          activeRunsCount,
          completedRunsToday,
          failedRunsToday,
          pendingApprovalsCount,
          unreadInboxCount,
          byService,
        };
      },
    },

    knowledge: {
      create(input) {
        const parsed = CreateKnowledgeDocSchema.parse(input);
        const id = `doc_${randomUUID()}`;
        const now = nowIso();
        const baseSlug = slugifyTitle(parsed.slug ?? parsed.title);
        const existingSlug = sqlite
          .prepare<[string], { id: string }>(
            'SELECT id FROM knowledge_docs WHERE slug = ?',
          )
          .get(baseSlug);
        const slug = existingSlug
          ? `${baseSlug}-${id.slice(-6)}`
          : baseSlug;

        sqlite
          .prepare(
            `INSERT INTO knowledge_docs (
              id, title, slug, category, source_type, file_name,
              mime_type, file_size_bytes, storage_path, chunk_count,
              summary, content_md, tags_json, linked_services_json,
              author, pinned, usage_count, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          )
          .run(
            id,
            parsed.title,
            slug,
            parsed.category,
            parsed.sourceType,
            parsed.fileName ?? null,
            parsed.mimeType ?? null,
            parsed.fileSizeBytes ?? null,
            parsed.storagePath ?? null,
            parsed.summary,
            parsed.contentMd,
            JSON.stringify(parsed.tags),
            JSON.stringify(parsed.linkedServices),
            parsed.author,
            parsed.pinned ? 1 : 0,
            now,
            now,
          );

        const created = getKnowledgeDocById(id);
        if (!created) {
          throw new Error(`Failed to load created knowledge doc ${id}`);
        }

        const chunks = chunkDocument(created.contentMd);
        const indexTx = sqlite.transaction(() => {
          sqlite
            .prepare('DELETE FROM knowledge_chunks WHERE doc_id = ?')
            .run(created.id);
          sqlite
            .prepare('DELETE FROM knowledge_chunks_fts WHERE doc_id = ?')
            .run(created.id);

          const insertChunk = sqlite.prepare(
            `INSERT INTO knowledge_chunks (
              id, doc_id, chunk_index, heading, content,
              token_estimate, embedding_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          );
          const insertFts = sqlite.prepare(
            `INSERT INTO knowledge_chunks_fts (
              chunk_id, doc_id, title, heading, content
            ) VALUES (?, ?, ?, ?, ?)`,
          );

          for (const chunk of chunks) {
            const chunkId = `chk_${randomUUID()}`;
            const embed = embedTextLocal(
              `${created.title} ${chunk.heading ?? ''} ${chunk.content}`,
            );
            insertChunk.run(
              chunkId,
              created.id,
              chunk.chunkIndex,
              chunk.heading,
              chunk.content,
              chunk.tokenEstimate,
              JSON.stringify(embed),
              now,
            );
            insertFts.run(
              chunkId,
              created.id,
              created.title,
              chunk.heading ?? '',
              chunk.content,
            );
          }

          sqlite
            .prepare('UPDATE knowledge_docs SET chunk_count = ? WHERE id = ?')
            .run(chunks.length, created.id);
        });
        indexTx();

        return getKnowledgeDocById(id) ?? created;
      },

      update(id, patch) {
        const existing = getKnowledgeDocById(id);
        if (!existing) {
          return null;
        }
        const parsed = UpdateKnowledgeDocSchema.parse(patch);
        const updatedAt = nowIso();

        sqlite
          .prepare(
            `UPDATE knowledge_docs
             SET title = ?,
                 category = ?,
                 summary = ?,
                 content_md = ?,
                 tags_json = ?,
                 linked_services_json = ?,
                 pinned = ?,
                 updated_at = ?
             WHERE id = ?`,
          )
          .run(
            parsed.title ?? existing.title,
            parsed.category ?? existing.category,
            parsed.summary ?? existing.summary,
            parsed.contentMd ?? existing.contentMd,
            JSON.stringify(parsed.tags ?? existing.tags),
            JSON.stringify(parsed.linkedServices ?? existing.linkedServices),
            (parsed.pinned ?? existing.pinned) ? 1 : 0,
            updatedAt,
            id,
          );

        const updated = getKnowledgeDocById(id);
        if (updated && (parsed.title !== undefined || parsed.contentMd !== undefined)) {
          const chunks = chunkDocument(updated.contentMd);
          const reindexTx = sqlite.transaction(() => {
            sqlite
              .prepare('DELETE FROM knowledge_chunks WHERE doc_id = ?')
              .run(updated.id);
            sqlite
              .prepare('DELETE FROM knowledge_chunks_fts WHERE doc_id = ?')
              .run(updated.id);

            const insertChunk = sqlite.prepare(
              `INSERT INTO knowledge_chunks (
                id, doc_id, chunk_index, heading, content,
                token_estimate, embedding_json, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            );
            const insertFts = sqlite.prepare(
              `INSERT INTO knowledge_chunks_fts (
                chunk_id, doc_id, title, heading, content
              ) VALUES (?, ?, ?, ?, ?)`,
            );

            for (const chunk of chunks) {
              const chunkId = `chk_${randomUUID()}`;
              const embed = embedTextLocal(
                `${updated.title} ${chunk.heading ?? ''} ${chunk.content}`,
              );
              insertChunk.run(
                chunkId,
                updated.id,
                chunk.chunkIndex,
                chunk.heading,
                chunk.content,
                chunk.tokenEstimate,
                JSON.stringify(embed),
                updatedAt,
              );
              insertFts.run(
                chunkId,
                updated.id,
                updated.title,
                chunk.heading ?? '',
                chunk.content,
              );
            }

            sqlite
              .prepare('UPDATE knowledge_docs SET chunk_count = ? WHERE id = ?')
              .run(chunks.length, updated.id);
          });
          reindexTx();
          return getKnowledgeDocById(id);
        }

        return updated;
      },

      delete(id) {
        sqlite
          .prepare('DELETE FROM knowledge_chunks_fts WHERE doc_id = ?')
          .run(id);
        const info = sqlite
          .prepare('DELETE FROM knowledge_docs WHERE id = ?')
          .run(id);
        return info.changes > 0;
      },

      getById: getKnowledgeDocById,

      list(options = {}) {
        const limit = options.limit ?? 100;
        const rows = sqlite
          .prepare<[number], KnowledgeDocRow>(
            `SELECT * FROM knowledge_docs
             ORDER BY pinned DESC, updated_at DESC
             LIMIT ?`,
          )
          .all(Math.max(limit, 200));

        let docs = rows.map(mapKnowledgeDocRow);

        if (options.category && options.category !== 'all') {
          docs = docs.filter((d) => d.category === options.category);
        }
        if (options.pinnedOnly) {
          docs = docs.filter((d) => d.pinned);
        }
        if (options.serviceName) {
          docs = docs.filter((d) =>
            d.linkedServices.includes(options.serviceName!),
          );
        }
        if (options.query && options.query.trim().length > 0) {
          const q = options.query.trim().toLowerCase();
          docs = docs.filter(
            (d) =>
              d.title.toLowerCase().includes(q) ||
              d.summary.toLowerCase().includes(q) ||
              d.contentMd.toLowerCase().includes(q) ||
              d.tags.some((t) => t.toLowerCase().includes(q)),
          );
        }

        return docs.slice(0, limit);
      },

      recordConsultation(id, agentName) {
        const existing = getKnowledgeDocById(id);
        if (!existing) {
          return null;
        }
        const updatedAt = nowIso();
        sqlite
          .prepare(
            `UPDATE knowledge_docs
             SET usage_count = usage_count + 1,
                 updated_at = ?
             WHERE id = ?`,
          )
          .run(updatedAt, id);

        recordTelemetryInternal({
          serviceName: 'knowledge-hub',
          eventType: 'knowledge.consulted',
          payload: {
            docId: id,
            title: existing.title,
            agentName,
          },
        });

        return getKnowledgeDocById(id);
      },

      reindexMissing() {
        const unindexed = sqlite
          .prepare<[], KnowledgeDocRow>(
            'SELECT * FROM knowledge_docs WHERE chunk_count = 0',
          )
          .all();

        let indexedDocs = 0;
        for (const row of unindexed) {
          const doc = mapKnowledgeDocRow(row);
          const chunks = chunkDocument(doc.contentMd);
          const now = nowIso();
          const tx = sqlite.transaction(() => {
            sqlite
              .prepare('DELETE FROM knowledge_chunks WHERE doc_id = ?')
              .run(doc.id);
            sqlite
              .prepare('DELETE FROM knowledge_chunks_fts WHERE doc_id = ?')
              .run(doc.id);

            const insertChunk = sqlite.prepare(
              `INSERT INTO knowledge_chunks (
                id, doc_id, chunk_index, heading, content,
                token_estimate, embedding_json, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            );
            const insertFts = sqlite.prepare(
              `INSERT INTO knowledge_chunks_fts (
                chunk_id, doc_id, title, heading, content
              ) VALUES (?, ?, ?, ?, ?)`,
            );

            for (const chunk of chunks) {
              const chunkId = `chk_${randomUUID()}`;
              const embed = embedTextLocal(
                `${doc.title} ${chunk.heading ?? ''} ${chunk.content}`,
              );
              insertChunk.run(
                chunkId,
                doc.id,
                chunk.chunkIndex,
                chunk.heading,
                chunk.content,
                chunk.tokenEstimate,
                JSON.stringify(embed),
                now,
              );
              insertFts.run(
                chunkId,
                doc.id,
                doc.title,
                chunk.heading ?? '',
                chunk.content,
              );
            }

            sqlite
              .prepare('UPDATE knowledge_docs SET chunk_count = ? WHERE id = ?')
              .run(chunks.length, doc.id);
          });
          tx();
          indexedDocs += 1;
        }
        return indexedDocs;
      },

      ragSearch(options) {
        dbApi.knowledge.reindexMissing();

        const topK = Math.min(Math.max(options.topK ?? 6, 1), 20);
        const query = options.query.trim();

        const chunkRows = sqlite
          .prepare<[], KnowledgeChunkJoinedRow>(
            `SELECT
               c.id AS chunk_id,
               c.doc_id,
               c.chunk_index,
               c.heading,
               c.content,
               c.embedding_json,
               d.title AS doc_title,
               d.category AS doc_category,
               d.source_type,
               d.file_name,
               d.tags_json,
               d.linked_services_json
             FROM knowledge_chunks c
             JOIN knowledge_docs d ON d.id = c.doc_id`,
          )
          .all();

        const filteredRows = chunkRows.filter((row) => {
          if (
            options.category &&
            options.category !== 'all' &&
            row.doc_category !== options.category
          ) {
            return false;
          }
          if (options.serviceName) {
            const services = parseJsonStringArray(row.linked_services_json);
            if (!services.includes(options.serviceName)) {
              return false;
            }
          }
          return true;
        });

        const totalChunksIndexed = chunkRows.length;
        if (!query || filteredRows.length === 0) {
          return {
            query,
            engine: 'Hybrid SQLite FTS5 BM25 + 256d Local Vector RRF',
            totalChunksIndexed,
            hits: [],
            assembledContext: 'No matching knowledge chunks found.',
          };
        }

        // 1. FTS5 BM25 Lexical Rank
        const ftsRanks = new Map<string, number>();
        const ftsQuery = buildFtsQuery(query);
        if (ftsQuery) {
          try {
            const ftsRows = sqlite
              .prepare<[string], { chunk_id: string; rank: number }>(
                `SELECT chunk_id, bm25(knowledge_chunks_fts) AS rank
                 FROM knowledge_chunks_fts
                 WHERE knowledge_chunks_fts MATCH ?
                 ORDER BY rank ASC
                 LIMIT 50`,
              )
              .all(ftsQuery);
            ftsRows.forEach((r, idx) => {
              ftsRanks.set(r.chunk_id, idx + 1);
            });
          } catch {
            // Fall back cleanly to pure vector similarity if FTS query fails
          }
        }

        // 2. Dense Vector Cosine Similarity
        const queryVec = embedTextLocal(query);
        const vectorScored = filteredRows.map((row) => {
          let vec: number[] = [];
          try {
            vec = JSON.parse(row.embedding_json) as number[];
          } catch {
            vec = [];
          }
          const vectorScore = cosineSimilarity(queryVec, vec);
          return { row, vectorScore };
        });

        vectorScored.sort((a, b) => b.vectorScore - a.vectorScore);
        const vectorRanks = new Map<string, number>();
        vectorScored.forEach((item, idx) => {
          vectorRanks.set(item.row.chunk_id, idx + 1);
        });

        // 3. Reciprocal Rank Fusion (RRF) + raw cosine boost
        const k = 20;
        const maxPossibleRrf = 1 / (k + 1) + 1 / (k + 1) + 1;

        const fused: RagSearchHit[] = vectorScored
          .map(({ row, vectorScore }) => {
            const vRank = vectorRanks.get(row.chunk_id) ?? 999;
            const bm25Rank = ftsRanks.get(row.chunk_id);
            const bm25Matched = bm25Rank !== undefined;
            const rrfRaw =
              1 / (k + vRank) +
              (bm25Matched ? 1 / (k + bm25Rank) : 0) +
              vectorScore;

            const normalizedScore = Math.min(1, rrfRaw / maxPossibleRrf);

            return {
              chunkId: row.chunk_id,
              docId: row.doc_id,
              docTitle: row.doc_title,
              docCategory: row.doc_category,
              sourceType: row.source_type ?? 'markdown',
              fileName: row.file_name ?? null,
              heading: row.heading ?? null,
              content: row.content,
              score: Number(normalizedScore.toFixed(4)),
              vectorScore: Number(vectorScore.toFixed(4)),
              bm25Matched,
              linkedServices: parseJsonStringArray(row.linked_services_json),
              tags: parseJsonStringArray(row.tags_json),
            };
          })
          .filter((hit) => hit.bm25Matched || hit.vectorScore > 0.08)
          .sort((a, b) => b.score - a.score)
          .slice(0, topK);

        recordTelemetryInternal({
          serviceName: 'knowledge-hub',
          eventType: 'knowledge.rag_search',
          payload: {
            query,
            hitsCount: fused.length,
            totalChunksIndexed,
          },
        });

        return {
          query,
          engine: 'Hybrid SQLite FTS5 BM25 + 256d Local Vector RRF',
          totalChunksIndexed,
          hits: fused,
          assembledContext: assembleRagContext(fused),
        };
      },

      seedDefaultsIfEmpty() {
        const count =
          sqlite
            .prepare<[], { cnt: number }>(
              'SELECT COUNT(*) AS cnt FROM knowledge_docs',
            )
            .get()?.cnt ?? 0;

        if (count > 0) {
          return dbApi.knowledge.list();
        }

        const starters: CreateKnowledgeDoc[] = [
          {
            title: 'HITL Approval Policy & Safety Gate',
            slug: 'hitl-approval-policy',
            category: 'playbooks',
            summary:
              'Mandatory Human-in-the-Loop rules for all external mutations (Bitbucket PR comments, DMs, and media publishing).',
            contentMd: `# HITL Approval Policy\n\nEvery external mutation **must** pause in SQLite \`pending_actions\` before execution.\n\n## Protected Actions\n- \`bitbucket.post_comment\` via \`vcs-bitbucket-mcp\`\n- \`bitbucket.create_draft_pr\` from \`code-runner-worker\`\n- \`media.publish_vertical_clip\` from \`media-worker\`\n\n## Approval Channels\n- **Telegram Hub:** Inline \`Approve / Reject\` buttons\n- **HQ Control Room:** Floating Decision Card or 3D Virtual Office inline card`,
            tags: ['hitl', 'security', 'policy'],
            linkedServices: [
              'telegram-hub',
              'vcs-bitbucket-mcp',
              'code-runner-worker',
            ],
            author: 'Sage (Librarian)',
            pinned: true,
          },
          {
            title: 'Engineering Architecture & Licensing Rules',
            slug: 'engineering-architecture-rules',
            category: 'architecture',
            summary:
              '100% MIT / Apache-2.0 / BSD / ISC local-first stack using native Node fetch, better-sqlite3 WAL, and MCP stdio.',
            contentMd: `# Core Architecture\n\n- **Licensing:** 100% Free Forever (MIT / Apache-2.0 / BSD / ISC only). Never add Remotion or commercial libraries.\n- **Storage:** \`better-sqlite3\` in WAL mode with \`busy_timeout = 5000\`.\n- **Zero-Bloat Glue:** Native \`fetch\`, \`node:http\`, \`node-cron\`, and \`@modelcontextprotocol/sdk\` over \`stdio\`.`,
            tags: ['architecture', 'sqlite', 'mcp'],
            linkedServices: ['code-runner-worker', 'vcs-bitbucket-mcp'],
            author: 'Claude (Code Runner)',
            pinned: true,
          },
          {
            title: 'Comms Triage & Voice-Note Playbook',
            slug: 'comms-triage-playbook',
            category: 'brand_voice',
            summary:
              'How Kai and Mina normalize Telegram voice notes, Zalo OA webhooks, and Messenger threads into safe drafts.',
            contentMd: `# Comms Triage Playbook\n\n- Inbound messages from Telegram, Zalo, and Messenger are normalized into \`inbox_messages\`.\n- Replies are **draft-only** until human approval.\n- Scheduled digests run at **9:00 AM** and **6:00 PM** via \`node-cron\`.`,
            tags: ['comms', 'telegram', 'zalo', 'messenger'],
            linkedServices: ['comms-bridge', 'telegram-hub'],
            author: 'Mina (Comms Lead)',
            pinned: false,
          },
          {
            title: '9:16 Vertical Media & Caption Pipeline',
            slug: 'vertical-media-pipeline',
            category: 'runbooks',
            summary:
              'Step-by-step media worker stages: auto-editor silence removal -> faster-whisper -> FFmpeg .ass vertical render.',
            contentMd: `# Media Production Runbook\n\n1. Drop raw MP4/MOV clips into \`MEDIA_INBOX_DIR\`.\n2. \`auto-editor\` trims dead air.\n3. \`faster-whisper\` generates offline subtitles.\n4. \`ffmpeg\` scales & crops to \`1080x1920\` with burned \`.ass\` captions.\n5. Publishing requires HITL approval.`,
            tags: ['media', 'ffmpeg', 'whisper'],
            linkedServices: ['media-worker'],
            author: 'Leo (Media Producer)',
            pinned: false,
          },
        ];

        for (const doc of starters) {
          dbApi.knowledge.create(doc);
        }

        return dbApi.knowledge.list();
      },
    },

    getDashboardSnapshot() {
      return DashboardSnapshotSchema.parse({
        generatedAt: nowIso(),
        summary: dbApi.telemetry.getTodaySummary(),
        pendingActions: dbApi.pendingActions.list({ status: 'all', limit: 100 }),
        agentRuns: dbApi.agentRuns.list({ status: 'all', limit: 50 }),
        inboxMessages: dbApi.inboxMessages.list({ limit: 120 }),
        mediaJobs: dbApi.mediaJobs.list({ limit: 30 }),
        recentTelemetry: dbApi.telemetry.listRecent(50),
      });
    },

    sourceItems: {
      upsert(input) {
        const parsed = UpsertSourceItemSchema.parse(input);
        const now = nowIso();
        const sourceUpdatedAt = parsed.sourceUpdatedAt ?? now;
        const existing = sqlite
          .prepare<
            [string, string],
            {
              id: string;
              metadata_json: string;
            }
          >('SELECT id, metadata_json FROM source_items WHERE source_type = ? AND external_id = ?')
          .get(parsed.sourceType, parsed.externalId);

        let id = existing?.id ?? `src_${randomUUID()}`;
        let mergedMeta: Record<string, unknown> = { ...parsed.metadata };
        if (existing) {
          try {
            const oldMeta = JSON.parse(existing.metadata_json) as Record<
              string,
              unknown
            >;
            for (const key of [
              'aiSummary',
              'aiNextSteps',
              'aiEngine',
              'aiModel',
              'aiNote',
              'aiSummarizedAt',
            ]) {
              if (oldMeta[key] !== undefined && mergedMeta[key] === undefined) {
                mergedMeta[key] = oldMeta[key];
              }
            }
          } catch {
            // ignore malformed metadata_json
          }
          sqlite
            .prepare(
              `UPDATE source_items
               SET item_kind = ?,
                   title = ?,
                   subtitle = ?,
                   status = ?,
                   priority = ?,
                   author = ?,
                   assignee = ?,
                   project_or_space = ?,
                   source_url = ?,
                   summary = ?,
                   content_text = ?,
                   tags_json = ?,
                   metadata_json = ?,
                   source_updated_at = ?,
                   synced_at = ?
               WHERE id = ?`,
            )
            .run(
              parsed.itemKind,
              parsed.title,
              parsed.subtitle,
              parsed.status,
              parsed.priority,
              parsed.author,
              parsed.assignee,
              parsed.projectOrSpace,
              parsed.sourceUrl ?? null,
              parsed.summary,
              parsed.contentText,
              JSON.stringify(parsed.tags),
              JSON.stringify(mergedMeta),
              sourceUpdatedAt,
              now,
              id,
            );
        } else {
          sqlite
            .prepare(
              `INSERT INTO source_items (
                id, source_type, item_kind, external_id, title, subtitle,
                status, priority, author, assignee, project_or_space,
                source_url, summary, content_text, tags_json, metadata_json,
                source_updated_at, synced_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              id,
              parsed.sourceType,
              parsed.itemKind,
              parsed.externalId,
              parsed.title,
              parsed.subtitle,
              parsed.status,
              parsed.priority,
              parsed.author,
              parsed.assignee,
              parsed.projectOrSpace,
              parsed.sourceUrl ?? null,
              parsed.summary,
              parsed.contentText,
              JSON.stringify(parsed.tags),
              JSON.stringify(mergedMeta),
              sourceUpdatedAt,
              now,
            );
        }

        sqlite.prepare('DELETE FROM source_items_fts WHERE item_id = ?').run(id);
        sqlite
          .prepare(
            `INSERT INTO source_items_fts (
              item_id, source_type, external_id, title, subtitle,
              author, assignee, project_or_space, summary, content_text, tags
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            id,
            parsed.sourceType,
            parsed.externalId,
            parsed.title,
            parsed.subtitle,
            parsed.author,
            parsed.assignee,
            parsed.projectOrSpace,
            parsed.summary,
            parsed.contentText,
            parsed.tags.join(' '),
          );

        const saved = dbApi.sourceItems.getById(id);
        if (!saved) {
          throw new Error(`Failed to load upserted source item ${id}`);
        }
        return saved;
      },

      getById(id) {
        const row = sqlite
          .prepare<
            [string],
            {
              id: string;
              source_type: SourceType;
              item_kind: string;
              external_id: string;
              title: string;
              subtitle: string;
              status: string;
              priority: SourcePriority;
              author: string;
              assignee: string;
              project_or_space: string;
              source_url: string | null;
              summary: string;
              content_text: string;
              tags_json: string;
              metadata_json: string;
              source_updated_at: string;
              synced_at: string;
            }
          >('SELECT * FROM source_items WHERE id = ?')
          .get(id);
        if (!row) return null;
        return {
          id: row.id,
          sourceType: row.source_type,
          itemKind: row.item_kind,
          externalId: row.external_id,
          title: row.title,
          subtitle: row.subtitle,
          status: row.status,
          priority: row.priority,
          author: row.author,
          assignee: row.assignee,
          projectOrSpace: row.project_or_space,
          sourceUrl: row.source_url,
          summary: row.summary,
          contentText: row.content_text,
          tags: parseJsonStringArray(row.tags_json),
          metadata: parseJsonRecord(row.metadata_json),
          sourceUpdatedAt: row.source_updated_at,
          syncedAt: row.synced_at,
        };
      },

      list(options = {}) {
        const limit = Math.min(Math.max(options.limit ?? 150, 1), 500);
        const sourceType = options.sourceType ?? 'all';
        const q = options.query?.trim() ?? '';

        type RawRow = {
          id: string;
          source_type: SourceType;
          item_kind: string;
          external_id: string;
          title: string;
          subtitle: string;
          status: string;
          priority: SourcePriority;
          author: string;
          assignee: string;
          project_or_space: string;
          source_url: string | null;
          summary: string;
          content_text: string;
          tags_json: string;
          metadata_json: string;
          source_updated_at: string;
          synced_at: string;
        };

        const mapRow = (row: RawRow): SourceItem => ({
          id: row.id,
          sourceType: row.source_type,
          itemKind: row.item_kind,
          externalId: row.external_id,
          title: row.title,
          subtitle: row.subtitle,
          status: row.status,
          priority: row.priority,
          author: row.author,
          assignee: row.assignee,
          projectOrSpace: row.project_or_space,
          sourceUrl: row.source_url,
          summary: row.summary,
          contentText: row.content_text,
          tags: parseJsonStringArray(row.tags_json),
          metadata: parseJsonRecord(row.metadata_json),
          sourceUpdatedAt: row.source_updated_at,
          syncedAt: row.synced_at,
        });

        if (q) {
          const ftsQuery = buildFtsQuery(q);
          if (ftsQuery) {
            try {
              const rows =
                sourceType === 'all'
                  ? sqlite
                      .prepare<[string, number], RawRow>(
                        `SELECT si.*
                         FROM source_items_fts fts
                         JOIN source_items si ON si.id = fts.item_id
                         WHERE source_items_fts MATCH ?
                         ORDER BY si.source_updated_at DESC
                         LIMIT ?`,
                      )
                      .all(ftsQuery, limit)
                  : sqlite
                      .prepare<[string, string, number], RawRow>(
                        `SELECT si.*
                         FROM source_items_fts fts
                         JOIN source_items si ON si.id = fts.item_id
                         WHERE source_items_fts MATCH ?
                           AND si.source_type = ?
                         ORDER BY si.source_updated_at DESC
                         LIMIT ?`,
                      )
                      .all(ftsQuery, sourceType, limit);
              if (rows.length > 0) {
                return rows.map(mapRow);
              }
            } catch {
              // fall back to LIKE below
            }
          }

          const like = `%${q}%`;
          const rows =
            sourceType === 'all'
              ? sqlite
                  .prepare<
                    [string, string, string, string, string, number],
                    RawRow
                  >(
                    `SELECT * FROM source_items
                     WHERE title LIKE ? OR external_id LIKE ? OR summary LIKE ? OR content_text LIKE ? OR author LIKE ?
                     ORDER BY source_updated_at DESC
                     LIMIT ?`,
                  )
                  .all(like, like, like, like, like, limit)
              : sqlite
                  .prepare<
                    [string, string, string, string, string, string, number],
                    RawRow
                  >(
                    `SELECT * FROM source_items
                     WHERE source_type = ?
                       AND (title LIKE ? OR external_id LIKE ? OR summary LIKE ? OR content_text LIKE ? OR author LIKE ?)
                     ORDER BY source_updated_at DESC
                     LIMIT ?`,
                  )
                  .all(sourceType, like, like, like, like, like, limit);
          return rows.map(mapRow);
        }

        const rows =
          sourceType === 'all'
            ? sqlite
                .prepare<[number], RawRow>(
                  'SELECT * FROM source_items ORDER BY source_updated_at DESC LIMIT ?',
                )
                .all(limit)
            : sqlite
                .prepare<[string, number], RawRow>(
                  'SELECT * FROM source_items WHERE source_type = ? ORDER BY source_updated_at DESC LIMIT ?',
                )
                .all(sourceType, limit);
        return rows.map(mapRow);
      },

      updateMetadata(id, patch, nextSummary) {
        const existing = dbApi.sourceItems.getById(id);
        if (!existing) return null;
        const merged = { ...existing.metadata, ...patch };
        const summary = nextSummary ?? existing.summary;
        sqlite
          .prepare(
            'UPDATE source_items SET metadata_json = ?, summary = ? WHERE id = ?',
          )
          .run(JSON.stringify(merged), summary, id);
        sqlite
          .prepare('UPDATE source_items_fts SET summary = ? WHERE item_id = ?')
          .run(summary, id);
        return dbApi.sourceItems.getById(id);
      },

      countsBySource() {
        const rows = sqlite
          .prepare<[], { source_type: string; cnt: number }>(
            'SELECT source_type, COUNT(*) AS cnt FROM source_items GROUP BY source_type',
          )
          .all();
        const counts: Record<string, number> = {};
        for (const r of rows) {
          counts[r.source_type] = r.cnt;
        }
        return counts;
      },

      recordSyncRun(run) {
        const lastSyncedAt = run.lastSyncedAt ?? nowIso();
        sqlite
          .prepare(
            `INSERT INTO source_sync_runs (
              source_type, ok, item_count, account_label, source_base_url, last_error, last_synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(source_type) DO UPDATE SET
              ok = excluded.ok,
              item_count = excluded.item_count,
              account_label = excluded.account_label,
              source_base_url = excluded.source_base_url,
              last_error = excluded.last_error,
              last_synced_at = excluded.last_synced_at`,
          )
          .run(
            run.sourceType,
            run.ok ? 1 : 0,
            run.itemCount,
            run.accountLabel ?? null,
            run.sourceBaseUrl ?? null,
            run.lastError ?? null,
            lastSyncedAt,
          );
        return {
          sourceType: run.sourceType,
          ok: run.ok,
          itemCount: run.itemCount,
          accountLabel: run.accountLabel ?? null,
          sourceBaseUrl: run.sourceBaseUrl ?? null,
          lastError: run.lastError ?? null,
          lastSyncedAt,
        };
      },

      listSyncRuns() {
        const rows = sqlite
          .prepare<
            [],
            {
              source_type: SourceType;
              ok: number;
              item_count: number;
              account_label: string | null;
              source_base_url: string | null;
              last_error: string | null;
              last_synced_at: string;
            }
          >('SELECT * FROM source_sync_runs ORDER BY source_type ASC')
          .all();
        return rows.map((r) => ({
          sourceType: r.source_type,
          ok: r.ok === 1,
          itemCount: r.item_count,
          accountLabel: r.account_label,
          sourceBaseUrl: r.source_base_url,
          lastError: r.last_error,
          lastSyncedAt: r.last_synced_at,
        }));
      },
    },

    village: {
      seedDefaultsIfEmpty() {
        const now = nowIso();
        const defaultAgents: Array<{
          id: string;
          name: string;
          occupation: string;
          aiRole: string;
          zone: string;
          serviceName: string;
          status: VillageAgentStatus;
          currentTicket: string;
          homeX: number;
          homeY: number;
          welcome: string;
        }> = [
          {
            id: 'claude',
            name: 'Claude',
            occupation: 'Master Farmer',
            aiRole: 'Lead Architect',
            zone: 'Terraced Paddy Fields',
            serviceName: 'code-runner-worker',
            status: 'working',
            currentTicket: 'SCOWFM-36378 — Refactor Warehouse Sync Worker',
            homeX: 20,
            homeY: 42,
            welcome:
              'Tending the paddy terraces while refactoring `SCOWFM-36378` with idempotency keys and 30s exponential backoff.',
          },
          {
            id: 'leo',
            name: 'Leo',
            occupation: 'Village Blacksmith',
            aiRole: 'Build & CI Engineer',
            zone: 'Iron & Anvil Forge',
            serviceName: 'code-runner-worker',
            status: 'idle',
            currentTicket: 'Forge & CI Pipeline — All Builds Green',
            homeX: 19,
            homeY: 22,
            welcome:
              'Anvil is hot and all Vite + TypeScript builds are green. Tell me which branch or build check to run next.',
          },
          {
            id: 'sage',
            name: 'Sage',
            occupation: 'Town Magistrate',
            aiRole: 'Code Reviewer (HITL)',
            zone: 'Town Guild Hall',
            serviceName: 'vcs-bitbucket-mcp',
            status: 'alert',
            currentTicket: 'PR #208 — Guard Bitbucket Webhook Retries',
            homeX: 48,
            homeY: 21,
            welcome:
              'Standing by at Guild Hall with PR #208 ready. Approve or ask me to inspect any diff hunk before posting to `bitbucket.mgm-tp.com`.',
          },
          {
            id: 'aria',
            name: 'Aria',
            occupation: 'Village Postmaster',
            aiRole: 'Mail & Triage',
            zone: 'Village Post Office',
            serviceName: 'comms-bridge',
            status: 'input',
            currentTicket: 'Outlook: [Bitbucket] PR #208 Review Requested',
            homeX: 71,
            homeY: 31,
            welcome:
              'Sorted incoming notifications from `webmail.mgm-tp.com`. Need your priority decision on `SCOWFM-36402`.',
          },
          {
            id: 'kai',
            name: 'Kai',
            occupation: 'Signal Millwright',
            aiRole: 'DevOps & Integrations',
            zone: 'Windmill & Signal Tower',
            serviceName: 'telegram-hub',
            status: 'setup',
            currentTicket: 'Telegram Bot Chat ID & .env Sync',
            homeX: 81,
            homeY: 19,
            welcome:
              'Windmill relays are spinning! Bot token is loaded, but Telegram Chat ID still needs verification in Sources & Setup.',
          },
          {
            id: 'mina',
            name: 'Mina',
            occupation: 'Lakeside Librarian',
            aiRole: 'Knowledge Scribe',
            zone: 'Lakeside Scriptorium',
            serviceName: 'knowledge-hub',
            status: 'working',
            currentTicket: 'Collections: Hybrid UI + Local DB ADR-012',
            homeX: 62,
            homeY: 40,
            welcome:
              'Cataloging Jira specs, Outlook summaries, and runbooks in the Lakeside Library so every villager shares context.',
          },
        ];

        const existingState = sqlite
          .prepare<[], { id: string }>(
            "SELECT id FROM village_state WHERE id = 'default'",
          )
          .get();
        if (!existingState) {
          sqlite
            .prepare(
              `INSERT INTO village_state (id, season, gold, selected_agent_id, updated_at)
               VALUES ('default', 'spring', 1240, 'claude', ?)`,
            )
            .run(now);
        }

        const existingCount = sqlite
          .prepare<[], { cnt: number }>(
            'SELECT COUNT(*) AS cnt FROM agent_profiles',
          )
          .get();

        if (!existingCount || existingCount.cnt === 0) {
          const insertAgent = sqlite.prepare(
            `INSERT INTO agent_profiles (
              id, name, occupation, ai_role, zone, service_name, status,
              current_ticket, home_x, home_y, pos_x, pos_y, metadata_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?)`,
          );
          const insertMsg = sqlite.prepare(
            `INSERT INTO agent_chat_messages (
              id, agent_id, sender, content, model, metadata_json, created_at
            ) VALUES (?, ?, 'agent', ?, 'local-seed', '{}', ?)`,
          );
          const seedTx = sqlite.transaction(() => {
            for (const a of defaultAgents) {
              insertAgent.run(
                a.id,
                a.name,
                a.occupation,
                a.aiRole,
                a.zone,
                a.serviceName,
                a.status,
                a.currentTicket,
                a.homeX,
                a.homeY,
                a.homeX,
                a.homeY,
                now,
              );
              insertMsg.run(`msg_${randomUUID()}`, a.id, a.welcome, now);
            }
          });
          seedTx();
        }

        return {
          state: dbApi.village.getState(),
          agents: dbApi.village.listAgents(),
        };
      },

      getState() {
        const row = sqlite
          .prepare<
            [],
            {
              id: string;
              season: VillageSeason;
              gold: number;
              selected_agent_id: string | null;
              updated_at: string;
            }
          >("SELECT * FROM village_state WHERE id = 'default'")
          .get();
        if (!row) {
          const now = nowIso();
          sqlite
            .prepare(
              `INSERT OR IGNORE INTO village_state (id, season, gold, selected_agent_id, updated_at)
               VALUES ('default', 'spring', 1240, 'claude', ?)`,
            )
            .run(now);
          return {
            id: 'default',
            season: 'spring',
            gold: 1240,
            selectedAgentId: 'claude',
            updatedAt: now,
          };
        }
        return {
          id: row.id,
          season: row.season,
          gold: row.gold,
          selectedAgentId: row.selected_agent_id,
          updatedAt: row.updated_at,
        };
      },

      updateState(patch) {
        const current = dbApi.village.getState();
        const nextSeason = patch.season ?? current.season;
        const nextGold =
          typeof patch.gold === 'number' ? patch.gold : current.gold;
        const nextSelected =
          patch.selectedAgentId !== undefined
            ? patch.selectedAgentId
            : current.selectedAgentId;
        const now = nowIso();
        sqlite
          .prepare(
            `UPDATE village_state
             SET season = ?, gold = ?, selected_agent_id = ?, updated_at = ?
             WHERE id = 'default'`,
          )
          .run(nextSeason, nextGold, nextSelected, now);
        return dbApi.village.getState();
      },

      listAgents() {
        const rows = sqlite
          .prepare<
            [],
            {
              id: string;
              name: string;
              occupation: string;
              ai_role: string;
              zone: string;
              service_name: string;
              status: VillageAgentStatus;
              current_ticket: string;
              home_x: number;
              home_y: number;
              pos_x: number;
              pos_y: number;
              metadata_json: string;
              updated_at: string;
            }
          >('SELECT * FROM agent_profiles ORDER BY rowid ASC')
          .all();
        return rows.map((row) => ({
          id: row.id,
          name: row.name,
          occupation: row.occupation,
          aiRole: row.ai_role,
          zone: row.zone,
          serviceName: row.service_name,
          status: row.status,
          currentTicket: row.current_ticket,
          homeX: row.home_x,
          homeY: row.home_y,
          posX: row.pos_x,
          posY: row.pos_y,
          metadata: parseJsonRecord(row.metadata_json),
          updatedAt: row.updated_at,
        }));
      },

      getAgent(id) {
        const row = sqlite
          .prepare<
            [string],
            {
              id: string;
              name: string;
              occupation: string;
              ai_role: string;
              zone: string;
              service_name: string;
              status: VillageAgentStatus;
              current_ticket: string;
              home_x: number;
              home_y: number;
              pos_x: number;
              pos_y: number;
              metadata_json: string;
              updated_at: string;
            }
          >('SELECT * FROM agent_profiles WHERE id = ?')
          .get(id);
        if (!row) return null;
        return {
          id: row.id,
          name: row.name,
          occupation: row.occupation,
          aiRole: row.ai_role,
          zone: row.zone,
          serviceName: row.service_name,
          status: row.status,
          currentTicket: row.current_ticket,
          homeX: row.home_x,
          homeY: row.home_y,
          posX: row.pos_x,
          posY: row.pos_y,
          metadata: parseJsonRecord(row.metadata_json),
          updatedAt: row.updated_at,
        };
      },

      updateAgent(id, patch) {
        const current = dbApi.village.getAgent(id);
        if (!current) return null;
        const now = nowIso();
        const nextName =
          typeof patch.name === 'string' && patch.name.trim().length > 0
            ? patch.name.trim()
            : current.name;
        const nextStatus = patch.status ?? current.status;
        const nextTicket = patch.currentTicket ?? current.currentTicket;
        const nextPosX =
          typeof patch.posX === 'number' ? patch.posX : current.posX;
        const nextPosY =
          typeof patch.posY === 'number' ? patch.posY : current.posY;
        const nextMeta = patch.metadata
          ? { ...current.metadata, ...patch.metadata }
          : current.metadata;
        sqlite
          .prepare(
            `UPDATE agent_profiles
             SET name = ?, status = ?, current_ticket = ?, pos_x = ?, pos_y = ?, metadata_json = ?, updated_at = ?
             WHERE id = ?`,
          )
          .run(
            nextName,
            nextStatus,
            nextTicket,
            nextPosX,
            nextPosY,
            JSON.stringify(nextMeta),
            now,
            id,
          );
        return dbApi.village.getAgent(id);
      },

      listMessages(agentId, limit = 100) {
        const capped = Math.min(Math.max(limit, 1), 500);
        const rows = sqlite
          .prepare<
            [string, number],
            {
              id: string;
              agent_id: string;
              sender: 'user' | 'agent' | 'system';
              content: string;
              model: string | null;
              metadata_json: string;
              created_at: string;
            }
          >(
            `SELECT * FROM (
               SELECT * FROM agent_chat_messages
               WHERE agent_id = ?
               ORDER BY created_at DESC
               LIMIT ?
             ) sub ORDER BY created_at ASC`,
          )
          .all(agentId, capped);
        return rows.map((row) => ({
          id: row.id,
          agentId: row.agent_id,
          sender: row.sender,
          content: row.content,
          model: row.model,
          metadata: parseJsonRecord(row.metadata_json),
          createdAt: row.created_at,
        }));
      },

      appendMessage(input) {
        const parsed = CreateAgentChatMessageSchema.parse(input);
        const id = `msg_${randomUUID()}`;
        const createdAt = nowIso();
        sqlite
          .prepare(
            `INSERT INTO agent_chat_messages (
              id, agent_id, sender, content, model, metadata_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            id,
            parsed.agentId,
            parsed.sender,
            parsed.content,
            parsed.model ?? null,
            JSON.stringify(parsed.metadata),
            createdAt,
          );
        return {
          id,
          agentId: parsed.agentId,
          sender: parsed.sender,
          content: parsed.content,
          model: parsed.model ?? null,
          metadata: parsed.metadata,
          createdAt,
        };
      },

      countMessagesByAgent() {
        const rows = sqlite
          .prepare<[], { agent_id: string; cnt: number }>(
            'SELECT agent_id, COUNT(*) AS cnt FROM agent_chat_messages GROUP BY agent_id',
          )
          .all();
        const counts: Record<string, number> = {};
        for (const r of rows) {
          counts[r.agent_id] = r.cnt;
        }
        return counts;
      },

      exportSupabaseSnapshot() {
        dbApi.village.seedDefaultsIfEmpty();
        const agents = dbApi.village.listAgents();
        const allMessages = sqlite
          .prepare<
            [],
            {
              id: string;
              agent_id: string;
              sender: 'user' | 'agent' | 'system';
              content: string;
              model: string | null;
              metadata_json: string;
              created_at: string;
            }
          >('SELECT * FROM agent_chat_messages ORDER BY created_at ASC')
          .all()
          .map((row) => ({
            id: row.id,
            agentId: row.agent_id,
            sender: row.sender,
            content: row.content,
            model: row.model,
            metadata: parseJsonRecord(row.metadata_json),
            createdAt: row.created_at,
          }));
        return {
          exportedAt: nowIso(),
          villageState: dbApi.village.getState(),
          agentProfiles: agents,
          agentChatMessages: allMessages,
        };
      },
    },
  };

  return dbApi;
}

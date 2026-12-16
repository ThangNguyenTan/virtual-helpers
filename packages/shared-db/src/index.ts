export {
  openDatabase,
  resolveDbPath,
  type DecideActionResult,
  type RecordRunUsageInput,
  type VirtualOfficeDb,
} from './db.js';
export { applyMigrations, MIGRATIONS, type Migration } from './schema.js';
export {
  dispatchApprovalWebhook,
  type WebhookDispatchResult,
} from './webhook.js';
export {
  assembleRagContext,
  buildFtsQuery,
  chunkDocument,
  cosineSimilarity,
  embedTextLocal,
  type DocumentChunk,
} from './rag.js';

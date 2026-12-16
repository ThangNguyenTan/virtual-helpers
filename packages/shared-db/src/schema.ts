import type Database from 'better-sqlite3';

export interface Migration {
  id: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    id: '001_initial',
    sql: `
      CREATE TABLE IF NOT EXISTS pending_actions (
        id TEXT PRIMARY KEY,
        action_type TEXT NOT NULL,
        source_service TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        preview_type TEXT NOT NULL DEFAULT 'json',
        preview_content TEXT,
        risk_level TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'pending',
        callback_url TEXT,
        telegram_chat_id TEXT,
        telegram_message_id INTEGER,
        decided_by TEXT,
        decision_note TEXT,
        execution_result_json TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        decided_at TEXT,
        executed_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_pending_actions_status_created
        ON pending_actions (status, created_at DESC);

      CREATE TABLE IF NOT EXISTS agent_runs (
        id TEXT PRIMARY KEY,
        agent_name TEXT NOT NULL,
        service_name TEXT NOT NULL,
        task_title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'running',
        model TEXT,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        cached_tokens INTEGER NOT NULL DEFAULT 0,
        cost_usd REAL NOT NULL DEFAULT 0,
        worktree_path TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        error_message TEXT,
        started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        finished_at TEXT,
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_agent_runs_status_started
        ON agent_runs (status, started_at DESC);

      CREATE TABLE IF NOT EXISTS inbox_messages (
        id TEXT PRIMARY KEY,
        platform TEXT NOT NULL,
        external_id TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        direction TEXT NOT NULL DEFAULT 'inbound',
        content_type TEXT NOT NULL DEFAULT 'text',
        body TEXT NOT NULL,
        media_path TEXT,
        triage_status TEXT NOT NULL DEFAULT 'unread',
        priority TEXT NOT NULL DEFAULT 'normal',
        draft_reply TEXT,
        raw_json TEXT NOT NULL DEFAULT '{}',
        received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        UNIQUE(platform, external_id)
      );

      CREATE INDEX IF NOT EXISTS idx_inbox_messages_triage_received
        ON inbox_messages (triage_status, received_at DESC);

      CREATE TABLE IF NOT EXISTS media_jobs (
        id TEXT PRIMARY KEY,
        source_path TEXT NOT NULL,
        stage TEXT NOT NULL DEFAULT 'ingest',
        status TEXT NOT NULL DEFAULT 'queued',
        cleaned_video_path TEXT,
        transcript_path TEXT,
        ass_subtitle_path TEXT,
        output_vertical_path TEXT,
        duration_seconds REAL,
        error_message TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_media_jobs_status_updated
        ON media_jobs (status, updated_at DESC);

      CREATE TABLE IF NOT EXISTS telemetry_events (
        id TEXT PRIMARY KEY,
        service_name TEXT NOT NULL,
        agent_run_id TEXT,
        event_type TEXT NOT NULL,
        model TEXT,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        cost_usd REAL NOT NULL DEFAULT 0,
        latency_ms INTEGER,
        payload_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_telemetry_events_created
        ON telemetry_events (created_at DESC);
    `,
  },
  {
    id: '002_knowledge_hub',
    sql: `
      CREATE TABLE IF NOT EXISTS knowledge_docs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL DEFAULT 'playbooks',
        summary TEXT NOT NULL,
        content_md TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        linked_services_json TEXT NOT NULL DEFAULT '[]',
        author TEXT NOT NULL DEFAULT 'human',
        pinned INTEGER NOT NULL DEFAULT 0,
        usage_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_knowledge_docs_category_pinned
        ON knowledge_docs (pinned DESC, category, updated_at DESC);
    `,
  },
  {
    id: '003_knowledge_rag',
    sql: `
      ALTER TABLE knowledge_docs ADD COLUMN source_type TEXT NOT NULL DEFAULT 'markdown';
      ALTER TABLE knowledge_docs ADD COLUMN file_name TEXT;
      ALTER TABLE knowledge_docs ADD COLUMN mime_type TEXT;
      ALTER TABLE knowledge_docs ADD COLUMN file_size_bytes INTEGER;
      ALTER TABLE knowledge_docs ADD COLUMN storage_path TEXT;
      ALTER TABLE knowledge_docs ADD COLUMN chunk_count INTEGER NOT NULL DEFAULT 0;

      CREATE TABLE IF NOT EXISTS knowledge_chunks (
        id TEXT PRIMARY KEY,
        doc_id TEXT NOT NULL REFERENCES knowledge_docs(id) ON DELETE CASCADE,
        chunk_index INTEGER NOT NULL,
        heading TEXT,
        content TEXT NOT NULL,
        token_estimate INTEGER NOT NULL DEFAULT 0,
        embedding_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc
        ON knowledge_chunks (doc_id, chunk_index);

      CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_chunks_fts USING fts5(
        chunk_id UNINDEXED,
        doc_id UNINDEXED,
        title,
        heading,
        content,
        tokenize='porter unicode61'
      );
    `,
  },
  {
    id: '004_source_intel',
    sql: `
      CREATE TABLE IF NOT EXISTS source_items (
        id TEXT PRIMARY KEY,
        source_type TEXT NOT NULL,
        item_kind TEXT NOT NULL DEFAULT 'item',
        external_id TEXT NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        priority TEXT NOT NULL DEFAULT 'normal',
        author TEXT NOT NULL DEFAULT '',
        assignee TEXT NOT NULL DEFAULT '',
        project_or_space TEXT NOT NULL DEFAULT '',
        source_url TEXT,
        summary TEXT NOT NULL DEFAULT '',
        content_text TEXT NOT NULL DEFAULT '',
        tags_json TEXT NOT NULL DEFAULT '[]',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        source_updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        synced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        UNIQUE(source_type, external_id)
      );

      CREATE INDEX IF NOT EXISTS idx_source_items_type_updated
        ON source_items (source_type, source_updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_source_items_status_updated
        ON source_items (status, source_updated_at DESC);

      CREATE VIRTUAL TABLE IF NOT EXISTS source_items_fts USING fts5(
        item_id UNINDEXED,
        source_type UNINDEXED,
        external_id,
        title,
        subtitle,
        author,
        assignee,
        project_or_space,
        summary,
        content_text,
        tags,
        tokenize='porter unicode61'
      );

      CREATE TABLE IF NOT EXISTS source_sync_runs (
        source_type TEXT PRIMARY KEY,
        ok INTEGER NOT NULL DEFAULT 0,
        item_count INTEGER NOT NULL DEFAULT 0,
        account_label TEXT,
        source_base_url TEXT,
        last_error TEXT,
        last_synced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `,
  },
  {
    id: '005_agent_chat_and_village',
    sql: `
      CREATE TABLE IF NOT EXISTS agent_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        occupation TEXT NOT NULL,
        ai_role TEXT NOT NULL,
        zone TEXT NOT NULL,
        service_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'idle',
        current_ticket TEXT NOT NULL DEFAULT '',
        home_x REAL NOT NULL DEFAULT 48,
        home_y REAL NOT NULL DEFAULT 31,
        pos_x REAL NOT NULL DEFAULT 48,
        pos_y REAL NOT NULL DEFAULT 31,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE TABLE IF NOT EXISTS agent_chat_messages (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL REFERENCES agent_profiles(id) ON DELETE CASCADE,
        sender TEXT NOT NULL,
        content TEXT NOT NULL,
        model TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );

      CREATE INDEX IF NOT EXISTS idx_agent_chat_messages_agent_created
        ON agent_chat_messages (agent_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS village_state (
        id TEXT PRIMARY KEY,
        season TEXT NOT NULL DEFAULT 'spring',
        gold INTEGER NOT NULL DEFAULT 1240,
        selected_agent_id TEXT,
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `,
  },
];

export function applyMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `);

  const hasMigration = db.prepare<[string], { id: string }>(
    'SELECT id FROM schema_migrations WHERE id = ?',
  );
  const insertMigration = db.prepare<[string]>(
    'INSERT INTO schema_migrations (id) VALUES (?)',
  );

  for (const migration of MIGRATIONS) {
    const existing = hasMigration.get(migration.id);
    if (existing) {
      continue;
    }

    const runMigration = db.transaction(() => {
      db.exec(migration.sql);
      insertMigration.run(migration.id);
    });
    runMigration();
  }
}

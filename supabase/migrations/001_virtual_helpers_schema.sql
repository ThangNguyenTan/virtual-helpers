-- Virtual Helpers — Supabase (PostgreSQL) Migration Schema
-- Mirrors local SQLite schema (packages/shared-db/src/schema.ts) for seamless
-- migration from data/virtual-office.db to Supabase PostgreSQL.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Village State & Agent Profiles + Persistent Chat
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.agent_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  occupation TEXT NOT NULL,
  ai_role TEXT NOT NULL,
  zone TEXT NOT NULL,
  service_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'idle'
    CHECK (status IN ('working', 'idle', 'input', 'setup', 'alert')),
  current_ticket TEXT NOT NULL DEFAULT '',
  home_x DOUBLE PRECISION NOT NULL DEFAULT 48,
  home_y DOUBLE PRECISION NOT NULL DEFAULT 31,
  pos_x DOUBLE PRECISION NOT NULL DEFAULT 48,
  pos_y DOUBLE PRECISION NOT NULL DEFAULT 31,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.agent_chat_messages (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  agent_id TEXT NOT NULL REFERENCES public.agent_profiles(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'agent', 'system')),
  content TEXT NOT NULL,
  model TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_chat_messages_agent_created
  ON public.agent_chat_messages (agent_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.village_state (
  id TEXT PRIMARY KEY DEFAULT 'default',
  season TEXT NOT NULL DEFAULT 'spring'
    CHECK (season IN ('spring', 'summer', 'autumn', 'winter')),
  gold INTEGER NOT NULL DEFAULT 1240,
  selected_agent_id TEXT REFERENCES public.agent_profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. HITL Approvals, Agent Runs, Inbox, Knowledge & Gathered Sources
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.pending_actions (
  id TEXT PRIMARY KEY,
  action_type TEXT NOT NULL,
  source_service TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  preview_type TEXT NOT NULL DEFAULT 'json',
  preview_content TEXT,
  risk_level TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'pending',
  callback_url TEXT,
  telegram_chat_id TEXT,
  telegram_message_id BIGINT,
  decided_by TEXT,
  decision_note TEXT,
  execution_result JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pending_actions_status_created
  ON public.pending_actions (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.agent_runs (
  id TEXT PRIMARY KEY,
  agent_name TEXT NOT NULL,
  service_name TEXT NOT NULL,
  task_title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  model TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cached_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  worktree_path TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inbox_messages (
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
  raw JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform, external_id)
);

CREATE TABLE IF NOT EXISTS public.knowledge_docs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'playbooks',
  source_type TEXT NOT NULL DEFAULT 'markdown',
  file_name TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT,
  storage_path TEXT,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  content_md TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_services JSONB NOT NULL DEFAULT '[]'::jsonb,
  author TEXT NOT NULL DEFAULT 'human',
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.source_items (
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
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_type, external_id)
);

CREATE TABLE IF NOT EXISTS public.source_sync_runs (
  source_type TEXT PRIMARY KEY,
  ok BOOLEAN NOT NULL DEFAULT FALSE,
  item_count INTEGER NOT NULL DEFAULT 0,
  account_label TEXT,
  source_base_url TEXT,
  last_error TEXT,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. Row-Level Security (enable when configuring Supabase Auth)
-- ============================================================================
-- ALTER TABLE public.agent_profiles ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.agent_chat_messages ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.village_state ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "authenticated_full_access" ON public.agent_chat_messages
--   FOR ALL TO authenticated USING (true) WITH CHECK (true);

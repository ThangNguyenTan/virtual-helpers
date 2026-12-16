export type ImplStatus = 'implemented' | 'partial' | 'planned';
export type ArchLayer = 'interface' | 'service' | 'core' | 'external';
export type AppViewLink =
  | 'office'
  | 'knowledge'
  | 'operations'
  | 'settings'
  | 'uikit';

export interface ArchModule {
  id: string;
  name: string;
  packageName: string;
  path: string;
  layer: ArchLayer;
  phase: 1 | 2 | 3;
  status: ImplStatus;
  progressPct: number;
  summary: string;
  implementedItems: string[];
  remainingItems: string[];
  keyFiles: string[];
  tablesTouched: string[];
  endpointsOrTools: string[];
  relatedFlowIds: string[];
  appViewLink?: AppViewLink;
}

export interface FlowStep {
  stepNumber: number;
  moduleId: string;
  title: string;
  detail: string;
  mechanism: string;
  artifactOrFile: string;
  status: ImplStatus;
}

export interface EndToEndFlow {
  id: string;
  title: string;
  shortLabel: string;
  status: ImplStatus;
  phase: 1 | 2 | 3;
  trigger: string;
  outcome: string;
  involvedModuleIds: string[];
  steps: FlowStep[];
}

export const ARCH_LAYERS: Array<{
  id: ArchLayer;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'interface',
    label: '1. Interfaces & Clients',
    subtitle: 'Human-facing surfaces & AI coding hosts',
  },
  {
    id: 'service',
    label: '2. Domain Services & MCP',
    subtitle: 'MCP servers, Telegram bot, and background workers',
  },
  {
    id: 'core',
    label: '3. Shared Core & SQLite',
    subtitle: 'WAL database, Hybrid RAG engine, Zod schemas, UI Kit',
  },
  {
    id: 'external',
    label: '4. External APIs & Local Runtime',
    subtitle: 'Cloud REST endpoints & local CLI/Docker tooling',
  },
];

export const ARCHITECTURE_MODULES: ArchModule[] = [
  // --- Interface Tier ---
  {
    id: 'office-hq-ui',
    name: 'HQ Control Room & 3D Studio',
    packageName: '@virtual-office/office-hq-ui',
    path: 'apps/office-hq-ui',
    layer: 'interface',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'Thin React/Vite App Shell mounting 5 lazy-loaded workspace Micro-Frontends (packages/mfe-*) + local native node:http API server.',
    implementedItems: [
      'Thin App Shell with Airbnb 3-tab PillBar, Studio Menu (☰), and Ctrl+K Command Palette',
      '5 lazy-loaded MFE packages: mfe-office-3d, mfe-knowledge, mfe-architecture, mfe-control-room, mfe-settings',
      'Knowledge Hub UI with drag-and-drop multi-format upload & Hybrid RAG search',
      'Control Room with Approval Queue, Diff Inspector & Token Telemetry',
      'Native node:http API (/api/dashboard, /api/approvals, /api/knowledge, /api/env)',
    ],
    remainingItems: [],
    keyFiles: [
      'apps/office-hq-ui/server/app.ts',
      'apps/office-hq-ui/server/doc-parser.ts',
      'apps/office-hq-ui/src/components/office-3d/VirtualOffice3D.tsx',
      'apps/office-hq-ui/src/components/KnowledgeHubView.tsx',
    ],
    tablesTouched: [
      'pending_actions',
      'agent_runs',
      'inbox_messages',
      'media_jobs',
      'telemetry_events',
      'knowledge_docs',
      'knowledge_chunks',
    ],
    endpointsOrTools: [
      'GET /api/dashboard',
      'POST /api/approvals/:id/decision',
      'POST /api/knowledge/upload',
      'POST /api/knowledge/rag-search',
      'POST /api/agents/simulate',
      'GET/POST /api/env',
    ],
    relatedFlowIds: [
      'virtual-office-3d',
      'hitl-bitbucket-comment',
      'knowledge-rag-ingest',
    ],
    appViewLink: 'office',
  },
  {
    id: 'telegram-hub',
    name: 'Telegram Hub (grammY)',
    packageName: '@virtual-office/telegram-hub',
    path: 'services/telegram-hub',
    layer: 'interface',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'Interactive grammY bot for mobile HITL Approve/Reject buttons, /status telemetry, /simulate_approval, voice-note ingest, and daily cron briefings.',
    implementedItems: [
      '/status, /pending, /simulate_approval command handlers',
      'Inline [Approve] / [Reject] callback query handlers updating SQLite + firing webhook',
      'Voice note (.ogg) download via native fetch into data/voice-notes/ + inbox_messages',
      'node-cron daily briefing & background pending_actions poller',
    ],
    remainingItems: [],
    keyFiles: [
      'services/telegram-hub/src/bot.ts',
      'services/telegram-hub/src/hitl.ts',
      'services/telegram-hub/src/formatters.ts',
    ],
    tablesTouched: ['pending_actions', 'agent_runs', 'inbox_messages', 'telemetry_events'],
    endpointsOrTools: [
      '/status',
      '/pending',
      '/simulate_approval',
      'callbackQuery(approve|reject:id)',
    ],
    relatedFlowIds: ['hitl-bitbucket-comment', 'telegram-voice-briefing'],
  },
  {
    id: 'mcp-clients',
    name: 'Antigravity & Claude Code Hosts',
    packageName: 'mcp.json',
    path: 'mcp.json',
    layer: 'interface',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'Unified MCP host configuration connecting Google Antigravity and Claude Code CLI to local custom MCP servers and standard git/filesystem/memory/playwright/atlassian tools.',
    implementedItems: [
      'Unified mcp.json wiring virtual-office-bitbucket, git, filesystem, memory, playwright, atlassian',
    ],
    remainingItems: [],
    keyFiles: ['mcp.json'],
    tablesTouched: [],
    endpointsOrTools: ['MCP stdio transport'],
    relatedFlowIds: ['hitl-bitbucket-comment', 'knowledge-rag-ingest'],
  },

  // --- Domain Services & MCP Tier ---
  {
    id: 'vcs-bitbucket-mcp',
    name: 'Bitbucket & RAG MCP Server',
    packageName: '@virtual-office/vcs-bitbucket-mcp',
    path: 'services/vcs-bitbucket-mcp',
    layer: 'service',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'Lightweight @modelcontextprotocol/sdk stdio server using native fetch for Bitbucket Cloud + strict HITL gating + Hybrid RAG knowledge retrieval.',
    implementedItems: [
      'Read tools: list_prs, get_diff, get_comments, get_approval_status',
      'HITL-gated post_comment (queues pending_actions, never mutates directly)',
      'execute_approved_comment (refuses execution unless status === "approved")',
      'rag_search_knowledge tool exposing SQLite Hybrid RAG to AI agents',
    ],
    remainingItems: [],
    keyFiles: [
      'services/vcs-bitbucket-mcp/src/server.ts',
      'services/vcs-bitbucket-mcp/src/bitbucket-client.ts',
      'services/vcs-bitbucket-mcp/src/index.ts',
    ],
    tablesTouched: ['pending_actions', 'telemetry_events', 'knowledge_chunks', 'knowledge_chunks_fts'],
    endpointsOrTools: [
      'list_prs',
      'get_diff',
      'get_comments',
      'post_comment',
      'execute_approved_comment',
      'rag_search_knowledge',
    ],
    relatedFlowIds: ['hitl-bitbucket-comment', 'knowledge-rag-ingest'],
  },
  {
    id: 'code-runner-worker',
    name: 'Code Runner Worker',
    packageName: '@virtual-office/code-runner-worker',
    path: 'services/code-runner-worker',
    layer: 'service',
    phase: 2,
    status: 'partial',
    progressPct: 35,
    summary:
      'Autonomous coding worker scaffold that isolates tasks in Git worktrees, runs claude -p, tracks token spend in agent_runs, and queues Draft PRs via HITL.',
    implementedItems: [
      'CodeRunnerTaskSchema Zod contract & worktree path resolver',
      'queueDraftPrApproval helper creating high-risk pending_actions',
    ],
    remainingItems: [
      'Wire BullMQ / Redis job consumer loop (docker-compose.yml ready)',
      'Execute git worktree add + child_process spawn("claude", ["-p", ...])',
      'Stream stdout token telemetry into agentRuns.recordUsage()',
    ],
    keyFiles: ['services/code-runner-worker/src/index.ts'],
    tablesTouched: ['agent_runs', 'pending_actions', 'telemetry_events'],
    endpointsOrTools: ['queueDraftPrApproval()', 'resolveWorktreePath()'],
    relatedFlowIds: ['autonomous-code-runner', 'virtual-office-3d'],
  },
  {
    id: 'comms-bridge',
    name: 'Comms Bridge',
    packageName: '@virtual-office/comms-bridge',
    path: 'services/comms-bridge',
    layer: 'service',
    phase: 2,
    status: 'partial',
    progressPct: 40,
    summary:
      'Unified message normalizer + webhook ingest receiver + scheduled digest generator for Telegram MTProto, Zalo OA, and Messenger read-and-draft triage.',
    implementedItems: [
      'CommsMessageSchema normalization & inbox_messages SQLite upsert',
      'Native node:http /webhooks/ingest receiver & node-cron digest scheduler',
    ],
    remainingItems: [
      'Connect GramJS MTProto userbot session for personal Telegram inbox sync',
      'Add Zalo OA & Meta X-Hub-Signature-256 webhook signature verification',
      'Add AI draft-reply generator gated by HITL pending_actions',
    ],
    keyFiles: ['services/comms-bridge/src/index.ts'],
    tablesTouched: ['inbox_messages', 'pending_actions'],
    endpointsOrTools: ['POST /webhooks/ingest', 'buildDigestSummary()'],
    relatedFlowIds: ['telegram-voice-briefing'],
  },
  {
    id: 'media-worker',
    name: 'Media Production Worker',
    packageName: '@virtual-office/media-worker',
    path: 'services/media-worker',
    layer: 'service',
    phase: 3,
    status: 'partial',
    progressPct: 35,
    summary:
      'Local video folder scanner and 9:16 vertical clip pipeline (auto-editor -> faster-whisper -> FFmpeg .ass renderer) with HITL publish gate.',
    implementedItems: [
      'buildPipelineCommands() for auto-editor, faster-whisper, and FFmpeg 1080x1920 .ass',
      'scanMediaInbox() registering new files into SQLite media_jobs',
      'queueMediaPublishApproval() creating HITL publish gates',
    ],
    remainingItems: [
      'Daemon file watcher loop executing child_process CLI stages sequentially',
      'Convert .srt output to styled .ass karaoke/caption file',
      'Add YouTube / TikTok / Meta native fetch uploaders after HITL approval',
    ],
    keyFiles: ['services/media-worker/src/index.ts'],
    tablesTouched: ['media_jobs', 'pending_actions'],
    endpointsOrTools: ['scanMediaInbox()', 'buildPipelineCommands()', 'queueMediaPublishApproval()'],
    relatedFlowIds: ['media-vertical-pipeline', 'virtual-office-3d'],
  },

  // --- Shared Core & SQLite Tier ---
  {
    id: 'shared-db',
    name: 'SQLite WAL Core & Hybrid RAG',
    packageName: '@virtual-office/shared-db',
    path: 'packages/shared-db',
    layer: 'core',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'better-sqlite3 WAL-mode persistence with auto-migrations (001–003), atomic HITL state transitions, telemetry aggregation, and Hybrid FTS5 BM25 + Vector RRF search.',
    implementedItems: [
      'Auto-migrations 001_initial, 002_knowledge_hub, 003_knowledge_rag',
      'Atomic pendingActions.decide() preventing double-execution races',
      'agentRuns.recordUsage() single-transaction run + telemetry accounting',
      'chunkDocument(), 256d embedTextLocal(), FTS5 BM25 + RRF ragSearch()',
    ],
    remainingItems: [],
    keyFiles: [
      'packages/shared-db/src/db.ts',
      'packages/shared-db/src/schema.ts',
      'packages/shared-db/src/rag.ts',
      'packages/shared-db/src/webhook.ts',
    ],
    tablesTouched: [
      'pending_actions',
      'agent_runs',
      'inbox_messages',
      'media_jobs',
      'telemetry_events',
      'knowledge_docs',
      'knowledge_chunks',
      'knowledge_chunks_fts',
    ],
    endpointsOrTools: ['openDatabase()', 'db.pendingActions.*', 'db.knowledge.ragSearch()'],
    relatedFlowIds: [
      'hitl-bitbucket-comment',
      'knowledge-rag-ingest',
      'virtual-office-3d',
      'telegram-voice-briefing',
      'autonomous-code-runner',
      'media-vertical-pipeline',
    ],
  },
  {
    id: 'shared-types',
    name: 'Unified Zod Schemas',
    packageName: '@virtual-office/shared-types',
    path: 'packages/shared-types',
    layer: 'core',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'Browser-safe Zod v4 contracts shared across frontend, backend API, MCP servers, and background workers.',
    implementedItems: [
      'PendingAction, ApprovalRequest, AgentRun, CommsMessage, MediaJob, TelemetrySummary',
      'KnowledgeDoc, KnowledgeSourceType, RagSearchHit, RagSearchResponse',
    ],
    remainingItems: [],
    keyFiles: ['packages/shared-types/src/index.ts'],
    tablesTouched: [],
    endpointsOrTools: ['Zod v4 runtime validation'],
    relatedFlowIds: ['hitl-bitbucket-comment', 'knowledge-rag-ingest'],
  },
  {
    id: 'ui-kit',
    name: 'Airbnb-Crafted UI Kit',
    packageName: '@virtual-office/ui-kit',
    path: 'packages/ui-kit',
    layer: 'core',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'Shared design tokens (tokens.css) and React primitives (Button, SurfaceCard, PillBar, CategoryTabs, CodeDiffView, Fields) enforcing Airbnb light-craft across all tools.',
    implementedItems: [
      'tokens.css & VO_TOKENS (#FFFFFF canvas, #F7F7F7 fog, #FF385C Rausch coral)',
      '13 exported primitives + DESIGN_SYSTEM.md guidelines',
    ],
    remainingItems: [],
    keyFiles: [
      'packages/ui-kit/src/tokens.css',
      'packages/ui-kit/src/index.ts',
      'packages/ui-kit/DESIGN_SYSTEM.md',
    ],
    tablesTouched: [],
    endpointsOrTools: ['@virtual-office/ui-kit'],
    relatedFlowIds: ['virtual-office-3d'],
    appViewLink: 'uikit',
  },

  // --- External & Runtime Tier ---
  {
    id: 'ext-vcs-atlassian',
    name: 'Bitbucket Cloud & Atlassian APIs',
    packageName: 'REST v2.0 / mcp-atlassian',
    path: '.env',
    layer: 'external',
    phase: 1,
    status: 'implemented',
    progressPct: 100,
    summary:
      'External Bitbucket Cloud REST v2.0 (native fetch) and Jira/Confluence MCP credentials configured via .env.',
    implementedItems: [
      'Bearer / Basic Auth support in BitbucketClient',
      'Jira & Confluence env wiring in mcp.json & .env UI',
    ],
    remainingItems: [],
    keyFiles: ['.env.example', 'mcp.json'],
    tablesTouched: [],
    endpointsOrTools: ['api.bitbucket.org/2.0', 'id.atlassian.com'],
    relatedFlowIds: ['hitl-bitbucket-comment'],
    appViewLink: 'settings',
  },
  {
    id: 'ext-comms-media',
    name: 'Local CLI & Comms Runtime',
    packageName: 'Redis / FFmpeg / Whisper / Claude CLI',
    path: 'docker-compose.yml',
    layer: 'external',
    phase: 2,
    status: 'partial',
    progressPct: 45,
    summary:
      'Telegram Bot API (live), optional Redis container (docker-compose.yml), and local Phase 2–3 CLI tools (claude -p, auto-editor, faster-whisper, ffmpeg).',
    implementedItems: [
      'Telegram Bot API integration & live token tester in HQ UI',
      'docker-compose.yml Redis 7 container definition',
    ],
    remainingItems: [
      'Install/verify auto-editor, faster-whisper, and ffmpeg locally for Phase 3',
      'Connect Zalo OA & Meta Messenger developer webhooks for Phase 2',
    ],
    keyFiles: ['docker-compose.yml', '.env.example'],
    tablesTouched: [],
    endpointsOrTools: ['api.telegram.org', 'redis://127.0.0.1:6379', 'claude -p', 'ffmpeg'],
    relatedFlowIds: [
      'telegram-voice-briefing',
      'autonomous-code-runner',
      'media-vertical-pipeline',
    ],
    appViewLink: 'settings',
  },
];

export const END_TO_END_FLOWS: EndToEndFlow[] = [
  {
    id: 'hitl-bitbucket-comment',
    title: 'HITL-Gated Bitbucket PR Comment',
    shortLabel: 'Bitbucket HITL',
    status: 'implemented',
    phase: 1,
    trigger: 'AI host (Antigravity / Claude Code) calls MCP post_comment',
    outcome:
      'Comment is held in SQLite until human approves in Telegram or HQ UI, then posted safely to Bitbucket.',
    involvedModuleIds: [
      'mcp-clients',
      'vcs-bitbucket-mcp',
      'shared-db',
      'telegram-hub',
      'office-hq-ui',
      'ext-vcs-atlassian',
    ],
    steps: [
      {
        stepNumber: 1,
        moduleId: 'mcp-clients',
        title: 'AI Agent requests PR comment',
        detail:
          'Antigravity or Claude Code invokes post_comment on the stdio MCP server with repoSlug, prId, and comment text.',
        mechanism: 'MCP stdio',
        artifactOrFile: 'mcp.json',
        status: 'implemented',
      },
      {
        stepNumber: 2,
        moduleId: 'vcs-bitbucket-mcp',
        title: 'HITL Gate blocks direct mutation',
        detail:
          'post_comment validates inputs with Zod and inserts a pending_actions row instead of calling Bitbucket POST.',
        mechanism: 'Zod + Gate',
        artifactOrFile: 'services/vcs-bitbucket-mcp/src/server.ts',
        status: 'implemented',
      },
      {
        stepNumber: 3,
        moduleId: 'shared-db',
        title: 'Queued in SQLite WAL pending_actions',
        detail:
          'Action is persisted with status="pending", preview_content, and callback_url plus an approval.requested telemetry event.',
        mechanism: 'SQLite WAL',
        artifactOrFile: 'packages/shared-db/src/db.ts',
        status: 'implemented',
      },
      {
        stepNumber: 4,
        moduleId: 'telegram-hub',
        title: 'Pushed to Telegram & HQ Control Room',
        detail:
          'telegram-hub polls unnotified actions and sends [Approve] / [Reject] inline buttons; HQ UI & 3D Studio display it simultaneously.',
        mechanism: 'grammY / HTTP',
        artifactOrFile: 'services/telegram-hub/src/bot.ts',
        status: 'implemented',
      },
      {
        stepNumber: 5,
        moduleId: 'office-hq-ui',
        title: 'Human Approves -> Atomic Decide + Webhook',
        detail:
          'Clicking Approve runs atomic UPDATE ... WHERE status="pending" and dispatches POST /api/webhooks/approval.',
        mechanism: 'Atomic SQL + Webhook',
        artifactOrFile: 'packages/shared-db/src/webhook.ts',
        status: 'implemented',
      },
      {
        stepNumber: 6,
        moduleId: 'ext-vcs-atlassian',
        title: 'execute_approved_comment posts to Bitbucket',
        detail:
          'MCP tool verifies status === "approved", calls Bitbucket REST v2.0 via native fetch, and marks status="executed".',
        mechanism: 'Native fetch POST',
        artifactOrFile: 'services/vcs-bitbucket-mcp/src/bitbucket-client.ts',
        status: 'implemented',
      },
    ],
  },
  {
    id: 'knowledge-rag-ingest',
    title: 'Multi-Format Document Upload & Hybrid RAG',
    shortLabel: 'Knowledge RAG',
    status: 'implemented',
    phase: 1,
    trigger: 'Drop PDF/DOCX/PPTX/XLSX/MD in Knowledge Hub or query via MCP/UI',
    outcome:
      'Original file is saved, parsed into sections, chunked, and retrieved via FTS5 BM25 + 256d Vector RRF.',
    involvedModuleIds: [
      'office-hq-ui',
      'shared-db',
      'shared-types',
      'vcs-bitbucket-mcp',
      'mcp-clients',
    ],
    steps: [
      {
        stepNumber: 1,
        moduleId: 'office-hq-ui',
        title: 'User drops document in Knowledge Hub',
        detail:
          'Browser encodes file to base64 and sends POST /api/knowledge/upload with category and linked agent services.',
        mechanism: 'HTTP POST',
        artifactOrFile: 'apps/office-hq-ui/src/components/KnowledgeHubView.tsx',
        status: 'implemented',
      },
      {
        stepNumber: 2,
        moduleId: 'office-hq-ui',
        title: 'Format-specific text extraction',
        detail:
          'doc-parser extracts pages/slides/sheets using unpdf (PDF), mammoth (DOCX), and fflate (PPTX/XLSX) and saves original in data/knowledge-files/.',
        mechanism: 'MIT/BSD Parsers',
        artifactOrFile: 'apps/office-hq-ui/server/doc-parser.ts',
        status: 'implemented',
      },
      {
        stepNumber: 3,
        moduleId: 'shared-db',
        title: 'Heading-aware chunking & dual indexing',
        detail:
          'chunkDocument() splits into ~750-char overlapping chunks, computes 256d unit vectors, and populates knowledge_chunks + knowledge_chunks_fts.',
        mechanism: 'FTS5 + 256d Vector',
        artifactOrFile: 'packages/shared-db/src/rag.ts',
        status: 'implemented',
      },
      {
        stepNumber: 4,
        moduleId: 'shared-db',
        title: 'Hybrid Reciprocal Rank Fusion (RRF)',
        detail:
          'ragSearch() fuses FTS5 BM25 lexical ranks with cosine vector similarity and returns ranked citations + assembledContext.',
        mechanism: 'Hybrid RRF',
        artifactOrFile: 'packages/shared-db/src/db.ts',
        status: 'implemented',
      },
      {
        stepNumber: 5,
        moduleId: 'vcs-bitbucket-mcp',
        title: 'Grounded retrieval in UI & MCP agents',
        detail:
          'Results render with % match & Copy Context in UI, and Antigravity/Claude Code can query them via MCP rag_search_knowledge.',
        mechanism: 'MCP stdio + UI',
        artifactOrFile: 'services/vcs-bitbucket-mcp/src/server.ts',
        status: 'implemented',
      },
    ],
  },
  {
    id: 'virtual-office-3d',
    title: '3D Virtual Office Live State & Pathfinding',
    shortLabel: '3D Office Sync',
    status: 'implemented',
    phase: 1,
    trigger: '5s poll, Simulate button, or clicking floor/agent in 3D Studio',
    outcome:
      'SQLite agent_runs & pending_actions drive 6 unique 3D characters walking through doorways to desks, Approval Room, or Library.',
    involvedModuleIds: [
      'shared-db',
      'office-hq-ui',
      'ui-kit',
      'code-runner-worker',
      'media-worker',
    ],
    steps: [
      {
        stepNumber: 1,
        moduleId: 'shared-db',
        title: 'SQLite stores runs, approvals & docs',
        detail:
          'agent_runs, pending_actions, and knowledge_docs serve as the single source of truth for agent activity.',
        mechanism: 'SQLite WAL',
        artifactOrFile: 'packages/shared-db/src/db.ts',
        status: 'implemented',
      },
      {
        stepNumber: 2,
        moduleId: 'office-hq-ui',
        title: 'HQ API serves snapshot & /api/agents/simulate',
        detail:
          'Zustand store polls /api/dashboard every 5s and dispatches POST /api/agents/simulate on Assign/Finish Task.',
        mechanism: 'HTTP JSON + Zustand',
        artifactOrFile: 'apps/office-hq-ui/src/store/useHqStore.ts',
        status: 'implemented',
      },
      {
        stepNumber: 3,
        moduleId: 'office-hq-ui',
        title: 'Corridor waypoint pathfinding',
        detail:
          'deriveAgentIntents() maps runs to desks, pending approvals to the Glassroom, and idle staff to the Knowledge Library; computePath() routes via doorways.',
        mechanism: '60fps RAF Engine',
        artifactOrFile: 'apps/office-hq-ui/src/components/office-floor/floorEngine.ts',
        status: 'implemented',
      },
      {
        stepNumber: 4,
        moduleId: 'office-hq-ui',
        title: 'Three.js 3D loft & unique character cast',
        detail:
          'VirtualOffice3D renders 6 bespoke characters (or Xbot/RobotExpressive GLBs), glowing monitors, and projected HTML speech bubbles.',
        mechanism: 'Three.js WebGL',
        artifactOrFile: 'apps/office-hq-ui/src/components/office-3d/VirtualOffice3D.tsx',
        status: 'implemented',
      },
      {
        stepNumber: 5,
        moduleId: 'ui-kit',
        title: 'Airbnb-crafted inline approval & HUD',
        detail:
          'Floating SurfaceCard overlays let you inspect tasks, read linked playbooks, and approve/reject inside the 3D world.',
        mechanism: 'UI Kit Primitives',
        artifactOrFile: 'packages/ui-kit/src/index.ts',
        status: 'implemented',
      },
    ],
  },
  {
    id: 'telegram-voice-briefing',
    title: 'Telegram Voice Note & Morning Briefing',
    shortLabel: 'Telegram Comms',
    status: 'implemented',
    phase: 1,
    trigger: 'User sends voice note on Telegram or 8:00 AM cron fires',
    outcome:
      'Voice audio is saved locally, indexed in inbox_messages, and surfaced in HQ Inbox + morning digest.',
    involvedModuleIds: [
      'telegram-hub',
      'shared-db',
      'office-hq-ui',
      'comms-bridge',
      'ext-comms-media',
    ],
    steps: [
      {
        stepNumber: 1,
        moduleId: 'telegram-hub',
        title: 'grammY receives voice message',
        detail:
          'bot.on("message:voice") reads voice metadata and fetches the .ogg file via Telegram Bot File API.',
        mechanism: 'grammY + native fetch',
        artifactOrFile: 'services/telegram-hub/src/bot.ts',
        status: 'implemented',
      },
      {
        stepNumber: 2,
        moduleId: 'shared-db',
        title: 'Deduplicated upsert into inbox_messages',
        detail:
          'inboxMessages.upsert() stores sender, duration, and local mediaPath keyed by UNIQUE(platform, external_id).',
        mechanism: 'SQLite Upsert',
        artifactOrFile: 'packages/shared-db/src/db.ts',
        status: 'implemented',
      },
      {
        stepNumber: 3,
        moduleId: 'telegram-hub',
        title: '8:00 AM node-cron daily briefing',
        detail:
          'Scheduled cron summarizes pending approvals, unread inbox count, and today’s USD spend to TELEGRAM_ADMIN_CHAT_ID.',
        mechanism: 'node-cron',
        artifactOrFile: 'services/telegram-hub/src/formatters.ts',
        status: 'implemented',
      },
      {
        stepNumber: 4,
        moduleId: 'comms-bridge',
        title: 'Zalo & Messenger webhook ingest (Phase 2)',
        detail:
          'comms-bridge normalizes external webhook payloads into the same inbox_messages table; MTProto & signature checks are next.',
        mechanism: 'HTTP Webhook',
        artifactOrFile: 'services/comms-bridge/src/index.ts',
        status: 'partial',
      },
    ],
  },
  {
    id: 'autonomous-code-runner',
    title: 'Autonomous Git Worktree Code Runner',
    shortLabel: 'Code Runner (P2)',
    status: 'partial',
    phase: 2,
    trigger: 'Queued coding task (Jira / HQ) picked up by worker',
    outcome:
      'Claude Code CLI implements & tests in an isolated Git worktree, then queues a Draft PR for HITL approval.',
    involvedModuleIds: [
      'ext-comms-media',
      'code-runner-worker',
      'shared-db',
      'office-hq-ui',
    ],
    steps: [
      {
        stepNumber: 1,
        moduleId: 'ext-comms-media',
        title: 'Redis BullMQ queue & Git worktree isolation',
        detail:
          'docker-compose.yml provides local Redis 7; worker resolves isolated ./.worktrees/<branch> directory.',
        mechanism: 'Redis + Git Worktree',
        artifactOrFile: 'docker-compose.yml',
        status: 'partial',
      },
      {
        stepNumber: 2,
        moduleId: 'code-runner-worker',
        title: 'Run claude -p & verify tests',
        detail:
          'Worker scaffold defines CodeRunnerTaskSchema; spawning claude -p and streaming token telemetry is the remaining Phase 2 step.',
        mechanism: 'CLI Subprocess',
        artifactOrFile: 'services/code-runner-worker/src/index.ts',
        status: 'partial',
      },
      {
        stepNumber: 3,
        moduleId: 'shared-db',
        title: 'Queue Draft PR via HITL gate',
        detail:
          'queueDraftPrApproval() inserts a high-risk pending_actions diff record in SQLite for human approval.',
        mechanism: 'SQLite HITL',
        artifactOrFile: 'services/code-runner-worker/src/index.ts',
        status: 'implemented',
      },
    ],
  },
  {
    id: 'media-vertical-pipeline',
    title: '9:16 Vertical Video & Caption Pipeline',
    shortLabel: 'Media 9:16 (P3)',
    status: 'partial',
    phase: 3,
    trigger: 'Raw MP4/MOV dropped into media/inbox',
    outcome:
      'Silence trimmed, offline transcribed, rendered to 1080x1920 with burned .ass captions, and gated for HITL publish.',
    involvedModuleIds: [
      'media-worker',
      'ext-comms-media',
      'shared-db',
      'office-hq-ui',
    ],
    steps: [
      {
        stepNumber: 1,
        moduleId: 'media-worker',
        title: 'Scan media/inbox & register media_jobs',
        detail:
          'scanMediaInbox() detects new clips and creates queued records in SQLite media_jobs.',
        mechanism: 'FS Scanner',
        artifactOrFile: 'services/media-worker/src/index.ts',
        status: 'implemented',
      },
      {
        stepNumber: 2,
        moduleId: 'ext-comms-media',
        title: 'auto-editor -> faster-whisper -> FFmpeg 9:16',
        detail:
          'buildPipelineCommands() constructs the exact CLI pipeline; background runner execution loop is Phase 3 work.',
        mechanism: 'Local Python/FFmpeg',
        artifactOrFile: 'services/media-worker/src/index.ts',
        status: 'partial',
      },
      {
        stepNumber: 3,
        moduleId: 'shared-db',
        title: 'HITL Publish Gate before upload',
        detail:
          'queueMediaPublishApproval() pauses in pending_actions with previewType="media" until approved in Telegram or HQ UI.',
        mechanism: 'SQLite HITL',
        artifactOrFile: 'services/media-worker/src/index.ts',
        status: 'implemented',
      },
    ],
  },
];

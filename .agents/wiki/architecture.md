# Architecture

## Packages & Apps
- `apps/office-hq-ui/src/` — React 19 + Vite 8 + Tailwind v4 UI (`App.tsx`, `HeaderBar.tsx`, `AgentDeckSidebar.tsx`, `AgentChatSidebar.tsx`, `CommandPalette.tsx`, `ToastStack.tsx`, `SummonersRiftCanvas.tsx`, `summonersRift3D.ts` [hand-painted PBR Rift textures, GLSL river, IBL + UnrealBloom, articulated 3D PBR champions, Baron Nashor & Elemental Drake], `EnvSettingsView.tsx`, `hqStore.ts` [`rift-hd-v5` `512×512` portraits]).
- `apps/office-hq-ui/server/` — Native `node:http` API (`app.ts`, `index.ts`), `agy-bridge.ts` (AGY CLI + transcript SSE + turn lifecycle), `opencode-sandbox-bridge.ts` (Docker Sandbox `sbx` SQLite + SSE), `env-store.ts` (atomic `.env` I/O), `omniroute.ts` (OpenAI-compatible gateway + fallbacks).
- `packages/shared-types/src/index.ts` — Zod v4 schemas + single-source `LOL_CHAMPION_IDS`, `LOL_CHAMPION_NAMES`, `RUNETERRA_REGION_SLOTS`.
- `packages/shared-db/src/` — SQLite WAL (`better-sqlite3`), auto-migrations, `pendingActions`, `agentRuns`, `inboxMessages`, `mediaJobs`, `telemetry`, `knowledge` (FTS5 BM25 + 256d Vector RRF), `village`.
- `packages/ui-kit/src/` — Dual-theme semantic CSS tokens (`tokens.css`) and reusable React primitives (`Button`, `Badge`, `SurfaceCard`, `EmptyState`, `Field`, `StatusBanner`, `CodeDiffView`, `MarkdownContent`).
- `services/telegram-hub/src/` — `grammY` HITL approval bot, voice-note download, `node-cron` briefing.
- `services/vcs-bitbucket-mcp/src/` — Bitbucket Cloud & Server/DC MCP tools + HITL `post_comment` / `execute_approved_comment` + `rag_search_knowledge`.

## Key Data Flows
1. **Roster**: `GET /api/agy/agents` → `buildRealAgentRoster()` merges active `agy` & `sbx` sessions → `resolveRegionSlot()` (uses `VIRTUAL_OFFICE_REGION_MAP` → exact/token alias → substring >=4 chars → deterministic hash) → `assignUniqueChampions()`.
2. **SSE Transcript**: `GET /api/agy/transcript/:id/stream` watches `transcript.jsonl` (AGY) or polls OpenCode SQLite, pushing `transcript` and `turn` events.
3. **Security Allowlist**: `GET /api/workspaces/git-diff` and `POST /api/workspaces/open` restrict paths to `workspaceRoot` and active session `workspaceDir` values.

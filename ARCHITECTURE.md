# Virtual Helpers — Architecture Overview

A local-first TypeScript monorepo combining a **3D Summoner's Rift** (Three.js) with **Hextech LoL HUD**, **real-time SSE session terminal**, **SQLite WAL persistence with Hybrid RAG**, **Telegram HITL Hub**, and a **Bitbucket & RAG MCP server**.

## 1. System Diagram

```mermaid
flowchart TD
    subgraph Interfaces["1. Interfaces & AI Hosts"]
        UI["HQ UI & 3D Summoner's Rift (apps/office-hq-ui/src)"]
        TG["Telegram Hub Bot (services/telegram-hub)"]
        MCPHost["AI Hosts via mcp.json"]
    end

    subgraph Bridges["2. Server & Domain Services"]
        API["Native node:http API + SSE (apps/office-hq-ui/server/app.ts)"]
        AGY["AGY CLI Bridge (agy-bridge.ts)"]
        SBX["OpenCode Sandbox Bridge (opencode-sandbox-bridge.ts)"]
        BB["Bitbucket & RAG MCP (services/vcs-bitbucket-mcp)"]
    end

    subgraph Core["3. Shared Core"]
        DB["SQLite WAL + Hybrid RAG (packages/shared-db)"]
        Types["Zod v4 Schemas & Region Slots (packages/shared-types)"]
        Kit["Semantic UI Kit (packages/ui-kit)"]
    end

    UI --> API
    UI --> Kit
    API --> AGY
    API --> SBX
    API --> DB
    TG --> DB
    MCPHost --> BB
    BB --> DB
    DB --> Types
```

## 2. Active Modules

| Module | Path | Key Capabilities |
| :--- | :--- | :--- |
| **HQ UI & API** | `apps/office-hq-ui` | Native `node:http` server (`:4100`), SSE transcript streaming, Three.js 3D Summoner's Rift (`SummonersRiftCanvas.tsx` + `summonersRift3D.ts`) with hand-painted PBR Rift textures (`public/assets/rift-textures/`), GLSL river water, `RoomEnvironment` IBL, `UnrealBloomPass`, 10 articulated 3D PBR champions, `rift-hd-v5` `512×512` portraits, Hextech LoL HUD, Day/Dusk toggle, camera presets, `256×256` drag-to-scrub minimap, Sessions deck, Agent Chat drawer, `.env` configurator |
| **SQLite WAL & Hybrid RAG** | `packages/shared-db` | Auto-migrations, atomic `pendingActions.decide()`, `agentRuns.recordUsage()`, `village` state/profiles/chat persistence, FTS5 BM25 + 256d Vector RRF `ragSearch()` |
| **Shared Types** | `packages/shared-types` | Zod v4 schemas + single-source `LOL_CHAMPION_IDS`, `LOL_CHAMPION_NAMES`, and `RUNETERRA_REGION_SLOTS` |
| **UI Kit** | `packages/ui-kit` | Semantic Light/Dark CSS custom properties (`tokens.css`), `Button`, `Badge`, `SurfaceCard`, `EmptyState`, `Field`, `StatusBanner`, `CodeDiffView`, `MarkdownContent` |
| **Telegram Hub** | `services/telegram-hub` | `grammY` bot (`/status`, `/pending`, `/simulate_approval`), inline Approve/Reject + webhook, voice-note ingest, `node-cron` morning briefing |
| **Bitbucket & RAG MCP** | `services/vcs-bitbucket-mcp` | Bitbucket Cloud & Server/DC support (`list_prs`, `get_diff`, `get_comments`, HITL `post_comment`, `execute_approved_comment`, `rag_search_knowledge`) |

## 3. Core Flows

1. **Live Session Discovery & Streaming**
   `GET /api/agy/agents` → `buildRealAgentRoster()` merges active `agy` CLI conversations and running OpenCode Docker sandboxes → maps workspaces via `VIRTUAL_OFFICE_REGION_MAP` / aliases / deterministic hash → assigns unique champions (`assignUniqueChampions`). Selecting a session opens `GET /api/agy/transcript/:id/stream` (SSE).
2. **2-Way Turn Execution**
   `POST /api/agy/transcript/:id/send` spawns `agy.exe` (or `sbx` for OpenCode) directly without `shell: true`, emits `turn` SSE events, and updates `transcript.jsonl` / SQLite in real time. `POST /api/agy/transcript/:id/cancel` terminates the running child process.
3. **HITL-Gated External Mutations**
   MCP `post_comment` → SQLite `pending_actions` → Telegram Hub inline approval → atomic `decide()` + webhook → `execute_approved_comment`.
4. **Workspace Tool Launching & Diff Inspection**
   `GET /api/workspaces/git-diff` and `POST /api/workspaces/open` strictly enforce an allowlist derived from active session workspace directories and `workspaceRoot`.

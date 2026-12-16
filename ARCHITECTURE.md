# AI Virtual Office — System Architecture & Implementation Tracker

A **100% Free Forever (MIT / Apache-2.0 / BSD / ISC)** local-first TypeScript monorepo combining a **Three.js 3D Virtual Office**, **Knowledge Hub with Hybrid RAG**, **Strict HITL Approval Gate**, **Telegram Hub**, and **MCP Servers**.

> **Interactive View:** Open **http://127.0.0.1:5173/** and click **Architecture** in the top pill bar to inspect every module, its live status, and click-to-trace End-to-End Flows.

---

## 1. Layered System Diagram

```mermaid
flowchart TD
    subgraph Interfaces["1. Interfaces & AI Hosts"]
        UI["HQ Control Room & 3D Studio (apps/office-hq-ui)"]
        TG["Telegram Hub Bot (services/telegram-hub)"]
        MCPHost["Antigravity / Claude Code (mcp.json)"]
    end

    subgraph Services["2. Domain Services & MCP"]
        BB["Bitbucket & RAG MCP (services/vcs-bitbucket-mcp)"]
        CR["Code Runner Worker (services/code-runner-worker) [Partial]"]
        CB["Comms Bridge (services/comms-bridge) [Partial]"]
        MW["Media Worker (services/media-worker) [Partial]"]
    end

    subgraph Core["3. Shared Core & SQLite WAL"]
        DB["SQLite WAL + Hybrid RAG (packages/shared-db)"]
        Types["Unified Zod v4 Schemas (packages/shared-types)"]
        Kit["Airbnb-Crafted UI Kit (packages/ui-kit)"]
    end

    subgraph External["4. External APIs & Local Runtime"]
        BBCloud["Bitbucket Cloud REST v2.0 + Atlassian"]
        LocalTools["Telegram API / Redis / claude -p / FFmpeg / Whisper"]
    end

    UI --> DB
    UI --> Kit
    TG --> DB
    MCPHost --> BB
    BB --> DB
    CR --> DB
    CB --> DB
    MW --> DB
    DB --> Types
    BB --> BBCloud
    TG --> LocalTools
    CR --> LocalTools
    MW --> LocalTools
```

---

## 2. Module Implementation Status Matrix

| Module | Path | Phase | Status | Progress | Key Capabilities |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **HQ Control Room & 3D Studio** | `apps/office-hq-ui` | 1 | **Implemented** | 100% | Native `node:http` API, Three.js 3D Virtual Office (6 unique characters), Knowledge Hub UI, Approval Queue, `.env` Configurator |
| **SQLite WAL Core & Hybrid RAG** | `packages/shared-db` | 1 | **Implemented** | 100% | Auto-migrations `001`–`003`, atomic `pendingActions.decide()`, `agentRuns.recordUsage()`, FTS5 BM25 + 256d Vector RRF `ragSearch()` |
| **Unified Zod Schemas** | `packages/shared-types` | 1 | **Implemented** | 100% | `PendingAction`, `AgentRun`, `CommsMessage`, `MediaJob`, `TelemetrySummary`, `KnowledgeDoc`, `RagSearchResponse` |
| **Airbnb-Crafted UI Kit** | `packages/ui-kit` | 1 | **Implemented** | 100% | `tokens.css`, `Button`, `SurfaceCard`, `PillBar`, `CategoryTabs`, `CodeDiffView`, `TextField`, `SecretField`, `DESIGN_SYSTEM.md` |
| **Telegram Hub (grammY)** | `services/telegram-hub` | 1 | **Implemented** | 100% | `/status`, `/pending`, `/simulate_approval`, inline Approve/Reject + webhook, voice-note ingest, `node-cron` briefing |
| **Bitbucket & RAG MCP Server** | `services/vcs-bitbucket-mcp` | 1 | **Implemented** | 100% | `list_prs`, `get_diff`, `get_comments`, HITL `post_comment`, `execute_approved_comment`, `rag_search_knowledge` |
| **Code Runner Worker** | `services/code-runner-worker` | 2 | **Partial** | 35% | *Done:* `CodeRunnerTaskSchema`, worktree resolver, `queueDraftPrApproval()`. *Next:* BullMQ loop + `claude -p` subprocess |
| **Comms Bridge** | `services/comms-bridge` | 2 | **Partial** | 40% | *Done:* `inbox_messages` normalizer, `/webhooks/ingest`, `node-cron` digest. *Next:* GramJS MTProto + Zalo/Meta signatures |
| **Media Production Worker** | `services/media-worker` | 3 | **Partial** | 35% | *Done:* `scanMediaInbox()`, `buildPipelineCommands()`, `queueMediaPublishApproval()`. *Next:* Daemon runner for `auto-editor` / `faster-whisper` / `ffmpeg` |

---

## 3. End-to-End Flows

1. **HITL-Gated Bitbucket PR Comment (`Implemented`)**
   `mcp-clients` → `vcs-bitbucket-mcp:post_comment` → SQLite `pending_actions` → `telegram-hub` / `office-hq-ui` → Atomic `decide()` + `POST /api/webhooks/approval` → `execute_approved_comment` → Bitbucket Cloud REST v2.0.
2. **Multi-Format Document Upload & Hybrid RAG (`Implemented`)**
   Drop `.pdf` / `.docx` / `.pptx` / `.xlsx` / `.md` / `.html` / `.csv` / code → `POST /api/knowledge/upload` → `doc-parser.ts` → `knowledge_docs` + `chunkDocument()` + 256d Vector + SQLite FTS5 → Hybrid RRF `ragSearch()` → UI Citations & MCP `rag_search_knowledge`.
3. **3D Virtual Office Live State & Pathfinding (`Implemented`)**
   SQLite `agent_runs` / `pending_actions` / `knowledge_docs` → `/api/dashboard` & `/api/agents/simulate` → Zustand `useHqStore` → `floorEngine` doorway pathfinding → Three.js `VirtualOffice3D` (6 unique characters + inline HITL approval card).
4. **Telegram Voice Note & Morning Briefing (`Implemented`)**
   Telegram voice message → `telegram-hub` → native `fetch` `.ogg` download → `inbox_messages` upsert → HQ Control Room Inbox + 8:00 AM `node-cron` briefing.
5. **Autonomous Git Worktree Code Runner (`Partial — Phase 2`)**
   Redis BullMQ (`docker-compose.yml`) → `code-runner-worker` `git worktree` → `claude -p` → `agent_runs` + HITL Draft PR → Human Approve.
6. **9:16 Vertical Video & Caption Pipeline (`Partial — Phase 3`)**
   `media/inbox` → `scanMediaInbox()` → `auto-editor` → `faster-whisper` → `ffmpeg` 1080×1920 `.ass` render → HITL Publish Gate.

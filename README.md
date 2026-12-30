# Virtual Helpers

A local-first TypeScript monorepo that turns live AI coding sessions (**Antigravity CLI** and **OpenCode Docker Sandboxes**) into an interactive **3D Summoner's Rift** (Three.js) with a **Hextech LoL HUD**, **real-time SSE session terminal**, **SQLite WAL persistence**, **Telegram HITL approvals**, and a **Bitbucket & RAG MCP server**.

## Key Features

- **3D Summoner's Rift + Hextech LoL UI (Three.js)** — Real-time WebGL arena oriented like League of Legends (Blue Base SW, Red Base NE, Top/Mid/Bot flagstone lanes, animated River with Scuttle Crab, Baron Pit NW & Dragon Pit SE with rotating rune rings, glowing Nexus energy spires, ambient Mid-Lane minion clash, **Day / Dusk atmosphere toggle**, **Iso / Low / Orbit camera presets**, drag-to-scrub tactical minimap, gold-beveled Champion Command Console, and LoL-style segmented overhead champion unit bars).
- **Real-Time 2-Way Session Terminal** — Streams `transcript.jsonl` / OpenCode SQLite updates over Server-Sent Events (SSE), supports sending prompts, cancelling running turns, searching transcripts, viewing inline `git diff`, and quick slash commands (`/status`, `/diff`, `/tests`, `/fix`, `/review`, `/commit`).
- **Developer DX** — Command Palette (`Ctrl+K`), jump to attention (`Alt+N`), direct session focus (`Alt+1–9`), keyboard shortcuts overlay (`?`), inline agent rename & champion picker, pin sessions, desktop notifications, chime alerts, and Light/Dark themes with zero flash.
- **Portable Configuration** — Built-in `.env` configurator (`?view=settings`) with OmniRoute gateway probing, `Use Local Paths` helper, `Ctrl+S` save, and `VIRTUAL_OFFICE_REGION_MAP` overrides.
- **HITL Safety & Integrations** — Shared SQLite WAL database (`@virtual-office/shared-db`) with Hybrid FTS5 BM25 + 256d Vector RRF RAG, Telegram Hub (`grammY`) inline Approve/Reject cards, and Bitbucket/RAG MCP server (`@virtual-office/vcs-bitbucket-mcp`).

## Architecture

```mermaid
flowchart TD
    subgraph Interfaces["Interfaces & AI Hosts"]
        UI["HQ UI & Runeterra Canvas (apps/office-hq-ui)"]
        TG["Telegram Hub Bot (services/telegram-hub)"]
        MCP["MCP Hosts (mcp.json)"]
    end

    subgraph Runtime["Local Bridges & Services"]
        API["Native node:http API + SSE (apps/office-hq-ui/server)"]
        AGY["AGY CLI Bridge (agy-bridge.ts)"]
        SBX["OpenCode Sandbox Bridge (opencode-sandbox-bridge.ts)"]
        BB["Bitbucket & RAG MCP (services/vcs-bitbucket-mcp)"]
    end

    subgraph Core["Shared Packages"]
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
    MCP --> BB
    BB --> DB
    DB --> Types
```

## Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Create local environment file (or configure via UI Settings)
cp .env.example .env
pnpm setup:env

# 3. Build all workspace packages
pnpm build

# 4. Run checks
pnpm check

# 5. Start dev servers (in separate terminals)
pnpm dev:hq-api   # http://127.0.0.1:4100
pnpm dev:hq-ui    # http://127.0.0.1:5173
```

Optional services:

```bash
pnpm dev:telegram       # Telegram HITL bot
pnpm dev:bitbucket-mcp  # Bitbucket & RAG MCP server (stdio)
pnpm dev:omniroute      # Local AI gateway (default :20128)
```

## Configuration (`.env`)

All settings are documented in [`.env.example`](.env.example) and editable in-app under **Environment (`.env`)**.

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `VIRTUAL_OFFICE_DB_PATH` | Shared SQLite WAL database path | `./data/virtual-office.db` |
| `VIRTUAL_OFFICE_DATA_DIR` | Local data directory (voice notes, logs) | `./data` |
| `HQ_API_HOST` / `HQ_API_PORT` | HQ API bind host & port | `127.0.0.1` / `4100` |
| `HQ_UI_PORT` | Vite dev server port | `5173` |
| `HQ_EXTRA_PORTS` | Optional comma-separated mirror ports | *(empty)* |
| `VIRTUAL_OFFICE_REGION_MAP` | Custom `region=repo` overrides (e.g. `demacia=my-app,ionia=web`) | *(empty)* |
| `AGY_BIN` | Override path to `agy` CLI executable | Auto-detected |
| `SBX_BIN` | Override path to Docker Sandboxes `sbx` binary | Auto-detected |

Unmapped repositories are matched against generic domain aliases (`Core HQ`, `Tools & CLI`, `Backend`, `Docs & Labs`, `Frontend`, `Infra & Ops`) and deterministically hashed if unmatched. Canvas region plaques automatically display the active repository name when present.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open Command Palette (sessions, VS Code, actions) |
| `Alt + N` | Jump to next session needing attention |
| `Alt + 1–9` | Jump directly to live session #1–#9 |
| `Ctrl + B` | Toggle Sessions sidebar |
| `Ctrl + J` | Toggle Agent Chat terminal |
| `Ctrl + Shift + F` | Search active session transcript |
| `Ctrl + S` | Save `.env` settings (in Settings view) |
| `=` / `-` / `0` | Zoom in / Zoom out / Fit Full Rift |
| `Left-drag` / `WASD` | Pan across the 3D Rift |
| `Right-drag` / `Q` / `E` | Orbit 3D camera azimuth & pitch |
| `?` | Toggle Keyboard Shortcuts dialog |

## Always-On Windows Service

```powershell
pnpm service:start    # Launches hidden watchdog (serves :4100 and mirror :5174)
pnpm service:status   # Checks watchdog, node PID, and HTTP health
pnpm service:restart  # Restarts after rebuilding
pnpm service:stop     # Stops watchdog and node server
```

All scripts resolve the repository root and `node.exe` dynamically from their own location—no hardcoded user paths.

## Monorepo Layout

```text
apps/office-hq-ui/           React 19 + Vite 8 + Tailwind v4 UI & native node:http API
packages/shared-db/          SQLite WAL core, migrations, HITL & Hybrid RAG
packages/shared-types/       Zod v4 schemas & single-source Runeterra/champion constants
packages/ui-kit/             Semantic Light/Dark design tokens & React primitives
services/telegram-hub/       grammY HITL approval bot & cron briefings
services/vcs-bitbucket-mcp/  Bitbucket Cloud/Server + RAG MCP server
scripts/                     Env setup wizard & Windows always-on service scripts
assets/lol-champions/        Chibi champion asset builder (Python + Pillow)
```

## Development Scripts

- `pnpm format` — Format codebase with Biome
- `pnpm lint` — Check formatting, imports, and lint rules with Biome
- `pnpm typecheck` — Typecheck all workspace packages
- `pnpm test` — Run all unit & API tests (`node:test`)
- `pnpm check` — Run `lint && typecheck && test`
- `pnpm build` — Build all packages, services, and UI

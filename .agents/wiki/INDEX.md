# Virtual Helpers — Wiki Index

Local-first TS monorepo visualizing live AGY CLI & OpenCode Sandbox sessions on a 3D Summoner's Rift (Three.js) with Hextech LoL HUD, real-time SSE chat, SQLite WAL + Hybrid RAG, Telegram HITL, and Bitbucket MCP.

## Commands
- `pnpm check` — `lint && typecheck && test`
- `pnpm format` — Biome format (`--write`)
- `pnpm lint` — Biome check
- `pnpm typecheck` — `tsc --noEmit` across workspaces
- `pnpm test` — `node:test` suites across workspaces
- `pnpm build` — Build all packages, services, and UI
- `pnpm service:restart` / `pnpm service:status` — Windows always-on service

## Pages
- [architecture.md](./architecture.md) — Active modules, entrypoints, data flow, and API boundaries
- [conventions.md](./conventions.md) — Coding style, tokens, formatting, and test patterns
- [decisions.md](./decisions.md) — Key architectural decisions and tradeoffs
- [gotchas.md](./gotchas.md) — Non-obvious pitfalls, Windows quirks, and test gotchas

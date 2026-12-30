# Gotchas

- **PowerShell 5.1**: Do not use `&&` or `||` when running shell commands on Windows; use `;` and check `$LASTEXITCODE`.
- **Theme FOUC**: `apps/office-hq-ui/index.html` runs a synchronous inline `<script>` to set `document.documentElement.dataset.theme` before React hydrates.
- **pnpm `allowBuilds`**: Installing native/binary packages (like `better-sqlite3`, `esbuild`, `@biomejs/biome`) requires listing them under `allowBuilds` in `pnpm-workspace.yaml`.
- **Tailwind v4 `@import` Order**: In `apps/office-hq-ui/src/index.css`, `@import "@virtual-office/ui-kit/tokens.css";` must precede `@source`.
- **Region Alias Matching**: Short aliases like `lab` or `app` caused false positives via naive `.includes()` (`backend-api` matched `lab`? No—short substrings collide easily!). `resolveRegionSlot` checks exact match -> word-boundary tokens -> substring matches of length `>= 4`.
- **Always-On Service**: After editing `apps/office-hq-ui` server or client code, run `pnpm build` then `pnpm service:restart` so `:4100` and `:5174` serve the fresh bundle.
- **Live Data Safety**: Never commit or overwrite `.env` or `data/virtual-office.db`.

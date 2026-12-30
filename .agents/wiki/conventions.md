# Conventions

- **Formatting & Linting**: Biome (`biome.json`) — 2 spaces, single quotes, semicolons, trailing commas, line width 100. Run `pnpm format` and `pnpm lint`.
- **TypeScript**: Strict mode + `noUncheckedIndexedAccess` via `tsconfig.base.json`. ESM imports use `.js` extensions.
- **UI Tokens**: Use `var(--vo-*)` semantic CSS variables from `packages/ui-kit/src/tokens.css` for all chrome, sidebars, inputs, diffs, and Markdown. Keep canvas HUD overlays on midnight navy glass (`vo-hud-glass`). Never add `!important` hex remaps.
- **Region Mapping**: Keep `RUNETERRA_REGION_SLOTS` generic in source; personal repo mappings belong in `.env` (`VIRTUAL_OFFICE_REGION_MAP`).
- **Portability**: Derive paths dynamically from `import.meta.url`, `$PSScriptRoot`, `WScript.ScriptFullName`, or `Path(__file__)`. Never hardcode user directories or company URLs.
- **Tests**: Use Node built-in `node:test` + `tsx --test tests/*.test.ts`. Inject `rosterProvider` in HQ API tests to avoid shelling out to live `agy`/`sbx` binaries.

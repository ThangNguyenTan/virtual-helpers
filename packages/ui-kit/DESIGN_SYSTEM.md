# AI Virtual Office — UI Kit (`@virtual-office/ui-kit`)

Shared semantic design tokens and accessible React primitives consumed by `apps/office-hq-ui`.

## 1. Core Principles

1. **Dual-Theme Parity:** Every primitive reads `--vo-*` custom properties from `src/tokens.css`, guaranteeing clean WCAG AA contrast in both Light and Dark (`[data-theme="dark"]`) modes.
2. **WorkAdventure Accent Discipline:** Electric cobalt (`#4156f6`) drives primary actions and active selection; cyan (`#56eaff`) highlights active focus stripes in dark mode.
3. **Typography:** `Oswald` display headings, `Roboto Condensed` UI labels, `Roboto` prose (`MarkdownContent`), `JetBrains Mono` code/diffs/keys.

## 2. Usage

1. Add `"@virtual-office/ui-kit": "workspace:*"` to your app's `package.json`.
2. In `src/index.css`:
   ```css
   @import "tailwindcss";
   @import "@virtual-office/ui-kit/tokens.css";
   @source "../../../packages/ui-kit/src";
   ```
3. Import primitives from `@virtual-office/ui-kit`:
   `Button`, `Badge`, `SurfaceCard`, `EmptyState`, `TextField`, `SelectField`, `SecretField`, `StatusBanner`, `CodeDiffView`, `MarkdownContent`, `VO_TOKENS`, `cn`.

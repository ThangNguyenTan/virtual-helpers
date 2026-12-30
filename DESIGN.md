# Virtual Helpers — Design System

Virtual Helpers combines a **Three.js 3D Summoner's Rift** with a **League of Legends Hextech gold-and-navy HUD** (`#091428` glass, `#c8aa6e` burnished gold borders, `#f0e6d2` parchment text, `#0ac8b9` cyan accents) and a **dual-theme (Dark default / Light) semantic token layer** in `@virtual-office/ui-kit`.

## 1. Visual Architecture

- **3D Arena (`SummonersRiftCanvas.tsx` + `summonersRift3D.ts`):** Sunlit/Arcane Dusk WebGL Summoner's Rift with glowing Nexus energy spires, rotating pit rune rings, ambient Mid-Lane minions, 3D slash arcs, gold-beveled Champion Command Console, LoL segmented overhead unit bars, drag-to-scrub tactical minimap, and camera presets (`Iso` / `Low` / `Orbit`).
- **Web Chrome (Sidebars, Header, Settings, Modals):** Powered exclusively by semantic CSS custom properties (`--vo-*`) defined in [`packages/ui-kit/src/tokens.css`](packages/ui-kit/src/tokens.css). No `!important` hex remaps.
- **Typography:**
  - Display headings: `Oswald` (uppercase, tight tracking)
  - UI chrome: `Roboto Condensed`
  - Long-form prose / Markdown: `Roboto`
  - Code, diffs, keys, coordinates: `JetBrains Mono`

## 2. Semantic Token Contract

| Token | Light Theme | Dark Theme (`[data-theme="dark"]`) | Usage |
| :--- | :--- | :--- | :--- |
| `--vo-bg` | `#f6f6f6` | `#0b1b32` | App canvas background |
| `--vo-rail` | `#eeeff1` | `rgba(27, 42, 65, 0.90)` | Sidebar glass background |
| `--vo-surface` | `#ffffff` | `#1b2a41` | Cards, panels, modals |
| `--vo-surface-inset` | `#f2f4fd` | `#0b1b32` | Inputs, search bars, nested blocks |
| `--vo-ink` | `#1b2a41` | `#f9fafb` | Primary text |
| `--vo-ink-secondary` | `#374151` | `#d4deed` | Secondary readable text |
| `--vo-ink-muted` | `#5b6475` | `#a9bddb` | Metadata, captions, hints |
| `--vo-brand` | `#4156f6` | `#56eaff` | Interactive links, active icons |
| `--vo-success` | `#15803d` | `#67e97b` | Working / clean / OK states |
| `--vo-warning` | `#b45309` | `#e9c84e` | Needs input / dirty states |
| `--vo-danger` | `#c13515` | `#ffc1b3` | Error / destructive states |
| `--vo-code-bg` / `--vo-code-ink` | `#f1f3f8` / `#1b2a41` | `#071122` / `#e2e8f0` | Code blocks & tool outputs |

Theme selection persists in `localStorage` (`virtual-helpers-theme`) and is applied synchronously in `apps/office-hq-ui/index.html` to prevent flash of wrong theme.

## 3. Layout & Responsiveness

- **Header (`56px`):** Left sidebar toggle + wordmark | Center live squad telemetry pill (`Working` / `Needs Input` / `Idle`) | Right shortcuts (`Ctrl+K`, Settings, Sound, Theme, Right drawer, Menu).
- **Left Sessions Rail (`264px`):** Collapsible (`Ctrl+B`), search, status filter chips, pin/rename actions, inline new session creator.
- **Right Session Terminal (`464px` / `680px`):** Smooth width toggle on desktop; overlays cleanly at `max-lg:fixed` on viewports `< 1024px`.

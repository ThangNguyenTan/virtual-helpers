# Virtual Helpers — Hybrid Design System ("Stardew Village + Notion Warm Paper Web Hub")

> **Aesthetic Direction:** **Two-Layer Hybrid UI** — a cozy, sunlit **Stardew Valley 2D Pixel-Art Village** inside the framed game viewport (`16px` rounded panel), paired with the **Notion Warm Paper Design System** ([DESIGN_WEB.md](file:///C:/VirtualHelpers/DESIGN_WEB.md)) (`#f6f5f4` warm paper canvas, `#ffffff` cards & nav, `#e6e6e6` hairlines, `#191919` / `#31302e` / `#615d59` ink, `#0075de` Notion Blue single structural accent, `#213183` Deep Indigo hero accent, playful sticker palette for status dots, pill primary CTAs, `8px` utility buttons, `4px` inputs, and barely-there layered shadows) for the **Left Agent Deck Sidebar**, **Right Agent Chatbox Drawer**, and all **Hub Views**.
> **Persistence Architecture:** Local-first SQLite database (`data/virtual-office.db` via `@virtual-office/shared-db`, with browser `IndexedDB` fallback in standalone previews) and a 1:1 PostgreSQL migration schema (`supabase/migrations/001_virtual_helpers_schema.sql`) for future Supabase migration.

---

## 1. Core Design Principle: Game vs. Web Chrome

1. **Game Canvas (`#sv-canvas`) = Pure 2D Pixel Art:**
   - Uses `image-rendering: pixelated` and `ctx.imageSmoothingEnabled = false`.
   - Renders the `96 × 64` explorable Stardew village (Central Stone Wishing Well, Terraced Paddy Fields, Blacksmith Forge, Town Guild Hall, Post Office, Windmill, Lakeside Library, Grand Lake, Cottages), `64×64` native cel-shaded portraits, and `24×32` 6-frame animated villager sprites inside a `16px` Notion-framed well.
2. **Web Chrome, Sidebars & Hub = Notion Warm Paper UI (`DESIGN_WEB.md`):**
   - **Typography:** `Inter` (`lnum`, `locl` enabled, `400` body at `1.5` line-height, `700` headings with tight negative tracking), `JetBrains Mono` for ticket IDs (`SCOWFM-36378`), code diffs, and coordinates.
   - **Surfaces:** `#f6f5f4` warm paper canvas (`#191919` in Warm Charcoal dark mode) with `#ffffff` cards, `1px solid #e6e6e6` hairlines, and barely-there 4-layer micro-shadows.
   - **Single Structural Accent:** Notion Blue `#0075de` (`#005bab` pressed) for primary pill CTAs, links, and active indicators — while the sticker palette (`#1aae39`, `#62aef0`, `#dd5b00`, `#d6b6f6`, `#ff64c8`) lives strictly in status dots and small badges.

---

## 2. 3-Column Application Layout

```
+-------------------------------------------------------------------------------+
| Top Bar (56px, #FFFFFF, 1px solid #E2E8F0)                                    |
| [Brand]  [Village | Approvals | Mailbox | Jira & PRs | Knowledge | Setup]     |
|                                         [Local DB Badge] [Export Supabase JSON] |
+-------------------+-----------------------------------+-----------------------+
| Left Sidebar      | Center Stage                      | Right Sidebar (380px) |
| Agent Deck (272px)| - Village: 96x64 2D Pixel Canvas  | Slides open on Agent  |
|                   |   + floating Season/Zoom/District | click (or Canvas hit) |
| [Search agents]   |   pill bar & compact Minimap      |                       |
|                   |                                   | [Portrait + Name] [x] |
| - Claude (Farmer) | - Hub Tabs: Clean 5/7 split web   | [Walk / Return btns]  |
| - Leo (Smith)     |   views (Approvals, Mail, Jira,   | [Persisted Chat Feed] |
| - Sage (Judge)    |   Knowledge, Sources & Setup)     | [Quick Prompt Chips]  |
| - Aria (Post)     |                                   | [Message Composer]    |
| - Kai (Millwright)|                                   |                       |
| - Mina (Scribe)   |                                   |                       |
+-------------------+-----------------------------------+-----------------------+
```

---

## 3. Semantic Agent Status Palette (Soft Accessible Pills)

| Status | Dot / Accent | Soft Pill Background | Pill Text | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Working** | `#16A34A` | `#DCFCE7` | `#166534` | Actively executing a Jira/PR task |
| **Idle** | `#2563EB` | `#DBEAFE` | `#1E40AF` | Resting / ready for dispatch |
| **Needs Input** | `#D97706` | `#FEF3C7` | `#92400E` | Waiting on user clarification or priority |
| **Needs Setup** | `#7C3AED` | `#EDE9FE` | `#5B21B6` | Missing `.env`, Telegram Chat ID, or auth |
| **Approval** | `#DC2626` | `#FEE2E2` | `#991B1B` | Pending HITL external mutation |

---

## 4. Local DB First → Supabase Migration Path

1. **Local SQLite (`data/virtual-office.db`):**
   - `agent_profiles`: Stores all 6 agents, their village occupation, AI role, zone, status, current ticket, and `(pos_x, pos_y)` coordinates.
   - `agent_chat_messages`: Stores every `user` and `agent` message per `agent_id` with model metadata and `created_at` timestamps.
   - `village_state`: Stores `season`, `gold`, and `selected_agent_id`.
2. **REST Endpoints (`apps/office-hq-ui/server/app.ts`):**
   - `GET /api/village/state` & `PATCH /api/village/state`
   - `GET /api/agents/:agentId/messages` & `POST /api/agents/:agentId/messages`
   - `GET /api/village/export` (downloads Supabase-ready JSON snapshot)
3. **Supabase PostgreSQL Migration (`supabase/migrations/001_virtual_helpers_schema.sql`):**
   - 1:1 PostgreSQL DDL (`TIMESTAMPTZ`, `JSONB`, foreign keys, indexes, RLS stubs) ready for `supabase db push` when moving from local SQLite to cloud Supabase.

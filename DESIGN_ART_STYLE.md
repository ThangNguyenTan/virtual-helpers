# DESIGN.md — WorkAdventure / WFM Virtual Office Design System

A reusable design specification extracted directly from `@workadventure/design-system` (`src/theme.css`, `src/base/index.css`, `src/components/*.css`), `libs/tailwind/style/index.css`, and `play/src/front/`.

---

## 1. Visual Identity & Aesthetic Direction

- **Personality:** Translucent midnight-navy HUD floating over a bright, interactive canvas. Crisp, playful yet utilitarian — built for dense real-time controls without stealing focus from the workspace.
- **Core visual signature:**
  - Deep navy marine surfaces (`--contrast`, `#1b2a41`) used at `80%` opacity with `8px` backdrop blur (`bg-contrast/80 backdrop-blur`) for floating docks, sidebars, menus, and popovers.
  - Electric cobalt (`--secondary`, `#4156f6`) as the primary interactive accent for active toggles, primary actions, and selected states.
  - High-contrast condensed typography: uppercase **Oswald** headings paired with compact **Roboto Condensed** UI chrome and **Roboto** body copy.
  - Segmented pill-ended toolbars (`rounded-s-lg` on first item, `rounded-e-lg` on last item, flat joins in between).
- **Theme default:** `color-scheme: dark` for HUD overlays, with explicit `-light` form/card variants for embedded light surfaces and authentic productivity modals.
- **Liveliness dials:** `ENERGY 2 / RHYTHM 2 / MOTION 2` (balanced energy, structured grid with floating docks, snappy `150ms–250ms` state transitions).

---

## 2. Color Palette & Semantic Tokens

All core tokens are defined as space-separated HSL channels in `:root` so they support alpha modifiers (`bg-contrast/80`, `hover:bg-white/10`, etc.).

### Core Surfaces — `contrast` (Midnight Navy)

| Token | HSL | Hex | Typical Use |
| :--- | :--- | :--- | :--- |
| `--contrast-100` | `216 41% 88%` | `#d4deed` | Subtle text on dark, light-input disabled bg |
| `--contrast-200` | `216 41% 76%` | `#a9bddb` | Secondary muted text on dark |
| `--contrast-300` | `216 51% 65%` | `#789dd3` | Placeholder text in search inputs |
| `--contrast-400` | `216 41% 40%` | `#3c5e90` | Input borders, dark chip fill |
| `--contrast-500` | `216 41% 36%` | `#365481` | Onboarding popovers, raised dark controls |
| `--contrast-600` | `216 41% 28%` | `#2a4265` | Hover state for `--contrast` buttons |
| `--contrast` | `216 41% 18%` | `#1b2a41` | **Primary HUD surface** (`bg-contrast/80` + blur), default body bg |
| `--contrast-800` | `216 41% 18%` | `#1b2a41` | Input hover surface |
| `--contrast-900` | `216 63% 12%` | `#0b1b32` | Input focus surface |
| `--contrast-1000` | `217 67% 8%` | `#071122` | Deep inset surface |
| `--contrast-1100` | `214 88% 6%` | `#020e1d` | Deepest backdrop |

### Neutrals — `neutral` (Cool Slate Grey)

| Token | HSL | Hex | Typical Use |
| :--- | :--- | :--- | :--- |
| `--neutral-100` | `210 25% 98%` | `#f9fafb` | Primary button/icon text on dark |
| `--neutral-200` | `220 10% 94%` | `#eeeff1` | Light button hover, disabled light input bg |
| `--neutral-300` | `223 11% 88%` | `#dddfe4` | Feature media borders, neutral chip hover |
| `--neutral-400` | `228 14% 86%` | `#d6d8e0` | Card borders, light input borders, neutral chip |
| `--neutral-500` | `223 9% 71%` | `#aeb2bc` | Tertiary icons/labels |
| `--neutral-600` | `222 9% 61%` | `#9398a5` | Secondary captions |
| `--neutral` | `225 8% 54%` | `#808593` | Default neutral button/subtitle |
| `--neutral-800` | `223 9% 46%` | `#6b7180` | Neutral hover |
| `--neutral-900` | `222 9% 38%` | `#585d6a` | Dark muted text |
| `--neutral-1000` | `223 9% 31%` | `#484c56` | Heavy muted text |
| `--neutral-1100` | `228 8% 23%` | `#36383f` | Dark divider |
| `--neutral-1200` | `223 9% 15%` | `#23252a` | Dark alert surface |
| `--neutral-1300` | `220 8% 8%` | `#131416` | Near-black |

### Interactive Accents — `secondary` (Electric Cobalt) & `primary` (Vivid Violet)

| Token | HSL | Hex | Typical Use |
| :--- | :--- | :--- | :--- |
| `--secondary-100` | `229 73% 97%` | `#f2f4fd` | Light input focus tint |
| `--secondary-200` | `232 76% 90%` | `#d2d7f9` | Soft selection tint |
| `--secondary-300` | `232 61% 83%` | `#b9c0ee` | Subtle active border |
| `--secondary-400` | `232 54% 73%` | `#959fdf` | Light radio/switch hover border |
| `--secondary-500` | `232 66% 67%` | `#7382e2` | Dark input hover border |
| `--secondary-600` | `233 88% 67%` | `#6172f5` | Hover for `--secondary` buttons/active controls |
| `--secondary` | `233 91% 61%` | `#4156f6` | **Main active/CTA accent** |
| `--secondary-800` | `233 76% 54%` | `#3145e3` | Pressed cobalt |
| `--secondary-900` | `233 74% 47%` | `#1f34d1` | Deep active state |
| `--secondary-1000` | `233 85% 40%` | `#0f24bd` | High-contrast cobalt text on light |
| `--secondary-1100` | `234 89% 36%` | `#0a1aae` | Darkest cobalt |
| `--primary` | `266 97% 57%` | `#8327fc` | Brand violet (flat scale `100–1300` in theme) |

### Semantic Status Colors

| Role | Base Token | Base Hex | Hover Hex | Alert BG (`-1200`) | Alert Text (`-400`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Success** | `--success` (`129 75% 66%`) | `#67e97b` | `#51db66` (`-800`) | `#308d40` | `#92eda0` |
| **Danger** | `--danger` (`11 78% 62%`) | `#ea6e53` | `#e65c5c` (`-800`) | `#813232` | `#ffc1b3` |
| **Warning** | `--warning` (`47 78% 61%`) | `#e9c84e` | `#e9cd67` (`-600`) | `#754a1f` | `#fae7a3` |

*Note on text contrast:* Filled `success` and `warning` badges/notifications use `--contrast` (`#1b2a41`) text rather than white for readability.

### Extended App Accents (`libs/tailwind/style/index.css`)

| Token | Hex | Notes |
| :--- | :--- | :--- |
| `--color-dark` | `#0f1f2d` | Deep app navy |
| `--color-brand-blue` | `#14304c` | Brand text on light inputs/selects |
| `--color-dark-purple` | `#1b1b29` | Legacy dark overlay / popover arrow |
| `--color-medium-purple` | `#38384a` | Legacy elevated surface |
| `--color-light-purple` | `#4d4b67` | Legacy hover surface |
| `--color-lighter-purple` | `#928ebb` | Form input border accent |
| `--color-light-blue` | `#56eaff` | Top highlight stripe on active bar buttons |
| `--color-pop-blue` | `#365dff` | High-energy CTA pop |
| `--color-pop-green` | `#04f17a` | Submit success flash |
| `--color-pop-yellow` | `#f9e81e` | Attention pop |
| `--color-pop-red` | `#ff475a` | Inline validation error |
| `--color-grey` | `#f6f6f6` | Light neutral background |

### Key Surface & Text Pairing Rules

- **Dark glass HUD:** `background: hsl(216 41% 18% / 0.8)` (`bg-contrast/80`), `backdrop-filter: blur(8px)`, text `--neutral-100` (`#f9fafb`) or white, muted text `--contrast-200` (`#a9bddb`), subtle hairline borders `rgb(255 255 255 / 0.1)` or `0.2`.
- **Alert banners:** `bg-<variant>-1200 border border-<variant> text-<variant>-400 rounded p-2 text-sm`.
- **Light embedded surfaces (forms/cards/modals):** `#ffffff` bg, `--neutral-400` (`#d6d8e0`) border, `--contrast` (`#1b2a41`) text, `--secondary` (`#4156f6`) focus border.

---

## 3. Typography

### Font Families

```css
--font-main: "Roboto Condensed", "Arial";      /* Default UI, buttons, menus, forms */
--font-title: "Oswald Variable", "Oswald", "Arial"; /* Headings (h1–h6), always uppercase + bold */
--font-content: "Roboto", "Arial";             /* Long-form readable content */
```

Optional extras loaded in `play/src/front/style/font.css`:
- `"Press Start 2P"` — retro pixel accent text
- `"Comic Jens"` — speech/thought bubbles
- `"Pretendard Korean"` — Korean unicode range fallback (`U+1100-11FF, U+3130-318F, U+AC00-D7AF, U+A960-A97F, U+D7B0-D7FF`)

### Type Scale

| Token | Size | Line Height | Typical Use |
| :--- | :--- | :--- | :--- |
| `--text-xxs` | `11px` | `1rem` (`16px`) | Tiny status badges, counters |
| `--text-xs` | `13px` | `1.25rem` (`20px`) | Metadata, helper text, small labels |
| `--text-sm` | `14px` | `1.5rem` (`24px`) | Compact buttons, alerts, sidebar items |
| `--text-base` | `16px` | `1.75rem` (`28px`) | Default body, standard buttons & inputs |
| `--text-lg` | `18px` | `1.75rem` (`28px`) | `h5`, `h6`, large buttons |
| `--text-xl` | `24px` | `1.75rem` (`28px`) | `h4` |
| `--text-2xl` | `28px` | `1.75rem` (`28px`) | `h3` |
| `--text-3xl` | `34px` | `1.75rem` (`28px`) | `h2` |
| `--text-4xl` | `42px` | `1.75rem` (`28px`) | `h1` |

*Heading rule:* All `h1`–`h6` use `font-family: var(--font-title)`, `font-weight: 700`, `text-transform: uppercase`, and `margin: 0`. Override with `normal-case` inside dense app panels/sidebars where sentence case reads cleaner.

---

## 4. Spacing, Radii, Blur, Borders & Elevation

### Border Radius

| Token | Value | Use |
| :--- | :--- | :--- |
| `--radius-none` | `0` | Joined inner edges of segmented bar items |
| `--radius-sm` | `4px` | Chips, checkboxes, small tags |
| `--radius` | `8px` | **Default** for buttons, inputs, segmented bar outer caps, alerts, panels |
| `--radius-md` | `12px` | Larger cards and secondary popovers |
| `--radius-lg` | `16px` | Feature containers, large menu sidebars |
| `--radius-xl` | `32px` | Oversized marketing containers |
| `--radius-full` | `9999px` | Notification dots, avatars, search pills, switches, radios |

### Blur Scale

| Token | Value | Use |
| :--- | :--- | :--- |
| `--blur-none` | `0` | Solid surfaces |
| `--blur-sm` | `4px` | Subtle overlays |
| `--blur` | `8px` | **Standard HUD glass** (`bg-blur`) |
| `--blur-lg` | `12px` | Heavy modal backdrop tint |

### Borders & Custom Spacing

- `--border-width`: `1px` (solid)
- `--spacing-13`: `3.25rem` (`52px`) — large input height (`input-text-lg`, `input-search`)
- Icon-only action bar buttons: `48px` (`h-12 w-12`) on default/wide, `40px` (`h-10 w-10`) on `@sm/actions`, `36px` (`h-9 w-9`) in compact mode.

### Shadow Tokens

| Token | Value |
| :--- | :--- |
| `--shadow-xs` | `0px 0px 2px rgba(24, 24, 28, 0.06), 0px 1px 2px rgba(24, 24, 28, 0.12)` |
| `--shadow-sm` | `0px 2px 50px 3px rgba(24, 24, 28, 0.02), 0px 15px 24px -14px rgba(24, 24, 28, 0.12)` |
| `--shadow` | `0px 8px 50px 5px rgba(24, 24, 28, 0.03), 0px 32px 40px -30px rgba(24, 24, 28, 0.12)` |
| `--shadow-lg` | `0px 8px 50px 8px rgba(24, 24, 28, 0.06), 0px 32px 40px -20px rgba(24, 24, 28, 0.12)` |
| `--shadow-darkXs` | `0px 0px 2px rgba(24, 24, 28, 0.5), 0px 1px 2px #18181c` |
| `--shadow-darkSm` | `0px 2px 50px 3px rgba(24, 24, 28, 0.25), 0px 15px 24px -14px rgba(24, 24, 28, 0.5)` |
| `--shadow-dark` | `0px 8px 50px 5px rgba(24, 24, 28, 0.25), 0px 32px 40px -30px rgba(24, 24, 28, 0.75)` |
| `--shadow-darkLg` | `0px 8px 50px 8px rgba(24, 24, 28, 0.5), 0px 32px 40px -20px #18181c` |

### Z-Index Layering Hierarchy

| Layer | z-index | Purpose |
| :--- | :--- | :--- |
| Main overlay shell | `10` | `#main-layout` (`pointer-events-none`) |
| Floating emoji/popovers | `200` | Contextual overlays |
| Bottom Action Bar | `301` | Primary persistent toolbar |
| Side panels | `425` | Right-docked drawers (overlay `< md`, reserve space `>= md`) |
| Centered app modals | `500` | Focused overlay dialogs |
| Full menu overlay | `900` | Settings/profile multi-tab menu |
| Toasts & reminders | `999` | Top-right ephemeral notifications |
| Bottom popups stack | `1000` | Stacked interactive cards (blur/scale depth on older cards) |
| Fullscreen iframe modal | `2000` | Topmost modal container |

---

## 5. Layout & Responsive Architecture

- **Container breakpoints (`libs/tailwind/style/index.css`):**
  - `--container-xxs`: `320px`
  - `--container-xs`: `448px`
  - `--container-sm`: `640px`
  - `--container-md`: `768px`
  - `--container-lg`: `1024px`
  - `--container-xl`: `1280px`
  - `--container-2xl`: `1536px`
- **Custom variants:**
  - `@custom-variant mobile` — coarse-pointer phones in portrait (`max-width: 480px; max-height: 960px`) or landscape (`max-width: 960px; max-height: 480px`).
  - `@custom-variant picture-in-picture` — `@media (display-mode: picture-in-picture)`.
- **Floating HUD shell pattern:**
  - Root overlay is `position: absolute; inset: 0; pointer-events: none`.
  - Individual interactive docks/buttons/panels opt back in with `pointer-events: auto`.
  - Right-docked panels reserve width via `padding-inline-end` on desktop (`>= 768px`, `384px` for standard panels) and go full-screen on mobile.
- **Responsive segmented Action Bar:**
  - Uses CSS container queries (`@container/actions`).
  - Switches smoothly between `wide` (spacious left/center/right groups) and `shrunk` (overflow buttons collapse into a burger menu).

---

## 6. Core Component Specifications

### Buttons (`.btn` / `Button.svelte`)
- **Base:** `px-4 py-3 rounded-[8px] text-base font-main gap-3 whitespace-nowrap transition-all bg-contrast text-neutral-100`.
- **Variants:** `primary`, `secondary`, `contrast`, `neutral`, `danger`, `warning`, `success`, `light`.
- **Appearances:** `filled` (default), `border` (`1px solid`, transparent bg, tinted `10%` hover), `ghost` (borderless, transparent bg, tinted `10%` hover).
- **Sizes:** `xs` (`12px`, `p-2`), `sm` (`14px`, `px-3 py-2`), default (`16px`, `px-4 py-3`), `lg` (`18px`, `px-5`).
- **Modifiers:** `btn-square` (`aspect-square p-3`), `btn-inline-block`.
- **Gotcha to avoid:** Do not combine `btn-ghost` + `btn-contrast` (in the base CSS it overrides text color to `text-danger`).

### Action Bar Controls (`ActionBarButton.svelte`)
- **Bar wrapper:** `bg-contrast/80 backdrop-blur py-2 px-1`, with `rounded-s-lg ps-2` on first button and `rounded-e-lg pe-2` on last button to form seamless grouped pills.
- **Button states:**
  - `normal`: transparent, `hover:bg-white/10`
  - `active`: `bg-secondary hover:bg-secondary-600` (`#4156f6` → `#6172f5`)
  - `live`: `bg-success hover:bg-success-600`
  - `forbidden`: `bg-danger hover:bg-danger-600`
  - `disabled`: `opacity-50 cursor-not-allowed`
  - `disabledForbidden`: `bg-danger opacity-70 cursor-not-allowed`

### Form Inputs (`inputs.css`)
- **Dark default (`.input-text`, `.input-number`, `.input-select`, `.input-tags`):**
  - `h-11 px-4 rounded-md bg-contrast border border-contrast-400 font-bold text-base`
  - Hover: `bg-contrast-800 border-secondary-500`
  - Focus: `bg-contrast-900 border-secondary`
  - Invalid: `border-danger text-danger`
  - Sizes: `xs` (`h-8`), `sm` (`h-10`), default (`h-11`), `lg` (`h-13`)
- **Search (`.input-search`):** `h-13 px-6 rounded-full`
- **Light variant (`.input-*-light`):** `bg-white border-neutral-400 text-contrast placeholder:text-contrast/50 focus:border-secondary focus:bg-secondary-100`
- **Switch (`.input-switch`):** `w-11 h-6 rounded-full bg-contrast border-contrast-400`, thumb `w-5 h-5 rounded-full bg-white`, checked `bg-secondary`.
- **Checkbox / Radio:** `h-5 w-5`, checkbox `rounded-sm`, radio `rounded-full`.
- **Range slider:** `bg-white/20 rounded-xl h-4` track with solid white thumb (`bg-secondary` + white border on focus).

### Chips & Badges
- **Chip (`.chip` / `Chip.svelte`):** `h-8 px-2 rounded-sm flex items-center gap-2 whitespace-nowrap`. Sizes `xs` (`h-7`), `sm` (`h-8`), `lg` (`h-9`). Appearances: `filled`, `border`, `ghost`.
- **Notification Badge (`.notification` / `Badge.svelte`):** circular (`aspect-square rounded-full font-bold`). Sizes: `xxxs` (`4px` dot), `xxs` (`8px` dot), `xs` (`16px`), `sm` (`20px`), default (`24px`), `lg` (`32px`).

### Alerts (`Alert.svelte`)
- Compact inline callout: `border border-solid rounded p-2 text-sm`
- Uses `-1200` tinted background, base token border, and `-400` readable light text (supported for `danger`, `success`, `warning`, `neutral`, `primary`).

### Cards (`.card`)
- Light surface card: `bg-white border border-solid border-neutral-400 rounded-lg p-2` with rounded image slot (`rounded h-64`) and centered content block (`pt-4 pb-12 px-8`).

### Stacked Popups & Tooltips
- Popup stack uses progressive depth: card 2 (`top: -16px`, `blur(1px)`, `opacity: 0.9`, `scale(0.95)`), stepping down by `-16px`, `-0.1` opacity, and `-0.05` scale per layer (max 4 visible).
- Floating UI arrows match the surface color (`border-t-contrast/80` / `border-b-contrast/80`).

### Iconography
- Uses **Tabler Icons** via `unplugin-icons` (`@iconify-json/tabler`), exported through a single barrel (`@wa-icons`).
- Standard sizes: `14px–16px` inline with text/badges, `18px–20px` in action bars and modal headers.

---

## 7. Motion, Interaction & Accessibility

- **Transitions:** Fast and understated (`150ms–250ms`):
  - Menus: `fly({ y: 1000, duration: 150 })`
  - Side panels: `fly({ x: 100, duration: 250, delay: 100 })` in, `200ms` out
  - Popups: `fly({ y: 150, duration: 550 })`
  - Modals: `blur({ amount: 10, duration: 250 })`
- **Keyframes (`libs/tailwind/style/index.css`):**
  - `animate-shake`: `0.6s ease-in-out infinite` rotational wiggle (`14deg` / `-8deg` / `10deg`) for attention pings.
  - `animate-pulse-bg`: `3s ease-in-out infinite` subtle gradient background pulse.
- **Focus & Keyboard:**
  - Hide focus rings on mouse/touch (`:focus:not(:focus-visible) { outline: none; }`).
  - Always show a crisp focus ring for keyboard users (`:focus-visible { outline: 2px solid rgb(255 255 255 / 0.8); outline-offset: 2px; }`).
  - Every modal/menu listens for `Escape` to close.
- **Selection ergonomics:**
  - HUD chrome sets `user-select: none` on `body` so drags/long-presses don't highlight buttons.
  - Text inputs and readable panels opt back in with `select-text`.
- **Cursor:** `a, button, select { cursor: pointer; }`; disabled buttons show `cursor-not-allowed opacity-50`.
- **Reduced motion:** Pair non-essential transitions and keyframe animations with `prefers-reduced-motion: reduce` when reusing in new projects.

---

## 8. Drop-In Starter CSS (Tailwind v4)

Install the fonts in your new project:

```bash
npm install @fontsource/roboto @fontsource/roboto-condensed @fontsource-variable/oswald
```

Import them and paste this theme block into your root stylesheet:

```css
@import "tailwindcss";
@import "@fontsource/roboto/index.css";
@import "@fontsource/roboto-condensed/index.css";
@import "@fontsource-variable/oswald/index.css";

@layer theme {
    :root {
        color-scheme: dark;

        --neutral-100: 210 25% 98%;
        --neutral-200: 220 10% 94%;
        --neutral-300: 223 11% 88%;
        --neutral-400: 228 14% 86%;
        --neutral-500: 223 9% 71%;
        --neutral-600: 222 9% 61%;
        --neutral: 225 8% 54%;
        --neutral-800: 223 9% 46%;
        --neutral-900: 222 9% 38%;
        --neutral-1000: 223 9% 31%;
        --neutral-1100: 228 8% 23%;
        --neutral-1200: 223 9% 15%;
        --neutral-1300: 220 8% 8%;

        --contrast-100: 216 41% 88%;
        --contrast-200: 216 41% 76%;
        --contrast-300: 216 51% 65%;
        --contrast-400: 216 41% 40%;
        --contrast-500: 216 41% 36%;
        --contrast-600: 216 41% 28%;
        --contrast: 216 41% 18%;
        --contrast-800: 216 41% 18%;
        --contrast-900: 216 63% 12%;
        --contrast-1000: 217 67% 8%;
        --contrast-1100: 214 88% 6%;

        --primary: 266 97% 57%;

        --secondary-100: 229 73% 97%;
        --secondary-200: 232 76% 90%;
        --secondary-300: 232 61% 83%;
        --secondary-400: 232 54% 73%;
        --secondary-500: 232 66% 67%;
        --secondary-600: 233 88% 67%;
        --secondary: 233 91% 61%;
        --secondary-800: 233 76% 54%;
        --secondary-900: 233 74% 47%;
        --secondary-1000: 233 85% 40%;
        --secondary-1100: 234 89% 36%;

        --danger-400: 11 100% 85%;
        --danger: 11 78% 62%;
        --danger-800: 0 73% 63%;
        --danger-1200: 0 44% 35%;

        --success-400: 129 71% 75%;
        --success: 129 75% 66%;
        --success-800: 129 66% 59%;
        --success-1200: 130 49% 37%;

        --warning-400: 47 90% 81%;
        --warning: 47 78% 61%;
        --warning-600: 47 75% 66%;
        --warning-1200: 30 58% 29%;
    }
}

@theme inline {
    --font-main: "Roboto Condensed", "Arial";
    --font-title: "Oswald Variable", "Oswald", "Arial";
    --font-content: "Roboto", "Arial";

    --radius: 8px;
    --radius-sm: 4px;
    --radius-md: 12px;
    --radius-lg: 16px;
    --radius-xl: 32px;
    --radius-full: 9999px;

    --blur-sm: 4px;
    --blur: 8px;
    --blur-lg: 12px;

    --color-contrast-100: hsl(var(--contrast-100));
    --color-contrast-200: hsl(var(--contrast-200));
    --color-contrast-300: hsl(var(--contrast-300));
    --color-contrast-400: hsl(var(--contrast-400));
    --color-contrast-500: hsl(var(--contrast-500));
    --color-contrast-600: hsl(var(--contrast-600));
    --color-contrast: hsl(var(--contrast));
    --color-contrast-800: hsl(var(--contrast-800));
    --color-contrast-900: hsl(var(--contrast-900));
    --color-contrast-1000: hsl(var(--contrast-1000));
    --color-contrast-1100: hsl(var(--contrast-1100));

    --color-neutral-100: hsl(var(--neutral-100));
    --color-neutral-200: hsl(var(--neutral-200));
    --color-neutral-300: hsl(var(--neutral-300));
    --color-neutral-400: hsl(var(--neutral-400));
    --color-neutral: hsl(var(--neutral));
    --color-neutral-800: hsl(var(--neutral-800));
    --color-neutral-1200: hsl(var(--neutral-1200));

    --color-primary: hsl(var(--primary));
    --color-secondary-500: hsl(var(--secondary-500));
    --color-secondary-600: hsl(var(--secondary-600));
    --color-secondary: hsl(var(--secondary));

    --color-danger-400: hsl(var(--danger-400));
    --color-danger: hsl(var(--danger));
    --color-danger-800: hsl(var(--danger-800));
    --color-danger-1200: hsl(var(--danger-1200));

    --color-success-400: hsl(var(--success-400));
    --color-success: hsl(var(--success));
    --color-success-800: hsl(var(--success-800));
    --color-success-1200: hsl(var(--success-1200));

    --color-warning-400: hsl(var(--warning-400));
    --color-warning: hsl(var(--warning));
    --color-warning-600: hsl(var(--warning-600));
    --color-warning-1200: hsl(var(--warning-1200));
}

@utility bg-blur {
    @apply bg-contrast/80 backdrop-blur;
}

@layer base {
    html,
    body {
        font-family: var(--font-main);
        background-color: var(--color-contrast);
        color: var(--color-neutral-100);
    }

    h1, h2, h3, h4, h5, h6 {
        font-family: var(--font-title);
        font-weight: 700;
        text-transform: uppercase;
        margin: 0;
    }

    button:focus:not(:focus-visible),
    input:focus:not(:focus-visible) {
        outline: none;
    }

    button:focus-visible,
    [role="button"]:focus-visible,
    a:focus-visible {
        outline: 2px solid rgb(255 255 255 / 0.8);
        outline-offset: 2px;
    }
}
```

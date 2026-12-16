# AI Virtual Office — Design System (`@virtual-office/ui-kit`)

Every web app and tool in `apps/*` must import its design tokens and primitives from `@virtual-office/ui-kit` so the entire Virtual Office feels like one cohesive, tactile product.

## 1. Core Principles (Airbnb Hospitality-Craft)

1. **Daylight Clarity First:** Pure `#FFFFFF` canvas with `#F7F7F7` warm fog secondary surfaces and `#EBEBEB` hairline dividers. Never default to dark slate/indigo SaaS boxes.
2. **Restrained Signature Coral:** Rausch Coral (`#FF385C`, gradient `#E61E4D → #D70466`) is reserved strictly for primary brand CTAs (`Button variant="brand"`), active attention dots, and the primary circular action button inside `PillBar`.
3. **High-Contrast Ink Hierarchy:** Primary text is Charcoal `#222222`; secondary labels are `#6A6A6A`; muted captions are `#717171`.
4. **Tactile Elevation Ladder:**
   - `flat`: `1px solid #EBEBEB` on `#FFFFFF`
   - `subtle`: `1px solid #EBEBEB` + soft resting card shadow
   - `tinted`: `#F7F7F7` warm fog surface for supporting panels
   - `floating`: `1px solid #DDDDDD` + `0 6px 16px rgba(0,0,0,0.12)` for sticky Decision/Reservation cards (`ApprovalInspector`)
5. **Typography:**
   - Display & headings: `Plus Jakarta Sans` (`-0.02em` tracking)
   - Body copy: `DM Sans`
   - Code, diffs, `.env` keys, IDs: `JetBrains Mono`

## 2. Usage in Any Workspace App

1. Add `"@virtual-office/ui-kit": "workspace:*"` to your app's `package.json`.
2. In your CSS entry (`src/index.css`):
   ```css
   @import "tailwindcss";
   @source "../../../packages/ui-kit/src";
   @import "@virtual-office/ui-kit/tokens.css";
   ```
3. Import components from `@virtual-office/ui-kit`:
   ```tsx
   import {
     Button,
     SurfaceCard,
     PillBar,
     CategoryTabs,
     Badge,
     MetricTile,
     TextField,
     SecretField,
     CodeDiffView,
   } from '@virtual-office/ui-kit';
   ```

# Handoff: League of Legends 32-Bit Pixel Art Agent Models

## 1. Goal & Context
Replace the current Virtual Helpers agent sprites/portraits (`stardew-villagers`) with **32-bit arcade pixel art League of Legends melee champions**:
- **5 melee champions** are already designed, pixel-rendered, and transferred to `assets/lol-champions/`.
- **5 more melee champions** should be added to complete a **10-champion melee pool**, then wired into `apps/office-hq-ui` and `packages/mfe-office-3d` to replace the current agent models.

---

## 2. Transferred Assets (`assets/lol-champions/`)

| Champion | File | Region / Role | Melee Weapon | Notes |
|---|---|---|---|---|
| **Garen** | `assets/lol-champions/garen-2d-sheet.png` | Demacia / Fighter | Runesteel Greatsword | 3/4 stance, front/side/back turnarounds, spin/slash keyframe, broadsword prop |
| **Darius** | `assets/lol-champions/darius-2d-sheet.png` | Noxus / Juggernaut | Serrated War Axe | 3/4 stance, front/side/back turnarounds, Guillotine slam keyframe, axe prop |
| **Yasuo** | `assets/lol-champions/yasuo-2d-sheet.png` | Ionia / Skirmisher | Wind-Forged Katana | 3/4 stance, front/side/back turnarounds, wind-slash keyframe, katana & scabbard |
| **Aatrox** | `assets/lol-champions/aatrox-2d-sheet.png` | Darkin / Juggernaut | Living Darkin Greatsword | 3/4 stance, front/side/back (folded banner-wings), World Ender keyframe, blade prop |
| **Jax** | `assets/lol-champions/jax-2d-sheet.png` | Icathia / Fighter | Glowing Brass Lamppost | Note: front idle & slam keyframes show 4 mask eye holes instead of 6 due to a `429 RESOURCE_EXHAUSTED` quota limit on the 3rd refinement pass |

### Interactive Rig Reference
- **`assets/lol-champions/lol-2d-models.html`** — Standalone `64x64` crisp-edge SVG pixel rig showcase (`shape-rendering="crispEdges"`, `image-rendering: pixelated`) with keyboard switching (`1`–`5`), `Idle` / `Attack (Q)` / `Ultimate (R)` stepped animations, `Show Rig Bones (B)`, `Flip`, `1.25x Zoom`, and full-res sheet lightbox.

---

## 3. Locked Art & Animation Rules (User Preferences)
1. **Melee-Only Roster (No Guns / No Long-Range Weaponry):**
   - Strictly melee weapons (swords, axes, katanas, lampposts, maces, knuckles). Jinx was explicitly removed.
2. **32-Bit Arcade Pixel Art Style:**
   - Clean `#1B1F27` dark-slate studio turnaround backdrop, sharp visible square pixels, crisp `1px` dark pixel outlines, zero soft vector anti-aliasing or painterly blur, `image-rendering: pixelated`.
3. **Rigging & Animation Rules:**
   - **Parenting:** Hair/ponytails, capes, and banner-wings MUST be nested inside the torso/head transform group so they move with the character and never detach in place.
   - **Readable Animation Speeds:** Keep animations deliberate and readable (Idle ~`1.2s–1.3s`, Basic Attack ~`1.2s`, Ultimates ~`1.6s–1.8s` using stepped arcade keyframes).
   - **Garen Ultimate (`R`):** Must be **Demacian Justice** (raising his sword arm skyward and calling down a giant golden celestial greatsword from above), NOT spinning.

---

## 4. Next 5 Melee Champions to Add (Target: 10 Total)
Recommended 5 melee additions to complement the existing 5:
1. **Mordekaiser** (Shadow Isles / Juggernaut — *Nightfall* heavy iron mace)
2. **Riven** (Noxus / Skirmisher — broken/reforged *Runic Greatsword*)
3. **Sett** (Ionia / Juggernaut — *Brass Knuckles* / heavy brawler punches)
4. **Yone** (Ionia / Skirmisher — *Twin Blades* steel & azakana sword)
5. **Fiora** (Demacia / Duelist — *Rapier* lunge & vitals)

> **Image-Generation Quota Note:** Nano Banana (`generate_image`) hit a `429 RESOURCE_EXHAUSTED` quota limit around `2026-12-17 20:25 +07:00` (~4.5h cooldown).
> - Either generate the remaining 5 PNG turnaround sheets once the quota resets, **or**
> - Generate runtime transparent sprite strips + portraits directly with Python/Pillow (mirroring `assets/wc3-heroes/process_sprites.py` or `assets/stardew-villagers/build_villager_assets.py`) and/or `64x64` pixel matrices like `lol-2d-models.html`.

---

## 5. Exact `C:\VirtualHelpers` Integration Touchpoints

### Current Active Runtime Pack
- **Source manifest:** `assets/stardew-villagers/manifest.json` (`claude`, `leo`, `sage`, `aria`, `kai`, `mina`; 6-frame `24x32` sprite strips + portraits)
- **Public mirror served by UI:** `apps/office-hq-ui/public/assets/stardew-villagers/`
  - `portraits/<spriteId>-portrait.png`
  - `sprites/<spriteId>-sprite.png`
- **Alternative 64x64 pixel reference pack in repo:** `assets/wc3-heroes/manifest.json` (`pixelFrameSize: [64, 64]`, 4-frame strips + `assets/wc3-heroes/process_sprites.py` for chroma-keying/feet-alignment).

### Files to Update When Swapping Agent Models
1. **`apps/office-hq-ui/src/components/AgentChatSidebar.tsx`** (around line `521`):
   - Currently loads `src={`/assets/stardew-villagers/portraits/${agent.spriteId}-portrait.png`}`
2. **`apps/office-hq-ui/src/components/AgentDeckSidebar.tsx`** (around line `121`):
   - Currently loads `src={`/assets/stardew-villagers/portraits/${a.spriteId}-portrait.png`}`
3. **`packages/mfe-office-3d/src/StardewVillageCanvas.tsx`** (around line `539`):
   - Currently loads `img.src = `/assets/stardew-villagers/sprites/${sid}-sprite.png`` and slices frames using the `stardew-villagers` frame geometry/clips. Update path, `frameSize` (e.g., `64x64` or `48x48` pixel frames), and clip indices to match the new `lol-champions` sprite strips.
4. **Public Asset Mirror:** Copy/process the final transparent RGBA sprite strips (`Idle`, `Walk`, `Work/Attack`) and `256x256` / `64x64` pixel portraits into `apps/office-hq-ui/public/assets/lol-champions/` (or replace the active pack path cleanly).

### Suggested 6-Agent Default Mapping (+ 4 Pool Reserves)
- `claude` (Lead Architect) -> **Garen**
- `leo` (Build & CI) -> **Jax**
- `sage` (Code Reviewer) -> **Yasuo**
- `aria` (Mail & Triage) -> **Fiora** *(or Riven)*
- `kai` (DevOps) -> **Darius**
- `mina` (Knowledge Scribe) -> **Aatrox** *(or Yone)*
- Reserve pool for user switching: **Mordekaiser**, **Riven**, **Sett**, **Yone**.

---

## 6. Verification Checklist (For the `C:\VirtualHelpers` Agent)
1. Ensure all 10 champions use **melee weapons only** and crisp `image-rendering: pixelated` rendering.
2. Slice/extract transparent RGBA sprite strips (feet-aligned, consistent frame dimensions) + portraits into `apps/office-hq-ui/public/assets/...` and update `manifest.json`.
3. Update `AgentChatSidebar.tsx`, `AgentDeckSidebar.tsx`, and `StardewVillageCanvas.tsx` (plus any type/seed `spriteId` references).
4. Run workspace typecheck, tests, and build in `C:\VirtualHelpers`, then visually verify all 6 active agents in `office-hq-ui` (portraits in Deck/Chat sidebars + Idle/Walk/Work animations on the canvas).

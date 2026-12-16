# Warcraft III Hero Character & Sprite Pack (`wc3-heroes`)

Hand-painted Warcraft III-inspired Hero portraits and feet-aligned 4-frame transparent RGBA sprite strips for the Virtual Helpers AI Virtual Office.

## Folder Layout
- `portraits/` — `256×256` RGBA Hero portraits for the F1–F6 Roster & Bottom Command Deck.
- `sprites/` — `1024×256` RGBA 4-frame sprite strips (`4 × 256×256`: `Idle`, `Walk A`, `Walk B`, `Cast/Work`).
- `raw/` — Raw master `.jpg` generations before chroma-keying and resizing.
- `manifest.json` — Animation clips and frame metadata.
- `wc3-sprite-animator.js` — Reusable Three.js UV-offset sprite animator.
- `process_sprites.py` — Reproducible Pillow chroma-key + despill + feet-alignment pipeline.

## Roster
| Hero | File Slug | Archetype |
|---|---|---|
| **Claude** | `claude-paladin` | Paladin Prince (Arthas-inspired) |
| **Sage** | `sage-archmage` | Arcane Archmage (Jaina-inspired) |
| **Aria** | `aria-ranger` | High Ranger (Sylvanas-inspired) |
| **Kai** | `kai-farseer` | Storm Shaman (Thrall-inspired) |
| **Mina** | `mina-priestess` | Moon Priestess (Tyrande-inspired) |
| **Leo** | `leo-tinker` | Clockwork Tinker (Gazlowe-inspired) |

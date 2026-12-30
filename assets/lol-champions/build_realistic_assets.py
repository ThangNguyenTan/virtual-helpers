"""
Build the 10-champion League of Legends Realistic HD asset pack:
- Reads AI-generated realistic portraits from assets/lol-champions/realistic-portraits/<id>-raw.png
- Reads AI-generated isometric 3-pose sprite sheets from assets/lol-champions/realistic-sheets/<id>-raw.png
  on a solid pure magenta (#FF00FF) chroma-key background.
- Applies corner-sampled BFS flood-fill, safe interior magenta gap removal, edge magenta de-spill,
  and small speck removal so zero pink halo remains.
- Splits each cleaned sheet into 3 poses (idle, stride, cleave) via minimum vertical-density valleys
  near 1/3 and 2/3 width.
- Outputs:
  - assets/lol-champions/sprites/<id>-sprite.png      (3072x512 RGBA, 6 frames of 512x512)
  - assets/lol-champions/portraits/<id>-portrait.png  (512x512 RGBA with Hextech vignette & rim)
  - assets/lol-champions/manifest.json                (version 5, style: "rift-realistic-hd")
  - assets/lol-champions/_preview_realistic_qa.png    (visual QA contact sheet)
- Mirrors portraits/, sprites/, and manifest.json to apps/office-hq-ui/public/assets/lol-champions/
"""
from __future__ import annotations

import json
import math
import shutil
import sys
from collections import deque
from pathlib import Path
from typing import List, Tuple

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "assets" / "lol-champions"
PORTRAIT_RAW_DIR = OUT_DIR / "realistic-portraits"
SHEET_RAW_DIR = OUT_DIR / "realistic-sheets"
PORTRAIT_DIR = OUT_DIR / "portraits"
SPRITE_DIR = OUT_DIR / "sprites"
PUBLIC_DIR = ROOT / "apps" / "office-hq-ui" / "public" / "assets" / "lol-champions"

FRAME_SIZE = 512
FEET_Y = 486
TARGET_H = 446
MAX_W = 478
PORTRAIT_SIZE = 512

GOLD_RIM = (200, 170, 110, 220)
DARK_RIM = (9, 20, 40, 255)

CHAMPIONS = [
    {"id": "garen", "name": "Garen", "region": "Demacia", "role": "Fighter", "weapon": "Runesteel Greatsword", "accent": "#4156f6"},
    {"id": "yasuo", "name": "Yasuo", "region": "Ionia", "role": "Skirmisher", "weapon": "Wind-Forged Katana", "accent": "#38bdf8"},
    {"id": "fiora", "name": "Fiora", "region": "Demacia", "role": "Duelist", "weapon": "Grand Duelist Rapier", "accent": "#ec4899"},
    {"id": "jax", "name": "Jax", "region": "Icathia", "role": "Fighter", "weapon": "Brass Lamppost", "accent": "#8327fc"},
    {"id": "darius", "name": "Darius", "region": "Noxus", "role": "Juggernaut", "weapon": "Serrated War Axe", "accent": "#dc2626"},
    {"id": "aatrox", "name": "Aatrox", "region": "Darkin", "role": "Juggernaut", "weapon": "Darkin Greatsword", "accent": "#991b1b"},
    {"id": "mordekaiser", "name": "Mordekaiser", "region": "Shadow Isles", "role": "Juggernaut", "weapon": "Nightfall Iron Mace", "accent": "#67e97b"},
    {"id": "riven", "name": "Riven", "region": "Noxus", "role": "Skirmisher", "weapon": "Runic Greatsword", "accent": "#34d399"},
    {"id": "sett", "name": "Sett", "region": "Ionia", "role": "Juggernaut", "weapon": "Brass Knuckles", "accent": "#e9c84e"},
    {"id": "yone", "name": "Yone", "region": "Ionia", "role": "Skirmisher", "weapon": "Azakana Twin Blades", "accent": "#ea6e53"},
]


def sample_bg_color(img_rgb: Image.Image) -> Tuple[int, int, int]:
    w, h = img_rgb.size
    pts = [
        (4, 4), (w - 5, 4), (4, h - 5), (w - 5, h - 5),
        (w // 2, 4), (w // 2, h - 5), (4, h // 2), (w - 5, h // 2),
        (w // 3, 4), (2 * w // 3, 4), (w // 3, h - 5), (2 * w // 3, h - 5),
    ]
    samples = [img_rgb.getpixel((max(0, min(w - 1, x)), max(0, min(h - 1, y)))) for x, y in pts]
    rs = sorted(s[0] for s in samples)
    gs = sorted(s[1] for s in samples)
    bs = sorted(s[2] for s in samples)
    mid = len(samples) // 2
    return (rs[mid], gs[mid], bs[mid])


def color_dist(r: int, g: int, b: int, ref: Tuple[int, int, int]) -> float:
    dr = r - ref[0]
    dg = g - ref[1]
    db = b - ref[2]
    return math.sqrt(dr * dr + dg * dg + db * db)


def is_pure_magenta(r: int, g: int, b: int) -> bool:
    return r > 155 and b > 140 and g < min(r, b) - 42


def remove_magenta_bg(img_rgb: Image.Image, tol: float = 82.0) -> Image.Image:
    w, h = img_rgb.size
    ref = sample_bg_color(img_rgb)
    # If corner sample isn't strongly magenta, still use pure magenta as secondary target
    ref_is_magenta = is_pure_magenta(ref[0], ref[1], ref[2]) or (ref[0] > 140 and ref[2] > 130 and ref[1] < 105)
    rgba = img_rgb.convert("RGBA")
    pix = rgba.load()

    visited = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            visited[y][x] = True
            q.append((x, y))
    for y in range(1, h - 1):
        for x in (0, w - 1):
            visited[y][x] = True
            q.append((x, y))

    # 1. Exterior BFS flood fill
    while q:
        cx, cy = q.popleft()
        r, g, b, _ = pix[cx, cy]
        d = color_dist(r, g, b, ref)
        if d <= tol or (ref_is_magenta and r > 135 and b > 120 and g < min(r, b) - 38):
            pix[cx, cy] = (0, 0, 0, 0)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 2. Safe interior enclosed magenta gap cleanup
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a == 0:
                continue
            if is_pure_magenta(r, g, b) and (not ref_is_magenta or color_dist(r, g, b, ref) <= tol + 28):
                pix[x, y] = (0, 0, 0, 0)

    # 3. Remove tiny floating noise islands (< 80 pixels)
    seen = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if seen[y][x] or pix[x, y][3] == 0:
                continue
            comp: List[Tuple[int, int]] = []
            dq: deque[Tuple[int, int]] = deque([(x, y)])
            seen[y][x] = True
            while dq:
                cx, cy = dq.popleft()
                comp.append((cx, cy))
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and pix[nx, ny][3] > 0:
                        seen[ny][nx] = True
                        dq.append((nx, ny))
            if len(comp) < 80:
                for cx, cy in comp:
                    pix[cx, cy] = (0, 0, 0, 0)

    # 4. Two-pass edge magenta de-spill (only pixels adjacent to transparency)
    border_pixels: List[Tuple[int, int]] = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = pix[x, y]
            if a == 0:
                continue
            adj_trans = (
                pix[x - 1, y][3] == 0
                or pix[x + 1, y][3] == 0
                or pix[x, y - 1][3] == 0
                or pix[x, y + 1][3] == 0
                or pix[x - 1, y - 1][3] == 0
                or pix[x + 1, y - 1][3] == 0
                or pix[x - 1, y + 1][3] == 0
                or pix[x + 1, y + 1][3] == 0
            )
            if adj_trans:
                border_pixels.append((x, y))

    for x, y in border_pixels:
        r, g, b, a = pix[x, y]
        if min(r, b) > g + 18:
            # Clamp magenta spill toward green/neutral luminance
            excess = min(r, b) - g
            if excess > 62 and r > 125 and b > 115:
                pix[x, y] = (0, 0, 0, 0)
            else:
                nr = max(0, int(r - excess * 0.72))
                nb = max(0, int(b - excess * 0.72))
                na = max(0, int(a * (1.0 - min(0.65, excess / 110.0))))
                pix[x, y] = (nr, g, nb, na)

    # Second gentler de-spill on newly exposed fringe pixels
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = pix[x, y]
            if a == 0:
                continue
            adj_trans = (
                pix[x - 1, y][3] == 0
                or pix[x + 1, y][3] == 0
                or pix[x, y - 1][3] == 0
                or pix[x, y + 1][3] == 0
            )
            if adj_trans and min(r, b) > g + 26:
                excess = min(r, b) - g
                nr = max(0, int(r - excess * 0.55))
                nb = max(0, int(b - excess * 0.55))
                pix[x, y] = (nr, g, nb, a)

    return rgba


def find_pose_cuts(rgba: Image.Image) -> Tuple[int, int]:
    w, h = rgba.size
    pix = rgba.load()
    col_counts = [0] * w
    for x in range(w):
        cnt = 0
        for y in range(h):
            if pix[x, y][3] > 20:
                cnt += 1
        col_counts[x] = cnt

    def min_valley(lo: int, hi: int, default: int) -> int:
        lo = max(1, lo)
        hi = min(w - 2, hi)
        if hi <= lo:
            return default
        # Smooth with 9px window to pick center of true gap
        best_score = float("inf")
        best_x = default
        for x in range(lo, hi + 1):
            win_lo = max(0, x - 4)
            win_hi = min(w - 1, x + 4)
            avg = sum(col_counts[i] for i in range(win_lo, win_hi + 1)) / (win_hi - win_lo + 1)
            dist_penalty = abs(x - default) * 0.004
            score = avg + dist_penalty
            if score < best_score:
                best_score = score
                best_x = x
        return best_x

    c1 = min_valley(int(w * 0.22), int(w * 0.44), w // 3)
    c2 = min_valley(int(w * 0.56), int(w * 0.78), (2 * w) // 3)
    if c2 - c1 < int(w * 0.18):
        return (w // 3, (2 * w) // 3)
    return (c1, c2)


def crop_and_fit_pose(pose_rgba: Image.Image) -> Image.Image:
    bbox = pose_rgba.getbbox()
    canvas = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
    if not bbox:
        return canvas

    cropped = pose_rgba.crop(bbox)
    cw, ch = cropped.size
    if cw <= 0 or ch <= 0:
        return canvas

    scale = min(TARGET_H / ch, MAX_W / cw)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    dx = (FRAME_SIZE - nw) // 2
    dy = FEET_Y - nh
    canvas.alpha_composite(resized, (dx, max(4, dy)))
    return canvas


def synthesize_breathe(frame: Image.Image, dy_shift: int = 0, scale_x: float = 1.0, scale_y: float = 1.0) -> Image.Image:
    bbox = frame.getbbox()
    if not bbox:
        return frame.copy()
    cropped = frame.crop(bbox)
    cw, ch = cropped.size
    nw = max(1, min(FRAME_SIZE - 4, int(round(cw * scale_x))))
    nh = max(1, min(FRAME_SIZE - 4, int(round(ch * scale_y))))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
    dx = (FRAME_SIZE - nw) // 2
    dy = min(FRAME_SIZE - nh - 2, max(2, FEET_Y - nh + dy_shift))
    out.alpha_composite(resized, (dx, dy))
    return out


def build_sprite_strip(raw_path: Path, out_path: Path) -> None:
    img = Image.open(raw_path).convert("RGB")
    cleaned = remove_magenta_bg(img)
    w, h = cleaned.size
    c1, c2 = find_pose_cuts(cleaned)

    pose_idle = crop_and_fit_pose(cleaned.crop((0, 0, c1, h)))
    pose_walk = crop_and_fit_pose(cleaned.crop((c1, 0, c2, h)))
    pose_atk = crop_and_fit_pose(cleaned.crop((c2, 0, w, h)))

    # 6 frames: [idle0, idleBreathe1, walkStrideA, walkMid, walkStrideB, attackCleave]
    f0 = pose_idle
    f1 = synthesize_breathe(pose_idle, dy_shift=2, scale_x=1.015, scale_y=0.98)
    f2 = synthesize_breathe(pose_walk, dy_shift=-4, scale_x=0.99, scale_y=1.015)
    f3 = pose_walk
    f4 = synthesize_breathe(pose_walk, dy_shift=3, scale_x=1.015, scale_y=0.985)
    f5 = pose_atk

    strip = Image.new("RGBA", (FRAME_SIZE * 6, FRAME_SIZE), (0, 0, 0, 0))
    for i, f in enumerate((f0, f1, f2, f3, f4, f5)):
        strip.alpha_composite(f, (i * FRAME_SIZE, 0))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    strip.save(out_path, optimize=True)


def build_portrait(raw_path: Path, out_path: Path) -> None:
    img = Image.open(raw_path).convert("RGBA")
    w, h = img.size
    side = min(w, h)
    # Slight upward bias keeps head/helmet nicely framed
    left = (w - side) // 2
    top = max(0, min(h - side, int((h - side) * 0.2)))
    sq = img.crop((left, top, left + side, top + side)).resize(
        (PORTRAIT_SIZE, PORTRAIT_SIZE), Image.Resampling.LANCZOS
    )

    # Subtle radial Hextech edge vignette
    vig = Image.new("RGBA", (PORTRAIT_SIZE, PORTRAIT_SIZE), (0, 0, 0, 0))
    vpix = vig.load()
    cx = PORTRAIT_SIZE / 2.0
    cy = PORTRAIT_SIZE / 2.0
    max_r = PORTRAIT_SIZE * 0.52
    for y in range(PORTRAIT_SIZE):
        for x in range(PORTRAIT_SIZE):
            r = math.hypot(x - cx, y - cy) / max_r
            if r > 0.68:
                alpha = int(min(155, ((r - 0.68) / 0.36) ** 1.6 * 155))
                vpix[x, y] = (7, 15, 30, alpha)
    sq.alpha_composite(vig)

    # Crisp dark outer + burnished gold inner metallic rim
    draw = ImageDraw.Draw(sq)
    draw.rectangle([0, 0, PORTRAIT_SIZE - 1, PORTRAIT_SIZE - 1], outline=DARK_RIM, width=6)
    draw.rectangle([6, 6, PORTRAIT_SIZE - 7, PORTRAIT_SIZE - 7], outline=GOLD_RIM, width=3)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sq.save(out_path, optimize=True)


def build_contact_sheet() -> None:
    thumb = 128
    pad = 10
    label_w = 210
    row_h = thumb + pad
    width = label_w + thumb + pad + thumb * 6 + pad * 2
    height = 48 + row_h * len(CHAMPIONS) + pad
    sheet = Image.new("RGBA", (width, height), (11, 22, 39, 255))
    draw = ImageDraw.Draw(sheet)
    draw.text((14, 14), "REALISTIC HD LOL CHAMPIONS QA (512x512 Portraits + 6x512x512 Sprite Strips)", fill=(240, 230, 210, 255))

    # Subtle checkerboard tile
    checker = Image.new("RGBA", (thumb, thumb), (22, 34, 52, 255))
    cd = ImageDraw.Draw(checker)
    for cy in range(0, thumb, 16):
        for cx in range(0, thumb, 16):
            if ((cx // 16) + (cy // 16)) % 2 == 0:
                cd.rectangle([cx, cy, cx + 15, cy + 15], fill=(32, 48, 72, 255))

    for idx, ch in enumerate(CHAMPIONS):
        y = 48 + idx * row_h
        draw.text((14, y + 18), f"{idx + 1}. {ch['name']}", fill=(240, 230, 210, 255))
        draw.text((14, y + 36), f"{ch['region']} · {ch['role']}", fill=(200, 170, 110, 255))
        draw.text((14, y + 54), ch["weapon"], fill=(148, 163, 184, 255))

        p_path = PORTRAIT_DIR / f"{ch['id']}-portrait.png"
        if p_path.exists():
            p = Image.open(p_path).convert("RGBA").resize((thumb, thumb), Image.Resampling.LANCZOS)
            sheet.alpha_composite(p, (label_w, y))

        s_path = SPRITE_DIR / f"{ch['id']}-sprite.png"
        if s_path.exists():
            strip = Image.open(s_path).convert("RGBA")
            for f in range(6):
                cell = strip.crop((f * FRAME_SIZE, 0, (f + 1) * FRAME_SIZE, FRAME_SIZE)).resize(
                    (thumb, thumb), Image.Resampling.LANCZOS
                )
                ox = label_w + thumb + pad + f * thumb
                sheet.alpha_composite(checker, (ox, y))
                sheet.alpha_composite(cell, (ox, y))

    sheet.save(OUT_DIR / "_preview_realistic_qa.png")


def write_manifest() -> None:
    manifest = {
        "pack": "lol-champions",
        "version": 5,
        "style": "rift-3d-pbr-hd",
        "hd": True,
        "meleeOnly": True,
        "champions": [
            {
                **ch,
                "portrait": f"portraits/{ch['id']}-portrait.png",
                "spriteSheet": f"sprites/{ch['id']}-sprite.png",
                "frameCount": 6,
                "frameSize": [FRAME_SIZE, FRAME_SIZE],
                "clips": {
                    "idle": [0, 1],
                    "walk": [2, 3, 4, 3],
                    "work": [0, 1, 5, 5],
                },
            }
            for ch in CHAMPIONS
        ],
    }
    text = json.dumps(manifest, indent=2) + "\n"
    (OUT_DIR / "manifest.json").write_text(text, encoding="utf-8")
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    (PUBLIC_DIR / "manifest.json").write_text(text, encoding="utf-8")


def mirror_to_public() -> None:
    (PUBLIC_DIR / "portraits").mkdir(parents=True, exist_ok=True)
    for ch in CHAMPIONS:
        p = PORTRAIT_DIR / f"{ch['id']}-portrait.png"
        if p.exists():
            shutil.copy2(p, PUBLIC_DIR / "portraits" / p.name)


def validate_outputs() -> int:
    failures = 0
    print("\n=== PORTRAIT VALIDATION ===")
    for ch in CHAMPIONS:
        cid = ch["id"]
        p_path = PORTRAIT_DIR / f"{cid}-portrait.png"
        pub_path = PUBLIC_DIR / "portraits" / f"{cid}-portrait.png"
        if not p_path.exists():
            print(f"[MISSING PORTRAIT] {cid}")
            failures += 1
            continue
        p = Image.open(p_path).convert("RGBA")
        if p.size != (PORTRAIT_SIZE, PORTRAIT_SIZE):
            print(f"[BAD PORTRAIT SIZE] {cid}: {p.size}")
            failures += 1
            continue
        if not pub_path.exists():
            print(f"[MISSING PUBLIC MIRROR] {cid}")
            failures += 1
            continue
        src_kind = "realistic-raw" if (PORTRAIT_RAW_DIR / f"{cid}-raw.png").exists() else "reframed-existing"
        print(f"[OK] {cid:12s} {p.size[0]}x{p.size[1]} ({src_kind})")
    return failures


def main() -> int:
    targets = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    built = 0
    for ch in CHAMPIONS:
        cid = ch["id"]
        if targets and cid not in targets:
            continue
        pr = PORTRAIT_RAW_DIR / f"{cid}-raw.png"
        existing_p = PORTRAIT_DIR / f"{cid}-portrait.png"
        if pr.exists():
            build_portrait(pr, existing_p)
            print(f"Portrait built (realistic): {cid}")
            built += 1
        elif existing_p.exists():
            build_portrait(existing_p, existing_p)
            print(f"Portrait reframed (existing): {cid}")
            built += 1
        else:
            print(f"Portrait missing: {cid}")

        sr = SHEET_RAW_DIR / f"{cid}-raw.png"
        if sr.exists():
            build_sprite_strip(sr, SPRITE_DIR / f"{cid}-sprite.png")
            (PUBLIC_DIR / "sprites").mkdir(parents=True, exist_ok=True)
            shutil.copy2(SPRITE_DIR / f"{cid}-sprite.png", PUBLIC_DIR / "sprites" / f"{cid}-sprite.png")
            print(f"Sprite built: {cid}")
            built += 1

    write_manifest()
    mirror_to_public()
    build_contact_sheet()
    print(f"\nBuilt/reframed {built} assets and mirrored portraits + manifest to public/.")
    return 1 if validate_outputs() > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())

"""
Build the 10-champion League of Legends WorkAdventure Woka Chibi asset pack:
- Reads AI-generated chibi sheets from assets/lol-champions/chibi-sheets/<id>-chibi-sheet.png
  (leaving original assets/lol-champions/*-2d-sheet.png untouched as archives).
- Removes the flat #2b3a55 slate-blue background via corner-sampled BFS flood-fill,
  border de-fringing, and small noise-island cleanup.
- Splits each cleaned RGBA sheet into 3 poses (front idle, side profile walk, attack swing)
  using automatic minimum vertical-density valley cuts near 1/3 and 2/3.
- Outputs:
  - assets/lol-champions/sprites/<id>-sprite.png      (1536x256 RGBA, 6 frames of 256x256)
  - assets/lol-champions/portraits/<id>-portrait.png  (256x256 RGBA WorkAdventure Midnight Navy portrait)
  - assets/lol-champions/manifest.json                (version 3, style: "workadventure-chibi")
  - assets/lol-champions/_preview_chibi_qa.png        (visual QA contact sheet)
- Mirrors portraits/, sprites/, and manifest.json to apps/office-hq-ui/public/assets/lol-champions/
"""
from __future__ import annotations

import json
import shutil
import sys
from collections import deque
from pathlib import Path
from typing import List, Tuple

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "assets" / "lol-champions"
CHIBI_DIR = OUT_DIR / "chibi-sheets"
PORTRAIT_DIR = OUT_DIR / "portraits"
SPRITE_DIR = OUT_DIR / "sprites"
PUBLIC_DIR = ROOT / "apps" / "office-hq-ui" / "public" / "assets" / "lol-champions"

FRAME_SIZE = 256
FEET_Y = 242
TARGET_H = 218
MAX_W = 240

NAVY_TOP = (27, 42, 65)      # #1b2a41
NAVY_BOT = (11, 27, 50)      # #0b1b32
NAVY_OUTER = (11, 27, 50, 255)
CYAN_GLEAM = (86, 234, 255, 255)  # #56eaff
WHITE_GLEAM = (249, 250, 251, 255)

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


def hex_rgba(h: str, a: int = 255) -> Tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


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
    return (dr * dr + dg * dg + db * db) ** 0.5


def remove_flat_bg(img_rgb: Image.Image, tol: float = 34.0) -> Image.Image:
    w, h = img_rgb.size
    ref = sample_bg_color(img_rgb)
    rgba = img_rgb.convert("RGBA")
    pix = rgba.load()

    visited = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    # Seed all border pixels
    for x in range(w):
        for y in (0, h - 1):
            visited[y][x] = True
            q.append((x, y))
    for y in range(1, h - 1):
        for x in (0, w - 1):
            visited[y][x] = True
            q.append((x, y))

    # Flood-fill exterior background
    while q:
        cx, cy = q.popleft()
        r, g, b, _ = pix[cx, cy]
        if color_dist(r, g, b, ref) <= tol:
            pix[cx, cy] = (0, 0, 0, 0)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Secondary cleanup:
    # - For high-contrast chroma-key backgrounds (e.g., bright magenta #e040a0, sat > 60),
    #   safely clean interior enclosed gaps across the whole image without touching neutral armor.
    # - For low-saturation slate-blue sheets, strictly limit to the lower leg-gap zone (y > 0.72 * h).
    ref_sat = max(ref) - min(ref)
    if ref_sat > 60:
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if pix[x, y][3] > 0:
                    r, g, b, _ = pix[x, y]
                    if color_dist(r, g, b, ref) <= 32.0:
                        pix[x, y] = (0, 0, 0, 0)
    else:
        leg_zone_y = int(h * 0.72)
        for y in range(leg_zone_y, h - 1):
            for x in range(1, w - 1):
                if pix[x, y][3] > 0:
                    r, g, b, _ = pix[x, y]
                    if color_dist(r, g, b, ref) <= 16.0:
                        pix[x, y] = (0, 0, 0, 0)

    # Border de-fringing: soften 1px halo pixels close to bg color adjacent to transparency,
    # NEVER removing dark outline pixels (luminance < 58).
    fringe_tol = tol * 1.45
    src = rgba.copy()
    sp = src.load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = sp[x, y]
            if a == 0:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum < 58:
                continue
            adj_transparent = (
                sp[x - 1, y][3] == 0
                or sp[x + 1, y][3] == 0
                or sp[x, y - 1][3] == 0
                or sp[x, y + 1][3] == 0
            )
            if adj_transparent:
                d = color_dist(r, g, b, ref)
                if d <= fringe_tol:
                    pix[x, y] = (0, 0, 0, 0)

    # Remove tiny disconnected noise islands (< 0.12% of total image pixels or < 35 px)
    comp_vis = [[False] * w for _ in range(h)]
    components: List[List[Tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if pix[x, y][3] > 0 and not comp_vis[y][x]:
                comp: List[Tuple[int, int]] = []
                cq = deque([(x, y)])
                comp_vis[y][x] = True
                while cq:
                    px_x, px_y = cq.popleft()
                    comp.append((px_x, px_y))
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = px_x + dx, px_y + dy
                        if 0 <= nx < w and 0 <= ny < h and not comp_vis[ny][nx] and pix[nx, ny][3] > 0:
                            comp_vis[ny][nx] = True
                            cq.append((nx, ny))
                components.append(comp)

    if components:
        max_len = max(len(c) for c in components)
        min_keep = max(40, int(max_len * 0.008))
        for comp in components:
            if len(comp) < min_keep:
                for px_x, px_y in comp:
                    pix[px_x, px_y] = (0, 0, 0, 0)

    return rgba


def find_valley_cut(col_counts: List[int], center: int, half_window: int) -> int:
    lo = max(1, center - half_window)
    hi = min(len(col_counts) - 2, center + half_window)
    best_val = min(col_counts[lo : hi + 1])
    # Collect all columns within the minimum value (prefer center of empty gap)
    best_cols = [x for x in range(lo, hi + 1) if col_counts[x] == best_val]
    return best_cols[len(best_cols) // 2]


def split_three_poses(rgba: Image.Image) -> Tuple[Image.Image, Image.Image, Image.Image]:
    w, h = rgba.size
    alpha = rgba.split()[3]
    ap = alpha.load()
    col_counts = [0] * w
    for x in range(w):
        cnt = 0
        for y in range(h):
            if ap[x, y] > 20:
                cnt += 1
        col_counts[x] = cnt

    half_win = max(24, int(w * 0.12))
    cut1 = find_valley_cut(col_counts, w // 3, half_win)
    cut2 = find_valley_cut(col_counts, (2 * w) // 3, half_win)
    if cut2 <= cut1 + 20:
        cut1 = w // 3
        cut2 = (2 * w) // 3

    return (
        rgba.crop((0, 0, cut1, h)),
        rgba.crop((cut1, 0, cut2, h)),
        rgba.crop((cut2, 0, w, h)),
    )


def fit_to_frame(
    rgba: Image.Image,
    frame_size: int = FRAME_SIZE,
    target_h: int = TARGET_H,
    feet_y: int = FEET_Y,
    max_w: int = MAX_W,
) -> Image.Image:
    bbox = rgba.getbbox()
    frame = Image.new("RGBA", (frame_size, frame_size), (0, 0, 0, 0))
    if not bbox:
        return frame
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    scale = min(max_w / max(1, cw), target_h / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    r_ch, g_ch, b_ch, a_ch = resized.split()
    rgb_sharp = Image.merge("RGB", (r_ch, g_ch, b_ch)).filter(
        ImageFilter.UnsharpMask(radius=0.9, percent=110, threshold=2)
    )
    a_clean = a_ch.point(lambda a: 0 if a < 24 else a)
    sr, sg, sb = rgb_sharp.split()
    fg = Image.merge("RGBA", (sr, sg, sb, a_clean))

    ox = (frame_size - nw) // 2
    oy = feet_y - nh + 1
    frame.alpha_composite(fg, (ox, oy))
    return frame


def make_idle_b(frame0: Image.Image) -> Image.Image:
    """Seam-free volume-preserving chibi breathing squash anchored at FEET_Y."""
    w, h = frame0.size
    bbox = frame0.getbbox()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if not bbox:
        return out
    crop = frame0.crop(bbox)
    cw, ch = crop.size
    nw = max(1, int(round(cw * 1.03)))
    nh = max(1, int(round(ch * 0.965)))
    squashed = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (w - nw) // 2
    oy = FEET_Y - nh + 1
    out.alpha_composite(squashed, (ox, oy))
    return out


def make_walk_step(profile: Image.Image, step_dir: int) -> Image.Image:
    """Seam-free affine chibi stride tilt + gentle hop + volume-preserving stretch."""
    w, h = profile.size
    bbox = profile.getbbox()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    if not bbox:
        return out
    crop = profile.crop(bbox)
    cw, ch = crop.size
    nw = max(1, int(round(cw * 0.985)))
    nh = max(1, int(round(ch * 1.02)))
    stretched = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    # Place on transparent frame anchored at feet center, then rotate smoothly around feet
    tmp = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ox = (w - nw) // 2
    oy = FEET_Y - nh + 1
    tmp.alpha_composite(stretched, (ox, oy))
    tilted = tmp.rotate(
        -step_dir * 3.8,
        resample=Image.Resampling.BICUBIC,
        center=(w / 2.0, float(FEET_Y)),
    )
    out.alpha_composite(tilted, (0, -4))
    return out


def build_chibi_portrait(front_rgba: Image.Image, accent: str) -> Image.Image:
    size = FRAME_SIZE
    canvas = Image.new("RGBA", (size, size), (*NAVY_TOP, 255))
    cp = canvas.load()
    acc_rgb = hex_rgba(accent)[:3]

    # WorkAdventure Midnight Navy gradient (#1b2a41 -> #0b1b32) + soft radial accent glow
    for yy in range(size):
        t = yy / (size - 1)
        br = int(NAVY_TOP[0] + (NAVY_BOT[0] - NAVY_TOP[0]) * t)
        bg = int(NAVY_TOP[1] + (NAVY_BOT[1] - NAVY_TOP[1]) * t)
        bb = int(NAVY_TOP[2] + (NAVY_BOT[2] - NAVY_TOP[2]) * t)
        for xx in range(size):
            dx = (xx - size * 0.5) / (size * 0.48)
            dy = (yy - size * 0.44) / (size * 0.48)
            glow = max(0.0, 1.0 - (dx * dx + dy * dy)) * 0.28
            cr = min(255, int(br + (acc_rgb[0] - br) * glow))
            cg = min(255, int(bg + (acc_rgb[1] - bg) * glow))
            cb = min(255, int(bb + (acc_rgb[2] - bb) * glow))
            cp[xx, yy] = (cr, cg, cb, 255)

    bbox = front_rgba.getbbox()
    if bbox:
        fg_full = front_rgba.crop(bbox)
        fw, fh = fg_full.size
        # Compute opaque-pixel horizontal centroid of the chibi head (top 45%)
        head_h = max(1, int(round(fh * 0.45)))
        alpha_px = fg_full.split()[3].load()
        sum_x = 0.0
        cnt_x = 0.0
        for yy in range(head_h):
            for xx in range(fw):
                a = alpha_px[xx, yy]
                if a > 40:
                    sum_x += xx * a
                    cnt_x += a
        head_cx = (sum_x / cnt_x) if cnt_x > 0 else (fw * 0.5)

        bust_h = max(1, int(round(fh * 0.66)))
        half_w = max(1, int(round(bust_h * 0.52)))
        crop_x0 = int(round(head_cx - half_w))
        crop_x1 = int(round(head_cx + half_w))
        # Clamp inside image bounds while keeping width as balanced as possible
        if crop_x0 < 0:
            crop_x0 = 0
            crop_x1 = min(fw, half_w * 2)
        if crop_x1 > fw:
            crop_x1 = fw
            crop_x0 = max(0, fw - half_w * 2)
        bust = fg_full.crop((crop_x0, 0, crop_x1, bust_h))
        b_box = bust.getbbox()
        if b_box:
            # Keep vertical trim tight while centering horizontally on the head
            bust = bust.crop((0, b_box[1], bust.width, b_box[3]))
        scale = min(232 / max(1, bust.width), 228 / max(1, bust.height))
        nw = max(1, int(round(bust.width * scale)))
        nh = max(1, int(round(bust.height * scale)))
        bust_hd = bust.resize((nw, nh), Image.Resampling.LANCZOS)
        r_ch, g_ch, b_ch, a_ch = bust_hd.split()
        rgb_sharp = Image.merge("RGB", (r_ch, g_ch, b_ch)).filter(
            ImageFilter.UnsharpMask(radius=0.9, percent=110, threshold=2)
        )
        a_clean = a_ch.point(lambda a: 0 if a < 24 else a)
        sr, sg, sb = rgb_sharp.split()
        fg_final = Image.merge("RGBA", (sr, sg, sb, a_clean))
        ox = (size - nw) // 2
        oy = size - 6 - nh
        canvas.alpha_composite(fg_final, (ox, oy))

    # Crisp 4px #0b1b32 outer border + 2px champion-accent inner border + #56eaff/white corner gleams
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, 0, size - 1, size - 1], outline=NAVY_OUTER, width=4)
    draw.rectangle([4, 4, size - 5, size - 5], outline=hex_rgba(accent), width=2)
    for cx, cy in ((5, 5), (size - 10, 5), (5, size - 10), (size - 10, size - 10)):
        draw.rectangle([cx, cy, cx + 4, cy + 4], fill=CYAN_GLEAM)
        draw.rectangle([cx + 1, cy + 1, cx + 3, cy + 3], fill=WHITE_GLEAM)

    return canvas


def build_qa_sheet(results: List[Tuple[dict, Image.Image, Image.Image]]) -> Image.Image:
    row_h = 112
    w = 880
    h = 44 + len(results) * row_h
    qa = Image.new("RGB", (w, h), (11, 27, 50))
    draw = ImageDraw.Draw(qa)
    draw.text(
        (16, 14),
        "WORKADVENTURE WOKA CHIBI LOL CHAMPIONS QA (256x256 Portraits + 6x256x256 Sprite Strips)",
        fill=(249, 250, 251),
    )

    for idx, (meta, portrait, strip) in enumerate(results):
        y = 40 + idx * row_h
        draw.text((14, y + 6), f"{idx + 1}. {meta['name']}", fill=(249, 250, 251))
        draw.text((14, y + 24), f"{meta['region']}", fill=(169, 189, 219))
        draw.text((14, y + 40), f"{meta['weapon']}", fill=hex_rgba(meta["accent"])[:3])
        draw.text((14, y + 58), "[chibi]", fill=(86, 234, 255))

        p_big = portrait.resize((96, 96), Image.Resampling.LANCZOS)
        qa.paste(p_big.convert("RGB"), (150, y + 4))

        sx, sy = 258, y + 4
        for cy in range(0, 96, 8):
            for cx in range(0, 576, 8):
                col = (42, 66, 101) if ((cx // 8 + cy // 8) % 2 == 0) else (27, 42, 65)
                draw.rectangle([sx + cx, sy + cy, sx + cx + 7, sy + cy + 7], fill=col)
        s_big = strip.resize((576, 96), Image.Resampling.LANCZOS)
        qa_rgba = qa.convert("RGBA")
        qa_rgba.alpha_composite(s_big, (sx, sy))
        qa = qa_rgba.convert("RGB")
        draw = ImageDraw.Draw(qa)

    return qa


def main() -> None:
    PORTRAIT_DIR.mkdir(parents=True, exist_ok=True)
    SPRITE_DIR.mkdir(parents=True, exist_ok=True)

    missing = [c["id"] for c in CHAMPIONS if not (CHIBI_DIR / f"{c['id']}-chibi-sheet.png").exists()]
    if missing:
        print(f"ERROR: Missing chibi sheets for: {', '.join(missing)}", file=sys.stderr)
        sys.exit(1)

    results: List[Tuple[dict, Image.Image, Image.Image]] = []
    manifest_champions = []

    for champ in CHAMPIONS:
        cid = champ["id"]
        sheet_path = CHIBI_DIR / f"{cid}-chibi-sheet.png"
        sheet_rgb = Image.open(sheet_path).convert("RGB")
        cleaned = remove_flat_bg(sheet_rgb)
        front_raw, profile_raw, action_raw = split_three_poses(cleaned)

        f0 = fit_to_frame(front_raw)
        f1 = make_idle_b(f0)
        f3 = fit_to_frame(profile_raw)
        f2 = make_walk_step(f3, -1)
        f4 = make_walk_step(f3, 1)
        f5 = fit_to_frame(action_raw, max_w=246, target_h=224)

        strip = Image.new("RGBA", (FRAME_SIZE * 6, FRAME_SIZE), (0, 0, 0, 0))
        for i, frm in enumerate((f0, f1, f2, f3, f4, f5)):
            strip.paste(frm, (i * FRAME_SIZE, 0))

        portrait = build_chibi_portrait(front_raw, champ["accent"])

        p_path = PORTRAIT_DIR / f"{cid}-portrait.png"
        s_path = SPRITE_DIR / f"{cid}-sprite.png"
        portrait.save(p_path, "PNG")
        strip.save(s_path, "PNG")
        results.append((champ, portrait, strip))

        manifest_champions.append(
            {
                "id": cid,
                "name": champ["name"],
                "region": champ["region"],
                "role": champ["role"],
                "weapon": champ["weapon"],
                "accent": champ["accent"],
                "portrait": f"portraits/{cid}-portrait.png",
                "spriteSheet": f"sprites/{cid}-sprite.png",
                "frameCount": 6,
                "frameSize": [FRAME_SIZE, FRAME_SIZE],
                "clips": {
                    "idle": [0, 1],
                    "walk": [2, 3, 4, 3],
                    "work": [0, 1, 5, 5],
                },
            }
        )
        print(f"Built {cid}: portrait={portrait.size} strip={strip.size}")

    manifest = {
        "pack": "lol-champions",
        "version": 3,
        "style": "workadventure-chibi",
        "hd": True,
        "meleeOnly": True,
        "champions": manifest_champions,
    }
    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    qa = build_qa_sheet(results)
    qa_path = OUT_DIR / "_preview_chibi_qa.png"
    qa.save(qa_path, "PNG")
    print(f"Saved QA sheet to {qa_path}")

    # Mirror to apps/office-hq-ui/public/assets/lol-champions/
    (PUBLIC_DIR / "portraits").mkdir(parents=True, exist_ok=True)
    (PUBLIC_DIR / "sprites").mkdir(parents=True, exist_ok=True)
    for f in PORTRAIT_DIR.glob("*.png"):
        shutil.copy2(f, PUBLIC_DIR / "portraits" / f.name)
    for f in SPRITE_DIR.glob("*.png"):
        shutil.copy2(f, PUBLIC_DIR / "sprites" / f.name)
    shutil.copy2(manifest_path, PUBLIC_DIR / "manifest.json")
    print(f"Mirrored {len(manifest_champions)} chibi champions to {PUBLIC_DIR}")


if __name__ == "__main__":
    main()

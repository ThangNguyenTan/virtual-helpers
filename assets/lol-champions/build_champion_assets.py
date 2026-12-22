"""
Build the 10-champion League of Legends 32-bit melee pixel art pack:
- Extracts & cleans 5 transferred turnaround sheets (garen, darius, yasuo, aatrox, jax)
- Generates 5 matching melee champions (mordekaiser, riven, sett, yone, fiora)
- Outputs:
  - assets/lol-champions/portraits/<id>-portrait.png  (64x64 RGBA on #1B1F27)
  - assets/lol-champions/sprites/<id>-sprite.png      (288x48 RGBA, 6 frames of 48x48, feet at y=45)
  - assets/lol-champions/manifest.json
  - assets/lol-champions/_preview_qa.png              (visual QA contact sheet)
- Mirrors portraits/, sprites/, and manifest.json to apps/office-hq-ui/public/assets/lol-champions/
"""
from __future__ import annotations

import json
import shutil
from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(r"C:\VirtualHelpers")
OUT_DIR = ROOT / "assets" / "lol-champions"
PORTRAIT_DIR = OUT_DIR / "portraits"
SPRITE_DIR = OUT_DIR / "sprites"
PUBLIC_DIR = ROOT / "apps" / "office-hq-ui" / "public" / "assets" / "lol-champions"

OUTLINE = "#10131a"
SLATE_BG = "#1b1f27"

CHAMPIONS = [
    {
        "id": "garen",
        "name": "Garen",
        "region": "Demacia",
        "role": "Fighter",
        "weapon": "Runesteel Greatsword",
        "accent": "#2563eb",
        "source": "sheet",
    },
    {
        "id": "yasuo",
        "name": "Yasuo",
        "region": "Ionia",
        "role": "Skirmisher",
        "weapon": "Wind-Forged Katana",
        "accent": "#38bdf8",
        "source": "sheet",
    },
    {
        "id": "fiora",
        "name": "Fiora",
        "region": "Demacia",
        "role": "Duelist",
        "weapon": "Grand Duelist Rapier",
        "accent": "#ec4899",
        "source": "sheet",
    },
    {
        "id": "jax",
        "name": "Jax",
        "region": "Icathia",
        "role": "Fighter",
        "weapon": "Brass Lamppost",
        "accent": "#a855f7",
        "source": "sheet",
    },
    {
        "id": "darius",
        "name": "Darius",
        "region": "Noxus",
        "role": "Juggernaut",
        "weapon": "Serrated War Axe",
        "accent": "#dc2626",
        "source": "sheet",
    },
    {
        "id": "aatrox",
        "name": "Aatrox",
        "region": "Darkin",
        "role": "Juggernaut",
        "weapon": "Darkin Greatsword",
        "accent": "#991b1b",
        "source": "sheet",
    },
    {
        "id": "mordekaiser",
        "name": "Mordekaiser",
        "region": "Shadow Isles",
        "role": "Juggernaut",
        "weapon": "Nightfall Iron Mace",
        "accent": "#10b981",
        "source": "sheet",
    },
    {
        "id": "riven",
        "name": "Riven",
        "region": "Noxus",
        "role": "Skirmisher",
        "weapon": "Runic Greatsword",
        "accent": "#34d399",
        "source": "sheet",
    },
    {
        "id": "sett",
        "name": "Sett",
        "region": "Ionia",
        "role": "Juggernaut",
        "weapon": "Brass Knuckles",
        "accent": "#f59e0b",
        "source": "sheet",
    },
    {
        "id": "yone",
        "name": "Yone",
        "region": "Ionia",
        "role": "Skirmisher",
        "weapon": "Azakana Twin Blades",
        "accent": "#ef4444",
        "source": "sheet",
    },
]

# Tuned crops excluding text labels on the 1344x756 turnaround sheets
SHEET_CROPS = {
    "garen": {
        "front": (455, 82, 695, 398),
        "profile": (725, 82, 965, 398),
        "action": (970, 156, 1325, 512),
        "portrait": (145, 165, 345, 365),
    },
    "darius": {
        "front": (500, 28, 795, 342),
        "profile": (975, 28, 1250, 342),
        "action": (485, 382, 868, 710),
        "portrait": (590, 36, 745, 191),
    },
    "yasuo": {
        "front": (305, 210, 488, 590),
        "profile": (492, 210, 682, 590),
        "action": (865, 192, 1205, 568),
        "portrait": (342, 240, 462, 360),
    },
    "aatrox": {
        "front": (438, 60, 612, 382),
        "profile": (614, 60, 718, 382),
        "action": (868, 32, 1315, 425),
        "portrait": (220, 200, 395, 375),
    },
    "jax": {
        "front": (42, 388, 328, 732),
        "profile": (332, 412, 638, 732),
        "action": (910, 168, 1220, 524),
        "portrait": (155, 76, 305, 226),
    },
    "fiora": {
        "front": (375, 225, 565, 560),
        "profile": (615, 235, 840, 555),
        "action": (880, 235, 1295, 555),
        "portrait": (140, 228, 300, 388),
    },
    "mordekaiser": {
        "front": (330, 140, 658, 615),
        "profile": (658, 155, 952, 618),
        "action": (956, 150, 1332, 622),
        "portrait": (110, 145, 275, 310),
    },
    "riven": {
        "front": (336, 200, 614, 588),
        "profile": (676, 205, 962, 588),
        "action": (966, 200, 1312, 588),
        "portrait": (95, 232, 255, 392),
    },
    "sett": {
        "front": (382, 145, 648, 615),
        "profile": (676, 145, 886, 615),
        "action": (920, 185, 1334, 612),
        "portrait": (115, 170, 285, 340),
    },
    "yone": {
        "front": (370, 265, 680, 582),
        "profile": (688, 280, 968, 582),
        "action": (972, 275, 1300, 582),
        "portrait": (130, 174, 305, 349),
    },
}


def hex_rgba(h: str, a: int = 255) -> Tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def px(img: Image.Image, x: int, y: int, color: str) -> None:
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), hex_rgba(color))


def rect(img: Image.Image, x: int, y: int, w: int, h: int, color: str) -> None:
    c = hex_rgba(color)
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if 0 <= xx < img.width and 0 <= yy < img.height:
                img.putpixel((xx, yy), c)


def ell(img: Image.Image, cx: int, cy: int, rx: int, ry: int, color: str) -> None:
    c = hex_rgba(color)
    for yy in range(cy - ry, cy + ry + 1):
        for xx in range(cx - rx, cx + rx + 1):
            if ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2 <= 1.0:
                if 0 <= xx < img.width and 0 <= yy < img.height:
                    img.putpixel((xx, yy), c)


def line_px(img: Image.Image, x0: int, y0: int, x1: int, y1: int, color: str, thickness: int = 1) -> None:
    dx = abs(x1 - x0)
    dy = abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx - dy
    while True:
        if thickness <= 1:
            px(img, x0, y0, color)
        else:
            rect(img, x0, y0, thickness, thickness, color)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 > -dy:
            err -= dy
            x0 += sx
        if e2 < dx:
            err += dx
            y0 += sy


def add_outline(img: Image.Image, outline_color: str = OUTLINE) -> Image.Image:
    src = img.copy()
    oc = hex_rgba(outline_color)
    w, h = src.size
    sp = src.load()
    dp = img.load()
    for y in range(h):
        for x in range(w):
            if sp[x, y][3] == 0:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and sp[nx, ny][3] > 0:
                        dp[x, y] = oc
                        break
    return img


def is_slate_bg(r: int, g: int, b: int, ref_rgb: Tuple[int, int, int]) -> bool:
    # Tight match to sampled studio slate background so dark navy cloth (Yasuo) and gunmetal (Mordekaiser) are preserved
    dr = abs(r - ref_rgb[0])
    dg = abs(g - ref_rgb[1])
    db = abs(b - ref_rgb[2])
    if dr <= 11 and dg <= 11 and db <= 12 and (dr + dg + db) <= 26:
        return True
    # Faint grid lines on the turnaround sheet (slightly brighter than ref_rgb, neutral slate)
    mx = max(r, g, b)
    mn = min(r, g, b)
    if (
        ref_rgb[0] + 6 <= r <= ref_rgb[0] + 38
        and ref_rgb[1] + 6 <= g <= ref_rgb[1] + 38
        and ref_rgb[2] + 6 <= b <= ref_rgb[2] + 42
        and (mx - mn) <= 18
        and b > r
    ):
        return True
    return False


def remove_studio_bg(crop_rgb: Image.Image) -> Image.Image:
    w, h = crop_rgb.size
    rgba = crop_rgb.convert("RGBA")
    pix = rgba.load()

    # Sample top-left / top-right corners to get exact studio slate color
    samples = [
        crop_rgb.getpixel((2, 2)),
        crop_rgb.getpixel((w - 3, 2)),
        crop_rgb.getpixel((2, h - 3)),
        crop_rgb.getpixel((w - 3, h - 3)),
    ]
    ref = (
        sum(s[0] for s in samples) // 4,
        sum(s[1] for s in samples) // 4,
        sum(s[2] for s in samples) // 4,
    )

    visited = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()
    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
        visited[0][x] = True
        visited[h - 1][x] = True
    for y in range(1, h - 1):
        q.append((0, y))
        q.append((w - 1, y))
        visited[y][0] = True
        visited[y][w - 1] = True

    while q:
        cx, cy = q.popleft()
        r, g, b, _ = pix[cx, cy]
        if is_slate_bg(r, g, b, ref):
            pix[cx, cy] = (0, 0, 0, 0)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Remove small disconnected noise islands (e.g., stray grid crosshairs or text fragments)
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
        min_keep = max(45, int(max_len * 0.012))
        for comp in components:
            if len(comp) < min_keep:
                for px_x, px_y in comp:
                    pix[px_x, px_y] = (0, 0, 0, 0)

    return rgba


def fit_to_hd_frame(
    rgba: Image.Image,
    frame_size: int = 256,
    target_h: int = 228,
    feet_y: int = 242,
    max_w: int = 236,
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
        ImageFilter.UnsharpMask(radius=1.0, percent=115, threshold=2)
    )
    a_clean = a_ch.point(lambda a: 0 if a < 18 else a)
    sr, sg, sb = rgb_sharp.split()
    hd_fg = Image.merge("RGBA", (sr, sg, sb, a_clean))

    ox = (frame_size - nw) // 2
    oy = feet_y - nh + 1
    frame.alpha_composite(hd_fg, (ox, oy))
    return frame


def make_idle_b(frame0: Image.Image) -> Image.Image:
    w, h = frame0.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    # Keep feet/lower legs (y >= 192) planted; shift upper body down 4px for smooth idle settle
    upper = frame0.crop((0, 0, w, 192))
    lower = frame0.crop((0, 192, w, h))
    out.alpha_composite(upper, (0, 4))
    out.alpha_composite(lower, (0, 192))
    return out


def make_walk_step(profile: Image.Image, step_dir: int) -> Image.Image:
    w, h = profile.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    upper = profile.crop((0, 4, w, 188))
    lower = profile.crop((0, 188, w, h))
    out.alpha_composite(upper, (0, 0))
    out.alpha_composite(lower, (step_dir * 6, 188))
    return out


def build_sheet_portrait(sheet_rgb: Image.Image, crop_box: Tuple[int, int, int, int], accent: str) -> Image.Image:
    size = 256
    bust = sheet_rgb.crop(crop_box)
    cleaned = remove_studio_bg(bust)
    canvas = Image.new("RGBA", (size, size), hex_rgba(SLATE_BG))

    # Smooth vertical studio gradient backdrop
    cp_bg = canvas.load()
    top_rgb = (40, 49, 69)
    bot_rgb = (20, 25, 35)
    acc_rgb = hex_rgba(accent)[:3]
    for yy in range(size):
        t = yy / (size - 1)
        br = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        bg = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        bb = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        for xx in range(size):
            # Subtle radial accent glow behind bust
            dx = (xx - size * 0.5) / (size * 0.45)
            dy = (yy - size * 0.45) / (size * 0.45)
            glow = max(0.0, 1.0 - (dx * dx + dy * dy)) * 0.22
            cr = min(255, int(br + (acc_rgb[0] - br) * glow))
            cg = min(255, int(bg + (acc_rgb[1] - bg) * glow))
            cb = min(255, int(bb + (acc_rgb[2] - bb) * glow))
            cp_bg[xx, yy] = (cr, cg, cb, 255)

    bbox = cleaned.getbbox()
    if bbox:
        fg = cleaned.crop(bbox)
        scale = min(224 / max(1, fg.width), 232 / max(1, fg.height))
        nw = max(1, int(round(fg.width * scale)))
        nh = max(1, int(round(fg.height * scale)))
        fg_hd = fg.resize((nw, nh), Image.Resampling.LANCZOS)
        r_ch, g_ch, b_ch, a_ch = fg_hd.split()
        rgb_sharp = Image.merge("RGB", (r_ch, g_ch, b_ch)).filter(
            ImageFilter.UnsharpMask(radius=1.0, percent=115, threshold=2)
        )
        a_clean = a_ch.point(lambda a: 0 if a < 18 else a)
        sr, sg, sb = rgb_sharp.split()
        fg_final = Image.merge("RGBA", (sr, sg, sb, a_clean))
        ox = (size - nw) // 2
        oy = size - 8 - nh
        canvas.alpha_composite(fg_final, (ox, oy))

    # Crisp 4px dark outer frame + 2px champion accent inner border
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, 0, size - 1, size - 1], outline=hex_rgba("#0b0e14"), width=4)
    draw.rectangle([4, 4, size - 5, size - 5], outline=hex_rgba(accent), width=2)
    for cx, cy in ((5, 5), (size - 9, 5), (5, size - 9), (size - 9, size - 9)):
        draw.rectangle([cx, cy, cx + 3, cy + 3], fill=hex_rgba("#f8fafc"))
    return canvas


def extract_sheet_champion(champ_id: str, accent: str) -> Tuple[Image.Image, Image.Image]:
    sheet_path = OUT_DIR / f"{champ_id}-2d-sheet.png"
    sheet_rgb = Image.open(sheet_path).convert("RGB")
    crops = SHEET_CROPS[champ_id]

    front_clean = remove_studio_bg(sheet_rgb.crop(crops["front"]))
    profile_clean = remove_studio_bg(sheet_rgb.crop(crops["profile"]))
    action_clean = remove_studio_bg(sheet_rgb.crop(crops["action"]))

    f0 = fit_to_hd_frame(front_clean, frame_size=256, target_h=224, feet_y=242)
    f1 = make_idle_b(f0)
    f3 = fit_to_hd_frame(profile_clean, frame_size=256, target_h=224, feet_y=242)
    f2 = make_walk_step(f3, -1)
    f4 = make_walk_step(f3, 1)
    f5 = fit_to_hd_frame(action_clean, frame_size=256, target_h=228, feet_y=242, max_w=244)

    strip = Image.new("RGBA", (256 * 6, 256), (0, 0, 0, 0))
    for i, frm in enumerate((f0, f1, f2, f3, f4, f5)):
        strip.paste(frm, (i * 256, 0))

    portrait = build_sheet_portrait(sheet_rgb, crops["portrait"], accent)
    return portrait, strip


# ---------------------------------------------------------------------------
# Procedural 32-bit pixel art for the 5 new melee champions:
# Mordekaiser, Riven, Sett, Yone, Fiora
# ---------------------------------------------------------------------------

def draw_proc_mordekaiser_frame(pose: str) -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    bob = 1 if pose == "idle_b" else (-1 if pose in ("walk_l", "walk_r") else 0)
    is_profile = pose in ("walk_l", "walk_r", "walk_n")
    is_attack = pose == "attack"
    stride = -1 if pose == "walk_l" else (1 if pose == "walk_r" else 0)

    # Legs (heavy iron greaves)
    if is_profile:
        rect(im, 21 + stride, 33, 5, 11, "#334155")
        rect(im, 22 + stride, 34, 2, 9, "#64748b")
        rect(im, 20 + stride, 43, 7, 3, "#1e293b")
        rect(im, 22 - stride, 34, 4, 9, "#1e293b")
        rect(im, 21 - stride, 43, 6, 3, "#0f172a")
    else:
        rect(im, 17, 33, 5, 11, "#334155")
        rect(im, 18, 34, 2, 8, "#64748b")
        rect(im, 16, 43, 6, 3, "#1e293b")
        rect(im, 26, 33, 5, 11, "#334155")
        rect(im, 27, 34, 2, 8, "#64748b")
        rect(im, 26, 43, 6, 3, "#1e293b")

    # Tattered spectral waistcloth
    rect(im, 21, 30 + bob, 6, 7, "#0f766e")
    rect(im, 22, 31 + bob, 4, 5, "#10b981")

    # Massive iron torso + spectral core
    rect(im, 16, 18 + bob, 16, 13, "#334155")
    rect(im, 18, 19 + bob, 12, 10, "#475569")
    rect(im, 22, 21 + bob, 4, 4, "#10b981")
    rect(im, 23, 22 + bob, 2, 2, "#6ee7b7")
    rect(im, 17, 29 + bob, 14, 2, "#1e293b")

    # Spiked Pauldrons
    if is_profile:
        rect(im, 18, 16 + bob, 11, 7, "#475569")
        rect(im, 20, 17 + bob, 7, 3, "#94a3b8")
        px(im, 20, 14 + bob, "#94a3b8")
        px(im, 26, 14 + bob, "#94a3b8")
    else:
        rect(im, 11, 16 + bob, 8, 7, "#475569")
        rect(im, 12, 17 + bob, 5, 3, "#94a3b8")
        px(im, 13, 14 + bob, "#cbd5e1")
        px(im, 16, 15 + bob, "#cbd5e1")
        rect(im, 29, 16 + bob, 8, 7, "#475569")
        rect(im, 31, 17 + bob, 5, 3, "#94a3b8")
        px(im, 34, 14 + bob, "#cbd5e1")
        px(im, 31, 15 + bob, "#cbd5e1")

    # Horned Revenant Helm
    rect(im, 20, 9 + bob, 8, 9, "#334155")
    rect(im, 21, 10 + bob, 6, 7, "#475569")
    # Horns
    line_px(im, 19, 11 + bob, 16, 5 + bob, "#64748b", 2)
    line_px(im, 28, 11 + bob, 31, 5 + bob, "#64748b", 2)
    # Glowing emerald eye slit
    rect(im, 21 if not is_profile else 23, 13 + bob, 5 if not is_profile else 4, 2, "#10b981")
    px(im, 22 if not is_profile else 25, 13 + bob, "#a7f3d0")

    # Nightfall Heavy Iron Mace + Attack VFX
    if is_attack:
        # Raised overhead smash -> slamming forward right
        line_px(im, 28, 19, 39, 32, "#64748b", 2)
        rect(im, 35, 29, 9, 9, "#334155")
        rect(im, 37, 31, 5, 5, "#10b981")
        px(im, 34, 33, "#cbd5e1")
        px(im, 44, 33, "#cbd5e1")
        px(im, 39, 28, "#cbd5e1")
        # Spectral teal slam shockwave
        line_px(im, 32, 43, 45, 43, "#10b981", 2)
        line_px(im, 34, 40, 44, 40, "#6ee7b7", 1)
    elif is_profile:
        line_px(im, 24, 24 + bob, 34, 36 + bob, "#475569", 2)
        rect(im, 31, 33 + bob, 7, 7, "#334155")
        rect(im, 33, 35 + bob, 3, 3, "#10b981")
    else:
        # Held vertically in right hand
        line_px(im, 12, 12 + bob, 12, 39 + bob, "#475569", 2)
        rect(im, 8, 8 + bob, 8, 8, "#334155")
        rect(im, 10, 10 + bob, 4, 4, "#10b981")
        px(im, 7, 11 + bob, "#cbd5e1")
        px(im, 16, 11 + bob, "#cbd5e1")

    return add_outline(im)


def draw_proc_riven_frame(pose: str) -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    bob = 1 if pose == "idle_b" else (-1 if pose in ("walk_l", "walk_r") else 0)
    is_profile = pose in ("walk_l", "walk_r", "walk_n")
    is_attack = pose == "attack"
    stride = -1 if pose == "walk_l" else (1 if pose == "walk_r" else 0)

    # Boots & Legs
    if is_profile:
        rect(im, 22 + stride, 33, 4, 10, "#44403c")
        rect(im, 21 + stride, 42, 6, 4, "#292524")
        rect(im, 21 - stride, 34, 3, 9, "#292524")
        rect(im, 20 - stride, 43, 5, 3, "#1c1917")
    else:
        rect(im, 19, 33, 4, 10, "#57534e")
        rect(im, 18, 42, 5, 4, "#292524")
        rect(im, 25, 33, 4, 10, "#57534e")
        rect(im, 25, 42, 5, 4, "#292524")

    # Tunic & crimson waist sash
    rect(im, 19, 20 + bob, 10, 13, "#44403c")
    rect(im, 20, 21 + bob, 8, 6, "#57534e")
    rect(im, 19, 28 + bob, 10, 3, "#991b1b")
    rect(im, 22, 31 + bob, 4, 5, "#7f1d1d")

    # Single heavy white-bronze pauldron (left shoulder)
    rect(im, 27 if not is_profile else 19, 17 + bob, 7, 6, "#e7e5e4")
    rect(im, 28 if not is_profile else 20, 18 + bob, 5, 2, "#d97706")

    # Head & choppy silver-white hair
    rect(im, 20, 10 + bob, 8, 9, "#fde68a")
    rect(im, 20, 10 + bob, 8, 8, "#f3c6a5")
    rect(im, 18, 7 + bob, 12, 5, "#e2e8f0")
    rect(im, 17, 10 + bob, 3, 5, "#cbd5e1")
    rect(im, 28, 10 + bob, 3, 4, "#cbd5e1")
    px(im, 22 if not is_profile else 25, 14 + bob, "#991b1b")
    if not is_profile:
        px(im, 25, 14 + bob, "#991b1b")

    # Runic Greatsword (emerald runes)
    if is_attack:
        line_px(im, 28, 22, 41, 14, "#94a3b8", 2)
        line_px(im, 31, 20, 40, 15, "#34d399", 1)
        # Emerald wind-slash crescent arc
        line_px(im, 32, 9, 43, 18, "#10b981", 2)
        line_px(im, 43, 18, 35, 31, "#34d399", 2)
        line_px(im, 34, 11, 41, 18, "#a7f3d0", 1)
    elif is_profile:
        line_px(im, 23, 25 + bob, 36, 17 + bob, "#94a3b8", 2)
        line_px(im, 26, 23 + bob, 34, 18 + bob, "#34d399", 1)
    else:
        line_px(im, 14, 24 + bob, 10, 9 + bob, "#94a3b8", 3)
        line_px(im, 13, 22 + bob, 11, 11 + bob, "#34d399", 1)
        rect(im, 13, 24 + bob, 3, 3, "#d97706")

    return add_outline(im)


def draw_proc_sett_frame(pose: str) -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    bob = 1 if pose == "idle_b" else (-1 if pose in ("walk_l", "walk_r") else 0)
    is_profile = pose in ("walk_l", "walk_r", "walk_n")
    is_attack = pose == "attack"
    stride = -1 if pose == "walk_l" else (1 if pose == "walk_r" else 0)

    # Legs (wide brawler pants)
    if is_profile:
        rect(im, 21 + stride, 32, 6, 11, "#1e293b")
        rect(im, 20 + stride, 42, 7, 4, "#78350f")
        rect(im, 21 - stride, 33, 5, 10, "#0f172a")
        rect(im, 21 - stride, 43, 6, 3, "#451a03")
    else:
        rect(im, 17, 32, 6, 11, "#1e293b")
        rect(im, 16, 42, 7, 4, "#78350f")
        rect(im, 25, 32, 6, 11, "#1e293b")
        rect(im, 25, 42, 7, 4, "#78350f")

    # Muscular bare chest + fur-trimmed crimson coat
    rect(im, 16, 18 + bob, 16, 14, "#7f1d1d")
    rect(im, 20, 19 + bob, 8, 11, "#e5b08a")
    rect(im, 19, 30 + bob, 10, 2, "#f59e0b")
    # White fur collar
    rect(im, 15, 16 + bob, 18, 4, "#f8fafc")
    rect(im, 16, 17 + bob, 16, 2, "#cbd5e1")

    # Head + spiky auburn hair + vastayan ears
    rect(im, 20, 10 + bob, 8, 8, "#f3c6a5")
    rect(im, 19, 7 + bob, 10, 4, "#b91c1c")
    px(im, 19, 5 + bob, "#ef4444")
    px(im, 28, 5 + bob, "#ef4444")
    px(im, 23, 6 + bob, "#ef4444")
    px(im, 22 if not is_profile else 25, 13 + bob, "#d97706")
    if not is_profile:
        px(im, 25, 13 + bob, "#d97706")

    # Heavy Gold Brass Knuckles + Haymaker Punch
    if is_attack:
        rect(im, 27, 20, 11, 5, "#e5b08a")
        rect(im, 35, 18, 6, 7, "#f59e0b")
        rect(im, 36, 19, 4, 5, "#fde047")
        # Golden Haymaker impact burst
        line_px(im, 42, 16, 46, 12, "#fde047", 2)
        line_px(im, 42, 21, 47, 21, "#f59e0b", 2)
        line_px(im, 42, 26, 46, 30, "#fde047", 2)
    elif is_profile:
        rect(im, 24, 23 + bob, 6, 5, "#e5b08a")
        rect(im, 27, 24 + bob, 5, 5, "#f59e0b")
    else:
        rect(im, 12, 23 + bob, 5, 6, "#f59e0b")
        rect(im, 13, 24 + bob, 3, 4, "#fde047")
        rect(im, 31, 23 + bob, 5, 6, "#f59e0b")
        rect(im, 32, 24 + bob, 3, 4, "#fde047")

    return add_outline(im)


def draw_proc_yone_frame(pose: str) -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    bob = 1 if pose == "idle_b" else (-1 if pose in ("walk_l", "walk_r") else 0)
    is_profile = pose in ("walk_l", "walk_r", "walk_n")
    is_attack = pose == "attack"
    stride = -1 if pose == "walk_l" else (1 if pose == "walk_r" else 0)

    # Dark Ionian Hakama & Sandals
    if is_profile:
        rect(im, 21 + stride, 32, 5, 11, "#1e293b")
        rect(im, 20 + stride, 43, 6, 3, "#78350f")
        rect(im, 22 - stride, 33, 4, 10, "#0f172a")
        rect(im, 21 - stride, 43, 5, 3, "#451a03")
    else:
        rect(im, 18, 32, 5, 11, "#1e293b")
        rect(im, 17, 43, 6, 3, "#78350f")
        rect(im, 25, 32, 5, 11, "#1e293b")
        rect(im, 25, 43, 6, 3, "#78350f")

    # Wrapped chest + dark crimson/slate haori
    rect(im, 18, 19 + bob, 12, 13, "#334155")
    rect(im, 20, 20 + bob, 8, 9, "#e2e8f0")
    line_px(im, 19, 20 + bob, 28, 28 + bob, "#991b1b", 2)
    rect(im, 18, 29 + bob, 12, 3, "#991b1b")

    # Head, dark hair & Half-Demon Azakana Mask
    rect(im, 20, 10 + bob, 8, 9, "#f3c6a5")
    rect(im, 18, 8 + bob, 11, 5, "#1e293b")
    # Long ponytail trailing left
    line_px(im, 18, 11 + bob, 13, 21 + bob, "#1e293b", 3)
    # Red-and-white Azakana mask on upper/left face
    rect(im, 20, 10 + bob, 5, 5, "#dc2626")
    rect(im, 21, 11 + bob, 2, 2, "#f8fafc")
    px(im, 26, 14 + bob, "#ef4444")

    # Twin Blades: Steel Katana + Glowing Crimson Azakana Blade
    if is_attack:
        line_px(im, 28, 22, 44, 14, "#e2e8f0", 2)
        line_px(im, 26, 26, 44, 34, "#ef4444", 2)
        # Twin cross-slash arc
        line_px(im, 35, 10, 45, 24, "#cbd5e1", 1)
        line_px(im, 35, 36, 45, 22, "#f87171", 2)
    elif is_profile:
        line_px(im, 24, 24 + bob, 37, 17 + bob, "#cbd5e1", 1)
        line_px(im, 24, 26 + bob, 36, 33 + bob, "#ef4444", 2)
    else:
        line_px(im, 16, 25 + bob, 6, 15 + bob, "#e2e8f0", 2)
        line_px(im, 32, 25 + bob, 41, 15 + bob, "#ef4444", 2)
        line_px(im, 33, 24 + bob, 40, 17 + bob, "#fca5a5", 1)

    return add_outline(im)


def draw_proc_fiora_frame(pose: str) -> Image.Image:
    im = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    bob = 1 if pose == "idle_b" else (-1 if pose in ("walk_l", "walk_r") else 0)
    is_profile = pose in ("walk_l", "walk_r", "walk_n")
    is_attack = pose == "attack"
    stride = -1 if pose == "walk_l" else (1 if pose == "walk_r" else 0)

    # Duelist Boots & Legs
    if is_profile:
        rect(im, 22 + stride, 33, 4, 10, "#1e293b")
        rect(im, 21 + stride, 42, 6, 4, "#0f172a")
        rect(im, 21 - stride, 34, 3, 9, "#0f172a")
        rect(im, 20 - stride, 43, 5, 3, "#090d16")
    else:
        rect(im, 19, 33, 4, 10, "#1e293b")
        rect(im, 18, 42, 5, 4, "#0f172a")
        rect(im, 25, 33, 4, 10, "#1e293b")
        rect(im, 25, 42, 5, 4, "#0f172a")

    # Royal shoulder cape (parented to torso bob)
    if not is_profile:
        rect(im, 14, 19 + bob, 5, 16, "#1e3a8a")
        rect(im, 15, 20 + bob, 2, 13, "#3b82f6")
    else:
        rect(im, 15, 19 + bob, 6, 15, "#1e3a8a")

    # Crisp White/Navy/Gold Demacian Duelist Coat
    rect(im, 19, 19 + bob, 10, 14, "#f8fafc")
    rect(im, 21, 20 + bob, 6, 11, "#1e3a8a")
    rect(im, 19, 28 + bob, 10, 2, "#f59e0b")
    rect(im, 22, 18 + bob, 4, 2, "#f59e0b")

    # Head + sleek dark hair with iconic crimson streak
    rect(im, 20, 10 + bob, 8, 9, "#fde2d0")
    rect(im, 19, 7 + bob, 10, 5, "#1e293b")
    rect(im, 18, 10 + bob, 2, 7, "#1e293b")
    # Crimson hair streak
    rect(im, 26, 8 + bob, 3, 5, "#ec4899")
    px(im, 22 if not is_profile else 25, 14 + bob, "#2563eb")
    if not is_profile:
        px(im, 25, 14 + bob, "#2563eb")

    # Rapier with Gold Basket Hilt
    if is_attack:
        # Lunging rapier thrust + magenta vital sparkle
        rect(im, 27, 22, 4, 3, "#f59e0b")
        line_px(im, 31, 23, 45, 23, "#f8fafc", 1)
        # Magenta Vital burst
        px(im, 45, 20, "#ec4899")
        px(im, 45, 26, "#ec4899")
        px(im, 42, 23, "#f472b6")
        px(im, 46, 23, "#fbcfe8")
    elif is_profile:
        rect(im, 24, 24 + bob, 3, 3, "#f59e0b")
        line_px(im, 27, 25 + bob, 41, 21 + bob, "#e2e8f0", 1)
    else:
        rect(im, 30, 23 + bob, 3, 3, "#f59e0b")
        line_px(im, 32, 24 + bob, 41, 13 + bob, "#e2e8f0", 1)

    return add_outline(im)


PROC_DRAWERS = {
    "mordekaiser": draw_proc_mordekaiser_frame,
    "riven": draw_proc_riven_frame,
    "sett": draw_proc_sett_frame,
    "yone": draw_proc_yone_frame,
    "fiora": draw_proc_fiora_frame,
}


def draw_proc_portrait_64(champ_id: str, accent: str) -> Image.Image:
    p = Image.new("RGBA", (64, 64), hex_rgba(SLATE_BG))
    fg = Image.new("RGBA", (64, 64), (0, 0, 0, 0))

    if champ_id == "mordekaiser":
        # Massive spiked iron pauldrons + chestplate
        ell(fg, 32, 58, 26, 16, "#334155")
        ell(fg, 12, 48, 10, 10, "#475569")
        ell(fg, 52, 48, 10, 10, "#475569")
        rect(fg, 11, 44, 6, 4, "#94a3b8")
        rect(fg, 47, 44, 6, 4, "#94a3b8")
        line_px(fg, 10, 42, 6, 35, "#cbd5e1", 2)
        line_px(fg, 54, 42, 58, 35, "#cbd5e1", 2)
        # Spectral core
        rect(fg, 28, 49, 8, 8, "#0f766e")
        rect(fg, 30, 51, 4, 4, "#34d399")
        # Horned Revenant Helm
        rect(fg, 21, 17, 22, 24, "#334155")
        rect(fg, 23, 19, 18, 20, "#475569")
        rect(fg, 29, 19, 6, 20, "#64748b")
        line_px(fg, 21, 22, 11, 7, "#64748b", 4)
        line_px(fg, 43, 22, 53, 7, "#64748b", 4)
        line_px(fg, 19, 20, 12, 8, "#94a3b8", 2)
        line_px(fg, 45, 20, 52, 8, "#94a3b8", 2)
        # Glowing emerald eyes
        rect(fg, 24, 27, 6, 3, "#10b981")
        rect(fg, 34, 27, 6, 3, "#10b981")
        rect(fg, 25, 28, 3, 1, "#a7f3d0")
        rect(fg, 36, 28, 3, 1, "#a7f3d0")
        # Nightfall mace head behind left shoulder
        rect(fg, 4, 14, 12, 14, "#334155")
        rect(fg, 7, 17, 6, 8, "#10b981")
    elif champ_id == "riven":
        # Tunic + heavy white-bronze pauldron
        ell(fg, 32, 58, 22, 15, "#44403c")
        rect(fg, 25, 44, 14, 16, "#57534e")
        ell(fg, 48, 48, 10, 8, "#e7e5e4")
        rect(fg, 43, 44, 10, 4, "#d97706")
        # Neck & Head
        rect(fg, 28, 38, 8, 8, "#d9a07e")
        ell(fg, 32, 27, 12, 13, "#f3c6a5")
        rect(fg, 23, 24, 5, 2, "#57534e")
        rect(fg, 36, 24, 5, 2, "#57534e")
        rect(fg, 24, 27, 3, 3, "#991b1b")
        rect(fg, 37, 27, 3, 3, "#991b1b")
        rect(fg, 29, 34, 6, 2, "#b57b5b")
        # Choppy silver-white hair
        ell(fg, 32, 15, 14, 7, "#e2e8f0")
        rect(fg, 18, 16, 6, 16, "#cbd5e1")
        rect(fg, 40, 16, 6, 14, "#cbd5e1")
        rect(fg, 24, 11, 16, 5, "#f8fafc")
        # Runic blade behind shoulder
        line_px(fg, 12, 46, 8, 10, "#94a3b8", 5)
        line_px(fg, 12, 42, 9, 14, "#34d399", 2)
    elif champ_id == "sett":
        # Fur-trimmed crimson coat + muscular chest
        ell(fg, 32, 58, 25, 16, "#7f1d1d")
        rect(fg, 23, 42, 18, 20, "#e5b08a")
        rect(fg, 30, 44, 4, 14, "#c68963")
        # Fluffy white fur collar
        ell(fg, 18, 44, 9, 6, "#f8fafc")
        ell(fg, 46, 44, 9, 6, "#f8fafc")
        rect(fg, 14, 42, 36, 5, "#e2e8f0")
        # Head + spiky auburn hair + vastayan ears
        rect(fg, 27, 36, 10, 7, "#d19670")
        ell(fg, 32, 26, 12, 12, "#f3c6a5")
        rect(fg, 23, 23, 5, 2, "#7f1d1d")
        rect(fg, 36, 23, 5, 2, "#7f1d1d")
        rect(fg, 24, 26, 3, 3, "#d97706")
        rect(fg, 37, 26, 3, 3, "#d97706")
        rect(fg, 29, 32, 6, 2, "#b57b5b")
        # Hair & ears
        ell(fg, 32, 15, 13, 6, "#b91c1c")
        line_px(fg, 21, 16, 17, 7, "#ef4444", 3)
        line_px(fg, 43, 16, 47, 7, "#ef4444", 3)
        line_px(fg, 32, 12, 32, 6, "#ef4444", 3)
    elif champ_id == "yone":
        # Dark haori + wrapped chest
        ell(fg, 32, 58, 23, 16, "#334155")
        rect(fg, 24, 43, 16, 18, "#e2e8f0")
        line_px(fg, 20, 44, 44, 58, "#991b1b", 4)
        # Head + dark hair + Azakana half-mask
        rect(fg, 28, 37, 8, 7, "#d19670")
        ell(fg, 32, 26, 11, 12, "#f3c6a5")
        rect(fg, 19, 10, 26, 10, "#1e293b")
        rect(fg, 17, 16, 5, 24, "#0f172a")
        # Half-demon crimson & white mask on left side
        rect(fg, 21, 18, 11, 13, "#dc2626")
        rect(fg, 23, 21, 5, 4, "#f8fafc")
        px(fg, 25, 23, "#10131a")
        # Right eye glowing crimson
        rect(fg, 36, 25, 4, 2, "#ef4444")
        # Dual blades behind shoulders
        line_px(fg, 11, 48, 6, 12, "#e2e8f0", 3)
        line_px(fg, 53, 48, 58, 12, "#ef4444", 3)
    else:  # fiora
        # Demacian white/navy/gold duelist coat + royal cape
        ell(fg, 16, 54, 12, 14, "#1e3a8a")
        ell(fg, 32, 58, 22, 15, "#f8fafc")
        rect(fg, 25, 42, 14, 18, "#1e3a8a")
        rect(fg, 27, 41, 10, 3, "#f59e0b")
        # Head + sleek dark hair with crimson streak
        rect(fg, 29, 36, 6, 7, "#e5b89e")
        ell(fg, 32, 25, 11, 12, "#fde2d0")
        rect(fg, 24, 22, 4, 2, "#1e293b")
        rect(fg, 36, 22, 4, 2, "#1e293b")
        rect(fg, 25, 25, 3, 3, "#2563eb")
        rect(fg, 36, 25, 3, 3, "#2563eb")
        rect(fg, 30, 32, 4, 1, "#be185d")
        # Sleek hair + crimson streak
        ell(fg, 32, 14, 13, 6, "#1e293b")
        rect(fg, 19, 16, 4, 18, "#1e293b")
        rect(fg, 41, 16, 4, 15, "#1e293b")
        line_px(fg, 36, 11, 43, 21, "#ec4899", 4)
        # Rapier hilt & blade
        line_px(fg, 50, 52, 58, 16, "#e2e8f0", 2)
        rect(fg, 48, 49, 6, 5, "#f59e0b")

    add_outline(fg, OUTLINE)
    portrait = Image.new("RGBA", (64, 64), hex_rgba(SLATE_BG))
    portrait.alpha_composite(fg)
    draw = ImageDraw.Draw(portrait)
    draw.rectangle([0, 0, 63, 63], outline=hex_rgba("#0d1016"), width=2)
    draw.rectangle([2, 2, 61, 61], outline=hex_rgba(accent), width=1)
    return portrait


def build_procedural_champion(champ_id: str, accent: str) -> Tuple[Image.Image, Image.Image]:
    drawer = PROC_DRAWERS[champ_id]
    poses = ["idle_a", "idle_b", "walk_l", "walk_n", "walk_r", "attack"]
    frames = [drawer(p) for p in poses]

    strip = Image.new("RGBA", (288, 48), (0, 0, 0, 0))
    for i, frm in enumerate(frames):
        strip.paste(frm, (i * 48, 0))

    portrait = draw_proc_portrait_64(champ_id, accent)
    return portrait, strip


def build_qa_sheet(results: List[Tuple[dict, Image.Image, Image.Image]]) -> Image.Image:
    # 10 rows: portrait (128x128) + 6 sprite frames at 2x (576x96)
    row_h = 112
    w = 820
    h = 40 + len(results) * row_h
    qa = Image.new("RGB", (w, h), (20, 22, 28))
    draw = ImageDraw.Draw(qa)
    draw.text((16, 12), "LOL 32-BIT MELEE CHAMPIONS QA (64x64 Portraits + 6x48x48 Sprite Strips @ 2x)", fill=(235, 238, 245))

    for idx, (meta, portrait, strip) in enumerate(results):
        y = 36 + idx * row_h
        # Label
        draw.text((14, y + 6), f"{idx+1}. {meta['name']}", fill=(245, 245, 245))
        draw.text((14, y + 22), f"{meta['region']}", fill=(160, 165, 175))
        draw.text((14, y + 36), f"{meta['weapon']}", fill=hex_rgba(meta["accent"])[:3])
        draw.text((14, y + 52), f"[{meta['source']}]", fill=(120, 130, 145))

        # Portrait @ 1.5x (96x96)
        p_big = portrait.resize((96, 96), Image.Resampling.LANCZOS)
        qa.paste(p_big.convert("RGB"), (130, y + 4))

        # Checkerboard strip background for sprite strip (576x96)
        sx, sy = 238, y + 4
        for cy in range(0, 96, 8):
            for cx in range(0, 576, 8):
                col = (44, 48, 58) if ((cx // 8 + cy // 8) % 2 == 0) else (34, 38, 46)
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

    results: List[Tuple[dict, Image.Image, Image.Image]] = []
    manifest_champions = []

    for champ in CHAMPIONS:
        cid = champ["id"]
        sheet_file = OUT_DIR / f"{cid}-2d-sheet.png"
        if sheet_file.exists():
            portrait, strip = extract_sheet_champion(cid, champ["accent"])
            champ["source"] = "sheet"
        else:
            portrait, strip = build_procedural_champion(cid, champ["accent"])
            champ["source"] = "procedural"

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
                "frameSize": [256, 256],
                "clips": {
                    "idle": [0, 1],
                    "walk": [2, 3, 4, 3],
                    "work": [0, 1, 5, 5],
                },
            }
        )
        print(f"Built {cid}: portrait={portrait.size} strip={strip.size} ({champ['source']})")

    manifest = {
        "pack": "lol-champions",
        "version": 2,
        "hd": True,
        "meleeOnly": True,
        "champions": manifest_champions,
    }
    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    qa = build_qa_sheet(results)
    qa_path = OUT_DIR / "_preview_qa.png"
    qa.save(qa_path, "PNG")

    # Mirror to apps/office-hq-ui/public/assets/lol-champions/
    (PUBLIC_DIR / "portraits").mkdir(parents=True, exist_ok=True)
    (PUBLIC_DIR / "sprites").mkdir(parents=True, exist_ok=True)
    for f in PORTRAIT_DIR.glob("*.png"):
        shutil.copy2(f, PUBLIC_DIR / "portraits" / f.name)
    for f in SPRITE_DIR.glob("*.png"):
        shutil.copy2(f, PUBLIC_DIR / "sprites" / f.name)
    shutil.copy2(manifest_path, PUBLIC_DIR / "manifest.json")
    print(f"Mirrored {len(manifest_champions)} champions to {PUBLIC_DIR}")


if __name__ == "__main__":
    main()

"""
Process raw Warcraft III Hero portraits and 2x2 chroma-keyed sprite sheets
into feet-aligned 1024x256 transparent RGBA sprite strips + manifest.json.
"""
from __future__ import annotations

import base64
import io
import json
import os
import shutil
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw

ARTIFACT_DIR = Path(
    r"C:\Users\thatnguyen\.gemini\antigravity-cli\brain\9bacc0fd-dd0b-499a-98ff-9cec7d62652a"
)
OUT_DIR = Path(r"C:\VirtualHelpers\assets\wc3-heroes")
RAW_PORTRAITS_DIR = OUT_DIR / "raw" / "portraits"
RAW_SPRITES_DIR = OUT_DIR / "raw" / "sprites"
PORTRAITS_DIR = OUT_DIR / "portraits"
SPRITES_DIR = OUT_DIR / "sprites"
PIXEL_PORTRAITS_DIR = OUT_DIR / "pixel" / "portraits"
PIXEL_SPRITES_DIR = OUT_DIR / "pixel" / "sprites"

HEROES = [
    {
        "id": "claude",
        "slug": "claude-paladin",
        "name": "Claude",
        "title": "Paladin Prince",
        "archetype": "Arthas-inspired",
        "portrait_src": "claude_paladin_1797397707563.jpg",
        "sprite_src": "claude_paladin_grid_1797397779159.jpg",
        "chroma": "green",
    },
    {
        "id": "sage",
        "slug": "sage-archmage",
        "name": "Sage",
        "title": "Arcane Archmage",
        "archetype": "Jaina-inspired",
        "portrait_src": "sage_archmage_1797397706799.jpg",
        "sprite_src": "sage_archmage_grid_v2_1797397752256.jpg",
        "chroma": "green",
    },
    {
        "id": "aria",
        "slug": "aria-ranger",
        "name": "Aria",
        "title": "High Ranger",
        "archetype": "Sylvanas-inspired",
        "portrait_src": "aria_ranger_1797397707553.jpg",
        "sprite_src": "aria_ranger_grid_v2_1797397780870.jpg",
        "chroma": "green",
    },
    {
        "id": "kai",
        "slug": "kai-farseer",
        "name": "Kai",
        "title": "Storm Shaman",
        "archetype": "Thrall-inspired",
        "portrait_src": "kai_farseer_1797397709907.jpg",
        "sprite_src": "kai_farseer_grid_1797397737205.jpg",
        "chroma": "magenta",
    },
    {
        "id": "mina",
        "slug": "mina-priestess",
        "name": "Mina",
        "title": "Moon Priestess",
        "archetype": "Tyrande-inspired",
        "portrait_src": "mina_priestess_1797397710607.jpg",
        "sprite_src": "mina_priestess_grid_1797397732868.jpg",
        "chroma": "green",
    },
    {
        "id": "leo",
        "slug": "leo-tinker",
        "name": "Leo",
        "title": "Clockwork Tinker",
        "archetype": "Gazlowe-inspired",
        "portrait_src": "leo_tinker_1797397711374.jpg",
        "sprite_src": None,  # Procedural fallback when image quota is exhausted
        "chroma": "green",
    },
]


def ensure_dirs() -> None:
    for d in (
        RAW_PORTRAITS_DIR,
        RAW_SPRITES_DIR,
        PORTRAITS_DIR,
        SPRITES_DIR,
        PIXEL_PORTRAITS_DIR,
        PIXEL_SPRITES_DIR,
    ):
        d.mkdir(parents=True, exist_ok=True)


def pixelize_portrait(src_rgba: Image.Image, size: int = 64) -> Image.Image:
    small = src_rgba.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    quant = small.quantize(colors=40, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    return quant.convert("RGBA")


def pixelize_sprite_strip(strip_rgba: Image.Image, frame_size: int = 64) -> Image.Image:
    out_strip = Image.new("RGBA", (frame_size * 4, frame_size), (0, 0, 0, 0))
    src_frame_w = strip_rgba.width // 4
    src_frame_h = strip_rgba.height

    for i in range(4):
        frame = strip_rgba.crop((i * src_frame_w, 0, (i + 1) * src_frame_w, src_frame_h))
        # Downsample cleanly with 1px inner margin for crisp outline
        small = frame.resize((frame_size - 2, frame_size - 2), Image.Resampling.BILINEAR)
        px = small.load()
        rgb = Image.new("RGB", (frame_size - 2, frame_size - 2), (0, 0, 0))
        rgb_px = rgb.load()
        mask = [[False] * (frame_size - 2) for _ in range(frame_size - 2)]
        for y in range(frame_size - 2):
            for x in range(frame_size - 2):
                r, g, b, a = px[x, y]
                if a >= 110:
                    mask[y][x] = True
                    rgb_px[x, y] = (r, g, b)

        q_rgb = rgb.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        q_px = q_rgb.load()

        canvas = Image.new("RGBA", (frame_size, frame_size), (0, 0, 0, 0))
        c_px = canvas.load()
        # 1px dark obsidian pixel outline around opaque pixels
        for y in range(frame_size - 2):
            for x in range(frame_size - 2):
                if mask[y][x]:
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = y + dy, x + dx
                        if ny < 0 or nx < 0 or ny >= frame_size - 2 or nx >= frame_size - 2 or not mask[ny][nx]:
                            c_px[nx + 1, ny + 1] = (18, 16, 24, 255)
        for y in range(frame_size - 2):
            for x in range(frame_size - 2):
                if mask[y][x]:
                    r, g, b = q_px[x, y]
                    c_px[x + 1, y + 1] = (r, g, b, 255)

        out_strip.paste(canvas, (i * frame_size, 0), canvas)
    return out_strip


def is_bg_pixel(r: int, g: int, b: int, chroma: str) -> bool:
    if chroma == "magenta":
        # Magenta dominance: high R and B, low G
        return (r > 135 and b > 135 and (r - g) > 55 and (b - g) > 55)
    # Green dominance: high G relative to max(R, B)
    return g > 125 and (g - max(r, b)) > 36


def chroma_key_quadrant(img: Image.Image, chroma: str) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Edge-connected flood fill so internal highlights aren't punched out
    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))

    while q:
        cx, cy = q.popleft()
        if cx < 0 or cy < 0 or cx >= w or cy >= h or visited[cy][cx]:
            continue
        visited[cy][cx] = True
        r, g, b, _a = px[cx, cy]
        if is_bg_pixel(r, g, b, chroma):
            px[cx, cy] = (0, 0, 0, 0)
            q.append((cx + 1, cy))
            q.append((cx - 1, cy))
            q.append((cx, cy + 1))
            q.append((cx, cy - 1))

    # Despill & soft edge feathering on remaining border pixels
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if chroma == "magenta":
                avg_rb = (r + b) / 2
                if avg_rb - g > 40:
                    new_r = min(r, g + 18)
                    new_b = min(b, g + 18)
                    px[x, y] = (new_r, g, new_b, 140)
            else:
                mx = max(r, b)
                if g - mx > 24:
                    new_g = min(g, mx + 12)
                    alpha = 110 if (g - mx) > 48 else 200
                    px[x, y] = (r, new_g, b, alpha)

    return rgba


def fit_and_align_frame(quad: Image.Image, frame_size: int = 256) -> Image.Image:
    bbox = quad.getbbox()
    canvas = Image.new("RGBA", (frame_size, frame_size), (0, 0, 0, 0))
    if not bbox:
        return canvas
    cropped = quad.crop(bbox)
    cw, ch = cropped.size
    max_w = frame_size - 28
    max_h = frame_size - 20
    scale = min(max_w / max(cw, 1), max_h / max(ch, 1))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (frame_size - nw) // 2
    oy = frame_size - 10 - nh  # anchor feet at y = frame_size - 10
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def build_procedural_tinker_strip(frame_size: int = 256) -> Image.Image:
    """Stylized 4-frame Warcraft III Clockwork Tinker sprite strip."""
    strip = Image.new("RGBA", (frame_size * 4, frame_size), (0, 0, 0, 0))
    poses = [
        {"leg_l": 0, "leg_r": 0, "arm_r": 12, "glow": False, "bob": 0},
        {"leg_l": -18, "leg_r": 18, "arm_r": 25, "glow": False, "bob": -4},
        {"leg_l": 18, "leg_r": -18, "arm_r": -8, "glow": False, "bob": -4},
        {"leg_l": -6, "leg_r": 10, "arm_r": -52, "glow": True, "bob": -2},
    ]
    for idx, p in enumerate(poses):
        fr = Image.new("RGBA", (frame_size, frame_size), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        cx = frame_size // 2
        by = frame_size - 24 + p["bob"]

        # Clockwork brass backpack
        d.rounded_rectangle(
            [cx - 44, by - 122, cx + 30, by - 56],
            radius=10,
            fill=(158, 118, 46, 255),
            outline=(38, 26, 12, 255),
            width=4,
        )
        d.ellipse([cx - 38, by - 134, cx - 10, by - 106], fill=(56, 189, 248, 255), outline=(224, 186, 98, 255), width=3)

        # Legs
        lx = cx - 18 + p["leg_l"]
        rx = cx + 14 + p["leg_r"]
        d.rounded_rectangle([lx - 12, by - 48, lx + 12, by + 10], radius=6, fill=(75, 58, 40, 255), outline=(24, 18, 12, 255), width=3)
        d.rounded_rectangle([rx - 12, by - 48, rx + 12, by + 10], radius=6, fill=(65, 48, 34, 255), outline=(24, 18, 12, 255), width=3)

        # Cobalt Workshop Tunic
        d.rounded_rectangle(
            [cx - 34, by - 110, cx + 34, by - 42],
            radius=12,
            fill=(30, 86, 162, 255),
            outline=(18, 26, 44, 255),
            width=4,
        )
        # Brass Belt
        d.rectangle([cx - 34, by - 64, cx + 34, by - 50], fill=(200, 162, 82, 255), outline=(42, 30, 14, 255), width=2)

        # Pauldrons
        d.ellipse([cx - 52, by - 118, cx - 22, by - 88], fill=(200, 162, 82, 255), outline=(42, 30, 14, 255), width=3)
        d.ellipse([cx + 22, by - 118, cx + 52, by - 88], fill=(200, 162, 82, 255), outline=(42, 30, 14, 255), width=3)

        # Goblin Head + Ears + Brass Goggles
        d.polygon([(cx - 30, by - 138), (cx - 56, by - 148), (cx - 28, by - 124)], fill=(104, 168, 82, 255), outline=(24, 42, 20, 255))
        d.polygon([(cx + 30, by - 138), (cx + 56, by - 148), (cx + 28, by - 124)], fill=(104, 168, 82, 255), outline=(24, 42, 20, 255))
        d.ellipse([cx - 30, by - 166, cx + 30, by - 108], fill=(116, 182, 92, 255), outline=(24, 42, 20, 255), width=4)
        # Goggles
        d.ellipse([cx - 24, by - 156, cx - 2, by - 134], fill=(56, 189, 248, 255), outline=(200, 162, 82, 255), width=4)
        d.ellipse([cx + 2, by - 156, cx + 24, by - 134], fill=(56, 189, 248, 255), outline=(200, 162, 82, 255), width=4)

        # Wrench Arm
        wy = by - 92 + p["arm_r"]
        d.line([(cx + 34, by - 92), (cx + 68, wy)], fill=(30, 86, 162, 255), width=14)
        d.line([(cx + 68, wy), (cx + 82, wy - 44)], fill=(190, 198, 210, 255), width=10)
        d.ellipse([cx + 68, wy - 62, cx + 96, wy - 34], fill=(200, 162, 82, 255), outline=(42, 30, 14, 255), width=3)
        if p["glow"]:
            d.ellipse([cx + 58, wy - 72, cx + 106, wy - 24], outline=(103, 232, 249, 220), width=5)

        strip.paste(fr, (idx * frame_size, 0), fr)
    return strip


def main() -> None:
    ensure_dirs()
    manifest_heroes = []

    for h in HEROES:
        # 1. Portrait
        p_src = ARTIFACT_DIR / h["portrait_src"]
        if not p_src.exists():
            raise FileNotFoundError(f"Missing portrait source: {p_src}")
        shutil.copy2(p_src, RAW_PORTRAITS_DIR / f"{h['slug']}.jpg")
        p_img = Image.open(p_src).convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
        p_out = PORTRAITS_DIR / f"{h['slug']}.png"
        p_img.save(p_out, "PNG", optimize=True)
        px_p_out = PIXEL_PORTRAITS_DIR / f"{h['slug']}-px.png"
        pixelize_portrait(p_img, 64).save(px_p_out, "PNG", optimize=True)

        # 2. Sprite Sheet (1024x256 RGBA) + Pixel Sprite Sheet (256x64 RGBA)
        s_out = SPRITES_DIR / f"{h['slug']}-sheet.png"
        if h["sprite_src"]:
            s_src = ARTIFACT_DIR / h["sprite_src"]
            if not s_src.exists():
                raise FileNotFoundError(f"Missing sprite source: {s_src}")
            shutil.copy2(s_src, RAW_SPRITES_DIR / f"{h['slug']}-grid.jpg")
            grid = Image.open(s_src).convert("RGBA")
            gw, gh = grid.size
            hw, hh = gw // 2, gh // 2
            quads = [
                grid.crop((0, 0, hw, hh)),       # 0: Idle
                grid.crop((hw, 0, gw, hh)),      # 1: Walk A
                grid.crop((0, hh, hw, gh)),      # 2: Walk B
                grid.crop((hw, hh, gw, gh)),     # 3: Cast / Attack
            ]
            strip = Image.new("RGBA", (1024, 256), (0, 0, 0, 0))
            for idx, q in enumerate(quads):
                keyed = chroma_key_quadrant(q, h["chroma"])
                aligned = fit_and_align_frame(keyed, 256)
                strip.paste(aligned, (idx * 256, 0), aligned)
            strip.save(s_out, "PNG", optimize=True)
        else:
            strip = build_procedural_tinker_strip(256)
            strip.save(s_out, "PNG", optimize=True)

        px_s_out = PIXEL_SPRITES_DIR / f"{h['slug']}-px-sheet.png"
        pixelize_sprite_strip(strip, 64).save(px_s_out, "PNG", optimize=True)

        manifest_heroes.append(
            {
                "id": h["id"],
                "slug": h["slug"],
                "name": h["name"],
                "title": h["title"],
                "archetype": h["archetype"],
                "portrait": f"portraits/{h['slug']}.png",
                "spriteSheet": f"sprites/{h['slug']}-sheet.png",
                "pixelPortrait": f"pixel/portraits/{h['slug']}-px.png",
                "pixelSpriteSheet": f"pixel/sprites/{h['slug']}-px-sheet.png",
                "frameCount": 4,
                "frameSize": [256, 256],
                "pixelFrameSize": [64, 64],
                "clips": {
                    "idle": [0],
                    "walk": [1, 0, 2, 0],
                    "work": [0, 3],
                },
            }
        )
        print(f"Processed {h['slug']}: portrait + 1024x256 sprite strip")

    manifest = {
        "pack": "wc3-heroes",
        "version": 1,
        "heroes": manifest_heroes,
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print("Wrote manifest.json")

    preview_path = Path(r"C:\VirtualHelpers\design-preview-wc3.html")
    if preview_path.exists():
        pack = {}
        for h in HEROES:
            p_file = PORTRAITS_DIR / f"{h['slug']}.png"
            s_file = SPRITES_DIR / f"{h['slug']}-sheet.png"

            p_buf = io.BytesIO()
            Image.open(p_file).resize((160, 160), Image.Resampling.LANCZOS).save(p_buf, format="WEBP", quality=86)
            p_b64 = "data:image/webp;base64," + base64.b64encode(p_buf.getvalue()).decode("ascii")

            s_buf = io.BytesIO()
            Image.open(s_file).save(s_buf, format="WEBP", quality=88, lossless=False)
            s_b64 = "data:image/webp;base64," + base64.b64encode(s_buf.getvalue()).decode("ascii")

            pack[h["id"]] = {"portrait": p_b64, "sprite": s_b64}

        html = preview_path.read_text(encoding="utf-8")
        marker_start = "const WC3_ASSET_PACK = "
        idx = html.find(marker_start)
        if idx != -1:
            end_idx = html.find(";\n", idx)
            if end_idx != -1:
                new_html = html[:idx] + marker_start + json.dumps(pack) + html[end_idx:]
                preview_path.write_text(new_html, encoding="utf-8")
                print(f"Embedded {len(pack)} hero assets into {preview_path}")

    pixel_preview_path = Path(r"C:\VirtualHelpers\design-preview-wc3-pixel.html")
    if pixel_preview_path.exists():
        px_pack = {}
        for h in HEROES:
            p_file = PIXEL_PORTRAITS_DIR / f"{h['slug']}-px.png"
            s_file = PIXEL_SPRITES_DIR / f"{h['slug']}-px-sheet.png"

            p_b64 = "data:image/png;base64," + base64.b64encode(p_file.read_bytes()).decode("ascii")
            s_b64 = "data:image/png;base64," + base64.b64encode(s_file.read_bytes()).decode("ascii")
            px_pack[h["id"]] = {"portrait": p_b64, "sprite": s_b64}

        px_html = pixel_preview_path.read_text(encoding="utf-8")
        marker_start = "const WC3_PIXEL_PACK = "
        idx = px_html.find(marker_start)
        if idx != -1:
            end_idx = px_html.find(";\n", idx)
            if end_idx != -1:
                new_px_html = px_html[:idx] + marker_start + json.dumps(px_pack) + px_html[end_idx:]
                pixel_preview_path.write_text(new_px_html, encoding="utf-8")
                print(f"Embedded {len(px_pack)} pixel hero assets into {pixel_preview_path}")


if __name__ == "__main__":
    main()

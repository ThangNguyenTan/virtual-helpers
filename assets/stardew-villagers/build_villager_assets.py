import json
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(r"C:\VirtualHelpers\assets\stardew-villagers")
PORTRAIT_DIR = OUT_DIR / "portraits"
SPRITE_DIR = OUT_DIR / "sprites"

OUTLINE = "#2e170b"


def hex_rgba(h: str, a: int = 255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def px(img: Image.Image, x: int, y: int, color: str):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), hex_rgba(color))


def rect(img: Image.Image, x: int, y: int, w: int, h: int, color: str):
    c = hex_rgba(color)
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if 0 <= xx < img.width and 0 <= yy < img.height:
                img.putpixel((xx, yy), c)


def ell(img: Image.Image, cx: int, cy: int, rx: int, ry: int, color: str):
    c = hex_rgba(color)
    for yy in range(cy - ry, cy + ry + 1):
        for xx in range(cx - rx, cx + rx + 1):
            if ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2 <= 1.0:
                if 0 <= xx < img.width and 0 <= yy < img.height:
                    img.putpixel((xx, yy), c)


def add_outline(img: Image.Image, outline_color: str = OUTLINE):
    src = img.copy()
    oc = hex_rgba(outline_color)
    w, h = src.size
    for y in range(h):
        for x in range(w):
            if src.getpixel((x, y))[3] == 0:
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src.getpixel((nx, ny))[3] > 0:
                        img.putpixel((x, y), oc)
                        break


def draw_eye_64(fg: Image.Image, x: int, y: int, iris: str, brow: str):
    # Expressive Stardew 5x5 eye with brow, sclera, iris, pupil, catchlight
    rect(fg, x - 1, y - 3, 6, 1, brow)
    px(fg, x + 5, y - 2, brow)
    rect(fg, x, y, 5, 5, "#fff8f0")
    rect(fg, x + 1, y + 1, 3, 4, iris)
    rect(fg, x + 2, y + 1, 2, 3, "#1b100c")
    px(fg, x + 1, y + 1, "#ffffff")
    rect(fg, x, y, 5, 1, "#2e170b")  # upper lash


def build_portrait_64(spec: dict) -> Image.Image:
    """Paints a native 64x64 multi-tone Stardew Valley bust portrait."""
    img = Image.new("RGBA", (64, 64), hex_rgba("#ffebc2"))
    # Soft warm Stardew portrait vignette frame
    rect(img, 0, 0, 64, 3, "#f3cf8d")
    rect(img, 0, 61, 64, 3, "#f3cf8d")
    rect(img, 0, 0, 3, 64, "#f3cf8d")
    rect(img, 61, 0, 3, 64, "#f3cf8d")
    rect(img, 3, 3, 58, 2, "#fae0ad")

    fg = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    skin = spec["skin"]
    skin_hi = spec["skin_hi"]
    skin_sh = spec["skin_sh"]
    skin_deep = spec["skin_deep"]
    hair = spec["hair"]
    hair_hi = spec["hair_hi"]
    hair_sh = spec["hair_sh"]
    shirt = spec["shirt"]
    shirt_hi = spec["shirt_hi"]
    shirt_sh = spec["shirt_sh"]
    iris = spec["iris"]
    vid = spec["id"]

    # 1. Back hair if long
    if spec.get("long_hair"):
        ell(fg, 32, 32, 19, 21, hair_sh)
        rect(fg, 14, 26, 6, 26, hair)
        rect(fg, 44, 26, 6, 26, hair)
        rect(fg, 16, 28, 3, 20, hair_hi)

    # 2. Shoulders & Torso (y 44..63) with 3-tone folds
    ell(fg, 32, 59, 23, 16, shirt)
    rect(fg, 11, 50, 6, 14, shirt_sh)
    rect(fg, 47, 50, 6, 14, shirt_sh)
    rect(fg, 22, 46, 20, 4, shirt_hi)
    # Shoulder shading folds
    rect(fg, 18, 52, 2, 11, shirt_sh)
    rect(fg, 44, 52, 2, 11, shirt_sh)

    # 3. Neck & Cast Chin Shadow
    rect(fg, 26, 39, 12, 9, skin)
    rect(fg, 26, 39, 12, 4, skin_deep)
    rect(fg, 26, 39, 3, 8, skin_sh)

    # 4. Head Base (4-tone curved anatomy)
    ell(fg, 32, 27, 13, 14, skin)
    # Jawline shadow & cheek highlight
    rect(fg, 21, 34, 22, 5, skin)
    ell(fg, 32, 38, 9, 3, skin_sh)
    ell(fg, 29, 22, 8, 5, skin_hi)
    # Nose bridge & tip
    rect(fg, 31, 27, 2, 5, skin_sh)
    px(fg, 32, 31, skin_hi)
    # Warm cheeks
    rect(fg, 21, 31, 4, 2, "#eb987a")
    rect(fg, 39, 31, 4, 2, "#eb987a")
    # Smile / mouth
    rect(fg, 29, 35, 6, 1, "#a65946")
    px(fg, 28, 34, "#a65946")
    px(fg, 35, 34, "#a65946")
    # Ears
    rect(fg, 18, 26, 2, 6, skin_sh)
    rect(fg, 44, 26, 2, 6, skin_sh)

    # 5. Eyes
    draw_eye_64(fg, 22, 26, iris, hair_sh)
    draw_eye_64(fg, 37, 26, iris, hair_sh)

    # 6. Hair Crown & Layered Bangs
    ell(fg, 32, 17, 14, 7, hair)
    ell(fg, 30, 14, 10, 4, hair_hi)
    rect(fg, 18, 17, 4, 10, hair)
    rect(fg, 42, 17, 4, 10, hair)
    # Hair lock tips
    rect(fg, 20, 19, 4, 4, hair_hi)
    rect(fg, 26, 19, 3, 5, hair)
    rect(fg, 31, 18, 4, 4, hair_sh)
    rect(fg, 37, 19, 4, 4, hair)

    # 7. Occupation Gear & Props
    if vid == "claude":
        # Golden straw sun-hat with brim cast shadow + green band + overalls + blueprint
        rect(fg, 19, 20, 26, 2, skin_deep)  # brim shadow on brow
        ell(fg, 32, 16, 22, 4, "#d9a236")
        ell(fg, 32, 15, 20, 3, "#f2c65a")
        rect(fg, 18, 7, 28, 9, "#e8b84b")
        rect(fg, 20, 6, 24, 3, "#ffd870")
        rect(fg, 18, 13, 28, 3, "#489e3b")  # green hat band
        rect(fg, 20, 13, 24, 1, "#6ed459")
        # Flannel collar & denim overalls
        rect(fg, 25, 45, 5, 5, "#6eb85e")
        rect(fg, 34, 45, 5, 5, "#6eb85e")
        rect(fg, 20, 47, 5, 17, "#355f91")
        rect(fg, 21, 47, 2, 17, "#4c7eb8")
        rect(fg, 39, 47, 5, 17, "#355f91")
        rect(fg, 40, 47, 2, 17, "#4c7eb8")
        rect(fg, 21, 53, 3, 3, "#ffd24a")
        rect(fg, 40, 53, 3, 3, "#ffd24a")
        # Rolled blue blueprint on right
        rect(fg, 46, 42, 9, 21, "#2f7ac7")
        rect(fg, 47, 42, 4, 21, "#5cb3f2")
        rect(fg, 46, 51, 9, 2, "#fff8e7")
    elif vid == "leo":
        # Brass goggles on forehead + soot smudge + stitched leather apron + iron hammer
        rect(fg, 19, 17, 26, 3, "#542a0e")
        rect(fg, 20, 14, 10, 6, "#d4a238")
        rect(fg, 34, 14, 10, 6, "#d4a238")
        rect(fg, 22, 15, 6, 4, "#5cb8c9")
        rect(fg, 36, 15, 6, 4, "#5cb8c9")
        px(fg, 23, 16, "#ffffff"); px(fg, 37, 16, "#ffffff")
        # Soot smudge on cheek
        rect(fg, 39, 32, 3, 2, "#614e42")
        # Heavy leather blacksmith apron
        rect(fg, 20, 46, 24, 18, "#753c17")
        rect(fg, 22, 48, 20, 16, "#965022")
        rect(fg, 23, 49, 4, 14, "#b8682e")
        # Hammer handle + iron head over shoulder
        rect(fg, 47, 34, 4, 29, "#6b3410")
        rect(fg, 43, 27, 12, 8, "#6a7482")
        rect(fg, 44, 28, 10, 3, "#a8b4c4")
    elif vid == "sage":
        # Silver-streaked chignon + gold spectacles + burgundy magistrate waistcoat + gavel/seal
        ell(fg, 32, 9, 7, 5, "#3e4252")
        rect(fg, 29, 7, 5, 2, "#d8dee9")
        rect(fg, 20, 17, 3, 6, "#d8dee9")
        rect(fg, 41, 17, 3, 6, "#d8dee9")
        # Gold spectacles
        rect(fg, 20, 24, 9, 8, "#d4a63b")
        rect(fg, 35, 24, 9, 8, "#d4a63b")
        rect(fg, 21, 25, 7, 6, "#ffebc2")
        rect(fg, 36, 25, 7, 6, "#ffebc2")
        draw_eye_64(fg, 22, 26, iris, hair_sh)
        draw_eye_64(fg, 37, 26, iris, hair_sh)
        rect(fg, 29, 27, 6, 2, "#d4a63b")
        # White cravat & gold buttons
        rect(fg, 27, 45, 10, 8, "#fff8e7")
        rect(fg, 30, 47, 4, 16, "#c9382c")
        rect(fg, 24, 52, 2, 2, "#ffd24a"); rect(fg, 38, 52, 2, 2, "#ffd24a")
        # Wax-sealed scroll
        rect(fg, 46, 46, 9, 17, "#ffebc2")
        rect(fg, 48, 52, 5, 5, "#c9382c")
    elif vid == "aria":
        # Auburn ponytail + royal-blue postman cap + gold winged emblem + satchel + letter
        ell(fg, 46, 25, 5, 11, "#b84a28")
        ell(fg, 46, 23, 3, 6, "#d96b43")
        rect(fg, 17, 9, 30, 9, "#2455a1")
        rect(fg, 20, 7, 24, 4, "#3a75cf")
        rect(fg, 16, 17, 32, 3, "#173463")  # visor
        rect(fg, 29, 11, 6, 4, "#ffd24a")  # gold emblem
        # Leather satchel strap
        for i in range(18):
            rect(fg, 19 + i, 46 + i, 4, 3, "#6b3410")
            rect(fg, 20 + i, 46 + i, 2, 2, "#8c4a1d")
        # Sealed white envelope
        rect(fg, 43, 48, 13, 10, "#fff8e7")
        rect(fg, 44, 49, 11, 2, "#e8d5b5")
        rect(fg, 48, 52, 3, 3, "#c9382c")
    elif vid == "kai":
        # Brass tinker goggles + teal knit scarf + olive vest + silver wrench
        rect(fg, 19, 14, 11, 7, "#d4a63b")
        rect(fg, 34, 14, 11, 7, "#d4a63b")
        rect(fg, 21, 16, 7, 4, "#48c7b8")
        rect(fg, 36, 16, 7, 4, "#48c7b8")
        px(fg, 22, 16, "#ffffff"); px(fg, 37, 16, "#ffffff")
        # Teal woven scarf
        ell(fg, 32, 45, 13, 5, "#238579")
        rect(fg, 21, 43, 22, 4, "#35b3a4")
        rect(fg, 36, 46, 7, 17, "#2a9d8f")
        rect(fg, 37, 47, 3, 15, "#48c7b8")
        # Silver wrench
        rect(fg, 19, 46, 4, 16, "#a8b4c4")
        rect(fg, 17, 43, 8, 5, "#d8e2ef")
        rect(fg, 20, 43, 2, 3, "#3b4252")
    elif vid == "mina":
        # Long dark braid with green ribbon + round glasses + green cardigan + book & quill
        rect(fg, 42, 26, 6, 26, "#2b1d28")
        rect(fg, 43, 28, 3, 20, "#473342")
        rect(fg, 42, 48, 6, 4, "#48c738")
        # Round glasses
        rect(fg, 20, 24, 9, 8, "#8c6d46")
        rect(fg, 35, 24, 9, 8, "#8c6d46")
        rect(fg, 21, 25, 7, 6, "#ffebc2")
        rect(fg, 36, 25, 7, 6, "#ffebc2")
        draw_eye_64(fg, 22, 26, iris, hair_sh)
        draw_eye_64(fg, 37, 26, iris, hair_sh)
        # Cream pleated blouse + leather journal + quill
        rect(fg, 27, 45, 10, 19, "#fff8e7")
        rect(fg, 12, 48, 12, 15, "#8c4a1d")
        rect(fg, 14, 50, 8, 11, "#ffebc2")
        rect(fg, 19, 41, 3, 10, "#ffffff")
        px(fg, 18, 51, "#ffd24a")

    add_outline(fg, OUTLINE)
    img.alpha_composite(fg)
    return img


def paint_sprite_frame_24x32(spec: dict, frame_idx: int) -> Image.Image:
    """Paints a refined 24x32 Stardew villager frame (0=idle,1=blink,2=walkA,3=walkMid,4=walkB,5=work)."""
    f = Image.new("RGBA", (24, 32), (0, 0, 0, 0))
    skin = spec["skin"]
    skin_sh = spec["skin_sh"]
    hair = spec["hair"]
    hair_hi = spec["hair_hi"]
    shirt = spec["shirt"]
    shirt_hi = spec["shirt_hi"]
    shirt_sh = spec["shirt_sh"]
    pants = spec["pants"]
    vid = spec["id"]

    bob_y = -1 if frame_idx in (2, 4) else (1 if frame_idx == 1 else 0)
    y0 = 3 + bob_y

    # Head (x 7..16, y0+2 .. y0+10)
    rect(f, 7, y0 + 2, 10, 8, skin)
    rect(f, 8, y0 + 9, 8, 1, skin_sh)
    # Eyes (blink on frame 1)
    if frame_idx == 1:
        rect(f, 9, y0 + 6, 2, 1, "#2e170b")
        rect(f, 13, y0 + 6, 2, 1, "#2e170b")
    else:
        rect(f, 9, y0 + 5, 2, 2, "#1f120b")
        rect(f, 13, y0 + 5, 2, 2, "#1f120b")
        px(f, 9, y0 + 5, "#ffffff")
        px(f, 13, y0 + 5, "#ffffff")

    # Hair
    rect(f, 6, y0, 12, 4, hair)
    rect(f, 8, y0, 8, 2, hair_hi)
    rect(f, 6, y0 + 3, 2, 5, hair)
    rect(f, 16, y0 + 3, 2, 5, hair)

    # Occupation Hat / Headgear
    if vid == "claude":
        rect(f, 3, y0 + 1, 18, 2, "#e8b84b")
        rect(f, 6, y0 - 2, 12, 3, "#ffd870")
        rect(f, 6, y0, 12, 1, "#489e3b")
    elif vid == "leo":
        rect(f, 6, y0 + 1, 12, 2, "#6b3410")
        rect(f, 7, y0, 3, 2, "#d4a238")
        rect(f, 14, y0, 3, 2, "#d4a238")
        px(f, 8, y0 + 1, "#5cb8c9"); px(f, 15, y0 + 1, "#5cb8c9")
    elif vid == "sage":
        rect(f, 9, y0 - 2, 6, 3, "#3e4252")
        rect(f, 10, y0 - 1, 3, 1, "#d8dee9")
        rect(f, 8, y0 + 5, 3, 2, "#d4a63b"); rect(f, 13, y0 + 5, 3, 2, "#d4a63b")
    elif vid == "aria":
        rect(f, 6, y0 - 2, 12, 3, "#2455a1")
        rect(f, 5, y0 + 1, 14, 1, "#173463")
        rect(f, 10, y0 - 1, 3, 2, "#ffd24a")
        rect(f, 17, y0 + 4, 2, 6, "#b84a28")
    elif vid == "kai":
        rect(f, 6, y0, 12, 2, "#d4a63b")
        rect(f, 7, y0, 3, 2, "#48c7b8"); rect(f, 14, y0, 3, 2, "#48c7b8")
    elif vid == "mina":
        rect(f, 16, y0 + 4, 3, 9, hair)
        rect(f, 16, y0 + 12, 3, 2, "#48c738")
        rect(f, 8, y0 + 5, 3, 2, "#8c6d46"); rect(f, 13, y0 + 5, 3, 2, "#8c6d46")

    # Torso (y0+10 .. y0+18)
    rect(f, 7, y0 + 10, 10, 8, shirt)
    rect(f, 7, y0 + 10, 2, 8, shirt_sh)
    rect(f, 10, y0 + 11, 5, 3, shirt_hi)
    if vid == "claude":
        rect(f, 8, y0 + 12, 8, 6, "#355f91")
        px(f, 9, y0 + 13, "#ffd24a"); px(f, 14, y0 + 13, "#ffd24a")
    elif vid == "leo":
        rect(f, 8, y0 + 11, 8, 7, "#965022")
    elif vid == "sage":
        rect(f, 10, y0 + 11, 4, 3, "#fff8e7")
        rect(f, 11, y0 + 13, 2, 5, "#c9382c")
    elif vid == "kai":
        rect(f, 7, y0 + 10, 10, 3, "#2a9d8f")
    elif vid == "mina":
        rect(f, 10, y0 + 10, 4, 8, "#fff8e7")

    # Arms
    if frame_idx in (0, 1, 3):
        rect(f, 4, y0 + 10, 3, 7, shirt_sh)
        rect(f, 17, y0 + 10, 3, 7, shirt)
        rect(f, 4, y0 + 17, 2, 2, skin); rect(f, 18, y0 + 17, 2, 2, skin)
    elif frame_idx == 2:
        rect(f, 4, y0 + 9, 3, 7, shirt_sh)
        rect(f, 17, y0 + 11, 3, 7, shirt)
        rect(f, 4, y0 + 16, 2, 2, skin); rect(f, 18, y0 + 18, 2, 2, skin)
    elif frame_idx == 4:
        rect(f, 4, y0 + 11, 3, 7, shirt_sh)
        rect(f, 17, y0 + 9, 3, 7, shirt)
        rect(f, 4, y0 + 18, 2, 2, skin); rect(f, 18, y0 + 16, 2, 2, skin)
    else:
        # Frame 5: Occupation Work Tool Action!
        rect(f, 4, y0 + 10, 3, 7, shirt_sh)
        rect(f, 17, y0 + 6, 3, 5, shirt)
        rect(f, 18, y0 + 5, 2, 2, skin)
        if vid == "claude":
            rect(f, 18, y0 + 1, 2, 9, "#8c4a1d")
            rect(f, 16, y0 - 1, 6, 3, "#3898e8")
        elif vid == "leo":
            rect(f, 18, y0 + 1, 2, 8, "#6b3410")
            rect(f, 15, y0 - 2, 7, 4, "#ffd24a")
        elif vid == "sage":
            rect(f, 18, y0 + 1, 2, 7, "#6b3410")
            rect(f, 16, y0, 6, 3, "#c9382c")
        elif vid == "aria":
            rect(f, 16, y0 + 1, 6, 4, "#fff8e7")
            px(f, 19, y0 + 3, "#c9382c")
        elif vid == "kai":
            rect(f, 18, y0, 2, 8, "#b8c4d4")
            rect(f, 17, y0 - 2, 4, 3, "#d8e2ef")
        elif vid == "mina":
            rect(f, 16, y0 + 1, 6, 5, "#ffebc2")
            rect(f, 19, y0 - 1, 2, 3, "#ffffff")

    # Legs & Boots (y0+18 .. y0+25)
    if frame_idx == 2:
        rect(f, 6, y0 + 18, 4, 5, pants); rect(f, 14, y0 + 18, 4, 4, pants)
        rect(f, 6, y0 + 23, 4, 3, "#4d2712"); rect(f, 14, y0 + 22, 4, 2, "#4d2712")
    elif frame_idx == 4:
        rect(f, 6, y0 + 18, 4, 4, pants); rect(f, 14, y0 + 18, 4, 5, pants)
        rect(f, 6, y0 + 22, 4, 2, "#4d2712"); rect(f, 14, y0 + 23, 4, 3, "#4d2712")
    else:
        rect(f, 7, y0 + 18, 4, 5, pants); rect(f, 13, y0 + 18, 4, 5, pants)
        rect(f, 7, y0 + 23, 4, 3, "#4d2712"); rect(f, 13, y0 + 23, 4, 3, "#4d2712")

    add_outline(f, OUTLINE)
    return f


def build_sprite_sheet_144x32(spec: dict) -> Image.Image:
    sheet = Image.new("RGBA", (144, 32), (0, 0, 0, 0))
    for i in range(6):
        sheet.alpha_composite(paint_sprite_frame_24x32(spec, i), (i * 24, 0))
    return sheet


VILLAGERS = [
    {
        "id": "claude", "name": "Claude", "occupation": "Master Farmer & Lead Architect", "zone": "Terraced Paddy Fields",
        "skin": "#f5c49b", "skin_hi": "#ffe3c7", "skin_sh": "#d69b72", "skin_deep": "#b87952",
        "hair": "#6b3c22", "hair_hi": "#965936", "hair_sh": "#472514",
        "shirt": "#589c4c", "shirt_hi": "#75bd66", "shirt_sh": "#3c7534", "pants": "#355f91", "iris": "#2e6b4e",
        "long_hair": False,
    },
    {
        "id": "leo", "name": "Leo", "occupation": "Village Blacksmith (Build & CI)", "zone": "Iron & Anvil Forge",
        "skin": "#e8ac82", "skin_hi": "#fad0b1", "skin_sh": "#bf8158", "skin_deep": "#9e633d",
        "hair": "#2f2422", "hair_hi": "#52403c", "hair_sh": "#1a1312",
        "shirt": "#423e4a", "shirt_hi": "#5d5869", "shirt_sh": "#2b2830", "pants": "#3d332c", "iris": "#4d3524",
        "long_hair": False,
    },
    {
        "id": "sage", "name": "Sage", "occupation": "Town Magistrate (Code Reviewer)", "zone": "Town Guild Hall",
        "skin": "#f7cfb0", "skin_hi": "#ffe8d6", "skin_sh": "#d6a482", "skin_deep": "#b38160",
        "hair": "#3e4252", "hair_hi": "#6b718a", "hair_sh": "#262833",
        "shirt": "#8f2828", "shirt_hi": "#b53838", "shirt_sh": "#631919", "pants": "#2b2a36", "iris": "#386896",
        "long_hair": True,
    },
    {
        "id": "aria", "name": "Aria", "occupation": "Village Postmaster (Mail & Triage)", "zone": "Village Post Office",
        "skin": "#f7c9a6", "skin_hi": "#ffe5d1", "skin_sh": "#d99d77", "skin_deep": "#b57a55",
        "hair": "#b84a28", "hair_hi": "#e06d43", "hair_sh": "#802f18",
        "shirt": "#2c64b8", "shirt_hi": "#4885db", "shirt_sh": "#1d4585", "pants": "#2c3c5c", "iris": "#3d8546",
        "long_hair": False,
    },
    {
        "id": "kai", "name": "Kai", "occupation": "Signal Millwright (DevOps)", "zone": "Windmill & Signal Tower",
        "skin": "#e8b48a", "skin_hi": "#fad3b4", "skin_sh": "#c28b61", "skin_deep": "#9c6a43",
        "hair": "#2c2e3b", "hair_hi": "#50546b", "hair_sh": "#191a24",
        "shirt": "#5d7344", "shirt_hi": "#7b965b", "shirt_sh": "#41522e", "pants": "#3b3a34", "iris": "#2a857b",
        "long_hair": False,
    },
    {
        "id": "mina", "name": "Mina", "occupation": "Lakeside Librarian (Knowledge Scribe)", "zone": "Lakeside Scriptorium",
        "skin": "#f5c7a3", "skin_hi": "#ffe4cf", "skin_sh": "#d19b75", "skin_deep": "#ad7753",
        "hair": "#2b1d28", "hair_hi": "#523a4c", "hair_sh": "#170e15",
        "shirt": "#2e7346", "shirt_hi": "#459962", "shirt_sh": "#1e4f2f", "pants": "#3d2f28", "iris": "#6b4228",
        "long_hair": True,
    },
]


def main() -> None:
    PORTRAIT_DIR.mkdir(parents=True, exist_ok=True)
    SPRITE_DIR.mkdir(parents=True, exist_ok=True)

    manifest = {"pack": "stardew-villagers", "version": 2, "villagers": []}
    for spec in VILLAGERS:
        vid = spec["id"]
        p_path = PORTRAIT_DIR / f"{vid}-portrait.png"
        s_path = SPRITE_DIR / f"{vid}-sprite.png"
        build_portrait_64(spec).save(p_path)
        build_sprite_sheet_144x32(spec).save(s_path)
        manifest["villagers"].append({
            "id": vid,
            "name": spec["name"],
            "occupation": spec["occupation"],
            "zone": spec["zone"],
            "portrait": f"portraits/{vid}-portrait.png",
            "spriteSheet": f"sprites/{vid}-sprite.png",
            "frameCount": 6,
            "frameSize": [24, 32],
            "clips": {"idle": [0, 0, 0, 1], "walk": [2, 3, 4, 3], "work": [0, 5]},
        })
        print(f"Generated {vid}: {p_path.name} (64x64), {s_path.name} (144x32)")

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {manifest_path}")


if __name__ == "__main__":
    main()

"""
Pixel-art asset pipeline for Dundor x Ryoku cards.

Generates:
- Clean 180x240 transparent pixel-art base sprites (Tier 1)
- Evolved 180x240 pixel-art sprites for Tiers 2-6 (Lv 20, 40, 60, 80, 100)
  using hand-authored pixel matrices (feathered wings, shaded grimoires,
  crescent halberds, beveled daggers, astrolabe rings, crowns) + crisp HSV material grading
- Ornate 220x320 pixel-art Tarot card frames for Tiers 1-6 (mirror-carved gothic corners,
  pointed Roman numeral arch I-VI, pillar filigree, & bottom ribbon plaque)
- 180x232 Bayer-dithered dark occult Tarot backdrops
- 48x48 pixel-art Class Pathway Seals
"""

from __future__ import annotations

import math
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "assets" / "sprites"
CLASSES_DIR = SPRITES_DIR / "classes"
FRAMES_DIR = SPRITES_DIR / "frames"
BACKDROPS_DIR = SPRITES_DIR / "backdrops"
SEALS_DIR = SPRITES_DIR / "seals"

NATIVE_W, NATIVE_H = 180, 240
FRAME_W, FRAME_H = 220, 320
BACKDROP_W, BACKDROP_H = 180, 232

RAW_SOURCES = {
    "mage": Path(r"C:\Users\Zky\.gemini\antigravity\brain\0adb769c-3d5a-4a2e-8bda-26e9adda94df\mage_t1_1798168110385.jpg"),
    "strength": Path(r"C:\Users\Zky\.gemini\antigravity\brain\0adb769c-3d5a-4a2e-8bda-26e9adda94df\strength_t1_1798168194612.jpg"),
    "dex": Path(r"C:\Users\Zky\.gemini\antigravity\brain\0adb769c-3d5a-4a2e-8bda-26e9adda94df\dex_t1_1798168241372.jpg"),
}

BAYER_4X4 = (
    np.array(
        [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5],
        ],
        dtype=np.float32,
    )
    / 16.0
)

TIER_THEMES = {
    1: {
        "roman": "I",
        "dark": "#15141a",
        "mid": "#3f3d47",
        "light": "#787584",
        "hi": "#c0bcc9",
        "accent": "#7da2d9",
        "glow": "#2e4469",
        "bg0": "#0a0b0f",
        "bg1": "#171c29",
    },
    2: {
        "roman": "II",
        "dark": "#0f1917",
        "mid": "#29524a",
        "light": "#4ca08e",
        "hi": "#a2ebd9",
        "accent": "#52d1b2",
        "glow": "#1d6354",
        "bg0": "#080f0e",
        "bg1": "#122622",
    },
    3: {
        "roman": "III",
        "dark": "#101524",
        "mid": "#294378",
        "light": "#5585de",
        "hi": "#bdd6ff",
        "accent": "#6aa6ff",
        "glow": "#264896",
        "bg0": "#080b14",
        "bg1": "#121d36",
    },
    4: {
        "roman": "IV",
        "dark": "#1b140b",
        "mid": "#694b1a",
        "light": "#c49235",
        "hi": "#fae193",
        "accent": "#f0c25e",
        "glow": "#7a5311",
        "bg0": "#0f0b06",
        "bg1": "#261c0d",
    },
    5: {
        "roman": "V",
        "dark": "#1c0c11",
        "mid": "#6e1d2e",
        "light": "#c23b56",
        "hi": "#ffa6b6",
        "accent": "#ff5e7a",
        "glow": "#7a172c",
        "bg0": "#10070a",
        "bg1": "#290f17",
    },
    6: {
        "roman": "VI",
        "dark": "#171024",
        "mid": "#5c3b8c",
        "light": "#c79638",
        "hi": "#fff0b5",
        "accent": "#d0a3ff",
        "glow": "#5f36a8",
        "bg0": "#0b0814",
        "bg1": "#22163d",
    },
}

# Hand-authored 1px pixel-art corner filigree (26x26, top-left orientation, mirrored to all 4 corners)
# Legend: . = transparent, O = outline, D = dark, M = mid, L = light, H = highlight, A = accent gem
GOTHIC_CORNER_26 = [
    "OOOOOOOOOOOOOOOOOOOOOO....",
    "OHHHHHHHHHHHHHHHHHHHHHO...",
    "OHLLLLLLLLLLLLLLLLLLLMO...",
    "OHLMMMMMMMMMMMMMMMMMMDO...",
    "OHLMDDDDDDMMMMMMMDDDDMO...",
    "OHLMDAAAAADMMLLMD..OO.....",
    "OHLMDAHHHADMLHHLO.........",
    "OHLMDAAAAADMLMMDO.........",
    "OHLMDDDDDDDMLMDO..........",
    "OHLMMMMMMMMMLDO...........",
    "OHLMMLLLLLMMLO............",
    "OHLMDLHHHLMLO.............",
    "OHLMDLMMMLMO..............",
    "OHLMDLOOOMO...............",
    "OHLMDLO..O................",
    "OHLMDLO...................",
    "OHLMDO....................",
    "OHLMO.....................",
    "OHLMO.....................",
    "OHLDO.....................",
    "OHMO......................",
    "OHO.......................",
    "OO........................",
    "..........................",
    "..........................",
    "..........................",
]

# Hand-authored 16x20 shaded pixel Grimoire
GRIMOIRE_16X20 = [
    "....OOOOOOOOO...",
    "...OHHHHHHHHMO..",
    "..OHLLLLLLLLDMO.",
    "..OHLMDDDDDLDMO.",
    "..OHLMDAAADLDMO.",
    "..OHLMDAHADLDMO.",
    "..OHLMDAAADLDMO.",
    "..OHLMDDDDDLDMO.",
    "..OHLLLLLLLLDMO.",
    "..OHLMDDDDDLDMO.",
    "..OHLMDHHHDLDMO.",
    "..OHLMDHMHDLDMO.",
    "..OHLMDHHHDLDMO.",
    "..OHLMDDDDDLDMO.",
    "..OHLLLLLLLLDMO.",
    "..ODDDDDDDDDDMO.",
    "..OMMMMMMMMMMMO.",
    "...OOOOOOOOOOO..",
]

# Hand-authored 13x48 pixel-art Heavy Halberd (points up, long shaft)
HALBERD_HEAD_13X34 = [
    "......O......",
    ".....OHO.....",
    "....OHLHO....",
    "....OHMHO....",
    "...OOHMHOO...",
    "..OHLHMHLHO..",
    "..OHMHMHMHO..",
    ".OOHMHMHMHOO.",
    "OHLLHHMHHLLHO",
    "OHMMHHMHHMMHO",
    "ODMMHHMHHMMDO",
    "OODMDHMHDMDOO",
    ".OO.OHMHO.OO.",
    "....OHMHO....",
    "....ODLDO....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
    ".....OLO.....",
    ".....OMO.....",
]

# Hand-authored 11x28 pixel-art Phantom Dagger (points up)
DAGGER_11X28 = [
    ".....O.....",
    "....OHO....",
    "....OHLO...",
    "...OOHLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...OHMLO...",
    "...ODMLO...",
    "...ODMLO...",
    "...ODMLO...",
    ".OOHHHLLOO.",
    "OHHMMMMMLLO",
    ".OOODDDDOO.",
    "....OMDO...",
    "....OMDO...",
    "....OMDO...",
    "....OMDO...",
    "....OAAO...",
    ".....OO....",
]

# Hand-authored left feathered wing (46x38) — solid shaded feathers, crisp dark outline
WING_46X58 = [
    "OOOO..........................................",
    "OHHHOOO.......................................",
    "OHLLHHHHOOO...................................",
    ".OHLLLLLHHHHOOO...............................",
    ".OOMLLLLLLLLHHHHOOO...........................",
    "..OOMMMMLLLLLLLLHHHHOO........................",
    "...ODMMMMMLLLLLLLLLLHHHO......................",
    "...OODDDDDMMMMLLLLLLLLLLHO....................",
    "....OOOMMMMMMMMLLLLLLLLLLLHO..................",
    "...OHHHLLLLLLLLMMMMLLLLLLLLHO.................",
    "..OHLLLLLLLLLLMMMMMMMLLLLLLLHO................",
    "..OMMMMMMMMMMMDDDDMMMMMLLLLLLHO...............",
    "...ODDDDDMMMMMLLLLLLMMMMMLLLLHO...............",
    "...OOHHHHMMMMMLLLLLLLLMMMMLLLHO...............",
    "....OHLLLLMMMMMDDDDMMMMMMLLLHO................",
    "....OMMMMMDDDDDMMMMLLLLMMMLLHO................",
    ".....ODDDDMMMMMLLLLLLLLMMMLHO.................",
    ".....OOHHHMMMMMDDDDMMMMMMLHO..................",
    "......OHLLMMMMMLLLLLMMMMLHO...................",
    "......OMMMDDDDDMMMMMMMMLHO....................",
    ".......ODDDMMMMMLLLLMMMLHO....................",
    ".......OOHHMMMMMDDDDMMLHO.....................",
    "........OHLMMMMMLLLLMLHO......................",
    "........OMMDDDDDMMMMLHO.......................",
    ".........ODDMMMMMMLHO.........................",
    ".........OOHMMMMMLHO..........................",
    "..........OHLMMMLHO...........................",
    "..........OMMDMLHO............................",
    "...........ODMLHO.............................",
    "...........OOMHO..............................",
    "............OOO...............................",
]


def hex_rgb(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def hex_rgba(hex_color: str, alpha: int = 255) -> tuple[int, int, int, int]:
    r, g, b = hex_rgb(hex_color)
    return (r, g, b, alpha)


def stamp_pattern(
    img: Image.Image,
    pattern: list[str],
    x0: int,
    y0: int,
    theme: dict[str, str],
    flip_x: bool = False,
    flip_y: bool = False,
    angle_deg: float = 0.0,
) -> None:
    palette = {
        "O": (10, 9, 13, 255),
        "D": hex_rgba(theme["dark"]),
        "M": hex_rgba(theme["mid"]),
        "L": hex_rgba(theme["light"]),
        "H": hex_rgba(theme["hi"]),
        "A": hex_rgba(theme["accent"]),
        "F": hex_rgba(theme["mid"]),
    }
    ph = len(pattern)
    pw = max(len(row) for row in pattern)
    stamp = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    px = stamp.load()
    for r, row in enumerate(pattern):
        for c, ch in enumerate(row):
            col = palette.get(ch)
            if col:
                px[c, r] = col
    if flip_x:
        stamp = stamp.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    if flip_y:
        stamp = stamp.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    if angle_deg != 0.0:
        stamp = stamp.rotate(angle_deg, resample=Image.Resampling.NEAREST, expand=True)
    img.alpha_composite(stamp, (x0, y0))


def extract_clean_pixel_sprite(class_id: str, src_path: Path) -> Image.Image:
    raw = Image.open(src_path).convert("RGBA")
    arr_hi = np.array(raw)
    hh, ww, _ = arr_hi.shape

    visited = np.zeros((hh, ww), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(ww):
        q.append((x, 0))
        q.append((x, hh - 1))
    for y in range(hh):
        q.append((0, y))
        q.append((ww - 1, y))

    if class_id == "strength":
        q.append((int(ww * 0.27), int(hh * 0.56)))

    while q:
        x, y = q.popleft()
        if x < 0 or x >= ww or y < 0 or y >= hh or visited[y, x]:
            continue
        visited[y, x] = True
        r, g, b, _ = arr_hi[y, x]
        mx = max(int(r), int(g), int(b))
        is_mage_halo = class_id == "mage" and x < int(ww * 0.30) and y < int(hh * 0.45) and int(r) < 18 and int(g) < 28 and int(b) < 42
        if mx <= 10 or is_mage_halo:
            arr_hi[y, x, 3] = 0
            q.append((x + 1, y))
            q.append((x - 1, y))
            q.append((x, y + 1))
            q.append((x, y - 1))

    hi_rgba = Image.fromarray(arr_hi, mode="RGBA")
    small_rgba = hi_rgba.resize((NATIVE_W, NATIVE_H), Image.Resampling.BOX)
    s_arr = np.array(small_rgba)

    opaque = s_arr[:, :, 3] >= 128
    s_arr[:, :, 3] = np.where(opaque, 255, 0).astype(np.uint8)

    rgb_quant = (
        Image.fromarray(s_arr[:, :, :3], mode="RGB")
        .quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        .convert("RGB")
    )
    s_arr[:, :, :3] = np.array(rgb_quant)
    return Image.fromarray(s_arr, mode="RGBA")


def tint_sprite_for_tier(base: Image.Image, tier: int) -> Image.Image:
    """Keep base shadows rich dark iron/charcoal, gently shift highlights & trim per tier."""
    if tier == 1:
        return base.copy()

    arr = np.array(base).copy()
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)
    a = arr[:, :, 3]

    luma = 0.299 * r + 0.587 * g + 0.114 * b
    is_skin = (r > g + 16) & (g > b + 6) & (luma > 85) & (luma < 220)
    mask = (a > 0) & (~is_skin) & (luma > 46)

    theme = TIER_THEMES[tier]
    # For Tier 6, keep armor/robe trim violet-silver & gold rather than muddy brown
    ar, ag, ab = hex_rgb(theme["accent"])
    mr, mg, mb = hex_rgb(theme["mid"])

    st_mid = {2: 0.14, 3: 0.18, 4: 0.20, 5: 0.22, 6: 0.26}[tier]
    st_hi = {2: 0.22, 3: 0.26, 4: 0.30, 5: 0.32, 6: 0.34}[tier]
    hi_mask = mask & (luma > 125)
    mid_mask = mask & (~hi_mask)

    for m, (tr, tg, tb), st in [(mid_mask, (mr, mg, mb), st_mid), (hi_mask, (ar, ag, ab), st_hi)]:
        arr[m, 0] = np.clip(r[m] * (1 - st) + tr * st, 0, 255).astype(np.uint8)
        arr[m, 1] = np.clip(g[m] * (1 - st) + tg * st, 0, 255).astype(np.uint8)
        arr[m, 2] = np.clip(b[m] * (1 - st) + tb * st, 0, 255).astype(np.uint8)

    if tier >= 3:
        rim_c = hex_rgba(theme["hi"])
        h, w = a.shape
        new_arr = arr.copy()
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if a[y, x] > 0 and (a[y - 1, x] == 0 or a[y, x - 1] == 0):
                    if not is_skin[y, x] and luma[y, x] > 48:
                        new_arr[y, x] = (
                            int(arr[y, x, 0] * 0.4 + rim_c[0] * 0.6),
                            int(arr[y, x, 1] * 0.4 + rim_c[1] * 0.6),
                            int(arr[y, x, 2] * 0.4 + rim_c[2] * 0.6),
                            255,
                        )
        arr = new_arr

    return Image.fromarray(arr, mode="RGBA")


def px_circle(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int, color: tuple[int, int, int, int], dashed: bool = False) -> None:
    for deg in range(0, 360, 2):
        if dashed and (deg // 14) % 2 == 1:
            continue
        x = round(cx + math.cos(math.radians(deg)) * r)
        y = round(cy + math.sin(math.radians(deg)) * r)
        draw.point((x, y), fill=color)


def px_star(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int, fill: tuple[int, int, int, int], outline: tuple[int, int, int, int]) -> None:
    for dx in range(-r - 1, r + 2):
        for dy in range(-r - 1, r + 2):
            dist = abs(dx) + abs(dy)
            if (abs(dx) <= 1 and abs(dy) <= r) or (abs(dy) <= 1 and abs(dx) <= r):
                if dist <= r:
                    draw.point((cx + dx, cy + dy), fill=fill)
                elif dist == r + 1:
                    draw.point((cx + dx, cy + dy), fill=outline)
            elif dist <= r and abs(dx) == 2 and abs(dy) == 2:
                draw.point((cx + dx, cy + dy), fill=outline)


def build_evolved_sprite(base: Image.Image, class_id: str, tier: int) -> Image.Image:
    tinted = tint_sprite_for_tier(base, tier)
    if tier == 1:
        return tinted

    theme = TIER_THEMES[tier]
    behind = Image.new("RGBA", (NATIVE_W, NATIVE_H), (0, 0, 0, 0))
    front = Image.new("RGBA", (NATIVE_W, NATIVE_H), (0, 0, 0, 0))
    db = ImageDraw.Draw(behind)
    df = ImageDraw.Draw(front)

    dark_out = (10, 9, 13, 255)
    acc = hex_rgba(theme["accent"])
    hi = hex_rgba(theme["hi"])
    mid = hex_rgba(theme["mid"])

    if class_id == "mage":
        # Tier 2+: occult astrolabe sigil ring behind shoulders
        px_circle(db, 96, 86, 44 + tier * 2, acc, dashed=(tier < 4))
        if tier >= 3:
            px_circle(db, 96, 86, 36 + tier * 2, hi, dashed=True)
            for deg in range(0, 360, 45):
                rx = round(96 + math.cos(math.radians(deg)) * (44 + tier * 2))
                ry = round(86 + math.sin(math.radians(deg)) * (44 + tier * 2))
                px_star(db, rx, ry, 2, hi, dark_out)
        if tier >= 4:
            # Golden halo + crown gem above hood
            px_circle(db, 96, 56, 26, hi)
            px_star(df, 96, 28, 4, hi, dark_out)
        if tier >= 5:
            # Shaded pixel Grimoires floating beside robes
            stamp_pattern(front, GRIMOIRE_16X20, 18, 128, theme)
            stamp_pattern(front, GRIMOIRE_16X20, 146, 122, theme)
        if tier == 6:
            # Hand-pixeled feathered astral wings behind robes
            stamp_pattern(behind, WING_46X58, 16, 48, theme)
            stamp_pattern(behind, WING_46X58, 118, 48, theme, flip_x=True)
            px_star(df, 28, 72, 5, hi, dark_out)

    elif class_id == "strength":
        if tier >= 2:
            px_circle(db, 94, 96, 48 + tier * 2, mid, dashed=True)
        if tier >= 3:
            # Glowing eyes & carved steel helmet horns
            df.point((84, 62), fill=hi)
            df.point((96, 62), fill=hi)
            for side in (-1, 1):
                hx = 92 + side * 14
                for i in range(15):
                    db.line([(hx + side * i, 44 - i), (hx + side * i + side * 2, 47 - i)], fill=hi if i > 10 else acc)
                    db.point((hx + side * i, 43 - i), fill=dark_out)
        if tier >= 4:
            px_circle(db, 94, 96, 58, acc)
            px_star(df, 93, 22, 5, hi, dark_out)
        if tier >= 5:
            for sx, sy in [(22, 70), (156, 74), (26, 162), (154, 156)]:
                px_star(df, sx, sy, 3, acc, dark_out)
        if tier == 6:
            # Four floating iron halberds fanning behind the Titan
            stamp_pattern(behind, HALBERD_HEAD_13X34, 18, 18, theme, angle_deg=34)
            stamp_pattern(behind, HALBERD_HEAD_13X34, 128, 18, theme, angle_deg=-34)
            stamp_pattern(behind, HALBERD_HEAD_13X34, 46, 4, theme, angle_deg=15)
            stamp_pattern(behind, HALBERD_HEAD_13X34, 108, 4, theme, angle_deg=-15)

    elif class_id == "dex":
        if tier >= 2:
            px_circle(db, 92, 104, 50, acc, dashed=True)
        if tier >= 3:
            df.point((89, 64), fill=hi)
            df.point((100, 64), fill=hi)
            px_circle(db, 92, 104, 58, hi, dashed=True)
        if tier >= 4:
            px_star(df, 94, 28, 4, hi, dark_out)
        if tier >= 5:
            # Dithered Bloodmoon crescent behind rogue
            for dx in range(-44, 45):
                for dy in range(-44, 45):
                    d2 = dx * dx + dy * dy
                    if d2 <= 44 * 44 and d2 >= 36 * 36:
                        db.point((92 + dx, 94 + dy), fill=acc)
                    elif d2 < 36 * 36 and (dx + dy) % 2 == 0:
                        db.point((92 + dx, 94 + dy), fill=mid)
            stamp_pattern(behind, DAGGER_11X28, 22, 46, theme, angle_deg=38)
            stamp_pattern(behind, DAGGER_11X28, 134, 46, theme, angle_deg=-38)
        if tier == 6:
            # Eclipse core + feathered shadow wings + 5 crescent-halo daggers (never overlapping held daggers)
            for dx in range(-34, 35):
                for dy in range(-34, 35):
                    if dx * dx + dy * dy <= 34 * 34:
                        db.point((92 + dx, 94 + dy), fill=(9, 8, 14, 255))
            px_circle(db, 92, 94, 35, hi)
            stamp_pattern(behind, WING_46X58, 14, 54, theme)
            stamp_pattern(behind, WING_46X58, 120, 54, theme, flip_x=True)
            stamp_pattern(front, DAGGER_11X28, 86, 6, theme, angle_deg=0)
            stamp_pattern(behind, DAGGER_11X28, 28, 30, theme, angle_deg=42)
            stamp_pattern(behind, DAGGER_11X28, 130, 30, theme, angle_deg=-42)
            stamp_pattern(behind, DAGGER_11X28, 10, 74, theme, angle_deg=72)
            stamp_pattern(behind, DAGGER_11X28, 142, 74, theme, angle_deg=-72)

    out = Image.alpha_composite(behind, tinted)
    out = Image.alpha_composite(out, front)
    return out


def build_tarot_backdrop(class_id: str, tier: int) -> Image.Image:
    theme = TIER_THEMES[tier]
    c0 = np.array(hex_rgb(theme["bg0"]), dtype=np.float32)
    c1 = np.array(hex_rgb(theme["bg1"]), dtype=np.float32)
    c2 = np.array(hex_rgb(theme["glow"]), dtype=np.float32)

    yy, xx = np.mgrid[0:BACKDROP_H, 0:BACKDROP_W]
    cx, cy = BACKDROP_W / 2.0, BACKDROP_H * 0.42
    dist = np.sqrt(((xx - cx) / 82.0) ** 2 + ((yy - cy) / 92.0) ** 2)
    t = np.clip(1.0 - dist, 0.0, 1.0) ** 1.35

    bayer = BAYER_4X4[yy % 4, xx % 4]
    level = t * (1.25 + tier * 0.12)
    rgb = np.zeros((BACKDROP_H, BACKDROP_W, 3), dtype=np.uint8)

    use_c2 = level > (0.68 + bayer * 0.35)
    use_c1 = (~use_c2) & (level > (0.20 + bayer * 0.38))

    rgb[:, :] = c0.astype(np.uint8)
    rgb[use_c1] = c1.astype(np.uint8)
    rgb[use_c2] = c2.astype(np.uint8)

    img = Image.fromarray(rgb, mode="RGB").convert("RGBA")
    draw = ImageDraw.Draw(img)

    line_col = hex_rgba(theme["mid"], 195)
    hi_col = hex_rgba(theme["hi"], 215)
    draw.rectangle([10, 10, BACKDROP_W - 11, BACKDROP_H - 11], outline=line_col)
    draw.line([10, 44, 44, 10], fill=line_col)
    draw.line([BACKDROP_W - 11, 44, BACKDROP_W - 45, 10], fill=line_col)
    draw.polygon([(90, 24), (156, 98), (90, 172), (24, 98)], outline=line_col)
    if tier >= 3:
        px_circle(draw, 90, 96, 52, line_col, dashed=True)

    rng = np.random.default_rng(100 + tier * 17 + (0 if class_id == "mage" else 1 if class_id == "strength" else 2))
    for _ in range(12 + tier * 4):
        sx = int(rng.integers(14, BACKDROP_W - 14))
        sy = int(rng.integers(14, BACKDROP_H - 28))
        draw.point((sx, sy), fill=hi_col if rng.random() > 0.5 else line_col)

    return img


def draw_roman_pixel(draw: ImageDraw.ImageDraw, numeral: str, cx: int, cy: int, color: tuple[int, int, int, int], shadow: tuple[int, int, int, int]) -> None:
    glyphs = {
        "I": ["111", "010", "010", "010", "111"],
        "V": ["101", "101", "101", "101", "010"],
    }
    cols = [glyphs[ch] for ch in numeral]
    total_w = len(cols) * 4 - 1
    x0 = cx - total_w // 2
    y0 = cy - 2
    for idx, pat in enumerate(cols):
        gx = x0 + idx * 4
        for r, row in enumerate(pat):
            for c, bit in enumerate(row):
                if bit == "1":
                    draw.point((gx + c + 1, y0 + r + 1), fill=shadow)
                    draw.point((gx + c, y0 + r), fill=color)


def build_tarot_frame(tier: int) -> Image.Image:
    """Create a 220x320 ornate pixel-art Tarot card border with gothic corner filigree."""
    theme = TIER_THEMES[tier]
    img = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    out = (10, 9, 13, 255)
    dark = hex_rgba(theme["dark"])
    mid = hex_rgba(theme["mid"])
    light = hex_rgba(theme["light"])
    hi = hex_rgba(theme["hi"])
    acc = hex_rgba(theme["accent"])

    # Four border bars leaving clean window (x: 20..200, y: 34..276)
    d.rectangle([6, 8, FRAME_W - 7, 34], fill=dark, outline=out)
    d.rectangle([6, 276, FRAME_W - 7, FRAME_H - 9], fill=dark, outline=out)
    d.rectangle([6, 8, 20, FRAME_H - 9], fill=dark, outline=out)
    d.rectangle([FRAME_W - 21, 8, FRAME_W - 7, FRAME_H - 9], fill=dark, outline=out)

    # Multi-step beveled metallic framing lines
    d.rectangle([7, 9, FRAME_W - 8, FRAME_H - 10], outline=mid)
    d.rectangle([9, 11, FRAME_W - 10, FRAME_H - 12], outline=light)
    d.rectangle([19, 33, FRAME_W - 20, 277], outline=light)
    d.rectangle([20, 34, FRAME_W - 21, 276], outline=out)

    # Carved gothic side pillar notches & inner spikes
    step = max(10, 18 - tier * 2)
    for y in range(44, 266, step):
        d.rectangle([8, y, 17, y + 3], fill=mid, outline=out)
        d.line([(10, y + 1), (15, y + 1)], fill=hi)
        d.rectangle([FRAME_W - 18, y, FRAME_W - 9, y + 3], fill=mid, outline=out)
        d.line([(FRAME_W - 16, y + 1), (FRAME_W - 11, y + 1)], fill=hi)
        if tier >= 3:
            d.polygon([(20, y), (24, y + 2), (20, y + 4)], fill=light, outline=out)
            d.polygon([(FRAME_W - 21, y), (FRAME_W - 25, y + 2), (FRAME_W - 21, y + 4)], fill=light, outline=out)

    # Stamp hand-pixeled 26x26 Gothic Filigree Corners onto all 4 corners!
    stamp_pattern(img, GOTHIC_CORNER_26, 4, 6, theme)
    stamp_pattern(img, GOTHIC_CORNER_26, FRAME_W - 30, 6, theme, flip_x=True)
    stamp_pattern(img, GOTHIC_CORNER_26, 4, FRAME_H - 32, theme, flip_y=True)
    stamp_pattern(img, GOTHIC_CORNER_26, FRAME_W - 30, FRAME_H - 32, theme, flip_x=True, flip_y=True)

    # Top Pointed Gothic Roman Numeral Crest (I..VI)
    arch_cx = FRAME_W // 2
    d.polygon(
        [(arch_cx - 26, 29), (arch_cx - 18, 5), (arch_cx + 18, 5), (arch_cx + 26, 29)],
        fill=dark,
        outline=out,
    )
    d.polygon(
        [(arch_cx - 23, 27), (arch_cx - 16, 7), (arch_cx + 16, 7), (arch_cx + 23, 27)],
        outline=hi,
    )
    if tier >= 4:
        for side in (-1, 1):
            d.line([(arch_cx + side * 26, 15), (arch_cx + side * 52, 11)], fill=hi)
            d.line([(arch_cx + side * 26, 19), (arch_cx + side * 44, 19)], fill=light)
            px_star(d, arch_cx + side * 54, 11, 2, acc, out)
    draw_roman_pixel(d, theme["roman"], arch_cx, 17, hi, out)

    # Bottom Ribbon Nameplate Plaque
    d.rectangle([28, 280, FRAME_W - 29, 307], fill=(14, 12, 17, 255), outline=out)
    d.rectangle([30, 282, FRAME_W - 31, 305], outline=light)
    d.rectangle([32, 284, FRAME_W - 33, 303], outline=mid)
    for side in (-1, 1):
        rx = 28 if side == -1 else FRAME_W - 29
        d.polygon([(rx, 283), (rx + side * 12, 283), (rx + side * 8, 293), (rx + side * 12, 303), (rx, 303)], fill=mid, outline=out)

    return img


def build_pathway_seal(class_id: str) -> Image.Image:
    img = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    out = (10, 9, 13, 255)

    if class_id == "mage":
        c1, c2 = hex_rgba("#78a6ff"), hex_rgba("#dbe9ff")
        px_circle(d, 24, 24, 20, c1)
        px_circle(d, 24, 24, 16, c2, dashed=True)
        d.polygon([(24, 3), (28, 18), (45, 24), (28, 30), (24, 45), (20, 30), (3, 24), (20, 18)], fill=c1, outline=out)
        d.ellipse([16, 18, 32, 30], fill=out, outline=c2)
        d.rectangle([22, 21, 26, 27], fill=c2)
    elif class_id == "strength":
        c1, c2 = hex_rgba("#e08e55"), hex_rgba("#ffe4c4")
        d.polygon([(10, 10), (38, 10), (36, 30), (24, 43), (12, 30)], fill=c1, outline=out)
        d.polygon([(13, 13), (35, 13), (33, 28), (24, 39), (15, 28)], fill=out, outline=c2)
        d.line([(24, 4), (24, 44)], fill=c2, width=2)
        d.line([(16, 14), (32, 14)], fill=c2, width=2)
        d.polygon([(16, 9), (19, 4), (24, 7), (29, 4), (32, 9)], fill=c2, outline=out)
    else:
        c1, c2 = hex_rgba("#52d1b2"), hex_rgba("#d8fff6")
        px_circle(d, 24, 24, 19, c1)
        d.ellipse([10, 10, 38, 38], fill=c1, outline=out)
        d.ellipse([16, 10, 42, 34], fill=(0, 0, 0, 0))
        d.line([(8, 40), (40, 8)], fill=c2, width=2)
        d.line([(40, 40), (8, 8)], fill=c2, width=2)
        px_star(d, 24, 24, 4, c2, out)

    return img


def save_with_x3(img: Image.Image, native_path: Path, x3_path: Path) -> None:
    native_path.parent.mkdir(parents=True, exist_ok=True)
    x3_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(native_path)
    upscaled = img.resize((img.width * 3, img.height * 3), Image.Resampling.NEAREST)
    upscaled.save(x3_path)


def main() -> None:
    x3_dir = SPRITES_DIR / "x3"
    for class_id, path in RAW_SOURCES.items():
        base = extract_clean_pixel_sprite(class_id, path)
        for tier in range(1, 7):
            evolved = build_evolved_sprite(base, class_id, tier)
            save_with_x3(
                evolved,
                CLASSES_DIR / f"{class_id}_t{tier}.png",
                x3_dir / "classes" / f"{class_id}_t{tier}.png",
            )
            backdrop = build_tarot_backdrop(class_id, tier)
            save_with_x3(
                backdrop,
                BACKDROPS_DIR / f"{class_id}_t{tier}.png",
                x3_dir / "backdrops" / f"{class_id}_t{tier}.png",
            )
        seal = build_pathway_seal(class_id)
        save_with_x3(seal, SEALS_DIR / f"{class_id}.png", x3_dir / "seals" / f"{class_id}.png")

    for tier in range(1, 7):
        frame = build_tarot_frame(tier)
        save_with_x3(frame, FRAMES_DIR / f"tier_{tier}.png", x3_dir / "frames" / f"tier_{tier}.png")

    print("Built all refined pixel-art sprites, frames, backdrops, and seals (1x + 3x)!")


if __name__ == "__main__":
    main()

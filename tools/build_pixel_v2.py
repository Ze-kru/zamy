"""
v2 Pixel-Art Sprite & Card Asset Engine (72x96 full-body sprites,
minimal gothic filigree Tarot borders, and pixel-art achievement badges).

Inspired directly by Z:\\main game\\ref:
- Crimson-Plumed Knight / 1062497737096748324 / Pixel Knight / 2D RPG Asset Pack
- 1075656692262246424 (minimal dark crimson/gold gothic frame)
- Deep mountain ore (crisp 24x24 achievement/relic pixel icons)
"""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "pixel_v2"

SPRITE_W, SPRITE_H = 72, 96
BADGE_SIZE = 24
FRAME_W, FRAME_H = 110, 154

TIER_PALETTES = {
    1: {
        "roman": "I",
        "out": "#0d0b10",
        "bg0": "#0c0b0e",
        "bg1": "#17151c",
        "frame_d": "#242129",
        "frame_m": "#4c4854",
        "frame_l": "#8c8696",
        "accent": "#8aa8d6",
        "glow": "#3a5785",
        "hi": "#dce6f7",
    },
    2: {
        "roman": "II",
        "out": "#0b0e0d",
        "bg0": "#0a0e0d",
        "bg1": "#12211e",
        "frame_d": "#1a2e29",
        "frame_m": "#34695d",
        "frame_l": "#66b8a4",
        "accent": "#5ee0be",
        "glow": "#236b59",
        "hi": "#d6fff4",
    },
    3: {
        "roman": "III",
        "out": "#0a0c12",
        "bg0": "#0a0c14",
        "bg1": "#131c33",
        "frame_d": "#1a2645",
        "frame_m": "#375699",
        "frame_l": "#6a95ed",
        "accent": "#7ab3ff",
        "glow": "#2a4f9c",
        "hi": "#e0edff",
    },
    4: {
        "roman": "IV",
        "out": "#120e09",
        "bg0": "#0e0b08",
        "bg1": "#21180d",
        "frame_d": "#362712",
        "frame_m": "#8a6224",
        "frame_l": "#d9a74a",
        "accent": "#f5cc6c",
        "glow": "#8f6218",
        "hi": "#fff3cf",
    },
    5: {
        "roman": "V",
        "out": "#12090c",
        "bg0": "#0f080a",
        "bg1": "#261016",
        "frame_d": "#3b151f",
        "frame_m": "#8f243b",
        "frame_l": "#db4b68",
        "accent": "#ff6b86",
        "glow": "#8c1931",
        "hi": "#ffd9e0",
    },
    6: {
        "roman": "VI",
        "out": "#0d0914",
        "bg0": "#0b0912",
        "bg1": "#1e1533",
        "frame_d": "#2e204d",
        "frame_m": "#7851b8",
        "frame_l": "#deb24e",
        "accent": "#cfa3ff",
        "glow": "#5e36a8",
        "hi": "#fff4cc",
    },
}


def rgba(hex_str: str, a: int = 255) -> tuple[int, int, int, int]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def darken(hex_str: str, factor: float = 0.6) -> tuple[int, int, int, int]:
    r, g, b, a = rgba(hex_str)
    return (max(0, int(r * factor)), max(0, int(g * factor)), max(0, int(b * factor)), a)


def add_pixel_outline(img: Image.Image, outline_col: tuple[int, int, int, int]) -> Image.Image:
    """Apply crisp 1px 4-neighbor pixel outline around non-transparent pixels."""
    w, h = img.size
    px = img.load()
    out = img.copy()
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0:
                        opx[x, y] = outline_col
                        break
    return out


def shade_rect(
    d: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    dark: tuple[int, int, int, int],
    mid: tuple[int, int, int, int],
    hi: tuple[int, int, int, int],
) -> None:
    """Draw a 3-tone pixel-shaded block (top-left lit, bottom-right shaded)."""
    if x1 < x0 or y1 < y0:
        return
    d.rectangle([x0, y0, x1, y1], fill=mid)
    d.line([(x0, y0), (x1, y0)], fill=hi)
    d.line([(x0, y0), (x0, y1)], fill=hi)
    d.line([(x0, y1), (x1, y1)], fill=dark)
    d.line([(x1, y0), (x1, y1)], fill=dark)


def px_ellip(
    d: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    rx: int,
    ry: int,
    dark: tuple[int, int, int, int],
    mid: tuple[int, int, int, int],
    hi: tuple[int, int, int, int],
) -> None:
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            val = ((x - cx) / max(1, rx)) ** 2 + ((y - cy) / max(1, ry)) ** 2
            if val <= 1.0:
                if (x - cx) + (y - cy) < -(rx + ry) * 0.25:
                    d.point((x, y), fill=hi)
                elif (x - cx) + (y - cy) > (rx + ry) * 0.35:
                    d.point((x, y), fill=dark)
                else:
                    d.point((x, y), fill=mid)


def draw_pixel_flame(d: ImageDraw.ImageDraw, cx: int, cy: int, c_out: tuple[int, int, int, int], c_mid: tuple[int, int, int, int], c_hi: tuple[int, int, int, int], scale: int = 1) -> None:
    pat = [
        "....1....",
        "...121...",
        "..12321..",
        ".123321..",
        ".1233321.",
        "12333321.",
        "12322321.",
        ".122221..",
        "..1111...",
    ]
    cols = {"1": c_out, "2": c_mid, "3": c_hi}
    h = len(pat)
    w = len(pat[0])
    x0 = cx - (w * scale) // 2
    y0 = cy - (h * scale) // 2
    for r, row in enumerate(pat):
        for c, ch in enumerate(row):
            if ch in cols:
                d.rectangle([x0 + c * scale, y0 + r * scale, x0 + (c + 1) * scale - 1, y0 + (r + 1) * scale - 1], fill=cols[ch])


def draw_winged_halo(d: ImageDraw.ImageDraw, cx: int, cy: int, tier: int, pal: dict[str, str]) -> None:
    acc = rgba(pal["accent"])
    hi = rgba(pal["hi"])
    glow = rgba(pal["glow"])
    # Crisp pixel halo / eclipse ring behind head
    r = 16 + (tier - 3) * 2
    for deg in range(0, 360, 4):
        px = round(cx + math.cos(math.radians(deg)) * r)
        py = round(cy + math.sin(math.radians(deg)) * r)
        d.point((px, py), fill=hi if deg % 24 == 0 else acc)
    if tier >= 5:
        # Pixel feathered wing silhouettes (3 curved tiers per side)
        for side in (-1, 1):
            for f in range(3):
                fy0 = cy + 6 + f * 6
                length = 18 - f * 3
                for step in range(length):
                    wx = cx + side * (11 + step)
                    wy = fy0 - int(math.sin(step / length * 1.4) * (6 - f))
                    d.point((wx, wy), fill=hi if step > length - 4 else acc)
                    d.point((wx, wy + 1), fill=glow)
                    d.point((wx, wy + 2), fill=glow)


def build_mage_sprite(tier: int) -> Image.Image:
    """72x96 Full-body Pixel-Art Mage evolving from Apprentice (T1) to Celestial Magus (T6)."""
    pal = TIER_PALETTES[tier]
    img = Image.new("RGBA", (SPRITE_W, SPRITE_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Class robe palette per tier (rich dark-fantasy tones)
    robe_colors = {
        1: ("#1e2436", "#313c59", "#4f628f", "#8aa8d6"),   # Slate-indigo apprentice
        2: ("#172b28", "#264d47", "#3d7a70", "#6de0c6"),   # Verdigris weaver
        3: ("#15203d", "#243b73", "#3e64ba", "#8abaff"),   # Astral blue conjurer
        4: ("#2b2114", "#4d381d", "#966d2e", "#ffd97d"),   # Solar white/gold archmage
        5: ("#240e14", "#4d1724", "#8a243b", "#ff6b86"),   # Crimson voidcaster
        6: ("#1b1230", "#382263", "#7145b8", "#ffe494"),   # Celestial violet & gold
    }[tier]
    rd, rm, rl, trim = [rgba(c) for c in robe_colors]
    skin_d, skin_m, skin_h = rgba("#9c7258"), rgba("#cca080"), rgba("#edd0b4")
    wood_d, wood_m, wood_h = rgba("#3b2618"), rgba("#69442a"), rgba("#9c6d48")
    cx, base_y = 38, 86

    # Back aura/halo for Tier 3+
    if tier >= 3:
        draw_winged_halo(d, cx, 30, tier, pal)

    # Flowing cloak tail behind legs (wider at higher tiers)
    cloak_w = 11 + tier * 2
    d.polygon([(cx - 8, 42), (cx + 8, 42), (cx + cloak_w, base_y), (cx - cloak_w, base_y)], fill=rd)

    # Boots / Feet
    shade_rect(d, cx - 7, 79, cx - 2, 85, rgba("#1a1518"), rgba("#33292e"), rgba("#54454d"))
    shade_rect(d, cx + 2, 79, cx + 7, 85, rgba("#1a1518"), rgba("#33292e"), rgba("#54454d"))

    # Lower Robe Skirt + Trim + Sash
    d.polygon([(cx - 9, 54), (cx + 9, 54), (cx + 12 + tier // 2, 82), (cx - 12 - tier // 2, 82)], fill=rm)
    d.line([(cx - 11, 81), (cx + 11, 81)], fill=trim)
    d.line([(cx, 55), (cx, 81)], fill=rd)
    if tier >= 2:
        d.line([(cx - 1, 56), (cx - 1, 80)], fill=trim)

    # Torso Robe + Belt + Cross-straps / Stole
    shade_rect(d, cx - 8, 39, cx + 8, 55, rd, rm, rl)
    # Center stole / runes
    d.rectangle([cx - 2, 40, cx + 2, 55], fill=trim if tier >= 4 else rl)
    # Belt
    d.rectangle([cx - 8, 53, cx + 8, 55], fill=wood_d)
    d.rectangle([cx - 2, 52, cx + 2, 56], fill=trim)

    # Shoulder Mantle (expands with fur/gold plates at Tier 3+)
    mantle_w = 10 + (tier // 2) * 2
    d.polygon([(cx - mantle_w, 42), (cx, 36), (cx + mantle_w, 42), (cx + mantle_w - 2, 47), (cx - mantle_w + 2, 47)], fill=rl)
    d.line([(cx - mantle_w, 42), (cx + mantle_w, 42)], fill=trim)
    if tier >= 5:
        # Fur / rune collar spikes
        for sx in range(cx - 10, cx + 11, 3):
            d.point((sx, 36), fill=rgba(pal["hi"]))

    # Head & Hood (Tier 1-3 shadowed mysterious eyes; Tier 4-6 arcane visage or crowned hood)
    px_ellip(d, cx, 26, 9, 10, rd, rm, rl)
    d.polygon([(cx - 7, 18), (cx + 2, 13), (cx + 8, 19)], fill=rl)  # pointed hood tip
    # Hood interior shadow
    d.ellipse([cx - 6, 21, cx + 5, 34], fill=rgba("#0a080e"))
    if tier <= 3:
        # Glowing pixel eyes inside shadow
        d.rectangle([cx - 4, 26, cx - 3, 27], fill=rgba(pal["hi"]))
        d.rectangle([cx + 1, 26, cx + 2, 27], fill=rgba(pal["hi"]))
    else:
        # Lower jaw / pale face glimpsed beneath ornate golden-trimmed hood
        d.rectangle([cx - 4, 28, cx + 3, 33], fill=skin_m)
        d.rectangle([cx - 3, 32, cx + 2, 33], fill=skin_d)
        d.rectangle([cx - 4, 25, cx - 3, 26], fill=rgba(pal["hi"]))
        d.rectangle([cx + 1, 25, cx + 2, 26], fill=rgba(pal["hi"]))
        # Crown circlet above brow
        d.line([(cx - 7, 20), (cx + 7, 20)], fill=trim)
        d.rectangle([cx - 1, 17, cx + 1, 20], fill=rgba(pal["hi"]))

    # Right Arm holding Staff (left side of sprite x ~ 17..24)
    shade_rect(d, cx - 15, 42, cx - 10, 52, rd, rm, rl)
    d.rectangle([cx - 17, 49, cx - 14, 52], fill=skin_m)  # hand

    # Staff (grows from simple wood wand to grand astral/solar/celestial staff)
    staff_x = 20
    staff_col = trim if tier >= 4 else wood_m
    staff_hi = rgba(pal["hi"]) if tier >= 4 else wood_h
    d.line([(staff_x, 22), (staff_x + 2, 85)], fill=staff_col, width=2)
    d.line([(staff_x, 22), (staff_x + 2, 85)], fill=staff_hi, width=1)
    # Staff Head / Crystal Orb
    orb_r = 3 + (tier // 2)
    px_ellip(d, staff_x, 19, orb_r, orb_r, rgba(pal["glow"]), rgba(pal["accent"]), rgba(pal["hi"]))
    if tier >= 3:
        d.line([(staff_x - 5, 22), (staff_x + 5, 22)], fill=trim)
        d.point((staff_x - 5, 19), fill=trim)
        d.point((staff_x + 5, 19), fill=trim)

    # Left Arm casting spell / holding flame or tome (right side of sprite x ~ 49..58)
    shade_rect(d, cx + 9, 42, cx + 15, 51, rd, rm, rl)
    d.rectangle([cx + 14, 46, cx + 17, 49], fill=skin_h)
    if tier >= 2:
        draw_pixel_flame(d, cx + 17, 38, rgba(pal["glow"]), rgba(pal["accent"]), rgba(pal["hi"]), scale=1)

    # Add 1px crisp dark silhouette outline
    outlined = add_pixel_outline(img, rgba(pal["out"]))
    return outlined


def build_strength_sprite(tier: int) -> Image.Image:
    """72x96 Full-body Pixel-Art Strength Knight evolving from Iron Squire (T1) to Abyssal Titan (T6)."""
    pal = TIER_PALETTES[tier]
    img = Image.new("RGBA", (SPRITE_W, SPRITE_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Armor steel ramp per tier
    armor_ramps = {
        1: ("#2b292e", "#57535c", "#8e8994", "#6e4c36"),   # Rusted iron + leather
        2: ("#1d2e2b", "#3a5c56", "#669c92", "#4b8568"),   # Tempered jade steel
        3: ("#242d40", "#4d6185", "#93aed9", "#b83548"),   # Crimson-plumed knight steel (ref!)
        4: ("#3d2e14", "#8a6728", "#e3b857", "#f7f1e1"),   # Golden order plate
        5: ("#2e1318", "#5c242d", "#9e404d", "#ff4a5a"),   # Blood-iron & crimson aura
        6: ("#16192b", "#2a3357", "#576aa6", "#5ec4ff"),   # Abyssal dark knight + blue rune blade (ref 1062497!)
    }[tier]
    ad, am, ah, cape_c = [rgba(c) for c in armor_ramps]
    skin_d, skin_m, skin_h = rgba("#8a614a"), rgba("#ba8a6e"), rgba("#deb499")
    cx, base_y = 36, 86

    # Flowing Back Cape + Plume
    cape_w = 13 + tier * 2
    d.polygon([(cx - 10, 38), (cx + 10, 38), (cx + cape_w, base_y - 2), (cx - cape_w + 4, base_y)], fill=darken(armor_ramps[3], 0.72))
    if tier >= 3:
        # Flowing helmet plume (inspired by Crimson-Plumed Knight & 1062497)
        for i in range(16):
            px = cx + 3 + i
            py = 14 + int(math.sin(i * 0.35) * 4) + i // 3
            d.rectangle([px, py, px + 2, py + 3], fill=cape_c)
            d.point((px, py), fill=rgba(pal["hi"]))

    # Armored Greaves & Sabatons (wide heroic stance!)
    shade_rect(d, cx - 10, 62, cx - 4, 82, ad, am, ah)
    shade_rect(d, cx + 4, 62, cx + 10, 82, ad, am, ah)
    # Boots
    shade_rect(d, cx - 12, 81, cx - 3, 85, ad, am, ah)
    shade_rect(d, cx + 3, 81, cx + 12, 85, ad, am, ah)
    # Knee guards
    d.rectangle([cx - 10, 68, cx - 4, 71], fill=ah)
    d.rectangle([cx + 4, 68, cx + 10, 71], fill=ah)

    # Tassets & Tabard
    d.polygon([(cx - 10, 56), (cx + 10, 56), (cx + 12, 68), (cx - 12, 68)], fill=ad)
    d.rectangle([cx - 3, 56, cx + 3, 75], fill=cape_c)

    # Heavy Breastplate + Belt
    shade_rect(d, cx - 10, 36, cx + 10, 56, ad, am, ah)
    # Chest highlight / Rune core at Tier 5-6
    d.line([(cx - 5, 41), (cx + 5, 41)], fill=ah)
    if tier >= 4:
        d.rectangle([cx - 2, 43, cx + 2, 47], fill=rgba(pal["accent"]))
        d.point((cx, 45), fill=rgba(pal["hi"]))
    d.rectangle([cx - 10, 54, cx + 10, 56], fill=rgba("#2b1e16"))
    d.rectangle([cx - 2, 53, cx + 2, 57], fill=rgba(pal["accent"]))

    # Layered Pauldrons (grow spiked crests at Tier 3+)
    pw = 6 + (tier // 2)
    px_ellip(d, cx - 12, 39, pw, 5, ad, am, ah)
    px_ellip(d, cx + 12, 39, pw, 5, ad, am, ah)
    if tier >= 3:
        d.polygon([(cx - 16, 36), (cx - 20, 31), (cx - 11, 35)], fill=ah)
        d.polygon([(cx + 16, 36), (cx + 20, 31), (cx + 11, 35)], fill=ah)

    # Helmet (T1 open kettle helm -> T2+ full visored knight helm -> T5+ horned helm)
    px_ellip(d, cx, 24, 8, 9, ad, am, ah)
    if tier == 1:
        # Visible face under iron cap
        d.rectangle([cx - 4, 23, cx + 4, 31], fill=skin_m)
        d.rectangle([cx - 4, 22, cx + 4, 24], fill=ad)
        d.point((cx - 2, 26), fill=rgba("#120e10"))
        d.point((cx + 2, 26), fill=rgba("#120e10"))
    else:
        # Visor slit
        d.rectangle([cx - 5, 23, cx + 5, 26], fill=rgba("#0a080d"))
        d.line([(cx, 20), (cx, 31)], fill=ah)
        if tier >= 3:
            # Glowing eyes behind visor
            d.point((cx - 3, 24), fill=rgba(pal["hi"]))
            d.point((cx + 2, 24), fill=rgba(pal["hi"]))
        if tier >= 5:
            # Crown horns
            d.polygon([(cx - 6, 18), (cx - 11, 10), (cx - 3, 16)], fill=ah)
            d.polygon([(cx + 6, 18), (cx + 11, 10), (cx + 3, 16)], fill=ah)

    # Right Hand Weapon: Greatsword held upright or resting dramatically (left side of sprite)
    wx = 16
    shade_rect(d, cx - 15, 43, cx - 11, 53, ad, am, ah)  # arm
    blade_len = 26 + tier * 3
    blade_mid = rgba(pal["accent"]) if tier >= 5 else ah
    blade_hi = rgba(pal["hi"])
    # Blade
    d.polygon([(wx - 2, 54), (wx + 2, 54), (wx + 2, 54 - blade_len), (wx, 54 - blade_len - 4), (wx - 2, 54 - blade_len)], fill=blade_mid)
    d.line([(wx, 53), (wx, 54 - blade_len - 2)], fill=blade_hi)
    # Crossguard + Pommel
    d.rectangle([wx - 6, 54, wx + 6, 56], fill=rgba(pal["accent"]) if tier >= 4 else am)
    d.rectangle([wx - 1, 57, wx + 1, 63], fill=rgba("#3d281c"))

    # Left Hand Shield (right side of sprite)
    sx, sy = cx + 14, 53
    if tier == 1:
        px_ellip(d, sx, sy, 7, 7, ad, am, ah)
        d.rectangle([sx - 1, sy - 1, sx + 1, sy + 1], fill=ah)
    else:
        # Kite / Tower shield with emblem
        d.polygon([(sx - 7, sy - 10), (sx + 7, sy - 10), (sx + 6, sy + 4), (sx, sy + 13), (sx - 6, sy + 4)], fill=ad)
        d.polygon([(sx - 5, sy - 8), (sx + 5, sy - 8), (sx + 4, sy + 3), (sx, sy + 10), (sx - 4, sy + 3)], fill=am)
        d.line([(sx, sy - 6), (sx, sy + 8)], fill=rgba(pal["accent"]))
        d.line([(sx - 4, sy - 2), (sx + 4, sy - 2)], fill=rgba(pal["accent"]))

    return add_pixel_outline(img, rgba(pal["out"]))


def build_dex_sprite(tier: int) -> Image.Image:
    """72x96 Full-body Pixel-Art Dex Rogue evolving from Shadow Initiate (T1) to Eclipse Sovereign (T6)."""
    pal = TIER_PALETTES[tier]
    img = Image.new("RGBA", (SPRITE_W, SPRITE_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    garb_ramps = {
        1: ("#1d2421", "#2f3d37", "#4c6359", "#78573c"),   # Slate-green leather rogue
        2: ("#142921", "#224d3d", "#377d64", "#5ee0be"),   # Phantom jade scout
        3: ("#141d2e", "#223454", "#3b5991", "#7ab3ff"),   # Tempest blue shinobi
        4: ("#241d16", "#423324", "#7a5b3a", "#f5cc6c"),   # Gilded mirage assassin
        5: ("#211016", "#451b28", "#7d2c42", "#ff5e7a"),   # Bloodmoon stalker
        6: ("#14111c", "#272038", "#4f4073", "#cfa3ff"),   # Eclipse sovereign
    }[tier]
    gd, gm, gl, sash = [rgba(c) for c in garb_ramps]
    skin_m, skin_h = rgba("#c79b7b"), rgba("#ebd0b8")
    cx, base_y = 36, 86

    # Tier 3+: Swirling eclipse/gale ring behind agile stance
    if tier >= 3:
        draw_winged_halo(d, cx, 34, tier, pal)

    # Billowing Scarf / Shadow Cloak Tails
    scarf_len = 12 + tier * 2
    d.polygon([(cx + 4, 34), (cx + 12 + scarf_len // 2, 40), (cx + 10 + scarf_len // 2, 54 + tier * 2), (cx + 2, 46)], fill=sash)
    d.polygon([(cx - 10, 42), (cx + 8, 42), (cx + 14, base_y - 4), (cx - 14, base_y - 4)], fill=gd)

    # Dynamic Agile Legs & Tall Rogue Boots
    d.polygon([(cx - 9, 56), (cx - 3, 56), (cx - 7, 84), (cx - 13, 84)], fill=gd)
    d.polygon([(cx + 3, 56), (cx + 9, 56), (cx + 13, 84), (cx + 7, 84)], fill=gd)
    shade_rect(d, cx - 14, 74, cx - 7, 85, gd, gm, gl)
    shade_rect(d, cx + 7, 74, cx + 14, 85, gd, gm, gl)

    # Brigandine Torso + Crossed Leather Straps
    shade_rect(d, cx - 7, 37, cx + 7, 56, gd, gm, gl)
    d.line([(cx - 7, 38), (cx + 7, 54)], fill=sash)
    d.line([(cx + 7, 38), (cx - 7, 54)], fill=sash)
    d.rectangle([cx - 7, 54, cx + 7, 56], fill=rgba("#2b1e16"))
    d.rectangle([cx - 2, 53, cx + 2, 57], fill=rgba(pal["accent"]))

    # Light Pauldrons / Mantle
    px_ellip(d, cx - 9, 39, 4, 4, gd, gm, gl)
    px_ellip(d, cx + 9, 39, 4, 4, gd, gm, gl)

    # Hooded Head + Half-Mask
    px_ellip(d, cx, 26, 8, 9, gd, gm, gl)
    d.polygon([(cx - 6, 18), (cx, 13), (cx + 6, 18)], fill=gl)
    # Eyes & Mask
    d.rectangle([cx - 5, 22, cx + 5, 27], fill=skin_m)
    d.rectangle([cx - 5, 27, cx + 5, 33], fill=gd)  # half-mask
    d.line([(cx - 4, 27), (cx + 4, 27)], fill=sash)
    eye_col = rgba(pal["hi"]) if tier >= 3 else rgba("#141218")
    d.rectangle([cx - 4, 24, cx - 2, 25], fill=eye_col)
    d.rectangle([cx + 2, 24, cx + 4, 25], fill=eye_col)
    if tier >= 4:
        # Crown sigil / masque ornament
        d.rectangle([cx - 1, 18, cx + 1, 21], fill=rgba(pal["hi"]))

    # Twin Blades (grow from short daggers to glowing curved twin blades / katana)
    blade_len = 13 + tier * 2
    b_mid = rgba(pal["accent"]) if tier >= 3 else rgba("#a6b0bd")
    b_hi = rgba(pal["hi"]) if tier >= 3 else rgba("#eef2f7")

    # Left hand blade (angled outward-up)
    shade_rect(d, cx - 14, 43, cx - 10, 50, gd, gm, gl)
    d.rectangle([cx - 15, 49, cx - 12, 52], fill=skin_h)
    for step in range(blade_len):
        bx = cx - 14 - step // 2
        by = 48 - step
        d.point((bx, by), fill=b_hi)
        d.point((bx + 1, by), fill=b_mid)

    # Right hand blade (angled outward-down/up)
    shade_rect(d, cx + 10, 43, cx + 14, 50, gd, gm, gl)
    d.rectangle([cx + 12, 49, cx + 15, 52], fill=skin_h)
    for step in range(blade_len):
        bx = cx + 14 + step // 2
        by = 48 - step
        d.point((bx, by), fill=b_hi)
        d.point((bx - 1, by), fill=b_mid)

    return add_pixel_outline(img, rgba(pal["out"]))


def build_minimal_tarot_frame(tier: int) -> Image.Image:
    """
    110x154 crisp pixel-art Minimal Gothic Frame inspired by 1075656692262246424.jpg & Blank Chic Tarot.
    Thin delicate pixel border with ornate filigree corners and Roman numeral crest.
    """
    pal = TIER_PALETTES[tier]
    img = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    out = rgba(pal["out"])
    fd = rgba(pal["frame_d"])
    fm = rgba(pal["frame_m"])
    fl = rgba(pal["frame_l"])
    hi = rgba(pal["hi"])
    acc = rgba(pal["accent"])

    # Delicate double-hairline border (minimal, never bulky!)
    d.rectangle([4, 6, FRAME_W - 5, FRAME_H - 7], outline=out)
    d.rectangle([5, 7, FRAME_W - 6, FRAME_H - 8], outline=fl)
    d.rectangle([6, 8, FRAME_W - 7, FRAME_H - 9], outline=fd)
    d.rectangle([8, 10, FRAME_W - 9, FRAME_H - 11], outline=fm)

    # Ornate corner pixel filigree flourishes (mirrored on all 4 corners)
    corner_pat = [
        "HHHHHHHHH..",
        "HMMMMMMML..",
        "HMDAAADMO..",
        "HMDAHADMO..",
        "HMDAAADMO..",
        "HMMMMMML...",
        "HMLLLLMO...",
        "HML.OOO....",
        "HML........",
        "OOO........",
    ]
    cmap = {"O": out, "H": hi, "L": fl, "M": fm, "D": fd, "A": acc}
    c_img = Image.new("RGBA", (11, 10), (0, 0, 0, 0))
    cpx = c_img.load()
    for r, row in enumerate(corner_pat):
        for c, ch in enumerate(row):
            if ch in cmap:
                cpx[c, r] = cmap[ch]

    img.alpha_composite(c_img, (2, 4))
    img.alpha_composite(c_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (FRAME_W - 13, 4))
    img.alpha_composite(c_img.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (2, FRAME_H - 14))
    img.alpha_composite(c_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT).transpose(Image.Transpose.FLIP_TOP_BOTTOM), (FRAME_W - 13, FRAME_H - 14))

    # Top Roman numeral crest badge
    cx = FRAME_W // 2
    d.polygon([(cx - 14, 12), (cx - 10, 2), (cx + 10, 2), (cx + 14, 12)], fill=fd, outline=out)
    d.polygon([(cx - 12, 11), (cx - 9, 3), (cx + 9, 3), (cx + 12, 11)], outline=hi)
    glyphs = {"I": ["111", "010", "010", "010", "111"], "V": ["101", "101", "101", "101", "010"]}
    cols = [glyphs[ch] for ch in pal["roman"]]
    tw = len(cols) * 4 - 1
    gx0 = cx - tw // 2
    for idx, pat in enumerate(cols):
        for r, row in enumerate(pat):
            for c, bit in enumerate(row):
                if bit == "1":
                    d.point((gx0 + idx * 4 + c, 5 + r), fill=hi)

    # Side mid-point diamond ornaments
    my = FRAME_H // 2
    for sx in (5, FRAME_W - 6):
        d.polygon([(sx, my - 4), (sx + 3, my), (sx, my + 4), (sx - 3, my)], fill=acc, outline=out)

    return img


def build_achievement_badges() -> None:
    """24x24 pixel-art RPG Achievement Badges (inspired by Deep mountain ore.jpg)."""
    badges_dir = OUT_DIR / "badges"
    badges_dir.mkdir(parents=True, exist_ok=True)
    out = (10, 9, 13, 255)

    # 1) Empty locked slot icon (subtle recessed diamond)
    empty = Image.new("RGBA", (BADGE_SIZE, BADGE_SIZE), (0, 0, 0, 0))
    ed = ImageDraw.Draw(empty)
    ed.polygon([(12, 5), (19, 12), (12, 19), (5, 12)], outline=(72, 66, 60, 180))
    ed.point((12, 12), fill=(72, 66, 60, 180))
    empty.resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "empty_x3.png")

    # 2) Starter Pact Badge ("First Oath" — golden wax scroll seal)
    pact = Image.new("RGBA", (BADGE_SIZE, BADGE_SIZE), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pact)
    px_ellip(pd, 12, 11, 7, 7, rgba("#7a4d12"), rgba("#d49b35"), rgba("#ffea99"))
    pd.polygon([(9, 16), (9, 22), (11, 20), (13, 22), (13, 16)], fill=rgba("#b82c43"))
    pd.polygon([(11, 16), (11, 22), (13, 20), (15, 22), (15, 16)], fill=rgba("#db3b56"))
    pd.rectangle([10, 9, 14, 13], fill=rgba("#fff6cc"))
    add_pixel_outline(pact, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "first_oath_x3.png")

    # 3) Class Ascension Badge (Awakened Gem — earned at Lv 20+)
    gem = Image.new("RGBA", (BADGE_SIZE, BADGE_SIZE), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gem)
    gd.polygon([(12, 3), (19, 10), (16, 20), (8, 20), (5, 10)], fill=rgba("#379e88"))
    gd.polygon([(12, 3), (16, 10), (12, 16), (8, 10)], fill=rgba("#6ef2d6"))
    gd.polygon([(12, 4), (14, 9), (12, 11), (10, 9)], fill=rgba("#e6fff9"))
    add_pixel_outline(gem, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "awakened_x3.png")

    # 4) Apex Crown Badge (earned at Lv 100)
    crown = Image.new("RGBA", (BADGE_SIZE, BADGE_SIZE), (0, 0, 0, 0))
    cd = ImageDraw.Draw(crown)
    cd.polygon([(4, 18), (4, 8), (8, 12), (12, 5), (16, 12), (20, 8), (20, 18)], fill=rgba("#d9a236"))
    cd.rectangle([4, 15, 20, 18], fill=rgba("#8c5e14"))
    cd.point((12, 7), fill=rgba("#fff7cc"))
    cd.rectangle([11, 13, 13, 15], fill=rgba("#cfa3ff"))
    add_pixel_outline(crown, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "apex_crown_x3.png")


def main() -> None:
    classes_dir = OUT_DIR / "classes"
    frames_dir = OUT_DIR / "frames"
    classes_dir.mkdir(parents=True, exist_ok=True)
    frames_dir.mkdir(parents=True, exist_ok=True)

    for tier in range(1, 7):
        for class_id, fn in [("mage", build_mage_sprite), ("strength", build_strength_sprite), ("dex", build_dex_sprite)]:
            sprite = fn(tier)
            # Save crisp 4x nearest-neighbor (288x384) for razor-sharp rendering
            sprite.resize((SPRITE_W * 4, SPRITE_H * 4), Image.Resampling.NEAREST).save(classes_dir / f"{class_id}_t{tier}_x4.png")

        frame = build_minimal_tarot_frame(tier)
        frame.resize((FRAME_W * 4, FRAME_H * 4), Image.Resampling.NEAREST).save(frames_dir / f"tier_{tier}_x4.png")

    build_achievement_badges()
    print("Built v2 full-body pixel sprites, minimal gothic frames, and achievement badges!")


if __name__ == "__main__":
    main()

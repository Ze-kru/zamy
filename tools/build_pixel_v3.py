"""
v3 Modular Pixel-Art Character & Card Asset Engine (56x72 full-body sprites).

Uses a single anatomically connected 3/4 RPG hero stance with modular pixel-grid
equipment layers (capes/wings, armor/robes, helms/hoods, main-hand weapons,
off-hand shields/orbs/blades) unified with a 1px dark silhouette outline.
"""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "pixel_v3"

W, H = 56, 72

TIER_PALETTES = {
    1: {
        "roman": "I",
        "out": "#0c0a10",
        "frame_d": "#232029",
        "frame_m": "#4a4554",
        "frame_l": "#8c8699",
        "accent": "#89a8d9",
        "glow": "#334d7a",
        "hi": "#dce6f7",
    },
    2: {
        "roman": "II",
        "out": "#0a0e0d",
        "frame_d": "#182b27",
        "frame_m": "#32665b",
        "frame_l": "#62b5a2",
        "accent": "#5ae0be",
        "glow": "#1f6957",
        "hi": "#d4fff4",
    },
    3: {
        "roman": "III",
        "out": "#090b12",
        "frame_d": "#182342",
        "frame_m": "#355396",
        "frame_l": "#6994eb",
        "accent": "#7ab3ff",
        "glow": "#284c99",
        "hi": "#e0edff",
    },
    4: {
        "roman": "IV",
        "out": "#120e08",
        "frame_d": "#332410",
        "frame_m": "#855d20",
        "frame_l": "#d6a447",
        "accent": "#f5cc6c",
        "glow": "#8a5d14",
        "hi": "#fff3cf",
    },
    5: {
        "roman": "V",
        "out": "#12080b",
        "frame_d": "#38131d",
        "frame_m": "#8a2138",
        "frame_l": "#d94865",
        "accent": "#ff6984",
        "glow": "#87172f",
        "hi": "#ffd6de",
    },
    6: {
        "roman": "VI",
        "out": "#0c0814",
        "frame_d": "#2b1d47",
        "frame_m": "#734cb3",
        "frame_l": "#dcb04b",
        "accent": "#cfa3ff",
        "glow": "#5a32a3",
        "hi": "#fff3c9",
    },
}


def rgba(hex_str: str, a: int = 255) -> tuple[int, int, int, int]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def add_outline(img: Image.Image, col: tuple[int, int, int, int]) -> Image.Image:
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
                        opx[x, y] = col
                        break
    return out


def paint_grid(
    img: Image.Image,
    grid: list[str],
    pal: dict[str, tuple[int, int, int, int]],
    ox: int = 0,
    oy: int = 0,
) -> None:
    px = img.load()
    w, h = img.size
    for r, row in enumerate(grid):
        y = oy + r
        if y < 0 or y >= h:
            continue
        for c, ch in enumerate(row):
            x = ox + c
            if 0 <= x < w and ch in pal:
                px[x, y] = pal[ch]


# ==============================================================================
# MODULAR BASE & ARMOR PAPER-DOLL GRIDS (28px wide core centered at x=14..42)
# Anchor coords on 56x72 canvas:
#   Head top-left: (18, 12)
#   Torso/Legs top-left: (16, 26)
#   Main-hand grip center: (14, 42)  [hero's right hand, viewer's left]
#   Off-hand grip center:  (40, 42)  [hero's left hand, viewer's right]
# ==============================================================================

# Connected 3/4 Knight / Warrior / Rogue full-body armor+legs grid (28x38 placed at x=14, y=28)
# Legend:
#   d=dark armor/cloth, m=mid, l=lit, h=highlight, t=trim/gold, b=belt/leather,
#   s=skin, c=tabard/accent, k=interior sel-out dark
BODY_ARMORED_28X38 = [
    ".....kkkkkkkkkkkkkkkk.......",  # solid collar base (zero neck gap)
    "....kkllhkkddkdkkmmmk.......",  # curved pauldrons + chest top
    "...klhlllmlkklmmmdmk........",
    "...klmlllmmmlmmddmdk........",
    "...kmddddmmmmmmddddk........",
    "....kmmllhhhhhlmmmk.........",  # chest bevel
    "....kmmlmhtttthlmmk.........",  # chest emblem/trim
    "...kmmllmhtttthlmmmk........",  # arms curving down to hands!
    "..kmmldkmllllllmkdmmk.......",
    "..kmmdk.kmmddmmk.kddmk......",
    ".ksssk..kbbbbbbk..ksssk.....",  # left & right hands connected to arms!
    ".ksssk..kbbttbbk..ksssk.....",  # belt buckle + hands
    "..kkk...kdccccdk...kkk......",  # tassets + tabard
    ".......kmmccccdmk...........",
    "......klmmccccdmmk..........",
    "......kllmkcckmddk..........",  # hip armor split into 2 wide-stance legs!
    "......kllmk..kmddk..........",
    "......kmmmk..kmddk..........",  # thighs
    "......kllhk..kmmmk..........",  # knee cops (lit left, mid right)
    "......kmmmk..kdddk..........",
    "......klmmk..kmmmk..........",  # greaves
    "......klmmk..kmddk..........",
    "......kmddk..kmddk..........",
    "......kmddk..kdddk..........",
    ".....kllmmk..kmmddk.........",  # sabatons / boots planted firmly
    ".....khhhhk..kllmmk.........",
    ".....kkkkkk..kkkkkk.........",
]

# Flowing Robe body (Mage) with connected arms & peeking boots (28x38 placed at x=14, y=28)
BODY_ROBE_28X38 = [
    ".....kkkkkkkkkkkkkkkk.......",
    "....kklhhkkddkdkkmmmk.......",
    "...kllhhlllkklmmddmk........",  # layered mantle shoulders
    "...kmmlllllllmmddmmk........",
    "...kddmmmmmmmmdddddmk.......",
    "....kmmlltttttllmmk.........",  # stole / runic chest trim
    "....kmmlmtttttmmlmk.........",
    "...kmmllmtllltmmlmmk........",  # sleeves widening toward hands
    "..kmllmk.kmttmk.kmddk.......",
    "..kmmddk.kbbbbk.kdddk.......",
    ".ksssk...kbtbbk..ksssk......",  # hands emerging from sleeves
    ".ksssk...kmttmk..ksssk......",
    "..kkk...kmmttdmk..kkk.......",
    ".......klllttddmk...........",
    ".......kllmtmddmk...........",
    "......kllmmtmddmmk..........",  # flowing robe skirt folds
    "......kllmmtmddmmk..........",
    "......kmmlltmddmmk..........",
    "......kmmlltmddmmk..........",
    ".....kmmmlltmddmmmk.........",
    ".....kmmllltmddmmmk.........",
    ".....kmdllltmdddmdk.........",
    ".....kmdllltmdddmdk.........",
    ".....kttttttttttttk.........",  # ornate hem trim
    ".....kkbbkk..kkbbkk.........",  # boots peeking below hem
    ".....kbbmk....kbbmk.........",
    ".....kkkkk....kkkkk.........",
]

# Agile Rogue Brigandine body with crossed straps & tall cuffed boots (28x38 placed at x=14, y=28)
BODY_ROGUE_28X38 = [
    ".....kkkkkkkkkkkkkkkk.......",
    ".....kllhkkddkdkkmmmk.......",
    "....klmllmlkklmmddmk........",
    "....kmmbbmmmmbbddmmk........",  # crossed leather bandolier straps
    ".....kmmbbmmbbddmmk.........",
    ".....kmmlmbbbmldmmk.........",
    ".....kmmddbbbddmmmk.........",
    "....kmmldkbbbkdmmdmk........",
    "...kmmldkmmttmkdmmdmk.......",
    "...kbbdk.kbbbbk.kbbdk.......",  # bracers
    "..ksssk..kbtbbk..ksssk......",  # gloved/skin hands gripping twin blades
    "..ksssk..kdccdk..ksssk......",
    "...kkk...kmmddmk..kkk.......",
    "........kmmkkmddk...........",  # nimble wide-stance rogue legs
    ".......kllmk.kmddk..........",
    ".......kmmmk.kdddk..........",
    "......kllmmk..kmddk.........",
    "......kmmddk..kdddk.........",
    "......kbbbbk..kbbbbk........",  # tall cuffed leather boots
    "......kllmmk..kmmddk........",
    "......kmmddk..kdddkk........",
    "......kmmddk..kdddk.........",
    "......kmmddk..kdddk.........",
    "......kmmddk..kdddk.........",
    ".....kllmmmk..kmmddk........",
    ".....kdddddk..kddddk........",
    ".....kkkkkkk..kkkkkk........",
]

# ==============================================================================
# HEAD / HELM / HOOD GRIDS (22x20 placed at x=17, y=10)
# ==============================================================================

# Shadowed Mage Hood (T1-T3) — two distinct crisp eyes
HEAD_MAGE_HOOD = [
    ".........kkkk.........",
    ".......kklllmk........",
    "......kllllmmmk.......",
    ".....kllmmmmmmdk......",
    "....kllmkddddkmdk.....",
    "....klmkddddddkdk.....",
    "...kllmkdeddkdedk.....",
    "...klmmkdeddkdedk.....",
    "...kmmmkddddddkdk.....",
    "....kmmdkddddkddk.....",
    "....kllmmkkkkmmmk.....",
    ".....kllmmmmmmddk.....",
    "......kkkkkkkkkk......",
]

# Crowned Mage Hood / Face glimpsed (T4-T6)
HEAD_MAGE_CROWN = [
    ".......k..kk..k.......",
    "......ktkkttkkth......",
    "......kttttttttk......",
    ".....kllmmttmmmdk.....",
    "....kllmkddddkmdk.....",
    "....klmkdeddkdedk.....",
    "...kllmkdssssskdk.....",
    "...klmmkdssddskdk.....",
    "....kmmdkddddkddk.....",
    "....kllmmttttmmmk.....",
    ".....kllmmmmmmddk.....",
    "......kkkkkkkkkk......",
]

# Open Iron Kettle Helm (Strength T1)
HEAD_KETTLE_HELM = [
    ".......kkkkkkkk.......",
    ".....kkllhhhhmmkk.....",
    "....klllmmmmmmdddk....",
    "...kllmmmmmmmmmdddk...",
    "..kllhhhhhhhhhhmmmmk..",  # wide kettle brim
    "..kkkkkkkkkkkkkkkkkk..",
    ".....kssssssddsk......",  # shadowed grim face
    ".....ksksssksdsk......",
    ".....ksssssssssk......",
    "......kssdddssk.......",
    ".....kmmmmmmmmmk......",  # chainmail coif tucked into shoulders
    "......kkkkkkkkk.......",
]

# Visored Knight Helm (Strength T2-T4, plume added dynamically!)
HEAD_KNIGHT_HELM = [
    ".......kkkkkkkk.......",
    ".....kkllhhlmmmkk.....",
    "....kllhhhhlmmmmmk....",
    "....klhhhhllmmmmmk....",
    "...kllhhkdkkdkmmddk...",
    "...kllhkeekkeekmddk...",  # narrow visor slit + glowing eyes
    "...kllhhkdkkdkmmddk...",
    "....kllhllhhmmmmmk....",
    "....kllmmhhhhmddmk....",
    ".....kllmmhhmmddk.....",
    ".....kmmmmmmmmmkk.....",
    "......kkkkkkkkkk......",
]

# Horned Abyssal Helm (Strength T5-T6)
HEAD_HORNED_HELM = [
    ".kk..............kk...",
    "khhk............kmmk..",
    "klhhk..kkkkkkkk.kmmdk.",
    ".klhkklhhlmmmmkkmmdk..",
    "..kllhhhhlmmmmmmdkk...",
    "...klhhkdkkdkmmdk.....",
    "...klhkeekkeekmdk.....",
    "...klhhkdkkdkmmdk.....",
    "....kllhllhhmmdk......",
    "....kllmmhhmmddk......",
    ".....kmmmmmmmmk.......",
    "......kkkkkkkk........",
]

# Rogue Hood & Half-Mask (Dex T1-T6)
HEAD_ROGUE_MASK = [
    "........kkkkkk........",
    "......kklllmmmk.......",
    ".....klllmmmmddk......",
    "....kllmksssskmdk.....",
    "....klmkskssksmdk.....",
    "...kllmkskddksmdk.....",  # sharp eyes over mask
    "...klmmkddddddkdk.....",  # dark half-mask
    "....kmmdkddddkddk.....",
    "....ktttddddddtttk....",  # scarf wrap
    ".....kmmmmmmmmddk.....",
    "......kkkkkkkkkk......",
]


def draw_weapon_main(img: Image.Image, kind: str, pal: dict[str, tuple[int, int, int, int]], tier_pal: dict[str, str]) -> None:
    """Draw right-hand weapon anchored cleanly at hand (14, 38..40)."""
    d = ImageDraw.Draw(img)
    hx, hy = 15, 39
    acc = rgba(tier_pal["accent"])
    hi = rgba(tier_pal["hi"])
    glow = rgba(tier_pal["glow"])

    if kind == "staff":
        # Long gnarled/runed staff gripped in hand (x=15)
        d.line([(hx, 15), (hx, 64)], fill=pal["b"], width=2)
        d.line([(hx, 15), (hx, 64)], fill=pal["t"], width=1)
        # Crystal / Astral Head
        d.ellipse([hx - 3, 9, hx + 3, 15], fill=glow)
        d.ellipse([hx - 2, 10, hx + 2, 14], fill=acc)
        d.rectangle([hx - 1, 10, hx, 12], fill=hi)
        if tier_pal["roman"] in ("III", "IV", "V", "VI"):
            d.line([(hx - 5, 14), (hx + 5, 14)], fill=pal["t"])
            d.point((hx - 5, 11), fill=hi)
            d.point((hx + 5, 11), fill=hi)

    elif kind == "sword":
        # Upright knight sword gripped at (15, 39)
        blade_len = 20 + (1 if tier_pal["roman"] in ("IV", "V", "VI") else 0) * 4
        b_col = acc if tier_pal["roman"] in ("V", "VI") else pal["l"]
        b_hi = hi
        d.rectangle([hx - 1, hy - blade_len, hx + 1, hy - 2], fill=b_col)
        d.line([(hx - 1, hy - blade_len + 1), (hx - 1, hy - 2)], fill=b_hi)
        d.point((hx, hy - blade_len - 1), fill=b_hi)
        # Crossguard & pommel
        d.rectangle([hx - 4, hy - 2, hx + 4, hy - 1], fill=pal["t"])
        d.rectangle([hx, hy + 1, hx + 1, hy + 4], fill=pal["b"])
        d.rectangle([hx - 1, hy + 4, hx + 1, hy + 5], fill=pal["t"])

    elif kind == "dagger_main":
        # Angled blade gripped directly in rogue's right hand (x=17, y=38)
        d.rectangle([16, 37, 19, 38], fill=pal["t"])
        d.rectangle([17, 39, 18, 41], fill=pal["b"])
        for i in range(13):
            d.point((17 - i // 2, 36 - i), fill=hi if i > 4 else acc)
            d.point((18 - i // 2, 36 - i), fill=pal["l"])


def draw_offhand(img: Image.Image, kind: str, pal: dict[str, tuple[int, int, int, int]], tier_pal: dict[str, str]) -> None:
    """Draw left-hand off-hand item anchored cleanly at hand (41, 39)."""
    d = ImageDraw.Draw(img)
    hx, hy = 41, 39
    acc = rgba(tier_pal["accent"])
    hi = rgba(tier_pal["hi"])
    glow = rgba(tier_pal["glow"])

    if kind == "spell":
        # Arcane orb / flame hovering right above off-hand palm
        d.polygon([(hx, hy - 11), (hx - 3, hy - 5), (hx, hy - 2), (hx + 3, hy - 5)], fill=acc)
        d.rectangle([hx - 1, hy - 7, hx + 1, hy - 4], fill=hi)
    elif kind == "buckler":
        d.ellipse([hx - 5, hy - 5, hx + 5, hy + 5], fill=pal["d"])
        d.ellipse([hx - 4, hy - 4, hx + 4, hy + 4], fill=pal["m"])
        d.rectangle([hx - 1, hy - 1, hx + 1, hy + 1], fill=pal["h"])
    elif kind == "kite_shield":
        d.polygon([(hx - 5, hy - 8), (hx + 6, hy - 8), (hx + 5, hy + 3), (hx, hy + 10), (hx - 4, hy + 3)], fill=pal["d"])
        d.polygon([(hx - 4, hy - 7), (hx + 5, hy - 7), (hx + 4, hy + 2), (hx, hy + 8), (hx - 3, hy + 2)], fill=pal["m"])
        d.line([(hx, hy - 5), (hx, hy + 6)], fill=acc)
        d.line([(hx - 3, hy - 2), (hx + 4, hy - 2)], fill=acc)
    elif kind == "dagger_off":
        # Gripped directly in rogue's left hand (x=38, y=38)
        rx = 38
        d.rectangle([rx - 1, 37, rx + 2, 38], fill=pal["t"])
        d.rectangle([rx, 39, rx + 1, 41], fill=pal["b"])
        for i in range(13):
            d.point((rx + i // 2, 36 - i), fill=hi if i > 4 else acc)
            d.point((rx - 1 + i // 2, 36 - i), fill=pal["l"])


def draw_shaded_cape(d: ImageDraw.ImageDraw, tier: int, c_dark: tuple[int, int, int, int], c_mid: tuple[int, int, int, int], c_lit: tuple[int, int, int, int]) -> None:
    """Draw a natural asymmetric flowing RPG cape with subtle shaded folds (no vertical stripes)."""
    top_y = 30
    bot_y = 63
    spread = 4 + tier
    for y in range(top_y, bot_y + 1):
        t = (y - top_y) / (bot_y - top_y)
        # Gentle bell-curve flare + slight wind sweep to the right
        half_w = int(8 + spread * (t ** 0.85))
        shift_x = int(t * 2)
        for dx in range(-half_w, half_w + 1):
            x = 28 + dx + shift_x
            if x < 4 or x >= W - 4:
                continue
            if y >= bot_y - 2 and ((dx + 15) % 5 == 0 or (dx * 3 + y) % 7 == 0):
                continue
            # Rim light along left leading edge, midtone body, deep shadow on trailing folds
            if dx <= -half_w + 2 and y < bot_y - 3:
                col = c_lit
            elif dx > half_w - 4 or (dx + y // 3) % 9 == 0:
                col = c_dark
            else:
                col = c_mid
            d.point((x, y), fill=col)


def build_character_sprite(class_id: str, tier: int) -> Image.Image:
    tpal = TIER_PALETTES[tier]
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Class & tier specific material color ramps
    if class_id == "mage":
        ramps = {
            1: ("#1d2336", "#313d5c", "#506494", "#7b97c7", "#8aa8d6"),
            2: ("#142926", "#234a44", "#3b7a70", "#65b3a6", "#5ee0be"),
            3: ("#131e3b", "#21376e", "#3a5fb5", "#7098eb", "#7ab3ff"),
            4: ("#292014", "#4a3820", "#8c6934", "#d6a44e", "#ffe082"),
            5: ("#260e14", "#4d1724", "#8a243b", "#c9445f", "#ff6b86"),
            6: ("#1a112e", "#36205e", "#6c42b0", "#b88be8", "#ffe494"),
        }[tier]
    elif class_id == "strength":
        ramps = {
            1: ("#2a272b", "#524d57", "#857e8c", "#b8b0bf", "#7a5338"),
            2: ("#1c2e2b", "#375953", "#5e948a", "#9cd4ca", "#427a5f"),
            3: ("#222a3d", "#455880", "#829fd4", "#c9ddf7", "#c42d42"),
            4: ("#362811", "#785821", "#cca043", "#ffe699", "#f0e8d5"),
            5: ("#291116", "#591e27", "#993645", "#e06c7d", "#ff3b4e"),
            6: ("#151829", "#283154", "#4e629e", "#95b2f0", "#5cc2ff"),
        }[tier]
    else:  # dex
        ramps = {
            1: ("#1c2420", "#2f3d36", "#4b6156", "#7a998a", "#78563a"),
            2: ("#132920", "#214a3b", "#367860", "#5eb897", "#5ee0be"),
            3: ("#121c2e", "#203354", "#36558a", "#658fd4", "#7ab3ff"),
            4: ("#261e14", "#473621", "#826137", "#c79a52", "#f5cc6c"),
            5: ("#210f15", "#471926", "#802a42", "#c44b6b", "#ff5e7a"),
            6: ("#14101c", "#291f3d", "#513f78", "#9176cc", "#cfa3ff"),
        }[tier]

    pal = {
        "k": (16, 13, 20, 255),
        "d": rgba(ramps[0]),
        "m": rgba(ramps[1]),
        "l": rgba(ramps[2]),
        "h": rgba(ramps[3]),
        "t": rgba(ramps[4]),
        "c": rgba(ramps[4]),
        "b": rgba("#4a3020"),
        "s": rgba("#e0b899"),
        "e": rgba(tpal["hi"]),
    }

    # 1. Back layer: shaded flowing cape / arcane halo / wings
    if tier >= 2:
        if class_id == "strength":
            c_mid = pal["t"]
            c_dark = (max(0, c_mid[0] // 2), max(0, c_mid[1] // 2), max(0, c_mid[2] // 2), 255)
            c_lit = (min(255, int(c_mid[0] * 1.28)), min(255, int(c_mid[1] * 1.28)), min(255, int(c_mid[2] * 1.28)), 255)
            draw_shaded_cape(d, tier, c_dark, c_mid, c_lit)
        else:
            draw_shaded_cape(d, tier, pal["k"], pal["d"], pal["m"])

    if tier >= 4:
        # Thin crisp halo ring behind head
        r = 12 + (tier - 4) * 2
        for deg in range(0, 360, 10):
            ax = round(28 + math.cos(math.radians(deg)) * r)
            ay = round(20 + math.sin(math.radians(deg)) * r)
            d.point((ax, ay), fill=rgba(tpal["hi"]) if deg % 30 == 0 else rgba(tpal["accent"]))

    if tier == 6 and class_id in ("mage", "dex"):
        # Smooth curved feathered wings tucked behind shoulders (never covering weapons)
        for side in (-1, 1):
            for f in range(4):
                wy0 = 27 + f * 4
                span = 14 - f * 2
                for step in range(span):
                    wx = 28 + side * (9 + step)
                    wy = wy0 - step // 4
                    d.point((wx, wy), fill=rgba(tpal["hi"]) if step > span - 4 else pal["l"])
                    d.point((wx, wy + 1), fill=pal["m"])
                    d.point((wx, wy + 2), fill=pal["d"])

    # 2. Body layer
    body_grid = BODY_ROBE_28X38 if class_id == "mage" else BODY_ARMORED_28X38 if class_id == "strength" else BODY_ROGUE_28X38
    paint_grid(img, body_grid, pal, ox=14, oy=28)

    # 3. Head / Helm / Hood layer (oy=17 for Rogue seals neck cleanly!)
    if class_id == "mage":
        head_grid = HEAD_MAGE_HOOD if tier <= 3 else HEAD_MAGE_CROWN
        head_oy = 16
    elif class_id == "strength":
        head_grid = HEAD_KETTLE_HELM if tier == 1 else HEAD_KNIGHT_HELM if tier <= 4 else HEAD_HORNED_HELM
        head_oy = 16
    else:
        head_grid = HEAD_ROGUE_MASK
        head_oy = 18
    paint_grid(img, head_grid, pal, ox=17, oy=head_oy)

    # Knight flowing plume (Tier 3+)
    if class_id == "strength" and tier >= 3:
        for i in range(11):
            px = 29 + i
            py = 13 + int(math.sin(i * 0.45) * 2) + i // 4
            d.rectangle([px, py, px + 1, py + 2], fill=pal["t"])
            d.point((px, py), fill=rgba(tpal["hi"]))

    # 4. Main-hand & Off-hand Weapons (drawn ON TOP of wings/cape!)
    if class_id == "mage":
        draw_weapon_main(img, "staff", pal, tpal)
        if tier >= 2:
            draw_offhand(img, "spell", pal, tpal)
    elif class_id == "strength":
        draw_weapon_main(img, "sword", pal, tpal)
        draw_offhand(img, "buckler" if tier == 1 else "kite_shield", pal, tpal)
    else:
        draw_weapon_main(img, "dagger_main", pal, tpal)
        draw_offhand(img, "dagger_off", pal, tpal)

    # Unified crisp 1px dark silhouette outline around the entire sprite!
    return add_outline(img, rgba(tpal["out"]))


def build_minimal_tarot_frame(tier: int) -> Image.Image:
    """110x154 sleek pixel-art gothic border inspired by 1075656692262246424.jpg."""
    pal = TIER_PALETTES[tier]
    fw, fh = 110, 144
    img = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    out = rgba(pal["out"])
    fd = rgba(pal["frame_d"])
    fm = rgba(pal["frame_m"])
    fl = rgba(pal["frame_l"])
    hi = rgba(pal["hi"])
    acc = rgba(pal["accent"])

    # Delicate double-hairline gothic border
    d.rectangle([4, 6, fw - 5, fh - 7], outline=out)
    d.rectangle([5, 7, fw - 6, fh - 8], outline=fl)
    d.rectangle([6, 8, fw - 7, fh - 9], outline=fd)
    d.rectangle([8, 10, fw - 9, fh - 11], outline=fm)

    # Ornate corner filigree mirrored across all 4 corners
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
    img.alpha_composite(c_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (fw - 13, 4))
    img.alpha_composite(c_img.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (2, fh - 14))
    img.alpha_composite(
        c_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT).transpose(Image.Transpose.FLIP_TOP_BOTTOM),
        (fw - 13, fh - 14),
    )

    # Top Roman numeral crest
    cx = fw // 2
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

    my = fh // 2
    for sx in (5, fw - 6):
        d.polygon([(sx, my - 4), (sx + 3, my), (sx, my + 4), (sx - 3, my)], fill=acc, outline=out)

    return img


def build_achievement_badges() -> None:
    """24x24 pixel-art RPG Achievement Badges (inspired by Deep mountain ore.jpg)."""
    badges_dir = OUT_DIR / "badges"
    badges_dir.mkdir(parents=True, exist_ok=True)
    out = (12, 10, 16, 255)

    # 1) Empty locked slot icon
    empty = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    ed = ImageDraw.Draw(empty)
    ed.polygon([(12, 6), (18, 12), (12, 18), (6, 12)], outline=(72, 68, 76, 150))
    ed.point((12, 12), fill=(72, 68, 76, 150))
    empty.resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "empty_x3.png")

    # 2) Starter Pact ("First Oath" golden wax seal)
    pact = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pact)
    pd.ellipse([6, 5, 18, 17], fill=rgba("#d49b35"))
    pd.ellipse([7, 6, 15, 14], fill=rgba("#ffea99"))
    pd.polygon([(9, 15), (9, 21), (11, 19), (13, 21), (13, 15)], fill=rgba("#b82c43"))
    pd.polygon([(11, 15), (11, 21), (13, 19), (15, 21), (15, 15)], fill=rgba("#db3b56"))
    pd.rectangle([10, 9, 14, 13], fill=rgba("#8a5d14"))
    pd.rectangle([11, 10, 13, 12], fill=rgba("#fff6cc"))
    add_outline(pact, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "first_oath_x3.png")

    # 3) Awakened Gem (Lv 20+)
    gem = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gem)
    gd.polygon([(12, 4), (19, 10), (16, 19), (8, 19), (5, 10)], fill=rgba("#2b806d"))
    gd.polygon([(12, 4), (16, 10), (12, 16), (8, 10)], fill=rgba("#5ee0be"))
    gd.polygon([(12, 5), (14, 9), (12, 11), (10, 9)], fill=rgba("#e6fff9"))
    add_outline(gem, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "awakened_x3.png")

    # 4) Ascendant Blade (Lv 40+)
    blade = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blade)
    bd.line([(6, 18), (18, 6)], fill=rgba("#7ab3ff"), width=3)
    bd.line([(6, 17), (17, 6)], fill=rgba("#e0edff"), width=1)
    bd.line([(5, 14), (10, 19)], fill=rgba("#d6a447"), width=2)
    add_outline(blade, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "ascendant_x3.png")

    # 5) Sovereign Sun (Lv 60+)
    sun = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sun)
    sd.ellipse([7, 7, 17, 17], fill=rgba("#d6a447"))
    sd.ellipse([8, 8, 15, 15], fill=rgba("#fff3cf"))
    for deg in range(0, 360, 45):
        rx = round(12 + math.cos(math.radians(deg)) * 8)
        ry = round(12 + math.sin(math.radians(deg)) * 8)
        sd.point((rx, ry), fill=rgba("#f5cc6c"))
    add_outline(sun, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "sovereign_x3.png")

    # 6) Mythic Flame (Lv 80+)
    flame = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    fd = ImageDraw.Draw(flame)
    fd.polygon([(12, 4), (17, 12), (15, 19), (9, 19), (7, 12)], fill=rgba("#c92c49"))
    fd.polygon([(12, 7), (15, 13), (12, 18), (9, 13)], fill=rgba("#ff7a92"))
    fd.rectangle([11, 12, 13, 16], fill=rgba("#fff0c7"))
    add_outline(flame, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "mythic_x3.png")

    # 7) Apex Crown (Lv 100)
    crown = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    cd = ImageDraw.Draw(crown)
    cd.polygon([(4, 18), (4, 8), (8, 12), (12, 5), (16, 12), (20, 8), (20, 18)], fill=rgba("#d9a236"))
    cd.rectangle([4, 15, 20, 18], fill=rgba("#8c5e14"))
    cd.point((12, 7), fill=rgba("#fff7cc"))
    cd.rectangle([11, 13, 13, 15], fill=rgba("#cfa3ff"))
    add_outline(crown, out).resize((72, 72), Image.Resampling.NEAREST).save(badges_dir / "apex_crown_x3.png")


def main() -> None:
    classes_dir = OUT_DIR / "classes"
    frames_dir = OUT_DIR / "frames"
    classes_dir.mkdir(parents=True, exist_ok=True)
    frames_dir.mkdir(parents=True, exist_ok=True)

    for class_id in ("mage", "strength", "dex"):
        for tier in range(1, 7):
            sp = build_character_sprite(class_id, tier)
            sp.resize((W * 5, H * 5), Image.Resampling.NEAREST).save(classes_dir / f"{class_id}_t{tier}_x5.png")

    for tier in range(1, 7):
        fr = build_minimal_tarot_frame(tier)
        fr.resize((fr.width * 4, fr.height * 4), Image.Resampling.NEAREST).save(frames_dir / f"tier_{tier}_x4.png")

    build_achievement_badges()
    print("Built v3 pixel sprites, frames, and 6 achievement badges!")


if __name__ == "__main__":
    main()

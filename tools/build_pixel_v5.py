"""
v5 128x128 Pixel-Art Evolution Pipeline (Tiers 1-6 for Mage, Strength, Dex).

Uses the 3 crisp 1024x1024 (8x) generated base sprites:
- Mage (Female Sorceress): T1 Apprentice -> T2 Runic Spellweaver -> T3 Astral Conjurer -> T4 Solar Archmage -> T5 Crimson Voidcaster -> T6 Celestial Magus
- Strength (Knight): T1 Iron Squire -> T2 Vanguard Bastion -> T3 Colossus Breaker -> T4 Gilded Warlord -> T5 Crimson Juggernaut -> T6 Titan of Ashenspire
- Dex (Shadow Blade): T1 Shadow Initiate -> T2 Phantom Blade -> T3 Gale Assassin -> T4 Gilded Mirage -> T5 Bloodmoon Stalker -> T6 Eclipse Sovereign
"""

from __future__ import annotations

import math
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "pixel_v5"

SRC_DIR = ROOT / "assets" / "sources"

RAW_V5 = {
    "mage": SRC_DIR / "hero_mage_t1.jpg",
    "strength": SRC_DIR / "hero_strength_t1.jpg",
    "dex": SRC_DIR / "hero_dex_t1.jpg",
}


def rgba(hex_str: str, a: int = 255) -> tuple[int, int, int, int]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def add_pixel_outline(img: Image.Image, col: tuple[int, int, int, int]) -> Image.Image:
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


def extract_128(src_path: Path) -> Image.Image:
    raw = Image.open(src_path).convert("RGBA")
    arr = np.array(raw)
    hh, ww, _ = arr.shape

    visited = np.zeros((hh, ww), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(ww):
        q.append((x, 0))
        q.append((x, hh - 1))
    for y in range(hh):
        q.append((0, y))
        q.append((ww - 1, y))

    while q:
        x, y = q.popleft()
        if x < 0 or x >= ww or y < 0 or y >= hh or visited[y, x]:
            continue
        visited[y, x] = True
        r, g, b, _ = arr[y, x]
        if max(int(r), int(g), int(b)) <= 12:
            arr[y, x, 3] = 0
            q.append((x + 1, y))
            q.append((x - 1, y))
            q.append((x, y + 1))
            q.append((x, y - 1))

    hi = Image.fromarray(arr, mode="RGBA")
    small = hi.resize((128, 128), Image.Resampling.BOX)
    s_arr = np.array(small)
    opaque = s_arr[:, :, 3] >= 128
    s_arr[:, :, 3] = np.where(opaque, 255, 0).astype(np.uint8)

    q_rgb = (
        Image.fromarray(s_arr[:, :, :3], mode="RGB")
        .quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        .convert("RGB")
    )
    s_arr[:, :, :3] = np.array(q_rgb)
    return Image.fromarray(s_arr, mode="RGBA")


def remap_ramp(
    arr: np.ndarray,
    mask: np.ndarray,
    ramp: list[tuple[int, int, int]],
    smooth: bool = True,
) -> None:
    """Remap masked pixels along a color ramp preserving fine luminance shading."""
    if not np.any(mask):
        return
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)
    luma = (0.299 * r + 0.587 * g + 0.114 * b)[mask]
    lo = float(np.percentile(luma, 3))
    hi = max(float(np.percentile(luma, 97)), lo + 2.0)
    t = np.clip((luma - lo) / (hi - lo), 0.0, 1.0)

    if not smooth:
        idx = np.clip((t * (len(ramp) - 0.001)).astype(int), 0, len(ramp) - 1)
        colors = np.array(ramp, dtype=np.uint8)[idx]
        arr[mask, 0] = colors[:, 0]
        arr[mask, 1] = colors[:, 1]
        arr[mask, 2] = colors[:, 2]
        return

    scaled = t * (len(ramp) - 1)
    i0 = np.clip(np.floor(scaled).astype(int), 0, len(ramp) - 1)
    i1 = np.clip(i0 + 1, 0, len(ramp) - 1)
    frac = (scaled - i0)[:, None]
    ramp_arr = np.array(ramp, dtype=np.float32)
    colors = np.round(ramp_arr[i0] * (1.0 - frac) + ramp_arr[i1] * frac).astype(np.uint8)
    arr[mask, 0] = colors[:, 0]
    arr[mask, 1] = colors[:, 1]
    arr[mask, 2] = colors[:, 2]


def draw_smooth_ring(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    rad: float,
    primary: tuple[int, int, int, int],
    accent: tuple[int, int, int, int] | None = None,
    arc_only: bool = False,
) -> None:
    """Draw a smooth unbroken 1px pixel circle or top arc without dotted gaps."""
    r_int = int(math.ceil(rad)) + 1
    for dy in range(-r_int, r_int + 1):
        if arc_only and dy > 4:
            continue
        for dx in range(-r_int, r_int + 1):
            d = math.hypot(dx, dy)
            if abs(d - rad) <= 0.56:
                is_cardinal = accent is not None and (abs(dx) <= 1 or abs(dy) <= 1)
                draw.point((cx + dx, cy + dy), fill=accent if is_cardinal else primary)


def draw_celestial_wings_128(cx: int, shoulder_y: int) -> Image.Image:
    """
    Draw arched upward-swept seraphic pixel-art wings behind the Sorceress.
    Tapers into 3 crisp diagonal feather tips cleanly above the hands (y <= 60)
    with soft curved feather shading and one clean outer outline.
    """
    canvas = np.zeros((128, 128, 4), dtype=np.uint8)
    c_deep = rgba("#543d94")
    c_mid = rgba("#9c89d9")
    c_light = rgba("#e4dcf8")
    c_cream = rgba("#fff8ec")
    c_gold = rgba("#f2c864")

    # Define 3 swept overlapping curved plumes per wing fanning outward & upward
    # Each tuple: (dx_start, dx_end, y_root, rise, thickness)
    plumes = [
        (8, 38, shoulder_y - 2, 23.0, 9.5),   # Top sweeping primary wingtip
        (8, 31, shoulder_y + 3, 14.0, 8.0),   # Mid swept plume
        (8, 24, shoulder_y + 8, 6.0, 6.5),    # Lower tucked covert plume
    ]

    for side in (-1, 1):
        for p_idx, (dx0, dx1, y_root, rise, thick) in enumerate(plumes):
            span = max(1, dx1 - dx0)
            for dx in range(dx0, dx1 + 1):
                u = (dx - dx0) / span  # 0 shoulder -> 1 feather tip
                # Graceful upward arch: climbs steeply then softly levels at the tip
                arch_y = y_root - rise * math.sin(u * math.pi * 0.56) + (u ** 3.0) * 3.5
                # Taper plume thickness cleanly into a pointed feather tip at u=1
                local_thick = thick * (1.0 - (u ** 1.8) * 0.85)
                y_top = int(round(arch_y))
                y_bot = int(round(arch_y + local_thick))
                x = cx + side * dx
                if not (3 <= x < 125):
                    continue
                for y in range(max(4, y_top), min(76, y_bot + 1)):
                    v = (y - y_top) / max(1.0, local_thick)
                    if p_idx == 0 and v < 0.34:
                        col = c_cream
                    elif p_idx == 0 and 0.34 <= v < 0.52 and 0.12 <= u <= 0.72:
                        col = c_gold
                    elif v < 0.45:
                        col = c_light
                    elif v < 0.78:
                        col = c_mid
                    else:
                        col = c_deep
                    canvas[y, x] = col

    img = Image.fromarray(canvas, mode="RGBA")
    return add_pixel_outline(img, rgba("#150e24"))


def draw_floating_sigil(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    outer_col: tuple[int, int, int, int],
    core_col: tuple[int, int, int, int],
    size: int = 3,
) -> None:
    for d in range(-size, size + 1):
        draw.point((cx + d, cy), fill=outer_col)
        draw.point((cx, cy + d), fill=outer_col)
    if size >= 3:
        draw.rectangle([cx - 1, cy - 1, cx + 1, cy + 1], fill=core_col)
    else:
        draw.point((cx, cy), fill=core_col)


def draw_crystal_shard(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    dark_col: tuple[int, int, int, int],
    mid_col: tuple[int, int, int, int],
    hi_col: tuple[int, int, int, int],
) -> None:
    """Draw a sleek floating faceted diamond mana shard (much cleaner than miniature boxes)."""
    draw.polygon([(cx, cy - 5), (cx + 3, cy), (cx, cy + 5), (cx - 3, cy)], fill=dark_col)
    draw.polygon([(cx, cy - 4), (cx + 2, cy), (cx, cy + 4), (cx - 2, cy)], fill=mid_col)
    draw.line([(cx, cy - 3), (cx - 1, cy)], fill=hi_col)
    draw.point((cx, cy - 1), fill=hi_col)


# ==============================================================================
# MAGE EVOLUTIONS (Female Sorceress: Tiers 1..6)
# ==============================================================================

def _mage_regions(arr: np.ndarray) -> dict[str, np.ndarray]:
    yy, xx = np.mgrid[0:128, 0:128]
    a = arr[:, :, 3] > 0
    r = arr[:, :, 0].astype(int)
    g = arr[:, :, 1].astype(int)
    b = arr[:, :, 2].astype(int)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Exact face polygon matching mage_t1 head pixel map (leaves hair locks on cheek outside!)
    face_strict = (
        ((yy >= 28) & (yy <= 32) & (xx >= 66) & (xx <= 72))
        | ((yy >= 33) & (yy <= 39) & (xx >= 62) & (xx <= 73))
        | ((yy >= 40) & (yy <= 41) & (xx >= 64) & (xx <= 71))
    )
    neck_skin = (xx >= 60) & (xx <= 68) & (yy >= 42) & (yy <= 45) & (luma > 95) & ((g - b) >= 12)
    left_hand = (xx >= 38) & (xx <= 46) & (yy >= 54) & (yy <= 64) & (r > 125) & (g > 75) & ((g - b) >= 12)
    right_hand = (xx >= 78) & (xx <= 88) & (yy >= 67) & (yy <= 77) & (r > 125) & (g > 75) & ((g - b) >= 12)

    # Thighs & kneecaps (g - b >= 12 separates all warm skin shadows cleanly from crimson cloth!)
    thighs = a & (yy >= 82) & (yy <= 94) & (xx >= 55) & (xx <= 75) & ((g - b) >= 12) & (luma > 48)
    preserve_skin = a & (face_strict | neck_skin | left_hand | right_hand | thighs)

    # Crisp dark outlines stay dark
    outline = a & (luma < 28)

    # Staff crystal & full diagonal wooden shaft (slopes smoothly from x~36 at y=38 to x~46 at y=111)
    staff_line = np.abs(xx - (36.5 + (yy - 38.0) * 0.13)) <= 2.1
    staff_crystal = a & (~preserve_skin) & (~outline) & (xx >= 31) & (xx <= 41) & (yy >= 23) & (yy <= 37)
    staff_shaft = a & (~preserve_skin) & (~outline) & (~staff_crystal) & (yy >= 37) & (yy <= 113) & staff_line & (~((xx >= 38) & (xx <= 46) & (yy >= 54) & (yy <= 64)))

    # Pure hair above y=43 (including warm/dark auburn hair locks & bangs!) + cascading back hair locks
    crimson_hue = (r > g + 16) & ((g - b) <= 10)
    ribbon_zone = (xx <= 55) & (yy >= 27) & (yy <= 37) & crimson_hue
    top_hair = (yy >= 20) & (yy <= 42) & (xx >= 44) & (xx <= 79) & (~ribbon_zone)
    back_hair_locks = (yy >= 43) & (yy <= 53) & (xx >= 42) & (xx <= 55) & (~crimson_hue) & ((g - b) >= 10)
    front_side_locks = (yy >= 42) & (yy <= 47) & (xx >= 62) & (xx <= 68) & (~crimson_hue) & ((g - b) >= 12) & (~neck_skin)
    hair = a & (top_hair | back_hair_locks | front_side_locks) & (~preserve_skin) & (~outline) & (~staff_crystal) & (~staff_shaft)

    # Boots (strictly below thigh cut line y >= 93, never touching legs or robe tails!)
    boots = a & (~preserve_skin) & (~outline) & (~staff_shaft) & (~crimson_hue) & (yy >= 93) & (xx >= 47) & (xx <= 84) & ((g - b) >= 10)

    # Dark inner skirt/tunic
    inner_dress = a & (~preserve_skin) & (~outline) & (~boots) & (~hair) & (~crimson_hue) & (xx >= 54) & (xx <= 73) & (yy >= 48) & (yy <= 87) & (r < 95)

    # Golden/tan cuff & mantle trim on robes (never thighs!)
    trim = a & (~preserve_skin) & (~outline) & (~hair) & (~staff_shaft) & (~boots) & (~crimson_hue) & (yy >= 46) & (yy <= 99) & (r > 125) & (g > 85) & ((g - b) >= 14)

    # Outer crimson robes, capelet, sleeves & hair ribbon (y >= 43 or ribbon_zone)
    robe = a & ((yy >= 43) | ribbon_zone) & (~preserve_skin) & (~outline) & (~hair) & (~staff_crystal) & (~staff_shaft) & (~boots) & (~inner_dress) & (~trim)

    return {
        "skin": preserve_skin,
        "hair": hair,
        "robe": robe,
        "trim": trim,
        "boots": boots,
        "inner_dress": inner_dress,
        "staff_shaft": staff_shaft,
        "staff_crystal": staff_crystal,
    }


def build_mage_tier(base: Image.Image, tier: int) -> Image.Image:
    if tier == 1:
        return base.copy()

    arr = np.array(base).copy()
    m = _mage_regions(arr)
    behind = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    front = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    db = ImageDraw.Draw(behind)
    df = ImageDraw.Draw(front)

    if tier == 2:
        # T2: Runic Spellweaver (Verdigris Emerald)
        remap_ramp(arr, m["robe"], [(22, 52, 48), (34, 86, 78), (54, 134, 118), (94, 198, 168)])
        remap_ramp(arr, m["trim"], [(132, 108, 48), (186, 156, 74), (232, 206, 122)])
        remap_ramp(arr, m["boots"], [(24, 34, 36), (42, 58, 60), (68, 90, 92)])
        remap_ramp(arr, m["staff_crystal"], [(28, 118, 96), (68, 204, 164), (168, 255, 224), (236, 255, 248)])
        draw_floating_sigil(df, 88, 60, rgba("#4fd1b5"), rgba("#e0fff7"), size=3)

    elif tier == 3:
        # T3: Astral Conjurer (Lapis Azure & Silver)
        remap_ramp(arr, m["robe"], [(20, 32, 68), (34, 58, 122), (56, 98, 186), (112, 166, 245)])
        remap_ramp(arr, m["trim"], [(128, 146, 186), (182, 202, 236), (230, 242, 255)])
        remap_ramp(arr, m["boots"], [(22, 28, 50), (42, 56, 96), (72, 92, 142)])
        remap_ramp(arr, m["inner_dress"], [(20, 22, 38), (36, 40, 68), (58, 64, 102)])
        remap_ramp(arr, m["staff_crystal"], [(42, 96, 208), (104, 174, 255), (192, 232, 255), (248, 252, 255)])
        for dx, dy in [(-6, 1), (-4, 2), (4, -2), (6, -1), (0, -6), (0, 6)]:
            df.point((36 + dx, 29 + dy), fill=rgba("#9ecbff"))
        draw_floating_sigil(df, 88, 60, rgba("#6ea8ff"), rgba("#eef6ff"), size=3)

    elif tier == 4:
        # T4: Solar Archmage (Warm Amber-Gold Hair/Mantle & Imperial Scarlet-Gold Robes)
        remap_ramp(arr, m["hair"], [(106, 56, 30), (168, 96, 44), (222, 148, 72), (255, 204, 122)])
        remap_ramp(arr, m["robe"], [(78, 24, 26), (134, 38, 34), (194, 68, 42), (238, 134, 66)])
        remap_ramp(arr, m["trim"], [(158, 106, 24), (214, 158, 48), (248, 208, 96), (255, 244, 186)])
        remap_ramp(arr, m["boots"], [(48, 26, 22), (82, 46, 36), (124, 76, 52)])
        remap_ramp(arr, m["staff_shaft"], [(132, 88, 24), (192, 138, 42), (240, 194, 82)])
        remap_ramp(arr, m["staff_crystal"], [(186, 112, 22), (244, 182, 52), (255, 232, 128), (255, 252, 224)])
        draw_smooth_ring(db, 64, 30, 19.0, rgba("#e6ae45"), rgba("#fff0b5"), arc_only=True)
        df.line([(59, 24), (72, 24)], fill=rgba("#f5c65c"))
        df.point((65, 23), fill=rgba("#fff5cc"))
        draw_floating_sigil(df, 88, 59, rgba("#f0c25e"), rgba("#fff7d6"), size=4)

    elif tier == 5:
        # T5: Crimson Voidcaster (Rose-Silver Hair, Obsidian-Crimson Robes & Floating Ruby Shards)
        remap_ramp(arr, m["hair"], [(72, 44, 62), (124, 78, 104), (186, 136, 166), (234, 208, 226)])
        remap_ramp(arr, m["robe"], [(36, 12, 26), (72, 20, 44), (124, 32, 68), (192, 66, 108)])
        remap_ramp(arr, m["trim"], [(152, 104, 48), (212, 152, 74), (248, 202, 122)])
        remap_ramp(arr, m["inner_dress"], [(20, 12, 22), (38, 20, 38), (62, 32, 58)])
        remap_ramp(arr, m["boots"], [(22, 14, 22), (44, 24, 42), (76, 38, 66)])
        remap_ramp(arr, m["staff_shaft"], [(42, 26, 40), (74, 44, 68), (118, 72, 102)])
        remap_ramp(arr, m["staff_crystal"], [(142, 26, 62), (218, 64, 114), (255, 148, 182), (255, 236, 242)])
        draw_crystal_shard(db, 24, 44, rgba("#7a183b"), rgba("#e8467a"), rgba("#ffe0eb"))
        draw_crystal_shard(df, 93, 42, rgba("#7a183b"), rgba("#e8467a"), rgba("#ffe0eb"))
        draw_floating_sigil(df, 89, 60, rgba("#ff6b8b"), rgba("#ffe6ed"), size=3)

    elif tier == 6:
        # T6: Celestial Magus (Clean full Silver-Lavender Hair, Royal Violet/Gold, Arched Seraph Wings)
        remap_ramp(arr, m["hair"], [(82, 72, 124), (138, 126, 188), (194, 186, 234), (236, 232, 252)])
        remap_ramp(arr, m["robe"], [(46, 24, 86), (82, 46, 144), (128, 78, 198), (186, 148, 242)])
        remap_ramp(arr, m["trim"], [(152, 106, 28), (206, 154, 52), (244, 202, 102), (255, 240, 184)])
        remap_ramp(arr, m["inner_dress"], [(24, 18, 42), (40, 32, 72), (62, 52, 106)])
        remap_ramp(arr, m["boots"], [(28, 20, 56), (48, 36, 94), (78, 62, 134)])
        remap_ramp(arr, m["staff_shaft"], [(132, 90, 28), (188, 138, 48), (238, 194, 88), (255, 236, 170)])
        remap_ramp(arr, m["staff_crystal"], [(112, 68, 186), (176, 130, 248), (242, 208, 122), (255, 250, 224)])

        wings = draw_celestial_wings_128(63, 47)
        behind = Image.alpha_composite(behind, wings)
        db = ImageDraw.Draw(behind)
        draw_smooth_ring(db, 64, 31, 20.5, rgba("#bda0ff"), rgba("#ffe9a3"), arc_only=False)

        df.line([(59, 23), (72, 23)], fill=rgba("#f0be56"))
        df.rectangle([64, 20, 67, 22], fill=rgba("#fff0b5"))
        df.point((61, 21), fill=rgba("#f0be56"))
        df.point((70, 21), fill=rgba("#f0be56"))
        df.point((65, 21), fill=rgba("#b882ff"))
        draw_floating_sigil(df, 91, 61, rgba("#f2c864"), rgba("#fff7d6"), size=4)

    body = Image.fromarray(arr, mode="RGBA")
    if tier in (4, 5, 6):
        front = add_pixel_outline(front, rgba("#150d22"))
    out = Image.alpha_composite(behind, body)
    out = Image.alpha_composite(out, front)
    return out


# ==============================================================================
# STRENGTH EVOLUTIONS (Knight: Tiers 1..6)
# ==============================================================================

def _strength_regions(arr: np.ndarray) -> dict[str, np.ndarray]:
    yy, xx = np.mgrid[0:128, 0:128]
    a = arr[:, :, 3] > 0
    r = arr[:, :, 0].astype(int)
    g = arr[:, :, 1].astype(int)
    b = arr[:, :, 2].astype(int)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    blue_fabric = a & (b > r + 14) & (luma > 32) & (luma < 178)
    shield_cross = a & (xx >= 75) & (xx <= 94) & (yy >= 48) & (yy <= 86) & (luma >= 162) & (b >= r)
    leather_belt = a & (yy >= 48) & (yy <= 80) & (r > b + 12) & (luma > 35)
    sword_blade = a & (xx >= 40) & (xx <= 70) & (yy >= 78) & (yy <= 114) & (luma > 72) & (np.abs(r - b) < 26)
    armor = a & (~blue_fabric) & (~shield_cross) & (~leather_belt) & (~sword_blade) & (luma > 28) & (np.abs(r - b) < 26)

    return {
        "blue": blue_fabric,
        "cross": shield_cross,
        "leather": leather_belt,
        "blade": sword_blade,
        "armor": armor,
    }


def _draw_knight_plume(
    draw: ImageDraw.ImageDraw,
    top_col: tuple[int, int, int, int],
    mid_col: tuple[int, int, int, int],
    dark_col: tuple[int, int, int, int],
    length: int = 18,
) -> None:
    for i in range(length):
        t = i / max(1, length - 1)
        px = 64 - i
        py = 13 - int(math.sin(t * 2.5) * 4.5) + int((t ** 1.4) * 10)
        rad = 2 if i < length * 0.55 else 1 if i < length * 0.85 else 0
        if rad > 0:
            draw.ellipse([px - rad, py - rad, px + rad, py + rad], fill=mid_col if i < length * 0.65 else dark_col)
            draw.point((px, py - rad), fill=top_col)
        else:
            draw.point((px, py), fill=dark_col)


def _draw_knight_cape(
    draw: ImageDraw.ImageDraw,
    light_col: tuple[int, int, int, int],
    mid_col: tuple[int, int, int, int],
    dark_col: tuple[int, int, int, int],
    tattered: bool = False,
) -> None:
    for y in range(40, 108):
        t = (y - 40) / 68.0
        x_left = int(42 - t * 12)
        x_right = int(68 + t * 8)
        for x in range(x_left, x_right):
            if tattered and y > 102 and (x + y) % 4 == 0:
                continue
            if y > 104 and (x + y) % 5 == 0:
                continue
            col = light_col if x < x_left + 4 else dark_col if x > x_right - 6 else mid_col
            draw.point((x, y), fill=col)


def build_strength_tier(base: Image.Image, tier: int) -> Image.Image:
    if tier == 1:
        return base.copy()

    arr = np.array(base).copy()
    m = _strength_regions(arr)
    behind = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    front = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    db = ImageDraw.Draw(behind)
    df = ImageDraw.Draw(front)
    glow_eyes: tuple[int, int, int, int] | None = None

    if tier == 2:
        # T2: Vanguard Bastion (Tempered Jade tabard/shield & gunmetal steel)
        remap_ramp(arr, m["blue"], [(24, 58, 38), (38, 96, 62), (58, 146, 94), (104, 206, 144)])
        remap_ramp(arr, m["armor"], [(36, 40, 44), (66, 72, 78), (112, 120, 128), (178, 188, 196)])
        _draw_knight_plume(db, rgba("#96f2ba"), rgba("#48ad72"), rgba("#215c3a"), length=13)
        behind = add_pixel_outline(behind, rgba("#121418"))

    elif tier == 3:
        # T3: Colossus Breaker (Blued Cobalt Steel + Sapphire Crest + Azure Blade)
        remap_ramp(arr, m["blue"], [(22, 46, 96), (38, 82, 158), (68, 128, 224), (132, 186, 255)])
        remap_ramp(arr, m["armor"], [(30, 38, 56), (56, 70, 102), (98, 122, 168), (174, 198, 238)])
        remap_ramp(arr, m["blade"], [(54, 118, 184), (108, 184, 244), (186, 234, 255), (244, 252, 255)])
        _draw_knight_plume(db, rgba("#a6d0ff"), rgba("#4c8fe6"), rgba("#204788"), length=17)
        behind = add_pixel_outline(behind, rgba("#101420"))

    elif tier == 4:
        # T4: Gilded Warlord (Burnished Gold & Ivory Plate + Crimson Cape & Golden Horns)
        remap_ramp(arr, m["blue"], [(88, 20, 28), (138, 30, 40), (186, 48, 56), (228, 84, 88)])
        remap_ramp(arr, m["cross"], [(210, 204, 190), (242, 238, 226), (255, 255, 250)])
        remap_ramp(arr, m["armor"], [(64, 46, 20), (118, 84, 34), (178, 134, 54), (242, 202, 108)])
        remap_ramp(arr, m["blade"], [(148, 108, 32), (206, 158, 54), (248, 214, 112), (255, 248, 214)])
        _draw_knight_cape(db, rgba("#ba283c"), rgba("#871828"), rgba("#520d17"))
        _draw_knight_plume(db, rgba("#fff0b0"), rgba("#e8b246"), rgba("#966616"), length=20)
        behind = add_pixel_outline(behind, rgba("#140d08"))
        for side in (-1, 1):
            hx = 65 + side * 6
            for i in range(6):
                df.line([(hx + side * i, 19 - i), (hx + side * i, 20 - i)], fill=rgba("#ffe28c") if i > 2 else rgba("#cf9834"))
        front = add_pixel_outline(front, rgba("#140d08"))

    elif tier == 5:
        # T5: Crimson Juggernaut (Charred Blood-Iron + Crimson Ember Cross & Greatsword)
        remap_ramp(arr, m["blue"], [(64, 14, 20), (108, 20, 30), (162, 34, 46), (220, 62, 72)])
        remap_ramp(arr, m["cross"], [(164, 36, 40), (228, 66, 58), (255, 132, 92), (255, 224, 178)])
        remap_ramp(arr, m["armor"], [(26, 20, 24), (48, 36, 42), (82, 62, 70), (138, 108, 114)])
        remap_ramp(arr, m["blade"], [(136, 36, 28), (214, 72, 42), (255, 148, 74), (255, 232, 168)])
        _draw_knight_cape(db, rgba("#b82334"), rgba("#7c1420"), rgba("#470a12"), tattered=True)
        _draw_knight_plume(db, rgba("#ff8f70"), rgba("#d93438"), rgba("#7d141c"), length=22)
        behind = add_pixel_outline(behind, rgba("#12080a"))
        for side in (-1, 1):
            hx = 65 + side * 6
            for i in range(7):
                df.line([(hx + side * i, 19 - i), (hx + side * i, 21 - i)], fill=rgba("#ff9b70") if i > 4 else rgba("#9c5056"))
        front = add_pixel_outline(front, rgba("#12080a"))
        glow_eyes = rgba("#ff875c")

    elif tier == 6:
        # T6: Titan of Ashenspire (Approved Obsidian-Indigo & Sovereign Crimson + Astral Runeblade)
        remap_ramp(arr, m["blue"], [(76, 16, 28), (126, 24, 42), (178, 38, 60), (222, 68, 86)])
        remap_ramp(arr, m["cross"], [(168, 122, 34), (214, 164, 54), (248, 206, 98), (255, 242, 184)])
        remap_ramp(arr, m["armor"], [(24, 28, 48), (48, 56, 94), (92, 110, 164), (168, 192, 238)])
        remap_ramp(arr, m["blade"], [(34, 96, 156), (72, 168, 232), (148, 234, 255), (238, 252, 255)])
        _draw_knight_cape(db, rgba("#a62038"), rgba("#78162a"), rgba("#4a0e1b"))
        _draw_knight_plume(db, rgba("#ff8294"), rgba("#d62d48"), rgba("#8c182c"), length=24)
        behind = add_pixel_outline(behind, rgba("#10080c"))
        for side in (-1, 1):
            hx = 65 + side * 6
            for i in range(8):
                df.line([(hx + side * i, 19 - i), (hx + side * i, 21 - i)], fill=rgba("#f2c86b") if i > 4 else rgba("#9eb0de"))
        front = add_pixel_outline(front, rgba("#10080c"))
        glow_eyes = rgba("#9ef5ff")

    # Apply narrow razor visor eye slits right inside the dark helmet slit (no bulky goggle outline!)
    if glow_eyes is not None:
        df_eye = ImageDraw.Draw(front)
        df_eye.line([(62, 24), (63, 24)], fill=glow_eyes)
        df_eye.line([(68, 24), (69, 24)], fill=glow_eyes)

    body = Image.fromarray(arr, mode="RGBA")
    out = Image.alpha_composite(behind, body)
    out = Image.alpha_composite(out, front)
    return out


# ==============================================================================
# DEX EVOLUTIONS (Shadow Blade: Tiers 1..6)
# ==============================================================================

def _dex_regions(arr: np.ndarray) -> dict[str, np.ndarray]:
    yy, xx = np.mgrid[0:128, 0:128]
    a = arr[:, :, 3] > 0
    r = arr[:, :, 0].astype(int)
    g = arr[:, :, 1].astype(int)
    b = arr[:, :, 2].astype(int)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    is_skin = a & (r > 165) & (g > 112) & (b > 65) & ((r - b) > 26)
    hair = a & (~is_skin) & (yy < 46) & (luma > 28) & (r > g + 12)
    sash = a & (~is_skin) & (yy >= 54) & (r > g + 20) & (luma > 30)
    blades = a & (luma > 74) & (((xx < 52) & (yy > 72)) | ((xx > 74) & (yy > 72)))
    leather = a & (~is_skin) & (~hair) & (~sash) & (~blades) & (luma > 24) & (yy >= 42)
    return {"skin": is_skin, "hair": hair, "sash": sash, "blades": blades, "leather": leather}


def build_dex_tier(base: Image.Image, tier: int) -> Image.Image:
    if tier == 1:
        return base.copy()

    arr = np.array(base).copy()
    m = _dex_regions(arr)
    behind = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    front = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    db = ImageDraw.Draw(behind)
    df = ImageDraw.Draw(front)

    if tier == 2:
        # T2: Phantom Blade (Wind Jade sash & wind-edged daggers)
        remap_ramp(arr, m["sash"], [(22, 76, 48), (38, 134, 82), (68, 206, 132), (168, 252, 204)])
        remap_ramp(arr, m["leather"], [(24, 24, 30), (40, 42, 50), (62, 66, 76), (92, 98, 112)])
        remap_ramp(arr, m["blades"], [(52, 108, 86), (104, 188, 148), (178, 242, 206), (238, 255, 246)])

    elif tier == 3:
        # T3: Gale Assassin (Tempest Blue sash, mask & frost-azure blades)
        remap_ramp(arr, m["sash"], [(20, 68, 106), (38, 118, 178), (74, 188, 246), (192, 242, 255)])
        remap_ramp(arr, m["leather"], [(18, 24, 42), (32, 42, 74), (54, 70, 116), (88, 112, 168)])
        remap_ramp(arr, m["blades"], [(42, 108, 152), (88, 186, 238), (168, 238, 255), (242, 252, 255)])
        df.polygon([(61, 35), (71, 34), (71, 39), (66, 41), (61, 39)], fill=rgba("#182848"))
        df.line([(61, 35), (71, 34)], fill=rgba("#52c8ff"))

    elif tier == 4:
        # T4: Gilded Mirage (Mirage Gold & Obsidian + Platinum-Ash Hair)
        remap_ramp(arr, m["hair"], [(82, 76, 84), (138, 130, 142), (194, 188, 198), (236, 232, 240)])
        remap_ramp(arr, m["sash"], [(128, 92, 24), (192, 144, 42), (242, 198, 86), (255, 242, 182)])
        remap_ramp(arr, m["leather"], [(20, 18, 24), (36, 32, 42), (58, 52, 66), (92, 82, 102)])
        remap_ramp(arr, m["blades"], [(136, 102, 32), (204, 162, 58), (248, 218, 124), (255, 248, 218)])
        df.polygon([(61, 35), (71, 34), (71, 39), (66, 41), (61, 39)], fill=rgba("#201c28"))
        df.line([(61, 35), (71, 34)], fill=rgba("#f2c85b"))
        df.point((63, 33), fill=rgba("#ffe68a"))
        df.point((69, 33), fill=rgba("#ffe68a"))

    elif tier == 5:
        # T5: Bloodmoon Stalker (Ash-Silver hair, Bloodmoon Crimson blades & crescent halo)
        remap_ramp(arr, m["hair"], [(94, 72, 84), (154, 128, 144), (208, 188, 202), (244, 236, 244)])
        remap_ramp(arr, m["sash"], [(112, 18, 38), (176, 32, 64), (238, 66, 104), (255, 178, 196)])
        remap_ramp(arr, m["leather"], [(22, 14, 22), (40, 24, 38), (66, 38, 60), (104, 58, 88)])
        remap_ramp(arr, m["blades"], [(132, 24, 48), (208, 52, 86), (255, 128, 154), (255, 228, 234)])
        for deg in range(-125, 126):
            rad = math.radians(deg - 90)
            hx = round(63 + math.cos(rad) * 19.5)
            hy = round(31 + math.sin(rad) * 19.5)
            db.point((hx, hy), fill=rgba("#ff5c7a") if abs(deg) < 80 else rgba("#9e2240"))
        df.polygon([(61, 35), (71, 34), (71, 39), (66, 41), (61, 39)], fill=rgba("#1f121b"))
        df.line([(61, 35), (71, 34)], fill=rgba("#ff5c7a"))
        df.point((63, 33), fill=rgba("#ff9eb2"))
        df.point((69, 33), fill=rgba("#ff9eb2"))

    elif tier == 6:
        # T6: Eclipse Sovereign (Approved Midnight Indigo + Luminous Silver-White + Eclipse Cyan!)
        remap_ramp(arr, m["hair"], [(88, 92, 134), (154, 162, 206), (212, 222, 248), (246, 250, 255)])
        remap_ramp(arr, m["sash"], [(24, 86, 84), (48, 152, 146), (92, 226, 206), (206, 255, 246)])
        remap_ramp(arr, m["leather"], [(20, 16, 38), (38, 30, 72), (68, 54, 118), (118, 96, 178)])
        remap_ramp(arr, m["blades"], [(44, 118, 132), (88, 198, 206), (168, 248, 242), (240, 255, 252)])
        for deg in range(-140, 141):
            rad = math.radians(deg - 90)
            hx = round(63 + math.cos(rad) * 20.0)
            hy = round(31 + math.sin(rad) * 20.0)
            db.point((hx, hy), fill=rgba("#72f2d8") if deg % 20 == 0 else rgba("#8c68d9"))
        df.polygon([(61, 35), (71, 34), (71, 39), (66, 41), (61, 39)], fill=rgba("#201a38"))
        df.line([(61, 35), (71, 34)], fill=rgba("#72f2d8"))
        df.point((63, 33), fill=rgba("#9efcf0"))
        df.point((69, 33), fill=rgba("#9efcf0"))

    body = Image.fromarray(arr, mode="RGBA")
    out = Image.alpha_composite(behind, body)
    out = Image.alpha_composite(out, front)
    return out


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    bases = {cid: extract_128(p) for cid, p in RAW_V5.items()}

    builders = {
        "mage": build_mage_tier,
        "strength": build_strength_tier,
        "dex": build_dex_tier,
    }

    for cid, base in bases.items():
        for tier in range(1, 7):
            sprite = builders[cid](base, tier)
            sprite.save(OUT_DIR / f"{cid}_t{tier}_128.png")
            sprite.resize((384, 384), Image.Resampling.NEAREST).save(OUT_DIR / f"{cid}_t{tier}_x3.png")
        print(f"Built {cid} tiers 1..6 (128x128 & 384x384)")


if __name__ == "__main__":
    main()

"""
Embed-First Pixel-Art Map Asset Generator for Ashenspire: Idle Depths.

Inspired by classic subterranean cartography & battlemaps (organic carved chambers
floating in deep obsidian void with crystal/flesh/ash/ice veins):
- assets/pixel_v5/map/bg_main_x3.png   (960x600 - Main Descent & 5 Cores)
- assets/pixel_v5/map/bg_relic_x3.png  (960x600 - Relic Realms)
- assets/pixel_v5/map/bg_abyss_x3.png  (960x600 - The Abyss)
- Plus crisp pixel-art landmark icons (Soul Cores, Crater Altar, Citadel, Player Pin).
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "pixel_v5" / "map"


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


def save_icon(img: Image.Image, name: str, scale: int = 3) -> None:
    img.save(OUT_DIR / f"{name}.png")
    img.resize((img.width * scale, img.height * scale), Image.Resampling.NEAREST).save(
        OUT_DIR / f"{name}_x{scale}.png"
    )


class CavernPainter:
    """Renders organic jagged rock/tunnel caverns floating in deep black void."""

    def __init__(self, w: int = 320, h: int = 200, bg_hex: str = "#060509") -> None:
        self.w = w
        self.h = h
        self.bg = rgba(bg_hex)
        self.mask = np.zeros((h, w), dtype=bool)
        self.layer_id = np.zeros((h, w), dtype=np.int32)
        self.themes: dict[int, tuple[tuple[int, int, int, int], tuple[int, int, int, int], tuple[int, int, int, int], tuple[int, int, int, int]]] = {}
        self.details: list[tuple[str, int, int, tuple[int, int, int, int], tuple[int, int, int, int]]] = []

    def add_tunnel(
        self,
        p0: tuple[int, int],
        p1: tuple[int, int],
        radius: float,
        tid: int,
        wobble: float = 1.4,
        phase: float = 0.0,
    ) -> None:
        x0, y0 = p0[0] / 3.0, p0[1] / 3.0
        x1, y1 = p1[0] / 3.0, p1[1] / 3.0
        dist = math.hypot(x1 - x0, y1 - y0)
        steps = max(2, int(dist * 2))
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        nx = -(y1 - y0) / max(1e-4, dist)
        ny = (x1 - x0) / max(1e-4, dist)

        for i in range(steps + 1):
            t = i / steps
            off = wobble * math.sin(t * math.pi * 3.0 + phase) if 0.08 < t < 0.92 else 0.0
            cx = x0 + (x1 - x0) * t + nx * off
            cy = y0 + (y1 - y0) * t + ny * off
            r_local = radius + 0.8 * math.sin(t * 9.0 + phase)
            hit = ((xx - cx) ** 2 + (yy - cy) ** 2) <= (r_local ** 2)
            self.mask |= hit
            self.layer_id[hit] = tid

    def add_chamber(
        self,
        center: tuple[int, int],
        rx: float,
        ry: float,
        tid: int,
        phase: float = 0.0,
        jag: float = 0.18,
    ) -> None:
        cx, cy = center[0] / 3.0, center[1] / 3.0
        yy, xx = np.mgrid[0:self.h, 0:self.w]
        dx = xx - cx
        dy = yy - cy
        ang = np.arctan2(dy, dx)
        warp = 1.0 + jag * np.sin(ang * 5.0 + phase) + (jag * 0.5) * np.cos(ang * 9.0 - phase)
        norm = ((dx / max(1.0, rx)) ** 2 + (dy / max(1.0, ry)) ** 2)
        hit = norm <= (warp ** 2)
        self.mask |= hit
        self.layer_id[hit] = tid

    def set_theme(
        self,
        tid: int,
        rim_outer: str,
        rim_inner: str,
        floor_mid: str,
        floor_core: str,
    ) -> None:
        self.themes[tid] = (rgba(rim_outer), rgba(rim_inner), rgba(floor_mid), rgba(floor_core))

    def add_crystal(self, pos: tuple[int, int], col_mid: str, col_hi: str) -> None:
        self.details.append(("crystal", int(pos[0] / 3), int(pos[1] / 3), rgba(col_mid), rgba(col_hi)))

    def add_vein_dot(self, pos: tuple[int, int], col: str) -> None:
        self.details.append(("dot", int(pos[0] / 3), int(pos[1] / 3), rgba(col), rgba(col)))

    def render(self) -> Image.Image:
        img = Image.new("RGBA", (self.w, self.h), self.bg)
        px = img.load()

        # Compute signed 1-3px rock distance inward from void edge for crisp hand-drawn cave walls!
        mask = self.mask
        # Morphological erosion approximation (manhattan rings)
        inner1 = np.zeros_like(mask)
        inner1[1:-1, 1:-1] = (
            mask[1:-1, 1:-1]
            & mask[:-2, 1:-1]
            & mask[2:, 1:-1]
            & mask[1:-1, :-2]
            & mask[1:-1, 2:]
        )
        inner2 = np.zeros_like(mask)
        inner2[1:-1, 1:-1] = (
            inner1[1:-1, 1:-1]
            & inner1[:-2, 1:-1]
            & inner1[2:, 1:-1]
            & inner1[1:-1, :-2]
            & inner1[1:-1, 2:]
        )
        inner4 = np.zeros_like(mask)
        inner4[2:-2, 2:-2] = (
            inner2[2:-2, 2:-2]
            & inner2[:-4, 2:-2]
            & inner2[4:, 2:-2]
            & inner2[2:-2, :-4]
            & inner2[2:-2, 4:]
        )

        ys, xs = np.where(mask)
        for y, x in zip(ys, xs):
            tid = int(self.layer_id[y, x])
            rim_o, rim_i, fl_m, fl_c = self.themes[tid]
            if not inner1[y, x]:
                # Craggy dark outer rock lip
                px[x, y] = rim_o
            elif not inner2[y, x]:
                # Lit bevel rim (gives Hollow Knight / Crimson Sanguaria carved cavern depth!)
                px[x, y] = rim_i
            elif inner4[y, x]:
                # Subtle organic stone pebble variation inside inner chambers
                stone_n = ((x * 73 + y * 139) ^ (x * y)) & 7
                px[x, y] = fl_c if stone_n < 5 else fl_m
            else:
                px[x, y] = fl_m

        # Crisp pixel accents (glowing crystals, embers, spores)
        d = ImageDraw.Draw(img)
        for kind, cx, cy, cm, ch in self.details:
            if not (2 <= cx < self.w - 2 and 2 <= cy < self.h - 2):
                continue
            if kind == "crystal":
                d.polygon([(cx, cy - 2), (cx + 2, cy), (cx, cy + 2), (cx - 2, cy)], fill=cm)
                px[cx, cy] = ch
            else:
                px[cx, cy] = cm

        return img


def build_bg_main() -> Image.Image:
    cp = CavernPainter(320, 200, "#060509")
    # Themes: (rim_outer, rim_inner, floor_mid, floor_core)
    cp.set_theme(1, "#2a231b", "#4f402d", "#181410", "#211c16")  # Main Descent stone & bronze
    cp.set_theme(2, "#132e22", "#265c42", "#0c1d15", "#12291e")  # Mire Drains
    cp.set_theme(3, "#3b170e", "#782f1b", "#1e0c08", "#2b120b")  # Cinder Caldera
    cp.set_theme(4, "#143042", "#275d80", "#0b1a24", "#102533")  # Rime Fissure
    cp.set_theme(5, "#2b143d", "#56287a", "#160b21", "#201030")  # Blighted Choir
    cp.set_theme(6, "#17274d", "#2c4c94", "#0c1429", "#111d3b")  # Stormspire
    cp.set_theme(7, "#362652", "#694ba1", "#181129", "#22183b")  # Shattered Crater

    # Central Main Descent Spine (D1 -> D10 -> UC)
    spine = [(480, 102), (480, 140), (480, 178), (480, 216), (480, 256), (480, 296), (480, 342), (480, 390), (480, 438), (480, 486)]
    for i in range(len(spine) - 1):
        cp.add_tunnel(spine[i], spine[i + 1], radius=4.2, tid=1, wobble=0.6, phase=i * 0.7)
        cp.add_chamber(spine[i], rx=6.8, ry=5.2, tid=1, phase=i * 1.1, jag=0.14)
    cp.add_tunnel((480, 486), (480, 540), radius=5.0, tid=7, wobble=0.5)
    cp.add_chamber((480, 540), rx=16.5, ry=11.0, tid=7, phase=0.3, jag=0.16)

    # Branch 1: Mire Drains (D4 -> S1 -> S2 -> S3 -> S4)
    mire_pts = [(480, 216), (356, 196), (266, 170), (176, 192), (92, 162)]
    for i in range(len(mire_pts) - 1):
        cp.add_tunnel(mire_pts[i], mire_pts[i + 1], radius=3.4, tid=2, wobble=1.5, phase=i)
        if i > 0:
            cp.add_chamber(mire_pts[i], rx=8.0, ry=6.5, tid=2, phase=i * 1.3)
    cp.add_chamber((92, 162), rx=12.0, ry=10.5, tid=2, phase=2.1, jag=0.18)

    # Branch 2: Cinder Caldera (D6 -> V1 -> V2 -> V3 -> V4)
    cinder_pts = [(480, 296), (604, 264), (694, 230), (784, 258), (868, 224)]
    for i in range(len(cinder_pts) - 1):
        cp.add_tunnel(cinder_pts[i], cinder_pts[i + 1], radius=3.4, tid=3, wobble=1.4, phase=i + 0.5)
        if i > 0:
            cp.add_chamber(cinder_pts[i], rx=8.5, ry=6.8, tid=3, phase=i * 1.5)
    cp.add_chamber((868, 224), rx=12.5, ry=10.5, tid=3, phase=1.4, jag=0.2)

    # Branch 3: Rime Fissure (D7 -> F1 -> F2 -> F3 -> F4)
    rime_pts = [(480, 342), (356, 334), (266, 356), (176, 324), (92, 304)]
    for i in range(len(rime_pts) - 1):
        cp.add_tunnel(rime_pts[i], rime_pts[i + 1], radius=3.4, tid=4, wobble=1.3, phase=i + 1.1)
        if i > 0:
            cp.add_chamber(rime_pts[i], rx=8.2, ry=6.6, tid=4, phase=i * 1.7)
    cp.add_chamber((92, 304), rx=12.0, ry=10.5, tid=4, phase=0.8, jag=0.22)

    # Branch 4: Blighted Choir (F2 -> C1 -> C2 -> C3)
    blight_pts = [(266, 356), (266, 468), (178, 504), (92, 480)]
    for i in range(len(blight_pts) - 1):
        cp.add_tunnel(blight_pts[i], blight_pts[i + 1], radius=3.4, tid=5, wobble=1.5, phase=i + 2.0)
        if i > 0:
            cp.add_chamber(blight_pts[i], rx=8.2, ry=6.8, tid=5, phase=i * 1.2)
    cp.add_chamber((92, 480), rx=12.0, ry=10.5, tid=5, phase=2.4, jag=0.18)

    # Branch 5: Stormspire (D9 -> W1 -> W2 -> W3 -> W4)
    storm_pts = [(480, 438), (604, 438), (694, 468), (784, 428), (868, 464)]
    for i in range(len(storm_pts) - 1):
        cp.add_tunnel(storm_pts[i], storm_pts[i + 1], radius=3.4, tid=6, wobble=1.5, phase=i + 0.9)
        if i > 0:
            cp.add_chamber(storm_pts[i], rx=8.2, ry=6.8, tid=6, phase=i * 1.6)
    cp.add_chamber((868, 464), rx=12.5, ry=10.5, tid=6, phase=1.9, jag=0.2)

    # Atmospheric crystals & ember sparkles inside caverns
    for pos in [(125, 165), (220, 185), (310, 188)]:
        cp.add_crystal(pos, "#2e9968", "#8affcc")
    for pos in [(650, 244), (745, 244), (835, 240)]:
        cp.add_crystal(pos, "#cf4b1f", "#ffb066")
    for pos in [(135, 318), (225, 342), (312, 348)]:
        cp.add_crystal(pos, "#3ea0cf", "#bdf2ff")
    for pos in [(230, 488), (138, 492)]:
        cp.add_crystal(pos, "#8e48cf", "#ebbfff")
    for pos in [(648, 452), (742, 446), (828, 446)]:
        cp.add_crystal(pos, "#4078d9", "#c2ddff")

    return cp.render()


def build_bg_relic() -> Image.Image:
    cp = CavernPainter(320, 200, "#060508")
    cp.set_theme(1, "#33221a", "#66402b", "#1c120d", "#261812")  # Ashen Wastes
    cp.set_theme(2, "#3d1219", "#802431", "#210a0e", "#2e0e14")  # Flesh Realm (crimson organic!)
    cp.set_theme(3, "#17301e", "#2e633d", "#0c1c11", "#132919")  # Meadows
    cp.set_theme(4, "#3b2c1a", "#7a5b32", "#1c150c", "#261d11")  # Citadel & Tower
    cp.set_theme(5, "#28173d", "#522e7d", "#150c21", "#1e1130")  # St. Spoaga Abbey
    cp.set_theme(6, "#1b2c38", "#385a73", "#0e171f", "#14222e")  # Iron Automata / Robots
    cp.set_theme(7, "#451324", "#94284d", "#240a14", "#360f1d")  # The Deep Core

    # Ashen Wastes spine (AW1 -> AW5 -> T1 -> T5 -> DC)
    aw_pts = [(480, 84), (480, 132), (480, 180), (480, 228), (480, 274)]
    for i in range(len(aw_pts) - 1):
        cp.add_tunnel(aw_pts[i], aw_pts[i + 1], radius=4.0, tid=1, wobble=1.0)
        cp.add_chamber(aw_pts[i], rx=7.5, ry=5.5, tid=1, phase=i)
    cp.add_chamber((480, 274), rx=8.0, ry=5.5, tid=1)

    cit_pts = [(480, 274), (480, 326), (480, 368), (480, 410), (480, 452), (480, 496)]
    for i in range(len(cit_pts) - 1):
        cp.add_tunnel(cit_pts[i], cit_pts[i + 1], radius=4.5, tid=4, wobble=0.4)
        cp.add_chamber(cit_pts[i + 1], rx=8.5, ry=5.8, tid=4, phase=i * 0.5, jag=0.08)

    cp.add_tunnel((480, 496), (480, 548), radius=5.2, tid=7, wobble=0.6)
    cp.add_chamber((480, 548), rx=17.0, ry=11.0, tid=7, phase=0.2, jag=0.16)

    # Flesh Realm (AW2 -> FR1 -> FR4) - sinuous arterial blood tunnels!
    fr_pts = [(480, 132), (240, 136), (210, 180), (182, 224), (156, 268)]
    for i in range(len(fr_pts) - 1):
        cp.add_tunnel(fr_pts[i], fr_pts[i + 1], radius=3.8, tid=2, wobble=2.2, phase=i * 1.4)
        cp.add_chamber(fr_pts[i + 1], rx=8.5, ry=7.0, tid=2, phase=i * 1.9, jag=0.24)

    # Meadows + The Tower (AW2 -> M1 -> M4 -> TO)
    m_pts = [(480, 132), (720, 136), (744, 180), (768, 224), (792, 268)]
    for i in range(len(m_pts) - 1):
        cp.add_tunnel(m_pts[i], m_pts[i + 1], radius=3.6, tid=3, wobble=1.5, phase=i * 0.9)
        cp.add_chamber(m_pts[i + 1], rx=8.2, ry=6.5, tid=3, phase=i * 1.1, jag=0.18)
    cp.add_tunnel((792, 268), (874, 256), radius=3.2, tid=4, wobble=0.8)
    cp.add_chamber((874, 256), rx=10.5, ry=10.5, tid=4, jag=0.1)

    # Abbey of St. Spoaga (T5 -> B1 -> B5)
    b_pts = [(480, 496), (312, 496), (252, 454), (204, 412), (162, 370), (126, 328)]
    for i in range(len(b_pts) - 1):
        cp.add_tunnel(b_pts[i], b_pts[i + 1], radius=3.5, tid=5, wobble=1.3, phase=i * 1.2)
        cp.add_chamber(b_pts[i + 1], rx=8.2, ry=6.6, tid=5, phase=i * 1.5, jag=0.16)

    # Robots / Iron Automata (T5 -> R1 -> R5)
    r_pts = [(480, 496), (648, 496), (708, 454), (756, 412), (798, 370), (834, 328)]
    for i in range(len(r_pts) - 1):
        cp.add_tunnel(r_pts[i], r_pts[i + 1], radius=3.5, tid=6, wobble=0.5)
        cp.add_chamber(r_pts[i + 1], rx=8.0, ry=6.2, tid=6, phase=i, jag=0.06)

    for pos in [(225, 160), (195, 205), (168, 248)]:
        cp.add_crystal(pos, "#b8283e", "#ff8093")
    for pos in [(732, 160), (756, 202), (782, 246)]:
        cp.add_crystal(pos, "#47a365", "#a8ffc2")
    for pos in [(225, 434), (180, 392)]:
        cp.add_crystal(pos, "#8347bf", "#deb8ff")
    for pos in [(732, 434), (776, 392)]:
        cp.add_crystal(pos, "#3f8fb8", "#a8e6ff")

    return cp.render()


def build_bg_abyss() -> Image.Image:
    cp = CavernPainter(320, 200, "#050408")
    # Amethyst void top -> crimson rift bottom (blending Ref Images 1, 2 & 4!)
    cp.set_theme(1, "#2a1642", "#5a2b8c", "#150b21", "#211036")  # Upper Amethyst Rift
    cp.set_theme(2, "#381236", "#782673", "#1c091c", "#2b0f2a")  # Mid Violet-Magenta Maw
    cp.set_theme(3, "#451020", "#8c1e3c", "#1f0810", "#300c18")  # Deep Forgotten Void

    pts = [(164, 128), (418, 168), (726, 196), (642, 356), (326, 404), (488, 512)]
    tids = [1, 1, 2, 2, 3, 3]
    for i in range(len(pts) - 1):
        cp.add_tunnel(pts[i], pts[i + 1], radius=6.8, tid=tids[i + 1], wobble=3.8, phase=i * 1.7)
    for i, p in enumerate(pts):
        rx = 16.0 if i < 5 else 24.0
        ry = 12.0 if i < 5 else 15.0
        cp.add_chamber(p, rx=rx, ry=ry, tid=tids[i], phase=i * 1.4, jag=0.24)

    # Side dead-end rift alcoves (just like Cropox Battlemap Ref 1!)
    cp.add_tunnel((418, 168), (480, 96), radius=4.5, tid=1, wobble=2.0)
    cp.add_chamber((480, 96), rx=10.5, ry=7.5, tid=1, jag=0.25)
    cp.add_tunnel((726, 196), (848, 250), radius=4.5, tid=2, wobble=2.2)
    cp.add_chamber((848, 250), rx=12.0, ry=9.0, tid=2, jag=0.22)
    cp.add_tunnel((326, 404), (168, 360), radius=4.8, tid=3, wobble=2.2)
    cp.add_chamber((168, 360), rx=12.5, ry=9.0, tid=3, jag=0.26)

    # Glowing amethyst crystal clusters scattered cleanly along walls (Ref 1 & Ref 4!)
    for pos in [(142, 114), (285, 148), (485, 92), (620, 178), (748, 182), (835, 252)]:
        cp.add_crystal(pos, "#9c42eb", "#f0b8ff")
    for pos in [(680, 290), (500, 382), (180, 355), (392, 465), (536, 518), (442, 518)]:
        cp.add_crystal(pos, "#d4336e", "#ff9ec2")

    return cp.render()


def build_citadel_icon() -> Image.Image:
    """Dark gothic cathedral-fortress keep with needle spires, iron arch & faint ember slits."""
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    c_shadow = rgba("#17131e")
    c_mid = rgba("#262033")
    c_lit = rgba("#3b334f")
    c_edge = rgba("#564b70")
    c_void = rgba("#07050a")
    c_ember = rgba("#c4693b")
    c_glow = rgba("#f09d59")

    # Outer flying-buttress walls & battlements
    d.rectangle([5, 17, 26, 29], fill=c_shadow)
    d.rectangle([7, 15, 24, 29], fill=c_mid)
    for bx in range(6, 26, 3):
        d.rectangle([bx, 13, bx + 1, 15], fill=c_lit)

    # Flanking twin gothic needle towers (left & right)
    for tx in (5, 23):
        d.rectangle([tx, 10, tx + 3, 29], fill=c_mid)
        d.line([(tx, 10), (tx, 29)], fill=c_lit)
        d.polygon([(tx, 10), (tx + 1, 4), (tx + 2, 4), (tx + 3, 10)], fill=c_edge)
        d.line([(tx + 1, 1), (tx + 2, 3)], fill=c_edge)  # needle finial

    # Central towering gothic keep & tall pointed cathedral spire
    d.rectangle([11, 9, 20, 29], fill=c_mid)
    d.line([(12, 9), (12, 29)], fill=c_lit)
    d.line([(19, 9), (19, 29)], fill=c_shadow)
    # Small flanking turret pinnacles on central keep
    d.line([(11, 5), (11, 9)], fill=c_edge)
    d.line([(20, 5), (20, 9)], fill=c_edge)
    # Tall central spire needle
    d.polygon([(12, 9), (15, 2), (16, 2), (19, 9)], fill=c_lit)
    d.line([(15, 0), (16, 2)], fill=c_edge)
    d.line([(15, 3), (15, 8)], fill=c_edge)

    # Pointed gothic lancet gatehouse & iron portcullis ribs
    d.rectangle([13, 21, 18, 29], fill=c_void)
    d.polygon([(13, 21), (15, 18), (16, 18), (18, 21)], fill=c_void)
    d.line([(15, 20), (15, 25)], fill=c_shadow)
    d.line([(16, 20), (16, 25)], fill=c_shadow)

    # Brooding narrow lancet ember windows
    d.line([(15, 11), (15, 14)], fill=c_ember)
    d.point((16, 12), fill=c_glow)
    d.point((6, 14), fill=c_ember)
    d.point((25, 14), fill=c_ember)
    d.point((9, 20), fill=c_ember)
    d.point((22, 20), fill=c_ember)

    return add_outline(im, rgba("#060509"))


def build_crater_altar_icon() -> Image.Image:
    im = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([3, 15, 20, 21], fill=rgba("#2b1e42"), outline=rgba("#a680ff"))
    d.polygon([(12, 4), (16, 10), (12, 16), (8, 10)], fill=rgba("#c59bff"))
    d.polygon([(12, 5), (14, 10), (12, 15), (10, 10)], fill=rgba("#f5dc93"))
    d.line([(12, 6), (11, 10)], fill=rgba("#ffffff"))
    return add_outline(im, rgba("#0b0812"))


def build_soul_core_icon(dark_hex: str, mid_hex: str, hi_hex: str) -> Image.Image:
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(8, 1), (13, 6), (11, 13), (5, 13), (3, 6)], fill=rgba(dark_hex))
    d.polygon([(8, 2), (12, 6), (10, 12), (6, 12), (4, 6)], fill=rgba(mid_hex))
    d.polygon([(8, 3), (9, 6), (8, 10), (6, 6)], fill=rgba(hi_hex))
    d.point((7, 4), fill=rgba("#ffffff"))
    return add_outline(im, rgba("#08070b"))


def build_player_pin_icon() -> Image.Image:
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(8, 1), (13, 6), (8, 14), (3, 6)], fill=rgba("#e8b954"))
    d.polygon([(8, 3), (11, 6), (8, 11), (5, 6)], fill=rgba("#fff2bd"))
    d.rectangle([7, 5, 9, 7], fill=rgba("#5ef2d6"))
    return add_outline(im, rgba("#0a080c"))


def build_compass_icon() -> Image.Image:
    im = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([3, 3, 20, 20], outline=rgba("#706458"))
    d.polygon([(12, 1), (14, 10), (12, 12), (10, 10)], fill=rgba("#f0c25e"))
    d.polygon([(12, 22), (14, 14), (12, 12), (10, 14)], fill=rgba("#8c8074"))
    d.polygon([(1, 12), (10, 10), (12, 12), (10, 14)], fill=rgba("#8c8074"))
    d.polygon([(22, 12), (14, 10), (12, 12), (14, 14)], fill=rgba("#b5aca0"))
    d.rectangle([11, 11, 13, 13], fill=rgba("#fff0bd"))
    return add_outline(im, rgba("#0a080c"))


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, fn in [("bg_main", build_bg_main), ("bg_relic", build_bg_relic), ("bg_abyss", build_bg_abyss)]:
        save_icon(fn(), name, scale=3)

    save_icon(build_citadel_icon(), "citadel_gate")
    save_icon(build_crater_altar_icon(), "crater_altar")
    save_icon(build_player_pin_icon(), "player_pin")
    save_icon(build_compass_icon(), "compass_rose")

    cores = {
        "core_mire": ("#1a5c3d", "#3bd18c", "#b8ffe0"),
        "core_cinder": ("#7a2610", "#ff7840", "#ffe0a6"),
        "core_rime": ("#175878", "#5ed6ff", "#e0faff"),
        "core_blight": ("#511f82", "#b86eff", "#f2dbff"),
        "core_storm": ("#1c418c", "#66a3ff", "#e0eeff"),
    }
    for name, pal in cores.items():
        save_icon(build_soul_core_icon(*pal), name)

    print(f"Generated clean cavern map backdrops (Main, Relic, Abyss) + landmark icons in {OUT_DIR}")


if __name__ == "__main__":
    main()

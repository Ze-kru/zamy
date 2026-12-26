"""Prototype a genuinely hand-pixeled 64x72 full-body Strength Knight (Crimson-Plumed style)."""

from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "assets" / "pixel_v2" / "test_knight_x4.png"

# Palette key (based on Crimson-Plumed Knight + Pixel Knight in Z:\main game\ref):
# . = transparent
# O = #0c0a10 (outer dark ink outline)
# S = #1d212e (deep armor shadow / visor dark)
# M = #3b465e (mid steel)
# L = #6d81a6 (lit steel)
# H = #b8cbe8 (bright steel bevel highlight)
# W = #eef5ff (specular steel edge)
# R = #6e1624 (dark crimson cape/plume shadow)
# C = #b8293d (crimson midtone)
# P = #f0596e (crimson highlight)
# B = #3d2419 (leather hilt/strap dark)
# G = #c9973e (gold trim)
# Y = #ffe394 (gold highlight)
# E = #70e8ff (visor eye / rune glint)

PAL = {
    "O": (12, 10, 16, 255),
    "S": (29, 33, 46, 255),
    "M": (59, 70, 94, 255),
    "L": (109, 129, 166, 255),
    "H": (184, 203, 232, 255),
    "W": (238, 245, 255, 255),
    "R": (110, 22, 36, 255),
    "C": (184, 41, 61, 255),
    "P": (240, 89, 110, 255),
    "B": (61, 36, 25, 255),
    "G": (201, 151, 62, 255),
    "Y": (255, 227, 148, 255),
    "E": (112, 232, 255, 255),
}

# 56x68 hand-pixeled sprite in 3/4 knight stance (sword angled right-hand, kite shield left-hand, flowing plume & cape)
KNIGHT_GRID = [
    "...........................OOOOOO.......................",
    "..........................OOCPPPCOOO....................",
    "...........OO............OCPPCCCCPPCOO..................",
    "..........OWHO..........OCPCCCCRRCCPPCO.................",
    ".........OWHLHO........OOCCCRROOORCCCPCO................",
    ".........OWMLHO.......OMMMCRO.....ORCCPO................",
    ".........OWMLHO......OHLLMHO.......ORCCO................",
    ".........OWMLHO.....OHLHHMMO........ORCO................",
    ".........OWMLHO....OHLMHSMMO.........OO.................",
    ".........OWMLHO....OHLSSSMSO............................",
    ".........OWMLHO....OLMESEMSO............................",
    ".........OWMLHO....OLMSSSMSO............................",
    ".........OWMLHO.....OSMHMSO.............................",
    ".........OWMLHO.....OSSSSSO.............................",
    ".........OWMLHO...OOOHLLHHOOO...........................",
    ".........OWMLHO..OHHLLLLLMMMHOOO........................",
    ".........OWMLHO.OHLLMMMMMSSMLLLHO.......................",
    ".........OWMLHO.OMMSSHGGHSSMMMLMO.......................",
    ".........OWMLHO.OMMSHGYGHHSMMMSSO.......................",
    ".........OWMLHO..OOMMMHHMMMSSSSOO.......................",
    ".........OWMLHO..OROMMMMMMMSSSO.........................",
    ".........OWMLHO..ORROSMMMMMSSO..........................",
    "........OOWMLHOO.ORCROSMMMMSSO.OOOOOO...................",
    "........OHLLLLHO.ORCROSMMLLSSOOHLLLLHO..................",
    ".......OOGGGGGGO.ORCROSMMGYGSOOMMLLLMO..................",
    "........OOBBBBOO.ORCROSSGGGGSOOMMGYYMO..................",
    ".........OOBBO...ORCRORRRMMSSOOMMGLLMO..................",
    ".........OOMMO...ORCRORCCCRSSSOOMMLMMO..................",
    "..........OOO....ORCRORCCCRSSSOOMMMSSO..................",
    ".................ORCRORCCCRSSSOOMMSSSO..................",
    ".................ORCRORCCCRSO..OOMSSO...................",
    ".................ORCRORCCCRSO...OOOO....................",
    "................ORCCRORCCCRSO...........................",
    "................ORCCROSMMSSO............................",
    "................ORCRROHLLMMO............................",
    "................ORCRROHMLSMO............................",
    "................ORCRROHMLSMO............................",
    "................ORCRROHMLSMO............................",
    "................ORCRROHMLSMO............................",
    "................ORCRO.OMLSMO............................",
    "................ORCRO.OHHMSO............................",
    "................ORRO..OMMSSO............................",
    "................OOO...OMMSSO............................",
    "......................OMMSSO............................",
    ".....................OHLLMMO............................",
    ".....................OMMMSSO............................",
    "....................OHHLLLMO............................",
    "....................OSSSSSSO............................",
    "....................OOOOOOOO............................",
]

# Wait - let's inspect exact row lengths and refine leg separation + grounded stance!
def render_test() -> None:
    h = len(KNIGHT_GRID)
    w = max(len(r) for r in KNIGHT_GRID)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(KNIGHT_GRID):
        for x, ch in enumerate(row):
            if ch in PAL:
                px[x, y] = PAL[ch]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.resize((w * 5, h * 5), Image.Resampling.NEAREST).save(OUT)
    print(f"Saved {OUT} ({w}x{h} -> {w*5}x{h*5})")

if __name__ == "__main__":
    render_test()

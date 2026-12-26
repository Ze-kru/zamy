"""
v4 Hand-Pixeled 48x48 FFTA / Tactics-Style Character Sprites (First & Last Tiers: T1 & T6).

Designed with 3/4 Tactics proportions (~28x38 character on 48x48 grid):
- Mage: Female Sorceress (T1 Apprentice -> T6 Celestial Arch-Sorceress)
- Strength: Knight (T1 Iron Knight -> T6 Titan Sovereign Knight)
- Dex: Shadow Blade (T1 Crimson-Sash Rogue -> T6 Eclipse Phantom)
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "pixel_v4"

BASE_PAL = {
    "k": (14, 10, 18, 255),      # Crisp ink outline
    "s": (245, 206, 173, 255),   # Warm peach skin
    "S": (209, 158, 125, 255),   # Skin shadow
    "e": (28, 18, 30, 255),      # Dark eye
    "w": (248, 244, 236, 255),   # Cream/white highlight
    "W": (212, 202, 192, 255),   # Cream shadow
    "b": (92, 58, 44, 255),      # Leather mid
    "B": (52, 32, 24, 255),      # Leather dark
    "l": (142, 98, 68, 255),     # Leather light
}

# ==============================================================================
# 1. MAGE — FEMALE SORCERESS (T1 & T6)
# ==============================================================================

MAGE_T1_PAL = {
    **BASE_PAL,
    "1": (216, 152, 88, 255),    # Chestnut-gold hair hi
    "2": (172, 104, 58, 255),    # Hair mid
    "3": (112, 60, 38, 255),     # Hair dark
    "r": (196, 58, 76, 255),     # Crimson dress/ribbon hi
    "R": (142, 34, 54, 255),     # Crimson mid
    "D": (88, 20, 38, 255),      # Crimson dark
    "c": (76, 126, 208, 255),    # Arcane orb mid
    "C": (162, 220, 255, 255),   # Arcane orb glow
    "g": (236, 188, 92, 255),    # Gold trim
    "G": (168, 118, 42, 255),    # Gold shadow
}

# 3/4 Female Sorceress: fluffy bangs + flowing hair + red ribbon + crimson mantle + orb staff
MAGE_T1_48 = [
    "................................................",
    "................................................",
    ".................kkkkkk.........................",
    "...............kk111112kk.......................",
    "..............k1111111122k......................",
    ".............k211122111122k.....................",
    "............kR212k32211112k.....................",
    "...........kRRk2kk22ssss2k......................",
    "...........kRk222k22sSesesk.....................",
    "..........k221222k22ssesssk..........kkk........",
    ".........k2112222k.k2sssssk.........kCCCk.......",
    "........k2111222k..kkSSSSkk........kCcccCk......",
    "........k321122k..kRRRRRRRkk.......kCcwcCk......",
    ".......k322122k..kRRwgggwwRRk.......kcccCk......",
    "......k32222k...kRRwRggggRwRRk.......kGGk.......",
    "......k3322k...kRRwRRRRRRRRwRRk......kllk.......",
    ".......kkkk...kRRwRRDDDDDDDRRwRss...kllk........",
    ".............kRwwRRDRRRRRRDRRwwksk..kllk........",
    "............kRwwRRDRRRRRRRRRDRwkkk.kllk.........",
    "...........kRwwRRRDRRRRRRRRRRDRk...kllk.........",
    "..........kRRwRRRDRRRRRRRRRRRDRRk.kllk..........",
    "..........kRRwRRRDRRDDDDDDRRRDRRk.kllk..........",
    "...........kkwRRRDDDRRRRRRDDDwwRk.kllk..........",
    "............kRRRDkssSRRRRRRkkwwk.kllk...........",
    "............kRRDk.kBbkRRRRk.....kllk............",
    "............kDDk..kBbkRRDk.....kllk.............",
    "............kkk...kBbkDDk.....kllk..............",
    ".................kBBbkBbk....kllk...............",
    ".................kBbk.kBbk..kllk................",
    ".................kBbk..kBbk.klk.................",
    ".................kBBk..kBBk.kkk.................",
    "..................kk....kk......................",
]

MAGE_T6_PAL = {
    **BASE_PAL,
    "1": (238, 228, 255, 255),   # Silver-lavender hair hi
    "2": (180, 156, 226, 255),   # Hair mid
    "3": (114, 90, 168, 255),    # Hair dark
    "r": (136, 78, 216, 255),    # Royal violet hi
    "R": (86, 44, 158, 255),     # Violet mid
    "D": (48, 22, 96, 255),      # Violet dark
    "c": (172, 126, 255, 255),   # Star crystal mid
    "C": (255, 244, 178, 255),   # Star glow
    "g": (250, 206, 98, 255),    # Radiant gold hi
    "G": (184, 130, 42, 255),    # Gold shadow
    "f": (224, 204, 255, 255),   # Wing feather mid
    "F": (255, 250, 232, 255),   # Wing feather hi
}

MAGE_T6_48 = [
    "................................................",
    "..................k.kkk.k.......................",
    ".................kgkCCCkgk......................",
    "..................kgggggk.......................",
    "...............kkk111111kk............kkk.......",
    ".............kk11111111112k..........kCCCk......",
    "............k21112211111122k........kCgwgCk.....",
    "...........k2212k32211ssss2k........kCgcgCk.....",
    "..........k22222k222sSesesk..........kCCCk......",
    ".........k321222k222ssesssk..........kggg.......",
    "........k3211222k.k2ssssssk.........kGggGk......",
    ".......k3211222k...kkSSSSkk.........kkggk.......",
    "......k3211222k...kkggggggkk.........kggk.......",
    "......k32222k...kkRRRRRRRRRRkk.......kggk.......",
    ".....kFFf22k..kkRRrggggggggrRRk.....kggk........",
    "....kFFffkk..kFFrRRrDDDDDDrRRrsk....kggk........",
    "...kFFffk...kFFffRRRDDggDDRRRsssk..kggk.........",
    "...kFFfkk..kFFffRRRDRRggRRDRRskkkk.kggk.........",
    "....kkk...kFFffRRRRDRRRRRRDRRRk...kggk..........",
    ".........kFFffRRRRRDRgggggDRRRRk..kggk..........",
    "........kFFffRRRRRRDRRRRRRDRRRRRk.kggk..........",
    "........kFffRRRRRRRDRDDDDDDRRRRRk.kggk..........",
    ".........kkRRRRRggRDRRRRRRDRggRRk.kggk..........",
    "..........kRRRggDDRDRRRRRRDRDDRk.kllk...........",
    "..........kRRgDkssSRRRRRRRkkggk..kllk...........",
    "..........kRRDk.kBbkRRRRRRk.....kllk............",
    "..........kDDk..kBbkRRDRRk.....kllk.............",
    "..........kkk...kBbkDDkDDk....kllk..............",
    ".................kBbk..kBbk..kllk...............",
    ".................kBbk..kBbk..klk................",
    ".................kBBk..kBBk..kkk................",
    "..................kk....kk......................",
]

# ==============================================================================
# 2. STRENGTH — KNIGHT (T1 & T6) — modeled on Knight ref #2 proportions!
# ==============================================================================

STR_T1_PAL = {
    **BASE_PAL,
    "1": (204, 184, 168, 255),   # Silver-ash hair hi
    "2": (152, 134, 124, 255),   # Hair mid
    "3": (94, 80, 76, 255),      # Hair dark
    "a": (218, 226, 240, 255),   # Steel hi
    "m": (136, 146, 168, 255),   # Steel mid
    "M": (76, 84, 104, 255),     # Steel dark
    "t": (68, 106, 186, 255),    # Blue knight tabard & cloak mid
    "T": (38, 62, 120, 255),     # Blue tabard dark
    "h": (116, 160, 230, 255),   # Blue highlight
    "x": (244, 246, 252, 255),   # Shield cross white
}

# 3/4 Knight with shield in front & heavy broadsword angled upright/forward (connected gauntlet, NO stick arm!)
STR_T1_48 = [
    "................................................",
    "................kkkkkkk.........................",
    "...............k1111222k........................",
    "..............k111221122k.......................",
    ".............k1221111122k.......................",
    "............k2222kssesssk.......................",
    "............k322kkssesssk.......................",
    ".............kkkkkssssssk.......................",
    "............kkkkkkkSSSSSk.......................",
    "...........kTttttttkkkkkkk........kk............",
    "..........kTthhhhhhhttttTk.......kaak...........",
    ".........kTthkmmmkktttttTk......kammk...........",
    "........kTthkaaaamkthhhtTk......kammk...........",
    ".......kTthkammMMmktttttTk......kammk...........",
    "......kTthkmaaaamMkbbbbbbk.....kammk............",
    ".....kTtkkxxxxxxxxkbbabbk......kammk............",
    "....kTtkxthhhhhhhhkTthhtmk....kammk.............",
    "....kTtkxthhxhhhhtkTthhmamk..kammk..............",
    "...kTtkxxthxthhhhtkTthhmaamkkllk................",
    "...kTtkxxthxxxxhhtkTthhmmaamksk.................",
    "...kTtkxxthhxhhhhtkTthhkmmmbkk..................",
    "...kTtkxxthhxhhhhtkTthhtk.kBk...................",
    "....kTtkxthhxhhhhtkTthhtk.......................",
    "....kTtkxxthhhhhhtkTthhtk.......................",
    ".....kTtkxxxxxxxxxkTthhtk.......................",
    ".....kTtkkhhhhhhhkTttttk........................",
    "......kTtkkbbbbkkTttTTk.........................",
    "......kTtkkBbbk.kBbbk...........................",
    "......kTtkkBbbk.kBbbk...........................",
    "......kTtkkBbk...kBbk...........................",
    ".......kkk.kBBk...kBBk..........................",
    "............kk.....kk...........................",
]

STR_T6_PAL = {
    **BASE_PAL,
    "a": (182, 204, 248, 255),   # Abyssal steel hi
    "m": (84, 100, 150, 255),    # Steel mid
    "M": (38, 44, 76, 255),      # Steel dark
    "t": (196, 50, 72, 255),     # Crimson plume & cloak mid
    "T": (110, 22, 42, 255),     # Crimson cloak dark
    "h": (252, 122, 134, 255),   # Crimson plume hi
    "g": (250, 206, 98, 255),    # Gold trim
    "G": (176, 122, 38, 255),    # Gold shadow
    "c": (106, 228, 255, 255),   # Glowing rune sword / visor
    "C": (228, 252, 255, 255),   # Rune core white-cyan
}

# 3/4 Titan Sovereign Knight: swept crimson plume, pointed steel horns, T-visor knight helm with glowing eyes, crest shield, rune greatsword
STR_T6_48 = [
    "..........kkkk..kkkkkkk.........................",
    ".........khtthkkhttttttk........................",
    "........khttttkhtttthhtk........................",
    ".......khtttkgaaagkttthk........................",
    "........kkkkaaaMaagkk.k.........................",
    "..........kgaMMMMMagk...........................",
    "..........kaMcMkMcMagk..........................",
    "..........kaaaMMMaaagk..........................",
    "...........kggaaMaaggk..........................",
    "..........kkkkgggggkkkk.............kk..........",
    ".........kTttttttttttttk...........kCCk.........",
    "........kTthhgmmmmmgghhTk.........kCcCck........",
    ".......kTthkggaaaaaggktTk........kCcCck.........",
    "......kTthkaaaMMMMMaaktTk.......kCcCck..........",
    ".....kTthkammMcccMmaakTtk......kCcCck...........",
    "....kTthkgggaaMMMaagggbbk.....kCcCck............",
    "...kTtkkgggggggggkggaggk.....kCcCck.............",
    "..kTtkxgMMMMMMMMMkTthhtmk...kCcCck..............",
    "..kTtkxgMMccgMMMMkTthhmamk.kCcCck...............",
    ".kTtkxxgMMgcccgMMkTthhmaamkgggk.................",
    ".kTtkxxgMMccgMMMMkTthhmmaamkGGk.................",
    ".kTtkxxgMMMMMMMMMkTthhkmmmbkBk..................",
    "..kTtkxgMMgMMMMMMkTthhtk..kBk...................",
    "..kTtkxxgMMMMMMMMkTthhtk........................",
    "...kTtkkgggggggggkTthhtk........................",
    "....kTtkkaaaaaaakTttttk.........................",
    "....kTtkkkbbbbkkTttTTk..........................",
    ".....kTtkkMbbk.kMbbk............................",
    ".....kTtkkMMbk.kMMbk............................",
    "......kkkkaMak..kaMak...........................",
    ".........kMMMk..kMMMk...........................",
    ".........kkkkk..kkkkk...........................",
]

# ==============================================================================
# 3. DEX — SHADOW BLADE (T1 & T6) — modeled directly on uploaded Rogue ref #4!
# ==============================================================================

DEX_T1_PAL = {
    **BASE_PAL,
    "1": (176, 68, 102, 255),    # Wine-red hair hi (ref #4!)
    "2": (122, 40, 70, 255),     # Wine hair mid
    "3": (72, 22, 44, 255),      # Wine hair dark
    "a": (96, 84, 92, 255),      # Dark leather hi
    "m": (60, 48, 56, 255),      # Leather mid
    "M": (34, 26, 32, 255),      # Leather deep
    "r": (182, 56, 84, 255),     # Crimson waist sash hi
    "R": (122, 32, 56, 255),     # Crimson sash dark
    "d": (236, 240, 248, 255),   # Steel dagger edge
    "D": (146, 154, 174, 255),   # Steel dagger mid
}

# Sleek 3/4 Rogue standing tall in narrow stride, layered wine-red bob, crimson sash, twin daggers angled downward!
DEX_T1_48 = [
    "................................................",
    "................................................",
    "................kkkkkk..........................",
    "..............kk111122k.........................",
    ".............k211111122k........................",
    "............k22112211122k.......................",
    "...........k3222k3221122k.......................",
    "...........k332kk222ssssk.......................",
    "............kkkkk22sSesesk......................",
    "...............kk22ssesssk......................",
    "..................kssssssk......................",
    "..................kkSSSSk.......................",
    ".................kmaaaamk.......................",
    "................kmaammmamk......................",
    "...............kmammmwmmmkk.....................",
    "..............kmmammmMwmMmak....................",
    ".............kmmkmrrrrrrrkmmk...................",
    ".............ksskrrrrrrrrkssk...................",
    "............kDdkrRRRRRRRRRrkdDk.................",
    "...........kDddkRRkMMMMMkRRkdDdk................",
    "...........kDdk.kRkmmkmmkRk.kdDk................",
    "............kk..kRkBbkBbkRk..kk.................",
    "................kRkBbkBbkRk.....................",
    ".................kkBbk.kBbk.....................",
    "..................kBbk.kBbk.....................",
    "..................kBBk.kBBk.....................",
    "...................kk...kk......................",
]

DEX_T6_PAL = {
    **BASE_PAL,
    "1": (222, 228, 252, 255),   # Silver-eclipse hair hi
    "2": (146, 152, 192, 255),   # Silver hair mid
    "3": (76, 80, 118, 255),     # Silver hair dark
    "a": (90, 78, 134, 255),     # Midnight coat hi
    "m": (44, 36, 72, 255),      # Coat mid
    "M": (20, 16, 38, 255),      # Coat deep
    "r": (118, 244, 218, 255),   # Eclipse cyan sash/scarf
    "R": (56, 154, 150, 255),    # Eclipse teal mid
    "g": (250, 206, 98, 255),    # Gold trim
    "d": (226, 255, 248, 255),   # Radiant phantom blade hi
    "D": (106, 226, 212, 255),   # Phantom blade cyan
}

# Sleek 3/4 Eclipse Sovereign: shadow-masked silver hair, gold-trimmed midnight coat, flowing cyan sash, twin glowing blades
DEX_T6_48 = [
    "................................................",
    "................kkkkkkkk........................",
    "...............krrrrrrrrk.......................",
    "..............kr11111122rk......................",
    ".............kr2111111122rk.....................",
    "............k2211221111122rk....................",
    "...........k3222k32211ssssrk....................",
    "...........k332k.k22ssrsssk.....................",
    "............kkk..k22MMMMMMk.....................",
    ".................k2MMMMMMMk.....................",
    "..................kMMMMMMk......................",
    ".................kmaaaaamk......................",
    "................kmaagggamk......................",
    "...............krmamgmgmmrk.....................",
    "..............krmamMMMMMmrmk....................",
    ".............kmmkrgggggggkmmk...................",
    ".............ksskrRRRRRRRrkkssk.................",
    "............kDDdkRRRRRRRRRkddDk.................",
    "...........kDdddkRRkMMMMMkRRkddDk...............",
    "...........kDddk.kRkmmkmmkRk.kddDk..............",
    "............kkk..kRkgmkmgkRk..kkk...............",
    ".................kRkMMkMMkRk....................",
    "..................kkMMk.kMMk....................",
    "...................kMMk.kMMk....................",
    "...................kggk.kggk....................",
    "...................kMMk.kMMk....................",
    "....................kk...kk.....................",
]


def grid_to_image(grid: list[str], pal: dict[str, tuple[int, int, int, int]]) -> Image.Image:
    h = len(grid)
    w = max(len(r) for r in grid)
    canvas = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    px = canvas.load()
    ox = (48 - w) // 2
    oy = 44 - h
    for r, row in enumerate(grid):
        for c, ch in enumerate(row):
            if ch in pal:
                x = ox + c
                y = oy + r
                if 0 <= x < 48 and 0 <= y < 48:
                    px[x, y] = pal[ch]
    return canvas


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("mage_t1", MAGE_T1_48, MAGE_T1_PAL),
        ("mage_t6", MAGE_T6_48, MAGE_T6_PAL),
        ("strength_t1", STR_T1_48, STR_T1_PAL),
        ("strength_t6", STR_T6_48, STR_T6_PAL),
        ("dex_t1", DEX_T1_48, DEX_T1_PAL),
        ("dex_t6", DEX_T6_48, DEX_T6_PAL),
    ]
    for name, grid, pal in specs:
        img = grid_to_image(grid, pal)
        img.save(OUT_DIR / f"{name}_1x.png")
        img.resize((48 * 6, 48 * 6), Image.Resampling.NEAREST).save(OUT_DIR / f"{name}_x6.png")
        print(f"Saved {name}_x6.png")


if __name__ == "__main__":
    main()

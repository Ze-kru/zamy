"""
Custom Application Emoji Generator for Crypta.

Builds crisp 128x128 transparent PNGs in assets/emojis/ so zero default Unicode
emojis are needed anywhere in the bot:
- 3 Starter Class T1 tight bust portraits (crypta_mage_t1, crypta_strength_t1, crypta_dex_t1)
- 12 Enemy/Boss trimmed portraits from assets/pixel_v5/enemies/
- 20 Zuko-inspired monochrome UI & RPG gameplay pixel icons (sword, skull, boss,
  coin, xp, core, key, lock, check, cross, scroll, pin, clock, spark, shield,
  heart, mana, pickaxe, arrow, crown)
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PIXEL_V5 = ROOT / "assets" / "pixel_v5"
OUT_DIR = ROOT / "assets" / "emojis"


def rgba(hex_str: str, a: int = 255) -> tuple[int, int, int, int]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def add_outline(im: Image.Image, col: tuple[int, int, int, int] = (10, 10, 14, 255)) -> Image.Image:
    w, h = im.size
    px = im.load()
    out = im.copy()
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


def save_icon_16(im: Image.Image, name: str) -> None:
    # Add dark crisp outline on 16x16 / 20x20 icon and upscale nearest-neighbor cleanly to 128x128
    framed = Image.new("RGBA", (im.width + 2, im.height + 2), (0, 0, 0, 0))
    framed.paste(im, (1, 1))
    outlined = add_outline(framed, rgba("#0c0c10"))
    outlined.resize((128, 128), Image.Resampling.NEAREST).save(OUT_DIR / f"crypta_{name}.png")


def crop_bust_128(src_path: Path, box: tuple[int, int, int, int], out_name: str) -> None:
    im = Image.open(src_path).convert("RGBA")
    cropped = im.crop(box)
    bbox = cropped.getbbox()
    if bbox:
        cropped = cropped.crop(bbox)
    side = max(cropped.width, cropped.height)
    pad = max(side + 4, int(side * 1.12))
    square = Image.new("RGBA", (pad, pad), (0, 0, 0, 0))
    square.paste(cropped, ((pad - cropped.width) // 2, (pad - cropped.height) // 2))
    square.resize((128, 128), Image.Resampling.NEAREST).save(OUT_DIR / f"{out_name}.png")


def trim_sprite_128(src_path: Path, out_name: str) -> None:
    im = Image.open(src_path).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    side = max(im.width, im.height)
    pad = max(side + 4, int(side * 1.08))
    square = Image.new("RGBA", (pad, pad), (0, 0, 0, 0))
    square.paste(im, ((pad - im.width) // 2, (pad - im.height) // 2))
    square.resize((128, 128), Image.Resampling.NEAREST).save(OUT_DIR / f"{out_name}.png")


def draw_from_ascii(rows: list[str], palette: dict[str, str]) -> Image.Image:
    h = len(rows)
    w = len(rows[0])
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in palette:
                px[x, y] = rgba(palette[ch])
    return im


def build_ui_icons() -> None:
    mono = {
        "W": "#f2f0ec",  # crisp light silver/bone
        "M": "#aba69e",  # medium ash grey
        "D": "#636068",  # dark slate shade
        "G": "#d6b36a",  # subtle antique gold highlight (sparingly for coin/key)
        "Y": "#fff0b5",
        "B": "#9a6c30",
        "C": "#7dd4f5",  # mana/xp highlight
        "A": "#3c85b8",
        "R": "#cf5b68",  # crimson heart/core accent
        "K": "#852734",
        "P": "#b585f0",
        "V": "#6c3fb8",
    }

    icons: dict[str, list[str]] = {
        "check": [
            "................",
            "................",
            ".............WW.",
            "............WMW.",
            "...........WMW..",
            "..........WMW...",
            "..W......WMW....",
            ".WMW....WMW.....",
            ".WDMW..WMW......",
            "..WDMWWMW.......",
            "...WDMMW........",
            "....WDM.........",
            ".....W..........",
            "................",
            "................",
            "................",
        ],
        "cross": [
            "................",
            "................",
            "..WW........WW..",
            ".WMW.......WMW..",
            "..WMW.....WMW...",
            "...WMW...WMW....",
            "....WMW.WMW.....",
            ".....WMMMW......",
            "......WMW.......",
            ".....WMMMW......",
            "....WMW.WMW.....",
            "...WMW...WMW....",
            "..WMW.....WMW...",
            ".WMW.......WMW..",
            "..D.........D...",
            "................",
        ],
        "sword": [
            "............WWW.",
            "...........WMMW.",
            "..........WMMW..",
            ".........WMMW...",
            "........WMMW....",
            ".......WMMW.....",
            "......WMMW......",
            ".WW..WMMW.......",
            "..WWWDMW........",
            "...WDMW.........",
            "..WMDDWW........",
            ".WMW..WW........",
            ".WD.............",
            "................",
            "................",
            "................",
        ],
        "shield": [
            "................",
            "..WWWWWWWWWWWW..",
            ".WMMMMMMMMMMMMW.",
            ".WMDDDDWWDDDDMW.",
            ".WMDWWWWWWWWMDW.",
            ".WMDWMMMMMMWMDW.",
            ".WMDWMMWWMMWMDW.",
            ".WMDWMMWWMMWMDW.",
            "..WMDWMMMMWMDW..",
            "..WMDWWWWWWMDW..",
            "...WMDMMMMMDW...",
            "....WMDMMMDW....",
            ".....WMDMDW.....",
            "......WMDW......",
            ".......WW.......",
            "................",
        ],
        "skull": [
            "................",
            "....WWWWWWWW....",
            "...WMMMMMMMMW...",
            "..WMMMMMMMMMMW..",
            "..WMMWWMMWWMMW..",
            "..WMM..MM..MMW..",
            "..WMM..MM..MMW..",
            "...WMMMDDMMMW...",
            "....WM.WW.MW....",
            "....WDDDDDDW....",
            ".....W.W.W.W....",
            ".....DDDDDDD....",
            "................",
            "................",
            "................",
            "................",
        ],
        "boss": [
            ".W............W.",
            ".MW..........WM.",
            "..MW..WWWW..WM..",
            "...WWWWMMWWWW...",
            "...WMMMMMMMMW...",
            "..WMMMMMMMMMMW..",
            "..WMRRMMMMRRMW..",
            "..WMMRMMMMRMMW..",
            "...WMMMDDMMMW...",
            "....WMDDDDMW....",
            "....W.W..W.W....",
            ".....DDDDDD.....",
            "................",
            "................",
            "................",
            "................",
        ],
        "coin": [
            "................",
            "....GGGGGGGG....",
            "...GYYYYYYYYG...",
            "..GYYGGGGGGYYG..",
            "..GYGGBBBBGYYG..",
            ".GYGGYYGGYYGGYG.",
            ".GYGGYYGGYYGGYG.",
            ".GYGGYYGGYYGGYG.",
            ".GYGGYYGGYYGGYG.",
            "..GYGGBBBBGYYG..",
            "..GYYGGGGGGYYG..",
            "...GBBBBBBBBG...",
            "....GGGGGGGG....",
            "................",
            "................",
            "................",
        ],
        "xp": [
            ".......WW.......",
            "......WCCW......",
            ".....WCCCCW.....",
            "....WCCWWCCW....",
            "...WCCW..WCCW...",
            "..WCCCA..ACCCW..",
            ".WCCCAA..AAACCW.",
            "WCCCAAAAAAAAACCW",
            ".WCCAAAAAAAAACW.",
            "..WCCAAAAAAACW..",
            "...WCCAAAAACW...",
            "....WCCAAACW....",
            ".....WCCACW.....",
            "......WCCW......",
            ".......WW.......",
            "................",
        ],
        "core": [
            ".......WW.......",
            "......WPPW......",
            ".....WPPPPW.....",
            "....WPWWWWPW....",
            "...WPWPPPPWPW...",
            "..WPPVVVVVVPPW..",
            "..WPVVVVVVVVPW..",
            "...WPVVVVVVPW...",
            "....WPVVVVPW....",
            ".....WPVVPW.....",
            "......WPVW......",
            ".......WW.......",
            "................",
            "................",
            "................",
            "................",
        ],
        "key": [
            "....WWWWWW......",
            "...WMMMMMMW.....",
            "..WMM....MMW....",
            "..WMM....MMW....",
            "...WMMMMMMW.....",
            "....WWMMWW......",
            "......MM........",
            "......MMWWW.....",
            "......MM..W.....",
            "......MM........",
            "......MMWW......",
            "......MM........",
            "......DD........",
            "................",
            "................",
            "................",
        ],
        "lock": [
            ".....WWWWWW.....",
            "....WMMMMMMW....",
            "...WM......MW...",
            "...WM......MW...",
            "...WM......MW...",
            "..WWWWWWWWWWWW..",
            "..WMMMMMMMMMMW..",
            "..WMMMDDDDMMMW..",
            "..WMMMDDDWMMMW..",
            "..WMMMMDDMMMMW..",
            "..WMMMMDDMMMMW..",
            "..WDDDDDDDDDDW..",
            "...WWWWWWWWWW...",
            "................",
            "................",
            "................",
        ],
        "scroll": [
            "...WWWWWWWWWW...",
            "..WMMMMMMMMMMW..",
            "..WMWWWWWWWWWW..",
            "....WMMMMMMMMW..",
            "....WMDDDDDDMW..",
            "....WMMMMMMMMW..",
            "....WMDDDDMMMW..",
            "....WMMMMMMMMW..",
            "....WMDDDDDMMW..",
            "..WWWWMMMMMMMW..",
            ".WMMMMMMMMMMW...",
            ".WDDDDDDDDDDW...",
            "..WWWWWWWWWW....",
            "................",
            "................",
            "................",
        ],
        "pin": [
            "......WWWW......",
            "....WWMMMMWW....",
            "...WMMWWWWMMW...",
            "..WMMW....WMMW..",
            "..WMMW....WMMW..",
            "..WMMW....WMMW..",
            "...WMMWWWWMMW...",
            "....WMMMMMMW....",
            ".....WMMMMW.....",
            "......WMMW......",
            ".......WW.......",
            ".......DD.......",
            "......DDDD......",
            "................",
            "................",
            "................",
        ],
        "clock": [
            "..WWWWWWWWWWWW..",
            "..WDDDDDDDDDDW..",
            "...WMMMMMMMMW...",
            "....WMMWWMMW....",
            ".....WMWWMW.....",
            "......WMMW......",
            "......WMMW......",
            ".....WMWWMW.....",
            "....WMMWWMMW....",
            "...WMMWWWWMMW...",
            "..WMWWWWWWWWM...",
            "..WDDDDDDDDDDW..",
            "..WWWWWWWWWWWW..",
            "................",
            "................",
            "................",
        ],
        "spark": [
            ".......W........",
            ".......W........",
            "......WMW.......",
            "......WMW.......",
            ".....WMMMW......",
            "...WWMMWMMWW....",
            "WWWWMWWWWWMWWWWW",
            "...WWMMWMMWW....",
            ".....WMMMW......",
            "......WMW.......",
            "......WMW.......",
            ".......W........",
            ".......W........",
            "................",
            "................",
            "................",
        ],
        "arrow": [
            ".......WW.......",
            "......WMMW......",
            ".....WMWWMW.....",
            "....WMW..WMW....",
            "...WMW....WMW...",
            "......WMMW......",
            ".....WMWWMW.....",
            "....WMW..WMW....",
            "...WMW....WMW...",
            "......WMMW......",
            "......WDDW......",
            ".......DD.......",
            "................",
            "................",
            "................",
            "................",
        ],
        "crown": [
            "................",
            "..W....WW....W..",
            ".WMW..WMMW..WMW.",
            ".WMMWWMMMMWWMMW.",
            ".WMMMMMMMMMMMMW.",
            ".WMMWWMMMMWWMMW.",
            ".WMMMMMMMMMMMMW.",
            ".WDDDDDDDDDDDDW.",
            "..WWWWWWWWWWWW..",
            "................",
            "................",
            "................",
            "................",
            "................",
            "................",
            "................",
        ],
        "heart": [
            "................",
            "..RRRR....RRRR..",
            ".RRRRRR..RRRRRR.",
            "RRRRWRRRRRRRRRRK",
            "RRRWRRRRRRRRRRRK",
            "RRRRRRRRRRRRRRKK",
            ".RRRRRRRRRRRRKK.",
            "..RRRRRRRRRRKK..",
            "...RRRRRRRRKK...",
            "....RRRRRRKK....",
            ".....RRRRKK.....",
            "......RRKK......",
            ".......KK.......",
            "................",
            "................",
            "................",
        ],
        "mana": [
            "......WWWW......",
            "......WDDW......",
            ".....WCCCCW.....",
            "....WCCCCCCW....",
            "...WCCWCCCCCW...",
            "..WCCWCCCCCCAW..",
            "..WCCAAAAAAAACW.",
            "..WCCAAAAAAAAAW.",
            "..WCCAAAAAAAAAW.",
            "...WCAAAAAAAAW..",
            "....WAAAAAAAW...",
            ".....WWWWWWW....",
            "................",
            "................",
            "................",
            "................",
        ],
        "pickaxe": [
            "....WWWWWWW.....",
            "..WWMMMMMMMWW...",
            ".WMMDDDDDDWWMW..",
            ".WM......W..WMW.",
            "........W....WM.",
            ".......W........",
            "......W.........",
            ".....W..........",
            "....W...........",
            "...W............",
            "..W.............",
            ".W..............",
            "................",
            "................",
            "................",
            "................",
        ],
    }

    for name, grid in icons.items():
        save_icon_16(draw_from_ascii(grid, mono), name)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any old stale icons cleanly
    for old in OUT_DIR.glob("*.png"):
        old.unlink()

    # 1. Starter Class T1 tight bust portraits ONLY (no T2-T6 class emojis)
    crop_bust_128(PIXEL_V5 / "mage_t1_128.png", (30, 18, 86, 76), "crypta_mage_t1")
    crop_bust_128(PIXEL_V5 / "strength_t1_128.png", (34, 12, 92, 72), "crypta_strength_t1")
    crop_bust_128(PIXEL_V5 / "dex_t1_128.png", (38, 16, 88, 72), "crypta_dex_t1")

    # 2. All 12 generated D1-D6 monster & boss portraits
    enemies_dir = PIXEL_V5 / "enemies"
    if enemies_dir.exists():
        for spr in sorted(enemies_dir.glob("*_128.png")):
            eid = spr.stem.replace("_128", "")
            trim_sprite_128(spr, f"crypta_{eid}")

    # 3. 20 crisp monochrome / pixel RPG UI icons
    build_ui_icons()

    count = len(list(OUT_DIR.glob("*.png")))
    print(f"Generated {count} custom 128x128 application emojis in {OUT_DIR}")


if __name__ == "__main__":
    main()

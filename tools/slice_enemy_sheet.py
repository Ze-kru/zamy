"""
Slice 1024x1024 2x2 enemy/boss pixel-art sheets on pure black into clean
128x128 & 256x256 (2x) transparent pixel-art sprites in assets/pixel_v5/enemies/.
"""

from __future__ import annotations

from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "assets" / "sources"
OUT_DIR = ROOT / "assets" / "pixel_v5" / "enemies"

SHEETS: list[tuple[Path, tuple[str, str, str, str], tuple[bool, bool, bool, bool]]] = [
    (
        SRC_DIR / "enemies_d1_d2.jpg",
        ("plague_rat", "cave_bat", "venom_viper", "mud_golem"),
        (True, True, True, True),
    ),
    (
        SRC_DIR / "enemies_d3_d4.jpg",
        ("spore_toad", "cave_spider", "chitin_beetle", "sandmadillo"),
        # Keep creatures facing slightly left toward right-facing heroes
        (True, False, True, True),
    ),
    (
        SRC_DIR / "enemies_d5_d6.jpg",
        ("goblin_raider", "iron_troll", "restless_spirit", "orc_warlord"),
        (True, False, True, True),
    ),
]


def extract_quad_128(crop: Image.Image, flip_x: bool = False) -> Image.Image:
    if flip_x:
        crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    arr = np.array(crop.convert("RGBA"))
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
        if max(int(r), int(g), int(b)) <= 14:
            arr[y, x, 3] = 0
            q.append((x + 1, y))
            q.append((x - 1, y))
            q.append((x, y + 1))
            q.append((x, y - 1))

    hi = Image.fromarray(arr, mode="RGBA")
    bbox = hi.getbbox()
    if bbox:
        trimmed = hi.crop(bbox)
        # Center inside square padding before downsampling to 128x128
        side = max(trimmed.width, trimmed.height)
        pad = int(side * 1.12)
        square = Image.new("RGBA", (pad, pad), (0, 0, 0, 0))
        square.paste(trimmed, ((pad - trimmed.width) // 2, pad - trimmed.height - int(pad * 0.04)))
    else:
        square = hi

    small = square.resize((128, 128), Image.Resampling.BOX)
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


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for sheet_path, names, flips in SHEETS:
        if not sheet_path.exists():
            print("Missing sheet:", sheet_path)
            continue
        im = Image.open(sheet_path)
        w, h = im.size
        hw, hh = w // 2, h // 2
        boxes = [
            (0, 0, hw, hh),
            (hw, 0, w, hh),
            (0, hh, hw, h),
            (hw, hh, w, h),
        ]
        for box, name, flip in zip(boxes, names, flips):
            crop = im.crop(box)
            spr = extract_quad_128(crop, flip_x=flip)
            spr.save(OUT_DIR / f"{name}_128.png")
            spr.resize((256, 256), Image.Resampling.NEAREST).save(OUT_DIR / f"{name}_x2.png")
            print(f"Sliced {name} (128x128 & 256x256)")


if __name__ == "__main__":
    main()

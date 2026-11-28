from __future__ import annotations

import argparse
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--columns", type=int, default=3)
    parser.add_argument("--rows", type=int, default=3)
    parser.add_argument("--thumb-width", type=int, default=480)
    parser.add_argument("--lesson-range", help="Optional inclusive lesson range, e.g. 1:8")
    parser.add_argument("--page", type=int, help="Only include one classroom page, e.g. 24")
    args = parser.parse_args()

    root = args.root.resolve()
    files = sorted(root.glob("*/*.png"))
    if args.page is not None:
        files = [asset for asset in files if asset.name == f"p{args.page:02d}.png"]
    if args.lesson_range:
        first, last = map(int, args.lesson_range.split(":"))
        if first < 1 or last < first:
            raise ValueError("Invalid lesson range")
        files = [asset for asset in files if first <= int(asset.parent.name.split("_", 1)[0]) <= last]
    if not files:
        raise RuntimeError(f"No PNG assets under {root}")
    args.out.resolve().mkdir(parents=True, exist_ok=True)
    gutter = 14
    label_height = 30
    cell_height = round(args.thumb_width * 0.72)
    per_sheet = args.columns * args.rows
    font = ImageFont.load_default()

    for sheet_index in range(math.ceil(len(files) / per_sheet)):
        subset = files[sheet_index * per_sheet : (sheet_index + 1) * per_sheet]
        sheet = Image.new(
            "RGB",
            (
                args.columns * args.thumb_width + (args.columns + 1) * gutter,
                args.rows * (cell_height + label_height) + (args.rows + 1) * gutter,
            ),
            "#dce7ef",
        )
        draw = ImageDraw.Draw(sheet)
        for local_index, asset in enumerate(subset):
            row, column = divmod(local_index, args.columns)
            x = gutter + column * (args.thumb_width + gutter)
            y = gutter + row * (cell_height + label_height + gutter)
            with Image.open(asset) as source:
                image = source.convert("RGB")
                image.thumbnail((args.thumb_width, cell_height), Image.Resampling.LANCZOS)
                paste_x = x + (args.thumb_width - image.width) // 2
                paste_y = y + (cell_height - image.height) // 2
                sheet.paste(image, (paste_x, paste_y))
            label = f"{asset.parent.name.split('_', 1)[0]}/{asset.name}"
            draw.text((x + 4, y + cell_height + 7), label, fill="#0a1f38", font=font)
        output = args.out.resolve() / f"{root.name}_sheet-{sheet_index + 1:02d}.jpg"
        sheet.save(output, quality=91, optimize=True)
        print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

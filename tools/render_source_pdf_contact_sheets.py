from __future__ import annotations

import argparse
import math
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def natural_page_key(path: Path) -> int:
    return int(path.stem.rsplit("-", 1)[-1])


def render_contact_sheets(
    pdf: Path,
    output_dir: Path,
    pdftoppm: Path,
    dpi: int,
    columns: int,
    rows: int,
) -> list[Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    results: list[Path] = []
    with tempfile.TemporaryDirectory(prefix="physics-source-pages-") as temp_name:
        temp_dir = Path(temp_name)
        prefix = temp_dir / "page"
        subprocess.run(
            [str(pdftoppm), "-jpeg", "-jpegopt", "quality=88", "-r", str(dpi), str(pdf), str(prefix)],
            check=True,
            capture_output=True,
        )
        pages = sorted(temp_dir.glob("page-*.jpg"), key=natural_page_key)
        if not pages:
            raise RuntimeError(f"No pages rendered from {pdf}")

        first = Image.open(pages[0]).convert("RGB")
        thumb_width = first.width
        thumb_height = first.height
        first.close()
        label_height = 28
        gutter = 12
        per_sheet = columns * rows
        sheet_count = math.ceil(len(pages) / per_sheet)
        font = ImageFont.load_default()

        for sheet_index in range(sheet_count):
            subset = pages[sheet_index * per_sheet : (sheet_index + 1) * per_sheet]
            sheet = Image.new(
                "RGB",
                (
                    columns * thumb_width + (columns + 1) * gutter,
                    rows * (thumb_height + label_height) + (rows + 1) * gutter,
                ),
                "#dce7ef",
            )
            draw = ImageDraw.Draw(sheet)
            for local_index, page_path in enumerate(subset):
                row, column = divmod(local_index, columns)
                x = gutter + column * (thumb_width + gutter)
                y = gutter + row * (thumb_height + label_height + gutter)
                with Image.open(page_path) as page_image:
                    sheet.paste(page_image.convert("RGB"), (x, y))
                page_number = natural_page_key(page_path)
                draw.text((x + 4, y + thumb_height + 7), f"PAGE {page_number}", fill="#0a1f38", font=font)
            output = output_dir / f"{pdf.stem}_sheet-{sheet_index + 1:02d}.jpg"
            sheet.save(output, quality=90, optimize=True)
            results.append(output)
    return results


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf", type=Path, nargs="+")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--pdftoppm", type=Path, required=True)
    parser.add_argument("--dpi", type=int, default=44)
    parser.add_argument("--columns", type=int, default=4)
    parser.add_argument("--rows", type=int, default=4)
    args = parser.parse_args()

    for pdf in args.pdf:
        for output in render_contact_sheets(
            pdf.resolve(),
            args.out.resolve(),
            args.pdftoppm.resolve(),
            args.dpi,
            args.columns,
            args.rows,
        ):
            print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

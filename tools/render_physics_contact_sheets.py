from __future__ import annotations

import argparse
import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw


def build_sheet(
    pdf: Path,
    output: Path,
    pdftoppm: Path,
    dpi: int,
    expected_pages: int,
    columns: int,
) -> None:
    render_dir = output.parent / f".{output.stem}_pages"
    if render_dir.exists():
        shutil.rmtree(render_dir)
    render_dir.mkdir(parents=True, exist_ok=True)
    prefix = render_dir / "page"
    subprocess.run(
        [str(pdftoppm), "-png", "-r", str(dpi), str(pdf), str(prefix)],
        check=True,
        capture_output=True,
    )
    pages = sorted(render_dir.glob("page-*.png"))
    if len(pages) != expected_pages:
        raise RuntimeError(f"{pdf}: expected {expected_pages} pages, got {len(pages)}")

    images = [Image.open(page).convert("RGB") for page in pages]
    width = max(image.width for image in images)
    height = max(image.height for image in images)
    gutter = 18
    label_height = 28
    rows = math.ceil(expected_pages / columns)
    sheet = Image.new(
        "RGB",
        (
            width * columns + gutter * (columns + 1),
            (height + label_height) * rows + gutter * (rows + 1),
        ),
        "#dce7ef",
    )
    draw = ImageDraw.Draw(sheet)
    for index, image in enumerate(images):
        row, col = divmod(index, columns)
        x = gutter + col * (width + gutter)
        y = gutter + row * (height + label_height + gutter)
        sheet.paste(image, (x, y))
        draw.text((x + 4, y + height + 5), f"PAGE {index + 1}", fill="#0a1f38")
    output.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output, optimize=True)
    for image in images:
        image.close()
    shutil.rmtree(render_dir)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--pdftoppm", type=Path, required=True)
    parser.add_argument("--dpi", type=int, default=72)
    parser.add_argument("--expected-pages", type=int, default=24)
    parser.add_argument("--columns", type=int, default=4)
    args = parser.parse_args()
    if args.expected_pages < 1:
        raise ValueError("--expected-pages must be positive")
    if args.columns < 1:
        raise ValueError("--columns must be positive")

    pdfs = sorted(args.root.glob("大学物理*/*/lesson.pdf"))
    if len(pdfs) != 32:
        raise RuntimeError(f"expected 32 lesson PDFs, got {len(pdfs)}")
    for pdf in pdfs:
        relative = pdf.relative_to(args.root)
        course = relative.parts[0]
        lesson = relative.parts[1]
        output = args.out / course / f"{lesson}.png"
        build_sheet(
            pdf,
            output,
            args.pdftoppm,
            args.dpi,
            args.expected_pages,
            args.columns,
        )
        print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

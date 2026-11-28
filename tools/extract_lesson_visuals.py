from __future__ import annotations

import argparse
import hashlib
import json
import math
import subprocess
import tempfile
from pathlib import Path

from PIL import Image


COURSE_DIRS = {"大学物理1": "course1", "大学物理2": "course2"}
EXPECTED_SLIDES_PER_LESSON = 24
EXPECTED_VISUAL_SLIDES = {3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 21, 23}


def crop_box(width: int, height: int, hint: str) -> tuple[int, int, int, int]:
    boxes = {
        "full": (0.0, 0.0, 1.0, 1.0),
        "center": (0.05, 0.11, 0.95, 0.90),
        "left": (0.03, 0.10, 0.62, 0.92),
        "right": (0.38, 0.10, 0.97, 0.92),
        "top": (0.04, 0.05, 0.96, 0.66),
        "top-third": (0.05, 0.02, 0.95, 0.295),
        "middle-strip": (0.08, 0.27, 0.92, 0.70),
        "bottom": (0.04, 0.34, 0.96, 0.94),
    }
    if hint not in boxes:
        raise ValueError(f"Unsupported cropHint: {hint}")
    left, top, right, bottom = boxes[hint]
    return (
        round(width * left),
        round(height * top),
        round(width * right),
        round(height * bottom),
    )


def normalized_crop_box(
    width: int, height: int, values: list[float] | tuple[float, float, float, float]
) -> tuple[int, int, int, int]:
    if len(values) != 4:
        raise ValueError("cropBox must contain four normalized values")
    left, top, right, bottom = (float(value) for value in values)
    if not (0.0 <= left < right <= 1.0 and 0.0 <= top < bottom <= 1.0):
        raise ValueError(f"Invalid normalized cropBox: {values}")
    return (
        round(width * left),
        round(height * top),
        round(width * right),
        round(height * bottom),
    )


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_entries(paths: list[Path]) -> list[dict]:
    entries: list[dict] = []
    for path in paths:
        data = json.loads(path.read_text(encoding="utf-8"))
        visuals = data.get("visuals")
        if not isinstance(visuals, list):
            raise ValueError(f"{path}: visuals must be an array")
        entries.extend(visuals)
    return entries


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("mapping", type=Path, nargs="+")
    parser.add_argument("--workspace", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--metadata", type=Path, required=True)
    parser.add_argument("--pdftoppm", type=Path, required=True)
    parser.add_argument("--dpi", type=int, default=180)
    args = parser.parse_args()

    workspace = args.workspace.resolve()
    output_root = args.out.resolve()
    output_root.mkdir(parents=True, exist_ok=True)
    entries = load_entries([path.resolve() for path in args.mapping])
    seen_keys: set[tuple[str, int, int]] = set()
    seen_sources: set[tuple[str, int]] = set()
    extracted: list[dict] = []

    for entry in entries:
        course = entry["course"]
        lesson_no = int(entry["lessonNo"])
        slide = int(entry["slide"])
        key = (course, lesson_no, slide)
        if key in seen_keys:
            raise ValueError(f"Duplicate visual target: {key}")
        seen_keys.add(key)
        source_rel = str(entry["sourcePdf"]).replace("\\", "/")
        source_page = int(entry["sourcePage"])
        source_key = (source_rel, source_page)
        if source_key in seen_sources:
            raise ValueError(f"Duplicate source page: {source_key}")
        seen_sources.add(source_key)
        source_pdf = (workspace / source_rel).resolve()
        if not source_pdf.is_file() or workspace not in source_pdf.parents:
            raise FileNotFoundError(f"Invalid source PDF: {source_pdf}")
        if (
            course not in COURSE_DIRS
            or not 1 <= lesson_no <= 16
            or not 1 <= slide <= EXPECTED_SLIDES_PER_LESSON
            or slide not in EXPECTED_VISUAL_SLIDES
        ):
            raise ValueError(f"Invalid target: {key}")
        crop_hint = str(entry.get("cropHint", "center"))
        target_dir = output_root / COURSE_DIRS[course] / f"{lesson_no:02d}"
        target_dir.mkdir(parents=True, exist_ok=True)
        target = target_dir / f"slide-{slide:02d}.png"

        with tempfile.TemporaryDirectory(prefix="physics-visual-") as temp_name:
            prefix = Path(temp_name) / "page"
            render_dpi = args.dpi
            for attempt in range(2):
                subprocess.run(
                    [
                        str(args.pdftoppm.resolve()),
                        "-png",
                        "-r",
                        str(render_dpi),
                        "-f",
                        str(source_page),
                        "-l",
                        str(source_page),
                        "-singlefile",
                        str(source_pdf),
                        str(prefix),
                    ],
                    check=True,
                    capture_output=True,
                )
                rendered = prefix.with_suffix(".png")
                with Image.open(rendered) as source_image:
                    source_image.load()
                    rgb = source_image.convert("RGB")
                    explicit_crop = entry.get("cropBox")
                    box = (
                        normalized_crop_box(rgb.width, rgb.height, explicit_crop)
                        if explicit_crop is not None
                        else crop_box(rgb.width, rgb.height, crop_hint)
                    )
                    cropped = rgb.crop(box)
                    width, height = cropped.size
                    if attempt == 0 and (width < 900 or height < 520):
                        scale = max(900 / width, 520 / height)
                        render_dpi = math.ceil(render_dpi * scale * 1.02)
                        continue
                    cropped.save(target, format="PNG", optimize=True)
                    break

        extracted.append(
            {
                **entry,
                "assetFile": target.relative_to(workspace).as_posix(),
                "width": width,
                "height": height,
                "sha256": sha256(target),
            }
        )
        print(target)

    counts: dict[str, int] = {}
    for item in extracted:
        counts[item["course"]] = counts.get(item["course"], 0) + 1
    metadata = {
        "schemaVersion": 1,
        "visualCount": len(extracted),
        "courseCounts": counts,
        "visuals": extracted,
    }
    args.metadata.resolve().parent.mkdir(parents=True, exist_ok=True)
    args.metadata.resolve().write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(args.metadata.resolve())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

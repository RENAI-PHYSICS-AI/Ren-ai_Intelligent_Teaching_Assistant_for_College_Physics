from __future__ import annotations

import argparse
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

from pypdf import PdfReader


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    root = args.root
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8-sig"))
    # Match credit labels, not physics titles such as “劈尖等间距的来源：”.
    forbidden = re.compile(r"(?<![\u4e00-\u9fff])来源\s*[:：]|PDF\s*第\s*\d+\s*页|仁爱学院大学物理课件|袁泉|sourcePdf|sourcePage")
    errors: list[str] = []
    total_pages = 0
    total_image_objects = 0
    figure_count = 0
    compiled_math_labels = 0
    captions = []
    outputs = []
    for artifact in manifest["artifacts"]:
        label = f'{artifact["course"]}/{artifact["lessonNo"]:02d}'
        if artifact["durationMinutes"] != 90 or artifact["teachingHours"] != 2:
            errors.append(f"{label}: duration differs")
        if len(artifact["visuals"]) < 12:
            errors.append(f"{label}: wrong figure count")
        for kind in ("markdown", "pdf"):
            file = root / artifact[kind]
            if hashlib.sha256(file.read_bytes()).hexdigest() != artifact["sha256"][kind]:
                errors.append(f"{label}: {kind} hash differs")
        markdown = (root / artifact["markdown"]).read_text(encoding="utf-8-sig")
        if forbidden.search(markdown):
            errors.append(f"{label}: visible source in Markdown")
        reader = PdfReader(root / artifact["pdf"])
        if len(reader.pages) != artifact["slideCount"]:
            errors.append(f"{label}: PDF page count differs")
        for page in reader.pages:
            total_pages += 1
            images = len(page.images)
            total_image_objects += images
            if images:
                errors.append(f"{label}: raster image in PDF page {total_pages}")
            visible_page_text = page.extract_text() or ""
            if forbidden.search(visible_page_text):
                errors.append(f"{label}: visible source in PDF")
            if re.search(r"[A-Za-z\u0370-\u03ff\u0300-\u036f²³]_[A-Za-z\u0370-\u03ff\u2113{]", visible_page_text):
                errors.append(f"{label}: unformatted inline subscript in PDF page {total_pages}")
            if re.search(r"[A-Za-z0-9\u0370-\u03ff)）]\s*\^\s*[{A-Za-z0-9\u0370-\u03ff(]", visible_page_text):
                errors.append(f"{label}: unformatted inline superscript in PDF page {total_pages}")
        for visual in artifact["visuals"]:
            file = root / visual["file"]
            svg = file.read_text(encoding="utf-8")
            if file.suffix != ".svg" or re.search(r"<image\b|<foreignObject\b|data:image", svg):
                errors.append(f"{label}: screenshot embedded in figure")
            if hashlib.sha256(file.read_bytes()).hexdigest() != visual["sha256"]:
                errors.append(f"{label}: figure hash differs")
            if forbidden.search(svg):
                errors.append(f"{label}: source in figure")
            tree = ET.fromstring(svg)
            for node in tree.iter():
                if "data-math-tex" in node.attrib:
                    compiled_math_labels += 1
                if node.tag.rsplit("}", 1)[-1] == "text":
                    visible = "".join(node.itertext())
                    if re.search(r"_|\\[A-Za-z]+|\ufffd|\u25a1", visible):
                        errors.append(f"{label}: uncompiled or broken figure label {visible}")
            captions.append(visual["caption"])
            figure_count += 1
        outputs.append({"course": artifact["course"], "lesson": artifact["lessonNo"], "title": artifact["title"], "pdf": artifact["pdf"]})
    expected_pages = sum(item["slideCount"] for item in manifest["artifacts"])
    expected_figures = sum(len(item["visuals"]) for item in manifest["artifacts"])
    if len(manifest["artifacts"]) != 32 or total_pages != expected_pages or expected_pages < 768 or figure_count != expected_figures or expected_figures < 384:
        errors.append("incomplete set")
    raster_files = [str(p.relative_to(root)) for p in root.rglob("*") if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}]
    if raster_files:
        errors.append("raster files remain")
    report = {"status": "success" if not errors else "failed", "pdfs": len(outputs), "pages": total_pages, "svgFigures": figure_count, "compiledMathLabels": compiled_math_labels, "rasterImageObjects": total_image_objects, "maxCaptionLength": max(map(len, captions)), "errors": errors, "outputs": outputs}
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

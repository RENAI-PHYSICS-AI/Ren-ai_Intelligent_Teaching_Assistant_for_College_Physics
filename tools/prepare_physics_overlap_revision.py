"""Snapshot current published lessons and prepare inert-metadata PPTX copies."""
from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from repair_physics_svg_metadata import repair

ROOT = Path.cwd()
WORK = ROOT / "tmp/physics_overlap_pdf_20261018"
PUBLIC = Path("D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new")


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    data = json.loads((ROOT / "tmp/physics_complete_20261018/completion_inputs.json").read_text(encoding="utf-8"))
    baseline_path = WORK / "baseline.json"
    if baseline_path.exists():
        raise ValueError("Baseline already exists; never refresh an audit baseline silently")
    WORK.mkdir(parents=True, exist_ok=True)
    rows = []
    for lesson in data["lessons"]:
        folder = Path(lesson["publicDirectory"])
        if folder.resolve() != (PUBLIC / lesson["directory"]).resolve():
            raise ValueError("Public lesson path does not match validated mapping")
        files = []
        # Snapshot every lesson source, document and media item. This permits
        # preservation checks beyond the two document formats being changed.
        for source in sorted(folder.rglob("*")):
            if not source.is_file() or source.name.startswith("~$"):
                continue
            relative = source.relative_to(PUBLIC)
            backup = WORK / "baseline" / relative
            backup.parent.mkdir(parents=True, exist_ok=True)
            digest = sha(source)
            if backup.exists():
                if sha(backup) != digest:
                    raise ValueError("Existing partial baseline differs; source may have changed")
            else:
                shutil.copy2(source, backup)
            if sha(backup) != digest:
                raise ValueError("Snapshot copy differs")
            files.append({"relative": relative.as_posix(), "sha256": digest, "bytes": source.stat().st_size,
                          "original": str(source.resolve()), "backup": str(backup.resolve())})
        rows.append({"course": lesson["course"], "lessonNo": lesson["lessonNo"],
                     "directory": lesson["directory"], "publicDirectory": str(folder),
                     "slideCount": lesson["newSlideCount"], "mediaPage": lesson["mediaPage"], "files": files})
        print(json.dumps({"phase": "snapshot", "course": lesson["course"], "lesson": lesson["lessonNo"]}, ensure_ascii=False), flush=True)
    metadata = []
    for filename in ["全部课件索引.md", "完整课件检查报告.md", "完整课件清单.json"]:
        source = PUBLIC / filename
        target = WORK / "baseline" / filename
        shutil.copy2(source, target)
        metadata.append({"relative": filename, "sha256": sha(source), "backup": str(target.resolve())})
    baseline = {"schema": "physics.overlap-pdf-baseline/v1", "publicRoot": str(PUBLIC), "lessons": rows, "metadata": metadata}
    baseline_path.write_text(json.dumps(baseline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    results = []
    for lesson in rows:
        source = WORK / "baseline" / lesson["directory"] / "lesson.pptx"
        target = WORK / "candidates" / lesson["directory"] / "lesson.pptx"
        receipt = WORK / "pptx_repairs" / lesson["directory"] / "metadata.json"
        record = repair(source, target)
        receipt.parent.mkdir(parents=True, exist_ok=True)
        receipt.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        results.append({"course": lesson["course"], "lessonNo": lesson["lessonNo"],
                        "directory": lesson["directory"], "receipt": str(receipt.resolve()),
                        **{k: v for k, v in record.items() if k != "records"}})
        print(json.dumps({"phase": "repair", "course": lesson["course"], "lesson": lesson["lessonNo"],
                          "svg": record["changedSvgCount"], "labels": record["sourceLabelsMadeInert"]}, ensure_ascii=False), flush=True)
    (WORK / "pptx_metadata_repairs.json").write_text(json.dumps({"lessons": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

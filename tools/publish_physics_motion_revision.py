"""Frozen baseline and fail-closed, 70-lesson motion revision publication.

The baseline command writes private backups only. Public writes are available
only through the explicit publish command, after current-hash QA validation.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import importlib.util
import json
import os
import re
import shutil
import sys
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote

from pypdf import PdfReader

from complete_physics_courseware import parse_transcript
from integrate_physics_pptx_media import verify_integration

ROOT = Path.cwd()
WORK = ROOT / "tmp/physics_complete_20261018"
REVISION = ROOT / "tmp/physics_motion_revision_20261018"
BASELINE = REVISION / "baseline"
PUBLIC = Path("D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new")
SELECTED = ("大学物理2", 15)
TOPIC = "adiabatic_expansion"
CORE = ["lesson.md", "lesson.pdf", "lesson.pptx", "逐字稿.md", "逐字稿.pdf"]
MEDIA = ["assets/media-observation.mp4", "assets/media-observation.png", "assets/media-observation.json"]
FILES = CORE + MEDIA
_PUBLIC_WRITE_GUARD_DEPTH = 0
_PUBLIC_WRITE_HOOK_INSTALLED = False


@contextmanager
def forbid_public_writes():
    """Fail before any Python-audited write into PUBLIC during preparation."""
    global _PUBLIC_WRITE_GUARD_DEPTH, _PUBLIC_WRITE_HOOK_INSTALLED
    if not _PUBLIC_WRITE_HOOK_INSTALLED:
        public_root = PUBLIC.resolve()

        def hook(event, args):
            if not _PUBLIC_WRITE_GUARD_DEPTH:
                return
            paths = []
            if event == "open":
                name, mode, flags = args
                if ((mode and any(c in mode for c in "wax+"))
                        or (flags and flags & (os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC | os.O_APPEND))):
                    paths = [name]
            elif event in ("os.mkdir", "os.remove", "os.rmdir", "os.chmod", "os.utime", "os.truncate"):
                paths = args[:1]
            elif event in ("os.rename", "os.link", "os.symlink"):
                paths = args[:2]
            elif event in ("shutil.copyfile", "shutil.copystat", "shutil.copymode"):
                paths = args[1:2]
            for name in paths:
                if isinstance(name, (str, bytes, os.PathLike)):
                    target = Path(os.fsdecode(name)).resolve()
                    if target == public_root or target.is_relative_to(public_root):
                        raise PermissionError(f"Private preparation attempted a public write: {event}:{target}")

        sys.addaudithook(hook)
        _PUBLIC_WRITE_HOOK_INSTALLED = True
    _PUBLIC_WRITE_GUARD_DEPTH += 1
    try:
        yield
    finally:
        _PUBLIC_WRITE_GUARD_DEPTH -= 1


def private_preparation(function):
    def guarded(*args, **kwargs):
        with forbid_public_writes():
            return function(*args, **kwargs)
    return guarded


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def save_private(path, value):
    path = Path(path)
    path.resolve().relative_to(REVISION.resolve())
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def stamp():
    return datetime.now(timezone.utc).isoformat()


def lessons():
    data = load(WORK / "completion_inputs.json")["lessons"]
    if len(data) != 72 or len({(x["course"], x["lessonNo"]) for x in data}) != 72:
        raise ValueError("Expected exactly 72 unique lessons")
    return data


def selected_lesson(data):
    result = [x for x in data if (x["course"], x["lessonNo"]) == SELECTED]
    if len(result) != 1 or result[0]["media"]["topic_id"] != TOPIC:
        raise ValueError("This tool is restricted to 大学物理2:15 / adiabatic_expansion")
    return result[0]


def copied_snapshot(source, target):
    source, target = Path(source), Path(target)
    target.resolve().relative_to(BASELINE.resolve())
    before = sha(source)
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        raise FileExistsError(f"Never overwrite a revision baseline: {target}")
    shutil.copy2(source, target)
    if sha(source) != before or sha(target) != before:
        raise ValueError(f"Snapshot source changed while copying: {source}")
    return {"source": str(source.resolve()), "backup": str(target.resolve()),
            "sha256": before, "bytes": target.stat().st_size}


def baseline():
    manifest = BASELINE / "baseline.json"
    if manifest.exists():
        existing = load(manifest)
        if existing.get("status") != "ready":
            raise ValueError("An incomplete baseline cannot be reused")
        for item in existing["snapshots"]:
            if sha(item["backup"]) != item["sha256"]:
                raise ValueError(f"Baseline backup changed: {item['backup']}")
        print(json.dumps({"baseline": "reused", "manifest": str(manifest.resolve()),
                          "lessons": len(existing["lessons"]), "snapshots": len(existing["snapshots"])}, ensure_ascii=False))
        return existing
    if BASELINE.exists() and any(BASELINE.iterdir()):
        raise FileExistsError("Partial baseline exists; inspect it without overwriting")
    data = lessons()
    selected = selected_lesson(data)
    rows = []
    for lesson in data:
        public = Path(lesson["publicDirectory"])
        if public.resolve() != (PUBLIC / lesson["directory"]).resolve():
            raise ValueError("Public lesson path is outside its exact expected directory")
        rows.append({"course": lesson["course"], "lessonNo": lesson["lessonNo"],
                     "directory": lesson["directory"], "publicDirectory": str(public.resolve()),
                     "files": {name: {"sha256": sha(public / name), "bytes": (public / name).stat().st_size}
                               for name in FILES}})
    snapshots = []
    for name in FILES:
        snapshots.append(copied_snapshot(Path(selected["publicDirectory"]) / name,
                                        BASELINE / "selected" / selected["directory"] / name))
    # Freeze all current top-level manifests/QA records, including the three
    # authoritative inputs and every current completion/publication receipt.
    for source in sorted(WORK.glob("*.json")):
        snapshots.append(copied_snapshot(source, BASELINE / "private" / source.name))
    for source in sorted((WORK / "pptx_receipts" / selected["directory"]).glob("*.json")):
        snapshots.append(copied_snapshot(source, BASELINE / "private/pptx_receipts" / source.name))
    qa = WORK / "pptx_qa" / selected["directory"]
    for source in sorted(qa.iterdir()):
        if source.is_file():
            snapshots.append(copied_snapshot(source, BASELINE / "private/pptx_qa" / source.name))
    for name in ("media-page.pptx", "media-page.png", "media-page.layout.json", "media-page.pdf"):
        source = Path(selected["stageDirectory"]) / name
        if source.exists():
            snapshots.append(copied_snapshot(source, BASELINE / "private/donor" / name))
    scopes = [PUBLIC, PUBLIC / "大学物理1和2", PUBLIC / "大学物理A和B", PUBLIC / "共用媒体素材"]
    for folder in scopes:
        for source in sorted(folder.iterdir()):
            if source.is_file() and source.suffix.lower() in (".md", ".json"):
                snapshots.append(copied_snapshot(source, BASELINE / "public_metadata" / source.relative_to(PUBLIC)))
    resources = PUBLIC / "共用媒体素材/完整课件视频"
    for source in sorted(resources.glob(TOPIC + "*")):
        if source.is_file():
            snapshots.append(copied_snapshot(source, BASELINE / "shared_topic" / source.name))
    # Detect concurrent edits over the entire 72-lesson public baseline.
    for lesson in rows:
        for name, record in lesson["files"].items():
            if sha(Path(lesson["publicDirectory"]) / name) != record["sha256"]:
                raise ValueError(f"Concurrent public edit while taking baseline: {lesson['directory']}/{name}")
    original = Path(selected["sourceDirectory"])
    result = {"schema": "physics.motion-revision-baseline/v1", "status": "ready", "createdUtc": stamp(),
              "selected": {"course": SELECTED[0], "lessonNo": SELECTED[1], "topic": TOPIC,
                           "directory": selected["directory"], "oldMediaPage": selected["mediaPage"],
                           "originalSlideCount": selected["oldSlideCount"], "finalSlideCount": selected["newSlideCount"]},
              "lessons": rows, "snapshots": snapshots,
              "immutableOriginal": {"directory": str(original.resolve()),
                                     "files": {name: sha(original / name) for name in CORE}},
              "all72PublicFilesStableDuringSnapshot": True, "publicWritesPerformed": False}
    save_private(manifest, result)
    print(json.dumps({"baseline": "ready", "manifest": str(manifest.resolve()), "lessons": len(rows),
                      "publicFileHashes": len(rows) * len(FILES), "snapshots": len(snapshots),
                      "publicWritesPerformed": False}, ensure_ascii=False))
    return result


def baseline_data():
    data = load(BASELINE / "baseline.json")
    if data.get("status") != "ready" or data["selected"]["topic"] != TOPIC:
        raise ValueError("Missing frozen, ready revision baseline")
    for record in data["snapshots"]:
        if sha(record["backup"]) != record["sha256"]:
            raise ValueError(f"Baseline evidence changed: {record['backup']}")
    original = Path(data["immutableOriginal"]["directory"])
    for name, checksum in data["immutableOriginal"]["files"].items():
        if sha(original / name) != checksum:
            raise ValueError(f"Immutable original scientific source changed: {name}")
    return data


def expand_baseline_all():
    """Add byte-for-byte backups of all 72x8 files without changing baseline.json."""
    data = baseline_data()
    destination = BASELINE / "all_lessons.json"
    if destination.exists():
        record = load(destination)
        for item in record["files"]:
            if sha(item["backup"]) != item["sha256"]:
                raise ValueError("An all-lesson baseline backup changed")
        print(json.dumps({"baseline": "all72_reused", "files": len(record["files"]),
                          "manifest": str(destination.resolve()), "publicWritesPerformed": False}, ensure_ascii=False))
        return record
    records = []
    for lesson in data["lessons"]:
        for name, expected in lesson["files"].items():
            source = Path(lesson["publicDirectory"]) / name
            target = BASELINE / "all_lessons" / lesson["directory"] / name
            if sha(source) != expected["sha256"]:
                raise ValueError(f"Public source no longer equals frozen baseline: {source}")
            if target.exists():
                if sha(target) != expected["sha256"]:
                    raise ValueError(f"Partial backup is not the frozen source: {target}")
                item = {"source": str(source.resolve()), "backup": str(target.resolve()),
                        "sha256": expected["sha256"], "bytes": expected["bytes"]}
            else:
                item = copied_snapshot(source, target)
            item.update(course=lesson["course"], lessonNo=lesson["lessonNo"], directory=lesson["directory"], name=name)
            records.append(item)
    for item in records:
        if sha(item["source"]) != item["sha256"] or sha(item["backup"]) != item["sha256"]:
            raise ValueError("Concurrent public edit during all-lesson snapshot")
    result = {"schema": "physics.motion-revision-all-lesson-baseline/v1", "status": "ready", "createdUtc": stamp(),
              "lessonCount": 72, "fileCount": len(records), "totalBytes": sum(x["bytes"] for x in records),
              "originalBaselineSha256": sha(BASELINE / "baseline.json"), "files": records,
              "publicWritesPerformed": False}
    save_private(destination, result)
    print(json.dumps({"baseline": "all72_ready", "files": len(records), "totalBytes": result["totalBytes"],
                      "manifest": str(destination.resolve()), "publicWritesPerformed": False}, ensure_ascii=False))
    return result


def is_selected(item):
    return (item["course"], item.get("lessonNo", item.get("lesson_no"))) == SELECTED


def model_kind(kind):
    if kind == "分步读图":
        return False
    if "模型" in kind or "动画" in kind:
        return True
    raise ValueError(f"Unrecognized media kind: {kind}")


def verify_unchanged_others(base):
    count = 0
    for lesson in base["lessons"]:
        if is_selected(lesson):
            continue
        for name, record in lesson["files"].items():
            if sha(Path(lesson["publicDirectory"]) / name) != record["sha256"]:
                raise ValueError(f"Another lesson changed: {lesson['directory']}/{name}")
            count += 1
    return count


def imported_publisher():
    source = ROOT / "tools/publish_completed_physics_courseware.py"
    spec = importlib.util.spec_from_file_location("physics_completed_metadata_renderer", source)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def check_revision(qa_path):
    """Read-only current-hash and scientific-preservation gate, not old QA flags."""
    base = baseline_data()
    data = lessons()
    lesson = selected_lesson(data)
    old_data = load(BASELINE / "private/completion_inputs.json")["lessons"]
    old_by = {(x["course"], x["lessonNo"]): x for x in old_data}
    for item in data:
        if not is_selected(item) and item != old_by[(item["course"], item["lessonNo"])]:
            raise ValueError("This revision changed an unrelated completion-input lesson")
    generation = load(WORK / "media_generation.json")
    topics = {x["topic_id"]: x for x in generation["topics"]}
    old_topics = {x["topic_id"]: x for x in load(BASELINE / "private/media_generation.json")["topics"]}
    if set(topics) != set(old_topics):
        raise ValueError("A single-topic revision must not add/remove topics")
    if any(item != old_topics[key] for key, item in topics.items() if key != TOPIC):
        raise ValueError("An unrelated generated topic changed")
    content = load(WORK / "media_lesson_content.json")["lessons"]
    old_content = load(BASELINE / "private/media_lesson_content.json")["lessons"]
    other = lambda items: {(x["course"], x.get("lessonNo", x.get("lesson_no"))): x for x in items if not is_selected(x)}
    if other(content) != other(old_content):
        raise ValueError("An unrelated source lesson's media content changed")
    topic = topics[TOPIC]
    pages = lesson["pages"]
    if (lesson["oldSlideCount"] != 29 or lesson["newSlideCount"] != 30
            or lesson["insertBefore"] != 12 or lesson["mediaPage"] != 12
            or len(pages) != 30 or pages[11]["oldPage"] is not None
            or pages[10]["oldPage"] != 11 or pages[12]["oldPage"] != 12
            or pages[11]["role"] != "媒体观察"
            or [x["oldPage"] for x in pages if x["oldPage"]] != list(range(1, 30))
            or sum(x["minutes"] for x in pages) != 90):
        raise ValueError("Required revision is media page 12 after original page 11, 30 pages/90 minutes")
    if not model_kind(lesson["media"]["media_kind"]):
        raise ValueError("Adiabatic motion must no longer be labelled static guided observation")
    for field in ("title", "speech"):
        if pages[11][field] != lesson["media"][field]:
            raise ValueError(f"Media content/page mismatch: {field}")
    qa_path = Path(qa_path).resolve()
    qa = load(qa_path)
    wanted = {"course": SELECTED[0], "lessonNo": SELECTED[1], "topic_id": TOPIC}
    if qa.get("status") != "passed" or qa.get("selected") != wanted or qa.get("mediaPage") != 12:
        raise ValueError("This revision lacks its exact selected-lesson/page QA approval")
    stage = Path(lesson["stageDirectory"])
    current = {name: sha(stage / name) for name in FILES}
    if qa.get("artifacts") != current:
        raise ValueError("QA does not match all eight current staged artifact SHA values")
    inputs = {name: sha(WORK / name) for name in ("completion_inputs.json", "media_generation.json", "media_lesson_content.json")}
    if qa.get("inputs") != inputs:
        raise ValueError("QA authority inputs changed after the review")
    if current[MEDIA[0]] != topic["video_sha256"] or current[MEDIA[1]] != topic["poster_sha256"]:
        raise ValueError("Staged media differs from current generation record")
    old_selected = next(x for x in base["lessons"] if is_selected(x))
    if current[MEDIA[0]] == old_selected["files"][MEDIA[0]]["sha256"]:
        raise ValueError("The original static MP4 was not replaced")
    if sha(topic["video_path"]) != current[MEDIA[0]] or sha(topic["poster_path"]) != current[MEDIA[1]]:
        raise ValueError("Generated media source changed")
    evidence = {x["kind"]: x for x in qa.get("evidence", [])}
    required = {"video_motion", "media_page_visual", "student_pdf", "teacher_pdf", "pptx_full_finalizer"}
    if not required.issubset(evidence):
        raise ValueError("Missing motion/page/student/teacher/PPT finalizer evidence")
    for record in evidence.values():
        if record.get("status") != "passed" or sha(record["path"]) != record["sha256"]:
            raise ValueError(f"QA evidence changed or failed: {record['kind']}")
    motion = load(evidence["video_motion"]["path"])
    frames = motion.get("frames", [])
    positions = motion.get("piston_positions_px", [])
    if (motion.get("motion_verified") is not True or motion.get("reviewed_frames", 0) < 3
            or motion.get("video_sha256") != current[MEDIA[0]] or len(frames) < 3
            or len(positions) < 3 or max(positions) - min(positions) <= 0):
        raise ValueError("Motion evidence does not establish actual piston displacement in this MP4")
    if len({x["frame_index"] for x in frames}) < 3 or len({x["sha256"] for x in frames}) < 3:
        raise ValueError("Motion evidence needs three distinct reviewed actual frames")
    for frame in frames:
        if sha(frame["path"]) != frame["sha256"]:
            raise ValueError("A reviewed motion frame changed")
    publisher = imported_publisher()
    old_md = publisher.markdown_blocks(Path(lesson["sourceDirectory"]) / "lesson.md")
    new_md = publisher.markdown_blocks(stage / "lesson.md")
    if len(old_md) != 29 or len(new_md) != 30:
        raise ValueError("Markdown page counts changed")
    for p in pages:
        if p["oldPage"]:
            expected = old_md[p["oldPage"] - 1].replace("90分钟 · 24页课堂版", "90分钟 · 30页课堂版")
            if new_md[p["page"] - 1] != expected:
                raise ValueError(f"Original physics Markdown changed: {p['oldPage']}")
    _, transcript = parse_transcript((stage / "逐字稿.md").read_text(encoding="utf-8"))
    if len(transcript) != 30:
        raise ValueError("Transcript page count changed")
    for expected, actual in zip(pages, transcript):
        if any(expected[name] != actual[name] for name in ("title", "speech", "cue", "question", "minutes", "role")):
            raise ValueError(f"Transcript differs from current notes input: {expected['page']}")
    ppt = verify_integration(Path(lesson["sourceDirectory"]) / "lesson.pptx", stage / "lesson.pptx", 12, pages, stage / MEDIA[0])
    if not ppt["passed"] or not ppt["allOriginalAssetsByteIdentical"]:
        raise ValueError("PPT changed beyond the original-content allowlist: " + str(ppt["errors"]))
    receipt = load(WORK / "pptx_receipts" / lesson["directory"] / "completed.json")
    finalizer = load(receipt["finalizerReceipt"])
    if (receipt["finalSha256"] != current["lesson.pptx"] or finalizer["finalSha256"] != current["lesson.pptx"]
            or receipt["mediaPage"] != 12 or not receipt["artifactImportNotesVerbatim"]
            or finalizer["packageIntegrity"]["findingCount"] != 0
            or finalizer["packageIntegrity"]["exitCode"] != 0
            or finalizer["presentationLayout"]["findingCount"] != 0
            or finalizer["presentationLayout"]["exitCode"] != 0
            or not finalizer["fontSelection"]["passed"]
            or not finalizer["firstPartyImport"]["passed"]
            or finalizer["firstPartyImport"]["sha256"] != current["lesson.pptx"]
            or not finalizer["nativeTableArithmetic"]["passed"]
            or not finalizer["nativeChartTitles"]["passed"]
            or not finalizer["nativeChartValidation"]["passed"]):
        raise ValueError("Current PPT lacks its full original-skill finalizer approval")
    compare = load(receipt["neighborComparison"])
    if not compare["passed"] or len(compare["checks"]) != 3:
        raise ValueError("Current media/adjacent old slides lack passing render comparisons")
    for image in receipt["rendered"]:
        if sha(image["path"]) != image["sha256"]:
            raise ValueError("Final PPT render changed after validation")
    pdf = PdfReader(stage / "lesson.pdf")
    if len(pdf.pages) != 30 or any(tuple(x.mediabox) != (0, 0, 960, 540) for x in pdf.pages):
        raise ValueError("Student PDF count/size differs")
    annots = pdf.pages[11].get("/Annots", [])
    if not any(x.get_object().get("/A", {}).get("/URI") == MEDIA[0] for x in annots):
        raise ValueError("Student PDF page 12 has no relative video link")
    teacher_receipt = next(x for x in load(WORK / "script_pdf_receipt.json")["lessons"] if is_selected(x))
    if teacher_receipt["sha256"] != current["逐字稿.pdf"] or teacher_receipt["minutes"] != 90:
        raise ValueError("Teacher PDF receipt is stale")
    unchanged = verify_unchanged_others(base)
    return {"schema": "physics.motion-revision-audit/v1", "status": "passed", "passed": True,
            "checkedUtc": stamp(), "selected": wanted, "mediaPage": 12, "slides": 30, "minutes": 90,
            "qaPath": str(qa_path), "qaSha256": sha(qa_path), "inputs": inputs, "artifacts": current,
            "unaffectedLessonFilesChecked": unchanged, "originalSlidesPreserved": 29,
            "nativePowerPointPlaybackVerified": False}


def package_text(package, relative, text):
    path = package / relative
    path.resolve().relative_to(package.resolve())
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def package_json(package, relative, data):
    package_text(package, relative, json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def media_counts(data, topics):
    kinds = {}
    for item in data:
        key = item["media"]["topic_id"]
        value = model_kind(item["media"]["media_kind"])
        if key in kinds and kinds[key] != value:
            raise ValueError("One topic cannot be both a static observation and a motion model")
        kinds[key] = value
    if set(kinds) != set(topics):
        raise ValueError("Generated-topic/lesson-topic coverage differs")
    models = sum(model_kind(x["media"]["media_kind"]) for x in data)
    model_topics = sum(kinds.values())
    return {"lessons": len(data), "topics": len(topics), "step_reading_lessons": len(data) - models,
            "formula_model_lessons": models, "step_reading_topics": len(topics) - model_topics,
            "formula_model_topics": model_topics}, kinds


def prepare_package(qa_path):
    audit = check_revision(qa_path)
    base = baseline_data()
    data = lessons()
    lesson = selected_lesson(data)
    topics = {x["topic_id"]: x for x in load(WORK / "media_generation.json")["topics"]}
    counts, kinds = media_counts(data, topics)
    directory = REVISION / "prepared" / audit["qaSha256"][:16]
    package = directory / "public"
    plan_path = directory / "plan.json"
    if plan_path.exists():
        plan = load(plan_path)
        if plan["qaSha256"] != audit["qaSha256"]:
            raise ValueError("Prepared revision QA identity differs")
        for row in plan["files"]:
            if sha(row["source"]) != row["newSha256"]:
                raise ValueError("Prepared package changed")
        return plan
    package.mkdir(parents=True, exist_ok=True)
    metadata_root = (BASELINE / "public_metadata").resolve()
    for record in base["snapshots"]:
        source = Path(record["backup"]).resolve()
        try:
            relative = source.relative_to(metadata_root)
        except ValueError:
            continue
        target = package / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
    stage = Path(lesson["stageDirectory"])
    for name in FILES:
        target = package / lesson["directory"] / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(stage / name, target)
    report = load(BASELINE / "public_metadata/完整课件清单.json")
    revised = next(x for x in report["lessons"] if is_selected(x))
    revised.update(mediaPage=12, media_kind=lesson["media"]["media_kind"],
                   sha256={name: sha(stage / name) for name in CORE},
                   video_sha256=sha(stage / MEDIA[0]), poster_sha256=sha(stage / MEDIA[1]),
                   pptxFinalizerReceipt=str((WORK / "pptx_receipts" / lesson["directory"] / "finalizer.json").resolve()))
    report.update(stepReadingLessons=counts["step_reading_lessons"], formulaModelLessons=counts["formula_model_lessons"],
                  stepReadingTopics=counts["step_reading_topics"], formulaModelTopics=counts["formula_model_topics"],
                  motionRevision={"topic": TOPIC, "lesson": "大学物理2:15", "mediaPage": 12,
                                  "qaSha256": audit["qaSha256"], "qaPath": audit["qaPath"], "checkedUtc": stamp()})
    package_json(package, "完整课件清单.json", report)
    # Reuse only the original publisher's metadata renderer. Its filesystem
    # write entry points are replaced, while its public path stays unchanged.
    # No publication/copy routine is called here.
    renderer = imported_publisher()
    renderer.write_public_text = lambda target, text: package_text(package, Path(target).relative_to(PUBLIC), text)
    renderer.write_public_json = lambda target, value: package_json(package, Path(target).relative_to(PUBLIC), value)
    renderer.atomic_copy = lambda *args, **kwargs: (_ for _ in ()).throw(RuntimeError("Public copy prohibited during metadata rendering"))
    renderer.update_group_metadata("大学物理1和2", ["大学物理1", "大学物理2"], report, data)
    lines = ["# 大学物理1、2、A、B完整课件", "", "共72次课、144学时、2194页。每次课90分钟。", "",
             f'{counts["step_reading_lessons"]}课为分步读图，{counts["formula_model_lessons"]}课为公式驱动模型动画。分步读图不显示真实物理运动，模型动画不是实验实拍。', "",
             "大学物理B第3周空白4学时按确认方案用于第13周量子论。", ""]
    for course in ["大学物理1", "大学物理2", "大学物理A", "大学物理B"]:
        lines += ["## " + course, "", "| 次课 | 主题 | 课件 | 教师逐字稿 | 媒体页 |", "|---|---|---|---|---|"]
        for item in [x for x in data if x["course"] == course]:
            d = item["directory"]
            lines.append(f'| {item["lessonNo"]:02d} | {item["title"]} | [PPT]({d}/lesson.pptx) · [PDF]({d}/lesson.pdf) · [MD]({d}/lesson.md) | [PDF]({d}/逐字稿.pdf) · [MD]({d}/逐字稿.md) | 第{item["mediaPage"]}页 · [短片]({d}/{MEDIA[0]}) |')
        lines.append("")
    lines += ["## 使用说明", "", "PPT放映单击画面播放。PDF为静态关键帧，点击画面打开同目录assets中的短片。复制PDF/Markdown须保留assets。", "",
              "[检查摘要](完整课件检查报告.md) · [媒体索引](共用媒体素材/README.md)", ""]
    package_text(package, "全部课件索引.md", "\n".join(lines))
    summary = ["# 完整课件检查摘要", "", "72份课件、2194页，全部原物理内容与图片保留。每课90分钟。", "",
               "本轮只修订大学物理2第15课：绝热活塞的公式驱动动画移到原第11页之后，新媒体页为第12/30页。其余71课的课件与媒体文件SHA保持不变。", "",
               f'{counts["step_reading_topics"]}个静图分步观察主题，{counts["formula_model_topics"]}个公式模型主题，分别用于{counts["step_reading_lessons"]}课和{counts["formula_model_lessons"]}课。静图分步观察不表示物体真实运动。', "",
               "模型动画按明确的理想条件演示，不是实验录像。PPT内嵌MP4，PDF保留相对视频链接，教师逐字稿与备注同步。", "",
               report["powerPointTestingLimitation"], ""]
    package_text(package, "完整课件检查报告.md", "\n".join(summary))
    shared = load(BASELINE / "public_metadata/共用媒体素材/四门课视频插入清单.json")
    for item in shared["lessons"]:
        if is_selected(item):
            item.update(media_page=12, kind=lesson["media"]["media_kind"])
    for item in shared["topics"]:
        if item["topic_id"] == TOPIC:
            topic = topics[TOPIC]
            item.update(kind="公式驱动模型", seconds=topic["duration_seconds"],
                        video_sha256=topic["video_sha256"], poster_sha256=topic["poster_sha256"],
                        source_asset_sha256=topic["source_asset_sha256"], source_asset_path=topic["source_asset_path"],
                        prompt_id=topic.get("prompt_id"))
    shared["counts"] = counts
    shared["media_nature"] = "分步读图只引导观察静态图；公式模型才演示模型约束下的物理运动，两者均非实验实拍。"
    package_json(package, "共用媒体素材/四门课视频插入清单.json", shared)
    shared_lines = ["# 四门课媒体插入清单", "", "72课均已接入，整课保持90分钟。", "", "| 课程 | 次课 | 主题 | 媒体页 | 类型 | 文件 |", "|---|---|---|---|---|---|"]
    for item in shared["lessons"]:
        shared_lines.append(f'| {item["course"]} | {item["lesson_no"]:02d} | {item["title"]} | {item["media_page"]} | {item["kind"]} | [PPT]({item["pptx"]}) · [短片]({item["video"]}) |')
    package_text(package, "共用媒体素材/四门课视频插入清单.md", "\n".join(shared_lines) + "\n")
    media_lines = ["# 共用媒体素材", "", "[返回全部课件](../全部课件索引.md) · [逐课位置](四门课视频插入清单.md)", "",
                   f'{counts["step_reading_topics"]}个主题为静态图的分步观察，{counts["formula_model_topics"]}个主题为公式驱动动画。两类素材均非实验实拍，分步读图不模拟物理过程。', "",
                   "## 主题索引", "", "| 主题 | 类型 | 短片 |", "|---|---|---|"]
    for item in shared["topics"]:
        media_lines.append(f'| {item["theme"]} | {item["kind"]} · {item["seconds"]}秒 | [播放]({item["video"]}) |')
    media_lines += ["", "PPT中的视频已内嵌。PDF和Markdown通过各课assets目录中的短片访问。模型条件见课件与教师逐字稿。", ""]
    package_text(package, "共用媒体素材/README.md", "\n".join(media_lines))
    topic = topics[TOPIC]
    shared_dir = package / "共用媒体素材/完整课件视频"
    shared_dir.mkdir(parents=True, exist_ok=True)
    for field, suffix in [("video_path", ".mp4"), ("poster_path", ".png")]:
        shutil.copy2(topic[field], shared_dir / (TOPIC + suffix))
    graph = topic.get("submitted_workflow") or topic.get("workflow_api_path")
    if not graph or not Path(graph).is_file():
        raise ValueError("Revised motion topic needs its actual reproducible API/source workflow")
    shutil.copy2(graph, shared_dir / (TOPIC + "_API.json"))
    if topic.get("local_input_png"):
        shutil.copy2(topic["local_input_png"], shared_dir / (TOPIC + "_参考输入.png"))
    expected = {}
    for item in base["lessons"]:
        if is_selected(item):
            expected.update({str(Path(item["directory"]) / name).replace("\\", "/"): r["sha256"] for name, r in item["files"].items()})
    metadata_root = (BASELINE / "public_metadata").resolve()
    shared_topic_root = (BASELINE / "shared_topic").resolve()
    for record in base["snapshots"]:
        path = Path(record["backup"]).resolve()
        if path.is_relative_to(metadata_root):
            expected[path.relative_to(metadata_root).as_posix()] = record["sha256"]
        elif path.is_relative_to(shared_topic_root):
            expected["共用媒体素材/完整课件视频/" + path.name] = record["sha256"]
    rows = []
    for source in sorted(package.rglob("*")):
        if not source.is_file():
            continue
        relative = source.relative_to(package).as_posix()
        checksum = sha(source)
        if relative not in expected and (PUBLIC / relative).exists():
            raise ValueError(f"New package target was not in this revision baseline: {relative}")
        if checksum != expected.get(relative):
            rows.append({"relative": relative, "source": str(source.resolve()),
                         "target": str((PUBLIC / relative).resolve()), "oldSha256": expected.get(relative),
                         "newSha256": checksum, "bytes": source.stat().st_size})
    plan = {"schema": "physics.motion-revision-publication-plan/v1", "status": "prepared", "createdUtc": stamp(),
            "qaPath": audit["qaPath"], "qaSha256": audit["qaSha256"], "inputs": audit["inputs"],
            "baselineSha256": sha(BASELINE / "baseline.json"), "packageDirectory": str(package.resolve()),
            "selected": audit["selected"], "counts": counts, "files": rows, "audit": audit}
    save_private(plan_path, plan)
    return plan


def verify_links():
    checked = 0
    folders = [PUBLIC, PUBLIC / "大学物理1和2", PUBLIC / "大学物理A和B", PUBLIC / "共用媒体素材"]
    files = [p for folder in folders for p in folder.glob("*.md")]
    files += [Path(x["publicDirectory"]) / "lesson.md" for x in lessons()]
    for source in files:
        for ref in re.findall(r"\]\(([^)]+)\)", source.read_text(encoding="utf-8")):
            ref = unquote(ref.strip("<>").split("#")[0])
            if not ref or re.match(r"[A-Za-z][A-Za-z0-9+.-]*:", ref):
                continue
            if not (source.parent / ref).exists():
                raise ValueError(f"Local link missing: {source}:{ref}")
            checked += 1
    return checked


def publish_revision(qa_path, execute=False):
    if not execute:
        raise ValueError("Public writes require an explicit publish --execute invocation")
    plan = prepare_package(qa_path)
    base = baseline_data()
    verify_unchanged_others(base)
    # Preflight every exact target before the first public mutation. Resume
    # accepts only the frozen baseline or this exact prepared revision bytes.
    for row in plan["files"]:
        target = Path(row["target"])
        if target.resolve() != (PUBLIC / row["relative"]).resolve():
            raise ValueError("Unexpected publication path")
        if target.exists() and sha(target) not in {row["oldSha256"], row["newSha256"]}:
            raise ValueError(f"Concurrent public edit: {target}")
        if not target.exists() and row["oldSha256"] is not None:
            raise ValueError(f"Baseline public file was removed: {target}")
        if sha(row["source"]) != row["newSha256"]:
            raise ValueError("Prepared source changed")
    receipt_path = REVISION / "motion_revision_publication_receipt.json"
    receipt = {"schema": "physics.motion-revision-publication/v1", "status": "publishing",
               "startedUtc": stamp(), "qaSha256": plan["qaSha256"], "plan": plan, "published": []}
    save_private(receipt_path, receipt)
    for row in plan["files"]:
        target = Path(row["target"])
        if target.exists() and sha(target) == row["newSha256"]:
            receipt["published"].append(row["relative"])
            continue
        # Recheck this target immediately before replacing it.
        if target.exists() and sha(target) != row["oldSha256"]:
            raise ValueError(f"Concurrent edit after preflight: {target}")
        target.parent.mkdir(parents=True, exist_ok=True)
        temporary = target.with_name(target.name + ".codex-motion-updating")
        if temporary.exists() and sha(temporary) != row["newSha256"]:
            raise FileExistsError(f"Unknown incomplete revision copy: {temporary}")
        if not temporary.exists():
            shutil.copy2(row["source"], temporary)
        if sha(temporary) != row["newSha256"]:
            raise ValueError("Temporary revision copy differs")
        os.replace(temporary, target)
        receipt["published"].append(row["relative"])
        save_private(receipt_path, receipt)
    for row in plan["files"]:
        if sha(row["target"]) != row["newSha256"]:
            raise ValueError("Final public checksum mismatch")
    unchanged = verify_unchanged_others(base)
    baseline_data()
    links = verify_links()
    selected = selected_lesson(lessons())
    for name in FILES:
        if sha(Path(selected["publicDirectory"]) / name) != plan["audit"]["artifacts"][name]:
            raise ValueError("Published selected lesson does not match approved QA")
    receipt.update(status="completed", completedUtc=stamp(), unchangedOtherLessonFiles=unchanged,
                   localLinksChecked=links, allPublishedShaVerified=True,
                   publicLessonFilesChangedOnly=["大学物理2:15"], actualPowerPointPlaybackVerified=False)
    save_private(receipt_path, receipt)
    return receipt


def create_targets():
    """The authorized expansion is exactly the 40 old static topics/70 lessons."""
    old = load(BASELINE / "private/completion_inputs.json")["lessons"]
    selected = [x for x in old if x["media"]["media_kind"] == "分步读图"]
    rows = [{"course": x["course"], "lessonNo": x["lessonNo"], "topic_id": x["media"]["topic_id"],
             "directory": x["directory"], "insertBefore": x["oldSlideCount"],
             "placement": "before_original_final_homework"} for x in selected]
    result = {"schema": "physics.motion-targets/v1", "lessons": rows,
              "topics": sorted({x["topic_id"] for x in rows}),
              "unchangedLessons": [{"course": x["course"], "lessonNo": x["lessonNo"],
                                    "topic_id": x["media"]["topic_id"]} for x in old if x not in selected]}
    if len(rows) != 70 or len(result["topics"]) != 40:
        raise ValueError("Frozen baseline does not describe the authorized 70/40 replacement")
    path = REVISION / "motion_targets.json"
    if path.exists() and load(path) != result:
        raise ValueError("An existing target manifest differs; inspect instead of overwriting")
    if not path.exists():
        save_private(path, result)
    print(json.dumps({"targets": len(rows), "topics": len(result["topics"]), "unchanged": 2,
                      "path": str(path.resolve()), "publicWritesPerformed": False}, ensure_ascii=False))
    return result


def snapshot_shared_topics():
    """Freeze reusable shared files before any batch metadata rendering."""
    baseline_data()
    manifest = BASELINE / "shared_topics.json"
    if manifest.exists():
        result = load(manifest)
        for row in result["files"]:
            if sha(row["backup"]) != row["sha256"]:
                raise ValueError("Shared-topic baseline changed")
        return result
    old = {x["topic_id"]: x for x in load(BASELINE / "private/media_generation.json")["topics"]}
    folder = PUBLIC / "共用媒体素材/完整课件视频"
    rows = []
    for key, topic in old.items():
        for source in sorted(folder.glob(key + "*")):
            if not source.is_file():
                continue
            if source.name == key + ".mp4" and sha(source) != topic["video_sha256"]:
                raise ValueError("Shared baseline video changed")
            if source.name == key + ".png" and sha(source) != topic["poster_sha256"]:
                raise ValueError("Shared baseline poster changed")
            target = BASELINE / "all_shared_topics" / source.name
            if target.exists():
                if sha(target) != sha(source):
                    raise ValueError("Partial shared snapshot changed")
                row = {"source":str(source.resolve()),"backup":str(target.resolve()),"sha256":sha(target),"bytes":target.stat().st_size}
            else:
                row = copied_snapshot(source,target)
            row["relative"] = source.relative_to(PUBLIC).as_posix()
            rows.append(row)
    result = {"status":"ready","createdUtc":stamp(),"files":rows,"publicWritesPerformed":False}
    save_private(manifest,result)
    print(json.dumps({"sharedTopicBackups":len(rows),"publicWritesPerformed":False}))
    return result


def batch_targets():
    data = load(REVISION / "motion_targets.json")
    keys = {(x["course"], x["lessonNo"]) for x in data["lessons"]}
    old = load(BASELINE / "private/completion_inputs.json")["lessons"]
    expected = {(x["course"], x["lessonNo"]) for x in old if x["media"]["media_kind"] == "分步读图"}
    topics = {x["media"]["topic_id"] for x in old if (x["course"], x["lessonNo"]) in expected}
    if keys != expected or len(data["lessons"]) != 70 or set(data["topics"]) != topics or len(topics) != 40:
        raise ValueError("Target manifest must contain exactly the authorized 70 old static lessons / 40 topics")
    return data, keys


def verify_batch_unchanged(base, keys):
    checked = 0
    for item in base["lessons"]:
        if (item["course"], item["lessonNo"]) in keys:
            continue
        for name, record in item["files"].items():
            if sha(Path(item["publicDirectory"]) / name) != record["sha256"]:
                raise ValueError(f"Unchanged spring lesson was modified: {item['directory']}/{name}")
            checked += 1
    return checked


MODEL_SOURCE_FILES = (
    "physics_motion_mechanics.mjs", "physics_motion_electromagnetism.mjs",
    "physics_motion_thermal.mjs", "physics_motion_waves_optics.mjs",
    "physics_motion_common.mjs", "render_physics_motion_models.mjs",
    "animate_adiabatic_model.mjs", "run_physics_motion_batch.py",
    "comfy_physics_client.py",
)
MODEL_SOURCE_PREFIX = "共用媒体素材/模型源代码"
MODEL_BUNDLE_FILES = tuple("tools/" + name for name in MODEL_SOURCE_FILES) + (
    "assets/adiabatic-source.svg", "README.md", "source-manifest.json",
)


def source_bundle_folder():
    signature = {name: sha(ROOT / "tools" / name) for name in MODEL_SOURCE_FILES}
    signature["portableConfigurationRevision"] = "1"
    digest = hashlib.sha256(json.dumps(signature, sort_keys=True).encode()).hexdigest()
    return REVISION / "model_source_bundles" / digest[:16]


def source_bundle():
    """Freeze a portable, exact-allowlist source bundle inside this revision only.

    Mathematical modules/common stay byte-identical. Only runtime/input/server
    configuration is transformed in portable runners; canonical files and their
    video QA identities are never rewritten.
    """
    targets, _ = batch_targets()
    folder = source_bundle_folder()
    manifest_path = folder / "source-manifest.json"
    if manifest_path.exists():
        result = load(manifest_path)
        wanted = set(MODEL_BUNDLE_FILES) - {"source-manifest.json"}
        if ({x["file"] for x in result["files"]} != wanted or len(result["files"]) != len(wanted)
                or {x["topic_id"] for x in result["topics"]} != set(targets["topics"])):
            raise ValueError("Frozen model-source manifest exceeds its exact allowlist")
        for item in result["files"]:
            if sha(folder / item["file"]) != item["publishedSha256"]:
                raise ValueError("A frozen model-source bundle file changed")
            if item.get("originalFile") and sha(ROOT / item["originalFile"]) != item["originalSha256"]:
                raise ValueError("Canonical model source changed after bundle freezing")
        return result
    folder.mkdir(parents=True, exist_ok=True)
    old_topics = load(BASELINE / "private/media_generation.json")["topics"]
    context = next(x for x in old_topics if x["topic_id"] == "adiabatic_expansion")
    svg_path, svg_sha = Path(context["source_asset_path"]), context["source_asset_sha256"]
    if sha(svg_path) != svg_sha:
        raise ValueError("The original adiabatic scientific SVG changed")
    topic_sources = []
    for topic in targets["topics"]:
        model = load(REVISION / "frames" / topic / "model.json")
        if sha(model["sourceModule"]) != model["sourceModuleSha256"]:
            raise ValueError(f"Rendered model source changed: {topic}")
        topic_sources.append({"topic_id": topic, "source": "tools/" + Path(model["sourceModule"]).name,
                              "canonicalSourceSha256": model["sourceModuleSha256"]})
    files = []
    for name in MODEL_SOURCE_FILES:
        source = ROOT / "tools" / name
        raw = source.read_bytes()
        text = raw.decode("utf-8")
        transforms = []
        if name in ("render_physics_motion_models.mjs", "animate_adiabatic_model.mjs"):
            # The frozen canonical runtime path is intentionally not repeated in
            # public metadata. Its byte identity is retained by originalSha256.
            text, count = re.subn(r"createRequire\('[A-Za-z]:/Users/[^']+'\)",
                                  "createRequire(import.meta.url)", text)
            if count != 1:
                raise ValueError(f"Unexpected sharp runtime configuration: {name}")
            transforms.append("sharp resolution: installed package relative to the portable source")
        if name == "animate_adiabatic_model.mjs":
            old = ("const inputs=JSON.parse(await fs.readFile('tmp/physics_complete_20261018/media_generation.json','utf8'));\n"
                   "const source=inputs.topics.find(x=>x.topic_id==='adiabatic_expansion');")
            new = ("const source={source_asset_path:path.resolve('assets/adiabatic-source.svg'),"
                   "source_asset_sha256:'" + svg_sha + "'};")
            # Normalize only for exact block recognition; restore original line
            # endings when the configuration rewrite is complete.
            normalized = text.replace("\r\n", "\n")
            if normalized.count(old) != 1:
                raise ValueError("Unexpected adiabatic original-input configuration")
            text = normalized.replace(old, new)
            transforms.append("adiabatic input: bundled original SVG plus fixed original SHA; no private manifest dependency")
        if name in ("run_physics_motion_batch.py", "comfy_physics_client.py"):
            if text.count("import argparse") != 1:
                raise ValueError("Unexpected portable Python imports")
            text = text.replace("import argparse", "import argparse\nimport os", 1)
            if name == "run_physics_motion_batch.py":
                text, count = re.subn(r"SERVER='http://192\.168\.[^']+'",
                                      "SERVER=os.environ.get('COMFYUI_URL','http://127.0.0.1:8188')", text)
            else:
                text, count = re.subn(r'default="http://192\.168\.[^"]+"',
                                      'default=os.environ.get("COMFYUI_URL", "http://127.0.0.1:8188")', text)
            if count != 1:
                raise ValueError("Unexpected Comfy server configuration")
            transforms.append("Comfy server: COMFYUI_URL environment variable with localhost fallback")
        published = text.encode("utf-8") if transforms else raw
        if re.search(rb"[A-Za-z]:[/\\\\]Users[/\\\\]|192\.168\.", published):
            raise ValueError(f"Machine-specific configuration remained in portable source: {name}")
        relative = "tools/" + name
        target = folder / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists() and target.read_bytes() != published:
            raise ValueError("A partial model-source bundle differs; inspect without overwriting")
        if not target.exists():
            target.write_bytes(published)
        files.append({"file": relative, "originalFile": "tools/" + name,
                      "originalSha256": hashlib.sha256(raw).hexdigest(),
                      "publishedSha256": hashlib.sha256(published).hexdigest(),
                      "transformationAllowlist": transforms})
    svg_relative = "assets/adiabatic-source.svg"
    target = folder / svg_relative
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and sha(target) != svg_sha:
        raise ValueError("Partial bundled SVG differs")
    if not target.exists():
        shutil.copy2(svg_path, target)
    files.append({"file": svg_relative, "originalSha256": svg_sha,
                  "publishedSha256": svg_sha, "transformationAllowlist": []})
    readme = """# 物理模型动画源码与再生说明

此包对应40个新公式模型主题；既有6秒弹簧模型不在本源码包中。模型用于课堂说明，不是实验实拍。原题、参考答案与教材内容不由这些脚本改写。

四组模型与公共绘图模块保持原字节；运行器只改包解析、绝热原图输入和服务器配置。source-manifest.json分别记录原源码SHA、交付SHA及配置变换白名单。视频验收记录引用的是原源码SHA，不能把便携副本的SHA混用。

## 环境

需要Node.js、sharp，Python 3、numpy、Pillow，以及能显示Microsoft YaHei的字体环境。依赖须由使用者在本包所在环境配置；本包不会自动安装软件、节点或模型。不同字体或库版本可能造成像素差异，应重新做物理、画面与实际MP4检查。

所有命令以本目录为当前目录。仅渲染帧不访问服务器：

```text
node tools/render_physics_motion_models.mjs --module tools/physics_motion_mechanics.mjs --samples
node tools/render_physics_motion_models.mjs --module tools/physics_motion_mechanics.mjs
```

将模块名依次换成physics_motion_electromagnetism.mjs、physics_motion_thermal.mjs、physics_motion_waves_optics.mjs可生成其余主题。--only后可跟单个topic_id。--samples只做5张小样，不能用于正式编码；完整渲染为192帧、24帧/秒、8秒，输出在本目录下tmp/physics_motion_revision_20261018/frames。

绝热主题单独运行：

```text
node tools/animate_adiabatic_model.mjs
```

它直接读取随包assets/adiabatic-source.svg并核对固定SHA，不读取私人清单。生成的192帧在tmp/physics_motion_revision_20261018/adiabatic_frames，宏观状态在adiabatic_frame_model.json。粒子只是投影示意；不得称为精确微观模拟。绝热原始格式不同于四组通用model.json，不能未经转换直接传给下列通用批处理。

## 编码和验收

run_physics_motion_batch.py及其必要helper保留生成时的安全队列与设备检查。它们不会下载模型或安装节点。需要使用者已获授权的ComfyUI；服务器地址通过COMFYUI_URL配置，默认仅本机。不同硬件应先审核设备白名单，不可为了运行而删除队列保护。只有明确准备提交任务时才运行：

```text
python tools/run_physics_motion_batch.py --only displacement_paths --revision local_rebuild_1
```

批处理按帧顺序上传、用ImageBatch/CreateVideo/SaveVideo编码，再用LoadVideo/GetVideoComponents解码并逐帧比较。绝热主题可按共用媒体目录中的对应API调整192个已上传顺序帧输入，或先编写显式格式适配器；不能仅上传海报冒充动画。

编码完成不等于视觉验收：至少逐张检查实际解码的第0、96、191帧，核对接触、矢量、文字、边界条件和动态状态；同时检查192帧顺序、残差与状态变化。重新生成的媒体需要重新验收，不能沿用本批QA。此包不包含任何自动发布课件的命令，不会改现有MD/PDF/PPT或教师稿。
"""
    readme_path = folder / "README.md"
    if readme_path.exists() and readme_path.read_text(encoding="utf-8") != readme:
        raise ValueError("Partial source-bundle README differs")
    if not readme_path.exists():
        readme_path.write_text(readme, encoding="utf-8")
    files.append({"file": "README.md", "publishedSha256": sha(readme_path),
                  "transformationAllowlist": ["new regeneration documentation"]})
    result = {"schema": "physics.portable-model-source/v1", "status": "frozen",
              "files": files, "topics": topic_sources, "topicCount": len(topic_sources),
              "adiabaticOriginalSvgSha256": svg_sha,
              "privacy": "No private input manifest, user path, server LAN address or credential is included.",
              "sourceIdentity": "Canonical source SHA remains the video-QA authority; published SHA identifies each portable copy."}
    save_private(manifest_path, result)
    return result


def check_motion_batch(qa_path):
    base = baseline_data()
    all_bytes = load(BASELINE / "all_lessons.json")
    if all_bytes.get("status") != "ready" or len(all_bytes["files"]) != 576:
        raise ValueError("All 72 original lesson byte backups are mandatory")
    for row in all_bytes["files"]:
        if sha(row["backup"]) != row["sha256"]:
            raise ValueError("An all-lesson byte backup changed")
    # The model revision still starts from the pre-media scientific originals,
    # not from a mutable first-round output or a previously inserted media page.
    frozen_originals = load(BASELINE / "private/original_snapshot.json")["lessons"]
    if len(frozen_originals) != 72:
        raise ValueError("The immutable scientific-source manifest is incomplete")
    original_by_key = {(x["course"], x["lessonNo"]): x for x in frozen_originals}
    for original in frozen_originals:
        for record in original["files"]:
            if sha(record["backup"]) != record["sha256"]:
                raise ValueError(f"Immutable scientific original changed: {record['backup']}")
    targets, keys = batch_targets()
    data = lessons()
    old = {(x["course"], x["lessonNo"]): x for x in load(BASELINE / "private/completion_inputs.json")["lessons"]}
    for item in data:
        if (item["course"], item["lessonNo"]) not in keys and item != old[(item["course"], item["lessonNo"])]:
            raise ValueError("The two unchanged spring input lessons must remain byte-equivalent JSON objects")
    qa_path = Path(qa_path).resolve()
    qa = load(qa_path)
    if qa.get("status") != "passed":
        raise ValueError("A current passed batch motion_revision_qa.json is required")
    authority = {name: sha(WORK / name) for name in ("completion_inputs.json", "media_generation.json", "media_lesson_content.json")}
    if qa.get("inputs") != authority:
        raise ValueError("Batch QA input SHA values do not match current authority files")
    qr = {(x["course"], x["lessonNo"]): x for x in qa.get("lessons", [])}
    qt = {x["topic_id"]: x for x in qa.get("topics", [])}
    if set(qr) != keys or len(qa["lessons"]) != 70 or set(qt) != set(targets["topics"]) or len(qa["topics"]) != 40:
        raise ValueError("QA coverage must be exactly 70 unique lessons and 40 unique motion topics")
    topics = {x["topic_id"]: x for x in load(WORK / "media_generation.json")["topics"]}
    old_topics = {x["topic_id"]: x for x in load(BASELINE / "private/media_generation.json")["topics"]}
    if set(topics) != set(old_topics) or topics["spring_energy"] != old_topics["spring_energy"]:
        raise ValueError("The existing spring topic must remain unchanged")
    topic_results = []
    for key in targets["topics"]:
        t, q = topics[key], qt[key]
        if q.get("status") != "passed" or q["video_sha256"] != t["video_sha256"]:
            raise ValueError(f"Current motion topic QA mismatch: {key}")
        if sha(t["video_path"]) != t["video_sha256"] or sha(t["poster_path"]) != t["poster_sha256"]:
            raise ValueError(f"Generated motion output changed: {key}")
        if t["video_sha256"] == old_topics[key]["video_sha256"]:
            raise ValueError(f"The old static video was not replaced: {key}")
        if sha(q["evidencePath"]) != q["evidenceSha256"]:
            raise ValueError(f"Motion-topic evidence changed: {key}")
        evidence = load(q["evidencePath"])
        frames = evidence.get("frames", [])
        variation = evidence.get("state_variation", {})
        if (evidence.get("motion_verified") is not True or evidence.get("physical_checks_passed") is not True
                or evidence.get("video_sha256") != t["video_sha256"] or evidence.get("reviewed_frames", 0) < 3
                or len(frames) < 3 or variation.get("max", 0) - variation.get("min", 0) <= 1e-9
                or not variation.get("quantity") or len({x["frame_index"] for x in frames}) < 3
                or len({x["sha256"] for x in frames}) < 3):
            raise ValueError(f"Actual moving frames/physical checks are not established: {key}")
        for frame in frames:
            if sha(frame["path"]) != frame["sha256"]:
                raise ValueError(f"Reviewed actual video frame changed: {key}")
        topic_results.append({"topic_id": key, "videoSha256": t["video_sha256"], "reviewedFrames": len(frames)})
    publisher = imported_publisher()
    teacher_receipts = {(x["course"], x["lessonNo"]): x for x in load(WORK / "script_pdf_receipt.json")["lessons"]}
    rows = []
    for L in data:
        key = L["course"], L["lessonNo"]
        if key not in keys:
            continue
        q, stage, N = qr[key], Path(L["stageDirectory"]), L["oldSlideCount"]
        pages = L["pages"]
        if (L["newSlideCount"] != N + 1 or L["mediaPage"] != N or L["insertBefore"] != N
                or len(pages) != N + 1 or pages[-2]["role"] != "媒体观察" or pages[-2]["oldPage"] is not None
                or pages[-1]["oldPage"] != N or "作业" not in pages[-1]["title"]
                or [p["oldPage"] for p in pages if p["oldPage"]] != list(range(1, N + 1))
                or sum(p["minutes"] for p in pages) != 90 or not model_kind(L["media"]["media_kind"])):
            raise ValueError(f"Motion page is not before the original final homework / 90 minutes: {key}")
        hashes = {name: sha(stage / name) for name in FILES}
        if q.get("status") != "passed" or q.get("mediaPage") != N or q.get("topic_id") != L["media"]["topic_id"] or q.get("artifacts") != hashes:
            raise ValueError(f"Lesson QA does not match current eight artifacts: {key}")
        evidence = {x["kind"]: x for x in q.get("evidence", [])}
        if not {"media_page_visual", "student_pdf", "teacher_pdf", "pptx_full_finalizer"}.issubset(evidence):
            raise ValueError(f"Incomplete lesson visual/finalizer evidence: {key}")
        for record in evidence.values():
            if record.get("status") != "passed" or sha(record["path"]) != record["sha256"]:
                raise ValueError(f"Lesson evidence changed: {key}:{record['kind']}")
        topic = topics[L["media"]["topic_id"]]
        if hashes[MEDIA[0]] != topic["video_sha256"] or hashes[MEDIA[1]] != topic["poster_sha256"]:
            raise ValueError(f"Lesson's attached motion media is stale: {key}")
        _, transcript = parse_transcript((stage / "逐字稿.md").read_text(encoding="utf-8"))
        if len(transcript) != len(pages):
            raise ValueError(f"Transcript count differs: {key}")
        for wanted, actual in zip(pages, transcript):
            if any(wanted[f] != actual[f] for f in ("title", "speech", "cue", "question", "minutes", "role")):
                raise ValueError(f"Transcript differs: {key}:{wanted['page']}")
        source = Path(L["sourceDirectory"])
        immutable = original_by_key[key]
        if (immutable["directory"] != L["directory"] or immutable["oldSlideCount"] != N
                or any((source / record["name"]).resolve() != Path(record["backup"]).resolve()
                       for record in immutable["files"])):
            raise ValueError(f"Source pointer no longer names its immutable scientific originals: {key}")
        for name, checksum in immutable["oldAssets"].items():
            if (sha(Path(L["publicDirectory"]) / "assets" / name) != checksum
                    or sha(stage / "assets" / name) != checksum):
                raise ValueError(f"Original loose scientific figure changed: {key}:{name}")
        old_md, new_md = publisher.markdown_blocks(source / "lesson.md"), publisher.markdown_blocks(stage / "lesson.md")
        if len(old_md) != N or len(new_md) != N + 1:
            raise ValueError(f"Markdown count differs: {key}")
        for p in pages:
            if p["oldPage"] and new_md[p["page"] - 1] != old_md[p["oldPage"] - 1].replace("90分钟 · 24页课堂版", f"90分钟 · {N+1}页课堂版"):
                raise ValueError(f"Original Markdown physics body changed: {key}:{p['oldPage']}")
        ppt = verify_integration(source / "lesson.pptx", stage / "lesson.pptx", N, pages, stage / MEDIA[0])
        if not ppt["passed"] or not ppt["allOriginalAssetsByteIdentical"]:
            raise ValueError(f"Original PPT science content/notes changed: {key}:{ppt['errors']}")
        receipt = load(WORK / "pptx_receipts" / L["directory"] / "completed.json")
        f = load(receipt["finalizerReceipt"])
        if (receipt["finalSha256"] != hashes["lesson.pptx"] or receipt["mediaPage"] != N
                or f["finalSha256"] != hashes["lesson.pptx"] or not receipt["artifactImportNotesVerbatim"]
                or f["packageIntegrity"]["exitCode"] != 0 or f["packageIntegrity"]["findingCount"] != 0
                or f["presentationLayout"]["exitCode"] != 0 or f["presentationLayout"]["findingCount"] != 0
                or not f["fontSelection"]["passed"] or not f["firstPartyImport"]["passed"]
                or f["firstPartyImport"]["sha256"] != hashes["lesson.pptx"]
                or not f["nativeTableArithmetic"]["passed"] or not f["nativeChartTitles"]["passed"]
                or not f["nativeChartValidation"]["passed"]):
            raise ValueError(f"Full PPT finalizer is absent/stale: {key}")
        comp = load(receipt["neighborComparison"])
        if not comp["passed"] or len(comp["checks"]) != 3:
            raise ValueError(f"Missing current media/adjacent-page render comparison: {key}")
        for image in receipt["rendered"]:
            if sha(image["path"]) != image["sha256"]:
                raise ValueError(f"Current PPT render changed: {key}")
        pdf = PdfReader(stage / "lesson.pdf")
        if len(pdf.pages) != N + 1 or any(tuple(p.mediabox) != (0, 0, 960, 540) for p in pdf.pages):
            raise ValueError(f"PDF page count/size differs: {key}")
        if not any(a.get_object().get("/A", {}).get("/URI") == MEDIA[0] for a in pdf.pages[N-1].get("/Annots", [])):
            raise ValueError(f"Repositioned PDF motion page lacks local link: {key}")
        teacher = teacher_receipts[key]
        if (teacher["sha256"] != hashes["逐字稿.pdf"] or teacher["minutes"] != 90
                or teacher["slideNotes"] != N + 1
                or teacher["scriptPages"] != len(PdfReader(stage / "逐字稿.pdf").pages)):
            raise ValueError(f"Teacher PDF generation receipt is stale: {key}")
        rows.append({"course": key[0], "lessonNo": key[1], "topic_id": L["media"]["topic_id"],
                     "mediaPage": N, "artifacts": hashes})
    untouched = verify_batch_unchanged(base, keys)
    return {"schema": "physics.motion-batch-audit/v1", "status": "passed", "passed": True,
            "checkedUtc": stamp(), "lessonCount": len(rows), "topicCount": len(topic_results),
            "qaPath": str(qa_path), "qaSha256": sha(qa_path), "inputs": authority,
            "targetsSha256": sha(REVISION / "motion_targets.json"), "lessons": rows, "topics": topic_results,
            "unchangedSpringLessonFilesChecked": untouched, "nativePowerPointPlaybackVerified": False}


@private_preparation
def prepare_motion_batch(qa_path):
    audit = check_motion_batch(qa_path)
    base = baseline_data()
    targets, keys = batch_targets()
    data = lessons()
    directory = REVISION / "prepared_batch" / audit["qaSha256"][:16]
    package = directory / "public"
    plan_path = directory / "plan.json"
    if plan_path.exists():
        plan = load(plan_path)
        for row in plan["files"]:
            if sha(row["source"]) != row["newSha256"]:
                raise ValueError("Prepared batch bytes changed")
        return plan
    package.mkdir(parents=True, exist_ok=True)
    expected = {}
    for row in base["lessons"]:
        for name, record in row["files"].items():
            expected[(Path(row["directory"]) / name).as_posix()] = record["sha256"]
    metadata_root = (BASELINE / "public_metadata").resolve()
    for record in base["snapshots"]:
        path = Path(record["backup"]).resolve()
        if path.is_relative_to(metadata_root):
            relative = path.relative_to(metadata_root)
            target = package / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(path, target)
            expected[relative.as_posix()] = record["sha256"]
    # Shared files (including the two unchanged spring uses) have a separate
    # immutable byte baseline, never derived from post-revision public bytes.
    shared = PUBLIC / "共用媒体素材/完整课件视频"
    for record in load(BASELINE/"shared_topics.json")["files"]:
        if sha(record["backup"]) != record["sha256"]:raise ValueError("Shared baseline changed")
        expected[record["relative"]]=record["sha256"]
    report = load(BASELINE / "public_metadata/完整课件清单.json")
    by_key = {(x["course"], x["lessonNo"]): x for x in report["lessons"]}
    for L in data:
        key = L["course"], L["lessonNo"]
        if key not in keys:
            continue
        stage = Path(L["stageDirectory"])
        by_key[key].update(mediaPage=L["mediaPage"], media_kind=L["media"]["media_kind"],
                           sha256={name: sha(stage/name) for name in CORE}, video_sha256=sha(stage/MEDIA[0]),
                           poster_sha256=sha(stage/MEDIA[1]),
                           pptxFinalizerReceipt=str((WORK/"pptx_receipts"/L["directory"]/"finalizer.json").resolve()))
        for name in FILES:
            target = package / L["directory"] / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(stage/name, target)
    # The renderer validates all 72 index links. Populate the two unchanged
    # spring lessons from immutable private backups so it can validate the NEW
    # private index without falling back to public files or touching public dirs.
    unchanged_backups = {(x["course"], x["lessonNo"], x["name"]): x
                         for x in load(BASELINE / "all_lessons.json")["files"]}
    for L in data:
        if (L["course"], L["lessonNo"]) in keys:
            continue
        for name in FILES:
            record = unchanged_backups[(L["course"], L["lessonNo"], name)]
            target = package / L["directory"] / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(record["backup"], target)
    topics = {x["topic_id"]: x for x in load(WORK/"media_generation.json")["topics"]}
    counts, kinds = media_counts(data, topics)
    report.update(stepReadingLessons=counts["step_reading_lessons"], formulaModelLessons=counts["formula_model_lessons"],
                  stepReadingTopics=counts["step_reading_topics"], formulaModelTopics=counts["formula_model_topics"],
                  motionRevision={"status":"passed", "lessons":70,"topics":40,"qaSha256":audit["qaSha256"],"qaPath":audit["qaPath"]})
    renderer = imported_publisher()
    renderer.PUBLIC = package
    renderer.write_public_text = lambda target, text: package_text(package, Path(target).relative_to(package), text)
    renderer.write_public_json = lambda target, value: package_json(package, Path(target).relative_to(package), value)
    def private_copy(source, target):
        dest = package/Path(target).relative_to(package)
        dest.resolve().relative_to(package.resolve())
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(source,dest)
    renderer.atomic_copy = private_copy
    # All renderer paths, including its resources.mkdir and final relative-link
    # checks, now refer to the private package. PUBLIC is used only by this
    # module's read-only baseline checks until explicit publish --execute.
    if not shared.is_dir(): raise ValueError("Original public shared directory disappeared")
    renderer.publish_indices(report, data)
    bundle = source_bundle()
    source_files = MODEL_BUNDLE_FILES
    for relative in source_files:
        source = source_bundle_folder() / relative
        target = package / MODEL_SOURCE_PREFIX / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
    media_readme = package / "共用媒体素材/README.md"
    with media_readme.open("a", encoding="utf-8") as stream:
        stream.write("\n[模型源码与再生说明](模型源代码/README.md) · [源码配置变换和SHA清单](模型源代码/source-manifest.json)\n")
    package_json(package,"完整课件清单.json",report)
    media_json=load(package/"共用媒体素材/四门课视频插入清单.json")
    media_json["counts"]=counts
    media_json["media_nature"]="全部为公式/数据约束的物理模型动画，均非实验实拍。"
    for row in media_json["topics"]:row["kind"]="公式驱动模型" if kinds[row["topic_id"]] else "分步读图"
    package_json(package,"共用媒体素材/四门课视频插入清单.json",media_json)
    for relative in ["全部课件索引.md","完整课件检查报告.md","共用媒体素材/README.md"]:
        path=package/relative
        text=path.read_text(encoding="utf-8")
        text=text.replace("70课使用分步读图（静态示意图的观察顺序，不是实验录像），2课使用弹簧振子的公式驱动模型。无AI伪实验。",
                          f'{counts["formula_model_lessons"]}课使用公式或数据约束的物理模型动画，均非实验实拍。')
        text=text.replace("40个主题的12秒分步读图短片用于引导观察几何和已知条件；1个6秒弹簧振子模型跨两课复用。分步读图不是物理运动仿真，更不是实验实拍。",
                          f'{counts["formula_model_topics"]}个物理模型动画主题对应72课，40个新增主题为8秒，既有弹簧模型为6秒。所有动画均非实验实拍。')
        text=text.replace("40个分步读图主题为12秒、960×540的本地短片：局部或完整图景按课堂观察顺序呈现，不是物体运动仿真，也不是实验实拍。",
                          "40个新增主题为8秒的物理模型动画，表达模型约束下的连续状态变化，不是实验实拍。")
        for row in media_json["topics"]:
            # The old renderer labels every non-spring topic as static; replace
            # complete table rows using the derived current model kind.
            pattern=r'^\| '+re.escape(row["theme"])+r' \|.*$'
            replacement=f'| {row["theme"]} | {row["kind"]} · {row["seconds"]}秒 | [播放]({row["video"]}) |'
            text=re.sub(pattern,lambda m:replacement,text,flags=re.M)
        package_text(package,relative,text)
    rows=[]
    allowed_lesson_files = {(Path(L["directory"]) / name).as_posix()
                            for L in data if (L["course"], L["lessonNo"]) in keys for name in FILES}
    allowed_shared_files = {f"共用媒体素材/完整课件视频/{topic}{suffix}"
                            for topic in targets["topics"]
                            for suffix in (".mp4", ".png", "_API.json", "_参考输入.png")}
    allowed_source_files = {f"{MODEL_SOURCE_PREFIX}/{name}" for name in source_files}
    metadata_parents = {".", "大学物理1和2", "大学物理A和B", "共用媒体素材"}
    allowed_metadata_files = {relative for relative in expected
                              if Path(relative).suffix in (".md", ".json")
                              and Path(relative).parent.as_posix() in metadata_parents}
    for source in sorted(package.rglob("*")):
        if not source.is_file():continue
        relative=source.relative_to(package).as_posix(); checksum=sha(source)
        if relative not in expected and (PUBLIC/relative).exists():
            # Only deterministic shared topic files from the frozen generation
            # set may be introduced to the plan beyond metadata/lesson targets.
            raise ValueError(f"Unbaselined existing publication target: {relative}")
        if checksum!=expected.get(relative):
            is_metadata = relative in allowed_metadata_files
            if (relative not in allowed_lesson_files and relative not in allowed_shared_files
                    and relative not in allowed_source_files and not is_metadata):
                raise ValueError(f"Prepared change exceeds the authorized lesson/topic/metadata scope: {relative}")
            rows.append({"relative":relative,"source":str(source.resolve()),
                "target":str((PUBLIC/relative).resolve()),"oldSha256":expected.get(relative),"newSha256":checksum,"bytes":source.stat().st_size})
    plan={"schema":"physics.motion-batch-publication-plan/v1","status":"prepared","createdUtc":stamp(),
          "qaPath":audit["qaPath"],"qaSha256":audit["qaSha256"],"inputs":audit["inputs"],"audit":audit,
          "targetsSha256":audit["targetsSha256"],"counts":counts,"packageDirectory":str(package.resolve()),"files":rows}
    save_private(plan_path,plan)
    return plan


def publish_motion_batch(qa_path,execute=False):
    if not execute:raise ValueError("Public writes require publish --execute")
    plan=prepare_motion_batch(qa_path); base=baseline_data(); _,keys=batch_targets()
    verify_batch_unchanged(base,keys)
    for row in plan["files"]:
        target=Path(row["target"])
        if target.resolve()!=(PUBLIC/row["relative"]).resolve():raise ValueError("Unexpected target path")
        if target.exists() and sha(target) not in {row["oldSha256"],row["newSha256"]}:raise ValueError(f"Concurrent public edit: {target}")
        if not target.exists() and row["oldSha256"] is not None:raise ValueError(f"Public baseline target removed: {target}")
        if sha(row["source"])!=row["newSha256"]:raise ValueError("Prepared batch source changed")
    receipt={"schema":"physics.motion-batch-publication/v1","status":"publishing","startedUtc":stamp(),"plan":plan,"published":[]}
    receipt_path=REVISION/"motion_revision_publication_receipt.json";save_private(receipt_path,receipt)
    for row in plan["files"]:
        target=Path(row["target"])
        if target.exists() and sha(target)==row["newSha256"]:receipt["published"].append(row["relative"]);continue
        if target.exists() and sha(target)!=row["oldSha256"]:raise ValueError(f"Concurrent edit before replacement: {target}")
        target.parent.mkdir(parents=True,exist_ok=True); temporary=target.with_name(target.name+".codex-motion-updating")
        if temporary.exists() and sha(temporary)!=row["newSha256"]:raise FileExistsError("Unknown interrupted copy")
        if not temporary.exists():shutil.copy2(row["source"],temporary)
        if sha(temporary)!=row["newSha256"]:raise ValueError("Temporary copy differs")
        os.replace(temporary,target);receipt["published"].append(row["relative"]);save_private(receipt_path,receipt)
    for row in plan["files"]:
        if sha(row["target"])!=row["newSha256"]:raise ValueError("Final batch public SHA mismatch")
    for L in plan["audit"]["lessons"]:
        target=next(Path(x["publicDirectory"]) for x in lessons() if (x["course"],x["lessonNo"])==(L["course"],L["lessonNo"]))
        for name,h in L["artifacts"].items():
            if sha(target/name)!=h:raise ValueError("Published selected artifact differs from QA")
    untouched=verify_batch_unchanged(base,keys);baseline_data();links=verify_links()
    receipt.update(status="completed",completedUtc=stamp(),selectedLessons=70,selectedTopics=40,
                   unchangedSpringFilesChecked=untouched,localLinksChecked=links,allPublishedShaVerified=True,
                   nativePowerPointPlaybackVerified=False)
    save_private(receipt_path,receipt);return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=["baseline", "baseline-all", "baseline-shared", "targets", "source-bundle", "audit", "prepare", "publish"])
    parser.add_argument("--qa", default=str(REVISION / "motion_revision_qa.json"))
    parser.add_argument("--execute", action="store_true", help="Explicitly authorize the publish phase's public writes")
    args = parser.parse_args()
    if args.phase == "baseline":
        baseline()
    elif args.phase == "baseline-all":
        expand_baseline_all()
    elif args.phase == "targets":
        create_targets()
    elif args.phase == "baseline-shared":
        snapshot_shared_topics()
    elif args.phase == "source-bundle":
        result = source_bundle()
        print(json.dumps({"sourceBundle": "frozen_private", "files": len(result["files"]) + 1,
                          "topics": result["topicCount"], "publicWritesPerformed": False}, ensure_ascii=False))
    elif args.phase == "audit":
        result = check_motion_batch(args.qa)
        save_private(REVISION / "motion_revision_audit.json", result)
        print(json.dumps(result, ensure_ascii=False))
    elif args.phase == "prepare":
        result = prepare_motion_batch(args.qa)
        print(json.dumps({"status": result["status"], "files": len(result["files"]),
                          "packageDirectory": result["packageDirectory"], "counts": result["counts"], "publicWritesPerformed": False}, ensure_ascii=False))
    else:
        result = publish_motion_batch(args.qa, execute=args.execute)
        print(json.dumps({"status": result["status"], "publishedFiles": len(result["published"]),
                          "unchangedSpringFilesChecked": result["unchangedSpringFilesChecked"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()

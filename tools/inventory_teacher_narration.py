"""Read-only lesson/script inventory; write resumable narration manifest privately.

No public course files are changed; no network or TTS calls are made.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re


DEFAULT_PUBLIC_ROOT = Path(
    "D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/"
    "01_大学物理/05_个人维护课件/new"
)
COURSES = [
    ("大学物理1", "大学物理1和2", 16),
    ("大学物理2", "大学物理1和2", 16),
    ("大学物理A", "大学物理A和B", 20),
    ("大学物理B", "大学物理A和B", 20),
]


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def char_count(value: str) -> int:
    """Unicode code points excluding all whitespace; punctuation counts."""
    return len(re.sub(r"\s", "", value))


def split_candidate(value: str, target: int = 180, maximum: int = 240) -> list[str]:
    """Propose complete-sentence chunks, never combining slide boundaries.

    These are candidates, not finalized spoken text: formulas/pronunciation still
    require review. Long sentences can break at semicolons/commas, then hard cap.
    """
    sentences = [s.strip() for s in re.findall(r".*?(?:[。！？!?]+[”’\"']*|$)", value, re.S) if s.strip()]
    atoms: list[str] = []
    for sentence in sentences:
        if char_count(sentence) <= maximum:
            atoms.append(sentence)
            continue
        clauses = [s.strip() for s in re.findall(r".*?(?:[；;，,]+|$)", sentence, re.S) if s.strip()]
        for clause in clauses:
            while char_count(clause) > maximum:
                atoms.append(clause[:maximum])
                clause = clause[maximum:]
            if clause:
                atoms.append(clause)
    output: list[str] = []
    current = ""
    for atom in atoms:
        join = current + ("\n\n" if current else "") + atom
        if current and char_count(join) > maximum:
            output.append(current)
            current = atom
        else:
            current = join
        if char_count(current) >= target:
            output.append(current)
            current = ""
    if current:
        output.append(current)
    return output


def scan_lesson(course: str, directory: Path, sequence: int, global_index: int, public_root: Path) -> dict:
    lesson_path = directory / "lesson.md"
    script_path = directory / "逐字稿.md"
    lesson_bytes, script_bytes = lesson_path.read_bytes(), script_path.read_bytes()
    lesson_text, script_text = lesson_bytes.decode("utf-8-sig"), script_bytes.decode("utf-8-sig")
    title_match = re.search(r'^title:\s*"(.*)"\s*$', lesson_text, re.M)
    slide_markers = [int(x) for x in re.findall(r"<!--\s*slide:\s*(\d+)\s*;", lesson_text)]
    declared_match = re.search(r"^slide_count:\s*(\d+)", lesson_text, re.M)
    declared_count = int(declared_match[1]) if declared_match else None
    header_re = re.compile(r"^##\s+课件第\s*(\d+)\s*页\s*(.*?)\s*$", re.M)
    headings = list(header_re.finditer(script_text))
    pages: list[dict] = []
    warnings: list[str] = []
    for index, match in enumerate(headings):
        body = script_text[match.end(): headings[index + 1].start() if index + 1 < len(headings) else len(script_text)]
        speech_match = re.search(r"^###\s+讲述\s*\n(.*?)(?=^###\s+|\Z)", body, re.M | re.S)
        if not speech_match:
            warnings.append(f"Page {match[1]} has no 讲述 section")
        narration = speech_match[1].strip() if speech_match else ""
        if re.search(r"<!--|^###|史实资料|不朗读", narration, re.M):
            warnings.append(f"Page {match[1]} narration needs editorial inspection")
        role_match = re.search(r"<!--\s*page-role:\s*(.*?)\s*-->", body)
        time_match = re.search(r"^(\d{2}:\d{2})-(\d{2}:\d{2})\s*/\s*([\d.]+)分钟", body, re.M)
        candidates = split_candidate(narration)
        page_id = f"{course}-{sequence:02d}-p{int(match[1]):02d}"
        pages.append({
            "page_id": page_id,
            "page_number": int(match[1]),
            "title": match[2].strip(),
            "role": role_match[1].strip() if role_match else None,
            "classroom_timing": {
                "start": time_match[1], "end": time_match[2], "minutes": float(time_match[3])
            } if time_match else None,
            "narration_text": narration,
            "narration_sha256": sha256_bytes(narration.encode("utf-8")),
            "narration_characters_excluding_whitespace": char_count(narration),
            "narration_han_characters": len(re.findall(r"[\u3400-\u4dbf\u4e00-\u9fff]", narration)),
            "tts_status": "not_submitted",
            "spoken_text_normalization_status": "needs_review",
            "candidate_segments": [
                {
                    "segment_id": f"{page_id}-s{i + 1:02d}",
                    "raw_text": chunk,
                    "raw_text_sha256": sha256_bytes(chunk.encode("utf-8")),
                    "characters_excluding_whitespace": char_count(chunk),
                    "tts_status": "not_submitted",
                    "note": "Candidate only; keep a new final spoken-text hash after formula/pronunciation review.",
                }
                for i, chunk in enumerate(candidates)
            ],
        })
    actual_script_pages = [p["page_number"] for p in pages]
    expected = list(range(1, len(slide_markers) + 1))
    if slide_markers != expected:
        warnings.append("lesson.md slide marker sequence is not contiguous from 1")
    if actual_script_pages != slide_markers:
        warnings.append("逐字稿.md page sequence does not match lesson.md")
    if declared_count != len(slide_markers):
        warnings.append("Declared slide_count does not match actual slide markers")
    return {
        "lesson_id": f"{course}-{sequence:02d}",
        "global_order": global_index,
        "course": course,
        "lesson_order": sequence,
        "title": title_match[1] if title_match else directory.name.split("_", 1)[-1],
        "directory": directory.as_posix(),
        "relative_directory": directory.relative_to(public_root).as_posix(),
        "source_paths": {
            "lesson_markdown": lesson_path.as_posix(), "script_markdown": script_path.as_posix(),
            "pdf": (directory / "lesson.pdf").as_posix(), "powerpoint": (directory / "lesson.pptx").as_posix(),
        },
        "source_sha256": {"lesson_markdown": sha256_bytes(lesson_bytes), "script_markdown": sha256_bytes(script_bytes)},
        "declared_slide_count": declared_count,
        "actual_markdown_slide_count": len(slide_markers),
        "script_page_count": len(pages),
        "narration_characters_excluding_whitespace": sum(p["narration_characters_excluding_whitespace"] for p in pages),
        "narration_han_characters": sum(p["narration_han_characters"] for p in pages),
        "candidate_segment_count": sum(len(p["candidate_segments"]) for p in pages),
        "warnings": warnings,
        "pages": pages,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=DEFAULT_PUBLIC_ROOT)
    parser.add_argument("--output", type=Path, default=Path("tmp/physics_teacher_voice_20261023/course_inventory.json"))
    arguments = parser.parse_args()
    root = arguments.root.absolute()
    lessons = []
    errors = []
    for course, group, expected_lessons in COURSES:
        dirs = sorted(
            [p for p in (root / group / course).iterdir() if p.is_dir() and re.match(r"^\d+_", p.name)],
            key=lambda p: int(p.name.split("_", 1)[0]),
        )
        if len(dirs) != expected_lessons:
            errors.append(f"{course}: expected {expected_lessons} lessons, found {len(dirs)}")
        for sequence, directory in enumerate(dirs, 1):
            if int(directory.name.split("_", 1)[0]) != sequence:
                errors.append(f"{course}: noncontiguous lesson directory {directory.name}")
            lessons.append(scan_lesson(course, directory, sequence, len(lessons) + 1, root))
    courses = []
    for course, group, expected in COURSES:
        group_lessons = [x for x in lessons if x["course"] == course]
        courses.append({
            "course": course, "group_directory": group, "lesson_count": len(group_lessons),
            "page_count": sum(x["actual_markdown_slide_count"] for x in group_lessons),
            "narration_characters_excluding_whitespace": sum(x["narration_characters_excluding_whitespace"] for x in group_lessons),
            "narration_han_characters": sum(x["narration_han_characters"] for x in group_lessons),
            "candidate_segment_count": sum(x["candidate_segment_count"] for x in group_lessons),
        })
    warnings = [f'{x["lesson_id"]}: {w}' for x in lessons for w in x["warnings"]]
    all_pages = [p for x in lessons for p in x["pages"]]
    all_chunks = [s for p in all_pages for s in p["candidate_segments"]]
    inventory = {
        "schema_version": 1,
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "public_root": root.as_posix(),
        "scope": "大学物理1/2/A/B existing public lesson.md and 逐字稿.md only",
        "read_only_source_operation": True,
        "remote_tts_calls": 0,
        "spoken_source_selection": "Only the ### 讲述 section in each ## 课件第NN页 section; never 教师操作, 课件题目, timing, history sources, or notes.",
        "character_count_definition": "Unicode code points excluding all whitespace; includes punctuation, Latin letters, symbols and digits. Han-only count is separately included.",
        "page_count_definition": "Actual <!-- slide: N; ... --> marker sequence, crosschecked against actual narration-page sequence and declared frontmatter; binary PDF/PPTX page count not opened in this inventory.",
        "production_plan": {
            "course_order": [c[0] for c in COURSES],
            "boundaries": "Course -> numeric lesson order -> original slide order -> complete-sentence candidate chunks; never merge question and answer pages.",
            "target_chunk_characters": 180,
            "maximum_candidate_chunk_characters": 240,
            "chunk_duration_estimate": "Approximately 20–45 seconds; measure actual synthesized output rather than assume fixed duration.",
            "normalization": "Before submission, convert formulas, Greek letters, subscripts, units and vector notation into clear spoken Chinese; retain raw text and separate finalized spoken-text hashes.",
            "resume_key": "Voice profile hash + finalized spoken-text hash + language + generation settings; persist remote event ID before waiting, and do not duplicate timed-out submissions.",
            "classroom_timing_policy": "90-minute schedule contains blackboard work and student activities; do not fill every minute with continuous voice-over or read 教师操作.",
            "review_policy": "First finish and review one complete lesson; only reuse approved voice settings. Structural output validation does not replace hearing/ASR review.",
        },
        "summary": {
            "course_count": len(courses), "lesson_count": len(lessons), "page_count": len(all_pages),
            "narration_characters_excluding_whitespace": sum(p["narration_characters_excluding_whitespace"] for p in all_pages),
            "narration_han_characters": sum(p["narration_han_characters"] for p in all_pages),
            "candidate_segment_count": len(all_chunks),
            "maximum_page_narration_characters": max(p["narration_characters_excluding_whitespace"] for p in all_pages),
            "maximum_candidate_segment_characters": max(s["characters_excluding_whitespace"] for s in all_chunks),
            "page_roles": dict(Counter(p["role"] for p in all_pages)),
            "empty_narration_pages": sum(not p["narration_text"] for p in all_pages),
            "errors": errors,
            "warnings": warnings,
        },
        "courses": courses,
        "lessons": lessons,
    }
    arguments.output.parent.mkdir(parents=True, exist_ok=True)
    # Source files are never written; output is an explicitly private manifest.
    arguments.output.write_text(json.dumps(inventory, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": arguments.output.absolute().as_posix(), "summary": inventory["summary"], "courses": courses}, ensure_ascii=False, indent=2))
    if errors or warnings:
        raise SystemExit(2)


if __name__ == "__main__":
    main()

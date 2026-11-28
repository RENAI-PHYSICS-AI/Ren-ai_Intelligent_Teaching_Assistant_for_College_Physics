"""Published lesson catalog for videos and their matching PDF courseware."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path, PurePosixPath

from config import APP_DIR, PROJECT_ROOT

COURSES = {"dawu1": "大学物理1", "dawu2": "大学物理2", "dawua": "大学物理A", "dawub": "大学物理B"}
LONG_VIDEO_SUFFIX = "-90min"
_ID = re.compile(r"[a-z0-9][a-z0-9_-]{0,63}\Z")


def _app_path(value: str) -> Path:
    path = Path(value).expanduser()
    return (path if path.is_absolute() else APP_DIR / path).resolve()


def video_root() -> Path:
    configured = os.getenv("PHYSICS_COURSE_VIDEO_DIR", "").strip()
    return _app_path(configured) if configured else (PROJECT_ROOT / "教学素材" / "视频课程").resolve()


def _validate_video(course_id: str, video: dict) -> None:
    relative = video.get("path", "")
    if not isinstance(relative, str) or "\\" in relative or ":" in relative:
        raise ValueError("Invalid media path")
    path = PurePosixPath(relative)
    if path.is_absolute() or ".." in path.parts or path.suffix != ".mp4" or len(path.parts) < 2 or path.parts[0] != course_id:
        raise ValueError("Invalid media path")
    duration = video.get("duration_seconds")
    if isinstance(duration, bool) or not isinstance(duration, (int, float)) or not 0 < duration < 86400:
        raise ValueError("Invalid video duration")


def load_catalog() -> dict:
    configured = os.getenv("PHYSICS_COURSE_VIDEO_CATALOG", "").strip()
    file = _app_path(configured) if configured else APP_DIR / "course_videos.json"
    if file.stat().st_size > 1024 * 1024:
        raise ValueError("Course video catalog is too large")
    catalog = json.loads(file.read_text(encoding="utf-8"))
    if not isinstance(catalog, dict) or catalog.get("schema_version") != 1 or not isinstance(catalog.get("courses"), list):
        raise ValueError("Invalid course video catalog")
    seen = set()
    for course in catalog["courses"]:
        if not isinstance(course, dict):
            raise ValueError("Invalid course entry")
        course_id = course.get("id")
        if course_id not in COURSES or course_id in seen or course.get("title") != COURSES[course_id]:
            raise ValueError("Invalid or duplicate course")
        seen.add(course_id)
        if not isinstance(course.get("lessons"), list):
            raise ValueError("Invalid lesson list")
        lesson_ids = set()
        long_video_ids = set()
        for lesson in course["lessons"]:
            if not isinstance(lesson, dict):
                raise ValueError("Invalid lesson entry")
            lesson_id = lesson.get("id", "")
            if not isinstance(lesson_id, str) or not _ID.fullmatch(lesson_id) or lesson_id in lesson_ids:
                raise ValueError("Invalid or duplicate lesson")
            lesson_ids.add(lesson_id)
            _validate_video(course_id, lesson)
            if not isinstance(lesson.get("title"), str) or not lesson["title"].strip():
                raise ValueError("Missing lesson title")
            if "long_video" in lesson:
                expanded = lesson["long_video"]
                expanded_id = lesson_id + LONG_VIDEO_SUFFIX
                if not isinstance(expanded, dict) or not _ID.fullmatch(expanded_id):
                    raise ValueError("Invalid 90-minute video entry")
                _validate_video(course_id, expanded)
                if PurePosixPath(expanded["path"]) == PurePosixPath(lesson["path"]) or expanded["duration_seconds"] != 5400:
                    raise ValueError("Invalid 90-minute video entry")
                long_video_ids.add(expanded_id)
        if lesson_ids & long_video_ids:
            raise ValueError("90-minute video identifier conflicts with a lesson")
    if seen != set(COURSES):
        raise ValueError("Expected all four courses")
    return catalog


def _resolve_lesson_file(course_id: str, lesson_id: str, suffix: str) -> Path:
    """Resolve a catalog lesson's media within the configured root."""
    if course_id not in COURSES or not _ID.fullmatch(lesson_id):
        raise FileNotFoundError("Unknown course lesson")
    for course in load_catalog()["courses"]:
        if course["id"] == course_id:
            for lesson in course["lessons"]:
                media = lesson
                if lesson["id"] != lesson_id:
                    expanded = lesson.get("long_video")
                    if expanded is None or lesson_id != lesson["id"] + LONG_VIDEO_SUFFIX:
                        continue
                    if suffix == ".mp4":
                        media = expanded
                root = video_root()
                relative = PurePosixPath(media["path"]).with_suffix(suffix)
                file = (root / relative).resolve()
                if not file.is_relative_to(root) or not file.is_file() or (
                    suffix == ".pdf" and file.suffix.lower() != ".pdf"
                ):
                    raise FileNotFoundError("Course lesson file is unavailable")
                return file
    raise FileNotFoundError("Unknown course lesson")


def resolve_video_path(course_id: str, lesson_id: str) -> Path:
    return _resolve_lesson_file(course_id, lesson_id, ".mp4")


def resolve_courseware_path(course_id: str, lesson_id: str) -> Path:
    return _resolve_lesson_file(course_id, lesson_id, ".pdf")

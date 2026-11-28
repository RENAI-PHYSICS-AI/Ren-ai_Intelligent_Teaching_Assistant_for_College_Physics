from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def _load_rag(workspace: Path):
    app_dir = workspace / "agnet"
    sys.path.insert(0, str(app_dir))
    from rag import KnowledgeBase  # type: ignore

    return KnowledgeBase


def _excerpt(text: str, limit: int = 180) -> str:
    compact = " ".join(str(text or "").split())
    return compact if len(compact) <= limit else compact[: limit - 1] + "…"


def build_map(workspace: Path, course_files: list[Path]) -> dict:
    knowledge_base_cls = _load_rag(workspace)
    index_path = workspace / "agnet" / "knowledge_base" / "chunks.jsonl"
    kb = knowledge_base_cls(index_path)
    output: dict[str, object] = {
        "knowledge_base": str(index_path),
        "policy": "祝之光教材优先，仁爱学院与湖南大学课程资料补充，实验专题用于课堂情境",
        "courses": [],
    }

    courses: list[dict] = []
    for course_file in course_files:
        payload = json.loads(course_file.read_text(encoding="utf-8"))
        course_row = {"course": payload["course"], "lessons": []}
        for lesson in payload["lessons"]:
            query_parts = [
                str(lesson.get("title", "")),
                str(lesson.get("chapter", "")),
                " ".join(str(item) for item in lesson.get("objectives", [])),
            ]
            results = kb.search(" ".join(query_parts), top_k=8)
            seen: set[tuple[str, str]] = set()
            sources = []
            for chunk, score in results:
                key = (chunk.source, chunk.locator)
                if key in seen:
                    continue
                seen.add(key)
                sources.append(
                    {
                        "source": chunk.source,
                        "source_type": chunk.source_type,
                        "chapter": chunk.chapter,
                        "relative_path": chunk.relative_path,
                        "locator": chunk.locator,
                        "score": round(float(score), 4),
                        "excerpt": _excerpt(chunk.text),
                    }
                )
                if len(sources) == 5:
                    break
            course_row["lessons"].append(
                {
                    "no": lesson["no"],
                    "week": lesson.get("week", ""),
                    "title": lesson.get("title", ""),
                    "chapter": lesson.get("chapter", ""),
                    "sources": sources,
                }
            )
        courses.append(course_row)
    output["courses"] = courses
    return output


def main() -> int:
    parser = argparse.ArgumentParser(description="Build a per-lesson source map from the local physics KB.")
    parser.add_argument("--workspace", type=Path, default=Path.cwd())
    parser.add_argument("--course", action="append", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    workspace = args.workspace.resolve()
    course_files = [path.resolve() for path in args.course]
    result = build_map(workspace, course_files)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    lesson_count = sum(len(row["lessons"]) for row in result["courses"])
    print(f"wrote {lesson_count} lesson source mappings to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Compare rendered classroom pages after a typography-only revision."""
import argparse
import hashlib
import json
import re
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("old", type=Path)
    parser.add_argument("new", type=Path)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("--homework-only", action="store_true", help="Require changes only on page 24 of every lesson")
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text(encoding="utf-8-sig"))
    expected = set()
    if args.homework_only:
        expected = {(a["course"], a["lessonNo"], 24) for a in manifest["artifacts"]}
    else:
        for name in ("course1_expanded.json", "course2_expanded.json"):
            course = json.loads((Path("tmp/lesson_data") / name).read_text(encoding="utf-8-sig"))
            for lesson in course["lessons"]:
                for page, slide in enumerate(lesson["slides"], 1):
                    prose = " ".join([slide["title"], *slide["bullets"], slide.get("answer", "")])
                    if "_" in prose:
                        expected.add((course["course"], lesson["no"], page))
    changed, identical, missing, unexpected = [], 0, [], []
    for artifact in manifest["artifacts"]:
        for page in range(1, 25):
            relative = Path(artifact["directory"]) / f"p{page:02d}.png"
            old, new = args.old / relative, args.new / relative
            key = (artifact["course"], artifact["lessonNo"], page)
            if not old.exists() or not new.exists():
                missing.append(str(relative))
            elif hashlib.sha256(old.read_bytes()).digest() == hashlib.sha256(new.read_bytes()).digest():
                identical += 1
            else:
                changed.append(key)
                if key not in expected:
                    unexpected.append(key)
    unchanged_expected = sorted(expected - set(changed)) if args.homework_only else []
    print(json.dumps({"identicalPages": identical, "changedPages": len(changed),
                      "expectedChangedPages": len(expected), "changed": changed,
                      "unexpected": unexpected, "missing": missing,
                      "unchangedExpected": unchanged_expected}, ensure_ascii=False, indent=2))
    if missing or unexpected or unchanged_expected:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

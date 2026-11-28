"""Read-only full-resolution comparison of unchanged original slide bodies."""
from __future__ import annotations
import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops


def compare(spec: dict) -> dict:
    checks = []
    for item in spec["pairs"]:
        with Image.open(item["source"]) as old, Image.open(item["final"]) as new:
            if old.size != new.size or old.size != (1280, 720):
                raise ValueError(f"Unexpected render size: {old.size}/{new.size}")
            # Exclude the footer rule/page counter only; every body/header pixel
            # is included. The independently verified OOXML footer is deliberate.
            rect = tuple(item.get("comparedRect", [0, 0, 1280, 674]))
            if rect not in {(0, 0, 1280, 674), (0, 0, 1280, 720)}:
                raise ValueError("Only complete body or complete slide comparisons are allowed")
            a = old.convert("RGBA").crop(rect)
            b = new.convert("RGBA").crop(rect)
            difference = ImageChops.difference(a, b)
            extrema = difference.getextrema()
            max_channel = max(channel[1] for channel in extrema)
            bbox = difference.convert("RGB").getbbox()
            checks.append({**item, "comparedRect": list(rect), "bodyPixelIdentical": bbox is None and max_channel == 0,
                           "maximumChannelDifference": max_channel, "differenceBBox": bbox})
    return {"passed": all(item["bodyPixelIdentical"] for item in checks), "checks": checks,
            "claimBoundary": "Unchanged body pixels in Artifact Tool renders; this is not native PowerPoint playback verification."}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    result = compare(json.loads(args.spec.read_text(encoding="utf-8")))
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"passed": result["passed"], "pairs": len(result["checks"])}, ensure_ascii=False))
    if not result["passed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

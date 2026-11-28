"""Read-only, independent publication audit of the 72 completed PPTX files.

Only the requested JSON report is written. Source decks, completed decks,
receipts, notes and rendered images are never modified by this audit.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageChops

from integrate_physics_pptx_media import verify_integration


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def sha_file(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def notes_sha(pages):
    encoded = json.dumps([page["noteText"] for page in pages], ensure_ascii=False,
                         separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def audit(work: Path):
    data = read_json(work / "completion_inputs.json")
    lessons = data["lessons"]
    expected_courses = {"大学物理1": 16, "大学物理2": 16,
                        "大学物理A": 20, "大学物理B": 20}
    errors, rows = [], []
    course_manifests = []
    for course, expected in expected_courses.items():
        manifest_path = work / f"pptx_completion_{course}.json"
        manifest = read_json(manifest_path)
        valid = (manifest.get("passed") is True and not manifest.get("errors")
                 and len(manifest["artifacts"]) == expected)
        if not valid:
            errors.append(f"Course batch did not complete: {course}")
        course_manifests.append({"course": course, "expected": expected,
                                 "path": str(manifest_path), "passed": valid})
    actual_courses = Counter(lesson["course"] for lesson in lessons)
    if actual_courses != expected_courses:
        errors.append(f"Unexpected course counts: {dict(actual_courses)}")
    keys = [(x["course"], x["lessonNo"]) for x in lessons]
    if len(keys) != 72 or len(set(keys)) != 72:
        errors.append("Expected exactly 72 unique lessons")
    integrator_sha = sha_file(Path(__file__).with_name("integrate_physics_pptx_media.py"))
    for lesson in lessons:
        key = f'{lesson["course"]}:{lesson["lessonNo"]}'
        row_errors = []
        try:
            receipt_path = work / "pptx_receipts" / lesson["directory"] / "completed.json"
            receipt = read_json(receipt_path)
            signature = receipt["sourceSignature"]
            base = Path(lesson["sourceDirectory"]) / "lesson.pptx"
            donor = Path(lesson["stageDirectory"]) / "media-page.pptx"
            video = Path(lesson["stageDirectory"]) / "assets/media-observation.mp4"
            current_signature = {
                "baseSha256": sha_file(base), "donorSha256": sha_file(donor),
                "videoSha256": sha_file(video), "notesSha256": notes_sha(lesson["pages"]),
                "insertBefore": lesson["insertBefore"], "slideCount": lesson["newSlideCount"],
                "integratorSha256": integrator_sha,
            }
            if signature != current_signature:
                row_errors.append("Current source/donor/video/notes/integrator signature differs")
            final = Path(receipt["finalPath"])
            stage = Path(receipt["stagePath"])
            actual_sha = sha_file(final)
            if actual_sha != receipt["finalSha256"] or sha_file(stage) != actual_sha:
                row_errors.append("Final, stage and receipt hashes differ")
            if final.stat().st_size != receipt["byteCount"]:
                row_errors.append("Final byte count differs")
            if receipt["course"] != lesson["course"] or receipt["lessonNo"] != lesson["lessonNo"]:
                row_errors.append("Receipt lesson identity differs")
            required_true = ["onlyApprovedOriginalSlideChanges", "allOriginalAssetsByteIdentical",
                             "notesVerbatim", "artifactImportNotesVerbatim"]
            if any(receipt.get(name) is not True for name in required_true):
                row_errors.append("Receipt contract is not all true")
            if abs(sum(float(p["minutes"]) for p in lesson["pages"]) - 90) > 1e-6:
                row_errors.append("Lesson does not total exactly 90 minutes")
            if (lesson["newSlideCount"] != lesson["oldSlideCount"] + 1
                    or lesson["insertBefore"] != lesson["mediaPage"]
                    or lesson["pages"][lesson["mediaPage"] - 1]["role"] != "媒体观察"
                    or lesson["media"].get("preserves_original_question_answer_order") is not True):
                row_errors.append("Insertion metadata contract invalid")
            independent = verify_integration(base, final, lesson["insertBefore"], lesson["pages"], video)
            if not independent["passed"]:
                row_errors.extend(independent["errors"])
            integration = read_json(receipt["integrationReceipt"])
            if not integration["passed"] or integration["outputSha256"] != actual_sha:
                row_errors.append("Integration receipt is stale or failed")
            finalizer = read_json(receipt["finalizerReceipt"])
            if finalizer["finalSha256"] != actual_sha:
                row_errors.append("Finalizer hash differs")
            if (finalizer["packageIntegrity"]["findingCount"] != 0
                    or finalizer["packageIntegrity"]["exitCode"] != 0
                    or finalizer["presentationLayout"]["findingCount"] != 0
                    or finalizer["presentationLayout"]["exitCode"] != 0
                    or finalizer["fontSelection"].get("passed") is not True
                    or finalizer["fontSelection"].get("performed") is not True
                    or finalizer["firstPartyImport"].get("passed") is not True
                    or finalizer["firstPartyImport"].get("performed") is not True
                    or finalizer["firstPartyImport"]["sha256"] != actual_sha
                    or finalizer["firstPartyImport"]["slideCount"] != lesson["newSlideCount"]
                    or finalizer["nativeTableArithmetic"].get("passed") is not True
                    or finalizer["nativeChartTitles"].get("passed") is not True
                    or finalizer["nativeChartValidation"].get("passed") is not True):
                row_errors.append("Full original skill finalizer did not pass")
            comparison = read_json(receipt["neighborComparison"])
            if not comparison["passed"] or len(comparison["checks"]) != 3:
                row_errors.append("Expected three passing render comparisons")
            for check in comparison["checks"]:
                if sha_file(check["source"]) != check["sourceSha256"]:
                    row_errors.append("Render comparison source hash differs")
                rect = tuple(check["comparedRect"])
                required_rect = (0, 0, 1280, 720) if check.get("purpose") else (0, 0, 1280, 674)
                if rect != required_rect:
                    row_errors.append("Render comparison rectangle differs")
                with Image.open(check["source"]) as a, Image.open(check["final"]) as b:
                    if a.size != (1280, 720) or b.size != (1280, 720):
                        row_errors.append("Render dimensions differ")
                    diff = ImageChops.difference(a.convert("RGBA").crop(rect),
                                                b.convert("RGBA").crop(rect))
                    if any(high > 0 for low, high in diff.getextrema()):
                        row_errors.append("Current rendered body/donor pixels differ")
            for image in receipt["rendered"]:
                if sha_file(image["path"]) != image["sha256"]:
                    row_errors.append("Final rendered image hash differs")
            inspection_path = Path(receipt["neighborComparison"]).with_name("final.inspect.ndjson")
            inspected = [json.loads(line) for line in inspection_path.read_text(encoding="utf-8").splitlines()
                         if line.strip()]
            if len(inspected) != len(lesson["pages"]) or any(
                a.get("notes", {}).get("text") != b["noteText"]
                for a, b in zip(inspected, lesson["pages"])
            ):
                row_errors.append("Final artifact-tool import notes differ from authoritative transcript")
            covers = [x for x in independent["footers"] if x["approvedCoverCountCorrection"]]
            if (lesson["course"] == "大学物理2" and (len(covers) != 1 or covers[0]["oldPage"] != 1)):
                row_errors.append("Expected one exact approved cover-count correction for course 2")
            elif lesson["course"] != "大学物理2" and covers:
                row_errors.append("Unexpected cover-count correction outside course 2")
            rows.append({"key": key, "course": lesson["course"], "lessonNo": lesson["lessonNo"],
                         "title": lesson["title"], "passed": not row_errors, "errors": row_errors,
                         "originalSlideCount": independent["baseSlideCount"],
                         "slideCount": independent["slideCount"], "minutes": 90,
                         "mediaPage": lesson["mediaPage"], "embeddedVideoSha256": independent["media"]["videoSha256"],
                         "finalSha256": actual_sha, "finalPath": str(final), "stagePath": str(stage),
                         "completedReceipt": str(receipt_path), "integrationReceipt": receipt["integrationReceipt"],
                         "finalizerReceipt": receipt["finalizerReceipt"],
                         "sourceSignatureCurrent": signature == current_signature,
                         "originalAssetsByteIdentical": independent["allOriginalAssetsByteIdentical"],
                         "originalAssetCount": independent["originalAssetCount"],
                         "originalUnchangedPartCount": independent["originalUnchangedPartCount"],
                         "originalSlideChangesWithinAllowlist": all(x["onlyAllowedChanges"] for x in independent["footers"]),
                         "approvedCoverCountCorrectionCount": len(covers),
                         "notesVerbatim": all(x["exactText"] for x in independent["notes"]),
                         "artifactImportNotesVerbatim": not any("import notes" in e for e in row_errors),
                         "exactPixelComparisonCount": len(comparison["checks"]),
                         "revision": receipt["revision"]})
        except Exception as exc:
            row_errors.append(f"{type(exc).__name__}: {exc}")
            rows.append({"key": key, "passed": False, "errors": row_errors})
        if row_errors:
            errors.extend(f"{key}: {error}" for error in row_errors)
        print(json.dumps({"key": key, "passed": not row_errors}, ensure_ascii=False), flush=True)
    totals = {
        "lessonCount": len(rows), "passedLessonCount": sum(x["passed"] for x in rows),
        "originalSlides": sum(x.get("originalSlideCount", 0) for x in rows),
        "finalSlides": sum(x.get("slideCount", 0) for x in rows),
        "embeddedVideos": sum("embeddedVideoSha256" in x for x in rows),
        "exactPixelComparisons": sum(x.get("exactPixelComparisonCount", 0) for x in rows),
        "approvedCoverCountCorrections": sum(x.get("approvedCoverCountCorrectionCount", 0) for x in rows),
        "originalAssetsPreserved": sum(x.get("originalAssetCount", 0) for x in rows),
        "originalZipPartsPreservedIncludingAssets": sum(x.get("originalUnchangedPartCount", 0) for x in rows),
    }
    for name, expected in {"lessonCount": 72, "passedLessonCount": 72, "originalSlides": 2122,
                           "finalSlides": 2194, "embeddedVideos": 72, "exactPixelComparisons": 216,
                           "approvedCoverCountCorrections": 16}.items():
        if totals[name] != expected:
            errors.append(f"Total {name}: expected {expected}, got {totals[name]}")
    return {"schema": "physics.completed-pptx-independent-audit/v1", "passed": not errors,
            "createdUtc": datetime.now(timezone.utc).isoformat(), "errors": errors,
            "totals": totals, "courseManifests": course_manifests, "artifacts": rows,
            "powerPointPlayback": {"tested": False, "status": "static_only",
                                   "reason": "Computer-use cursor access denied; no COM workaround used."},
            "claimBoundary": "Independent OOXML, original-part bytes, exact notes, full skill finalizer receipts and 216 artifact-tool render comparisons. Native PowerPoint video playback is not verified; this audit does not claim human inspection of all 2,194 pages."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", default="tmp/physics_complete_20261018")
    parser.add_argument("--out", default="tmp/physics_complete_20261018/pptx_completion_all.json")
    args = parser.parse_args()
    report = audit(Path(args.work).resolve())
    Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"passed": report["passed"], "totals": report["totals"], "errors": report["errors"],
                      "report": str(Path(args.out).resolve())}, ensure_ascii=False))
    raise SystemExit(0 if report["passed"] else 1)


if __name__ == "__main__":
    main()

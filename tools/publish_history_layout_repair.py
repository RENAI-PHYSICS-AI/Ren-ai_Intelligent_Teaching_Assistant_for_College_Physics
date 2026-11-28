"""Publish only the reviewed B19 line-break repair and two root metadata files.

--prepare writes PRIVATE metadata/plan only. --preflight is read-only.
--publish rechecks the 360-core snapshot and uses the previously audited
atomic replacement/journal/rollback implementation; it never closes apps.
"""
from __future__ import annotations

import argparse
import copy
import json
from pathlib import Path
import sys

import publish_physics_history_portraits as tx

DEFAULT_WORK = "tmp/physics_history_layout_recheck_20261019"
DIRECTORY = "大学物理A和B/大学物理B/19_黑体辐射与光电效应"
META = ("完整课件清单.json", "完整课件检查报告.md")
HELPER_SHA = "fa3d7d31050795e536863899a275af3c803701f09fb0a6cdf855fae3a1db9f37"
ALLOWED = (DIRECTORY + "/lesson.pptx", DIRECTORY + "/lesson.pdf", *META)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf8")


def byte_sha(value):
    return tx.hashlib.sha256(value).hexdigest()


def exact_private(work, value):
    """Evidence may use work-relative, repo-relative or resolved private paths."""
    candidate = Path(value)
    if not candidate.is_absolute():
        cwd_candidate = candidate.resolve()
        candidate = cwd_candidate if tx.is_inside(cwd_candidate, work) else work / candidate
    return tx.private_path(work, candidate)


def verify_inputs(work):
    repair = tx.private_path(work, "repair")
    invpath = tx.private_path(work, "inventory.json")
    inventory = tx.load(invpath)
    public = Path(inventory["publicRoot"]).resolve()
    require(tx.same_path(public, tx.EXPECTED_PUBLIC_ROOT), "Unexpected public root")
    require(not tx.is_inside(work, public) and not tx.same_path(work, public), "Work must remain private")
    evidence = {invpath: tx.sha(invpath)}

    def report(relative):
        path = tx.private_path(work, relative)
        obj = tx.load(path)
        evidence[path] = tx.sha(path)
        return obj

    helper = Path(tx.__file__).resolve()
    require(tx.sha(helper) == HELPER_SHA, "Audited transaction helper changed")
    evidence[helper] = HELPER_SHA
    spec = report("repair/repair_spec.json")
    require(spec["directory"] == DIRECTORY and spec["page"] == 4 and
            spec["targetShapeName"] == "history-text-16", "Unexpected repair scope")
    require(tx.same_path(spec["publicRoot"], public), "Repair/public root mismatch")
    require(inventory["manifestSha256"] == spec["manifestSha256"], "Manifest baseline mismatch")

    core = {}
    require(len(inventory["allLessons"]) == 72, "Expected all 72 lessons")
    for lesson in inventory["allLessons"]:
        for name in tx.CORE:
            relative = tx.relative_file(lesson["directory"] + "/" + name)
            require(relative not in core, "Duplicate baseline core")
            core[relative] = tx.digest(lesson["sha256"][name], relative)
    require(len(core) == 360, "Expected exact 360-core snapshot")
    for relative, expected in core.items():
        require(tx.sha(tx.safe_target(public, relative)) == expected, "Public core changed: " + relative)

    backups = {}
    for name in tx.CORE:
        relative = DIRECTORY + "/" + name
        backup = tx.private_path(work, "repair/baseline/" + relative)
        require(tx.sha(backup) == core[relative], "B19 rollback backup mismatch: " + name)
        evidence[backup] = core[relative]
        backups[relative] = backup
    for name, expected in zip(META, (spec["manifestSha256"], spec["reportSha256"])):
        backup = tx.private_path(work, "repair/baseline/" + name)
        require(tx.sha(backup) == expected, "Metadata rollback backup changed: " + name)
        require(tx.sha(tx.safe_target(public, name)) == expected, "Public metadata changed: " + name)
        evidence[backup] = expected
        backups[name] = backup

    qa = report("root_prepublication_qa.json")
    tx.assert_passed(qa, "root prepublication QA")
    expected_counts = {"historyPagesChecked": 34, "individualPptxAndPdfPreviews": 68,
                       "portraitPlacementsChecked": 38, "textGroupsChecked": 418,
                       "layoutRepairs": 1, "remainingLayoutFindings": 0}
    require(all(qa.get(key) == value for key, value in expected_counts.items()), "Final QA counts mismatch")
    mandatory = {"visual_mechanics.json", "visual_waves.json", "geometry_final_audit.json",
                 "geometry_after_b19_proof.json", "text_coverage.json"}
    require(set(qa["evidence"]) == mandatory, "Final QA evidence set changed")
    for label, binding in qa["evidence"].items():
        path = exact_private(work, binding["path"])
        require(path.name == label and tx.sha(path) == binding["sha256"], "Stale final evidence: " + label)
        obj = report(path)
        tx.assert_passed(obj, label)

    sources = {DIRECTORY + "/lesson.pptx": tx.private_path(work, "repair/final/lesson.pptx"),
               DIRECTORY + "/lesson.pdf": tx.private_path(work, "repair/candidate/lesson.pdf")}
    new_ppt = tx.sha(sources[DIRECTORY + "/lesson.pptx"])
    new_pdf = tx.sha(sources[DIRECTORY + "/lesson.pdf"])
    assembly = report("repair/assembly_receipt.json")
    tx.assert_passed(assembly, "assembly")
    for key in ("onlyLineAllocationChanged", "allOtherPptxPartsByteIdentical", "sameZipPartSet",
                "allOriginalMediaByteIdentical"):
        require(assembly.get(key) is True, "Assembly preservation proof missing: " + key)
    require(assembly["changedPptxPart"] == "ppt/slides/slide32.xml" and
            assembly["changedTextShape"] == "history-text-16" and assembly["notesXmlUnchanged"] == 32,
            "Assembly scope changed")
    require(assembly["unchangedSlideXmlPages"] == [p for p in range(1, 33) if p != 4], "Other 31 slide proof missing")
    require(assembly["sourcePptxSha256"] == core[DIRECTORY + "/lesson.pptx"] == spec["sourcePptxSha256"] and
            assembly["sourcePdfSha256"] == core[DIRECTORY + "/lesson.pdf"] == spec["sourcePdfSha256"] and
            assembly["pptxSha256"] == new_ppt and assembly["pdfSha256"] == new_pdf, "Assembly SHA mismatch")
    pdfproof = assembly["pdfProof"]
    require(pdfproof["passed"] is True and pdfproof["pageCount"] == 32 and
            pdfproof["allOriginalMediaPreserved"] is True and pdfproof["noPageRasterizationIntroduced"] is True,
            "PDF preservation proof failed")
    require(len(pdfproof["pages"]) == 32 and all(
        row.get("originalResourcesAndAnnotationsPreserved") is True and
        row.get("counter", {}).get("method") == "unchanged-original-content-streams"
        for row in pdfproof["pages"] if row["page"] != 4), "Other 31 PDF page proof missing")

    validation = report("repair/pptx_validation.json")
    tx.assert_passed(validation, "PPT validation")
    require(validation["pptxSha256"] == new_ppt and validation["slideCount"] == 32 and
            [row["page"] for row in validation["rendered"]] == list(range(1, 33)), "Final 32-page validation mismatch")
    for row in validation["rendered"]:
        path = exact_private(work, row["path"])
        require(tx.sha(path) == row["sha256"], "Final render changed")
        evidence[path] = row["sha256"]
    finalizerpath = exact_private(work, validation["receiptPath"])
    finalizer = report(finalizerpath)
    require(finalizer["finalSha256"] == new_ppt and finalizer["firstPartyImport"]["passed"] is True and
            finalizer["firstPartyImport"]["slideCount"] == 32 and finalizer["packageIntegrity"]["status"] == "pass",
            "Finalizer does not validate exact replacement")
    after = tx.load(work / "geometry_after_b19_proof.json")
    require(after["pptxSha256"] == new_ppt and after["pdfSha256"] == new_pdf and
            after["characterContentUnchanged"] is True and after["allTextFramesUnchanged"] is True and
            after["findingsAfter"] == 0, "Geometry proof SHA/scope mismatch")
    for pathkey, shakey in (("beforeAuditPath", "beforeAuditSha256"), ("afterAuditPath", "afterAuditSha256")):
        path = exact_private(work, after[pathkey])
        require(tx.sha(path) == after[shakey], "Geometry evidence changed")
        evidence[path] = after[shakey]
    require(tx.load(work / "geometry_final_audit.json")["scope"] ==
            {"historyPages": 34, "portraits": 38, "nativeTextShapes": 418}, "Geometry scope mismatch")
    return {"work": work, "repair": repair, "public": public, "inventory": inventory, "core": core,
            "evidence": evidence, "sources": sources, "backups": backups, "finalizer": finalizerpath}


def metadata(context):
    manifest = copy.deepcopy(tx.load(context["backups"][META[0]]))
    require(manifest["lessonCount"] == 72 and manifest["totalSlides"] == 2201 and
            manifest["totalClassHours"] == 144 and manifest["mediaOccurrenceCount"] == 74,
            "Collection statistics changed")
    selected = [row for row in manifest["lessons"] if row["directory"] == DIRECTORY]
    require(len(selected) == 1, "Missing/duplicate B19 manifest row")
    lesson = selected[0]
    for name in ("lesson.pptx", "lesson.pdf"):
        lesson["sha256"][name] = tx.sha(context["sources"][DIRECTORY + "/" + name])
    lesson["pptxFinalizerReceipt"] = str(context["finalizer"])
    manifest["historyLayoutRecheck"] = {
        "status": "passed", "historyPagesChecked": 34, "portraitPlacementsChecked": 38,
        "textGroupsChecked": 418, "individualPptxAndPdfPreviews": 68, "layoutRepairs": 1,
        "remainingLayoutFindings": 0, "repairedLesson": DIRECTORY, "repairedPage": 4,
        "change": "仅调整history-text-16显式断行，字符、字体、文字框与物理内容不变。",
        "allOriginalVideoOccurrencesPreserved": 74, "nativePowerPointTested": False,
        "evidence": {"path": str(context["work"] / "root_prepublication_qa.json"),
                     "sha256": tx.sha(context["work"] / "root_prepublication_qa.json")}}
    report = context["backups"][META[1]].read_bytes()
    addition = (
        "\n\n## 新增历史页排版复检\n\n"
        "本轮逐张检查四门课34个新增/丰富历史页的PPT导出预览及PDF渲染图，共68张，"
        "覆盖38处人物肖像与418组原生文字。另对修复后的B第19课PPT/PDF两张预览分别复核。\n\n"
        "修正大学物理B第19课第4页一处课堂联系断行：在“适用模型”后换行，"
        "第二行从“分开，”开始。仅调整断行，未删改字符、字号、文字框、图像或物理条件。"
        "该课其余31页PPT图形XML、全部32页备注及其他ZIP部件保持原字节；"
        "PDF其他31页内容流和原视频保留。其余71课核心文件不改。\n\n"
        "最终排版检查未见文字图片重叠、图注/人物说明/页脚遮挡或截断。"
        "全套仍为72次课、2201页、144学时，每次90分钟，42个模型主题、74次视频接入不变。"
        "本轮为文件、渲染与几何检查，未新增PowerPoint或PDF桌面播放器实测。\n")
    return {META[0]: json_bytes(manifest), META[1]: report + addition.encode("utf8")}


def prepare_plan(context):
    folder = context["repair"] / "metadata"
    folder.mkdir(exist_ok=True)
    for name, content in metadata(context).items():
        path = folder / name
        if not path.exists() or path.read_bytes() != content:
            temp = path.with_name(path.name + ".preparing")
            with temp.open("xb") as stream:
                stream.write(content)
                stream.flush()
                tx.os.fsync(stream.fileno())
            tx.os.replace(temp, path)
    files = []
    for relative in ALLOWED:
        source = context["sources"].get(relative, folder / relative)
        files.append({"relative": relative, "source": str(source), "sha256": tx.sha(source),
                      "expectedOldSha256": tx.sha(context["backups"][relative]),
                      "backup": str(context["backups"][relative])})
    plan = {"status": "prepared", "publicRoot": str(context["public"]),
            "inventorySha256": tx.sha(context["work"] / "inventory.json"),
            "evidence": [{"path": str(path), "sha256": value} for path, value in context["evidence"].items()],
            "files": files}
    tx.write_json_atomic(context["repair"] / "publication_plan.json", plan)


def transaction_context(context):
    planpath = context["repair"] / "publication_plan.json"
    plan = tx.load(planpath)
    require(plan["status"] == "prepared" and tx.same_path(plan["publicRoot"], context["public"]), "Plan root/status mismatch")
    require(plan["inventorySha256"] == tx.sha(context["work"] / "inventory.json"), "Stale plan inventory")
    frozen = {exact_private(context["work"], row["path"]): row["sha256"]
              for row in plan["evidence"] if not tx.same_path(row["path"], tx.__file__)}
    expected = {path: value for path, value in context["evidence"].items() if path != Path(tx.__file__).resolve()}
    require(frozen == expected, "Plan evidence changed after private preparation")
    require([row["relative"] for row in plan["files"]] == list(ALLOWED), "Only the exact four targets are allowed")
    expected_meta = metadata(context)
    entries, locked = [], []
    finalcore = dict(context["core"])
    for row in plan["files"]:
        relative = row["relative"]
        source = exact_private(context["work"], row["source"])
        designated = context["sources"].get(relative, context["repair"] / "metadata" / relative)
        require(tx.same_path(source, designated) and tx.sha(source) == row["sha256"], "Unexpected or changed source: " + relative)
        if relative in META:
            require(source.read_bytes() == expected_meta[relative], "Metadata exceeds allowed edits: " + relative)
        backup = context["backups"][relative]
        require(tx.same_path(backup, row["backup"]) and tx.sha(backup) == row["expectedOldSha256"], "Rollback backup mismatch")
        target = tx.safe_target(context["public"], relative)
        require(tx.sha(target) == row["expectedOldSha256"], "Target changed: " + relative)
        require(row["sha256"] != row["expectedOldSha256"], "Unexpected unchanged target: " + relative)
        error = tx.windows_delete_probe(target)
        if error:
            locked.append({**error, "relative": relative})
        entries.append({"relative": relative, "source": source, "target": target, "backup": backup,
                        "beforeSha256": row["expectedOldSha256"], "afterSha256": row["sha256"]})
        if relative in finalcore:
            finalcore[relative] = row["sha256"]
    evidence = dict(context["evidence"])
    evidence[planpath] = tx.sha(planpath)
    return {"work": context["repair"], "public": context["public"], "entries": entries,
            "changes": entries, "skips": 0, "locked": locked, "baselineCore": context["core"],
            "expectedFinalCore": finalcore, "evidencePaths": evidence, "checkedBaselineFiles": 362}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", default=DEFAULT_WORK)
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--prepare", action="store_true", help="private metadata/plan only; no public writes")
    modes.add_argument("--preflight", action="store_true", help="read-only 360-core and four-lock check")
    modes.add_argument("--publish", action="store_true", help="root-reviewed four-file atomic transaction")
    args = parser.parse_args()
    started = False
    try:
        context = verify_inputs(Path(args.work).resolve())
        if args.prepare:
            prepare_plan(context)
            print(json.dumps({"status": "prepared", "publicWritesPerformed": False,
                              "privateMetadataFiles": 2, "plannedChanges": 4,
                              "plan": str(context["repair"] / "publication_plan.json")}, ensure_ascii=False))
            return 0
        publication = transaction_context(context)
        if args.preflight:
            print(json.dumps({"status": "locked" if publication["locked"] else "ready",
                              "passed": not publication["locked"], "checkedCoreFiles": 360,
                              "plannedChanges": 4, "lockedFiles": publication["locked"],
                              "publicWritesPerformed": False, "privateWritesPerformed": False,
                              "applicationsForceClosed": False}, ensure_ascii=False))
            return 3 if publication["locked"] else 0
        started = True
        return tx.publish(publication)
    except Exception as error:
        print(json.dumps({"status": "precondition-failed", "passed": False, "error": str(error),
                          "publicationAttemptStarted": started,
                          "publicWritesPerformed": None if started else False}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())

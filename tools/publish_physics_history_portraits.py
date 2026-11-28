"""Safely publish the SHA-bound history/portrait revision after root review.

This script never creates a plan and never closes applications.  Both modes
require a fully prepared plan, final integrity QA, and finalizer evidence.
--preflight is entirely read-only (including no private report writes).
--publish performs atomic per-file replacements with a durable private journal
and attempts conservative rollback if anything fails.  No legacy asset is
deleted.  A new file is removed on rollback only while its SHA is still ours.
"""
from __future__ import annotations

import argparse
import ctypes
from ctypes import wintypes
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path, PureWindowsPath
import re
import shutil
import sys
import uuid


DEFAULT_WORK = "tmp/physics_history_portraits_20261019"
EXPECTED_PUBLIC_ROOT = Path(
    "D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/"
    "大学物理与实验/01_大学物理/05_个人维护课件/new"
)
CORE = ("lesson.md", "lesson.pdf", "lesson.pptx", "逐字稿.md", "逐字稿.pdf")
HEX = re.compile(r"^[0-9a-f]{64}$")


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def sha(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def digest(value, label):
    if not isinstance(value, str) or not HEX.fullmatch(value.lower()):
        raise ValueError("Missing or invalid SHA256: " + label)
    return value.lower()


def same_path(a, b):
    return os.path.normcase(str(Path(a).resolve())) == os.path.normcase(str(Path(b).resolve()))


def is_inside(path, root):
    try:
        Path(path).resolve().relative_to(Path(root).resolve())
        return True
    except ValueError:
        return False


def relative_file(value):
    """Reject absolute paths, ADS, traversal and ambiguous Windows names."""
    if not isinstance(value, str) or not value or "\x00" in value:
        raise ValueError("Invalid publication relative path")
    path = value.replace("\\", "/")
    win = PureWindowsPath(path)
    parts = path.split("/")
    if win.drive or win.root or path.startswith("/") or ":" in path:
        raise ValueError("Publication destination must be relative: " + value)
    for part in parts:
        if part in ("", ".", "..") or part.rstrip(" .") != part:
            raise ValueError("Unsafe relative path component: " + value)
        if any(char in part for char in '<>"|?*'):
            raise ValueError("Unsafe Windows filename: " + value)
        if re.fullmatch(r"(?i)(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?", part):
            raise ValueError("Reserved Windows filename: " + value)
    return "/".join(parts)


def safe_target(root, relative):
    relative = relative_file(relative)
    target = root.joinpath(*relative.split("/"))
    if not is_inside(target, root) or same_path(target, root):
        raise ValueError("Target escapes the named public directory: " + relative)
    # A junction/symlink inside public is outside this revision's authority,
    # even when it currently happens to resolve back inside the public root.
    cursor = target
    while not same_path(cursor, root):
        if cursor.is_symlink() or (hasattr(cursor, "is_junction") and cursor.is_junction()):
            raise ValueError("Linked publication component: " + str(cursor))
        cursor = cursor.parent
    return target


def private_path(work, value):
    candidate = Path(value)
    if not candidate.is_absolute():
        candidate = work / candidate
    candidate = candidate.resolve()
    if not is_inside(candidate, work) or same_path(candidate, work):
        raise ValueError("Evidence/source outside private work directory: " + str(candidate))
    return candidate


def optional_sha(path):
    if path.exists():
        if not path.is_file():
            raise ValueError("Expected an ordinary file: " + str(path))
        return sha(path)
    return None


def alias(record, names, label, allow_null=False):
    found = [record[name] for name in names if name in record]
    if not found:
        raise ValueError("Missing field: " + label)
    norm = [None if value is None else digest(value, label) for value in found]
    if any(value != norm[0] for value in norm):
        raise ValueError("Conflicting alias fields: " + label)
    if norm[0] is None and not allow_null:
        raise ValueError("Null hash: " + label)
    return norm[0]


def assert_passed(report, label):
    if report.get("passed") is not True and report.get("status") not in ("passed", "pass"):
        raise ValueError("Evidence has not passed: " + label)
    if report.get("errors"):
        raise ValueError("Evidence contains errors: " + label)


def baseline_maps(baseline):
    """All available snapshot hashes, plus exactly 72 lessons / 360 core files."""
    known = {}
    core = {}
    def add(relative, value):
        relative = relative_file(relative)
        value = digest(value, "baseline " + relative)
        if relative in known and known[relative] != value:
            raise ValueError("Conflicting baseline hash: " + relative)
        known[relative] = value
    lessons = baseline["allLessons"]
    if len(lessons) != 72 or len({row["directory"].casefold() for row in lessons}) != 72:
        raise ValueError("Baseline must contain 72 distinct lessons")
    for lesson in lessons:
        hashes = lesson.get("actualSha256") or lesson["sha256"]
        for name in CORE:
            relative = relative_file(lesson["directory"] + "/" + name)
            add(relative, hashes[name])
            core[relative] = known[relative]
    for lesson in baseline["lessons"]:
        for row in lesson["files"]:
            add(row["relative"], row["sha256"])
    for row in baseline["metadata"] + baseline.get("allCommonFiles", []):
        add(row["relative"], row["sha256"])
    if len(core) != 360:
        raise ValueError("Baseline must bind exactly 360 core files")
    return known, core


def windows_delete_probe(path):
    """Open DELETE rights with all sharing flags; no delete/write is performed."""
    if os.name != "nt":
        raise RuntimeError("Windows CreateFileW sharing preflight requires Windows")
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD,
        wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    kernel.CreateFileW.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    kernel.CloseHandle.restype = wintypes.BOOL
    handle = kernel.CreateFileW(str(path), 0x00010000, 0x00000007, None, 3, 0x80, None)
    if handle == wintypes.HANDLE(-1).value:
        code = ctypes.get_last_error()
        return {"path": str(path), "winerror": code,
                "reason": "sharing_or_lock_violation" if code in (32, 33) else "access_denied_or_unavailable",
                "message": str(ctypes.WinError(code))}
    kernel.CloseHandle(handle)
    return None


def prepare(work, plan_path):
    baseline_path = work / "baseline.json"
    baseline = load(baseline_path)
    plan = load(plan_path)
    if plan.get("status") != "prepared":
        raise ValueError("Publication plan must be prepared, not pending finalizer")
    public = Path(baseline["publicRoot"]).resolve()
    if not same_path(public, EXPECTED_PUBLIC_ROOT) or not same_path(plan["publicRoot"], public):
        raise ValueError("Unexpected publicRoot; refuse broad or different targets")
    if not public.is_dir() or same_path(work, public) or is_inside(work, public):
        raise ValueError("Private work must be separate from the existing named public directory")
    if digest(plan["baselineSha256"], "baseline") != sha(baseline_path):
        raise ValueError("Publication plan has stale baseline")
    authored_path = work / "authored_plan.json"
    authored_hash = sha(authored_path)
    if digest(plan["authoredPlanSha256"], "authored plan") != authored_hash:
        raise ValueError("Publication plan has stale authored plan")
    authored = load(authored_path)
    selected = {row["directory"]: row for row in authored["lessons"]}
    if len(selected) != plan["affectedLessons"]:
        raise ValueError("Affected-lesson count does not match authored plan")
    known, core = baseline_maps(baseline)
    metadata = {row["relative"] for row in baseline["metadata"]}
    changes, skips, entries, keyed = [], [], [], {}
    for row in plan["files"]:
        relative = relative_file(row["relative"])
        if relative.casefold() in keyed:
            raise ValueError("Duplicate/case-colliding target: " + relative)
        target = safe_target(public, relative)
        if row.get("target") and not same_path(row["target"], target):
            raise ValueError("Explicit target disagrees with relative: " + relative)
        source = private_path(work, row["source"])
        if not source.is_file():
            raise FileNotFoundError(source)
        after = alias(row, ("afterSha256", "sha256"), relative + " source")
        before = alias(row, ("beforeSha256", "expectedOldSha256"), relative + " baseline", True)
        if sha(source) != after:
            raise ValueError("Source bytes changed after QA: " + relative)
        if relative in known and before != known[relative]:
            raise ValueError("Target before hash disagrees with snapshot: " + relative)
        if relative not in known and before is not None:
            raise ValueError("Cannot overwrite a file absent from snapshot: " + relative)
        current = optional_sha(target)
        if current == after:
            # The preparer usually omits unchanged assets.  Identical original
            # assets explicitly listed by a reviewed plan are still skipped.
            skipped = {"relative": relative, "sha256": after, "reason": "identical"}
            skips.append(skipped)
        elif current != before:
            raise ValueError("Public target changed since snapshot: " + relative)
        entry = {"relative": relative, "source": source, "target": target,
                 "beforeSha256": before, "afterSha256": after, "changed": current != after}
        if before is not None and before != after and relative not in core and relative not in metadata:
            raise ValueError("History revision cannot overwrite a legacy asset: " + relative)
        if entry["changed"]:
            if before is not None:
                backup = safe_target(work / "baseline", relative)
                if row.get("backup") and not same_path(row["backup"], backup):
                    raise ValueError("Unexpected rollback backup path: " + relative)
                if not backup.is_file() or sha(backup) != before:
                    raise ValueError("Missing or stale baseline rollback backup: " + relative)
                entry["backup"] = backup
            else:
                entry["backup"] = None
            changes.append(entry)
        entries.append(entry)
        keyed[relative.casefold()] = entry
    if not entries:
        raise ValueError("Empty publication plan")

    qa_path = private_path(work, plan["qaPath"])
    qa_hash = digest(plan["qaSha256"], "integrity QA")
    if sha(qa_path) != qa_hash:
        raise ValueError("Final integrity QA hash changed")
    qa = load(qa_path)
    assert_passed(qa, "integrity QA")
    if qa["authoredPlanSha256"] != authored_hash or qa["baselineSha256"] != sha(baseline_path):
        raise ValueError("Final integrity QA bound to different inputs")
    artifacts = {row["directory"]: row for row in qa["artifacts"]}
    if set(artifacts) != set(selected):
        raise ValueError("Final integrity QA does not cover the exact selected lessons")
    evidence_paths = {baseline_path: sha(baseline_path), authored_path: authored_hash,
                      plan_path: sha(plan_path), qa_path: qa_hash}
    validation_path = private_path(work, plan["pptxValidation"])
    validation_hash = digest(plan["pptxValidationSha256"], "PPTX validation")
    if sha(validation_path) != validation_hash:
        raise ValueError("PPTX validation report hash changed")
    validation = load(validation_path)
    assert_passed(validation, "PPTX validation")
    if validation["authoredPlanSha256"] != authored_hash:
        raise ValueError("PPTX validation bound to a different authored plan")
    proofs = {row["directory"]: row for row in validation["lessons"]}
    if len(proofs) != len(validation["lessons"]) or set(proofs) != set(selected):
        raise ValueError("PPTX validation missing or duplicate selected lessons")
    evidence_paths[validation_path] = validation_hash
    expected_final_core = dict(core)
    for directory, lesson in selected.items():
        binding = artifacts[directory]["files"]
        for name in CORE:
            asset = binding[name]
            bound_path = private_path(work, asset["path"])
            bound_hash = digest(asset["sha256"], "QA artifact " + directory + "/" + name)
            if sha(bound_path) != bound_hash:
                raise ValueError("QA-bound artifact changed: " + str(bound_path))
            relative = relative_file(directory + "/" + name)
            listed = keyed.get(relative.casefold())
            if listed:
                if listed["afterSha256"] != bound_hash:
                    raise ValueError("Plan and QA final bytes disagree: " + relative)
            elif core.get(relative) != bound_hash:
                raise ValueError("Changed QA core file omitted from publication: " + relative)
            expected_final_core[relative] = bound_hash
        ppt_hash = binding["lesson.pptx"]["sha256"]
        proof = proofs[directory]
        if proof["sha256"] != ppt_hash or proof["slideCount"] != len(lesson["pages"]):
            raise ValueError("PPTX final validation does not match exact bytes/count: " + directory)
        receipt_path = private_path(work, proof["finalizerReceipt"])
        receipt = load(receipt_path)
        if receipt.get("finalSha256") != ppt_hash or receipt.get("firstPartyImport", {}).get("passed") is not True:
            raise ValueError("Finalizer evidence does not confirm exact PPTX bytes: " + directory)
        if receipt.get("finalPath"):
            final_path = private_path(work, receipt["finalPath"])
            if not final_path.is_file() or sha(final_path) != ppt_hash:
                raise ValueError("Finalizer output file changed: " + directory)
        evidence_paths[receipt_path] = sha(receipt_path)
    # Final PDF, visual and identity reviews are mandatory alongside the
    # structural integrity audit.  Freeze every declared evidence file so no
    # report can change between this check and the first public write.
    declared_evidence = plan.get("evidence", {})
    for label, record in declared_evidence.items():
        path = private_path(work, record["path"])
        expected = digest(record["sha256"], "evidence " + label)
        if sha(path) != expected:
            raise ValueError("Declared evidence changed: " + label)
        evidence_paths[path] = expected
    extra_reports = {}
    for label, filename, plan_field in (
        ("pdfValidation", "pdf_validation.json", "authoredPlanSha256"),
        ("historyVisualAudit", "history_donor_visual_audit.json", "planSha256AtReview"),
        ("teacherVisualAudit", "teacher_history_visual_qa.json", "authoredPlanSha256"),
    ):
        path = private_path(work, filename)
        if label not in declared_evidence or not same_path(declared_evidence[label]["path"], path):
            raise ValueError("Required final evidence is not bound by plan: " + label)
        report = load(path)
        assert_passed(report, filename)
        if report.get(plan_field) != authored_hash:
            raise ValueError("Final review bound to stale authored plan: " + filename)
        extra_reports[label] = report
    selected_keys = {(row["course"], row["lessonNo"]): directory for directory, row in selected.items()}
    pdf_records = extra_reports["pdfValidation"]["records"]
    pdf_keys = [(row["course"], row["lessonNo"]) for row in pdf_records]
    if len(pdf_keys) != 34 or len(set(pdf_keys)) != 34 or set(pdf_keys) != set(selected_keys):
        raise ValueError("Final PDF validation must cover the exact 34 selected lessons")
    for row in pdf_records:
        binding = artifacts[selected_keys[(row["course"], row["lessonNo"])]] ["files"]
        if row["pdfSha256"] != binding["lesson.pdf"]["sha256"] or row["teacherPdfSha256"] != binding["逐字稿.pdf"]["sha256"]:
            raise ValueError("PDF or teacher PDF final validation bytes disagree")
    for row in extra_reports["teacherVisualAudit"].get("records", []):
        directory = selected_keys.get((row["course"], row["lessonNo"]))
        if not directory or row["teacherPdfSha256"] != artifacts[directory]["files"]["逐字稿.pdf"]["sha256"]:
            raise ValueError("Teacher visual review bound to different final PDF")
    caption_path = private_path(work, "caption_audit.json")
    caption = load(caption_path)
    assert_passed(caption, "caption audit")
    persons_path = private_path(work, "persons.json")
    if caption.get("personsInputSha256") != sha(persons_path):
        raise ValueError("Caption audit does not bind final persons.json")
    final_people = {row["id"]: row for row in load(persons_path)["persons"]}
    reviewed_people = {row["id"]: row for row in caption["persons"]}
    if len(final_people) != 19 or set(final_people) != set(reviewed_people):
        raise ValueError("Caption audit must cover the exact 19 final persons")
    for person_id, person in final_people.items():
        if any(person[field] != reviewed_people[person_id][field]
               for field in ("displayName", "displayDates", "displayImageNature")):
            raise ValueError("Final display caption changed after review: " + person_id)
    evidence_paths[caption_path] = sha(caption_path)
    evidence_paths[persons_path] = sha(persons_path)
    # The public manifest must describe all 72 final lessons, not only this batch.
    manifest_entry = keyed.get("完整课件清单.json".casefold())
    if not manifest_entry:
        raise ValueError("Updated collection manifest is required")
    manifest = load(manifest_entry["source"])
    manifest_core = {}
    if len(manifest["lessons"]) != 72:
        raise ValueError("Final collection manifest must contain 72 lessons")
    for lesson in manifest["lessons"]:
        for name in CORE:
            manifest_core[relative_file(lesson["directory"] + "/" + name)] = digest(lesson["sha256"][name], "manifest core")
    if manifest_core != expected_final_core:
        raise ValueError("Final manifest does not match all 360 expected core hashes")
    for field in ("lessonCount", "totalSlides", "classHours", "mediaTopics"):
        if plan.get(field) != qa.get(field):
            raise ValueError("Plan/QA collection count disagreement: " + field)
    # Snapshot checks run only after all private evidence is verified.  This is
    # before ANY public write, and includes every original selected loose asset.
    required = set(core) | metadata
    required.update(relative_file(row["relative"]) for lesson in baseline["lessons"] for row in lesson["files"])
    for relative in sorted(required):
        if optional_sha(safe_target(public, relative)) != known[relative]:
            raise ValueError("Public baseline has changed: " + relative)
    locked = []
    for entry in changes:
        if entry["target"].exists():
            error = windows_delete_probe(entry["target"])
            if error:
                error["relative"] = entry["relative"]
                locked.append(error)
    return {"work": work, "public": public, "plan": plan, "entries": entries,
            "changes": changes, "skips": skips, "locked": locked,
            "baselineCore": core, "expectedFinalCore": expected_final_core,
            "evidencePaths": evidence_paths, "checkedBaselineFiles": len(required)}


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def write_json_atomic(path, value):
    """Private transaction reports only; callers never pass a public path."""
    path = Path(path)
    temp = path.with_name(path.name + ".writing")
    with temp.open("x", encoding="utf8") as stream:
        json.dump(value, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(temp, path)


class Journal:
    def __init__(self, folder):
        folder.mkdir(parents=True, exist_ok=False)
        self.path = folder / "journal.jsonl"
        self.owned_temps = {}

    def event(self, action, **fields):
        with self.path.open("a", encoding="utf8") as stream:
            stream.write(json.dumps({"at": utc_now(), "action": action, **fields}, ensure_ascii=False) + "\n")
            stream.flush()
            os.fsync(stream.fileno())


def stage_file(source, target, expected, transaction_id, journal, phase):
    """Create only a unique sibling temp; do not touch destination bytes yet."""
    temp = target.with_name("." + target.name + ".codex-history-" + transaction_id + "." + phase + ".tmp")
    journal.event("temp-intent", path=str(temp), source=str(source), expectedSha256=expected)
    created = False
    try:
        with Path(source).open("rb") as src, temp.open("xb") as dst:
            created = True
            shutil.copyfileobj(src, dst, 1024 * 1024)
            dst.flush()
            os.fsync(dst.fileno())
        actual = sha(temp)
        journal.owned_temps[temp] = actual
        journal.event("temp-written", path=str(temp), sha256=actual)
        if actual != expected:
            raise ValueError("Staged copy SHA mismatch: " + str(temp))
        return temp
    except BaseException:
        # The unpredictable UUID name was opened with xb by this call.  We
        # never remove a temp file that predated this transaction.
        if created and temp.exists():
            journal.owned_temps[temp] = optional_sha(temp)
            journal.event("temp-preserved-on-failure", path=str(temp), sha256=optional_sha(temp))
        raise


def cleanup_temps(journal):
    """Only exact transaction-owned temp bytes; never remove an unknown file."""
    errors = []
    for temp, expected in journal.owned_temps.items():
        try:
            if not temp.exists():
                continue
            if optional_sha(temp) != expected:
                raise ValueError("Temporary file changed concurrently; preserve for review")
            temp.unlink()
            journal.event("temp-removed", path=str(temp), sha256=expected)
        except BaseException as error:
            errors.append({"path": str(temp), "error": str(error)})
    return errors


def rollback(context, attempted, transaction_id, journal):
    errors = []
    restored = []
    for entry in reversed(attempted):
        target = safe_target(context["public"], entry["relative"])
        old, new = entry["beforeSha256"], entry["afterSha256"]
        try:
            current = optional_sha(target)
            if current == old:
                restored.append({"relative": entry["relative"], "action": "already-baseline"})
                continue
            if current != new:
                raise ValueError("Unrecognized concurrent bytes; preserved for manual recovery")
            if old is None:
                # Only remove our exact new file, not any original or modified file.
                if optional_sha(target) != new:
                    raise ValueError("Concurrent change before new-file rollback")
                journal.event("rollback-remove-new-intent", relative=entry["relative"], sha256=new)
                target.unlink()
                if target.exists():
                    raise ValueError("New-file rollback did not remove target")
                action = "removed-exact-new-file"
            else:
                if sha(entry["backup"]) != old:
                    raise ValueError("Baseline backup changed; cannot recover automatically")
                temp = stage_file(entry["backup"], target, old, transaction_id, journal, "rollback")
                if optional_sha(target) != new:
                    raise ValueError("Concurrent change before restoring original")
                journal.event("rollback-replace-intent", relative=entry["relative"], sha256=old)
                os.replace(temp, target)
                if sha(target) != old:
                    raise ValueError("Restored target SHA mismatch")
                action = "restored-baseline"
            restored.append({"relative": entry["relative"], "action": action})
            journal.event("rollback-completed", relative=entry["relative"], actionTaken=action)
        except BaseException as error:
            errors.append({"relative": entry["relative"], "error": str(error)})
            journal.event("rollback-error", relative=entry["relative"], error=str(error))
    return restored, errors


def publish(context):
    if context["locked"]:
        raise ValueError("Locked/unreplaceable files remain; close the named document and rerun preflight")
    # No stale QA or source is allowed between preflight and first public write.
    for path, expected in context["evidencePaths"].items():
        if sha(path) != expected:
            raise ValueError("Evidence changed during preflight: " + str(path))
    for entry in context["entries"]:
        if sha(entry["source"]) != entry["afterSha256"]:
            raise ValueError("Source changed during preflight: " + entry["relative"])
    transaction_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ-") + uuid.uuid4().hex[:16]
    transaction_dir = context["work"] / "publication_transactions" / transaction_id
    journal = Journal(transaction_dir)
    attempted, applied = [], []
    summary = {"transactionId": transaction_id, "publicRoot": str(context["public"]),
               "journal": str(journal.path), "startedAt": utc_now(),
               "checkedCoreFiles": 360, "checkedBaselineFiles": context["checkedBaselineFiles"]}
    journal.event("begin", **summary)
    try:
        for entry in context["changes"]:
            target = safe_target(context["public"], entry["relative"])
            if optional_sha(target) != entry["beforeSha256"]:
                raise ValueError("Concurrent public edit before replacement: " + entry["relative"])
            target.parent.mkdir(parents=True, exist_ok=True)
            safe_target(context["public"], entry["relative"])
            temp = stage_file(entry["source"], target, entry["afterSha256"], transaction_id, journal, "publish")
            if optional_sha(target) != entry["beforeSha256"]:
                raise ValueError("Concurrent public edit after staging: " + entry["relative"])
            journal.event("replace-intent", relative=entry["relative"], target=str(target),
                          beforeSha256=entry["beforeSha256"], afterSha256=entry["afterSha256"],
                          backup=str(entry["backup"]) if entry["backup"] else None, temp=str(temp))
            attempted.append(entry)
            os.replace(temp, target)
            if sha(target) != entry["afterSha256"]:
                raise ValueError("Published target SHA mismatch: " + entry["relative"])
            applied.append({"relative": entry["relative"], "beforeSha256": entry["beforeSha256"],
                            "sha256": entry["afterSha256"]})
            journal.event("replace-completed", **applied[-1])
        for relative, expected in context["expectedFinalCore"].items():
            if sha(safe_target(context["public"], relative)) != expected:
                raise ValueError("Final 360-core verification failed: " + relative)
        for entry in context["entries"]:
            if sha(safe_target(context["public"], entry["relative"])) != entry["afterSha256"]:
                raise ValueError("Final publication file mismatch: " + entry["relative"])
        for path, expected in context["evidencePaths"].items():
            if sha(path) != expected:
                raise ValueError("QA evidence changed while publishing: " + str(path))
        receipt = {**summary, "status": "published", "passed": True, "finishedAt": utc_now(),
                   "changedFiles": len(applied), "addedFiles": sum(r["beforeSha256"] is None for r in applied),
                   "skippedIdenticalFiles": context["skips"], "files": applied,
                   "all360CoreHashesVerified": True, "legacyAssetsDeleted": 0,
                   "applicationsForceClosed": False}
        temp_errors = cleanup_temps(journal)
        if temp_errors:
            raise ValueError("Transaction temp cleanup requires review: " + str(temp_errors))
        write_json_atomic(transaction_dir / "receipt.json", receipt)
        write_json_atomic(context["work"] / "publication_receipt.json", receipt)
        journal.event("commit", changedFiles=len(applied))
    except BaseException as error:
        journal.event("failure", error=str(error), appliedCount=len(applied))
        restored, recovery_errors = rollback(context, attempted, transaction_id, journal)
        temp_errors = cleanup_temps(journal)
        receipt = {**summary, "status": "recovery-required" if recovery_errors else "rolled-back",
                   "passed": False, "finishedAt": utc_now(), "error": str(error), "applied": applied,
                   "rollback": restored, "recoveryErrors": recovery_errors, "tempCleanupErrors": temp_errors,
                   "applicationsForceClosed": False}
        write_json_atomic(transaction_dir / "receipt.json", receipt)
        write_json_atomic(context["work"] / "publication_receipt.json", receipt)
        print(json.dumps(receipt, ensure_ascii=False))
        return 4
    print(json.dumps(receipt, ensure_ascii=False))
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", default=DEFAULT_WORK)
    parser.add_argument("--plan", default="publication_plan.json")
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--preflight", action="store_true", help="read-only; report WPS/other sharing locks")
    modes.add_argument("--publish", action="store_true", help="apply reviewed SHA-bound plan with rollback")
    args = parser.parse_args()
    publication_started = False
    try:
        work = Path(args.work).resolve()
        plan_path = private_path(work, args.plan)
        context = prepare(work, plan_path)
        if args.preflight:
            result = {"status": "locked" if context["locked"] else "ready", "passed": not context["locked"],
                      "publicWritesPerformed": False, "privateWritesPerformed": False,
                      "checkedCoreFiles": 360, "checkedBaselineFiles": context["checkedBaselineFiles"],
                      "plannedChanges": len(context["changes"]), "skippedIdenticalFiles": context["skips"],
                      "lockedFiles": context["locked"], "applicationsForceClosed": False}
            print(json.dumps(result, ensure_ascii=False))
            return 3 if context["locked"] else 0
        publication_started = True
        return publish(context)
    except Exception as error:
        print(json.dumps({"status": "precondition-failed", "passed": False,
                          "error": str(error), "publicationAttemptStarted": publication_started,
                          "publicWritesPerformed": None if publication_started else False}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    sys.exit(main())

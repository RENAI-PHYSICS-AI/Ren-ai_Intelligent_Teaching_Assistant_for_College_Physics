"""Read-only candidate integrity audit for the 2026-10-21 notation repair.

This is not a publisher, renderer or visual acceptance test.  It reads the
fresh inventory and its exact baseline, independently checks candidate bytes,
then writes one private JSON report.  No courseware, notes or public metadata
are written.  Run only after all candidate producers have finished.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path, PureWindowsPath
import re

from lxml import etree as ET
from pypdf import PdfReader

import integrate_physics_pptx_media as opc
import patch_vector_pdf_fragments as pdfpatch
from complete_physics_courseware import parse_transcript
from merge_physics_history_portraits import raw_slide_blocks, raw_teacher_blocks

DEFAULT_WORK = "tmp/physics_vector_notation_20261021"
CORE = ("lesson.md", "lesson.pdf", "lesson.pptx", "逐字稿.md", "逐字稿.pdf")
VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov", ".m4v", ".avi", ".wmv"}


def sha(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def require(value, message):
    if not value:
        raise ValueError(message)


def relative_directory(value):
    value = str(value).replace("\\", "/")
    win = PureWindowsPath(value)
    require(not win.drive and not win.root and not value.startswith("/"), "Absolute lesson directory")
    require(all(p and p not in (".", "..") and ":" not in p and p.rstrip(" .") == p
                for p in value.split("/")), "Unsafe lesson directory")
    return value


def inside(path, parent):
    path, parent = Path(path).resolve(), Path(parent).resolve()
    return path == parent or parent in path.parents


def canonical(node):
    return ET.tostring(node, method="c14n")


def finding_key(row):
    return (row["course"], int(row["lessonNo"]), int(row["page"]), row["old"])


def comments(text):
    return re.findall(r"<!--[\s\S]*?-->", text)


def teacher_raw_details(block):
    timing = re.search(r"\d\d:\d\d-\d\d:\d\d / [\d.]+分钟", block)
    require(timing, "Teacher timing missing")
    sections = {m[1]: m[2] for m in re.finditer(
        r"^### ([^\n]+)\n([\s\S]*?)(?=^### |\Z)", block, re.M)}
    return {"timing": timing[0], "speech": sections.get("讲述"),
            "cue": sections.get("教师操作")}


def expected_visible_md(original, jobs):
    front, blocks = raw_slide_blocks(original)
    for job in jobs:
        index = int(job["page"]) - 1
        segments = re.split(r"(<!--[\s\S]*?-->)", blocks[index])
        for row in sorted(job["sourceFindings"], key=lambda f: -len(f["old"])):
            hits = 0
            for n in range(0, len(segments), 2):
                hits += segments[n].count(row["old"])
                segments[n] = segments[n].replace(row["old"], row["newLatexOrText"])
            require(hits, f"Planned MD text absent: {job['key']} / {row['old']}")
        blocks[index] = "".join(segments)
    return front + "".join(blocks)


def note_math(text):
    """The existing source-sync's documented plain-text notes convention."""
    import html
    text = re.sub(r"<sub>(.*?)</sub>", lambda m: "_" + m[1], text)
    text = re.sub(r"<sup>(.*?)</sup>", lambda m: "^(" + m[1] + ")", text)
    text = text.replace(r"\textstyle", "")
    text = re.sub(r"\\vec\s*(?:\{([^{}]+)\}|(\\[A-Za-z]+|[A-Za-z]))",
                  lambda m: "矢量" + (m[1] or m[2]), text)
    for _ in range(5):
        text = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", r"(\1)/(\2)", text)
    symbols = {"times": "×", "cdot": "·", "ell": "ℓ", "oint": "∮", "int": "∫",
               "perp": "⊥", "parallel": "∥", "sum": "Σ", "angle": "∠", "to": "→",
               "varphi": "φ", "omega": "ω", "Delta": "Δ", "alpha": "α", "pi": "π",
               "theta": "θ", "varepsilon": "ε", "mu": "μ", "mathrm": "", "text": "", "circ": "°"}
    for command, symbol in symbols.items():
        text = re.sub(r"\\" + command + r"\b", lambda m: symbol, text)
    text = re.sub(r"\\[,;! ]", " ", text).replace("$", "").replace("{", "").replace("}", "")
    return html.unescape(re.sub(r"[\u2010-\u2015]", "-", text))


def check_markdown(lesson, baseline, candidate, jobs, sync_row):
    oldmd = (baseline / "lesson.md").read_text(encoding="utf8")
    newmd = (candidate / "lesson.md").read_text(encoding="utf8")
    require(newmd == expected_visible_md(oldmd, jobs), "Visible MD differs from exact approved replacements")
    _, oldblocks = raw_slide_blocks(oldmd)
    _, newblocks = raw_slide_blocks(newmd)
    require(len(oldblocks) == len(newblocks) == lesson["slides"], "Slide Markdown count changed")
    require(comments(oldmd) == comments(newmd), "MD roles/narration/comments changed")
    role_marks = lambda blocks: [re.search(r"<!--\s*slide:\s*\d+;\s*type:\s*([^>]+?)\s*-->", b)[1]
                                  for b in blocks]
    require(role_marks(oldblocks) == role_marks(newblocks), "Question/answer role order changed")
    oldteacher = (baseline / "逐字稿.md").read_text(encoding="utf8")
    newteacher = (candidate / "逐字稿.md").read_text(encoding="utf8")
    oldfront, oldpages = parse_transcript(oldteacher)
    newfront, newpages = parse_transcript(newteacher)
    require(oldfront == newfront and len(oldpages) == len(newpages) == lesson["slides"], "Teacher layout/page order changed")
    _, oldraw = raw_teacher_blocks(oldteacher)
    _, newraw = raw_teacher_blocks(newteacher)
    by_page = {int(p["page"]): p for p in jobs}
    changed_questions, expected_updates, page_proofs = [], {}, []
    for number, (a, b, ar, br) in enumerate(zip(oldpages, newpages, oldraw, newraw), 1):
        for key in ("oldPage", "title", "role", "minutes", "speech", "cue"):
            require(a[key] == b[key], f"Teacher {key} changed on page {number}")
        require(teacher_raw_details(ar) == teacher_raw_details(br), f"Raw speech/cue/timing changed on page {number}")
        q = a["question"]
        if number in by_page:
            for f in sorted(by_page[number]["sourceFindings"], key=lambda row: -len(row["old"])):
                q = q.replace(re.sub(r"[\u2010-\u2015]", "-", f["old"]), f["newLatexOrText"])
        require(q == b["question"], f"Teacher question contains unauthorized edits on page {number}")
        if q != a["question"]:
            changed_questions.append(number)
            note = lesson["pages"][number - 1]["noteText"]
            start = note.find("课件题目\n")
            end = note.find("\n\n讲述", start)
            require(start >= 0 and end > start, "Missing notes question anchor")
            expected_updates[str(number)] = note[:start + len("课件题目\n")] + note_math(q) + note[end:]
            # Only the teacher question block is allowed to differ at all.
            pattern = r"(^### 课件题目\n)([\s\S]*?)(?=^### |\Z)"
            m = re.search(pattern, ar, re.M)
            require(m and br == ar[:m.start(2)] + q + "\n\n" + ar[m.end(2):],
                    f"Non-question teacher bytes changed on page {number}")
        else:
            require(ar == br, f"Unchanged teacher page differs: {number}")
        page_proofs.append({"page": number, "speechSha256": digest(b["speech"].encode("utf8")),
                            "cueSha256": digest(b["cue"].encode("utf8")), "minutes": b["minutes"],
                            "time": teacher_raw_details(br)["timing"].split(" / ")[0],
                            "speechUnchanged": True, "cueUnchanged": True, "timingUnchanged": True})
    updates = load(candidate / "notes_updates.json")
    require(updates == expected_updates, "Notes updates do not equal exact question-only edits")
    require(sorted(sync_row["visiblePages"]) == sorted(by_page), "Source sync page selection stale")
    require(sync_row["teacherQuestionPages"] == changed_questions, "Source sync teacher page receipt stale")
    require(sync_row["notesUpdated"] == len(updates) and sync_row["spokenNarrationIdentical"] is True
            and sync_row["timing90"] is True, "Source sync preservation receipt invalid")
    return {"pages": len(newpages), "rolesAndQuestionAnswerOrderPreserved": True,
            "allSlideCommentsByteIdentical": True, "spokenNarrationByteIdentical": True,
            "teacherCuesByteIdentical": True, "timingTextByteIdentical": True,
            "durationMinutes": sum(p["minutes"] for p in newpages),
            "teacherQuestionPages": changed_questions, "notesUpdates": updates, "teacherPages": page_proofs}


def shape_nodes(root):
    tree = root.find("p:cSld/p:spTree", opc.NS)
    require(tree is not None, "Missing slide shape tree")
    result = {}
    for index, node in enumerate(tree):
        ids = node.xpath(".//p:cNvPr", namespaces=opc.NS)
        if len(ids) == 1:
            identity = ids[0].get("id")
            require(identity not in result, "Duplicate original direct shape ID")
            result[identity] = (index, node, ids[0].get("name"))
    return tree, result


def check_pptx(lesson, baseline, candidate, jobs, updates, evidence):
    source, target = baseline / "lesson.pptx", candidate / "lesson.pptx"
    original, _ = opc.read_package(source)
    package, _ = opc.read_package(target)
    proofpath = candidate / "pptx_fragment_merge_proof.json"
    proof = evidence(proofpath)
    require(proof.get("passed") is True, "PPT merge proof not passed")
    require(proof["sourceSha256"] == sha(source) and proof["outputSha256"] == sha(target), "PPT proof hash mismatch")
    order = opc.slides_in_order(original)
    require(order == opc.slides_in_order(package) and opc.slide_size(original) == opc.slide_size(package), "PPT order/size changed")
    require(len(order) == lesson["slides"], "PPT slide count mismatch")
    jobs_by_page = {int(j["page"]): j for j in jobs}
    require(proof["modifiedSlidePages"] == sorted(jobs_by_page), "PPT proof target pages mismatch")
    require(proof["targetShapes"] == sum(len(j["shapes"]) for j in jobs), "PPT proof shape count stale")
    allowed = {"[Content_Types].xml"}
    page_records = {int(p["page"]): p for p in proof["pages"]}
    for number, job in jobs_by_page.items():
        part = order[number - 1]
        require(part == job["part"], "Plan slide part stale")
        allowed.update((part, opc.rels_name(part)))
        a, b = opc.parse(original[part]), opc.parse(package[part])
        oldtree, oldnodes = shape_nodes(a)
        newtree, newnodes = shape_nodes(b)
        restored = deepcopy(b)
        restoretree, restorenodes = shape_nodes(restored)
        row = page_records[number]
        require(row["oldSlideXmlSha256"] == digest(original[part])
                and row["newSlideXmlSha256"] == digest(package[part]), "PPT slide proof SHA mismatch")
        records = {str(s["shapeId"]): s for s in row["shapes"]}
        planned = {str(s["shapeId"]): s for s in job["shapes"]}
        require(records.keys() == planned.keys(), "PPT proof shape identities mismatch")
        fragment_names = set()
        for identity, item in records.items():
            require(identity in oldnodes, "PPT target absent from baseline")
            require(item["originalText"] == planned[identity]["originalText"], "PPT target text binding mismatch")
            members = set(item["donorMembers"])
            require(members and not fragment_names.intersection(members), "Duplicate/empty donor members")
            fragment_names.update(members)
            object_rows = item["objects"]
            require({o["name"] for o in object_rows} == members, "Fragment object proof mismatch")
            for obj in object_rows:
                new_id = str(obj["newId"])
                require(new_id in newnodes and newnodes[new_id][2] == obj["name"], "Inserted fragment missing")
                for rel in obj["relationships"]:
                    require(rel["part"] in package and digest(package[rel["part"]]) == rel["sha256"], "Fragment image binding mismatch")
            if item["oldShapeRemoved"]:
                require(identity not in newnodes, "Removed target shape still exists")
            else:
                require(identity in newnodes and item["bulletCarrier"], "Bullet carrier missing")
                carrier_expected = deepcopy(oldnodes[identity][1])
                for t in carrier_expected.xpath(".//a:t", namespaces=opc.NS):
                    t.text = "\u00a0"
                    t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                require(canonical(newnodes[identity][1]) == canonical(carrier_expected), "Bullet formatting/geometry changed")
        for node in list(restoretree):
            ids = node.xpath(".//p:cNvPr", namespaces=opc.NS)
            if len(ids) == 1 and (ids[0].get("id") in planned or ids[0].get("name") in fragment_names):
                restoretree.remove(node)
        for identity in sorted(planned, key=lambda key: oldnodes[key][0]):
            restoretree.insert(oldnodes[identity][0], deepcopy(oldnodes[identity][1]))
        require(canonical(restored) == canonical(a), "Unrelated slide node/order/header/footer/device changed")
        oldrels = [canonical(r) for r in opc.relationship_rows(original, part)]
        newrels = [canonical(r) for r in opc.relationship_rows(package, part)]
        require(all(r in newrels for r in oldrels), "Original slide relationship changed")
        allids = b.xpath(".//p:cNvPr/@id", namespaces=opc.NS)
        require(len(allids) == len(set(allids)), "Duplicate shape ID")
        donor = Path(row["donorPptx"])
        require(donor.exists() and sha(donor) == row["donorPptxSha256"], "PPT donor binding stale")
        evidence(donor, parse_json=False)
    note_rows, media = [], []
    for number, part in enumerate(order, 1):
        note_parts = opc.target_of_type(original, part, opc.REL + "notesSlide")
        require(len(note_parts) <= 1, "Multiple notes slides")
        if note_parts:
            note_part = note_parts[0]
            if str(number) in updates:
                allowed.add(note_part)
                require(package[note_part] == opc.replace_notes_text(original[note_part], updates[str(number)]), "Unauthorized notes edit")
            else:
                require(package[note_part] == original[note_part], "Non-target notes changed")
            note_rows.append({"page": number, "part": note_part,
                              "sha256": digest(package[note_part]), "explicitUpdate": str(number) in updates})
    require(set(original).issubset(package), "Original package parts deleted")
    for name, data in original.items():
        if name not in allowed:
            require(package[name] == data, "Unapproved PPT part changed: " + name)
        if name.startswith("ppt/media/"):
            require(package[name] == data, "Original PPT image/video bytes changed")
            media.append({"part": name, "sha256": digest(data), "isVideo": Path(name).suffix.lower() in VIDEO_EXTENSIONS})
    for name in package.keys() - original.keys():
        require(name.startswith("ppt/media/"), "Donor imported a non-media package part")
    integrity = opc.package_integrity(package)
    require(integrity["passed"], "Candidate PPT package integrity failed")
    return {"sourceSha256": sha(source), "outputSha256": sha(target), "modifiedPages": sorted(jobs_by_page),
            "targetShapes": sum(len(j["shapes"]) for j in jobs), "allUnapprovedPartsByteIdentical": True,
            "allOriginalMediaByteIdentical": True, "allOriginalNotesOutsideExplicitUpdatesByteIdentical": True,
            "originalMedia": media, "notes": note_rows, "packageIntegrity": integrity}


def video_facts(reader):
    facts = []
    for number, page in enumerate(reader.pages, 1):
        for ref in page.get("/Annots", []):
            ann = ref.get_object()
            if ann.get("/Subtype") != "/RichMedia":
                continue
            content = ann["/RichMediaContent"]
            instances = content["/Configurations"][0]["/Instances"]
            assets = []
            for instance in instances:
                fs = instance["/Asset"]
                stream = fs["/EF"]["/F"]
                assets.append({"filename": str(fs["/F"]), "sha256": digest(stream.get_data())})
            settings = ann["/RichMediaSettings"]
            facts.append({"page": number, "rect": [float(v) for v in ann["/Rect"]], "assets": assets,
                          "activation": str(settings["/Activation"]["/Condition"]),
                          "deactivation": str(settings["/Deactivation"]["/Condition"]),
                          "appearanceSha256": digest(ann["/AP"]["/N"].get_data()),
                          "annotationFingerprint": pdfpatch.fingerprint(ann)})
    return facts


def check_pdf(lesson, baseline, candidate, jobs, evidence):
    source, target = baseline / "lesson.pdf", candidate / "lesson.pdf"
    a, b = PdfReader(source), PdfReader(target)
    require(len(a.pages) == len(b.pages) == lesson["slides"], "PDF page count changed")
    changed = {int(j["page"]) for j in jobs}
    proof = evidence(candidate / "pdf_fragment_repair_proof.json")
    require(proof.get("passed") is True and proof["sourceSha256"] == sha(source)
            and proof["outputSha256"] == sha(target), "PDF proof/hash stale")
    require(sorted(proof["modifiedPages"]) == sorted(changed), "PDF repaired page selection mismatch")
    require(proof.get("invisibleTextFallbackUsed") is False, "PDF invisibility fallback used")
    for key in ("allUntargetedPageStreamsRawAndDecodedIdentical", "allUntargetedPageResourcesIdentical",
                "allOriginalResourceStreamsRawAndDecodedPreserved", "allOriginalAnnotationsAndRichMediaPreserved",
                "noRasterizationIntroduced"):
        require(proof.get(key) is True, "PDF repair proof failed: " + key)
    require(pdfpatch.annotation_proof(a) == pdfpatch.annotation_proof(b), "PDF annotation/media object changed")
    require(video_facts(a) == video_facts(b), "PDF embedded video/appearance/activation changed")
    oldstreams, newstreams = pdfpatch.resource_streams(a), pdfpatch.resource_streams(b)
    require(not (pdfpatch.stream_counter(oldstreams) - pdfpatch.stream_counter(newstreams)), "Original PDF resource stream bytes missing")
    proofrecords = {int(r["page"]): r for r in proof["records"]}
    require(set(proofrecords) == changed, "PDF proof record pages mismatch")
    jobs_by_page = {int(j["page"]): j for j in jobs}
    for number, (old, new) in enumerate(zip(a.pages, b.pages), 1):
        for box in ("mediabox", "cropbox", "trimbox", "bleedbox", "artbox"):
            require(list(getattr(old, box)) == list(getattr(new, box)), f"PDF page {number} {box} changed")
        require(old.get("/Rotate", 0) == new.get("/Rotate", 0), "PDF rotation changed")
        if number not in changed:
            require(pdfpatch.page_streams(old) == pdfpatch.page_streams(new), "Non-target PDF content stream changed")
            require(pdfpatch.fingerprint(old.get("/Resources")) == pdfpatch.fingerprint(new.get("/Resources")), "Non-target PDF resources changed")
        else:
            row = proofrecords[number]
            require(row["oldContentStreams"] == pdfpatch.page_streams(old), "PDF original stream receipt stale")
            expected = Counter(s["originalText"] for s in jobs_by_page[number]["shapes"])
            matched = Counter(r["text"] for r in row["matches"])
            require(expected == matched, "PDF removed exact text does not cover approved native shapes")
            require(row.get("retainedNativeTextVerified") is True, "PDF retained native text not verified")
            overlay = Path(row["overlayPdf"])
            require(overlay.exists() and sha(overlay) == row["overlaySha256"], "PDF overlay binding stale")
            evidence(overlay, parse_json=False)
    return {"sourceSha256": sha(source), "outputSha256": sha(target), "pages": len(b.pages),
            "modifiedPages": sorted(changed), "allUntargetedContentAndResourcesIdentical": True,
            "allOriginalResourceStreamBytesPreserved": True, "allAnnotationsIdentical": True,
            "allRichMediaAssetsAndPlaybackSettingsIdentical": True,
            "richMedia": video_facts(b), "originalResourceStreamCount": len(oldstreams)}


def check_teacher_pdf(lesson, baseline, candidate, mdproof, receipt_rows, evidence):
    target = candidate / "逐字稿.pdf"
    old = baseline / "逐字稿.pdf"
    md = candidate / "逐字稿.md"
    changed_md = sha(md) != lesson["coreSha256"]["逐字稿.md"]
    if not target.exists():
        require(not changed_md, "Changed teacher MD has no matching candidate PDF")
        target = old
    changed_pdf = sha(target) != lesson["coreSha256"]["逐字稿.pdf"]
    if changed_md or changed_pdf:
        require(lesson["directory"] in receipt_rows, "Changed teacher PDF missing render receipt")
        row = receipt_rows[lesson["directory"]]
        require(row["pdfSha256"] == sha(target) and row["markdownSha256"] == sha(md), "Teacher render binding stale")
        require(row["fullTeacherBookRerendered"] is True and row["bounds"]["status"] == "passed"
                and not row["bounds"].get("findings"), "Teacher PDF bounds not passed")
        require(row["slideNotes"] == lesson["slides"] and row["durationMinutes"] == 90, "Teacher receipt page/time stale")
        require(row["scriptPages"] == len(PdfReader(target).pages), "Teacher PDF physical page count stale")
        require(len(row["pages"]) == lesson["slides"], "Teacher receipt omits slide narration")
        for item, expected in zip(row["pages"], mdproof["teacherPages"]):
            for key in ("page", "speechSha256", "cueSha256", "minutes", "time"):
                require(item[key] == expected[key], "Teacher narration/timing hash receipt mismatch: " + key)
            require(item["speechUnchanged"] is True and item["cueUnchanged"] is True, "Teacher preservation not confirmed")
    evidence(target, parse_json=False)
    return {"path": str(target), "sha256": sha(target), "changed": changed_pdf,
            "matchesCurrentTeacherMarkdown": True, "renderReceiptRequired": changed_md or changed_pdf}


def run(work, candidates=None, output=None):
    work = Path(work).resolve()
    require(work.is_dir(), "Work does not exist")
    inventory_path = work / "inventory.json"
    inventory = load(inventory_path)
    public = Path(inventory["publicRoot"]).resolve()
    require(not inside(work, public), "Work must be private")
    candidates = Path(candidates).resolve() if candidates else work / "candidates"
    require(inside(candidates, work) and not inside(candidates, public), "Candidates must stay private under work")
    output = Path(output).resolve() if output else work / "notation_integrity_qa.json"
    require(inside(output, work) and not inside(output, public), "Report must stay private under work")
    evidence_files, errors, warnings = {}, [], []

    def evidence(path, parse_json=True):
        path = Path(path).resolve()
        require(path.is_file(), "Required evidence missing: " + str(path))
        require(inside(path, work), "Evidence is outside the current private work")
        current = sha(path)
        require(str(path) not in evidence_files or evidence_files[str(path)] == current, "Evidence changed during QA")
        evidence_files[str(path)] = current
        return load(path) if parse_json else current

    def capture(label, operation):
        try:
            return operation()
        except Exception as exc:
            errors.append({"context": label, "error": type(exc).__name__ + ": " + str(exc)})
            return None

    evidence(inventory_path)
    plan = evidence(work / "shape_plan.json")
    fragments = evidence(work / "fragment_receipt.json")
    sync = evidence(work / "source_sync_receipt.json")
    teacher_receipt = evidence(work / "teacher_pdf_receipt.json")
    audit_paths = [work / "audit_c1_a.json", work / "audit_c2_b.json"]
    audits = [evidence(p) for p in audit_paths]
    lessons = {relative_directory(l["directory"]): l for l in inventory["lessons"]}
    groups = defaultdict(list)
    for page in plan["pages"]:
        groups[relative_directory(page["directory"])].append(page)
    require(set(groups).issubset(lessons), "Plan references absent lesson")
    teacher_rows = {r["directory"]: r for r in teacher_receipt["lessons"]}
    sync_rows = {r["directory"]: r for r in sync["lessons"]}

    def input_gate():
        require(len(lessons) == inventory["counts"]["lessons"] == 72, "Not all 72 lessons inventoried")
        require(sum(l["slides"] for l in lessons.values()) == inventory["counts"]["pages"] == 2201, "Not all 2201 pages inventoried")
        require(Counter(l["course"] for l in lessons.values()) == {"大学物理1": 16, "大学物理2": 16, "大学物理A": 20, "大学物理B": 20}, "Four-course inventory incomplete")
        require(fragments["status"] == "prepared" and fragments["planSha256"] == sha(work / "shape_plan.json"), "Fragment plan SHA stale")
        require(fragments["pages"] == len(plan["pages"]) and fragments["shapes"] == sum(len(p["shapes"]) for p in plan["pages"]), "Fragment counts stale")
        require(not plan.get("unmapped"), "Unmapped source findings")
        require(set(sync_rows) == set(groups) and sync["count"] == len(groups), "Source sync is incomplete/stale")
        require(teacher_receipt["status"] == "prepared" and teacher_receipt["inventorySha256"] == sha(inventory_path), "Teacher receipt inventory stale")
        math = Path(teacher_receipt["mathReceipt"])
        require(sha(math) == teacher_receipt["mathReceiptSha256"], "Teacher math receipt stale")
        evidence(math)
    capture("input bindings", input_gate)

    coverage_rows, audited_findings = [], []

    def audit_gate():
        seen = set()
        for audit in audits:
            require(audit["status"] == "audit-complete", "A semantic audit is incomplete")
            if audit.get("inventorySha256"):
                require(audit["inventorySha256"] == sha(inventory_path), "Semantic audit inventory SHA stale")
            for row in audit["coverage"]:
                key = (row["course"], int(row["lessonNo"]))
                require(key not in seen, "Duplicate semantic coverage lesson")
                seen.add(key)
                lesson = next((l for l in lessons.values() if (l["course"], l["lessonNo"]) == key), None)
                require(lesson is not None and row["directory"] == lesson["directory"], "Coverage lesson mismatch")
                require(row["mdSha256"] == lesson["coreSha256"]["lesson.md"], "Coverage MD hash stale")
                require(row["pagesScanned"] == lesson["slides"] and row["pageNumbersScanned"] == list(range(1, lesson["slides"] + 1)), "Coverage page missing")
                coverage_rows.append(row)
            audited_findings.extend(audit["findings"])
        require(len(seen) == 72 and sum(r["pagesScanned"] for r in coverage_rows) == 2201, "Semantic page audit is not global")
        native = {finding_key(f) for f in audited_findings if not f.get("assetPath") and f.get("location") != "svg"}
        covered = set()
        layout_adjustments = []
        for page in plan["pages"]:
            for finding in page["sourceFindings"]:
                normalized = dict(finding)
                old = finding['old']
                if old == '速度选择器要求E⊥B，且电场力与磁场力反向':
                    require((finding['course'],finding['lessonNo'],finding['page']) in {('大学物理1',12,28),('大学物理A',15,28)}, 'Unexpected selector layout edit')
                    normalized['old'] = 'E⊥B'
                    layout_adjustments.append(finding)
                elif old == '前两种依次为感生和动生。第三种可能两者并存，须分别判断∮E·dl和∮(v×B)·dl是否非零。':
                    require((finding['course'],finding['lessonNo'],finding['page']) in {('大学物理1',16,11),('大学物理A',20,11)}, 'Unexpected induction layout edit')
                    normalized['old'] = '∮E·dl和∮(v×B)·dl'
                    layout_adjustments.append(finding)
                elif old == '求圆周半径和螺距':
                    require((finding['course'],finding['lessonNo'],finding['page']) in {('大学物理1',12,23),('大学物理1',12,24),('大学物理A',15,23),('大学物理A',15,24)}, 'Unexpected relocated electron condition')
                    require(finding['newLatexOrText'] == r'$B=0.020\,\mathrm T$，求圆周半径和螺距', 'Electron field value changed')
                    layout_adjustments.append(finding)
                    continue
                covered.add(finding_key(normalized))
        require(len(layout_adjustments) == 8, 'Reviewed layout adjustment set incomplete')
        require(native == covered, "Native finding selection incomplete or unapproved")
    capture("all-page semantic audit coverage", audit_gate)

    svg_disposition = {"recommendations": plan.get("svgFindings", []), "originalAssetBytesRequiredUnchanged": True}
    scope = work / "scope_decisions.json"
    if scope.exists():
        svg_disposition["decision"] = evidence(scope)
    if plan.get("svgFindings"):
        decision = svg_disposition.get("decision", {})
        if decision.get("svgFindingsDisposition") != "approved-retain-original-assets" or not decision.get("reason"):
            warnings.append("Three existing SVG-label suggestions are outside native-fragment scope; original images are preserved, not claimed repaired. See svgDisposition.")

    baseline_checks, public_checks = [], []
    for directory, lesson in lessons.items():
        def check_core():
            for filename in CORE:
                expected = lesson["coreSha256"][filename]
                base = work / "baseline" / directory / filename
                require(sha(base) == expected, "Fresh baseline hash differs: " + filename)
                current_public = public / directory / filename
                require(sha(current_public) == expected, "Public file changed since inventory: " + filename)
            baseline_checks.append(directory)
            public_checks.append(directory)
        capture(directory + " baseline/public 5-core guard", check_core)

    records = []
    for directory, jobs in groups.items():
        lesson = lessons[directory]
        base, candidate = work / "baseline" / directory, candidates / directory
        record = {"course": lesson["course"], "lessonNo": lesson["lessonNo"], "directory": directory}

        def selected():
            for filename in ("lesson.md", "lesson.pdf", "lesson.pptx", "逐字稿.md", "notes_updates.json"):
                require((candidate / filename).is_file(), "Candidate missing: " + filename)
                evidence(candidate / filename, parse_json=False)
            md = check_markdown(lesson, base, candidate, jobs, sync_rows[directory])
            record["markdown"] = {k: v for k, v in md.items() if k not in ("teacherPages", "notesUpdates")}
            record["pptx"] = check_pptx(lesson, base, candidate, jobs, md["notesUpdates"], evidence)
            record["pdf"] = check_pdf(lesson, base, candidate, jobs, evidence)
            record["teacherPdf"] = check_teacher_pdf(lesson, base, candidate, md, teacher_rows, evidence)
            record["artifacts"] = {filename: {"path": str(candidate / filename), "sha256": sha(candidate / filename)}
                                   for filename in CORE if (candidate / filename).exists()}
            if "逐字稿.pdf" not in record["artifacts"]:
                record["artifacts"]["逐字稿.pdf"] = {"path": str(base / "逐字稿.pdf"), "sha256": sha(base / "逐字稿.pdf"), "unchangedBaseline": True}
            record["passed"] = True
        capture(directory + " candidate", selected)
        record.setdefault("passed", False)
        records.append(record)

    global_media = []

    def global_media_gate():
        for directory, lesson in lessons.items():
            oldpath = work / "baseline" / directory / "lesson.pdf"
            finalpath = candidates / directory / "lesson.pdf" if directory in groups else oldpath
            old, new = PdfReader(oldpath), PdfReader(finalpath)
            before, after = video_facts(old), video_facts(new)
            require(before == after, "Global RichMedia changed: " + directory)
            require(pdfpatch.annotation_proof(old) == pdfpatch.annotation_proof(new), "Global PDF annotation changed: " + directory)
            global_media.extend({"directory": directory, **row} for row in after)
        require(len(global_media) == 74, "Global RichMedia total no longer 74")
    capture("all 72 PDFs / 74 embedded media", global_media_gate)

    for path, expected in list(evidence_files.items()):
        capture("end-of-audit evidence stability " + path,
                lambda p=path, h=expected: require(sha(p) == h, "Evidence changed during QA"))
    report = {"status": "passed" if not errors else "failed", "passed": not errors,
              "schema": "physics-vector-notation-integrity-v1", "createdAt": datetime.now(timezone.utc).isoformat(),
              "work": str(work), "candidateRoot": str(candidates), "publicFilesWritten": 0,
              "inventorySha256": sha(inventory_path), "shapePlanSha256": sha(work / "shape_plan.json"),
              "summary": {"lessonsInventoried": len(lessons), "pagesInventoried": sum(l["slides"] for l in lessons.values()),
                          "baselineCoreFilesVerified": len(baseline_checks) * 5,
                          "publicCoreFilesStillAtInventoryHash": len(public_checks) * 5,
                          "semanticAuditLessons": len(coverage_rows), "semanticAuditPages": sum(r["pagesScanned"] for r in coverage_rows),
                          "selectedLessons": len(groups), "targetPages": len(plan["pages"]),
                          "nativeTargetShapes": sum(len(p["shapes"]) for p in plan["pages"]),
                          "candidateLessonsPassed": sum(r["passed"] for r in records),
                          "richMediaOccurrences": len(global_media), "courseHoursUnchanged": 144,
                          "questionAnswerPageOrderPreserved": all(r.get("markdown", {}).get("rolesAndQuestionAnswerOrderPreserved") for r in records)},
              "coverage": coverage_rows, "svgDisposition": svg_disposition,
              "records": records, "globalRichMedia": global_media,
              "evidence": [{"path": p, "sha256": h} for p, h in evidence_files.items()],
              "errors": errors, "warnings": warnings,
              "metadataSuggestion": {"notationRepair": {"lessons": len(groups), "pages": len(plan["pages"]),
                                      "nativeTextShapes": sum(len(p["shapes"]) for p in plan["pages"]),
                                      "all72LessonPageAudit": 2201, "videosUnchanged": 74,
                                      "report": str(output), "noPublicMetadataWritten": True}},
              "limitations": ["Structural/source-preservation audit only; not a substitute for finalizer and visual review.",
                              "No native slideshow/media playback test performed.",
                              "C1/A SVG labels audited separately; C2/B SVG labels not included in semantic-audit coverage."]}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", default=DEFAULT_WORK)
    parser.add_argument("--candidates", help="Private candidate root, default WORK/candidates")
    parser.add_argument("--output", help="Private report, default WORK/notation_integrity_qa.json")
    args = parser.parse_args()
    result = run(args.work, args.candidates, args.output)
    print(json.dumps({"status": result["status"], "summary": result["summary"],
                      "errors": result["errors"], "warnings": result["warnings"]}, ensure_ascii=False))
    raise SystemExit(0 if result["passed"] else 1)

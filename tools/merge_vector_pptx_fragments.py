"""Transplant only named Artifact-authored notation fragments. Private outputs.

Reads shape_plan.json, fragment_receipt.json and inventory.json under --work.
Never authors a full lesson, changes an original picture, publishes, or
overwrites an existing PPTX. The caller owns artifact markers, finalization,
full-page rendering, teacher Markdown synchronization and publication.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
from copy import deepcopy
import hashlib
import json
from pathlib import Path, PureWindowsPath
import posixpath
import re
import zipfile

from lxml import etree as ET
import integrate_physics_pptx_media as opc

DEFAULT_WORK = "tmp/physics_vector_notation_20261021"
PUBLIC = Path("D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/"
              "大学物理与实验/01_大学物理/05_个人维护课件/new").resolve()
RATTR = "{" + opc.R + "}"


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def require(value, message):
    if not value:
        raise ValueError(message)


def private(work, value):
    path = Path(value)
    if not path.is_absolute():
        existing = path.resolve()
        path = existing if existing == work or work in existing.parents else work / path
    path = path.resolve()
    require(path != work and work in path.parents, "Path escapes private work: " + str(path))
    require(path != PUBLIC and PUBLIC not in path.parents, "Public writes are forbidden")
    return path


def directory(value):
    require(isinstance(value, str) and bool(value), "Missing relative directory")
    normalized = value.replace("\\", "/")
    windows = PureWindowsPath(normalized)
    require(not windows.drive and not windows.root and not normalized.startswith("/"), "Absolute course directory")
    require(all(part not in ("", ".", "..") and part.rstrip(" .") == part and ":" not in part
                for part in normalized.split("/")), "Unsafe course directory")
    return normalized


def canonical(node):
    return ET.tostring(node, method="c14n")


def cnv(node):
    values = node.xpath(".//p:cNvPr", namespaces=opc.NS)
    require(len(values) == 1, "Fragments must be ungrouped native text/pictures")
    return values[0]


def shape_text(shape):
    """Match the fresh inventory's paragraph/explicit-break extraction exactly."""
    body = shape.find("p:txBody", opc.NS)
    require(body is not None, "Original target is not native text")
    result = ""
    for paragraph in body.findall("a:p", opc.NS):
        value = ""
        for child in paragraph:
            if child.tag == "{" + opc.A + "}br":
                value += "\n"
                continue
            text = child.find("a:t", opc.NS)
            if text is not None:
                value += text.text or ""
        if result:
            result += "\n"
        result += value
    return result


def has_bullet(shape):
    return bool(shape.xpath("./p:txBody/a:p/a:pPr/a:buChar | ./p:txBody/a:p/a:pPr/a:buAutoNum | ./p:txBody/a:p/a:pPr/a:buBlip",
                           namespaces=opc.NS))


def make_bullet_carrier(shape):
    """Keep original geometry, all bullet/paragraph/run properties and breaks."""
    old = deepcopy(shape)
    texts = shape.xpath("./p:txBody/a:p//a:t", namespaces=opc.NS)
    require(texts, "Bullet carrier has no native text runs")
    for text in texts:
        text.text = "\u00a0"
        text.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    # Verify that replacing only the literal a:t values reconstructs old shape.
    restored = deepcopy(shape)
    for previous, current in zip(old.xpath(".//a:t", namespaces=opc.NS), restored.xpath(".//a:t", namespaces=opc.NS)):
        current.text = previous.text
        key = "{http://www.w3.org/XML/1998/namespace}space"
        if key in previous.attrib:
            current.set(key, previous.get(key))
        else:
            current.attrib.pop(key, None)
    require(canonical(restored) == canonical(old), "Bullet properties/geometry changed")
    return {"method": "original-NBSP-bullet-carrier", "textRunsCleared": len(texts),
            "allOriginalParagraphAndRunPropertiesPreserved": True,
            "originalShapeSha256": opc.sha(canonical(old)), "carrierShapeSha256": opc.sha(canonical(shape))}


def no_external_target_references(root, shape):
    identity = cnv(shape).get("id")
    for node in root.iter():
        if node is shape or shape in node.iterancestors():
            continue
        if node.get("spid") == identity or (ET.QName(node).localname in ("stCxn", "endCxn") and node.get("id") == identity):
            raise ValueError("Removed native shape is referenced by timing/connector: " + identity)


def target_frame(shape):
    xfrm = shape.find("p:spPr/a:xfrm", opc.NS)
    require(xfrm is not None, "Target has no original transform")
    off, ext = xfrm.find("a:off", opc.NS), xfrm.find("a:ext", opc.NS)
    return [int(off.get("x")) / 9525, int(off.get("y")) / 9525,
            int(ext.get("cx")) / 9525, int(ext.get("cy")) / 9525]


def original_rows_preserved(before, after):
    original = {row.get("Id"): canonical(row) for row in before}
    current = {row.get("Id"): canonical(row) for row in after}
    return all(current.get(key) == value for key, value in original.items())


def import_fragment(node, donor_part, donor_rels, graph, package, target_part, target_rels, next_id):
    fragment = deepcopy(node)
    identity = cnv(fragment)
    donor_id = identity.get("id")
    identity.set("id", str(next_id))
    bindings = []
    for element in fragment.iter():
        for key, rid in list(element.attrib.items()):
            if not key.startswith(RATTR):
                continue
            require(rid in donor_rels, "Missing donor fragment relationship " + rid)
            relation = donor_rels[rid]
            require(relation.get("Type") == opc.REL + "image" and relation.get("TargetMode") != "External",
                    "Only internal fragment image relationships may be transplanted")
            source = opc.resolve_target(donor_part, relation.get("Target", ""))
            require(source.startswith("ppt/media/"), "Non-image donor graph source")
            imported = graph.copy(source)
            new_rid = opc.add_relation(target_rels, opc.REL + "image",
                posixpath.relpath(imported, posixpath.dirname(target_part)), "rIdNotationFragment")
            element.set(key, new_rid)
            bindings.append({"element": ET.QName(element).localname, "attribute": ET.QName(key).localname,
                             "donorRelationship": rid, "relationship": new_rid,
                             "donorPart": source, "part": imported, "sha256": opc.sha(package[imported])})
    return fragment, {"name": identity.get("name"), "originalDonorId": donor_id,
                      "newId": next_id, "relationships": bindings}


def validate_page_binding(page, record, lesson):
    require(record.get("status") == "prepared" and record.get("bulletGenerated") is False,
            "Donor page is unprepared or generated extra bullets")
    require(record["course"] == page["course"] == lesson["course"] and
            record["lessonNo"] == page["lessonNo"] == lesson["lessonNo"] and record["page"] == page["page"],
            "Page/course/lesson donor binding differs")
    original = lesson["pages"][page["page"] - 1]
    require(original["page"] == page["page"] and original["part"] == page["part"], "Inventory part/order binding differs")
    expected = {str(shape["shapeId"]): shape for shape in page["shapes"]}
    layouts = {str(shape["shapeId"]): shape for shape in record["shapes"]}
    require(len(expected) == len(page["shapes"]) and set(expected) == set(layouts), "Target shape coverage differs")
    invent = {str(shape["id"]): shape for shape in original["shapes"]}
    for identity, planned in expected.items():
        require(identity in invent and planned["originalText"] == invent[identity]["text"] and
                planned["name"] == invent[identity]["name"], "Native target text/name differs from inventory")
        require(layouts[identity]["bulletGenerated"] is False and layouts[identity]["memberNames"], "Missing donor fragment members")
    members = [name for shape in record["shapes"] for name in shape["memberNames"]]
    require(len(members) == len(set(members)) and set(members) == set(record["memberNames"]), "Donor member name disagreement")
    return expected, layouts, original


def merge_lesson(work, lesson, jobs, frozen):
    relative = directory(lesson["directory"])
    source = private(work, "baseline/" + relative + "/lesson.pptx")
    destination = private(work, "candidates/" + relative + "/lesson.pptx")
    require(not destination.exists(), "Refuse to overwrite private candidate: " + str(destination))
    require(sha(source) == lesson["coreSha256"]["lesson.pptx"], "Baseline PPTX SHA changed")
    original, infos = opc.read_package(source)
    package = dict(original)
    require(opc.package_integrity(original)["passed"], "Baseline package integrity failed")
    ordered = opc.slides_in_order(original)
    require(len(ordered) == lesson["slides"], "Inventory/source slide count differs")
    allowed, changed_pages, page_records = {"[Content_Types].xml"}, set(), []
    for page, record in sorted(jobs, key=lambda pair: pair[0]["page"]):
        expected, layouts, inventoried = validate_page_binding(page, record, lesson)
        number, part = page["page"], page["part"]
        require(number not in changed_pages and ordered[number - 1] == part, "Repeated/misordered target page")
        changed_pages.add(number)
        donor_path = private(work, record["pptx"])
        require(sha(donor_path) == record["pptxSha256"] == record["sha256"]["pptx"], "Donor PPTX SHA differs")
        frozen[donor_path] = sha(donor_path)
        donor, _ = opc.read_package(donor_path)
        donor_order = opc.slides_in_order(donor)
        require(len(donor_order) == 1 and opc.slide_size(donor) == opc.slide_size(original), "Donor size/count differs")
        donor_part = donor_order[0]
        donor_root = opc.parse(donor[donor_part])
        donor_tree = donor_root.find("p:cSld/p:spTree", opc.NS)
        donor_shapes = {}
        for item in donor_tree:
            if ET.QName(item).localname in ("nvGrpSpPr", "grpSpPr"):
                continue
            require(ET.QName(item).localname in ("sp", "pic"), "Unsupported donor object type")
            name = cnv(item).get("name")
            require(name not in donor_shapes, "Duplicate donor object name")
            donor_shapes[name] = item
        require(set(donor_shapes) == set(record["memberNames"]), "Donor has missing/extra page members")
        root = opc.parse(original[part])
        tree = root.find("p:cSld/p:spTree", opc.NS)
        original_root = deepcopy(root)
        source_shapes = {node.get("id"): node.getparent().getparent()
                         for node in root.xpath(".//p:sp/p:nvSpPr/p:cNvPr", namespaces=opc.NS)}
        source_positions = {identity: tree.index(shape) for identity, shape in source_shapes.items()
                            if shape.getparent() is tree}
        all_ids = [int(node.get("id")) for node in root.xpath(".//p:cNvPr", namespaces=opc.NS)]
        next_id = max(all_ids, default=0) + 1
        old_names = {node.get("name") for node in root.xpath(".//p:cNvPr", namespaces=opc.NS)}
        require(not old_names.intersection(donor_shapes), "New fragment name collides with an original object")
        relspart = opc.rels_name(part)
        rels = opc.parse(original[relspart])
        old_rels = deepcopy(rels)
        donor_rels = {row.get("Id"): row for row in opc.relationship_rows(donor, donor_part)}
        graph = opc.DonorParts(package, donor, opc.sha((record["pptxSha256"] + page["key"]).encode())[:14])
        modifications, inserted, originals_saved = [], [], []
        for planned in page["shapes"]:
            identity = str(planned["shapeId"])
            require(identity in source_shapes, "Native target shape ID missing")
            shape = source_shapes[identity]
            require(shape.getparent() is tree, "Grouped target needs explicit coordinate handling")
            require(shape_text(shape) == planned["originalText"] and cnv(shape).get("name") == planned["name"], "Original native text/name changed")
            require(all(abs(a - float(b)) < 1e-5 for a, b in zip(target_frame(shape), planned["frame"])), "Original shape geometry changed")
            require(has_bullet(shape) == bool(planned["paragraph"]["bullet"]), "Bullet policy differs from actual shape")
            originals_saved.append((identity, deepcopy(shape), source_positions[identity]))
            index = tree.index(shape)
            bullet = has_bullet(shape)
            carrier = make_bullet_carrier(shape) if bullet else None
            if bullet:
                index += 1
            else:
                no_external_target_references(root, shape)
                tree.remove(shape)
            members = layouts[identity]["memberNames"]
            object_rows = []
            for name in members:
                require(name.startswith("notation-" + identity + "-"), "Fragment belongs to a different target shape")
                fragment, proof = import_fragment(donor_shapes[name], donor_part, donor_rels, graph, package, part, rels, next_id)
                next_id += 1
                tree.insert(index, fragment)
                index += 1
                inserted.append(fragment)
                object_rows.append(proof)
            modifications.append({"shapeId": identity, "name": planned["name"], "originalText": planned["originalText"],
                                  "bulletCarrier": carrier, "oldShapeRemoved": not bullet,
                                  "donorMembers": members, "objects": object_rows})
        # Reconstruct the original slide to prove all other object XML,
        # ordering, device drawings, header/footer, timing and geometry stayed.
        restored = deepcopy(root)
        restored_tree = restored.find("p:cSld/p:spTree", opc.NS)
        new_names = set(record["memberNames"])
        for item in list(restored_tree):
            if ET.QName(item).localname not in ("sp", "pic"):
                continue
            if cnv(item).get("name") in new_names or cnv(item).get("id") in expected:
                restored_tree.remove(item)
        for identity, saved, old_index in sorted(originals_saved, key=lambda row: row[2]):
            restored_tree.insert(old_index, saved)
        require(canonical(restored) == canonical(original_root), "Unrelated original slide XML changed")
        require(original_rows_preserved(old_rels, rels), "Original slide relationship changed")
        require(all(name.startswith("ppt/media/") for name in graph.copied), "Donor graph included a slide/master/non-media part")
        graph.update_content_types()
        for source_part in graph.copied:
            require(package[graph.mapping[source_part]] == donor[source_part], "Imported image payload changed")
        package[part] = opc.xml_bytes(root)
        package[relspart] = opc.xml_bytes(rels)
        allowed.update((part, relspart))
        ids = [node.get("id") for node in root.xpath(".//p:cNvPr", namespaces=opc.NS)]
        require(len(ids) == len(set(ids)), "Duplicate native shape ID after transplantation")
        page_records.append({"key": page["key"], "page": number, "part": part,
            "oldSlideXmlSha256": opc.sha(original[part]), "newSlideXmlSha256": opc.sha(package[part]),
            "originalNonTargetShapeGeometryAndXmlPreserved": True, "originalRelationshipsPreserved": True,
            "donorPptx": str(donor_path), "donorPptxSha256": record["pptxSha256"],
            "importedImageParts": {old: {"part": new, "sha256": opc.sha(package[new])}
                                   for old, new in graph.mapping.items() if old in graph.copied},
            "shapes": modifications})

    updates_path = private(work, "candidates/" + relative + "/notes_updates.json")
    updates, note_records = {}, []
    if updates_path.exists():
        raw = load(updates_path)
        require(isinstance(raw, dict), "notes_updates must be a page-number/full-notesText object")
        for key, text in raw.items():
            require(re.fullmatch(r"[1-9][0-9]*", str(key)) and isinstance(text, str), "Invalid notes update")
            number = int(key)
            require(1 <= number <= len(ordered) and "\r" not in text, "Invalid notes page or CR text")
            updates[number] = text
        frozen[updates_path] = sha(updates_path)
    for number, part in enumerate(ordered, 1):
        notes = opc.target_of_type(original, part, opc.REL + "notesSlide")
        require(len(notes) == 1, "Source slide must have one existing notes part")
        note = notes[0]
        if number in updates and opc.extract_notes_text(original[note]) != updates[number]:
            package[note] = opc.replace_notes_text(original[note], updates[number])
            allowed.add(note)
        require(note in package and opc.target_of_type(package, note, opc.REL + "slide") == [part], "Notes part/backlink changed")
        require(number not in updates or opc.extract_notes_text(package[note]) == updates[number], "Notes text update differs")
        note_records.append({"page": number, "part": note, "explicitUpdateRequested": number in updates,
                             "byteIdentical": package[note] == original[note],
                             "oldSha256": opc.sha(original[note]), "sha256": opc.sha(package[note])})
    integrity = opc.package_integrity(package)
    require(integrity["passed"], "Merged package integrity failed: " + repr(integrity["errors"]))
    require(opc.slides_in_order(package) == ordered and opc.slide_size(package) == opc.slide_size(original), "Slide order/count/size changed")
    require(all(name in package for name in original), "Original ZIP part removed")
    require(all(package[name] == data for name, data in original.items() if name not in allowed), "Unapproved original ZIP part changed")
    require(all(package[name] == data for name, data in original.items() if name.startswith("ppt/media/")), "Original image/video bytes changed")
    for path, expected in frozen.items():
        require(sha(path) == expected, "Frozen plan/donor input changed during assembly")
    require(sha(source) == lesson["coreSha256"]["lesson.pptx"], "Baseline changed during assembly")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(source) as source_zip:
        comment = source_zip.comment
    with zipfile.ZipFile(destination, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as out:
        out.comment = comment
        for name, data in package.items():
            out.writestr(deepcopy(infos[name]) if name in infos else name, data)
    reopened, _ = opc.read_package(destination)
    require(all(reopened[name] == data for name, data in package.items()), "Written ZIP payload differs")
    require(opc.package_integrity(reopened)["passed"], "Written package integrity failed")
    original_part_proofs = [{"part": name, "oldSha256": opc.sha(data), "sha256": opc.sha(reopened[name]),
                            "byteIdentical": reopened[name] == data, "allowedTargetPart": name in allowed}
                           for name, data in original.items()]
    video_proofs = [row for row in original_part_proofs if re.search(r"\.(mp4|m4v|mov|webm|avi|wmv|mpeg)$", row["part"], re.I)]
    proof = {"passed": True, "course": lesson["course"], "lessonNo": lesson["lessonNo"], "directory": relative,
        "sourcePptx": str(source), "sourceSha256": lesson["coreSha256"]["lesson.pptx"],
        "outputPptx": str(destination), "outputSha256": sha(destination), "slideCount": len(ordered),
        "modifiedSlidePages": sorted(changed_pages), "targetShapes": sum(len(p["shapes"]) for p in page_records),
        "slideOrderAndSizeUnchanged": True, "allOriginalPartsRetained": True,
        "allUnapprovedOriginalPartsByteIdentical": True, "allOriginalImageAndVideoBytesPreserved": True,
        "allNonTargetSlideXmlByteIdentical": all(reopened[part] == original[part] for i, part in enumerate(ordered, 1) if i not in changed_pages),
        "allNotesOutsideExplicitUpdatesByteIdentical": all(row["byteIdentical"] for row in note_records if not row["explicitUpdateRequested"]),
        "notesUpdatesPath": str(updates_path) if updates_path.exists() else None,
        "notesUpdatesSha256": frozen.get(updates_path), "notes": note_records,
        "pages": page_records, "originalParts": original_part_proofs, "originalVideoParts": video_proofs,
        "addedParts": [{"part": name, "sha256": opc.sha(data)} for name, data in reopened.items() if name not in original],
        "packageIntegrity": integrity, "publicFilesWritten": 0,
        "validationBoundary": "Package/byte preservation only; root must run finalizer and render/review every changed page."}
    proof_path = private(work, "candidates/" + relative + "/pptx_fragment_merge_proof.json")
    with proof_path.open("x", encoding="utf8") as stream:
        json.dump(proof, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    return proof


def build(work, only=None, allow_partial=False):
    work = Path(work).resolve()
    require(work != PUBLIC and PUBLIC not in work.parents, "Work cannot be the public directory")
    files = {name: private(work, name) for name in ("inventory.json", "shape_plan.json", "fragment_receipt.json")}
    frozen = {path: sha(path) for path in files.values()}
    inventory, plan, receipt = (load(files[name]) for name in ("inventory.json", "shape_plan.json", "fragment_receipt.json"))
    require(receipt.get("status") == "prepared" and not receipt.get("findings"), "Fragment receipt is not prepared/passed")
    require(receipt["planSha256"] == frozen[files["shape_plan.json"]], "Donors were built from another shape plan")
    require(not plan.get("unmapped"), "Shape plan still contains unmapped findings")
    lessons = {row["directory"]: row for row in inventory["lessons"]}
    plans = {row["key"]: row for row in plan["pages"]}
    records = {row["key"]: row for row in receipt["records"]}
    require(len(plans) == len(plan["pages"]) and len(records) == len(receipt["records"]), "Duplicate page key")
    require(set(records) <= set(plans), "Unplanned donor page")
    selectors = set(only.split(",")) if only else None
    def selected(page):
        return not selectors or page["course"] in selectors or f'{page["course"]}:{page["lessonNo"]}' in selectors
    wanted = {key for key, page in plans.items() if selected(page)}
    require(wanted, "No selected plan pages")
    missing = sorted(wanted - set(records))
    require(allow_partial or not missing, "Prepared receipt omits selected plan pages; --allow-partial is pilot-only: " + repr(missing))
    grouped = defaultdict(list)
    for key in sorted(wanted & set(records)):
        page, record = plans[key], records[key]
        relative = directory(page["directory"])
        require(relative in lessons, "Uninventoried lesson directory")
        grouped[relative].append((page, record))
    require(grouped, "No selected prepared donors")
    proofs = []
    for relative, jobs in sorted(grouped.items()):
        proof = merge_lesson(work, lessons[relative], jobs, frozen)
        proofs.append(proof)
        print(json.dumps({"phase": "private-fragment-merge", "course": proof["course"], "lessonNo": proof["lessonNo"],
                          "pages": len(proof["modifiedSlidePages"]), "shapes": proof["targetShapes"],
                          "outputSha256": proof["outputSha256"]}, ensure_ascii=False), flush=True)
    summary = {"passed": True, "status": "pilot-partial" if missing else "merged", "publicFilesWritten": 0,
               "inventorySha256": frozen[files["inventory.json"]], "shapePlanSha256": frozen[files["shape_plan.json"]],
               "fragmentReceiptSha256": frozen[files["fragment_receipt.json"]],
               "lessons": len(proofs), "pages": sum(len(p["modifiedSlidePages"]) for p in proofs),
               "shapes": sum(p["targetShapes"] for p in proofs), "missingPreparedPageKeys": missing,
               "records": [{key: p[key] for key in ("course", "lessonNo", "directory", "sourceSha256", "outputPptx", "outputSha256", "modifiedSlidePages", "targetShapes")} for p in proofs]}
    suffix = "-" + re.sub(r"[^A-Za-z0-9_-]", "_", only) if only else ""
    summary_path = private(work, "pptx_fragment_merge_receipt" + suffix + ".json")
    with summary_path.open("x", encoding="utf8") as stream:
        json.dump(summary, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", default=DEFAULT_WORK)
    parser.add_argument("--only", help="comma-separated courses, or exact course:lesson selectors")
    parser.add_argument("--allow-partial", action="store_true", help="explicit pilot only; never claim full plan coverage")
    args = parser.parse_args()
    result = build(args.work, args.only, args.allow_partial)
    print(json.dumps({key: result[key] for key in ("passed", "status", "lessons", "pages", "shapes", "publicFilesWritten")}, ensure_ascii=False))

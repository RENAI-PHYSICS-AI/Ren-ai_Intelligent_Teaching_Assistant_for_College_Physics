"""Read-only OOXML content/notes audit; never imports or rewrites PowerPoint files.

Usage: bundled-python -B tools/audit_physics_pptx_content.py --source-root NEW
       --stage-root STAGE --output STAGE/content_audit.json
STAGE/pptx_manifest.json uses the publish_physics_pptx.mjs artifact contract.
"""
import argparse
import hashlib
import html
import io
import json
import posixpath
import re
import unicodedata
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

NS = {
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "pr": "http://schemas.openxmlformats.org/package/2006/relationships",
}
REL_ID = "{" + NS["r"] + "}id"
REL_EMBED = "{" + NS["r"] + "}embed"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def text_plain(value):
    # Only actual inline formatting is markup. Physics inequalities such as
    # r<R and r>R must survive, including when XML paragraphs are joined.
    value = html.unescape(re.sub(r"</?(?:sub|sup|span|strong|em|b|i|u|br)\b[^>]*>", "", value, flags=re.I))
    value = re.sub(r"[\u2010-\u2015]", "-", value)
    return unicodedata.normalize("NFKC", value)


def compact(value):
    return re.sub(r"\s+", "", text_plain(value))


def source_visible_lines(markdown):
    value = re.sub(r"<!--.*?-->", "", markdown, flags=re.S)
    value = re.sub(r"\$\$.*?\$\$", "", value, flags=re.S)
    value = re.sub(r"^!\[[^\n]*\]\([^\n]*\)\s*$", "", value, flags=re.M)
    lines = []
    for raw in value.splitlines():
        line = re.sub(r"^\s*(?:#{1,6}\s+|>\s*|-\s+)", "", raw).strip()
        if not line or line == "---":
            continue
        line = line.replace("**", "").strip("*")
        if line:
            lines.append(text_plain(line))
    return lines


def part_relationships(package, part):
    rel_path = posixpath.join(posixpath.dirname(part), "_rels", posixpath.basename(part) + ".rels")
    if rel_path not in package.namelist():
        return {}
    root = ET.fromstring(package.read(rel_path))
    relationships = {}
    for rel in root:
        external = rel.get("TargetMode") == "External"
        target = rel.get("Target", "")
        resolved = target if external else posixpath.normpath(target.lstrip("/") if target.startswith("/")
                                                             else posixpath.join(posixpath.dirname(part), target))
        if not external and (resolved.startswith("../") or resolved.startswith("/")):
            raise ValueError(f"Relationship escapes package: {part}: {target}")
        relationships[rel.get("Id")] = {"type": rel.get("Type", ""), "target": resolved, "external": external}
    return relationships


def slide_order(package):
    presentation = ET.fromstring(package.read("ppt/presentation.xml"))
    rels = part_relationships(package, "ppt/presentation.xml")
    ordered = []
    for slide in presentation.findall("p:sldIdLst/p:sldId", NS):
        rel = rels.get(slide.get(REL_ID))
        if not rel or rel["external"] or not rel["type"].endswith("/slide"):
            raise ValueError("Invalid presentation slide relationship")
        ordered.append(rel["target"])
    size = presentation.find("p:sldSz", NS)
    return ordered, (int(size.get("cx")), int(size.get("cy")))


def visible_xml_text(element):
    paragraphs = []
    for para in element.findall(".//a:p", NS):
        parts = []
        for child in para:
            if child.tag == "{" + NS["a"] + "}br":
                parts.append("\n")
            elif child.tag in {"{" + NS["a"] + "}r", "{" + NS["a"] + "}fld"}:
                parts.extend(t.text or "" for t in child.findall("a:t", NS))
        paragraphs.append("".join(parts))
    return "\n".join(paragraphs)


def notes_content(package, slide_part, rels):
    notes = [rel for rel in rels.values() if rel["type"].endswith("/notesSlide") and not rel["external"]]
    if len(notes) != 1:
        return None, None
    root = ET.fromstring(package.read(notes[0]["target"]))
    body = []
    for shape in root.findall(".//p:sp", NS):
        placeholder = shape.find("p:nvSpPr/p:nvPr/p:ph", NS)
        if placeholder is not None and placeholder.get("type") in {"sldNum", "hdr", "ftr", "dt"}:
            continue
        body.append(visible_xml_text(shape))
    return "\n".join(body), notes[0]["target"]


def inspect_slide(package, slide_part, source, narration, slide_size):
    errors = []
    root = ET.fromstring(package.read(slide_part))
    rels = part_relationships(package, slide_part)
    tree = root.find("p:cSld/p:spTree", NS)
    text_shapes = tree.findall(".//p:sp", NS) if tree is not None else []
    text_objects = [shape for shape in text_shapes if shape.findall(".//a:t", NS)]
    pictures = tree.findall(".//p:pic", NS) if tree is not None else []
    frames = tree.findall(".//p:graphicFrame", NS) if tree is not None else []
    slide_text = "\n".join(visible_xml_text(shape) for shape in text_objects)
    # Literal HTML escapes in a native text run are visible to students; they
    # must not be hidden by the semantic unescape used for source comparison.
    encoded_entities = re.findall(r"&(?:lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);", slide_text, flags=re.I)
    if encoded_entities:
        errors.append({"code": "visible_encoded_html_entity", "entities": encoded_entities})
    complete = compact(slide_text)
    missing = [line for line in source_visible_lines(source["markdown"]) if compact(line) not in complete]
    if missing:
        errors.append({"code": "missing_native_text", "lines": missing})
    if compact(source["title"]) not in complete:
        errors.append({"code": "missing_native_title", "title": source["title"]})
    if len(text_objects) < 2:
        errors.append({"code": "insufficient_independent_text_objects", "count": len(text_objects)})
    if len(text_objects) + len(pictures) + len(frames) < 3:
        errors.append({"code": "insufficient_independent_content_objects"})
    source_images = len(re.findall(r"!\[[^\]]*\]\([^)]+\)", source["markdown"]))
    source_formulas = len(re.findall(r"\$\$.*?\$\$", source["markdown"], flags=re.S))
    image_rels = [rel for rel in rels.values() if rel["type"].endswith("/image")]
    if any(rel["external"] for rel in image_rels):
        errors.append({"code": "external_image_relationship"})
    image_targets = {rel["target"] for rel in image_rels if not rel["external"]}
    svg_count = sum(target.lower().endswith(".svg") for target in image_targets)
    png_count = sum(target.lower().endswith(".png") for target in image_targets)
    backgrounds = []
    for image in pictures:
        transform = image.find("p:spPr/a:xfrm", NS)
        if transform is None:
            continue
        extent = transform.find("a:ext", NS)
        if extent is not None:
            width, height = int(extent.get("cx", "0")), int(extent.get("cy", "0"))
            if width >= slide_size[0] * .9 and height >= slide_size[1] * .9:
                metadata = image.find("p:nvPicPr/p:cNvPr", NS)
                backgrounds.append({"name": metadata.get("name", "") if metadata is not None else "",
                                    "widthEmu": width, "heightEmu": height})
    content_pictures = len(pictures) - len(backgrounds)
    if content_pictures < source_images + source_formulas:
        errors.append({"code": "missing_picture_or_formula_objects", "expectedAtLeast": source_images + source_formulas,
                       "foundNonBackground": content_pictures})
    notes, notes_part = notes_content(package, slide_part, rels)
    notes_match = False
    if notes is None:
        errors.append({"code": "missing_or_multiple_notes"})
    else:
        speech = re.search(r"(?:^|\n)\s*(?:#{1,6}\s*)?讲述[：:]?\s*\n([\s\S]*?)\n\s*(?:#{1,6}\s*)?教师操作(?:[（(][^\n]*?[）)])?[：:]?\s*\n", notes)
        cue = re.search(r"(?:^|\n)\s*(?:#{1,6}\s*)?教师操作(?:[（(][^\n]*?[）)])?[：:]?\s*\n([\s\S]*)$", notes)
        notes_match = bool(speech and cue and compact(speech.group(1)) == compact("\n".join(narration["narration"]))
                           and compact(cue.group(1)) == compact(narration["cue"]))
        if not notes_match:
            errors.append({"code": "notes_do_not_match_page_narration_and_cue"})
        if f"课件第{source['page']:02d}页" not in notes or compact(source["title"]) not in compact(notes):
            errors.append({"code": "notes_page_heading_missing"})
    check = {"page": source["page"], "title": source["title"], "textObjects": len(text_objects),
             "pictureObjects": len(pictures), "contentPictureObjects": content_pictures,
             "backgroundPictures": backgrounds, "graphicFrames": len(frames), "sourceImages": source_images,
             "sourceFormulas": source_formulas, "svgRelations": svg_count, "pngRelations": png_count,
             "notesPresent": notes is not None, "notesMatch": notes_match, "errors": errors}
    return check, notes_part


def audit(args):
    source_root, stage_root = Path(args.source_root).resolve(), Path(args.stage_root).resolve()
    manifest = read_json(args.manifest or stage_root / "pptx_manifest.json")
    sources, narrations = {}, {}
    for group in ("c1_01_08", "c1_09_16", "c2_01_08", "c2_09_16"):
        for lesson in read_json(Path(args.transcript_input_dir) / (group + "_inputs.json"))["lessons"]:
            sources[(lesson["course"], lesson["lessonNo"])] = lesson
        for lesson in read_json(Path(args.transcript_input_dir) / (group + "_narration.json"))["lessons"]:
            narrations[(lesson["course"], lesson["lessonNo"])] = lesson
    report = {"schemaVersion": "physics-pptx-content-notes-audit.v1", "sourceRoot": str(source_root),
              "stageRoot": str(stage_root), "totalLessons": 0, "totalSlides": 0, "totalNotes": 0,
              "artifacts": [], "errors": []}
    seen = set()
    for artifact in manifest.get("artifacts", []):
        key = (artifact.get("course"), artifact.get("lessonNo"))
        record = {"course": key[0], "lessonNo": key[1], "slideCount": 0, "notesCount": 0,
                  "pptxSha256": None, "pageChecks": [], "errors": []}
        try:
            if key in seen or key not in sources or key not in narrations:
                raise ValueError("Missing or duplicate source lesson")
            seen.add(key)
            source, authored = sources[key], narrations[key]
            source_md = source_root / source["course"] / source["folder"] / "lesson.md"
            if sha(source_md.read_bytes()) != source["sourceSha256"]:
                raise ValueError("Source Markdown changed since transcript input")
            pptx_file = (stage_root / artifact["pptx"]).resolve()
            if not pptx_file.is_relative_to(stage_root):
                raise ValueError("PPTX path escapes staging root")
            data = pptx_file.read_bytes()
            record["pptxSha256"] = sha(data)
            if record["pptxSha256"] != artifact["pptxSha256"]:
                raise ValueError("PPTX SHA differs from stage manifest")
            with zipfile.ZipFile(io.BytesIO(data)) as package:
                bad_member = package.testzip()
                if bad_member:
                    raise ValueError("ZIP CRC error: " + bad_member)
                slides, size = slide_order(package)
                record["slideCount"] = len(slides)
                if len(slides) != len(source["pages"]) or len(slides) != artifact["slideCount"]:
                    raise ValueError("PPTX slide count differs from source")
                if size != (12192000, 6858000):
                    record["errors"].append({"code": "slide_size_differs_from_16_9_source", "size": size})
                note_parts = set()
                for index, part in enumerate(slides):
                    src, narration = source["pages"][index], authored["pages"][index]
                    if src["page"] != index + 1 or narration["page"] != index + 1:
                        raise ValueError("Source/narration page order mismatch")
                    check, note_part = inspect_slide(package, part, src, narration, size)
                    record["pageChecks"].append(check)
                    record["errors"].extend({"page": check["page"], **error} for error in check["errors"])
                    if note_part:
                        note_parts.add(note_part)
                record["notesCount"] = len(note_parts)
                if len(note_parts) != len(slides):
                    record["errors"].append({"code": "notes_parts_reused_or_missing"})
                for member in package.namelist():
                    if member.endswith(".rels"):
                        for rel in ET.fromstring(package.read(member)):
                            if rel.get("Type", "").endswith("/image") and rel.get("TargetMode") == "External":
                                record["errors"].append({"code": "package_external_image", "relationshipPart": member})
        except (KeyError, OSError, ValueError, zipfile.BadZipFile, ET.ParseError) as exc:
            record["errors"].append({"code": "inspection_failure", "message": str(exc)})
        report["artifacts"].append(record)
        report["totalSlides"] += record["slideCount"]
        report["totalNotes"] += record["notesCount"]
        report["errors"].extend({"course": key[0], "lessonNo": key[1], **error} for error in record["errors"])
    report["totalLessons"] = len(report["artifacts"])
    if report["totalLessons"] != 32 or report["totalSlides"] != 935 or report["totalNotes"] != 935:
        report["errors"].append({"code": "incomplete_32_lesson_935_slide_935_notes_coverage"})
    expected = {(course, number) for course in ("大学物理1", "大学物理2") for number in range(1, 17)}
    if seen != expected:
        report["errors"].append({"code": "lesson_identity_coverage_mismatch"})
    return report


def self_test():
    assert compact("麦克斯韦—法拉第\n x<sub>2</sub>") == compact("麦克斯韦-法拉第x₂")
    assert compact("r<R时包围电荷随r³增加\nr>R时包围总电荷不再增加") == "r<R时包围电荷随r3增加r>R时包围总电荷不再增加"
    assert source_visible_lines("## 标题\n- 正文\n$$\nx=1\n$$\n![图](assets/a.svg)\n*图注*\n<!-- speaker: 不显示 -->") == ["标题", "正文", "图注"]
    xml = ET.fromstring(f'<p:sp xmlns:p="{NS["p"]}" xmlns:a="{NS["a"]}"><p:txBody><a:p><a:r><a:t>标题</a:t></a:r><a:r><a:t>正文</a:t></a:r></a:p><a:p><a:r><a:t>下一段</a:t></a:r></a:p></p:txBody></p:sp>')
    assert visible_xml_text(xml) == "标题正文\n下一段"
    def shape(lines):
        paragraphs = "".join("<a:p><a:r><a:t>" + html.escape(line) + "</a:t></a:r></a:p>" for line in lines)
        return "<p:sp><p:txBody>" + paragraphs + "</p:txBody></p:sp>"

    def picture(name, cx, cy):
        return (f'<p:pic><p:nvPicPr><p:cNvPr name="{name}"/></p:nvPicPr><p:spPr><a:xfrm>'
                f'<a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm></p:spPr></p:pic>')

    def inspect_fixture(include_diagram=True, include_native_text=True, note_speech="讲述段落", native_extra=""):
        slide_part = "ppt/slides/slide1.xml"
        native = shape(["标题"]) + shape(["正文"]) + shape(["页脚"]) if include_native_text else ""
        if native_extra:
            native += shape([native_extra])
        pics = picture("background-page-01", 12192000, 6858000)
        if include_diagram:
            pics += picture("diagram-01", 1000000, 1000000)
        slide = (f'<p:sld xmlns:p="{NS["p"]}" xmlns:a="{NS["a"]}"><p:cSld><p:spTree>'
                 + native + pics + '</p:spTree></p:cSld></p:sld>')
        note_lines = ["课件第01页 标题", "讲述", note_speech, "教师操作（不朗读）", "提示"]
        notes = (f'<p:notes xmlns:p="{NS["p"]}" xmlns:a="{NS["a"]}"><p:cSld><p:spTree>'
                 + shape(note_lines) + '</p:spTree></p:cSld></p:notes>')
        rels = (f'<Relationships xmlns="{NS["pr"]}"><Relationship Id="rId1" '
                f'Type="{NS["r"]}/notesSlide" Target="../notesSlides/notesSlide1.xml"/></Relationships>')
        memory = io.BytesIO()
        with zipfile.ZipFile(memory, "w") as package:
            package.writestr(slide_part, slide)
            package.writestr("ppt/slides/_rels/slide1.xml.rels", rels)
            package.writestr("ppt/notesSlides/notesSlide1.xml", notes)
        with zipfile.ZipFile(memory) as package:
            return inspect_slide(package, slide_part,
                                 {"page": 1, "title": "标题", "markdown": "## 标题\n- 正文\n![情景](assets/a.svg)"},
                                 {"narration": ["讲述段落"], "cue": "提示"}, (12192000, 6858000))[0]

    good = inspect_fixture()
    assert good["errors"] == [] and good["notesMatch"] and good["contentPictureObjects"] == 1
    assert any(e["code"] == "missing_picture_or_formula_objects" for e in inspect_fixture(include_diagram=False)["errors"])
    assert any(e["code"] == "missing_native_text" for e in inspect_fixture(include_native_text=False)["errors"])
    assert any(e["code"] == "notes_do_not_match_page_narration_and_cue" for e in inspect_fixture(note_speech="错误答案")["errors"])
    assert any(e["code"] == "visible_encoded_html_entity" for e in inspect_fixture(native_extra="r&lt;R")["errors"])
    assert inspect_fixture(native_extra="r<R")["errors"] == []
    return {"selfTest": "passed", "cases": 9, "writesPptx": False}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root")
    parser.add_argument("--stage-root")
    parser.add_argument("--manifest")
    parser.add_argument("--transcript-input-dir", default="tmp/transcripts_20261003")
    parser.add_argument("--output")
    parser.add_argument("--self-test", action="store_true")
    arguments = parser.parse_args()
    if arguments.self_test:
        print(json.dumps(self_test(), ensure_ascii=False))
    else:
        if not arguments.source_root or not arguments.stage_root or not arguments.output:
            parser.error("--source-root, --stage-root and --output are required")
        result = audit(arguments)
        output = Path(arguments.output).resolve()
        if output.is_relative_to(Path(arguments.source_root).resolve()):
            raise ValueError("Audit report must stay outside the protected source directory")
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({name: result[name] for name in ("totalLessons", "totalSlides", "totalNotes", "errors")}, ensure_ascii=False))
        raise SystemExit(1 if result["errors"] else 0)

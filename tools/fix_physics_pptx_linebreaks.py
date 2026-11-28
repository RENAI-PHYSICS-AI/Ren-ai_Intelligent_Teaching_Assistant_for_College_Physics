"""Apply source-DOM soft line breaks to native OOXML text, without authoring slides.

Usage: bundled-python -X utf8 -B tools/fix_physics_pptx_linebreaks.py
       INPUT.pptx OUTPUT.pptx layout.json
Offsets are UTF-16 positions in textBlocks[i].text, not Python character indices.
"""
import argparse
import copy
import hashlib
import io
import json
import posixpath
import re
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as ET

P = "http://schemas.openxmlformats.org/presentationml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS = {"p": P, "a": A, "r": R}
RUN, TEXT, BREAK, PARA = ("{" + A + "}" + name for name in ("r", "t", "br", "p"))
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"
NATIVE = re.compile(r"native-(bullet|text)-(\d+)\Z")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def parse_xml(data):
    if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
        raise ValueError("DTD/entity declarations are not allowed")
    return ET.fromstring(data, ET.XMLParser(resolve_entities=False, no_network=True,
                                           remove_blank_text=False, huge_tree=False))


def utf16_boundaries(text):
    result, position = {0: 0}, 0
    for index, character in enumerate(text, 1):
        position += 2 if ord(character) > 0xFFFF else 1
        result[position] = index
    return result, position


def source_breaks(block):
    text = block.get("text")
    lines, offsets = block.get("sourceLines"), block.get("lineBreakOffsets")
    if not isinstance(text, str) or not isinstance(lines, list) or not lines:
        raise ValueError("Every block requires text and nonempty sourceLines")
    if not all(isinstance(line, str) for line in lines) or "".join(lines) != text:
        raise ValueError("sourceLines do not preserve every source text character")
    if not isinstance(offsets, list) or any(type(offset) is not int for offset in offsets):
        raise ValueError("lineBreakOffsets must be an integer array")
    mapping, length = utf16_boundaries(text)
    if offsets != sorted(set(offsets)) or any(offset <= 0 or offset >= length or offset not in mapping for offset in offsets):
        raise ValueError("Offsets must be unique internal UTF-16 character boundaries")
    indices = [mapping[offset] for offset in offsets]
    starts, ends = [0] + indices, indices + [len(text)]
    if [text[start:end] for start, end in zip(starts, ends)] != lines:
        raise ValueError("Source lines disagree with UTF-16 break offsets")
    return indices, offsets


def tree_signature(node):
    if node is None:
        return None
    return (node.tag, tuple(sorted(node.attrib.items())), node.text,
            tuple(tree_signature(child) for child in node))


def character_styles(paragraph):
    result = []
    for run in paragraph.findall("a:r", NS):
        value = run.find("a:t", NS)
        if value is None:
            raise ValueError("Native run lacks a:t")
        signature = (tuple(sorted(run.attrib.items())), tree_signature(run.find("a:rPr", NS)))
        result.extend([signature] * len(value.text or ""))
    return result


def paragraph_text(paragraph):
    return "".join(value.text or "" for value in paragraph.findall("a:r/a:t", NS))


def existing_breaks(paragraph):
    result, position = [], 0
    for node in paragraph:
        if node.tag == RUN:
            position += len(node.find("a:t", NS).text or "")
        elif node.tag == BREAK:
            result.append(position)
    return result


def fix_shape(shape, block, index):
    breaks, offsets = source_breaks(block)
    text_body = shape.find("p:txBody", NS)
    paragraphs = text_body.findall("a:p", NS) if text_body is not None else []
    if len(paragraphs) != 1:
        raise ValueError("Native block must contain exactly one existing paragraph")
    paragraph = paragraphs[0]
    if paragraph.findall("a:fld", NS):
        raise ValueError("Native text fields require a separate explicit conversion")
    if paragraph_text(paragraph) != block["text"]:
        raise ValueError("Native run text differs from source block.text")
    existing = existing_breaks(paragraph)
    if existing and existing != breaks:
        raise ValueError("Existing explicit breaks disagree with source DOM; refusing to remove semantic breaks")
    styles_before = character_styles(paragraph)
    properties_before = tree_signature(paragraph.find("a:pPr", NS))
    body_before = tree_signature(text_body.find("a:bodyPr", NS))
    end_before = tree_signature(paragraph.find("a:endParaRPr", NS))
    record = {"index": index, "name": f"native-{'bullet' if block.get('isBullet') else 'text'}-{index}",
              "sourceLineCount": len(block["sourceLines"]), "lineBreakOffsets": offsets,
              "existingBreakCount": len(existing), "insertedBreaks": 0,
              "textMatchesSource": True, "runPropertiesPreserved": True}
    if existing == breaks:
        return False, record
    replacements, position, emitted = [], 0, set()
    for node in paragraph:
        if node.tag != RUN:
            replacements.append(node)
            continue
        value = node.find("a:t", NS)
        run_text = value.text or ""
        finish = position + len(run_text)
        internal = [offset for offset in breaks if position < offset < finish]
        cuts = [position] + internal + [finish]
        for start, end in zip(cuts, cuts[1:]):
            replacement = copy.deepcopy(node)
            new_text = run_text[start - position:end - position]
            replacement.find("a:t", NS).text = new_text
            if new_text and (new_text[0].isspace() or new_text[-1].isspace()):
                replacement.find("a:t", NS).set(XML_SPACE, "preserve")
            replacement.tail = None
            replacements.append(replacement)
            if end in breaks and end not in emitted:
                # A soft break remains in the SAME paragraph, hence one bullet.
                replacements.append(ET.Element(BREAK))
                emitted.add(end)
        position = finish
    paragraph[:] = replacements
    if emitted != set(breaks) or existing_breaks(paragraph) != breaks:
        raise ValueError("Not every source break was inserted exactly once")
    if paragraph_text(paragraph) != block["text"] or character_styles(paragraph) != styles_before:
        raise ValueError("Run splitting changed source characters or their styles")
    if tree_signature(paragraph.find("a:pPr", NS)) != properties_before:
        raise ValueError("Paragraph/bullet/line-spacing properties changed")
    if tree_signature(text_body.find("a:bodyPr", NS)) != body_before:
        raise ValueError("Text-box geometry/wrapping properties changed")
    if tree_signature(paragraph.find("a:endParaRPr", NS)) != end_before:
        raise ValueError("End-paragraph properties changed")
    record["insertedBreaks"] = len(breaks)
    return True, record


def relationship_target(part, relationship, names):
    if relationship.get("TargetMode") == "External":
        raise ValueError("External required relationship")
    raw = relationship.get("Target", "")
    target = posixpath.normpath(raw.lstrip("/") if raw.startswith("/")
                               else posixpath.join(posixpath.dirname(part), raw))
    if target not in names or target.startswith("../"):
        raise ValueError("Missing/escaping package relationship")
    return target


def slide_order(package):
    names = set(package.namelist())
    presentation = parse_xml(package.read("ppt/presentation.xml"))
    relationships = {node.get("Id"): node for node in parse_xml(package.read("ppt/_rels/presentation.xml.rels"))}
    result = []
    for node in presentation.findall("p:sldIdLst/p:sldId", NS):
        relation = relationships.get(node.get("{" + R + "}id"))
        if relation is None or not relation.get("Type", "").endswith("/slide"):
            raise ValueError("Invalid ordered slide relationship")
        result.append(relationship_target("ppt/presentation.xml", relation, names))
    if len(set(result)) != len(result):
        raise ValueError("Slide relationship reused")
    return result


def non_text_signature(root):
    clone = copy.deepcopy(root)
    for shape in clone.findall(".//p:sp", NS):
        properties = shape.find("p:nvSpPr/p:cNvPr", NS)
        if properties is not None and NATIVE.fullmatch(properties.get("name", "")):
            body = shape.find("p:txBody", NS)
            if body is not None:
                shape.remove(body)
    return tree_signature(clone)


def fix_package(original, layout):
    changed, pages = {}, []
    with ZipFile(io.BytesIO(original)) as package:
        if len(package.namelist()) != len(set(package.namelist())) or package.testzip():
            raise ValueError("Duplicate/corrupt ZIP entries")
        ordered = slide_order(package)
        source_pages = layout.get("pages", [])
        if len(ordered) != len(source_pages) or any(page.get("page") != i + 1 for i, page in enumerate(source_pages)):
            raise ValueError("Source page coverage/order does not match PPTX")
        for number, (part, page) in enumerate(zip(ordered, source_pages), 1):
            source = package.read(part)
            root = parse_xml(source)
            outside_before = non_text_signature(root)
            blocks = page.get("textBlocks")
            if not isinstance(blocks, list):
                raise ValueError(f"Page {number}: textBlocks missing")
            matched, records, did_change = set(), [], False
            for shape in root.findall(".//p:sp", NS):
                properties = shape.find("p:nvSpPr/p:cNvPr", NS)
                name = properties.get("name", "") if properties is not None else ""
                match = NATIVE.fullmatch(name)
                if not match:
                    continue
                index = int(match.group(2))
                if index >= len(blocks) or index in matched:
                    raise ValueError(f"Page {number}: missing/duplicate native index {index}")
                block = blocks[index]
                expected = f"native-{'bullet' if block.get('isBullet') else 'text'}-{index}"
                if name != expected:
                    raise ValueError(f"Page {number}: native bullet identity changed: {name}")
                try:
                    updated, record = fix_shape(shape, block, index)
                except ValueError as exc:
                    raise ValueError(f"Page {number}, {name}: {exc}") from exc
                matched.add(index)
                records.append(record)
                did_change |= updated
            if matched != set(range(len(blocks))):
                raise ValueError(f"Page {number}: native text block coverage incomplete")
            if non_text_signature(root) != outside_before:
                raise ValueError(f"Page {number}: a non-text object changed")
            if did_change:
                changed[part] = ET.tostring(root, encoding="UTF-8", xml_declaration=source.lstrip().startswith(b"<?xml"))
            pages.append({"page": number, "slidePart": part, "changed": did_change,
                          "blocks": sorted(records, key=lambda record: record["index"])})
        buffer = io.BytesIO()
        with ZipFile(buffer, "w") as output:
            output.comment = package.comment
            for info in package.infolist():
                value = changed[info.filename] if info.filename in changed else package.read(info.filename)
                output.writestr(copy.copy(info), value)
        rebuilt = buffer.getvalue()
        with ZipFile(io.BytesIO(rebuilt)) as output:
            if output.testzip() or output.namelist() != package.namelist():
                raise ValueError("Rebuilt ZIP integrity/order changed")
            for name in package.namelist():
                expected = changed[name] if name in changed else package.read(name)
                if output.read(name) != expected:
                    raise ValueError("Package member bytes changed unexpectedly: " + name)
            # Reparse the written XML, not only the pre-serialization tree.
            for part, page in zip(ordered, source_pages):
                root = parse_xml(output.read(part))
                for shape in root.findall(".//p:sp", NS):
                    properties = shape.find("p:nvSpPr/p:cNvPr", NS)
                    match = NATIVE.fullmatch(properties.get("name", "")) if properties is not None else None
                    if match:
                        block = page["textBlocks"][int(match.group(2))]
                        paragraph = shape.find("p:txBody/a:p", NS)
                        if paragraph_text(paragraph) != block["text"] or existing_breaks(paragraph) != source_breaks(block)[0]:
                            raise ValueError("Written native XML fails text/break verification")
    return rebuilt, {"schemaVersion": "physics-pptx-fixed-linebreaks.v1", "checkedPages": len(pages),
                     "matchedNativeBlocks": sum(len(page["blocks"]) for page in pages),
                     "changedSlides": len(changed),
                     "insertedBreaks": sum(block["insertedBreaks"] for page in pages for block in page["blocks"]),
                     "textPreserved": True, "runPropertiesPreserved": True, "paragraphCountPreserved": True,
                     "otherPackagePartsByteIdentical": True, "pages": pages, "errors": []}


def self_test():
    paragraph = parse_xml((f'<a:p xmlns:a="{A}"><a:pPr><a:lnSpc><a:spcPts val="2400"/></a:lnSpc>'
                           '<a:buChar char="•"/></a:pPr><a:r><a:rPr b="1" spc="29"/><a:t>甲😀乙</a:t></a:r>'
                           '<a:r><a:rPr baseline="-25000"/><a:t>2</a:t></a:r>'
                           '<a:r><a:rPr/><a:t xml:space="preserve"> m/s 中文</a:t></a:r><a:endParaRPr lang="zh-CN"/></a:p>').encode())
    shape = parse_xml(f'<p:sp xmlns:p="{P}" xmlns:a="{A}"><p:txBody><a:bodyPr wrap="none"/><a:lstStyle/></p:txBody></p:sp>'.encode())
    shape.find("p:txBody", NS).append(paragraph)
    text = paragraph_text(paragraph)
    # Split within one run, at a run boundary, and across a whitespace run.
    block = {"text": text, "sourceLines": ["甲😀", "乙2", " m/s ", "中文"],
             "lineBreakOffsets": [3, 5, 10], "isBullet": True}
    changed, record = fix_shape(shape, block, 0)
    assert changed and record["insertedBreaks"] == 3 and len(shape.findall("p:txBody/a:p", NS)) == 1
    assert len(paragraph.findall("a:pPr/a:buChar", NS)) == 1 and paragraph_text(paragraph) == text
    assert not fix_shape(shape, block, 0)[0]
    single = copy.deepcopy(shape)
    for node in list(single.find("p:txBody/a:p", NS)):
        if node.tag == BREAK:
            node.getparent().remove(node)
    assert not fix_shape(single, {"text": text, "sourceLines": [text], "lineBreakOffsets": [], "isBullet": True}, 0)[0]
    failures = 0
    for bad in ({**block, "lineBreakOffsets": [2, 5, 10]}, {**block, "sourceLines": ["lost"]},
                {**block, "lineBreakOffsets": [3, 3, 10]}, {**block, "lineBreakOffsets": [0, 5, 10]},
                {**block, "lineBreakOffsets": [3, 5, 12]}, {**block, "lineBreakOffsets": [3.0, 5, 10]}):
        try:
            source_breaks(bad)
        except ValueError:
            failures += 1
    assert failures == 6
    return {"testsPassed": 9, "filesystemWrites": 0, "utf16SurrogateBoundaryChecked": True,
            "bulletParagraphStyleAndSubscriptPreserved": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?")
    parser.add_argument("output", nargs="?")
    parser.add_argument("layout", nargs="?")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        print(json.dumps(self_test(), ensure_ascii=False))
        return
    if not all((args.input, args.output, args.layout)):
        parser.error("INPUT.pptx OUTPUT.pptx layout.json are required")
    source, destination, layout_file = Path(args.input), Path(args.output), Path(args.layout)
    receipt_file = Path(str(destination) + ".linebreaks.json")
    if source.resolve() == destination.resolve() or destination.exists() or receipt_file.exists():
        raise ValueError("Output and receipt must be new paths, distinct from input")
    original, metadata = source.read_bytes(), layout_file.read_bytes()
    rebuilt, report = fix_package(original, json.loads(metadata.decode("utf-8-sig")))
    if source.read_bytes() != original or layout_file.read_bytes() != metadata:
        raise ValueError("Source PPTX/layout changed during conversion")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("xb") as stream:
        stream.write(rebuilt)
    if destination.read_bytes() != rebuilt:
        raise ValueError("Output differs after writing")
    if source.read_bytes() != original or layout_file.read_bytes() != metadata:
        raise ValueError("Source PPTX/layout changed during output writing")
    report.update({"input": str(source.resolve()), "output": str(destination.resolve()),
                   "layout": str(layout_file.resolve()), "inputSha256": sha(original),
                   "outputSha256": sha(rebuilt), "layoutSha256": sha(metadata), "sourceUnchanged": True})
    with receipt_file.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps({key: value for key, value in report.items() if key != "pages"}, ensure_ascii=False))


if __name__ == "__main__":
    main()

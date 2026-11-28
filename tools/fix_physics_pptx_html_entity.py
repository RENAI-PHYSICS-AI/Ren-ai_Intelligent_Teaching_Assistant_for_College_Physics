"""Repair only the published native-text literal r&lt;R in a PPTX candidate.

The source Markdown, diagrams and notes are deliberately not touched. Other ZIP
members and all non-target bytes in a changed slide remain byte-identical.
Usage: bundled-python -X utf8 tools/fix_physics_pptx_html_entity.py INPUT OUTPUT
"""
import argparse
import copy
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as ET

P = "http://schemas.openxmlformats.org/presentationml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
NS = {"p": P, "a": A}
NATIVE = re.compile(r"native-(?:bullet|text)-\d+\Z")
OLD_TEXT, NEW_TEXT = "r&lt;R", "r<R"
OLD_XML, NEW_XML = b"r&amp;lt;R", b"r&lt;R"


def sha(value):
    return hashlib.sha256(value).hexdigest()


def parse_xml(value):
    if b"<!DOCTYPE" in value or b"<!ENTITY" in value:
        raise ValueError("DTD/entity declarations are not allowed")
    return ET.fromstring(value, ET.XMLParser(resolve_entities=False,
                                            no_network=True, remove_blank_text=False))


def fix_slide(value, part):
    root = parse_xml(value)
    expected = copy.deepcopy(root)
    changes = []
    for shape in expected.findall(".//p:sp", NS):
        prop = shape.find("p:nvSpPr/p:cNvPr", NS)
        name = prop.get("name", "") if prop is not None else ""
        if not NATIVE.fullmatch(name):
            continue
        for text in shape.findall("p:txBody/a:p/a:r/a:t", NS):
            before = text.text or ""
            occurrences = before.count(OLD_TEXT)
            if occurrences:
                text.text = before.replace(OLD_TEXT, NEW_TEXT)
                changes.append({"slidePart": part, "shape": name,
                                "occurrences": occurrences,
                                "before": before, "after": text.text})
    count = sum(item["occurrences"] for item in changes)
    if not count:
        return value, changes
    # Only this known literal is replaced, lexically rather than reserializing
    # the XML. A match outside the selected native body would fail this guard.
    if value.count(OLD_XML) != count:
        raise ValueError("Target entity also occurs outside the selected native a:t")
    repaired = value.replace(OLD_XML, NEW_XML)
    if ET.tostring(parse_xml(repaired)) != ET.tostring(expected):
        raise ValueError("XML changed beyond the specified native-text literal")
    return repaired, changes


def fix_package(original):
    changed, changes = {}, []
    with ZipFile(io.BytesIO(original)) as package:
        names = package.namelist()
        if len(names) != len(set(names)) or package.testzip():
            raise ValueError("Duplicate/corrupt ZIP members")
        for name in names:
            if re.fullmatch(r"ppt/slides/slide\d+\.xml", name):
                before = package.read(name)
                after, records = fix_slide(before, name)
                if records:
                    changed[name] = after
                    changes.extend(records)
        if not changed:
            rebuilt = original  # A genuine no-op, including archive bytes.
        else:
            stream = io.BytesIO()
            with ZipFile(stream, "w") as output:
                output.comment = package.comment
                for info in package.infolist():
                    output.writestr(copy.copy(info), changed.get(info.filename,
                                                               package.read(info.filename)))
            rebuilt = stream.getvalue()
        with ZipFile(io.BytesIO(rebuilt)) as output:
            if output.namelist() != names or output.testzip():
                raise ValueError("ZIP order or integrity changed")
            for name in names:
                expected = changed[name] if name in changed else package.read(name)
                if output.read(name) != expected:
                    raise ValueError("Unexpected member-byte change: " + name)
        return rebuilt, {"schemaVersion": "physics-pptx-single-html-entity.v1",
                         "changedSlides": len(changed),
                         "changedOccurrences": sum(x["occurrences"] for x in changes),
                         "noOp": not changed, "nativeBodyTextOnly": True,
                         "changedSlideOtherBytesIdentical": True,
                         "otherPackagePartsByteIdentical": True,
                         "notesAndSvgBytesIdentical": True,
                         "changedParts": sorted(changed), "changes": changes,
                         "errors": []}


def self_test():
    body = (f'<p:sld xmlns:p="{P}" xmlns:a="{A}"><p:cSld><p:spTree>'
            '<p:sp><p:nvSpPr><p:cNvPr name="native-text-7"/></p:nvSpPr>'
            '<p:txBody><a:p><a:r><a:rPr lang="zh-CN"/><a:t>r&amp;lt;R时</a:t>'
            '</a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>').encode()
    stream = io.BytesIO()
    with ZipFile(stream, "w") as package:
        package.writestr("ppt/slides/slide21.xml", body)
        package.writestr("ppt/notesSlides/notesSlide21.xml", b"notes: r&amp;lt;R")
        package.writestr("ppt/media/image.svg", b"<svg>r&amp;lt;R</svg>")
    repaired, report = fix_package(stream.getvalue())
    assert report["changedOccurrences"] == report["changedSlides"] == 1
    with ZipFile(io.BytesIO(repaired)) as package:
        assert package.read("ppt/slides/slide21.xml") == body.replace(OLD_XML, NEW_XML)
        assert package.read("ppt/notesSlides/notesSlide21.xml") == b"notes: r&amp;lt;R"
        assert package.read("ppt/media/image.svg") == b"<svg>r&amp;lt;R</svg>"
    repeated, no_op = fix_package(repaired)
    assert no_op["noOp"] and repeated == repaired
    print(json.dumps({"testsPassed": 5, "notesSvgUnchanged": True,
                      "repeatedConversionByteIdentical": True}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?")
    parser.add_argument("output", nargs="?")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if not args.input or not args.output:
        parser.error("INPUT and OUTPUT are required")
    source, destination = Path(args.input), Path(args.output)
    receipt = Path(str(destination) + ".entityfix.json")
    if source.resolve() == destination.resolve() or destination.exists() or receipt.exists():
        raise ValueError("Output and report must be new paths, distinct from input")
    original = source.read_bytes()
    rebuilt, report = fix_package(original)
    if source.read_bytes() != original:
        raise ValueError("Input changed during conversion")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with destination.open("xb") as stream:
        stream.write(rebuilt)
    if destination.read_bytes() != rebuilt or source.read_bytes() != original:
        raise ValueError("Source/output changed during writing")
    report.update({"input": str(source.resolve()), "output": str(destination.resolve()),
                   "inputSha256": sha(original), "outputSha256": sha(rebuilt),
                   "sourceUnchanged": True})
    with receipt.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()

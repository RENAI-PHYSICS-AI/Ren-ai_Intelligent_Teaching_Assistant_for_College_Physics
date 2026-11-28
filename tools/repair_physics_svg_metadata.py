"""Remove renderable SVG source-text subtrees from physics PPTX metadata.

This is a lossless package repair, not a new slide renderer. Glyph paths,
fallback PNGs, slide XML, notes, media and all relationships remain identical.
Original source XML is retained as escaped text in each metadata element.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZipFile

from lxml import etree as E

SVG = "http://www.w3.org/2000/svg"
NS = {"svg": SVG}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def clean_svg(data):
    root = E.fromstring(data, E.XMLParser(resolve_entities=False, no_network=True))
    changed = []
    path_before = [E.tostring(p) for p in root.iter("{" + SVG + "}path")]
    for metadata in root.iter("{" + SVG + "}metadata"):
        labels = metadata.findall(".//svg:text", NS)
        if not labels:
            continue
        parent = metadata.getparent()
        text = ["".join(n.itertext()) for n in labels]
        # Only convert the known, generated source-text metadata. Unknown
        # metadata remains untouched and requires a separate review.
        if parent is None or parent.get("data-outlined-text") is None:
            raise ValueError("Unexpected SVG text metadata without glyph-source marker")
        if "".join(text) != parent.get("data-outlined-text"):
            raise ValueError("Outlined label and metadata source disagree")
        source = (metadata.text or "") + "".join(E.tostring(n, encoding="unicode") for n in metadata)
        for child in list(metadata):
            metadata.remove(child)
        metadata.text = source
        metadata.set("data-source-format", "escaped-svg-xml")
        changed.append({"label": parent.get("data-outlined-text"), "sourceTextCount": len(labels)})
    if not changed:
        return data, []
    path_after = [E.tostring(p) for p in root.iter("{" + SVG + "}path")]
    if path_after != path_before:
        raise ValueError("Glyph or physics path changed")
    if root.findall(".//svg:metadata//svg:text", NS):
        raise ValueError("Renderable metadata labels remain")
    return E.tostring(root, encoding="UTF-8", xml_declaration=True), changed


def repair(source, output):
    source, output = Path(source).resolve(), Path(output).resolve()
    if source == output or output.exists():
        raise ValueError("Output must be new and distinct from source")
    raw = source.read_bytes()
    replacements, records = {}, []
    with ZipFile(io.BytesIO(raw)) as z:
        if z.testzip() or len(z.namelist()) != len(set(z.namelist())):
            raise ValueError("Invalid source package")
        for part in z.namelist():
            if not part.startswith("ppt/media/") or not part.endswith(".svg"):
                continue
            before = z.read(part)
            after, labels = clean_svg(before)
            if labels:
                replacements[part] = after
                records.append({"part": part, "beforeSha256": digest(before),
                                "afterSha256": digest(after), "labels": labels})
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("xb") as stream, ZipFile(stream, "w") as out:
            out.comment = z.comment
            for info in z.infolist():
                out.writestr(copy.copy(info), replacements.get(info.filename, z.read(info.filename)))
        with ZipFile(output) as out:
            if out.testzip() or out.namelist() != z.namelist():
                raise ValueError("Package structure changed")
            for part in z.namelist():
                expected = replacements.get(part, z.read(part))
                if out.read(part) != expected:
                    raise ValueError("Unexpected change: " + part)
    if source.read_bytes() != raw:
        raise ValueError("Source changed during repair")
    return {"input": str(source), "output": str(output), "inputSha256": digest(raw),
            "outputSha256": digest(output.read_bytes()), "changedSvgCount": len(records),
            "sourceLabelsMadeInert": sum(len(r["labels"]) for r in records),
            "allOtherPartsByteIdentical": True, "glyphAndPhysicsPathsUnchanged": True,
            "records": records}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--receipt", required=True)
    args = p.parse_args()
    result = repair(args.input, args.output)
    receipt = Path(args.receipt)
    receipt.parent.mkdir(parents=True, exist_ok=True)
    receipt.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k != "records"}, ensure_ascii=False))

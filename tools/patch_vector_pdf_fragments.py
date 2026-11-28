"""Remove exact native PDF glyphs, compensate advance, merge vector fragments.

No rasterization, invisible-text trick, fuzzy matching or public publication.
Run repair() only after the caller has run the PDF artifact-edit marker.

Plan: {"pages": [{"page": 1, "removeTexts": [{"text": "exact text",
"shapeId": "optional source shape", "glyphText": "optional explicit glyph
text without non-rendered paragraph breaks"}], "overlayPdf": "transparent.pdf",
"overlayPage": 1}]}. A list of page records is accepted too. `glyphText` may
differ from `text` ONLY by explicit CR/LF characters; spaces and punctuation
must match exactly. Every requested string must have exactly one occurrence.

Public input may be read, but outputs/reports must stay outside the course
publication root. Existing files are never overwritten. repair() returns an
integrity report; it does not write a report or start another workflow.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import uuid

from pypdf import PdfReader, PdfWriter
from pypdf._cmap import get_encoding
from pypdf.generic import (ArrayObject, ByteStringObject, ContentStream,
    DictionaryObject, FloatObject, IndirectObject, NameObject, StreamObject)

PUBLIC_ROOT = Path("D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/"
                   "大学物理与实验/01_大学物理/05_个人维护课件/new").resolve()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def file_sha(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def private_output(value):
    path = Path(value).resolve()
    if path == PUBLIC_ROOT or PUBLIC_ROOT in path.parents:
        raise ValueError("This tool cannot write into the public course root")
    return path


def obj(value):
    return value.get_object() if isinstance(value, IndirectObject) else value


def raw_glyphs(value, encoding, cmap):
    """Do not re-encode subset-font Unicode; retain exact original glyph bytes."""
    raw = value.original_bytes
    if isinstance(encoding, str):
        normalized = encoding.lower().replace("_", "-")
        if normalized in ("utf-16-be", "utf-16-le"):
            step = 2
        elif normalized in ("charmap", "latin-1", "latin1"):
            step = 1
        else:
            raise ValueError("Unsupported font encoding: " + repr(encoding))
        if len(raw) % step:
            raise ValueError("Truncated glyph bytes")
        for i in range(0, len(raw), step):
            piece = raw[i:i + step]
            key = piece.decode(encoding, "surrogatepass")
            yield piece, cmap.get(key, key), int.from_bytes(piece, "big")
    else:
        for code in raw:
            key = encoding.get(code, chr(code))
            yield bytes([code]), cmap.get(key, key), code


def glyph_model(cs, fonts):
    """Model Tj/TJ text only, retaining operator/array-part/glyph indices."""
    state = {"font": None, "size": 0., "tc": 0., "tw": 0., "hz": 100., "tr": 0}
    stack, glyphs = [], []
    for oi, (args, op) in enumerate(cs.operations):
        if op == b"q":
            stack.append(dict(state))
        elif op == b"Q":
            if not stack:
                raise ValueError("Unbalanced graphics state")
            state = stack.pop()
        elif op == b"Tf":
            state["font"], state["size"] = str(args[0]), float(args[1])
        elif op in (b"Tc", b"Tw", b"Tz", b"Tr"):
            state[{b"Tc": "tc", b"Tw": "tw", b"Tz": "hz", b"Tr": "tr"}[op]] = float(args[0])
        elif op in (b"'", b'"'):
            raise ValueError("Quoted text-show operators need explicit extension; no guessing")
        elif op in (b"Tj", b"TJ"):
            if state["font"] not in fonts:
                raise ValueError("Missing native font: " + repr(state["font"]))
            vals = args if op == b"Tj" else args[0]
            enc, cmap = fonts[state["font"]]["mapping"]
            for vi, value in enumerate(vals):
                if not hasattr(value, "original_bytes"):
                    continue
                for gi, (raw, char, code) in enumerate(raw_glyphs(value, enc, cmap)):
                    if not isinstance(char, str) or not char:
                        raise ValueError("Native glyph has no exact Unicode mapping")
                    glyphs.append({"op": oi, "part": vi, "glyph": gi, "raw": raw,
                                   "char": char, "code": code, **state})
    if stack:
        raise ValueError("Unbalanced graphics state")
    return glyphs, "".join(g["char"] for g in glyphs)


def page_model(page, reader):
    resources = obj(page.get("/Resources", DictionaryObject()))
    fontdict = obj(resources.get("/Font", DictionaryObject()))
    fonts = {str(k): {"font": obj(value), "mapping": get_encoding(obj(value))}
             for k, value in fontdict.items()}
    cs = ContentStream(page.get_contents(), reader)
    glyphs, whole = glyph_model(cs, fonts)
    return cs, fonts, glyphs, whole


def glyph_width(font, code):
    if font.get("/Subtype") == "/Type0":
        if str(font.get("/Encoding", "")) != "/Identity-H":
            raise ValueError("Only Identity-H CID horizontal advances are supported")
        cid = obj(font["/DescendantFonts"][0])
        widths, i = cid.get("/W", []), 0
        while i < len(widths):
            start, value = int(widths[i]), obj(widths[i + 1])
            if isinstance(value, ArrayObject):
                if start <= code < start + len(value):
                    return float(value[code - start])
                i += 2
            else:
                end = int(value)
                if start <= code <= end:
                    return float(widths[i + 2])
                i += 3
        return float(cid.get("/DW", 1000))
    widths = obj(font.get("/Widths"))
    index = code - int(font.get("/FirstChar", 0))
    if widths and 0 <= index < len(widths):
        return float(widths[index])
    raise ValueError("Missing exact target glyph advance; Base14 guesses are forbidden")


def exact_targets(glyphs, whole, requests):
    positions, cursor = [], 0
    for g in glyphs:
        positions.append((cursor, cursor + len(g["char"])))
        cursor += len(g["char"])
    selected, matches = set(), []
    for request in requests:
        original = request.get("text")
        if not isinstance(original, str) or not original:
            raise ValueError("Every removeTexts item requires non-empty exact text")
        expected = request.get("glyphText", original)
        if not isinstance(expected, str) or not expected:
            raise ValueError("Invalid exact glyphText")
        if expected != original and expected != original.replace("\r", "").replace("\n", ""):
            raise ValueError("glyphText may remove explicit CR/LF only, never spaces/punctuation")
        starts = [m.start() for m in re.finditer(re.escape(expected), whole)]
        if len(starts) != 1:
            raise ValueError(f"Expected one exact native match, found {len(starts)}: {original!r}")
        begin, end = starts[0], starts[0] + len(expected)
        indices = [i for i, (a, b) in enumerate(positions) if a < end and b > begin]
        if not indices or positions[indices[0]][0] != begin or positions[indices[-1]][1] != end:
            raise ValueError("Target cuts through a multi-character glyph/ligature")
        if selected.intersection(indices):
            raise ValueError("Overlapping or repeated native removal requests")
        selected.update(indices)
        matches.append({"text": original, "glyphText": expected, "shapeId": request.get("shapeId"),
                        "exactMatches": 1, "glyphStart": indices[0], "glyphEnd": indices[-1] + 1,
                        "characterStart": begin, "characterEnd": end, "glyphCount": len(indices)})
    return selected, matches


def patch_native(page, reader, requests):
    cs, fonts, glyphs, whole = page_model(page, reader)
    selected, matches = exact_targets(glyphs, whole, requests)
    groups = defaultdict(list)
    for i, g in enumerate(glyphs):
        groups[(g["op"], g["part"])].append((i, g))
    operations, advances, changed = [], [], 0
    for oi, (args, op) in enumerate(cs.operations):
        if op not in (b"Tj", b"TJ") or not any(i in selected for part in
            range(len(args) if op == b"Tj" else len(args[0])) for i, _ in groups[(oi, part)]):
            operations.append((args, op))
            continue
        items = args if op == b"Tj" else args[0]
        output = ArrayObject()
        for vi, value in enumerate(items):
            if not hasattr(value, "original_bytes"):
                output.append(value)  # original TJ kerning numbers stay byte-value equivalent
                continue
            retained = bytearray()
            for i, g in groups[(oi, vi)]:
                if i not in selected:
                    retained.extend(g["raw"])
                    continue
                if retained:
                    output.append(ByteStringObject(bytes(retained)))
                    retained.clear()
                if not (g["size"] > 0 and math.isfinite(g["size"]) and math.isfinite(g["hz"])):
                    raise ValueError("Invalid font size/horizontal scale")
                if int(g["tr"]) not in (0, 1, 2):
                    raise ValueError("Do not remove invisible/clipping-mode glyphs")
                width = glyph_width(fonts[g["font"]]["font"], g["code"])
                spacing = g["tc"] + (g["tw"] if g["raw"] == b" " else 0.)
                adjustment = -width - 1000. * spacing / g["size"]
                if not math.isfinite(adjustment):
                    raise ValueError("Invalid target advance")
                output.append(FloatObject(adjustment))
                advances.append({"font": g["font"], "fontSize": g["size"],
                    "glyphWidth1000": width, "characterSpacing": g["tc"], "wordSpacing": g["tw"],
                    "horizontalScale": g["hz"], "tjAdjustment": adjustment,
                    "advanceTextUnits": (width / 1000. * g["size"] + spacing) * g["hz"] / 100.})
                changed += 1
            if retained:
                output.append(ByteStringObject(bytes(retained)))
        operations.append(([output], b"TJ"))
    cs.operations = operations
    _, after = glyph_model(cs, fonts)
    expected = "".join(g["char"] for i, g in enumerate(glyphs) if i not in selected)
    if after != expected:
        raise AssertionError("Non-target native glyph text changed")
    # Round-trip the serialized operators to catch accidental string emission.
    serialized = ContentStream(cs, reader)
    _, serialized_text = glyph_model(serialized, fonts)
    if serialized_text != expected:
        raise AssertionError("Serialized removal changed retained native text")
    return cs, {"matches": matches, "removedGlyphs": changed,
                "removedCharacters": sum(len(glyphs[i]["char"]) for i in selected),
                "nativeBeforeTextSha256": sha(whole.encode("utf8")),
                "nativeAfterTextSha256": sha(expected.encode("utf8")),
                "retainedNativeTextVerified": True, "advanceCompensation": advances,
                "method": "delete-original-glyph-bytes-and-compensate-with-TJ"}


def stream_hashes(stream):
    stream = obj(stream)
    raw = getattr(stream, "_data", None)
    if raw is None:
        raw = stream.get_data()
    return {"rawSha256": sha(raw), "decodedSha256": sha(stream.get_data())}


def page_streams(page):
    contents = obj(page.get("/Contents"))
    if contents is None:
        return []
    return [stream_hashes(v) for v in contents] if isinstance(contents, ArrayObject) else [stream_hashes(contents)]


def semantic(value, seen=None, path="root"):
    """Object-ID-independent fingerprint; exclude annotation back-pointer /P."""
    seen = {} if seen is None else seen
    value = obj(value)
    if isinstance(value, (DictionaryObject, ArrayObject)):
        key = id(value)
        if key in seen:
            return {"referenceToPath": seen[key]}
        seen[key] = path
    if isinstance(value, DictionaryObject):
        result = {str(k): semantic(v, seen, path + "/" + str(k))
                  for k, v in sorted(value.items(), key=lambda row: str(row[0])) if k not in ("/P", "/Length")}
        if isinstance(value, StreamObject):
            result["streamBytes"] = stream_hashes(value)
        return result
    if isinstance(value, (ArrayObject, list, tuple)):
        return [semantic(v, seen, path + "/" + str(i)) for i, v in enumerate(value)]
    if isinstance(value, bytes):
        return {"bytes": value.hex()}
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    return str(value)


def fingerprint(value):
    return sha(json.dumps(semantic(value), ensure_ascii=False, sort_keys=True).encode("utf8"))


def annotation_proof(reader):
    return [{"page": i, "annotations": [{"subtype": str(obj(a).get("/Subtype", "")),
                "rect": [float(v) for v in obj(a).get("/Rect", [])], "sha256": fingerprint(a)}
                for a in obj(page.get("/Annots", []))]}
            for i, page in enumerate(reader.pages, 1)]


def resource_streams(reader):
    seen, records = set(), []
    def visit(value):
        value = obj(value)
        if isinstance(value, (DictionaryObject, ArrayObject)):
            key = id(value)
            if key in seen:
                return
            seen.add(key)
        if isinstance(value, StreamObject):
            records.append({"type": str(value.get("/Type", "")), "subtype": str(value.get("/Subtype", "")),
                            **stream_hashes(value)})
        if isinstance(value, DictionaryObject):
            for key, child in value.items():
                if value.get("/Type") == "/Page" and key == "/Contents":
                    continue
                visit(child)
        elif isinstance(value, (ArrayObject, list, tuple)):
            for child in value:
                visit(child)
    visit(reader.trailer["/Root"])
    return records


def stream_counter(records):
    return Counter(tuple(row[key] for key in ("type", "subtype", "rawSha256", "decodedSha256")) for row in records)


def isolated_resources(page):
    """merge_page mutates resource dictionaries; detach only their containers."""
    original = obj(page.get("/Resources", DictionaryObject()))
    detached = DictionaryObject()
    for key, value in original.items():
        resolved = obj(value)
        if isinstance(resolved, DictionaryObject) and not isinstance(resolved, StreamObject):
            detached[key] = DictionaryObject(dict(resolved.items()))
        elif isinstance(resolved, ArrayObject):
            detached[key] = ArrayObject(resolved)
        else:
            detached[key] = value
    page[NameObject("/Resources")] = detached


def check_overlay(page, source_page, reader):
    if page.get("/Annots"):
        raise ValueError("Donor must have no annotations/actions")
    if list(page.mediabox) != list(source_page.mediabox) or list(page.cropbox) != list(source_page.cropbox):
        raise ValueError("Donor/source page boxes differ; no implicit scaling or placement")
    if int(page.get("/Rotate", 0)) != 0 or int(source_page.get("/Rotate", 0)) != 0:
        raise ValueError("Rotated pages require an explicit coordinate transform")
    # Native path/font fragments only. Images could conceal white backgrounds
    # and defeat vector-only overlay; full-page fill rectangles are rejected.
    def inspect_resources(resources, visited):
        resources = obj(resources)
        for value in obj(resources.get("/XObject", DictionaryObject())).values():
            value = obj(value)
            if id(value) in visited:
                continue
            visited.add(id(value))
            if value.get("/Subtype") == "/Image":
                raise ValueError("Vector donor cannot contain raster images")
            if value.get("/Resources"):
                inspect_resources(value["/Resources"], visited)
    inspect_resources(page.get("/Resources", DictionaryObject()), set())
    ops = ContentStream(page.get_contents(), reader).operations
    for i, (args, op) in enumerate(ops):
        if op == b"re" and len(args) == 4 and abs(float(args[2])) >= float(page.mediabox.width) - .01 and abs(float(args[3])) >= float(page.mediabox.height) - .01:
            if any(next_op in (b"f", b"f*", b"B", b"B*", b"b", b"b*") for _, next_op in ops[i + 1:i + 5]):
                raise ValueError("Donor appears to paint an opaque full-page background")
    return {"vectorOnly": True, "noAnnotations": True, "samePageBoxes": True,
            "fullPageRectanglePaintRejected": True,
            "transparencyClaimBoundary": "No raster XObjects or page-size painted rectangles; caller must render-check the transparent fragment donor."}


def repair(input_pdf, output_pdf, plan):
    source, target = Path(input_pdf).resolve(), private_output(output_pdf)
    if source == target or target.exists():
        raise ValueError("Never overwrite source or existing output")
    pages = plan.get("pages", []) if isinstance(plan, dict) else plan
    if not isinstance(pages, list) or not pages:
        raise ValueError("Plan requires non-empty pages")
    source_hash = file_sha(source)
    if isinstance(plan, dict) and plan.get("sourceSha256") and plan["sourceSha256"] != source_hash:
        raise ValueError("Source SHA differs from reviewed plan")
    reader = PdfReader(source)
    if reader.is_encrypted:
        raise ValueError("Encrypted PDFs are not supported")
    writer = PdfWriter()
    writer.clone_document_from_reader(reader)
    before_resources = resource_streams(reader)
    before_annots = annotation_proof(reader)
    old_pages = [page_streams(page) for page in reader.pages]
    old_resource_fingerprints = [fingerprint(page.get("/Resources", DictionaryObject())) for page in reader.pages]
    targets, records, donors = set(), [], []
    for spec in pages:
        number = int(spec["page"])
        if number < 1 or number > len(reader.pages) or number in targets:
            raise ValueError("Invalid or repeated target page")
        targets.add(number)
        requests = spec.get("removeTexts")
        if not isinstance(requests, list) or not requests:
            raise ValueError("Target requires explicit removeTexts")
        donor_path = Path(spec["overlayPdf"]).resolve()
        donor_hash = file_sha(donor_path)
        if spec.get("overlaySha256") and spec["overlaySha256"] != donor_hash:
            raise ValueError("Donor SHA differs from plan")
        donor_reader = PdfReader(donor_path)
        donors.append((donor_path, donor_hash, donor_reader))  # keep handles/objects alive
        donor_number = int(spec.get("overlayPage", 1))
        if donor_number < 1 or donor_number > len(donor_reader.pages):
            raise ValueError("Invalid donor page")
        donor_page = donor_reader.pages[donor_number - 1]
        donor_proof = check_overlay(donor_page, reader.pages[number - 1], donor_reader)
        cs, record = patch_native(reader.pages[number - 1], reader, requests)
        page = writer.pages[number - 1]
        isolated_resources(page)
        # Do not use replace_contents here: it nullifies existing indirect
        # streams that might be shared by an untargeted page.
        page[NameObject("/Contents")] = writer._add_object(cs)
        annots = page.raw_get("/Annots") if "/Annots" in page else None
        page.merge_page(donor_page, over=True, expand=False)
        if annots is not None:
            page[NameObject("/Annots")] = annots
        elif "/Annots" in page:
            raise AssertionError("Merge introduced annotations")
        records.append({"page": number, "oldContentStreams": old_pages[number - 1],
                        "overlayPdf": str(donor_path), "overlaySha256": donor_hash,
                        "overlayPage": donor_number, "overlayProof": donor_proof, **record})
    if file_sha(source) != source_hash or any(file_sha(path) != digest for path, digest, _ in donors):
        raise ValueError("Source/donor changed during assembly")
    target.parent.mkdir(parents=True, exist_ok=True)
    stage = target.with_name("." + target.name + ".vector-fragments-" + uuid.uuid4().hex + ".pending.pdf")
    with stage.open("xb") as stream:
        writer.write(stream)
        stream.flush()
        os.fsync(stream.fileno())
    out = PdfReader(stage)
    after_resources = resource_streams(out)
    after_annots = annotation_proof(out)
    if len(reader.pages) != len(out.pages):
        raise AssertionError("Page count changed; inspect private stage " + str(stage))
    if before_annots != after_annots:
        raise AssertionError("Annotation/RichMedia payload changed; inspect private stage " + str(stage))
    missing = stream_counter(before_resources) - stream_counter(after_resources)
    if missing:
        raise AssertionError("Original non-page resource raw/decoded stream changed: " + repr(missing))
    untouched = []
    for number, (a, b) in enumerate(zip(reader.pages, out.pages), 1):
        if list(a.mediabox) != list(b.mediabox) or list(a.cropbox) != list(b.cropbox) or a.get("/Rotate", 0) != b.get("/Rotate", 0):
            raise AssertionError("Original page geometry changed")
        if number not in targets:
            if old_pages[number - 1] != page_streams(b):
                raise AssertionError("Untargeted encoded/decoded contents changed")
            if old_resource_fingerprints[number - 1] != fingerprint(b.get("/Resources", DictionaryObject())):
                raise AssertionError("Untargeted resource dictionary changed")
            untouched.append({"page": number, "contentStreams": old_pages[number - 1],
                              "resourceFingerprint": old_resource_fingerprints[number - 1]})
    stage_hash = file_sha(stage)
    # Exclusive creation is the cross-platform no-overwrite guarantee. This is
    # private output only; a failed copy is left for inspection, never forced.
    with stage.open("rb") as src, target.open("xb") as dst:
        shutil.copyfileobj(src, dst, 1024 * 1024)
        dst.flush()
        os.fsync(dst.fileno())
    if file_sha(target) != stage_hash:
        raise AssertionError("Output copy differs from verified private stage")
    stage.unlink()  # exact unique, private temp created by this invocation
    return {"passed": True, "source": str(source), "output": str(target), "sourceSha256": source_hash,
            "outputSha256": stage_hash, "pageCount": len(out.pages), "modifiedPages": sorted(targets),
            "method": "exact-native-glyph-removal-with-TJ-advance-and-transparent-vector-overlay",
            "allUntargetedPageStreamsRawAndDecodedIdentical": True,
            "allUntargetedPageResourcesIdentical": True, "allOriginalResourceStreamsRawAndDecodedPreserved": True,
            "allOriginalAnnotationsAndRichMediaPreserved": True, "invisibleTextFallbackUsed": False,
            "noRasterizationIntroduced": True, "originalResourceStreams": before_resources,
            "originalEmbeddedMedia": [row for row in before_resources if row["type"] == "/EmbeddedFile"],
            "originalAnnotationFingerprints": before_annots, "untargetedPages": untouched,
            "records": records,
            "limitation": "Structural/byte proof only. Caller must render each modified page and inspect equation placement; native PDF media playback is not tested."}


repair_pdf = repair


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input")
    parser.add_argument("output")
    parser.add_argument("plan")
    parser.add_argument("--report", required=True)
    args = parser.parse_args()
    report_path = private_output(args.report)
    if report_path.exists():
        raise FileExistsError(report_path)
    specification = json.loads(Path(args.plan).read_text(encoding="utf-8-sig"))
    proof = repair(args.input, args.output, specification)
    with report_path.open("x", encoding="utf8") as stream:
        json.dump(proof, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps({key: value for key, value in proof.items() if key in
        ("passed", "sourceSha256", "outputSha256", "pageCount", "modifiedPages", "method")}, ensure_ascii=True))

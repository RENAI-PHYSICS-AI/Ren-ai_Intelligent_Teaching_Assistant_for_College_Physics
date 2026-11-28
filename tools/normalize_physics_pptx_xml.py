#!/usr/bin/env python3
"""Lossless text / vector compatibility repairs for the physics PPTX build.

Usage:
  normalize_physics_pptx_xml.py svg INPUT.svg OUTPUT.svg
  normalize_physics_pptx_xml.py pptx INPUT.pptx OUTPUT.pptx LAYOUT.json

The source is never overwritten. PPTX repair uses ZIP + OOXML, not python-pptx.
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
import posixpath
import re
import subprocess
import sys
import zipfile
from collections import Counter
from pathlib import Path

from lxml import etree


SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
P = "http://schemas.openxmlformats.org/presentationml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
REL = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"svg": SVG, "a": A, "p": P, "r": R, "rel": REL}
URL_REF = re.compile(r"url\(\s*(['\"]?)#([^)'\"\s]+)\1\s*\)")
NUMBER_LENGTH = re.compile(r"^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*([A-Za-z%]*)\s*$")
LENGTH_UNITS = {"": 1, "px": 1, "pt": 96 / 72, "pc": 16, "in": 96, "cm": 96 / 2.54, "mm": 96 / 25.4, "q": 96 / 101.6}
SHAPE_NAME = re.compile(r"^native-(bullet|text)-(\d+)$")
RUNTIME_NODE = Path("C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe")


def xml_parser():
    return etree.XMLParser(resolve_entities=False, no_network=True, remove_blank_text=False)


def qname(namespace, local):
    return f"{{{namespace}}}{local}"


def local_name(tag):
    return etree.QName(tag).localname if isinstance(tag, str) else ""


def fnum(value):
    if not math.isfinite(value):
        raise ValueError("Non-finite SVG coordinate")
    if abs(value) < 1e-12:
        value = 0.0
    return format(value, ".15g")


def length(value, reference=None, default=0.0):
    if value is None:
        return default
    match = NUMBER_LENGTH.fullmatch(str(value))
    if not match:
        raise ValueError(f"Unsupported SVG length: {value!r}")
    number = float(match.group(1))
    unit = match.group(2).lower()
    if unit == "%":
        if reference is None:
            raise ValueError(f"SVG percentage without a viewport: {value!r}")
        return reference * number / 100
    if unit not in LENGTH_UNITS:
        raise ValueError(f"Unsupported SVG unit: {unit!r}")
    return number * LENGTH_UNITS[unit]


def viewbox(node):
    value = node.get("viewBox")
    if value is None:
        return None
    numbers = [float(part) for part in re.split(r"[\s,]+", value.strip()) if part]
    if len(numbers) != 4 or not all(math.isfinite(x) for x in numbers) or numbers[2] <= 0 or numbers[3] <= 0:
        raise ValueError(f"Invalid SVG viewBox: {value!r}")
    return numbers


def svg_signature(root):
    # Geometry and literal labels must survive; IDs and hrefs deliberately change.
    return {
        "paths": Counter(node.get("d", "") for node in root.iter(qname(SVG, "path"))),
        "texts": Counter("".join(node.itertext()) for node in root.iter(qname(SVG, "text"))),
        "uses": len(list(root.iter(qname(SVG, "use")))),
    }


def uniquify_svg_ids(root):
    """Give each nested SVG its own ID namespace, respecting nearest SVG scope."""
    scopes = list(root.iter(qname(SVG, "svg")))
    scope_index = {node: index for index, node in enumerate(scopes)}
    owner = {}
    maps = {node: {} for node in scopes}
    old_owners = {}
    occupied = {node.get("id") for node in root.iter() if isinstance(node.tag, str) and node.get("id")}

    def visit(node, scope):
        if node.tag == qname(SVG, "svg"):
            scope = node
        owner[node] = scope
        ident = node.get("id")
        if ident:
            if ident in maps[scope]:
                raise ValueError(f"Duplicate ID within one SVG scope: {ident}")
            replacement = ident if scope is root else f"office-svg-{scope_index[scope]}-{ident}"
            while replacement != ident and replacement in occupied:
                replacement = "o-" + replacement
            maps[scope][ident] = replacement
            occupied.add(replacement)
            old_owners.setdefault(ident, []).append(scope)
        for child in node:
            if isinstance(child.tag, str):
                visit(child, scope)

    visit(root, root)

    def resolve(ident, scope):
        current = scope
        while current is not None:
            if ident in maps[current]:
                return maps[current][ident]
            parent = current.getparent()
            while parent is not None and parent.tag != qname(SVG, "svg"):
                parent = parent.getparent()
            current = parent
        alternatives = old_owners.get(ident, [])
        if len(alternatives) == 1:
            return maps[alternatives[0]][ident]
        if len(alternatives) > 1:
            raise ValueError(f"Ambiguous cross-viewport SVG ID reference: {ident}")
        return ident

    renamed = 0
    for node, scope in owner.items():
        if node.get("id"):
            replacement = maps[scope][node.get("id")]
            renamed += replacement != node.get("id")
            node.set("id", replacement)
        for attr, value in list(node.attrib.items()):
            if attr == "id":
                continue
            if local_name(attr) == "href" and value.startswith("#"):
                node.set(attr, "#" + resolve(value[1:], scope))
            elif "url(" in value:
                node.set(attr, URL_REF.sub(lambda m: "url(#" + resolve(m.group(2), scope) + ")", value))
        if node.tag == qname(SVG, "style") and node.text:
            css = URL_REF.sub(lambda m: "url(#" + resolve(m.group(2), scope) + ")", node.text)
            # Replace ID selectors only in selector portions, never hexadecimal colors.
            css = re.sub(r"([^{}]+)\{", lambda m: re.sub(r"#([\w:.-]+)", lambda ref: "#" + resolve(ref.group(1), scope), m.group(1)) + "{", css)
            node.text = css
    return renamed


def viewport_matrix(node, width, height):
    box = viewbox(node)
    if box is None:
        return "", (width, height)
    origin_x, origin_y, box_width, box_height = box
    aspect = node.get("preserveAspectRatio", "xMidYMid meet").strip().split()
    if aspect and aspect[0] == "defer":
        aspect = aspect[1:]
    alignment = aspect[0] if aspect else "xMidYMid"
    mode = aspect[1] if len(aspect) > 1 else "meet"
    sx, sy = width / box_width, height / box_height
    offset_x = offset_y = 0.0
    if alignment != "none":
        match = re.fullmatch(r"x(Min|Mid|Max)Y(Min|Mid|Max)", alignment)
        if match is None or mode not in {"meet", "slice"}:
            raise ValueError(f"Unsupported preserveAspectRatio: {node.get('preserveAspectRatio')}")
        sx = sy = min(sx, sy) if mode == "meet" else max(sx, sy)
        align_fraction = {"Min": 0, "Mid": 0.5, "Max": 1}
        offset_x = (width - box_width * sx) * align_fraction[match.group(1)]
        offset_y = (height - box_height * sy) * align_fraction[match.group(2)]
    transform = f"translate({fnum(offset_x)} {fnum(offset_y)}) scale({fnum(sx)} {fnum(sy)}) translate({fnum(-origin_x)} {fnum(-origin_y)})"
    return transform, (box_width, box_height)


def expand_svg_uses(root):
    """Inline glyph references, including use-of-use font-size aliases.

    Some presentation SVG renderers accept standalone paths but omit SVG2 href
    glyph references. The same d geometry is cloned; each use's transformation,
    x/y displacement, presentation attributes and referenced transform survive.
    Original definitions are retained, so other references remain valid.
    """
    definitions = {node.get("id"): copy.deepcopy(node) for node in root.iter() if isinstance(node.tag, str) and node.get("id")}
    expanded = 0

    def inline(node, stack=(), clone=False):
        nonlocal expanded
        if node.tag != qname(SVG, "use"):
            if clone:
                node.attrib.pop("id", None)
            for child in list(node):
                if isinstance(child.tag, str):
                    replacement = inline(child, stack, clone)
                    if replacement is not child:
                        node.replace(child, replacement)
            return node
        href = node.get("href", node.get(qname(XLINK, "href"), ""))
        if not href.startswith("#") or href[1:] not in definitions:
            raise ValueError(f"Unsupported SVG use reference: {href!r}")
        ident = href[1:]
        if ident in stack:
            raise ValueError(f"Cyclic SVG use reference: {' -> '.join(stack + (ident,))}")
        reference = copy.deepcopy(definitions[ident])
        if reference.tag in {qname(SVG, "symbol"), qname(SVG, "svg")}:
            raise ValueError("SVG symbol/viewport use needs an explicit viewport before inlining")
        group = etree.Element(qname(SVG, "g"))
        ignored = {"x", "y", "width", "height", "href", qname(XLINK, "href"), "transform"}
        if clone:
            ignored.add("id")
        for attr, value in node.attrib.items():
            if attr not in ignored:
                group.set(attr, value)
        translation = f"translate({fnum(length(node.get('x')))} {fnum(length(node.get('y')))})"
        group.set("transform", " ".join(part for part in [node.get("transform", "").strip(), translation] if part))
        group.text = node.text
        group.tail = node.tail
        group.append(inline(reference, stack + (ident,), clone=True))
        expanded += 1
        return group

    inline(root)
    if any(True for _ in root.iter(qname(SVG, "use"))):
        raise ValueError("SVG use expansion left references")
    return expanded


def outline_svg_text(root):
    """Outline the standard, explicitly positioned source text/tspan labels.

    Coordinates / anchors are applied to original-font glyph outlines. Original
    Unicode strings remain in SVG metadata, not in the renderer's font pipeline.
    Reject complex text layout rather than silently moving an unknown label.
    """
    original_nodes = [node for node in root.iter(qname(SVG, "text")) if not any(parent.tag == qname(SVG, "metadata") for parent in node.iterancestors())]
    if not original_nodes:
        return 0, 0
    labels = []
    records = []
    for node in original_nodes:
        if node.text and node.text.strip():
            raise ValueError("SVG outline requires source text in explicit tspan elements")
        if not len(node) or any(child.tag != qname(SVG, "tspan") for child in node):
            raise ValueError("Unsupported SVG text child: expected positioned tspan")
        size = length(node.get("font-size"))
        if size <= 0:
            raise ValueError("SVG label has no positive explicit font-size")
        weight = node.get("font-weight", "400")
        if weight not in {"400", "700"}:
            raise ValueError(f"Unsupported SVG source font weight: {weight}")
        family = node.get("font-family", "")
        if not family.startswith("Microsoft YaHei"):
            raise ValueError(f"Unsupported SVG source font family: {family}")
        baseline = length(node.get("y"))
        for span in node:
            if set(span.attrib) - {"x", "dy"} or len(span) or (span.tail and span.tail.strip()):
                raise ValueError("Unsupported SVG tspan layout; cannot preserve coordinates")
            x = length(span.get("x", node.get("x")))
            baseline += length(span.get("dy"))
            text = span.text or ""
            labels.append({"text": text, "fontSize": size, "weight": int(weight), "anchor": node.get("text-anchor", "start")})
            records.append((node, x, baseline, text))
    helper = Path(__file__).resolve().with_name("outline_physics_svg_text.mjs")
    result = subprocess.run([str(RUNTIME_NODE), str(helper)], input=json.dumps({"labels": labels}, ensure_ascii=False), text=True, encoding="utf-8", capture_output=True, check=False)
    if result.returncode:
        raise ValueError(f"SVG font-outline helper failed: {result.stderr.strip()}")
    outlined = json.loads(result.stdout).get("labels", [])
    if len(outlined) != len(records):
        raise ValueError("SVG font-outline label coverage differs")
    groups = {}
    outline_paths = 0
    for record, glyphs in zip(records, outlined):
        node, x, y, text = record
        if glyphs.get("missing"):
            raise ValueError(f"SVG font-outline missing glyphs: {glyphs['missing']}")
        if node not in groups:
            group = etree.Element(qname(SVG, "g"))
            for attr, value in node.attrib.items():
                if attr not in {"x", "y", "font-family", "font-size", "font-weight", "text-anchor"}:
                    group.set(attr, value)
            group.set("data-outlined-text", "".join(node.itertext()))
            group.set("aria-label", node.get("aria-label", "".join(node.itertext())))
            group.tail = node.tail
            groups[node] = group
        path = glyphs.get("d", "")
        if text.strip() and not path:
            raise ValueError(f"Empty glyph outline for nonblank SVG label: {text}")
        if path:
            etree.SubElement(groups[node], qname(SVG, "path"), d=path, transform=f"translate({fnum(x)} {fnum(y)})", **{"data-source-text": text})
            outline_paths += 1
    for node, group in groups.items():
        metadata = etree.SubElement(group, qname(SVG, "metadata"))
        original = copy.deepcopy(node)
        original.attrib.pop("id", None)
        original.tail = None
        # Keep the editable source inert. Some Office SVG importers traverse
        # SVG <text> even inside <metadata>, painting it on top of the glyph
        # outline. Escaped XML retains the exact source without a second
        # renderable text subtree.
        metadata.text = etree.tostring(original, encoding="unicode")
        node.getparent().replace(node, group)
    return len(original_nodes), outline_paths


def flatten_svg(input_path, output_path):
    source = Path(input_path).resolve()
    target = Path(output_path).resolve()
    if source == target:
        raise ValueError("SVG output must differ from input")
    source_bytes = source.read_bytes()
    root = etree.fromstring(source_bytes, parser=xml_parser())
    if root.tag != qname(SVG, "svg"):
        raise ValueError("Expected an SVG document")
    before = svg_signature(root)
    renamed = uniquify_svg_ids(root)
    box = viewbox(root)
    root_viewport = (box[2], box[3]) if box else (length(root.get("width"), default=300), length(root.get("height"), default=150))
    flattened = 0
    generated_ids = {node.get("id") for node in root.iter() if isinstance(node.tag, str) and node.get("id")}

    def visit(parent, viewport):
        nonlocal flattened
        for node in list(parent):
            if not isinstance(node.tag, str):
                continue
            if node.tag != qname(SVG, "svg"):
                visit(node, viewport)
                continue
            flattened += 1
            width = length(node.get("width"), viewport[0], viewport[0])
            height = length(node.get("height"), viewport[1], viewport[1])
            if width < 0 or height < 0:
                raise ValueError("Negative nested SVG viewport")
            tx = length(node.get("x"), viewport[0])
            ty = length(node.get("y"), viewport[1])
            matrix, child_viewport = viewport_matrix(node, width, height)
            visit(node, child_viewport)
            outer = etree.Element(qname(SVG, "g"))
            removed = {"x", "y", "width", "height", "viewBox", "preserveAspectRatio", "version", "baseProfile", "transform"}
            for attr, value in node.attrib.items():
                if attr not in removed:
                    outer.set(attr, value)
            original_transform = node.get("transform", "").strip()
            outer.set("transform", " ".join(part for part in [original_transform, f"translate({fnum(tx)} {fnum(ty)})"] if part))
            outer.tail = node.tail
            inner = etree.Element(qname(SVG, "g"))
            if matrix:
                inner.set("transform", matrix)
            inner.text = node.text
            for child in list(node):
                inner.append(child)
            overflow = node.get("overflow")
            style_overflow = re.search(r"(?:^|;)\s*overflow\s*:\s*([^;]+)", node.get("style", ""))
            if style_overflow:
                overflow = style_overflow.group(1).strip()
            # A nested SVG has a clipped viewport by default; the root does not.
            if overflow != "visible":
                clip_id = f"office-svg-viewport-{flattened}"
                while clip_id in generated_ids:
                    clip_id = "o-" + clip_id
                generated_ids.add(clip_id)
                defs = etree.SubElement(outer, qname(SVG, "defs"))
                clip = etree.SubElement(defs, qname(SVG, "clipPath"), id=clip_id, clipPathUnits="userSpaceOnUse")
                etree.SubElement(clip, qname(SVG, "rect"), x="0", y="0", width=fnum(width), height=fnum(height))
                clipped = etree.SubElement(outer, qname(SVG, "g"), {"clip-path": f"url(#{clip_id})"})
                clipped.append(inner)
            else:
                outer.append(inner)
            if width == 0 or height == 0:
                outer.set("display", "none")
            parent.replace(node, outer)

    visit(root, root_viewport)
    translated_root = bool(box and (box[0] != 0 or box[1] != 0))
    if translated_root:
        content = etree.Element(qname(SVG, "g"), transform=f"translate({fnum(-box[0])} {fnum(-box[1])})")
        content.text = root.text
        root.text = None
        for child in list(root):
            content.append(child)
        root.append(content)
        root.set("viewBox", f"0 0 {fnum(box[2])} {fnum(box[3])}")
    if svg_signature(root) != before:
        raise ValueError("SVG path geometry, text labels, or use count changed")
    expanded_uses = expand_svg_uses(root)
    expanded_signature = svg_signature(root)
    # Every existing path is retained verbatim, and new glyphs only clone known d.
    if any(expanded_signature["paths"][geometry] < count for geometry, count in before["paths"].items()) or set(expanded_signature["paths"]) - set(before["paths"]):
        raise ValueError("Use expansion changed an original SVG path geometry")
    text_labels_outlined, text_outline_paths = outline_svg_text(root)
    final_signature = svg_signature(root)
    preserved_labels = Counter(node.get("data-outlined-text", "")
                               for node in root.iter(qname(SVG, "g"))
                               if node.get("data-outlined-text") is not None)
    if preserved_labels != before["texts"]:
        raise ValueError("SVG original label strings were not preserved in metadata")
    if len(list(root.iter(qname(SVG, "svg")))) != 1:
        raise ValueError("SVG flattening left a nested viewport")
    all_ids = [node.get("id") for node in root.iter() if isinstance(node.tag, str) and node.get("id")]
    if len(all_ids) != len(set(all_ids)):
        raise ValueError("Flattened SVG has duplicate IDs")
    for node in root.iter():
        if not isinstance(node.tag, str):
            continue
        for attr, value in node.attrib.items():
            refs = [value[1:]] if local_name(attr) == "href" and value.startswith("#") else []
            refs += [m.group(2) for m in URL_REF.finditer(value)]
            for ident in refs:
                if ident not in generated_ids:
                    raise ValueError(f"Unresolved SVG reference: {ident}")
    target.parent.mkdir(parents=True, exist_ok=True)
    output = etree.tostring(root, encoding="UTF-8", xml_declaration=True)
    target.write_bytes(output)
    if source.read_bytes() != source_bytes:
        raise ValueError("Source SVG changed during normalization")
    return {"mode": "svg", "input": str(source), "output": str(target), "nestedViewportsFlattened": flattened, "idsRenamed": renamed, "rootViewBoxTranslated": translated_root, "originalPathCount": sum(before["paths"].values()), "pathCount": sum(final_signature["paths"].values()), "textCount": sum(preserved_labels.values()), "textLabelsOutlined": text_labels_outlined, "textOutlinePaths": text_outline_paths, "originalUseCount": before["uses"], "usesExpanded": expanded_uses, "remainingUseCount": final_signature["uses"], "inputSha256": hashlib.sha256(source_bytes).hexdigest(), "outputSha256": hashlib.sha256(output).hexdigest()}


def ensure_child(parent, tag, first=False):
    child = parent.find(tag)
    if child is None:
        child = etree.Element(tag)
        parent.insert(0, child) if first else parent.append(child)
    return child


def insert_ppr_child(ppr, child, successors):
    for index, sibling in enumerate(ppr):
        if local_name(sibling.tag) in successors:
            ppr.insert(index, child)
            return
    ppr.append(child)


def repair_bullet(paragraph):
    ppr = ensure_child(paragraph, qname(A, "pPr"), first=True)
    for child in list(ppr):
        if local_name(child.tag) in {"buNone", "buChar", "buAutoNum", "buBlip", "buClr", "buClrTx"}:
            ppr.remove(child)
    color = etree.Element(qname(A, "buClr"))
    etree.SubElement(color, qname(A, "srgbClr"), val="20C9D8")
    insert_ppr_child(ppr, color, {"buSzTx", "buSzPct", "buSzPts", "buFontTx", "buFont", "buChar", "buAutoNum", "buBlip", "tabLst", "defRPr", "extLst"})
    bullet = etree.Element(qname(A, "buChar"), char="•")
    insert_ppr_child(ppr, bullet, {"tabLst", "defRPr", "extLst"})


def repair_native_line_spacing(shape, block, slide_number):
    """CSS lineHeight is an absolute pixel distance, not a font-metric ratio."""
    line_height = block.get("lineHeight")
    if line_height is None:
        return 0
    value = float(line_height)
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"Slide {slide_number} invalid native line height")
    paragraphs = 0
    for paragraph in shape.findall("p:txBody/a:p", NS):
        ppr = ensure_child(paragraph, qname(A, "pPr"), first=True)
        line = ppr.find(qname(A, "lnSpc"))
        if line is None:
            line = etree.Element(qname(A, "lnSpc"))
            ppr.insert(0, line)
        for child in list(line):
            line.remove(child)
        etree.SubElement(line, qname(A, "spcPts"), val=str(round(value * 75)))
        paragraphs += 1
    return paragraphs


def set_font(rpr, typeface, points):
    rpr.set("sz", str(round(points * 100)))
    rpr.set("lang", "zh-CN")
    for family in ["latin", "ea", "cs"]:
        font = rpr.find(qname(A, family))
        if font is None:
            font = etree.Element(qname(A, family))
            # Font children precede symbol fonts / links / rtl / extLst in CT_TextCharacterProperties.
            successors = {"sym", "hlinkClick", "hlinkMouseOver", "rtl", "extLst"}
            if family == "latin":
                successors |= {"ea", "cs"}
            elif family == "ea":
                successors.add("cs")
            insert_ppr_child(rpr, font, successors)
        font.set("typeface", typeface)


def set_paragraph_language(paragraph, notes_font=False):
    ppr = ensure_child(paragraph, qname(A, "pPr"), first=True)
    default = ppr.find(qname(A, "defRPr"))
    if default is None:
        default = etree.Element(qname(A, "defRPr"))
        insert_ppr_child(ppr, default, {"extLst"})
    default.set("lang", "zh-CN")
    if notes_font:
        set_font(default, "Microsoft YaHei", 14)
    for run in list(paragraph.findall(qname(A, "r"))) + list(paragraph.findall(qname(A, "fld"))):
        rpr = ensure_child(run, qname(A, "rPr"), first=True)
        rpr.set("lang", "zh-CN")
        if notes_font:
            set_font(rpr, "Microsoft YaHei", 14)
    end = paragraph.find(qname(A, "endParaRPr"))
    if end is None:
        end = etree.SubElement(paragraph, qname(A, "endParaRPr"))
    end.set("lang", "zh-CN")
    if notes_font:
        set_font(end, "Microsoft YaHei", 14)


def paragraph_text_snapshot(root):
    """Capture paragraph order and exact text/line breaks; run styling is excluded."""
    return [tuple((local_name(child.tag), "".join(child.itertext())) for child in paragraph if child.tag in {qname(A, "r"), qname(A, "fld"), qname(A, "br")}) for paragraph in root.iter(qname(A, "p"))]


def repair_rich_runs(shape, block, slide_number):
    expected = block.get("richText", block.get("runs", []))
    scripted = any(run.get("subscript") or run.get("superscript") for run in expected)
    block_spacing = block.get("letterSpacingPx", block.get("letterSpacing"))
    spaced = block_spacing is not None or any(run.get("letterSpacingPx", run.get("letterSpacing")) is not None for run in expected)
    if not scripted and not spaced:
        return 0, 0
    actual = shape.findall("p:txBody/a:p/a:r", NS)
    if expected and len(actual) != len(expected):
        raise ValueError(f"Slide {slide_number} rich-run count differs: {len(actual)} != {len(expected)}")
    repaired = spaced_runs = 0
    if block_spacing is not None:
        value = float(block_spacing)
        if not math.isfinite(value):
            raise ValueError(f"Slide {slide_number} non-finite letter spacing")
        for paragraph in shape.findall("p:txBody/a:p", NS):
            ppr = ensure_child(paragraph, qname(A, "pPr"), first=True)
            default = ppr.find(qname(A, "defRPr"))
            if default is None:
                default = etree.Element(qname(A, "defRPr"))
                insert_ppr_child(ppr, default, {"extLst"})
            default.set("spc", str(round(value * 75)))
    for index, run in enumerate(actual):
        source = expected[index] if expected else {}
        text = "".join(run.xpath("./a:t/text()", namespaces=NS))
        if expected and text != source.get("text", source.get("run", "")):
            raise ValueError(f"Slide {slide_number} rich run {index} text changed")
        if source.get("subscript") and source.get("superscript"):
            raise ValueError(f"Slide {slide_number} has a simultaneously sub/sup run")
        if source.get("subscript") or source.get("superscript"):
            font_size = float(source["fontSize"])
            if not math.isfinite(font_size) or font_size <= 0:
                raise ValueError(f"Slide {slide_number} invalid script font size")
            rpr = ensure_child(run, qname(A, "rPr"), first=True)
            rpr.set("baseline", "-25000" if source.get("subscript") else "30000")
            # Structured run sizes are overwritten by the shape-wide style at
            # export. Restore only HTML scripts from CSS px to 1/100 point.
            rpr.set("sz", str(round(font_size * 75)))
            repaired += 1
        spacing = source.get("letterSpacingPx", source.get("letterSpacing", block_spacing))
        if spacing is not None:
            value = float(spacing)
            if not math.isfinite(value):
                raise ValueError(f"Slide {slide_number} non-finite run letter spacing")
            rpr = ensure_child(run, qname(A, "rPr"), first=True)
            rpr.set("spc", str(round(value * 75)))
            spaced_runs += 1
    return repaired, spaced_runs


def selftest_rich_run_sizes():
    """Check exact script sizes and lossless ordinary-run/style preservation."""
    texts = ["r", "m+5", "²−r", "m", "²=", "γ−1", "。"]
    shape = etree.Element(qname(P, "sp"), nsmap={"p": P, "a": A})
    properties = etree.SubElement(shape, qname(P, "spPr"))
    etree.SubElement(properties, qname(A, "xfrm"), rot="0")
    body = etree.SubElement(shape, qname(P, "txBody"))
    etree.SubElement(body, qname(A, "bodyPr"), wrap="none")
    etree.SubElement(body, qname(A, "lstStyle"))
    paragraph = etree.SubElement(body, qname(A, "p"))
    ppr = etree.SubElement(paragraph, qname(A, "pPr"), marL="0")
    etree.SubElement(ppr, qname(A, "defRPr"), sz="1700", spc="0")
    expected = []
    for index, text in enumerate(texts):
        run = etree.SubElement(paragraph, qname(A, "r"))
        rpr = etree.SubElement(run, qname(A, "rPr"), sz="1700", spc="0", b="0", i="0", lang="zh-CN")
        for family in ["latin", "ea", "cs"]:
            etree.SubElement(rpr, qname(A, family), typeface="Microsoft YaHei")
        fill = etree.SubElement(rpr, qname(A, "solidFill"))
        etree.SubElement(fill, qname(A, "srgbClr"), val="EEF8FF")
        etree.SubElement(run, qname(A, "t")).text = text
        expected.append({"text": text, "fontSize": 18.889 if index in {1, 3, 5} else 22.667,
                         "subscript": index in {1, 3}, "superscript": index == 5,
                         "letterSpacing": 0})
    before = copy.deepcopy(shape)
    block = {"richText": expected, "letterSpacing": 0}
    repaired, spaced = repair_rich_runs(shape, block, 1)
    if (repaired, spaced) != (3, len(texts)):
        raise ValueError("Script-size selftest repair coverage differs")
    wanted = copy.deepcopy(before)
    wanted_runs = wanted.findall("p:txBody/a:p/a:r", NS)
    for index, baseline in [(1, "-25000"), (3, "-25000"), (5, "30000")]:
        rpr = wanted_runs[index].find("a:rPr", NS)
        rpr.set("baseline", baseline)
        rpr.set("sz", "1417")
    if etree.tostring(shape, method="c14n") != etree.tostring(wanted, method="c14n"):
        raise ValueError("Script-size selftest changed text, family, spacing, or an ordinary run")
    once = etree.tostring(shape, method="c14n")
    repair_rich_runs(shape, block, 1)
    if etree.tostring(shape, method="c14n") != once:
        raise ValueError("Script-size selftest is not idempotent")
    return {"mode": "selftest", "scriptRuns": 3, "subscriptRuns": 2, "superscriptRuns": 1,
            "exactScriptSize100Pt": 1417, "ordinaryRunsUnchanged": 4,
            "textFontFamiliesAndSpacingUnchanged": True, "idempotent": True}


def resolve_part(base_part, target):
    return posixpath.normpath(posixpath.join(posixpath.dirname(base_part), target)).lstrip("/")


def rels_part(part):
    directory, name = posixpath.split(part)
    return posixpath.join(directory, "_rels", name + ".rels")


def relationships(archive, part):
    root = etree.fromstring(archive.read(rels_part(part)), parser=xml_parser())
    return {node.get("Id"): node for node in root}


def ordered_slides(archive):
    part = "ppt/presentation.xml"
    root = etree.fromstring(archive.read(part), parser=xml_parser())
    rels = relationships(archive, part)
    return [resolve_part(part, rels[node.get(qname(R, "id"))].get("Target")) for node in root.findall("p:sldIdLst/p:sldId", NS)]


def normalize_pptx(input_path, output_path, layout_path):
    source = Path(input_path).resolve()
    target = Path(output_path).resolve()
    if source == target:
        raise ValueError("PPTX output must differ from input")
    source_hash = hashlib.sha256(source.read_bytes()).hexdigest()
    layout = json.loads(Path(layout_path).read_text(encoding="utf-8-sig"))
    pages = layout.get("pages", layout.get("slides"))
    if not isinstance(pages, list):
        raise ValueError("Layout must contain pages[]")
    modified = {}
    bullets = scripts = spacings = line_spacings = notes_count = 0
    with zipfile.ZipFile(source, "r") as archive:
        if archive.testzip():
            raise ValueError("Input ZIP has a corrupt member")
        infos = archive.infolist()
        if len({item.filename for item in infos}) != len(infos):
            raise ValueError("Input ZIP contains duplicate members")
        slides = ordered_slides(archive)
        if len(slides) != len(pages):
            raise ValueError(f"Slide/layout count differs: {len(slides)} != {len(pages)}")
        used_notes = set()
        for index, (part, page) in enumerate(zip(slides, pages), 1):
            if page.get("page", index) != index:
                raise ValueError(f"Layout page order changed at {index}")
            root = etree.fromstring(archive.read(part), parser=xml_parser())
            before = paragraph_text_snapshot(root)
            blocks = page.get("textBlocks", [])
            by_name = {block["shapeName"]: block for block in blocks if block.get("shapeName")}
            seen_blocks = set()
            for shape in root.findall("p:cSld/p:spTree/p:sp", NS):
                cpr = shape.find("p:nvSpPr/p:cNvPr", NS)
                name = cpr.get("name", "") if cpr is not None else ""
                match = SHAPE_NAME.fullmatch(name)
                block = by_name.get(name)
                if block is None and match:
                    block_index = int(match.group(2))
                    if block_index >= len(blocks):
                        raise ValueError(f"Slide {index}: invalid native block name {name}")
                    block = blocks[block_index]
                    seen_blocks.add(block_index)
                    if bool(block.get("isBullet")) != (match.group(1) == "bullet"):
                        raise ValueError(f"Slide {index}: bullet role differs for {name}")
                if block is not None:
                    if block.get("isBullet"):
                        for paragraph in shape.findall("p:txBody/a:p", NS):
                            repair_bullet(paragraph)
                            bullets += 1
                    line_spacings += repair_native_line_spacing(shape, block, index)
                    repaired_scripts, repaired_spacings = repair_rich_runs(shape, block, index)
                    scripts += repaired_scripts
                    spacings += repaired_spacings
            if any(SHAPE_NAME.fullmatch(node.get("name", "")) for node in root.findall("p:cSld/p:spTree/p:sp/p:nvSpPr/p:cNvPr", NS)):
                if seen_blocks != set(range(len(blocks))):
                    raise ValueError(f"Slide {index}: native block coverage differs: {sorted(seen_blocks)} / {len(blocks)}")
            for paragraph in root.iter(qname(A, "p")):
                set_paragraph_language(paragraph)
            if paragraph_text_snapshot(root) != before:
                raise ValueError(f"Slide {index} paragraph text changed")
            modified[part] = etree.tostring(root, encoding="UTF-8", xml_declaration=True, standalone=True)
            notes_rels = [node for node in relationships(archive, part).values() if node.get("Type", "").endswith("/notesSlide")]
            if len(notes_rels) != 1:
                raise ValueError(f"Slide {index} must have one notes relationship")
            notes_part = resolve_part(part, notes_rels[0].get("Target"))
            if notes_part in used_notes:
                raise ValueError(f"Slide {index} shares a notes part")
            used_notes.add(notes_part)
            notes_root = etree.fromstring(archive.read(notes_part), parser=xml_parser())
            notes_before = paragraph_text_snapshot(notes_root)
            body_shapes = [shape for shape in notes_root.findall("p:cSld/p:spTree/p:sp", NS) if shape.find("p:nvSpPr/p:nvPr/p:ph[@type='body']", NS) is not None]
            if len(body_shapes) != 1:
                raise ValueError(f"Slide {index} must have one notes body placeholder")
            for paragraph in body_shapes[0].findall("p:txBody/a:p", NS):
                set_paragraph_language(paragraph, notes_font=True)
            if paragraph_text_snapshot(notes_root) != notes_before:
                raise ValueError(f"Slide {index} notes text/paragraphs changed")
            modified[notes_part] = etree.tostring(notes_root, encoding="UTF-8", xml_declaration=True, standalone=True)
            notes_count += 1
        target.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(target, "w") as output:
            output.comment = archive.comment
            for info in infos:
                output.writestr(info, modified.get(info.filename, archive.read(info.filename)))
    if hashlib.sha256(source.read_bytes()).hexdigest() != source_hash:
        raise ValueError("Input PPTX changed during normalization")
    return {"mode": "pptx", "input": str(source), "output": str(target), "slideCount": len(pages), "bulletParagraphsRestored": bullets, "scriptRunsRestored": scripts, "letterSpacingRunsRestored": spacings, "exactLineSpacingParagraphs": line_spacings, "notesBodiesFormatted": notes_count, "modifiedXmlParts": len(modified), "inputSha256": source_hash, "outputSha256": hashlib.sha256(target.read_bytes()).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    modes = parser.add_subparsers(dest="mode", required=True)
    svg = modes.add_parser("svg")
    svg.add_argument("input")
    svg.add_argument("output")
    pptx = modes.add_parser("pptx")
    pptx.add_argument("input")
    pptx.add_argument("output")
    pptx.add_argument("layout")
    modes.add_parser("selftest", help="Check exact native script sizes without writing files")
    args = parser.parse_args()
    try:
        if args.mode == "selftest":
            result = selftest_rich_run_sizes()
        else:
            result = flatten_svg(args.input, args.output) if args.mode == "svg" else normalize_pptx(args.input, args.output, args.layout)
        print(json.dumps(result, ensure_ascii=False))
    except (ValueError, OSError, KeyError, etree.XMLSyntaxError, zipfile.BadZipFile) as error:
        print(f"Normalization failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

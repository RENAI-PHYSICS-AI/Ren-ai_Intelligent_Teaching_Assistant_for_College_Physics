"""Surgically merge one authored slide and an embedded MP4 into a PPTX.

No presentation round-trip and no python-pptx: existing slide XML is changed
only at its final page-number text run and, on covers only, the root-approved
exact stale literal "90分钟 · 24页课堂版". Existing notes are replaced from the
authoritative notes list. Every other original ZIP entry is byte-preserved.
The one-page donor must have a picture named ``course-media-poster``.

Primary references for the media representation:
https://learn.microsoft.com/en-us/office/open-xml/presentation/how-to-add-a-video-to-a-slide-in-a-presentation
https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.presentation.video
https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.presentation.commonmedianode

Import/inspection/rendering with @oai/artifact-tool is a separate, read-only
step. ZIP/schema checks cannot prove actual PowerPoint video playback.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import posixpath
import re
import zipfile
from copy import deepcopy
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlsplit

from lxml import etree as ET


P = "http://schemas.openxmlformats.org/presentationml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
CT = "http://schemas.openxmlformats.org/package/2006/content-types"
P14 = "http://schemas.microsoft.com/office/powerpoint/2010/main"
AP = "http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"
VT = "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"
NS = {"p": P, "a": A, "r": R, "pr": PKG, "ct": CT, "p14": P14}
REL = R + "/"
MEDIA_REL = "http://schemas.microsoft.com/office/2007/relationships/media"
VIDEO_EXT_URI = "{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"
XML_PARSER = ET.XMLParser(resolve_entities=False, no_network=True)


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def parse(data: bytes) -> ET._Element:
    return ET.fromstring(data, parser=XML_PARSER)


def xml_bytes(root: ET._Element) -> bytes:
    return ET.tostring(root, encoding="UTF-8", xml_declaration=True)


def read_package(path: str | Path) -> tuple[dict[str, bytes], dict[str, zipfile.ZipInfo]]:
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise ValueError(f"Duplicate ZIP entries in {path}")
        if archive.testzip() is not None:
            raise ValueError(f"Corrupt ZIP in {path}")
        return ({n: archive.read(n) for n in names}, {i.filename: i for i in archive.infolist()})


def rels_name(part: str) -> str:
    if not part:
        return "_rels/.rels"
    directory, basename = posixpath.split(part)
    return posixpath.join(directory, "_rels", basename + ".rels")


def source_part(rels_part: str) -> str:
    if rels_part == "_rels/.rels":
        return ""
    directory, basename = posixpath.split(rels_part)
    if posixpath.basename(directory) != "_rels" or not basename.endswith(".rels"):
        raise ValueError(f"Invalid relationship part: {rels_part}")
    return posixpath.join(posixpath.dirname(directory), basename[:-5])


def resolve_target(part: str, target: str) -> str:
    # OPC part URIs may be absolute, relative and percent-encoded.
    url = urlsplit(target)
    if url.scheme or url.netloc:
        raise ValueError(f"Non-external relationship has a URL target: {target}")
    raw = unquote(url.path)
    result = posixpath.normpath(raw.lstrip("/") if raw.startswith("/") else posixpath.join(posixpath.dirname(part), raw))
    if result == ".." or result.startswith("../"):
        raise ValueError(f"Relationship escapes package: {part} -> {target}")
    return result


def relationship_rows(package: dict[str, bytes], part: str) -> list[ET._Element]:
    data = package.get(rels_name(part))
    return list(parse(data)) if data else []


def target_of_type(package: dict[str, bytes], part: str, rel_type: str) -> list[str]:
    return [resolve_target(part, row.get("Target", ""))
            for row in relationship_rows(package, part)
            if row.get("Type") == rel_type and row.get("TargetMode") != "External"]


def slides_in_order(package: dict[str, bytes]) -> list[str]:
    tree = parse(package["ppt/presentation.xml"])
    rows = {row.get("Id"): row for row in relationship_rows(package, "ppt/presentation.xml")}
    result = []
    for node in tree.findall("p:sldIdLst/p:sldId", NS):
        rid = node.get(f"{{{R}}}id")
        row = rows[rid]
        if row.get("Type") != REL + "slide":
            raise ValueError(f"Slide relationship {rid} is not a slide")
        result.append(resolve_target("ppt/presentation.xml", row.get("Target", "")))
    return result


def slide_size(package: dict[str, bytes]) -> tuple[int, int]:
    node = parse(package["ppt/presentation.xml"]).find("p:sldSz", NS)
    if node is None:
        raise ValueError("Missing slide size")
    return int(node.get("cx")), int(node.get("cy"))


def normalize_notes(notes: Any) -> list[str]:
    """Accept strings or page records with a verbatim noteText field."""
    if isinstance(notes, dict):
        notes = notes.get("pages", notes.get("notes"))
    if not isinstance(notes, list):
        raise TypeError("Notes must be a list, or an object containing pages/notes")
    result = []
    for index, value in enumerate(notes, 1):
        if isinstance(value, dict):
            if value.get("page", index) != index:
                raise ValueError(f"Notes page order differs at {index}")
            value = value.get("noteText")
        if not isinstance(value, str):
            raise TypeError(f"Notes page {index} needs a string or noteText")
        if "\r" in value:
            raise ValueError(f"Notes page {index} has CR; normalize upstream to LF for an exact comparison")
        if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", value):
            raise ValueError(f"Notes page {index} contains an invalid XML character")
        result.append(value)
    return result


def notes_body(root: ET._Element) -> ET._Element:
    shapes = root.xpath("./p:cSld/p:spTree/p:sp[p:nvSpPr/p:nvPr/p:ph[@type='body']]", namespaces=NS)
    if len(shapes) != 1:
        raise ValueError(f"Expected one notes body placeholder, found {len(shapes)}")
    body = shapes[0].find("p:txBody", NS)
    if body is None:
        raise ValueError("Notes body has no txBody")
    return body


def extract_notes_text(data: bytes) -> str:
    body = notes_body(parse(data))
    # a:br is included for robust validation of existing imported notes.
    lines = []
    for paragraph in body.findall("a:p", NS):
        pieces = []
        for item in paragraph.iter():
            if item.tag == f"{{{A}}}t":
                pieces.append(item.text or "")
            elif item.tag == f"{{{A}}}br":
                pieces.append("\n")
        lines.append("".join(pieces))
    return "\n".join(lines)


def replace_notes_text(data: bytes, text: str) -> bytes:
    tree = parse(data)
    body = notes_body(tree)
    for paragraph in list(body.findall("a:p", NS)):
        body.remove(paragraph)
    for line in text.split("\n"):
        para = ET.SubElement(body, f"{{{A}}}p")
        ppr = ET.SubElement(para, f"{{{A}}}pPr")
        default = ET.SubElement(ppr, f"{{{A}}}defRPr", lang="zh-CN", sz="1400")
        for family in ["latin", "ea", "cs"]:
            ET.SubElement(default, f"{{{A}}}{family}", typeface="Microsoft YaHei")
        run = ET.SubElement(para, f"{{{A}}}r")
        rpr = ET.SubElement(run, f"{{{A}}}rPr", lang="zh-CN", sz="1400")
        for family in ["latin", "ea", "cs"]:
            ET.SubElement(rpr, f"{{{A}}}{family}", typeface="Microsoft YaHei")
        t = ET.SubElement(run, f"{{{A}}}t")
        t.text = line
        if line != line.strip():
            t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        end = ET.SubElement(para, f"{{{A}}}endParaRPr", lang="zh-CN", sz="1400")
        for family in ["latin", "ea", "cs"]:
            ET.SubElement(end, f"{{{A}}}{family}", typeface="Microsoft YaHei")
    result = xml_bytes(tree)
    if extract_notes_text(result) != text:
        raise AssertionError("Notes serialization changed text")
    return result


def update_footer_bytes(data: bytes, old_page: int, old_total: int, new_page: int, new_total: int) -> bytes:
    """Replace only the numeric content of the last a:t, without XML rewriting."""
    matches = list(re.finditer(rb"<(?P<prefix>[A-Za-z_][\w.-]*):t(?:\s[^>]*)?>(?P<text>[^<]*)</(?P=prefix):t>", data))
    if not matches:
        raise ValueError(f"Slide {old_page} has no text runs")
    last = matches[-1]
    expected = f"{old_page}/{old_total}".encode()
    if last.group("text") != expected:
        raise ValueError(f"Slide {old_page} last text is {last.group('text')!r}, expected footer {expected!r}")
    return data[:last.start("text")] + f"{new_page}/{new_total}".encode() + data[last.end("text"):]


def approved_cover_count(data: bytes, old_page: int, new_total: int) -> dict[str, Any] | None:
    """The root-approved sole body-text correction, restricted to the cover."""
    literal = "90分钟 · 24页课堂版"
    if old_page != 1 or literal.encode("utf-8") not in data:
        return None
    if data.count(literal.encode("utf-8")) != 1 or not 10 <= new_total <= 99:
        raise ValueError("Cover-count allowlist requires one exact literal and a two-digit new total")
    return {"old": literal, "new": f"90分钟 · {new_total}页课堂版", "reason": "Root-authorized stale cover page-count correction"}


def update_original_slide_bytes(data: bytes, old_page: int, old_total: int, new_page: int, new_total: int) -> bytes:
    result = update_footer_bytes(data, old_page, old_total, new_page, new_total)
    correction = approved_cover_count(data, old_page, new_total)
    if correction:
        result = result.replace(correction["old"].encode("utf-8"), correction["new"].encode("utf-8"), 1)
    return result


def set_donor_footer(data: bytes, new_page: int, new_total: int) -> bytes:
    """Donor may already have its final number; do not invent a footer."""
    tree = parse(data)
    texts = tree.xpath("//a:t", namespaces=NS)
    if texts and re.fullmatch(r"\d+/\d+", texts[-1].text or ""):
        texts[-1].text = f"{new_page}/{new_total}"
    # Artifact Tool may serialize only a Latin font from fontFamily while EA/CS
    # inherits its Aptos theme. These are NEW native text objects, not originals.
    # Make every script explicit so the source-template typography gate is real.
    for properties in tree.xpath(".//a:rPr | .//a:defRPr | .//a:endParaRPr", namespaces=NS):
        for family in ["latin", "ea", "cs"]:
            node = properties.find(f"{{{A}}}{family}")
            if node is None:
                node = ET.Element(f"{{{A}}}{family}")
                # Fonts follow fills/effects and precede sym/hyperlink/extLst.
                order = {"latin": 0, "ea": 1, "cs": 2, "sym": 3, "hlinkClick": 4,
                         "hlinkMouseOver": 5, "hlinkHover": 5, "rtl": 6, "extLst": 7}
                index = next((i for i, child in enumerate(properties)
                              if order.get(ET.QName(child).localname, -1) > order[family]), len(properties))
                properties.insert(index, node)
            node.set("typeface", "Microsoft YaHei")
    return xml_bytes(tree)


def new_rel_id(rows: ET._Element, stem: str) -> str:
    used = {row.get("Id") for row in rows}
    index = 1
    while f"{stem}{index}" in used:
        index += 1
    return f"{stem}{index}"


def add_relation(rows: ET._Element, rel_type: str, target: str, stem: str) -> str:
    rid = new_rel_id(rows, stem)
    ET.SubElement(rows, f"{{{PKG}}}Relationship", Id=rid, Type=rel_type, Target=target)
    return rid


def empty_relationships() -> ET._Element:
    return ET.Element(f"{{{PKG}}}Relationships", nsmap={None: PKG})


def add_embedded_video(slide: bytes, relationships: bytes, slide_part: str, video_part: str,
                       poster_name: str = "course-media-poster", media_action_id: str = "omit") -> tuple[bytes, bytes, dict[str, Any]]:
    tree, rel_tree = parse(slide), parse(relationships)
    pictures = tree.xpath("./p:cSld/p:spTree/p:pic[p:nvPicPr/p:cNvPr[@name=$name]]", namespaces=NS, name=poster_name)
    if not pictures:
        # artifact-tool's public image alt is serialized as cNvPr/@descr;
        # unknown name fields may be ignored by its image authoring API.
        pictures = tree.xpath("./p:cSld/p:spTree/p:pic[p:nvPicPr/p:cNvPr[@descr=$name]]", namespaces=NS, name=poster_name)
    if not pictures:
        # Current Artifact Tool serializes neither image name nor alt in some
        # exports. The agreed media-page template has exactly one picture.
        # Never guess when backgrounds or additional image objects exist.
        candidates = tree.xpath("./p:cSld/p:spTree/p:pic", namespaces=NS)
        if len(candidates) == 1:
            pictures = candidates
    if len(pictures) != 1:
        raise ValueError(f"One donor picture must have name/descr={poster_name!r}; found {len(pictures)}")
    picture = pictures[0]
    nv = picture.find("p:nvPicPr", NS)
    cnv = nv.find("p:cNvPr", NS)
    cnv.set("name", poster_name)
    shape_id = cnv.get("id")
    if not shape_id or not shape_id.isdigit():
        raise ValueError("Poster has no numeric shape id")
    if picture.find("p:blipFill/a:blip", NS) is None:
        raise ValueError("Poster must have an embedded PNG/image blip")
    for node in list(cnv.findall("a:hlinkClick", NS)):
        cnv.remove(node)
    # hlinkClick precedes hlinkHover/extLst in CT_NonVisualDrawingProps.
    if media_action_id not in {"empty", "omit"}:
        raise ValueError("media_action_id must be empty or omit")
    click_attrs = {"action": "ppaction://media"}
    if media_action_id == "empty":
        click_attrs[f"{{{R}}}id"] = ""
    # r:id has no RequiredValidator in the official current Open XML SDK
    # HyperlinkType schema. Omitting the optional, unused media-action target
    # avoids conservative validators mistaking an empty value for a broken link.
    # https://github.com/dotnet/Open-XML-SDK/blob/main/data/schemas/schemas_openxmlformats_org_drawingml_2006_main.json
    click = ET.Element(f"{{{A}}}hlinkClick", click_attrs)
    before = next((i for i, child in enumerate(cnv) if ET.QName(child).localname in {"hlinkHover", "extLst"}), len(cnv))
    cnv.insert(before, click)
    cnv.set("descr", "内嵌课堂演示视频；在 PowerPoint 放映模式单击画面播放。")
    nvpr = nv.find("p:nvPr", NS)
    if nvpr is None:
        nvpr = ET.SubElement(nv, f"{{{P}}}nvPr")
    if nvpr.find("a:videoFile", NS) is not None or nvpr.find("p:extLst/p:ext/p14:media", NS) is not None:
        raise ValueError("Donor poster already contains a video")
    target = posixpath.relpath(video_part, posixpath.dirname(slide_part))
    video_rid = add_relation(rel_tree, REL + "video", target, "rIdCourseVideo")
    media_rid = add_relation(rel_tree, MEDIA_REL, target, "rIdCourseMedia")
    vf = ET.Element(f"{{{A}}}videoFile", {f"{{{R}}}link": video_rid})
    ext_list = nvpr.find("p:extLst", NS)
    nvpr.insert(list(nvpr).index(ext_list) if ext_list is not None else len(nvpr), vf)
    if ext_list is None:
        ext_list = ET.SubElement(nvpr, f"{{{P}}}extLst")
    ext = ET.SubElement(ext_list, f"{{{P}}}ext", uri=VIDEO_EXT_URI)
    ET.SubElement(ext, f"{{{P14}}}media", {f"{{{R}}}embed": media_rid}, nsmap={"p14": P14})
    # The timing node targets the picture's shape ID and provides native controls.
    # An indefinite start prevents autoplay; the media hyperlink starts playback.
    timing = tree.find("p:timing", NS)
    if timing is None:
        timing = ET.Element(f"{{{P}}}timing")
        ext = tree.find("p:extLst", NS)
        tree.insert(list(tree).index(ext) if ext is not None else len(tree), timing)
        tnlist = ET.SubElement(timing, f"{{{P}}}tnLst")
        par = ET.SubElement(tnlist, f"{{{P}}}par")
        ctn = ET.SubElement(par, f"{{{P}}}cTn", id="1", dur="indefinite", restart="never", nodeType="tmRoot")
        children = ET.SubElement(ctn, f"{{{P}}}childTnLst")
    else:
        candidates = timing.xpath("./p:tnLst/p:par/p:cTn[@nodeType='tmRoot']/p:childTnLst", namespaces=NS)
        if len(candidates) != 1:
            raise ValueError("Donor has unsupported existing timing; do not discard its animation")
        children = candidates[0]
    ids = [int(x) for x in timing.xpath(".//p:cTn/@id", namespaces=NS)]
    video_node = ET.SubElement(children, f"{{{P}}}video")
    media = ET.SubElement(video_node, f"{{{P}}}cMediaNode", vol="80000", showWhenStopped="1")
    ctn = ET.SubElement(media, f"{{{P}}}cTn", id=str(max(ids, default=0) + 1), fill="hold", display="0")
    starts = ET.SubElement(ctn, f"{{{P}}}stCondLst")
    ET.SubElement(starts, f"{{{P}}}cond", delay="indefinite")
    target_el = ET.SubElement(media, f"{{{P}}}tgtEl")
    ET.SubElement(target_el, f"{{{P}}}spTgt", spid=shape_id)
    poster_rid = picture.find("p:blipFill/a:blip", NS).get(f"{{{R}}}embed")
    return xml_bytes(tree), xml_bytes(rel_tree), {"posterShapeId": int(shape_id), "posterRelationshipId": poster_rid,
            "videoRelationshipId": video_rid, "mediaRelationshipId": media_rid, "playMode": "click", "autoplay": False}


class DonorParts:
    """Copy a complete donor relationship graph, with renamed new parts only."""

    def __init__(self, base: dict[str, bytes], donor: dict[str, bytes], seed: str):
        self.package = base
        self.donor = donor
        self.seed = seed
        self.mapping: dict[str, str] = {}
        self.copied: set[str] = set()
        self.notes_master = target_of_type(base, "ppt/presentation.xml", REL + "notesMaster")
        self.donor_notes_master = target_of_type(donor, "ppt/presentation.xml", REL + "notesMaster")
        if self.notes_master:
            for name in self.donor_notes_master:
                self.mapping[name] = self.notes_master[0]

    def allocate(self, name: str) -> str:
        directory, basename = posixpath.split(name)
        trial = posixpath.join(directory, f"coursemedia_{self.seed}_{basename}")
        number = 1
        while trial in self.package or trial in self.mapping.values():
            trial = posixpath.join(directory, f"coursemedia_{self.seed}_{number}_{basename}")
            number += 1
        return trial

    def copy(self, name: str, destination: str | None = None) -> str:
        if name in self.mapping:
            return self.mapping[name]
        if name not in self.donor:
            raise ValueError(f"Missing donor part {name}")
        output = destination or self.allocate(name)
        if output in self.package:
            raise ValueError(f"Donor part would overwrite {output}")
        self.mapping[name] = output
        self.package[output] = self.donor[name]
        self.copied.add(name)
        rows = relationship_rows(self.donor, name)
        if rows:
            tree = parse(self.donor[rels_name(name)])
            for row in tree:
                if row.get("TargetMode") == "External":
                    continue
                old_target = resolve_target(name, row.get("Target", ""))
                new_target = self.copy(old_target)
                row.set("Target", posixpath.relpath(new_target, posixpath.dirname(output)))
            self.package[rels_name(output)] = xml_bytes(tree)
        return output

    def update_content_types(self) -> None:
        tree = parse(self.package["[Content_Types].xml"])
        donor = parse(self.donor["[Content_Types].xml"])
        defaults = {x.get("Extension"): x.get("ContentType") for x in donor if ET.QName(x).localname == "Default"}
        overrides = {x.get("PartName").lstrip("/"): x.get("ContentType") for x in donor if ET.QName(x).localname == "Override"}
        existing = {x.get("PartName") for x in tree if ET.QName(x).localname == "Override"}
        for original in sorted(self.copied):
            output = self.mapping[original]
            content_type = overrides.get(original, defaults.get(original.rsplit(".", 1)[-1]))
            if not content_type:
                raise ValueError(f"No donor content type for {original}")
            if "/" + output not in existing:
                ET.SubElement(tree, f"{{{CT}}}Override", PartName="/" + output, ContentType=content_type)
        self.package["[Content_Types].xml"] = xml_bytes(tree)


def ensure_notes(package: dict[str, bytes], slide_part: str, template_notes: str, seed: str) -> str:
    existing = target_of_type(package, slide_part, REL + "notesSlide")
    if existing:
        if len(existing) != 1:
            raise ValueError("A slide has multiple notes parts")
        return existing[0]
    note_part = f"ppt/notesSlides/coursemedia_{seed}_notes.xml"
    if note_part in package:
        raise ValueError(f"Notes collision: {note_part}")
    package[note_part] = package[template_notes]
    nrels = parse(package[rels_name(template_notes)])
    for row in nrels:
        if row.get("Type") == REL + "slide":
            row.set("Target", posixpath.relpath(slide_part, posixpath.dirname(note_part)))
        elif row.get("TargetMode") != "External":
            row.set("Target", posixpath.relpath(resolve_target(template_notes, row.get("Target", "")), posixpath.dirname(note_part)))
    package[rels_name(note_part)] = xml_bytes(nrels)
    rname = rels_name(slide_part)
    srels = parse(package[rname]) if rname in package else empty_relationships()
    add_relation(srels, REL + "notesSlide", posixpath.relpath(note_part, posixpath.dirname(slide_part)), "rIdCourseNotes")
    package[rname] = xml_bytes(srels)
    tree = parse(package["[Content_Types].xml"])
    ET.SubElement(tree, f"{{{CT}}}Override", PartName="/" + note_part,
                  ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml")
    package["[Content_Types].xml"] = xml_bytes(tree)
    return note_part


def package_integrity(package: dict[str, bytes]) -> dict[str, Any]:
    errors = []
    rel_count = 0
    for name, data in package.items():
        if name.endswith(".xml") or name.endswith(".rels"):
            try:
                parse(data)
            except ET.XMLSyntaxError as exc:
                errors.append(f"{name}: XML {exc}")
        if not name.endswith(".rels"):
            continue
        owner = source_part(name)
        ids = []
        for row in parse(data):
            rel_count += 1
            ids.append(row.get("Id"))
            if row.get("TargetMode") == "External":
                continue
            try:
                target = resolve_target(owner, row.get("Target", ""))
                if target not in package:
                    errors.append(f"Missing relationship target: {name} -> {target}")
            except ValueError as exc:
                errors.append(str(exc))
        if len(ids) != len(set(ids)):
            errors.append(f"Duplicate relationship ID: {name}")
    types = parse(package["[Content_Types].xml"])
    defaults = {x.get("Extension"): x.get("ContentType") for x in types if ET.QName(x).localname == "Default"}
    overrides = {x.get("PartName").lstrip("/"): x.get("ContentType") for x in types if ET.QName(x).localname == "Override"}
    for name in package:
        if name.endswith("/") or name == "[Content_Types].xml":
            continue
        if name not in overrides and name.rsplit(".", 1)[-1] not in defaults:
            errors.append(f"No content type: {name}")
    for name, data in package.items():
        if not name.endswith(".xml") or name == "[Content_Types].xml":
            continue
        rows = {x.get("Id") for x in relationship_rows(package, name)}
        for element in parse(data).iter():
            for key, value in element.attrib.items():
                if key.startswith("{" + R + "}") and value and value not in rows:
                    errors.append(f"Unresolved {ET.QName(key).localname}={value}: {name}")
    return {"passed": not errors, "entryCount": len(package), "relationshipCount": rel_count, "errors": errors}


def verify_integration(base: str | Path, out: str | Path, insert_before: int, notes: Any,
                       video: str | Path | None = None) -> dict[str, Any]:
    """Read-only independent validation, also usable by the publication gate."""
    original, _ = read_package(base)
    final, _ = read_package(out)
    expected_notes = normalize_notes(notes)
    old_slides, new_slides = slides_in_order(original), slides_in_order(final)
    n = len(old_slides)
    if len(new_slides) != n + 1 or not 1 <= insert_before <= n + 1:
        raise ValueError("Slide count/insertion range invalid")
    media_slide = new_slides[insert_before - 1]
    wanted_order = old_slides[:insert_before - 1] + [media_slide] + old_slides[insert_before - 1:]
    errors = []
    if new_slides != wanted_order or media_slide in old_slides:
        errors.append("Original slide order or part identities changed")
    if slide_size(final) != slide_size(original):
        errors.append("Slide size changed")
    if len(expected_notes) != n + 1:
        raise ValueError("Expected notes count must be base slide count + 1")
    allowed = {"ppt/presentation.xml", "ppt/_rels/presentation.xml.rels", "[Content_Types].xml", "docProps/app.xml"}
    allowed.update(old_slides)
    footer_audit, notes_audit = [], []
    for old_index, part in enumerate(old_slides, 1):
        index = old_index + (old_index >= insert_before)
        correction = approved_cover_count(original[part], old_index, n + 1)
        expected = update_original_slide_bytes(original[part], old_index, n, index, n + 1)
        same = final.get(part) == expected
        if not same:
            errors.append(f"Old slide {old_index} has changes beyond its footer and the exact approved cover literal")
        footer_audit.append({"oldPage": old_index, "page": index, "part": part,
                             "onlyFooterChanged": same and correction is None, "onlyAllowedChanges": same,
                             "approvedCoverCountCorrection": correction,
                             "originalXmlSha256": sha(original[part]), "expectedFinalXmlSha256": sha(expected),
                             "finalXmlSha256": sha(final[part]) if part in final else None})
        old_notes = target_of_type(original, part, REL + "notesSlide")
        if len(old_notes) != 1:
            errors.append(f"Old slide {old_index} has no unique notes")
        else:
            allowed.add(old_notes[0])
            expected_xml = replace_notes_text(original[old_notes[0]], expected_notes[index - 1])
            if final.get(old_notes[0]) != expected_xml:
                errors.append(f"Old notes {old_index} changed beyond authoritative body replacement")
    for index, part in enumerate(new_slides, 1):
        note_parts = target_of_type(final, part, REL + "notesSlide")
        exact = len(note_parts) == 1 and extract_notes_text(final[note_parts[0]]) == expected_notes[index - 1]
        if not exact:
            errors.append(f"Slide {index} notes are not verbatim")
        if len(note_parts) == 1:
            backlink = target_of_type(final, note_parts[0], REL + "slide")
            if backlink != [part]:
                errors.append(f"Slide {index} notes backlink invalid")
        notes_audit.append({"page": index, "notesPart": note_parts[0] if note_parts else None, "exactText": exact,
                            "textSha256": sha(expected_notes[index - 1].encode())})
    preserved, unexpected = [], []
    for name, data in original.items():
        if name in allowed:
            continue
        same = name in final and final[name] == data
        preserved.append({"part": name, "sha256": sha(data), "sameBytes": same})
        if not same:
            unexpected.append(name)
    if unexpected:
        errors.append("Original parts changed: " + ", ".join(unexpected))
    media_tree = parse(final[media_slide])
    pics = media_tree.xpath("./p:cSld/p:spTree/p:pic[p:nvPicPr/p:cNvPr[@name='course-media-poster']]", namespaces=NS)
    media_audit: dict[str, Any] = {"slide": insert_before, "part": media_slide, "embedded": False}
    if len(pics) != 1:
        errors.append("Media slide has no unique named poster")
    else:
        pic = pics[0]
        cnv = pic.find("p:nvPicPr/p:cNvPr", NS)
        shape_id = cnv.get("id")
        rid_video = pic.find("p:nvPicPr/p:nvPr/a:videoFile", NS)
        rid_media = pic.find("p:nvPicPr/p:nvPr/p:extLst/p:ext/p14:media", NS)
        click = cnv.find("a:hlinkClick", NS)
        rows = {x.get("Id"): x for x in relationship_rows(final, media_slide)}
        both = rid_video is not None and rid_media is not None
        targets = []
        if both:
            for rid, kind in [(rid_video.get(f"{{{R}}}link"), REL + "video"), (rid_media.get(f"{{{R}}}embed"), MEDIA_REL)]:
                row = rows.get(rid)
                if row is None or row.get("Type") != kind or row.get("TargetMode") == "External":
                    errors.append("Video/media relationship is absent, external, or mistyped")
                else:
                    targets.append(resolve_target(media_slide, row.get("Target", "")))
        if len(targets) != 2 or len(set(targets)) != 1:
            errors.append("Video dual relationships do not point to one embedded MP4")
        else:
            target = targets[0]
            embedded_bytes = final[target]
            exact = video is None or embedded_bytes == Path(video).read_bytes()
            if not exact:
                errors.append("Embedded MP4 bytes differ from source")
            media_audit.update({"embedded": True, "videoPart": target, "videoSha256": sha(embedded_bytes),
                                "videoBytes": len(embedded_bytes), "sameSourceVideoBytes": exact})
        if click is None or click.get("action") != "ppaction://media":
            errors.append("Poster has no native media click action")
        timed = media_tree.xpath("./p:timing//p:video/p:cMediaNode/p:tgtEl/p:spTgt/@spid", namespaces=NS)
        if timed.count(shape_id) != 1:
            errors.append("Native video timing does not uniquely target poster")
        timing_ids = media_tree.xpath("./p:timing//p:cTn/@id", namespaces=NS)
        if len(timing_ids) != len(set(timing_ids)):
            errors.append("Duplicate timing IDs")
        blip = pic.find("p:blipFill/a:blip", NS)
        poster_row = rows.get(blip.get(f"{{{R}}}embed")) if blip is not None else None
        if poster_row is None or poster_row.get("Type") != REL + "image" or poster_row.get("TargetMode") == "External":
            errors.append("Poster image is not embedded")
        else:
            poster_part = resolve_target(media_slide, poster_row.get("Target", ""))
            media_audit.update({"posterPart": poster_part, "posterSha256": sha(final[poster_part]), "posterShapeId": int(shape_id)})
    integrity = package_integrity(final)
    errors.extend(integrity["errors"])
    return {"schema": "physics.pptx-media-integration/v1", "passed": not errors,
            "base": str(Path(base).resolve()), "output": str(Path(out).resolve()), "baseSha256": sha(Path(base).read_bytes()),
            "outputSha256": sha(Path(out).read_bytes()), "baseSlideCount": n, "slideCount": n + 1,
            "insertBefore": insert_before, "slideSizeEmu": list(slide_size(final)), "errors": errors,
            "footers": footer_audit, "notes": notes_audit,
            "originalUnchangedParts": preserved, "originalUnchangedPartCount": len(preserved),
            "originalAssetCount": sum(x.startswith("ppt/media/") for x in original),
            "allOriginalAssetsByteIdentical": all(final.get(x) == data for x, data in original.items() if x.startswith("ppt/media/")),
            "media": media_audit, "integrity": integrity,
            "powerPointPlayback": {"tested": False, "status": "not_tested", "note": "OOXML and artifact-tool checks do not establish actual PowerPoint playback."}}


def integrate_pptx_media(base: str | Path, onepage: str | Path, video: str | Path, insert_before: int,
                         out: str | Path, notes: Any, *, overwrite: bool = False,
                         poster_name: str = "course-media-poster", media_action_id: str = "omit") -> dict[str, Any]:
    """Insert one donor before a 1-based page (N+1 means append), then audit.

    ``notes`` must contain the complete N+1 authoritative verbatim noteText
    strings, in final order. No original slide/asset part is renamed. The output
    is always a separate file from both input decks and from the video.
    """
    base, onepage, video, out = map(Path, [base, onepage, video, out])
    if out.resolve() in {base.resolve(), onepage.resolve(), video.resolve()}:
        raise ValueError("Output must not overwrite any input")
    if out.exists() and not overwrite:
        raise FileExistsError(out)
    if video.suffix.lower() != ".mp4":
        raise ValueError("This integrator requires an MP4")
    original, infos = read_package(base)
    donor, _ = read_package(onepage)
    package = dict(original)
    old_slides, donor_slides = slides_in_order(original), slides_in_order(donor)
    n = len(old_slides)
    if not n or len(donor_slides) != 1:
        raise ValueError("Base needs slides; donor must contain exactly one slide")
    if not 1 <= insert_before <= n + 1:
        raise ValueError(f"insert_before must be 1..{n + 1}")
    if slide_size(original) != slide_size(donor):
        raise ValueError(f"Base/donor slide size differs: {slide_size(original)} vs {slide_size(donor)}")
    note_texts = normalize_notes(notes)
    if len(note_texts) != n + 1:
        raise ValueError(f"Need {n + 1} notes texts, got {len(note_texts)}")
    video_bytes = video.read_bytes()
    if b"ftyp" not in video_bytes[:64]:
        raise ValueError("Video lacks an ISO base media MP4 ftyp header")
    seed = sha(donor[donor_slides[0]] + video_bytes + str(insert_before).encode())[:12]
    import_graph = DonorParts(package, donor, seed)
    max_slide = max([int(re.fullmatch(r"ppt/slides/slide(\d+)\.xml", x).group(1))
                     for x in package if re.fullmatch(r"ppt/slides/slide(\d+)\.xml", x)], default=0)
    media_slide = import_graph.copy(donor_slides[0], f"ppt/slides/slide{max_slide + 1}.xml")
    import_graph.update_content_types()
    video_part = f"ppt/media/coursemedia_{seed}.mp4"
    if video_part in package:
        raise ValueError("Video part collision")
    package[video_part] = video_bytes
    ct_tree = parse(package["[Content_Types].xml"])
    ET.SubElement(ct_tree, f"{{{CT}}}Override", PartName="/" + video_part, ContentType="video/mp4")
    package["[Content_Types].xml"] = xml_bytes(ct_tree)
    package[media_slide] = set_donor_footer(package[media_slide], insert_before, n + 1)
    rel_name = rels_name(media_slide)
    media_rels = package.get(rel_name, xml_bytes(empty_relationships()))
    package[media_slide], package[rel_name], _ = add_embedded_video(package[media_slide], media_rels, media_slide, video_part, poster_name, media_action_id)
    presentation = parse(package["ppt/presentation.xml"])
    pres_rels = parse(package[rels_name("ppt/presentation.xml")])
    slide_rid = add_relation(pres_rels, REL + "slide", "/" + media_slide, "rIdCourseSlide")
    slide_ids = presentation.find("p:sldIdLst", NS)
    next_id = max(int(x.get("id")) for x in slide_ids) + 1
    new_id = ET.Element(f"{{{P}}}sldId", id=str(next_id))
    new_id.set(f"{{{R}}}id", slide_rid)
    slide_ids.insert(insert_before - 1, new_id)
    masters = presentation.find("p:sldMasterIdLst", NS)
    if masters is None:
        masters = ET.Element(f"{{{P}}}sldMasterIdLst")
        presentation.insert(0, masters)
    master_id = max([int(x.get("id")) for x in masters], default=2147483647)
    donor_masters = target_of_type(donor, "ppt/presentation.xml", REL + "slideMaster")
    for old_master in donor_masters:
        if old_master not in import_graph.copied:
            continue
        mapped = import_graph.mapping[old_master]
        rid = add_relation(pres_rels, REL + "slideMaster", "/" + mapped, "rIdCourseMaster")
        master_id += 1
        node = ET.SubElement(masters, f"{{{P}}}sldMasterId", id=str(master_id))
        node.set(f"{{{R}}}id", rid)
    if not import_graph.notes_master:
        for old_master in import_graph.donor_notes_master:
            if old_master not in import_graph.copied:
                continue
            holder = presentation.find("p:notesMasterIdLst", NS)
            if holder is None:
                holder = ET.Element(f"{{{P}}}notesMasterIdLst")
                presentation.insert(list(presentation).index(slide_ids), holder)
            rid = add_relation(pres_rels, REL + "notesMaster", "/" + import_graph.mapping[old_master], "rIdCourseNotesMaster")
            node = ET.SubElement(holder, f"{{{P}}}notesMasterId")
            node.set(f"{{{R}}}id", rid)
    package["ppt/presentation.xml"] = xml_bytes(presentation)
    package[rels_name("ppt/presentation.xml")] = xml_bytes(pres_rels)
    new_slides = old_slides[:insert_before - 1] + [media_slide] + old_slides[insert_before - 1:]
    old_notes = target_of_type(package, old_slides[0], REL + "notesSlide")
    if len(old_notes) != 1:
        raise ValueError("Base first slide needs notes for a fallback template")
    for index, part in enumerate(new_slides, 1):
        note_part = ensure_notes(package, part, old_notes[0], seed)
        package[note_part] = replace_notes_text(package[note_part], note_texts[index - 1])
    for old_index, part in enumerate(old_slides, 1):
        index = old_index + (old_index >= insert_before)
        package[part] = update_original_slide_bytes(original[part], old_index, n, index, n + 1)
    if "docProps/app.xml" in package:
        app = parse(package["docProps/app.xml"])
        for tag in ["Slides", "Notes"]:
            elem = app.find(f"{{{AP}}}{tag}")
            if elem is not None:
                elem.text = str(n + 1)
        package["docProps/app.xml"] = xml_bytes(app)
    integrity = package_integrity(package)
    if not integrity["passed"]:
        raise ValueError("Candidate package invalid: " + "; ".join(integrity["errors"][:10]))
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w" if overwrite else "x", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for name, data in package.items():
            if name in infos:
                info = deepcopy(infos[name])
                # Preserve original ZipInfo metadata; the uncompressed entry is
                # the byte-preservation contract, not identical ZIP compression.
                archive.writestr(info, data)
            else:
                archive.writestr(name, data)
    report = verify_integration(base, out, insert_before, note_texts, video)
    report.update({"donor": str(onepage.resolve()), "donorSha256": sha(onepage.read_bytes()),
                   "donorPartsMapped": import_graph.mapping,
                   "mediaActionId": media_action_id,
                   "method": "OOXML dependency-graph merge; no original deck re-export"})
    if not report["passed"]:
        raise ValueError("Written integration failed verification: " + "; ".join(report["errors"]))
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True)
    parser.add_argument("--onepage")
    parser.add_argument("--video")
    parser.add_argument("--insert-before", type=int, required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--notes-json", required=True)
    parser.add_argument("--receipt")
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--overwrite", action="store_true")
    parser.add_argument("--media-action-id", choices=["empty", "omit"], default="omit")
    args = parser.parse_args()
    notes = json.loads(Path(args.notes_json).read_text(encoding="utf-8-sig"))
    if args.verify_only:
        report = verify_integration(args.base, args.out, args.insert_before, notes, args.video)
    else:
        if not args.onepage or not args.video:
            parser.error("--onepage and --video are needed for integration")
        report = integrate_pptx_media(args.base, args.onepage, args.video, args.insert_before,
                                     args.out, notes, overwrite=args.overwrite, media_action_id=args.media_action_id)
    if args.receipt:
        Path(args.receipt).parent.mkdir(parents=True, exist_ok=True)
        Path(args.receipt).write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ["passed", "slideCount", "insertBefore", "outputSha256", "allOriginalAssetsByteIdentical", "errors"]}, ensure_ascii=False))
    if not report["passed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

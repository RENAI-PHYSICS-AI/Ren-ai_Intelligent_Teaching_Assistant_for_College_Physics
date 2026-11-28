"""ZIP-only support for independent SVG PNG fallbacks; not a slide renderer."""
import argparse
import copy
import hashlib
import io
import json
import math
import posixpath
import re
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from PIL import Image

P = "http://schemas.openxmlformats.org/presentationml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
S = "http://schemas.microsoft.com/office/drawing/2016/SVG/main"
NS = {"p": P, "a": A, "r": R, "s": S}


def sha(value):
    return hashlib.sha256(value).hexdigest()


def target(part, relationship):
    if relationship.get("TargetMode") == "External":
        raise ValueError("External image relationship is not allowed")
    raw = relationship["Target"]
    result = posixpath.normpath(raw.lstrip("/") if raw.startswith("/")
                               else posixpath.join(posixpath.dirname(part), raw))
    if result.startswith("../"):
        raise ValueError("Relationship escapes package")
    if not relationship.get("Type", "").endswith("/image"):
        raise ValueError("Required image relationship has wrong type")
    return result


def dimensions(data):
    root = ET.fromstring(data)
    if root.tag != "{http://www.w3.org/2000/svg}svg":
        raise ValueError("Embedded vector is not SVG")
    box = [float(x) for x in re.split(r"[\s,]+", root.get("viewBox", "").strip()) if x]
    if len(box) != 4 or not all(math.isfinite(x) for x in box) or box[2] <= 0 or box[3] <= 0:
        raise ValueError("SVG requires a finite positive viewBox")
    if abs(box[2] - 1600) < .001 and abs(box[3] - 1100) < .001:
        return 1600, 1100, "diagram"
    width = 1024
    height = max(2, math.ceil(width * box[3] / box[2]))
    if height > 4096:
        raise ValueError("Unusually tall formula SVG requires review")
    return width, height, "formula"


def inspect(input_file, cache):
    input_bytes = input_file.read_bytes()
    cache.mkdir(parents=True, exist_ok=True)
    jobs = {}
    with ZipFile(io.BytesIO(input_bytes)) as package:
        names = set(package.namelist())
        if len(names) != len(package.namelist()) or package.testzip():
            raise ValueError("Duplicate or corrupt ZIP entries")
        for part in sorted(names):
            if not re.fullmatch(r"ppt/slides/slide\d+\.xml", part):
                continue
            rel_path = posixpath.join(posixpath.dirname(part), "_rels", posixpath.basename(part) + ".rels")
            relations = {x.get("Id"): dict(x.attrib) for x in ET.fromstring(package.read(rel_path))}
            root = ET.fromstring(package.read(part))
            for picture in root.findall(".//p:pic", NS):
                blip = picture.find("p:blipFill/a:blip", NS)
                if blip is None:
                    continue
                vectors = blip.findall("a:extLst/a:ext/s:svgBlip", NS)
                if not vectors:
                    continue
                if len(vectors) != 1:
                    raise ValueError("Picture has multiple SVG extensions")
                png_part = target(part, relations[blip.get("{" + R + "}embed")])
                svg_part = target(part, relations[vectors[0].get("{" + R + "}embed")])
                if not png_part.lower().endswith(".png") or not svg_part.lower().endswith(".svg"):
                    raise ValueError("SVG fallback must be a PNG media part")
                svg_data = package.read(svg_part)
                digest = sha(svg_data)
                width, height, kind = dimensions(svg_data)
                if png_part in jobs and jobs[png_part]["svgSha256"] != digest:
                    raise ValueError("One PNG fallback is shared by different SVGs; XML rewrite would be needed")
                svg_file = cache / (digest + ".svg")
                if svg_file.exists() and svg_file.read_bytes() != svg_data:
                    raise ValueError("SVG cache bytes differ from hash key")
                if not svg_file.exists():
                    svg_file.write_bytes(svg_data)
                jobs[png_part] = {"pngPart": png_part, "svgPart": svg_part, "svgSha256": digest,
                                  "svgFile": str(svg_file.resolve()), "width": width, "height": height,
                                  "kind": kind, "oldPngSha256": sha(package.read(png_part))}
    return {"input": str(input_file.resolve()), "inputSha256": sha(input_bytes), "jobs": list(jobs.values())}


def verified_png(file, width, height):
    data = file.read_bytes()
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("Fallback is not PNG")
    with Image.open(io.BytesIO(data)) as image:
        image.verify()
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        if image.size != (width, height) or min(image.size) <= 1:
            raise ValueError(f"PNG pixel dimensions are invalid: {image.size}")
        alpha = image.convert("RGBA").getchannel("A")
        bounds = alpha.getbbox()
        if bounds is None:
            raise ValueError("Fallback is entirely transparent")
    return data, {"width": width, "height": height, "bytes": len(data), "sha256": sha(data), "alphaBBox": bounds}


def replace(input_file, output_file, manifest_file):
    if input_file.resolve() == output_file.resolve() or output_file.exists():
        raise ValueError("Output must be a new file distinct from input")
    plan = json.loads(manifest_file.read_text(encoding="utf-8"))
    original = input_file.read_bytes()
    if sha(original) != plan["inputSha256"]:
        raise ValueError("Source PPTX changed since image inspection")
    replacements, png_checks = {}, []
    with ZipFile(io.BytesIO(original)) as package:
        infos = package.infolist()
        for job in plan["jobs"]:
            if sha(package.read(job["svgPart"])) != job["svgSha256"]:
                raise ValueError("Embedded source vector changed")
            if sha(package.read(job["pngPart"])) != job["oldPngSha256"]:
                raise ValueError("Source PNG fallback changed")
            data, check = verified_png(Path(job["pngFile"]), job["width"], job["height"])
            replacements[job["pngPart"]] = data
            png_checks.append({"pngPart": job["pngPart"], "svgPart": job["svgPart"], "kind": job["kind"], **check})
        output_file.parent.mkdir(parents=True, exist_ok=True)
        # Open exclusively: this helper never overwrites another candidate.
        with output_file.open("xb") as stream:
            with ZipFile(stream, "w") as output:
                output.comment = package.comment
                for info in infos:
                    data = replacements[info.filename] if info.filename in replacements else package.read(info.filename)
                    # writestr mutates ZipInfo offsets and sizes. Keep the input
                    # reader's metadata independent so byte verification remains valid.
                    output.writestr(copy.copy(info), data)
        with ZipFile(output_file) as output:
            if output.testzip() or output.namelist() != package.namelist():
                raise ValueError("Rebuilt package ZIP integrity changed")
            for info in infos:
                wanted = replacements[info.filename] if info.filename in replacements else package.read(info.filename)
                if output.read(info.filename) != wanted:
                    raise ValueError("Package part bytes changed unexpectedly: " + info.filename)
    if input_file.read_bytes() != original:
        raise ValueError("Input PPTX changed while replacing fallback images")
    return {"input": str(input_file.resolve()), "output": str(output_file.resolve()), "inputSha256": sha(original),
            "outputSha256": sha(output_file.read_bytes()), "fallbackCount": len(replacements),
            "allPngVerified": True, "nonFallbackPartsByteIdentical": True, "sourceUnchanged": True,
            "pngChecks": png_checks}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="mode", required=True)
    read = modes.add_parser("inspect")
    read.add_argument("--input", required=True)
    read.add_argument("--cache", required=True)
    write = modes.add_parser("replace")
    write.add_argument("--input", required=True)
    write.add_argument("--output", required=True)
    write.add_argument("--manifest", required=True)
    args = parser.parse_args()
    value = inspect(Path(args.input), Path(args.cache)) if args.mode == "inspect" else replace(Path(args.input), Path(args.output), Path(args.manifest))
    print(json.dumps(value, ensure_ascii=False))

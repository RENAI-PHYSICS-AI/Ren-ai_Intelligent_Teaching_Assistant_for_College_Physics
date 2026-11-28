#!/usr/bin/env python3
"""Render private candidate teacher PDFs with real inline/display math.

No public file is opened or published.  Content comes only from the current
inventory and W/candidates/<directory>/逐字稿.md.  This is an adapted, non-fixed-
count version of build_completed_physics_scripts.py, retaining its fonts,
question_xml sub/sup handling, typography and footer.  It rebuilds a teacher
book, not the lecture PDF; speech/cue strings are not rewritten.

Workflow after root artifact markers:
  python tools/build_vector_teacher_pdfs.py --scan-math
  node tools/build_vector_inline_fragments.mjs --prepare-tex --authoring-authorized
  python tools/build_vector_teacher_pdfs.py --authoring-authorized

--prepare-math performs the second step automatically when assets are absent.
--scan-math writes only private JSON, never a PDF.  This module does not itself
run a marker or infer permission from the existence of a previous receipt.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import math
import re
import subprocess
import sys
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer

from build_completed_physics_scripts import question_xml as source_question_xml
from build_physics_transcripts import plain


REPO = Path(__file__).resolve().parent.parent
DEFAULT_WORK = REPO / "tmp/physics_vector_notation_20261021"
NODE = Path("C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe")
MATH_COMMAND = re.compile(r"\\(?:vec|frac|dfrac|tfrac|mathrm|mathbf|mathit|hat|widehat|bm|begin|end|times|cdot|sqrt|omega|theta|phi|varphi|alpha|beta|gamma|Delta|delta|int|sum)\b")
SECTION = re.compile(r"^## 课件第(\d+)页 ([^\n]+)\n([\s\S]*?)(?=^## 课件第|\Z)", re.M)
SUBSECTION = re.compile(r"^### ([^\n]+)\n([\s\S]*?)(?=^### |\Z)", re.M)
TIMING = re.compile(r"(\d{2,3}:\d\d)-(\d{2,3}:\d\d) / ([\d.]+)分钟")


def digest(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(path: Path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def private_path(work: Path, value: str | Path, label: str) -> Path:
    path = Path(value).resolve()
    if path != work and not path.is_relative_to(work):
        raise ValueError(f"{label} must remain inside private work: {path}")
    return path


def remove_comments(value: str) -> str:
    return re.sub(r"<!--[\s\S]*?-->", "", value).strip()


def clock_seconds(value: str) -> int:
    minutes, seconds = map(int, value.split(":"))
    return minutes * 60 + seconds


def parse_candidate(markdown: str, lesson: dict):
    markdown = markdown.replace('\r\n', '\n').replace('\r', '\n')
    matches = list(SECTION.finditer(markdown))
    if not matches:
        raise ValueError(f"No teacher page sections: {lesson['directory']}")
    expected = lesson["pages"]
    if len(matches) != len(expected):
        raise ValueError(f"Candidate/inventory teacher page count differs: {lesson['directory']}")
    pages, elapsed = [], 0.0
    for number, (match, reference) in enumerate(zip(matches, expected), 1):
        if int(match[1]) != number or reference["page"] != number:
            raise ValueError(f"Teacher page order differs: {lesson['directory']}:{number}")
        body = match[3]
        timing = TIMING.search(body)
        sections = list(SUBSECTION.finditer(body))
        if len({m[1] for m in sections}) != len(sections):
            raise ValueError(f"Duplicate teacher subsection: {lesson['directory']}:{number}")
        blocks = {m[1]: remove_comments(m[2]) for m in sections}
        role_match = re.search(r"<!-- page-role: (.*?) -->", body)
        if not timing or not role_match or not blocks.get("讲述") or not blocks.get("教师操作"):
            raise ValueError(f"Incomplete candidate teacher section: {lesson['directory']}:{number}")
        role, minutes = role_match[1], float(timing[3])
        original = reference["transcript"]
        if match[2] != reference["title"] or role != original["role"] or abs(minutes - float(original["minutes"])) > 1e-7:
            raise ValueError(f"Unapproved title/role/minute change: {lesson['directory']}:{number}")
        start, end = clock_seconds(timing[1]), clock_seconds(timing[2])
        if abs(start - elapsed * 60) > .01 or abs(end - start - minutes * 60) > .01:
            raise ValueError(f"Noncontinuous teacher timing: {lesson['directory']}:{number}")
        if not math.isfinite(minutes) or minutes <= 0:
            raise ValueError("Invalid teacher duration")
        pages.append({
            "page": number, "title": match[2], "role": role, "minutes": minutes,
            "time": f"{timing[1]}-{timing[2]}", "question": blocks.get("课件题目", ""),
            "speech": blocks["讲述"], "cue": blocks["教师操作"],
            "speechUnchanged": blocks["讲述"] == original["speech"],
            "cueUnchanged": blocks["教师操作"] == original["cue"],
            "speechSha256": digest(blocks["讲述"].encode("utf-8")),
            "cueSha256": digest(blocks["教师操作"].encode("utf-8")),
        })
        elapsed += minutes
    if abs(elapsed - 90) > 1e-7:
        raise ValueError(f"Teacher duration is not 90 minutes: {lesson['directory']}")
    prefix = markdown[:matches[0].start()]
    lines = [line.strip() for line in prefix.splitlines() if line.strip() and not line.startswith(("#", "-", "<!--"))]
    chapter = re.search(r"^- 章节：(.+)$", prefix, re.M)
    title = lesson.get("title") or (lines[0] if lines else Path(lesson["directory"]).name.split("_", 1)[-1])
    return {**lesson, "pages": pages, "title": title, "chapter": chapter[1] if chapter else "", "durationMinutes": elapsed}


@dataclass(frozen=True)
class Piece:
    kind: str
    value: str


def normalize_tex(value: str) -> str:
    value = " ".join(value.split())
    if not value or re.search(r"[\u3400-\u9fff]|\\(?:input|include|write|openout|read|catcode|special)\b", value):
        raise ValueError(f"Unsafe or unsupported teacher TeX: {value}")
    return value


def math_pieces(value: str) -> list[Piece]:
    r"""Recognize $inline$ and $$display$$ without treating escaped \$ as math."""
    pieces, plain_buffer, index = [], [], 0
    while index < len(value):
        if value[index:index + 2] == r"\$":
            plain_buffer.append("$")
            index += 2
            continue
        if value[index] != "$":
            plain_buffer.append(value[index])
            index += 1
            continue
        if plain_buffer:
            pieces.append(Piece("text", "".join(plain_buffer)))
            plain_buffer = []
        delimiter = "$$" if value[index:index + 2] == "$$" else "$"
        start, end = index + len(delimiter), index + len(delimiter)
        while True:
            end = value.find(delimiter, end)
            if end < 0:
                raise ValueError(f"Unclosed {delimiter} in teacher content: {value[:180]}")
            backslashes, cursor = 0, end - 1
            while cursor >= 0 and value[cursor] == "\\":
                backslashes += 1
                cursor -= 1
            if backslashes % 2 == 0:
                break
            end += len(delimiter)
        if delimiter == "$" and "\n" in value[start:end]:
            raise ValueError("Inline math crosses a paragraph; use $$...$$ for display math")
        pieces.append(Piece("display" if delimiter == "$$" else "math", normalize_tex(value[start:end])))
        index = end + len(delimiter)
    if plain_buffer:
        pieces.append(Piece("text", "".join(plain_buffer)))
    for piece in pieces:
        if piece.kind == "text" and MATH_COMMAND.search(piece.value):
            raise ValueError(f"Raw LaTeX outside math delimiters: {piece.value[:180]}")
    return pieces


def asset_key(tex: str, size_px: float, color: str = "#000000"):
    return tex, round(size_px, 6), color.lower()


def content_fields(lesson: dict, display_size: float):
    yield "lessonTitle", lesson["title"], 14.0
    if lesson["chapter"]:
        yield "chapter", lesson["chapter"], 10.0
    for page in lesson["pages"]:
        yield f"p{page['page']}.title", page["title"], 14.0
        for field, size in [("question", 10.5), ("speech", 11.5), ("cue", 10.0)]:
            if page[field]:
                yield f"p{page['page']}.{field}", page[field], size


def math_requests(lessons: list[dict], display_size: float):
    requests, usages = {}, []
    for lesson in lessons:
        for context, value, font_size in content_fields(lesson, display_size):
            for piece in math_pieces(value):
                if piece.kind == "text":
                    continue
                size_pt = display_size if piece.kind == "display" else font_size
                size_px = round(size_pt * 4 / 3, 9)
                key = asset_key(piece.value, size_px)
                requests[key] = {"tex": piece.value, "sizePx": size_px, "color": "#000000"}
                usages.append({"course": lesson["course"], "lessonNo": lesson["lessonNo"], "context": context, "kind": piece.kind, "tex": piece.value, "sizePt": size_pt})
    return {"schema": "physics-vector-teacher-math-requests-v1", "sources": sorted({key[0] for key in requests}), "requests": sorted(requests.values(), key=lambda row: (row["tex"], row["sizePx"])), "uses": usages}


class MathAssets:
    def __init__(self, receipt: Path, work: Path):
        data = load(receipt)
        if data.get("status") != "prepared":
            raise ValueError(f"Math asset receipt is not prepared: {receipt}")
        self.items, self.used = {}, Counter()
        for asset in data.get("assets", []):
            for kind in ["svg", "png"]:
                filename = private_path(work, asset[kind + "Path"], f"math {kind}")
                if digest(filename.read_bytes()) != asset[kind + "Sha256"]:
                    raise ValueError(f"Math {kind} changed: {filename}")
            key = asset_key(asset["tex"], float(asset["sizePx"]), asset["color"])
            if key in self.items:
                raise ValueError("Duplicate math asset key")
            self.items[key] = asset
        self.receipt_path, self.receipt_sha256 = receipt, digest(receipt.read_bytes())

    def dimensions(self, tex: str, font_size_pt: float):
        key = asset_key(tex, font_size_pt * 4 / 3)
        if key not in self.items:
            raise ValueError(f"Unprepared teacher formula at {font_size_pt}pt: {tex}")
        item = self.items[key]
        m, view = item["metrics"], item["viewBox"]
        scale = font_size_pt / float(m["em"])
        width, height = float(view[2]) * scale, float(view[3]) * scale
        # The TeX baseline is m.y + m.ascent in the SVG coordinate system.
        descent = (float(view[1]) + float(view[3]) - float(m["y"]) - float(m["ascent"])) * scale
        if min(width, height) <= 0 or not all(math.isfinite(n) for n in [width, height, descent]):
            raise ValueError("Invalid equation geometry")
        self.used[key] += 1
        return item, width, height, descent

    def inline_xml(self, tex: str, font_size_pt: float):
        item, width, height, descent = self.dimensions(tex, font_size_pt)
        return f'<img src="{escape(str(Path(item["pngPath"]).resolve()), {chr(34): "&quot;"})}" width="{width:.6f}" height="{height:.6f}" valign="{-descent:.6f}"/>'

    def display(self, tex: str, font_size_pt: float, available_width: float):
        item, width, height, _ = self.dimensions(tex, font_size_pt)
        if width > available_width + .01:
            raise ValueError(f"Display equation wider than teacher text area ({width:.1f}>{available_width:.1f}pt): {tex}")
        if height > A4[1] - 120:
            raise ValueError(f"Display equation taller than teacher page: {tex}")
        result = Image(item["pngPath"], width=width, height=height, mask="auto")
        result.hAlign = "CENTER"
        return result


def native_xml(value: str):
    # Same sub/sup and font fallback behavior as the already-published teacher
    # renderer.  The wrapper decodes legitimate &lt;/&gt; once before escaping.
    return source_question_xml(value)


def clean_markdown_piece(value: str):
    value = re.sub(r"^#{1,6}\s*", "", value, flags=re.M)
    return re.sub(r"^\s*-\s+", "", value, flags=re.M)


def rich_flowables(value: str, style: ParagraphStyle, math_assets: MathAssets, display_size: float, available_width: float):
    pending, result = [], []

    def flush():
        joined = "".join(pending)
        pending.clear()
        if joined.strip():
            result.append(Paragraph(joined, style))

    for piece in math_pieces(clean_markdown_piece(value)):
        if piece.kind == "display":
            flush()
            result.extend([math_assets.display(piece.value, display_size, available_width), Spacer(1, 6)])
        elif piece.kind == "math":
            pending.append(math_assets.inline_xml(piece.value, style.fontSize))
        else:
            # Paragraph boundaries remain boundaries, rather than becoming
            # accidental huge unbreakable native/inline-image text chunks.
            chunks = re.split(r"(\n\s*\n)", piece.value)
            for chunk in chunks:
                if re.fullmatch(r"\n\s*\n", chunk):
                    flush()
                else:
                    pending.append(native_xml(chunk))
    flush()
    return result


def register_fonts():
    pdfmetrics.registerFont(TTFont("Song", "C:/Windows/Fonts/simsun.ttc", subfontIndex=0))
    pdfmetrics.registerFont(TTFont("Hei", "C:/Windows/Fonts/simhei.ttf"))
    pdfmetrics.registerFont(TTFont("Math", "C:/Windows/Fonts/cambria.ttc", subfontIndex=0))


def styles():
    body = ParagraphStyle("speech", fontName="Song", fontSize=11.5, leading=19.2, spaceAfter=9, wordWrap="CJK", autoLeading="max")
    return {
        "body": body,
        "heading": ParagraphStyle("section", fontName="Hei", fontSize=14, leading=20, spaceBefore=16, spaceAfter=6, keepWithNext=True, wordWrap="CJK", autoLeading="max"),
        "title": ParagraphStyle("title", fontName="Hei", fontSize=23, leading=32, spaceAfter=14, wordWrap="CJK"),
        "meta": ParagraphStyle("meta", fontName="Song", fontSize=10, leading=16, textColor=colors.HexColor("#345266"), spaceAfter=8, wordWrap="CJK", keepWithNext=True),
        "cue": ParagraphStyle("cue", fontName="Song", fontSize=10, leading=16, textColor=colors.HexColor("#4e5963"), spaceBefore=3, spaceAfter=12, wordWrap="CJK", autoLeading="max"),
        "question": ParagraphStyle("question", parent=body, fontSize=10.5, leading=17, spaceAfter=5, autoLeading="max"),
    }


def pdf_bounds(output: Path):
    import pdfplumber

    findings, images, characters = [], 0, 0
    with pdfplumber.open(output) as pdf:
        for number, page in enumerate(pdf.pages, 1):
            for character in page.chars:
                characters += 1
                if character["x0"] < 44 or character["x1"] > page.width - 44 or character["top"] < 38 or character["bottom"] > page.height - 17:
                    findings.append({"pdfPage": number, "kind": "character", "text": character["text"], "bbox": [character["x0"], character["top"], character["x1"], character["bottom"]]})
            for image in page.images:
                images += 1
                if image["x0"] < 46 or image["x1"] > page.width - 46 or image["top"] < 44 or image["bottom"] > page.height - 52:
                    findings.append({"pdfPage": number, "kind": "equation_image", "bbox": [image["x0"], image["top"], image["x1"], image["bottom"]]})
    return {"status": "passed" if not findings else "needs_revision", "characters": characters, "equationImages": images, "findings": findings}


def build_lesson(lesson: dict, output: Path, assets: MathAssets, display_size: float):
    # Reserve a CJK punctuation-hanging gutter inside the original right margin.
    style, width = styles(), A4[0] - 106
    label = f'{lesson["course"]} 第{lesson["lessonNo"]:02d}次课'
    story = [Paragraph(plain(label + " 教师逐字稿"), style["title"])]
    story.extend(rich_flowables(lesson["title"], style["heading"], assets, display_size, width))
    if lesson["chapter"]:
        story.extend(rich_flowables(lesson["chapter"], style["meta"], assets, display_size, width))
    story.append(Paragraph("总时长90分钟，包含讲授、板书与学生活动。下列课件页码与同目录的 lesson.pdf、PPT 一致。“讲述”可以直接口述，“教师操作”不朗读。题目页先让学生作答，再切换到对应答案页讲解。", style["body"]))
    for page in lesson["pages"]:
        story.extend(rich_flowables(f'课件第{page["page"]:02d}页 {page["title"]}', style["heading"], assets, display_size, width))
        story.append(Paragraph(plain(f'{page["time"]} / {page["minutes"]:g}分钟 / {page["role"]}'), style["meta"]))
        if page["question"]:
            story.append(Paragraph("课件题目", style["meta"]))
            story.extend(rich_flowables(page["question"], style["question"], assets, display_size, width))
        story.append(Paragraph("讲述", style["meta"]))
        story.extend(rich_flowables(page["speech"], style["body"], assets, display_size, width))
        story.extend(rich_flowables("教师操作：" + page["cue"], style["cue"], assets, display_size, width))

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#ced5db"))
        canvas.line(47, 39, A4[0] - 47, 39)
        canvas.setFont("Song", 9)
        canvas.setFillColor(colors.HexColor("#526271"))
        canvas.drawString(47, 26, label + " 教师用稿")
        canvas.drawRightString(A4[0] - 47, 26, f"讲稿第{doc.page}页")
        canvas.restoreState()

    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_name("逐字稿.vector-building.pdf")
    document = SimpleDocTemplate(str(temporary), pagesize=A4, rightMargin=59, leftMargin=47, topMargin=45, bottomMargin=53, title=label + " 教师逐字稿", author="大学物理教学", allowSplitting=True)
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    reader = PdfReader(temporary)
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    headings = list(map(int, re.findall(r"课件第(\d+)页", text)))
    expected = list(range(1, len(lesson["pages"]) + 1))
    if headings != expected:
        raise ValueError(f"Teacher PDF page-title coverage/order differs: {label}: {headings}")
    if re.search(r"</?(?:sub|sup)>|\\(?:vec|frac|mathrm|mathbf|begin|times)\b|\$\$", text):
        raise ValueError(f"Literal mathematical source leaked into teacher PDF: {label}")
    bounds = pdf_bounds(temporary)
    if bounds["findings"]:
        raise ValueError(f"Teacher PDF boundary failure: {label}: {bounds['findings'][:5]}")
    temporary.replace(output)
    return {"course": lesson["course"], "lessonNo": lesson["lessonNo"], "directory": lesson["directory"], "scriptPages": len(reader.pages), "slideNotes": len(lesson["pages"]), "durationMinutes": lesson["durationMinutes"], "pdf": str(output), "pdfSha256": digest(output.read_bytes()), "markdown": str(lesson["candidateMd"]), "markdownSha256": lesson["candidateMdSha256"], "fullTeacherBookRerendered": True, "speechUnchangedPages": sum(p["speechUnchanged"] for p in lesson["pages"]), "cueUnchangedPages": sum(p["cueUnchanged"] for p in lesson["pages"]), "bounds": bounds, "pages": [{key: page[key] for key in ["page", "title", "role", "minutes", "time", "speechUnchanged", "cueUnchanged", "speechSha256", "cueSha256"]} for page in lesson["pages"]]}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--work", type=Path, default=DEFAULT_WORK)
    parser.add_argument("--inventory", type=Path)
    parser.add_argument("--candidates", type=Path)
    parser.add_argument("--only", help="Comma-separated course:lesson keys; default = existing candidate teacher MD files")
    parser.add_argument("--requests", type=Path)
    parser.add_argument("--math-receipt", type=Path)
    parser.add_argument("--receipt", type=Path)
    parser.add_argument("--display-size", type=float, default=12.0, help="Display math font in points; inline size follows surrounding text")
    parser.add_argument("--scan-math", action="store_true")
    parser.add_argument("--prepare-math", action="store_true", help="Invoke private Node --prepare-tex if any teacher equation asset is missing")
    parser.add_argument("--authoring-authorized", action="store_true")
    args = parser.parse_args(argv)
    work = args.work.resolve()
    if "/05_个人维护课件/new" in work.as_posix().lower():
        raise ValueError("Work must not be the public courseware root")
    inventory_path = private_path(work, args.inventory or work / "inventory.json", "inventory")
    candidate_root = private_path(work, args.candidates or work / "candidates", "candidates")
    requests_path = private_path(work, args.requests or work / "teacher_math_requests.json", "requests")
    math_receipt = private_path(work, args.math_receipt or work / "teacher_math_receipt.json", "math receipt")
    receipt_path = private_path(work, args.receipt or work / "teacher_pdf_receipt.json", "receipt")
    if not math.isfinite(args.display_size) or args.display_size <= 0:
        raise ValueError("Invalid display math font size")
    inventory_bytes = inventory_path.read_bytes()
    inventory = json.loads(inventory_bytes.decode("utf-8-sig"))
    selected = set(args.only.split(",")) if args.only else None
    known, lessons = set(), []
    for row in inventory["lessons"]:
        key = f'{row["course"]}:{row["lessonNo"]}'
        known.add(key)
        if selected and key not in selected:
            continue
        md_path = private_path(work, candidate_root / row["directory"] / "逐字稿.md", "candidate teacher MD")
        if not md_path.exists():
            if selected:
                raise ValueError(f"Selected teacher candidate does not exist: {md_path}")
            continue
        content = md_path.read_bytes()
        lesson = parse_candidate(content.decode("utf-8-sig"), row)
        lessons.append({**lesson, "candidateMd": md_path, "candidateMdSha256": digest(content)})
    if selected and selected - known:
        raise ValueError(f"Unknown selected lessons: {selected - known}")
    if not lessons:
        raise ValueError("No candidate teacher Markdown files selected")
    request = math_requests(lessons, args.display_size)
    request.update({"inventorySha256": digest(inventory_bytes), "candidateMarkdown": [{"path": str(l["candidateMd"]), "sha256": l["candidateMdSha256"]} for l in lessons]})
    save(requests_path, request)
    if args.scan_math:
        print(json.dumps({"status": "math_scanned", "lessons": len(lessons), "formulaUses": len(request["uses"]), "uniqueAssets": len(request["requests"]), "requests": str(requests_path), "pdfAuthoringExecuted": False}, ensure_ascii=False))
        return 0
    if not args.authoring_authorized:
        raise ValueError("Teacher PDF authoring requires root PDF markers and --authoring-authorized")
    if not request["requests"] and not math_receipt.exists():
        save(math_receipt, {"status": "prepared", "schema": "physics-vector-teacher-math-assets-v1", "mode": "empty", "assets": []})
    missing = True
    if math_receipt.exists():
        candidate_assets = MathAssets(math_receipt, work)
        missing = any(asset_key(r["tex"], r["sizePx"], r["color"]) not in candidate_assets.items for r in request["requests"])
    if missing:
        if not args.prepare_math:
            raise ValueError(f"Teacher equation assets are not prepared. Run Node build_vector_inline_fragments.mjs --prepare-tex --tex-input={requests_path} --receipt={math_receipt} --authoring-authorized, or add --prepare-math")
        subprocess.run([str(NODE), str(REPO / "tools/build_vector_inline_fragments.mjs"), "--work=" + str(work), "--prepare-tex", "--tex-input=" + str(requests_path), "--receipt=" + str(math_receipt), "--authoring-authorized"], cwd=REPO, check=True)
    assets = MathAssets(math_receipt, work)
    register_fonts()
    receipt = {"status": "preparing", "schema": "physics-vector-teacher-pdf-v1", "inventory": str(inventory_path), "inventorySha256": digest(inventory_bytes), "mathReceipt": str(math_receipt), "mathReceiptSha256": assets.receipt_sha256, "publicFilesWritten": 0, "markdownFilesChanged": 0, "fullTeacherBooksRerendered": True, "lessons": []}
    try:
        for lesson in lessons:
            if digest(lesson["candidateMd"].read_bytes()) != lesson["candidateMdSha256"]:
                raise ValueError("Candidate teacher Markdown changed before render")
            output = private_path(work, lesson["candidateMd"].with_suffix(".pdf"), "teacher PDF output")
            result = build_lesson(lesson, output, assets, args.display_size)
            if digest(lesson["candidateMd"].read_bytes()) != lesson["candidateMdSha256"]:
                raise ValueError("Candidate teacher Markdown changed during render")
            receipt["lessons"].append(result)
            print(json.dumps({key: result[key] for key in ["course", "lessonNo", "scriptPages", "slideNotes", "durationMinutes"]}, ensure_ascii=False), flush=True)
        if digest(inventory_path.read_bytes()) != receipt["inventorySha256"]:
            raise ValueError("Inventory changed while teacher PDFs were rendering")
        receipt["status"] = "prepared"
        receipt["formulaUsesRendered"] = sum(assets.used.values())
        receipt["formulaAssetsUsed"] = len(assets.used)
        receipt["unmodifiedSpeechPages"] = sum(l["speechUnchangedPages"] for l in receipt["lessons"])
        receipt["unmodifiedCuePages"] = sum(l["cueUnchangedPages"] for l in receipt["lessons"])
        save(receipt_path, receipt)
    except Exception as error:
        receipt["status"] = "failed"
        receipt["error"] = repr(error)
        save(receipt_path, receipt)
        raise
    print(json.dumps({"status": "prepared", "lessons": len(receipt["lessons"]), "receipt": str(receipt_path)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

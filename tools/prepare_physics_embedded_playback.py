"""Revise one existing media instruction per lesson; preserve all other parts."""
import copy
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as E

WORK = Path.cwd() / "tmp/physics_overlap_pdf_20261018"
OLD = "放映时单击画面播放；PDF中点击画面打开本地短片。"
NEW = "单击画面播放内嵌视频。PDF需使用支持富媒体的阅读器。"
NS = {"p": "http://schemas.openxmlformats.org/presentationml/2006/main",
      "a": "http://schemas.openxmlformats.org/drawingml/2006/main"}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def main():
    baseline = json.loads((WORK / "baseline.json").read_text(encoding="utf-8"))
    rows = []
    for lesson in baseline["lessons"]:
        relative = Path(lesson["directory"]) / "lesson.pptx"
        source = WORK / "candidates" / relative
        target = WORK / "candidates-r2" / relative
        if target.exists():
            raise ValueError("Refusing to replace an existing candidate")
        with ZipFile(source) as z:
            hits = []
            for part_name in z.namelist():
                if not (part_name.startswith("ppt/slides/slide") and part_name.endswith(".xml")):
                    continue
                tree = E.fromstring(z.read(part_name))
                for shape in tree.findall(".//p:sp", NS):
                    if "".join(shape.xpath(".//a:t/text()", namespaces=NS)) == OLD:
                        hits.append((part_name, tree, shape))
            if len(hits) != 1:
                raise ValueError("Need exactly one existing playback-instruction text")
            part, root, shape = hits[0]
            before = z.read(part)
            nodes = shape.findall(".//a:t", NS)
            if len(nodes) != 1 or nodes[0].text != OLD:
                raise ValueError("Existing playback instruction differs")
            nodes[0].text = NEW
            after = E.tostring(root, encoding="UTF-8", xml_declaration=True)
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as stream, ZipFile(stream, "w") as out:
                out.comment = z.comment
                for info in z.infolist():
                    out.writestr(copy.copy(info), after if info.filename == part else z.read(info.filename))
            with ZipFile(target) as out:
                if out.testzip():
                    raise ValueError("Corrupt candidate")
                if any(out.read(name) != z.read(name) for name in z.namelist() if name != part):
                    raise ValueError("Non-instruction package part changed")
        # Update the standalone Markdown's playback guidance, not physics prose
        # or speaker text. The Markdown link still opens the loose video when
        # viewed directly; PDF and PPT additionally contain their own copies.
        md_source = WORK / "baseline" / lesson["directory"] / "lesson.md"
        text = md_source.read_text(encoding="utf-8")
        old_link = "[播放配套短片（PPT已内嵌；PDF点击此处）](assets/media-observation.mp4)"
        if text.count(old_link) != 1:
            raise ValueError("Markdown media link is not uniquely identifiable")
        text = text.replace(old_link, "[打开配套视频文件](assets/media-observation.mp4)\n\n*PPT与PDF均已内嵌视频；PDF页内播放需使用支持富媒体的阅读器。*")
        md_target = target.with_suffix(".md")
        md_target.write_text(text, encoding="utf-8")
        rows.append({"course": lesson["course"], "lessonNo": lesson["lessonNo"],
                     "directory": lesson["directory"], "part": part,
                     "beforeSha256": sha(source.read_bytes()), "afterSha256": sha(target.read_bytes()),
                     "changedText": {"before": OLD, "after": NEW}, "onlyNamedTextChanged": True,
                     "markdownSha256": sha(md_target.read_bytes())})
    (WORK / "playback_instruction_repairs.json").write_text(json.dumps({"lessons": rows}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"lessons": len(rows), "text": NEW}, ensure_ascii=False))


if __name__ == "__main__":
    main()

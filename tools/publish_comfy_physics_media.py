"""Publish only reviewed media; preserve all existing course decks and sources."""
import hashlib
import json
import os
import shutil
from pathlib import Path

build = Path("tmp/physics_comfy_20261018")
base = Path("D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new/共用媒体素材")
for name in ["analytic_hd_frame_audit.json", "analytic_hd_visual_review_first_half.json", "analytic_hd_visual_review_second_half.json"]:
    gate = json.loads((build / name).read_text(encoding="utf-8"))
    assert gate.get("status") == "passed", name

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

published = []
def copy_reviewed(source, relative):
    target = base / relative
    assert target.resolve().is_relative_to(base.resolve())
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        assert digest(target) == digest(source), f"Existing destination differs: {target}"
    else:
        shutil.copy2(source, target)
    assert digest(source) == digest(target)
    published.append({"path": str(target), "sha256": digest(target), "bytes": target.stat().st_size})

def create_generated(relative, content):
    target = base / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        assert target.read_text(encoding="utf-8") == content, f"Existing generated file differs: {target}"
    else:
        target.write_text(content, encoding="utf-8")
    published.append({"path": str(target), "sha256": digest(target), "bytes": target.stat().st_size})

copies = [
    ("incline_v5/incline_scene_corrected_00002_.png", "配图/斜面物块_情景示意.png"),
    ("spring_v3/spring_2026101806_00001_.png", "配图/水平弹簧振子_装置示意.png"),
    ("analytic_spring_hd_final/analytic_spring_final_00002_.mp4", "视频/水平弹簧振子_简谐运动_6秒.mp4"),
    ("analytic_hd_graph/analytic_spring_final_api.json", "工作流/水平弹簧振子_公式驱动_API.json"),
    ("analytic_hd_graph/analytic_spring_parameters.json", "工作流/水平弹簧振子_运动参数.json"),
    ("spring_v3/workflow_api.json", "工作流/水平弹簧振子_参考图生成_API.json"),
    ("incline_v2/workflow_api.json", "工作流/斜面物块_生成_API.json"),
    ("incline_v5/workflow_api.json", "工作流/斜面物块_背景校色_API.json"),
    ("spring_geometry_reference.png", "参考输入/codex_physics/20261018/20261018_spring_2026101806.png"),
    ("incline_v2/incline_2026101803_00001_.png", "参考输入/codex_physics/20261018/20261018_incline_approved_geometry_2026101807.png"),
    ("spring_geometry_reference.svg", "参考输入/水平弹簧振子_几何参考.svg"),
]
for source, relative in copies:
    copy_reviewed(build / source, relative)

plan = json.loads((build / "all_courses_video_plan.json").read_text(encoding="utf-8"))
assert len(plan["lessons"]) == 72
plan["delivery_update"] = {"date": "2026-10-18", "completed_video_topics": 1,
    "completed_still_images": 2, "embedded_in_pptx": False,
    "note": "一段合格模型动画及两张配图已发布。其余为插入计划，真实实验素材尚未选定。"}
for lesson in plan["lessons"]:
    source_md = Path(lesson["lesson_md_path"])
    assert source_md.is_file() and source_md.with_suffix(".pptx").is_file()
    if lesson["topic_id"] == "spring_energy":
        lesson["media_status"] = "已有合格公式驱动模型动画，尚未嵌入原PPT"
        lesson["available_media"] = "视频/水平弹簧振子_简谐运动_6秒.mp4"
    elif lesson["topic_id"] == "rough_incline":
        lesson["media_status"] = "已有无文字情景配图，视频尚未制作"
        lesson["available_still"] = "配图/斜面物块_情景示意.png"
create_generated("四门课视频插入清单.json", json.dumps(plan, ensure_ascii=False, indent=2) + "\n")

def cell(text):
    return str(text).replace("|", "\\|").replace("\n", " ")

lines = ["# 四门课视频插入清单", "", "大学物理1、2各16次课，大学物理A、B各20次课，共72次课。下表是插入位置与课堂观察计划，不表示所有视频已制作或已嵌入PPT。", "",
         "已完成的媒体与使用说明见[媒体索引](README.md)。真实实验条目仍需另行核查实拍来源和使用权限，不能用生成画面冒充。视频活动从原页现有讲解或观察中等量调出时间，每课仍为90分钟。", ""]
for course in ["大学物理1", "大学物理2", "大学物理A", "大学物理B"]:
    lines += ["## " + course, "", "| 次课与页码 | 原页标题 | 视频主题 | 类型 | 活动用时 | 观察问题 |", "| --- | --- | --- | --- | --- | --- |"]
    for lesson in plan["lessons"]:
        if lesson["course"] != course:
            continue
        link = os.path.relpath(Path(lesson["lesson_md_path"]).with_suffix(".pptx"), base).replace("\\", "/")
        label = f"第{lesson['lesson_no']:02d}课 p{lesson['page']}"
        lines.append("| " + " | ".join([
            f"[{label}](<{link}>)", cell(lesson["original_page_title"]), cell(lesson["suggested_video_theme"]),
            cell(lesson["video_type"]), str(lesson["suggested_duration_seconds"]) + "秒", cell(lesson["observation_question"]),
        ]) + " |")
    lines.append("")
create_generated("四门课视频插入清单.md", "\n".join(lines) + "\n")

receipt = {"published_on": "2026-10-18", "files": published,
           "lesson_files_modified": False, "rejected_h3_video_published": False}
(build / "publication_receipt.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({"published_files": len(published), "destination": str(base), "lesson_files_modified": False}, ensure_ascii=False))

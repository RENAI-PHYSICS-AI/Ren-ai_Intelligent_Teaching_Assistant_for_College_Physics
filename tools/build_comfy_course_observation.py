"""Prepare accurate existing-figure observation workflows; never submit jobs.

SVGs are rendered without redesign using Sharp. Existing independent PNG
apparatus illustrations are copied unchanged. ComfyUI performs all focus
crops, proportional resizing, padding, and three-stage video encoding.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import struct
import subprocess
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path


NODE = Path("C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe")
MODULES = Path("C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules")
PLAN = Path("tmp/physics_comfy_20261018/all_courses_video_plan.json")
OUT = Path("tmp/physics_complete_20261018")
W, H, FPS, SECONDS = 960, 540, 3, 12

# Source course and meeting are resolved from the inspected calendar mapping.
# Full crops remove repeated SVG headings/footer narration, not apparatus facts.
# Focus crops are normalized inside the full scientific figure crop.
SPECS = {
    "displacement_paths": ("大学物理A", 1, "page-09.png", "半圆弧路径", "直径路径与同起终点"),
    "velocity_acceleration": ("大学物理A", 2, "page-12.svg", "给定速度方向", "给定加速度方向"),
    "rough_incline": ("大学物理A", 4, "page-08.svg", "物块与斜面的接触", "斜面与已知运动方向"),
    "collision_classes": ("大学物理A", 5, "page-09.svg", "碰撞前的两个研究对象", "共同参考方向与碰撞区域"),
    "incline_energy": ("大学物理A", 6, "page-16.svg", "物块与斜面几何", "题设高度相关条件与下滑区间"),
    "axis_inertia": ("大学物理A", 8, "page-05.svg", "端点转轴", "中心转轴与同一细杆"),
    "torque_leverarm": ("大学物理1", 7, "scene-torque-geometry.svg", "转轴与作用点", "力的作用线与角度"),
    "arm_extension": ("大学物理A", 10, "page-20.svg", "手臂收拢的几何状态", "手臂伸展的几何状态"),
    "coulomb_distance": ("大学物理A", 11, "page-04.png", "两球与间距", "悬丝和扭转读数机构"),
    "gaussian_surfaces": ("大学物理A", 12, "page-09.svg", "球与柱的对称模型", "平面对称模型"),
    "potential_release": ("大学物理A", 13, "page-09.svg", "低电势边界", "高电势边界"),
    "oersted_reverse": ("大学物理A", 15, "page-04.png", "导线与磁针的相对位置", "电源与完整导电路径"),
    "circular_current": ("大学物理A", 16, "page-08.svg", "电流的给定绕行方向", "圆心与圆周几何"),
    "ampere_loop": ("大学物理A", 18, "page-09.svg", "直导线与螺线管", "环形线圈模型"),
    "faraday_ring": ("大学物理A", 19, "page-06.png", "一次线圈位置", "二次线圈与共同铁芯"),
    "self_induction": ("大学物理A", 20, "page-15.svg", "电流增大的题设状态", "电流减小的题设状态"),
    "spring_energy": ("大学物理B", 1, "page-11.svg", "端点位置", "平衡位置"),
    "phase_superposition": ("大学物理B", 3, "page-15.svg", "第一个分振动的振幅矢量", "第二个分振动及首尾相接位置"),
    "wave_direction": ("大学物理B", 4, "page-06.svg", "固定位置的时间曲线", "固定时刻的空间波形"),
    "traveling_wave_energy": ("大学物理B", 5, "page-07.svg", "波峰附近的弦段", "平衡位置附近的弦段"),
    "standing_wave_nodes": ("大学物理B", 6, "page-07.svg", "左固定端与邻近弦段", "弦中央的交点区域"),
    "optical_coherence": ("大学物理B", 7, "page-07.png", "两独立光源", "两束光共同到达的屏"),
    "double_slit_block": ("大学物理B", 8, "page-05.png", "遮挡位置与剩余狭缝", "屏的位置，不模拟条纹变化"),
    "newton_rings": ("大学物理B", 9, "page-07.png", "平凸透镜与平板", "接触区与空气薄膜"),
    "single_slit_width": ("大学物理B", 10, "page-08.svg", "狭缝及其宽度", "透镜和焦平面屏"),
    "grating_count": ("大学物理B", 11, "page-08.svg", "相邻狭缝与光栅常量", "出射方向的几何设置"),
    "polarization_third": ("大学物理B", 12, "page-07.svg", "入射条件与首片偏振片", "中间片与末片的给定轴方向"),
    "gas_temperature_mass": ("大学物理B", 13, "page-08.svg", "氢气的题设模型", "氧气的题设模型"),
    "speed_distribution": ("大学物理2", 12, "scene-hydrogen-oxygen-same-temperature.svg", "第一组分子样品", "另一组分子样品"),
    "joule_stirring": ("大学物理B", 16, "page-05.png", "重物、绳和驱动轴", "容器内搅拌叶片与温度计"),
    "adiabatic_expansion": ("大学物理2", 15, "scene-adiabatic-piston-unsolved.svg", "绝热系统边界", "活塞与外界的接触"),
    "reverse_cycle": ("大学物理B", 17, "page-07.svg", "冷热端与循环装置", "外部功端口"),
    "circle_acceleration": ("大学物理A", 3, "page-06.svg", "圆轨道的几何形状", "当前位置与给定切向速度"),
    "pulley_inertia": ("大学物理A", 9, "page-08.svg", "滑轮及绳的接触", "两侧物块与给定质量"),
    "static_shielding": ("大学物理A", 14, "page-11.svg", "导体壳外侧", "封闭空腔与其边界"),
    "parallel_currents": ("大学物理A", 17, "page-10.svg", "导线1及给定电流", "导线2及给定电流"),
    "spring_phase": ("大学物理B", 2, "page-05.svg", "平衡位置与初位移", "给定初速度方向"),
    "equipartition": ("大学物理B", 14, "page-16.svg", "单原子分子的模型", "刚性双原子分子的模型"),
    "carnot_efficiency": ("大学物理B", 18, "page-04.svg", "高温端与热机", "低温端与功端口"),
    "photoelectric": ("大学物理B", 19, "page-18.png", "入射光和阴极", "收集极及外部测量回路"),
    "compton_scattering": ("大学物理B", 20, "page-04.png", "入射光子的给定方向", "散射角与反冲方向"),
}

# Normalized [x,y,w,h] inside ORIGINAL image. Figure-only crops are intentional.
FULL = {
    # Retain the complete Newton apparatus's original labels and their arrows.
    # The lower wedge apparatus is outside this figure-only crop.
    "newton_rings": [0.00, 0.07, 1.00, 0.46],
    "equipartition": [0.06, 0.22, 0.88, 0.51],
    "wave_direction": [0.02, 0.15, 0.96, 0.74],
    # Preserve the complete x-axis label at x=1500 without exposing y=840
    # energy-flow answer arrows below the selected wave apparatus.
    "traveling_wave_energy": [0.03, 0.33, 0.94, 0.42],
    "static_shielding": [0.02, 0.15, 0.96, 0.79],
}
FOCUS = {
    "displacement_paths": [[0.04, 0.08, 0.92, 0.61], [0.04, 0.63, 0.92, 0.24]],
    "velocity_acceleration": [[0.05, 0.05, 0.90, 0.49], [0.05, 0.48, 0.90, 0.49]],
    "rough_incline": [[0.45, 0.05, 0.48, 0.65], [0.05, 0.40, 0.74, 0.56]],
    "incline_energy": [[0.42, 0.15, 0.50, 0.66], [0.03, 0.03, 0.94, 0.25]],
    "axis_inertia": [[0.03, 0.30, 0.55, 0.60], [0.31, 0.30, 0.65, 0.60]],
    "arm_extension": [[0.51, 0.18, 0.46, 0.69], [0.03, 0.18, 0.46, 0.69]],
    "gaussian_surfaces": [[0.01, 0.08, 0.66, 0.84], [0.67, 0.08, 0.32, 0.84]],
    "ampere_loop": [[0.01, 0.08, 0.66, 0.84], [0.67, 0.08, 0.32, 0.84]],
    "self_induction": [[0.03, 0.16, 0.46, 0.72], [0.51, 0.16, 0.46, 0.72]],
    "coulomb_distance": [[0.32, 0.38, 0.38, 0.23], [0.43, 0.02, 0.18, 0.52]],
    "oersted_reverse": [[0.20, 0.15, 0.74, 0.46], [0.01, 0.30, 0.25, 0.43]],
    "faraday_ring": [[0.20, 0.26, 0.31, 0.36], [0.51, 0.26, 0.31, 0.36]],
    "optical_coherence": [[0.03, 0.20, 0.41, 0.59], [0.74, 0.03, 0.25, 0.86]],
    "double_slit_block": [[0.30, 0.13, 0.25, 0.65], [0.79, 0.03, 0.19, 0.85]],
    "newton_rings": [[0.16, 0.02, 0.73, 0.61], [0.28, 0.37, 0.65, 0.58]],
    "standing_wave_nodes": [[0.01, 0.08, 0.53, 0.83], [0.28, 0.08, 0.47, 0.83]],
    "joule_stirring": [[0.07, 0.01, 0.86, 0.64], [0.30, 0.20, 0.40, 0.67]],
    "photoelectric": [[0.02, 0.07, 0.56, 0.47], [0.56, 0.13, 0.41, 0.73]],
    "compton_scattering": [[0.02, 0.25, 0.53, 0.38], [0.48, 0.10, 0.49, 0.78]],
    "spring_phase": [[0.25, 0.14, 0.53, 0.82], [0.45, 0.10, 0.52, 0.58]],
    "phase_superposition": [[0.20, 0.50, 0.30, 0.24], [0.44, 0.34, 0.22, 0.40]],
    "wave_direction": [[0.03, 0.02, 0.94, 0.47], [0.03, 0.52, 0.94, 0.46]],
    "pulley_inertia": [[0.36, 0.25, 0.42, 0.37], [0.33, 0.56, 0.35, 0.29]],
    "equipartition": [[0.01, 0.01, 0.47, 0.98], [0.49, 0.01, 0.50, 0.98]],
    "reverse_cycle": [[0.10, 0.03, 0.57, 0.94], [0.49, 0.23, 0.48, 0.57]],
    "carnot_efficiency": [[0.10, 0.02, 0.61, 0.65], [0.35, 0.35, 0.60, 0.62]],
}

# Revised only after inspecting ALL 120 ComfyUI-produced keyframes. Whole-view
# fallbacks are deliberate whenever a rectangular zoom would truncate a vector
# or its attached annotation. A repeated complete view remains a static reading
# aid, not a claim of apparatus motion.
OUTPUT_QA_FOCUS_REVISIONS = {
    "displacement_paths": [[0.08, 0.08, 0.84, 0.77], FOCUS["displacement_paths"][1]],
    "velocity_acceleration": [[0.17, 0.04, 0.77, 0.22], [0.25, 0.72, 0.61, 0.19]],
    "rough_incline": [FOCUS["rough_incline"][0], [0.10, 0.45, 0.36, 0.24]],
    "collision_classes": [[0.07, 0.03, 0.38, 0.64], [0.54, 0.14, 0.36, 0.55]],
    "incline_energy": [[0.43, 0.26, 0.40, 0.30], [0.27, 0.13, 0.47, 0.12]],
    "torque_leverarm": [[0, 0, 1, 1], [0, 0, 1, 1]],
    "circular_current": [[0.25, 0.06, 0.44, 0.25], [0.33, 0.30, 0.32, 0.27]],
    "phase_superposition": [[0, 0, 1, 1], [0, 0, 1, 1]],
    "double_slit_block": [[0.33, 0.13, 0.24, 0.65], FOCUS["double_slit_block"][1]],
    "newton_rings": [[0, 0, 1, 1], [0, 0, 1, 1]],
    "single_slit_width": [[0.055, 0.15, 0.35, 0.77], [0.49, 0.15, 0.43, 0.77]],
    "grating_count": [[0, 0, 1, 1], [0, 0, 1, 1]],
    "polarization_third": [[0.08, 0.27, 0.32, 0.57], [0.44, 0.27, 0.49, 0.57]],
    "gas_temperature_mass": [[0.05, 0.33, 0.43, 0.56], [0.52, 0.33, 0.43, 0.56]],
    "speed_distribution": [[0.05, 0.33, 0.43, 0.56], [0.52, 0.33, 0.43, 0.56]],
    "adiabatic_expansion": [[0, 0, 1, 1], [0, 0, 1, 1]],
    "reverse_cycle": [[0, 0, 1, 1], [0.65, 0.40, 0.24, 0.20]],
    "pulley_inertia": [[0.35, 0.28, 0.45, 0.32], [0.33, 0.59, 0.35, 0.25]],
    "static_shielding": [[0.03125, 0.155350978, 0.2734375, 0.632911392],
                           [0.3046875, 0.155350978, 0.455729167, 0.655926352]],
    "parallel_currents": [[0.15, 0.28, 0.23, 0.55], [0.48, 0.28, 0.23, 0.55]],
    "spring_phase": [[0.37, 0.37, 0.28, 0.43], [0.65, 0.43, 0.25, 0.19]],
    "carnot_efficiency": [[0, 0, 1, 1], [0, 0, 1, 1]],
    "photoelectric": [[0, 0.04, 0.3255, 0.49], [0, 0, 1, 1]],
    "compton_scattering": [[0.03, 0.34, 0.47, 0.19], [0, 0, 1, 1]],
}
FOCUS.update(OUTPUT_QA_FOCUS_REVISIONS)


def png_dimensions(path: Path) -> tuple[int, int]:
    with path.open("rb") as file:
        header = file.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not PNG: {path}")
    return struct.unpack(">II", header[16:24])


def render_existing_svg(source: Path, destination: Path) -> None:
    code = "const sharp=require(process.argv[1]);sharp(process.argv[2]).png().toFile(process.argv[3]).catch(e=>{console.error(e);process.exit(1)});"
    subprocess.run([str(NODE), "-e", code, str(MODULES / "sharp"),
                    str(source.resolve()), str(destination.resolve())], check=True)


def crop_rect(fractions: list[float], width: int, height: int) -> dict:
    x, y = round(fractions[0] * width), round(fractions[1] * height)
    w, h = round(fractions[2] * width), round(fractions[3] * height)
    return {"x": max(0, x), "y": max(0, y),
            "width": max(1, min(w, width - x)),
            "height": max(1, min(h, height - y))}


class Graph:
    def __init__(self):
        self.nodes, self.cache, self.shapes = {}, {}, {}

    def add(self, kind, inputs, title, shape=None):
        key = json.dumps([kind, inputs], sort_keys=True)
        if key in self.cache:
            return [self.cache[key], 0]
        node_id = str(len(self.nodes) + 1)
        self.nodes[node_id] = {"class_type": kind, "inputs": inputs, "_meta": {"title": title}}
        self.cache[key] = node_id
        if shape:
            self.shapes[node_id] = shape
        return [node_id, 0]

    def balanced(self, frames):
        if len(frames) == 1:
            return frames[0]
        middle = len(frames) // 2
        a, b = self.balanced(frames[:middle]), self.balanced(frames[middle:])
        n = self.shapes[a[0]][0] + self.shapes[b[0]][0]
        return self.add("ImageBatch", {"image1": a, "image2": b},
                        f"Balanced repeated stills: {n} frames", (n, W, H))


def build_graph(topic):
    graph = Graph()
    source = graph.add("LoadImage", {"image": topic["remote_input_path"]},
                       "Existing original scientific figure; no new objects",
                       (1, *topic["input_dimensions"]))
    # Only remove the pre-existing answer label inside the otherwise unchanged
    # cavity. Coordinates refer to the original 1600x1100 source image.
    for redaction in topic.get("answer_redactions_source_px", []):
        patch = graph.add("EmptyImage", {
            "width": redaction["width"], "height": redaction["height"],
            "batch_size": 1, "color": topic["padding_color_int"],
        }, "Source-uniform background patch removing answer text only",
        (1, redaction["width"], redaction["height"]))
        source = graph.add("ImageCompositeMasked", {
            "destination": source, "source": patch,
            "x": redaction["x"], "y": redaction["y"], "resize_source": False,
        }, "Remove existing E=0 label; preserve shell, charges, field arrows and cavity",
        (1, *topic["input_dimensions"]))
    full = topic["full_crop_px"]
    full_node = graph.add("ImageCrop", {"image": source, **full},
                          "Figure-only view; exclude repeated heading/footer",
                          (1, full["width"], full["height"]))
    background = graph.add("EmptyImage", {"width": W, "height": H,
                            "batch_size": 1, "color": topic["padding_color_int"]},
                            "Letterbox background; original pixels retain their colors", (1, W, H))
    stages, stage_nodes = [], []
    for i, stage in enumerate(topic["stages"]):
        rect = stage["crop_relative_to_full_px"]
        crop = graph.add("ImageCrop", {"image": full_node, **rect},
                         stage["observation_focus"], (1, rect["width"], rect["height"]))
        factor = min(W / rect["width"], H / rect["height"])
        sw, sh = max(1, round(rect["width"] * factor)), max(1, round(rect["height"] * factor))
        scale = graph.add("ImageScale", {"image": crop, "upscale_method": "lanczos",
                          "width": sw, "height": sh, "crop": "disabled"},
                          "Proportional scale; no apparatus deformation", (1, sw, sh))
        frame = graph.add("ImageCompositeMasked", {
            "destination": background, "source": scale,
            "x": (W - sw) // 2, "y": (H - sh) // 2, "resize_source": False,
        }, f"Stage {i+1}: static focus, not physical motion", (1, W, H))
        stages.extend([frame] * (FPS * 4))
        save = graph.add("SaveImage", {
            "images": frame,
            "filename_prefix": f"codex_physics/20261018/observation_{topic['topic_id']}_stage{i+1}",
        }, "QA keyframe: unchanged scientific geometry with static focus")
        stage_nodes.append(save[0])
    batch = graph.balanced(stages)
    video = graph.add("CreateVideo", {"images": batch, "fps": float(FPS),
                      "codec": "h264", "bit_depth": "auto", "color_space": "sRGB"},
                      "12-second static-figure guided observation")
    save_video = graph.add("SaveVideo", {"video": video,
              "filename_prefix": f"codex_physics/20261018/observation_{topic['topic_id']}",
              "format": "mp4", "format.codec": "h264"}, "H.264 MP4 output")
    topic["output_nodes"] = {"video": save_video[0], "poster": stage_nodes[2],
                             "stage1": stage_nodes[0], "stage2": stage_nodes[1]}
    topic["workflow_node_counts"] = dict(Counter(n["class_type"] for n in graph.nodes.values()))
    topic["cached_image_sum_GiB_float32_rgb"] = round(sum(n*w*h*12 for n,w,h in graph.shapes.values()) / 1024**3, 4)
    return graph.nodes


def prepare(out: Path, render: bool, only: str | None = None):
    plan = json.loads(PLAN.read_text(encoding="utf-8-sig"))
    assert set(SPECS) == set(plan["topics"]), "Every planned topic needs exactly one precise figure"
    inputs, workflows = out / "media_inputs", out / "workflows"
    inputs.mkdir(parents=True, exist_ok=True)
    workflows.mkdir(parents=True, exist_ok=True)
    topics = []
    for topic_id, (course, lesson_no, asset, focus1, focus2) in SPECS.items():
        if only is not None and topic_id != only:
            continue
        source_lesson = next(l for l in plan["lessons"] if l["course"] == course and l["lesson_no"] == lesson_no)
        source = Path(source_lesson["lesson_md_path"]).parent / "assets" / asset
        assert source.is_file(), source
        input_path = inputs / f"observation_{topic_id}.png"
        padding_color, original_text = 0x0A1F38, []
        if source.suffix.lower() == ".svg":
            xml = ET.parse(source).getroot()
            original_text = ["".join(e.itertext()) for e in xml.iter() if e.tag.endswith("}text")]
            for element in xml:
                if element.tag.endswith("}rect") and element.get("x", "0") == "0":
                    fill = element.get("fill", "")
                    if re.fullmatch(r"#[0-9a-fA-F]{6}", fill):
                        padding_color = int(fill[1:], 16)
                        break
            if render:
                render_existing_svg(source, input_path)
            dimensions = [int(float(xml.get("width"))), int(float(xml.get("height")))]
        else:
            if render:
                shutil.copy2(source, input_path)
            dimensions = list(png_dimensions(source))
        if input_path.exists():
            assert list(png_dimensions(input_path)) == dimensions
        # Most existing question SVGs already have their titles removed. Keep
        # the full image by default: blanket top crops can cut vector labels.
        full_fractions = FULL.get(topic_id, [0, 0, 1, 1])
        full = crop_rect(full_fractions, *dimensions)
        focus_boxes = FOCUS.get(topic_id, [[0.02, 0.04, 0.56, 0.92], [0.43, 0.04, 0.55, 0.92]])
        topic = {
            "topic_id": topic_id,
            "theme": plan["topics"][topic_id]["suggested_video_theme"],
            "observation_question": plan["topics"][topic_id]["observation_question"],
            "source_asset_path": source.resolve().as_posix(),
            "source_asset_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "source_type": "existing_native_scientific_svg" if source.suffix.lower()==".svg" else "existing_independent_apparatus_png_not_slide_screenshot",
            "source_course": course, "source_lesson_no": lesson_no,
            "source_svg_text_inspected": original_text,
            "source_is_question_figure": source_lesson["page"] == int(re.search(r"page-(\d+)", asset).group(1)) if re.search(r"page-(\d+)", asset) else "existing apparatus geometry asset",
            "source_text_policy": "Only existing apparatus, given conditions and unlabelled curves; no added answers or reference-answer overlays. Crops remove repeated headers/footer conclusions when present.",
            "local_input_png": input_path.resolve().as_posix(),
            "remote_input_path": f"codex_physics/20261018/observation_{topic_id}.png",
            "input_dimensions": dimensions,
            "full_crop_px": full,
            "padding_color_int": padding_color,
            "answer_redactions_source_px": ([{"x": 740, "y": 580, "width": 245, "height": 95,
                                              "removed_content": "E=0 answer label only",
                                              "geometry_unchanged": True}]
                                             if topic_id == "static_shielding" else []),
            "video_kind": "static_figure_guided_observation",
            "visible_disclosure_required": "分步读图，非实验实拍",
            "motion_claim": "Three static views of one existing figure; cuts direct visual attention and do not depict apparatus evolution or measurements.",
            "status": "workflow_prepared_not_uploaded_or_submitted",
            "fps": FPS, "frame_count": FPS * SECONDS, "duration_seconds": SECONDS,
            "output_dimensions": [W, H],
            "stages": [
                {"start_seconds": 0, "end_seconds": 4, "observation_focus": focus1,
                 "crop_relative_to_full_px": crop_rect(focus_boxes[0], full["width"], full["height"])},
                {"start_seconds": 4, "end_seconds": 8, "observation_focus": focus2,
                 "crop_relative_to_full_px": crop_rect(focus_boxes[1], full["width"], full["height"])},
                {"start_seconds": 8, "end_seconds": 12, "observation_focus": "完整物理图景与给定条件",
                 "crop_relative_to_full_px": {"x": 0, "y": 0, "width": full["width"], "height": full["height"]}},
            ],
            "lessons": [{k:l[k] for k in ("course", "lesson_no", "page", "original_page_title", "lesson_md_path")} for l in plan["lessons"] if l["topic_id"] == topic_id],
            "physical_and_evidence_checks": plan["topics"][topic_id]["physical_and_evidence_checks"],
            "limitations": "This material supports identifying apparatus and reading geometry. It does not replace real experimental footage or prove time-dependent laws.",
        }
        workflow_path = workflows / f"observation_{topic_id}_api.json"
        topic["workflow_api_path"] = workflow_path.resolve().as_posix()
        workflow_path.write_text(json.dumps(build_graph(topic), ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
        if topic_id == "spring_energy":
            topic.update({"video_kind": "formula_driven_original_pixel_spring_motion",
                "visible_disclosure_required": "公式驱动模型示意，非实验实拍",
                "status": "reuse_previously_approved_6s_spring_animation",
                "fps": 24, "frame_count": 144, "duration_seconds": 6,
                "output_dimensions": [1280, 720],
                "approved_existing_video_search_root": Path("tmp/physics_comfy_20261018").resolve().as_posix(),
                "observation_workflow_is_optional_fallback_only": True,
                "observation_fallback_output_nodes": topic["output_nodes"],
                "output_nodes": None})
        topics.append(topic)
    if only is not None:
        # A late QA correction must not rewrite sealed inputs/workflows or
        # metadata for any other topic. Preserve their exact existing records.
        assert not render, "Scoped late revisions require --no-render"
        result = json.loads((out / "media_topics.json").read_text(encoding="utf-8-sig"))
        assert len(topics) == 1 and topics[0]["topic_id"] == only
        assert any(t["topic_id"] == only for t in result["topics"])
        result["topics"] = [topics[0] if t["topic_id"] == only else t for t in result["topics"]]
    else:
        result = {
        "schema_version": 1,
        "scope": "72 lessons / 41 topic-specific existing scientific figures",
        "topic_count": len(topics),
        "lesson_count": sum(len(t["lessons"]) for t in topics),
        "workflow_submissions_done_by_this_script": 0,
        "workflow_queue_policy": "Upload exact local PNG first; submit sequentially after review; do not run diffusion or install/download anything.",
        "media_claim_policy": "40 static-figure observation clips plus one already-approved formula-driven spring model. None are experimental recordings.",
        "topics": topics,
        }
    assert result["topic_count"] == 41 and result["lesson_count"] == 72
    path = out / "media_topics.json"
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    updated = f"; updated only {only}" if only else ""
    print(f"{path}: {result['topic_count']} topics / {result['lesson_count']} lessons{updated}; ZERO submissions")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("--no-render", action="store_true", help="Prepare JSON only; do not render/copy input PNG files")
    parser.add_argument("--only", choices=SPECS, help="Update just one existing topic and workflow; requires --no-render")
    args = parser.parse_args()
    if args.only and not args.no_render:
        parser.error("--only requires --no-render to preserve sealed input PNGs")
    prepare(args.out, not args.no_render, args.only)

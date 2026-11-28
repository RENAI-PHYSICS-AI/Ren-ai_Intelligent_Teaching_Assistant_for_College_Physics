"""Build (never submit) a deterministic spring-motion ComfyUI API workflow.

All visible pixels come from the existing, user-owned reference apparatus.
The only image operations are crop, horizontal scale, opaque compositing,
downscale, batch, and video encoding. No diffusion/model nodes are used.
"""

from __future__ import annotations

import argparse
import json
import math
from collections import Counter
from pathlib import Path


REFERENCE_INPUT = "codex_physics/20261018/20261018_spring_2026101806.png"
REFERENCE_WIDTH, REFERENCE_HEIGHT = 1280, 720
BACKGROUND_COLOR = 0x0A1F38
ORIGIN_X = 592
AMPLITUDE_PX = 96
PERIOD_S = 2.0
FINAL_FPS = 24
FINAL_FRAMES = 144


class Graph:
    def __init__(self) -> None:
        self.nodes: dict[str, dict] = {}
        self.interned: dict[str, str] = {}
        self.shapes: dict[str, tuple[int, int, int]] = {}

    def add(self, class_type: str, inputs: dict, title: str,
            shape: tuple[int, int, int] | None = None) -> list:
        # Sharing positions and repeated batch branches reduces cached tensors.
        key = json.dumps([class_type, inputs], sort_keys=True)
        if key in self.interned:
            return [self.interned[key], 0]
        node_id = str(len(self.nodes) + 1)
        self.nodes[node_id] = {
            "class_type": class_type,
            "inputs": inputs,
            "_meta": {"title": title},
        }
        self.interned[key] = node_id
        if shape is not None:
            self.shapes[node_id] = shape  # (batch, width, height), RGB float32
        return [node_id, 0]

    def crop(self, source: list, x: int, y: int, width: int, height: int,
             title: str) -> list:
        return self.add("ImageCrop", {
            "image": source, "width": width, "height": height, "x": x, "y": y,
        }, title, (1, width, height))

    def composite(self, destination: list, source: list, x: int, y: int,
                  title: str) -> list:
        return self.add("ImageCompositeMasked", {
            "destination": destination, "source": source,
            "x": x, "y": y, "resize_source": False,
        }, title, (1, REFERENCE_WIDTH, REFERENCE_HEIGHT))

    def scale(self, source: list, width: int, height: int, title: str,
              method: str = "lanczos") -> list:
        return self.add("ImageScale", {
            "image": source, "upscale_method": method,
            "width": width, "height": height, "crop": "disabled",
        }, title, (1, width, height))

    def balanced_batch(self, images: list[list], depth: int = 0) -> tuple[list, int]:
        if len(images) == 1:
            return images[0], depth
        middle = len(images) // 2
        left, left_depth = self.balanced_batch(images[:middle], depth + 1)
        right, right_depth = self.balanced_batch(images[middle:], depth + 1)
        left_shape = self.shapes[left[0]]
        right_shape = self.shapes[right[0]]
        assert left_shape[1:] == right_shape[1:]
        result = self.add("ImageBatch", {"image1": left, "image2": right},
                          f"Balanced chronological batch ({len(images)} frames)",
                          (left_shape[0] + right_shape[0], *left_shape[1:]))
        return result, max(left_depth, right_depth)


def pixel_position(time_s: float) -> tuple[float, int]:
    continuous = ORIGIN_X + AMPLITUDE_PX * math.cos(2 * math.pi * time_s / PERIOD_S)
    return continuous, math.floor(continuous + 0.5)


def build_workflow(*, preview: bool, output_width: int,
                   output_height: int) -> tuple[dict, dict]:
    graph = Graph()
    reference = graph.add("LoadImage", {"image": REFERENCE_INPUT},
                          "Existing original apparatus reference",
                          (1, REFERENCE_WIDTH, REFERENCE_HEIGHT))
    spring = graph.crop(reference, 136, 230, 556, 52,
                        "Original spring pixels; axis y = 256")
    block = graph.crop(reference, 688, 202, 118, 136,
                       "Original block pixels; fixed y = 202")
    # Preserve every fixed-wall pixel after the spring crop's left wall stripe
    # is horizontally scaled. The tile contains no moving apparatus pixels
    # beyond the permanent spring anchor's first four pixels.
    wall = graph.crop(reference, 112, 136, 28, 244,
                      "Original wall foreground restoration")
    blank = graph.add("EmptyImage", {
        "width": 668, "height": 138, "batch_size": 1,
        "color": BACKGROUND_COLOR,
    }, "Uniform reference background for moving-region removal", (1, 668, 138))
    background = graph.composite(reference, blank, 138, 200,
                                 "Clear [138,806) x [200,338); retain rail")
    # A 12-frame geometry preview covers all phases in one full 2-second cycle.
    # Its 6 fps is intentionally coarse, NOT the final 24 fps animation.
    fps = 6 if preview else FINAL_FPS
    frame_count = 12 if preview else FINAL_FRAMES
    frames: list[list] = []
    parameters: list[dict] = []
    unique_positions: set[int] = set()
    rendered_positions: dict[int, list] = {}
    for frame_index in range(frame_count):
        time_s = frame_index / fps
        continuous_x, crop_x = pixel_position(time_s)
        spring_width = crop_x + 4 - 136
        assert 496 <= crop_x <= 688
        assert 364 <= spring_width <= 556
        if crop_x not in rendered_positions:
            stretched = graph.scale(spring, spring_width, 52,
                                    f"Spring width {spring_width} px; height unchanged",
                                    method="bilinear")
            assembled = graph.composite(background, stretched, 136, 230,
                                        f"Spring anchored at wall; block crop x = {crop_x}")
            assembled = graph.composite(assembled, block, crop_x, 202,
                                        "Block translated only; preserve size and rail contact")
            assembled = graph.composite(assembled, wall, 112, 136,
                                        "Restore original fixed wall without changing rail")
            rendered_positions[crop_x] = graph.scale(assembled, output_width, output_height,
                                                    "Downscale complete existing-pixel apparatus")
        frames.append(rendered_positions[crop_x])
        unique_positions.add(crop_x)
        parameters.append({
            "frame": frame_index, "time_s": round(time_s, 9),
            "crop_x_continuous_px": round(continuous_x, 9),
            "crop_x_raster_px": crop_x, "crop_y_px": 202,
            "spring_width_px": spring_width,
            "displacement_px": round(continuous_x - ORIGIN_X, 9),
            "velocity_px_s": round(-AMPLITUDE_PX * math.pi * math.sin(math.pi * time_s), 9),
            "acceleration_px_s2": round(-AMPLITUDE_PX * math.pi**2 * math.cos(math.pi * time_s), 9),
        })
    batch, tree_depth = graph.balanced_batch(frames)
    video = graph.add("CreateVideo", {
        "images": batch, "fps": float(fps), "bit_depth": "auto",
        "color_space": "sRGB", "codec": "h264",
    }, "Deterministic model animation, not experimental footage")
    graph.add("SaveVideo", {
        "video": video,
        "filename_prefix": "codex_physics/20261018/analytic_spring_" + ("preview" if preview else "final"),
        "format": "mp4", "format.codec": "h264",
    }, "Save H.264 MP4 without submitting any task during preparation")
    # This is a conservative sum of unique cached IMAGE output tensors, not a
    # claim about actual device placement or peak encoder/allocator usage.
    image_bytes = sum(batch_size * width * height * 3 * 4
                      for batch_size, width, height in graph.shapes.values())
    metadata = {
        "status": "workflow_built_only_not_submitted",
        "kind": "formula-driven existing-pixel compositing animation",
        "diffusion_or_model_nodes": 0,
        "reference_input": REFERENCE_INPUT,
        "reference_dimensions": [REFERENCE_WIDTH, REFERENCE_HEIGHT],
        "output_dimensions": [output_width, output_height],
        "fps": fps, "frame_count": frame_count,
        "duration_s": frame_count / fps,
        "cycles": (frame_count / fps) / PERIOD_S,
        "equation_crop_x_px": "592 + 96 cos(2 pi t / 2)",
        "rasterization": "floor(x + 0.5); maximum coordinate error <= 0.5 source px",
        "origin_crop_x_px": ORIGIN_X,
        "amplitude_source_px": AMPLITUDE_PX,
        "amplitude_output_px": AMPLITUDE_PX * output_width / REFERENCE_WIDTH,
        "period_s": PERIOD_S,
        "frequency_hz": 1 / PERIOD_S,
        "omega_rad_s": math.pi,
        "v_max_source_px_s": AMPLITUDE_PX * math.pi,
        "a_max_source_px_s2": AMPLITUDE_PX * math.pi**2,
        "mass_or_spring_constant": "not specified; physical length calibration not implied",
        "pixel_invariants": {
            "wall_x_px": 136,
            "rail_y_px": 340,
            "spring_axis_y_px": 256,
            "block_crop_y_px": 202,
            "block_crop_dimensions": [118, 136],
            "spring_crop": [136, 230, 556, 52],
            "active_clear_half_open_xyxy": [138, 200, 806, 338],
            "fixed_wall_restore_crop": [112, 136, 28, 244],
            "spring_right_edge_exclusive": "block crop x + 4; block pasted afterward",
            "spring_height_px": 52,
            "no_rotation_no_vertical_translation": True,
        },
        "unique_raster_positions": len(unique_positions),
        "node_counts": dict(Counter(node["class_type"] for node in graph.nodes.values())),
        "balanced_batch_max_depth": tree_depth,
        "cached_image_tensor_sum_bytes_float32_rgb": image_bytes,
        "cached_image_tensor_sum_GiB_float32_rgb": round(image_bytes / 1024**3, 4),
        "memory_caveat": "Conservative cached IMAGE sum; encoder, copies, masks, allocator and other tasks add memory. No GPU acceleration claim. Preview first; final only when memory is available.",
        "preview_note": "12 frames at 6 fps covers one complete 2-second cycle for geometry QA; final is 144 frames at 24 fps for 6 seconds / 3 cycles.",
        "frames": parameters,
    }
    validate_graph(graph.nodes)
    return graph.nodes, metadata


def validate_graph(nodes: dict) -> None:
    allowed = {"LoadImage", "ImageCrop", "EmptyImage", "ImageCompositeMasked",
               "ImageScale", "ImageBatch", "CreateVideo", "SaveVideo"}
    assert all(node["class_type"] in allowed for node in nodes.values())
    for node_id, node in nodes.items():
        for value in node["inputs"].values():
            if isinstance(value, list):
                assert len(value) == 2 and value[0] in nodes and value[1] == 0
                assert int(value[0]) < int(node_id), "Reference must point to an earlier node"
    assert sum(node["class_type"] == "SaveVideo" for node in nodes.values()) == 1


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path,
                        default=Path("tmp/physics_comfy_20261018"))
    parser.add_argument("--final-width", type=int, default=640)
    parser.add_argument("--final-height", type=int, default=360)
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for label, preview, width, height in (
        ("preview", True, 480, 270),
        ("final", False, args.final_width, args.final_height),
    ):
        workflow, metadata = build_workflow(preview=preview, output_width=width,
                                            output_height=height)
        workflow_path = args.output_dir / f"analytic_spring_{label}_api.json"
        workflow_path.write_text(json.dumps(workflow, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        manifest[label] = metadata
        print(f"{workflow_path}: {len(workflow)} nodes, {metadata['unique_raster_positions']} unique positions, "
              f"IMAGE cache sum {metadata['cached_image_tensor_sum_GiB_float32_rgb']} GiB; NOT SUBMITTED")
    params_path = args.output_dir / "analytic_spring_parameters.json"
    params_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(params_path)


if __name__ == "__main__":
    main()

"""Prepare explicit local API graphs and upload only selected teaching references."""
import json
from pathlib import Path
from comfy_physics_client import upload_reference, save_json

base = "http://192.168.1.237:8188"
root = Path("tmp/physics_comfy_20261018")
incline_src = root / "incline_v2/incline_2026101803_00001_.png"
spring_src = root / "spring_v3/spring_2026101806_00001_.png"
previous = root / "selected_reference_uploads.json"
if previous.exists():
    cached = json.loads(previous.read_text(encoding="utf-8"))
    incline_upload = cached["incline"]["remote"]
    spring_upload = cached["spring"]["remote"]
    incline_name = "/".join(filter(None, [incline_upload.get("subfolder"), incline_upload["name"]]))
    spring_name = "/".join(filter(None, [spring_upload.get("subfolder"), spring_upload["name"]]))
else:
    incline_upload, incline_name = upload_reference(base, incline_src, "20261018", "incline_approved_geometry", 2026101807)
    spring_upload, spring_name = upload_reference(base, spring_src, "20261018", "spring_approved_geometry", 2026101808)
save_json(root / "selected_reference_uploads.json", {
    "incline": {"local_source": str(incline_src), "remote": incline_upload},
    "spring": {"local_source": str(spring_src), "remote": spring_upload},
})

# Mechanical background correction occurs in ComfyUI, not in a local image editor.
incline = {
    "1": {"class_type": "LoadImage", "inputs": {"image": incline_name}},
    "2": {"class_type": "ImageCrop", "inputs": {"image": ["1", 0], "x": 120, "y": 90, "width": 1000, "height": 560}},
    "3": {"class_type": "ImageToMask", "inputs": {"image": ["2", 0], "channel": "red"}},
    "4": {"class_type": "EmptyImage", "inputs": {"width": 1000, "height": 560, "batch_size": 1, "color": 0x0A1F38}},
    "5": {"class_type": "ImageCompositeMasked", "inputs": {
        "destination": ["2", 0], "source": ["4", 0], "x": 0, "y": 0, "resize_source": False, "mask": ["8", 0]}},
    "6": {"class_type": "ImageScale", "inputs": {
        "image": ["5", 0], "upscale_method": "bicubic", "width": 1280, "height": 720, "crop": "disabled"}},
    "7": {"class_type": "SaveImage", "inputs": {
        "images": ["6", 0], "filename_prefix": "codex_physics/20261018/incline_scene_corrected"}},
    "8": {"class_type": "ThresholdMask", "inputs": {"mask": ["3", 0], "value": 0.95}},
}
save_json(root / "incline_background_workflow_api.json", incline)

video = json.loads((root / "h3_smoke_workflow_api.json").read_text(encoding="utf-8"))
video["4"]["inputs"].update({
    "prompt": (
        "A scientific conceptual animation matching the reference image, fixed orthographic side-view camera. "
        "ONLY ONE cyan rectangular block remains in contact with the horizontal track. The left vertical support and track remain stationary. "
        "The single straight horizontal spring stays attached between the support and the block's left face. "
        "The block moves left along the track, smoothly compressing the spring, slows and turns around, "
        "then moves right stretching the spring, slows and turns again. Show two clear smooth back-and-forth oscillations over five seconds. "
        "The block and spring never leave the horizontal line, never change shape or object count. "
        "Only spring length changes, its axis stays horizontal and both ends stay connected. "
        "End at the original rightmost position. Keep the uniform dark navy background and cyan and mint colors. "
        "No camera movement, no zoom, no rotation, no bouncing, no extra blocks, no text, no labels, no arrows, no equations, no watermark. Silent."
    ),
    "width": 512, "height": 288, "length": 124,
    "first_frame": ["15", 0], "last_frame": ["15", 0],
})
video["7"]["inputs"]["noise_seed"] = 2026101808
video["9"]["inputs"]["steps"] = 16
video["14"]["inputs"]["filename_prefix"] = "codex_physics/20261018/spring_oscillation_candidate"
video["15"] = {"class_type": "LoadImage", "inputs": {"image": spring_name}}
save_json(root / "spring_video_workflow_api.json", video)
print("Prepared incline background correction and 5-second spring video candidate.")

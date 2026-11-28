"""Build a read-only-input workflow that extracts frames from our own video."""
import json
import argparse
from pathlib import Path
from comfy_physics_client import save_json

root = Path("tmp/physics_comfy_20261018")
parser = argparse.ArgumentParser()
parser.add_argument("--job-dir", type=Path, default=root / "spring_video_v1")
parser.add_argument("--node-id", default="14")
parser.add_argument("--out-workflow", type=Path, default=root / "spring_video_qa_workflow_api.json")
parser.add_argument("--prefix", default="codex_physics/20261018/qa_spring_video/frame")
args = parser.parse_args()
job_dir = args.job_dir
history = json.loads((job_dir / "history.json").read_text(encoding="utf-8"))
files = [item for items in history["outputs"][args.node_id].values() if isinstance(items, list)
         for item in items if isinstance(item, dict) and item.get("filename", "").endswith(".mp4")]
if len(files) != 1:
    raise RuntimeError("Expected exactly one generated MP4")
video = files[0]
video_path = "/".join(filter(None, [video.get("subfolder"), video["filename"]])) + " [output]"
graph = {
    "1": {"class_type": "LoadVideo", "inputs": {"file": video_path}},
    "2": {"class_type": "GetVideoComponents", "inputs": {"video": ["1", 0]}},
    "3": {"class_type": "SaveImage", "inputs": {
        "images": ["2", 0], "filename_prefix": args.prefix}},
}
save_json(args.out_workflow, graph)
print(video_path)

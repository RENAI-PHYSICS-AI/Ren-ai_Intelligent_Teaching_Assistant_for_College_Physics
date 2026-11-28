"""Build a tiny, local-only H3 compatibility test; this script does not submit it."""
import json
from pathlib import Path

root = Path("tmp/physics_comfy_20261018")
audit = json.loads(Path("tmp/physics_comfy_20261017/video_node_audit.json").read_text(encoding="utf-8"))
graph = {item["id"]: {"class_type": item["class_type"], "inputs": item["inputs"]}
         for item in audit["candidate"]["api_graph_nodes"]}
graph["2"]["inputs"]["device"] = "cpu"
graph["4"]["inputs"].update({
    "prompt": "Fixed camera, one cyan block connected to one straight horizontal spring on a level track, dark navy background. Scientific conceptual animation, no text, no extra objects, silent.",
    "width": 512, "height": 288, "length": 5,
})
graph["7"]["inputs"]["noise_seed"] = 2026101805
graph["8"]["inputs"]["sampler_name"] = "res_multistep"
graph["9"]["inputs"]["steps"] = 1
graph["14"]["inputs"] = {
    "video": ["13", 0],
    "filename_prefix": "codex_physics/20261018/h3_compatibility_only",
    "format": "mp4", "format.codec": "h264",
}
root.mkdir(parents=True, exist_ok=True)
dest = root / "h3_smoke_workflow_api.json"
dest.write_text(json.dumps(graph, ensure_ascii=False, indent=2), encoding="utf-8")
print(dest)

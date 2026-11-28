"""Submit only explicitly selected local workflows to a user-owned ComfyUI server.

No installation, model downloads, configuration changes, or global interruption.
Each run records its prompt ID before polling, so resume never resubmits a job.
"""

import argparse
import hashlib
import json
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path


def request_json(base, route, payload=None, timeout=30):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        base.rstrip("/") + route, data=data,
        headers={"Content-Type": "application/json"} if data else {},
        method="POST" if data else "GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:6000]
        raise RuntimeError(f"HTTP {exc.code} {route}: {detail}") from exc


def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def upload_reference(base, path, run_tag, topic, seed):
    """Upload only the explicitly selected reference to this user's server."""
    boundary = "comfy-physics-" + uuid.uuid4().hex
    filename = f"{run_tag}_{topic}_{seed}.png"
    fields = {"type": "input", "subfolder": f"codex_physics/{run_tag}", "overwrite": "false"}
    parts = []
    for name, value in fields.items():
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="{filename}"\r\nContent-Type: image/png\r\n\r\n'.encode())
    parts.append(path.read_bytes())
    parts.append(f"\r\n--{boundary}--\r\n".encode())
    req = urllib.request.Request(base.rstrip("/") + "/upload/image", data=b"".join(parts),
                                 headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}, method="POST")
    with urllib.request.urlopen(req, timeout=45) as response:
        uploaded = json.load(response)
    return uploaded, "/".join(filter(None, [uploaded.get("subfolder"), uploaded["name"]]))


def image_workflow(topic, seed, run_tag, width=1280, height=720, prompt_override=None):
    prompts = {
        "incline": (
            "Educational physics apparatus illustration, clean scientific 3D render. "
            "A single solid teal rectangular block rests ON TOP of a rough inclined "
            "plane rising from lower left to upper right at thirty degrees. "
            "The flat bottom face of the block is parallel to and exactly in contact "
            "with the ramp surface. The block is wholly above the ramp, not embedded "
            "in it, not floating, no interpenetration. A solid triangular wedge with "
            "a continuous straight sloping upper edge supports the block. Side view "
            "with subtle depth, entire apparatus visible, generous empty space. "
            "Dark navy background #061d2a, muted mint ramp edge, cyan block edge, "
            "subtle matte material, high contrast, crisp edges. No text, no letters, "
            "no equations, no numbers, no force arrows, no symbols, no people, "
            "no logos, no watermark, no extra objects. This is a conceptual "
            "illustration, not a documentary photograph. Widescreen 16:9."
        ),
        "spring": (
            "Educational physics apparatus, clean precise scientific 3D render. "
            "One small solid rectangular cyan block rests on a perfectly "
            "horizontal level smooth track. One single metallic coil spring "
            "connects the center of the block's LEFT face to a fixed vertical support "
            "on the LEFT. The spring is straight and horizontal, visibly attached "
            "at both ends, with evenly spaced separate coils. The flat bottom face "
            "of the block contacts the top of the track, the block is entirely "
            "above the track, no intersections, no wheels. "
            "Side view, fixed camera, full spring and both supports visible, ample "
            "empty track to the right of the block for oscillation. Dark navy "
            "background #061d2a, teal and muted mint apparatus, restrained gold "
            "accent on the block. Matte materials, crisp high contrast outlines. "
            "No text, no letters, no equations, no numbers, no arrows, no symbols, "
            "no people, no watermark, no unrelated objects. A conceptual "
            "illustration rather than a real experiment recording. Widescreen 16:9."
        ),
    }
    return {
        "1": {"class_type": "UNETLoader", "inputs": {
            "unet_name": "z_image_turbo_bf16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {
            "clip_name": "qwen_3_4b.safetensors", "type": "lumina2", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "ae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": prompt_override or prompts[topic]}},
        "5": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["4", 0]}},
        "6": {"class_type": "EmptySD3LatentImage", "inputs": {
            "width": width, "height": height, "batch_size": 1}},
        "7": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 3.0}},
        "8": {"class_type": "KSampler", "inputs": {
            "model": ["7", 0], "seed": seed, "steps": 8, "cfg": 1.0,
            "sampler_name": "res_multistep", "scheduler": "simple",
            "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["6", 0], "denoise": 1.0}},
        "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
        "10": {"class_type": "SaveImage", "inputs": {
            "images": ["9", 0], "filename_prefix": f"codex_physics/{run_tag}/{topic}_{seed}"}},
    }


def validate_nodes(base, workflow):
    info = request_json(base, "/object_info")
    missing = sorted({node["class_type"] for node in workflow.values()} - set(info))
    if missing:
        raise ValueError(f"Missing node classes: {missing}")
    for key, node in workflow.items():
        schema = info[node["class_type"]].get("input", {})
        required = schema.get("required", {})
        absent = set(required) - set(node["inputs"])
        if absent:
            raise ValueError(f"Node {key} missing inputs: {sorted(absent)}")


def download_outputs(base, entry, output_dir, selected_nodes=None):
    records = []
    for node_id, node_output in entry.get("outputs", {}).items():
        if selected_nodes and node_id not in selected_nodes:
            continue
        for kind, files in node_output.items():
            if not isinstance(files, list):
                continue
            for item in files:
                if not isinstance(item, dict) or "filename" not in item:
                    continue
                filename = Path(item["filename"]).name
                query = urllib.parse.urlencode({
                    "filename": item["filename"], "subfolder": item.get("subfolder", ""),
                    "type": item.get("type", "output"),
                })
                local = output_dir / filename
                if not local.exists():
                    with urllib.request.urlopen(base.rstrip("/") + "/view?" + query, timeout=90) as response:
                        local.write_bytes(response.read())
                records.append({"node": node_id, "kind": kind, "file": str(local.resolve()),
                                "bytes": local.stat().st_size,
                                "sha256": hashlib.sha256(local.read_bytes()).hexdigest()})
    return records


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", default="http://192.168.1.237:8188")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--topic", choices=["incline", "spring"])
    parser.add_argument("--seed", type=int, default=2026101701)
    parser.add_argument("--run-tag", default="20261018")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--prompt-file", type=Path)
    parser.add_argument("--reference-image", type=Path)
    parser.add_argument("--denoise", type=float, default=0.4)
    parser.add_argument("--expect-device", default="RX 9070")
    parser.add_argument("--output-node", action="append")
    parser.add_argument("--workflow", type=Path)
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--max-seconds", type=int, default=1800)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    state_path = args.out / "job.json"
    if args.resume:
        state = json.loads(state_path.read_text(encoding="utf-8"))
        if state["server"].rstrip("/") != args.server.rstrip("/"):
            raise ValueError("Resume server does not match recorded job")
    else:
        if state_path.exists():
            raise FileExistsError("Existing job: use --resume or a new output directory")
        if not args.workflow and not args.topic:
            parser.error("Specify --topic or --workflow")
        stats = request_json(args.server, "/system_stats")
        if args.expect_device and not any(args.expect_device.casefold() in item.get("name", "").casefold()
                                          for item in stats.get("devices", [])):
            raise RuntimeError(f"Expected device {args.expect_device!r} is not selected. No job submitted.")
        prompt_override = args.prompt_file.read_text(encoding="utf-8") if args.prompt_file else None
        workflow = (json.loads(args.workflow.read_text(encoding="utf-8")) if args.workflow
                    else image_workflow(args.topic, args.seed, args.run_tag, args.width, args.height, prompt_override))
        if args.reference_image:
            if args.workflow:
                parser.error("Reference image injection is for --topic workflows only")
            uploaded, remote_name = upload_reference(args.server, args.reference_image, args.run_tag, args.topic, args.seed)
            save_json(args.out / "reference_upload.json", {"uploaded": uploaded,
                       "local_source": str(args.reference_image.resolve()),
                       "source_sha256": hashlib.sha256(args.reference_image.read_bytes()).hexdigest()})
            workflow.pop("6")
            workflow["11"] = {"class_type": "LoadImage", "inputs": {"image": remote_name}}
            workflow["12"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["11", 0], "vae": ["3", 0]}}
            workflow["8"]["inputs"].update({"latent_image": ["12", 0], "denoise": args.denoise})
        validate_nodes(args.server, workflow)
        queue = request_json(args.server, "/queue")
        if queue.get("queue_running") or queue.get("queue_pending"):
            raise RuntimeError("Server is busy. No job submitted; do not interrupt other tasks.")
        save_json(args.out / "workflow_api.json", workflow)
        client_id = str(uuid.uuid4())
        response = request_json(args.server, "/prompt", {"prompt": workflow, "client_id": client_id}, timeout=60)
        state = {"server": args.server, "prompt_id": response["prompt_id"],
                 "submitted_utc": datetime.now(timezone.utc).isoformat(),
                 "topic": args.topic, "client_id": client_id, "devices_at_submit": stats.get("devices", []),
                 "response": response, "status": "submitted"}
        save_json(state_path, state)
    print(json.dumps({"prompt_id": state["prompt_id"], "status": state["status"]}), flush=True)
    start = time.monotonic()
    last_report = -30.0
    while time.monotonic() - start < args.max_seconds:
        history = request_json(args.server, "/history/" + state["prompt_id"])
        entry = history.get(state["prompt_id"])
        if entry:
            save_json(args.out / "history.json", entry)
            state["status"] = entry.get("status", {}).get("status_str", "unknown")
            state["outputs"] = download_outputs(args.server, entry, args.out, args.output_node)
            save_json(state_path, state)
            print(json.dumps({"status": state["status"], "output_count": len(state["outputs"]),
                              "outputs": state["outputs"][:4]}, ensure_ascii=False), flush=True)
            if state["status"] != "success":
                print(json.dumps(entry.get("status", {}), ensure_ascii=False)[:12000], flush=True)
                raise SystemExit(2)
            if not state["outputs"]:
                raise RuntimeError("Job succeeded but no downloadable output was found")
            return
        elapsed = time.monotonic() - start
        if elapsed - last_report >= 20:
            queue = request_json(args.server, "/queue")
            own_running = any(len(item) > 1 and item[1] == state["prompt_id"] for item in queue.get("queue_running", []))
            print(json.dumps({"elapsed_s": round(elapsed), "own_job_running": own_running,
                              "pending_count": len(queue.get("queue_pending", []))}), flush=True)
            last_report = elapsed
        time.sleep(3)
    state["status"] = "polling_timeout_not_cancelled"
    save_json(state_path, state)
    print("Polling timed out. Remote job was NOT cancelled. Resume with --resume.", flush=True)
    raise SystemExit(3)


if __name__ == "__main__":
    main()

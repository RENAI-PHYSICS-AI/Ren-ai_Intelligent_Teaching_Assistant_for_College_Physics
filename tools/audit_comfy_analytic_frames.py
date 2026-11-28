"""Measure existing decoded video frames; creates no images or illustrations."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

root = Path("tmp/physics_comfy_20261018")
frames = sorted((root / "analytic_hd_qa").glob("frame_*.png"))
parameters = json.loads((root / "analytic_hd_graph/analytic_spring_parameters.json").read_text(encoding="utf-8"))["final"]
assert len(frames) == parameters["frame_count"] == 144
records = []
errors = []
for index, path in enumerate(frames):
    pixels = np.asarray(Image.open(path).convert("RGB"))
    assert pixels.shape == (720, 1280, 3)
    # Track high-contrast vertical outlines, not the dark body fill: H.264
    # quantization can move low-contrast fill across a fixed color threshold.
    region_edges = pixels[290:325, 200:1100].astype(int)
    cyan_edges = (region_edges[:, :, 0] < 100) & (region_edges[:, :, 1] > 135) & (region_edges[:, :, 2] > 150)
    xs = np.where(cyan_edges)[1] + 200
    assert len(xs) >= 75, (index, "block outlines not detected")
    assert xs[-1] - xs[0] < 118, (index, "unexpected block width or multiple objects")
    center = (int(xs[0]) + int(xs[-1])) / 2
    expected = parameters["frames"][index]["crop_x_raster_px"] + 58.56
    error = center - expected
    errors.append(abs(error))
    region = pixels[280:340, int(center)-62:int(center)+63].astype(int)
    cyan = (region[:, :, 0] < 100) & (region[:, :, 1] > 135) & (region[:, :, 2] > 150)
    ys = np.where(cyan)[0] + 280
    assert len(ys) > 0
    bottom = int(ys.max())
    assert 335 <= bottom <= 338, (index, "vertical block drift")
    records.append({"frame": index, "body_center_px": center,
                    "expected_body_center_px": expected, "error_px": round(error, 3),
                    "visible_block_bottom_px": bottom})
assert max(errors) <= 2.0, max(errors)
report = {
    "status": "passed", "decoded_frames": len(frames), "dimensions": [1280, 720],
    "model_fps": 24, "model_duration_s": 6, "model_period_s": 2,
    "max_encoded_body_center_error_px": round(max(errors), 3),
    "bottom_row_range_px": [min(r["visible_block_bottom_px"] for r in records), max(r["visible_block_bottom_px"] for r in records)],
    "scope": "All decoded frames checked for body-outline horizontal position, outline span and vertical drift. This is a model animation, not an experiment. Visual review is recorded separately.",
    "frames": records,
}
dest = root / "analytic_hd_frame_audit.json"
dest.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({key: value for key, value in report.items() if key != "frames"}, ensure_ascii=False))

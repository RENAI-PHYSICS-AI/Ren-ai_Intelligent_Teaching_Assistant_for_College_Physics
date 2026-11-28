"""Offline-only narration QA with privately installed faster-whisper.

Only --download-model permits public GET requests, before any audio is opened.
The verification path blocks socket operations and never uploads audio or text.
ASR differences are review candidates, never proof of TTS omissions or repetitions.
"""
from __future__ import annotations

import argparse
import ctypes
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import unicodedata
import urllib.request
import wave

BASE = Path("tmp/physics_local_asr_20261023").resolve()
MODEL_REPO = "Systran/faster-whisper-base"
DEFAULT_WORK = Path("tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson01")
DOCS = [
    "https://github.com/SYSTRAN/faster-whisper#installation",
    "https://github.com/SYSTRAN/faster-whisper#usage",
    "https://huggingface.co/Systran/faster-whisper-base",
]


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for data in iter(lambda: f.read(1024 * 1024), b""):
            h.update(data)
    return h.hexdigest()


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def download_model() -> None:
    """GET only public model data. No inference, scripts or pickle loading."""
    api_url = f"https://huggingface.co/api/models/{MODEL_REPO}?blobs=true"
    with urllib.request.urlopen(api_url, timeout=25) as r:
        meta = json.load(r)
    if meta.get("id", "").casefold() != MODEL_REPO.casefold():
        raise RuntimeError("Unexpected model repository")
    commit = meta["sha"]
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise RuntimeError("Expected an immutable commit")
    dest = BASE / "models" / "faster-whisper-base"
    files = []
    allowed = {"config.json", "model.bin", "tokenizer.json", "vocabulary.txt", "README.md"}
    for f in meta["siblings"]:
        name = f["rfilename"]
        if name not in allowed:
            continue
        target = dest / name
        expected_sha = f.get("lfs", {}).get("sha256")
        expected_size = f["size"]
        target.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://huggingface.co/{MODEL_REPO}/resolve/{commit}/{name}"
        if not target.exists():
            partial = target.with_name(target.name + ".partial")
            # HF may redirect its public large-file download to its own CDN.
            # The request has no upload body, local filename, narration or voice.
            with urllib.request.urlopen(url, timeout=35) as r, partial.open("wb") as out:
                while data := r.read(1024 * 1024):
                    out.write(data)
            if partial.stat().st_size != expected_size:
                raise RuntimeError(f"Size mismatch for {name}")
            partial.replace(target)
        actual = digest(target)
        if target.stat().st_size != expected_size:
            raise RuntimeError(f"Existing model file size mismatch for {name}")
        if expected_sha:
            verified = actual == expected_sha
            method = "HF LFS SHA-256"
            expected = expected_sha
        else:
            data = target.read_bytes()
            actual_git = hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()
            verified = actual_git == f["blobId"]
            method = "HF Git blob SHA-1 plus locally recorded SHA-256"
            expected = f["blobId"]
        if not verified:
            raise RuntimeError(f"Remote model digest mismatch for {name}")
        files.append({"name": name, "bytes": expected_size, "sha256": actual,
                      "source": url, "remote_digest": expected,
                      "verification": method, "verified": True})
        print(json.dumps({"downloaded": name, "bytes": expected_size, "verified": True}), flush=True)
    if {x["name"] for x in files} != allowed:
        raise RuntimeError("Required model files missing")
    write_json(BASE / "model_manifest.json", {
        "repository": MODEL_REPO, "revision": commit, "files": files,
        "source_api": api_url, "official_docs": DOCS,
        "download_only": True, "audio_opened": False, "audio_uploaded": False,
        "public_requests_method": "GET, no body", "downloaded_at_unix": time.time(),
    })


def simplified(text: str) -> str:
    # Windows NLS is local and already installed. Avoid cloud conversion and
    # avoid penalizing Whisper's traditional-Chinese output as spoken mistakes.
    if sys.platform == "win32" and text:
        fn = ctypes.WinDLL("kernel32", use_last_error=True).LCMapStringEx
        fn.argtypes = [ctypes.c_wchar_p, ctypes.c_uint, ctypes.c_wchar_p, ctypes.c_int,
                       ctypes.c_wchar_p, ctypes.c_int, ctypes.c_void_p, ctypes.c_void_p,
                       ctypes.c_longlong]
        fn.restype = ctypes.c_int
        result = ctypes.create_unicode_buffer(max(16, len(text) * 3 + 1))
        n = fn("zh-CN", 0x02000000, text, len(text), result, len(result), None, None, 0)
        if n:
            return result[:n]
    return text


def integer_zh(value: str) -> str:
    n = int(value)
    digits = "零一二三四五六七八九"
    if n < 10:
        return digits[n]
    if n < 100:
        a = ("" if n < 20 else digits[n // 10]) + "十"
        return a + (digits[n % 10] if n % 10 else "")
    if n < 10000:
        unit = 1000 if n >= 1000 else 100
        name = "千" if unit == 1000 else "百"
        remainder = n % unit
        return digits[n // unit] + name + (
            "" if remainder == 0 else ("零" if remainder < unit // 10 else "") + integer_zh(str(remainder)))
    return "".join(digits[int(d)] for d in value)


def normalize(text: str) -> str:
    text = simplified(unicodedata.normalize("NFKC", text)).casefold()
    digits = "零一二三四五六七八九"
    text = re.sub(r"\d+\.\d+", lambda m: integer_zh(m[0].split(".")[0]) + "点" +
                  "".join(digits[int(x)] for x in m[0].split(".")[1]), text)
    text = re.sub(r"\d+", lambda m: integer_zh(m[0]), text)
    # Keep homophones and distinct physics terms distinct. We do not normalize
    # away potential meaningful errors such as 位置/位移, 负号/正号 or units.
    return "".join(x for x in text if x.isalnum())


def edit_distance(reference: str, hypothesis: str) -> dict:
    a, b = reference, hypothesis
    matrix = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) + 1):
        matrix[i][0] = i
    for j in range(len(b) + 1):
        matrix[0][j] = j
    for i, x in enumerate(a, 1):
        for j, y in enumerate(b, 1):
            matrix[i][j] = min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1,
                               matrix[i - 1][j - 1] + (x != y))
    i, j, deletion, insertion, substitution = len(a), len(b), 0, 0, 0
    while i or j:
        if i and j and matrix[i][j] == matrix[i - 1][j - 1] + (a[i - 1] != b[j - 1]):
            substitution += a[i - 1] != b[j - 1]
            i, j = i - 1, j - 1
        elif i and matrix[i][j] == matrix[i - 1][j] + 1:
            deletion, i = deletion + 1, i - 1
        else:
            insertion, j = insertion + 1, j - 1
    return {"distance": matrix[-1][-1], "reference_characters": len(a),
            "hypothesis_characters": len(b), "cer": matrix[-1][-1] / max(1, len(a)),
            "substitutions": int(substitution), "deletions": deletion, "insertions": insertion}


def align_last_sentence(reference_text: str, hypothesis: str) -> dict:
    sentence = re.split(r"[。！？!?]", reference_text.strip().rstrip("。！？!?"))[-1]
    tail = normalize(sentence)
    b = normalize(hypothesis)
    # Semi-global edit distance: preceding transcript is free; the complete
    # expected last sentence must align. No supplied expected-text ASR prompt.
    matrix = [[0] * (len(b) + 1) for _ in range(len(tail) + 1)]
    for i in range(1, len(tail) + 1):
        matrix[i][0] = i
        for j in range(1, len(b) + 1):
            matrix[i][j] = min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1,
                               matrix[i - 1][j - 1] + (tail[i - 1] != b[j - 1]))
    end = min(range(len(b) + 1), key=lambda j: (matrix[-1][j], -j))
    i, j = len(tail), end
    while i:
        if i and j and matrix[i][j] == matrix[i - 1][j - 1] + (tail[i - 1] != b[j - 1]):
            i, j = i - 1, j - 1
        elif matrix[i][j] == matrix[i - 1][j] + 1:
            i -= 1
        elif j:
            j -= 1
        else:
            i -= 1
    return {"expected_last_sentence": sentence, "normalized_expected": tail,
            "normalized_asr_match": b[j:end], "asr_start_character": j,
            "asr_end_character": end, "trailing_asr_characters": len(b) - end,
            "distance": matrix[-1][end], "cer": matrix[-1][end] / max(1, len(tail)),
            "near_transcript_end": len(b) - end <= max(4, len(tail) // 5),
            "alignment_is_not_proof_of_correct_pronunciation": True}


def self_test() -> None:
    assert normalize("這是物體的運動。") == normalize("这是物体的运动")
    assert normalize("共32课时") == normalize("共三十二课时")
    assert normalize("0.50米") == normalize("零点五零米")
    assert edit_distance("甲乙丙", "甲丙")["deletions"] == 1
    assert edit_distance("甲乙", "甲甲乙")["insertions"] == 1
    assert align_last_sentence("前句。末句完整。", "前句末句完整")["cer"] == 0
    assert align_last_sentence("前句。末句完整。", "前句")["cer"] > 0.3
    print(json.dumps({"self_test": "passed", "tests": 7}), flush=True)


def run(args: argparse.Namespace) -> None:
    deps = BASE / "deps"
    sys.path.insert(0, str(deps))
    os.environ.update({"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1",
                       "HF_HUB_DISABLE_TELEMETRY": "1", "DO_NOT_TRACK": "1",
                       "HF_HOME": str(BASE / "cache")})
    blocked = []

    def audit(event: str, values: tuple) -> None:
        if event in {"socket.connect", "socket.getaddrinfo", "socket.bind"}:
            blocked.append({"event": event, "target": str(values)[:200]})
            raise RuntimeError("Network is forbidden during local ASR")

    sys.addaudithook(audit)
    from faster_whisper import WhisperModel
    import numpy as np

    manifest_path = BASE / "model_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    model_path = BASE / "models" / "faster-whisper-base"
    for f in manifest["files"]:
        if digest(model_path / f["name"]) != f["sha256"]:
            raise RuntimeError("Model file changed")
    install_path = BASE / "install_report.json"
    install = json.loads(install_path.read_text(encoding="utf-8"))
    package_provenance = [{"name": i["metadata"]["name"], "version": i["metadata"]["version"],
                           "download": i["download_info"]} for i in install["install"]]
    work = args.work.resolve()
    spec_path = work / "script.json"
    spec_sha = digest(spec_path)
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    state_path = work / "voice_state.json"
    voice_state = json.loads(state_path.read_text(encoding="utf-8")) if state_path.exists() else {}
    completed_ids = [x["id"] for x in spec["segments"]
                     if voice_state.get("segments", {}).get(x["id"], {}).get("status") == "completed"
                     and (work / "audio" / (x["id"] + ".wav")).exists()]
    if args.all_completed and args.ids:
        raise RuntimeError("Use --all-completed or --ids, not both")
    ids = completed_ids if args.all_completed else (args.ids or completed_ids[:2])
    if not ids:
        raise RuntimeError("No completed WAV segments selected")
    specs = {s["id"]: s for s in spec["segments"]}
    out_dir = args.output.resolve() if args.output else work / "local_asr"
    if not out_dir.is_relative_to(work) and not out_dir.is_relative_to(BASE):
        raise RuntimeError("ASR output must remain in the private work or ASR directories")
    ffmpeg = Path("tmp/physics_full_video_encoder_20261023/bin/ffmpeg-9.0.2-essentials_build/bin/ffmpeg.exe").resolve()
    if not ffmpeg.is_file():
        raise RuntimeError("Expected previously verified private FFmpeg")
    decoder_provenance = {"executable": str(ffmpeg), "sha256": digest(ffmpeg),
                          "source_record": str(ffmpeg.parent.parent.parent / "dependency_source.json"),
                          "method": "Read-only file/pipe decode to 16 kHz mono float32; no source audio rewrite",
                          "reason": "PyAV 19 removed metadata_errors accepted by faster-whisper 1.2.1; ndarray input bypasses that API mismatch"}
    model = WhisperModel(str(model_path), device="cpu", compute_type="int8",
                         cpu_threads=args.threads, num_workers=1, local_files_only=True)
    if "zh" not in model.supported_languages or not model.model.is_multilingual:
        raise RuntimeError("The local model is not Chinese-capable")
    results = []
    cached_count = 0
    inference_settings = {"language": "zh", "task": "transcribe", "beam_size": 5,
                          "temperature": 0.0, "vad_filter": False,
                          "condition_on_previous_text": False, "word_timestamps": True,
                          "initial_prompt": None, "device": "cpu", "compute_type": "int8",
                          "normalizer_version": 1, "faster_whisper_version": "1.2.1"}
    for segment_id in ids:
        if not re.fullmatch(r"[A-Za-z0-9_-]+", segment_id) or segment_id not in specs:
            raise RuntimeError("Invalid segment ID")
        audio_path = work / "audio" / f"{segment_id}.wav"
        audio_sha = digest(audio_path)
        expected = specs[segment_id]["spokenText"]
        state_segment = voice_state.get("segments", {}).get(segment_id, {})
        if state_segment.get("status") != "completed" or state_segment.get("sha256") != audio_sha:
            raise RuntimeError("WAV is not a verified complete voice-state entry: " + segment_id)
        key_data = {"audio_sha256": audio_sha, "expected_sha256": hashlib.sha256(expected.encode()).hexdigest(),
                    "model_revision": manifest["revision"], "model_manifest_sha256": digest(manifest_path),
                    "decoder_sha256": decoder_provenance["sha256"], "inference_settings": inference_settings}
        cache_key = hashlib.sha256(json.dumps(key_data, sort_keys=True).encode()).hexdigest()
        cached = None
        for candidate in [out_dir / f"{segment_id}.json",
                          BASE / "results" / f"lesson{spec['lessonNo']:02d}" / f"{segment_id}.json"]:
            if not candidate.exists():
                continue
            old = json.loads(candidate.read_text(encoding="utf-8"))
            exact = old.get("cache_key") == cache_key
            # The first two screening samples predate cache metadata; same local
            # model/settings were used and immutable audio/text are revalidated.
            legacy = ("cache_key" not in old and old.get("audio_sha256") == audio_sha
                      and old.get("expected_text") == expected and old.get("model") == MODEL_REPO
                      and old.get("language_forced") == "zh" and old.get("compute_type") == "int8"
                      and old.get("network_blocked_during_inference") is True)
            if exact or legacy:
                cached = old
                cached.update({"cache_key": cache_key, "cache_metadata": key_data,
                               "cache_reused": True, "cache_source": str(candidate)})
                break
        if cached is not None:
            write_json(out_dir / f"{segment_id}.json", cached)
            results.append(cached)
            cached_count += 1
            print(json.dumps({"id": segment_id, "cache_reused": True,
                              "cer": cached["cer"]["cer"], "tail_cer": cached["last_sentence"]["cer"],
                              "status": cached["status"]}), flush=True)
            continue
        with wave.open(str(audio_path), "rb") as w:
            duration = w.getnframes() / w.getframerate()
        start = time.perf_counter()
        # Prompt-free ASR is independent of the expected narration. Avoid VAD
        # trimming a quiet terminal phrase; do not use target text as a prompt.
        decoded = subprocess.run([str(ffmpeg), "-hide_banner", "-loglevel", "error", "-nostdin",
                                  "-protocol_whitelist", "file,pipe", "-i", str(audio_path),
                                  "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "16000",
                                  "-f", "f32le", "pipe:1"], stdout=subprocess.PIPE,
                                 stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, timeout=30, check=True)
        audio = np.frombuffer(decoded.stdout, dtype="<f4").copy()
        if abs(len(audio) / 16000 - duration) > 0.01:
            raise RuntimeError("ASR decode changed duration")
        iterable, info = model.transcribe(audio, language="zh", task="transcribe",
                                         beam_size=5, temperature=0.0, vad_filter=False,
                                         condition_on_previous_text=False, word_timestamps=True,
                                         initial_prompt=None)
        chunks = list(iterable)
        transcript = "".join(s.text for s in chunks).strip()
        details = []
        for s in chunks:
            details.append({"start": s.start, "end": s.end, "text": s.text,
                            "average_log_probability": s.avg_logprob,
                            "uncalibrated_exp_average_log_probability": math.exp(s.avg_logprob),
                            "no_speech_probability": s.no_speech_prob,
                            "compression_ratio": s.compression_ratio,
                            "words": [{"start": w.start, "end": w.end, "text": w.word,
                                       "uncalibrated_probability": w.probability} for w in (s.words or [])]})
        nr, nh = normalize(expected), normalize(transcript)
        cer = edit_distance(nr, nh)
        ending = align_last_sentence(expected, transcript)
        warnings = []
        if cer["cer"] > 0.30:
            warnings.append("ASR overall difference is high; manual or stronger-model review required, not an automatic TTS failure")
        if ending["cer"] > 0.35 or not ending["near_transcript_end"]:
            warnings.append("Last-sentence alignment is weak; possible ASR error or spoken omission, requires review")
        if len(nh) > len(nr) * 1.35 + 10:
            warnings.append("ASR has excess characters; review possible spoken repetition versus ASR hallucination")
        if digest(audio_path) != audio_sha or digest(spec_path) != spec_sha:
            raise RuntimeError("Source audio or frozen script changed")
        result = {"segment_id": segment_id, "page": specs[segment_id]["page"],
                  "audio_path": str(audio_path), "audio_sha256": audio_sha,
                  "duration_seconds": duration, "expected_text": expected,
                  "transcript": transcript, "normalized_expected": nr, "normalized_transcript": nh,
                  "cer": cer, "last_sentence": ending, "asr_segments": details,
                  "elapsed_seconds": time.perf_counter() - start,
                  "model": MODEL_REPO, "device": "cpu", "compute_type": "int8",
                  "language_forced": "zh", "language_detection_confidence_not_measured": True,
                  "confidence_probabilities_are_uncalibrated": True,
                  "status": "review_required" if warnings else "no_obvious_asr_discrepancy",
                  "warnings": warnings, "tts_defect_confirmed": False,
                  "audio_uploaded": False, "network_blocked_during_inference": True}
        result.update({"cache_key": cache_key, "cache_metadata": key_data, "cache_reused": False})
        write_json(out_dir / f"{segment_id}.json", result)
        results.append(result)
        print(json.dumps({"id": segment_id, "cer": cer["cer"], "tail_cer": ending["cer"],
                          "duration": duration, "elapsed": result["elapsed_seconds"],
                          "status": result["status"], "transcript": transcript}, ensure_ascii=False), flush=True)
    if digest(spec_path) != spec_sha or any(digest(Path(r["audio_path"])) != r["audio_sha256"] for r in results):
        raise RuntimeError("Frozen input changed before ASR report completion")
    candidates = []
    for r in results:
        reasons = []
        n = r["cer"]["reference_characters"]
        if r["cer"]["deletions"] > max(10, n * 0.20):
            reasons.append("possible_spoken_omission_or_ASR_deletion")
        if r["cer"]["insertions"] > max(10, n * 0.25):
            reasons.append("possible_spoken_repetition_or_ASR_insertion")
        if r["last_sentence"]["cer"] > 0.35 or not r["last_sentence"]["near_transcript_end"]:
            reasons.append("weak_last_sentence_alignment")
        if r["cer"]["cer"] > 0.30:
            reasons.append("high_overall_ASR_difference")
        if reasons:
            candidates.append({"segment_id": r["segment_id"], "page": r["page"],
                               "reasons": reasons, "cer": r["cer"], "last_sentence": r["last_sentence"],
                               "expected_text": r["expected_text"], "transcript": r["transcript"],
                               "audio_path": r["audio_path"], "tts_defect_confirmed": False,
                               "manual_review_required": True})
    write_json(out_dir / "review_candidates.json", {
        "lesson": spec["lessonNo"], "candidate_count": len(candidates), "candidates": candidates,
        "policy": "Warnings only. Base ASR can confuse physics terms/homophones. No automatic TTS defect verdict, deletion or regeneration.",
        "any_confirmed_tts_defect": False})
    report = {"schema_version": 2, "lesson": spec["lessonNo"], "spec_sha256": spec_sha,
              "spec_path": str(spec_path), "official_docs": DOCS,
              "model_revision": manifest["revision"], "model_manifest_sha256": digest(manifest_path),
              "supports_chinese_verified": "zh" in model.supported_languages,
              "is_multilingual": model.model.is_multilingual,
              "dependencies_installed_privately": str(deps), "package_provenance": package_provenance,
              "audio_decoder": decoder_provenance,
              "install_report_sha256": digest(install_path), "audio_uploaded": False,
              "inference_network_policy": "All Python socket connect, DNS and bind denied by audit hook",
              "blocked_network_attempts": blocked, "remote_tts_calls": 0,
              "normalization": "NFKC, Windows local NLS traditional-to-simplified, Arabic numerals to spoken Chinese, remove punctuation and spaces; preserve distinct terms and homophones",
              "limitations": ["Base ASR is a screening model and can misrecognize physics terms or mathematical wording.",
                              "Recognition confidence values are uncalibrated, not a probability that narration is correct.",
                              "CER may reflect ASR errors; high CER or tail mismatch does not authorize deleting or resynthesizing audio.",
                              "No perceptual listening or stronger-model arbitration is implied by this report."],
              "tested_segments": len(results), "completed_wav_segments": len(completed_ids),
              "expected_frozen_spec_segments": len(spec["segments"]), "cache_reused_segments": cached_count,
              "complete_for_frozen_spec": [r["segment_id"] for r in results] == [s["id"] for s in spec["segments"]],
              "missing_segment_ids": [s["id"] for s in spec["segments"] if s["id"] not in {r["segment_id"] for r in results}],
              "candidate_count": len(candidates), "review_candidates_file": str(out_dir / "review_candidates.json"),
              "gate_policy": "Require completed coverage and immutable input checks; ASR differences are review warnings, not hard rejection of textbook terminology or homophones",
              "segment_results": [str(out_dir / f"{x['segment_id']}.json") for x in results],
              "overall_character_weighted_cer": sum(x["cer"]["distance"] for x in results) / max(1, sum(x["cer"]["reference_characters"] for x in results)),
              "any_confirmed_tts_defect": False, "source_audio_and_frozen_spec_unchanged": True}
    write_json(out_dir / "local_asr_report.json", report)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--download-model", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--work", type=Path, default=DEFAULT_WORK)
    ap.add_argument("--ids", nargs="*")
    ap.add_argument("--all-completed", action="store_true", help="Process every WAV marked completed in voice_state.json, in frozen script order")
    ap.add_argument("--output", type=Path, help="Private output directory; defaults to work/local_asr")
    ap.add_argument("--threads", type=int, default=4)
    args = ap.parse_args()
    if args.download_model:
        download_model()
    elif args.self_test:
        self_test()
    else:
        run(args)


if __name__ == "__main__":
    main()

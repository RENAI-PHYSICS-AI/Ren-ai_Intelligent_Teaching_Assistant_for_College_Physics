"""Offline context-window ASR diagnostic, never an approval or a voice retry.

Preserves all existing full-segment results. Explicit windows are selected by a
human after reading their timestamps. Both previously fixed cached models use
the same prompt-free settings; the diagnostic does not know the expected words
until after recognition, and never manufactures a publication review.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import uuid

SELF = Path(__file__).resolve()
helper_spec = importlib.util.spec_from_file_location(
    'frozen_course_small_asr_helpers', SELF.with_name('verify_physics_course_small_asr.py'))
helpers = importlib.util.module_from_spec(helper_spec)
helper_spec.loader.exec_module(helpers)


def parse_windows(values):
    result = []
    for value in values:
        match = re.fullmatch(r'([A-Za-z0-9_-]+):(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)', value)
        helpers.require(match is not None, 'Expected segment_id:start_seconds:end_seconds')
        sid, start, end = match.groups()
        start, end = float(start), float(end)
        helpers.require(math.isfinite(start) and math.isfinite(end)
                        and 0 <= start < end <= 40.7 and 1 <= end - start <= 25,
                        'Window must be 1..25 seconds inside the immutable WAV')
        result.append((sid, start, end))
    helpers.require(result and len({sid for sid, _, _ in result}) == len(result),
                    'Explicit distinct segment IDs required; no repeated windows')
    return result


def run(args):
    windows = parse_windows(args.windows)
    ids = [sid for sid, _, _ in windows]
    helpers.validate_selection(args.course, args.lesson, ids, False)
    blocked = helpers.install_offline_guard()
    binding = helpers.load_binding(args.root, args.course, args.lesson)
    source, _, base_report, _, protected, audit = helpers.audit_inputs(binding, ids)
    helpers.verify_base_provenance(base_report)
    model_records = helpers.verify_model()
    out = helpers.output_directory(binding) / 'window_diagnostics'
    helpers.require(not out.is_symlink(), 'No symlink diagnostic target')
    protected += [SELF, SELF.with_name('verify_physics_course_small_asr.py')]
    protected += [helpers.BASE / 'models' / model / name
                  for model in ('faster-whisper-base', 'faster-whisper-small')
                  for name in helpers.FILES]
    before = helpers.snapshot(protected)
    out.mkdir(parents=True, exist_ok=True)
    helpers.require(out.resolve() == out and out.is_dir(), 'Diagnostic path escaped production root')
    for sid in ids:
        helpers.require(not (out / (sid + '.started.json')).exists()
                        and not (out / (sid + '.json')).exists(),
                        'Already started/completed window diagnostic; do not repeat: ' + sid)
    token = uuid.uuid4().hex
    # Mark all selected windows before inference. Interrupted diagnostics remain
    # explicit, rather than being silently rerun with tuned context/parameters.
    for sid, start, end in windows:
        helpers.write_exclusive(out / (sid + '.started.json'), {
            'pid': os.getpid(), 'token': token, 'productionPlanSha256': binding['productionPlanSha256'],
            'rawSpecSha256': binding['rawSpecSha256'], 'courseId': args.course,
            'lessonNo': args.lesson, 'segmentId': sid, 'start': start, 'end': end,
            'policy': 'One explicit context-window diagnostic; no approval or automatic rerun.'})
    sys.path.insert(0, str(helpers.BASE / 'deps'))
    import numpy as np
    from faster_whisper import WhisperModel
    models = {name: WhisperModel(str(helpers.BASE / 'models' / ('faster-whisper-' + name)),
                               device='cpu', compute_type='int8', cpu_threads=2,
                               num_workers=1, local_files_only=True)
              for name in ('base', 'small')}
    specs = {seg['id']: seg for seg in source['segments']}
    rows = {row['id']: row for row in audit['segments']}
    for sid, start, end in windows:
        helpers.require(end <= rows[sid]['duration_seconds'], 'Window crosses WAV end')
        helpers.require(helpers.snapshot(protected) == before, 'Protected input drift before diagnostic')
        audio = Path(binding['workDirectory']) / 'audio' / (sid + '.wav')
        decoded = subprocess.run([
            str(helpers.FFMPEG), '-hide_banner', '-loglevel', 'error', '-nostdin',
            '-protocol_whitelist', 'file,pipe', '-i', str(audio), '-map', '0:a:0',
            '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'],
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            check=True, timeout=30)
        full_pcm = np.frombuffer(decoded.stdout, dtype='<f4')
        helpers.require(abs(len(full_pcm) / 16000 - rows[sid]['duration_seconds']) <= .01,
                        'Decoded source duration differs')
        pcm = full_pcm[round(start * 16000):round(end * 16000)].copy()
        outputs = {}
        for model_name, model in models.items():
            began = time.perf_counter()
            chunks, info = model.transcribe(pcm, language='zh', task='transcribe', beam_size=5,
                                           temperature=0.0, condition_on_previous_text=False,
                                           vad_filter=False, word_timestamps=True, initial_prompt=None)
            chunks = list(chunks)
            outputs[model_name] = {
                'transcript': ''.join(chunk.text for chunk in chunks).strip(),
                'elapsedSeconds': time.perf_counter() - began,
                'chunks': [{'text': chunk.text, 'windowStart': chunk.start, 'windowEnd': chunk.end,
                            'originalStart': start + chunk.start, 'originalEnd': start + chunk.end}
                           for chunk in chunks]}
        helpers.require(helpers.snapshot(protected) == before and not blocked,
                        'Protected input/offline invariant failed')
        result = {
            'schemaVersion': 1, 'productionId': binding['productionId'],
            'productionPlanSha256': binding['productionPlanSha256'],
            'rawSpecSha256': binding['rawSpecSha256'], 'courseId': args.course,
            'lessonNo': args.lesson, 'segmentId': sid, 'audioPath': str(audio),
            'audioSha256': rows[sid]['audio_sha256'], 'originalDuration': rows[sid]['duration_seconds'],
            'start': start, 'end': end, 'outputs': outputs,
            # Comparison context is attached only after prompt-free recognition.
            'fullExpectedTextForSubsequentHumanComparison': specs[sid]['spokenText'],
            'settings': {**helpers.SETTINGS, 'cpu_threads': 2},
            'baseRevision': helpers.BASE_REVISION, 'smallRevision': helpers.REVISION,
            'verifiedSmallModelFiles': model_records, 'protectedInputsUnchanged': True,
            'blockedNetworkAttempts': blocked, 'remoteTtsCalls': 0, 'publicFileWrites': 0,
            'pronunciationVerified': False, 'approvalCreated': False,
            'limitation': 'Context-window ASR diagnostic only, not perceptual listening or automatic acceptance.'}
        file = out / (sid + '.json')
        helpers.write_exclusive(file, result)
        print(json.dumps({'file': str(file), 'segmentId': sid, 'start': start, 'end': end,
                          'outputs': outputs}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--course', choices=tuple(helpers.COURSES), required=True)
    parser.add_argument('--lesson', type=int, required=True)
    parser.add_argument('--windows', nargs='+', required=True)
    run(parser.parse_args())

"""Prompt-free, offline cached-small ASR arbitration for frozen Physics 2/A/B.

Explicit production/course/lesson identity is mandatory. This tool has no model
download, TTS, upload, publication, custom work directory, or custom output flag.
Existing result/started IDs are never inferred again; partial recovery must name
only genuinely unstarted IDs after a human has inspected the previous run.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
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
import wave

WORKSPACE = Path(__file__).resolve().parent.parent
BASE = (WORKSPACE / 'tmp/physics_local_asr_20261023').resolve()
MODEL = BASE / 'models/faster-whisper-small'
REVISION = '536b0662742c02347bc0e980a01041f333bce120'
REPO = 'Systran/faster-whisper-small'
BASE_REVISION = 'ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66'
FILES = {
    'README.md': (1998, '16511f6106ead2fbc3a1480957a217c2661a5a98', None),
    'config.json': (2370, 'e5047537059bd8f182d9ca64c470201585015187', None),
    'model.bin': (483546902, '504a7fe023f19460564a623887a9f77ea53ac708', '3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671'),
    'tokenizer.json': (2203239, '7818adb6de9fa3064d3ff81226fdd675be1f6344', None),
    'vocabulary.txt': (459861, 'c9074644d9d1205686f16d411564729461324b75', None),
}
COURSES = {'dawu2': ('大学物理2', 16), 'dawua': ('大学物理A', 20), 'dawub': ('大学物理B', 20)}
CORE_NAMES = {'lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf'}
NODE = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
FFMPEG = (WORKSPACE / 'tmp/physics_full_video_encoder_20261023/bin/ffmpeg-9.0.2-essentials_build/bin/ffmpeg.exe').resolve()
SETTINGS = {'language': 'zh', 'task': 'transcribe', 'beam_size': 5, 'temperature': 0.0,
            'condition_on_previous_text': False, 'vad_filter': False,
            'word_timestamps': True, 'initial_prompt': None, 'hotwords': None,
            'device': 'cpu', 'compute_type': 'int8', 'cpu_threads': 4, 'num_workers': 1}

# This imports only read-only validators, never a worker or the spec writer.
NODE_GATE = r"""
import path from 'node:path';
import {loadProductionPlan,lessonNarrationReadiness,verifyCompleteVoice,
 verifyAsrReport,requireCondition,assertPlanUnchanged,hashFile} from './tools/full_physics_production_plan.mjs';
const [root,courseId,number]=process.argv.slice(1),lessonNo=Number(number);
const c=await loadProductionPlan(root);
const rows=c.plan.lessons.filter(x=>x.courseId===courseId&&x.lessonNo===lessonNo);
requireCondition(rows.length===1,'exact unique selected lesson required');
const l=rows[0],ready=await lessonNarrationReadiness(c,l);
requireCondition(ready.ready,'selected lesson has no frozen reviewed spec');
requireCondition(ready.review.productionPlanSha256===c.planSha256,'narration review belongs to another frozen plan');
const voice=await verifyCompleteVoice(c,l,ready.spec);
requireCondition(voice.ready,'complete frozen voice required before independent ASR');
const asr=await verifyAsrReport(c,l,ready.spec);
await assertPlanUnchanged(c);
console.log(JSON.stringify({schemaVersion:1,productionId:c.plan.productionId,
 root:c.root,rootReal:c.rootReal,productionPlanSha256:c.planSha256,
 inventorySha256:c.plan.inventory.sha256,approvedProfileSha256:c.plan.voiceProfile.sha256,
 courseId,course:l.course,lessonNo,title:l.title,scopePages:l.scopePages,
 workDirectory:l.workDirectory,sourceHashes:l.sourceHashes,
 sourceReviewFile:l.reviewedNarrationFile,sourceReviewSha256:ready.sourceReviewSha256,
 rawSpecSha256:ready.specSha256,canonicalSpecSha256:voice.voice.specSha,
 narrationReviewSha256:await hashFile(path.join(l.workDirectory,'narration_review.json')),
 voiceStateSha256:await hashFile(path.join(l.workDirectory,'voice_state.json')),
 asrAudit:asr}));
"""


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def sha(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def private_file(root, given, expected):
    given, expected = Path(given), Path(expected)
    require(given.is_absolute() and given.resolve() == expected.resolve(), 'Foreign private input: ' + str(given))
    require(given.is_file() and not given.is_symlink() and given.resolve().is_relative_to(root), 'Private input escaped root')
    return given


def write_exclusive(path, value, allow_identical=False):
    """Never replace a prior result, even after an interrupted/unknown run."""
    path = Path(path)
    data = (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    if path.exists():
        require(allow_identical and path.read_bytes() == data, 'Existing independent record differs: ' + str(path))
        return
    with path.open('xb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())


def validate_selection(course, lesson, ids, coverage_only):
    require(course in COURSES and isinstance(lesson, int) and 1 <= lesson <= COURSES[course][1], 'Invalid course/lesson')
    if coverage_only:
        require(ids is None, '--coverage-only and --ids are mutually exclusive')
        return []
    require(isinstance(ids, list) and bool(ids), 'Explicit nonempty --ids required for recognition')
    require(len(ids) == len(set(ids)), 'Duplicate requested segment IDs')
    require(all(isinstance(s, str) and re.fullmatch(r'[A-Za-z0-9_-]+', s) for s in ids), 'Unsafe segment ID')
    return ids


def load_binding(root, course, lesson):
    require(NODE.is_file(), 'Previously bundled Node runtime required')
    # abspath intentionally keeps the workspace tmp junction spelling used by
    # the frozen plan; Path.resolve() here would break exact lexical binding.
    lexical_root = os.path.abspath(root)
    done = subprocess.run([str(NODE), '--input-type=module', '-e', NODE_GATE,
                           lexical_root, course, str(lesson)], cwd=WORKSPACE,
                          stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, text=True, encoding='utf-8',
                          check=False, timeout=180)
    require(done.returncode == 0, 'Frozen production/complete-ASR gate failed: ' + done.stderr[-5000:])
    binding = json.loads(done.stdout)
    require(binding['courseId'] == course and binding['course'] == COURSES[course][0]
            and binding['lessonNo'] == lesson, 'Node gate returned foreign identity')
    return binding


def audit_inputs(binding, ids):
    """Recheck every completed WAV and base result, not just selected IDs."""
    root = Path(binding['rootReal']).resolve()
    work = Path(binding['workDirectory'])
    require(work.resolve() == root / binding['courseId'] / f"lesson{binding['lessonNo']:02d}", 'Work escaped exact frozen lesson')
    script = private_file(root, work / 'script.json', work / 'script.json')
    require(sha(script) == binding['rawSpecSha256'], 'Frozen raw spec drift')
    source, voice = read_json(script), read_json(work / 'voice_state.json')
    require(source['course'] == binding['course'] and source['courseId'] == binding['courseId']
            and source['lessonNo'] == binding['lessonNo'] and source['scopePages'] == binding['scopePages'], 'Script identity differs')
    expected_ids = [s['id'] for s in source['segments']]
    require(len(set(expected_ids)) == len(expected_ids), 'Duplicate IDs in frozen spec')
    require(set(ids).issubset(expected_ids), 'Requested ID is not in exact frozen spec')
    require(voice.get('status') == 'audio_complete' and voice.get('specSha') == binding['canonicalSpecSha256'], 'Voice checkpoint incomplete/unbound')
    require(sha(work / 'voice_state.json') == binding['voiceStateSha256'], 'Voice state changed after gate')
    require(sha(work / 'narration_review.json') == binding['narrationReviewSha256'], 'Narration review changed after gate')
    require(sha(binding['sourceReviewFile']) == binding['sourceReviewSha256'], 'Actual source review changed')
    plan = read_json(Path(binding['root']) / 'production_plan.json')
    require(sha(Path(binding['root']) / 'production_plan.json') == binding['productionPlanSha256'], 'Frozen plan drift')
    require(sha(plan['inventory']['path']) == binding['inventorySha256'], 'Frozen inventory drift')
    baseline = read_json(work / 'source_hashes.json')
    require(set(baseline) == CORE_NAMES and set(binding['sourceHashes']) == CORE_NAMES, 'Exactly five source core records required')
    protected = [script, work / 'voice_state.json', work / 'narration_review.json',
                 Path(binding['sourceReviewFile']), Path(binding['root']) / 'production_plan.json',
                 Path(plan['inventory']['path']), Path(plan['voiceProfile']['path']),
                 Path(plan['voiceProfile']['referenceFile']), work / 'source_hashes.json']
    source_checks = []
    for name in sorted(CORE_NAMES):
        rec = binding['sourceHashes'][name]
        require(baseline[name] == rec, 'Frozen five-source baseline differs: ' + name)
        require(sha(rec['path']) == rec['sha256'], 'Public source drift: ' + name)
        source_checks.append({'name': name, **rec, 'match': True})
        protected.append(Path(rec['path']))
    report_file, candidates_file = work / 'local_asr/local_asr_report.json', work / 'local_asr/review_candidates.json'
    report, candidates = read_json(report_file), read_json(candidates_file)
    require(sha(report_file) == binding['asrAudit']['reportSha256']
            and sha(candidates_file) == binding['asrAudit']['candidatesSha256'], 'Base ASR report drift')
    require(report.get('complete_for_frozen_spec') is True and report.get('spec_sha256') == binding['rawSpecSha256']
            and report.get('tested_segments') == len(expected_ids)
            and report.get('completed_wav_segments') == len(expected_ids)
            and report.get('expected_frozen_spec_segments') == len(expected_ids)
            and report.get('missing_segment_ids') == [], 'Complete all-segment base ASR required')
    require(len(report['segment_results']) == len(expected_ids), 'Base ASR coverage length differs')
    protected += [report_file, candidates_file]
    rows = []
    for seg, result_name in zip(source['segments'], report['segment_results']):
        sid = seg['id']
        audio = private_file(root, work / 'audio' / f'{sid}.wav', work / 'audio' / f'{sid}.wav')
        prior_path = private_file(root, result_name, work / 'local_asr' / f'{sid}.json')
        prior, state, digest = read_json(prior_path), voice['segments'].get(sid, {}), sha(audio)
        require(state.get('status') == 'completed' and state.get('sha256') == digest
                and prior.get('segment_id') == sid and prior.get('page') == seg['page']
                and prior.get('audio_sha256') == digest and prior.get('expected_text') == seg['spokenText'], 'WAV/base-ASR/spec mismatch: ' + sid)
        private_file(root, prior['audio_path'], audio)
        with wave.open(str(audio), 'rb') as w:
            duration = w.getnframes() / w.getframerate()
            require(w.getnchannels() == 1 and w.getframerate() == 24000 and w.getsampwidth() == 2
                    and w.getcomptype() == 'NONE' and 1 <= duration < 40.7, 'Unusable/capped PCM WAV: ' + sid)
            require(abs(state['inspection']['duration'] - duration) < .01, 'Voice WAV duration mismatch: ' + sid)
        rows.append({'id': sid, 'page': seg['page'], 'audio_sha256': digest,
                     'duration_seconds': duration, 'base_asr_result_sha256': sha(prior_path),
                     'voice_state_and_base_asr_match': True})
        protected += [audio, prior_path]
    return source, voice, report, candidates, protected, {
        'schemaVersion': 1, 'productionId': binding['productionId'], 'course': binding['course'],
        'courseId': binding['courseId'], 'lesson': binding['lessonNo'], 'lessonNo': binding['lessonNo'],
        'rawSpecSha256': binding['rawSpecSha256'], 'spec_sha256': binding['rawSpecSha256'],
        'productionPlanSha256': binding['productionPlanSha256'], 'inventorySha256': binding['inventorySha256'],
        'frozen_segment_count': len(expected_ids), 'base_asr_reported_count': report['tested_segments'],
        'ordered_coverage_exact': True, 'base_report_spec_hash_matches': True,
        'all_wav_voice_state_asr_hashes_match': True, 'source_core_files_unchanged': True,
        'source_core_checks': source_checks, 'segments': rows,
        'base_candidate_ids': binding['asrAudit']['candidateSegmentIds'], 'passed': True,
        'read_only_inputs': True, 'remote_tts_calls': 0, 'public_file_writes': 0,
    }


def output_directory(binding):
    root = Path(binding['rootReal']).resolve()
    target = root / 'asr_independent' / binding['courseId'] / f"lesson{binding['lessonNo']:02d}"
    for item in (root / 'asr_independent', target.parent, target):
        if item.exists() or item.is_symlink():
            require(item.is_dir() and not item.is_symlink() and item.resolve() == item, 'Independent output reparse/symlink escaped exact target')
    return target


def reject_existing_ids(out, ids):
    for sid in ids:
        require(not (out / f'{sid}.json').exists() and not (out / f'{sid}.started.json').exists(),
                'ID already recorded or started; do not repeat inference, manually select remaining IDs: ' + sid)


def verify_model():
    records = []
    for name, (size, blob, lfs) in FILES.items():
        p = MODEL / name
        require(p.is_file() and p.stat().st_size == size, 'Cached small-model size mismatch: ' + name)
        actual = sha(p)
        if lfs:
            require(actual == lfs, 'Cached small-model SHA-256 mismatch: ' + name)
        else:
            data = p.read_bytes()
            require(hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest() == blob,
                    'Cached small-model Git-blob mismatch: ' + name)
        records.append({'name': name, 'bytes': size, 'sha256': actual, 'git_blob_sha1': blob,
                        'remote_lfs_sha256': lfs, 'verified': True,
                        'source': f'https://huggingface.co/{REPO}/resolve/{REVISION}/{name}'})
    return records


def verify_base_provenance(report):
    manifest_file = BASE / 'model_manifest.json'
    manifest = read_json(manifest_file)
    require(manifest.get('repository') == 'Systran/faster-whisper-base'
            and manifest.get('revision') == BASE_REVISION
            and report.get('model_revision') == BASE_REVISION
            and report.get('model_manifest_sha256') == sha(manifest_file),
            'Base ASR model provenance differs from fixed cached screening model')
    require({f['name'] for f in manifest['files']} == set(FILES), 'Cached base model manifest incomplete')
    for record in manifest['files']:
        require(sha(BASE / 'models/faster-whisper-base' / record['name']) == record['sha256'],
                'Cached base model changed: ' + record['name'])
    require(report.get('install_report_sha256') == sha(BASE / 'install_report.json'),
            'Base ASR private dependency provenance changed')
    require(FFMPEG.is_file() and report.get('audio_decoder', {}).get('sha256') == sha(FFMPEG),
            'Private decoder differs from completed base-ASR decoder')


def install_offline_guard():
    blocked = []
    def guard(event, args):
        if event in {'socket.connect', 'socket.getaddrinfo', 'socket.bind', 'socket.sendto'}:
            blocked.append({'event': event, 'target': str(args)[:160]})
            raise RuntimeError('Network forbidden during independent local ASR')
    sys.addaudithook(guard)
    sys.dont_write_bytecode = True
    os.environ.update({'HF_HUB_OFFLINE': '1', 'TRANSFORMERS_OFFLINE': '1',
                       'HF_HUB_DISABLE_TELEMETRY': '1', 'DO_NOT_TRACK': '1',
                       'HF_HOME': str(BASE / 'cache'), 'PYTHONDONTWRITEBYTECODE': '1'})
    return blocked


def snapshot(paths):
    return {str(Path(p)): sha(p) for p in paths}


def run(args):
    ids = validate_selection(args.course, args.lesson, args.ids, args.coverage_only)
    blocked = install_offline_guard()
    binding = load_binding(args.root, args.course, args.lesson)
    source, voice, report, candidates, protected, audit = audit_inputs(binding, ids)
    out = output_directory(binding)
    reject_existing_ids(out, ids)
    protected += [WORKSPACE / 'tools/verify_physics_local_small_asr.py',
                  WORKSPACE / 'tools/verify_full_lesson_local_asr.py',
                  WORKSPACE / 'tools/full_physics_production_plan.mjs',
                  BASE / 'model_manifest.json', BASE / 'small_model_manifest.json',
                  BASE / 'install_report.json', FFMPEG]
    protected += [BASE / 'models/faster-whisper-base' / n for n in FILES]
    protected += [MODEL / n for n in FILES]
    # Verify immutable cached weights even for coverage-only, but never load or
    # execute a recognizer in that mode. No download fallback exists.
    verify_base_provenance(report)
    model_records = verify_model()
    before = snapshot(protected)
    out.mkdir(parents=True, exist_ok=True)
    require(output_directory(binding) == out, 'Output changed during creation')
    token = uuid.uuid4().hex
    lock = out / 'small_asr.lock.json'
    write_exclusive(lock, {'pid': os.getpid(), 'token': token, 'courseId': args.course,
                           'lessonNo': args.lesson, 'rawSpecSha256': binding['rawSpecSha256'],
                           'requestedIds': ids})
    try:
        reject_existing_ids(out, ids)
        write_exclusive(out / 'source_and_asr_coverage_audit.json', audit, allow_identical=True)
        common = {k: audit[k] for k in ('productionId', 'course', 'courseId', 'lessonNo',
                                      'rawSpecSha256', 'productionPlanSha256', 'inventorySha256')}
        run_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S') + '-' + token[:10]
        if args.coverage_only:
            require(snapshot(protected) == before, 'Protected input changed during coverage audit')
            result = {**common, 'passed': True, 'frozen_segment_count': len(source['segments']),
                      'base_candidate_count': candidates['candidate_count'],
                      'base_candidate_ids': audit['base_candidate_ids'], 'small_recognition_run': False,
                      'asr_batch_started': False, 'remote_tts_calls': 0, 'audio_uploaded': False,
                      'protected_inputs_unchanged': True, 'public_file_writes': 0,
                      'blocked_network_attempts': blocked,
                      'limitation': 'Coverage/hash audit only, not perceptual listening or pronunciation certification.'}
            file = out / f'coverage_only_review-{run_id}.json'
            write_exclusive(file, result)
            print(json.dumps({'report': str(file), **common, 'coverage_passed': True, 'small_recognition_run': False}, ensure_ascii=False))
            return
        # Heavy dependencies are imported only after every read-only gate.
        sys.path.insert(0, str(BASE / 'deps'))
        import numpy as np
        from faster_whisper import WhisperModel
        util_spec = importlib.util.spec_from_file_location('course_asr_comparison_utils', WORKSPACE / 'tools/verify_full_lesson_local_asr.py')
        util = importlib.util.module_from_spec(util_spec)
        util_spec.loader.exec_module(util)
        require(FFMPEG.is_file(), 'Previously verified private FFmpeg required')
        decoder_sha = sha(FFMPEG)
        model = WhisperModel(str(MODEL), device='cpu', compute_type='int8', cpu_threads=4,
                             num_workers=1, local_files_only=True)
        require(model.model.is_multilingual and 'zh' in model.supported_languages, 'Chinese-capable multilingual model required')
        specs = {s['id']: s for s in source['segments']}
        results = []
        for sid in ids:
            reject_existing_ids(out, [sid])
            require(snapshot(protected) == before, 'Protected inputs changed before recognition')
            write_exclusive(out / f'{sid}.started.json', {**common, 'segment_id': sid,
                            'pid': os.getpid(), 'token': token, 'status': 'started',
                            'policy': 'Retained even after interruption; never automatically infer this ID again.'})
            audio = Path(binding['workDirectory']) / 'audio' / f'{sid}.wav'
            duration = next(r['duration_seconds'] for r in audit['segments'] if r['id'] == sid)
            decoded = subprocess.run([str(FFMPEG), '-hide_banner', '-loglevel', 'error', '-nostdin',
                                      '-protocol_whitelist', 'file,pipe', '-i', str(audio), '-map', '0:a:0',
                                      '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'],
                                     stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                     check=True, timeout=30)
            pcm = np.frombuffer(decoded.stdout, dtype='<f4').copy()
            require(abs(len(pcm) / 16000 - duration) <= .01, 'Decoded duration changed')
            start = time.perf_counter()
            chunks, info = model.transcribe(pcm, language='zh', task='transcribe', beam_size=5,
                                           temperature=0.0, condition_on_previous_text=False,
                                           vad_filter=False, word_timestamps=True, initial_prompt=None)
            chunks = list(chunks)
            text = ''.join(s.text for s in chunks).strip()
            # Expected speech is compared only AFTER independent recognition.
            expected = specs[sid]['spokenText']
            prior = read_json(Path(binding['workDirectory']) / 'local_asr' / f'{sid}.json')
            record = {**common, 'segment_id': sid, 'page': specs[sid]['page'],
                      'audio_sha256': sha(audio), 'duration_seconds': duration,
                      'expected_text': expected, 'small_transcript': text,
                      'base_transcript': prior['transcript'],
                      'small_cer': util.edit_distance(util.normalize(expected), util.normalize(text)),
                      'last_sentence_alignment': util.align_last_sentence(expected, text),
                      'elapsed_seconds': time.perf_counter() - start,
                      'asr_chunks': [{'start': s.start, 'end': s.end, 'text': s.text,
                                      'average_log_probability': s.avg_logprob,
                                      'uncalibrated_exp_average_log_probability': math.exp(s.avg_logprob),
                                      'words': [{'text': w.word, 'start': w.start, 'end': w.end,
                                                 'uncalibrated_probability': w.probability} for w in (s.words or [])]}
                                     for s in chunks],
                      'full_reference_initial_prompt_used': False, 'hotwords_used': False,
                      'audio_uploaded': False, 'tts_defect_confirmed': False}
            require(snapshot(protected) == before and sha(FFMPEG) == decoder_sha, 'Protected input changed during recognition')
            write_exclusive(out / f'{sid}.json', record)
            results.append(record)
            print(json.dumps({'courseId': args.course, 'lessonNo': args.lesson, 'id': sid,
                              'small_transcript': text, 'cer': record['small_cer']}, ensure_ascii=False), flush=True)
        result = {**common, 'requested_segment_ids': ids, 'base_candidate_ids': audit['base_candidate_ids'],
                  'complete_coverage_audit': str(out / 'source_and_asr_coverage_audit.json'),
                  'model': REPO, 'revision': REVISION, 'model_files': model_records,
                  'settings': SETTINGS, 'multilingual_zh_verified': True,
                  'segment_results': [str(out / f'{r["segment_id"]}.json') for r in results],
                  'audio_uploaded': False, 'remote_tts_calls': 0, 'public_file_writes': 0,
                  'protected_inputs_unchanged': snapshot(protected) == before,
                  'protected_input_hashes': before, 'ffmpeg_sha256': decoder_sha,
                  'blocked_network_attempts': blocked, 'any_confirmed_tts_defect': False,
                  'comparison_context': 'Compare independent transcription with this exact current course/spec only after recognition; no arithmetic context or expected-text prompt was supplied.',
                  'caveats': ['Independent model transcription, not perceptual listening.',
                              'Homophones/operators/numerals can be ASR errors, not automatic TTS defects.',
                              'This run covers only explicitly selected IDs; the coverage audit covers all base-ASR/WAV inputs.']}
        require(result['protected_inputs_unchanged'] and not blocked, 'Read-only/offline invariant failed')
        file = out / f'independent_review-{run_id}.json'
        write_exclusive(file, result)
        print(json.dumps({'report': str(file), 'selected_segments': len(results), **common}, ensure_ascii=False), flush=True)
    finally:
        # Remove only our own lock; never clean up result/started evidence.
        if lock.exists():
            saved = read_json(lock)
            if saved.get('pid') == os.getpid() and saved.get('token') == token:
                lock.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', required=True, type=Path)
    parser.add_argument('--course', required=True, choices=tuple(COURSES))
    parser.add_argument('--lesson', required=True, type=int)
    parser.add_argument('--ids', nargs='+')
    parser.add_argument('--coverage-only', action='store_true')
    args = parser.parse_args()
    run(args)


if __name__ == '__main__':
    main()

"""Independent, prompt-free local small-model check of one numeric ASR candidate.

Downloads only public immutable SYSTRAN weights when --download-model is set.
Inference forbids Python networking and reads local WAV files through private
FFmpeg into memory. It never modifies the base model, worker, voice spec or WAV.
"""
from __future__ import annotations
import argparse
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
import urllib.request
import wave

BASE = Path('tmp/physics_local_asr_20261023').resolve()
MODEL = BASE / 'models' / 'faster-whisper-small'
REVISION = '536b0662742c02347bc0e980a01041f333bce120'
REPO = 'Systran/faster-whisper-small'
FILES = {
 'README.md': (1998, '16511f6106ead2fbc3a1480957a217c2661a5a98', None),
 'config.json': (2370, 'e5047537059bd8f182d9ca64c470201585015187', None),
 'model.bin': (483546902, '504a7fe023f19460564a623887a9f77ea53ac708', '3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671'),
 'tokenizer.json': (2203239, '7818adb6de9fa3064d3ff81226fdd675be1f6344', None),
 'vocabulary.txt': (459861, 'c9074644d9d1205686f16d411564729461324b75', None),
}

def sha(path):
 h = hashlib.sha256()
 with Path(path).open('rb') as f:
  for b in iter(lambda: f.read(1024 * 1024), b''): h.update(b)
 return h.hexdigest()

def write_json(p, v):
 p = Path(p); p.parent.mkdir(parents=True, exist_ok=True)
 tmp = p.with_name(p.name + '.partial')
 tmp.write_text(json.dumps(v, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
 tmp.replace(p)

def model_file_record(name):
 size, blob, lfs = FILES[name]; p = MODEL / name
 if not p.exists() or p.stat().st_size != size: raise RuntimeError('Model size mismatch ' + name)
 actual = sha(p)
 if lfs:
  if actual != lfs: raise RuntimeError('Model SHA-256 mismatch ' + name)
 else:
  data = p.read_bytes()
  if hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest() != blob:
   raise RuntimeError('Model Git-blob mismatch ' + name)
 return {'name': name, 'bytes': size, 'sha256': actual, 'git_blob_sha1': blob,
         'remote_lfs_sha256': lfs, 'verified': True,
         'source': f'https://huggingface.co/{REPO}/resolve/{REVISION}/{name}'}

def download():
 start = time.monotonic(); MODEL.mkdir(parents=True, exist_ok=True)
 records = []
 for name, (size, _, _) in FILES.items():
  target = MODEL / name
  if not target.exists():
   partial = target.with_name(target.name + '.partial')
   url = f'https://huggingface.co/{REPO}/resolve/{REVISION}/{name}'
   with urllib.request.urlopen(url, timeout=35) as r, partial.open('wb') as out:
    while chunk := r.read(1024 * 1024):
     out.write(chunk)
     if time.monotonic() - start > 240:
      raise TimeoutError('Small-model download exceeded four-minute limit; no automatic retries')
   if partial.stat().st_size != size: raise RuntimeError('Incomplete model download ' + name)
   partial.replace(target)
  records.append(model_file_record(name))
  print(json.dumps({'file': name, 'bytes': size, 'verified': True}), flush=True)
 write_json(BASE / 'small_model_manifest.json', {
  'repository': REPO, 'revision': REVISION, 'files': records,
  'official_model_card': 'https://huggingface.co/Systran/faster-whisper-small',
  'official_documentation': 'https://github.com/SYSTRAN/faster-whisper#usage',
  'metadata_source': 'https://huggingface.co/api/models/Systran/faster-whisper-small?blobs=true',
  'download_method': 'Public GET only, no audio/text/body uploaded',
  'audio_opened_during_download': False, 'download_seconds': time.monotonic() - start,
 })

def run(args):
 root = args.work.resolve()
 out = args.output.resolve() if args.output else BASE / 'independent_small_checks' / f'lesson{json.loads((root / "script.json").read_text(encoding="utf-8"))["lessonNo"]:02d}_candidates'
 if not out.is_relative_to(BASE): raise RuntimeError('Independent output must remain in private ASR directory')
 ids = [] if args.coverage_only else (args.ids or ['p18-01-a', 'p18-01-b'])
 if any(not re.fullmatch(r'[A-Za-z0-9_-]+', i) for i in ids): raise RuntimeError('Unsafe segment ID')
 protected = [root / 'script.json', BASE / 'model_manifest.json', Path('tools/verify_full_lesson_local_asr.py').resolve()]
 protected += [BASE / 'models' / 'faster-whisper-base' / n for n in FILES]
 protected += [root / 'audio' / f'{i}.wav' for i in ids]
 before = {str(p): sha(p) for p in protected}
 records = [] if args.coverage_only else [model_file_record(n) for n in FILES]
 blocked = []
 def block(event, args):
  if event in {'socket.connect', 'socket.getaddrinfo', 'socket.bind'}:
   blocked.append({'event': event, 'target': str(args)[:160]})
   raise RuntimeError('Network forbidden during independent local ASR')
 sys.addaudithook(block)
 os.environ.update({'HF_HUB_OFFLINE': '1', 'TRANSFORMERS_OFFLINE': '1',
                    'HF_HUB_DISABLE_TELEMETRY': '1', 'DO_NOT_TRACK': '1',
                    'HF_HOME': str(BASE / 'cache')})
 sys.path.insert(0, str(BASE / 'deps'))
 import numpy as np
 from faster_whisper import WhisperModel
 # Read-only import of comparison utilities, never invoking its worker main.
 util_spec = importlib.util.spec_from_file_location('local_asr_comparison_utils', protected[2])
 util = importlib.util.module_from_spec(util_spec); util_spec.loader.exec_module(util)
 source = json.loads((root / 'script.json').read_text(encoding='utf-8'))
 specs = {s['id']: s for s in source['segments']}
 voice = json.loads((root / 'voice_state.json').read_text(encoding='utf-8'))
 base_report = json.loads((root / 'local_asr' / 'local_asr_report.json').read_text(encoding='utf-8'))
 candidates = json.loads((root / 'local_asr' / 'review_candidates.json').read_text(encoding='utf-8'))
 audit_rows = []
 for seg in source['segments']:
  sid = seg['id']; audio = root / 'audio' / f'{sid}.wav'
  asr_file = root / 'local_asr' / f'{sid}.json'
  state = voice.get('segments', {}).get(sid, {})
  prior = json.loads(asr_file.read_text(encoding='utf-8'))
  audio_sha = sha(audio)
  ok = (state.get('status') == 'completed' and state.get('sha256') == audio_sha
        and prior.get('audio_sha256') == audio_sha and prior.get('segment_id') == sid
        and prior.get('expected_text') == seg['spokenText'])
  audit_rows.append({'id': sid, 'page': seg['page'], 'audio_sha256': audio_sha,
                     'voice_state_and_base_asr_match': ok, 'base_asr_result_sha256': sha(asr_file)})
 source_checks = []
 for name, rec in json.loads((root / 'source_hashes.json').read_text(encoding='utf-8')).items():
  actual = sha(rec['path'])
  source_checks.append({'name': name, 'path': rec['path'], 'expected_sha256': rec['sha256'],
                        'actual_sha256': actual, 'match': actual == rec['sha256']})
 expected_ids = [s['id'] for s in source['segments']]
 report_ids = [Path(p).stem for p in base_report['segment_results']]
 coverage_ok = (report_ids == expected_ids and base_report.get('complete_for_frozen_spec') is True
                and base_report.get('tested_segments') == len(expected_ids)
                and base_report.get('spec_sha256') == sha(root / 'script.json')
                and all(r['voice_state_and_base_asr_match'] for r in audit_rows)
                and all(r['match'] for r in source_checks))
 audit = {'lesson': source['lessonNo'], 'frozen_segment_count': len(expected_ids),
          'base_asr_reported_count': base_report['tested_segments'], 'ordered_coverage_exact': report_ids == expected_ids,
          'base_report_spec_hash_matches': base_report.get('spec_sha256') == sha(root / 'script.json'),
          'all_wav_voice_state_asr_hashes_match': all(r['voice_state_and_base_asr_match'] for r in audit_rows),
          'source_core_files_unchanged': all(r['match'] for r in source_checks),
          'passed': coverage_ok, 'segments': audit_rows, 'source_core_checks': source_checks,
          'base_candidate_ids': [x['segment_id'] for x in candidates['candidates']],
          'read_only': True, 'remote_tts_calls': 0, 'public_file_writes': 0}
 write_json(out / 'source_and_asr_coverage_audit.json', audit)
 if not coverage_ok: raise RuntimeError('Frozen inputs or completed ASR coverage/hash audit failed')
 if args.coverage_only:
  if {str(p): sha(p) for p in protected} != before: raise RuntimeError('Protected input changed during coverage audit')
  write_json(out / 'coverage_only_review.json', {
   'lesson': source['lessonNo'], 'passed': True, 'frozen_segment_count': len(expected_ids),
   'coverage_audit': str(out / 'source_and_asr_coverage_audit.json'),
   'base_candidate_count': len(candidates['candidates']),
   'base_candidate_ids': [x['segment_id'] for x in candidates['candidates']],
   'base_character_weighted_cer': base_report.get('overall_character_weighted_cer'),
   'small_recognition_run': False, 'asr_batch_started': False, 'remote_tts_calls': 0,
   'protected_inputs_unchanged': True, 'audio_uploaded': False,
   'blocked_network_attempts': blocked, 'publication_performed': False,
   'limitation': 'Coverage/hash audit and existing base-ASR candidate inspection only; no perceptual listening or pronunciation certification.'})
  print(json.dumps({'lesson': source['lessonNo'], 'coverage_passed': True,
                    'segments': len(expected_ids), 'base_candidates': len(candidates['candidates']),
                    'small_recognition_run': False}, ensure_ascii=False), flush=True)
  return
 ffmpeg = Path('tmp/physics_full_video_encoder_20261023/bin/ffmpeg-9.0.2-essentials_build/bin/ffmpeg.exe').resolve()
 model = WhisperModel(str(MODEL), device='cpu', compute_type='int8', cpu_threads=4,
                      num_workers=1, local_files_only=True)
 if not model.model.is_multilingual or 'zh' not in model.supported_languages:
  raise RuntimeError('Chinese-capable multilingual model required')
 results = []
 for sid in ids:
  audio = root / 'audio' / f'{sid}.wav'
  if voice['segments'][sid]['status'] != 'completed' or voice['segments'][sid]['sha256'] != sha(audio):
   raise RuntimeError('Audio not completed or changed')
  with wave.open(str(audio), 'rb') as w: duration = w.getnframes() / w.getframerate()
  decoded = subprocess.run([str(ffmpeg), '-hide_banner', '-loglevel', 'error', '-nostdin',
                            '-protocol_whitelist', 'file,pipe', '-i', str(audio), '-map', '0:a:0',
                            '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'],
                            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=True, timeout=30)
  pcm = np.frombuffer(decoded.stdout, dtype='<f4').copy()
  if abs(len(pcm) / 16000 - duration) > .01: raise RuntimeError('Decoded duration changed')
  start = time.perf_counter()
  chunks, info = model.transcribe(pcm, language='zh', task='transcribe', beam_size=5,
                                  temperature=0.0, condition_on_previous_text=False,
                                  vad_filter=False, word_timestamps=True, initial_prompt=None)
  chunks = list(chunks); text = ''.join(s.text for s in chunks).strip()
  expected = specs[sid]['spokenText']; norm = util.normalize(text)
  # Accept explicitly written arithmetic operators, never reinterpret a decimal
  # point (e.g. 49.20) as an unspoken subtraction sign.
  operator_text = re.sub(r'(?<=\d)\s*[-−－]\s*(?=\d)', '减', text)
  operator_text = re.sub(r'(?<!\d)[-−－]\s*(?=\d)', '负', operator_text)
  operator_text = re.sub(r'(?<=\d)\s*[+＋]\s*(?=\d)', '加', operator_text)
  operator_text = re.sub(r'(?<=\d)\s*[/÷]\s*(?=\d)', '除', operator_text)
  operator_norm = util.normalize(operator_text)
  base_path = root / 'local_asr' / f'{sid}.json'
  base = json.loads(base_path.read_text(encoding='utf-8')) if base_path.exists() else None
  record = {'segment_id': sid, 'duration_seconds': duration, 'audio_sha256': sha(audio),
            'expected_text': expected, 'small_transcript': text,
            'base_transcript': base.get('transcript') if base else None,
            'small_cer': util.edit_distance(util.normalize(expected), norm),
            'last_sentence_alignment': util.align_last_sentence(expected, text),
            'elapsed_seconds': time.perf_counter() - start,
            'asr_chunks': [{'start': s.start, 'end': s.end, 'text': s.text,
                            'average_log_probability': s.avg_logprob,
                            'uncalibrated_exp_average_log_probability': math.exp(s.avg_logprob),
                            'words': [{'text': w.word, 'start': w.start, 'end': w.end,
                                       'uncalibrated_probability': w.probability} for w in (s.words or [])]}
                           for s in chunks],
            'numeric_phrase_checks': {
              phrase: {'expected_in_script': util.normalize(phrase) in util.normalize(expected),
                       'literal_match_in_normalized_small_asr': util.normalize(phrase) in norm,
                       'match_allowing_explicit_written_operators': util.normalize(phrase) in operator_norm}
              for phrase in ['四十九', '负二十', '四十九减二十', '二十九', '五点三九', '十二除零点八', '十五']},
            'full_reference_initial_prompt_used': False, 'hotwords_used': False,
            'audio_uploaded': False, 'tts_defect_confirmed': False}
  results.append(record); write_json(out / f'{sid}.json', record)
  print(json.dumps({'id': sid, 'small_transcript': text, 'cer': record['small_cer'],
                    'numeric_checks': record['numeric_phrase_checks']}, ensure_ascii=False), flush=True)
 if {str(p): sha(p) for p in protected} != before: raise RuntimeError('Protected input changed')
 write_json(out / 'independent_review.json', {
  'lesson': source['lessonNo'], 'requested_segment_ids': ids,
  'base_candidate_ids': [x['segment_id'] for x in candidates['candidates']],
  'complete_coverage_audit': str(out / 'source_and_asr_coverage_audit.json'),
  'model': REPO, 'revision': REVISION, 'model_files': records,
  'device': 'cpu', 'compute_type': 'int8', 'multilingual_zh_verified': True,
  'settings': {'language': 'zh', 'task': 'transcribe', 'beam_size': 5, 'temperature': 0.0,
               'initial_prompt': None, 'hotwords': None, 'condition_on_previous_text': False,
               'vad_filter': False, 'word_timestamps': True},
  'audio_uploaded': False, 'blocked_network_attempts': blocked, 'remote_tts_calls': 0,
  'base_model_worker_frozen_spec_audio_unchanged': True, 'protected_input_hashes': before,
  'ffmpeg_sha256': sha(ffmpeg), 'segment_results': [str(out / f'{r["segment_id"]}.json') for r in results],
  'independent_transcripts': [{'segment_id': r['segment_id'], 'text': r['small_transcript'],
                              'normalized_cer': r['small_cer'],
                              'numeric_phrase_checks': r['numeric_phrase_checks']} for r in results],
  'expected_arithmetic_context_for_reviewer': ('49 minus 20 equals 29 joules; final speed approximately 5.39 metres per second. This context was not provided to ASR.' if source['lessonNo'] == 5 else 'No fixed arithmetic context provided; compare independent transcription against frozen script after recognition.'),
  'caveats': ['Independent model transcription, not perceptual listening.',
              'ASR may write punctuation for operators or confuse same-sound numerals; no automatic defect verdict.',
              'Source expected text is used only after transcription for comparison, never as the decoder prompt.'],
  'any_confirmed_tts_defect': False,
 })

if __name__ == '__main__':
 p = argparse.ArgumentParser(description=__doc__); p.add_argument('--download-model', action='store_true')
 p.add_argument('--work', type=Path, default=Path('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson05'))
 p.add_argument('--ids', nargs='+')
 p.add_argument('--output', type=Path)
 p.add_argument('--coverage-only', action='store_true', help='Audit all completed WAV/ASR/source hashes only; never run small recognition')
 args = p.parse_args()
 download() if args.download_model else run(args)

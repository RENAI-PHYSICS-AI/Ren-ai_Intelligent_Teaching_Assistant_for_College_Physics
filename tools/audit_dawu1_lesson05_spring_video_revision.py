"""Independent read-only input audit of the prepared lesson-05 video revision.

Never starts an encoder, ASR, TTS, publisher or index update. It creates only
private diagnostic PNGs and independent_revision_audit.json in the revision.
An actively encoding revision MP4/report/cache is deliberately outside scope.
"""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
import stat
import struct
import subprocess
from datetime import datetime, timezone

OLD = Path('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson05').resolve()
REV = OLD / 'revisions' / 'spring_center_20261023'
REPAIR = Path('tmp/physics_video_spring5_repair_20261023').resolve()
RECEIPT = REPAIR / 'source_publication_receipt.json'
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
CHANGED = [20, 21, 23, 24]
FROZEN = ['script.json', 'timeline.json', 'captions.json', '字幕.srt', 'narration.wav',
          'media_manifest.json', 'narration_review.json', 'voice_state.json']
CORE = ['lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf']

def read(p): return json.loads(Path(p).read_text(encoding='utf-8'))

def sha(p):
 h = hashlib.sha256()
 with Path(p).open('rb') as f:
  for b in iter(lambda: f.read(1024 * 1024), b''): h.update(b)
 return h.hexdigest()

def dump_digest(value):
 return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

def reparse(p):
 return bool(p.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT) if os.name == 'nt' else p.is_symlink()

def tree(root):
 rows = []
 if reparse(root): raise ValueError('Expected physical audited directory: ' + str(root))
 for parent, dirs, files in os.walk(root, followlinks=False):
  parent = Path(parent)
  if any(reparse(parent / d) for d in dirs): raise ValueError('Unexpected copy-tree link')
  for name in files:
   p = parent / name
   if reparse(p): raise ValueError('Unexpected copy-tree linked file')
   rows.append({'relative': p.relative_to(root).as_posix(), 'bytes': p.stat().st_size, 'sha256': sha(p)})
 return sorted(rows, key=lambda r: r['relative'])

def old_snapshot():
 rows = []
 def walk(folder):
  for p in sorted(folder.iterdir(), key=lambda x: x.name):
   rel = p.relative_to(OLD).as_posix()
   if rel == 'revisions': continue
   if reparse(p): rows.append({'relative': rel, 'kind': 'reparse_point', 'target': os.readlink(p)})
   elif p.is_dir():
    rows.append({'relative': rel, 'kind': 'directory'}); walk(p)
   elif p.is_file(): rows.append({'relative': rel, 'kind': 'file', 'bytes': p.stat().st_size, 'sha256': sha(p)})
   else: raise ValueError('Unexpected original work entry')
 walk(OLD)
 return rows

def png_size(p):
 with p.open('rb') as f: b = f.read(24)
 if b[:8] != b'\x89PNG\r\n\x1a\n' or b[12:16] != b'IHDR': raise ValueError('Invalid PNG')
 return list(struct.unpack('>II', b[16:24]))

def main():
 report = {'schema_version': 1, 'lesson': 5, 'reviewer': 'independent read-only audit agent',
           'startedAtUtc': datetime.now(timezone.utc).isoformat(),
           'oldWork': str(OLD), 'revisionWork': str(REV), 'checks': {}, 'failures': [],
           'encoderStarted': False, 'asrStarted': False, 'ttsCalls': 0, 'publicationPerformed': False,
           'publicFileWrites': 0, 'perceptualListeningPerformed': False,
           'activeRevisionVideoAndEncoderOutputsExcluded': True}
 def check(name, ok):
  report['checks'][name] = bool(ok)
  if not ok: report['failures'].append(name)
 provenance = read(REV / 'revision_provenance.json')
 receipt = read(RECEIPT)
 before_snapshot = old_snapshot()
 before_old_digest = dump_digest(before_snapshot)
 check('original_nonrevision_work_tree_matches_preparation_snapshot', before_old_digest == provenance['oldTreeSnapshotSha256'])
 check('repair_receipt_sha_matches_preparation', sha(RECEIPT) == provenance['sourceRepairReceipt']['sha256'])
 check('explicit_source_publication_passed', receipt.get('passed') is True and receipt.get('status') == 'published')
 check('exact_four_changed_pages', receipt.get('changedPages') == CHANGED == provenance.get('changedPages'))
 check('revision_and_new_slides_are_physical_directories', REV.is_dir() and not reparse(REV) and not reparse(REV / 'slides'))
 check('original_slides_remain_original_junction_or_directory', (OLD / 'slides').is_dir())
 frozen = []
 for name in FROZEN:
  old_sha, new_sha = sha(OLD / name), sha(REV / name)
  row = {'name': name, 'old_sha256': old_sha, 'revision_sha256': new_sha,
         'byte_identical': old_sha == new_sha,
         'matches_preparation_frozen_input': old_sha == provenance['frozenInputs'][name]['sha256']}
  frozen.append(row)
 check('all_eight_frozen_files_byte_identical_and_match_preparation', all(x['byte_identical'] and x['matches_preparation_frozen_input'] for x in frozen))
 report['frozenFiles'] = frozen
 tree_results = {}
 for folder, provenance_key in [('audio', 'audioTree'), ('local_asr', 'asrTree')]:
  a, b = tree(OLD / folder), tree(REV / folder)
  tree_results[folder] = {'old_file_count': len(a), 'revision_file_count': len(b),
                          'old_tree_sha256': dump_digest(a), 'revision_tree_sha256': dump_digest(b),
                          'expected_preparation_tree_sha256': provenance[provenance_key]['treeSha256'],
                          'all_relative_names_sizes_and_bytes_identical': a == b,
                          'old_matches_preparation': dump_digest(a) == provenance[provenance_key]['treeSha256'],
                          'files': a}
  check(folder + '_complete_tree_byte_identical', a == b and dump_digest(a) == provenance[provenance_key]['treeSha256'])
 report['frozenDirectoryTrees'] = tree_results
 spec = read(REV / 'script.json'); asr = read(REV / 'local_asr' / 'local_asr_report.json')
 old_voice, new_voice = read(OLD / 'voice_state.json'), read(REV / 'voice_state.json')
 expected_ids = [s['id'] for s in spec['segments']]
 check('revision_asr_complete_for_identical_frozen_spec', asr.get('complete_for_frozen_spec') is True and asr.get('tested_segments') == len(expected_ids) and asr.get('spec_sha256') == sha(REV / 'script.json') and [Path(p).stem for p in asr['segment_results']] == expected_ids)
 segment_checks = []
 for s in spec['segments']:
  sid = s['id']; audio_sha = sha(REV / 'audio' / (sid + '.wav'))
  r = read(REV / 'local_asr' / (sid + '.json'))
  ok = (old_voice['segments'][sid]['status'] == new_voice['segments'][sid]['status'] == 'completed'
        and old_voice['segments'][sid]['sha256'] == new_voice['segments'][sid]['sha256'] == audio_sha == r['audio_sha256']
        and r['expected_text'] == s['spokenText'])
  segment_checks.append({'id': sid, 'sha256': audio_sha, 'voice_state_script_asr_consistent': ok})
 check('all_revision_audio_segment_state_script_asr_hashes_match', all(r['voice_state_script_asr_consistent'] for r in segment_checks))
 report['voiceSegmentCount'] = len(expected_ids); report['voiceSegmentChecks'] = segment_checks
 baseline = read(OLD / 'source_hashes.json'); new_core = read(REV / 'source_hashes.json')
 source_dir = Path(baseline['lesson.md']['path']).resolve().parent
 check('source_receipt_bound_to_exact_lesson_root', Path(receipt['publicRoot']).resolve() == source_dir)
 core_checks = []
 for name in CORE:
  p = Path(new_core[name]['path']); actual = sha(p)
  backup = Path(receipt['backupDirectory']) / name
  original_sha = sha(backup)
  unchanged_expected = name not in {'lesson.pdf', 'lesson.pptx'}
  row = {'name': name, 'original_baseline_sha256': baseline[name]['sha256'],
         'backup_sha256': original_sha, 'public_sha256': actual,
         'revision_source_hash_sha256': new_core[name]['sha256'],
         'old_before_backup_match': original_sha == baseline[name]['sha256'],
         'new_hash_matches_current_public': actual == new_core[name]['sha256'],
         'correct_changed_or_unchanged_relationship': (actual == original_sha) == unchanged_expected}
  core_checks.append(row)
 check('all_five_new_core_hashes_and_three_unchanged_relationships_correct', all(r['old_before_backup_match'] and r['new_hash_matches_current_public'] and r['correct_changed_or_unchanged_relationship'] for r in core_checks))
 check('baseline_source_hashes_file_unchanged', sha(OLD / 'source_hashes.json') == provenance['originalSourceHashesFile']['sha256'])
 report['sourceCoreComparisons'] = core_checks
 receipt_checks = []
 for entry in receipt['files']:
  path = Path(entry['path']).resolve(); relative = Path(entry['relative'])
  if path.is_relative_to(source_dir):
   backup = Path(receipt['backupDirectory']) / relative
  else:
   if relative.as_posix() not in {'完整课件清单.json', '完整课件检查报告.md'}: raise ValueError('Unexpected receipt file outside lesson root')
   backup = Path(receipt['metadataBackupDirectory']) / relative
  b, a = sha(backup), sha(path)
  receipt_checks.append({'relative': relative.as_posix(), 'path': str(path), 'backup': str(backup),
                         'before_sha256': b, 'after_sha256': a,
                         'before_matches_receipt': b == entry['beforeSha256'],
                         'after_matches_receipt': a == entry['sha256']})
 check('all_source_repair_receipt_before_and_after_hashes_match', all(r['before_matches_receipt'] and r['after_matches_receipt'] for r in receipt_checks))
 report['repairReceiptFileChecks'] = receipt_checks
 visual_receipt = REPAIR / 'root_visual_review.json'
 check('root_source_visual_review_receipt_hash_matches', sha(visual_receipt) == receipt['rootVisualReviewSha256'] and read(visual_receipt).get('passed') is True)
 old_png_map = {r['page']: r for r in provenance['oldSlides']}
 repaired_png_map = {r['page']: r for r in provenance['repairedPagesRendered']}
 scratch = REPAIR / 'independent_revision_audit_render'
 scratch.mkdir(exist_ok=True)
 if reparse(scratch): raise ValueError('Audit scratch cannot be a junction')
 slides = []
 for page in range(1, 31):
  old_png, revision_png = OLD / 'slides' / f'page-{page:03d}.png', REV / 'slides' / f'page-{page:03d}.png'
  a, b = sha(old_png), sha(revision_png)
  row = {'page': page, 'old_sha256': a, 'revision_sha256': b,
         'dimensions': png_size(revision_png), 'old_matches_preparation': a == old_png_map[page]['sha256'],
         'expected_changed': page in CHANGED, 'hash_relationship_correct': (a != b) == (page in CHANGED)}
  if page in CHANGED:
   target = scratch / f'page-{page:03d}.png'
   # This only reads the published PDF; it never renders into either work tree.
   if target.exists():
    if sha(target) != b: raise ValueError('Pre-existing audit render differs; no overwrite performed')
   else:
    subprocess.run([str(POPPLER), '-f', str(page), '-l', str(page), '-singlefile',
                    '-scale-to-x', '1920', '-scale-to-y', '1080', '-png',
                    str(source_dir / 'lesson.pdf'), str(target.with_suffix(''))],
                    capture_output=True, check=True, timeout=120)
   row.update({'recorded_revision_render_sha256': repaired_png_map[page]['new_sha256'],
               'independent_current_public_pdf_render_sha256': sha(target),
               'independent_render_matches_revision': sha(target) == b == repaired_png_map[page]['new_sha256'],
               'independent_render_dimensions': png_size(target), 'audit_render': str(target)})
  slides.append(row)
 check('exactly_26_unchanged_and_four_changed_pngs', all(r['hash_relationship_correct'] for r in slides) and sum(r['expected_changed'] for r in slides) == 4)
 check('all_30_pngs_1920x1080_and_old_junction_targets_intact', all(r['dimensions'] == [1920, 1080] and r['old_matches_preparation'] for r in slides))
 check('all_four_new_pngs_match_independent_current_public_pdf_renders', all(r.get('independent_render_matches_revision') is True for r in slides if r['expected_changed']))
 report['slideChecks'] = slides
 check('original_video_sha_unchanged', sha(OLD / 'lesson-full.mp4') == provenance['oldVideo']['privateSha256'])
 report['oldVideoSha256'] = sha(OLD / 'lesson-full.mp4')
 for m in read(REV / 'media_manifest.json').get('media', []):
  check('physical_model_movie_unchanged_page_' + str(m['page']), sha(Path(m['file'])) == m['sourceSha256'])
 check('original_work_tree_unchanged_during_independent_audit', old_snapshot() == before_snapshot)
 check('publication_receipt_still_matches_preparation', sha(RECEIPT) == provenance['sourceRepairReceipt']['sha256'])
 report['sourceRepairReceiptSha256'] = sha(RECEIPT)
 report['revisionProvenanceSha256'] = sha(REV / 'revision_provenance.json')
 report['oldNonRevisionTreeSha256'] = before_old_digest
 report['passed'] = not report['failures']
 report['finishedAtUtc'] = datetime.now(timezone.utc).isoformat()
 report['limitations'] = 'This certifies immutable inputs, receipt provenance and PNG/PDF render identity. It does not certify the concurrently encoding MP4 or replace root visual review.'
 output = REV / 'independent_revision_audit.json'
 if output.exists(): raise ValueError('Refusing to overwrite existing independent revision audit')
 with output.open('x', encoding='utf-8', newline='\n') as f:
  f.write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
 print(json.dumps({'passed': report['passed'], 'failures': report['failures'], 'voiceSegments': len(expected_ids),
                   'audioFiles': tree_results['audio']['old_file_count'], 'asrFiles': tree_results['local_asr']['old_file_count'],
                   'frozenInputs': len(frozen), 'unchangedPages': 26, 'newPages': CHANGED,
                   'audit': str(output)}, ensure_ascii=False))
 if not report['passed']: raise SystemExit(1)

if __name__ == '__main__': main()

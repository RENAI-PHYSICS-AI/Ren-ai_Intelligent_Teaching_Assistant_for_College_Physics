"""Independent read-only audit of lesson12 helix video revision inputs.

Only private diagnostic PNG/JSON files are created. No input, voice checkpoint,
worker, encoder, public source, video publication or visual-pass record is changed.
The actively encoding revision MP4 and encoder outputs are deliberately excluded.
"""
from __future__ import annotations
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import stat
import struct
import subprocess

OLD = Path('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson12').resolve()
REV = OLD / 'revisions/helix_tangent_20261023'
REPAIR = Path('tmp/physics_video_helix12_repair_20261023').resolve()
RECEIPT = REPAIR / 'source_publication_receipt.json'
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
FROZEN = ('script.json', 'timeline.json', 'captions.json', '字幕.srt', 'narration.wav',
          'media_manifest.json', 'narration_review.json', 'voice_state.json')
CORE = ('lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf')
PAGES = list(range(1, 34))
SPEC_SHA = 'ff00fe0d659eca620af29d30f808e1a1436aab5b635184a0cdfe31bed0e5c906'
VIDEO_SHA = '066947c1eff69dba66dd9e86aa62feec69476b43d051a8608f1cb2959acafaeb'


def read(p): return json.loads(p.read_text(encoding='utf-8'))


def sha(p):
    digest = hashlib.sha256()
    with p.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def records_sha(rows):
    return hashlib.sha256(json.dumps(rows, ensure_ascii=False, sort_keys=True,
                                    separators=(',', ':')).encode('utf-8')).hexdigest()


def reparse(p):
    return bool(p.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT) if os.name == 'nt' else p.is_symlink()


def inventory(folder):
    if not folder.is_dir() or reparse(folder):
        raise ValueError('Expected a physical audited directory: ' + str(folder))
    rows = []
    for parent, directories, files in os.walk(folder, followlinks=False):
        parent = Path(parent)
        if any(reparse(parent / n) for n in directories):
            raise ValueError('Linked audited subdirectory')
        for name in files:
            p = parent / name
            if reparse(p) or not p.is_file():
                raise ValueError('Linked/non-regular audited file')
            rows.append({'relative': p.relative_to(folder).as_posix(),
                         'bytes': p.stat().st_size, 'sha256': sha(p)})
    return sorted(rows, key=lambda row: row['relative'])


def original_snapshot():
    rows = []
    def walk(folder):
        for p in sorted(folder.iterdir(), key=lambda item: item.name):
            rel = p.relative_to(OLD).as_posix()
            if rel == 'revisions':
                continue
            if reparse(p):
                rows.append({'relative': rel, 'kind': 'reparse_point', 'target': os.readlink(p)})
            elif p.is_dir():
                rows.append({'relative': rel, 'kind': 'directory'})
                walk(p)
            elif p.is_file():
                rows.append({'relative': rel, 'kind': 'file', 'bytes': p.stat().st_size, 'sha256': sha(p)})
            else:
                raise ValueError('Unexpected old work entry')
    walk(OLD)
    return rows


def png_size(p):
    with p.open('rb') as stream:
        b = stream.read(24)
    if b[:8] != b'\x89PNG\r\n\x1a\n' or b[12:16] != b'IHDR':
        raise ValueError('Invalid PNG')
    return list(struct.unpack('>II', b[16:24]))


def main():
    output = REV / 'independent_revision_audit.json'
    if output.exists():
        raise ValueError('Refusing to replace an existing independent audit')
    report = {'schema_version': 1, 'lessonNo': 12, 'reviewer': 'fullvideo_encoder-agent',
              'startedAtUtc': datetime.now(timezone.utc).isoformat(),
              'oldWork': str(OLD), 'revisionWork': str(REV), 'checks': {}, 'failures': [],
              'ttsCalls': 0, 'workersStarted': 0, 'encoderStarted': False,
              'publicFileWrites': 0, 'inputFilesWritten': 0, 'visualPassWritten': False,
              'activeRevisionVideoAndEncoderOutputsExcluded': True}
    def check(name, condition):
        report['checks'][name] = bool(condition)
        if not condition:
            report['failures'].append(name)
    provenance = read(REV / 'revision_provenance.json')
    provenance_sha = sha(REV / 'revision_provenance.json')
    receipt = read(RECEIPT)
    receipt_sha = sha(RECEIPT)
    old_before = original_snapshot()
    check('old_nonrevision_tree_matches_preparation_snapshot', records_sha(old_before) == provenance['oldTreeSnapshotSha256'])
    check('receipt_is_exact_published_lesson12_revision', receipt['status'] == 'published' and receipt['passed'] is True and receipt['lessonNo'] == 12 and receipt['changedPages'] == provenance['changedPages'] == [11])
    check('receipt_SHA_matches_preparation', receipt_sha == provenance['sourceRepairReceipt']['sha256'])
    check('revision_and_slides_physical', REV.is_dir() and not reparse(REV) and not reparse(REV / 'slides'))
    check('old_slides_junction_identity_preserved', (OLD / 'slides').is_dir() and reparse(OLD / 'slides') and any(row['relative'] == 'slides' and row['kind'] == 'reparse_point' for row in old_before))
    frozen = []
    for name in FROZEN:
        a, b = OLD / name, REV / name
        frozen.append({'name': name, 'old_sha256': sha(a), 'revision_sha256': sha(b),
                       'preparation_sha256': provenance['frozenInputs'][name]['sha256'],
                       'regular_physical_revision_copy': b.is_file() and not reparse(b) and b.stat().st_ino != a.stat().st_ino})
    report['frozenFiles'] = frozen
    check('eight_frozen_inputs_byte_identical_and_physically_copied', all(row['old_sha256'] == row['revision_sha256'] == row['preparation_sha256'] and row['regular_physical_revision_copy'] for row in frozen))
    trees = {}
    for folder, key in [('audio', 'audioTree'), ('local_asr', 'asrTree')]:
        a, b = inventory(OLD / folder), inventory(REV / folder)
        physical = all((OLD / folder / row['relative']).stat().st_ino != (REV / folder / row['relative']).stat().st_ino for row in a)
        trees[folder] = {'oldFileCount': len(a), 'revisionFileCount': len(b),
                         'oldTreeSha256': records_sha(a), 'revisionTreeSha256': records_sha(b),
                         'preparationTreeSha256': provenance[key]['treeSha256'], 'allIndependentPhysicalFiles': physical, 'files': b}
        check(folder + '_full_tree_byte_identical_and_physical', a == b and records_sha(a) == provenance[key]['treeSha256'] and physical)
    report['directoryTrees'] = trees
    spec = read(REV / 'script.json')
    ids = [s['id'] for s in spec['segments']]
    voice = read(REV / 'voice_state.json')
    asr = read(REV / 'local_asr/local_asr_report.json')
    check('all33pages_and78_frozen_segments_identical', sha(REV / 'script.json') == SPEC_SHA and spec['course'] == '大学物理1' and spec['lessonNo'] == 12 and spec['scopePages'] == PAGES and len(ids) == len(set(ids)) == 78)
    check('ASR78of78_complete_no_missing_and_input_unchanged', asr['complete_for_frozen_spec'] is True and asr['tested_segments'] == 78 and asr['missing_segment_ids'] == [] and asr['spec_sha256'] == SPEC_SHA and asr['source_audio_and_frozen_spec_unchanged'] is True and [Path(p).stem for p in asr['segment_results']] == ids)
    check('ASR_existing_candidate_review_retained', asr.get('candidate_count', 0) == 4 and (REV / 'local_asr/candidate_review.md').is_file() and asr.get('any_confirmed_tts_defect') is not True)
    segment_checks = []
    for s in spec['segments']:
        sid = s['id']
        audio_sha = sha(REV / 'audio' / (sid + '.wav'))
        r = read(REV / 'local_asr' / (sid + '.json'))
        v = voice['segments'][sid]
        segment_checks.append({'id': sid, 'sha256': audio_sha,
                               'matches_state_ASR_and_script': v['status'] == 'completed' and v['sha256'] == audio_sha == r['audio_sha256'] and r['expected_text'] == s['spokenText']})
    check('all78_WAV_state_ASR_expected_text_hashes_match', all(r['matches_state_ASR_and_script'] for r in segment_checks))
    check('audio_tree_has_exactly78_expected_WAVs', sorted(Path(r['relative']).stem for r in trees['audio']['files'] if r['relative'].endswith('.wav')) == sorted(ids))
    report['segmentChecks'] = segment_checks
    timeline, captions = read(REV / 'timeline.json'), read(REV / 'captions.json')
    check('timeline_audio_and_caption_source_hashes_match', timeline['combinedAudioSha256'] == sha(REV / 'narration.wav') and captions['sourceTimelineSha256'] == sha(REV / 'timeline.json') and [s['id'] for s in timeline['segments']] == ids)
    baseline, revised = read(OLD / 'source_hashes.json'), read(REV / 'source_hashes.json')
    source = Path(baseline['lesson.md']['path']).resolve().parent
    check('receipt_and_fivecore_source_identity_exact', Path(receipt['publicRoot']).resolve() == source and set(baseline) == set(revised) == set(CORE))
    receipt_rows = []
    for e in receipt['files']:
        p, backup = Path(e['path']), Path(receipt['backupDirectory']) / e['relative']
        receipt_rows.append({'relative': e['relative'], 'before_sha256': sha(backup), 'after_sha256': sha(p),
                             'receipt_matches': sha(backup) == e['beforeSha256'] and sha(p) == e['sha256'] and p.resolve() == (source / e['relative']).resolve()})
    check('exact_three_repaired_source_receipt_hashes_match', {r['relative'] for r in receipt_rows} == {'lesson.pdf', 'lesson.pptx', 'assets/slide-08.svg'} and all(r['receipt_matches'] for r in receipt_rows))
    report['sourceReceiptFiles'] = receipt_rows
    core_rows = []
    for name in CORE:
        before = baseline[name]['sha256']
        current = sha(Path(revised[name]['path']))
        backup_sha = sha(Path(receipt['backupDirectory']) / name)
        core_rows.append({'name': name, 'before_sha256': before, 'current_sha256': current,
                          'backup_sha256': backup_sha, 'revision_source_sha256': revised[name]['sha256'],
                          'matches_expected': Path(revised[name]['path']).resolve() == source / name and backup_sha == before and current == revised[name]['sha256'] and ((current == before) == (name not in {'lesson.pdf', 'lesson.pptx'}))})
    check('five_core_new_hashes_legal_three_nonvisual_unchanged', all(r['matches_expected'] for r in core_rows))
    check('new_source_hashes_exactly_match_preparation_record', revised == provenance['repairedFiveCore'] and baseline == provenance['originalFiveCoreBaseline'])
    check('old_source_hashes_record_unchanged', sha(OLD / 'source_hashes.json') == provenance['originalSourceHashesFile']['sha256'])
    report['fiveCoreChecks'] = core_rows
    check('root_source_visual_receipt_bound_not_video_pass', sha(REPAIR / 'root_visual_review.json') == receipt['rootVisualReviewSha256'] and read(REPAIR / 'root_visual_review.json')['passed'] is True)
    old_pngs = {r['page']: r for r in provenance['oldSlides']}
    repaired = provenance['repairedPagesRendered'][0]
    scratch = REPAIR / 'independent_revision_audit_render'
    scratch.mkdir(exist_ok=True)
    if reparse(scratch):
        raise ValueError('Independent render scratch must be physical')
    fresh_png = scratch / 'page-011.png'
    if fresh_png.exists():
        raise ValueError('Independent render already exists; do not silently reuse')
    command = [str(POPPLER), '-f', '11', '-l', '11', '-singlefile', '-scale-to-x', '1920',
               '-scale-to-y', '1080', '-png', str(source / 'lesson.pdf'), str(fresh_png.with_suffix(''))]
    subprocess.run(command, check=True, capture_output=True, timeout=120)
    slides = []
    for p in PAGES:
        a, b = OLD / 'slides' / f'page-{p:03d}.png', REV / 'slides' / f'page-{p:03d}.png'
        ah, bh = sha(a), sha(b)
        slides.append({'page': p, 'old_sha256': ah, 'revision_sha256': bh,
                       'dimensions': png_size(b), 'physical_independent_copy_or_render': not reparse(b) and a.stat().st_ino != b.stat().st_ino,
                       'old_matches_frozen': ah == old_pngs[p]['sha256'], 'correct_changed_relationship': (ah != bh) == (p == 11)})
    check('physical33PNGs_only11_changed_other32_byte_identical', len(list((REV / 'slides').glob('page-*.png'))) == 33 and all(r['physical_independent_copy_or_render'] and r['old_matches_frozen'] and r['correct_changed_relationship'] and r['dimensions'] == [1920, 1080] for r in slides))
    check('page11_independent_Poppler_matches_current_PDF_and_revision', sha(fresh_png) == sha(REV / 'slides/page-011.png') == repaired['new_sha256'] and repaired['source_pdf_sha256'] == revised['lesson.pdf']['sha256'] and png_size(fresh_png) == [1920, 1080])
    report['slideChecks'] = slides
    report['independentRender'] = {'path': str(fresh_png), 'sha256': sha(fresh_png), 'command': command, 'rendererSha256': sha(POPPLER)}
    check('old_video_and_old_video_report_unchanged', sha(OLD / 'lesson-full.mp4') == VIDEO_SHA == provenance['oldVideo']['privateSha256'] and sha(OLD / 'full_video_report.json') == provenance['oldVideo']['oldReportSha256'])
    public_video = Path(provenance['oldVideo']['publicPath'])
    check('old_public_video_presence_and_hash_unchanged', (sha(public_video) if public_video.is_file() else None) == provenance['oldVideo']['publicSha256'])
    movie_rows = []
    for m in read(REV / 'media_manifest.json')['media']:
        movie_rows.append({'page': m['page'], 'path': m['file'], 'sha256': sha(Path(m['file'])), 'matches_manifest': sha(Path(m['file'])) == m['sourceSha256']})
    check('all_physical_model_movies_unchanged', all(r['matches_manifest'] for r in movie_rows))
    report['movieChecks'] = movie_rows
    check('old_work_all_nonrevision_bytes_and_junctions_unchanged_during_audit', original_snapshot() == old_before)
    check('receipt_provenance_and_frozen_inputs_still_unchanged', sha(RECEIPT) == receipt_sha and sha(REV / 'revision_provenance.json') == provenance_sha and all(sha(REV / r['name']) == r['revision_sha256'] for r in frozen))
    report.update({'passed': not report['failures'], 'finishedAtUtc': datetime.now(timezone.utc).isoformat(),
                   'sourceRepairReceiptSha256': receipt_sha, 'revisionProvenanceSha256': provenance_sha,
                   'oldNonRevisionTreeSha256': records_sha(old_before),
                   'limitations': 'Input/evidence/physical-copy/PDF-render identity only; no new MP4 validation or visual/listening pass is granted.'})
    with output.open('x', encoding='utf-8', newline='\n') as stream:
        stream.write(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'passed': report['passed'], 'checks': len(report['checks']), 'failures': report['failures'],
                      'frozenFiles': len(frozen), 'segments': len(ids), 'audioTreeFiles': trees['audio']['oldFileCount'],
                      'ASRTreeFiles': trees['local_asr']['oldFileCount'], 'unchangedPages': 32, 'changedPages': [11],
                      'audit': str(output), 'independentRender': str(fresh_png)}, ensure_ascii=False))
    if not report['passed']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()

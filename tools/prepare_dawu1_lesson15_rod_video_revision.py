"""Prepare only the lesson-15 rod-field-direction video revision after source publication.

No TTS, network, encoding, public write, index update or old-input modification
is performed. The only output is a new physical private directory:
short_segments/lesson15/revisions/rod_field_direction_20261023.

Run only after root has really published the corrected public asset/PDF/PPTX.
Required explicit receipt basename: source_publication_receipt.json, with:
  {"status":"published", "passed":true, "lessonNo":15,
   "publicRoot":".../new" or the exact lesson-15 directory,
   "changedPages":[23],
   "files":[{"relative" or absolute "path":".../lesson.pdf",
             "beforeSha256":"original", "sha256":"published"},
            {same fields for lesson.pptx},
            {same fields for assets/slide-18-question.svg}]}

All three receipt before hashes are pinned to the inspected original version.
All 81 WAVs, script, timeline, captions, SRT and complete local ASR evidence are
copied byte-identically. The 33-slide directory is physical; only page 23 is
rendered again from the published PDF. The other 32 PNGs are independent copies.
There is no overwrite/cleanup option. An interrupted .preparing directory is
retained for root inspection, never deleted or silently reused.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import struct
import subprocess


WORKSPACE = Path(__file__).resolve().parents[1]
OLD_WORK = (WORKSPACE / 'tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson15').resolve()
PUBLIC_ROOT = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new').resolve()
SOURCE_DIR = PUBLIC_ROOT / '大学物理1和2' / '大学物理1' / '15_电磁感应基本定律与动生电动势'
REVISION_NAME = 'rod_field_direction_20261023'
PAGES = tuple(range(1, 34))
CHANGED = (23,)
SEGMENT_COUNT = 81
CORE = ('lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf')
UNCHANGED_CORE = ('lesson.md', '逐字稿.md', '逐字稿.pdf')
CHANGED_SOURCE = ('lesson.pdf', 'lesson.pptx', 'assets/slide-18-question.svg')
COPY_FILES = ('script.json', 'timeline.json', 'captions.json', '字幕.srt', 'narration.wav',
              'media_manifest.json', 'narration_review.json', 'voice_state.json')
COPY_DIRS = ('audio', 'local_asr')
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
ORIGINAL_CORE = {
    'lesson.md': 'f54a36bfc0df8b791c69b7fb763aec0e4a6f441554c7e9440b67893244830300',
    'lesson.pdf': 'e445ccf758cca5f93e591a4f5f1696a8ec0aa3f77059073c0b08a9c6cbec1537',
    'lesson.pptx': 'd121120eeedec2b8f3253f0edc4840ffa2eb1a001c9610fa909dbfce6c6c85d9',
    '逐字稿.md': '30f662f2115ea2ec221502767b47b298565da783473c530dca9181815e47738b',
    '逐字稿.pdf': '284c81849ed61e9827c26fd881e7e1cdca8746ffb0493fdfb7007b57a3473eaa',
}
ORIGINAL_ASSET_SHA = '28e2b953ae04180d5b5d08f5c3706c2b3f05540560fede79f9e62735c07f3c9a'
ORIGINAL_SPEC_SHA = '4cbe7302bf040c2df220a56b9bbef611b923bc8502947599970ed33654bb1c63'
# The TTS checkpoint hashes JSON.stringify(parsedSpec), not the pretty file bytes.
ORIGINAL_VOICE_CANONICAL_SPEC_SHA = '47359ab61b573f9c6046b27c936f585210afe0688e405932cdb931273793a7fb'
ORIGINAL_VIDEO_SHA = '18739246f7666a105a6d2893326f9b95bf93ac20cc75debf40340ae465c16057'


def sha(p: Path) -> str:
    h = hashlib.sha256()
    with p.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def json_read(p: Path):
    return json.loads(p.read_text(encoding='utf-8'))


def new_json(p: Path, data):
    with p.open('x', encoding='utf-8', newline='\n') as stream:
        stream.write(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def reparse(p: Path) -> bool:
    if os.name == 'nt':
        return bool(p.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)
    return p.is_symlink()


def rel(p: Path, root: Path) -> str:
    return p.relative_to(root).as_posix()


def records_sha(rows) -> str:
    text = json.dumps(rows, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def physical_inventory(root: Path):
    if not root.is_dir() or reparse(root):
        raise ValueError(f'Copy tree must be a physical directory: {root}')
    rows = []
    for parent, dirs, files in os.walk(root, followlinks=False):
        parent = Path(parent)
        for name in dirs:
            if reparse(parent / name):
                raise ValueError(f'Linked copy subdirectory forbidden: {parent / name}')
        for name in files:
            p = parent / name
            if reparse(p) or not p.is_file():
                raise ValueError(f'Linked/non-regular copy file forbidden: {p}')
            rows.append({'relative': rel(p, root), 'bytes': p.stat().st_size, 'sha256': sha(p)})
    return sorted(rows, key=lambda row: row['relative'])


def old_tree_snapshot():
    """Do not follow original slide junction; separately hash its 33 PNGs."""
    rows = []
    def walk(folder):
        for p in sorted(folder.iterdir(), key=lambda x: x.name):
            relative = rel(p, OLD_WORK)
            if relative == 'revisions':
                continue
            if reparse(p):
                rows.append({'relative': relative, 'kind': 'reparse_point', 'target': os.readlink(p)})
            elif p.is_dir():
                rows.append({'relative': relative, 'kind': 'directory'})
                walk(p)
            elif p.is_file():
                rows.append({'relative': relative, 'kind': 'file', 'bytes': p.stat().st_size, 'sha256': sha(p)})
            else:
                raise ValueError(f'Unexpected old input entry: {p}')
    walk(OLD_WORK)
    return rows


def png_size(p: Path):
    with p.open('rb') as stream:
        header = stream.read(24)
    if len(header) != 24 or header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise ValueError(f'Invalid PNG: {p}')
    return struct.unpack('>II', header[16:24])


def check_receipt(receipt_path, baseline):
    receipt = json_read(receipt_path)
    if receipt_path.name != 'source_publication_receipt.json':
        raise ValueError('Explicit source_publication_receipt.json required; no inferred latest receipt')
    if receipt.get('status') != 'published' or receipt.get('passed') is not True:
        raise ValueError('Source receipt must confirm actual published status and passed=true')
    if receipt.get('lessonNo') != 15 or receipt.get('changedPages') != list(CHANGED):
        raise ValueError('Receipt must explicitly scope lessonNo=15 and changedPages=[23]')
    receipt_root_text = receipt.get('publicRoot')
    if not receipt_root_text or Path(receipt_root_text).resolve() not in (PUBLIC_ROOT, SOURCE_DIR):
        raise ValueError('Receipt publicRoot must be exact lesson directory or scoped new root')
    receipt_root = Path(receipt_root_text).resolve()
    entries = {}
    expected_paths = {SOURCE_DIR / name for name in CHANGED_SOURCE}
    for row in receipt.get('files', []):
        if 'path' in row:
            p = Path(row['path'])
            if not p.is_absolute():
                raise ValueError('Receipt path must be absolute')
        elif 'relative' in row:
            p = Path(row['relative'])
            if p.is_absolute() or '..' in p.parts:
                raise ValueError('Unsafe receipt relative path')
            p = receipt_root / p
        else:
            raise ValueError('Each receipt file needs path or relative')
        p = p.resolve()
        if p not in expected_paths or p in entries:
            raise ValueError(f'Unexpected/duplicate source publication target: {p}')
        before = ORIGINAL_ASSET_SHA if p == SOURCE_DIR / 'assets/slide-18-question.svg' else ORIGINAL_CORE[p.name]
        after = row.get('sha256', '')
        if row.get('beforeSha256', '').lower() != before:
            raise ValueError(f'Receipt before hash differs from original inspected version: {p}')
        if not re.fullmatch(r'[0-9a-fA-F]{64}', after) or after.lower() == before:
            raise ValueError(f'Each repaired source must have a distinct valid after hash: {p}')
        # Public sources live in OneDrive: cloud-backed regular files also carry
        # FILE_ATTRIBUTE_REPARSE_POINT. Read them normally after exact resolved-
        # path validation; do not confuse that attribute with a writable junction.
        if not p.is_file() or sha(p) != after.lower():
            raise ValueError(f'Actual published source does not match successful receipt: {p}')
        entries[p] = {'path': str(p), 'beforeSha256': before, 'sha256': after.lower()}
    if set(entries) != expected_paths:
        raise ValueError('Receipt must cover exactly PDF, PPTX and assets/slide-18-question.svg')
    repaired = {}
    for name in CORE:
        p = SOURCE_DIR / name
        if Path(baseline[name]['path']).resolve() != p or baseline[name]['sha256'] != ORIGINAL_CORE[name]:
            raise ValueError(f'Original five-core frozen baseline mismatch: {name}')
        actual = sha(p)
        if name in UNCHANGED_CORE and actual != ORIGINAL_CORE[name]:
            raise ValueError(f'Non-visual source core must remain byte-identical: {name}')
        if name not in UNCHANGED_CORE and actual != entries[p]['sha256']:
            raise ValueError(f'Published visual core receipt mismatch: {name}')
        repaired[name] = {'path': baseline[name]['path'], 'sha256': actual}
    return receipt, repaired, sorted(entries.values(), key=lambda row: row['path'])


def prepare(args):
    # No destination exists or is created until every read-only gate has passed.
    receipt_path = args.repair_receipt.resolve(strict=True)
    if not receipt_path.is_file() or reparse(receipt_path):
        raise ValueError('Explicit physical source publication receipt required')
    if OLD_WORK.name != 'lesson15' or not OLD_WORK.is_dir() or reparse(OLD_WORK):
        raise ValueError('Exact physical original lesson-15 work directory required')
    final = OLD_WORK / 'revisions' / REVISION_NAME
    staging = final.with_name(final.name + '.preparing')
    for p in (final, staging):
        if p.exists() or p.is_symlink():
            raise ValueError(f'Refusing to replace existing preparation output: {p}')
    if final.parent.exists() and (not final.parent.is_dir() or reparse(final.parent)):
        raise ValueError('Revision parent must be physical, never a junction')
    if final.resolve() != OLD_WORK / 'revisions' / REVISION_NAME:
        raise ValueError('Resolved revision destination escaped exact scoped child')
    baseline_path = OLD_WORK / 'source_hashes.json'
    baseline = json_read(baseline_path)
    if set(baseline) != set(CORE):
        raise ValueError('Original source baseline must contain exactly five core files')
    spec_path = OLD_WORK / 'script.json'
    if sha(spec_path) != ORIGINAL_SPEC_SHA:
        raise ValueError('81-segment frozen lesson-15 spec changed')
    spec = json_read(spec_path)
    if (spec.get('course') != '大学物理1' or spec.get('lessonNo') != 15
            or spec.get('fullLesson') is not True or spec.get('scopePages') != list(PAGES)
            or len(spec.get('segments', [])) != SEGMENT_COUNT):
        raise ValueError('Only original full 33-page, 81-segment lesson 15 is in scope')
    ids = [s['id'] for s in spec['segments']]
    if len(set(ids)) != SEGMENT_COUNT or any(not re.fullmatch(r'p\d{2}-\d{2}(?:-[a-z])?', item) for item in ids):
        raise ValueError('Frozen segment identifiers are duplicate or unsafe')
    if (Path(spec['sourceLessonPath']).resolve() != SOURCE_DIR / 'lesson.md'
            or Path(spec['sourceTranscriptPath']).resolve() != SOURCE_DIR / '逐字稿.md'):
        raise ValueError('Frozen spec is not bound to exact public lesson-15 source')
    receipt, repaired, receipt_files = check_receipt(receipt_path, baseline)
    receipt_sha = sha(receipt_path)
    poppler = args.pdftoppm.resolve(strict=True)
    if not poppler.is_file() or reparse(poppler):
        raise ValueError('Explicit physical local Poppler renderer required')
    pdfinfo = poppler.with_name('pdfinfo.exe' if os.name == 'nt' else 'pdfinfo')
    if not pdfinfo.is_file():
        raise ValueError('Matching adjacent Poppler pdfinfo required')
    info = subprocess.run([str(pdfinfo), str(SOURCE_DIR / 'lesson.pdf')], capture_output=True, check=True, timeout=60)
    page_match = re.search(r'^Pages:\s+(\d+)\s*$', info.stdout.decode('utf-8', errors='replace'), re.M)
    if not page_match or int(page_match[1]) != len(PAGES):
        raise ValueError('Published repaired PDF must contain exactly 33 pages')
    old_snapshot = old_tree_snapshot()
    inputs = {name: {'path': str(OLD_WORK / name), 'bytes': (OLD_WORK / name).stat().st_size,
                     'sha256': sha(OLD_WORK / name)} for name in COPY_FILES}
    trees = {name: physical_inventory(OLD_WORK / name) for name in COPY_DIRS}
    old_slides = []
    if sorted(p.name for p in (OLD_WORK / 'slides').glob('page-*.png')) != [f'page-{p:03d}.png' for p in PAGES]:
        raise ValueError('Original slide directory must contain exactly pages 001-033')
    for page in PAGES:
        p = OLD_WORK / 'slides' / f'page-{page:03d}.png'
        if not p.is_file() or png_size(p) != (1920, 1080):
            raise ValueError(f'Original page {page} must be a complete 1920x1080 PNG')
        old_slides.append({'page': page, 'path': str(p), 'sha256': sha(p)})
    report_path = OLD_WORK / 'full_video_report.json'
    report = json_read(report_path)
    checks = report.get('checks', {})
    if (report.get('passed') is not True or len(checks) != 11 or any(v is not True for v in checks.values())
            or report.get('scopePages') != list(PAGES)):
        raise ValueError('Original completed video must have all 11 structural checks passed and all 33 pages')
    for name, key in [('script.json', 'script'), ('timeline.json', 'timeline'), ('captions.json', 'captions'),
                      ('narration.wav', 'narration'), ('media_manifest.json', 'manifest')]:
        if report.get('sourceHashes', {}).get(key) != inputs[name]['sha256']:
            raise ValueError(f'Original report no longer binds the frozen input: {name}')
    if [(r['page'], r['sha256']) for r in report.get('sourceSlides', [])] != [(r['page'], r['sha256']) for r in old_slides]:
        raise ValueError('Original 33 PNGs no longer match original video report')
    timeline = json_read(OLD_WORK / 'timeline.json')
    if timeline.get('combinedAudioSha256') != inputs['narration.wav']['sha256']:
        raise ValueError('Frozen combined audio hash differs from timeline')
    if [s['id'] for s in timeline.get('segments', [])] != ids:
        raise ValueError('Frozen timeline/spec segment order differs')
    for s, t in zip(spec['segments'], timeline['segments']):
        if any(t.get(k) != s.get(k) for k in ('page', 'title', 'spokenText', 'captionText', 'sourceNarrationSha256')):
            raise ValueError(f'Timeline/spec content mismatch: {s["id"]}')
    captions = json_read(OLD_WORK / 'captions.json')
    if captions.get('sourceTimelineSha256') != inputs['timeline.json']['sha256']:
        raise ValueError('Frozen caption source timeline hash mismatch')
    voice = json_read(OLD_WORK / 'voice_state.json')
    if voice.get('specSha') != ORIGINAL_VOICE_CANONICAL_SPEC_SHA or set(voice.get('segments', {})) != set(ids):
        raise ValueError('Voice-state spec/81-segment coverage mismatch')
    asr_path = OLD_WORK / 'local_asr/local_asr_report.json'
    asr = json_read(asr_path)
    if (asr.get('complete_for_frozen_spec') is not True or asr.get('tested_segments') != SEGMENT_COUNT
            or asr.get('spec_sha256') != ORIGINAL_SPEC_SHA or asr.get('missing_segment_ids') != []
            or asr.get('any_confirmed_tts_defect') is True):
        raise ValueError('Complete immutable ASR coverage with no confirmed TTS defect required')
    if [Path(p).stem for p in asr.get('segment_results', [])] != ids:
        raise ValueError('Original ASR coverage order differs from frozen spec')
    if asr.get('candidate_count', 0) and not (OLD_WORK / 'local_asr/candidate_review.md').is_file():
        raise ValueError('Existing ASR warnings require retained root candidate-review evidence')
    if sorted(Path(r['relative']).stem for r in trees['audio'] if r['relative'].endswith('.wav')) != sorted(ids):
        raise ValueError('Original audio tree must contain exactly all 81 expected WAVs')
    for s in spec['segments']:
        p = OLD_WORK / 'audio' / (s['id'] + '.wav')
        digest = sha(p)
        state = voice['segments'][s['id']]
        row = json_read(OLD_WORK / 'local_asr' / (s['id'] + '.json'))
        if (state.get('status') != 'completed' or state.get('sha256') != digest
                or row.get('audio_sha256') != digest or row.get('expected_text') != s['spokenText']):
            raise ValueError(f'Frozen WAV/state/ASR input mismatch: {s["id"]}')
    media_inputs = []
    for m in json_read(OLD_WORK / 'media_manifest.json').get('media', []):
        p = Path(m['file']).resolve()
        if not p.is_relative_to(SOURCE_DIR) or sha(p) != m['sourceSha256']:
            raise ValueError('Existing physical movie differs from frozen manifest')
        media_inputs.append({'path': str(p), 'sha256': m['sourceSha256']})
    old_video = OLD_WORK / 'lesson-full.mp4'
    if sha(old_video) != ORIGINAL_VIDEO_SHA or report.get('outputSha256') != ORIGINAL_VIDEO_SHA:
        raise ValueError('Inspected original lesson-15 video changed')
    stem = spec.get('outputStem', '')
    if not stem or re.search(r'[<>:"/\\|?*]', stem) or stem in {'.', '..'}:
        raise ValueError('Unsafe frozen public video stem')
    public_video = SOURCE_DIR / '教学视频' / (stem + '.mp4')
    public_video_sha = sha(public_video) if public_video.is_file() else None
    if public_video_sha is not None and public_video_sha != ORIGINAL_VIDEO_SHA:
        raise ValueError('A different public lesson video exists; root must resolve baseline')

    # Every precondition above is read-only. Only this new private child is written.
    final.parent.mkdir(exist_ok=True)
    staging.mkdir()
    if reparse(staging):
        raise ValueError('New preparation staging unexpectedly became a reparse point')
    copied = []
    def copy_file(src, dest, expected_sha):
        if dest.exists() or dest.is_symlink():
            raise ValueError(f'Refusing to replace any preparation output: {dest}')
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest, follow_symlinks=True)
        if reparse(dest) or sha(dest) != expected_sha:
            raise ValueError(f'Independent physical copy differs: {dest}')
        copied.append({'relative': rel(dest, staging), 'source': str(src), 'sha256': expected_sha,
                       'bytes': dest.stat().st_size, 'method': 'independent physical copy, no hardlink/junction'})
    for name in COPY_FILES:
        copy_file(OLD_WORK / name, staging / name, inputs[name]['sha256'])
    for name in COPY_DIRS:
        (staging / name).mkdir()
        for row in trees[name]:
            copy_file(OLD_WORK / name / row['relative'], staging / name / row['relative'], row['sha256'])
    slides = staging / 'slides'
    slides.mkdir()
    rendered = []
    for row in old_slides:
        page = row['page']
        dest = slides / f'page-{page:03d}.png'
        if page not in CHANGED:
            copy_file(Path(row['path']), dest, row['sha256'])
            continue
        command = [str(poppler), '-f', str(page), '-l', str(page), '-singlefile',
                   '-scale-to-x', '1920', '-scale-to-y', '1080', '-png',
                   str(SOURCE_DIR / 'lesson.pdf'), str(dest.with_suffix(''))]
        result = subprocess.run(command, capture_output=True, timeout=120)
        if result.returncode:
            raise RuntimeError(f'Poppler page {page} failed: {result.stderr.decode("utf-8", errors="replace")[:1200]}')
        if not dest.is_file() or reparse(dest) or png_size(dest) != (1920, 1080):
            raise ValueError('Repaired page 23 must be a physical full-size 1920x1080 PNG')
        new_sha = sha(dest)
        if new_sha == row['sha256']:
            raise ValueError('Repaired page 23 is byte-identical to old PNG; root review required')
        rendered.append({'page': page, 'relative': rel(dest, staging), 'old_sha256': row['sha256'],
                         'new_sha256': new_sha, 'dimensions': [1920, 1080],
                         'source_pdf_sha256': repaired['lesson.pdf']['sha256'],
                         'renderer': str(poppler), 'renderer_sha256': sha(poppler), 'command': command})
    if len(list(slides.glob('page-*.png'))) != len(PAGES) or reparse(slides):
        raise ValueError('Revision slides must be a physical directory containing exactly 33 PNGs')
    if old_tree_snapshot() != old_snapshot:
        raise ValueError('Original non-revision work tree changed concurrently; retain staging for root')
    if any(sha(Path(row['path'])) != row['sha256'] for row in old_slides):
        raise ValueError('An original slide target changed during preparation')
    if any(physical_inventory(OLD_WORK / name) != trees[name] for name in COPY_DIRS):
        raise ValueError('Original audio/ASR evidence changed during preparation')
    if sha(receipt_path) != receipt_sha:
        raise ValueError('Source publication receipt changed during preparation')
    _, rechecked_core, rechecked_files = check_receipt(receipt_path, baseline)
    if rechecked_core != repaired or rechecked_files != receipt_files:
        raise ValueError('Published repaired source changed during rendering')
    if any(sha(Path(row['path'])) != row['sha256'] for row in media_inputs):
        raise ValueError('Physical movie changed during preparation')
    if (sha(public_video) if public_video.is_file() else None) != public_video_sha:
        raise ValueError('Public video appeared/changed concurrently')
    new_json(staging / 'source_hashes.json', repaired)
    new_json(staging / 'revision_provenance.json', {
        'schema_version': 1, 'status': 'prepared_pending_fresh_encode_and_visual_review',
        'course': '大学物理1', 'lessonNo': 15, 'revision': REVISION_NAME,
        'createdAtUtc': datetime.now(timezone.utc).isoformat(), 'oldWork': str(OLD_WORK), 'newWork': str(final),
        'sourceRepairReceipt': {'path': str(receipt_path), 'sha256': receipt_sha, 'status': receipt['status'],
                                'passed': receipt['passed'], 'verifiedScopedFiles': receipt_files},
        'originalSourceHashesFile': {'path': str(baseline_path), 'sha256': sha(baseline_path)},
        'originalFiveCoreBaseline': baseline, 'repairedFiveCore': repaired,
        'unchangedCoreNames': list(UNCHANGED_CORE), 'changedCoreNames': ['lesson.pdf', 'lesson.pptx'],
        'oldVideo': {'privatePath': str(old_video), 'privateSha256': ORIGINAL_VIDEO_SHA,
                     'publicPath': str(public_video), 'publicSha256': public_video_sha,
                     'oldReportPath': str(report_path), 'oldReportSha256': sha(report_path), 'copiedIntoRevision': False},
        'frozenInputs': inputs, 'copiedByteIdenticalInputs': copied, 'frozenSegmentCount': SEGMENT_COUNT,
        'audioTree': {'fileCount': len(trees['audio']), 'treeSha256': records_sha(trees['audio']), 'allBytesPreserved': True},
        'asrTree': {'fileCount': len(trees['local_asr']), 'treeSha256': records_sha(trees['local_asr']),
                     'reportSha256': sha(asr_path), 'segmentCount': SEGMENT_COUNT, 'copiedUnchanged': True,
                     'inheritedAbsolutePathsStillPointToIdenticalOriginalInputs': True},
        'physicalMoviesUnchanged': media_inputs, 'oldSlides': old_slides, 'changedPages': list(CHANGED),
        'unchangedPagesCopied': [p for p in PAGES if p not in CHANGED], 'repairedPagesRendered': rendered,
        'newSlidesArePhysicalDirectory': True, 'oldTreeSnapshotSha256': records_sha(old_snapshot),
        'oldTreeHashScope': 'All original non-revision regular files and link/directory identities; 33 original slide targets separately rechecked',
        'oldWorkInputsVideoAsrAndSlidesUnchanged': True, 'frozenJsonAbsolutePathsRetainedUnmodified': True,
        'excludedFromCopy': ['old MP4', 'old video reports', 'old visual findings/pass', 'encoder/cache directories', 'public indexes'],
        'encodingStarted': False, 'remoteTtsCalls': 0, 'audioUploads': 0, 'publicFileWrites': 0,
        'indexModified': False, 'visualReviewPassed': False,
        'rootActionRequired': 'Fresh encode and all automated checks, then actual new visual review before any publication. No old visual pass inherited.'
    })
    if final.exists():
        raise ValueError('Final revision appeared concurrently; refusing replacement')
    staging.rename(final)
    print(json.dumps({'status': 'prepared_pending_fresh_encode_and_visual_review', 'work': str(final),
                      'copiedUnchangedPages': 32, 'renderedChangedPages': [23], 'frozenSegmentsPreserved': SEGMENT_COUNT,
                      'oldWorkUnchanged': True, 'encodingStarted': False, 'ttsCalls': 0, 'publicWrites': 0}, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--repair-receipt', type=Path, required=True,
                        help='Explicit successful source_publication_receipt.json after actual root publication')
    parser.add_argument('--pdftoppm', type=Path, default=POPPLER,
                        help='Explicit local Poppler renderer; matching pdfinfo must be adjacent')
    prepare(parser.parse_args())

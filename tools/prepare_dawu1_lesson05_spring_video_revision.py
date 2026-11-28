"""Prepare, but never encode/publish, the lesson-05 spring-centering video revision.

This tool is deliberately scope-locked. It will only create the new physical
directory short_segments/lesson05/revisions/spring_center_20261023. The original
work directory, its slides junction, published files, narration and frozen text
are read-only inputs. No TTS, network, encoder, publisher or index tool is called.

Required --repair-receipt schema (a successful source-repair publication):
  {"status":"published", "passed":true, "publicRoot":".../new",
   "changedPages":[20,21,23,24],
   "files":[{"relative":".../lesson.pdf", "beforeSha256":"...", "sha256":"..."},
            {"relative":".../lesson.pptx", "beforeSha256":"...", "sha256":"..."}]}
Absolute "path" instead of "relative" is accepted. Additional scoped asset
records are checked, not copied. PDF/PPTX before hashes must match the original
frozen source_hashes.json; current public after hashes must match the receipt.
The other three core files must remain byte-identical to the original baseline.

There is no overwrite or cleanup mode. Validation happens before new directories
are created; after an interrupted run, its .preparing directory is retained for
inspection and a later run refuses to overwrite it.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import struct
import subprocess
from datetime import datetime, timezone

OLD_WORK = Path('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson05').resolve()
PUBLIC_ROOT = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new').resolve()
REVISION_NAME = 'spring_center_20261023'
CHANGED = (20, 21, 23, 24)
PAGES = tuple(range(1, 31))
CORE = ('lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf')
UNCHANGED_CORE = ('lesson.md', '逐字稿.md', '逐字稿.pdf')
COPY_FILES = ('script.json', 'timeline.json', 'captions.json', '字幕.srt', 'narration.wav',
              'media_manifest.json', 'narration_review.json', 'voice_state.json')
COPY_DIRS = ('local_asr', 'audio')
POPPLER = Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')


def sha(p: Path) -> str:
    h = hashlib.sha256()
    with Path(p).open('rb') as f:
        for data in iter(lambda: f.read(1024 * 1024), b''):
            h.update(data)
    return h.hexdigest()


def json_read(p: Path):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def new_json(p: Path, value) -> None:
    # All output paths belong to the newly-created private staging directory.
    # Exclusive creation avoids replacing even our own existing evidence.
    with p.open('x', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def reparse(p: Path) -> bool:
    return bool(p.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT) if os.name == 'nt' else p.is_symlink()


def relative_display(p: Path, root: Path) -> str:
    return str(p.relative_to(root)).replace('\\', '/')


def digest_records(records) -> str:
    encoded = json.dumps(records, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(encoded).hexdigest()


def real_file_inventory(root: Path):
    """Do not follow links when copying audio/ASR trees."""
    if not root.is_dir() or reparse(root):
        raise ValueError(f'Copy input must be a physical directory, not a link/junction: {root}')
    rows = []
    for parent, dirs, files in os.walk(root, followlinks=False):
        parent = Path(parent)
        for name in dirs:
            if reparse(parent / name):
                raise ValueError(f'Unexpected linked copy subdirectory: {parent / name}')
        for name in files:
            p = parent / name
            if reparse(p) or not p.is_file():
                raise ValueError(f'Unexpected linked/non-regular copy input: {p}')
            rows.append({'relative': relative_display(p, root), 'bytes': p.stat().st_size, 'sha256': sha(p)})
    return sorted(rows, key=lambda x: x['relative'])


def old_tree_snapshot():
    """Hash all existing non-revision files; record, do not follow, junctions.

    The original slides junction is additionally verified file-by-file below.
    Excluding revisions is necessary because this tool only adds that new child.
    """
    rows = []
    def walk(folder: Path):
        for p in sorted(folder.iterdir(), key=lambda x: x.name):
            rel = relative_display(p, OLD_WORK)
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
                raise ValueError(f'Unexpected old-work entry: {p}')
    walk(OLD_WORK)
    return rows


def png_size(p: Path):
    with p.open('rb') as f:
        header = f.read(24)
    if len(header) != 24 or header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise ValueError(f'Invalid PNG: {p}')
    return struct.unpack('>II', header[16:24])


def check_receipt(receipt_path: Path, baseline, source_dir: Path):
    receipt = json_read(receipt_path)
    if receipt.get('passed') is not True or receipt.get('status') != 'published':
        raise ValueError('Explicit repair receipt must confirm status=published and passed=true')
    if receipt.get('lessonNo', 5) != 5:
        raise ValueError('Repair receipt is not for lesson 05')
    if receipt.get('changedPages') != list(CHANGED):
        raise ValueError('Repair receipt must explicitly limit changedPages to [20,21,23,24]')
    receipt_root = Path(receipt.get('publicRoot', '')).resolve()
    if not receipt.get('publicRoot') or receipt_root not in (PUBLIC_ROOT, source_dir):
        raise ValueError('Repair receipt publicRoot must be the scoped courseware root or exact lesson-05 directory')
    entries = {}
    scoped_receipt_files = []
    for item in receipt.get('files', []):
        if 'path' in item:
            p = Path(item['path'])
            if not p.is_absolute():
                raise ValueError('Receipt path must be absolute')
        elif 'relative' in item:
            relative = Path(item['relative'])
            if relative.is_absolute() or '..' in relative.parts:
                raise ValueError('Unsafe receipt relative path')
            p = receipt_root / relative
        else:
            raise ValueError('Receipt file record needs relative or absolute path')
        p = p.resolve()
        if not p.is_relative_to(PUBLIC_ROOT):
            raise ValueError('Receipt file escapes the public root')
        if not p.is_relative_to(source_dir):
            continue
        expected = item.get('sha256')
        if not isinstance(expected, str) or not re.fullmatch(r'[0-9a-fA-F]{64}', expected):
            raise ValueError('Missing valid after SHA-256 in scoped repair file record')
        if sha(p) != expected.lower():
            raise ValueError(f'Published repair file no longer matches receipt: {p}')
        if p in entries:
            raise ValueError(f'Duplicate scoped repair receipt path: {p}')
        entries[p] = item
        scoped_receipt_files.append({'path': str(p), 'sha256': expected.lower()})
    repaired = {}
    for name in CORE:
        p = Path(baseline[name]['path']).resolve()
        if p != source_dir / name:
            raise ValueError('Frozen source baseline contains an unexpected core path')
        actual = sha(p)
        if name in UNCHANGED_CORE:
            if actual != baseline[name]['sha256']:
                raise ValueError(f'Non-visual frozen core changed unexpectedly: {name}')
        else:
            item = entries.get(p)
            if not item or item.get('beforeSha256', '').lower() != baseline[name]['sha256']:
                raise ValueError(f'Receipt before SHA-256 must match original frozen {name}')
            if actual == baseline[name]['sha256']:
                raise ValueError(f'Repair receipt did not actually change {name}')
        repaired[name] = {'path': baseline[name]['path'], 'sha256': actual}
    return receipt, repaired, sorted(scoped_receipt_files, key=lambda x: x['path'])


def prepare(args):
    receipt_path = args.repair_receipt.resolve(strict=True)
    if not receipt_path.is_file() or receipt_path.suffix.lower() != '.json':
        raise ValueError('--repair-receipt must explicitly name an existing JSON publication receipt')
    if OLD_WORK.name != 'lesson05' or not OLD_WORK.is_dir():
        raise ValueError('Scoped original lesson-05 work directory is missing')
    final = OLD_WORK / 'revisions' / REVISION_NAME
    staging = final.with_name(final.name + '.preparing')
    if final.exists() or staging.exists() or final.is_symlink() or staging.is_symlink():
        raise ValueError('Refusing to overwrite final revision or existing preparation; inspect it manually')
    revisions = final.parent
    if revisions.exists() and (not revisions.is_dir() or reparse(revisions)):
        raise ValueError('Revision parent must be a physical directory, never a junction')
    if final.resolve() != OLD_WORK / 'revisions' / REVISION_NAME:
        raise ValueError('Unexpected resolved revision destination')
    baseline_path = OLD_WORK / 'source_hashes.json'
    baseline = json_read(baseline_path)
    if set(baseline) != set(CORE):
        raise ValueError('Original frozen baseline must contain exactly the five courseware core files')
    spec = json_read(OLD_WORK / 'script.json')
    if spec.get('course') != '大学物理1' or spec.get('lessonNo') != 5 or spec.get('fullLesson') is not True or spec.get('scopePages') != list(PAGES):
        raise ValueError('Only the original full 30-page college-physics-1 lesson 05 is in scope')
    source_dir = Path(baseline['lesson.md']['path']).resolve().parent
    if source_dir != PUBLIC_ROOT / '大学物理1和2' / '大学物理1' / '05_功、动能定理、功能原理与机械能守恒':
        raise ValueError('Unexpected public source lesson directory')
    if Path(spec['sourceLessonPath']).resolve() != source_dir / 'lesson.md' or Path(spec['sourceTranscriptPath']).resolve() != source_dir / '逐字稿.md':
        raise ValueError('Frozen spec is not bound to the expected public source files')
    receipt, repaired, receipt_files = check_receipt(receipt_path, baseline, source_dir)
    receipt_sha = sha(receipt_path)
    poppler = args.pdftoppm.resolve(strict=True)
    pdfinfo = poppler.with_name('pdfinfo.exe' if os.name == 'nt' else 'pdfinfo')
    if not pdfinfo.is_file():
        raise ValueError('Matching local Poppler pdfinfo is required')
    info = subprocess.run([str(pdfinfo), str(source_dir / 'lesson.pdf')], capture_output=True, check=True, timeout=60)
    count_match = re.search(r'^Pages:\s+(\d+)\s*$', info.stdout.decode('utf-8', errors='replace'), re.M)
    if not count_match or int(count_match[1]) != len(PAGES):
        raise ValueError('Repaired public PDF must still contain exactly 30 pages')
    old_snapshot = old_tree_snapshot()
    before_inputs = {name: {'path': str(OLD_WORK / name), 'bytes': (OLD_WORK / name).stat().st_size,
                            'sha256': sha(OLD_WORK / name)} for name in COPY_FILES}
    directory_inputs = {name: real_file_inventory(OLD_WORK / name) for name in COPY_DIRS}
    old_slides = []
    for page in PAGES:
        p = OLD_WORK / 'slides' / f'page-{page:03d}.png'
        if not p.is_file() or png_size(p) != (1920, 1080):
            raise ValueError(f'Original page {page} must be a complete 1920x1080 PNG')
        old_slides.append({'page': page, 'path': str(p), 'sha256': sha(p)})
    old_report_path = OLD_WORK / 'full_video_report.json'
    old_report = json_read(old_report_path)
    if old_report.get('passed') is not True:
        raise ValueError('Original completed-video structural report is not passed')
    for name, key in [('script.json', 'script'), ('timeline.json', 'timeline'), ('captions.json', 'captions'),
                      ('narration.wav', 'narration'), ('media_manifest.json', 'manifest')]:
        if old_report.get('sourceHashes', {}).get(key) != before_inputs[name]['sha256']:
            raise ValueError(f'Frozen input no longer matches original video report: {name}')
    if [(x['page'], x['sha256']) for x in old_report.get('sourceSlides', [])] != [(x['page'], x['sha256']) for x in old_slides]:
        raise ValueError('Original slide bytes do not match the original video report')
    timeline = json_read(OLD_WORK / 'timeline.json')
    if timeline.get('combinedAudioSha256') != before_inputs['narration.wav']['sha256']:
        raise ValueError('Combined narration no longer matches the frozen timeline')
    if [s['id'] for s in timeline['segments']] != [s['id'] for s in spec['segments']]:
        raise ValueError('Frozen timeline and script segment order differ')
    voice = json_read(OLD_WORK / 'voice_state.json')
    asr_report_path = OLD_WORK / 'local_asr' / 'local_asr_report.json'
    asr = json_read(asr_report_path)
    if asr.get('complete_for_frozen_spec') is not True or asr.get('tested_segments') != len(spec['segments']) or asr.get('spec_sha256') != before_inputs['script.json']['sha256']:
        raise ValueError('Original complete ASR coverage/spec hash is required')
    if [Path(p).stem for p in asr['segment_results']] != [s['id'] for s in spec['segments']]:
        raise ValueError('Original ASR coverage order differs from the frozen script')
    for s in spec['segments']:
        p = OLD_WORK / 'audio' / (s['id'] + '.wav')
        digest = sha(p)
        state = voice.get('segments', {}).get(s['id'], {})
        row = json_read(OLD_WORK / 'local_asr' / (s['id'] + '.json'))
        if state.get('status') != 'completed' or state.get('sha256') != digest or row.get('audio_sha256') != digest or row.get('expected_text') != s['spokenText']:
            raise ValueError(f'Original frozen audio/ASR input mismatch: {s["id"]}')
    media_inputs = []
    for m in json_read(OLD_WORK / 'media_manifest.json').get('media', []):
        p = Path(m['file']).resolve()
        if not p.is_relative_to(source_dir) or sha(p) != m['sourceSha256']:
            raise ValueError('Existing physical movie no longer matches its frozen manifest')
        media_inputs.append({'path': str(p), 'sha256': m['sourceSha256']})
    old_video = OLD_WORK / 'lesson-full.mp4'
    old_video_sha = sha(old_video)
    stem = spec['outputStem']
    if not stem or re.search(r'[<>:"/\\|?*]', stem) or stem in {'.', '..'}:
        raise ValueError('Unsafe frozen public video stem')
    public_video = source_dir / '教学视频' / (stem + '.mp4')
    public_video_sha = sha(public_video) if public_video.is_file() else None
    if public_video_sha is not None and public_video_sha != old_video_sha:
        raise ValueError('Existing published video differs from the original private video; root must resolve the baseline')

    # All read-only preconditions have passed. Only the new private child is now
    # created; old links/directories/bytes are never changed or deleted.
    revisions.mkdir(exist_ok=True)
    staging.mkdir()
    if reparse(staging):
        raise ValueError('Staging directory unexpectedly became a reparse point')
    copied = []
    def copy_file(src: Path, dest: Path, expected_sha: str):
        if dest.exists() or dest.is_symlink():
            raise ValueError(f'Refusing to replace preparation output: {dest}')
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest, follow_symlinks=True)
        if reparse(dest) or sha(dest) != expected_sha:
            raise ValueError(f'Copied bytes differ: {dest}')
        copied.append({'relative': relative_display(dest, staging), 'source': str(src),
                       'sha256': expected_sha, 'bytes': dest.stat().st_size,
                       'method': 'independent physical file copy; no hardlink or junction'})
    for name in COPY_FILES:
        copy_file(OLD_WORK / name, staging / name, before_inputs[name]['sha256'])
    for name in COPY_DIRS:
        (staging / name).mkdir()
        for row in directory_inputs[name]:
            copy_file(OLD_WORK / name / row['relative'], staging / name / row['relative'], row['sha256'])
    slides = staging / 'slides'
    slides.mkdir()
    if reparse(slides):
        raise ValueError('New slides must be a physical directory, not a junction')
    rendered = []
    for row in old_slides:
        page = row['page']
        dest = slides / f'page-{page:03d}.png'
        if page not in CHANGED:
            copy_file(Path(row['path']), dest, row['sha256'])
        else:
            command = [str(poppler), '-f', str(page), '-l', str(page), '-singlefile',
                       '-scale-to-x', '1920', '-scale-to-y', '1080', '-png',
                       str(source_dir / 'lesson.pdf'), str(dest.with_suffix(''))]
            result = subprocess.run(command, capture_output=True, timeout=120)
            if result.returncode:
                raise RuntimeError(f'Poppler page {page} failed: {result.stderr.decode("utf-8", errors="replace")[:1200]}')
            if not dest.is_file() or reparse(dest) or png_size(dest) != (1920, 1080):
                raise ValueError(f'Repaired page {page} render is not a full-size physical PNG')
            new_sha = sha(dest)
            if new_sha == row['sha256']:
                raise ValueError(f'Repaired page {page} is byte-identical to old render; source repair needs root review')
            rendered.append({'page': page, 'relative': relative_display(dest, staging),
                             'old_sha256': row['sha256'], 'new_sha256': new_sha,
                             'dimensions': [1920, 1080], 'source_pdf_sha256': repaired['lesson.pdf']['sha256'],
                             'renderer': str(poppler), 'renderer_sha256': sha(poppler), 'command': command})
    if len(list(slides.glob('page-*.png'))) != len(PAGES):
        raise ValueError('New physical slides directory must contain exactly 30 slide PNGs')
    if old_tree_snapshot() != old_snapshot:
        raise ValueError('Original non-revision work tree changed during preparation; retained staging requires root review')
    for row in old_slides:
        if sha(Path(row['path'])) != row['sha256']:
            raise ValueError('Original slide junction target bytes changed during preparation')
    for name in COPY_DIRS:
        if real_file_inventory(OLD_WORK / name) != directory_inputs[name]:
            raise ValueError('Original audio/ASR tree changed during preparation')
    if sha(receipt_path) != receipt_sha:
        raise ValueError('Source repair publication receipt changed during preparation')
    _, rechecked_core, rechecked_receipt_files = check_receipt(receipt_path, baseline, source_dir)
    if rechecked_core != repaired or rechecked_receipt_files != receipt_files:
        raise ValueError('Published repaired source changed during rendering')
    if any(sha(Path(x['path'])) != x['sha256'] for x in media_inputs):
        raise ValueError('Physical movie input changed during preparation')
    if public_video_sha is not None and sha(public_video) != public_video_sha:
        raise ValueError('Original public video changed concurrently')
    new_json(staging / 'source_hashes.json', repaired)
    new_json(staging / 'revision_provenance.json', {
        'schema_version': 1, 'status': 'prepared_pending_fresh_encode_and_visual_review',
        'course': '大学物理1', 'lessonNo': 5, 'revision': REVISION_NAME,
        'createdAtUtc': datetime.now(timezone.utc).isoformat(),
        'oldWork': str(OLD_WORK), 'newWork': str(final),
        'sourceRepairReceipt': {'path': str(receipt_path), 'sha256': receipt_sha,
                                'status': receipt['status'], 'passed': receipt['passed'],
                                'verifiedScopedFiles': receipt_files},
        'originalSourceHashesFile': {'path': str(baseline_path), 'sha256': sha(baseline_path)},
        'originalFiveCoreBaseline': baseline, 'repairedFiveCore': repaired,
        'unchangedCoreNames': list(UNCHANGED_CORE), 'changedCoreNames': ['lesson.pdf', 'lesson.pptx'],
        'oldVideo': {'privatePath': str(old_video), 'privateSha256': old_video_sha,
                     'publicPath': str(public_video), 'publicSha256': public_video_sha,
                     'oldReportPath': str(old_report_path), 'oldReportSha256': sha(old_report_path),
                     'copiedIntoRevision': False},
        'frozenInputs': before_inputs, 'copiedByteIdenticalInputs': copied,
        'audioTree': {'fileCount': len(directory_inputs['audio']), 'treeSha256': digest_records(directory_inputs['audio']),
                       'allBytesPreserved': True},
        'asrTree': {'fileCount': len(directory_inputs['local_asr']), 'treeSha256': digest_records(directory_inputs['local_asr']),
                     'reportSha256': sha(asr_report_path), 'segmentCount': asr['tested_segments'],
                     'copiedUnchanged': True, 'inheritedAbsolutePathsStillPointToIdenticalOriginalInputs': True},
        'physicalMoviesUnchanged': media_inputs,
        'oldSlides': old_slides, 'changedPages': list(CHANGED),
        'unchangedPagesCopied': [p for p in PAGES if p not in CHANGED],
        'repairedPagesRendered': rendered, 'newSlidesArePhysicalDirectory': True,
        'oldTreeSnapshotSha256': digest_records(old_snapshot),
        'oldTreeHashScope': 'All old non-revision non-reparse files and directory/link identities; original 30 junction-backed slide files additionally hashed and rechecked',
        'oldWorkInputsVideoAsrAndSlidesUnchanged': True,
        'frozenJsonAbsolutePathsRetainedUnmodified': True,
        'excludedFromCopy': ['old MP4', 'old video reports', 'video encoder/cache directories', 'passed visual review files', 'public indexes'],
        'encodingStarted': False, 'remoteTtsCalls': 0, 'audioUploads': 0,
        'publicFileWrites': 0, 'indexModified': False, 'visualReviewPassed': False,
        'rootActionRequired': 'Fresh encode, automated media checks and fresh visual review before any publication; no old video/visual pass is inherited.'
    })
    if final.exists():
        raise ValueError('Final revision appeared concurrently; refusing replacement')
    staging.rename(final)
    print(json.dumps({'status': 'prepared_pending_fresh_encode_and_visual_review', 'work': str(final),
                      'copiedUnchangedPages': 26, 'renderedChangedPages': list(CHANGED),
                      'frozenInputsPreserved': True, 'oldWorkUnchanged': True,
                      'encodingStarted': False, 'ttsCalls': 0, 'publicWrites': 0}, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repair-receipt', type=Path, required=True,
                        help='Explicit successful source-repair publication receipt; no inferred receipt or latest-file search')
    parser.add_argument('--pdftoppm', type=Path, default=POPPLER,
                        help='Explicit local Poppler renderer; matching pdfinfo must be adjacent')
    prepare(parser.parse_args())

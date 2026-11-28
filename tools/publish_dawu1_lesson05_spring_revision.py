"""Publish only the visually checked lesson05 spring correction, with recovery hashes."""
import argparse
import ctypes
from ctypes import wintypes
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil

WORK = Path('tmp/physics_video_spring5_repair_20261023').resolve()
CORE = ['lesson.md', 'lesson.pdf', 'lesson.pptx', '逐字稿.md', '逐字稿.pdf']
PAGES = [20, 21, 23, 24]
def sha(p):
    h = hashlib.sha256()
    with Path(p).open('rb') as f:
        for b in iter(lambda: f.read(1024*1024), b''): h.update(b)
    return h.hexdigest()
def load(p): return json.loads(Path(p).read_text(encoding='utf-8'))
def dump(value): return (json.dumps(value, ensure_ascii=False, indent=2)+'\n').encode('utf-8')
def same_or_new(p, data):
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists(): assert p.read_bytes() == data, f'Private checkpoint changed: {p}'
    else:
        with p.open('xb') as f: f.write(data)
def replacement_rights(p):
    if os.name != 'nt': return
    kernel = ctypes.WinDLL('kernel32', use_last_error=True)
    kernel.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    kernel.CreateFileW.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    handle = kernel.CreateFileW(str(p), 0x10000, 7, None, 3, 0, None)
    if handle == wintypes.HANDLE(-1).value: raise ctypes.WinError(ctypes.get_last_error())
    kernel.CloseHandle(handle)

def main(publish):
    baseline = load(WORK/'baseline_manifest.json')
    candidate = load(WORK/'candidate_report.json')
    assembly = load(WORK/'assembly_report.json')
    finalizer = load(WORK/'qa/finalizer.json')
    visual = load(WORK/'root_visual_review.json')
    public = Path(baseline['publicRoot']).resolve()
    assert public.name == '05_功、动能定理、功能原理与机械能守恒'
    assert public.parent.name == '大学物理1'
    root = public.parents[2]
    assert root.name == 'new' and (root/'完整课件清单.json').is_file()
    assert candidate['passed'] and assembly['passed'] and finalizer['firstPartyImport']['passed']
    assert candidate['changedPages'] == PAGES and candidate['publicRoot'] == baseline['publicRoot']
    assert visual['passed'] is True and visual['reviewer'] == 'root'
    assert visual['pptxReviewedPages'] == list(range(1,31)) and visual['pdfReviewedPages'] == PAGES
    assert visual['candidateReportSha256'] == sha(WORK/'candidate_report.json')
    assert visual['candidatePptxSha256'] == finalizer['finalSha256'] == sha(candidate['candidatePptx'])
    assert visual['candidatePdfSha256'] == sha(candidate['candidatePdf'])
    assert assembly['candidatePptxSha256'] == visual['candidatePptxSha256']
    assert assembly['candidatePdfSha256'] == visual['candidatePdfSha256']
    assert visual.get('samples')
    for sample in visual['samples']:
        image = Path(sample['path']).resolve()
        assert image.is_relative_to(WORK) and sha(image) == sample['sha256']
    preservation = load(WORK/'qa/pptx_render_preservation.json')
    assert preservation['passed'] and preservation['allFinalSlidesRendered'] == 30
    assert preservation['changedPages'] == PAGES and len(preservation['unchangedPagesPixelIdentical']) == 26
    assert assembly['pptxAllOtherPartsByteIdentical'] and assembly['pptxNotesByteIdentical'] and assembly['pptxMoviePartsByteIdentical']
    assert len(assembly['pdfUnaffectedPageContentByteIdentical']) == 26
    assert assembly['pdfAllPageTextIdentical'] and assembly['pdfAllPageResourceStreamsIdentical'] and assembly['pdfAllAnnotationStreamsIdentical']
    names = ['lesson.pptx','lesson.pdf','assets/slide-18-question.svg','assets/slide-18.svg','assets/slide-20-question.svg','assets/slide-20.svg']
    assert sorted(f['relative'] for f in candidate['files']) == sorted(names)
    targets = []
    for f in baseline['files']:
        assert sha(WORK/'baseline'/f['relative']) == f['sha256']
    for f in candidate['files']:
        name = f['relative']; dest = public/name; src = Path(f['path']).resolve()
        assert dest.resolve().is_relative_to(public) and src.is_relative_to(WORK)
        assert sha(src) == f['sha256']
        original = next(b for b in baseline['files'] if b['relative'] == name)
        assert f['beforeSha256'] == original['sha256']
        assert sha(dest) in [f['beforeSha256'], f['sha256']], f'User changed source: {dest}'
        targets.append({**f, 'dest': dest, 'src': src})
    for name in ['lesson.md', '逐字稿.md', '逐字稿.pdf']:
        b = next(f for f in baseline['files'] if f['relative']==name)
        assert sha(public/name) == b['sha256']

    # Freeze the two public catalogue files before generating a narrow update.
    metadata_baseline = WORK/'baseline_metadata'
    for name in ['完整课件清单.json','完整课件检查报告.md']:
        dest = metadata_baseline/name
        if not dest.exists(): same_or_new(dest, (root/name).read_bytes())
    manifest = load(metadata_baseline/'完整课件清单.json')
    rel = public.relative_to(root).as_posix()
    row = next(l for l in manifest['lessons'] if l['directory'].replace('\\','/') == rel)
    for name in CORE:
        b = next(f for f in baseline['files'] if f['relative']==name)
        assert row['sha256'][name] == b['sha256'], 'Catalogue baseline differs'
    for f in candidate['files']:
        if f['relative'] in CORE: row['sha256'][f['relative']] = f['sha256']
    row['allOriginalLooseAssetsByteIdentical'] = False
    row['allOriginalVisualGeometryPreserved'] = False
    row['pptxFinalizerReceipt'] = str(WORK/'qa/finalizer.json')
    row['pdfEmbeddingProof'] = str(WORK/'assembly_report.json')
    row['springConnectionRevision20261023'] = {
        'pages': PAGES, 'connectionAtVerticalMidpoint': True,
        'onlySpringPointYChanged': True, 'allOtherPptxPartsByteIdentical': True,
        'allNotesAndPhysicalMoviesPreserved': True,
        'rootVisualReview': str(WORK/'root_visual_review.json')}
    updated_report = (metadata_baseline/'完整课件检查报告.md').read_text(encoding='utf-8')
    updated_report += '\n## 2026-10-23 大学物理1第05课弹簧连接复核\n\n第20、21、23、24页将连接态弹簧精确对齐物块侧面竖直中点，只平移弹簧折线Y坐标；释放后脱离的弹簧与物块间距保留。Markdown配图、PPT的SVG/兼容PNG及PDF四页同步修正。其余26页内容、全部文字、公式、逐字稿、PPT备注与内嵌物理动画均保留。原文件可从私有修订目录baseline及baseline_metadata恢复。\n'
    for name, data in [('完整课件清单.json',dump(manifest)),('完整课件检查报告.md',updated_report.encode('utf-8'))]:
        src = WORK/'metadata'/name; same_or_new(src,data)
        before = sha(metadata_baseline/name); after = sha(src); dest = root/name
        assert sha(dest) in [before,after], f'User changed catalogue: {dest}'
        targets.append({'relative':name,'dest':dest,'src':src,'beforeSha256':before,'sha256':after})
    for f in targets: replacement_rights(f['dest'])
    result = {'schemaVersion':1, 'status':'validated-not-published', 'passed':True,
              'publicRoot':str(public), 'changedPages':PAGES,
              'backupDirectory':str(WORK/'baseline'),
              'metadataBackupDirectory':str(metadata_baseline),
              'files':[{'relative':f['relative'],'path':str(f['dest']),'beforeSha256':f['beforeSha256'],'sha256':f['sha256']} for f in targets],
              'allOtherSourceCoreFilesUnchanged':True,
              'rootVisualReviewSha256':sha(WORK/'root_visual_review.json')}
    if publish:
        for f in targets:
            if sha(f['dest']) == f['sha256']: continue
            # Same-directory staged replacement, recoverable from frozen baseline.
            staged = f['dest'].with_name('.'+f['dest'].name+'.spring5-'+secrets.token_hex(6))
            with staged.open('xb') as out, f['src'].open('rb') as source: shutil.copyfileobj(source,out)
            assert sha(staged) == f['sha256']
            assert sha(f['dest']) == f['beforeSha256'], f'Concurrent edit: {f["dest"]}'
            os.replace(staged, f['dest'])
        for f in targets: assert sha(f['dest']) == f['sha256']
        result['status'] = 'published'
        same_or_new(WORK/'source_publication_receipt.json',dump(result))
    print(json.dumps(result,ensure_ascii=False,indent=2))

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish',action='store_true')
    main(parser.parse_args().publish)

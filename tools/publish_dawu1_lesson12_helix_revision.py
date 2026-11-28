"""Root-only, hash-gated publication of the checked lesson12 helix correction.

Default is a validation-only dry run. --publish is required for public writes.
A root-authored root_visual_review.json bound to the final candidate hashes is
mandatory. Source receipt files contains exactly three lesson targets; the two
catalogue metadata targets are separately recorded under catalogueFiles.
This tool does not alter voice inputs, video work directories or any index of
completed lecture videos. Backups and a per-replacement journal support recovery.
"""
from __future__ import annotations
import argparse
import ctypes
from ctypes import wintypes
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil

WORK=Path('tmp/physics_video_helix12_repair_20261023').resolve()
CORE=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']
SOURCE_NAMES=['lesson.pptx','lesson.pdf','assets/slide-08.svg']
CATALOGUE_NAMES=['完整课件清单.json','完整课件检查报告.md']

def sha(p):
    h=hashlib.sha256()
    with Path(p).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def load(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def dump(v):return (json.dumps(v,ensure_ascii=False,indent=2)+'\n').encode('utf-8')
def same_or_new(p,data):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    if p.exists():assert p.read_bytes()==data,f'Immutable private checkpoint differs: {p}'
    else:
        with p.open('xb') as f:f.write(data)
def journal(value):
    p=WORK/'publication_journal.json';temp=p.with_name(p.name+'.partial')
    assert temp.resolve().is_relative_to(WORK)
    temp.write_bytes(dump(value));os.replace(temp,p)
def replacement_rights(p):
    if os.name!='nt':return
    k=ctypes.WinDLL('kernel32',use_last_error=True)
    k.CreateFileW.argtypes=[wintypes.LPCWSTR,wintypes.DWORD,wintypes.DWORD,wintypes.LPVOID,wintypes.DWORD,wintypes.DWORD,wintypes.HANDLE]
    k.CreateFileW.restype=wintypes.HANDLE;k.CloseHandle.argtypes=[wintypes.HANDLE]
    handle=k.CreateFileW(str(p),0x10000,7,None,3,0,None)
    if handle==wintypes.HANDLE(-1).value:raise ctypes.WinError(ctypes.get_last_error())
    k.CloseHandle(handle)

def main(publish,review_path):
    baseline=load(WORK/'baseline_manifest.json');candidate=load(WORK/'candidate_report.json')
    assembly=load(WORK/'assembly_report.json');finalizer=load(WORK/'qa/finalizer.json')
    pptqa=load(WORK/'qa/pptx_render_preservation.json');pdfqa=load(WORK/'qa/pdf_render_preservation.json')
    plan=load(WORK/'geometry_plan.json')
    review_path=review_path.resolve();assert review_path.is_relative_to(WORK)
    visual=load(review_path)
    public=Path(baseline['publicRoot']).resolve()
    assert public.name=='12_磁感应强度与磁场的高斯定理' and public.parent.name=='大学物理1'
    root=public.parents[2];assert root.name=='new' and (root/'完整课件清单.json').is_file()
    assert candidate['publicRoot']==baseline['publicRoot'] and candidate['lessonNo']==12
    assert candidate['changedPages']==[11] and candidate['totalPages']==33
    assert candidate['passed'] and assembly['passed'] and finalizer['firstPartyImport']['passed']
    assert visual['passed'] is True and visual['reviewer']=='root'
    assert visual['pptxReviewedPages']==list(range(1,34)) and visual['pdfReviewedPages']==[11]
    assert visual['candidateReportSha256']==sha(WORK/'candidate_report.json')
    assert visual['candidatePptxSha256']==sha(candidate['candidatePptx'])==finalizer['finalSha256']==assembly['candidatePptxSha256']
    assert visual['candidatePdfSha256']==sha(candidate['candidatePdf'])==assembly['candidatePdfSha256']
    assert visual.get('samples')
    sample_paths=set()
    for sample in visual['samples']:
        p=Path(sample['path']).resolve();assert p.is_relative_to(WORK) and sha(p)==sample['sha256'];sample_paths.add(p)
    assert (WORK/'qa/pptx-after/page-011.png').resolve() in sample_paths
    assert (WORK/'qa/pdf-after/page-11.png').resolve() in sample_paths
    assert pptqa['passed'] and pptqa['allFinalSlidesRendered']==33 and pptqa['changedPages']==[11]
    assert len(pptqa['unchangedPagesPixelIdentical'])==32
    assert pdfqa['passed'] and pdfqa['allCandidatePagesRendered']==33 and len(pdfqa['unchangedPagesPixelIdentical'])==32
    assert assembly['pptxOtherMembersByteIdentical'] and assembly['pptxNotesByteIdentical'] and assembly['pptxMoviesByteIdentical']
    assert len(assembly['pdfUnaffectedPageContentsByteIdentical'])==32
    assert assembly['pdfAllTextIdentical'] and assembly['pdfAllResourceStreamsIdentical'] and assembly['pdfAllAnnotationStreamsIdentical']
    assert plan['geometryAudit']['pointCount']==360 and plan['geometryAudit']['xUnchanged']
    assert plan['geometryAudit']['initialPolylineSegmentParallelToRedArrow']
    assert assembly['pdfChanges']['reopenedAllXPreserved']
    assert abs(assembly['pdfChanges']['reopenedInitialParallelDeterminant'])<1e-6
    assert sorted(f['relative'] for f in candidate['files'])==sorted(SOURCE_NAMES)
    frozen={f['relative']:f for f in baseline['files']}
    for f in frozen.values():assert sha(WORK/'baseline'/f['relative'])==f['sha256']
    source_targets=[]
    for f in candidate['files']:
        rel=f['relative'];src=Path(f['path']).resolve();dest=(public/rel).resolve()
        assert src.is_relative_to(WORK) and dest.is_relative_to(public)
        assert sha(src)==f['sha256'] and f['beforeSha256']==frozen[rel]['sha256']
        assert sha(dest) in [f['beforeSha256'],f['sha256']],f'Public source changed: {dest}'
        source_targets.append({**f,'src':src,'dest':dest})
    for name in ['lesson.md','逐字稿.md','逐字稿.pdf']:assert sha(public/name)==frozen[name]['sha256']

    metadata_baseline=WORK/'baseline_metadata'
    for name in CATALOGUE_NAMES:
        p=metadata_baseline/name
        if not p.exists():same_or_new(p,(root/name).read_bytes())
    manifest=load(metadata_baseline/'完整课件清单.json');rel=public.relative_to(root).as_posix()
    row=next(l for l in manifest['lessons'] if l['directory'].replace('\\','/')==rel)
    for name in CORE:assert row['sha256'][name]==frozen[name]['sha256'],f'Catalogue baseline differs: {name}'
    for f in candidate['files']:
        if f['relative'] in CORE:row['sha256'][f['relative']]=f['sha256']
    row['allOriginalLooseAssetsByteIdentical']=False;row['allOriginalVisualGeometryPreserved']=False
    row['pptxFinalizerReceipt']=str(WORK/'qa/finalizer.json');row['pdfEmbeddingProof']=str(WORK/'assembly_report.json')
    row['helixInitialTangentRevision20261023']={'pages':[11],'changedCurvePointCount':360,'onlyCurveYChanged':True,'allXAndPitchPreserved':True,'svgProjectionScale':plan['scaleY'],'pdfProjectionScale':plan['specs'][0]['pdfScaleY'],'initialSegmentParallelToVelocityArrow':True,'allOtherPptxPartsByteIdentical':True,'allNotesAndPhysicalMoviesPreserved':True,'rootVisualReview':str(review_path)}
    report=(metadata_baseline/'完整课件检查报告.md').read_text(encoding='utf-8')
    report+='\n## 2026-10-23 大学物理1第12课螺线初始切线复核\n\n第11页仅对原黄色螺线360点的Y投影作镜像和常数缩幅，使初始折线段与既有红色速度箭头平行。起点、全部X坐标、中心、横向周期、螺距标识及其他箭头文字均保留。SVG/PPT与PDF分别采用其原始坐标计算缩幅比例，PDF原有单精度坐标差在私有几何审计中记录。Markdown引用配图、PPT的SVG/兼容PNG及PDF该页同步修正；其余32页像素、全部文字公式、逐字稿、备注和内嵌动画保留。原文件可从私有修订目录baseline及baseline_metadata恢复。\n'
    catalogue_targets=[]
    for name,data in [('完整课件清单.json',dump(manifest)),('完整课件检查报告.md',report.encode('utf-8'))]:
        src=WORK/'metadata'/name;same_or_new(src,data);dest=(root/name).resolve()
        assert dest.parent==root and src.resolve().is_relative_to(WORK)
        before=sha(metadata_baseline/name);after=sha(src)
        assert sha(dest) in [before,after],f'Concurrent catalogue edit: {dest}'
        catalogue_targets.append({'relative':name,'src':src,'dest':dest,'beforeSha256':before,'sha256':after})
    all_targets=source_targets+catalogue_targets
    for f in all_targets:replacement_rights(f['dest'])
    def rows(targets):return [{'relative':f['relative'],'path':str(f['dest']),'beforeSha256':f['beforeSha256'],'sha256':f['sha256']} for f in targets]
    result={'schemaVersion':1,'status':'validated-not-published','passed':True,'lessonNo':12,'publicRoot':str(public),'changedPages':[11],'backupDirectory':str(WORK/'baseline'),'metadataBackupDirectory':str(metadata_baseline),'files':rows(source_targets),'catalogueFiles':rows(catalogue_targets),'allOtherSourceCoreFilesUnchanged':True,'rootVisualReviewSha256':sha(review_path),'candidateReportSha256':sha(WORK/'candidate_report.json'),'voiceOrVideoWorkDirectoryModified':False}
    if publish:
        checkpoint={**result,'status':'publication-started','completedTargets':[],'stagedPath':None}
        journal(checkpoint)
        for f in all_targets:
            if sha(f['dest'])!=f['sha256']:
                staged=f['dest'].with_name('.'+f['dest'].name+'.helix12-'+secrets.token_hex(6))
                assert staged.resolve().parent==f['dest'].parent
                checkpoint['stagedPath']=str(staged);journal(checkpoint)
                with staged.open('xb') as out,f['src'].open('rb') as source:shutil.copyfileobj(source,out)
                assert sha(staged)==f['sha256']
                assert sha(f['dest'])==f['beforeSha256'],f'Concurrent edit: {f["dest"]}'
                os.replace(staged,f['dest'])
            assert sha(f['dest'])==f['sha256']
            checkpoint['completedTargets'].append(str(f['dest']));checkpoint['stagedPath']=None;journal(checkpoint)
        for name in ['lesson.md','逐字稿.md','逐字稿.pdf']:assert sha(public/name)==frozen[name]['sha256']
        result['status']='published';same_or_new(WORK/'source_publication_receipt.json',dump(result))
        checkpoint['status']='published';journal(checkpoint)
    print(json.dumps(result,ensure_ascii=False,indent=2))

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--publish',action='store_true');ap.add_argument('--root-review',type=Path,default=WORK/'root_visual_review.json')
    args=ap.parse_args();main(args.publish,args.root_review)

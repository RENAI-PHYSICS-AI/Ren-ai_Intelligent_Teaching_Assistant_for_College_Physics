"""Root-only hash-gated publication of page23's magnetic-field symbol repair.

Default validates without public writes; --publish is mandatory for replacement.
Root must supply an actual-review receipt. Source receipt files has exactly the
three lesson files; the two catalogue files are separately in catalogueFiles.
"""
from __future__ import annotations
import argparse,ctypes,hashlib,json,os,secrets,shutil
from ctypes import wintypes
from pathlib import Path
W=Path('tmp/physics_video_rod15_repair_20261023').resolve()
CORE=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']
NAMES=['lesson.pptx','lesson.pdf','assets/slide-18-question.svg']
CATALOGUES=['完整课件清单.json','完整课件检查报告.md']
def sha(p):
    h=hashlib.sha256()
    with Path(p).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def load(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def dump(v):return (json.dumps(v,ensure_ascii=False,indent=2)+'\n').encode('utf-8')
def put(p,data):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    if p.exists():assert p.read_bytes()==data,f'Private checkpoint differs: {p}'
    else:
        with p.open('xb') as f:f.write(data)
def journal(v):
    p=W/'publication_journal.json';s=p.with_name(p.name+'.partial');s.write_bytes(dump(v));os.replace(s,p)
def replacement_rights(p):
    if os.name!='nt':return
    k=ctypes.WinDLL('kernel32',use_last_error=True)
    k.CreateFileW.argtypes=[wintypes.LPCWSTR,wintypes.DWORD,wintypes.DWORD,wintypes.LPVOID,wintypes.DWORD,wintypes.DWORD,wintypes.HANDLE]
    k.CreateFileW.restype=wintypes.HANDLE;k.CloseHandle.argtypes=[wintypes.HANDLE]
    h=k.CreateFileW(str(p),0x10000,7,None,3,0,None)
    if h==wintypes.HANDLE(-1).value:raise ctypes.WinError(ctypes.get_last_error())
    k.CloseHandle(h)
def voice_unchanged():
    proof=load(W/'protected_voice_inputs.json');assert proof['audioCount']==81
    for f in proof['files']:assert sha(f['path'])==f['sha256'],f'Frozen voice changed: {f["path"]}'

def main(publish,review_path):
    b=load(W/'baseline_manifest.json');c=load(W/'candidate_report.json');a=load(W/'assembly_report.json');f=load(W/'qa/finalizer.json')
    pq=load(W/'qa/pptx_render_preservation.json');dq=load(W/'qa/pdf_render_preservation.json');plan=load(W/'geometry_plan.json')
    review_path=review_path.resolve();assert review_path.is_relative_to(W);v=load(review_path)
    public=Path(b['publicRoot']).resolve();assert public.name=='15_电磁感应基本定律与动生电动势' and public.parent.name=='大学物理1'
    root=public.parents[2];assert root.name=='new' and (root/'完整课件清单.json').is_file()
    assert c['passed'] and a['passed'] and f['firstPartyImport']['passed']
    assert c['lessonNo']==15 and c['changedPages']==[23] and c['totalPages']==33 and c['publicRoot']==b['publicRoot']
    assert v['passed'] is True and v['reviewer']=='root' and v['pptxReviewedPages']==list(range(1,34)) and v['pdfReviewedPages']==[23]
    assert v['candidateReportSha256']==sha(W/'candidate_report.json')
    assert v['candidatePptxSha256']==sha(c['candidatePptx'])==f['finalSha256']==a['candidatePptxSha256']
    assert v['candidatePdfSha256']==sha(c['candidatePdf'])==a['candidatePdfSha256']
    assert v.get('samples');samples=set()
    for sample in v['samples']:
        p=Path(sample['path']).resolve();assert p.is_relative_to(W) and sha(p)==sample['sha256'];samples.add(p)
    assert (W/'qa/pptx-after/page-023.png').resolve() in samples and (W/'qa/pdf-after/page-23.png').resolve() in samples
    assert pq['passed'] and pq['allFinalSlidesRendered']==33 and pq['changedPages']==[23] and len(pq['unchangedPagesPixelIdentical'])==32 and pq['answerPage24PixelIdentical']
    assert dq['passed'] and dq['allCandidatePagesRendered']==33 and len(dq['unchangedPagesPixelIdentical'])==32 and dq['answerPage24PixelIdentical']
    assert a['pptxOtherMembersByteIdentical'] and a['pptxNotesAndMoviesByteIdentical']
    assert a['pdfAll1081NonFieldOperationsIdentical'] and not a['pdfAddedFontsXObjectsOrResources']
    assert a['pdfAllPageResourceStreamsIdentical'] and a['pdfAllAnnotationStreamsIdentical'] and a['pdfAllPageTextIdentical']
    assert a['pdfAnswerPage24ContentIdentical'] and len(a['pdfUnaffectedPageContentsByteIdentical'])==32
    assert plan['markerCount']==39 and plan['oldCrossLineCount']==78 and plan['onlyFieldMarkersChanged'] and plan['allOtherSvgBytesIdentical']
    assert plan['outerRadius']==10 and plan['innerRadius']==3.5 and plan['outerStrokeWidth']==3 and plan['innerStrokeWidth']==2
    voice_unchanged();frozen={r['relative']:r for r in b['files']}
    for r in frozen.values():assert sha(W/'baseline'/r['relative'])==r['sha256']
    assert sorted(r['relative'] for r in c['files'])==sorted(NAMES)
    source_targets=[]
    for r in c['files']:
        rel=r['relative'];src=Path(r['path']).resolve();dest=(public/rel).resolve()
        assert src.is_relative_to(W) and dest.is_relative_to(public)
        assert sha(src)==r['sha256'] and r['beforeSha256']==frozen[rel]['sha256']
        assert sha(dest) in [r['beforeSha256'],r['sha256']],f'Concurrent public edit: {dest}'
        source_targets.append({**r,'src':src,'dest':dest})
    for name in ['lesson.md','逐字稿.md','逐字稿.pdf','assets/slide-18.svg']:assert sha(public/name)==frozen[name]['sha256']
    mb=W/'baseline_metadata'
    for name in CATALOGUES:
        if not (mb/name).exists():put(mb/name,(root/name).read_bytes())
    manifest=load(mb/'完整课件清单.json');directory=public.relative_to(root).as_posix()
    row=next(r for r in manifest['lessons'] if r['directory'].replace('\\','/')==directory)
    for name in CORE:assert row['sha256'][name]==frozen[name]['sha256'],f'Catalogue baseline differs: {name}'
    for r in c['files']:
        if r['relative'] in CORE:row['sha256'][r['relative']]=r['sha256']
    row['allOriginalLooseAssetsByteIdentical']=False;row['allOriginalVisualGeometryPreserved']=False
    row['pptxFinalizerReceipt']=str(W/'qa/finalizer.json');row['pdfEmbeddingProof']=str(W/'assembly_report.json')
    row['rotatingRodFieldRevision20261023']={'pages':[23],'fieldMarkers':39,'direction':'out_of_paper','sameCentersAndPaintBounds':True,'onlyQuestionFieldMarksChanged':True,'answerPage24Unchanged':True,'allOtherPptxMembersByteIdentical':True,'allNotesMoviesAnd81VoiceSegmentsPreserved':True,'rootVisualReview':str(review_path)}
    report=(mb/'完整课件检查报告.md').read_text(encoding='utf-8')
    report+='\n## 2026-10-23 大学物理1第15课转动导棒题答场向复核\n\n第23页题目图的39处纸内叉号，在原中心替换为与第24页答案一致的纸外点圈；沿用答案页既有圆形矢量路径并缩放平移，保持原符号绘制包围框。导棒、逆时针角箭头、轴O、L、ω、全部文字公式及第24页均保留。PPT只替换该配图的SVG/兼容PNG，PDF仅替换相应局部向量路径，不新增字体、图像XObject或资源；32未改页像素一致。81段声音、时间轴、字幕、逐字稿、PPT备注和内嵌动画均不改。原文件可从私有修订目录baseline及baseline_metadata恢复。\n'
    catalogue_targets=[]
    for name,data in [('完整课件清单.json',dump(manifest)),('完整课件检查报告.md',report.encode('utf-8'))]:
        src=W/'metadata'/name;put(src,data);dest=(root/name).resolve();assert dest.parent==root
        before=sha(mb/name);after=sha(src);assert sha(dest) in [before,after],f'Concurrent catalogue edit: {dest}'
        catalogue_targets.append({'relative':name,'src':src,'dest':dest,'beforeSha256':before,'sha256':after})
    all_targets=source_targets+catalogue_targets
    for r in all_targets:replacement_rights(r['dest'])
    def rows(targets):return [{'relative':r['relative'],'path':str(r['dest']),'beforeSha256':r['beforeSha256'],'sha256':r['sha256']} for r in targets]
    result={'schemaVersion':1,'status':'validated-not-published','passed':True,'lessonNo':15,'publicRoot':str(public),'changedPages':[23],'backupDirectory':str(W/'baseline'),'metadataBackupDirectory':str(mb),'files':rows(source_targets),'catalogueFiles':rows(catalogue_targets),'allOtherSourceCoreFilesUnchanged':True,'answerPage24Unchanged':True,'frozen81VoiceSegmentsUnchanged':True,'rootVisualReviewSha256':sha(review_path),'candidateReportSha256':sha(W/'candidate_report.json'),'voiceOrVideoWorkDirectoryModified':False}
    if publish:
        checkpoint={**result,'status':'publication-started','completedTargets':[],'stagedPath':None};journal(checkpoint)
        for r in all_targets:
            if sha(r['dest'])!=r['sha256']:
                stage=r['dest'].with_name('.'+r['dest'].name+'.rod15-'+secrets.token_hex(6));assert stage.resolve().parent==r['dest'].parent
                checkpoint['stagedPath']=str(stage);journal(checkpoint)
                with stage.open('xb') as out,r['src'].open('rb') as source:shutil.copyfileobj(source,out)
                assert sha(stage)==r['sha256'] and sha(r['dest'])==r['beforeSha256'],f'Concurrent edit: {r["dest"]}'
                os.replace(stage,r['dest'])
            assert sha(r['dest'])==r['sha256'];checkpoint['completedTargets'].append(str(r['dest']));checkpoint['stagedPath']=None;journal(checkpoint)
        voice_unchanged()
        for name in ['lesson.md','逐字稿.md','逐字稿.pdf','assets/slide-18.svg']:assert sha(public/name)==frozen[name]['sha256']
        result['status']='published';put(W/'source_publication_receipt.json',dump(result));checkpoint['status']='published';journal(checkpoint)
    print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--publish',action='store_true');ap.add_argument('--root-review',type=Path,default=W/'root_visual_review.json');args=ap.parse_args();main(args.publish,args.root_review)

"""Seal and publish reviewed notation-only repairs, preserving user changes."""
import argparse
import hashlib
import json
import os
import shutil
from pathlib import Path

WORK=Path('tmp/physics_notation_20261018').resolve()
STAGE=WORK/'publication'
def load(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,obj):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def bounded(base,child):
    assert Path(child).resolve().is_relative_to(Path(base).resolve()) and Path(child).resolve()!=Path(base).resolve()

def evidence(plan):
    ppt={}
    for course in ('大学物理1','大学物理2','大学物理A','大学物理B'):
        p=load(WORK/f'pptx_validation_{course}.json');assert p['passed']
        for row in p['lessons']:ppt[row['directory']]=row
        mp=WORK/f'pptx_validation_media_{course}.json'
        if mp.exists():
            p=load(mp);assert p['passed']
            for row in p['lessons']:ppt[row['directory']]=row
    assert len(ppt)==24
    for key,row in ppt.items():
        r=load(row['finalizerReceipt']);assert r['firstPartyImport']['passed']
        assert r['finalSha256']==row['sha256']
        final=Path(row['finalizerReceipt']).parent
        candidate=(WORK/('validated-media' if any(x['directory']==key for x in plan['mediaLessons']) else 'validated')/key/'lesson.pptx')
        assert sha(candidate)==row['sha256']
        assert len(row['rendered'])==row['slideCount']
        for image in row['rendered']:
            assert sha(image['path'])==image['sha256'] and image['pptxSha256']==row['sha256']
        row['path']=str(candidate)
    md=load(WORK/'md_repair_qa.json');assert md['status']=='passed' and md['residualCount']==0
    assert md['lessonCountScanned']==72 and md['changedLessonCount']==17 and md['editCount']==49
    mdrows={r['directory']:r for r in md['results'] if r['editCount']}
    for row in mdrows.values():
        assert sha(row['output'])==row['outputSha256']
        assert row['byteForBytePreservationAfterRemovingAddedTags']
    pdftext=load(WORK/'pdf_method/pdf_repair_report.json')
    assert pdftext['lessonCount']==14 and pdftext['pageCount']==22 and pdftext['spanCount']==38
    assert load(WORK/'pdf_method/pdf_visual_review.json')['passed']
    assert load(WORK/'pdf_method/pdf_target_style_qa.json')['passed']
    pdf={r['directory']:r['output'] for r in pdftext['records']}
    media_pdf=load(WORK/'pdf_method/pdf_media_report.json')
    assert media_pdf['passed'] and len(media_pdf['records'])==15
    media_visual=load(WORK/'pdf_method/pdf_media_visual_review.json')
    assert media_visual['passed'] and len(media_visual['records'])==15
    for row in media_pdf['records']:
        pdf[row['directory']]=row['output']
        assert sha(row['output'])==row['outputSha256']
        assert all(row[k] for k in ('outsidePosterPixelsIdentical','allPageContentsUnchanged',
                   'allPageTextUnchanged','allPageGeometryUnchanged','otherResourceStreamsUnchanged',
                   'mediaMetadataAndAliasesPreserved','pageAndAPShareSameImage',
                   'embeddedVideoAliasesShareSameStream','newEmbeddedVideoByteIdentical'))
    assert len(pdf)==24
    final_pdf_qa=load(WORK/'pdf_method/pdf_final_set_qa.json')
    assert final_pdf_qa['passed'] and len(final_pdf_qa['records'])==24
    models=load(WORK/'media_labels/media_repair_report.json')
    assert len(models['topics'])==9
    for t in models['topics']:
        assert t['physicsDataUnchanged'] and t['poster_visual_reviewed']
        assert sha(t['video_path'])==t['video_sha256'] and sha(t['poster_path'])==t['poster_sha256']
        qa=load(t['qa_path']);assert qa['status']=='passed' and qa['video_sha256']==t['video_sha256']
        assert t.get('video_visual_reviewed') is True
    return ppt,pdf,mdrows,models

def prepare():
    assert not (STAGE/'plan.json').exists(),'Already sealed'
    plan=load(WORK/'plan.json');public=Path(plan['publicRoot'])
    ppt,pdf,md,models=evidence(plan)
    manifest=load(WORK/'baseline/完整课件清单.json');rows={r['directory']:r for r in manifest['lessons']}
    files=[]
    def item(relative,source,old=None):
        target=public/relative;bounded(public,target)
        if old is None:
            backup=WORK/'baseline'/relative;backup.parent.mkdir(parents=True,exist_ok=True)
            if not backup.exists():shutil.copy2(target,backup)
            assert sha(backup)==sha(target)
            old=sha(backup)
        if sha(source)==old:return
        files.append({'relative':relative,'source':str(Path(source).resolve()),'target':str(target),
                      'beforeSha256':old,'afterSha256':sha(source)})
    def metadata(relative,contents):
        out=STAGE/relative;out.parent.mkdir(parents=True,exist_ok=True)
        if isinstance(contents,str):out.write_text(contents,encoding='utf-8')
        else:save(out,contents)
        item(relative,out)
    for lesson in plan['lessons']:
        key=lesson['directory'];row=rows[key]
        for name,source in [('lesson.pptx',ppt[key]['path']),('lesson.pdf',pdf[key])]:
            item(key+'/'+name,source,row['sha256'][name]);row['sha256'][name]=sha(source)
        if key in md:
            source=md[key]['output'];item(key+'/lesson.md',source,row['sha256']['lesson.md']);row['sha256']['lesson.md']=sha(source)
        row['notationRevision']={'nativeSubscriptSpans':sum(len(r['spans']) for r in lesson['records']),
            'nativeTextCharactersPreserved':True,'speakerNotesAndTranscriptsPreserved':True,
            'mediaLabelsUpdated':lesson.get('notationMediaUpdated',False)}
        row.update(allOriginalVisualGeometryPreserved=False,
                   originalPhysicsDiagramGeometryPreserved=True,
                   originalTextBoxGeometryPreserved=True)
        row['pptxFinalizerReceipt']=ppt[key]['finalizerReceipt']
    topics={t['topic_id']:t for t in models['topics']}
    for lesson in plan['mediaLessons']:
        key=lesson['directory'];t=topics[lesson['topic_id']]
        for asset in lesson['assets']:
            rel=asset['relative'];src=WORK/'media_candidates'/rel
            item(rel,src,asset['sha256'])
        rows[key].update(video_sha256=t['video_sha256'],poster_sha256=t['poster_sha256'],
                         pdfEmbeddedVideoSha256=t['video_sha256'],allOriginalLooseAssetsByteIdentical=False,
                         originalModelStateDataPreserved=True,
                         pdfEmbeddingProof=str(WORK/'pdf_method/pdf_media_report.json'))
    for t in models['topics']:
        item('共用媒体素材/完整课件视频/'+t['topic_id']+'.mp4',t['video_path'],t['original_video_sha256'])
        item('共用媒体素材/完整课件视频/'+t['topic_id']+'.png',t['poster_path'],t['original_poster_sha256'])
        for rel in ('共用媒体素材/完整课件视频/'+t['topic_id']+'.mp4','共用媒体素材/完整课件视频/'+t['topic_id']+'.png'):
            backup=WORK/'baseline'/rel;backup.parent.mkdir(parents=True,exist_ok=True)
            if not backup.exists():shutil.copy2(public/rel,backup)
    common='共用媒体素材/模型源代码/tools/physics_motion_common.mjs'
    item(common,'tools/physics_motion_common.mjs')
    srcmanifest=load(public/'共用媒体素材/模型源代码/source-manifest.json')
    for rec in srcmanifest['files']:
        if rec['file']=='tools/physics_motion_common.mjs':
            rec['publishedSha256']=sha('tools/physics_motion_common.mjs')
            rec['transformationAllowlist']=['Explicit physics suffixes become native SVG subscript tspans; no numeric or geometry changes.']
    srcmanifest['notationRevision']={'modelTopics':9,'all192StatesPerTopicExactlyPreserved':True}
    metadata('共用媒体素材/模型源代码/source-manifest.json',srcmanifest)
    manifest['notationRevision']={'scannedLessons':72,'changedPptxAndPdfLessons':24,'nativeTextLessons':14,
        'nativeSubscriptSpans':38,'markdownLessons':17,'markdownSubscriptSpans':49,
        'mediaTopics':9,'mediaLessons':15,'allModelStateDataPreserved':True,
        'speakerNotesAndTranscriptsByteIdentical':True,'method':'原生上下标格式；PDF原嵌入字体；动画仅重排符号标签。',
        'evidence':str(WORK)}
    metadata('完整课件清单.json',manifest)
    index=(WORK/'baseline/全部课件索引.md').read_text(encoding='utf-8')
    index=index.replace('## 大学物理1\n','已复查全部72课的符号上下标：正文、参考答案与图注同步修正；9个动画主题的同类标签也已更新。逐字稿与原物理模型数据保留。\n\n## 大学物理1\n',1)
    metadata('全部课件索引.md',index)
    report=(WORK/'baseline/完整课件检查报告.md').read_text(encoding='utf-8')
    report+='''\n## 符号下标专项复查\n\n复查72套课件及41个媒体主题。14课原生文字共38处补齐真实下标，包括vmax、Kmax、Ex、εL、ηC、T1/T2、摩尔热容、光子能量等；17份Markdown共49处同步规范。未将ωt等乘积或r/min单位误改为下标。\n\n另有9个动画主题、15课的海报与视频标签同步修正。每个主题192帧的物理状态数据与原版逐项完全相同，仍为8秒、24帧/秒。只调整标签排版，保留模型条件、图形几何、课堂用时与叙述。\n\n合计覆盖更新24套PPT/PDF。PPT通过包结构、版式、导入与全页渲染检查；22个正文修正PDF页面及15个媒体页逐页复核。原PPT逐页备注、教师逐字稿、未涉及的资源与页面内容保留。72套PPT/PDF仍各内嵌同一份对应MP4。未新增桌面播放器实测；本次为文件与渲染检查。\n'''
    report=report.replace('本轮未重新生成或更改视频。','前次叠字与PDF内嵌修订未更改视频；本次下标专项修订另更新了下述9个主题的标签。')
    metadata('完整课件检查报告.md',report)
    listing=load(public/'共用媒体素材/四门课视频插入清单.json')
    for row in listing.get('lessons',[]):
        row['status']='已内嵌PPT和PDF；逐字稿已同步'
        if row['topic_id'] in topics:row['notation_revision']='海报及MP4符号下标已更新；物理状态数据不变'
    metadata('共用媒体素材/四门课视频插入清单.json',listing)
    assert len({f['relative'] for f in files})==len(files)
    save(STAGE/'plan.json',{'status':'prepared','publicRoot':str(public),'files':files,'affectedLessons':24,
                           'baselinePlanSha256':sha(WORK/'plan.json')})
    print(json.dumps({'preparedFiles':len(files),'affectedLessons':24},ensure_ascii=False))

def publish():
    baseline=load(WORK/'plan.json');plan=load(STAGE/'plan.json');public=Path(plan['publicRoot'])
    assert sha(WORK/'plan.json')==plan['baselinePlanSha256']
    evidence(baseline)
    independent=load(WORK/'independent_candidate_qa.json')
    assert independent['status']=='passed' and independent['errorCount']==0
    planned={f['relative']:f for f in plan['files']}
    for lesson in baseline['allLessons']:
        for name,old in lesson['sha256'].items():
            rel=lesson['directory']+'/'+name;allowed={old}
            if rel in planned:allowed.add(planned[rel]['afterSha256'])
            assert sha(public/rel) in allowed, 'User artifact changed: '+rel
    for rec in plan['files']:
        target=Path(rec['target']);bounded(public,target)
        assert target==public/rec['relative']
        assert sha(rec['source'])==rec['afterSha256']
        assert sha(target) in (rec['beforeSha256'],rec['afterSha256']), 'User target changed: '+rec['relative']
        with target.open('rb+'):pass
    receipt={'status':'publishing','completed':[]}
    for rec in plan['files']:
        target=Path(rec['target'])
        if sha(target)!=rec['afterSha256']:
            temp=target.with_name(target.name+'.codex-notation-update.tmp');assert not temp.exists()
            shutil.copy2(rec['source'],temp);assert sha(temp)==rec['afterSha256'];os.replace(temp,target)
        assert sha(target)==rec['afterSha256']
        receipt['completed'].append({'relative':rec['relative'],'sha256':rec['afterSha256']})
        save(WORK/'publication_receipt.json',receipt)
    receipt.update(status='completed',fileCount=len(plan['files']),affectedLessons=24)
    save(WORK/'publication_receipt.json',receipt)
    print(json.dumps({k:v for k,v in receipt.items() if k!='completed'},ensure_ascii=False))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('phase',choices=['prepare','publish']);args=p.parse_args()
    prepare() if args.phase=='prepare' else publish()

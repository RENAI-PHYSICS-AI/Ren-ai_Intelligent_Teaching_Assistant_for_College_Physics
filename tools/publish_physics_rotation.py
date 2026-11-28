"""Private preparation and explicitly gated publication of four rotation lessons.

prepare (without --artifact-map) writes metadata drafts only, never public files.
After root supplies final validated files, prepare --artifact-map seals exact
hashes. publish additionally requires --execute and an unchanged QA receipt.
"""
import argparse,copy,hashlib,json,os,re,shutil
from pathlib import Path

WORK=Path('tmp/physics_rotation_20261019').resolve()
META=WORK/'metadata_prepared'
BASE=WORK/'baseline'
CORE=('lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf')
TOPIC='rotating_vector_projection'
PUBLIC_MEDIA='共用媒体素材/完整课件视频'
SOURCE_ROOT='共用媒体素材/模型源代码'

def load(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,value):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def write(p,value):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(value,encoding='utf-8')
def bounded(base,p):
    base,p=Path(base).resolve(),Path(p).resolve()
    if p==base or not p.is_relative_to(base):raise ValueError(f'Unbounded path: {p}')
def relsafe(s):
    p=Path(s)
    if p.is_absolute() or ':' in s or '..' in p.parts:raise ValueError('Unsafe relative path '+s)
    return p.as_posix()

def snapshot(public,relative):
    """Freeze exact metadata input once. Re-runs never silently refresh it."""
    relative=relsafe(relative);source=public/relative;dest=BASE/relative
    bounded(public,source);bounded(BASE,dest)
    if dest.exists():
        if not source.exists() or sha(source)!=sha(dest):raise ValueError('Public input changed: '+relative)
    else:
        if not source.is_file():raise FileNotFoundError(source)
        dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source,dest)
    return dest

def prepare(artifact_map=None):
    baseline=load(WORK/'baseline.json');authored=load(WORK/'authored_plan.json')
    public=Path(baseline['publicRoot']);manifest=load(BASE/'完整课件清单.json')
    assert manifest['lessonCount']==72 and manifest['totalSlides']==2194 and manifest['mediaTopics']==41
    assert sum(r['slides'] for r in manifest['lessons'])==2194
    plans={r['directory']:r for r in authored['lessons']}
    assert len(plans)==4
    expected={('大学物理2',1):36,('大学物理2',2):30,('大学物理B',2):31,('大学物理B',3):30}
    assert {(r['course'],r['lessonNo']):r['newSlideCount'] for r in plans.values()}==expected
    media=load(WORK/'media/rotation-projection.json')
    assert media['status']=='passed' and media['phi']==0 and media['video_visual_reviewed']
    assert sha(media['video_path'])==media['video_sha256'] and sha(media['poster_path'])==media['poster_sha256']
    assert load(media['qa_path'])['status']=='passed' and load(media['physics_qa_path'])['status']=='passed'
    source_inputs=['完整课件清单.json','全部课件索引.md','完整课件检查报告.md',
        '共用媒体素材/四门课视频插入清单.json','共用媒体素材/四门课视频插入清单.md',
        '共用媒体素材/README.md',SOURCE_ROOT+'/README.md',SOURCE_ROOT+'/source-manifest.json']
    input_hashes={rel:sha(snapshot(public,rel)) for rel in source_inputs}
    files={};bindings={};final_qa=None
    if artifact_map:
        amap=load(artifact_map)
        assert amap['status']=='passed'
        bindings={x['directory']:x for x in amap['lessons']};assert set(bindings)==set(plans)
        final_qa=amap['finalEvidence'];assert sha(final_qa['path'])==final_qa['sha256']
        q=load(final_qa['path']);assert q.get('status')=='passed' or q.get('passed') is True

    def item(relative,source,before='auto'):
        relative=relsafe(relative);source=Path(source).resolve();target=public/relative
        bounded(public,target);bounded(WORK,source)
        if not source.is_file():raise FileNotFoundError(source)
        if before=='auto':
            before=sha(snapshot(public,relative)) if target.exists() else None
        if before is None and target.exists():raise ValueError('New target already exists: '+relative)
        if before is not None and (not target.exists() or sha(target)!=before):raise ValueError('Baseline target changed: '+relative)
        if source.is_file() and sha(source)!=before:
            files[relative]={'relative':relative,'source':str(source),'target':str(target),
                'beforeSha256':before,'afterSha256':sha(source),
                'backup':str(BASE/relative) if before is not None else None}

    def metadata(relative,value):
        dest=META/relative
        save(dest,value) if isinstance(value,(dict,list)) else write(dest,value)
        item(relative,dest,input_hashes[relative])

    affected=[]
    for row in manifest['lessons']:
        directory=row['directory']
        if directory not in plans:continue
        plan=plans[directory];old=next(x for x in baseline['lessons'] if x['directory']==directory)
        old_media=[p for p in plan['pages'] if p.get('oldPage')==old['mediaPage']]
        assert len(old_media)==1
        row['slides']=plan['newSlideCount'];row['mediaPage']=old_media[0]['newPage']
        occurrences=[{'topic_id':old['topic_id'],'page':row['mediaPage'],'video':'assets/media-observation.mp4',
            'poster':'assets/media-observation.png','video_sha256':old['video_sha256'],
            'poster_sha256':old['poster_sha256'],'preservedOriginalVideo':True}]
        movie=[p for p in plan['pages'] if p['uid']=='projection_movie']
        if movie:
            assert len(movie)==1
            occurrences.append({'topic_id':TOPIC,'page':movie[0]['newPage'],'video':'assets/rotation-projection.mp4',
                'poster':'assets/rotation-projection.png','video_sha256':media['video_sha256'],
                'poster_sha256':media['poster_sha256'],'phi':0,'addedWithoutReplacingOriginalVideo':True})
        occurrences.sort(key=lambda x:x['page']);row['mediaOccurrences']=occurrences
        row['mediaPages']=[x['page'] for x in occurrences]
        row['embeddedVideoCount']=len(occurrences)
        row['allOriginalPhysicsBodiesPreserved']=False
        row['originalPhysicsDiagramGeometryPreserved']=False
        row['originalTextBoxGeometryPreserved']=False
        row['unchangedLegacyPhysicsBodiesPreserved']=True
        row['unchangedLegacyDiagramGeometryPreserved']=True
        row['pdfEmbeddedVideoSha256s']=[x['video_sha256'] for x in occurrences]
        row['pptxEmbeddedVideoSha256s']=[x['video_sha256'] for x in occurrences]
        row['rotationRevision']={'approvedContentRevision':True,'oldSlides':plan['oldSlideCount'],
            'newSlides':plan['newSlideCount'],'newMediaPages':[x['page'] for x in occurrences if x['topic_id']==TOPIC],
            'durationMinutes':90,'originalVideoPreserved':True,'questionBeforeAnswer':True,
            'originalTextBytePreservationNotClaimedForApprovedRewrittenPages':True}
        row['rotationRevision']['rewrittenOriginalPages']=[p['oldPage'] for p in plan['pages'] if p.get('donorKind') and p.get('oldPage')]
        if directory in bindings:
            binding=bindings[directory];named=binding['files'];assert set(CORE).issubset(named)
            for name,source in named.items():
                name=relsafe(name);relative=directory+'/'+name
                if name in CORE:
                    before=old['sha256'][name]
                else:
                    assert name.startswith('assets/')
                    prior=next((x['sha256'] for x in old['files'] if x['relative']==relative),None)
                    before=prior
                item(relative,source,before)
                if name in CORE:row['sha256'][name]=sha(source)
            row['rotationRevision']['finalEvidence']=copy.deepcopy(final_qa)
            if binding.get('pptxFinalizerReceipt'):row['pptxFinalizerReceipt']=binding['pptxFinalizerReceipt']
            if binding.get('pdfEmbeddingProof'):row['pdfEmbeddingProof']=binding['pdfEmbeddingProof']
        else:
            row['rotationRevision']['pendingFinalArtifactBinding']=True
        affected.append({'course':row['course'],'lessonNo':row['lessonNo'],'directory':directory,
            'slides':row['slides'],'mediaOccurrences':occurrences})
    assert sum(r['slides'] for r in manifest['lessons'])==2199
    assert [(x['slides']) for x in affected]==[36,30,31,30]
    assert [x['mediaOccurrences'][-1]['page'] for x in affected]==[21,29,30,29]
    manifest.update(totalSlides=2199,mediaTopics=42,mediaOccurrenceCount=74)
    manifest['rotationRevision']={'status':'passed' if artifact_map else 'prepared_pending_final_binding',
        'affectedLessons':4,'addedSlides':5,'newTopic':TOPIC,'newTopicPhi':0,'addedVideoOccurrences':2,
        'mediaOccurrenceCount':74,'originalVideosPreserved':True,'lessonCount':72,'classHours':144,
        'minutesPerLesson':90,'finalEvidence':final_qa}
    if not artifact_map:manifest.update(status='prepared_pending_final_binding',passed=False)
    metadata('完整课件清单.json',manifest)

    index=(BASE/'全部课件索引.md').read_text(encoding='utf-8').replace('2194页课件','2199页课件')
    lines=index.splitlines();course=None
    for i,line in enumerate(lines):
        if line.startswith('## 大学物理'):course=line[3:]
        for row in affected:
            if course==row['course'] and line.startswith('| '+str(row['lessonNo']).zfill(2)+' |'):
                key=row['directory'];parts=line.split('|')
                parts[-2]=' '+'；'.join(f"第{o['page']}页 · [短片]({key}/{o['video']})" for o in row['mediaOccurrences'])+' '
                lines[i]='|'.join(parts)
    index='\n'.join(lines)+'\n'
    marker='## 大学物理1\n'
    note='新增旋转矢量投影的作图约定、四位置对照和动态模型，并在合成课衔接相量法。四课仍各90分钟。全套42个模型主题、74次视频接入；原有视频保留。\n\n'
    assert marker in index;index=index.replace(marker,note+marker,1)
    metadata('全部课件索引.md',index)

    report=(BASE/'完整课件检查报告.md').read_text(encoding='utf-8')
    report=report.replace('共2194页课件','共2199页课件',1)
    report=report.replace('72份学生课件PDF各真正内嵌1个H.264 MP4','72份学生课件PDF真正内嵌共74个H.264 MP4；其中2课各2个，其余70课各1个',1)
    report=report.replace('72课使用41个公式驱动','72课使用42个公式驱动',1)
    report=report.replace('72套PPT通过完整包、版式和导入检查，并重新渲染2194页。','前次兼容性修订中，72套PPT通过完整包、版式和导入检查，并重新渲染当时的2194页。')
    report=report.replace('全部内嵌视频与原已验证的动态模型逐字节一致。媒体页更新播放提示，其他2122页的原页面内容流、文字和尺寸保持。','前次PDF内嵌修订中，全部内嵌视频与原已验证的动态模型逐字节一致。该次媒体页更新播放提示，其他2122页的原页面内容流、文字和尺寸保持。')
    report=report.replace('每个PDF还将同一视频登记在附件面板','每个PDF还将对应视频登记在附件面板')
    report=report.replace('72套PPT/PDF仍各内嵌同一份对应MP4。','该次下标修订保留原有72次视频接入；本轮新增2次接入见下文。')
    report+='''\n## 旋转矢量法与相量衔接增补\n\n大学物理2第01、02课及大学物理B第02、03课已增补或调整旋转矢量法。对应页数为36、30、31、30，全套2199页；72次课、144学时及每课90分钟不变。问题页先于包含原题的答案页，教材作业保留。\n\n大学物理2第01课第11页及大学物理B第02课第6页新增旋转投影视频；两课原视频分别移至第21、30页。两门合成课原视频均为第29页。共42个模型主题、74次视频接入；新增视频与原有视频分别内嵌，不以新片替换旧片。\n\n新模型取A=1、T=4秒、初相位0，参考矢量逆时针旋转；投影振子只沿直线运动，位移与速度曲线同步。8秒、24帧/秒、192帧覆盖两个周期。初态为正向端点且速度为零，未提前给出后续初相位练习的答案。\n\n逐页教师稿及PPT备注同步补充讲述、操作与讨论时间，完整90分钟；已有逐字稿不被缩写为提纲。新增数学模型非实验实拍；新增页、视频和整套包结构以本轮最终验收记录为准。未新增桌面播放器实测。\n'''
    metadata('完整课件检查报告.md',report)

    listing=load(BASE/'共用媒体素材/四门课视频插入清单.json')
    assert len(listing['lessons'])==72 and len(listing['topics'])==41
    for row in listing['lessons']:
        match=next((x for x in affected if x['course']==row['course'] and x['lessonNo']==row['lesson_no']),None)
        if match:
            old_occ=next(x for x in match['mediaOccurrences'] if x.get('preservedOriginalVideo'))
            row['media_page']=old_occ['page']
            row['media_pages']=[x['page'] for x in match['mediaOccurrences']]
            row['media_occurrences']=copy.deepcopy(match['mediaOccurrences'])
    occurrences=copy.deepcopy(listing['lessons'])
    for row in affected:
        for occ in row['mediaOccurrences']:
            if occ['topic_id']!=TOPIC:continue
            occurrences.append({'course':row['course'],'lesson_no':row['lessonNo'],'title':'旋转矢量的投影与简谐振动',
                'media_page':occ['page'],'topic_id':TOPIC,'kind':'物理模型动画',
                'pptx':'../'+row['directory']+'/lesson.pptx','video':'完整课件视频/'+TOPIC+'.mp4',
                'duration_minutes_after_integration':90,'media_activity_seconds':next(p['minutes']*60 for p in plans[row['directory']]['pages'] if p['uid']=='projection_movie'),
                'status':'已内嵌PPT和PDF；逐字稿已同步','newVideoAddedWithoutReplacingOriginal':True})
    order={k:i for i,k in enumerate(['大学物理1','大学物理2','大学物理A','大学物理B'])}
    occurrences.sort(key=lambda x:(order[x['course']],x['lesson_no'],x['media_page']))
    listing['occurrences']=occurrences
    listing['topics'].append({'topic_id':TOPIC,'theme':'旋转矢量的投影与简谐振动','kind':'公式驱动数学模型','seconds':8,
        'video':'完整课件视频/'+TOPIC+'.mp4','poster':'完整课件视频/'+TOPIC+'.png',
        'video_sha256':media['video_sha256'],'poster_sha256':media['poster_sha256'],
        'source_asset_sha256':media['sourceModuleSha256'],'source_asset_path':SOURCE_ROOT+'/tools/physics_rotation_model.mjs',
        'prompt_id':media['prompt_id'],'phi':0,'status':'已新增至两课PPT和PDF；原视频保留'})
    listing['counts'].update(topics=42,formula_model_topics=42,video_occurrences=74)
    listing['rotationRevision']={'newTopic':TOPIC,'newOccurrences':2,'originalOccurrencesPreserved':72}
    assert len(listing['lessons'])==72 and len(listing['occurrences'])==74 and len(listing['topics'])==42
    metadata('共用媒体素材/四门课视频插入清单.json',listing)
    listing_md='# 四门课媒体插入清单\n\n72次课共接入74次视频，使用42个公式模型主题。2课各接入2个视频，其他70课各1个；每课仍90分钟。新增旋转投影活动用时已纳入对应逐页教学安排，不额外延长课堂。\n\n| 课程 | 次课 | 主题 | 媒体页 | 类型 | 文件 |\n|---|---|---|---|---|---|\n'
    for r in occurrences:listing_md+=f"| {r['course']} | {r['lesson_no']:02d} | {r['title']} | {r['media_page']} | {r['kind']} | [PPT]({r['pptx']}) · [短片]({r['video']}) |\n"
    metadata('共用媒体素材/四门课视频插入清单.md',listing_md)
    readme=(BASE/'共用媒体素材/README.md').read_text(encoding='utf-8')
    readme=readme.replace('72课的媒体现已嵌入对应PPT，学生PDF、Markdown和教师逐字稿同步完成。','72课共接入74次视频，使用42个主题；视频嵌入对应PPT和学生PDF，Markdown和教师逐字稿同步完成。',1)
    before='\n\n## 使用与复现\n';assert before in readme
    readme=readme.replace(before,'\n| 旋转矢量的投影与简谐振动 | 公式驱动数学模型 · 8秒 | [播放](完整课件视频/'+TOPIC+'.mp4) |\n'+before,1)
    metadata('共用媒体素材/README.md',readme)

    # New topic only. Existing shared videos and source files are never replaced.
    for suffix,source in [('.mp4',media['video_path']),('.png',media['poster_path']),('_参考输入.png',media['poster_path']),('_API.json',media['workflow_api_path'])]:
        item(PUBLIC_MEDIA+'/'+TOPIC+suffix,source,None)
    source_specs=[('tools/physics_rotation_model.mjs',WORK/'rotation_model.mjs',[]),
        ('tools/render_rotation_projection.mjs',WORK/'render_rotation.mjs',['Resolve sharp relative to installed portable source; use bundled tools/physics_rotation_model.mjs.']),
        ('tools/encode_rotation_projection.py',WORK/'encode_rotation.py',[]),
        ('tools/check_rotation_projection.py',WORK/'check_rotation_physics.py',[])]
    srcmanifest=load(BASE/(SOURCE_ROOT+'/source-manifest.json'))
    for portable,source,transforms in source_specs:
        content=source.read_text(encoding='utf-8')
        if 'render_rotation' in portable:
            content=re.sub(r"createRequire\('C:/Users/junmo/[^']+'\)",'createRequire(import.meta.url)',content)
            content=content.replace("path.resolve('tmp/physics_rotation_20261019/rotation_model.mjs')","path.resolve('tools/physics_rotation_model.mjs')")
        dest=META/SOURCE_ROOT/portable;write(dest,content);item(SOURCE_ROOT+'/'+portable,dest,None)
        srcmanifest['files'].append({'file':portable,'originalFile':str(source),
            'originalSha256':sha(source),'publishedSha256':sha(dest),'transformationAllowlist':transforms})
    srcmanifest['rotationRevision']={'newTopic':TOPIC,'phi':0,'addedFiles':4,'existingSourceFilesPreserved':True}
    metadata(SOURCE_ROOT+'/source-manifest.json',srcmanifest)
    source_readme=(BASE/(SOURCE_ROOT+'/README.md')).read_text(encoding='utf-8').replace('对应40个新公式模型主题','对应41个新公式模型主题',1)
    source_readme+='''\n## 旋转矢量投影模型\n\n新增rotating_vector_projection数学模型，初相位0，A=1、T=4秒。运行以下命令生成192帧、24帧/秒、8秒的两周期模型并独立核验：\n\n```text\nnode tools/render_rotation_projection.mjs\npython tools/check_rotation_projection.py\n```\n\n输出在tmp/physics_rotation_20261019/media。确认字体、九张样本及模型状态正确后，才可向已授权且空闲的ComfyUI提交编码：\n\n```text\npython tools/encode_rotation_projection.py\n```\n\n此新增主题不替换原弹簧或相位叠加视频。圆端点属于几何辅助点，实际振子只沿投影直线运动。\n'''
    metadata(SOURCE_ROOT+'/README.md',source_readme)
    summary={'status':'prepared' if artifact_map else 'metadata_draft_pending_final_binding','publicRoot':str(public),
        'baselineJsonSha256':sha(WORK/'baseline.json'),'authoredPlanSha256':sha(WORK/'authored_plan.json'),
        'mediaReportSha256':sha(WORK/'media/rotation-projection.json'),'artifactMap':str(Path(artifact_map).resolve()) if artifact_map else None,
        'artifactMapSha256':sha(artifact_map) if artifact_map else None,'finalEvidence':final_qa,
        'totalSlides':2199,'lessonCount':72,'classHours':144,'mediaTopics':42,'mediaOccurrenceCount':74,
        'affectedLessons':affected,'files':list(files.values()),'publicWritesPerformed':False}
    save(WORK/'publication_plan.json',summary)
    print(json.dumps({k:v for k,v in summary.items() if k not in ('files','affectedLessons')},ensure_ascii=False,indent=2))

def publish(execute=False):
    if not execute:raise ValueError('Public writes require explicit publish --execute')
    plan=load(WORK/'publication_plan.json');assert plan['status']=='prepared'
    assert sha(WORK/'baseline.json')==plan['baselineJsonSha256']
    assert sha(WORK/'authored_plan.json')==plan['authoredPlanSha256']
    assert sha(WORK/'media/rotation-projection.json')==plan['mediaReportSha256']
    assert sha(plan['artifactMap'])==plan['artifactMapSha256']
    proof=plan['finalEvidence'];assert sha(proof['path'])==proof['sha256']
    qa=load(proof['path']);assert qa.get('status')=='passed' or qa.get('passed') is True
    baseline=load(WORK/'baseline.json');public=Path(plan['publicRoot']);planned={r['relative']:r for r in plan['files']}
    # Verify every one of the 360 existing core deliverables before any write.
    for lesson in baseline['allLessons']:
        for name,old in lesson['sha256'].items():
            relative=lesson['directory']+'/'+name;allowed={old}
            if relative in planned:allowed.add(planned[relative]['afterSha256'])
            assert sha(public/relative) in allowed,'User artifact changed: '+relative
    for lesson in baseline['lessons']:
        for row in lesson['files']:
            relative=row['relative'];allowed={row['sha256']}
            if relative in planned:allowed.add(planned[relative]['afterSha256'])
            assert sha(public/relative) in allowed,'User lesson resource changed: '+relative
    for row in plan['files']:
        source,target=Path(row['source']),Path(row['target']);bounded(public,target);bounded(WORK,source)
        assert target==public/row['relative'] and sha(source)==row['afterSha256']
        allowed={row['beforeSha256'],row['afterSha256']}
        actual=sha(target) if target.exists() else None
        assert actual in allowed,'Target changed: '+row['relative']
        if row['beforeSha256'] is not None:assert sha(row['backup'])==row['beforeSha256']
    receipt={'status':'publishing','completed':[]}
    for row in plan['files']:
        target=Path(row['target']);target.parent.mkdir(parents=True,exist_ok=True)
        if not target.exists() or sha(target)!=row['afterSha256']:
            temporary=target.with_name(target.name+'.codex-rotation-20261019.tmp');assert not temporary.exists()
            shutil.copy2(row['source'],temporary);assert sha(temporary)==row['afterSha256'];os.replace(temporary,target)
        assert sha(target)==row['afterSha256']
        receipt['completed'].append({'relative':row['relative'],'sha256':row['afterSha256']})
        save(WORK/'publication_receipt.json',receipt)
    receipt.update(status='completed',fileCount=len(plan['files']),affectedLessonCount=4)
    save(WORK/'publication_receipt.json',receipt)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('phase',choices=['prepare','publish']);ap.add_argument('--artifact-map');ap.add_argument('--execute',action='store_true');args=ap.parse_args()
    prepare(args.artifact_map) if args.phase=='prepare' else publish(args.execute)

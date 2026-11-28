"""Audit and explicitly publish the synchronized, self-contained 72 lessons."""
import argparse
import hashlib
import json
import os
import re
import shutil
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote
from zipfile import ZipFile

from pypdf import PdfReader
from complete_physics_courseware import PUBLIC, WORK, CORE, load, save, parse_transcript
from integrate_physics_pptx_media import verify_integration


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def markdown_blocks(path):
    text = Path(path).read_text(encoding='utf-8')
    starts = list(re.finditer(r'<!-- slide: (\d+); type: ([^>]+) -->', text))
    result = []
    for i,m in enumerate(starts):
        block = text[m.end():(starts[i+1].start() if i+1<len(starts) else len(text))]
        block = re.sub(r'<!--[\s\S]*?-->', '', block)
        block = re.sub(r'\s*---\s*$', '', block).strip()
        result.append(re.sub(r'\s+', ' ', block))
    return result


def qa_pass(path):
    item = load(path)
    passed = item.get('passed') is True or item.get('status') == 'passed'
    if not passed or item.get('unresolved_errors'):
        raise ValueError(f'QA not passed: {path}')
    return item


def audit():
    data = load(WORK / 'completion_inputs.json')
    if len(data['lessons']) != 72:
        raise ValueError('Need 72 lessons')
    media_qa = qa_pass(WORK / 'media_output_qa.json')
    script_qa = qa_pass(WORK / 'script_visual_qa.json')
    student_qa = qa_pass(WORK / 'student_pdf_qa.json')
    page_qa12 = qa_pass(WORK / 'qa_media_pages_12.json')
    page_qaAB = qa_pass(WORK / 'qa_media_pages_AB.json')
    media = {t['topic_id']:t for t in load(WORK / 'media_generation.json')['topics']}
    script_receipts = {(x['course'],x['lessonNo']):x for x in load(WORK / 'script_pdf_receipt.json')['lessons']}
    rows = []
    for lesson in data['lessons']:
        folder, original = Path(lesson['stageDirectory']),Path(lesson['sourceDirectory'])
        key = lesson['course'],lesson['lessonNo']
        c = lesson['media']
        topic = media[c['topic_id']]
        _, script_pages = parse_transcript((folder / '逐字稿.md').read_text(encoding='utf-8'))
        if len(script_pages) != lesson['newSlideCount'] or sum(x['minutes'] for x in script_pages)!=90:
            raise ValueError(f'Script identity/duration: {key}')
        for expected,actual in zip(lesson['pages'],script_pages):
            for field in ('title','speech','cue','question','minutes','role'):
                if expected[field] != actual[field]:
                    raise ValueError(f'Script field changed {key}:{expected["page"]}:{field}')
        old,new = markdown_blocks(original/'lesson.md'),markdown_blocks(folder/'lesson.md')
        if len(new)!=len(old)+1:
            raise ValueError('Markdown page count')
        for p in lesson['pages']:
            if p['oldPage']:
                expected=old[p['oldPage']-1].replace('90分钟 · 24页课堂版',f'90分钟 · {lesson["newSlideCount"]}页课堂版')
                if new[p['page']-1]!=expected:
                    raise ValueError(f'Original MD physics content changed: {key}:{p["oldPage"]}')
        for name,checksum in lesson['oldAssets'].items():
            if sha(folder/'assets'/name)!=checksum:
                raise ValueError(f'Original scientific asset changed: {key}:{name}')
        video = folder/'assets/media-observation.mp4'
        poster = folder/'assets/media-observation.png'
        if sha(video)!=topic['video_sha256'] or sha(poster)!=topic['poster_sha256']:
            raise ValueError(f'Media input is stale: {key}')
        receipt_path=WORK/'pptx_receipts'/lesson['directory']/'completed.json'
        receipt=load(receipt_path)
        if sha(folder/'lesson.pptx')!=receipt['finalSha256']:
            raise ValueError(f'PPT is not the validated final file: {key}')
        pptcheck=verify_integration(original/'lesson.pptx',folder/'lesson.pptx',lesson['insertBefore'],lesson['pages'],video)
        if not pptcheck['passed'] or not pptcheck['allOriginalAssetsByteIdentical']:
            raise ValueError(f'PPT integration mismatch: {key}')
        finalizer=load(receipt['finalizerReceipt'])
        if finalizer['finalSha256']!=receipt['finalSha256'] or not finalizer['firstPartyImport']['passed']:
            raise ValueError('Finalizer evidence mismatch')
        pdf=PdfReader(folder/'lesson.pdf')
        if len(pdf.pages)!=lesson['newSlideCount'] or any(tuple(p.mediabox)!=(0,0,960,540) for p in pdf.pages):
            raise ValueError('PDF size/count')
        annots = pdf.pages[lesson['mediaPage']-1].get('/Annots',[])
        if not any(a.get_object().get('/A',{}).get('/URI')=='assets/media-observation.mp4' for a in annots):
            raise ValueError('PDF local video link missing')
        if lesson['course']=='大学物理2':
            cover=pdf.pages[0].extract_text()
            if f'90分钟 · {lesson["newSlideCount"]}页课堂版' not in cover or '24页课堂版' in cover:
                raise ValueError('Stale cover count')
        if sha(folder/'逐字稿.pdf')!=script_receipts[key]['sha256']:
            raise ValueError('Stale teacher PDF receipt')
        for ref in re.findall(r'\]\(([^)]+)\)',(folder/'lesson.md').read_text(encoding='utf-8')):
            if not re.match(r'https?://',ref) and not (folder/unquote(ref.split('#')[0])).exists():
                raise ValueError(f'MD local link missing: {key}:{ref}')
        rows.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'title':lesson['title'],
            'directory':lesson['directory'],'slides':lesson['newSlideCount'],'mediaPage':lesson['mediaPage'],
            'minutes':90,'topic_id':c['topic_id'],'media_kind':c['media_kind'],
            'sha256':{name:sha(folder/name) for name in CORE},'video_sha256':sha(video),'poster_sha256':sha(poster),
            'allOriginalAssetsByteIdentical':True,'allOriginalPhysicsBodiesPreserved':True,
            'allNotesExactlySynchronized':True,'embeddedVideoInternal':True,
            'pptxFinalizerReceipt':str(Path(receipt['finalizerReceipt']).resolve())})
    report={'schema':1,'status':'passed','passed':True,'lessonCount':72,
            'totalSlides':sum(r['slides'] for r in rows),'totalClassHours':144,
            'mediaTopics':len(media),'stepReadingLessons':sum(r['media_kind']!='物理模型动画' for r in rows),
            'formulaModelLessons':sum(r['media_kind']=='物理模型动画' for r in rows),
            'originalSourceSlidesPreserved':2122,'approvedCoverCountCorrections':16,
            'powerPointActualPlaybackTested':False,
            'powerPointTestingLimitation':'本机桌面控制两次返回 GetCursorPos failed: 拒绝访问 (0x80070005)，因此未完成PowerPoint放映实测；已完成全部文件包、内嵌媒体、字体、版式、导入与备注检查。',
            'mediaQAPath':str(WORK/'media_output_qa.json'),'scriptQAPath':str(WORK/'script_visual_qa.json'),
            'lessons':rows}
    save(WORK/'completion_audit.json',report)
    print(json.dumps({'passed':True,'lessons':len(rows),'slides':report['totalSlides']}))
    return report


def atomic_copy(source,target):
    target.parent.mkdir(parents=True,exist_ok=True)
    temporary=target.with_name(target.name+'.codex-updating')
    if temporary.exists():
        if sha(temporary)!=sha(source):
            raise FileExistsError(f'Incomplete publish temporary requires inspection: {temporary}')
    else:
        shutil.copy2(source,temporary)
    if sha(temporary)!=sha(source):
        raise ValueError('Publish copy checksum mismatch')
    os.replace(temporary,target)


def write_public_text(target,text):
    """Keep one pre-publication metadata copy, then replace atomically."""
    relative=target.relative_to(PUBLIC)
    staged=WORK/'publish_metadata'/relative
    baseline=load(WORK/'metadata_baseline.json')['files']
    expected=baseline.get(relative.as_posix())
    if target.exists():
        allowed=([expected['sha256']] if expected else [])+([sha(staged)] if staged.exists() else [])
        if sha(target) not in allowed:
            raise ValueError(f'Public metadata changed during task: {target}')
    staged.parent.mkdir(parents=True,exist_ok=True)
    staged.write_text(text,encoding='utf-8')
    atomic_copy(staged,target)


def write_public_json(target,data):
    write_public_text(target,json.dumps(data,ensure_ascii=False,indent=2)+'\n')


def publish():
    report=audit()
    inputs=load(WORK/'completion_inputs.json')['lessons']
    # A user edit since the initial read is never silently overwritten.
    for lesson in inputs:
        for record in lesson['files']:
            if sha(record['original']) not in (record['sha256'],sha(Path(lesson['stageDirectory'])/record['name'])):
                raise ValueError(f'Published source changed during the task; stop: {record["original"]}')
    capture_metadata_baseline()
    save(WORK/'courseware_publication_receipt.json',{'status':'publishing',
         'backup':str(WORK/'original'),'lessonCount':len(inputs)})
    published=[]
    for lesson in inputs:
        stage,target=Path(lesson['stageDirectory']),Path(lesson['publicDirectory'])
        for name in ('media-observation.mp4','media-observation.png','media-observation.json'):
            atomic_copy(stage/'assets'/name,target/'assets'/name)
        for name in ('lesson.pdf','lesson.pptx','逐字稿.pdf','逐字稿.md','lesson.md'):
            atomic_copy(stage/name,target/name)
        for name in CORE:
            if sha(stage/name)!=sha(target/name):
                raise ValueError('Published final bytes differ')
        published.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'directory':lesson['directory']})
    publish_indices(report,inputs)
    write_public_json(PUBLIC/'完整课件清单.json',report)
    for lesson in inputs:
        stage,target=Path(lesson['stageDirectory']),Path(lesson['publicDirectory'])
        for name in CORE+['assets/media-observation.mp4','assets/media-observation.png','assets/media-observation.json']:
            if sha(stage/name)!=sha(target/name):
                raise ValueError(f'Final public checksum mismatch: {target/name}')
    verify_public_indices()
    save(WORK/'courseware_publication_receipt.json',{'status':'completed','lessons':published,
         'backup':str(WORK/'original'),'metadataBackup':str(WORK/'original_metadata'),
         'coreFilesOverwritten':len(published)*5,'mediaFilesAdded':len(published)*3,
         'completedUtc':datetime.now(timezone.utc).isoformat(),'allPublicFilesChecksumVerified':True})
    print(json.dumps({'published':len(published),'coreFilesOverwritten':len(published)*5,'slides':report['totalSlides']},ensure_ascii=False))


def publish_indices(report,inputs):
    publish_media_index(report,inputs)
    model_lessons=sum(x['media']['media_kind']=='物理模型动画' for x in inputs)
    media_description=(f'{model_lessons}课使用公式驱动的物理过程或参数扫描模型，均非实验实拍。'
                       if model_lessons==len(inputs) else f'{model_lessons}课使用物理模型，其余使用明确标注的静态分步读图。')
    lines=['# 大学物理1、2、A、B完整课件','',
           '已按教学日历顺序整理。共72次课、144学时、2194页课件；每次课2学时、90分钟。',
           '', 'PPT内已嵌入媒体，逐页备注含教师逐字稿。Markdown和PDF同步；PDF为静态关键帧，可点击画面打开本地短片。',
           '', media_description,
           '', '保留原问题页，再呈现包含原题与参考答案的页面。教材作业、历史背景、原物理图与公式保留。',
           '', '建议首次授课前用本机PowerPoint放映抽查视频与字体；本轮桌面控制权限不足，未作实际放映实测。','']
    for course in ['大学物理1','大学物理2','大学物理A','大学物理B']:
        lines.extend(['## '+course,'','| 次课 | 主题 | 课件 | 教师逐字稿 | 媒体页 |','|---|---|---|---|---|'])
        for lesson in [l for l in inputs if l['course']==course]:
            d=lesson['directory']
            lines.append(f'| {lesson["lessonNo"]:02d} | {lesson["title"]} | [PPT]({d}/lesson.pptx) · [PDF]({d}/lesson.pdf) · [MD]({d}/lesson.md) | [PDF]({d}/逐字稿.pdf) · [MD]({d}/逐字稿.md) | 第{lesson["mediaPage"]}页 · [短片]({d}/assets/media-observation.mp4) |')
        lines.append('')
    lines.extend(['## 使用说明','',
        'PPT放映模式单击媒体画面播放。复制PPT到其他电脑时，视频已内嵌；复制PDF/Markdown时，请保留各课的assets文件夹。',
        '', '[检查摘要](完整课件检查报告.md) · [共用媒体索引](共用媒体素材/README.md)',''])
    index=PUBLIC/'全部课件索引.md'
    write_public_text(index,'\n'.join(lines))
    # Keep existing entry points useful without retaining obsolete page counts.
    for group,courses in [('大学物理1和2',['大学物理1','大学物理2']),('大学物理A和B',['大学物理A','大学物理B'])]:
        candidates=['PowerPoint课件索引.md'] if group=='大学物理1和2' else ['大学物理AB课件索引.md']
        for name in candidates:
            target=PUBLIC/group/name
            group_lines=['# '+group+'课件索引','','[四门课完整索引](../全部课件索引.md)',
                         '', '## 按教学日历的授课顺序','',
                         '按下列课程及编号依次授课；忽略日历学年。每次课2学时、90分钟。','']
            if group=='大学物理A和B':
                group_lines.extend(['大学物理B按已确认方案：第3周空白的4学时用于第13周量子论，合计40学时、20次课。',''])
            for lesson in [l for l in inputs if l['course'] in courses]:
                rel=Path(lesson['directory']).relative_to(group).as_posix()
                week=lesson_week(lesson)
                group_lines.append(f'- {lesson["course"]} 第{lesson["lessonNo"]:02d}次课（{week}；{lesson["chapter"]}）{lesson["title"]}：[PPT]({rel}/lesson.pptx) · [PDF]({rel}/lesson.pdf) · [逐字稿]({rel}/逐字稿.pdf)')
            write_public_text(target,'\n'.join(group_lines)+'\n')
        update_group_metadata(group,courses,report,inputs)
    root_readme=PUBLIC/'README.md'
    write_public_text(root_readme,'# 大学物理教学课件\n\n[打开四门课全部课件索引](全部课件索引.md)\n\n大学物理1、2各16次课，A、B各20次课，合计72次课。Markdown、PDF、含逐字稿备注的PPT同步更新。\n\n[检查摘要](完整课件检查报告.md) · [媒体素材](共用媒体素材/README.md)\n')
    summary=['# 完整课件检查摘要','',
        '当前目录包含72份课件及72份教师逐字稿。共2194页课件；每课90分钟。','',
        '- 2122页原物理内容、全部原图与公式保留；仅更新页脚页码，以及16张旧封面的陈旧页数。',
        '- 每课配套1页媒体观察，原题目与含原题的答案页顺序保持；含结论的新模型位于讲评之后。',
        '- 72份PPT均含内嵌MP4，2194页备注与新版逐字稿逐字核对。',
        '- 72份学生PDF页数、页面尺寸、本地短片链接及全部MD相对链接检查通过。',
        '- 原版已在本次工作区私有备份，未删除原物理图或教材内容。','',
        '## 媒体性质','',
        media_description+'各主题按自身方程和边界条件生成，物体运动与数学参数扫描分别标明。','',
        '## 验证范围与限制','',
        '已做文件包结构、关系、字体、版式、完整导入、备注一致性、媒体与教师稿视觉检查。原相邻页面正文区经前后逐像素比较，未发生版式变化。',
        '',report['powerPointTestingLimitation'],
        '', 'PDF原有页保留原矢量与文本。新增媒体页使用高分辨率静态关键帧页面；短片通过相对链接打开，PDF本身不播放视频。','']
    if report.get('motionRevision',{}).get('status')=='passed':
        summary.extend(['## 静态短片替换复核','',
            '本轮将40个静态读图主题全部替换为有物理状态或参数变化的动画，同步更新70套课件；另2课原有弹簧模型保留。当前72课共用41个模型主题，不再使用静态读图短片。',
            '', '40个新主题均为8秒、24帧/秒；共7680个实际MP4解码帧经顺序与模型数据核对，各主题的首、中、末帧另作目视复核。70张学生PDF新页和79页模型逐字稿实际页面均已逐张目检。',
            '', '视频均为模型说明，不是实验实拍；实际物体运动、准静态过程和参数扫描以各主题字幕及讲稿说明为准。',''])
    write_public_text(PUBLIC/'完整课件检查报告.md','\n'.join(summary))
    # Check every relative link in the delivery index against the actual public tree.
    for ref in re.findall(r'\]\(([^)]+)\)',index.read_text(encoding='utf-8')):
        if not (PUBLIC/unquote(ref)).exists():
            raise ValueError(f'Published index link missing: {ref}')


def publish_media_index(report,inputs):
    root=PUBLIC/'共用媒体素材'
    generated=load(WORK/'media_generation.json')['topics']
    resources=root/'完整课件视频'
    resources.mkdir(parents=True,exist_ok=True)
    rows=[]
    topic_records=[]
    for topic in generated:
        stem=topic['topic_id']
        for field,suffix in [('video_path','.mp4'),('poster_path','.png')]:
            atomic_copy(Path(topic[field]),resources/(stem+suffix))
        graph=Path(topic.get('submitted_workflow','tmp/physics_comfy_20261018/analytic_hd_graph/analytic_spring_final_api.json'))
        if graph.exists():
            atomic_copy(graph,resources/(stem+'_API.json'))
        if topic.get('local_input_png') and Path(topic['local_input_png']).exists():
            atomic_copy(Path(topic['local_input_png']),resources/(stem+'_参考输入.png'))
        is_model=stem=='spring_energy' or 'analytic' in topic.get('video_kind','') or topic.get('media_kind')=='物理模型动画'
        topic_records.append({'topic_id':stem,'theme':topic['theme'],'kind':'公式驱动模型' if is_model else '分步读图',
            'seconds':topic['duration_seconds'],'video':f'完整课件视频/{stem}.mp4',
            'poster':f'完整课件视频/{stem}.png','video_sha256':topic['video_sha256'],
            'poster_sha256':topic['poster_sha256'],
            'source_asset_sha256':topic.get('sourceModuleSha256',topic.get('source_asset_sha256')),
            'source_asset_path':topic.get('sourceModule',topic.get('source_asset_path')),'prompt_id':topic.get('prompt_id'),
            'status':'已嵌入对应PPT并同步PDF及逐字稿'})
    for lesson in inputs:
        c=lesson['media']
        rows.append({'course':lesson['course'],'lesson_no':lesson['lessonNo'],'title':lesson['title'],
            'media_page':lesson['mediaPage'],'topic_id':c['topic_id'],'kind':c['media_kind'],
            'pptx':'../'+lesson['directory']+'/lesson.pptx',
            'video':'完整课件视频/'+c['topic_id']+'.mp4',
            'duration_minutes_after_integration':90,'media_activity_seconds':60,
            'status':'已嵌入PPT；PDF含关键帧与本地链接；逐字稿已同步'})
    write_public_json(root/'四门课视频插入清单.json',{'status':'completed','lessons':rows,'topics':topic_records,
        'counts':{'lessons':len(rows),'topics':len(topic_records),
                  'step_reading_lessons':sum(x['kind']!='物理模型动画' for x in rows),
                  'formula_model_lessons':sum(x['kind']=='物理模型动画' for x in rows)},
        'experimental_footage_obtained':False,
        'media_nature':'物理过程与参数扫描模型按方程生成，非实验实拍；任何保留的静态读图均明确标注。'})
    lines=['# 四门课媒体插入清单','',
        '以下72课均已实际接入。每课包含1个60秒媒体观察环节，整课仍为90分钟。',
        '', '| 课程 | 次课 | 主题 | 新版媒体页 | 类型 | 文件 |','|---|---|---|---|---|---|']
    for row in rows:
        lines.append(f'| {row["course"]} | {row["lesson_no"]:02d} | {row["title"]} | {row["media_page"]} | {row["kind"]} | [PPT]({row["pptx"]}) · [短片]({row["video"]}) |')
    write_public_text(root/'四门课视频插入清单.md','\n'.join(lines)+'\n')
    lines=['# 共用媒体素材','',
        '72课的媒体现已嵌入对应PPT，学生PDF、Markdown和教师逐字稿同步完成。',
        '', '[返回全部课件](../全部课件索引.md) · [逐课插入位置](四门课视频插入清单.md)',
        '', '## 媒体性质','',
        '模型主题以1280×720、24帧/秒的连续画面展示物理过程或明确标注的参数扫描。每个主题的时长及类型见下表，不将镜头缩放当作物理运动。',
        '', '弹簧主题为6秒、1280×720、24帧/秒的公式驱动模型：T=2秒、A=96源像素；未作米制标定，不据图像拟合弹簧劲度或质量。',
        '', '本批不是实验实拍。原静态读图已由适用的公式模型替换，图中过程、参数、时间和几何均须按各主题给出的模型条件理解。',
        '', '## 主题索引','', '| 主题 | 类型 | 短片 |','|---|---|---|']
    for topic in topic_records:
        lines.append(f'| {topic["theme"]} | {topic["kind"]} · {topic["seconds"]}秒 | [播放]({topic["video"]}) |')
    lines.extend(['','## 使用与复现','',
        'PPT中视频为内嵌文件，无需连接ComfyUI服务器。Markdown/PDF通过各课assets中的同名本地短片访问。',
        '', '完整课件视频目录保留关键帧、API工作流和模型资料，不使用参考PPT截图。API工作流使用本次ComfyUI输入名称；迁移后须按模型源代码重新生成帧、上传全部顺序帧并更新LoadImage路径，不可只上传海报代替动态帧。',''])
    write_public_text(root/'README.md','\n'.join(lines))


def original_metadata(path):
    backup=WORK/'original_metadata'/path.relative_to(PUBLIC)
    return load(backup) if backup.exists() else {}


def capture_metadata_baseline():
    path=WORK/'metadata_baseline.json'
    if path.exists():
        for record in load(path)['files'].values():
            if sha(record['backup'])!=record['sha256']:
                raise ValueError('Metadata backup changed')
        return
    candidates=list(PUBLIC.glob('*'))
    for name in ('大学物理1和2','大学物理A和B','共用媒体素材'):
        candidates.extend((PUBLIC/name).glob('*'))
    records={}
    for source in candidates:
        if not source.is_file() or source.suffix not in ('.md','.json','.txt'): continue
        relative=source.relative_to(PUBLIC)
        target=WORK/'original_metadata'/relative
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(source,target)
        if sha(source)!=sha(target): raise ValueError('Metadata backup copy failed')
        records[relative.as_posix()]={'sha256':sha(source),'backup':str(target)}
    save(path,{'files':records,'absentPathsWereNotCaptured':True})


def lesson_week(lesson):
    text=(Path(lesson['stageDirectory'])/'lesson.md').read_text(encoding='utf-8')
    week=re.search(r'^week:\s*"?([^\n"]+)',text,re.M)
    if not week: return '见教学日历'
    week=week[1].strip()
    return '第'+week+'周' if week.isdigit() else week


def update_group_metadata(group,courses,report,inputs):
    root=PUBLIC/group
    lessons=[x for x in inputs if x['course'] in courses]
    slides=sum(x['newSlideCount'] for x in lessons)
    intro=[f'# {group}课堂课件','',
           f'本目录共{len(lessons)}次课、{len(lessons)*2}学时、{slides}页；每次90分钟。按教学日历的章节及文件夹编号顺序授课，学年只作模板信息。','',
           '[四门课总索引](../全部课件索引.md) · [教师逐字稿](教师逐字稿索引.md) · [新版检查摘要](../完整课件检查报告.md)','',
           'PPT已嵌入对应短片，逐页备注含逐字稿。问题页与含原题的参考答案页保持分开。原物理图、教材作业和历史背景保留。',
           '', '物理模型不等于实验录像；本机PowerPoint实际播放尚受桌面权限限制，授课前请放映抽查。','']
    teacher=[f'# {group}教师逐字稿','',f'{len(lessons)}次课，逐页对应新版{slides}页课件，每次90分钟。',
             '', '逐字稿PDF为备课版，其物理页数不等于课件页数；PPT备注含同一份讲述及教师操作。',
             '', '[四门课总索引](../全部课件索引.md)','']
    for course in courses:
        intro.extend(['## '+course,''])
        teacher.extend(['## '+course,''])
        for lesson in [x for x in lessons if x['course']==course]:
            d=Path(lesson['directory']).relative_to(group).as_posix()
            text=f'第{lesson["lessonNo"]:02d}次课 {lesson["title"]}（{lesson["newSlideCount"]}页，90分钟）'
            intro.append(f'- {text}：[PPT]({d}/lesson.pptx) · [PDF]({d}/lesson.pdf) · [MD]({d}/lesson.md)')
            teacher.append(f'- {text}：[教师PDF]({d}/逐字稿.pdf) · [教师MD]({d}/逐字稿.md) · [PPT备注]({d}/lesson.pptx)')
        intro.append('')
        teacher.append('')
    if group=='大学物理1和2':
        intro.extend(['## 备课资料与历史记录','',
          '[历史背景](历史背景补充说明.md) · [情景图修订记录](情景图修订说明.md)',
          '', '旧构建与配图修订记录用于追溯；其中旧页码不是新版授课页码。当前页数、文件哈希和时间安排以manifest.json及新版检查摘要为准。',''])
    write_public_text(root/'README.md','\n'.join(intro))
    write_public_text(root/'教师逐字稿索引.md','\n'.join(teacher))
    old=original_metadata(root/'manifest.json')
    old_items={(x['course'],x['lessonNo']):x for x in old.get('artifacts',[])}
    artifacts=[]
    for lesson in lessons:
        item=dict(old_items.get((lesson['course'],lesson['lessonNo']),{}))
        remap={p['oldPage']:p['page'] for p in lesson['pages'] if p['oldPage']}
        d=Path(lesson['directory']).relative_to(group).as_posix()
        folder=Path(lesson['stageDirectory'])
        for field in ('questionOnlyPages','questionScenePages','answerOnlyPages'):
            item[field]=[remap[p] for p in item.get(field,[])]
        roles=[]
        old_roles={p['page']:p for p in item.get('pageRoles',[])}
        for p in lesson['pages']:
            role=dict(old_roles.get(p['oldPage'],{}))
            role.update(page=p['page'],role=p['role'])
            if not p['oldPage']:
                role.update(sourceSlide=None,questionOnly=False,questionScene=False,hasAnswer=False,repeatedQuestion=False,label='媒体观察')
            roles.append(role)
        visuals=[]
        for visual in item.get('visuals',[]):
            visual=dict(visual)
            if 'slide' in visual: visual['slide']=remap[visual['slide']]
            visuals.append(visual)
        if not visuals:
            for p,block in zip(lesson['pages'],markdown_blocks(folder/'lesson.md')):
                for alt,ref in re.findall(r'!\[([^\]]*)\]\(([^)]+)\)',block):
                    image=folder/unquote(ref)
                    if ref=='assets/media-observation.png' or re.match(r'https?://',ref) or not image.is_file():
                        continue
                    visuals.append({'slide':p['page'],'file':d+'/'+ref,'sha256':sha(image),'alt':alt,
                                    'credit':'保留的原课件科学图示'})
        visuals.append({'slide':lesson['mediaPage'],'file':d+'/assets/media-observation.png',
                        'sha256':sha(folder/'assets/media-observation.png'),'kind':lesson['media']['media_kind'],
                        'alt':lesson['media']['title'],'credit':'既有物理图的分步观察或公式驱动模型，不是参考PPT截图'})
        if item.get('qaFiles'):
            item['historicalQaFiles']=item.pop('qaFiles')
        item.update(course=lesson['course'],lessonNo=lesson['lessonNo'],title=lesson['title'],
                    week=lesson_week(lesson),
                    chapter=lesson['chapter'],directory=d,teachingHours=2,durationMinutes=90,
                    markdown=d+'/lesson.md',pdf=d+'/lesson.pdf',pptx=d+'/lesson.pptx',
                    slideCount=lesson['newSlideCount'],pageRoles=roles,
                    slideTimings=[{'slide':p['page'],'minutes':p['minutes']} for p in lesson['pages']],
                    visuals=visuals,visualCount=len(visuals),
                    sha256={k:sha(folder/n) for k,n in [('markdown','lesson.md'),('pdf','lesson.pdf'),('pptx','lesson.pptx')]},
                    bytes={k:(folder/n).stat().st_size for k,n in [('markdown','lesson.md'),('pdf','lesson.pdf'),('pptx','lesson.pptx')]},
                    transcript={'markdown':d+'/逐字稿.md','pdf':d+'/逐字稿.pdf',
                                'markdownSha256':sha(folder/'逐字稿.md'),'pdfSha256':sha(folder/'逐字稿.pdf'),
                                'sourcePages':lesson['newSlideCount'],'pdfPages':len(PdfReader(folder/'逐字稿.pdf').pages),'durationMinutes':90},
                    media={'page':lesson['mediaPage'],'video':d+'/assets/media-observation.mp4',
                           'embeddedInPptx':True,'kind':lesson['media']['media_kind']},
                    currentQaReport='../完整课件检查报告.md')
        artifacts.append(item)
    current={'schemaVersion':2,'generatedAt':datetime.now(timezone.utc).isoformat(),
             'artifactCount':len(lessons),'pairCount':len(lessons),'totalSlides':slides,
             'courses':[{'course':course,'lessonCount':sum(x['course']==course for x in lessons)} for course in courses],
             'format':{'markdownEncoding':'UTF-8','teachingHoursPerLesson':2,'classDurationMinutes':90,
                       'pdfPageSizePt':{'width':960,'height':540},'aspectRatio':'16:9'},
             'artifacts':artifacts,
             'priorRevisionMetadata':{k:v for k,v in old.items() if k not in ('artifacts','format','generatedAt','artifactCount','pairCount','totalSlides','courses')},
             'priorRevisionMetadataScope':'历史修订记录，内含旧页码和旧统计；当前数据以本文件顶层及artifacts为准。'}
    write_public_json(root/'manifest.json',current)
    write_public_json(root/'课件检查报告.json',{'checkedAt':datetime.now(timezone.utc).isoformat(),
        'passed':True,'lessonCount':len(lessons),'totalSlides':slides,'minutesPerLesson':90,
        'source':'../完整课件清单.json','limitations':[report['powerPointTestingLimitation']],
        'lessons':[x for x in report['lessons'] if x['course'] in courses]})
    build=root/'build-report.json'
    if build.exists():
        history=original_metadata(build)
        history.update(status='historical_build_record',
                       recordScope='保留的原构建历史；内含旧页码、计数、哈希及路径，不代表当前课件。',
                       currentManifest='manifest.json',currentCheckReport='课件检查报告.json')
        write_public_json(build,history)
    for name in ('历史背景补充说明.md','情景图修订说明.md'):
        path=root/name
        if path.exists():
            backup=WORK/'original_metadata'/path.relative_to(PUBLIC)
            text=(backup if backup.exists() else path).read_text(encoding='utf-8')
            if name=='历史背景补充说明.md':
                text=remap_history_markdown(text,lessons)
                notice='> 本文课件页码已同步新版；史实、教学条件与资料来源保留。[新版课件索引](../全部课件索引.md)。\n\n'
            else:
                notice='> 历史修订记录：下文页码及统计属于当时版本，不代表现版。当前数据见[新版检查摘要](../完整课件检查报告.md)。\n\n'
            write_public_text(path,notice+text)
    if group=='大学物理1和2':
        update_figure_metadata(root,lessons)


def remap_history_markdown(text,lessons):
    maps={(x['course'],x['lessonNo']):{p['oldPage']:p['page'] for p in x['pages'] if p['oldPage']} for x in lessons}
    key=None
    result=[]
    for line in text.splitlines():
        if line.startswith('| 大学物理'):
            cells=line.split('|')
            if len(cells)>6 and cells[2].strip().isdigit():
                mapping=maps[(cells[1].strip(),int(cells[2]))]
                cells[5]=re.sub(r'\d+',lambda m:str(mapping[int(m[0])]),cells[5])
                line='|'.join(cells)
        heading=re.match(r'^### (大学物理[12]) 第(\d+)课',line)
        if heading: key=heading[1],int(heading[2])
        if key and line.startswith('位置：'):
            line=re.sub(r'课件第([\d、]+)页',lambda m:'课件第'+re.sub(r'\d+',lambda n:str(maps[key][int(n[0])]),m[1])+'页',line)
        result.append(line)
    return '\n'.join(result)+'\n'


def update_figure_metadata(root,lessons):
    maps={(x['course'],x['lessonNo']):{p['oldPage']:p['page'] for p in x['pages'] if p['oldPage']} for x in lessons}
    path=root/'情景图配图记录.json'
    if path.exists():
        data=original_metadata(path)
        for item in data.get('generatedImages',[]):
            mapping=maps[(item['course'],item['lessonNo'])]
            item['pages']=[mapping[p] for p in item.get('pages',[])]
        data['completionPageMapping']='课件显示页码已同步新增媒体页；来源页码和教材页码保持原义。'
        write_public_json(path,data)
    path=root/'历史背景配图记录.json'
    if path.exists():
        data=original_metadata(path)
        for item in data.values():
            if isinstance(item,dict) and 'slide' in item and 'course' in item:
                item['slide']=maps[(item['course'],item['lessonNo'])][item['slide']]
        write_public_json(path,data)
    path=root/'视觉素材来源.json'
    if path.exists():
        data=original_metadata(path)
        for item in data.get('visuals',[]):
            if 'slide' in item:
                item['slide']=maps[(item['course'],item['lessonNo'])][item['slide']]
        for lesson in lessons:
            rel=Path(lesson['directory']).relative_to(root.name).as_posix()
            poster=Path(lesson['stageDirectory'])/'assets/media-observation.png'
            data['visuals'].append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],
                'slide':lesson['mediaPage'],'file':rel+'/assets/media-observation.png',
                'sha256':sha(poster),'kind':lesson['media']['media_kind'],
                'declaration':'公式驱动物理模型的关键帧，不是实验实拍或参考PPT截图。'})
        data['visualCount']=len(data['visuals'])
        data['uniqueCount']=len({v['file'] for v in data['visuals']})
        data['completionPageMapping']='课件显示页码已同步；sourcePage、sourceSha256等来源信息不变。'
        write_public_json(path,data)


def verify_public_indices():
    """Only completed artifacts may be advertised by a live index."""
    for staged in (WORK/'publish_metadata').rglob('*.md'):
        public=PUBLIC/staged.relative_to(WORK/'publish_metadata')
        if sha(staged)!=sha(public):
            raise ValueError(f'Metadata was not published: {public}')
        for ref in re.findall(r'\]\(([^)]+)\)',public.read_text(encoding='utf-8')):
            ref=unquote(ref.strip('<>').split('#')[0])
            if not ref or re.match(r'[a-z]+://',ref): continue
            if not (public.parent/ref).exists():
                raise ValueError(f'Public metadata link missing: {public}:{ref}')


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('phase',choices=['audit','publish'])
    args=parser.parse_args()
    {'audit':audit,'publish':publish}[args.phase]()


if __name__=='__main__':
    main()

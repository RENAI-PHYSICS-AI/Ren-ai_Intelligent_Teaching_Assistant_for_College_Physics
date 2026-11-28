"""Independent preservation audit and private publication-plan preparation.

This file never writes to public paths. Run --audit after merge, then
--prepare-metadata after finalizer evidence is available. The publication plan
binds exact candidate bytes and baseline preconditions for root to publish.
"""
from __future__ import annotations
import argparse,copy,json,re
from pathlib import Path
from pypdf import PdfReader
import integrate_physics_pptx_media as opc
import merge_physics_rotation as rotation
import merge_physics_history_portraits as merger
from complete_physics_courseware import parse_transcript

def load(p):return merger.load(p)
def sha(p):return merger.sha(p)
def save(p,value):merger.save(p,value)
def k(row):return merger.key(row)
def original_page_map(lesson):return {p['oldPage']:i for i,p in enumerate(lesson['pages'],1) if p.get('oldPage')}

def prepare_source_notes(work):
    plan=load(work/'authored_plan.json');people=load(work/'persons.json')['persons'];uses={person['id']:[] for person in people}
    for lesson in plan['lessons']:
        for page_no,page in enumerate(lesson['pages'],1):
            if not page.get('donorKind'):continue
            for person_id in page['personIds']:
                person=next(p for p in people if p['id']==person_id)
                uses[person_id].append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'page':page_no,'title':page['title'],
                    'historyId':page['historyId'],'directory':lesson['directory'],
                    'portraitPath':'../'+lesson['directory']+'/'+person['portraitAsset'],
                    'pptx':'../'+lesson['directory']+'/lesson.pptx','pdf':'../'+lesson['directory']+'/lesson.pdf'})
    output=[]
    fields=('id','name','fullName','lifeDates','creator','imageDate','imageNature','license','licenseUrl','collection','width','height','imageBytes','facts','caveats','caveatSources')
    lines=['# 历史人物素材说明','','供教师备课与后续维护使用。18个历史主题覆盖34次课，使用19位人物的历史肖像、版画或照片。学生课件不展示来源页脚，完整史实与图像性质同时保存在对应逐字稿和PPT备注中。',
      '','同一人物在大学物理1/A、2/B对应章节中可能重复使用。人物形象与原物理装置示意分开标识，不能把画像、版画或后世纪念像当作人物实拍照片，也不能把教学装置图当作历史原物。','']
    for person in people:
        item={field:copy.deepcopy(person[field]) for field in fields if field in person}
        license_url=person.get('licenseUrl') or person['imagePage']+'#Licensing'
        item.update(imagePage=person['imagePage'],originalImageUrl=person['imageUrl'],licenseUrl=license_url,imageSha256=person.get('imageSha256') or person['sha256'],uses=uses[person['id']])
        if not item['uses']:raise AssertionError('Unused person in source manifest '+person['id'])
        output.append(item)
        lines.extend([f'## {person["name"]}（{person["lifeDates"]}）','',
            f'- 形象性质：{person["imageNature"]}',f'- 作者：{person["creator"]}',f'- 图像年代：{person["imageDate"]}',
            f'- 许可：{person["license"]}',f'- [图像原页面]({person["imagePage"]}) · [原始图像文件]({person["imageUrl"]}) · [许可说明]({license_url})',
            f'- 文件 SHA256：`{item["imageSha256"]}`','', '使用位置：',''])
        for occurrence in item['uses']:
            lines.append(f'- {occurrence["course"]}第{occurrence["lessonNo"]:02d}课第{occurrence["page"]}页：{occurrence["title"]}。 [PPT]({occurrence["pptx"]}) · [PDF]({occurrence["pdf"]}) · [人物图像]({occurrence["portraitPath"]})')
        lines.extend(['','史实查阅：',''])
        for fact in person.get('facts',[]):lines.append(f'- {fact["text"]} [{fact.get("sourceTitle","资料")}]({fact["url"]})')
        if person.get('caveats'):
            lines.extend(['','备课边界：',''])
            lines.extend('- '+value for value in person['caveats'])
        if person.get('caveatSources'):
            lines.extend(['','边界资料：',''])
            lines.extend(f'- [资料 {i}]({url})' for i,url in enumerate(person['caveatSources'],1))
        lines.append('')
    relative='共用媒体素材/历史人物素材说明';destination=work/'metadata_prepared'
    data={'schema':1,'purpose':'教师备课与素材维护','historyTopics':18,'coveredLessons':34,'portraitPersons':len(output),
       'portraitOccurrences':sum(len(p['uses']) for p in output),'studentVisibleSourceFooter':False,'persons':output}
    save(destination/(relative+'.json'),data)
    target=destination/(relative+'.md');target.parent.mkdir(parents=True,exist_ok=True);target.write_text('\n'.join(lines),encoding='utf8')
    return [relative+'.json',relative+'.md']

def artifact_paths(work,lesson,candidate_root,pptx_root=None):
    root=work/candidate_root;folder=root/lesson['directory']
    paths={name:folder/name for name in merger.CORE}
    if pptx_root:paths['lesson.pptx']=Path(pptx_root)/lesson['directory']/'lesson.pptx'
    for path in paths.values():
        if not path.resolve().is_relative_to(work):raise AssertionError('Artifact outside private workspace')
    return paths

def ppt_movies(package,slides):
    records=[]
    for page,part in enumerate(slides,1):
        refs=[]
        for row in opc.relationship_rows(package,part):
            # helper returns relationship dictionaries, including TargetMode.
            if row.get('TargetMode')=='External':continue
            typ=row.get('Type','');target=row.get('Target','')
            if target.lower().endswith('.mp4') and (typ.endswith('/video') or typ.endswith('/media')):
                resolved=opc.resolve_target(part,target)
                if resolved not in refs:refs.append(resolved)
        for ref in refs:records.append({'page':page,'part':ref,'sha256':opc.sha(package[ref])})
    return records

def audit(work,candidate_root='candidates',pptx_root=None):
    baseline=load(work/'baseline.json');plan=load(work/'authored_plan.json');rows={k(r):r for r in baseline['lessons']}
    merger.validate_plan(plan,baseline);reports=[];artifacts=[]
    for lesson in plan['lessons']:
        src=work/'baseline'/lesson['directory'];paths=artifact_paths(work,lesson,candidate_root,pptx_root)
        for path in paths.values():
            if not path.is_file():raise FileNotFoundError(path)
        _,pages=merger.prepare_notes(lesson,src,rows[k(lesson)])
        original,_=opc.read_package(src/'lesson.pptx');package,_=opc.read_package(paths['lesson.pptx'])
        old=opc.slides_in_order(original);final=opc.slides_in_order(package)
        if len(final)!=len(pages):raise AssertionError('PPT count')
        integrity=opc.package_integrity(package)
        if not integrity['passed']:raise AssertionError('PPT integrity')
        unchanged_slides=unchanged_notes=0
        for p,part in zip(pages,final):
            notes=opc.target_of_type(package,part,opc.REL+'notesSlide')
            if len(notes)!=1 or opc.extract_notes_text(package[notes[0]])!=p['noteText']:raise AssertionError('PPT note synchronization')
            if p.get('donorKind'):continue
            prev=old[p['oldPage']-1]
            if p['page']==p['oldPage'] and len(old)==len(final):
                if package[part]!=original[prev]:raise AssertionError('Unrelated slide XML changed')
                unchanged_slides+=1
            else:
                expected=opc.update_footer_bytes(original[prev],p['oldPage'],len(old),p['page'],len(final))
                if p['oldPage']==1:expected=expected.replace(f'90分钟 · {len(old)}页课堂版'.encode(),f'90分钟 · {len(final)}页课堂版'.encode(),1)
                if package[part]!=expected:raise AssertionError('Unexpected existing PPT body change')
            if p['notesPreserved']:
                pn=opc.target_of_type(original,prev,opc.REL+'notesSlide')[0]
                if package[notes[0]]!=original[pn]:raise AssertionError('Unrelated note XML changed')
                unchanged_notes+=1
        if any(package.get(name)!=data for name,data in original.items() if name.startswith('ppt/media/')):raise AssertionError('Original PPT media bytes changed')
        before_movies=ppt_movies(original,old);after_movies=ppt_movies(package,final);mapping=original_page_map(lesson)
        if len(before_movies)!=len(after_movies):raise AssertionError('PPT movie count')
        for before in before_movies:
            if not any(a['sha256']==before['sha256'] and a['page']==mapping[before['page']] for a in after_movies):raise AssertionError('PPT movie page/bytes')
        pdf=PdfReader(paths['lesson.pdf']);prior=PdfReader(src/'lesson.pdf')
        if len(pdf.pages)!=len(pages):raise AssertionError('PDF count')
        unchanged_streams=0
        for p,page in zip(pages,pdf.pages):
            if p.get('donorKind'):
                text=page.extract_text() or ''
                if p['title'] not in text or '来源：' in text or 'https://' in text:raise AssertionError('Target history page title/source treatment')
                continue
            prev=prior.pages[p['oldPage']-1]
            if len(pages)==len(prior.pages):
                if merger.contents_streams(prev)!=merger.contents_streams(page):raise AssertionError('Untouched PDF encoded stream changed')
                unchanged_streams+=1
            for name in ('/Resources','/Annots'):
                if rotation.stream_graph(prev.get(name,{}))-rotation.stream_graph(page.get(name,{})):raise AssertionError('Original PDF font/image/media stream lost')
        oldmovies=rotation.video_facts(prior);newmovies=rotation.video_facts(pdf)
        if len(oldmovies)!=len(newmovies):raise AssertionError('PDF movie count')
        for before in oldmovies:
            after=[r for r in newmovies if r['sha256']==before['sha256'] and r['filename']==before['filename']]
            if len(after)!=1 or after[0]['page']!=mapping[before['page']]:raise AssertionError('PDF movie page')
            if any(after[0][field]!=before[field] for field in ('rect','activation','deactivation','appearanceSha256')):raise AssertionError('PDF movie settings/appearance')
        raw=paths['lesson.md'].read_text(encoding='utf8');_,mdblocks=merger.raw_slide_blocks(raw)
        teacher_raw=paths['逐字稿.md'].read_text(encoding='utf8');_,transcript=parse_transcript(teacher_raw)
        if len(mdblocks)!=len(pages) or len(transcript)!=len(pages) or sum(p['minutes'] for p in transcript)!=90:raise AssertionError('MD/script timing/count')
        for p,q in zip(pages,transcript):
            if any(p[name]!=q[name] for name in ('title','minutes','role','speech','cue','question')):raise AssertionError('Teacher transcript mismatch')
        source_md=(src/'lesson.md').read_text(encoding='utf8');_,old_md=merger.raw_slide_blocks(source_md)
        _,old_teach=merger.raw_teacher_blocks((src/'逐字稿.md').read_text(encoding='utf8'))
        _,new_teach=merger.raw_teacher_blocks(teacher_raw)
        if len(pages)==len(old):
            for p,block,talk in zip(pages,mdblocks,new_teach):
                if p.get('donorKind'):continue
                # Final trailing newline can be normalized, internal bytes cannot.
                if block.rstrip()!=old_md[p['oldPage']-1].rstrip() or talk.rstrip()!=old_teach[p['oldPage']-1].rstrip():raise AssertionError('Unchanged MD/teacher block modified')
        for p in pages:
            if not p.get('oldPage'):continue
            oldscript=parse_transcript((src/'逐字稿.md').read_text(encoding='utf8'))[1][p['oldPage']-1]
            if oldscript['role'] in ('题目','题目与参考答案') and (p['question']!=oldscript['question'] or p['role']!=oldscript['role']):raise AssertionError('Original question-answer changed')
        tpdf=PdfReader(paths['逐字稿.pdf']);teacher_text='\n'.join(pg.extract_text() or '' for pg in tpdf.pages)
        for p in pages:
            if f'课件第{p["page"]:02d}页' not in teacher_text:raise AssertionError('Teacher PDF heading missing')
        for row in rows[k(lesson)]['files']:
            relative=Path(row['relative']).relative_to(lesson['directory'])
            if str(relative).replace('\\','/') in merger.CORE or relative.name=='notes.json':continue
            target=paths['lesson.md'].parent/relative
            if not target.is_file() or sha(target)!=row['sha256']:raise AssertionError('Original supporting asset changed '+str(target))
        records={name:{'path':str(path.resolve()),'sha256':sha(path)} for name,path in paths.items()}
        artifacts.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'directory':lesson['directory'],'files':records})
        reports.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'slides':len(pages),'minutes':90,
            'untouchedSlideXmlByteExact':unchanged_slides,'untouchedNotesXmlByteExact':unchanged_notes,'untouchedPdfEncodedContentsByteExact':unchanged_streams,
            'originalAssetsByteIdentical':True,'originalFontsImagesMediaStreamsRetained':True,'originalQuestionsAnswersRetained':True,
            'pptxVideos':after_movies,'pdfVideos':newmovies})
        print(json.dumps({'audited':k(lesson),'slides':len(pages)},ensure_ascii=False),flush=True)
    selected={k(r) for r in plan['lessons']};untouched=[];total_pages=0;pdf_media=0;ppt_media=0
    for row in baseline['allLessons']:
        if k(row) in selected:
            report=next(r for r in reports if k(r)==k(row));total_pages+=report['slides'];pdf_media+=len(report['pdfVideos']);ppt_media+=len(report['pptxVideos']);continue
        for name,hash in row['actualSha256'].items():
            if sha(Path(baseline['publicRoot'])/row['directory']/name)!=hash:raise AssertionError('Unselected public core file changed')
        total_pages+=row['slides'];pdf_media+=len(row.get('mediaOccurrences',[])) or 1;ppt_media+=len(row.get('mediaOccurrences',[])) or 1;untouched.append(k(row))
    if len(reports)!=34 or total_pages!=2201 or pdf_media!=74 or ppt_media!=74:raise AssertionError('Whole-collection count')
    persons=load(work/'persons.json')['persons']
    report={'passed':True,'lessonCount':72,'affectedLessons':34,'unchangedLessonCount':len(untouched),'totalSlides':total_pages,'classHours':144,
        'mediaTopics':42,'pdfVideoOccurrences':pdf_media,'pptxVideoOccurrences':ppt_media,'historyTopics':18,'portraitPersons':len(persons),
        'records':reports,'artifacts':artifacts,'authoredPlanSha256':sha(work/'authored_plan.json'),'baselineSha256':sha(work/'baseline.json'),
        'candidateRoot':str((work/candidate_root).resolve()),'pptxRoot':str(Path(pptx_root).resolve()) if pptx_root else None,'publicFilesWritten':0}
    save(work/'history_final_integrity_qa.json',report);return report

def prepare_metadata(work,qa_path,pptx_validation=None,pptx_root=None):
    baseline=load(work/'baseline.json');plan=load(work/'authored_plan.json');qa=load(qa_path)
    if not qa['passed'] or qa['authoredPlanSha256']!=sha(work/'authored_plan.json'):raise AssertionError('Stale QA')
    originals={row['directory']:row for row in baseline['lessons']};plans={row['directory']:row for row in plan['lessons']}
    artifacts={row['directory']:row for row in qa['artifacts']};public=Path(baseline['publicRoot']);meta=work/'metadata_prepared';items={}
    for lesson in baseline['allLessons']:
        for name,expected in lesson['actualSha256'].items():
            if sha(public/lesson['directory']/name)!=expected:raise AssertionError('Public core changed since snapshot')
    for lesson in baseline['lessons']:
        for record in lesson['files']:
            if sha(public/record['relative'])!=record['sha256']:raise AssertionError('Public lesson asset changed since snapshot')
    for record in baseline['metadata']:
        if sha(public/record['relative'])!=record['sha256']:raise AssertionError('Public metadata changed since snapshot')
    verified={}
    if pptx_validation:
        validation=load(pptx_validation)
        if not validation['passed'] or len(validation['lessons'])!=34:raise AssertionError('Incomplete finalizer validation')
        verified={row['directory']:row for row in validation['lessons']}
    evidence={}
    for label,path in [('integrity',Path(qa_path)),('pptxFinalization',Path(pptx_validation) if pptx_validation else None),
                       ('pdfValidation',work/'pdf_validation.json'),('historyVisualAudit',work/'history_donor_visual_audit.json'),
                       ('teacherVisualAudit',work/'teacher_history_visual_qa.json')]:
        if path is None or not path.exists():continue
        item=load(path)
        if item.get('passed') is not True and item.get('status')!='passed':raise AssertionError('Evidence is not passed '+label)
        evidence[label]={'path':str(path.resolve()),'sha256':sha(path)}
    def add(relative,source,before):
        src=Path(source).resolve();relative=Path(relative).as_posix()
        if not src.is_relative_to(work) or '..' in Path(relative).parts or Path(relative).is_absolute():raise AssertionError('Unsafe publication plan')
        target=public/relative
        if (sha(target) if target.exists() else None)!=before:raise AssertionError('Public target precondition changed '+relative)
        if before==sha(src):return
        items[relative]={'relative':relative,'source':str(src),'target':str(public/relative),'beforeSha256':before,'afterSha256':sha(src),
                        'backup':str(work/'baseline'/relative) if before is not None else None}
    def metadata(relative,value):
        path=meta/relative;path.parent.mkdir(parents=True,exist_ok=True)
        if isinstance(value,(dict,list)):save(path,value)
        else:path.write_text(value,encoding='utf8')
        old=next((r['sha256'] for r in baseline['metadata'] if r['relative']==relative),None)
        add(relative,path,old)
    manifest=load(work/'baseline/完整课件清单.json')
    for row in manifest['lessons']:
        directory=row['directory']
        if directory not in plans:continue
        lesson=plans[directory];old=originals[directory];binding=copy.deepcopy(artifacts[directory]);mapping=original_page_map(lesson)
        if pptx_root:
            final=Path(pptx_root)/directory/'lesson.pptx'
            if sha(final)!=binding['files']['lesson.pptx']['sha256']:raise AssertionError('Validated PPT differs from audited candidate')
            binding['files']['lesson.pptx']['path']=str(final.resolve())
        row['slides']=lesson['newSlideCount'];row['minutes']=90;row['mediaPage']=mapping[old['mediaPage']]
        for name,entry in binding['files'].items():
            if sha(entry['path'])!=entry['sha256']:raise AssertionError('QA-bound artifact changed')
            row['sha256'][name]=entry['sha256'];add(directory+'/'+name,entry['path'],old['actualSha256'][name])
        for name in ('mediaPages',):
            if name in row:row[name]=[mapping[p] for p in row[name]]
        for occurrence in row.get('mediaOccurrences',[]):occurrence['page']=mapping[occurrence['page']]
        donor=next(p for p in lesson['pages'] if p.get('donorKind'))
        row['historyRevision']={'status':'passed' if verified else 'pending_finalizer','historyId':donor['historyId'],'historyPage':lesson['pages'].index(donor)+1,
            'oldSlides':old['slides'],'newSlides':lesson['newSlideCount'],'originalVideosPreserved':True,'unchangedPhysicsBodiesPreserved':True,
            'unchangedPageNotesXmlByteIdentical':lesson['oldSlideCount']==lesson['newSlideCount'],'fullTeacherTranscriptSynchronized':True}
        if directory in verified:
            proof=verified[directory]
            if proof['sha256']!=binding['files']['lesson.pptx']['sha256']:raise AssertionError('Finalizer not bound to QA bytes')
            row['pptxFinalizerReceipt']=proof['finalizerReceipt']
        cand=Path(binding['files']['lesson.md']['path']).parent
        oldfiles={r['relative']:r['sha256'] for r in old['files']}
        for asset in cand.rglob('*'):
            if not asset.is_file() or asset.name=='notes.json' or asset.parent==cand:continue
            relative=directory+'/'+asset.relative_to(cand).as_posix();before=oldfiles.get(relative)
            if before is not None and before!=sha(asset):raise AssertionError('History revision should not overwrite legacy assets')
            add(relative,asset,before)
    manifest.update(totalSlides=2201,mediaTopics=42,mediaOccurrenceCount=74)
    if sum(r['slides'] for r in manifest['lessons'])!=2201:raise AssertionError('Manifest total')
    manifest['historyRevision']={'status':'passed' if verified else 'pending_finalizer','affectedLessons':34,'historyTopics':18,'portraitPersons':19,'addedSlides':2,
        'originalVideoOccurrencesPreserved':74,'originalModelTopicsPreserved':42,'everyLessonMinutes':90,'finalEvidence':{'path':str(Path(qa_path).resolve()),'sha256':sha(qa_path)},'evidence':evidence}
    metadata('完整课件清单.json',manifest)
    index=(work/'baseline/全部课件索引.md').read_text(encoding='utf8').replace('2199页课件','2201页课件',1)
    lines=index.splitlines();course=None
    for i,line in enumerate(lines):
        if line.startswith('## 大学物理'):course=line[3:]
        for row in manifest['lessons']:
            if row['directory'] not in plans or course!=row['course'] or not line.startswith(f'| {row["lessonNo"]:02d} |'):continue
            if row['course']=='大学物理B' and row['lessonNo'] in (19,20):
                parts=line.split('|');parts[-2]=f' 第{row["mediaPage"]}页 · [短片]({row["directory"]}/assets/media-observation.mp4) ';lines[i]='|'.join(parts)
    index='\n'.join(lines)+'\n';note='已丰富18个物理学史主题，34次课加入19位历史人物的肖像、背景与课堂联系。史实与肖像说明保留在教师稿和PPT备注中，学生页面不增加来源页脚。每课90分钟，原题答页、教材作业和74次视频接入保留。\n\n'
    index=index.replace('## 大学物理1\n',note+'## 大学物理1\n',1);metadata('全部课件索引.md',index)
    report=(work/'baseline/完整课件检查报告.md').read_text(encoding='utf8').replace('共2199页课件','共2201页课件',1)
    report+='\n## 历史背景与人物形象增补\n\n本轮原位丰富32张已有历史讲述页，并在大学物理B第19、20课各增补1张物理学史页，覆盖34次课、18个主题和19位历史人物。全套现为2201页，72次课、144学时及每课90分钟不变。B第19、20课封面和目标页各由2分钟压至1分钟，为新增历史页各腾出2分钟；原有讲述内容和物理例题保留。\n\n32课非目标页的PPT图形和备注XML保持原始字节，PDF保留原内容流。B第19、20课仅相应更新页码与计时，原物理正文、字体、图形、题答顺序和74次视频接入保留。人物采用历史肖像、版画或照片，教师备注载明作品性质、史实与授权来源，不将艺术肖像冒充实拍照片。\n\n本轮完整性证据绑定最终文件SHA。PPT/PDF逐字稿同步更新；桌面播放器兼容性仍以原报告限制为准，本轮未新增桌面播放器实测。\n'
    report+='\n检查范围：34套修订PPT完成包结构、字体、版式和首次导入检查，并导出1083张整课PNG绑定文件SHA。独立视觉审阅覆盖18个历史主题各至少1页。34张学生历史PDF页及34张教师历史段预览页已渲染，全部教师页文字边界与新增讲述全文已检查；另独立目视抽查11张教师历史段预览，包括B第19、20课与9个早期历史主题，长链接可在页内正常折行。B第19、20课62张原页面的正文区域像素与原稿一致，仅页脚计数更新。未宣称逐张目视检查全部1083页或全部教师PDF物理页。\n'
    for label,item in evidence.items():report+=f'\n- {label}：{item["path"]}，SHA256 `{item["sha256"]}`\n'
    metadata('完整课件检查报告.md',report)
    listing=load(work/'baseline/共用媒体素材/四门课视频插入清单.json')
    for name in ('lessons','occurrences'):
        for row in listing.get(name,[]):
            if row.get('course')!='大学物理B' or row.get('lesson_no') not in (19,20):continue
            lesson=next(l for l in plan['lessons'] if k(l)==f'大学物理B:{row["lesson_no"]}');mapping=original_page_map(lesson)
            row['media_page']=mapping[row['media_page']]
            if 'media_pages' in row:row['media_pages']=[mapping[p] for p in row['media_pages']]
            for occ in row.get('media_occurrences',[]):occ['page']=mapping[occ['page']]
    listing['historyRevision']={'addedHistoryPages':2,'videoBytesUnchanged':True,'videoOccurrences':74,'modelTopics':42}
    metadata('共用媒体素材/四门课视频插入清单.json',listing)
    listing_md=(work/'baseline/共用媒体素材/四门课视频插入清单.md').read_text(encoding='utf8');lines=listing_md.splitlines()
    for i,line in enumerate(lines):
        if line.startswith('| 大学物理B | 19 |') or line.startswith('| 大学物理B | 20 |'):
            parts=line.split('|');parts[4]=' '+str(int(parts[4].strip())+1)+' ';lines[i]='|'.join(parts)
    metadata('共用媒体素材/四门课视频插入清单.md','\n'.join(lines)+'\n')
    for relative in prepare_source_notes(work):add(relative,meta/relative,None)
    output={'status':'prepared' if verified else 'prepared_pending_finalizer','publicRoot':str(public),'publicWritesPerformed':False,
        'baselineSha256':sha(work/'baseline.json'),'authoredPlanSha256':sha(work/'authored_plan.json'),'qaPath':str(Path(qa_path).resolve()),'qaSha256':sha(qa_path),
        'pptxValidation':str(Path(pptx_validation).resolve()) if pptx_validation else None,'pptxValidationSha256':sha(pptx_validation) if pptx_validation else None,
        'affectedLessons':34,'totalSlides':2201,'lessonCount':72,'classHours':144,'mediaTopics':42,'mediaOccurrenceCount':74,
        'evidence':evidence,'files':list(items.values())}
    save(work/'publication_plan.json',output);print(json.dumps({'preparedFiles':len(items),'status':output['status'],'publicFilesWritten':0},ensure_ascii=False))

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--work',default='tmp/physics_history_portraits_20261019');ap.add_argument('--candidates',default='candidates');ap.add_argument('--pptx-root')
    mode=ap.add_mutually_exclusive_group(required=True);mode.add_argument('--audit',action='store_true');mode.add_argument('--prepare-metadata',action='store_true');mode.add_argument('--prepare-source-notes',action='store_true')
    ap.add_argument('--qa');ap.add_argument('--pptx-validation');args=ap.parse_args();work=Path(args.work).resolve()
    def resolved(value,default=None):
        if value is None:return default
        path=Path(value)
        return path.resolve() if path.is_absolute() or path.exists() else (work/path).resolve()
    if args.audit:audit(work,args.candidates,resolved(args.pptx_root))
    elif args.prepare_source_notes:
        paths=prepare_source_notes(work);print(json.dumps({'privateSourceNotes':paths,'publicFilesWritten':0},ensure_ascii=False))
    else:prepare_metadata(work,resolved(args.qa,work/'history_final_integrity_qa.json'),resolved(args.pptx_validation),resolved(args.pptx_root))

if __name__=='__main__':main()

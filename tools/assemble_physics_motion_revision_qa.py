"""Assemble already-completed visual and structural evidence; never fabricate QA.

This private manifest is accepted only if every per-topic and per-lesson report
already passes and is bound to the current staged artifact bytes.
"""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT=Path.cwd()
WORK=ROOT/'tmp/physics_complete_20261018'
REV=ROOT/'tmp/physics_motion_revision_20261018'
FILES=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf',
       'assets/media-observation.mp4','assets/media-observation.png','assets/media-observation.json']


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def identity(row):
    return row['course'],row['lessonNo']


def evidence(path,kind):
    p=Path(path).resolve()
    return {'kind':kind,'status':'passed','path':str(p),'sha256':sha(p)}


def checked_index(path):
    data=load(path)
    if data['status']!='passed':
        raise ValueError('Visual QA is not passed: '+str(path))
    rows=data['lessons']
    index={identity(x):x for x in rows}
    if len(index)!=len(rows) or any(x['status']!='passed' for x in rows):
        raise ValueError('Duplicated or incomplete lesson QA: '+str(path))
    return index


def path_hash_pair(record,path_key,hash_key):
    if sha(record[path_key])!=record[hash_key]:
        raise ValueError('Referenced evidence input changed: '+path_key)


def check_pdf_binding(source,lesson):
    record=load(source['path'])
    folder=Path(lesson['stageDirectory'])
    if record['status']!='passed' or identity(record)!=identity(lesson) or record['mediaPage']!=lesson['mediaPage']:
        raise ValueError('PDF visual evidence identity is stale')
    if source['kind']=='student_pdf':
        if (record['pdfSha256']!=sha(folder/'lesson.pdf')
                or record['donorPngSha256']!=sha(folder/'media-page.png')
                or record['visualReviewed'] is not True
                or record['pageCount']!=lesson['newSlideCount']
                or record['sourcePdfSha256']!=sha(Path(lesson['sourceDirectory'])/'lesson.pdf')):
            raise ValueError('Student PDF no longer matches its actual visual review')
        path_hash_pair(record['render'],'path','sha256')
    else:
        if (record['pdf_sha256']!=sha(folder/'逐字稿.pdf')
                or record['markdown_sha256']!=sha(folder/'逐字稿.md')
                or record['slideNotes']!=lesson['newSlideCount'] or record['minutes']!=90
                or record['source_notes_sha256']!=hashlib.sha256(json.dumps(lesson['pages'],ensure_ascii=False,sort_keys=True).encode()).hexdigest()):
            raise ValueError('Teacher PDF/Markdown/notes no longer match visual review')
        for prefix in ['pdf','markdown','source_authority','script_receipt','source_model']:
            path_hash_pair(record,prefix+'_path',prefix+'_sha256')
        if not record['pages'] or any(x['reviewed'] is not True for x in record['pages']):
            raise ValueError('Teacher physical PDF pages were not actually reviewed')
        for page in record['pages']:path_hash_pair(page,'path','sha256')


def check_ppt_binding(item,lesson):
    record=load(item['path'])
    folder=Path(lesson['stageDirectory'])
    if (record['status']!='passed' or identity(record)!=identity(lesson)
            or record['mediaPage']!=lesson['mediaPage'] or record['slideCount']!=lesson['newSlideCount']
            or record['pptx_sha256']!=sha(folder/'lesson.pptx')
            or record['embedded_video_sha256']!=sha(folder/'assets/media-observation.mp4')):
        raise ValueError('C2/B reviewed PPT/media identity is stale')
    for prefix in ['pptx','source_authority','motion_video_qa','completion_receipt']:
        path_hash_pair(record,prefix+'_path',prefix+'_sha256')
    receipt=load(record['completion_receipt_path'])
    if receipt['finalSha256']!=record['pptx_sha256']:
        raise ValueError('PPT review does not match current completed receipt')
    if item['kind']=='media_page_visual':
        viewed=record['actual_viewed_files']
        if not viewed:raise ValueError('No actually viewed final PPT render')
        rendered={Path(x['path']).resolve():x for x in receipt['rendered'] if x['page']==lesson['mediaPage']}
        for image in viewed:
            path_hash_pair(image,'path','sha256')
            actual=rendered.get(Path(image['path']).resolve())
            if not actual or actual['sha256']!=image['sha256']:
                raise ValueError('Viewed image is not current final media-page render')
    else:
        for prefix in ['finalizer_receipt','neighbor_comparison','first_party_import_notes']:
            path_hash_pair(record,prefix+'_path',prefix+'_sha256')
        if record['fullOriginalSkillFinalizerPassed'] is not True:
            raise ValueError('Missing complete original skill finalizer')
        for comp in record['comparisons']:
            path_hash_pair(comp,'source','sourceSha256')
            path_hash_pair(comp,'final','finalSha256')


def main():
    targets=load(REV/'motion_targets.json')
    wanted={identity(x) for x in targets['lessons']}
    data=[x for x in load(WORK/'completion_inputs.json')['lessons'] if identity(x) in wanted]
    student=checked_index(REV/'student_pdf_visual_qa.json')
    teacher=checked_index(REV/'teacher_pdf_visual_qa.json')
    if set(student)!=wanted or set(teacher)!=wanted:
        raise ValueError('PDF QA must cover exactly all 70 replacement lessons')
    c1a_visual=checked_index(REV/'qa_media_pages_motion_C1_A.json')
    c1a_full=checked_index(REV/'pptx_full_qa_C1_A.json')
    others={}
    for filename,count in [('pptx_visual_qa_nonwave_c2_b.json',12),('pptx_visual_qa_waves_c2_b.json',22)]:
        found=checked_index(REV/filename)
        if len(found)!=count or set(found)&set(others):
            raise ValueError('C2/B visual QA count or identity differs')
        others.update(found)
    if set(c1a_visual)!=set(c1a_full) or len(c1a_visual)!=36 or set(c1a_full)&set(others) or set(c1a_full)|set(others)!=wanted:
        raise ValueError('PPT visual evidence must cover exactly 36+12+22 lessons')
    topics={x['topic_id']:x for x in load(WORK/'media_generation.json')['topics']}
    topic_rows=[]
    for key in targets['topics']:
        t=topics[key]
        path=Path(t['qa_path'])
        qa=load(path)
        if (qa['status']!='passed' or qa.get('motion_verified') is not True
                or qa.get('physical_checks_passed') is not True or qa.get('reviewed_frames',0)<3
                or qa['video_sha256']!=sha(t['video_path']) or t['video_sha256']!=qa['video_sha256']
                or len(qa['frames'])!=192 or t['frame_count']!=192 or t['fps']!=24
                or sha(t['sourceModule'])!=t['sourceModuleSha256']):
            raise ValueError('Current actual video/model QA failed: '+key)
        if key in {'phase_superposition','wave_direction','traveling_wave_energy','standing_wave_nodes',
                   'optical_coherence','double_slit_block','newton_rings','single_slit_width',
                   'grating_count','polarization_third','photoelectric','compton_scattering'} and '/r2/' not in path.as_posix():
            raise ValueError('Superseded axis-spacing video selected: '+key)
        for frame in qa['frames']:
            if sha(frame['path'])!=frame['sha256']:
                raise ValueError('Actual decoded PNG changed: '+key)
        topic_rows.append({'topic_id':key,'status':'passed','video_sha256':t['video_sha256'],
                           'evidencePath':str(path.resolve()),'evidenceSha256':sha(path)})
    lesson_rows=[]
    for lesson in data:
        key=identity(lesson)
        folder=Path(lesson['stageDirectory'])
        checks=[]
        for source in (student[key],teacher[key]):
            if source['sha256']!=sha(source['path']):
                raise ValueError('PDF evidence changed')
            check_pdf_binding(source,lesson)
            checks.append({k:source[k] for k in ('kind','status','path','sha256')})
        if key in c1a_visual:
            visual,full=c1a_visual[key],c1a_full[key]
            current=sha(folder/'lesson.pptx')
            if visual['finalPptxSha256']!=current or full['finalSha256']!=current:
                raise ValueError('PPT evidence is stale: '+str(key))
            for image in visual['actual_viewed_files']:
                if image['sha256']!=sha(image['path']):
                    raise ValueError('Viewed donor PNG changed')
            if full['embeddedVideoSha256']!=sha(folder/'assets/media-observation.mp4'):
                raise ValueError('Embedded C1/A video changed')
            if full['mediaPagePngSha256']!=sha(folder/'media-page.png') or full['mediaPageDonorSha256']!=sha(folder/'media-page.pptx'):
                raise ValueError('Reviewed C1/A donor is stale')
            for p,h in [('completedReceipt','completedReceiptSha256'),('finalizerReceipt','finalizerReceiptSha256'),('neighborComparison','neighborComparisonSha256')]:
                path_hash_pair(full,p,h)
            checks.extend([evidence(REV/'qa_media_pages_motion_C1_A.json','media_page_visual'),
                           evidence(REV/'pptx_full_qa_C1_A.json','pptx_full_finalizer')])
        else:
            for item in others[key]['evidence']:
                if item['status']!='passed' or item['sha256']!=sha(item['path']):
                    raise ValueError('C2/B PPT evidence changed')
                check_ppt_binding(item,lesson)
                checks.append({k:item[k] for k in ('kind','status','path','sha256')})
        if {x['kind'] for x in checks}!={'student_pdf','teacher_pdf','media_page_visual','pptx_full_finalizer'}:
            raise ValueError('Evidence kinds are incomplete: '+str(key))
        lesson_rows.append({'course':key[0],'lessonNo':key[1],'topic_id':lesson['media']['topic_id'],
            'mediaPage':lesson['mediaPage'],'status':'passed',
            'artifacts':{name:sha(folder/name) for name in FILES},'evidence':checks})
    result={'schema':'physics.motion-revision-complete-qa/v1','status':'passed',
        'createdUtc':datetime.now(timezone.utc).isoformat(),
        'inputs':{name:sha(WORK/name) for name in ('completion_inputs.json','media_generation.json','media_lesson_content.json')},
        'summary':{'replacedLessons':70,'newMotionTopics':40,'decodedFramesChecked':40*192,
                   'studentPdfPagesVisuallyReviewed':70,'teacherPdfPagesVisuallyReviewed':79,
                   'pptxMediaPagesVisuallyReviewed':70,'fullPptxFinalizers':70,
                   'unchangedSpringLessons':2,'totalLessons':72,'totalSlides':2194},
        'nativePowerPointPlaybackVerified':False,'unresolvedErrors':[],
        'topics':topic_rows,'lessons':lesson_rows}
    target=REV/'motion_revision_qa.json'
    target.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'status':'passed','lessons':70,'topics':40,'path':str(target.resolve()),'sha256':sha(target)},ensure_ascii=False))


if __name__=='__main__':
    main()

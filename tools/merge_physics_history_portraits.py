"""Preservation-first history/portrait revision. No public writes.

Usage:
  --snapshot                       capture the current 34-lesson baseline
  --analyze                        validate plan against the baseline (no authoring)
  --merge --authoring-authorized    create candidates after root's artifact markers

Donor slides must be authored by Artifact Tool. This program only imports the
complete OPC dependency graph and merges vector PDF pages. In the 32 same-count
lessons every unrelated slide and note XML remains byte-identical; in PDFs those
pages are cloned without touching their content streams. The two B additions
change only exact counters/timing on existing material.
"""
from __future__ import annotations
import argparse, hashlib, json, re, shutil, zipfile
from collections import Counter
from copy import deepcopy
from pathlib import Path
from lxml import etree as ET
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, NameObject, NumberObject, IndirectObject
import integrate_physics_pptx_media as opc
import merge_physics_rotation as rotation
from complete_physics_courseware import parse_transcript, readable
from embed_physics_pdf_richmedia import read_name_tree

PUBLIC=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
CORE=('lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf')
ROOT_META=('完整课件清单.json','全部课件索引.md','完整课件检查报告.md','README.md')
COMMON_META=('共用媒体素材/四门课视频插入清单.json','共用媒体素材/四门课视频插入清单.md','共用媒体素材/README.md','共用媒体素材/模型源代码/source-manifest.json')

def sha(path): return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def save(path,data): rotation.save_json(path,data)
def clock(value): return rotation.clock(value)
def key(lesson): return f'{lesson["course"]}:{lesson["lessonNo"]}'
def load(path): return json.loads(Path(path).read_text(encoding='utf-8-sig'))

def snapshot(work,public=PUBLIC):
    destination=work/'baseline'
    if (work/'baseline.json').exists() or destination.exists():
        raise FileExistsError('Baseline already exists; do not replace a current snapshot')
    inventory=load(work/'inventory.json'); manifest=load(public/'完整课件清单.json')
    selected={key(row) for row in inventory['lessons'] if row['history_pages']}|{'大学物理B:19','大学物理B:20'}
    if len(selected)!=34: raise AssertionError('Expected 34 targeted lessons')
    records=[]; all_lessons=[]
    for row in manifest['lessons']:
        folder=public/row['directory']
        hashes={name:sha(folder/name) for name in CORE}
        all_lessons.append({**row,'actualSha256':hashes})
        if key(row) not in selected: continue
        out=destination/row['directory']; shutil.copytree(folder,out)
        files=[]
        for path in sorted(folder.rglob('*')):
            if not path.is_file(): continue
            rel=path.relative_to(public).as_posix()
            if sha(destination/rel)!=sha(path): raise AssertionError('Snapshot file differs '+rel)
            files.append({'relative':rel,'sha256':sha(path),'bytes':path.stat().st_size})
        package,_=opc.read_package(out/'lesson.pptx'); pages=[]
        for number,part in enumerate(opc.slides_in_order(package),1):
            xml=opc.parse(package[part]); texts=[''.join(s.xpath('.//a:t/text()',namespaces=opc.NS)) for s in xml.findall('.//p:sp',opc.NS)]
            note=opc.target_of_type(package,part,opc.REL+'notesSlide')
            if len(note)!=1: raise AssertionError('One active note per slide required')
            pages.append({'page':number,'part':part,'title':texts[0] if texts else '',
                          'slideSha256':opc.sha(package[part]),'notePart':note[0],
                          'noteSha256':opc.sha(package[note[0]]),'notes':opc.extract_notes_text(package[note[0]])})
        if len(pages)!=row['slides']: raise AssertionError('Manifest slide count differs')
        _,script=parse_transcript((out/'逐字稿.md').read_text(encoding='utf8'))
        if len(script)!=row['slides'] or sum(p['minutes'] for p in script)!=90: raise AssertionError('Baseline timing/count')
        records.append({**row,'actualSha256':hashes,'files':files,'pages':pages,
            'pdfMedia':rotation.video_facts(PdfReader(out/'lesson.pdf')),
            'firstPagesTiming':[{'page':i,'title':p['title'],'minutes':p['minutes'],'speechCharacters':len(p['speech'])} for i,p in enumerate(script[:4],1)]})
        print(json.dumps({'snapshot':key(row),'files':len(files)},ensure_ascii=False),flush=True)
    metadata=[]
    for relative in (*ROOT_META,*COMMON_META):
        source=public/relative
        if not source.exists(): continue
        out=destination/relative;out.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source,out)
        metadata.append({'relative':relative,'sha256':sha(source),'bytes':source.stat().st_size})
    common=[]
    for path in sorted((public/'共用媒体素材').rglob('*')):
        if path.is_file():common.append({'relative':path.relative_to(public).as_posix(),'sha256':sha(path),'bytes':path.stat().st_size})
    save(work/'baseline.json',{'schema':1,'publicRoot':str(public),'work':str(work),
        'baselineSummary':{k:manifest[k] for k in ('lessonCount','totalSlides','totalClassHours','mediaTopics')},
        'lessons':records,'allLessons':all_lessons,'metadata':metadata,'allCommonFiles':common,
        'readOnlySnapshot':True,'publicFilesWritten':0})
    print(json.dumps({'snapshotLessons':len(records),'allLessons':len(all_lessons),'filesCopied':sum(len(l['files']) for l in records),
       'bytesCopied':sum(f['bytes'] for l in records for f in l['files']),'metadataCopied':len(metadata),'work':str(work)},ensure_ascii=False),flush=True)

def raw_slide_blocks(text):
    marks=list(re.finditer(r'<!--\s*slide:\s*(\d+);\s*type:\s*([^>]+?)\s*-->',text))
    if not marks:raise ValueError('No Markdown slides')
    blocks=[]
    for i,m in enumerate(marks):
        end=marks[i+1].start() if i+1<len(marks) else len(text)
        blocks.append(text[m.start():end])
    return text[:marks[0].start()],blocks

def raw_teacher_blocks(text):
    marks=list(re.finditer(r'^## 课件第(\d+)页 [^\n]*$',text,re.M))
    if not marks:raise ValueError('No teacher headings')
    return text[:marks[0].start()],[text[m.start():marks[i+1].start() if i+1<len(marks) else len(text)] for i,m in enumerate(marks)]

def prepare_notes(lesson,source,baseline_record):
    prefix,oldpages=parse_transcript((source/'逐字稿.md').read_text(encoding='utf8'))
    elapsed=0;pages=[]
    for index,item in enumerate(lesson['pages'],1):
        p=deepcopy(item);p['page']=index
        old=oldpages[p['oldPage']-1] if p.get('oldPage') else None
        p['time']=f'{clock(elapsed)}-{clock(elapsed+p["minutes"])}'
        p['speech']='\n\n'.join(p['narration'])
        p['role']=p.get('role') or ('讲解' if not old else old['role'])
        p['question']=old['question'] if old and not p.get('donorKind') else p.get('question','')
        unchanged=bool(old and not p.get('donorKind') and p['oldPage']==index and len(lesson['pages'])==len(oldpages)
           and all(p[k]==old[k] for k in ('title','minutes','speech','cue','role','question')))
        p['notesPreserved']=unchanged
        if unchanged:p['noteText']=baseline_record['pages'][p['oldPage']-1]['notes']
        else:
            p['noteText']='\n'.join([f'课件第{index:02d}页 {readable(p["title"])}',
              f'时间：{p["time"]} / {p["minutes"]}分钟',f'页面类型：{p["role"]}','',
              *(['课件题目',readable(p['question']),''] if p['question'] else []),
              '讲述',readable(p['speech']),'','教师操作（不朗读）',readable(p['cue'])])
        elapsed+=p['minutes'];pages.append(p)
    if elapsed!=90 or len(pages)!=lesson['newSlideCount']:raise ValueError('Count/timing mismatch '+key(lesson))
    return prefix,pages

def validate_plan(plan,baseline):
    originals={key(l):l for l in baseline['lessons']};seen=set();reports=[]
    for lesson in plan['lessons']:
        k=key(lesson)
        if k not in originals or k in seen:raise AssertionError('Unexpected/duplicate plan lesson '+k)
        seen.add(k);old=originals[k];pages=lesson['pages'];n=old['slides']
        if lesson['oldSlideCount']!=n or len(pages)!=lesson['newSlideCount']:raise AssertionError('Plan count mismatch '+k)
        donor=[p for p in pages if p.get('donorKind')]
        if len(donor)!=1 or donor[0]['donorKind']!='history_portrait':raise AssertionError('Exactly one history donor per lesson '+k)
        retained=[p['oldPage'] for p in pages if p.get('oldPage')]
        if retained!=list(range(1,n+1)):raise AssertionError('All old slide records must remain once and in original order '+k)
        if k in ('大学物理B:19','大学物理B:20'):
            if len(pages)!=n+1 or pages[3].get('oldPage') is not None or pages[3]!=donor[0]:raise AssertionError('B new history placement/count')
            if donor[0]['minutes']!=2:raise AssertionError('B history budget must be 2 minutes')
        elif len(pages)!=n or donor[0].get('oldPage') is None:raise AssertionError('Existing history must be replaced in place')
        if sum(p['minutes'] for p in pages)!=90:raise AssertionError('Plan not 90 minutes')
        reports.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'oldSlides':n,'newSlides':len(pages),'historyUid':donor[0]['uid'],'historyPage':pages.index(donor[0])+1})
    if seen!=set(originals):raise AssertionError('Plan must cover all 34 targeted lessons')
    if sum(r['newSlides']-r['oldSlides'] for r in reports)!=2:raise AssertionError('Only two total pages may be added')
    return reports

def merge_pptx(base,donors,pages,out):
    original,infos=opc.read_package(base);package=dict(original);old=opc.slides_in_order(original);n,total=len(old),len(pages)
    pres=opc.parse(package['ppt/presentation.xml']);rn=opc.rels_name('ppt/presentation.xml');rels=opc.parse(package[rn])
    holder=pres.find('p:sldIdLst',opc.NS);bypart={part:deepcopy(node) for part,node in zip(old,list(holder))}
    for node in list(holder):holder.remove(node)
    next_id=max(int(node.get('id')) for node in bypart.values())+1
    next_slide=max(int(m.group(1)) for name in package if (m:=re.fullmatch(r'ppt/slides/slide(\d+)\.xml',name)))+1
    masters=pres.find('p:sldMasterIdLst',opc.NS);master_id=max([int(x.get('id')) for x in masters],default=2147483647)
    fallback=opc.target_of_type(package,old[0],opc.REL+'notesSlide')[0]
    allowed={'ppt/presentation.xml',rn,'[Content_Types].xml'};final=[];imports=[];audit=[]
    for p in pages:
        index=p['page']
        if p.get('donorKind'):
            path=Path(donors[p['uid']]['pptx']);donor,_=opc.read_package(path);ds=opc.slides_in_order(donor)
            if len(ds)!=1 or opc.slide_size(donor)!=opc.slide_size(original):raise ValueError('Donor dimensions/count')
            graph=opc.DonorParts(package,donor,opc.sha(donor[ds[0]]+p['uid'].encode())[:12])
            part=graph.copy(ds[0],f'ppt/slides/slide{next_slide}.xml');next_slide+=1;graph.update_content_types()
            package[part]=opc.set_donor_footer(package[part],index,total)
            rid=opc.add_relation(rels,opc.REL+'slide','/'+part,'rIdHistorySlide')
            node=ET.Element(f'{{{opc.P}}}sldId',id=str(next_id));next_id+=1;node.set(f'{{{opc.R}}}id',rid)
            for dm in opc.target_of_type(donor,'ppt/presentation.xml',opc.REL+'slideMaster'):
                if dm not in graph.copied:continue
                master_id+=1;mrid=opc.add_relation(rels,opc.REL+'slideMaster','/'+graph.mapping[dm],'rIdHistoryMaster')
                mn=ET.SubElement(masters,f'{{{opc.P}}}sldMasterId',id=str(master_id));mn.set(f'{{{opc.R}}}id',mrid)
            imports.append({'uid':p['uid'],'donor':str(path.resolve()),'donorSha256':sha(path),'part':part,'mapping':graph.mapping})
        else:
            oldpage=p['oldPage'];part=old[oldpage-1];node=bypart[part]
            if oldpage!=index or n!=total:
                package[part]=opc.update_footer_bytes(original[part],oldpage,n,index,total);allowed.add(part)
                if oldpage==1:
                    literal=f'90分钟 · {n}页课堂版'.encode()
                    if literal in package[part]:package[part]=package[part].replace(literal,f'90分钟 · {total}页课堂版'.encode(),1)
        holder.append(node);final.append(part)
        if p['notesPreserved']:
            notes=opc.target_of_type(package,part,opc.REL+'notesSlide')
            if len(notes)!=1 or package[notes[0]]!=original[notes[0]]:raise AssertionError('Unrelated note XML changed')
        else:
            note=opc.ensure_notes(package,part,fallback,f'history_{index}_{opc.sha(part.encode())[:8]}')
            if note in original:allowed.add(note)
            package[note]=opc.replace_notes_text(package[note],p['noteText'])
        audit.append({'page':index,'oldPage':p.get('oldPage'),'part':part,'donorKind':p.get('donorKind'),'notesPreserved':p['notesPreserved'],
                      'unchangedSlideXml':part in original and package[part]==original[part]})
    package['ppt/presentation.xml']=opc.xml_bytes(pres);package[rn]=opc.xml_bytes(rels)
    if n!=total and 'docProps/app.xml' in package:
        allowed.add('docProps/app.xml');app=opc.parse(package['docProps/app.xml'])
        for name in ('Slides','Notes'):
            el=app.find(f'{{{opc.AP}}}{name}')
            if el is not None:el.text=str(total)
        package['docProps/app.xml']=opc.xml_bytes(app)
    integrity=opc.package_integrity(package)
    if not integrity['passed']:raise ValueError(integrity['errors'])
    for name,data in original.items():
        if name not in allowed and package.get(name)!=data:raise AssertionError('Unapproved old part change '+name)
    for p,part in zip(pages,final):
        notes=opc.target_of_type(package,part,opc.REL+'notesSlide')
        if len(notes)!=1 or opc.extract_notes_text(package[notes[0]])!=p['noteText']:raise AssertionError('PPT note mismatch')
        if opc.target_of_type(package,notes[0],opc.REL+'slide')!=[part]:raise AssertionError('Note backlink')
    if opc.slides_in_order(package)!=final:raise AssertionError('Slide order mismatch')
    out=Path(out);out.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,data in package.items():z.writestr(deepcopy(infos[name]) if name in infos else name,data)
    return {'passed':True,'sourceSha256':sha(base),'outputSha256':sha(out),'slideCount':total,'imports':imports,'pages':audit,
        'allOriginalPartsRetained':all(k in package for k in original),'allOriginalMediaByteIdentical':all(package[k]==v for k,v in original.items() if k.startswith('ppt/media/')),
        'notesExactlySynchronized':True,'integrity':integrity}

def contents_streams(page):
    raw=page.get('/Contents');raw=raw.get_object() if isinstance(raw,IndirectObject) else raw
    if raw is None:return []
    values=raw if isinstance(raw,(list,tuple)) else [raw]
    result=[]
    for value in values:
        stream=value.get_object() if isinstance(value,IndirectObject) else value
        result.append({'decoded':opc.sha(stream.get_data()),'encoded':opc.sha(stream._data)})
    return result

def merge_pdf(base,donors,pages,out):
    source=PdfReader(base);w=PdfWriter();w.clone_document_from_reader(source);old=list(w.pages);final=[];readers=[];audit=[]
    for p in pages:
        if p.get('donorKind'):
            donor=PdfReader(donors[p['uid']]['pdf']);readers.append(donor)
            if len(donor.pages)!=1:raise ValueError('One-page donor PDF required')
            page=w.add_page(donor.pages[0]);expected=f'{p["page"]}/{len(pages)}'
            if expected not in re.sub(r'\s+','',page.extract_text() or ''):raise AssertionError('Donor footer mismatch '+expected)
            proof={'method':'authored-final-native-donor-footer','new':expected}
        else:
            page=old[p['oldPage']-1]
            if p['oldPage']==p['page'] and len(old)==len(pages):proof={'method':'unchanged-original-content-streams'}
            else:proof=rotation.patch_pdf_counter(page,w,p['oldPage'],len(old),p['page'],len(pages),cover=p['oldPage']==1)
        final.append(page);audit.append({'page':p['page'],'oldPage':p.get('oldPage'),'donorKind':p.get('donorKind'),'counter':proof,'contents':contents_streams(page)})
    root=w._pages.get_object();root[NameObject('/Kids')]=ArrayObject([p.indirect_reference for p in final]);root[NameObject('/Count')]=NumberObject(len(final))
    for p in final:p[NameObject('/Parent')]=w._pages
    w.flattened_pages=final
    out=Path(out);out.parent.mkdir(parents=True,exist_ok=True)
    with out.open('xb') as stream:w.write(stream)
    result=PdfReader(out);before=rotation.video_facts(source);after=rotation.video_facts(result)
    if len(after)!=len(before):raise AssertionError('Media count changed')
    for item in before:
        matches=[r for r in after if r['filename']==item['filename'] and r['sha256']==item['sha256']]
        if len(matches)!=1 or any(matches[0][k]!=item[k] for k in ('rect','activation','deactivation','appearanceSha256')):raise AssertionError('Original media changed')
    entries=read_name_tree(result.root_object['/Names']['/EmbeddedFiles'])
    for p,page,proof in zip(pages,result.pages,audit):
        if contents_streams(page)!=proof['contents']:raise AssertionError('Content streams changed during serialization')
        if p.get('donorKind'):continue
        previous=source.pages[p['oldPage']-1]
        if proof['counter']['method']=='unchanged-original-content-streams' and contents_streams(previous)!=contents_streams(page):raise AssertionError('Untouched PDF content changed')
        for name in ('/Resources','/Annots'):
            if rotation.stream_graph(previous.get(name,{}))-rotation.stream_graph(page.get(name,{})):raise AssertionError('Original PDF resource lost')
        proof['originalResourcesAndAnnotationsPreserved']=True
        for ref in page.get('/Annots',[]):
            a=ref.get_object()
            if a.get('/Subtype')!='/RichMedia':continue
            fs=a['/RichMediaContent']['/Configurations'][0]['/Instances'][0]['/Asset'];aliases=[r for name,r in entries if name==str(fs['/F'])]
            if len(aliases)!=1 or aliases[0].idnum!=fs.indirect_reference.idnum:raise AssertionError('Media alias lost')
    return {'passed':True,'sourceSha256':sha(base),'outputSha256':sha(out),'pageCount':len(pages),'pages':audit,'media':after,
       'allOriginalMediaPreserved':True,'embeddedFileNames':[n for n,_ in entries],'noPageRasterizationIntroduced':True}

def write_markdown(lesson,source,out,pages,prefix):
    raw=(source/'lesson.md').read_text(encoding='utf8');front,blocks=raw_slide_blocks(raw)
    teacher=(source/'逐字稿.md').read_text(encoding='utf8');teacher_front,teacher_blocks=raw_teacher_blocks(teacher)
    same_count=lesson['oldSlideCount']==lesson['newSlideCount'];slide_chunks=[];teacher_chunks=[]
    for p in pages:
        if same_count and not p.get('donorKind') and p['notesPreserved']:
            slide_chunks.append(blocks[p['oldPage']-1]);teacher_chunks.append(teacher_blocks[p['oldPage']-1]);continue
        body=p['markdown'].replace(f'90分钟 · {lesson["oldSlideCount"]}页课堂版',f'90分钟 · {len(pages)}页课堂版').strip()
        module=f'\n<!-- history-module: {p["historyId"]}; kind: history -->' if p.get('donorKind') and p.get('historyId') else ''
        slide_chunks.append(f'<!-- slide: {p["page"]}; type: {p["type"]} -->\n<!-- page-role: {p["role"] if p["role"]!="讲解" else ""} -->'+module+'\n\n'+body+'\n\n<!-- speaker: '+p['speech']+' -->\n\n---\n\n')
        teacher_chunks.append('\n'.join([f'## 课件第{p["page"]:02d}页 {p["title"]}','',f'{p["time"]} / {p["minutes"]}分钟','',f'<!-- page-role: {p["role"]} -->','',
            *(['### 课件题目','',p['question'],''] if p['question'] else []),'### 讲述','',p['speech'],'','### 教师操作','',p['cue'],'','']))
    front=re.sub(r'(?m)^slide_count: \d+',f'slide_count: {len(pages)}',front)
    # Preserve front-matter style. Only update a preexisting visual count.
    if re.search(r'(?m)^visual_count: \d+',front):
        count=sum(len(re.findall(r'!\[[^\]]*\]\(',p['markdown'])) for p in pages)
        front=re.sub(r'(?m)^visual_count: \d+',f'visual_count: {count}',front)
    out.mkdir(parents=True,exist_ok=True)
    (out/'lesson.md').write_text(front+''.join(slide_chunks).rstrip().removesuffix('---').rstrip()+'\n',encoding='utf8')
    (out/'逐字稿.md').write_text(teacher_front+''.join(teacher_chunks),encoding='utf8')
    save(out/'notes.json',{'course':lesson['course'],'lessonNo':lesson['lessonNo'],'pages':pages})

def copy_supporting(source,out,donors,pages):
    for child in source.iterdir():
        if child.name in CORE or child.name=='notes.json':continue
        destination=out/child.name
        if child.is_dir():shutil.copytree(child,destination,dirs_exist_ok=True)
        else:destination.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(child,destination)
    for donor in donors.values():
        for asset in donor.get('assets',[]):
            src=Path(asset['source']);relative=Path(asset['destination'])
            if relative.is_absolute() or '..' in relative.parts:raise ValueError('Unsafe asset destination')
            dst=out/relative;dst.parent.mkdir(parents=True,exist_ok=True)
            if asset.get('sha256') and sha(src)!=asset['sha256']:raise AssertionError('Asset changed')
            shutil.copy2(src,dst)
    for p in pages:
        for relative in re.findall(r'!\[[^\]]*\]\(([^)]+)\)',p['markdown']):
            if '://' in relative:raise AssertionError('Use local embedded teaching assets')
            if not (out/relative).exists():raise FileNotFoundError('Markdown asset '+str(out/relative))

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--work',default='tmp/physics_history_portraits_20261019');ap.add_argument('--public-root')
    mode=ap.add_mutually_exclusive_group(required=True);mode.add_argument('--snapshot',action='store_true');mode.add_argument('--analyze',action='store_true');mode.add_argument('--merge',action='store_true')
    ap.add_argument('--plan',default='authored_plan.json');ap.add_argument('--donor-receipt',default='donor_receipt.json')
    ap.add_argument('--output',default='candidates');ap.add_argument('--only');ap.add_argument('--authoring-authorized',action='store_true')
    args=ap.parse_args();work=Path(args.work).resolve()
    if args.snapshot:return snapshot(work,Path(args.public_root) if args.public_root else PUBLIC)
    baseline=load(work/'baseline.json');planpath=work/args.plan;plan=load(planpath);plan_sha=sha(planpath)
    reports=validate_plan(plan,baseline)
    expected_notes={key(l):l for l in baseline['lessons']};preservation=[]
    for lesson in plan['lessons']:
        _,prepared=prepare_notes(lesson,work/'baseline'/lesson['directory'],expected_notes[key(lesson)])
        if any(p.get('noteText') and p['noteText']!=q['noteText'] for p,q in zip(lesson['pages'],prepared)):
            raise AssertionError('Authored plan note text differs from deterministic merger '+key(lesson))
        preservation.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],
          'untouchedNotesByteExact':sum(p['notesPreserved'] for p in prepared),'updatedNotes':sum(not p['notesPreserved'] for p in prepared)})
    save(work/'plan_structure_qa.json',{'passed':True,'planSha256':plan_sha,'records':reports,'notesPreservation':preservation})
    if args.analyze:return print(json.dumps({'passed':True,'lessons':len(reports),'newTotalSlides':baseline['baselineSummary']['totalSlides']+2},ensure_ascii=False))
    if not args.authoring_authorized:raise ValueError('Root must run required artifact markers and explicitly authorize authoring')
    receiptpath=work/args.donor_receipt;receipt=load(receiptpath);receipt_sha=sha(receiptpath);originals={key(l):l for l in baseline['lessons']}
    if receipt.get('planSha256') and receipt['planSha256']!=plan_sha:raise AssertionError('Donor receipt bound to a different authored plan')
    selected=set(args.only.split(',')) if args.only else None;results=[];teacher=[]
    for lesson in plan['lessons']:
        if selected and key(lesson) not in selected:continue
        source=work/'baseline'/lesson['directory'];out=work/args.output/lesson['directory'];out.mkdir(parents=True,exist_ok=True)
        prefix,pages=prepare_notes(lesson,source,originals[key(lesson)])
        donors={r['uid']:r for r in receipt['records'] if r['course']==lesson['course'] and r['lessonNo']==lesson['lessonNo']}
        required={p['uid'] for p in pages if p.get('donorKind')}
        if set(donors)!=required:raise AssertionError('Donor set mismatch '+key(lesson))
        for donor in donors.values():
            for ext in ('pptx','pdf','png'):
                if sha(donor[ext])!=donor[ext+'Sha256']:raise AssertionError('Donor changed '+donor[ext])
        copy_supporting(source,out,donors,pages);write_markdown(lesson,source,out,pages,prefix)
        pptx=merge_pptx(source/'lesson.pptx',donors,pages,out/'lesson.pptx')
        pdf=merge_pdf(source/'lesson.pdf',donors,pages,out/'lesson.pdf')
        raw=(source/'lesson.md').read_text(encoding='utf8');chapter=re.search(r'(?m)^chapter:\s*"?(.*?)"?\s*$',raw).group(1).rstrip('"')
        teacher.append({**lesson,'chapter':lesson.get('chapter') or chapter,'stageDirectory':str(out),'pages':pages})
        results.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'directory':lesson['directory'],'pages':len(pages),'minutes':90,'pptx':pptx,'pdf':pdf,
                       'markdownSha256':sha(out/'lesson.md'),'notesSha256':sha(out/'notes.json')})
        save(work/'merge_receipt.partial.json',{'passed':False,'planSha256':plan_sha,'records':results})
        print(json.dumps({'merged':key(lesson),'slides':len(pages)},ensure_ascii=False),flush=True)
    teacher_report=rotation.build_teacher_pdfs(work,teacher)
    if sha(planpath)!=plan_sha:raise AssertionError('Plan changed during merge')
    if sha(receiptpath)!=receipt_sha:raise AssertionError('Donor receipt changed during merge')
    for item in teacher:
        out=Path(item['stageDirectory']);_,parsed=parse_transcript((out/'逐字稿.md').read_text(encoding='utf8'))
        if len(parsed)!=len(item['pages']):raise AssertionError('Teacher count')
        for a,b in zip(parsed,item['pages']):
            if any(a[k]!=b[k] for k in ('title','minutes','role','speech','cue','question')):raise AssertionError('Teacher synchronization '+key(item))
    save(work/'merge_receipt.json',{'passed':True,'planSha256':plan_sha,'donorReceiptSha256':receipt_sha,'records':results,'teacher':teacher_report,'publicFilesWritten':0})

if __name__=='__main__':main()

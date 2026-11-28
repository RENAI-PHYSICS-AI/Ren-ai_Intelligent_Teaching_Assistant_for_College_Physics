"""Preservation-first rotation-method revision merger; private outputs only.

New slides are authored with Artifact Tool elsewhere. This module only imports
their OPC dependency graphs, reorders original pages, updates exact counters,
and synchronizes the authoritative teacher script. No python-pptx round trip.
"""
from __future__ import annotations
import argparse,hashlib,html,io,json,posixpath,re,sys,zipfile,shutil
from copy import deepcopy
from pathlib import Path
from collections import Counter
from lxml import etree as ET
from pypdf import PdfReader,PdfWriter
from pypdf._cmap import get_encoding
from pypdf.generic import (ArrayObject,ByteStringObject,ContentStream,DictionaryObject,
    FloatObject,IndirectObject,NameObject,NumberObject,StreamObject,TextStringObject)
import integrate_physics_pptx_media as opc
from embed_physics_pdf_richmedia import embed_video,read_name_tree,poster_rect_from_pptx


def digest(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def save_json(path,value):
    path=Path(path);path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def clock(m):
    s=round(m*60);return f'{s//60:02d}:{s%60:02d}'
def donor_stem(lesson,page):return f'{lesson["course"]}_{lesson["lessonNo"]}_{page["uid"]}'


def named_movie_poster(slide):
    tree=opc.parse(slide);pics=tree.xpath('./p:cSld/p:spTree/p:pic',namespaces=opc.NS)
    if len(pics)!=1:raise ValueError('New movie donor must contain exactly one poster picture')
    pic=pics[0];pic.find('p:nvPicPr/p:cNvPr',opc.NS).set('name','course-media-poster')
    return opc.xml_bytes(tree)


def movie_poster_rect(pptx,pdf_page):
    package,_=opc.read_package(Path(pptx));part=opc.slides_in_order(package)[0]
    tree=opc.parse(named_movie_poster(package[part]));pic=tree.xpath('./p:cSld/p:spTree/p:pic',namespaces=opc.NS)[0]
    xf=pic.find('p:spPr/a:xfrm',opc.NS);off=xf.find('a:off',opc.NS);ext=xf.find('a:ext',opc.NS)
    sw,sh=opc.slide_size(package);sx=float(pdf_page.mediabox.width)/sw;sy=float(pdf_page.mediabox.height)/sh
    x,y=int(off.get('x')),int(off.get('y'));w,h=int(ext.get('cx')),int(ext.get('cy'));ph=float(pdf_page.mediabox.height)
    return [x*sx,ph-(y+h)*sy,(x+w)*sx,ph-y*sy]


def prepare_notes(lesson,baseline_dir):
    """Return authoritative final page records and verbatim noteText strings."""
    from complete_physics_courseware import parse_transcript,readable
    original=(Path(baseline_dir)/'逐字稿.md').read_text(encoding='utf8')
    prefix,oldpages=parse_transcript(original)
    elapsed=0;pages=[]
    for i,item in enumerate(lesson['pages'],1):
        p=deepcopy(item);p['page']=i;p['time']=f'{clock(elapsed)}-{clock(elapsed+p["minutes"])}'
        p['speech']='\n\n'.join(p['narration'])
        role=p['role'] or ('媒体观察' if p.get('donorKind')=='movie' else '讲解')
        p['role']=role
        old=oldpages[p['oldPage']-1] if p.get('oldPage') else None
        p['question']=old['question'] if old and not p.get('donorKind') else ''
        p['noteText']='\n'.join([f'课件第{i:02d}页 {readable(p["title"])}',
            f'时间：{p["time"]} / {p["minutes"]}分钟',f'页面类型：{role}','',
            *(['课件题目',readable(p['question']),''] if p['question'] else []),
            '讲述',readable(p['speech']),'','教师操作（不朗读）',readable(p['cue'])])
        elapsed+=p['minutes'];pages.append(p)
    if elapsed!=90 or len(pages)!=lesson['newSlideCount']:raise ValueError('Timing / count mismatch')
    return prefix,pages


def write_markdown(lesson,baseline_dir,out_dir,pages,script_prefix):
    baseline_dir,out_dir=Path(baseline_dir),Path(out_dir);out_dir.mkdir(parents=True,exist_ok=True)
    md=(baseline_dir/'lesson.md').read_text(encoding='utf8')
    start=re.search(r'<!-- slide: \d+; type:',md)
    front=md[:start.start()]
    front=re.sub(r'(?m)^slide_count: \d+',f'slide_count: {len(pages)}',front)
    chunks=[]
    for p in pages:
        body=p['markdown'].replace(f'90分钟 · {lesson["oldSlideCount"]}页课堂版',f'90分钟 · {len(pages)}页课堂版')
        chunks.append(f'<!-- slide: {p["page"]}; type: {p["type"]} -->\n<!-- page-role: {p["role"] if p["role"]!="讲解" else ""} -->\n\n'+body.strip()+'\n\n<!-- speaker: '+p['speech']+' -->')
    if re.search(r'(?m)^visual_count: \d+',front):
        count=sum(len(re.findall(r'!\[[^\]]*\]\(',p['markdown'])) for p in pages)
        front=re.sub(r'(?m)^visual_count: \d+',f'visual_count: {count}',front)
    (out_dir/'lesson.md').write_text(front.rstrip()+'\n\n'+'\n\n---\n\n'.join(chunks)+'\n',encoding='utf8')
    script=[script_prefix.strip(),'']
    for p in pages:
        script.extend([f'## 课件第{p["page"]:02d}页 {p["title"]}','',f'{p["time"]} / {p["minutes"]}分钟','',
            f'<!-- page-role: {p["role"]} -->','',*(['### 课件题目','',p['question'],''] if p['question'] else []),
            '### 讲述','',p['speech'],'','### 教师操作','',p['cue'],''])
    (out_dir/'逐字稿.md').write_text('\n'.join(script),encoding='utf8')
    save_json(out_dir/'notes.json',{'course':lesson['course'],'lessonNo':lesson['lessonNo'],'pages':pages})


def merge_pptx(base,donors,pages,out,*,video=None):
    base,out=Path(base),Path(out)
    if out.exists():raise FileExistsError(out)
    original,infos=opc.read_package(base);package=dict(original)
    old=opc.slides_in_order(original);n=len(old);total=len(pages)
    pres=opc.parse(package['ppt/presentation.xml']);rels=opc.parse(package[opc.rels_name('ppt/presentation.xml')])
    holder=pres.find('p:sldIdLst',opc.NS)
    bypart={part:deepcopy(node) for part,node in zip(old,list(holder))}
    for node in list(holder):holder.remove(node)
    next_id=max(int(node.get('id')) for node in bypart.values())+1
    next_slide=max(int(m.group(1)) for name in package if (m:=re.fullmatch(r'ppt/slides/slide(\d+)\.xml',name)))+1
    masters=pres.find('p:sldMasterIdLst',opc.NS)
    master_id=max([int(x.get('id')) for x in masters],default=2147483647)
    fallback=opc.target_of_type(package,old[0],opc.REL+'notesSlide')[0]
    final=[];allowed={'ppt/presentation.xml',opc.rels_name('ppt/presentation.xml'),'[Content_Types].xml','docProps/app.xml'}
    imports=[];footer_proof=[]
    for p in pages:
        index=p['page']
        if p.get('donorKind'):
            path=Path(donors[p['uid']]['pptx']);donor,_=opc.read_package(path)
            dslides=opc.slides_in_order(donor)
            if len(dslides)!=1 or opc.slide_size(donor)!=opc.slide_size(original):raise ValueError('Donor size/count')
            seed=opc.sha(donor[dslides[0]]+p['uid'].encode())[:12]
            graph=opc.DonorParts(package,donor,seed)
            part=graph.copy(dslides[0],f'ppt/slides/slide{next_slide}.xml');next_slide+=1
            graph.update_content_types()
            package[part]=opc.set_donor_footer(package[part],index,total)
            if p['donorKind']=='movie':
                package[part]=named_movie_poster(package[part])
                movie=Path(video).read_bytes();vpart=f'ppt/media/rotation_{opc.sha(movie)[:16]}.mp4'
                if vpart in package and package[vpart]!=movie:raise ValueError('Video collision')
                package[vpart]=movie
                ct=opc.parse(package['[Content_Types].xml'])
                if not any(x.get('PartName')=='/'+vpart for x in ct):
                    ET.SubElement(ct,f'{{{opc.CT}}}Override',PartName='/'+vpart,ContentType='video/mp4')
                package['[Content_Types].xml']=opc.xml_bytes(ct)
                rn=opc.rels_name(part)
                package[part],package[rn],_=opc.add_embedded_video(package[part],package.get(rn,opc.xml_bytes(opc.empty_relationships())),part,vpart)
            rid=opc.add_relation(rels,opc.REL+'slide','/'+part,'rIdRotationSlide')
            node=ET.Element(f'{{{opc.P}}}sldId',id=str(next_id));next_id+=1;node.set(f'{{{opc.R}}}id',rid)
            for dm in opc.target_of_type(donor,'ppt/presentation.xml',opc.REL+'slideMaster'):
                if dm not in graph.copied:continue
                master_id+=1;mrid=opc.add_relation(rels,opc.REL+'slideMaster','/'+graph.mapping[dm],'rIdRotationMaster')
                mn=ET.SubElement(masters,f'{{{opc.P}}}sldMasterId',id=str(master_id));mn.set(f'{{{opc.R}}}id',mrid)
            imports.append({'uid':p['uid'],'donor':str(path.resolve()),'donorSha256':digest(path),'part':part,'mapping':graph.mapping})
        else:
            oldpage=p['oldPage'];part=old[oldpage-1];node=bypart[part]
            package[part]=opc.update_footer_bytes(original[part],oldpage,n,index,total)
            if oldpage==1 and total!=n:
                literal=f'90分钟 · {n}页课堂版'.encode()
                if literal in package[part]:package[part]=package[part].replace(literal,f'90分钟 · {total}页课堂版'.encode(),1)
            allowed.add(part)
            footer_proof.append({'oldPage':oldpage,'page':index,'part':part,'expectedSha256':opc.sha(package[part])})
        holder.append(node);final.append(part)
        note=opc.ensure_notes(package,part,fallback,f'rotation_{index}_{opc.sha(part.encode())[:8]}')
        if note in original:allowed.add(note)
        package[note]=opc.replace_notes_text(package[note],p['noteText'])
    package['ppt/presentation.xml']=opc.xml_bytes(pres);package[opc.rels_name('ppt/presentation.xml')]=opc.xml_bytes(rels)
    if 'docProps/app.xml' in package:
        app=opc.parse(package['docProps/app.xml'])
        for k in ['Slides','Notes']:
            e=app.find(f'{{{opc.AP}}}{k}')
            if e is not None:e.text=str(total)
        package['docProps/app.xml']=opc.xml_bytes(app)
    integrity=opc.package_integrity(package)
    if not integrity['passed']:raise ValueError(integrity['errors'])
    preserved=[]
    for name,data in original.items():
        if name not in allowed:
            if package.get(name)!=data:raise AssertionError('Unapproved old part change '+name)
            preserved.append(name)
    for i,part in enumerate(final):
        note=opc.target_of_type(package,part,opc.REL+'notesSlide')
        if len(note)!=1 or opc.extract_notes_text(package[note[0]])!=pages[i]['noteText']:raise AssertionError('Note mismatch')
        if opc.target_of_type(package,note[0],opc.REL+'slide')!=[part]:raise AssertionError('Note backlink')
    if opc.slides_in_order(package)!=final:raise AssertionError('Final slide order')
    out.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,data in package.items():z.writestr(deepcopy(infos[name]) if name in infos else name,data)
    return {'passed':True,'source':str(base.resolve()),'sourceSha256':digest(base),'output':str(out.resolve()),'outputSha256':digest(out),
        'oldSlideCount':n,'slideCount':total,'originalUnchangedPartCount':len(preserved),'allOriginalPartsRetained':all(k in package for k in original),
        'allOriginalMediaByteIdentical':all(package[k]==v for k,v in original.items() if k.startswith('ppt/media/')),
        'finalSlideParts':final,'imports':imports,'footers':footer_proof,'notesExactlySynchronized':True,'integrity':integrity}


def pdf_text_events(page,reader):
    cs=ContentStream(page.get_contents(),reader)
    fonts={str(k):v.get_object() for k,v in page.get('/Resources',{}).get('/Font',{}).items()}
    maps={k:get_encoding(v) for k,v in fonts.items()};name=None;size=0;events=[]
    for oi,(args,op) in enumerate(cs.operations):
        if op==b'Tf':name=str(args[0]);size=float(args[1])
        if op!=b'Tj' or name not in maps:continue
        raw=args[0].original_bytes;enc,cmap=maps[name]
        coded=raw.decode(enc) if isinstance(enc,str) else ''.join(enc.get(c,chr(c)) for c in raw)
        actual=''.join(cmap.get(c,c) for c in coded)
        events.append({'op':oi,'args':args,'raw':raw,'coded':coded,'actual':actual,'encoding':enc,'map':cmap,'font':fonts[name],'size':size})
    return cs,events


def encode_like(event,text):
    enc,cmap=event['encoding'],event['map']
    if isinstance(enc,str):
        reverse={v:k for k,v in cmap.items() if isinstance(k,str) and len(k)==1}
        missing=[ch for ch in text if ch not in reverse and ch not in event['coded']]
        if missing:raise ValueError('Original font missing glyphs: '+repr(missing))
        return ''.join(reverse.get(ch,ch) for ch in text).encode(enc)
    reverse={cmap.get(v,v):bytes([k]) for k,v in enc.items() if 0<=k<=255}
    return b''.join(reverse[ch] for ch in text)


def patch_pdf_counter(page,reader,oldpage,oldtotal,newpage,newtotal,*,cover=False,donor=False):
    """Original glyphs and original position except exact right-aligned counter."""
    cs,events=pdf_text_events(page,reader);old=f'{oldpage}/{oldtotal}';new=f'{newpage}/{newtotal}'
    beforeops=deepcopy(cs.operations);allowed_ops=set()
    candidates=[e for e in events if (re.fullmatch(r'\d+/\d+',e['actual']) if donor else e['actual']==old)]
    if candidates:
        e=candidates[-1]
        allowed_ops.add(e['op'])
        raw=encode_like(e,new)
        if b'\xef\xbf\xbd' in raw:raise ValueError('Missing footer glyph')
        font=e['font'];widths=font.get('/Widths');first=int(font.get('/FirstChar',0))
        if widths and isinstance(e['encoding'],dict):
            width=lambda b:sum(float(widths[c-first]) for c in b)
            delta=(width(raw)-width(e['raw']))*e['size']/1000
            tmi=next((i for i in range(e['op']-1,-1,-1) if cs.operations[i][1]==b'Tm'),None)
            tm=cs.operations[tmi][0] if tmi is not None else None
            if tm is not None:
                allowed_ops.add(tmi)
                tm[4]=FloatObject(float(tm[4])-delta*float(tm[0]));tm[5]=FloatObject(float(tm[5])-delta*float(tm[1]))
        e['args'][0]=ByteStringObject(raw)
        method='original-font-glyph-counter'
    elif not events:
        # Legacy media page is already one full-page RGB image. Only the far
        # right counter is covered with a small vector rectangle/text overlay.
        from reportlab.pdfgen.canvas import Canvas
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        if 'RotationYaHei' not in pdfmetrics.getRegisteredFontNames():pdfmetrics.registerFont(TTFont('RotationYaHei','C:/Windows/Fonts/msyh.ttc',subfontIndex=0))
        stream=io.BytesIO();c=Canvas(stream,pagesize=(960,540));c.setFillColorRGB(7/255,23/255,42/255)
        c.rect(870,4,41,23,stroke=0,fill=1);c.setFillColorRGB(1,.79,.31);c.setFont('RotationYaHei',9.6);c.drawRightString(903,15.7,new);c.save()
        page.merge_page(PdfReader(stream).pages[0])
        finalops=ContentStream(page.get_contents(),reader).operations;cursor=0
        for item in finalops:
            if cursor<len(beforeops) and item==beforeops[cursor]:cursor+=1
        if cursor!=len(beforeops):raise AssertionError('Original media draw operators lost')
        return {'method':'legacy-media-footer-only-overlay','old':old,'new':new,'allOriginalDrawingOperatorsPreserved':True}
    else:raise ValueError(f'Cannot locate exact original footer {old}')
    if cover and oldtotal!=newtotal:
        before=f'90分钟 · {oldtotal}页课堂版';after=f'90分钟 · {newtotal}页课堂版'
        joined=''.join(e['actual'] for e in events)
        if before in joined:
            if joined.count(before)!=1:raise ValueError('Multiple cover count literals')
            position=joined.index(before);offset=0
            edits={position+i:ch for i,(orig,ch) in enumerate(zip(before,after)) if orig!=ch}
            for item in events:
                local={k-offset:v for k,v in edits.items() if offset<=k<offset+len(item['actual'])}
                if local:
                    allowed_ops.add(item['op'])
                    txt=list(item['actual'])
                    for k,v in local.items():txt[k]=v
                    item['args'][0]=ByteStringObject(encode_like(item,''.join(txt)))
                offset+=len(item['actual'])
    differences=[i for i,(a,b) in enumerate(zip(beforeops,cs.operations)) if a!=b]
    if len(beforeops)!=len(cs.operations) or not set(differences)<=allowed_ops:raise AssertionError('Unexpected body operator change')
    page.replace_contents(cs)
    return {'method':method,'old':old,'new':new,'coverCountAdjusted':cover and oldtotal!=newtotal,
        'changedOperationIndices':differences,'onlyExactCounterAndCoverOperatorsChanged':True}


def video_facts(reader):
    facts=[]
    for pi,page in enumerate(reader.pages,1):
        for ref in page.get('/Annots',[]):
            a=ref.get_object()
            if a.get('/Subtype')!='/RichMedia':continue
            fs=a['/RichMediaContent']['/Configurations'][0]['/Instances'][0]['/Asset']
            stream=fs['/EF']['/F']
            facts.append({'page':pi,'filename':str(fs['/F']),'sha256':opc.sha(stream.get_data()),'rect':[float(v) for v in a['/Rect']],
                'activation':str(a['/RichMediaSettings']['/Activation']['/Condition']),'deactivation':str(a['/RichMediaSettings']['/Deactivation']['/Condition']),
                'appearanceSha256':opc.sha(a['/AP']['/N'].get_data())})
    return facts


def stream_graph(value):
    """Decoded stream inventory of original page resources / annotations."""
    seen=set();result=Counter()
    def visit(obj):
        if isinstance(obj,IndirectObject):
            key=(id(obj.pdf),obj.idnum,obj.generation)
            if key in seen:return
            seen.add(key);obj=obj.get_object()
        if isinstance(obj,StreamObject):result[opc.sha(obj.get_data())]+=1
        if isinstance(obj,dict):
            for k,v in obj.items():
                if str(k) not in ['/Parent','/P']:visit(v)
        elif isinstance(obj,(list,tuple)):
            for v in obj:visit(v)
    visit(value);return result


def merge_pdf(base,donors,pages,out,*,video=None,video_rect=None,movie_embedded=None):
    base,out=Path(base),Path(out)
    if out.exists():raise FileExistsError(out)
    source=PdfReader(base);w=PdfWriter();w.clone_document_from_reader(source)
    oldpages=list(w.pages);final=[];new_movie=None;readers=[];audit=[];expected_contents=[]
    for p in pages:
        if p.get('donorKind'):
            donor=Path(donors[p['uid']]['pdf'])
            if p['donorKind']=='movie':
                embedded=Path(movie_embedded)
                if not embedded.exists():embed_video(donor,Path(video),embedded,1,video_rect,attachment_name='rotation-projection.mp4')
                donor=embedded
            r=PdfReader(donor);readers.append(r)
            if len(r.pages)!=1:raise ValueError('Donor PDF must be one page')
            page=w.add_page(r.pages[0])
            expected=f'{p["page"]}/{len(pages)}'
            if expected not in re.sub(r'\s+','',page.extract_text() or ''):raise AssertionError('Donor native PDF footer missing '+expected)
            counter={'method':'authored-final-native-donor-footer','new':expected}
            if p['donorKind']=='movie':new_movie=page
        else:
            page=oldpages[p['oldPage']-1]
            counter=patch_pdf_counter(page,w,p['oldPage'],len(oldpages),p['page'],len(pages),cover=p['oldPage']==1)
        expected_contents.append(opc.sha(page.get_contents().get_data()))
        final.append(page);audit.append({'uid':p['uid'],'oldPage':p.get('oldPage'),'page':p['page'],'donorKind':p.get('donorKind'),'counter':counter})
    root=w._pages.get_object()
    root[NameObject('/Kids')]=ArrayObject([p.indirect_reference for p in final]);root[NameObject('/Count')]=NumberObject(len(final))
    for p in final:p[NameObject('/Parent')]=w._pages
    w.flattened_pages=final
    if new_movie is not None:
        annotations=[a.get_object() for a in new_movie['/Annots'] if a.get_object().get('/Subtype')=='/RichMedia']
        a=annotations[0];fs=a['/RichMediaContent']['/Configurations'][0]['/Instances'][0]['/Asset']
        names=w.root_object.get('/Names',DictionaryObject());tree=names.get('/EmbeddedFiles')
        entries=read_name_tree(tree) if tree else []
        if any(name=='rotation-projection.mp4' for name,_ in entries):raise ValueError('Attachment name collision')
        entries.append(('rotation-projection.mp4',fs.indirect_reference));entries.sort(key=lambda x:x[0].encode('utf-16-be'))
        names[NameObject('/EmbeddedFiles')]=w._add_object(DictionaryObject({NameObject('/Names'):ArrayObject([v for name,ref in entries for v in (TextStringObject(name),ref)])}))
        w.root_object[NameObject('/Names')]=names
    out.parent.mkdir(parents=True,exist_ok=True)
    with out.open('xb') as f:w.write(f)
    finalreader=PdfReader(out);before=video_facts(source);after=video_facts(finalreader)
    for item in before:
        matches=[r for r in after if r['filename']==item['filename'] and r['sha256']==item['sha256']]
        if len(matches)!=1 or any(matches[0][k]!=item[k] for k in ['rect','activation','deactivation','appearanceSha256']):raise AssertionError('Original media changed')
    expected=len(before)+(new_movie is not None)
    if len(after)!=expected:raise AssertionError('Final media count')
    if video and new_movie is not None and not any(x['filename']=='rotation-projection.mp4' and x['sha256']==digest(video) for x in after):raise AssertionError('New MP4 differs')
    entries=read_name_tree(finalreader.root_object['/Names']['/EmbeddedFiles'])
    for pi,page in enumerate(finalreader.pages,1):
        for ref in page.get('/Annots',[]):
            a=ref.get_object()
            if a.get('/Subtype')!='/RichMedia':continue
            fs=a['/RichMediaContent']['/Configurations'][0]['/Instances'][0]['/Asset']
            aliases=[r for n,r in entries if n==str(fs['/F'])]
            if len(aliases)!=1 or aliases[0].idnum!=fs.indirect_reference.idnum:raise AssertionError('Video alias mismatch')
    if len(finalreader.pages)!=len(pages):raise AssertionError('Final PDF count')
    for p,page,expected in zip(pages,finalreader.pages,expected_contents):
        if opc.sha(page.get_contents().get_data())!=expected:raise AssertionError('PDF page contents changed during serialization')
        if p.get('donorKind'):continue
        old=source.pages[p['oldPage']-1]
        for key in ['/Resources','/Annots']:
            missing=stream_graph(old.get(key,{}))-stream_graph(page.get(key,{}))
            if missing:raise AssertionError('Original resource/annotation stream lost: '+key)
        audit[p['page']-1]['allOriginalResourceAndAnnotationStreamsPreserved']=True
    return {'passed':True,'source':str(base.resolve()),'sourceSha256':digest(base),'output':str(out.resolve()),'outputSha256':digest(out),
        'pages':len(pages),'pagePlan':audit,'originalMediaPreserved':True,'media':after,'embeddedFileNames':[n for n,_ in entries],
        'newMediaAliasesSameFilespec':True,'noPageRasterizationIntroduced':True,'allPageContentsRoundTripExact':True}


def build_teacher_pdfs(work,lessons):
    import build_completed_physics_scripts as renderer
    teacher_work=Path(work)/'teacher_build';teacher_work.mkdir(parents=True,exist_ok=True)
    save_json(teacher_work/'completion_inputs.json',{'lessons':lessons})
    oldwork,oldargv=renderer.WORK,sys.argv
    try:
        renderer.WORK=teacher_work;sys.argv=['build_completed_physics_scripts.py'];renderer.main()
    finally:renderer.WORK=oldwork;sys.argv=oldargv
    receipt=json.loads((teacher_work/'script_pdf_receipt.json').read_text(encoding='utf8'))
    return receipt


def main():
    ap=argparse.ArgumentParser();ap.add_argument('--work',default='tmp/physics_rotation_20261019')
    ap.add_argument('--plan',default='authored_plan.json');ap.add_argument('--only');ap.add_argument('--teacher-only',action='store_true')
    ap.add_argument('--output',default='candidates');ap.add_argument('--receipt',default='merge_receipt.json')
    ap.add_argument('--reuse-teacher-from')
    args=ap.parse_args();work=Path(args.work).resolve();planpath=work/args.plan
    plan=json.loads(planpath.read_text(encoding='utf8'));receiptpath=work/'donor_receipt.json'
    receipt=json.loads(receiptpath.read_text(encoding='utf8'));baseline=work/'baseline';target=work/args.output
    original_plan_sha=digest(planpath);selected=set(args.only.split(',')) if args.only else None
    video=work/'media/rotation-projection.mp4';reports=[];teacher_inputs=[]
    for lesson in plan['lessons']:
        key=f'{lesson["course"]}:{lesson["lessonNo"]}'
        if selected and key not in selected:continue
        directory=lesson['directory'];source=baseline/directory;out=target/directory
        prefix,pages=prepare_notes(lesson,source)
        write_markdown(lesson,source,out,pages,prefix)
        md=(source/'lesson.md').read_text(encoding='utf8')
        chapter=re.search(r'(?m)^chapter:\s*"?(.*?)"?\s*$',md).group(1).rstrip('"')
        teacher_inputs.append({**lesson,'chapter':lesson.get('chapter') or chapter,'stageDirectory':str(out),'pages':pages})
        if args.teacher_only:continue
        donors={r['uid']:r for r in receipt['records'] if r['course']==lesson['course'] and r['lessonNo']==lesson['lessonNo']}
        required={p['uid'] for p in pages if p.get('donorKind')}
        if required!=set(donors):raise AssertionError('Donor set mismatch '+key)
        for r in donors.values():
            for ext in ['pptx','pdf','png']:
                if digest(r[ext])!=r[ext+'Sha256']:raise AssertionError('Donor changed '+r[ext])
        movie=next((p for p in pages if p.get('donorKind')=='movie'),None)
        rect=None;embedded=None
        if movie:
            donor=donors[movie['uid']]
            rect=movie_poster_rect(donor['pptx'],PdfReader(donor['pdf']).pages[0])
            expected=[55.5,47.8125,730.5,427.5]
            if any(abs(a-b)>.02 for a,b in zip(rect,expected)):raise ValueError('Unexpected movie geometry '+str(rect))
            embedded=work/'intermediate'/f'{lesson["course"]}_{lesson["lessonNo"]}_{digest(donor["pdf"])[:12]}_{digest(video)[:12]}.pdf'
            embedded.parent.mkdir(parents=True,exist_ok=True)
        ppt=merge_pptx(source/'lesson.pptx',donors,pages,out/'lesson.pptx',video=video if movie else None)
        pdf=merge_pdf(source/'lesson.pdf',donors,pages,out/'lesson.pdf',video=video if movie else None,video_rect=rect,movie_embedded=embedded)
        record={'course':lesson['course'],'lessonNo':lesson['lessonNo'],'directory':directory,'minutes':sum(p['minutes'] for p in pages),
            'pages':len(pages),'pptx':ppt,'pdf':pdf,'notesSha256':digest(out/'notes.json'),'markdownSha256':digest(out/'lesson.md')}
        reports.append(record)
        save_json(work/(args.receipt+'.partial'),{'passed':False,'planSha256':original_plan_sha,'records':reports})
        print(json.dumps({'merged':key,'pages':len(pages),'output':str(out)},ensure_ascii=False),flush=True)
    if args.reuse_teacher_from:
        teacher={'lessons':[],'reusedByteIdentical':True}
        for item in teacher_inputs:
            source=work/args.reuse_teacher_from/item['directory'];out=Path(item['stageDirectory'])
            if (source/'逐字稿.md').read_bytes()!=(out/'逐字稿.md').read_bytes():raise AssertionError('Teacher reuse requires exact MD match')
            shutil.copy2(source/'逐字稿.pdf',out/'逐字稿.pdf')
            teacher['lessons'].append({'course':item['course'],'lessonNo':item['lessonNo'],'scriptPages':len(PdfReader(out/'逐字稿.pdf').pages),
                'slideNotes':len(item['pages']),'minutes':sum(p['minutes'] for p in item['pages']),'sha256':digest(out/'逐字稿.pdf')})
    else:teacher=build_teacher_pdfs(work,teacher_inputs)
    if digest(planpath)!=original_plan_sha:raise AssertionError('Plan changed during build')
    for item in teacher_inputs:
        path=Path(item['stageDirectory']);notes=json.loads((path/'notes.json').read_text(encoding='utf8'))
        from complete_physics_courseware import parse_transcript
        _,transcript=parse_transcript((path/'逐字稿.md').read_text(encoding='utf8'))
        if len(transcript)!=len(notes['pages']):raise AssertionError('Teacher count')
        for a,b in zip(transcript,notes['pages']):
            if any(a[k]!=b[k] for k in ['title','minutes','role','speech','cue','question']):raise AssertionError('Teacher synchronization mismatch')
    save_json(work/args.receipt,{'passed':True,'planSha256':original_plan_sha,'donorReceiptSha256':digest(receiptpath),'records':reports,'teacher':teacher})


if __name__=='__main__':main()

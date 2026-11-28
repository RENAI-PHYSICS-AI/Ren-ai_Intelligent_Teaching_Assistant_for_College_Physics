"""Private preservation-first repair of lesson15 page23 field-direction marks.

Replace only 39 existing cross markers by the page24 dot-circle vector template
at the original centers. No public writes, TTS, voice edits or page24 changes.
"""
from __future__ import annotations
import argparse
from collections import Counter
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import posixpath
import re
import subprocess
import zipfile
from lxml import etree as E
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ContentStream,FloatObject,NumberObject,IndirectObject,StreamObject

W=Path('tmp/physics_video_rod15_repair_20261023').resolve()
VOICE=Path('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments/lesson15').resolve()
ASSET='slide-18-question.svg';DONOR='slide-18.svg';PAGE=23;COUNT=33;GRAY='#b8c9d9'
CORE=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']
NS={'p':'http://schemas.openxmlformats.org/presentationml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships','asvg':'http://schemas.microsoft.com/office/drawing/2016/SVG/main'}
class Coordinate(FloatObject):
    def write_to_stream(self,stream,encryption_key=None):stream.write(format(float(self),'.12f').rstrip('0').rstrip('.').encode('ascii'))
def digest(b):return hashlib.sha256(b).hexdigest()
def sha(p):return digest(Path(p).read_bytes())
def load(p):return json.loads(Path(p).read_text(encoding='utf-8'))
def save(p,v):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def put_new(p,data):
    p=Path(p);p.parent.mkdir(parents=True,exist_ok=True)
    if p.exists():assert p.read_bytes()==data,f'Differing private file exists: {p}'
    else:
        with p.open('xb') as f:f.write(data)
def part(slide,target):return target.lstrip('/') if target.startswith('/') else posixpath.normpath(posixpath.join(posixpath.dirname(slide),target))
def baseline_ok():
    b=load(W/'baseline_manifest.json')
    for f in b['files']:
        assert sha(f['source'])==f['sha256'],f'Public source changed: {f["source"]}'
        assert sha(W/'baseline'/f['relative'])==f['sha256']
    for f in load(W/'protected_voice_inputs.json')['files']:assert sha(f['path'])==f['sha256'],f'Frozen voice input changed: {f["path"]}'
    return b
def cross_pairs(data):
    lines=[]
    for match in re.finditer(rb'<line\b[^>]*/>',data):
        n=E.fromstring(match.group());a=n.attrib
        if a.get('stroke')!=GRAY or a.get('stroke-width')!='3':continue
        xy=[float(a[k]) for k in ('x1','y1','x2','y2')]
        if abs(xy[2]-xy[0]-20)<1e-9 and abs(abs(xy[3]-xy[1])-20)<1e-9:lines.append((match,xy))
    assert len(lines)==78,len(lines)
    pairs=[]
    for i in range(0,len(lines),2):
        a,xy=lines[i];b,uv=lines[i+1]
        assert xy[3]-xy[1]==20 and uv==[xy[0],xy[3],xy[2],xy[1]]
        assert data[a.end():b.start()].strip()==b''
        pairs.append({'center':[(xy[0]+xy[2])/2,(xy[1]+xy[3])/2],'lines':[xy,uv],'start':a.start(),'end':b.end(),'old':data[a.start():b.end()]})
    expected={(375+130*x,355+125*y) for x in range(8) for y in range(5)}-{(1025,480)}
    assert {tuple(p['center']) for p in pairs}==expected
    return pairs
def circle_templates(donor):
    found={}
    for m in re.finditer(rb'<circle\b[^>]*/>',donor):
        n=E.fromstring(m.group())
        if n.get('cx')=='240' and n.get('cy')=='290' and n.get('r') in ('20','7'):found[n.get('r')]=m.group()
    assert set(found)=={'20','7'}
    assert E.fromstring(found['20']).get('stroke')==GRAY and E.fromstring(found['7']).get('fill')==GRAY
    return found
def replace_svg(data,donor):
    pairs=cross_pairs(data);templates=circle_templates(donor);fixed=data
    replacements=[]
    for p in reversed(pairs):
        cx,cy=p['center'];nodes=[]
        for radius,new_radius,width in [('20',10,3),('7',3.5,2)]:
            token=templates[radius]
            for key,value in [('cx',cx),('cy',cy),('r',new_radius),('stroke-width',width)]:
                token,count=re.subn((key+'="[^"]*"').encode(),f'{key}="{value:g}"'.encode(),token);assert count==1
            nodes.append(token)
        new=b'\n'.join(nodes);fixed=fixed[:p['start']]+new+fixed[p['end']:];replacements.append((p['old'],new))
    check=fixed
    for old,new in replacements:
        assert check.count(new)==1;check=check.replace(new,old,1)
    assert check==data,'Non-marker SVG bytes changed'
    root=E.fromstring(fixed);circles=[n for n in root.xpath("//*[local-name()='circle']") if n.get('stroke')==GRAY]
    assert len(circles)==78
    assert sorted((float(n.get('cx')),float(n.get('cy'))) for n in circles if n.get('r')=='10')==sorted(tuple(p['center']) for p in pairs)
    return fixed,pairs
def donor_path(ops,start,paint):
    assert ops[start][1]==b'm';run=[]
    for args,op in ops[start:]:
        assert op in (b'm',b'c',b'h',paint)
        run.append((deepcopy(args),op))
        if op==paint:return run
    raise AssertionError('Unterminated donor circle')
def pdf_marker_plan(reader,pairs):
    ops=ContentStream(reader.pages[22].get_contents(),reader).operations
    assert len(ops)==1315
    rows=[]
    for pair in pairs:
        starts=[]
        for xy in pair['lines']:
            matches=[]
            for i,(a,op) in enumerate(ops[:-2]):
                if op!=b'm' or len(a)!=2:continue
                b,o=ops[i+1]
                if o==b'l' and len(b)==2 and list(map(float,a+b))==xy and ops[i+2][1]==b'S':matches.append(i)
            assert len(matches)==1;starts.append(matches[0])
        assert starts[1]-starts[0]==9
        for st in starts:
            assert ops[st-3]==([FloatObject(.7216),FloatObject(.7882),FloatObject(.851)],b'RG')
            assert ops[st-1][1]==b'gs' and str(ops[st-1][0][0])=='/G62'
        rows.append({'center':pair['center'],'lineStartOperations':starts})
    assert rows[0]['lineStartOperations']==[339,348]
    donor=ContentStream(reader.pages[23].get_contents(),reader).operations
    outer=donor_path(donor,397,b'S');inner=donor_path(donor,433,b'f');inner_stroke=donor_path(donor,453,b'S')
    assert len(outer)==35 and len(inner)==19 and len(inner_stroke)==19
    assert outer[0][0]==[260,290] and inner[0][0]==[247,290]
    assert [a for a,o in inner]==[a for a,o in inner_stroke]
    return rows,outer,inner,inner_stroke
def serialize_ops(ops):return [{'operator':op.decode('ascii'),'arguments':[float(v) for v in a]} for a,op in ops]
def revive_ops(rows):return [([Coordinate(v) for v in r['arguments']],r['operator'].encode('ascii')) for r in rows]

def prepare():
    W.mkdir(parents=True,exist_ok=True);s=load(VOICE/'script.json');lesson=Path(s['sourceLessonPath']).parent
    assert s['lessonNo']==15 and len(s['segments'])==81 and lesson.name.startswith('15_')
    hashes=load(VOICE/'source_hashes.json');files=[]
    for name in CORE+['assets/'+ASSET,'assets/'+DONOR]:
        source=lesson/name
        if name in hashes:assert sha(source)==hashes[name]['sha256']
        put_new(W/'baseline'/name,source.read_bytes());files.append({'relative':name,'source':str(source),'sha256':sha(source),'bytes':source.stat().st_size})
    save(W/'baseline_manifest.json',{'publicRoot':str(lesson),'lessonNo':15,'totalPages':33,'changedPages':[23],'files':files})
    audio=sorted((VOICE/'audio').glob('*.wav'));assert len(audio)==81
    protected=audio+[VOICE/n for n in ['script.json','voice_state.json','timeline.json','captions.json','字幕.srt','narration.wav','media_manifest.json'] if (VOICE/n).is_file()]
    save(W/'protected_voice_inputs.json',{'audioCount':81,'files':[{'path':str(p),'sha256':sha(p)} for p in protected]})
    original=(W/'baseline/assets'/ASSET).read_bytes();donor=(W/'baseline/assets'/DONOR).read_bytes()
    fixed,pairs=replace_svg(original,donor);put_new(W/'candidate/assets'/ASSET,fixed)
    slide='ppt/slides/slide23.xml'
    with zipfile.ZipFile(W/'baseline/lesson.pptx') as z:
        rm={r.get('Id'):part(slide,r.get('Target')) for r in E.fromstring(z.read('ppt/slides/_rels/slide23.xml.rels'))}
        matches=[]
        for pic in E.fromstring(z.read(slide)).findall('.//p:pic',NS):
            svg=pic.find('.//asvg:svgBlip',NS)
            if svg is None:continue
            svgpart=rm[svg.get('{'+NS['r']+'}embed')];office=z.read(svgpart)
            try:officepairs=cross_pairs(office)
            except AssertionError:continue
            if [p['center'] for p in officepairs]!=[p['center'] for p in pairs]:continue
            blip=pic.find('p:blipFill/a:blip',NS);pngpart=rm[blip.get('{'+NS['r']+'}embed')]
            xf=pic.find('p:spPr/a:xfrm',NS);off=xf.find('a:off',NS);ext=xf.find('a:ext',NS)
            matches.append((svgpart,pngpart,office,{'left':int(off.get('x'))/9525,'top':int(off.get('y'))/9525,'width':int(ext.get('cx'))/9525,'height':int(ext.get('cy'))/9525}))
        assert len(matches)==1
        svgpart,pngpart,office,frame=matches[0];assert svgpart=='ppt/media/image21.svg' and pngpart=='ppt/media/image47.png'
        officefixed,officepairs=replace_svg(office,donor);put_new(W/'office'/ASSET,officefixed)
        refs={p:[n for n in z.namelist() if n.endswith('.rels') and p.rsplit('/',1)[1].encode() in z.read(n)] for p in [svgpart,pngpart]}
        assert all(v==['ppt/slides/_rels/slide23.xml.rels'] for v in refs.values())
        media_before={p:digest(z.read(p)) for p in [svgpart,pngpart]}
    reader=PdfReader(W/'baseline/lesson.pdf');assert len(reader.pages)==33
    pdfrows,outer,inner,innerstroke=pdf_marker_plan(reader,pairs)
    plan={'passed':True,'changedPages':[23],'totalPages':33,'asset':ASSET,'donorAsset':DONOR,'svgPart':svgpart,'pngPart':pngpart,'framePx':frame,'references':refs,'originalMediaHashes':media_before,'assetBeforeSha256':digest(original),'assetAfterSha256':digest(fixed),'officeSvgBeforeSha256':digest(office),'officeSvgAfterSha256':digest(officefixed),'centers':[p['center'] for p in pairs],'markerCount':39,'oldCrossLineCount':78,'outerRadius':10,'innerRadius':3.5,'outerStrokeWidth':3,'innerStrokeWidth':2,'color':GRAY,'donorPage':24,'donorCenter':[240,290],'donorOuterRadius':20,'donorInnerRadius':7,'pathGeometryScale':.5,'oldAndNewOuterPaintBounds':{'halfWidth':11.5,'halfHeight':11.5},'onlyFieldMarkersChanged':True,'allOtherSvgBytesIdentical':True,'answerPage24Unchanged':True,'pdfMarkers':pdfrows,'pdfOriginalOperationCount':1315,'pdfDonorOuterPath':serialize_ops(outer),'pdfDonorInnerFillPath':serialize_ops(inner),'pdfDonorInnerStrokePath':serialize_ops(innerstroke),'pdfNoNewResourcesNeeded':True,'physics':'Counterclockwise rotating rod with B out of paper pushes positive charge toward the outer end; only the question field markers are made consistent with the unchanged answer diagram.'}
    save(W/'geometry_plan.json',plan);baseline_ok()
    print(json.dumps({'phase':'prepared_private_marker_candidate','work':str(W),'markerCount':39,'changedPages':[23],'parts':[svgpart,pngpart],'framePx':frame},ensure_ascii=False))

def stream_graph(value):
    seen=set();result=Counter()
    def visit(obj):
        if isinstance(obj,IndirectObject):
            key=(id(obj.pdf),obj.idnum,obj.generation)
            if key in seen:return
            seen.add(key);obj=obj.get_object()
        if isinstance(obj,StreamObject):result[digest(obj.get_data())]+=1
        if isinstance(obj,dict):
            for k,v in obj.items():
                if str(k) not in ('/Parent','/P'):visit(v)
        elif isinstance(obj,(list,tuple)):
            for v in obj:visit(v)
    visit(value);return result
def video_facts(reader):
    out=[]
    for n,p in enumerate(reader.pages,1):
        for ref in p.get('/Annots',[]):
            a=ref.get_object()
            if a.get('/Subtype')!='/RichMedia':continue
            f=a['/RichMediaContent']['/Configurations'][0]['/Instances'][0]['/Asset']
            out.append({'page':n,'filename':str(f['/F']),'sha256':digest(f['/EF']['/F'].get_data()),'rect':[float(v) for v in a['/Rect']],'appearance':digest(a['/AP']['/N'].get_data()),'activation':str(a['/RichMediaSettings']['/Activation']['/Condition']),'deactivation':str(a['/RichMediaSettings']['/Deactivation']['/Condition'])})
    return out
def attachments(r):return {str(k):[digest(b) for b in v] for k,v in r.attachments.items()}
def translated_path(rows,center):
    out=[]
    for args,op in revive_ops(rows):
        assert len(args)%2==0
        transformed=[Coordinate(center[i%2]+.5*(float(v)-(240 if i%2==0 else 290))) for i,v in enumerate(args)]
        out.append((transformed,op))
    return out
def glyph(plan,center):
    return [([],b'q'),([NumberObject(3)],b'w'),([NumberObject(0)],b'J')]+translated_path(plan['pdfDonorOuterPath'],center)+translated_path(plan['pdfDonorInnerFillPath'],center)+[([NumberObject(2)],b'w')]+translated_path(plan['pdfDonorInnerStrokePath'],center)+[([],b'Q')]

def assemble():
    baseline_ok();p=load(W/'geometry_plan.json');assert load(W/'author/authoring_receipt.json')['passed']
    original=W/'baseline/lesson.pptx';out=W/'candidate/lesson.pptx'
    with zipfile.ZipFile(original) as z:infos=z.infolist();parts={n:z.read(n) for n in z.namelist()}
    parts[p['svgPart']]=(W/'office'/ASSET).read_bytes();parts[p['pngPart']]=(W/'fallback'/ASSET.replace('.svg','.png')).read_bytes()
    if not out.exists():
        with zipfile.ZipFile(out,'x',compression=zipfile.ZIP_DEFLATED) as z:
            for info in infos:z.writestr(info,parts[info.filename])
    else:
        with zipfile.ZipFile(out) as z:assert z.namelist()==list(parts) and all(z.read(n)==v for n,v in parts.items())
    with zipfile.ZipFile(original) as a,zipfile.ZipFile(out) as b:
        assert a.namelist()==b.namelist();changed=[n for n in a.namelist() if a.read(n)!=b.read(n)]
        assert set(changed)=={p['svgPart'],p['pngPart']}
        assert all(a.read(n)==b.read(n) for n in a.namelist() if n.startswith('ppt/notesSlides/') or n.lower().endswith(('.mp4','.webm','.avi')))
    reader=PdfReader(W/'baseline/lesson.pdf');writer=PdfWriter();writer.clone_document_from_reader(reader)
    cs=ContentStream(writer.pages[22].get_contents(),writer);before=deepcopy(cs.operations)
    remove=set();insert={}
    for row in p['pdfMarkers']:
        a,b=row['lineStartOperations'];remove.update(range(a,a+3));remove.update(range(b,b+3));insert[a]=glyph(p,row['center'])
    assert len(remove)==234 and len(insert)==39
    after=[];unchanged_map=[];glyph_ranges=[]
    for i,op in enumerate(before):
        if i in insert:
            new=insert[i];glyph_ranges.append({'oldFirstLineOperation':i,'newStartOperation':len(after),'newOperationCount':len(new),'center':p['pdfMarkers'][len(glyph_ranges)]['center']});after+=new
        if i not in remove:unchanged_map.append((i,len(after)));after.append(op)
    assert len(unchanged_map)==1315-234
    for i,j in unchanged_map:assert before[i]==after[j]
    cs.operations=after;writer.pages[22].replace_contents(cs);pdf=W/'candidate/lesson.pdf'
    with pdf.open('xb') as f:writer.write(f)
    reopened=PdfReader(pdf);ops=ContentStream(reopened.pages[22].get_contents(),reopened).operations
    assert len(ops)==len(after)
    for i,j in unchanged_map:assert before[i]==ops[j],f'Non-field PDF operation changed: {i}->{j}'
    for row in glyph_ranges:
        start=row['newStartOperation'];expected=glyph(p,row['center']);actual=ops[start:start+row['newOperationCount']]
        assert len(actual)==len(expected)
        for (a,op),(e,eo) in zip(actual,expected):
            assert op==eo and len(a)==len(e) and all(abs(float(x)-float(y))<1e-9 for x,y in zip(a,e))
    assert len(reader.pages)==len(reopened.pages)==33 and dict(reader.metadata or {})==dict(reopened.metadata or {})
    assert video_facts(reader)==video_facts(reopened) and attachments(reader)==attachments(reopened)
    untouched=[]
    for n,(a,b) in enumerate(zip(reader.pages,reopened.pages),1):
        assert a.extract_text()==b.extract_text(),n
        assert stream_graph(a.get('/Resources',{}))==stream_graph(b.get('/Resources',{})),n
        assert stream_graph(a.get('/Annots',[]))==stream_graph(b.get('/Annots',[])),n
        assert a['/Resources'].keys()==b['/Resources'].keys()
        if n!=23:assert a.get_contents().get_data()==b.get_contents().get_data(),n;untouched.append(n)
    baseline_ok()
    save(W/'assembly_report.json',{'passed':True,'status':'private_NOT_PUBLISHED','changedPages':[23],'pptxChangedParts':changed,'pptxOtherMembersByteIdentical':True,'pptxNotesAndMoviesByteIdentical':True,'pdfOldOperationCount':len(before),'pdfNewOperationCount':len(ops),'pdfReplacedCrossPathOperations':sorted(remove),'pdfAll1081NonFieldOperationsIdentical':True,'pdfUnchangedOperationIndexMap':unchanged_map,'pdfGlyphRanges':glyph_ranges,'pdfAddedFontsXObjectsOrResources':False,'pdfAllPageResourceStreamsIdentical':True,'pdfAllAnnotationStreamsIdentical':True,'pdfAllPageTextIdentical':True,'pdfUnaffectedPageContentsByteIdentical':untouched,'pdfAnswerPage24ContentIdentical':True,'pdfVideoFactsPreserved':video_facts(reopened),'pdfAttachmentsPreserved':attachments(reopened),'frozen81WavAndVoiceInputsUnchanged':True,'candidatePptxSha256':sha(out),'candidatePdfSha256':sha(pdf)})
    print(json.dumps({'phase':'assembled_private_only','passed':True,'parts':changed,'changedPages':[23]}))

def render_pdf():
    from PIL import Image,ImageChops
    baseline_ok();pp='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe'
    for label,pdf in [('pdf-before',W/'baseline/lesson.pdf'),('pdf-after',W/'candidate/lesson.pdf')]:
        out=W/'qa'/label;out.mkdir(parents=True,exist_ok=True)
        subprocess.run([pp,'-png','-scale-to-x','1920','-scale-to-y','1080',str(pdf),str(out/'page')],check=True,capture_output=True)
    same=[];changed=[]
    for n in range(1,34):
        name=f'page-{n:02d}.png';a=Image.open(W/'qa/pdf-before'/name).convert('RGB');b=Image.open(W/'qa/pdf-after'/name).convert('RGB')
        assert a.size==b.size==(1920,1080);bbox=ImageChops.difference(a,b).getbbox()
        if n!=23:assert bbox is None,n;same.append(n)
        else:assert bbox is not None;changed.append({'page':23,'changedPixelBoundingBox':bbox,'before':str(W/'qa/pdf-before'/name),'after':str(W/'qa/pdf-after'/name),'beforeSha256':sha(W/'qa/pdf-before'/name),'sha256':sha(W/'qa/pdf-after'/name)})
    save(W/'qa/pdf_render_preservation.json',{'passed':True,'allCandidatePagesRendered':33,'unchangedPagesPixelIdentical':same,'changedPages':changed,'answerPage24PixelIdentical':24 in same})
    baseline_ok();print(json.dumps({'phase':'pdf_pixel_QA_complete','unchangedPages':len(same),'changedPages':changed}))

def report():
    b=baseline_ok();a=load(W/'assembly_report.json');f=load(W/'qa/finalizer.json');pq=load(W/'qa/pptx_render_preservation.json');dq=load(W/'qa/pdf_render_preservation.json')
    assert a['passed'] and f['firstPartyImport']['passed'] and pq['passed'] and dq['passed']
    assert len(pq['unchangedPagesPixelIdentical'])==len(dq['unchangedPagesPixelIdentical'])==32
    final=W/'final/lesson.pptx';assert sha(final)==sha(W/'candidate/lesson.pptx')==f['finalSha256']
    files=[]
    for name in ['lesson.pptx','lesson.pdf','assets/'+ASSET]:
        src=final if name=='lesson.pptx' else W/'candidate'/name;old=next(v for v in b['files'] if v['relative']==name)
        files.append({'relative':name,'path':str(src),'beforeSha256':old['sha256'],'sha256':sha(src),'publicTarget':str(Path(b['publicRoot'])/name)})
    save(W/'candidate_report.json',{'status':'private_candidate_ready_for_root_visual_review_NOT_PUBLISHED','passed':True,'lessonNo':15,'totalPages':33,'publicRoot':b['publicRoot'],'changedPages':[23],'files':files,'unchangedCoreFiles':[v for v in b['files'] if v['relative'] in ('lesson.md','逐字稿.md','逐字稿.pdf')],'unchangedDonorAsset':next(v for v in b['files'] if v['relative']=='assets/'+DONOR),'geometryPlan':str(W/'geometry_plan.json'),'assemblyReport':str(W/'assembly_report.json'),'finalizerReport':str(W/'qa/finalizer.json'),'pptxRenderReport':str(W/'qa/pptx_render_preservation.json'),'pdfRenderReport':str(W/'qa/pdf_render_preservation.json'),'frozen81WavAndVoiceInputsUnchanged':True,'voiceProtectionEvidence':str(W/'protected_voice_inputs.json'),'publicSourcesUnchanged':True,'actualRootVisualReviewRequired':True,'rootVisualReviewPassedClaimed':False,'publicWritesPerformed':False,'candidatePptx':str(final),'candidatePdf':str(W/'candidate/lesson.pdf')})
    print(json.dumps({'phase':'candidate_report_ready_private_only','report':str(W/'candidate_report.json'),'files':files},ensure_ascii=False))

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('phase',choices=['prepare','assemble','render-pdf','report']);args=ap.parse_args()
    {'prepare':prepare,'assemble':assemble,'render-pdf':render_pdf,'report':report}[args.phase]()

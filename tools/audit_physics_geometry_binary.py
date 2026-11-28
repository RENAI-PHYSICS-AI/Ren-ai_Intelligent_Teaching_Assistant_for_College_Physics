"""Independent page-stream, native-text, notes and rendered-pixel preservation checks."""
import hashlib,json,re,io
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from pypdf import PdfReader
from pypdf.generic import IndirectObject,StreamObject,DictionaryObject,ArrayObject,BooleanObject,NullObject
from PIL import Image

ROOT=Path.cwd(); WORK=ROOT/'tmp/physics_geometry_20261012'
evidence={}
def data(p):
 b=Path(p).read_bytes();evidence[str(Path(p).resolve())]=hashlib.sha256(b).hexdigest();return b
def read(p): return json.loads(data(p).decode('utf-8-sig'))
def sha(b): return hashlib.sha256(b).hexdigest()
def canonical_pdf_object(obj,active=None):
 # Compare the complete decoded resource closure, not object numbers or compression.
 if active is None: active=set()
 if isinstance(obj,IndirectObject):
  identity=(id(obj.pdf),obj.idnum,obj.generation)
  if identity in active:return {'cycle':True}
  return canonical_pdf_object(obj.get_object(),active|{identity})
 if isinstance(obj,StreamObject):
  return {'stream':sha(obj.get_data()),'dictionary':{str(k):canonical_pdf_object(obj.raw_get(k),active) for k in sorted(obj) if str(k) not in ['/Length','/Filter','/DecodeParms']}}
 if isinstance(obj,DictionaryObject):return {str(k):canonical_pdf_object(obj.raw_get(k),active) for k in sorted(obj)}
 if isinstance(obj,ArrayObject):return [canonical_pdf_object(v,active) for v in obj]
 if isinstance(obj,BooleanObject):return bool(obj.value)
 if isinstance(obj,NullObject):return None
 if isinstance(obj,bytes):return {'bytes':sha(obj)}
 if isinstance(obj,(str,int,float,bool)):return obj
 raise TypeError(f'Unsupported PDF resource object: {type(obj)}')
def page_program(page):
 return {'contents':sha(page.get_contents().get_data()),'resources':canonical_pdf_object(page['/Resources'])}
def key(a): return f'{a["course"]}:{a["lessonNo"]}'
plan=read(WORK/'revision_plan.json'); stage=Path(plan['stage']); target=Path(plan['target'])
manifest=read(stage/'manifest.json'); changed={key(a):set(a['pages']) for a in plan['updates']}
baseline=read(WORK/'target_baseline.json')['files']
sync=read(WORK/'geometry_sync/sync_receipt.json')
sync_map={key(a):{p['page']:p for p in a['pageReceipts']} for a in sync['artifacts']}
caption_before='r&lt;R时只包围I·r²/R²；在r=1.0 cm处B=2.0×10⁻⁵ T。'
caption_after='r<R时只包围I·r²/R²；在r=1.0 cm处B=2.0×10⁻⁵ T。'
caption_proofs=sync.get('captionFixes',[])
assert len(caption_proofs)==1
caption_proof=caption_proofs[0]
assert all(caption_proof.get(k)==v for k,v in {'course':'大学物理1','lessonNo':14,'page':21,'blockId':'text-08','kind':'caption','beforeText':caption_before,'afterText':caption_after}.items())
assert 21 in changed['大学物理1:14']
pdf_rows=[]; streams_same=streams_new=0; native_count=0; caption_count=0
ns={'p':'http://schemas.openxmlformats.org/presentationml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main'}
def slides(z): return sorted((n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml',n)),key=lambda n:int(re.search(r'slide(\d+)',n)[1]))
def native(z,n,caption_side=None):
 r=ET.fromstring(z.read(n)); out=[]; approved_caption_count=0
 for shape in r.findall('.//p:sp',ns):
  body=shape.find('p:txBody',ns)
  if body is not None:
   # The published PPTX already decoded this caption correctly. Its native text
   # must stay fully identical; only the source HTML/layout/PDF need the fix.
   if caption_side:
    nodes=body.findall('.//a:t',ns);wanted=caption_after
    if ''.join(t.text or '' for t in nodes)==wanted:
     assert len(nodes)==1 and nodes[0].text==wanted,('approved caption run structure changed',n)
     approved_caption_count+=1
   out.append((ET.tostring(body),ET.tostring(shape.find('p:spPr',ns))))
 return out,approved_caption_count
for a in manifest['artifacts']:
 pages=changed.get(key(a),set()); before=target/a['pdf']; after=stage/a['pdf']
 before_bytes,after_bytes=data(before),data(after)
 assert sha(before_bytes)==baseline[a['pdf']]
 old,new=PdfReader(io.BytesIO(before_bytes)),PdfReader(io.BytesIO(after_bytes))
 assert len(old.pages)==len(new.pages)==a['slideCount']
 for i,(p,q) in enumerate(zip(old.pages,new.pages),1):
  assert list(p.mediabox)==list(q.mediabox)
  x,y=page_program(p),page_program(q)
  if i in pages:
   pr=sync_map[key(a)][i];inserted=data(pr['pdfPath']);assert sha(inserted)==pr['pdfSha256']
   single=PdfReader(io.BytesIO(inserted));assert len(single.pages)==1
   assert page_program(single.pages[0])==y,(key(a),i,'replacement program/resources differ from reviewed PDF')
   assert x!=y,(key(a),i,'changed PDF program/resources not changed');streams_new+=1
  else:
   assert x==y,(key(a),i,'untouched PDF program/resources differ');streams_same+=1
 pdf_rows.append({'course':a['course'],'lessonNo':a['lessonNo'],'sameStreams':a['slideCount']-len(pages),'replacedStreams':len(pages)})
 with ZipFile(io.BytesIO(data(target/a['pptx']))) as zo,ZipFile(io.BytesIO(data(stage/a['pptx']))) as zn:
  os,ss=slides(zo),slides(zn);assert os==ss and len(ss)==a['slideCount']
  for n in ss:
   approved=key(a)=='大学物理1:14' and n=='ppt/slides/slide21.xml'
   x,old_caption=native(zo,n,'before' if approved else None)
   y,new_caption=native(zn,n,'after' if approved else None)
   if approved:
    assert old_caption==new_caption==1,(key(a),n,'approved caption missing or repeated')
    assert caption_proof['sourceMarkdownSha256']==a['sha256']['markdown'] and caption_proof['afterPdfSha256']==a['sha256']['pdf']
    caption_count+=1
   assert x==y,(key(a),n,'native text or geometry changed outside the sole approved caption display repair');native_count+=1
 # Markdown, transcript Markdown and teacher PDF must remain byte-identical.
 for f in [a['markdown'],a['transcript']['markdown'],a['transcript']['pdf']]: assert sha(data(stage/f))==baseline[f]
 assert a['durationMinutes']==90 and sum(t['minutes'] for t in a['slideTimings'])==90

old_render=read(ROOT/'tmp/physics_scene_20261012/qa_pptx/render_audit.json'); new_render=read(WORK/'qa_pptx/render_audit.json')
assert len(new_render['artifacts'])==32
old_map={key(a):a for a in old_render['artifacts']}; exact=0; pixel_rows=[]; errors=[]
for a in new_render['artifacts']:
 lesson=next(l for l in manifest['artifacts'] if key(l)==key(a))
 assert sha(data(stage/lesson['pptx']))==a['pptxSha256']
 prior=old_map[key(a)];assert len(a['pngs'])==lesson['slideCount']
 for r,o in zip(a['pngs'],prior['pngs']):
  assert r['page']==o['page'];rb=data(r['path']);ob=data(o['path'])
  assert sha(rb)==r['sha256'] and sha(ob)==o['sha256']
  if r['page'] in changed.get(key(a),set()):continue
  if rb==ob: exact+=1
  else:
   with Image.open(io.BytesIO(rb)) as x,Image.open(io.BytesIO(ob)) as y:
    if x.size==y.size and x.convert('RGBA').tobytes()==y.convert('RGBA').tobytes():exact+=1
    else: errors.append({'course':a['course'],'lessonNo':a['lessonNo'],'page':r['page'],'current':r['path'],'baseline':o['path']})
 pixel_rows.append({'course':a['course'],'lessonNo':a['lessonNo'],'pages':len(a['pngs'])})
report={'passed':not errors,'inputs':{'planSha256':evidence[str((WORK/'revision_plan.json').resolve())],'manifestSha256':evidence[str((stage/'manifest.json').resolve())],'renderAuditSha256':evidence[str((WORK/'qa_pptx/render_audit.json').resolve())],'baselineRenderAuditSha256':evidence[str((ROOT/'tmp/physics_scene_20261012/qa_pptx/render_audit.json').resolve())]},'evidenceFiles':evidence,'pdfUnchangedStreamsVerified':streams_same,'pdfReplacedStreamsVerified':streams_new,'nativeTextGeometrySlidesPreserved':native_count,'unchangedPptxPagesCompared':exact+len(errors),'pixelExactPages':exact,'pixelRegressionPassed':not errors,'unexpectedPixelFindings':len(errors),'findings':errors,'pdfs':pdf_rows,'rendered':pixel_rows}
assert streams_same==967-plan['changedPages'] and streams_new==plan['changedPages']
report['pdfResourceClosuresVerified']=streams_same+streams_new
report['captionDisplayFixesVerified']=caption_count
assert caption_count==1
report['pdfProgramComparison']='Decoded page instructions plus recursively canonicalized decoded resource closure; indirect object numbers and compression excluded.'
(WORK/'binary_audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k not in ['pdfs','rendered','findings','evidenceFiles']},ensure_ascii=False))
if errors: raise SystemExit(1)

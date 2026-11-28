"""Surgical SVG/PPT media/PDF path edit. Nothing else on the pages is moved."""
import argparse,hashlib,json,re,zipfile
from pathlib import Path
from lxml import etree as E
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ContentStream,FloatObject
from merge_physics_rotation import video_facts
W=Path('tmp/physics_spring_center_20261019').resolve()
B=json.loads((W/'baseline.json').read_text(encoding='utf8'));D=B['directory']
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,v):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
NS={'s':'http://www.w3.org/2000/svg'}
SPECS=[{'page':30,'asset':'slide-20-question.svg','svgPart':'ppt/media/image30.svg','pngPart':'ppt/media/image59.png','delta':55},
       {'page':31,'asset':'slide-20.svg','svgPart':'ppt/media/image31.svg','pngPart':'ppt/media/image61.png','delta':18}]
def coords(s):return [tuple(map(float,p.split(','))) for p in s.split()]
def prepare():
 for s in SPECS:
  src=W/'baseline'/D/'assets'/s['asset'];data=src.read_bytes();root=E.fromstring(data)
  candidates=[x for x in root.findall('s:polyline',NS) if x.get('stroke')=='#20c9d8']
  assert len(candidates)==1
  spring=candidates[0];old=spring.get('points');pts=coords(old)
  block=[x for x in root.findall('s:rect',NS) if x.get('stroke')=='#20c9d8'];assert len(block)==1
  r=block[0];center=float(r.get('y'))+float(r.get('height'))/2
  assert abs(pts[0][1]+s['delta']-center)<1e-9
  new=' '.join(f'{x:g},{y+s["delta"]:g}' for x,y in pts)
  # Byte-level substitution preserves every other SVG node and all math glyphs.
  token=('points="'+old+'"').encode();assert data.count(token)==1
  fixed=data.replace(token,('points="'+new+'"').encode(),1)
  dest=W/'candidate'/'assets'/s['asset'];dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(fixed)
  s.update(originalPoints=pts,finalPoints=coords(new),blockCenterY=center,svgSha256=sha(dest))
  with zipfile.ZipFile(W/'baseline'/D/'lesson.pptx') as z:embedded=z.read(s['svgPart'])
  er=E.fromstring(embedded)
  ep=[x for x in er.xpath('//*[local-name()="polyline"]') if len(coords(x.get('points','')))==len(pts) and all(abs(a-b)<1e-6 for p,q in zip(coords(x.get('points','')),pts) for a,b in zip(p,q))]
  assert len(ep)==1
  original_token=('points="'+ep[0].get('points')+'"').encode();assert embedded.count(original_token)==1
  office=W/'office'/s['asset'];office.parent.mkdir(parents=True,exist_ok=True)
  office.write_bytes(embedded.replace(original_token,('points="'+new+'"').encode(),1))
 save(W/'geometry_plan.json',{'passed':True,'specs':SPECS})

def assemble():
 plan=json.loads((W/'geometry_plan.json').read_text(encoding='utf8'))
 original=W/'baseline'/D/'lesson.pptx';out=W/'candidate-r3'/'lesson.pptx';out.parent.mkdir(parents=True,exist_ok=True)
 assert not out.exists()
 with zipfile.ZipFile(original) as z:parts={n:z.read(n) for n in z.namelist()};infos=z.infolist()
 for s in plan['specs']:
  # The PPT embeds an Office-compatible outlined SVG, not the raw Markdown
  # SVG. Preserve all outlined glyph paths, viewport clips and namespaces.
  data=parts[s['svgPart']];r=E.fromstring(data)
  polylines=[x for x in r.xpath('//*[local-name()="polyline"]') if len(coords(x.get('points','')))==len(s['originalPoints']) and all(abs(a-b)<1e-6 for p,q in zip(coords(x.get('points','')),s['originalPoints']) for a,b in zip(p,q))]
  assert len(polylines)==1
  old=polylines[0].get('points');new=' '.join(f'{x:g},{y:g}' for x,y in s['finalPoints'])
  token=('points="'+old+'"').encode();assert data.count(token)==1
  parts[s['svgPart']]=data.replace(token,('points="'+new+'"').encode(),1)
  assert parts[s['svgPart']]==(W/'office'/s['asset']).read_bytes()
  parts[s['pngPart']]=(W/'fallback'/s['asset'].replace('.svg','.png')).read_bytes()
 with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED) as z:
  for i in infos:z.writestr(i,parts[i.filename])
 with zipfile.ZipFile(original) as a,zipfile.ZipFile(out) as b:
  changed=[n for n in a.namelist() if a.read(n)!=b.read(n)]
 assert set(changed)=={s[k] for s in plan['specs'] for k in ['svgPart','pngPart']}
 reader=PdfReader(W/'baseline'/D/'lesson.pdf');writer=PdfWriter();writer.clone_document_from_reader(reader)
 records=[]
 for s in plan['specs']:
  page=writer.pages[s['page']-1];cs=ContentStream(page.get_contents(),writer);old=s['originalPoints'];matches=[]
  for i,(args,op) in enumerate(cs.operations):
   if op!=b'm' or len(args)!=2 or abs(float(args[0])-old[0][0])>1e-3 or abs(float(args[1])-old[0][1])>1e-3:continue
   run=cs.operations[i:i+len(old)]
   if len(run)==len(old) and all(op2==(b'm' if j==0 else b'l') and len(a)==2 and all(abs(float(a[k])-p[k])<1e-3 for k in [0,1]) for j,((a,op2),p) in enumerate(zip(run,old))) and cs.operations[i+len(old)][1]==b'S':matches.append(i)
  assert len(matches)==1,(s['page'],matches)
  start=matches[0]
  for i in range(start,start+len(old)):cs.operations[i][0][1]=FloatObject(float(cs.operations[i][0][1])+s['delta'])
  page.replace_contents(cs);records.append({'page':s['page'],'firstOperation':start,'pointCount':len(old),'delta':s['delta']})
 pdf=W/'candidate-r3'/'lesson.pdf'
 with pdf.open('xb') as f:writer.write(f)
 after=PdfReader(pdf);beforevideo=video_facts(reader);aftervideo=video_facts(after)
 assert beforevideo==aftervideo
 for i,(a,b) in enumerate(zip(reader.pages,after.pages),1):
  if i not in [30,31]:assert a.get_contents().get_data()==b.get_contents().get_data(),i
 assert len(after.pages)==36
 save(W/'assembly_receipt-r3.json',{'passed':True,'pptxChangedParts':changed,'pdfChanges':records,
  'unchangedPdfPages':34,'videosExactlyPreserved':True,'media':aftervideo,'pptxSha256':sha(out),'pdfSha256':sha(pdf)})
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('phase',choices=['prepare','assemble']);a=p.parse_args();prepare() if a.phase=='prepare' else assemble()

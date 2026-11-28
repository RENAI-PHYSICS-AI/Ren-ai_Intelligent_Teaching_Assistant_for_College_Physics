"""Render revised PDF pages and check complete new spoken text in teacher PDFs."""
import hashlib,json,re,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import pdfplumber
from PIL import Image,ImageChops
W=Path('tmp/physics_history_portraits_20261019').resolve()
POP=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
plan=json.loads((W/'authored_plan.json').read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def norm(x):return re.sub(r'\s+','',x)
def render(pdf,page,out):
 out.parent.mkdir(parents=True,exist_ok=True)
 subprocess.run([str(POP),'-f',str(page),'-l',str(page),'-r','96','-png','-singlefile',str(pdf),str(out.with_suffix(''))],check=True,capture_output=True)
 return {'page':page,'png':str(out),'sha256':sha(out),'pdfSha256':sha(pdf)}
def check(l):
 folder=W/'candidates-r2'/l['directory'];pdf=folder/'lesson.pdf';teacher=folder/'逐字稿.pdf';hp=next(p for p in l['pages'] if p.get('donorKind'))
 out=W/'pdf_qa'/l['directory'];d=pdfplumber.open(pdf);t=pdfplumber.open(teacher)
 assert len(d.pages)==l['newSlideCount']
 full=''.join(p.extract_text() or '' for p in t.pages);assert norm(hp['speech']) in norm(full),(l['course'],l['lessonNo'],'missing history speech')
 for p in l['pages']:assert f'课件第{p["page"]:02d}页' in full
 preview=render(pdf,hp['page'],out/'history.png')
 teacher_pages=[i for i,p in enumerate(t.pages) if f'课件第{hp["page"]:02d}页' in (p.extract_text() or '')]
 assert len(teacher_pages)==1
 teacher_preview=render(teacher,teacher_pages[0]+1,out/'teacher-history.png')
 boundary=[]
 for i,p in enumerate(t.pages):
  for c in p.chars:
   assert c['x0']>=35 and c['x1']<=p.width-30 and c['top']>=20 and c['bottom']<=p.height-17,(l['course'],l['lessonNo'],i,c)
  boundary.append(i+1)
 shifted=[]
 if l['oldSlideCount']!=l['newSlideCount']:
  source=W/'baseline'/l['directory']/'lesson.pdf'
  for p in l['pages']:
   if not p.get('oldPage'):continue
   a=out/f'old-{p["oldPage"]:02d}.png';b=out/f'new-{p["page"]:02d}.png'
   render(source,p['oldPage'],a);render(pdf,p['page'],b)
   ia=Image.open(a).convert('RGB');ib=Image.open(b).convert('RGB');assert ia.size==ib.size
   box=(0,0,ia.width,int(ia.height*674/720))
   assert ImageChops.difference(ia.crop(box),ib.crop(box)).getbbox() is None,(l['course'],l['lessonNo'],p['page'],'body pixel changed')
   shifted.append({'oldPage':p['oldPage'],'newPage':p['page'],'bodyPixelIdentical':True})
 d.close();t.close()
 return {'course':l['course'],'lessonNo':l['lessonNo'],'pdfSha256':sha(pdf),'teacherPdfSha256':sha(teacher),'historyPreview':preview,'teacherPreview':teacher_preview,'teacherSpeechComplete':True,'allTeacherTextBoundsChecked':len(boundary),'shiftedBodyComparisons':shifted}
with ThreadPoolExecutor(max_workers=3) as pool:records=list(pool.map(check,plan['lessons']))
report={'passed':True,'authoredPlanSha256':sha(W/'authored_plan.json'),'records':records,'historyPdfsRendered':34,'teacherPreviewPagesRendered':34,'shiftedBodyPixelComparisons':sum(len(r['shiftedBodyComparisons']) for r in records)}
(W/'pdf_validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({k:v for k,v in report.items() if k!='records'},ensure_ascii=False))

"""Render actual isolated replacement PDFs with Poppler; make private QA sheets."""
import hashlib,json,subprocess
from pathlib import Path
from PIL import Image,ImageDraw
ROOT=Path.cwd();WORK=ROOT/'tmp/physics_geometry_20261012'
receipt=json.loads((WORK/'geometry_sync/sync_receipt.json').read_text(encoding='utf-8'))
plan=json.loads((WORK/'revision_plan.json').read_text(encoding='utf-8'))
stage=Path(plan['stage']);manifest=json.loads((stage/'manifest.json').read_text(encoding='utf-8'))
lessons={(a['course'],a['lessonNo']):a for a in manifest['artifacts']}
poppler=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
rows=[]
for a in receipt['artifacts']:
 final_lesson=lessons[(a['course'],a['lessonNo'])]; final_pdf=stage/final_lesson['pdf']
 for p in a['pageReceipts']:
  out=WORK/'qa_pdf'/a['directory']/f'page-{p["page"]:02d}'
  out.parent.mkdir(parents=True,exist_ok=True)
  subprocess.run([str(poppler),'-f',str(p['page']),'-l',str(p['page']),'-png','-singlefile','-scale-to-x','1280','-scale-to-y','720',str(final_pdf),str(out)],check=True,capture_output=True)
  png=out.with_suffix('.png')
  rows.append({'course':a['course'],'lessonNo':a['lessonNo'],'page':p['page'],'pdfPath':str(final_pdf),'pdfSha256':final_lesson['sha256']['pdf'],'isolatedPdfPath':p['pdfPath'],'isolatedPdfSha256':p['pdfSha256'],'pngPath':str(png),'pngSha256':hashlib.sha256(png.read_bytes()).hexdigest()})
for course in ['大学物理1','大学物理2']:
 cr=[r for r in rows if r['course']==course]
 for j in range(0,len(cr),6):
  batch=cr[j:j+6];sheet=Image.new('RGB',(1320,3*390+20),'#dbe4eb');draw=ImageDraw.Draw(sheet)
  for n,r in enumerate(batch):
   x=10+(n%2)*655;y=10+(n//2)*390
   with Image.open(r['pngPath']) as im:sheet.paste(im.resize((640,360)),(x,y))
   draw.text((x,y+365),f'L{r["lessonNo"]:02d} P{r["page"]:02d}',fill='#0a1f38')
  dest=WORK/'qa_pdf'/course/f'sheet-{j//6+1:02d}.png';sheet.save(dest)
report={'renderer':'Poppler render of actual final merged lesson PDFs, selecting each changed page by page number','pages':len(rows),'artifacts':rows}
(WORK/'qa_pdf/render_audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'pages':len(rows),'report':str(WORK/'qa_pdf/render_audit.json')},ensure_ascii=False))

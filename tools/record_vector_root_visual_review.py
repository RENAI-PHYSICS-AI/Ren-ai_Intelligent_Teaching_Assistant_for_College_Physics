"""Bind root visual review of the A target regions; prepare teacher samples."""
import json,hashlib,subprocess
from pathlib import Path
from pypdf import PdfReader
W=Path('tmp/physics_vector_notation_20261021').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
sheets=load(W/'review_sheets/index.json')['sheets'];inv=load(W/'inventory.json')
rs=[r for r in sheets if r['course']=='大学物理A']
for r in rs:assert sha(r['sheet'])==r['sha256']
lessons=[l for l in inv['lessons']if any(t['key'].startswith(f"{l['course']}_{l['lessonNo']:02d}_")for r in rs for t in r['targets'])]
report={'reviewer':'root','status':'passed','scope':'All 12 A-course PPT/PDF native target-region comparison sheets, 68 shapes; full-size vector, dot/cross product and component-subscript review. All reviewed regions are legible, no overlaps or clipping in changed text.','sheets':rs,
 'artifacts':[{'directory':l['directory'],'pptxSha256':sha(W/'candidates'/l['directory']/'lesson.pptx'),'pdfSha256':sha(W/'candidates'/l['directory']/'lesson.pdf')}for l in lessons]}
(W/'visual_review_a.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
teacher=[];pp='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe'
out=W/'teacher_qa';out.mkdir(exist_ok=True)
for i,row in enumerate(load(W/'source_sync_receipt.json')['lessons']):
 if not row['teacherQuestionPages']or row['course']in('大学物理2','大学物理B'):continue
 target=W/'candidates'/row['directory']/'逐字稿.pdf';reader=PdfReader(target)
 pn=row['teacherQuestionPages'][0];needle=f'课件第{pn:02d}页'
 phys=next(n for n,p in enumerate(reader.pages,1)if needle in(p.extract_text()or''))
 prefix=out/f'{i:02d}-{phys:02d}'
 subprocess.run([pp,'-f',str(phys),'-singlefile','-scale-to','1700','-png',str(target),str(prefix)],check=True,capture_output=True)
 teacher.append({'directory':row['directory'],'slidePage':pn,'pdfPage':phys,'path':str(prefix.with_suffix('.png')),'sha256':sha(prefix.with_suffix('.png')),'pdfSha256':sha(target)})
(out/'index.json').write_text(json.dumps(teacher,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'ASheetsReviewed':len(rs),'ATargetShapes':sum(len(r['targets'])for r in rs),'teacherSamples':teacher},ensure_ascii=False))

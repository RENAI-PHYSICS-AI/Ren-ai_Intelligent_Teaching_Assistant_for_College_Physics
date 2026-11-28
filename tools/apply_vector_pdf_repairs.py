"""Apply reviewed private PDF fragments and render every modified PDF page."""
import json,hashlib,subprocess,concurrent.futures
from pathlib import Path
from patch_vector_pdf_fragments import repair
W=Path('tmp/physics_vector_notation_20261021').resolve()
PY=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe')
PP=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
plan=json.loads((W/'pdf_plan.json').read_text(encoding='utf8'));lessons=plan['lessons']
def work(l):
 dst=W/'candidates'/l['directory']/'lesson.pdf';proof=dst.with_name('pdf_fragment_repair_proof.json')
 if dst.exists():
  report=json.loads(proof.read_text(encoding='utf8'));assert hashlib.sha256(dst.read_bytes()).hexdigest()==report['outputSha256']
 else:
  report=repair(l['sourcePdf'],dst,l)
  proof.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
 qa=W/'pdf_qa'/l['directory'];qa.mkdir(parents=True,exist_ok=True)
 rendered=[]
 for page in report['modifiedPages']:
  out=qa/f'page-{page:02d}'
  if not out.with_suffix('.png').exists():subprocess.run([str(PP),'-f',str(page),'-singlefile','-scale-to','1600','-png',str(dst),str(out)],check=True,capture_output=True)
  rendered.append({'page':page,'path':str(out.with_suffix('.png')),'sha256':hashlib.sha256(out.with_suffix('.png').read_bytes()).hexdigest(),'pdfSha256':report['outputSha256']})
 r={'directory':l['directory'],'sha256':report['outputSha256'],'proof':str(proof),'pages':report['modifiedPages'],'rendered':rendered}
 print(json.dumps({'phase':'pdf-repaired-rendered','directory':l['directory'],'pages':report['modifiedPages']},ensure_ascii=True),flush=True)
 return r
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as pool:records=list(pool.map(work,lessons))
(W/'pdf_repair_receipt.json').write_text(json.dumps({'passed':True,'lessons':records,'pages':sum(len(x['pages'])for x in records)},ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'passed':True,'lessons':len(records),'pages':sum(len(x['pages'])for x in records)}))

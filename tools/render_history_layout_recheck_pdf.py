"""Render the real published history PDF pages, without changing PDFs."""
import hashlib,json,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
W=Path('tmp/physics_history_layout_recheck_20261019').resolve()
POP=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
inventory=json.loads((W/'inventory.json').read_text(encoding='utf8'))
def render(row):
 pdf=Path(row['pdfPath']);assert sha(pdf)==row['pdfSha256']
 out=W/'renders'/row['directory']/'pdf-history';out.parent.mkdir(parents=True,exist_ok=True)
 subprocess.run([str(POP),'-f',str(row['page']),'-l',str(row['page']),'-r','144','-singlefile','-png',str(pdf),str(out)],check=True,capture_output=True)
 return {**row,'png':str(out.with_suffix('.png')),'pngSha256':sha(out.with_suffix('.png'))}
with ThreadPoolExecutor(max_workers=3) as pool:rows=list(pool.map(render,inventory['pages']))
(W/'pdf_render_receipt.json').write_text(json.dumps({'passed':True,'pages':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'passed':True,'pdfPagesRendered':len(rows)}))

"""Restore consistency after an occupied PDF prevented the two-file publish."""
import hashlib,json,os,shutil
from pathlib import Path
W=Path('tmp/physics_spring_center_20261019').resolve();b=json.loads((W/'baseline.json').read_text(encoding='utf8'))
P=Path(b['publicRoot']);D=b['directory']
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
target=P/D/'lesson.pptx';before=W/'baseline'/D/'lesson.pptx';after=W/'final-r3/lesson.pptx'
assert sha(target) in [sha(before),sha(after)]
if sha(target)==sha(after):
 temp=target.with_name(target.name+'.codex-spring-rollback.tmp');assert not temp.exists()
 shutil.copy2(before,temp);assert sha(temp)==sha(before);os.replace(temp,target)
temp=P/D/'lesson.pdf.codex-spring-center.tmp'
if temp.exists():
 assert sha(temp)==sha(W/'candidate-r3/lesson.pdf');temp.unlink()
for r in b['files']:assert sha(P/r['relative'])==r['sha256'],r['relative']
(W/'publication_blocked.json').write_text(json.dumps({'status':'waiting_for_pdf_close','publicOriginalFilesRestored':True,'pdfOccupiedByWps':True},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print('All original public files restored; checked edit remains in private final staging.')

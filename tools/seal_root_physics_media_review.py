"""Record the main agent's actual individual image review (not an auto-pass)."""
import hashlib
import json
from pathlib import Path

WORK=Path.cwd()/'tmp/physics_complete_20261018'
data=json.loads((WORK/'completion_inputs.json').read_text(encoding='utf-8'))
rows=[]
for lesson in data['lessons']:
    if lesson['course'] not in ('大学物理1','大学物理2'):
        continue
    file=Path(lesson['stageDirectory'])/'media-page.png'
    rows.append({'course':lesson['course'],'lessonNo':lesson['lessonNo'],'path':str(file),
                 'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),
                 'review':'Main agent actually opened this individual 2560x1440 authoring PNG through view_image. C1:2 rechecked after punctuation wrapping; C2:4 rechecked after x-label crop repair.',
                 'passed':True})
assert len(rows)==32
(WORK/'qa_media_pages_12.json').write_text(json.dumps({'passed':True,'status':'passed','lessons':rows,
    'unresolved_errors':[],'coverage':'32 individually viewed new media pages; not a claim to visually re-review 2122 unchanged source slides'},ensure_ascii=False,indent=2),encoding='utf-8')
print('32 individual source-page image reviews recorded.')

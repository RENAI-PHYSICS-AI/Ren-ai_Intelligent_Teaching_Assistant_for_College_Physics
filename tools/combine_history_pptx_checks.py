"""Bind every final PPTX and every rendered page to the two validation runs."""
import hashlib,json
from pathlib import Path
W=Path('tmp/physics_history_portraits_20261019').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
plan=load(W/'authored_plan.json');records=[];sources=[]
for name in ['pptx_validation_大学物理1_大学物理A.json','pptx_validation_大学物理2_大学物理B.json']:
 r=load(W/name);assert r['passed'] and r['authoredPlanSha256']==sha(W/'authored_plan.json')
 records+=r['lessons'];sources.append({'path':str(W/name),'sha256':sha(W/name)})
assert {(l['course'],l['lessonNo']) for l in records}=={(l['course'],l['lessonNo']) for l in plan['lessons']}
assert len(records)==34 and sum(l['slideCount'] for l in records)==1083
for l in records:
 assert len(l['rendered'])==l['slideCount']
 assert sha(W/'validated'/l['directory']/'lesson.pptx')==l['sha256']
 for p in l['rendered']:assert p['pptxSha256']==l['sha256'] and sha(p['path'])==p['sha256']
out={'passed':True,'authoredPlanSha256':sha(W/'authored_plan.json'),'lessonCount':34,'renderedPages':1083,'sources':sources,'lessons':records}
(W/'pptx_validation.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'passed':True,'lessons':34,'renderedPages':1083}))

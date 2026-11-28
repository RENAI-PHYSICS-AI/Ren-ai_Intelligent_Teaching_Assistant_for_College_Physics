"""Use the existing independent ZIP/XML auditor for the current 967-page edition."""
import importlib.util,json,hashlib
from pathlib import Path
ROOT=Path.cwd();WORK=ROOT/'tmp/physics_geometry_20261012'
spec=importlib.util.spec_from_file_location('notes_checker',ROOT/'tools/audit_physics_pptx_notes.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def sha(b): return hashlib.sha256(b).hexdigest()
inputs_file=WORK/'notes_inputs.json';inputs=json.loads(inputs_file.read_text(encoding='utf-8'))
plan=json.loads((WORK/'revision_plan.json').read_text(encoding='utf-8'));stage=Path(plan['stage'])
assert len(inputs['lessons'])==32 and sum(len(l['pages']) for l in inputs['lessons'])==967
assert {(l['course'],l['lessonNo']) for l in inputs['lessons']}=={(c,n) for c in ['大学物理1','大学物理2'] for n in range(1,17)}
artifacts=[]
for l in inputs['lessons']:
 assert sha(Path(l['sourceMarkdown']).read_bytes())==l['sourceMarkdownSha256']
 assert sha(Path(l['sourceLessonMarkdown']).read_bytes())==l['sourceLessonMarkdownSha256']
 for p in l['pages']: assert sha(p['noteText'].encode())==p['notesSha256']
 artifacts.append(mod.audit_lesson(stage/Path(l['pptxRelative']),l))
errors=[{'course':a['course'],'lessonNo':a['lessonNo'],'error':e} for a in artifacts for e in a['errors']]
out={'version':1,'inputsSha256':sha(inputs_file.read_bytes()),'expectedLessons':32,'expectedPages':967,'checkedPages':sum(a['checkedPages'] for a in artifacts),'artifacts':artifacts,'errors':errors}
(WORK/'notes_audit.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'checkedPages':out['checkedPages'],'errors':len(errors)}))
assert not errors and out['checkedPages']==967

"""Snapshot the one current slide needing a line-wrap repair; never public-write."""
import hashlib,json,shutil
from pathlib import Path
from integrate_physics_pptx_media import read_package,slides_in_order,target_of_type,REL,extract_notes_text
W=Path('tmp/physics_history_layout_recheck_20261019').resolve();R=W/'repair';R.mkdir(exist_ok=True)
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,x):Path(p).parent.mkdir(parents=True,exist_ok=True);Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
inv=load(W/'inventory.json');row=next(r for r in inv['pages'] if r['course']=='大学物理B' and r['lessonNo']==19)
public=Path(inv['publicRoot']);folder=public/row['directory'];baseline=R/'baseline'/row['directory'];baseline.mkdir(parents=True,exist_ok=True)
for n in ('lesson.pptx','lesson.pdf','lesson.md','逐字稿.md','逐字稿.pdf'):
 assert sha(folder/n)==next(l for l in inv['allLessons'] if l['directory']==row['directory'])['sha256'][n]
 shutil.copy2(folder/n,baseline/n)
for n in ('完整课件清单.json','完整课件检查报告.md'):shutil.copy2(public/n,R/'baseline'/n)
old=load(Path('tmp/physics_history_portraits_20261019/authored_plan.json'));lesson=next(l for l in old['lessons'] if l['directory']==row['directory'])
pkg,_=read_package(baseline/'lesson.pptx');ordered=slides_in_order(pkg)
for i,p in enumerate(lesson['pages'],1):
 p.update(uid=f'old{i}',oldPage=i,donorKind='history_portrait' if i==4 else None,notesPreserved=True)
 p['noteText']=extract_notes_text(pkg[target_of_type(pkg,ordered[i-1],REL+'notesSlide')[0]])
lesson.update(oldSlideCount=32,newSlideCount=32)
target=lesson['pages'][3];target['visualBridge']='课堂联系：把实验规律、量子化假设及适用模型\n分开，再使用光电方程。'
assert target['visualBridge'].replace('\n','')==target['bridge']
assert sum(p['minutes'] for p in lesson['pages'])==90
persons=load(Path('tmp/physics_history_portraits_20261019/persons.json'))
for p in persons['persons']:
 if p['id'] not in target['personIds']:continue
 src=folder/p['portraitAsset'];assert sha(src)==p['imageSha256'];dest=R/p['imagePath'];dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dest)
save(R/'persons.json',persons);save(R/'authored_plan.json',{'lessons':[lesson]})
save(R/'repair_spec.json',{'directory':row['directory'],'page':4,'publicRoot':str(public),'targetShapeName':'history-text-16','oldBridge':target['bridge'],
 'newVisualBridge':target['visualBridge'],'sourcePptxSha256':row['pptxSha256'],'sourcePdfSha256':row['pdfSha256'],'manifestSha256':sha(public/'完整课件清单.json'),
 'reportSha256':sha(public/'完整课件检查报告.md')})
print(json.dumps({'prepared':True,'scope':'B19 page4 single textbox line break','publicWritesPerformed':False}))

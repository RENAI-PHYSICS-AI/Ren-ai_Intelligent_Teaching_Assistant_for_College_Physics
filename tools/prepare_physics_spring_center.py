"""Freeze the exact current deck and matching lesson diagrams before a small edit."""
import hashlib,json,shutil
from pathlib import Path
W=Path('tmp/physics_spring_center_20261019').resolve();W.mkdir(parents=True,exist_ok=True)
P=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
D='大学物理1和2/大学物理2/01_简谐振动的规律与描述'
names=[D+'/'+x for x in ['lesson.pptx','lesson.pdf','lesson.md','逐字稿.md','逐字稿.pdf','assets/slide-20.svg','assets/slide-20-question.svg']]+['完整课件清单.json','完整课件检查报告.md']
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
rows=[]
for n in names:
 s=P/n;d=W/'baseline'/n
 if d.exists():assert sha(d)==sha(s),'Baseline changed: '+n
 else:d.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(s,d)
 rows.append({'relative':n,'sha256':sha(d)})
(W/'baseline.json').write_text(json.dumps({'publicRoot':str(P),'directory':D,'files':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(str(W))

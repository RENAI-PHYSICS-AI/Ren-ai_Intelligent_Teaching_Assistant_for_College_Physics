"""Synchronize approved visible Markdown and teacher-question text only."""
import json,re,html,hashlib
from pathlib import Path
from merge_physics_history_portraits import raw_slide_blocks,raw_teacher_blocks
from complete_physics_courseware import parse_transcript
W=Path('tmp/physics_vector_notation_20261021').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def save(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def note_math(s):
 s=re.sub(r'<sub>(.*?)</sub>',lambda m:'_'+m[1],s);s=re.sub(r'<sup>(.*?)</sup>',lambda m:'^('+m[1]+')',s)
 s=s.replace(r'\textstyle','')
 s=re.sub(r'\\vec\s*(?:\{([^{}]+)\}|(\\[A-Za-z]+|[A-Za-z]))',lambda m:'矢量'+(m[1]or m[2]),s)
 for _ in range(5):s=re.sub(r'\\frac\{([^{}]*)\}\{([^{}]*)\}',r'(\1)/(\2)',s)
 for cmd,char in {'times':'×','cdot':'·','ell':'ℓ','oint':'∮','int':'∫','perp':'⊥','parallel':'∥','sum':'Σ','angle':'∠','to':'→','varphi':'φ','omega':'ω','Delta':'Δ','alpha':'α','pi':'π','theta':'θ','varepsilon':'ε','mu':'μ','mathrm':'','text':'','circ':'°'}.items():s=re.sub(r'\\'+cmd+r'\b',lambda m:char,s)
 s=re.sub(r'\\[,;! ]',' ',s);s=s.replace('$','').replace('{','').replace('}','');s=re.sub(r'[\u2010-\u2015]','-',s)
 return html.unescape(s)
plan=load(W/'shape_plan.json');inv=load(W/'inventory.json');groups={}
for p in plan['pages']:groups.setdefault(p['directory'],[]).append(p)
records=[]
for l in inv['lessons']:
 if l['directory']not in groups:continue
 src=W/'baseline'/l['directory'];dst=W/'candidates'/l['directory'];dst.mkdir(parents=True,exist_ok=True)
 front,blocks=raw_slide_blocks((src/'lesson.md').read_text(encoding='utf8'))
 tf,tblocks=raw_teacher_blocks((src/'逐字稿.md').read_text(encoding='utf8'))
 updates={};changedteacher=[]
 for p in groups[l['directory']]:
  i=p['page']-1;body=blocks[i];t=tblocks[i];oldp=l['pages'][i]
  q=oldp['transcript']['question'];oldq=q
  # Apply only outside comments: narration stays exactly as recorded.
  seg=re.split(r'(<!--[\s\S]*?-->)',body)
  fs=sorted(p['sourceFindings'],key=lambda f:-len(f['old']))
  for f in fs:
   count=0
   for j in range(0,len(seg),2):
    count+=seg[j].count(f['old']);seg[j]=seg[j].replace(f['old'],f['newLatexOrText'])
   if not count:raise ValueError(('MD replacement unmatched',p['key'],f['old']))
   # Teacher questions use ASCII hyphens in inherited documents.
   old=re.sub(r'[\u2010-\u2015]','-',f['old'])
   q=q.replace(old,f['newLatexOrText'])
  blocks[i]=''.join(seg)
  if q!=oldq:
   pattern=r'(^### 课件题目\n)([\s\S]*?)(?=^### |\Z)'
   match=re.search(pattern,t,re.M)
   if not match:raise ValueError(('teacher question block absent',p['key']))
   t=t[:match.start(2)]+q+'\n\n'+t[match.end(2):];tblocks[i]=t;changedteacher.append(p['page'])
   note=oldp['noteText'];start=note.find('课件题目\n')
   end=note.find('\n\n讲述',start)
   if start<0 or end<0:raise ValueError(('notes question section missing',p['key']))
   updates[str(p['page'])]=note[:start+len('课件题目\n')]+note_math(q)+note[end:]
   if re.search(r'\\(?:vec|frac|mathrm)|\$',updates[str(p['page'])]):raise ValueError(('notes raw TeX',p['key']))
 (dst/'lesson.md').write_text(front+''.join(blocks),encoding='utf8')
 (dst/'逐字稿.md').write_text(tf+''.join(tblocks),encoding='utf8')
 save(dst/'notes_updates.json',updates)
 _,oldpages=parse_transcript((src/'逐字稿.md').read_text(encoding='utf8'));_,newpages=parse_transcript((dst/'逐字稿.md').read_text(encoding='utf8'))
 for a,b in zip(oldpages,newpages):
  for k in ('speech','cue','minutes','role','title'):assert a[k]==b[k],(l['directory'],k)
 records.append({'directory':l['directory'],'course':l['course'],'lessonNo':l['lessonNo'],'visiblePages':[p['page']for p in groups[l['directory']]],'teacherQuestionPages':changedteacher,'notesUpdated':len(updates),'spokenNarrationIdentical':True,'timing90':True})
save(W/'source_sync_receipt.json',{'lessons':records,'count':len(records)})
print(json.dumps({'lessons':len(records),'questionPages':sum(len(r['teacherQuestionPages'])for r in records)},ensure_ascii=False))

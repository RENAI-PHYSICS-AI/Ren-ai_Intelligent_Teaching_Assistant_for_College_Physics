"""Map reviewed semantic corrections to exact original native shapes, privately."""
import json,re,html
from pathlib import Path
from collections import defaultdict,Counter
from lxml import etree as ET
W=Path('tmp/physics_vector_notation_20261021').resolve()
NS={'a':'http://schemas.openxmlformats.org/drawingml/2006/main'}
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def save(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def flat(s):return html.unescape(re.sub('<[^>]+>','',s))
def tokens(s):
 out=[]
 for i,v in enumerate(re.split(r'\$([^$]+)\$',s)):
  if not v:continue
  if i%2:out.append({'math':r'\textstyle '+v});continue
  for m in re.finditer(r'<sub>(.*?)</sub>|<sup>(.*?)</sup>|([^<]+)',v):
   if m[1]is not None:out.append({'text':m[1],'style':{'sizePx':18.888888889,'baseline':-25000}})
   elif m[2]is not None:out.append({'text':m[2],'style':{'sizePx':18.888888889,'baseline':30000}})
   else:out.append({'text':m[3]})
 return out
inv=load(W/'inventory.json');findings=[]
for n in ['audit_c1_a.json','audit_c2_b.json']:
 if (W/n).exists():findings+=load(W/n)['findings']
extra=[]
for f in findings:
 # Classic LaTeX has no CJK text font. Keep Chinese index characters native.
 f['newLatexOrText']=re.sub(r'\$(\\vec B)_\{\\text\{([自外])\}\}\$',lambda m:'$'+m[1]+'$<sub>'+m[2]+'</sub>',f['newLatexOrText'])
 f['newLatexOrText']=f['newLatexOrText'].replace(r'\dfrac',r'\frac')
 if f['old']=='电子速率5.0×10⁶ m/s，与B=0.020 T成60°':
  f['newLatexOrText']=r'电子速率$5.0\times10^6\,\mathrm{m/s}$，$\angle(\vec v,\vec B)=60^\circ$'
  extra.append(dict(f,old='求圆周半径和螺距',newLatexOrText=r'$B=0.020\,\mathrm T$，求圆周半径和螺距',reason='将同一题磁场大小移至第二行，保留全部条件且避免矢量公式拥挤。'))
 if f['old']=='E⊥B':
  f['old']='速度选择器要求E⊥B，且电场力与磁场力反向'
  f['newLatexOrText']=r'选择器中$\vec E\perp\vec B$，电场力与磁场力反向'
 if f['old'].startswith('前两种依次为感生和动生。第三种可能两者并存'):
  f['newLatexOrText']=f['newLatexOrText'].replace('前两种依次为感生和动生。第三种可能两者并存，须分别判断','前两种为感生、动生。第三种可并存，分别检验')
 if f['old']=='∮E·dl和∮(v×B)·dl':
  f['old']='前两种依次为感生和动生。第三种可能两者并存，须分别判断∮E·dl和∮(v×B)·dl是否非零。'
  f['newLatexOrText']=r'前两种为感生、动生。第三种可并存，分别检验$\oint\vec E\cdot d\vec\ell$和$\oint(\vec v\times\vec B)\cdot d\vec\ell$是否非零。'
findings+=extra
group=defaultdict(list)
for f in findings:group[(f['course'],f['lessonNo'],f['page'])].append(f)
pages=[];errors=[];assets=[]
for l in inv['lessons']:
 for p in l['pages']:
  fs=group.get((l['course'],l['lessonNo'],p['page']),[])
  if not fs:continue
  visible=[f for f in fs if f.get('location','visible-markdown')!='svg-label']
  assets += [f for f in fs if f.get('location')=='svg-label']
  mapped=[];covered=set()
  for s in p['shapes']:
   hits=[]
   chars=[i for i,c in enumerate(s['text'])if c!='\n']; normalized=s['text'].replace('\n','')
   for fi,f in enumerate(visible):
    old=flat(f['old'])
    for m in re.finditer(re.escape(old),normalized):hits.append((chars[m.start()],chars[m.end()-1]+1,fi,f))
   hits.sort(key=lambda x:(-(x[1]-x[0]),x[0]));accepted=[]
   for h in hits:
    if any(h[0]<a[1] and a[0]<h[1] for a in accepted):
     covered.add(h[2]);continue
    accepted.append(h);covered.add(h[2])
   accepted.sort()
   if not accepted:continue
   # Character-level run styles preserve already-correct subscripts outside fixes.
   charstyles=[]
   for pi,par in enumerate(s['paragraphs']):
    if pi:charstyles.append({})
    for r in par['runs']:
     pr=r['rPr'];st={}
     if 'sz'in pr:st['sizePx']=int(pr['sz'])/100*4/3
     if pr.get('baseline'):st['baseline']=int(pr['baseline'])
     if pr.get('i')=='1':st['italic']=True
     if pr.get('b')=='1':st['bold']=True
     charstyles += [st]*len(r['text'])
   if len(charstyles)!=len(s['text']):charstyles=[{}]*len(s['text'])
   out=[];pos=0
   def add_plain(a,b):
    for idx in range(a,b):
     st=charstyles[idx]
     c=s['text'][idx]
     if c=='\n':continue # Reflow measured fragments instead of preserving prior font-specific breaks.
     if out and 'text'in out[-1] and out[-1].get('style',{})==st:out[-1]['text']+=c
     else:out.append({'text':c,**({'style':st}if st else{})})
   for a,b,fi,f in accepted:
    add_plain(pos,a);out+=tokens(f['newLatexOrText']);pos=b
   add_plain(pos,len(s['text']))
   par=s['paragraphs'][0];pr=ET.fromstring(par['pPr'])if par['pPr']else ET.Element('pPr')
   default=pr.find('a:defRPr',NS);run=par['runs'][0]['rPr']if par['runs']else{}
   sz=int(run.get('sz',default.get('sz','1700')if default is not None else'1700'))/100*4/3
   color=pr.find('.//a:solidFill/a:srgbClr',NS)
   ln=pr.find('a:lnSpc/a:spcPts',NS)
   mapped.append({'shapeId':s['id'],'originalText':s['text'],'name':s['name'],'frame':s['frame'],
    'font':{'sizePx':sz,'bold':run.get('b','0')=='1','italic':run.get('i','0')=='1','color':'#'+(color.get('val')if color is not None else'F7FBFF'),'family':'Microsoft YaHei'},
    'paragraph':{'marL':int(pr.get('marL','0'))/9525,'indent':int(pr.get('indent','0'))/9525,
      'lineHeightPx':int(ln.get('val'))/100*4/3 if ln is not None else sz*1.48,'bullet':pr.find('a:buChar',NS)is not None},
    'tokens':out,'replacements':[h[3]for h in accepted]})
  for fi,f in enumerate(visible):
   if fi not in covered:errors.append({'course':l['course'],'lessonNo':l['lessonNo'],'page':p['page'],'old':f['old'],'replacement':f['newLatexOrText'],'mdContains':f['old']in p['markdown']})
  if mapped:pages.append({'key':f"{l['course']}_{l['lessonNo']:02d}_p{p['page']:02d}",'course':l['course'],'lessonNo':l['lessonNo'],'directory':l['directory'],'page':p['page'],'part':p['part'],'title':p['title'],'shapes':mapped,'sourceFindings':visible})
save(W/'shape_plan.json',{'pages':pages,'svgFindings':assets,'unmapped':errors})
print(json.dumps({'findings':len(findings),'lessons':len(set(p['directory']for p in pages)),'pages':len(pages),'shapes':sum(len(p['shapes'])for p in pages),'svgFindings':len(assets),'unmapped':errors},ensure_ascii=False,indent=2))

"""Fresh, preservation-first snapshot and source/shape inventory for all 72 lessons."""
import hashlib,json,shutil,re,zipfile,html
from pathlib import Path
from lxml import etree as ET
from integrate_physics_pptx_media import slides_in_order,rels_name,resolve_target,NS,REL,target_of_type,extract_notes_text
from merge_physics_history_portraits import raw_slide_blocks
from complete_physics_courseware import parse_transcript
W=Path('tmp/physics_vector_notation_20261021').resolve();W.mkdir(parents=True,exist_ok=True)
P=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def shape_info(s):
 nv=s.find('p:nvSpPr/p:cNvPr',NS);tr=s.find('p:spPr/a:xfrm',NS)
 if nv is None or tr is None:return None
 off=tr.find('a:off',NS);ext=tr.find('a:ext',NS);body=s.find('p:txBody',NS)
 if body is None:return None
 text='';paragraphs=[]
 for p in body.findall('a:p',NS):
  runs=[];value=''
  for node in p:
   if node.tag=='{'+NS['a']+'}br':value+='\n';continue
   t=node.find('a:t',NS)
   if t is not None:
    val=t.text or '';value+=val;pr=node.find('a:rPr',NS);runs.append({'text':val,'rPr':dict(pr.attrib) if pr is not None else {}})
  if text:text+='\n'
  text+=value;pr=p.find('a:pPr',NS);paragraphs.append({'text':value,'pPr':ET.tostring(pr,encoding='unicode') if pr is not None else None,'runs':runs})
 return {'id':nv.get('id'),'name':nv.get('name'),'text':text,'frame':[int(off.get('x'))/9525,int(off.get('y'))/9525,int(ext.get('cx'))/9525,int(ext.get('cy'))/9525],
  'bodyPr':dict(body.find('a:bodyPr',NS).attrib),'paragraphs':paragraphs}
manifest=json.loads((P/'完整课件清单.json').read_text(encoding='utf8'));records=[]
for row in manifest['lessons']:
 folder=P/row['directory'];base=W/'baseline'/row['directory'];base.mkdir(parents=True,exist_ok=True)
 core={}
 for n,expected in row['sha256'].items():
  source=folder/n;h=sha(source);assert h==expected,(row['directory'],n,'public/manifest mismatch');core[n]=h
  if not (base/n).exists():shutil.copy2(source,base/n)
  assert sha(base/n)==h
 raw=(base/'lesson.md').read_text(encoding='utf8');front,blocks=raw_slide_blocks(raw);_,notes=parse_transcript((base/'逐字稿.md').read_text(encoding='utf8'))
 pages=[]
 with zipfile.ZipFile(base/'lesson.pptx') as z:
  pkg={n:z.read(n) for n in z.namelist() if not n.startswith('ppt/media/')};ordered=slides_in_order(pkg);assert len(ordered)==len(blocks)==len(notes)==row['slides']
  for i,part in enumerate(ordered,1):
   root=ET.fromstring(pkg[part]);shapes=[x for s in root.findall('.//p:sp',NS) if (x:=shape_info(s)) and x['text']]
   body=re.sub(r'<!--.*?-->','',blocks[i-1],flags=re.S).strip();body=re.sub(r'\s*---\s*$','',body).strip()
   rels={r.get('Id'):resolve_target(part,r.get('Target')) for r in ET.fromstring(pkg[rels_name(part)]) if r.get('TargetMode')!='External'}
   notespart=target_of_type(pkg,part,REL+'notesSlide')[0]
   pages.append({'page':i,'part':part,'title':notes[i-1]['title'],'markdown':body,'shapes':shapes,'images':len(root.findall('.//p:pic',NS)),
    'notesPart':notespart,'notesXmlSha256':hashlib.sha256(pkg[notespart]).hexdigest(),'noteText':extract_notes_text(pkg[notespart]),'transcript':notes[i-1],
    'referencedImages':re.findall(r'!\[[^\]]*\]\(([^)]+)\)',body)})
 records.append({'course':row['course'],'lessonNo':row['lessonNo'],'directory':row['directory'],'slides':row['slides'],'coreSha256':core,'pages':pages})
for n in ['完整课件清单.json','全部课件索引.md','完整课件检查报告.md']:
 dst=W/'baseline'/n
 if not dst.exists():shutil.copy2(P/n,dst)
 assert sha(dst)==sha(P/n)
save(W/'inventory.json',{'publicRoot':str(P),'lessons':records,'counts':{'lessons':len(records),'pages':sum(len(r['pages']) for r in records)},
 'metadata':[{'relative':n,'sha256':sha(P/n)} for n in ['完整课件清单.json','全部课件索引.md','完整课件检查报告.md']]})
print(json.dumps({'lessons':len(records),'pages':sum(len(r['pages']) for r in records),'textShapes':sum(len(p['shapes']) for r in records for p in r['pages']),'snapshotCoreFiles':sum(len(r['coreSha256']) for r in records)}))

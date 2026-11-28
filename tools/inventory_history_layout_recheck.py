"""Read the currently published 72 decks and inventory every native history page."""
import hashlib,json,zipfile
from pathlib import Path
from lxml import etree as ET
from integrate_physics_pptx_media import slides_in_order,resolve_target,rels_name,NS
W=Path('tmp/physics_history_layout_recheck_20261019').resolve();W.mkdir(parents=True,exist_ok=True)
PUBLIC=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
manifest=json.loads((PUBLIC/'完整课件清单.json').read_text(encoding='utf8'))
previous=json.loads(Path('tmp/physics_history_portraits_20261019/authored_plan.json').read_text(encoding='utf8'))
people=json.loads(Path('tmp/physics_history_portraits_20261019/persons.json').read_text(encoding='utf8'))['persons']
portrait_sha={p['imageSha256']:p['id'] for p in people};all_lessons=[];pages=[]
for row in manifest['lessons']:
 folder=PUBLIC/row['directory'];core={n:sha(folder/n) for n in ['lesson.pptx','lesson.pdf','lesson.md','逐字稿.md','逐字稿.pdf']}
 all_lessons.append({'course':row['course'],'lessonNo':row['lessonNo'],'directory':row['directory'],'sha256':core})
 with zipfile.ZipFile(folder/'lesson.pptx') as z:
  package={n:z.read(n) for n in ['ppt/presentation.xml','ppt/_rels/presentation.xml.rels']}
  ordered=slides_in_order(package)
  for i,part in enumerate(ordered,1):
   data=z.read(part);root=ET.fromstring(data)
   names=root.xpath('//p:cNvPr/@name',namespaces=NS)
   if not any(x.startswith('history-text-') for x in names):continue
   relroot=ET.fromstring(z.read(rels_name(part)))
   rels={r.get('Id'):resolve_target(part,r.get('Target')) for r in relroot if r.get('TargetMode')!='External'}
   images=[]
   for pic in root.xpath('//p:pic',namespaces=NS):
    blip=pic.find('.//a:blip',namespaces=NS);rid=blip.get('{'+NS['r']+'}embed');target=rels[rid];h=hashlib.sha256(z.read(target)).hexdigest()
    images.append({'part':target,'sha256':h,'personId':portrait_sha.get(h),'alt':pic.find('p:nvPicPr/p:cNvPr',namespaces=NS).get('descr')})
   title=''.join(root.xpath('//p:sp[p:nvSpPr/p:cNvPr[starts-with(@name,"history-text-")]][1]//a:t/text()',namespaces=NS))
   expected=next((x for x in previous['lessons'] if x['directory']==row['directory']),None)
   hp=next((x for x in expected['pages'] if x.get('donorKind')),None) if expected else None
   pages.append({'course':row['course'],'lessonNo':row['lessonNo'],'directory':row['directory'],'page':i,'slideCount':len(ordered),'slidePart':part,'title':title,
    'historyId':hp['historyId'] if hp else None,'pptxPath':str(folder/'lesson.pptx'),'pdfPath':str(folder/'lesson.pdf'),'pptxSha256':core['lesson.pptx'],'pdfSha256':core['lesson.pdf'],'images':images})
assert len(all_lessons)==72 and len(pages)==34
assert sum(bool(p['personId']) for row in pages for p in row['images'])==38
out={'publicRoot':str(PUBLIC),'manifestSha256':sha(PUBLIC/'完整课件清单.json'),'allLessons':all_lessons,'pages':pages,
 'counts':{'decksScanned':72,'historyPages':34,'portraitPlacements':38,'uniquePeople':len({p['personId'] for row in pages for p in row['images'] if p['personId']})}}
(W/'inventory.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps(out['counts'],ensure_ascii=False))

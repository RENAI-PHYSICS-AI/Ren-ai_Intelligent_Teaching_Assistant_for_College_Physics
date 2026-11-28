"""Check every visible native history label is present in its published PDF page."""
import hashlib,json,re,zipfile
from pathlib import Path
from lxml import etree as ET
import pdfplumber
from integrate_physics_pptx_media import NS
W=Path('tmp/physics_history_layout_recheck_20261019').resolve()
inventory=json.loads((W/'inventory.json').read_text(encoding='utf8'))
def norm(x):return re.sub(r'\s+','',x)
records=[]
for row in inventory['pages']:
 with zipfile.ZipFile(row['pptxPath']) as z:root=ET.fromstring(z.read(row['slidePart']))
 labels=[]
 for shape in root.xpath('//p:sp',namespaces=NS):
  text=''.join(shape.xpath('.//a:t/text()',namespaces=NS))
  if text:
   xfrm=shape.find('p:spPr/a:xfrm',namespaces=NS);off=xfrm.find('a:off',namespaces=NS);ext=xfrm.find('a:ext',namespaces=NS)
   labels.append({'text':text,'bbox':[int(off.get('x'))/9525,int(off.get('y'))/9525,(int(off.get('x'))+int(ext.get('cx')))/9525,(int(off.get('y'))+int(ext.get('cy')))/9525]})
 missing=[]
 with pdfplumber.open(row['pdfPath']) as d:
  page=d.pages[row['page']-1];factor=page.width/1280
  for label in labels:
   # Crop per source textbox: full-page reading order interleaves the two
   # portrait names into the adjacent multi-line quantum-history bridge.
   bbox=[v*factor for v in label['bbox']]
   actual=norm(page.crop(bbox).extract_text() or '')
   if norm(label['text']) not in actual:missing.append({'expected':label['text'],'actual':actual,'bbox':bbox})
 if missing:print(json.dumps({'course':row['course'],'lessonNo':row['lessonNo'],'missing':missing},ensure_ascii=True),flush=True)
 assert not missing,(row['course'],row['lessonNo'],'PDF reading-order comparison failed; inspect geometry before calling this clipping')
 records.append({'course':row['course'],'lessonNo':row['lessonNo'],'page':row['page'],'visibleTextGroups':len(labels),'allPresentInPdf':True,'pptxSha256':row['pptxSha256'],'pdfSha256':row['pdfSha256']})
report={'passed':True,'pagesChecked':len(records),'visibleTextGroupsChecked':sum(r['visibleTextGroups'] for r in records),'records':records}
(W/'text_coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({k:v for k,v in report.items() if k!='records'}))

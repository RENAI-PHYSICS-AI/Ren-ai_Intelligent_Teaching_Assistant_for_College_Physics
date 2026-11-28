"""Private full-resolution PPT/PDF target-region comparison sheets for QA."""
from pathlib import Path
import json,hashlib,math
from PIL import Image,ImageDraw,ImageFont
W=Path('tmp/physics_vector_notation_20261021').resolve();plan=json.loads((W/'shape_plan.json').read_text(encoding='utf8'))
out=W/'review_sheets';out.mkdir(exist_ok=True)
font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',16)
bycourse={}
for p in plan['pages']:
 pp=W/'pptx_qa'/p['directory']/f"slide-{p['page']:02d}.png";pd=W/'pdf_qa'/p['directory']/f"page-{p['page']:02d}.png"
 with Image.open(pp)as im:a=im.convert('RGB').resize((1280,720))
 with Image.open(pd)as im:b=im.convert('RGB').resize((1280,720),Image.Resampling.LANCZOS)
 for s in p['shapes']:
  x,y,w,h=s['frame'];box=(max(0,int(x)-12),max(0,int(y)-12),min(1280,math.ceil(x+w)+12),min(720,math.ceil(y+h)+12))
  aa=a.crop(box);bb=b.crop(box);ww=aa.width;hh=aa.height
  row=Image.new('RGB',(ww*2+15,hh+30),'#dae3ec');d=ImageDraw.Draw(row)
  label=f"{p['course']} L{p['lessonNo']:02d} p{p['page']:02d} shape{s['shapeId']}   PPT  |  PDF"
  d.text((5,3),label,font=font,fill='black');row.paste(aa,(0,30));row.paste(bb,(ww+15,30))
  bycourse.setdefault(p['course'],[]).append((row,{'key':p['key'],'shapeId':s['shapeId'],'PPTpng':str(pp),'PDFpng':str(pd),'originalText':s['originalText']}))
records=[]
for course,rows in bycourse.items():
 for n,start in enumerate(range(0,len(rows),6),1):
  batch=rows[start:start+6];width=max(im.width for im,_ in batch);height=sum(im.height for im,_ in batch)+8*(len(batch)-1)
  sheet=Image.new('RGB',(width,height),'#dae3ec');yy=0
  for im,_ in batch:sheet.paste(im,(0,yy));yy+=im.height+8
  name=out/f'{course}-{n:02d}.png';sheet.save(name)
  records.append({'course':course,'sheet':str(name),'sha256':hashlib.sha256(name.read_bytes()).hexdigest(),'targets':[r for _,r in batch]})
(out/'index.json').write_text(json.dumps({'sheets':records,'targets':sum(len(r['targets'])for r in records)},ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'sheets':len(records),'targets':sum(len(r['targets'])for r in records)}))

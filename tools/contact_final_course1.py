import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

work=Path('tmp/physics_geometry_20261012').resolve()
rows=[r for r in json.loads((work/'qa_pdf/render_audit.json').read_text(encoding='utf-8'))['artifacts'] if r['course']=='大学物理1']
dest=work/'final_course1_contacts'; dest.mkdir(exist_ok=True)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
sheets=[]
for i in range(0,len(rows),2):
    selected=rows[i:i+2]
    canvas=Image.new('RGB',(1280,1488),'#e8e8e8'); d=ImageDraw.Draw(canvas)
    for j,r in enumerate(selected):
        y=j*744
        d.text((12,y),f"Final PDF | C1 Lesson {r['lessonNo']:02} page {r['page']:02}",font=font,fill='#000000')
        im=Image.open(r['pngPath']).convert('RGB')
        if im.size!=(1280,720): raise ValueError((r['pngPath'],im.size))
        canvas.paste(im,(0,y+24))
    file=dest/f"pdf-{i//2+1:02}.png";canvas.save(file)
    sheets.append({'sheet':str(file),'pages':[{'lessonNo':r['lessonNo'],'page':r['page'],'pdfSha256':r['pdfSha256'],'pdfPngPath':r['pngPath'],'pdfPngSha256':r['pngSha256']} for r in selected]})
(dest/'index.json').write_text(json.dumps({'course':'大学物理1','pdfPages':len(rows),'sheets':sheets},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'pages':len(rows),'sheets':len(sheets)}))

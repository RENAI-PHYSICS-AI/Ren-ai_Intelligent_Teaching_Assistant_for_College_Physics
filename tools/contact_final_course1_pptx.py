import json,sys,hashlib
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
work=Path('tmp/physics_geometry_20261012').resolve()
pdf=json.loads((work/'final_pdf_course1_initial_review.json').read_text(encoding='utf-8'))
owned={2,5,7,12,14,15}
needed={(r['lessonNo'],r['page']) for r in pdf['reviewedPages'] if r['lessonNo'] in owned}
rows={}
for arg in sys.argv[1:]:
    source=Path(arg).resolve()
    audit=json.loads(source.read_text(encoding='utf-8'))
    for a in audit['artifacts']:
        if a['course']!='大学物理1' or a['lessonNo'] not in owned: continue
        for p in a['pngs']:
            key=(a['lessonNo'],p['page'])
            if key not in needed: continue
            current=hashlib.sha256(Path(p['path']).read_bytes()).hexdigest()
            if current!=p['sha256']:raise ValueError('Stale renderer PNG record '+p['path'])
            rows[key]={'lessonNo':a['lessonNo'],'page':p['page'],'pptxSha256':a['pptxSha256'],'pptxPngPath':p['path'],'pptxPngSha256':current,'qaAudit':str(source)}
ordered=[rows[k] for k in sorted(rows)]
dest=work/'final_course1_contacts';dest.mkdir(exist_ok=True)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
sheets=[]
for i in range(0,len(ordered),2):
    selected=ordered[i:i+2]
    canvas=Image.new('RGB',(1280,1488),'#e8e8e8');d=ImageDraw.Draw(canvas)
    for j,r in enumerate(selected):
        y=j*744
        d.text((12,y),f"Final PPTX | C1 Lesson {r['lessonNo']:02} page {r['page']:02}",font=font,fill='#000000')
        im=Image.open(r['pptxPngPath']).convert('RGB')
        if im.size!=(1280,720):raise ValueError((r['pptxPngPath'],im.size))
        canvas.paste(im,(0,y+24))
    file=dest/f'pptx-owned-{i//2+1:02}.png';canvas.save(file)
    sheets.append({'sheet':str(file),'pages':selected})
(dest/'pptx-owned-index.json').write_text(json.dumps({'course':'大学物理1','neededPages':len(needed),'availablePages':len(ordered),'sheets':sheets},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'needed':len(needed),'available':len(ordered),'sheets':len(sheets)}))

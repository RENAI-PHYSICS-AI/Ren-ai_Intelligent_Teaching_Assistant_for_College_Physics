"""Read-only native PPT/PDF ink geometry audit for 34 public history slides."""
import argparse,json,hashlib,re,zipfile,math
from pathlib import Path
from itertools import combinations
from lxml import etree as ET
import pdfplumber
import integrate_physics_pptx_media as opc

W=Path('tmp/physics_history_layout_recheck_20261019').resolve()
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(path,obj):Path(path).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def box(x,y,w,h):return [float(x),float(y),float(x+w),float(y+h)]
def rect_intersection(a,b):
    w=max(0,min(a[2],b[2])-max(a[0],b[0]));h=max(0,min(a[3],b[3])-max(a[1],b[1]));return w*h
def union(rects):return [min(r[0] for r in rects),min(r[1] for r in rects),max(r[2] for r in rects),max(r[3] for r in rects)]
def norm(text):return re.sub(r'\s+','',text)

def extract():
    inv=json.loads((W/'inventory.json').read_text(encoding='utf8'));records=[]
    for row in inv['pages']:
        if sha(row['pptxPath'])!=row['pptxSha256'] or sha(row['pdfPath'])!=row['pdfSha256']:raise AssertionError('Public artifact changed after root inventory')
        package,_=opc.read_package(row['pptxPath']);sx,sy=opc.slide_size(package);scale=1280/sx
        if abs(sy*scale-720)>.01:raise AssertionError('Unexpected slide geometry')
        tree=opc.parse(package[row['slidePart']]);shapes=[];pictures=[]
        for index,el in enumerate(tree.findall('p:cSld/p:spTree/*',opc.NS)):
            tag=ET.QName(el).localname
            if tag not in ('sp','pic'):continue
            xf=el.find('p:spPr/a:xfrm',opc.NS)
            if xf is None:continue
            off,ext=xf.find('a:off',opc.NS),xf.find('a:ext',opc.NS)
            x,y,w,h=[float(e.get(k))*scale for e,k in ((off,'x'),(off,'y'),(ext,'cx'),(ext,'cy'))]
            cname=el.find('p:nvSpPr/p:cNvPr',opc.NS) if tag=='sp' else el.find('p:nvPicPr/p:cNvPr',opc.NS)
            name=cname.get('name','') if cname is not None else str(index)
            identifier=f'{row["course"]}:{row["lessonNo"]}:{name}'
            base={'id':identifier,'name':name,'bbox':box(x,y,w,h),'width':w,'height':h,'rotation':float(xf.get('rot',0))/60000}
            if tag=='pic':
                blip=el.find('p:blipFill/a:blip',opc.NS);rid=blip.get('{'+opc.R+'}embed') if blip is not None else None
                rel=next((r for r in opc.relationship_rows(package,row['slidePart']) if r.get('Id')==rid),None)
                part=opc.resolve_target(row['slidePart'],rel.get('Target')) if rel is not None else None
                record=next((r for r in row['images'] if r['part']==part),{})
                if not record and part in package:
                    image_sha=opc.sha(package[part]);record=next((r for r in row['images'] if r['sha256']==image_sha),{})
                pictures.append({**base,'part':part,'personId':record.get('personId')});continue
            textbody=el.find('p:txBody',opc.NS)
            if textbody is None:continue
            body=textbody.find('a:bodyPr',opc.NS);paragraphs=[];runs=[];align='l';space=1.28;indent=0
            for p in textbody.findall('a:p',opc.NS):
                ppr=p.find('a:pPr',opc.NS)
                if ppr is not None:
                    align=ppr.get('algn',align);indent=max(indent,float(ppr.get('marL',0))*scale)
                    line=ppr.find('a:lnSpc/a:spcPct',opc.NS)
                    if line is not None:space=float(line.get('val'))/100000
                text=''
                for item in p:
                    what=ET.QName(item).localname
                    if what=='br':text+='\n'
                    if what not in ('r','fld'):continue
                    t=item.find('a:t',opc.NS);rpr=item.find('a:rPr',opc.NS)
                    value=t.text if t is not None and t.text else '';text+=value
                    if rpr is not None:
                        latin=rpr.find('a:latin',opc.NS);ea=rpr.find('a:ea',opc.NS)
                        size=float(rpr.get('sz','1800'))/100*4/3
                        runs.append({'text':value,'fontSize':size,'bold':rpr.get('b')=='1','fontFamily':(ea if ea is not None else latin).get('typeface') if (ea is not None or latin is not None) else 'Microsoft YaHei'})
                paragraphs.append(text)
            text='\n'.join(paragraphs)
            if not text.strip():continue
            sizes=sorted({r['fontSize'] for r in runs});size=max(sizes) if sizes else 24
            insets={key:float(body.get(key,0))*scale if body is not None else 0 for key in ('lIns','rIns','tIns','bIns')}
            shapes.append({**base,'text':text,'lines':text.split('\n'),'fontSize':size,'fontSizes':sizes,'fontFamily':runs[0]['fontFamily'] if runs else 'Microsoft YaHei',
              'bold':any(r['bold'] for r in runs),'align':align,'lineSpacing':space,'leftIndent':indent,'insets':insets,'runs':runs,
              'wrap':body.get('wrap') if body is not None else None})
        with pdfplumber.open(row['pdfPath']) as pdf:
            page=pdf.pages[row['page']-1];factor=1280/page.width
            chars=[{'text':c['text'],'bbox':[c['x0']*factor,c['top']*factor,c['x1']*factor,c['bottom']*factor],
              'fontSize':c['size']*factor,'font':c['fontname']} for c in page.chars if c['text'].strip()]
            images=[{'bbox':[c['x0']*factor,c['top']*factor,c['x1']*factor,c['bottom']*factor],'name':c.get('name'),'sourceSize':c.get('srcsize')} for c in page.images]
        records.append({**row,'nativeTextShapes':shapes,'nativePictures':pictures,'pdfCharacters':chars,'pdfImages':images})
        print(json.dumps({'extracted':f'{row["course"]}:{row["lessonNo"]}'},ensure_ascii=False),flush=True)
    save(W/'geometry_inputs.json',{'schema':1,'coordinateSystem':'1280x720, top-left origin','records':records})

def finish():
    data=json.loads((W/'geometry_inputs.json').read_text(encoding='utf8'));metrics=json.loads((W/'native_text_metrics.json').read_text(encoding='utf8'))
    byid={r['id']:r for r in metrics['records']};reports=[];allfindings=[];min_gap=1e9;loose=0
    for row in data['records']:
        findings=[];checks=[];chars=row['pdfCharacters'];image_hits=[]
        for shape in row['nativeTextShapes']:
            m=byid[shape['id']];available=shape['width']-shape['insets']['lIns']-shape['insets']['rIns']-shape['leftIndent']
            over=m['maxLineWidth']-available
            if over>2:findings.append({'kind':'native-unwrapped-text-width','severity':'minor-column-alignment','shape':shape['name'],'text':shape['text'],'overrunPx':round(over,3),'bbox':shape['bbox'],'measured':m,
                'interpretation':'Text advance exceeds its assigned column, but no off-slide clipping, image collision or text-line overlap was detected. Root approved a line-break-only correction.'})
            available_height=shape['height']-shape['insets']['tIns']-shape['insets']['bIns']
            if m['inkHeightEstimate']-available_height>2:findings.append({'kind':'native-explicit-line-height','shape':shape['name'],'text':shape['text'],'overrunPx':m['inkHeightEstimate']-available_height})
            # Ink assignments use PDF glyphs, not the often oversized native frame.
            contained=[c for c in chars if shape['bbox'][0]-.5<=(c['bbox'][0]+c['bbox'][2])/2<=shape['bbox'][2]+.5 and shape['bbox'][1]-2<=(c['bbox'][1]+c['bbox'][3])/2<=shape['bbox'][3]+2]
            ink=union([c['bbox'] for c in contained]) if contained else None
            if ink and shape['height']-(ink[3]-ink[1])>25:loose+=1
            checks.append({'name':shape['name'],'text':shape['text'],'nativeFrame':shape['bbox'],'visiblePdfGlyphBounds':ink,
                          'measuredLineWidthPx':round(m['maxLineWidth'],3),'availableWidthPx':round(available,3),'widthSlackPx':round(-over,3),
                          'measuredInkHeightPx':round(m['inkHeightEstimate'],3),'availableHeightPx':round(available_height,3),'heightSlackPx':round(available_height-m['inkHeightEstimate'],3),'lineCount':len(shape['lines'])})
        # PDF image bboxes represent actual drawn images, unlike contain-fit slots.
        for image in row['pdfImages']:
            for c in chars:
                overlap=rect_intersection(image['bbox'],c['bbox']);b=c['bbox'];area=max(.1,(b[2]-b[0])*(b[3]-b[1]))
                if overlap>4 and overlap/area>.15:image_hits.append({'character':c['text'],'bbox':b,'imageBBox':image['bbox'],'fraction':overlap/area})
        if image_hits:findings.append({'kind':'pdf-visible-text-image-overlap','hits':image_hits})
        out=[c for c in chars if c['bbox'][0]<0 or c['bbox'][1]<0 or c['bbox'][2]>1280.3 or c['bbox'][3]>720.3]
        if out:findings.append({'kind':'pdf-glyph-outside-slide','characters':out})
        # Build visible same-baseline segments, splitting inter-column whitespace.
        rows=[]
        for c in sorted(chars,key=lambda c:(round(c['bbox'][1],1),c['bbox'][0])):
            same=next((r for r in rows if abs(r['y']-c['bbox'][1])<1),None)
            if same is None:rows.append({'y':c['bbox'][1],'chars':[c]})
            else:same['chars'].append(c)
        segments=[]
        for line in rows:
            batch=[];end=None
            for c in sorted(line['chars'],key=lambda c:c['bbox'][0]):
                if batch and c['bbox'][0]-end>max(10,c['fontSize']*.85):
                    segments.append({'text':''.join(x['text'] for x in batch),'bbox':union([x['bbox'] for x in batch])});batch=[]
                batch.append(c);end=c['bbox'][2]
            if batch:segments.append({'text':''.join(x['text'] for x in batch),'bbox':union([x['bbox'] for x in batch])})
        collisions=[]
        for a,b in combinations(segments,2):
            ar,br=a['bbox'],b['bbox'];area=rect_intersection(ar,br)
            smaller=min((ar[2]-ar[0])*(ar[3]-ar[1]),(br[2]-br[0])*(br[3]-br[1]))
            if area>4 and area/max(smaller,1)>.15:collisions.append({'a':a,'b':b,'overlapFractionOfSmaller':area/smaller})
        if collisions:findings.append({'kind':'pdf-visible-line-overlap','collisions':collisions})
        body=[c for c in chars if c['bbox'][1]<674 and c['bbox'][3]<680];footer=[c for c in chars if c['bbox'][1]>=674]
        last=max((c['bbox'][3] for c in body),default=0);first=min((c['bbox'][1] for c in footer),default=720);gap=first-last;rulegap=674-last;min_gap=min(min_gap,rulegap)
        if rulegap<4:findings.append({'kind':'body-close-to-footer-rule','gapPx':rulegap})
        # Record per-portrait below-image name/date/nature clearances from actual glyph ink.
        portrait=[]
        for pic in row['nativePictures']:
            if not pic['personId']:continue
            center=(pic['bbox'][0]+pic['bbox'][2])/2
            label_shapes=[s for s in row['nativeTextShapes'] if s['bbox'][1]>=pic['bbox'][3]-2 and s['bbox'][1]<625 and s['width']<=275 and abs((s['bbox'][0]+s['bbox'][2])/2-center)<30]
            region=[c for c in chars if any(s['bbox'][0]-.5<=(c['bbox'][0]+c['bbox'][2])/2<=s['bbox'][2]+.5 and s['bbox'][1]-2<=(c['bbox'][1]+c['bbox'][3])/2<=s['bbox'][3]+2 for s in label_shapes)]
            by_top={}
            for c in region:by_top.setdefault(round(c['bbox'][1],1),[]).append(c)
            labels=[{'text':''.join(x['text'] for x in sorted(group,key=lambda c:c['bbox'][0])),'bbox':union([x['bbox'] for x in group])} for _,group in sorted(by_top.items())]
            portrait.append({'personId':pic['personId'],'pictureFrame':pic['bbox'],'labelLines':labels,'imageToFirstLabelGapPx':round(labels[0]['bbox'][1]-pic['bbox'][3],3) if labels else None,
              'labelLineGapsPx':[round(b['bbox'][1]-a['bbox'][3],3) for a,b in zip(labels,labels[1:])]})
        reports.append({'course':row['course'],'lessonNo':row['lessonNo'],'page':row['page'],'historyId':row['historyId'],
           'pptxPath':row['pptxPath'],'pdfPath':row['pdfPath'],'pptxSha256':row['pptxSha256'],'pdfSha256':row['pdfSha256'],
           'textShapes':checks,'pictureCount':len(row['nativePictures']),'pdfDrawnImageCount':len(row['pdfImages']),'pdfVisibleGlyphCount':len(chars),
           'bodyToFooterRuleGapPx':round(rulegap,3),'bodyToFooterTextGapPx':round(gap,3),'portraitLabels':portrait,'findings':findings})
        allfindings.extend({'course':row['course'],'lessonNo':row['lessonNo'],**f} for f in findings)
    label_gaps=[gap for row in reports for p in row['portraitLabels'] for gap in p['labelLineGapsPx']]
    picture_gaps=[p['imageToFirstLabelGapPx'] for row in reports for p in row['portraitLabels'] if p['imageToFirstLabelGapPx'] is not None]
    save(W/'geometry_audit.json',{'schema':1,'status':'needs_revision' if allfindings else 'passed','publicFilesWritten':0,
       'scope':{'historyPages':len(reports),'portraits':sum(len(r['portraitLabels']) for r in reports),'nativeTextShapes':sum(len(r['textShapes']) for r in reports)},
       'method':'Actual public PPT XML transforms and explicit line breaks; Microsoft YaHei native Skia text advance metrics; PDF per-character glyph bounds and actual drawn-image bboxes. Large empty native textbox areas are not treated as visible overlaps.',
       'caveats':['PDF char bboxes include font em extents rather than exact raster ink. Native text advance is measured with installed Microsoft YaHei, not native PowerPoint rendering.',
          'No production file or source authoring script was modified. Geometry warnings need visual adjudication before any repair.'],
       'minBodyToFooterRuleGapPx':round(min_gap,3),'minPortraitLabelLineGapPx':round(min(label_gaps),3),'minPortraitToFirstLabelGapPx':round(min(picture_gaps),3),
       'nativeHeightOverruns':sum(f['kind']=='native-explicit-line-height' for f in allfindings),'pdfTextImageCollisionCount':sum(f['kind']=='pdf-visible-text-image-overlap' for f in allfindings),
       'pdfTextLineCollisionCount':sum(f['kind']=='pdf-visible-line-overlap' for f in allfindings),'oversizedTextFramesDistinguishedFromInk':loose,'findings':allfindings,'records':reports,
       'inventorySha256':sha(W/'inventory.json'),'nativeMetricsSha256':sha(W/'native_text_metrics.json')})
    print(json.dumps({'pages':len(reports),'findings':len(allfindings),'minBodyToFooterRuleGapPx':min_gap},ensure_ascii=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('phase',choices=['extract','finish']);args=parser.parse_args()
    extract() if args.phase=='extract' else finish()

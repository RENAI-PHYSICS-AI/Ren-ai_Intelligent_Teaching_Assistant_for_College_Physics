"""Read-only spring/polyline versus block/rect geometry audit of public SVG assets."""
import hashlib
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
import xml.etree.ElementTree as ET

COURSE = Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new/大学物理1和2/大学物理1')
OUTPUT = Path('tmp/physics_teacher_voice_full_dawu1_20261023/spring_connection_audit_20261023.json')
NUM = re.compile(r'[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?')
NS = '{http://www.w3.org/2000/svg}'
def sha(b): return hashlib.sha256(b).hexdigest()
def tag(e): return e.tag.split('}')[-1]
def num(e, key, default=0): return float(e.get(key, default))
def parent_transforms(e, parent):
    values=[]
    while e is not None:
        if e.get('transform'): values.append(e.get('transform'))
        e=parent.get(e)
    return values

files=sorted(p for lesson in COURSE.iterdir() if lesson.is_dir() for p in (lesson/'assets').glob('*.svg'))
records=[]; errors=[]; hash_changes=[]; candidate_count=0; polylines_scanned=0
for file in files:
    original=file.read_bytes(); source_hash=sha(original)
    try:
        root=ET.fromstring(original); parent={c:p for p in root.iter() for c in p}
        title_node=root.find(NS+'title'); title='' if title_node is None else ''.join(title_node.itertext())
        rects=[e for e in root.iter() if tag(e)=='rect' and num(e,'width')>0 and num(e,'height')>0]
        horizontal_lines=[e for e in root.iter() if tag(e)=='line' and abs(num(e,'y1')-num(e,'y2'))<.01]
        for index, poly in enumerate(e for e in root.iter() if tag(e)=='polyline'):
            polylines_scanned+=1
            numbers=[float(v) for v in NUM.findall(poly.get('points',''))]
            if len(numbers)<20 or len(numbers)%2: continue
            pts=list(zip(numbers[::2],numbers[1::2])); first,last=pts[0],pts[-1]
            dx=last[0]-first[0]
            if abs(dx)<40 or abs(last[1]-first[1])>.05: continue
            direction=1 if dx>0 else -1
            if any((pts[i+1][0]-pts[i][0])*direction<-.01 for i in range(len(pts)-1)): continue
            axis_y=(first[1]+last[1])/2
            signs=[1 if y-axis_y>0 else -1 for _,y in pts if abs(y-axis_y)>.5]
            alternations=sum(a!=b for a,b in zip(signs,signs[1:]))
            if alternations<5: continue
            candidate_count+=1
            compatible=[]
            for r in rects:
                if r.get('stroke')!=poly.get('stroke'): continue
                x,y,w,h=(num(r,k) for k in ['x','y','width','height'])
                if not y-.5<=axis_y<=y+h+.5: continue
                edge=x if direction>0 else x+w
                gap=(edge-last[0])*direction
                if -.5<=gap<=abs(dx): compatible.append((abs(gap),gap,r))
            if not compatible:
                records.append({'file':str(file),'sourceSha256':source_hash,'title':title,'polylineIndex':index,'polylinePoints':poly.get('points'),'axisY':axis_y,'zigzagAlternations':alternations,'classification':'spring_like_polyline_without_matching_forward_block','requiresManualInterpretation':True})
                continue
            _,gap,rect=min(compatible,key=lambda value:value[0])
            x,y,w,h=(num(rect,k) for k in ['x','y','width','height'])
            center_y=y+h/2; delta=center_y-axis_y; attached=abs(gap)<=.5
            transforms=parent_transforms(poly,parent)+parent_transforms(rect,parent)
            floor=[{'x1':num(line,'x1'),'y':num(line,'y1'),'x2':num(line,'x2')} for line in horizontal_lines if min(num(line,'x1'),num(line,'x2'))<=x and max(num(line,'x1'),num(line,'x2'))>=x+w and abs(num(line,'y1')-(y+h))<.05]
            if transforms: classification='transformed_geometry_requires_manual_review'
            elif not attached: classification='detached_block_after_release_not_a_connection_defect'
            elif abs(delta)>max(5,h*.05): classification='clear_vertical_center_misalignment'
            elif abs(delta)>.05: classification='minor_vertical_offset_not_clear_geometric_defect'
            else: classification='vertically_centered'
            records.append({'file':str(file),'sourceSha256':source_hash,'title':title,'polylineIndex':index,'polylinePoints':poly.get('points'),'polylineEndpoint':list(last),'axisY':axis_y,'polylineYRange':[min(p[1] for p in pts),max(p[1] for p in pts)],'zigzagAlternations':alternations,'rectangle':{'x':x,'y':y,'width':w,'height':h,'centerY':center_y,'bottomY':y+h,'stroke':rect.get('stroke'),'strokeWidth':num(rect,'stroke-width')},'endpointToForwardBlockHorizontalGap':gap,'currentlyConnected':attached,'centerMinusSpringAxisY':delta,'centerOffsetAsPercentOfBlockHeight':100*delta/h,'translationNeededForExactCenter':{'x':0,'y':delta},'floorAtBlockBottom':floor,'inheritedTransforms':transforms,'classification':classification,'coordinates':'native SVG user-space; global equivalence only asserted when inheritedTransforms empty'})
    except Exception as exc: errors.append({'file':str(file),'error':str(exc)})
    if sha(file.read_bytes())!=source_hash: hash_changes.append(str(file))

non_svg_candidates=[str(p) for lesson in COURSE.iterdir() if lesson.is_dir() for p in (lesson/'assets').glob('*') if p.is_file() and p.suffix.lower()!='.svg' and re.search(r'spring|弹簧|block|物块',p.name,re.I)]
report={'schemaVersion':1,'createdAtUtc':datetime.now(timezone.utc).isoformat(),'scope':'All 16 College Physics 1 public lesson/assets SVGs; source XML geometry inspection only','courseRoot':str(COURSE),'svgAssetsScanned':len(files),'polylinesScanned':polylines_scanned,'springLikePolylines':candidate_count,'classificationCounts':dict(Counter(r['classification'] for r in records)),'clearDefectFiles':sorted(set(r['file'] for r in records if r['classification']=='clear_vertical_center_misalignment')),'records':records,'nonSvgFilenamesSuggestingSpringOrBlock':non_svg_candidates,'sourceFilesModifiedByAudit':0,'concurrentSourceHashChangesObserved':hash_changes,'remoteCalls':0,'ttsCalls':0,'videoFilesModified':0,'processesModified':0,'errors':errors,'limitations':'Horizontal zigzag polyline candidates are selected by monotonic x and >=5 transverse sign alternations. Exact connected rectangles match stroke color and endpoint face. Non-contact released blocks are not falsely treated as connection defects. Raster pixels are not geometrically interpreted. Minor 2.5 SVG-unit offsets are reported separately, not equated with the clear 42.5-unit defect.'}
with OUTPUT.open('x',encoding='utf-8') as f: json.dump(report,f,ensure_ascii=False,indent=2); f.write('\n')
print(json.dumps({'output':str(OUTPUT),'scanned':len(files),'polylinesScanned':polylines_scanned,'springLikePolylines':candidate_count,'classificationCounts':report['classificationCounts'],'records':records,'errors':errors,'concurrentSourceHashChangesObserved':hash_changes},ensure_ascii=False,indent=2))

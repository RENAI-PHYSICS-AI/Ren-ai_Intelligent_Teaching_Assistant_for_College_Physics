"""Read-only pixel regression of all unchanged slides against current published PPTX renders."""
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent
WORK=ROOT/'tmp/physics_scene_20261012'
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
key=lambda a:(a['course'],a['lessonNo'])
plan=read(WORK/'revision_plan.json')
before={key(a):a for a in read(Path(plan['target'])/'manifest.json')['artifacts']}
new={key(a):a for a in read(WORK/'qa_pptx/render_audit.json')['artifacts']}
old={}
for file in [ROOT/'tmp/physics_pptx_20261003/qa_integrated/render_audit.json',ROOT/'tmp/physics_history_20261012/qa_pptx/render_audit.json']:
    for a in read(file)['artifacts']:
        if key(a) in before and a['pptxSha256']==before[key(a)]['sha256']['pptx']:
            old[key(a)]=a
records=[]
for update in plan['updates']:
    k=key(update)
    if k not in old or k not in new:
        raise ValueError(f'No bound final render for {k}')
    oa,na=old[k],new[k]
    if len(oa['pngs'])!=len(na['pngs']):raise ValueError('Page count changed')
    for op,npng in zip(oa['pngs'],na['pngs']):
        if op['page'] in update['pages']:continue
        p1,p2=Path(op['path']),Path(npng['path'])
        if sha(p1)!=op['sha256'] or sha(p2)!=npng['sha256']:raise ValueError('Changed render image')
        a=np.asarray(Image.open(p1).convert('RGB'),dtype=np.int16)
        b=np.asarray(Image.open(p2).convert('RGB'),dtype=np.int16)
        if a.shape!=b.shape:raise ValueError('Render geometry changed')
        d=np.abs(a-b)
        records.append({'course':k[0],'lessonNo':k[1],'page':op['page'],'baselinePptxSha256':oa['pptxSha256'],'newPptxSha256':na['pptxSha256'],'before':str(p1),'after':str(p2),'beforePngSha256':op['sha256'],'afterPngSha256':npng['sha256'],'maxChannelDifference':int(d.max()),'meanAbsoluteChannelDifference':float(d.mean()),'pixelsOver2':int(np.any(d>2,axis=2).sum()),'passed':bool(d.max()<=2)})
expected=967-sum(len(u['pages']) for u in plan['updates'])
if len(records)!=expected:raise ValueError(f'Coverage {len(records)} != {expected}')
report={'method':'PIL RGB decoding and NumPy per-channel absolute pixel comparison; only declared changed pages excluded','passed':all(r['passed'] for r in records),'summary':{'expectedUnchangedPages':expected,'comparedPages':len(records),'exactPages':sum(r['maxChannelDifference']==0 for r in records),'withinTwoChannelLevels':sum(r['passed'] for r in records),'findings':sum(not r['passed'] for r in records)},'pages':records}
(WORK/'qa_scene_regression.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'passed':report['passed'],**report['summary']},ensure_ascii=False))
if not report['passed']:raise SystemExit(1)

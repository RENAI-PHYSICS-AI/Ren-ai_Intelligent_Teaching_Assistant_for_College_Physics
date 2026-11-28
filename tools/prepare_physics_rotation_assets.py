"""Copy only newly authored assets to private final lesson staging folders."""
import json,shutil
from pathlib import Path
W=Path('tmp/physics_rotation_20261019').resolve()
plan=json.loads((W/'authored_plan.json').read_text(encoding='utf8'))
receipt=json.loads((W/'donor_receipt.json').read_text(encoding='utf8'))
for l in plan['lessons']:
 out=W/'candidates-r4'/l['directory']/'assets';out.mkdir(parents=True,exist_ok=True)
 for p in l['pages']:
  if not p.get('donorKind'):continue
  r=next(x for x in receipt['records'] if x['course']==l['course'] and x['lessonNo']==l['lessonNo'] and x['uid']==p['uid'])
  if r['diagram']:shutil.copy2(r['diagram'],out/f'rotation-{p["donorKind"]}.svg')
  if p['donorKind']=='movie':
   for suffix in ['mp4','png','json']:shutil.copy2(W/'media'/f'rotation-projection.{suffix}',out/f'rotation-projection.{suffix}')
print('Prepared new assets for four private final lesson folders.')

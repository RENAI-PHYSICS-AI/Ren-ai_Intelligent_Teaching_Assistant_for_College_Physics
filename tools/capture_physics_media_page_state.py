import argparse
import hashlib
import json
from pathlib import Path

WORK=Path.cwd()/'tmp/physics_complete_20261018'
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
args=argparse.ArgumentParser()
args.add_argument('phase',choices=['before','compare'])
phase=args.parse_args().phase
data=json.loads((WORK/'completion_inputs.json').read_text(encoding='utf-8'))
rows=[{'key':f'{l["course"]}:{l["lessonNo"]}','file':str(Path(l['stageDirectory'])/'media-page.png'),'sha256':sha(Path(l['stageDirectory'])/'media-page.png')} for l in data['lessons']]
if phase=='before':
    (WORK/'media_pages_before_revision.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
else:
    old={r['key']:r for r in json.loads((WORK/'media_pages_before_revision.json').read_text(encoding='utf-8'))}
    changed=[r for r in rows if old[r['key']]['sha256']!=r['sha256']]
    (WORK/'media_page_visual_changes.json').write_text(json.dumps({'changed':changed},ensure_ascii=False,indent=2),encoding='utf-8')
    print(','.join(r['key'] for r in changed))

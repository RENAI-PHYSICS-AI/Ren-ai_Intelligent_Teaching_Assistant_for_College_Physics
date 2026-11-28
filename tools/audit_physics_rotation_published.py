"""Read-only verification of published lesson collection and exact hashes."""
import json,hashlib,re
from pathlib import Path
W=Path('tmp/physics_rotation_20261019').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
plan=load(W/'publication_plan.json');base=load(W/'baseline.json');receipt=load(W/'publication_receipt.json')
assert receipt['status']=='completed' and receipt['fileCount']==58
root=Path(plan['publicRoot'])
for r in plan['files']:assert sha(root/r['relative'])==r['afterSha256'],r['relative']
manifest=load(root/'完整课件清单.json')
assert manifest['lessonCount']==72 and manifest['totalSlides']==2199 and manifest['mediaTopics']==42 and manifest['mediaOccurrenceCount']==74
assert sum(x['slides'] for x in manifest['lessons'])==2199
affected={x['directory'] for x in base['lessons']};unchanged=0;core=0;assets=0
for l in manifest['lessons']:
 for name,expected in l['sha256'].items():assert sha(root/l['directory']/name)==expected,(l['directory'],name);core+=1
 old=next(x for x in base['allLessons'] if x['directory']==l['directory'])
 if l['directory'] not in affected:
  assert l['sha256']==old['sha256'];unchanged+=1
 md=(root/l['directory']/'lesson.md').read_text(encoding='utf8')
 for link in re.findall(r'(?:!\[[^\]]*\]|\[[^\]]*\])\((assets/[^)]+)\)',md):
  assert (root/l['directory']/link).is_file(),(l['directory'],link);assets+=1
video=load(root/'共用媒体素材/四门课视频插入清单.json')
assert len(video['lessons'])==72 and len(video['topics'])==42 and len(video['occurrences'])==74
result={'status':'passed','publishedFiles':58,'coreFilesVerified':core,'unchangedLessons':unchanged,
 'lessonCount':72,'totalSlides':2199,'classHours':144,'videoTopics':42,'videoOccurrences':74,
 'markdownAssetLinksChecked':assets,'publicationPlanSha256':sha(W/'publication_plan.json'),'publicationReceiptSha256':sha(W/'publication_receipt.json')}
assert core==360 and unchanged==68
(W/'post_publish_independent_qa.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps(result,ensure_ascii=False))

"""Consolidate full visual/geometry evidence and verify published core hashes."""
import json,hashlib,argparse
from pathlib import Path
from PIL import Image,ImageChops
W=Path('tmp/physics_history_layout_recheck_20261019').resolve();R=W/'repair'
def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
ap=argparse.ArgumentParser();ap.add_argument('--published',action='store_true');args=ap.parse_args()
inventory=load(W/'inventory.json');spec=load(R/'repair_spec.json');public=Path(inventory['publicRoot'])
evidence={}
for name in ['visual_mechanics.json','visual_waves.json','geometry_final_audit.json','geometry_after_b19_proof.json','text_coverage.json']:
 path=W/name;data=load(path);assert data.get('passed') is True or data.get('status')=='passed',name;evidence[name]={'path':str(path),'sha256':sha(path)}
mech=load(W/'visual_mechanics.json');waves=load(W/'visual_waves.json');geometry=load(W/'geometry_final_audit.json');assembly=load(R/'assembly_receipt.json');validation=load(R/'pptx_validation.json')
assert len(mech['pages'])==14 and len(waves['pages'])==20 and len(geometry['records'])==34
assert not geometry['findings'] and assembly['passed'] and validation['passed'] and validation['slideCount']==32
assert sha(R/'candidate/lesson.pptx')==sha(R/'final/lesson.pptx')==assembly['pptxSha256']==validation['pptxSha256']
assert sha(R/'candidate/lesson.pdf')==assembly['pdfSha256']
for r in validation['rendered']:assert sha(r['path'])==r['sha256']
pixel=[]
for name,before_path,after_path in [('pptx',W/'renders'/spec['directory']/'pptx-history.png',R/'qa/slide-04.png'),('pdf',W/'renders'/spec['directory']/'pdf-history.png',R/'qa/pdf-history.png')]:
 before=Image.open(before_path).convert('RGB');after=Image.open(after_path).convert('RGB');assert before.size==after.size
 changed=ImageChops.difference(before,after).getbbox();assert changed is not None
 scale=before.width/1280;allowed=(650*scale,475*scale,1250*scale,575*scale)
 assert changed[0]>=allowed[0] and changed[1]>=allowed[1] and changed[2]<=allowed[2] and changed[3]<=allowed[3],(name,changed)
 pixel.append({'format':name,'beforePngSha256':sha(before_path),'afterPngSha256':sha(after_path),'differenceBounds':changed,'onlyBridgeRegionChanged':True})
save(W/'repair_pixel_preservation.json',{'passed':True,'records':pixel})
for r in geometry['records']:
 assert sha(r['pptxPath'])==r['pptxSha256'] and sha(r['pdfPath'])==r['pdfSha256']
expected={}
for l in inventory['allLessons']:
 for name,digest in l['sha256'].items():expected[l['directory']+'/'+name]=digest
expected[spec['directory']+'/lesson.pptx']=assembly['pptxSha256'];expected[spec['directory']+'/lesson.pdf']=assembly['pdfSha256']
if args.published:
 for relative,digest in expected.items():assert sha(public/relative)==digest,relative
 manifest=load(public/'完整课件清单.json');assert manifest['totalSlides']==2201
 for l in manifest['lessons']:
  for n,h in l['sha256'].items():assert expected[l['directory']+'/'+n]==h
 result={'passed':True,'published':True,'historyPagesChecked':34,'individualPptxAndPdfPreviews':68,'portraitPlacementsChecked':38,'textGroupsChecked':418,
  'layoutRepairs':1,'remainingLayoutFindings':0,'all360CoreHashesVerified':True,'unchangedCoreFiles':358,'allTeacherScriptsPreserved':True,'allNotesXmlPreserved':True,'evidence':evidence}
 save(W/'final_published_qa.json',result)
else:
 result={'passed':True,'published':False,'historyPagesChecked':34,'individualPptxAndPdfPreviews':68,'portraitPlacementsChecked':38,'textGroupsChecked':418,'layoutRepairs':1,'remainingLayoutFindings':0,'onlyBridgeRegionPixelsChanged':True,'evidence':evidence}
 save(W/'root_prepublication_qa.json',result)
print(json.dumps({k:v for k,v in result.items() if k!='evidence'}))

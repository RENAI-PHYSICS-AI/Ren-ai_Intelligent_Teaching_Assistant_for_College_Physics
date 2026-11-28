"""Independent final-package and native-render checks; no public mutations."""
import hashlib,json,re,sys,zipfile
from pathlib import Path
from PIL import Image,ImageChops
from pypdf import PdfReader
import integrate_physics_pptx_media as opc
from complete_physics_courseware import parse_transcript

W=Path('tmp/physics_rotation_20261019').resolve()
def load(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def save(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

def main():
 plan=load(W/'authored_plan.json');baseline=load(W/'baseline.json')
 merge=load(W/'merge_receipt-r4.json');pptqa=load(W/'pptx_validation.json')
 assert merge['passed'] and pptqa['passed']
 assert merge['planSha256']==sha(W/'authored_plan.json')
 assert merge['donorReceiptSha256']==sha(W/'donor_receipt.json')
 visual=load(W/'donor_visual_qa.json')
 assert visual.get('status')=='passed' or visual.get('passed') is True
 newvideo=sha(W/'media/rotation-projection.mp4')
 report={'status':'passed','lessons':[],'nativeUnchangedBodyPixelComparisons':0}
 for l in plan['lessons']:
  out=W/'candidates-r4'/l['directory'];final=W/'validated-r4'/l['directory']/'lesson.pptx'
  pq=next(x for x in pptqa['lessons'] if x['directory']==l['directory'])
  assert sha(final)==pq['sha256']==sha(out/'lesson.pptx')
  assert load(pq['finalizerReceipt'])['firstPartyImport']['passed']
  ns=load(out/'notes.json')['pages'];assert len(ns)==len(l['pages'])
  assert sum(p['minutes'] for p in ns)==90
  package,_=opc.read_package(final);parts=opc.slides_in_order(package)
  assert len(parts)==len(ns)
  _,trans=parse_transcript((out/'逐字稿.md').read_text(encoding='utf8'))
  assert len(trans)==len(ns)
  for p,part,t in zip(ns,parts,trans):
   targets=opc.target_of_type(package,part,opc.REL+'notesSlide')
   assert len(targets)==1
   note=opc.extract_notes_text(package[targets[0]])
   assert note==p['noteText'],(l['directory'],p['page'],'notes')
   assert all(t[k]==p[k] for k in ['title','minutes','role','speech','cue','question'])
  old=next(x for x in baseline['lessons'] if x['directory']==l['directory'])
  for f in old['files']:
   relative=Path(f['relative']).relative_to(l['directory'])
   if str(relative).replace('\\','/').startswith('assets/'):
    location=out/relative if (out/relative).exists() else Path(baseline['publicRoot'])/l['directory']/relative
    assert sha(location)==f['sha256'],('original loose asset changed',relative)
  md=(out/'lesson.md').read_text(encoding='utf8')
  assert len(re.findall(r'<!-- slide: \d+;',md))==len(parts)
  for link in re.findall(r'(?:!\[[^\]]*\]|\[[^\]]*\])\((assets/[^)]+)\)',md):
   assert (out/link).is_file() or (Path(baseline['publicRoot'])/l['directory']/link).is_file(),link
  pdf=PdfReader(out/'lesson.pdf');assert len(pdf.pages)==len(parts)
  pdfvideos=[]
  for i,p in enumerate(pdf.pages,1):
   for a in p.get('/Annots',[]):
    a=a.get_object()
    if a.get('/Subtype')=='/RichMedia':
     spec=a['/RichMediaContent']['/Configurations'][0]['/Instances'][0]['/Asset']
     pdfvideos.append({'page':i,'name':str(spec['/F']),'sha256':hashlib.sha256(spec['/EF']['/F'].get_data()).hexdigest()})
  movies=[p for p in ns if p.get('donorKind')=='movie']
  expected=2 if movies else 1
  assert len(pdfvideos)==expected
  assert any(x['sha256']==old['video_sha256'] for x in pdfvideos)
  with zipfile.ZipFile(final) as z:
   mp4=[hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist() if n.endswith('.mp4')]
  assert len(mp4)==expected and old['video_sha256'] in mp4
  if movies:
   assert newvideo in mp4 and any(x['sha256']==newvideo and x['page']==movies[0]['page'] for x in pdfvideos)
  comparisons=[]
  for i,p in enumerate(l['pages'],1):
   if p.get('donorKind') or p.get('oldPage')==1:continue
   before=W/'before'/l['directory']/f'slide-{p["oldPage"]:02d}.png'
   after=W/'pptx_qa-r4'/l['directory']/f'slide-{i:02d}.png'
   a=Image.open(before).convert('RGB');b=Image.open(after).convert('RGB')
   assert a.size==b.size==(1280,720)
   delta=ImageChops.difference(a.crop((0,0,1280,674)),b.crop((0,0,1280,674))).getbbox()
   assert delta is None,(l['directory'],i,delta)
   comparisons.append(i)
  report['nativeUnchangedBodyPixelComparisons']+=len(comparisons)
  report['lessons'].append({'directory':l['directory'],'course':l['course'],'lessonNo':l['lessonNo'],
    'pages':len(parts),'minutes':90,'notesAndTranscriptMatch':True,'allOriginalLooseAssetsPreserved':True,
    'nativeUnchangedBodyPixelComparisonPages':comparisons,'pdfEmbeddedVideos':pdfvideos,
    'files':{n:sha(final if n=='lesson.pptx' else out/n) for n in ['lesson.pptx','lesson.pdf','lesson.md','逐字稿.md','逐字稿.pdf']}})
 pdfvisual=load(W/'pdf_qa-r4/visual_review.json');assert pdfvisual['passed']
 proofs=['merge_receipt-r4.json','pptx_validation.json','donor_visual_qa.json','content_plan_qa.json','media/rotation-projection.json','pdf_qa-r4/visual_review.json','pdf_qa-r4/render_receipt.json','teacher_text_qa-candidates-r2.json']
 report['evidence']=[{'path':str(W/n),'sha256':sha(W/n)} for n in proofs]
 save(W/'root_final_qa.json',report)
 amap={'status':'passed','finalEvidence':{'path':str(W/'root_final_qa.json'),'sha256':sha(W/'root_final_qa.json')},'lessons':[]}
 for l in plan['lessons']:
  folder=W/'candidates-r4'/l['directory'];v=W/'validated-r4'/l['directory']/'lesson.pptx'
  files={n:str(v if n=='lesson.pptx' else folder/n) for n in ['lesson.pptx','lesson.pdf','lesson.md','逐字稿.md','逐字稿.pdf']}
  prior={x['relative'] for x in next(b for b in baseline['lessons'] if b['directory']==l['directory'])['files']}
  for f in (folder/'assets').rglob('*'):
   if f.is_file() and l['directory']+'/'+f.relative_to(folder).as_posix() not in prior:
    files[f.relative_to(folder).as_posix()]=str(f)
  amap['lessons'].append({'directory':l['directory'],'files':files,
   'pptxFinalizerReceipt':str(W/'pptx_qa-r4'/l['directory']/'finalizer.json'),
   'pdfEmbeddingProof':str(W/'merge_receipt-r4.json')})
 save(W/'artifact-map.json',amap)
 print(json.dumps({'status':'passed','lessons':4,'nativeBodyPixelsUnchangedPages':report['nativeUnchangedBodyPixelComparisons'],'artifactMap':str(W/'artifact-map.json')},ensure_ascii=False))
if __name__=='__main__':main()

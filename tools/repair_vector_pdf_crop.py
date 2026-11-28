"""One-page private restoration of B10L10's pre-existing SVG crop.

The original Chromium PDF omitted completely clipped SVG labels, so changing a
matrix alone cannot restore them. Remove only the six proven diagram q/Q groups
and re-embed the exact complete normalized SVG from the unchanged current PPTX,
at that picture's original contain frame. No curve is drawn, fitted or edited.
"""
from __future__ import annotations
import argparse,copy,hashlib,json,subprocess,sys,zipfile
from collections import Counter
from pathlib import Path
from lxml import etree as E
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ContentStream,DecodedStreamObject,NameObject,DictionaryObject
import patch_vector_pdf_fragments as prooflib
from integrate_physics_pptx_media import slides_in_order,rels_name,resolve_target,NS

ROOT=Path(__file__).resolve().parent.parent;WORK=ROOT/'tmp/physics_vector_notation_20261021'
DIRECTORY='大学物理A和B/大学物理B/10_光的衍射与单缝'
NODE=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
POPPLER=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
SVG='http://www.w3.org/2000/svg'
def sha(b):return hashlib.sha256(b).hexdigest()
def file_sha(p):return sha(Path(p).read_bytes())
def save(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def parse(b):return E.fromstring(b,E.XMLParser(resolve_entities=False,no_network=True,remove_blank_text=False))
def picture_overlay_proof(donor,source_page,frame):
 try:return prooflib.check_overlay(donor.pages[0],source_page,donor)
 except ValueError as error:
  # The generic checker intentionally compares raw `re` dimensions.  A source
  # SVG's 1600x1100 background is large in source units but only a small picture
  # after its CTM.  Do not ignore this: prove every painted rectangle in actual
  # PDF page coordinates remains inside the exact original picture frame.
  if str(error)!='Donor appears to paint an opaque full-page background':raise
  page=donor.pages[0];ops=ContentStream(page.get_contents(),donor).operations;matrix=(1.,0.,0.,1.,0.,0.);stack=[];rectangles=[]
  def multiply(m,n):
   a,b,c,d,e,f=m;aa,bb,cc,dd,ee,ff=n
   return (a*aa+c*bb,b*aa+d*bb,a*cc+c*dd,b*cc+d*dd,a*ee+c*ff+e,b*ee+d*ff+f)
  allowed=[frame[0]*.75,540-(frame[1]+frame[3])*.75,(frame[0]+frame[2])*.75,540-frame[1]*.75]
  for i,(args,op) in enumerate(ops):
   if op==b'q':stack.append(matrix)
   elif op==b'Q':matrix=stack.pop()
   elif op==b'cm':matrix=multiply(matrix,tuple(map(float,args)))
   elif op==b're' and any(next_op in (b'f',b'f*',b'B',b'B*',b'b',b'b*') for _,next_op in ops[i+1:i+5]):
    x,y,w,h=map(float,args);a,b,c,d,e,f=matrix;corners=[(a*xx+c*yy+e,b*xx+d*yy+f) for xx,yy in [(x,y),(x+w,y),(x,y+h),(x+w,y+h)]];bounds=[min(p[0] for p in corners),min(p[1] for p in corners),max(p[0] for p in corners),max(p[1] for p in corners)]
    if bounds[0]<allowed[0]-.02 or bounds[1]<allowed[1]-.02 or bounds[2]>allowed[2]+.02 or bounds[3]>allowed[3]+.02:raise ValueError('Overlay painted rectangle exceeds original picture frame')
    rectangles.append({'operator':i,'boundsPt':bounds})
  if stack or not rectangles:raise ValueError('Could not prove bounded original SVG picture background')
  return {'vectorOnly':True,'noAnnotations':True,'samePageBoxes':True,'fullPageBackgroundPainted':False,'check':'CTM-aware painted rectangle bounds after generic vector/annotation/box checks','pictureBoundsPt':allowed,'paintedRectangles':rectangles}

JS=r'''
import fs from 'node:fs/promises';import{createRequire}from'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__crop__.cjs');const{chromium}=require('playwright');const j=JSON.parse(await fs.readFile(process.argv[1],'utf8'));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
try{const p=await browser.newPage({viewport:{width:1280,height:720}}),svg=await fs.readFile(j.svg,'utf8');await p.setContent(`<html><head><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}html,body{margin:0;padding:0;width:1280px;height:720px;background:transparent}svg{display:block}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${svg}</body></html>`);await p.evaluate(()=>document.fonts.ready);await p.pdf({path:j.pdf,width:'1280px',height:'720px',preferCSSPageSize:true,printBackground:true,margin:{top:0,right:0,bottom:0,left:0},tagged:false});}finally{await browser.close();}
'''

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--work',type=Path,default=WORK);ap.add_argument('--authoring-authorized',action='store_true');args=ap.parse_args()
 if not args.authoring_authorized:raise ValueError('Current root marker/authorization required')
 work=args.work.resolve();source=work/'candidates'/DIRECTORY/'lesson.pdf';pptx=work/'candidates'/DIRECTORY/'lesson.pptx'
 if not pptx.exists():pptx=work/'baseline'/DIRECTORY/'lesson.pptx'
 hashes={'sourcePdf':file_sha(source),'pptx':file_sha(pptx)}
 folder=work/'crop_candidates'/DIRECTORY;folder.mkdir(parents=True,exist_ok=True);target=folder/'lesson.pdf'
 if target.exists():raise ValueError('Do not overwrite an existing crop candidate; use a fresh private output')
 with zipfile.ZipFile(pptx) as z:
  package={n:z.read(n) for n in z.namelist() if not n.startswith('ppt/media/')};part=slides_in_order(package)[24];root=parse(package[part]);rels={r.get('Id'):resolve_target(part,r.get('Target')) for r in parse(package[rels_name(part)]) if r.get('TargetMode')!='External'};matches=[]
  for pic in root.findall('.//p:pic',NS):
   for rid in pic.xpath('.//@r:embed',namespaces=NS):
    path=rels.get(rid,'')
    if path.endswith('.svg') and '红光中央明纹比蓝光宽' in z.read(path).decode('utf8'):
     tr=pic.find('p:spPr/a:xfrm',NS);off=tr.find('a:off',NS);ext=tr.find('a:ext',NS);frame=[int(off.get('x'))/9525,int(off.get('y'))/9525,int(ext.get('cx'))/9525,int(ext.get('cy'))/9525];matches.append((path,z.read(path),frame,pic))
 if len(matches)!=1:raise ValueError('Full original diagram binding is ambiguous')
 svgpart,embedded,frame,pic=matches[0];original_svg=parse(embedded);view=list(map(float,original_svg.get('viewBox').split()))
 if view!=[0.,0.,1600.,1100.] or abs(frame[2]/frame[3]-1600/1100)>1e-6:raise ValueError('Original SVG contain frame is not exact aspect ratio')
 if original_svg.findall('.//{'+SVG+'}image') or original_svg.findall('.//{'+SVG+'}use'):raise ValueError('Original embedded SVG must already be standalone vector paths')
 strings='\n'.join([*original_svg.itertext(),*[v for n in original_svg.iter() for v in n.attrib.values()]])
 if '同一缝宽与屏距' not in strings or '650' not in strings or '位置' not in strings:raise ValueError('Original complete SVG labels not found')
 embedded_path=folder/'original-picture.svg';embedded_path.write_bytes(embedded)
 outer=E.Element('{'+SVG+'}svg',nsmap={None:SVG},width='1280',height='720',viewBox='0 0 1280 720')
 placed=copy.deepcopy(original_svg)
 for key,value in zip(['x','y','width','height'],frame):placed.set(key,str(value))
 placed.set('preserveAspectRatio','xMidYMid meet');outer.append(placed)
 # Only root viewport placement changes; all original descendants remain exact.
 if [E.tostring(n,method='c14n') for n in original_svg]!=[E.tostring(n,method='c14n') for n in placed]:raise ValueError('An original SVG descendant changed')
 overlay_svg=folder/'complete-picture-overlay.svg';overlay_pdf=folder/'complete-picture-overlay.pdf';overlay_svg.write_bytes(E.tostring(outer,encoding='UTF-8',xml_declaration=True));job=folder/'overlay-job.json';save(job,{'svg':str(overlay_svg),'pdf':str(overlay_pdf)})
 reader=PdfReader(source);page=reader.pages[24];cs=ContentStream(page.get_contents(),reader);ops=cs.operations
 expected=[(283,371),(372,403),(404,2005),(2006,2185),(2186,2203),(2204,2380)]
 stack=[];actual=[]
 for i,(operands,operator) in enumerate(ops):
  if operator==b'q':stack.append(i)
  elif operator==b'Q':
   if not stack:raise ValueError('Unbalanced original graphics state')
   start=stack.pop()
   if 283<=start<=2380 and len(stack)==2:actual.append((start,i))
 if stack or actual!=expected:raise ValueError('The six locked diagram q/Q groups changed; do not guess')
 main_clip=[343.75,1137.5,1424.99988,853.125]
 for idx in [284,405,2187]:
  operands,operator=ops[idx]
  if operator!=b're' or any(abs(float(a)-b)>1e-5 for a,b in zip(operands,main_clip)):raise ValueError('Locked SVG clip rectangle differs')
 if ops[292][1]!=b're' or list(map(float,ops[292][0]))!=[0.,0.,1600.,1100.]:raise ValueError('Locked source SVG canvas differs')
 before_glyphs,before_text=prooflib.glyph_model(cs,prooflib.page_model(page,reader)[1])
 removed_glyphs=[g for g in before_glyphs if 283<=g['op']<=2380];removed_text=''.join(g['char'] for g in removed_glyphs)
 if not removed_text.startswith('红光中央明纹比蓝光宽') or '参考答案' in removed_text or '同一缝宽与屏距' in removed_text:raise ValueError('Removal span is not exclusively the known clipped diagram')
 remainder=ops[:283]+ops[2381:];cs.operations=remainder
 _,retained=prooflib.glyph_model(cs,prooflib.page_model(page,reader)[1])
 wanted=''.join(g['char'] for g in before_glyphs if not 283<=g['op']<=2380)
 if retained!=wanted:raise ValueError('Non-diagram native text changed')
 subprocess.run([str(NODE),'--input-type=module','-e',JS,str(job)],cwd=ROOT,check=True,capture_output=True,text=True,encoding='utf8')
 donor=PdfReader(overlay_pdf);overlay_proof=picture_overlay_proof(donor,page,frame)
 before_streams=[prooflib.page_streams(p) for p in reader.pages];before_resources=prooflib.resource_streams(reader);before_annots=prooflib.annotation_proof(reader)
 writer=PdfWriter();writer.clone_document_from_reader(reader);target_page=writer.pages[24];stream=DecodedStreamObject();stream.set_data(cs.get_data());target_page[NameObject('/Contents')]=writer._add_object(stream);prooflib.isolated_resources(target_page);target_page.merge_page(donor.pages[0],over=True,expand=False)
 with target.open('wb') as fh:writer.write(fh)
 result=PdfReader(target)
 if len(result.pages)!=len(reader.pages):raise ValueError('Lecture PDF page count changed')
 unchanged=[]
 for i,p in enumerate(result.pages):
  if i!=24:
   if prooflib.page_streams(p)!=before_streams[i]:raise ValueError('Non-target page stream changed')
   if prooflib.fingerprint(p.get('/Resources',DictionaryObject()))!=prooflib.fingerprint(reader.pages[i].get('/Resources',DictionaryObject())):raise ValueError('Non-target page resource dictionary changed')
   unchanged.append(i+1)
 if prooflib.annotation_proof(result)!=before_annots:raise ValueError('Annotations/video geometry or activation changed')
 old_resources=prooflib.stream_counter(before_resources);new_resources=prooflib.stream_counter(prooflib.resource_streams(result))
 if any(new_resources[k]<v for k,v in old_resources.items()):raise ValueError('An original font/media/resource stream was lost or changed')
 if file_sha(source)!=hashes['sourcePdf'] or file_sha(pptx)!=hashes['pptx']:raise ValueError('Upstream candidate changed during crop repair')
 png=folder/'page-25.png';subprocess.run([str(POPPLER),'-f','25','-l','25','-singlefile','-scale-to','1600','-png',str(target),str(png.with_suffix(''))],cwd=ROOT,check=True,capture_output=True)
 proof={'status':'prepared','directory':DIRECTORY,'course':'大学物理B','lessonNo':10,'page':25,'sourcePdf':str(source),'sourcePdfSha256':hashes['sourcePdf'],'candidatePdf':str(target),'candidatePdfSha256':file_sha(target),'sourcePptx':str(pptx),'sourcePptxSha256':hashes['pptx'],'originalEmbeddedSvgPart':svgpart,'originalEmbeddedSvgSha256':sha(embedded),'originalEmbeddedSvg':str(embedded_path),'pictureFramePx':frame,'pictureFramePt':[v*.75 for v in frame],'sourceViewBox':view,'removedGraphicQGroups':[list(r) for r in expected],'removedOperatorCount':2380-283+1,'oldGraphicNativeText':removed_text,'oldNativeTextAfterDeletionSha256':sha(wanted.encode('utf8')),'nonGraphicNativeTextExactlyRetained':True,'sourceSvgDescendantsAllCanonicalByteExact':True,'curveRefittingOrRedrawing':False,'method':'remove-six-exact-clipped-SVG-qQ-groups-and-reembed-exact-original-PPT-SVG-at-original-contain-frame','whyMatrixOnlyInsufficient':'Original Chromium clipping omitted the entire bottom annotation and fourth math group; existing operators cannot restore missing content.','unchangedPageStreamsAndResources':unchanged,'annotationsAndAllMediaUnchanged':True,'originalResourceStreamsRetained':sum(old_resources.values()),'overlayPdf':str(overlay_pdf),'overlayPdfSha256':file_sha(overlay_pdf),'overlayProof':overlay_proof,'render':str(png),'renderSha256':file_sha(png),'visualInspectionRequired':True,'publicFilesWritten':0,'existingCandidatesModified':False,'svgCandidatesModified':False}
 save(work/'crop_repair_proof.json',proof)
 print(json.dumps({'status':'prepared','candidatePdf':str(target),'proof':str(work/'crop_repair_proof.json'),'render':str(png)},ensure_ascii=False))

if __name__=='__main__':main()

"""Private seven-diagram label-only repair; no public/candidate publication.

Uses current candidates core files when present, otherwise the fresh baseline.
Only embedded SVG/PNG picture parts change in PPTX.  PDF native text is removed
by exact glyph matching and replaced by a transparent same-position label donor.
All apparatus geometry, slide XML, notes, media and teacher files are preserved.
Root has already run the current authoring markers; explicit authorization is
still required here.  Outputs exclusively under W/svg_candidates and svg_work.
"""
from __future__ import annotations
import argparse, copy, hashlib, json, re, shutil, subprocess, sys, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from lxml import etree as E
from pypdf import PdfReader
import patch_vector_pdf_fragments as agentpatch
from integrate_physics_pptx_media import slides_in_order, rels_name, resolve_target, NS

REPO=Path(__file__).resolve().parent.parent
W=REPO/'tmp/physics_vector_notation_20261021'
PUBLIC=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
PY=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe')
NODE=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
SVG='http://www.w3.org/2000/svg';A=NS['a'];R=NS['r']
CORE=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']
def sha(data):return hashlib.sha256(data).hexdigest()
def file_sha(p):return sha(Path(p).read_bytes())
def load(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def save(p,x):p=Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def run(args):
 args=[str(x) for x in args]
 if Path(args[0])==PY:args=args[:1]+['-X','utf8','-B']+args[1:]
 return subprocess.run(args,cwd=REPO,check=True,capture_output=True,text=True,encoding='utf8')
def parse(data):return E.fromstring(data,E.XMLParser(resolve_entities=False,no_network=True,remove_blank_text=False))
def texts(root):return root.findall('.//{'+SVG+'}text')
def text(node):return ''.join(node.itertext())
def box(root):return list(map(float,root.get('viewBox').replace(',',' ').split()))
def geom(root):
 r=copy.deepcopy(root)
 for node in list(r.iter()):
  if E.QName(node).localname in ('text','title','desc','metadata') and node is not r:node.getparent().remove(node)
 return sha(E.tostring(r,method='c14n'))
def inherit(node,name,default=None):
 for candidate in [node,*node.iterancestors()]:
  if candidate.get(name) is not None:return candidate.get(name)
 return default
def explicit_label(node):
 out=copy.deepcopy(node)
 for attr,default in [('font-size','40'),('font-family','Microsoft YaHei'),('font-weight','400'),('fill','#f7fbff'),('text-anchor','start')]:out.set(attr,inherit(node,attr,default))
 for ancestor in node.iterancestors():
  if ancestor.get('transform'):raise ValueError('Label ancestor transform requires explicit support')
 return out
def picture_frame(pic):
 tr=pic.find('p:spPr/a:xfrm',NS)
 if tr is None or tr.get('rot') not in (None,'0'):raise ValueError('Rotated/missing diagram frame')
 off=tr.find('a:off',NS);ext=tr.find('a:ext',NS)
 return [int(off.get('x'))/9525,int(off.get('y'))/9525,int(ext.get('cx'))/9525,int(ext.get('cy'))/9525]
def svg_source_compatible(raw,embedded,old_labels):
 try:
  other=parse(embedded)
  if box(raw)!=box(other):return False
  available=Counter(p.get('d','') for p in other.findall('.//{'+SVG+'}path'))
  needed=Counter(p.get('d','') for p in raw.findall('.//{'+SVG+'}path'))
  if any(available[k]<v for k,v in needed.items()):return False
  source='\n'.join([*other.itertext(),*[v for n in other.iter() for v in n.attrib.values()]])
  return all(label in source for label in old_labels)
 except (ValueError,E.XMLSyntaxError):return False

NODE_RENDER=r'''
import fs from 'node:fs/promises';import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__svglabel__.cjs');
const {chromium}=require('playwright'),jobs=JSON.parse(await fs.readFile(process.argv[1],'utf8'));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
try{const p=await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:1});
for(const j of jobs){const svg=await fs.readFile(j.officeSvg,'utf8');await p.setViewportSize({width:j.width,height:j.height});
await p.setContent(`<html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:${j.width}px;height:${j.height}px}</style></head><body>${svg}</body></html>`);await p.evaluate(()=>document.fonts.ready);await p.locator('svg').screenshot({path:j.png,omitBackground:true});
const labels=await fs.readFile(j.labelSvg,'utf8');await p.setViewportSize({width:1280,height:720});
await p.setContent(`<html><head><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}html,body{margin:0;padding:0;width:1280px;height:720px;background:transparent}svg{display:block}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>${labels}</body></html>`);await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:j.overlayPdf,width:'1280px',height:'720px',preferCSSPageSize:true,printBackground:true,margin:{top:0,right:0,bottom:0,left:0},tagged:false});
console.log(JSON.stringify({phase:'svg_label_render',key:j.key,png:j.png,overlayPdf:j.overlayPdf}));
}}
finally{await browser.close();}
'''

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--work',type=Path,default=W);parser.add_argument('--authoring-authorized',action='store_true')
 args=parser.parse_args();work=args.work.resolve()
 if not args.authoring_authorized:raise ValueError('Explicit current-root authoring authorization required')
 if work==PUBLIC.resolve() or PUBLIC.resolve() in work.parents:raise ValueError('Private work only')
 inventory=load(work/'inventory.json');lookup={(r['course'],r['lessonNo']):r for r in inventory['lessons']}
 audit=load(work/'svg_audit_c2_b.json');specs=[]
 grouped=defaultdict(list)
 for finding in audit['findings']:grouped[(finding['course'],finding['lessonNo'],finding['page'],finding['asset'])].append(finding)
 for (course,num,page,asset),findings in grouped.items():
  specs.append({'course':course,'lessonNo':num,'page':page,'asset':asset,'replacements':{r['old']:r['safeAlternative'] for r in findings},'expectedAssetSha256':findings[0]['assetSha256']})
 specs.append({'course':'大学物理A','lessonNo':15,'page':11,'asset':'assets/page-11.svg','replacements':{'v∥':'平行分量','v⊥':'垂直分量','h = v∥T':'h = 平行速度 × T'},'allLabels':True})
 if len(specs)!=7:raise ValueError('Expected seven SVG/page targets')
 build=work/'svg_work';output=work/'svg_candidates';build.mkdir(parents=True,exist_ok=True);output.mkdir(parents=True,exist_ok=True)
 proof={'status':'preparing','publicFilesWritten':0,'scope':'seven diagram labels; apparatus geometry unchanged','records':[],'lessons':[]};states={};render_jobs=[]
 for spec in specs:
  row=lookup[spec['course'],spec['lessonNo']];directory=row['directory'];key=f"{spec['course']}_{spec['lessonNo']}_p{spec['page']:02d}";stem=build/sha(key.encode())[:16]
  if directory not in states:
   sources={name:(work/'candidates'/directory/name if (work/'candidates'/directory/name).exists() else work/'baseline'/directory/name) for name in CORE}
   hashes={name:file_sha(p) for name,p in sources.items()}
   with zipfile.ZipFile(sources['lesson.pptx']) as z:package={n:z.read(n) for n in z.namelist()};infos=z.infolist();comment=z.comment
   ordered=slides_in_order(package)
   states[directory]={'row':row,'sources':sources,'hashes':hashes,'package':package,'infos':infos,'comment':comment,'ordered':ordered,'replacements':{},'records':[]}
  state=states[directory];raw_path=PUBLIC/directory/spec['asset'];raw_bytes=raw_path.read_bytes()
  if spec.get('expectedAssetSha256') and sha(raw_bytes)!=spec['expectedAssetSha256']:raise ValueError('Reviewed SVG source SHA changed')
  raw=parse(raw_bytes);modified=copy.deepcopy(raw);old_geometry=geom(raw);changed=[]
  for old,new in spec['replacements'].items():
   matches=[n for n in texts(modified) if (text(n)==old if spec.get('allLabels') else old in text(n))]
   if len(matches)!=1:raise ValueError(f'Expected one exact SVG label: {key}:{old}:{len(matches)}')
   n=matches[0];before=text(n);original_full=[text(q) for q in texts(raw) if (text(q)==old if spec.get('allLabels') else old in text(q))]
   if len(original_full)!=1:raise ValueError('Original full label binding is ambiguous')
   leaves=[x for x in n.iter() if x.text and old in x.text]
   if len(leaves)!=1:raise ValueError('Replacement crosses mixed SVG text runs')
   leaves[0].text=leaves[0].text.replace(old,new)
   changed.append({'old':old,'new':new,'oldFullText':original_full[0],'newFullText':text(n)})
  if geom(modified)!=old_geometry:raise ValueError('Apparatus geometry changed')
  part=state['ordered'][spec['page']-1];slide=parse(state['package'][part]);rels={r.get('Id'):resolve_target(part,r.get('Target')) for r in parse(state['package'][rels_name(part)]) if r.get('TargetMode')!='External'}
  candidates=[]
  for pic in slide.findall('.//p:pic',NS):
   for rid in pic.xpath('.//@r:embed',namespaces=NS):
    target=rels.get(rid,'')
    if target.endswith('.svg') and svg_source_compatible(raw,state['package'][target],[c['oldFullText'] for c in changed]):candidates.append((pic,target))
  if len(candidates)!=1:raise ValueError(f'Could not uniquely bind original SVG picture: {key}:{len(candidates)}')
  pic,svgpart=candidates[0];frame=picture_frame(pic);primary=pic.find('p:blipFill/a:blip',NS);pngpart=rels[primary.get('{'+R+'}embed')]
  if not pngpart.endswith('.png'):raise ValueError('Expected an existing PNG fallback part')
  crop=pic.find('p:blipFill/a:srcRect',NS)
  if crop is not None and any(float(v) for v in crop.attrib.values()):raise ValueError('Nonzero source crop requires explicit transform')
  vb=box(raw)
  if vb[:2]!=[0,0] or abs(frame[2]/frame[3]-vb[2]/vb[3])>1e-5:raise ValueError('Original figure frame distorts source viewBox')
  modified_raw=stem.with_suffix('.source.svg');prepared=stem.with_suffix('.prepared.svg');office=stem.with_suffix('.office.svg');png=stem.with_suffix('.png');label_svg=stem.with_suffix('.labels.svg');overlay=stem.with_suffix('.overlay.pdf')
  modified_raw.write_bytes(E.tostring(modified,encoding='UTF-8',xml_declaration=True))
  run([PY,REPO/'tools/prepare_physics_ab_svg.py',modified_raw,prepared]);run([PY,REPO/'tools/normalize_physics_pptx_xml.py','svg',prepared,office])
  old_nodes=texts(raw);new_nodes=texts(modified)
  chosen=list(range(len(old_nodes))) if spec.get('allLabels') else [i for i,n in enumerate(old_nodes) if any(c['oldFullText']==text(n) for c in changed)]
  # A15's complete diagram-text run is unique even though its individual v∥
  # and v⊥ tokens also occur in surrounding native slide text.
  remove=''.join(text(old_nodes[i]) for i in chosen)
  source_pdf=state['sources']['lesson.pdf'];reader=PdfReader(source_pdf);cs,fonts,glyphs,whole=agentpatch.page_model(reader.pages[spec['page']-1],reader)
  request={'shapeId':'diagram-'+svgpart,'text':remove,'glyphText':remove.replace('\r','').replace('\n','')}
  _,exact=agentpatch.exact_targets(glyphs,whole,[request])
  lx,ly,lw,lh=frame;labels=E.Element('{'+SVG+'}svg',nsmap={None:SVG},width='1280',height='720',viewBox='0 0 1280 720')
  nested=E.SubElement(labels,'{'+SVG+'}svg',x=str(lx),y=str(ly),width=str(lw),height=str(lh),viewBox=' '.join(map(str,vb)),preserveAspectRatio='none')
  for i in chosen:nested.append(explicit_label(new_nodes[i]))
  label_svg.write_bytes(E.tostring(labels,encoding='UTF-8',xml_declaration=True))
  rec={**spec,'key':key,'directory':directory,'sourceAsset':str(raw_path),'sourceAssetSha256':sha(raw_bytes),'modifiedSourceSvg':str(modified_raw),'officeSvg':str(office),'png':str(png),'labelSvg':str(label_svg),'overlayPdf':str(overlay),'part':part,'svgPart':svgpart,'pngPart':pngpart,'pictureFramePx':frame,'viewBox':vb,'changes':changed,'originalNonTextGeometrySha256':old_geometry,'geometryUnchanged':True,'removedLabelRun':remove,'redrawnLabels':[{'old':text(old_nodes[i]),'new':text(new_nodes[i]),'positionAttributes':dict(explicit_label(new_nodes[i]).attrib)} for i in chosen],'exactRemoval':exact,'removeTexts':[request]}
  proof['records'].append(rec);state['records'].append(rec)
  render_jobs.append({'key':key,'officeSvg':str(office),'png':str(png),'labelSvg':str(label_svg),'overlayPdf':str(overlay),'width':int(vb[2]),'height':int(vb[3])})
  print(json.dumps({'phase':'svg_prepared_exact','key':key,'labels':len(chosen),'svgPart':svgpart},ensure_ascii=False),flush=True)
 save(build/'render_jobs.json',render_jobs)
 rendered=run([NODE,'--input-type=module','-e',NODE_RENDER,build/'render_jobs.json']);print(rendered.stdout,flush=True)
 for directory,state in states.items():
  for rec in state['records']:
   for part,filename in [(rec['svgPart'],rec['officeSvg']),(rec['pngPart'],rec['png'])]:
    data=Path(filename).read_bytes()
    if part in state['replacements'] and state['replacements'][part]!=data:raise ValueError('Conflicting shared picture asset update')
    state['replacements'][part]=data
  allowed_pages={r['page'] for r in state['records']}
  # A fallback or SVG shared with unrelated pictures cannot be replaced in
  # place without changing slide XML, so fail instead of altering those pages.
  for number,part in enumerate(state['ordered'],1):
   root=parse(state['package'][part]);rels={r.get('Id'):resolve_target(part,r.get('Target')) for r in parse(state['package'][rels_name(part)]) if r.get('TargetMode')!='External'}
   used={rels[r] for r in root.xpath('.//@r:embed',namespaces=NS) if r in rels}
   if used.intersection(state['replacements']) and number not in allowed_pages:raise ValueError(f'Changed SVG/PNG is shared with untargeted page {directory}:{number}')
  folder=output/directory;folder.mkdir(parents=True,exist_ok=True)
  for name,source in state['sources'].items():shutil.copy2(source,folder/name)
  target=folder/'lesson.pptx'
  with zipfile.ZipFile(target,'w') as z:
   z.comment=state['comment']
   for info in state['infos']:z.writestr(info,state['replacements'].get(info.filename,state['package'][info.filename]))
  with zipfile.ZipFile(target) as z:
   if z.testzip():raise ValueError('Candidate PPTX corrupt')
   changed=[n for n in z.namelist() if z.read(n)!=state['package'][n]]
   if set(changed)!=set(state['replacements']):raise ValueError('Unexpected PPTX part mutation')
   if any(n.endswith('.xml') or n.endswith('.rels') for n in changed):raise ValueError('Slide/notes/relationship XML mutated')
   media=[n for n in z.namelist() if n.lower().endswith('.mp4')]
   if any(z.read(n)!=state['package'][n] for n in media):raise ValueError('Video changed')
  pages=[{'page':r['page'],'removeTexts':r['removeTexts'],'overlayPdf':r['overlayPdf'],'overlayPage':1} for r in state['records']]
  repaired=build/(sha(directory.encode())[:16]+'.repaired.pdf')
  pdf_proof=agentpatch.repair(state['sources']['lesson.pdf'],repaired,{'sourceSha256':state['hashes']['lesson.pdf'],'pages':pages})
  shutil.copy2(repaired,folder/'lesson.pdf')
  for rec in state['records']:
   asset=folder/rec['asset'];asset.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(rec['modifiedSourceSvg'],asset)
   rec['candidateAsset']=str(asset);rec['candidateAssetSha256']=file_sha(asset)
  for name,source in state['sources'].items():
   if file_sha(source)!=state['hashes'][name]:raise ValueError('Upstream candidate changed during SVG repair')
  unchanged=[n for n in CORE if n not in ['lesson.pptx','lesson.pdf']]
  if any(file_sha(folder/n)!=state['hashes'][n] for n in unchanged):raise ValueError('Teacher/Markdown core changed')
  proof['lessons'].append({'course':state['row']['course'],'lessonNo':state['row']['lessonNo'],'directory':directory,'sourceCore':{n:{'path':str(p),'sha256':state['hashes'][n]} for n,p in state['sources'].items()},'candidateCore':{n:{'path':str(folder/n),'sha256':file_sha(folder/n)} for n in CORE},'changedPptxParts':changed,'allSlideAndNotesXmlByteExact':True,'allVideoBytesUnchanged':True,'videoParts':media,'pdfProof':pdf_proof,'pages':[r['page'] for r in state['records']]})
  print(json.dumps({'phase':'svg_candidate_ready','directory':directory,'changedPptxParts':changed,'pages':len(pages)},ensure_ascii=False),flush=True)
 proof['status']='prepared';proof['counts']={'lessons':len(states),'svgAssets':len(specs),'pages':len(specs),'labelReplacements':sum(len(r['changes']) for r in proof['records'])}
 save(work/'svg_label_repair_proof.json',proof)
 print(json.dumps({'status':'prepared','proof':str(work/'svg_label_repair_proof.json'),'counts':proof['counts']},ensure_ascii=False),flush=True)

if __name__=='__main__':main()

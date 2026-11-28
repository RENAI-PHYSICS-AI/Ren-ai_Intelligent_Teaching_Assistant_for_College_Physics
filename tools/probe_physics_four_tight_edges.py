"""Four fixed additive tight-edge targets: diagnostics and memory qualification only.

No PDF/PPT author, rendering, model, audio, network, subprocess or production API.
No old scope/candidate/plan modification. Root alone explicitly runs --probe.
"""
from __future__ import annotations
import argparse,copy,hashlib,importlib.util,json,math,os,re,stat,sys,zipfile
from pathlib import Path
sys.dont_write_bytecode=True
REPO=Path('D:/OneDrive/文档/我的文件/git/TJRAC/仁爱大学物理智能助教')
MATERIAL=REPO/'tmp/physics_courseware_layout_revision_20261024'
BRANCH=MATERIAL/'amendments/A11_A12_A15_tight_edges_20261025'
SCOPE=BRANCH/'FOUR_TIGHT_EDGES_PROBE_SCOPE.json'
SCOPE_SHA='40460c321acbbd981ac345899f9e8cfba04abfbb3d2faec4cd7ba71f5f265c34'
OUT=BRANCH/'probes/current-baselines-001'
PUBLIC=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
QFILE=MATERIAL/'amendments/A02_complete_diagrams_20261025/qualify_current_a02_complete_diagrams.py'
QSHA='d7f38eab5484bcd1d94947c362c87a6310b44db09b2d46b2efd6a30a38e7117b'
PURE_PINS=[(QFILE,QSHA),(MATERIAL/'probes/probe_remaining_pdf_graphics.py','43918dccaffbae635d448762a40db2079afe6d96a8ed251f56adc047cdf9b621'),(REPO/'tools/repair_remaining_physics_layout_candidates.py','4ff2d32410649829f03772efc8131d96e1848c44c7f151706afd369fa06f293f'),(REPO/'tools/normalize_physics_pptx_xml.py','1a108ca7996ef9e9d7784c779a3abb632fcacc2c102e933f75d673484cbf1de4'),(REPO/'tools/patch_vector_pdf_fragments.py','a38830e713dfe620121e4d910a542c2f1fbf33045805c7b86648faf7fe0c9c5f'),(REPO/'tools/integrate_physics_pptx_media.py','4cf46f10559ebf206d4ad4b8234bdac40c60b68910f176c7290fc8e446ece2fe'),(REPO/'tools/repair_physics_a_layout_candidates.py','2ea6bbfbb2876826235d9dcfee21d6c68a0e514a2300d9da2b7bd18b24d0261b')]
INTERFACE_SHA='2be9e0410631e7b602a5ffa374953a0861f33f5f66c8aa801658059f19d59664'
BACKUP_SHA='80289440bdef0f369bb197b9f7d4209328fad3fcd83cfac9cc8fcfa939ffda1a'
OLD_SCOPE_SHA='512c07d64307c5136baf463147536a4e4f8e25c161c8610a0f4039ab984b8278'
CONFIG={11:([27],[5,20,24],'30275bbdd0e9bad3849630e4d6f4510b4a0e4a90149a8910f0e6cb96e643149e'),12:([24],[21,27],'4c49beb7162463e5781138f75de4db50f7b1c352bb7d222f60cdd25fc950f1da'),15:([18,24],[20,27,30],'7d7bbd98b9852ec8f593904c280e57992071acbe8e9932774fcc06e76c9d2a10')}
TEXT_OPS={b'BT',b'ET',b'Tf',b'Tm',b'Td',b'TD',b'T*',b'Tj',b'TJ',b'Tc',b'Tw',b'Tz',b'TL',b'Ts',b'Tr'}
ALLOWED=TEXT_OPS|{b'q',b'Q',b'cm',b'w',b'J',b'j',b'M',b'd',b'ri',b'i',b'gs',b'm',b'l',b'c',b'v',b'y',b'h',b're',b'S',b's',b'f',b'f*',b'F',b'B',b'B*',b'b',b'b*',b'n',b'W',b'W*',b'CS',b'cs',b'SC',b'SCN',b'sc',b'scn',b'G',b'g',b'RG',b'rg',b'K',b'k'}
ENDINGS={b'n',b'S',b's',b'f',b'f*',b'F',b'B',b'B*',b'b',b'b*'}
def sha(data):return hashlib.sha256(data).hexdigest()
def need(ok,message):
 if not ok:raise ValueError(message)
def same(a,b):return a==b
def json_bytes(o):return(json.dumps(o,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode('utf8')
def relative_safe(name):
 need(isinstance(name,str) and name and not re.search(r'[\x00-\x1f:%]',name),'unsafe relative path')
 parts=name.replace('\\','/').split('/');need(all(p not in ('','.','..') for p in parts) and not Path(name).is_absolute(),'traversal/absolute relative path');return Path(*parts)
def validate_scope(s):
 need(isinstance(s,dict) and set(s)=={'schemaVersion','kind','courseId','lessons','fixedInterface','remainingOriginalBackup','old94Scope','outputRelative','outputFreshRequired','oldScopeOrCandidateExpanded','pdfOrPptAuthorAllowed','actualCandidateCreated','repairApproval','productionApproval','sourceCommitAllowed'},'exact additive scope keys required')
 need(s.get('schemaVersion')==1 and s.get('kind')=='four_additive_tight_edge_readonly_probe_scope_not_repair_approval' and s.get('courseId')=='dawua','scope identity')
 need(s.get('lessons')==[{'lessonNo':n,'newTargetPages':c[0],'unchangedOldScopeTargets':c[1],'currentPdfSha256':c[2]}for n,c in CONFIG.items()],'only fixed four new target pages')
 need(s.get('fixedInterface')=={'relative':'audits/AB_STATIC_SUPPLEMENT_CLOSURE_AND_FOUR_TIGHT_EDGE_INTERFACE_INVENTORY_20261025_001.json','sha256':INTERFACE_SHA},'fixed interface differs')
 need(s.get('remainingOriginalBackup')=={'relative':'remaining_originals_36/BACKUP_RECEIPT.json','sha256':BACKUP_SHA} and s.get('old94Scope')=={'relative':'CONFIRMED_ANSWER_CLIPPING_SCOPE.json','sha256':OLD_SCOPE_SHA},'historical references differ')
 need(s.get('outputRelative')=='amendments/A11_A12_A15_tight_edges_20261025/probes/current-baselines-001' and s.get('outputFreshRequired') is True,'fixed fresh output')
 for flag in('oldScopeOrCandidateExpanded','pdfOrPptAuthorAllowed','actualCandidateCreated','repairApproval','productionApproval','sourceCommitAllowed'):need(s.get(flag) is False,'scope overclaim '+flag)
 return s
def select_native_boundary_span(groups):
 """Select only the complete sibling interval proved between native body roles."""
 direct=[g for g in groups if g.get('depth')==2 and g.get('parentStart')==0]
 question=[g for g in direct if(g.get('nativeGlyphText')or'').startswith('题目')]
 answer=[g for g in direct if(g.get('nativeGlyphText')or'').startswith('参考答案')]
 need(len(question)==len(answer)==1,'unique direct native question/answer groups required')
 q,a=question[0],answer[0];need(q['end']<a['start'],'native role order')
 candidates=[g for g in direct if q['end']<g['start'] and g['end']<a['start']]
 need(candidates and candidates[0]['start']==q['end']+1 and candidates[-1]['end']==a['start']-1,'whole native-adjacent interval not proved')
 need(all(x['end']+1==y['start'] for x,y in zip(candidates,candidates[1:])),'gap-free same-parent siblings required')
 need(all(isinstance(g['start'],int) and not isinstance(g['start'],bool) and isinstance(g['end'],int) and not isinstance(g['end'],bool) and g['start']<g['end'] for g in candidates),'invalid exact group indices')
 return q,a,candidates
def audit_block(ops):
 need(ops and ops[0][1]==b'q' and ops[-1][1]==b'Q','whole q/Q only')
 depth=text=0;pending=clip=False
 for i,(args,op) in enumerate(ops):
  need(op in ALLOWED,'unsupported effect '+repr(op))
  if op==b'q':depth+=1
  elif op==b'Q':need(depth>0 and not(text or pending or clip),'q/Q crosses text/path/clip');depth-=1;need(depth or i==len(ops)-1,'early group close')
  elif op==b'BT':need(not text,'nested text');text=1
  elif op==b'ET':need(text==1,'text underflow');text=0
  elif op in TEXT_OPS:need(text==1,'text operation outside BT')
  elif op in(b'm',b'l',b'c',b'v',b'y',b'h',b're'):pending=True
  elif op in(b'W',b'W*'):need(pending and not clip,'invalid clip');clip=True
  elif op in ENDINGS:pending=clip=False
 need(not(depth or text or pending or clip),'unbalanced group')
def complete_frame(pic,variant):
 need(pic.get('frameEMU') and len(pic['frameEMU'])==4 and not pic.get('crop') and not pic.get('ancestorGroupTransforms') and not pic.get('localTransform',{}).get('attributes'),'unsupported PPT frame/crop/group/rotation')
 view=list(map(float,variant.get('viewBox','').split()));need(view==[0.,0.,1600.,1100.],'exact complete source canvas')
 frame=pic.get('frame1280px');need(isinstance(frame,list) and len(frame)==4 and all(isinstance(x,(int,float)) and math.isfinite(x) for x in frame),'invalid frame values')
 need(all(isinstance(x,int) and not isinstance(x,bool) for x in pic['frameEMU']) and all(abs(a-b/9525)<1e-9 for a,b in zip(frame,pic['frameEMU'])),'original EMU/frame conversion differs')
 x,y,w,h=frame;need(x>=0 and y>=0 and w>0 and h>0 and x+w<=1280.001 and y+h<=720.001,'PPT frame outside original slide')
 need(abs(w-h*1600/1100)<.001,'original frame aspect differs')
 return[x*.75,(720-y-h)*.75,(x+w)*.75,(720-y)*.75]
def select_source_bound_picture(pictures,raw,read_variant,binding):
 """Never assume background0/main1. Unique full normalized source binding wins."""
 matches=[]
 for pic in pictures:
  for variant in pic.get('variants',[]):
   if variant.get('assetClass')!='outlined_standalone_svg':continue
   try:
    data=read_variant(variant);need(sha(data)==variant.get('sha256'),'extracted SVG hash drift');proof=binding(raw,data);frame=complete_frame(pic,variant)
   except(ValueError,KeyError,TypeError,IndexError):continue
   matches.append((pic,variant,proof,frame))
 need(len(matches)==1,'complete original PPT main diagram must bind uniquely to MD normalized SVG')
 return matches[0]
def zero_padding_union(envelopes,newframe):
 need(envelopes and all(isinstance(e.get('boundsPt'),list) and len(e['boundsPt'])==4 for e in envelopes),'all actual clip envelopes required')
 rects=[e['boundsPt'] for e in envelopes]+[newframe]
 for x0,y0,x1,y1 in rects:need(all(math.isfinite(float(x)) for x in(x0,y0,x1,y1)) and 0<=x0<x1<=960.001 and 0<=y0<y1<=540.001,'unknown/outside/empty exact clip rectangle')
 return{'rectanglesPt':copy.deepcopy(rects),'unionMethod':'exact_rect_union_not_bounding_box','paddingPixels':0,'pixelProofPerformed':False,'actualCandidateCreated':False}
def alias(p):return p.is_symlink() or getattr(p,'is_junction',lambda:False)()
class ProtectedLedger:
 def __init__(self):
  self.files={};self.roots=[(p,p.resolve())for p in(MATERIAL,REPO/'tools',PUBLIC,REPO/'tmp/physics_teacher_voice_full_2ab_pi_20261024')]
 def read(self,file,expected=None):
  file=Path(file);need(file.is_absolute() and not any(x in('.','..')for x in file.parts),'absolute nontraversing fixed input required');pairs=[(logical,physical)for logical,physical in self.roots if file.is_relative_to(logical)or file.is_relative_to(physical)];need(pairs,'input escaped fixed physical roots');logical,physical=pairs[0];relative=file.relative_to(logical)if file.is_relative_to(logical)else file.relative_to(physical);real=file.resolve();need(real==physical/relative,'input physical alias changed')
  for parent in[physical,*[(physical/Path(*relative.parts[:i]))for i in range(1,len(relative.parts))]]:need(parent.is_dir() and not alias(parent),'input parent alias')
  s=file.lstat();need(stat.S_ISREG(s.st_mode) and not alias(file) and s.st_nlink==1,'regular independent input required')
  b=file.read_bytes();h=sha(b);need(expected is None or h==expected,'input SHA changed '+str(file))
  r={'path':str(file),'realPath':str(real),'sha256':h,'bytes':len(b),'dev':str(s.st_dev),'ino':str(s.st_ino),'nlink':1};old=self.files.get(str(file));need(old is None or old==r,'input identity changed between reads');self.files[str(file)]=r;return b
 def finish(self):
  for r in list(self.files.values()):self.read(Path(r['path']),r['sha256'])
  return sorted(self.files.values(),key=lambda r:r['path'])
def load_exact(file,digest,name):
 need(sha(Path(file).read_bytes())==digest,'frozen pure helper changed');spec=importlib.util.spec_from_file_location(name,file);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def private_emit(rel,data):
 relative=relative_safe(str(rel));need(relative.suffix.lower() in{'.json','.tsv','.svg','.png','.jpg','.jpeg'},'not a private diagnostic/exact picture output')
 f=OUT/relative;physical=MATERIAL.resolve()/OUT.relative_to(MATERIAL);need(OUT.resolve()==physical and f.resolve()==physical/relative,'output escaped fixed physical root');f.parent.mkdir(parents=True,exist_ok=True)
 with f.open('xb')as stream:stream.write(data)
 return{'path':str(f),'sha256':sha(data),'bytes':len(data)}
def tree_files(root):
 root=Path(root);need(root.is_dir() and not alias(root),'closure root alias');out=[]
 def visit(folder):
  for f in sorted(folder.iterdir()):
   need(not alias(f),'closure alias');s=f.lstat()
   if stat.S_ISDIR(s.st_mode):visit(f)
   else:need(stat.S_ISREG(s.st_mode),'nonregular closure object');out.append(f.relative_to(root).as_posix())
 visit(root);return sorted(out)
def qualifier(row,reader,q):
 p,v=q.p,q.v;from pypdf.generic import ContentStream
 page=reader.pages[row['page']-1];cs,fonts,glyphs,_=p.proof.page_model(page,reader);ops=cs.operations
 need(q.op_sha(ops)==row['allOperationsSha256'] and sha(page.get_contents().get_data())==row['contentDecodedSha256'] and sha(p.json_bytes(glyphs))==row['glyphRecordsSha256'],'original content/op/glyph changed')
 question,answer,selected=select_native_boundary_span(row['qGroups']);start,end=selected[0]['start'],selected[-1]['end']
 for g in selected:need(q.op_sha(ops[g['start']:g['end']+1])==g['operationsSha256'],'selected exact group changed');audit_block(ops[g['start']:g['end']+1])
 raw=Path(row['sourcePage']['assets'][0]['path']).read_bytes();need(sha(raw)==row['sourcePage']['assets'][0]['sha256'],'raw MD source drift')
 pic,variant,binding,newframe=select_source_bound_picture(row['pictures'],raw,lambda x:Path(x['extractedPath']).read_bytes(),q.exact_source_outline)
 generic=p.qualify_explicit_span((start,end,pic['pictureIndex']),row,ops,fonts,glyphs);need(generic['status']=='structurally_eligible_only_not_repair_approval' and generic['errors']==[],'strict generic qualification rejected '+str(generic['errors']))
 states=v.graphics_before_every_op(ops);before={'matrix':list(states[start]['matrix']),'clipPt':states[start]['clipPt'],**q.path_state(ops,start)};after={'matrix':list(states[end+1]['matrix']),'clipPt':states[end+1]['clipPt'],**q.path_state(ops,end+1)};need(before==after and not(before['pendingPath']or before['pendingClip']or before['openTextObjects']),'outside graphics/text/path boundary differs')
 outside=ops[:start]+ops[end+1:];trial=ContentStream(None,None);trial.operations=outside;kept=q.strip_op([g for g in glyphs if not start<=g['op']<=end]);actual,retained=p.proof.glyph_model(trial,fonts);need(q.strip_op(actual)==kept,'retained native bytes/font state differ')
 outside_roots=[]
 for g in row['qGroups']:
  if g['depth']==1 and(g['end']<start or g['start']>end):
   i=g['start'] if g['end']<start else g['start']-(end-start+1);need(outside[i:i+g['operatorCount']]==ops[g['start']:g['end']+1],'outside supplemental root changed');outside_roots.append({k:g[k]for k in('start','end','depth','operationsSha256','nativeGlyphText')})
 envelopes=v.old_clip_envelopes(page,reader,{'candidate':{'groups':selected}})
 return{'courseId':'dawua','lessonNo':row['lessonNo'],'page':row['page'],'status':'structurally_eligible_only_not_repair_approval','errors':[],'selectionMethod':'unique_actual_native_question_answer_boundaries_whole_gap_free_same_parent_groups_not_bbox','candidateInclusiveSpan':[start,end],'questionGroup':question,'answerGroup':answer,'exactDirectSiblingGroups':[{k:g[k]for k in('start','end','depth','parentStart','operationsSha256')}for g in selected],'diagramPictureIndex':pic['pictureIndex'],'diagramPictureIndexOneBased':pic['pictureIndex']+1,'completeOriginalPptxPicture':pic,'completeOriginalPptxSvg':variant,'sourceToOutlinedBinding':binding,'extraPptPicturesNotSelected':[x for x in row['pictures']if x['pictureIndex']!=pic['pictureIndex']],'rawSourceSvg':row['sourcePage']['assets'][0],'originalPptFramePt':newframe,'oldClipEnvelopes':envelopes,'futureZeroPaddingPixelScope':zero_padding_union(envelopes,newframe),'spanBoundaryGraphicsStateBefore':before,'spanBoundaryGraphicsStateAfter':after,'removedNativeGlyphText':generic['removedNativeGlyphText'],'retainedNativeGlyphRecordsSha256':sha(p.json_bytes(kept)),'retainedNativeGlyphCount':len(kept),'retainedNativeText':retained,'preservedOutsideOperationsSha256':q.op_sha(outside),'preservedOutsideOperationCount':len(outside),'outsideRootGroups':outside_roots,'originalPageBaseline':row['originalPageBaseline'],'pdfSha256':row['pdfSha256'],'pptxSha256':row['pptxSha256'],'contentDecodedSha256':row['contentDecodedSha256'],'allOperationsSha256':row['allOperationsSha256'],'originalAllGlyphRecordsSha256':row['glyphRecordsSha256'],'slidePart':row['slidePart'],'slidePartSha256':row['slidePartSha256'],'futureDonorStatus':'not_generated_no_XObject_required_Form_or_Image_requires_separate_review','repairApproval':False,'publicationAllowed':False}
def main(argv=None):
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--probe',action='store_true');parser.add_argument('--describe',action='store_true');args=parser.parse_args(argv);need(not(args.probe and args.describe),'choose only one exact read-only action')
 if not args.probe:print(json.dumps({'scope':str(SCOPE),'expectedScopeSha256':SCOPE_SHA,'output':str(OUT),'targets':{str(n):c[0]for n,c in CONFIG.items()},'actualProbeExecuted':False,'pdfAuthorAllowed':False},ensure_ascii=True));return
 need(not OUT.exists() and not alias(OUT),'fixed output must not exist; no resume/overwrite');need(OUT.resolve()==MATERIAL.resolve()/OUT.relative_to(MATERIAL),'output parent physical alias');ledger=ProtectedLedger();scope=validate_scope(json.loads(ledger.read(SCOPE,SCOPE_SHA)));ledger.read(Path(__file__))
 for f,h in PURE_PINS:ledger.read(f,h)
 q=load_exact(QFILE,QSHA,'four_tight_existing_strict_pure_qualifier');p,v=q.p,q.v
 interface_file=MATERIAL/relative_safe(scope['fixedInterface']['relative']);interface=json.loads(ledger.read(interface_file,INTERFACE_SHA));backup_file=MATERIAL/relative_safe(scope['remainingOriginalBackup']['relative']);backup=json.loads(ledger.read(backup_file,BACKUP_SHA));backup_rows=p.validate_receipt(backup);ledger.read(MATERIAL/relative_safe(scope['old94Scope']['relative']),OLD_SCOPE_SHA)
 from pypdf import PdfReader
 from pypdf.generic import DictionaryObject
 lessons=[]
 for n,(targets,old_targets,pdfsha)in CONFIG.items():
  entries=[r for r in interface['fourNewConfirmedPages']if r['lessonNo']==n];need([r['page']for r in entries]==targets,'fixed interface page identity');source=Path(entries[0]['sourceDirectory']);core=entries[0]['exactCurrentFiveCoreSources'];need(set(core)==p.CORE and core['lesson.pdf']['sha256']==pdfsha,'exact current five-core baseline')
  row,files=backup_rows[('A',n)];need(Path(row['source'])==source and row['sourceHashes']==core,'current canonical differs from immutable original36 baseline')
  for f in core.values():ledger.read(Path(f['path']),f['sha256'])
  need(sorted(p.CORE|{'assets/'+x for x in tree_files(source/'assets')})==sorted(files),'complete canonical assets/five-core closure changed')
  for copyname in('backup','staging'):need(tree_files(Path(row[copyname]))==sorted(files),'historical independent closure changed')
  material_records=[]
  for rel,desc in files.items():
   relpath=relative_safe(rel);current=source/relpath;buf=ledger.read(current,desc['sha256']);need(len(buf)==desc['bytes'],'material size drift')
   for copyname in('backup','staging'):
    copied=Path(row[copyname])/relpath;other=ledger.read(copied,desc['sha256']);need(buf==other,'historical dual copy bytes drift');x,y=current.stat(),copied.stat();need((x.st_dev,x.st_ino)!=(y.st_dev,y.st_ino),'current and original backup alias')
   x=(Path(row['backup'])/relpath).stat();y=(Path(row['staging'])/relpath).stat();need((x.st_dev,x.st_ino)!=(y.st_dev,y.st_ino),'dual historical copies share inode');material_records.append({'relative':rel,**{'path':str(current),'sha256':desc['sha256'],'bytes':desc['bytes']}})
  for e in entries:
   need(e['oldTargetPagesToPreserve']==old_targets,'old94 targets changed');hold=e['rootConfirmedAdditionalHold'];ledger.read(Path(hold['path']),hold['sha256']);ledger.read(Path(e['sourceSvg']['path']),e['sourceSvg']['sha256'])
  reader=PdfReader(source/'lesson.pdf');need(not reader.is_encrypted,'encrypted PDF');annotations=p.proof.annotation_proof(reader);whole=[]
  for no,page in enumerate(reader.pages,1):
   cs,fonts,glyphs,text=p.proof.page_model(page,reader);whole.append({'page':no,'contents':p.proof.page_streams(page),'allOperationsSha256':q.op_sha(cs.operations),'boxes':v.page_boxes(page),'resourcesSemanticSha256':p.proof.fingerprint(page.get('/Resources',DictionaryObject())),'resourceNamesLedger':v.original_resource_ledger(page),'nativeGlyphRecordsSha256':sha(p.json_bytes(glyphs)),'nativeGlyphText':text,'glyphCount':len(glyphs),'annotations':annotations[no-1]})
  whole_ref=private_emit(f'A{n:02d}/current_all_page_baseline.json',p.json_bytes(whole));resources={'allAnnotations':annotations,'catalogNamesSha256':p.proof.fingerprint(reader.trailer['/Root'].get('/Names',DictionaryObject())),'catalogNamesSemantic':p.proof.semantic(reader.trailer['/Root'].get('/Names',DictionaryObject())),'embeddedMp4':v.previous.embedded_mp4_ledger(reader),'physicalFonts':v.previous.source_font_ledger(reader),'resourceStreams':p.proof.resource_streams(reader)};resource_ref=private_emit(f'A{n:02d}/current_native_resources_media.json',p.json_bytes(resources));md=(source/'lesson.md').read_text(encoding='utf-8-sig');page_rows=[]
  with zipfile.ZipFile(source/'lesson.pptx')as z:
   need(len(z.namelist())==len(set(z.namelist())),'duplicate PPT part');package={name:z.read(name)for name in z.namelist()if not name.startswith('ppt/media/')};order=p.slides_in_order(package);need(len(order)==len(reader.pages),'MD/PPT/PDF count mismatch');display=private_emit(f'A{n:02d}/correct_ppt_display_order.json',p.json_bytes({'sourcePpt':core['lesson.pptx'],'orderedParts':order,'presentationSha256':sha(package['ppt/presentation.xml']),'presentationRelsSha256':sha(package['ppt/_rels/presentation.xml.rels'])}))
   for no in targets:
    page=reader.pages[no-1];cs,fonts,glyphs,text=p.proof.page_model(page,reader);groups,siblings=p.group_rows(cs.operations,glyphs);part=order[no-1];tree=p.parse(package[part]);folder=f'A{n:02d}/p{no:03d}';pictures=p.picture_rows(z,package,part,tree,OUT/folder,OUT);src=p.source_page(md,no,source,files);need(src['pageCount']==len(reader.pages) and src['role']=='题目与参考答案' and len(src['assets'])==1 and src['assets'][0]['relative'].endswith('.svg'),'not unique original SVG answer figure')
    private_emit(folder+'/raw-markdown-main.svg',Path(src['assets'][0]['path']).read_bytes());operators=private_emit(folder+'/operators.tsv',('\n'.join(f'{i}\t{op.decode("ascii")}\t{json.dumps(p.json_safe(args),ensure_ascii=False,sort_keys=True)}'for i,(args,op)in enumerate(cs.operations))+'\n').encode('utf8'));native=private_emit(folder+'/native-glyphs.json',p.json_bytes(glyphs))
    r={'courseId':'dawua','lessonNo':n,'page':no,'pageCount':len(reader.pages),'pdf':str(source/'lesson.pdf'),'pptx':str(source/'lesson.pptx'),'pdfSha256':pdfsha,'pptxSha256':core['lesson.pptx']['sha256'],'sourcePage':src,'slidePart':part,'slidePartSha256':sha(package[part]),'slideSizeEMU':list(p.slide_size(package)),'slideNativeText':tree.xpath('//a:t/text()',namespaces=p.NS),'pictures':pictures,'contentDecodedSha256':sha(page.get_contents().get_data()),'allOperationsSha256':q.op_sha(cs.operations),'operatorCount':len(cs.operations),'glyphModelError':None,'glyphRecordsSha256':sha(p.json_bytes(glyphs)),'nativeGlyphText':text,'qGroups':groups,'directSiblingSets':siblings,'originalPageBaseline':whole[no-1],'operators':operators,'nativeGlyphs':native};probe_ref=private_emit(folder+'/probe.json',p.json_bytes(r))
    try:qualified=qualifier(r,reader,q)
    except(ValueError,KeyError,IndexError,StopIteration)as exc:qualified={'courseId':'dawua','lessonNo':n,'page':no,'status':'needs_manual_review','errors':[type(exc).__name__+': '+str(exc)],'repairApproval':False,'publicationAllowed':False}
    page_rows.append({'page':no,'probe':probe_ref,'qualification':qualified})
  lessons.append({'courseId':'dawua','lessonNo':n,'newDeltaTargetPages':targets,'unchangedOld94Targets':old_targets,'currentCanonicalSourceHashes':core,'historicalMaterialClosure':material_records,'wholeCurrentPageLedger':whole_ref,'nativeResourcesMedia':resource_ref,'correctPptDisplayOrder':display,'pages':page_rows})
 protected=ledger.finish();qualified=[r['qualification']for l in lessons for r in l['pages']];result={'schemaVersion':1,'kind':'four_additive_tight_edge_readonly_structural_probe_and_memory_qualification_not_approval','scope':{'path':str(SCOPE),'sha256':SCOPE_SHA},'toolSha256':sha(Path(__file__).read_bytes()),'upstreamInterface':{'path':str(interface_file),'sha256':INTERFACE_SHA},'historicalOriginalBackupReceipt':{'path':str(backup_file),'sha256':BACKUP_SHA},'old94ScopeUnchanged':True,'lessons':lessons,'exactTargetPageCount':4,'exactEligiblePageCount':sum(r['status']=='structurally_eligible_only_not_repair_approval'for r in qualified),'exactDirectSiblingGroupCount':sum(len(r.get('exactDirectSiblingGroups',[]))for r in qualified),'protectedInputs':protected,'allProtectedInputsRehashedUnchanged':True,'pdfFilesWritten':0,'pptxFilesWritten':0,'candidateCreated':False,'visualReviewPerformed':False,'repairApproval':False,'productionApproval':False,'publicationAllowed':False,'freshCurrentDualBackupStillRequiredBeforeFutureAuthor':True,'notYetProved':['This task emits no new donor/candidate/PDF. Actual no-XObject donor, saved resources/media/glyph retention and exact zero-padding pixel proof need a separately reviewed author and fresh current dual closure.','A future R34 additive revision must preserve original94 proof and old unchanged pages, original audio/ASR/holds, and separately pass new source/plan/whole-video visual/publication/index gates.','Structural eligibility is not actual PowerPoint application rendering, repaired-page viewing, audio listening, or production acceptance.']};out=private_emit('structural_qualification_report.json',p.json_bytes(result));print(json.dumps({'report':out,'pages':4,'eligible':result['exactEligiblePageCount'],'directSiblingGroups':result['exactDirectSiblingGroupCount'],'pdfFilesWritten':0,'productionApproval':False},ensure_ascii=True));need(result['exactEligiblePageCount']==4,'diagnostic report preserved: one or more targets require manual review')
if __name__=='__main__':main()

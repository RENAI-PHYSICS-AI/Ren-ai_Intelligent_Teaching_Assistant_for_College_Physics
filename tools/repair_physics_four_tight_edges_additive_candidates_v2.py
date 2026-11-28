"""Unused fixed-four private candidate author. Import/default preflight never authors.

Root alone may later execute the explicit fixed author flag, after reviewing this
code and successfully running a new PDF edit marker. No source/plan/voice/hold/
publication writer exists. Old94 and every old tool/attempt remain immutable.
"""
from __future__ import annotations
import argparse,copy,hashlib,importlib.util,io,json,math,os,re,stat,subprocess,sys
from pathlib import Path
sys.dont_write_bytecode=True
from PIL import Image
import numpy as np
from pypdf import PdfReader,PdfWriter
from pypdf.generic import ContentStream,DecodedStreamObject,DictionaryObject,NameObject

REPO=Path(__file__).resolve().parent.parent
M=REPO/'tmp/physics_courseware_layout_revision_20261024'
T=M/'amendments/A11_A12_A15_tight_edges_20261025'
PUBLIC=Path('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')
PI=REPO/'tmp/physics_teacher_voice_full_2ab_pi_20261024'
ATTEMPT='a11-a12-a15-tight-edges-additive-001'
OUTPUT=M/'candidates'/ATTEMPT
RECEIPT=T/'BASELINE_BACKUP_RECEIPT.json'
RECEIPT_SHA='02c86842b345dd625dbd5ea39414d322cfad523970fa6ce95e88928dbd2f98d8'
STAGE=REPO/'tools/stage_physics_four_tight_edges_materials_v3.mjs'
STAGE_SHA='910bc0c2b68eab1566cb700cf4325297d31c319380c55282da09b0b17a5bac46'
QUAL=T/'probes/current-baselines-001/structural_qualification_report.json'
QUAL_SHA='f9ef830df96280047f930970f03ef58de6e3f975e4b769855ddc449c5f26502f'
NEST=T/'probes/a15-nested-qualifier-v4-001/A15_NESTED_QUALIFICATION_V4_ADDENDUM.json'
NEST_SHA='2343a81bf1839f392514c8b39c12060501a3e90fdc49234b7b477b16588ae46d'
TRANSFER=T/'audits/canonical_to_old94_transfer_inventory_20261025_001/TRANSFER_FACTS.json'
TRANSFER_SHA='0c59039671508a7008220d6a6e0330c7f85d40eb1861a9f7e420395bfefaf8ac'
OLD94=M/'candidates/remaining94-form-002/CANDIDATE_STRUCTURAL_REPORT.json'
OLD94_SHA='880b9b9c78ce98067a64726c97178ba50776a8d65bc15810a9b749ba2f91d4e1'
BASE=REPO/'tools/repair_physics_late_caption_candidates.py'
BASE_SHA='af3b0d4538eacc822ddcfcb715c862d1ce11a038edb222839c94c637593895a2'
FORM=REPO/'tools/physics_form_vector_donor.py'
FORM_SHA='d34b297ff9dd71e2881b84cfa54aa4f3c923f3743fc913fd9d2f391cb497d71a'
BOUNDARY=REPO/'tools/probe_physics_four_tight_edges.py'
BOUNDARY_SHA='b99d6c242f04cc3e93a180863047d70902850bb63bf418a95929f0cf148a1185'
NEST_TOOL=REPO/'tools/qualify_physics_a15_nested_tight_edges_v4.py'
NEST_TOOL_SHA='4d0550c93b0d1fb64ab32404a408971db7eae65fe2c5138887a5aea42f7c682e'
NODE=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
POPPLER=Path('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe')
EDGE=Path('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
RUNTIME_PINS={NODE:'3602f2bb1a10f2cbab4c36886218a33c1ab3db87290e73b033c46c77147d0237',POPPLER:'7ca29857be967e4a8c57309e65ef2c3fc62c7993e2ea8da64aaff94749a0cd35',EDGE:'4bb4545b4ab80a3cf463a588ce570ca42de38fe6db16e3baeb0798ac75b4648b'}
SCOPE={11:{'name':'11_静电场与电场强度','pages':33,'targets':[27],'carry':[5,20,24],'files':31,'pdf':'30275bbdd0e9bad3849630e4d6f4510b4a0e4a90149a8910f0e6cb96e643149e','candidate':'1aade7b6c5fa46d97bdf5587fc2a008cfa8b0146a6c021b561c39fb0b86011cc'},12:{'name':'12_高斯定理及其应用','pages':30,'targets':[24],'carry':[21,27],'files':27,'pdf':'4c49beb7162463e5781138f75de4db50f7b1c352bb7d222f60cdd25fc950f1da','candidate':'e73df2f9ffd4769f45c4ab282e3dc84a2ce54cc3e9e2276a781cd9f1f940b934'},15:{'name':'15_磁感应强度与磁通量','pages':33,'targets':[18,24],'carry':[20,27,30],'files':33,'pdf':'7d7bbd98b9852ec8f593904c280e57992071acbe8e9932774fcc06e76c9d2a10','candidate':'54443bcfacb8abd9c1d7f4dc8cb055be4e0fb91c34008b6f1cc55fe4ea4e7fe4'}}
SPANS={(11,27):(282,1392,12,2,0),(12,24):(274,879,2,2,0),(15,18):(289,995,1,3,1),(15,24):(391,2143,10,3,1)}
FRAME_PT=[113.75251968503936,75.04645669291341,393.4342519685039,267.32771653543307]
CORE={'lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'}

def need(ok,message):
 if not ok:raise ValueError(message)
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(h):return isinstance(h,str)and re.fullmatch('[0-9a-f]{64}',h)is not None
def json_bytes(value):
 def convert(v):
  if isinstance(v,bytes):return{'bytesHex':v.hex()}
  if isinstance(v,dict):return{str(k):convert(x)for k,x in v.items()}
  if isinstance(v,(list,tuple)):return[convert(x)for x in v]
  return v
 return(json.dumps(convert(value),ensure_ascii=False,sort_keys=True,indent=2,allow_nan=False)+'\n').encode('utf8')
def relative(s):
 need(isinstance(s,str)and s and not Path(s).is_absolute()and not re.search(r'[\x00-\x1f:%?#]',s),'unsafe relative');r=s.replace('\\','/');need(all(p not in('','.','..')for p in r.split('/')),'relative traversal');return r
def alias(p):return p.is_symlink()or getattr(p,'is_junction',lambda:False)()
def identity(st):return(str(st.st_dev),str(st.st_ino),st.st_nlink)
class Ledger:
 """Python identities compared only with this same Python runtime, never Node dev."""
 def __init__(self):self.files={};self.roots=[(x,x.resolve())for x in(M,REPO/'tools',PUBLIC,PI,REPO/'tmp/physics_teacher_voice_20261022')]+[(p.parent,p.parent.resolve())for p in RUNTIME_PINS]
 def read(self,p,h=None,size=None):
  p=Path(p);need(p.is_absolute()and not any(x in('.','..')for x in p.parts),'fixed absolute input');matches=[(a,b)for a,b in self.roots if p.is_relative_to(a)or p.is_relative_to(b)];need(matches,'input escaped fixed roots');a,b=matches[0];rel=p.relative_to(a)if p.is_relative_to(a)else p.relative_to(b);real=p.resolve();need(real==b/rel,'input physical alias')
  for i in range(len(rel.parts)):
   parent=b/Path(*rel.parts[:i]);need(parent.is_dir()and not alias(parent),'input parent alias')
  st=p.lstat();need(stat.S_ISREG(st.st_mode)and not alias(p)and st.st_nlink==1,'independent regular input');data=p.read_bytes();after=p.lstat();need(identity(st)==identity(after)and st.st_size==after.st_size==len(data),'input changed during read');need(h is None or digest(h)and sha(data)==h,'input SHA drift '+str(p));need(size is None or len(data)==size,'input size drift')
  rec={'path':str(p),'realPath':str(real),'sha256':sha(data),'bytes':len(data),'pythonIdentity':identity(after)};key=str(p.resolve());need(key not in self.files or self.files[key]==rec,'input physical/byte drift between reads');self.files[key]=rec;return data
 def recheck(self):
  for f in list(self.files.values()):self.read(f['path'],f['sha256'],f['bytes'])
def load_code(file,h,name,ledger):
 ledger.read(file,h);s=importlib.util.spec_from_file_location(name,file);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def helpers(ledger):
 base=load_code(BASE,BASE_SHA,'four_tight_frozen_late_pure',ledger);h=base.helpers()
 for rel,pin in base.PINS.items():ledger.read(REPO/rel,pin)
 h.update({'base':base,'boundary':load_code(BOUNDARY,BOUNDARY_SHA,'four_tight_native_boundary_pure',ledger),'nested':load_code(NEST_TOOL,NEST_TOOL_SHA,'four_tight_nested_v4_pure',ledger)})
 need(h['vector'].sha(FORM.read_bytes())==FORM_SHA,'strict Form kernel drift');ledger.read(FORM,FORM_SHA);return h
def candidate_names(no):
 need(type(no)is int and no in SCOPE,'foreign lesson');return sorted(['lesson.pdf']+[f'p{p:03d}-{s}'for p in SCOPE[no]['carry']for s in ['source.png','candidate.png','donor.pdf']+([]if(no,p)==(11,5)else['donor-job.json','original-svg-overlay.svg'])])
def validate_record(f,section,no,source):
 rel=relative(f['relative']);need(digest(f['sha256'])and type(f['bytes'])is int and f['bytes']>0,'file SHA/size');need(Path(f['path'])==source/rel,'original source relation')
 suffix=Path('currentSources'if section=='currentSources'else'candidateBases')/f'A{no:02d}'/rel if no else Path('supportingEvidence')/rel
 need(Path(f['backup'])==T/'backups'/suffix and Path(f['staging'])==T/'staging'/suffix,'fixed double-copy relation')
 for k in('sourceIdentity','backupIdentity','stagingIdentity'):
  x=f[k];need(set(x)=={'dev','ino','nlink'}and isinstance(x['dev'],str)and x['dev'].isdigit()and isinstance(x['ino'],str)and x['ino'].isdigit()and type(x['nlink'])is int and x['nlink']==1,'Node receipt identity')
 ids=[tuple(f[k][v]for v in('dev','ino','nlink'))for k in('sourceIdentity','backupIdentity','stagingIdentity')];need(len(set(ids))==3,'receipt copy/source hardlink alias');need(len({f[k]for k in('sourceRealPath','backupRealPath','stagingRealPath')})==3,'receipt copy/source physical alias');return rel
def validate_receipt(r):
 need(type(r.get('schemaVersion'))is int and r['schemaVersion']==1 and r.get('kind')=='a11_a12_a15_four_tight_edges_dual_baseline_preservation'and Path(r['materialRoot'])==T,'fixed actual backup identity')
 need(Path(r['stageTool']['path'])==STAGE and r['stageTool']['sha256']==STAGE_SHA,'used stage V3 binding')
 for k in('canonicalWrites','pdfAuthoring','voiceWrites','ttsCalls'):need(type(r.get(k))is int and r[k]==0,'backup not nonmutating')
 for k in('reviewApprovalsCreated','publicationAllowed','crossBaselineTransferProved','pixelOrVisualReviewPerformed'):need(r.get(k)is False,'backup overclaim')
 need(r.get('noWholeQ34NamespaceFreeze')is True and r.get('framePtConvention')=='xyxy_bounds_not_xywh'and[r.get(k)for k in('selectedPageCount','newDeltaPageCount','preservedNonDeltaPageCount','carriedForwardPageCount')]==[96,4,92,8],'exact target/preservation interface')
 need([x['lessonNo']for x in r['currentSources']]==[11,12,15]and[x['lessonNo']for x in r['candidateBases']]==[11,12,15],'three ordered baselines');seen=set()
 for section in('currentSources','candidateBases'):
  for row in r[section]:
   no=row['lessonNo'];need(type(no)is int and no in SCOPE and row['courseId']=='dawua','foreign baseline');s=SCOPE[no];source=(PUBLIC/'大学物理A和B/大学物理A'/s['name'])if section=='currentSources'else M/f'candidates/remaining94-form-002/dawua-{no}';need(Path(row['sourceDirectory'])==source and row['pdfSha256']==s['pdf'if section=='currentSources'else'candidate'],'exact original/base identity');names=[]
   for f in row['files']:
    rel=validate_record(f,section,no,source);need(str(Path(f['path']))not in seen,'duplicate source record');seen.add(str(Path(f['path'])));names.append(rel)
   need(names==sorted(set(names))and len({n.casefold()for n in names})==len(names),'duplicate/unordered material closure')
   if section=='currentSources':need(len(names)==s['files']and CORE<=set(names)and all(n in CORE or n.startswith('assets/')for n in names)and row['deltaTargetPages']==s['targets']and row['carriedForwardTargets']==s['carry'],'current whole material/delta/carry closure')
   else:need(names==candidate_names(no)and row['pageCount']==s['pages'],'old94 candidate dependency closure')
   need(next(f for f in row['files']if f['relative']=='lesson.pdf')['sha256']==row['pdfSha256'],'PDF record hash')
 need(len(r['supportingEvidence'])==72 and len(r['protectedStableFiles'])==931 and len(r['closures'])==22,'actual fixed receipt cardinalities')
 for f in r['supportingEvidence']:
  validate_record(f,'supportingEvidence',None,M);need(str(Path(f['path']))not in seen,'overlapping supporting/source record');seen.add(str(Path(f['path'])))
 return r
def verify_node_snapshot(ledger):
 ledger.read(STAGE,STAGE_SHA);ledger.read(NODE,RUNTIME_PINS[NODE]);raw=ledger.read(RECEIPT,RECEIPT_SHA);validate_receipt(json.loads(raw))
 result=subprocess.run([str(NODE),str(STAGE),'--verify'],cwd=REPO,stdin=subprocess.DEVNULL,capture_output=True,check=True,timeout=900)
 proof=json.loads(result.stdout.decode('utf-8-sig','strict'));need(proof['receipt']=={'path':str(RECEIPT),'sha256':RECEIPT_SHA}and proof['canonicalWrites']==0 and proof['pdfAuthoring']==0 and proof['publicationAllowed']is False,'Node receipt/closure verifier differs');return proof
def read_double_closure(r,ledger):
 all_records=[f for key in('currentSources','candidateBases')for row in r[key]for f in row['files']]+r['supportingEvidence'];all_ids=set()
 for f in all_records:
  identities=[]
  for k,real_key in [('path','sourceRealPath'),('backup','backupRealPath'),('staging','stagingRealPath')]:
   p=Path(f[k]);ledger.read(p,f['sha256'],f['bytes']);need(str(p.resolve())==f[real_key],'receipt exact physical path differs');ids=identity(p.stat());need(ids not in all_ids,'physical copy/source duplicate across closure');all_ids.add(ids);identities.append(ids)
  need(len(set(identities))==3,'double copies not independent')
 # Exact file sets and original Node identities, including all931 protected
 # stable records and all22 closure-directory identities, are re-opened by the
 # frozen Node verifier. No Python/Node st_dev conversion is invented here.
 return len(all_records)
def validate_four_row(q):
 key=(q.get('lessonNo'),q.get('page'));need(q.get('courseId')=='dawua'and all(type(x)is int for x in key)and key in SPANS,'outside exact four rows');no,page=key;s,e,count,depth,parent=SPANS[key];need(q.get('status')=='structurally_eligible_only_not_repair_approval'and q.get('errors')==[]and q.get('pdfSha256')==SCOPE[no]['pdf'],'qualified canonical identity');need(q['candidateInclusiveSpan']==[s,e]and len(q['exactDirectSiblingGroups'])==count,'fixed exact span/group count');g=q['exactDirectSiblingGroups'];need(g[0]['start']==s and g[-1]['end']==e and all(x['depth']==depth and x['parentStart']==parent and digest(x['operationsSha256'])for x in g)and all(a['end']+1==b['start']for a,b in zip(g,g[1:])),'whole fixed same-parent siblings')
 need(q['diagramPictureIndex']==1 and q['diagramPictureIndexOneBased']==2 and q['completeOriginalPptxPicture']['pictureIndex']==1 and q['completeOriginalPptxSvg']['assetClass']=='outlined_standalone_svg','original main outlined picture only');pic=q['completeOriginalPptxPicture'];need(not pic['crop']and not pic['ancestorGroupTransforms']and not pic['localTransform']['attributes']and[x/9525 for x in pic['frameEMU']]==pic['frame1280px'],'exact source frame/no crop or ancestor transform');need(q['originalPptFramePt']==FRAME_PT and len(q['oldClipEnvelopes'])==count,'xyxy frame/all old clip envelopes');return key
def select_four_rows(report,nested):
 need([l['lessonNo']for l in report['lessons']]==[11,12,15]and report['exactTargetPageCount']==4 and nested['scopePages']==[18,24]and nested['exactEligiblePageCount']==2,'fixed qualification reports');rows=[next(l for l in report['lessons']if l['lessonNo']==no)['pages'][0]['qualification']for no in(11,12)]+nested['pages'];need([validate_four_row(q)for q in rows]==list(SPANS),'exact four ordered rows');return rows
def bind_row(q,rows):
 key=validate_four_row(q);matches=[x for x in rows if(x.get('lessonNo'),x.get('page'))==key];need(len(matches)==1 and json_bytes(q)==json_bytes(matches[0]),'not exact pinned original four-row qualification');return matches[0]
def project_groups(groups):return[{k:g[k]for k in('start','end','depth','parentStart','operationsSha256')}for g in groups]
def target_model(page,reader,h):
 cs,fonts,glyphs,text=h['proof'].page_model(page,reader);return{'ops':cs.operations,'fonts':fonts,'glyphs':glyphs,'text':text,'decoded':sha(page.get_contents().get_data()),'streams':h['proof'].page_streams(page),'opsSha':h['base'].op_sha(cs.operations),'glyphSha':sha(json_bytes(glyphs)),'resources':h['v'].original_resource_ledger(page),'resourceSha':h['proof'].fingerprint(page.get('/Resources',DictionaryObject())),'boxes':h['v'].page_boxes(page)}
def transfer_and_remove(source,source_reader,target,target_reader,q,h):
 a,b=target_model(source,source_reader,h),target_model(target,target_reader,h);need(a['decoded']==q['contentDecodedSha256']and a['opsSha']==q['allOperationsSha256']and a['glyphSha']==q['originalAllGlyphRecordsSha256'],'canonical qualification actual content/native differs')
 for k in('decoded','streams','opsSha','glyphSha','text','resources','resourceSha','boxes'):need(a[k]==b[k],'canonical-to-old94 transfer differs '+k)
 for model in(a,b):
  groups,_=h['ppt'].group_rows(model['ops'],model['glyphs']);selection=h['nested'].select_nested_native_boundary_span(groups)['groups']if q['lessonNo']==15 else h['boundary'].select_native_boundary_span(groups)[2];need(project_groups(selection)==q['exactDirectSiblingGroups'],'actual native-derived whole siblings differ')
  states=h['v'].graphics_before_every_op(model['ops']);start,end=q['candidateInclusiveSpan'];actual=[{'matrix':list(states[i]['matrix']),'clipPt':states[i]['clipPt'],**h['q2'].path_state(model['ops'],i)}for i in(start,end+1)];need(actual==[q['spanBoundaryGraphicsStateBefore'],q['spanBoundaryGraphicsStateAfter']],'actual inherited boundary CTM/clip/path/text differs')
 result=h['base'].remove_span(target,target_reader,q,h);need(result['envelopes']==q['oldClipEnvelopes'],'all inherited multi-clip envelopes differ');return result
def verify_transfer_reference(t,rows):
 need(t.get('targetCount')==4 and t.get('targetNativeSiblingGroupCount')==25 and t.get('allFourTargetTransferComparisonsExact')is True and t.get('differences')==[]and t.get('actualNewCandidateCreated')is False and t.get('repairApproval')is False,'wrong readonly transfer evidence');need([(x['lessonNo'],x['page'])for x in t['targets']]==list(SPANS),'transfer target scope')
 for x,q in zip(t['targets'],rows):need(x['candidateInclusiveSpan']==q['candidateInclusiveSpan']and x['exactDirectSiblingGroups']==q['exactDirectSiblingGroups']and len(x['checks'])==16 and all(v is True for v in x['checks'].values()),'original transfer fields differ')
def bound_donor(reader,source_page,q,rows,h):
 q=bind_row(q,rows);need(h['vector'].numbers(source_page.get('/MediaBox',[]),4)==[0.,0.,960.,540.]and int(source_page.get('/Rotate',0))==0,'source geometry');need(sha(source_page.get_contents().get_data())==q['contentDecodedSha256'],'source decoded identity');gate=h['vector']._verify_form_vector_donor(reader,q['completeOriginalPptxPicture']['frame1280px'],require_form=False)
 if gate['formCount']==0:gate=h['base'].donor_gate(reader,source_page,q['completeOriginalPptxPicture']['frame1280px'],h)
 need(gate['imagesForbidden']is True and gate['fontsForbidden']is True and gate['formsFlattened']is False and gate['allResourcesIncludingUnusedAudited']is True,'strict complete vector proof');gate.update({'fixedFourNewRowsOnly':True,'fixed87AndSixRowSelectorsUnchanged':True,'lessonNo':q['lessonNo'],'page':q['page'],'originalStandaloneSvgSha256':q['completeOriginalPptxSvg']['sha256'],'originalMdSvgSha256':q['rawSourceSvg']['sha256'],'originalFrameEMU':q['completeOriginalPptxPicture']['frameEMU'],'visualInspectionPerformed':False,'publicationApproved':False});return gate
def saved_forms(page,gate,h):
 if gate['formCount']:return h['vector'].verify_form_resources_retained(page,gate)
 need(gate['route']=='strict-no-XObject-original-outlined-SVG','unknown donor route');return{'formCount':0,'noDonorFormsToPreserve':True}
def snapshot(reader,no,h):
 result=h['base'].document_snapshot(reader,SCOPE[no]['pages'],h);result['pageNativeModels']=[]
 for page in reader.pages:
  cs,_,glyphs,text=h['proof'].page_model(page,reader);result['pageNativeModels'].append({'operatorsSha256':h['base'].op_sha(cs.operations),'glyphsSha256':sha(json_bytes(glyphs)),'nativeText':text})
 result['namesOriginalByteProjection']=h['ppt'].json_safe(h['proof'].semantic(reader.trailer['/Root'].get('/Names',DictionaryObject())));return result
def verify_document_transfer(canonical,before,no):
 need(len(canonical['pages'])==len(before['pages'])==SCOPE[no]['pages'],'whole source/candidate page transfer count')
 for a,b in zip(canonical['pages'],before['pages']):need(a['boxes']==b['boxes']and a['otherPageEntries']==b['otherPageEntries'],'source/old94 page box/annotation/other-entry transfer differs')
 for k in('annotations','catalogExceptPages','infoPresence','info','fonts','embeddedMp4','namesOriginalByteProjection'):need(canonical[k]==before[k],'source/old94 global transfer differs '+k)
 return{'all96PageBoxesAndAnnotationEntriesRecomputed':True,'wholeNamesOriginalBytesFontsMp4CatalogInfoExact':True,'noGenericContentsEqualityAssumedForOld94Carry':True}
def verify_saved(before,reader,no,rows,h):
 after=snapshot(reader,no,h);targets=SCOPE[no]['targets']
 for a,b,na,nb in zip(before['pages'],after['pages'],before['pageNativeModels'],after['pageNativeModels']):
  need(a['boxes']==b['boxes']and a['otherPageEntries']==b['otherPageEntries'],'page boxes/other entries changed')
  if a['page']not in targets:need(a==b and na==nb,'one of92 non-target/carry pages changed')
 for k in('annotations','catalogExceptPages','infoPresence','info','fonts','embeddedMp4','namesOriginalByteProjection'):need(before[k]==after[k],'original whole document structure changed '+k)
 need(not(before['resourceStreams']-after['resourceStreams']),'an original stream multiplicity was lost');proofs=[]
 for row in rows:
  page=reader.pages[row['q']['page']-1];cs,_,glyphs,_=h['proof'].page_model(page,reader);need(h['q2'].strip_op(glyphs)==row['retained'],'saved outside native raw glyph/font drift');proofs.append({'page':row['q']['page'],'outsideOperations':h['v'].retained_block_in_written_ops(cs.operations,row['outside'],h['base'].op_sha),'originalNamedResources':h['v'].verify_original_resource_ledger(page,before['pages'][row['q']['page']-1]['namedResources'])})
 return{'allNonTargetAndCarryRawDecodedOperatorsGlyphResourcesExact':True,'originalBoxesPresenceAnnotationsNamesFontsMp4AndResourceStreamMultiplicityRetained':True,'targetOutsideProofs':proofs}
def preflight():
 need((REPO/'tmp').resolve()==Path('D:/gittemp/仁爱大学物理智能助教/tmp'),'known tmp junction changed');ledger=Ledger();ledger.read(Path(__file__));h=helpers(ledger)
 for file,digest_ in RUNTIME_PINS.items():ledger.read(file,digest_)
 receipt=validate_receipt(json.loads(ledger.read(RECEIPT,RECEIPT_SHA)));stage_proof=verify_node_snapshot(ledger);copy_count=read_double_closure(receipt,ledger)
 report=json.loads(ledger.read(QUAL,QUAL_SHA));nested=json.loads(ledger.read(NEST,NEST_SHA));rows=select_four_rows(report,nested);transfer=json.loads(ledger.read(TRANSFER,TRANSFER_SHA));verify_transfer_reference(transfer,rows);ledger.read(OLD94,OLD94_SHA);contexts=[];pins={}
 for no,s in SCOPE.items():
  current=next(x for x in receipt['currentSources']if x['lessonNo']==no);cand=next(x for x in receipt['candidateBases']if x['lessonNo']==no);base_file=T/f'staging/candidateBases/A{no:02d}/lesson.pdf';canonical_file=T/f'staging/currentSources/A{no:02d}/lesson.pdf';base_record=next(f for f in cand['files']if f['relative']=='lesson.pdf');source_record=next(f for f in current['files']if f['relative']=='lesson.pdf');need(Path(base_record['staging'])==base_file and Path(source_record['staging'])==canonical_file,'only staged candidate/current PDF inputs');source_reader=PdfReader(io.BytesIO(ledger.read(canonical_file,s['pdf'])));reader=PdfReader(io.BytesIO(ledger.read(base_file,s['candidate'])));before=snapshot(reader,no,h);selected=[]
  document_transfer=verify_document_transfer(snapshot(source_reader,no,h),before,no);original_lesson=next(x for x in report['lessons']if x['lessonNo']==no);materials={relative(f['relative']):f for f in current['files']};md=ledger.read(T/f'staging/currentSources/A{no:02d}/lesson.md',materials['lesson.md']['sha256']);parsed_md=h['nested'].decode_original_md(md)
  for q in[x for x in rows if x['lessonNo']==no]:
   bind_row(q,rows);page=q['page'];probe_ref=next(x for x in original_lesson['pages']if x['page']==page)['probe'];probe=json.loads(ledger.read(probe_ref['path'],probe_ref['sha256']));need(probe['pdfSha256']==s['pdf'],'exact original probe PDF');source_page=h['ppt'].source_page(parsed_md,page,Path(current['sourceDirectory']),materials);need(source_page==probe['sourcePage'],'full MD page parsing differs from original producer')
   removal=transfer_and_remove(source_reader.pages[page-1],source_reader,reader.pages[page-1],reader,q,h);need(h['proof'].fingerprint(source_reader.pages[page-1].get('/Annots',[]))==h['proof'].fingerprint(reader.pages[page-1].get('/Annots',[])),'target Annots transfer differs')
   raw=h['base'].verify_picture(T/f'staging/currentSources/A{no:02d}/lesson.pptx',q,h,pins)
   for pic in[q['completeOriginalPptxPicture']]+q['extraPptPicturesNotSelected']:
    for variant in pic['variants']:ledger.read(variant['extractedPath'],variant['sha256'],variant['bytes'])
   asset=q['rawSourceSvg'];relative_asset=relative(asset['relative']);need(materials[relative_asset]['sha256']==asset['sha256'],'original MD asset not in actual stage closure');raw_md=ledger.read(T/f'staging/currentSources/A{no:02d}'/relative_asset,asset['sha256'],asset['bytes']);need(h['q2'].exact_source_outline(raw_md,raw)==q['sourceToOutlinedBinding'],'full original MD-to-PPT outline provenance differs');svg,frame=h['base'].overlay_svg(raw,q);expected_frame=h['boundary'].complete_frame(q['completeOriginalPptxPicture'],q['completeOriginalPptxSvg']);need(expected_frame==q['originalPptFramePt']==FRAME_PT,'frame xyxy/EMU mismatch');selected.append({**removal,'q':q,'svg':svg,'frame':frame,'originalPptFramePt':expected_frame})
  contexts.append({'lesson':no,'reader':reader,'sourceReader':source_reader,'basePdf':base_file,'before':before,'documentTransfer':document_transfer,'rows':selected})
 context={'ledger':ledger,'h':h,'receipt':receipt,'stageProof':stage_proof,'copyRecordCount':copy_count,'fixedRows':rows,'lessons':contexts};recheck(context);return context
def recheck(c):c['ledger'].recheck();c['stageProof']=verify_node_snapshot(c['ledger'])
def validate_invocation(args):
 need(args.attempt==ATTEMPT and not(args.preflight_only and args.authoring_authorized)and not(args.describe and(args.preflight_only or args.authoring_authorized)),'fixed attempt/exclusive mode');return'describe'if args.describe else'author'if args.authoring_authorized else'preflight'
def output_name(no,name):
 need(type(no)is int and no in SCOPE,'fixed output lesson');allowed={'lesson.pdf','CANDIDATE_STRUCTURAL_REPORT.json'}|{f'p{p:03d}-{s}'for p in range(1,SCOPE[no]['pages']+1)for s in('base.png','candidate.png')}|{f'p{p:03d}-{s}'for p in SCOPE[no]['targets']for s in('original-picture-overlay.svg','vector-donor.pdf','donor-job.json')};need(name in allowed,'fixed private output name');return OUTPUT/f'dawua-{no}'/name
def write_output(no,name,data,h):
 file=output_name(no,name);h['base'].exact_directory(file.parent,M)
 with file.open('xb')as f:f.write(data);f.flush();os.fsync(f.fileno())
 h['base'].independent(file);return file
def render_page(pdf,page,no,name,c):
 need(1<=page<=SCOPE[no]['pages'],'fixed render page');result=subprocess.run([str(POPPLER),'-f',str(page),'-l',str(page),'-singlefile','-scale-to-x','1280','-scale-to-y','720','-png',str(pdf)],stdin=subprocess.DEVNULL,capture_output=True,check=True,timeout=180);need(result.stdout.startswith(b'\x89PNG\r\n\x1a\n')and Image.open(io.BytesIO(result.stdout)).size==(1280,720),'full page render geometry');return write_output(no,name,result.stdout,c['h'])
def exact_pixel_array_proof(a,b,envelopes,frame):
 need(a.shape==b.shape==(720,1280,3),'exact pixel canvas');need(len(envelopes)>0 and len(frame)==4,'all old clips and xywh frame required');allowed=np.zeros((720,1280),dtype=bool);rects=[e['boundsPage1280px']for e in envelopes]+[[frame[0],frame[1],frame[0]+frame[2],frame[1]+frame[3]]]
 for x,y,xx,yy in rects:
  need(all(math.isfinite(float(v))for v in(x,y,xx,yy))and 0<=x<=xx<=1280.001 and 0<=y<=yy<=720.001,'exact rectangle bounds');allowed[max(0,math.floor(y)):min(720,math.ceil(yy)),max(0,math.floor(x)):min(1280,math.ceil(xx))]=True
 changed=np.any(a!=b,axis=2);outside=int(np.count_nonzero(changed&~allowed));need(outside==0,'one pixel outside exact multi-clip union/frame');return{'changedPixels':int(np.count_nonzero(changed)),'changedOutside':outside,'paddingPixels':0,'envelopeCount':len(envelopes)}
def author(c):
 recheck(c);need([x['lesson']for x in c['lessons']]==[11,12,15]and[validate_four_row(q)for q in c['fixedRows']]==list(SPANS)and[[row['q']['page']for row in x['rows']]for x in c['lessons']]==[SCOPE[n]['targets']for n in SCOPE],'exact author context');need(not OUTPUT.exists()and not alias(OUTPUT),'fresh-only attempt; failures remain');h=c['h'];h['base'].exact_directory(M/'candidates',M);OUTPUT.mkdir();reports=[]
 for entry in c['lessons']:
  no=entry['lesson'];folder=OUTPUT/f'dawua-{no}';folder.mkdir();h['base'].exact_directory(folder,M);writer=PdfWriter();writer.clone_document_from_reader(entry['reader']);donors=[]
  for row in entry['rows']:
   q=row['q'];page_no=q['page'];pre=f'p{page_no:03d}';svg=write_output(no,pre+'-original-picture-overlay.svg',row['svg'],h);donor_file=output_name(no,pre+'-vector-donor.pdf');job=write_output(no,pre+'-donor-job.json',json_bytes({'svg':str(svg),'pdf':str(donor_file)}),h);subprocess.run([str(NODE),'--input-type=module','-e',h['original'].CHROME_JS,str(job)],cwd=REPO,stdin=subprocess.DEVNULL,capture_output=True,check=True,timeout=180);h['base'].independent(donor_file);donor=PdfReader(donor_file);gate=bound_donor(donor,entry['reader'].pages[page_no-1],q,c['fixedRows'],h);page=writer.pages[page_no-1];boxes={k:page.raw_get(k)for k in h['v'].BOX_KEYS if k in page};had_annots='/Annots'in page;annots=page.raw_get('/Annots')if had_annots else None;stream=DecodedStreamObject();stream.set_data(row['modified'].get_data());page[NameObject('/Contents')]=writer._add_object(stream);h['proof'].isolated_resources(page);page.merge_page(donor.pages[0],over=True,expand=False)
   if had_annots:page[NameObject('/Annots')]=annots
   elif'/Annots'in page:del page['/Annots']
   h['v'].restore_original_box_entries(page,boxes);donors.append({'page':page_no,'donorPdf':{'path':str(donor_file),'sha256':sha(donor_file.read_bytes())},'overlaySvgSha256':sha(row['svg']),'proof':gate,'immediateForms':saved_forms(page,gate,h)})
  buf=io.BytesIO();writer.write(buf);candidate=write_output(no,'lesson.pdf',buf.getvalue(),h);reopened=PdfReader(candidate);structure=verify_saved(entry['before'],reopened,no,entry['rows'],h)
  for d in donors:d['savedForms']=saved_forms(reopened.pages[d['page']-1],d['proof'],h)
  targets=[];unchanged=[]
  for page in range(1,SCOPE[no]['pages']+1):
   a=render_page(entry['basePdf'],page,no,f'p{page:03d}-base.png',c);b=render_page(candidate,page,no,f'p{page:03d}-candidate.png',c);aa=np.asarray(Image.open(a).convert('RGB'));bb=np.asarray(Image.open(b).convert('RGB'));refs={'page':page,'base':{'path':str(a),'sha256':sha(a.read_bytes())},'candidate':{'path':str(b),'sha256':sha(b.read_bytes())},'humanViewed':False}
   if page in SCOPE[no]['targets']:
    row=next(x for x in entry['rows']if x['q']['page']==page);pure=exact_pixel_array_proof(aa,bb,row['envelopes'],row['frame']);legacy=h['v2'].pixel_diff(a,b,row['envelopes'],row['frame']);need(legacy['changedOutsideOldClipUnionNewFrame']==pure['changedOutside']==0 and legacy['addedPaddingPixels']==0,'exact legacy/independent pixel scope mismatch');targets.append({**refs,'proof':legacy,'independentArrayProof':pure})
   else:need(np.array_equal(aa,bb),'one of92 unchanged/carry page pixels changed');unchanged.append({**refs,'old94Carry':page in SCOPE[no]['carry'],'changedPixels':0})
  recheck(c);report={'schemaVersion':1,'kind':'fixed_four_tight_edges_additive_private_candidate_not_approval','courseId':'dawua','lessonNo':no,'pageCount':SCOPE[no]['pages'],'deltaTargetPages':SCOPE[no]['targets'],'carriedForwardTargets':SCOPE[no]['carry'],'baseIsActualStagedOld94Candidate':{'path':str(entry['basePdf']),'sha256':SCOPE[no]['candidate']},'canonicalQualificationPdfSha256':SCOPE[no]['pdf'],'candidatePdf':{'path':str(candidate),'sha256':sha(candidate.read_bytes())},'actualBackupReceipt':{'path':str(RECEIPT),'sha256':RECEIPT_SHA},'old94Report':{'path':str(OLD94),'sha256':OLD94_SHA},'qualificationRefs':[{'path':str(QUAL),'sha256':QUAL_SHA},{'path':str(NEST),'sha256':NEST_SHA}],'transferFacts':{'path':str(TRANSFER),'sha256':TRANSFER_SHA},'author':{'path':str(Path(__file__)),'sha256':sha(Path(__file__).read_bytes())},'formKernel':{'path':str(FORM),'sha256':FORM_SHA},'runtimePins':{str(k):v for k,v in RUNTIME_PINS.items()},'structural':structure,'donors':donors,'targetPixelProofs':targets,'allNonTargetPixelProofs':unchanged,'wholeNonTargetPixelPageCount':len(unchanged),'allProtectedInputHashesAndSameRuntimeIdentitiesRechecked':True,'originalReceiptNodeIdentityVerifiedByPinnedNodeStage':c['stageProof'],'inputLedger':list(c['ledger'].files.values()),'callerAffirmedNewPdfEditMarker':True,'allOldSelectorsAndOld94FilesUnchanged':True,'visualReviewPassed':False,'holdResolved':False,'publicationAllowed':False,'sourceWrites':0,'voiceWrites':0,'publicWrites':0,'limits':['Fixed4 pages/25 groups only; no page-wide unclip or arbitrary span/source/output parameter.','Saved structure and zero-padding pixel evidence only, not actual image/MP4/listening/ASR/publication approval.','All92 non-new pages including8 old94carry are preserved, including A11p5 original PNG/ICC and A15p30 old supplemental vector text.','Old source/candidate dependencies, snapshots and selected stable sound/ASR/hold evidence are rechecked, not modified.']};file=write_output(no,'CANDIDATE_STRUCTURAL_REPORT.json',json_bytes(report),h);reports.append({'lessonNo':no,'path':str(file),'sha256':sha(file.read_bytes())})
 recheck(c);summary={'kind':'three_private_additive_candidate_reports_not_approval','reports':reports,'exactNewTargets':4,'sameParentSpanGroups':25,'totalPages':96,'unchangedPages':92,'carryPages':8,'canonicalToOld94DocumentTransferRecomputed':[{'lessonNo':x['lesson'],**x['documentTransfer']}for x in c['lessons']],'old94FilesActuallyRechecked':'the exact three selected complete candidate dependency closures and original aggregate report; no claim that all other31 candidate PDFs were reread','visualReviewPassed':False,'publicationAllowed':False};global_file=OUTPUT/'CANDIDATE_STRUCTURAL_REPORT.json'
 with global_file.open('xb')as f:f.write(json_bytes(summary));f.flush();os.fsync(f.fileno())
 print(json.dumps(summary,ensure_ascii=True))
def main(argv=None):
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--describe',action='store_true');parser.add_argument('--preflight-only',action='store_true');parser.add_argument('--authoring-authorized',action='store_true');parser.add_argument('--attempt',default=ATTEMPT);args=parser.parse_args(argv);mode=validate_invocation(args)
 if mode=='describe':print(json.dumps({'actualPreflightOrAuthorExecuted':False,'fixedAttempt':ATTEMPT,'scope':{n:s['targets']for n,s in SCOPE.items()},'actualBackupReceiptSha256':RECEIPT_SHA,'sourceWritesAllowed':False},ensure_ascii=True));return
 context=preflight()
 if mode=='preflight':print(json.dumps({'readOnly':True,'scope':{n:s['targets']for n,s in SCOPE.items()},'sameParentGroups':25,'baseOnlyFromStagedOld94':True,'pdfFilesWritten':0,'approval':False}));return
 author(context)
if __name__=='__main__':main()

"""Fixed A15 p18/p24 nested-native V4 memory qualification; not a repair.

V2/V3 and both failed attempts remain immutable history. V4 changes only the
parsing of SHA/identity-verified MD bytes to the exact original producer's
universal-newline semantics. The strict V3 native json_safe comparison and all
picture/group/glyph/CTM/clip/source bindings are unchanged.

Only --qualify-a15-addendum reads actual protected inputs and emits new private
JSON/TSV/exact original pictures. No PDF/PPT author, renderer, subprocess, model,
network, production plan, hold or approval writer exists. Old diagnostics remain.
"""
from __future__ import annotations
import argparse,copy,hashlib,importlib.util,io,json,math,re,sys,zipfile
from pathlib import Path
sys.dont_write_bytecode=True
REPO=Path('D:/OneDrive/文档/我的文件/git/TJRAC/仁爱大学物理智能助教')
MATERIAL=REPO/'tmp/physics_courseware_layout_revision_20261024'
BRANCH=MATERIAL/'amendments/A11_A12_A15_tight_edges_20261025'
OLD=BRANCH/'probes/current-baselines-001'
OUT=BRANCH/'probes/a15-nested-qualifier-v4-001'
PREVIOUS_V3=REPO/'tools/qualify_physics_a15_nested_tight_edges_v3.py'
PREVIOUS_V3_SHA='ef10abbca96f7a0ccf29c2e66313f7f93614ef2f9cebe3894115031d791ae364'
MD_DIAGNOSIS=BRANCH/'audits/A15_SOURCE_PAGE_AND_REMAINING_COMPARISONS_DIAGNOSIS_INVENTORY_20261025_001.json'
MD_DIAGNOSIS_SHA='3d7c30387ba023e714f2bb2043c52fb73f5bb7247f35542c98be39b4a8b79888'
PREVIOUS_V2=REPO/'tools/qualify_physics_a15_nested_tight_edges_v2.py'
PREVIOUS_V2_SHA='2d50eff8a92f449df93d1862ed31ac55ac321866e71ed8134dbe4f0f77e45e57'
DIAGNOSIS=BRANCH/'audits/a15_native_resource_difference_pipeline_20261025_001/DIAGNOSIS.json'
DIAGNOSIS_SHA='5f4861513bdf211155c3e4e34635d412950115cbda47195c9f2be099a2ac2214'
BASE=REPO/'tools/probe_physics_four_tight_edges.py'
BASE_SHA='b99d6c242f04cc3e93a180863047d70902850bb63bf418a95929f0cf148a1185'
REPORT_SHA='f9ef830df96280047f930970f03ef58de6e3f975e4b769855ddc449c5f26502f'
SCOPE_SHA='40460c321acbbd981ac345899f9e8cfba04abfbb3d2faec4cd7ba71f5f265c34'
PAGES={18:'2503933028ef68efcd30aad9f10d0725e86c0450cabdac4258120ef844fb5c28',24:'524269a78122e425c3ad15fb90a6450760feebc805690679077559fff5d60642'}
SOURCE_SHA={'lesson.md':'ba8923857a0ac9bca069bece606f558bb3fea7b0b4892b47f5a22e0183a363e2','lesson.pdf':'7d7bbd98b9852ec8f593904c280e57992071acbe8e9932774fcc06e76c9d2a10','lesson.pptx':'fda4200175841a1049defd3da8fefc3d21a2c3755243c8f7237607e8c283765c','逐字稿.md':'cc08c6e0e682a824a268e555502e6daf0a7cd1f68ed8d8a891309bd6790ee524','逐字稿.pdf':'186596b1dd456f58b4f07487bed3bdbcd1d179582f7ed72eab9dd7bb2d87ff48'}
ASSET_SHA={18:'d5b104aa63915bc04bd29ceb145eac062473b962c9f81132fa03d13cef3c81a6',24:'2f559f69f667438e07fe360bfb07fb9ef397745d851180f49ae7b122e2111f5c'}
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,message):
 if not ok:raise ValueError(message)
def exact_int(n):return isinstance(n,int) and not isinstance(n,bool)
def valid_sha(h):return isinstance(h,str) and re.fullmatch('[0-9a-f]{64}',h) is not None
def json_bytes(o):return(json.dumps(o,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode('utf8')
def decode_original_md(raw):
 """Parse only verified bytes with original Path.read_text UTF-8-sig/newline=None semantics.

 No strip, title rewrite, generic JSON normalization, UTF-8 error fallback or
 source re-read is performed. The same TextIOWrapper incremental UTF-8-sig
 decoder and universal-newline reader used by Path.read_text consume only
 the bytes already checked by the physical ledger.
 """
 need(type(raw) is bytes,'verified original MD bytes required')
 with io.TextIOWrapper(io.BytesIO(raw),encoding='utf-8-sig',errors='strict',newline=None) as stream:
  return stream.read()
NATIVE_FIELDS=('allAnnotations','catalogNamesSha256','catalogNamesSemantic','embeddedMp4','physicalFonts','resourceStreams')
def validate_native_representation(current_native,original_native,producer_json_safe):
 """Use only the frozen original producer's byte-preserving JSON projection.
 
 Resource record order, multiplicity, encoded original-name bytes, raw/decoded
 hashes, all six field sets, and JSON value types remain exact. No Counter,
 sorting of arrays, decoding fallback or name-only equivalence is accepted.
 """
 need(isinstance(current_native,dict) and isinstance(original_native,dict) and set(current_native)==set(original_native)==set(NATIVE_FIELDS),'exact six original native ledger fields required')
 need(callable(producer_json_safe),'fixed original producer JSON projection required')
 projected=producer_json_safe(current_native)
 need(isinstance(projected,dict) and set(projected)==set(NATIVE_FIELDS),'producer projected native fields differ')
 need(projected==original_native and json_bytes(projected)==json_bytes(original_native),'original resources/Names/fonts/embedded media differ in exact original producer representation')
 return projected
def validate_group_tree(groups):
 need(isinstance(groups,list) and groups,'actual native q/Q tree missing')
 need(all(isinstance(g,dict) and all(exact_int(g.get(k)) for k in('start','end','depth')) and 0<=g['start']<g['end'] and g['depth']>0 and valid_sha(g.get('operationsSha256')) and isinstance(g.get('nativeGlyphText'),str) for g in groups),'malformed native q/Q group')
 need([g['start']for g in groups]==sorted({g['start']for g in groups}),'duplicate/unordered group starts')
 by_start={g['start']:g for g in groups}
 for g in groups:
  parent=g.get('parentStart')
  if parent is None:need(g['depth']==1,'root depth differs')
  else:
   need(exact_int(parent) and parent in by_start,'unknown/invalid group parent');p=by_start[parent]
   need(p['start']<g['start']<g['end']<p['end'] and g['depth']==p['depth']+1,'crossing/incorrect nested group ancestry')
 for parent in {g.get('parentStart')for g in groups}:
  siblings=[g for g in groups if g.get('parentStart')==parent]
  need(all(a['end']<b['start']for a,b in zip(siblings,siblings[1:])),'overlapping direct sibling groups')
 return by_start
def select_nested_native_boundary_span(groups):
 """The fixed wrapper is structural; no candidate start/end index is supplied."""
 by_start=validate_group_tree(groups);outer=by_start.get(0);wrapper=by_start.get(1)
 need(outer and outer['depth']==1 and outer.get('parentStart') is None,'exact outer root0 required')
 need(wrapper and wrapper['depth']==2 and wrapper.get('parentStart')==0 and wrapper['end']<outer['end'],'exact current main child1 required')
 roots=[g for g in groups if g['depth']==1]
 need(len(roots)==2 and roots[0]['start']==0 and roots[1]['start']==outer['end']+1,'exact separately preserved supplemental root required')
 direct=[g for g in groups if g['depth']==3 and g.get('parentStart')==1]
 q=[g for g in direct if g['nativeGlyphText'].startswith('题目')]
 a=[g for g in direct if g['nativeGlyphText'].startswith('参考答案')]
 need(len(q)==len(a)==1,'unique parent1/depth3 actual native question/answer groups required')
 question,answer=q[0],a[0];need(question['end']<answer['start'],'native question/answer order')
 chosen=[g for g in direct if question['end']<g['start'] and g['end']<answer['start']]
 need(chosen and chosen[0]['start']==question['end']+1 and chosen[-1]['end']==answer['start']-1,'complete native-adjacent diagram interval not proved')
 need(all(a['end']+1==b['start']for a,b in zip(chosen,chosen[1:])),'gap-free whole same-parent siblings required')
 need(all(not any(marker in g['nativeGlyphText']for marker in('题目','参考答案','大学物理'))for g in chosen),'diagram would delete native body/answer/footer marker')
 return {'outerRoot':outer,'mainWrapper':wrapper,'question':question,'answer':answer,'groups':chosen,'supplementalRoots':roots[1:]}
def validate_probe_identity(page,row):
 need(exact_int(page) and page in PAGES,'only exact A15 pages18/24')
 need(row.get('courseId')=='dawua' and row.get('lessonNo')==15 and row.get('page')==page and row.get('pageCount')==33,'foreign course/lesson/page scope')
 need(row.get('pdfSha256')==SOURCE_SHA['lesson.pdf'] and row.get('pptxSha256')==SOURCE_SHA['lesson.pptx'] and row.get('glyphModelError') is None,'fixed PDF/PPT/exact glyph baseline differs')
 src=row.get('sourcePage',{});assets=src.get('assets',[])
 need(src.get('page')==page and src.get('pageCount')==33 and src.get('role')=='题目与参考答案' and len(assets)==1 and assets[0].get('relative')==f'assets/page-{page:02d}.svg' and assets[0].get('sha256')==ASSET_SHA[page],'unique fixed original MD SVG binding differs')
 need(valid_sha(row.get('contentDecodedSha256')) and valid_sha(row.get('allOperationsSha256')) and valid_sha(row.get('glyphRecordsSha256')) and valid_sha(row.get('slidePartSha256')),'original operation/glyph/PPT part SHA missing')
 return True
def strip_extracted(value):
 if isinstance(value,dict):return{k:strip_extracted(v)for k,v in value.items()if k!='extractedPath'}
 if isinstance(value,list):return[strip_extracted(x)for x in value]
 return value
def preserved_supplemental_sequence(ops,start,end,roots,op_sha):
 need(exact_int(start) and exact_int(end) and 0<=start<=end<len(ops),'invalid whole interval')
 outside=ops[:start]+ops[end+1:];proof=[]
 for g in roots:
  need(g.get('depth')==1 and g.get('parentStart') is None and end<g['start']<g['end']<len(ops),'supplement is not wholly outside the main target')
  adjusted=g['start']-(end-start+1);count=g['end']-g['start']+1
  need(outside[adjusted:adjusted+count]==ops[g['start']:g['end']+1] and op_sha(outside[adjusted:adjusted+count])==g['operationsSha256'],'outside supplemental root operator sequence differs')
  proof.append({k:g[k]for k in('start','end','depth','parentStart','operationsSha256','nativeGlyphText')})
 return outside,proof
def emit(rel,data):
 need(isinstance(rel,str) and not Path(rel).is_absolute() and all(x not in('','.','..')for x in rel.replace('\\','/').split('/')),'unsafe new diagnostic relative path')
 target=OUT/rel;need(target.suffix in('.json','.tsv','.svg','.png','.jpg','.jpeg'),'not an allowed diagnostic output')
 need(OUT.resolve()==MATERIAL.resolve()/OUT.relative_to(MATERIAL) and target.resolve()==OUT.resolve()/rel,'diagnostic physical alias')
 target.parent.mkdir(parents=True,exist_ok=True)
 with target.open('xb')as f:f.write(data)
 return{'path':str(target),'sha256':sha(data),'bytes':len(data)}
def load_base():
 need(sha(BASE.read_bytes())==BASE_SHA,'frozen four-page probe changed');s=importlib.util.spec_from_file_location('frozen_four_tight_edges_pure_only',BASE);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def qualify_nested_row(row,reader,base,q):
 from pypdf.generic import ContentStream
 p,v=q.p,q.v;page=reader.pages[row['page']-1];cs,fonts,glyphs,_=p.proof.page_model(page,reader);ops=cs.operations
 need(q.op_sha(ops)==row['allOperationsSha256'] and sha(page.get_contents().get_data())==row['contentDecodedSha256'] and sha(p.json_bytes(glyphs))==row['glyphRecordsSha256'],'actual current content/op/glyph SHA differs')
 actual_groups,actual_siblings=p.group_rows(ops,glyphs);need(actual_groups==row['qGroups'] and actual_siblings==row['directSiblingSets'],'actual original q/Q/native group tree differs from frozen probe')
 selection=select_nested_native_boundary_span(actual_groups);selected=selection['groups'];start,end=selected[0]['start'],selected[-1]['end']
 for g in selected:need(q.op_sha(ops[g['start']:g['end']+1])==g['operationsSha256'],'whole direct sibling SHA differs');base.audit_block(ops[g['start']:g['end']+1])
 raw=Path(row['sourcePage']['assets'][0]['path']).read_bytes();need(sha(raw)==ASSET_SHA[row['page']],'complete original MD SVG drift')
 pic,variant,binding,frame=base.select_source_bound_picture(row['pictures'],raw,lambda x:Path(x['extractedPath']).read_bytes(),q.exact_source_outline)
 generic=p.qualify_explicit_span((start,end,pic['pictureIndex']),row,ops,fonts,glyphs);need(generic['status']=='structurally_eligible_only_not_repair_approval' and generic['errors']==[],'strict old full-sibling/native/image/shape guard rejected '+str(generic['errors']))
 states=v.graphics_before_every_op(ops);before={'matrix':list(states[start]['matrix']),'clipPt':states[start]['clipPt'],**q.path_state(ops,start)};after={'matrix':list(states[end+1]['matrix']),'clipPt':states[end+1]['clipPt'],**q.path_state(ops,end+1)}
 need(before==after and not(before['pendingPath']or before['pendingClip']or before['openTextObjects']),'inherited CTM/clip/text/path boundary changed')
 outside,supplemental=preserved_supplemental_sequence(ops,start,end,selection['supplementalRoots'],q.op_sha);trial=ContentStream(None,None);trial.operations=outside;kept=q.strip_op([g for g in glyphs if not start<=g['op']<=end]);actual,text=p.proof.glyph_model(trial,fonts);need(q.strip_op(actual)==kept,'all retained native glyph bytes/font states differ')
 envelopes=v.old_clip_envelopes(page,reader,{'candidate':{'groups':selected}})
 return{'courseId':'dawua','lessonNo':15,'page':row['page'],'status':'structurally_eligible_only_not_repair_approval','errors':[],'selectionMethod':'unique_actual_native_parent1_depth3_question_answer_whole_gap_free_direct_siblings_not_bbox_or_explicit_span','originalNestedWrapper':{k:selection[k]for k in('outerRoot','mainWrapper','question','answer')},'candidateInclusiveSpan':[start,end],'exactDirectSiblingGroups':[{k:g[k]for k in('start','end','depth','parentStart','operationsSha256')}for g in selected],'diagramPictureIndex':pic['pictureIndex'],'diagramPictureIndexOneBased':pic['pictureIndex']+1,'completeOriginalPptxPicture':pic,'completeOriginalPptxSvg':variant,'sourceToOutlinedBinding':binding,'rawSourceSvg':row['sourcePage']['assets'][0],'extraPptPicturesNotSelected':[x for x in row['pictures']if x['pictureIndex']!=pic['pictureIndex']],'oldClipEnvelopes':envelopes,'originalPptFramePt':frame,'futureZeroPaddingPixelScope':base.zero_padding_union(envelopes,frame),'spanBoundaryGraphicsStateBefore':before,'spanBoundaryGraphicsStateAfter':after,'retainedNativeGlyphRecordsSha256':sha(p.json_bytes(kept)),'retainedNativeGlyphCount':len(kept),'retainedNativeText':text,'removedNativeGlyphText':generic['removedNativeGlyphText'],'preservedOutsideOperationsSha256':q.op_sha(outside),'preservedOutsideOperationCount':len(outside),'preservedEntireSupplementalRoots':supplemental,'inMemoryAllOutsideNativeGlyphBytesFontStateAndSupplementalOperatorsExact':True,'originalPageBaseline':row['originalPageBaseline'],'pdfSha256':row['pdfSha256'],'pptxSha256':row['pptxSha256'],'slidePart':row['slidePart'],'slidePartSha256':row['slidePartSha256'],'contentDecodedSha256':row['contentDecodedSha256'],'allOperationsSha256':row['allOperationsSha256'],'originalAllGlyphRecordsSha256':row['glyphRecordsSha256'],'donorGenerated':False,'savedPdfPreservationProved':False,'repairApproval':False,'publicationAllowed':False}
def main(argv=None):
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--qualify-a15-addendum',action='store_true');args=parser.parse_args(argv)
 if not args.qualify_a15_addendum:print(json.dumps({'actualQualificationExecuted':False,'oldReportSha256':REPORT_SHA,'onlyPages':[18,24],'output':str(OUT),'pdfAuthorAllowed':False},ensure_ascii=True));return
 need(not OUT.exists() and not OUT.is_symlink() and not getattr(OUT,'is_junction',lambda:False)(),'fresh fixed V4 output required; no overwrite/resume');need(OUT.resolve()==MATERIAL.resolve()/OUT.relative_to(MATERIAL),'fixed output parent alias')
 base=load_base();ledger=base.ProtectedLedger();ledger.read(BASE,BASE_SHA);ledger.read(Path(__file__));ledger.read(PREVIOUS_V2,PREVIOUS_V2_SHA);ledger.read(PREVIOUS_V3,PREVIOUS_V3_SHA);ledger.read(DIAGNOSIS,DIAGNOSIS_SHA);ledger.read(MD_DIAGNOSIS,MD_DIAGNOSIS_SHA)
 report_file=OLD/'structural_qualification_report.json';old=json.loads(ledger.read(report_file,REPORT_SHA));need(old.get('exactTargetPageCount')==4 and old.get('exactEligiblePageCount')==2 and old.get('candidateCreated') is False and old.get('pdfFilesWritten')==0,'wrong actual historical partial report')
 scope_file=BRANCH/'FOUR_TIGHT_EDGES_PROBE_SCOPE.json';base.validate_scope(json.loads(ledger.read(scope_file,SCOPE_SHA)));need(old['scope']['sha256']==SCOPE_SHA and old['toolSha256']==BASE_SHA,'old actual report/scope/code binding differs')
 for f in old['protectedInputs']:
  ledger.read(Path(f['path']),f['sha256']);need(ledger.files[f['path']]==f,'old probe protected byte/physical identity drift')
 for f,h in base.PURE_PINS:ledger.read(f,h)
 q=base.load_exact(base.QFILE,base.QSHA,'frozen_nested_A15_source_binding_helpers_only');p,v=q.p,q.v
 lesson=[l for l in old['lessons']if l['courseId']=='dawua' and l['lessonNo']==15];need(len(lesson)==1,'fixed old A15 row missing');lesson=lesson[0];core=lesson['currentCanonicalSourceHashes'];need(set(core)==set(SOURCE_SHA) and all(core[n]['sha256']==h for n,h in SOURCE_SHA.items()),'fixed five current source baselines differ')
 source=Path(core['lesson.pdf']['path']).parent;need(source.name=='15_磁感应强度与磁通量' and source.parent==base.PUBLIC/'大学物理A和B/大学物理A' and all(Path(core[n]['path'])==source/n for n in SOURCE_SHA),'fixed current A15 source paths differ')
 for n,h in SOURCE_SHA.items():ledger.read(source/n,h)
 pages=[r['page']for r in lesson['pages']];need(pages==[18,24] and all(r['qualification']['status']=='needs_manual_review' for r in lesson['pages']),'original two needs_manual diagnostics must remain historical')
 whole_ref=lesson['wholeCurrentPageLedger'];whole=json.loads(ledger.read(Path(whole_ref['path']),whole_ref['sha256']));native_ref=lesson['nativeResourcesMedia'];original_native=json.loads(ledger.read(Path(native_ref['path']),native_ref['sha256']));display_ref=lesson['correctPptDisplayOrder'];display=json.loads(ledger.read(Path(display_ref['path']),display_ref['sha256']))
 from pypdf import PdfReader
 from pypdf.generic import DictionaryObject
 reader=PdfReader(source/'lesson.pdf');need(not reader.is_encrypted and len(reader.pages)==33,'current complete PDF scope differs');annotations=p.proof.annotation_proof(reader);current_whole=[]
 for no,page in enumerate(reader.pages,1):
  cs,fonts,glyphs,text=p.proof.page_model(page,reader);current_whole.append({'page':no,'contents':p.proof.page_streams(page),'allOperationsSha256':q.op_sha(cs.operations),'boxes':v.page_boxes(page),'resourcesSemanticSha256':p.proof.fingerprint(page.get('/Resources',DictionaryObject())),'resourceNamesLedger':v.original_resource_ledger(page),'nativeGlyphRecordsSha256':sha(p.json_bytes(glyphs)),'nativeGlyphText':text,'glyphCount':len(glyphs),'annotations':annotations[no-1]})
 need(current_whole==whole,'all33 original page streams/boxes/resources/native/fonts/annotations differ')
 current_native={'allAnnotations':annotations,'catalogNamesSha256':p.proof.fingerprint(reader.trailer['/Root'].get('/Names',DictionaryObject())),'catalogNamesSemantic':p.proof.semantic(reader.trailer['/Root'].get('/Names',DictionaryObject())),'embeddedMp4':v.previous.embedded_mp4_ledger(reader),'physicalFonts':v.previous.source_font_ledger(reader),'resourceStreams':p.proof.resource_streams(reader)};current_native=validate_native_representation(current_native,original_native,p.json_safe);whole_out=emit('all33_original_page_baseline_rechecked.json',p.json_bytes(current_whole));native_out=emit('original_resources_media_rechecked.json',p.json_bytes(current_native));md=decode_original_md(ledger.read(source/'lesson.md',SOURCE_SHA['lesson.md']));materials={f['relative']:f for f in lesson['historicalMaterialClosure']};results=[]
 with zipfile.ZipFile(source/'lesson.pptx')as z:
  need(len(z.namelist())==len(set(z.namelist())),'duplicate PPT part');package={n:z.read(n)for n in z.namelist()if not n.startswith('ppt/media/')};order=p.slides_in_order(package);need(order==display['orderedParts'] and len(order)==33 and sha(package['ppt/presentation.xml'])==display['presentationSha256'] and sha(package['ppt/_rels/presentation.xml.rels'])==display['presentationRelsSha256'],'actual PPT display order identity differs')
  for page,digest in PAGES.items():
   old_row=next(r for r in lesson['pages']if r['page']==page);probe_file=OLD/f'A15/p{page:03d}/probe.json';need(Path(old_row['probe']['path'])==probe_file and old_row['probe']['sha256']==digest,'old page probe ref differs');row=json.loads(ledger.read(probe_file,digest));validate_probe_identity(page,row)
   source_page=p.source_page(md,page,source,materials);need(source_page==row['sourcePage'],'actual complete MD original figure differs');ledger.read(Path(source_page['assets'][0]['path']),ASSET_SHA[page]);part=order[page-1];need(part==row['slidePart'] and sha(package[part])==row['slidePartSha256'],'actual slide display-part differs');actual_pictures=p.picture_rows(z,package,part,p.parse(package[part]),OUT/f'p{page:03d}',OUT);need(strip_extracted(actual_pictures)==strip_extracted(row['pictures']),'actual original pictures/variants/frame/relationships differ')
   for picture in row['pictures']:
    for asset in picture['variants']:ledger.read(Path(asset['extractedPath']),asset['sha256'])
   for picture in actual_pictures:
    for asset in picture['variants']:ledger.read(Path(asset['extractedPath']),asset['sha256'])
   current_row=copy.deepcopy(row);current_row['pictures']=actual_pictures
   try:result=qualify_nested_row(current_row,reader,base,q)
   except(ValueError,KeyError,IndexError,StopIteration)as e:result={'courseId':'dawua','lessonNo':15,'page':page,'status':'needs_manual_review','errors':[type(e).__name__+': '+str(e)],'repairApproval':False,'publicationAllowed':False}
   result['historicalOriginalNeedsManualProbe']={'path':str(probe_file),'sha256':digest};results.append(result);emit(f'p{page:03d}/qualification_addendum.json',p.json_bytes(result))
 protected=ledger.finish();eligible=sum(r['status']=='structurally_eligible_only_not_repair_approval'for r in results);report={'schemaVersion':1,'kind':'A15_nested_native_tight_edge_V4_readonly_memory_qualification_addendum_not_repair_approval','previousV2Tool':{'path':str(PREVIOUS_V2),'sha256':PREVIOUS_V2_SHA},'previousV3Tool':{'path':str(PREVIOUS_V3),'sha256':PREVIOUS_V3_SHA},'markdownRepresentationDiagnostic':{'path':str(MD_DIAGNOSIS),'sha256':MD_DIAGNOSIS_SHA},'markdownInputPolicy':'actual raw MD SHA and physical identity checked by ledger before strict UTF-8-sig decoding and Python universal-newline parsing exactly as original Path.read_text; no strip/title rewrite or raw-source mutation','representationDiagnostic':{'path':str(DIAGNOSIS),'sha256':DIAGNOSIS_SHA},'nativeRepresentationPolicy':'exact_pinned_original_producer_json_safe_all_six_fields_original_array_order_and_original_bytes_not_counter_equivalence','oldFourPageReport':{'path':str(report_file),'sha256':REPORT_SHA},'oldFourPageScope':{'path':str(scope_file),'sha256':SCOPE_SHA},'oldPartialReportAndTwoNeedsManualEntriesUnmodified':True,'otherTwoOldQualifiedPagesNotRequalified':[{'lessonNo':11,'page':27},{'lessonNo':12,'page':24}],'toolSha256':sha(Path(__file__).read_bytes()),'baseTool':{'path':str(BASE),'sha256':BASE_SHA},'courseId':'dawua','lessonNo':15,'scopePages':[18,24],'sourceHashes':core,'pages':results,'exactTargetPageCount':2,'exactEligiblePageCount':eligible,'exactDirectSiblingGroupCount':sum(len(r.get('exactDirectSiblingGroups',[]))for r in results),'all33PageBaselineRechecked':whole_out,'originalNativeResourcesMediaRechecked':native_out,'protectedInputs':protected,'allProtectedInputHashesAndPhysicalIdentitiesRecheckedUnchanged':True,'pdfFilesWritten':0,'pptxFilesWritten':0,'candidateCreated':False,'pixelProofPerformed':False,'visualReviewPerformed':False,'repairApproval':False,'productionApproval':False,'publicationAllowed':False,'freshCurrentDualBackupStillRequiredBeforeFutureAuthor':True,'limitations':['This is an additive nested-parent structural qualification only. The old f9ef report, original A15 needs_manual entries and V2/V3 attempts remain immutable history.','No donor, saved PDF preservation, zero-padding pixel proof, repaired-page/new-MP4 viewing or production acceptance occurs. A Form/Image donor still needs its distinct reviewed route; no-XObject has not been preapproved for a nonexistent donor.','All supplemental outside roots, extra PPT notation pictures and native glyph/font/CTM/clip/resource/media records must remain exact in any future author and its real output checks.']};ref=emit('A15_NESTED_QUALIFICATION_V4_ADDENDUM.json',p.json_bytes(report));print(json.dumps({'report':ref,'pages':2,'eligible':eligible,'directSiblingGroups':report['exactDirectSiblingGroupCount'],'pdfFilesWritten':0,'productionApproval':False},ensure_ascii=True));need(eligible==2,'new private diagnostics preserved: one or both A15 pages remain needs_manual_review')
if __name__=='__main__':main()

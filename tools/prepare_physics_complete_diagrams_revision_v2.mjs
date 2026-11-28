// V2: strict old/current baseline before every prepare/preflight/init.
// V1 (1d78c13c...) remains unchanged; only the new module may initialize.
// Fixed three-lesson private metadata preparation only. No source/voice/ASR,
// renderer, publication, index, hold-resolution or production worker action.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,hashFile,loadProductionPlan,validatePlanShape,validateNarrationBundle} from './full_physics_production_plan.mjs';
import {physicalRoot,readExactFile,assertDisjointRealOutput,writeIndependentFiles} from './prepare_physics_layout_revision.mjs';
import {PI_ROOT,LAYOUT_ROOT,A02_ROOT,EVIDENCE_ROOT,MATERIAL_ROOT,RECEIPT,PDF_SHAS,PLAN_PINS,validateReceipt} from './stage_physics_complete_diagrams_materials.mjs';

const SELF=fileURLToPath(import.meta.url);
export const COMPLETE_DIAGRAMS_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');
export const REVISION_ID='physics-layout-complete-diagrams-20261025';
export const MANIFEST_FILE=path.join(COMPLETE_DIAGRAMS_ROOT,'complete_diagrams_manifest.json');
export const SELECTION_FILE=path.join(COMPLETE_DIAGRAMS_ROOT,'release_selection.json');
export const BACKUP_RECEIPT_SHA='b7073c0f5e3d7e13e5b428cff3aaf8e3d63798fda91b6e55d6924fd7d1832148';
export const BASE_PLAN_SHA='7d57824def6495d0fc8fa4955519821b6b19801dd2b2528c3af6d20e3261f177';
export const BASE_MANIFEST_SHA='8c31fef5cb89560c6640abd9e9a47f6decb9adb8eeb219bd66dbc377fcccc0e5';
export const BASE_SELECTION_SHA='46d12cd6b1766982ba5c524111764198119840c227fcda3586c1af3ff471561d';
const LAYOUT_PLAN_SHA='5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09';
const STATIC_DIR=path.join(EVIDENCE_ROOT,'audits/three_late_candidates_static_pipeline_20261025_001');
export const STATIC_QA=Object.freeze({path:path.join(STATIC_DIR,'ACTUAL_STATIC_OBSERVATIONS.json'),sha256:'51ee718cd0a7c59baa0feb10b5642e6c519cc1d4fbb18315839324bfc636e6ed'});
export const DESIGN=Object.freeze({path:path.join(EVIDENCE_ROOT,'design/A01_A02_A04_COMPLETE_DIAGRAMS_ADDITIVE_PRODUCTION_DESIGN_INVENTORY_20261025_001.md'),sha256:'959b3620251f7f17c22c48b6c028f3e62f3a5d9c53c398f62c55873a2a367efe'});
export const CANDIDATES=Object.freeze([
 {lessonNo:1,pages:31,segments:82,targets:[18,22,25],carry:[14,16,28],attempt:'a01-a02-a04-complete-diagrams-001',pdf:'48f8b7d1271bd3256917acf352a778c1f6f8a31cc2e38e442a3a759851b499c9',report:'4a236d9966de32ce0a72afc9a6f8354579ab709d1712923279eeaefbbdc7f62e'},
 {lessonNo:2,pages:34,segments:92,targets:[17,19,21,25],carry:[13,28],attempt:'a02-a04-complete-diagrams-form-002',pdf:'3a7246fd9ef3e29ff1d54ac06e4f6ba8bcf778d697d345f9522814db7a86ac44',report:'5afe5ce8349d10f3a17a8aba20d299b2dc2a7e5eb93dd94f05a6607a4aca6820'},
 {lessonNo:4,pages:34,segments:81,targets:[13,15],carry:[19],attempt:'a02-a04-complete-diagrams-form-002',pdf:'7c91c815c5a33467616c946eff38883e5ce25e104497ee424526bc6ed0419926',report:'a9d82dccf9a4a40a111ca00b9238f497c461ddcac79acfdce60370205660b359'}
].map(r=>Object.freeze({...r,targets:Object.freeze(r.targets),carry:Object.freeze(r.carry)})));
const FIXED_INDEXES=[...COURSES.map(c=>path.join(PUBLIC_ROOT,c.relativeDirectory,'教学视频_课次索引.md')),path.join(PUBLIC_ROOT,'大学物理2AB_教学视频总索引.md')];
const SOURCE_KEYS={'lesson.md':'lesson_markdown','lesson.pdf':'pdf','lesson.pptx':'powerpoint','逐字稿.md':'script_markdown','逐字稿.pdf':'script_pdf'};
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o),ref=(p,h,b)=>({path:p,sha256:h,...(b===undefined?{}:{bytes:b})});
const need=(ok,message)=>{if(!ok)throw Error('Complete diagrams preparation: '+message);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const digest=h=>typeof h==='string'&&/^[0-9a-f]{64}$/u.test(h);
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const selected=l=>l.courseId==='dawua'&&[1,2,4].includes(l.lessonNo);
const work=no=>path.join(COMPLETE_DIAGRAMS_ROOT,'dawua',`lesson${String(no).padStart(2,'0')}`);
function noErrors(o,label){need(o&&typeof o==='object'&&!Array.isArray(o),label+' object missing');for(const n of ['errors','unresolvedErrors'])if(Object.hasOwn(o,n))need(Array.isArray(o[n])&&o[n].length===0,label+' error/type');need(o.passed!==false,label+' failed');}
function candidateRefs(s){const d=path.join(EVIDENCE_ROOT,'candidates',s.attempt,`A${String(s.lessonNo).padStart(2,'0')}`);return {pdf:ref(path.join(d,'lesson.pdf'),s.pdf),structuralReport:ref(path.join(d,'CANDIDATE_STRUCTURAL_REPORT.json'),s.report),staticQa:clone(STATIC_QA)};}
export function parseCompleteDiagramsArguments(args){need(args.length<=1&&args.every(a=>['--preflight','--init'].includes(a)),'only default/--preflight or explicit private --init');return {init:args.includes('--init')};}

export function validateCompleteCandidateEvidence(reports,qa){
 need(Array.isArray(reports)&&same(reports.map(r=>r.lessonNo),[1,2,4]),'exact three saved reports required');
 need(qa?.schemaVersion===1&&qa.kind==='three_complete_diagrams_candidate_actual_static_review_not_production_visual'&&qa.candidateOnly===true&&qa.passed===true&&typeof qa.reviewer==='string'&&qa.reviewer.trim()&&qa.all99PagesActuallyViewed===true&&qa.all26ContactSheetsActuallyViewed===true&&qa.all15CompleteOriginalComparisonImagesActuallyViewed===true&&qa.newTargetPageCount===9&&qa.carriedForwardPageCount===6,'actual complete static review missing');
 need(qa.wholeVideoReviewed===false&&qa.newProductionVisualReviewCreated===false&&qa.holdResolved===false&&qa.sourceCommitPerformed===false&&qa.publicationAllowed===false&&qa.productionFilesWritten===0&&qa.candidateDirectoriesWritten===0&&qa.ttsCalls===0,'static QA relabeled production approval');noErrors(qa,'static QA');
 need(same(qa.lessons?.map(l=>l.lessonNo),[1,2,4]),'static lesson scope differs');
 for(const [i,s]of CANDIDATES.entries()){
  const r=reports[i],q=qa.lessons[i],pins=candidateRefs(s);
  need(r.kind===(s.lessonNo===1?'late_complete_diagrams_private_candidate_not_approval':'late_six_complete_diagrams_vector_form_private_candidate_not_approval')&&same(r.author,{path:path.resolve(s.lessonNo===1?'tools/repair_physics_late_caption_candidates.py':'tools/repair_physics_late_caption_candidates_form.py'),sha256:s.lessonNo===1?'af3b0d4538eacc822ddcfcb715c862d1ce11a038edb222839c94c637593895a2':'7bcaa58ed62d7a67d5b10e48408fd3d29b607400fafd93218b56744a137b5d23'}),'exact actual candidate author/route differs');
  need(r.schemaVersion===1&&r.courseId==='dawua'&&r.currentBaselinePdfSha256===PDF_SHAS[s.lessonNo]&&r.pageCount===s.pages&&same(r.deltaTargetPages,s.targets)&&same(r.carriedForwardTargets,s.carry),'candidate scope/current baseline differs');
  need(same(r.candidatePdf,pins.pdf)&&same(r.actualBackupReceipt,ref(RECEIPT,BACKUP_RECEIPT_SHA))&&r.allProtectedInputsRehashedUnchanged===true&&r.visualReviewPassed===false&&r.holdResolved===false&&r.publicationAllowed===false&&r.publicWrites===0&&r.ttsCalls===0,'actual structural evidence/provenance differs');
  need(r.structural?.allNonTargetIncludingCarryExact===true&&r.structural.originalPageBoxesPresenceAnnotationsCatalogFontsMediaRetained===true&&same(r.structural.pages?.map(p=>p.page),s.targets),'native/non-target structure incomplete');
  need(same(r.targetPixelProofs?.map(p=>p.page),s.targets)&&r.targetPixelProofs.every(p=>p.proof?.changedOutsideOldClipUnionNewFrame===0&&p.proof.addedPaddingPixels===0)&&same(r.carryPixelProofs?.map(p=>p.page),s.carry)&&r.carryPixelProofs.every(p=>p.changedPixels===0&&p.humanViewed===false),'exact target/carry pixel evidence differs');
  need(same(q.candidatePdf,{path:path.relative(path.resolve('.'),pins.pdf.path).split(path.sep).join('/'),sha256:pins.pdf.sha256})&&same(q.structuralReport,{path:path.relative(path.resolve('.'),pins.structuralReport.path).split(path.sep).join('/'),sha256:pins.structuralReport.sha256})&&q.courseId==='dawua'&&same(q.actuallyViewedPages,Array.from({length:s.pages},(_,j)=>j+1))&&same(q.newTargets,s.targets)&&same(q.carriedForwardTargets,s.carry)&&same(q.actuallyViewedOriginalComparisonPages,[...s.targets,...s.carry]),'actual per-lesson viewing/candidate bindings differ');
  need(Array.isArray(q.observations)&&[...s.targets,...s.carry].every(p=>q.observations.some(o=>o.page===p&&typeof o.observation==='string'&&o.observation.trim())),'target/carry actual observations missing');for(const o of q.observations)noErrors(o,'observation');
  if(s.lessonNo!==1)need(r.fixed87FormScopeNotExtended===true&&r.failedAttempt001Unchanged===true&&r.allDonorFormsSavedRawDecodedGroupResourcesExact===true&&same(r.donors?.map(d=>d.page),s.targets)&&r.donors.every(d=>d.proof?.fixedSixPageScopeOnly===true&&d.proof.imagesForbidden===true&&d.proof.fontsForbidden===true&&d.proof.formsFlattened===false&&d.proof.allResourcesIncludingUnusedAudited===true&&d.proof.allPaintExplicitlyOrImplicitlyFrameClipped===true&&(d.proof.formCount===0?d.proof.route==='strict-no-XObject-original-outlined-SVG':d.savedPdfFormPreservation?.allDonorFormResourcesRetainedRawDecodedAndGroupExact===true&&d.immediateMergedFormPreservation?.allDonorFormResourcesRetainedRawDecodedAndGroupExact===true)),'saved strict six-Form evidence incomplete');
 }
 return true;
}
export function validateCompleteSelection(base,selection,planSha,manifestSha,rows){
 need(base?.lessons?.length===56&&selection?.lessons?.length===56&&base.fallbackAllowed===false&&selection.fallbackAllowed===false,'fixed56 no fallback');
 need(selection.revisionId===REVISION_ID&&same(selection.baseReleaseSelection,ref(path.join(A02_ROOT,'release_selection.json'),BASE_SELECTION_SHA))&&selection.newProductionPlanSha256===planSha&&same(selection.manifest,ref(MANIFEST_FILE,manifestSha)),'new fixed selection binding');
 for(let i=0;i<56;i++){
  const old=base.lessons[i],row=rows.find(r=>r.key===old.key),actual=selection.lessons[i];
  const expected=row?{...clone(old),selected:'complete-diagrams',selectedRoot:COMPLETE_DIAGRAMS_ROOT,selectedPlanSha256:planSha,selectedWorkDirectory:work(old.lessonNo),sourceHashes:clone(row.futureSourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:old;
  need(same(expected,actual),'selection changed beyond exact three overrides');
 }
 need(selection.lessons.filter(l=>l.selected==='pi').length===18&&selection.lessons.filter(l=>l.selected==='layout').length===35&&selection.lessons.filter(l=>l.selected==='complete-diagrams').length===3,'exact18/35/3 selection routing');return true;
}

export function buildCompleteDiagramsArtifacts(input){
 const {baseAmendment,layoutContext,backup,reports,qa,rawBundles,visualSnapshots,historicalIndexes,toolSha256}=input;
 need(baseAmendment?.newContext?.planSha256===BASE_PLAN_SHA&&baseAmendment.manifestSha256===BASE_MANIFEST_SHA&&baseAmendment.selectionSha256===BASE_SELECTION_SHA&&at(baseAmendment.newContext.root,A02_ROOT)&&layoutContext?.planSha256===LAYOUT_PLAN_SHA&&at(layoutContext.root,LAYOUT_ROOT),'fixed historical contexts');
 need(backup?.sha256===BACKUP_RECEIPT_SHA&&at(backup.path,RECEIPT),'exact double backup');validateReceipt(backup.receipt);validateCompleteCandidateEvidence(reports,qa);need(digest(toolSha256),'self code binding');
 validatePlanShape(baseAmendment.newContext.plan,A02_ROOT);validatePlanShape(layoutContext.plan,LAYOUT_ROOT);
 const plan=clone(baseAmendment.newContext.plan),inventory=clone(baseAmendment.newContext.inventory);
 plan.inventory.path=path.join(COMPLETE_DIAGRAMS_ROOT,'course_inventory.json');
 for(const c of plan.courses)c.workDirectory=path.join(COMPLETE_DIAGRAMS_ROOT,c.id);
 for(const l of plan.lessons){l.workDirectory=path.join(COMPLETE_DIAGRAMS_ROOT,l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}`);l.reviewedNarrationFile=path.join(COMPLETE_DIAGRAMS_ROOT,'reviewed_narration',l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}.json`);if(selected(l))l.sourceHashes['lesson.pdf'].sha256=CANDIDATES.find(s=>s.lessonNo===l.lessonNo).pdf;}
 for(const r of inventory.lessons)if(r.course==='大学物理A'&&[1,2,4].includes(r.lesson_order)){const s=CANDIDATES.find(s=>s.lessonNo===r.lesson_order);r.source_sha256[SOURCE_KEYS['lesson.pdf']]=s.pdf;r.complete_diagrams_revision={revision_id:REVISION_ID,changed_core_names:['lesson.pdf'],baseline_pdf_sha256:PDF_SHAS[s.lessonNo],future_pdf_sha256:s.pdf,delta_target_pages:clone(s.targets),carried_forward_targets:clone(s.carry),narration_inventory_text_unchanged:true};}
 inventory.kind='fixed56_complete_diagrams_three_additive_inventory';inventory.production_plan_file=path.join(COMPLETE_DIAGRAMS_ROOT,'production_plan.json');inventory.source_inventory=clone(baseAmendment.newContext.plan.inventory);
 const inventoryBytes=bytes(inventory);plan.inventory.sha256=sha(inventoryBytes);
 const priorMetadata=clone(plan.layoutAmendment);delete plan.layoutAmendment;
 plan.completeDiagramsRevision={schemaVersion:1,kind:'complete-original-diagrams-three-pdf-layout-only',revisionId:REVISION_ID,baseRoot:A02_ROOT,basePlanSha256:BASE_PLAN_SHA,baseManifestSha256:BASE_MANIFEST_SHA,baseSelectionSha256:BASE_SELECTION_SHA,baseAmendmentMetadata:priorMetadata,manifestFile:MANIFEST_FILE,releaseSelectionFile:SELECTION_FILE,changedCoreNames:['lesson.pdf'],scriptBytesUnchanged:true,audioMode:'independent_identical_byte_import_only_no_tts_authorized',onlyInitializedLessons:['dawua-01','dawua-02','dawua-04'],sourceCommitRequired:true,allUpstreamHoldsMustBeInherited:true,newWholeVideoVisualReviewRequired:true,preparationTool:ref(SELF,toolSha256),backupReceipt:ref(RECEIPT,BACKUP_RECEIPT_SHA),staticQa:clone(STATIC_QA),design:clone(DESIGN)};
 validatePlanShape(plan,COMPLETE_DIAGRAMS_ROOT);need(plan.lessons.reduce((n,l)=>n+l.scopePages.length,0)===1699,'exact original1699 pages required');
 const planBytes=bytes(plan),newContext={root:COMPLETE_DIAGRAMS_ROOT,planFile:path.join(COMPLETE_DIAGRAMS_ROOT,'production_plan.json'),plan,planSha256:sha(planBytes),inventory,profile:baseAmendment.newContext.profile};
 const rows=[],outputs=[[plan.inventory.path,inventoryBytes]],activeHolds=[];
 for(const s of CANDIDATES){
  const root=s.lessonNo===2?A02_ROOT:LAYOUT_ROOT,context=s.lessonNo===2?baseAmendment.newContext:layoutContext,l=plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===s.lessonNo),old=context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===s.lessonNo),b=backup.receipt.lessons.find(l=>l.lessonNo===s.lessonNo),raw=rawBundles[s.lessonNo];
  need(old.sourceHashes['lesson.pdf'].sha256===PDF_SHAS[s.lessonNo]&&old.scopePages.length===s.pages&&same(old.sourceHashes,baseAmendment.selection.lessons.find(o=>o.key===key(old)).sourceHashes),'historical selected source differs');
  need(raw&&['spec','sourceReview','narrationReview'].every(n=>Buffer.isBuffer(raw[n])),'three unchanged historical raw files required');
  const bundle=validateNarrationBundle(newContext,l,raw.spec,raw.narrationReview,raw.sourceReview);need(bundle.spec.segments.length===s.segments,'exact unchanged segment count');for(const o of [bundle.source,bundle.review,...bundle.source.pages])noErrors(o,'historical narration');
  const original={spec:ref(path.join(old.workDirectory,'script.json'),sha(raw.spec),raw.spec.length),sourceReview:ref(old.reviewedNarrationFile,sha(raw.sourceReview),raw.sourceReview.length),narrationReview:ref(path.join(old.workDirectory,'narration_review.json'),sha(raw.narrationReview),raw.narrationReview.length)},copied={spec:ref(path.join(l.workDirectory,'script.json'),sha(raw.spec),raw.spec.length),sourceReview:ref(l.reviewedNarrationFile,sha(raw.sourceReview),raw.sourceReview.length),narrationReview:ref(path.join(l.workDirectory,'narration_review.json'),sha(raw.narrationReview),raw.narrationReview.length)};
  const cert={schemaVersion:1,kind:'complete_diagrams_historical_text_review_inheritance_not_new_reading',revisionId:REVISION_ID,key:key(l),courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,scopePages:clone(l.scopePages),oldRoot:root,newRoot:COMPLETE_DIAGRAMS_ROOT,oldProductionPlanSha256:context.planSha256,newProductionPlanSha256:newContext.planSha256,oldFiles:original,copiedFiles:copied,rawScriptBytesUnchanged:true,rawReviewBytesUnchanged:true,inheritedPriorActualTextReview:true,newTextReadingPerformed:false,newListeningPerformed:false,newVisualReviewPerformed:false,newAsrInferencePerformed:false,productionApprovalCreated:false};
  const certBytes=bytes(cert),snapshots=visualSnapshots[s.lessonNo];need(Array.isArray(snapshots)&&snapshots.length>0,'all upstream raw visual evidence required');
  need(new Set(snapshots.map(v=>v.original?.path)).size===snapshots.length,'duplicate original visual snapshots');
  for(const [i,v]of snapshots.entries()){
   const allowed=[PI_ROOT,LAYOUT_ROOT,...(s.lessonNo===2?[A02_ROOT]:[])].map(r=>path.join(r,'dawua',`lesson${String(s.lessonNo).padStart(2,'0')}`));
   need(typeof v.original?.path==='string'&&allowed.some(r=>at(path.dirname(v.original.path),r)||at(path.dirname(v.original.path),path.join(r,'inherited_issues')))&&visualName(path.basename(v.original.path))&&v.original.path.endsWith('.json'),'visual snapshot escaped exact prior lesson namespace');
   need(digest(v.sha256)&&Buffer.isBuffer(v.raw)&&sha(v.raw)===v.sha256&&at(v.path,path.join(l.workDirectory,'inherited_issues',`upstream-${String(i+1).padStart(3,'0')}.json`))&&digest(v.original?.sha256)&&v.original.sha256===v.sha256,'snapshot byte/path binding differs');
  }
  const upstream={};for(const [n,file]of Object.entries({voice:'voice_state.json',audioReceipt:s.lessonNo===2?'audio_amendment_reuse_receipt.json':'audio_reuse_receipt.json',asrCertificate:s.lessonNo===2?'inherited_asr_amendment_certificate.json':'inherited_asr_certificate.json',textInheritance:'inherited_text_review.json',sourceCommitReceipt:'source_commit_receipt.json'})){const filePath=path.join(old.workDirectory,file),f=backup.receipt.protectedFiles.find(f=>at(f.path,filePath));need(f,'upstream stable evidence absent from fixed backup');upstream[n]=ref(f.path,f.sha256,f.bytes);}
  const row={key:key(l),courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,scopePages:clone(l.scopePages),sourceDirectory:l.sourceDirectory,baseSelected:{root,planSha256:context.planSha256,workDirectory:old.workDirectory},baselineSourceHashes:clone(old.sourceHashes),futureSourceHashes:clone(l.sourceHashes),candidate:candidateRefs(s),deltaTargetPages:clone(s.targets),carriedForwardTargets:clone(s.carry),requiredVisualTargets:[...s.targets,...s.carry].sort((a,b)=>a-b),backupMaterials:clone(b.materials),publicSnapshots:clone(b.publicDeliverables),historicalPublicationReceipt:clone(b.publicationReceipt??null),rawText:{original,copied},textInheritance:ref(path.join(l.workDirectory,'inherited_text_review.json'),sha(certBytes)),upstreamEvidence:upstream,rawUpstreamVisualSnapshots:snapshots.map(({raw,...r})=>clone(r)),upstreamHoldSeed:null,activeHoldFile:path.join(l.workDirectory,'visual_review_hold.json'),sourceCommitReceiptFile:path.join(l.workDirectory,'source_commit_receipt.json')};
  const seed={schemaVersion:1,kind:'complete_diagrams_pending_actual_new_video_acceptance_seed',revisionId:REVISION_ID,key:row.key,courseId:l.courseId,lessonNo:l.lessonNo,scopePages:clone(l.scopePages),deltaTargetPages:row.deltaTargetPages,carriedForwardTargets:row.carriedForwardTargets,requiredVisualTargets:row.requiredVisualTargets,newProductionPlanSha256:newContext.planSha256,upstreamRawVisualEvidence:row.rawUpstreamVisualSnapshots,allLaterUpstreamHoldsMustBeEnumerated:true,actualNewMp4Inspected:false,holdResolved:false,publicationApproved:false};
  const seedBytes=bytes(seed);row.upstreamHoldSeed=ref(path.join(l.workDirectory,'inherited_issues','complete_diagrams_hold_seed.json'),sha(seedBytes));rows.push(row);
  for(const n of ['spec','sourceReview','narrationReview'])outputs.push([copied[n].path,raw[n]]);outputs.push([row.textInheritance.path,certBytes],[row.upstreamHoldSeed.path,seedBytes]);for(const v of snapshots)outputs.push([v.path,v.raw]);
 }
 need(Array.isArray(historicalIndexes)&&historicalIndexes.length===4&&same(historicalIndexes.map(x=>x.original.path),FIXED_INDEXES),'only four exact historical indexes may use snapshots');
 for(const [i,v]of historicalIndexes.entries()){const f=backup.receipt.protectedFiles.find(f=>at(f.path,FIXED_INDEXES[i]));need(f&&v.original.sha256===f.sha256&&v.original.bytes===f.bytes&&Buffer.isBuffer(v.raw)&&sha(v.raw)===f.sha256&&at(v.path,path.join(COMPLETE_DIAGRAMS_ROOT,'protected_history',`index-${i+1}.md`)),'historical index snapshot binding');outputs.push([v.path,v.raw]);}
 const manifest={schemaVersion:1,kind:'immutable_three_complete_diagrams_additive_revision_manifest',revisionId:REVISION_ID,productionId:PRODUCTION_ID,newRoot:COMPLETE_DIAGRAMS_ROOT,baseRoot:A02_ROOT,basePlan:ref(baseAmendment.newContext.planFile,BASE_PLAN_SHA),baseManifest:ref(path.join(A02_ROOT,'amendment_manifest.json'),BASE_MANIFEST_SHA),baseSelection:ref(path.join(A02_ROOT,'release_selection.json'),BASE_SELECTION_SHA),newPlan:ref(newContext.planFile,newContext.planSha256),newInventory:ref(plan.inventory.path,plan.inventory.sha256),preparationTool:ref(SELF,toolSha256),authorization:ref(path.join(EVIDENCE_ROOT,'USER_AUTHORIZATION.json'),'6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'),design:clone(DESIGN),baselineBackupReceipt:ref(RECEIPT,BACKUP_RECEIPT_SHA),staticQa:clone(STATIC_QA),rows,historicalIndexSnapshots:historicalIndexes.map(({raw,...r})=>clone(r)),onlyInitializedLessons:rows.map(r=>r.key),other53SelectionObjectsUnchanged:true,scriptBytesUnchanged:true,newTextReadingsClaimed:0,newAsrInferences:0,sourceCommitsCreated:false,visualHoldsResolved:false,productionApprovalsCreated:false,ttsCalls:0,publicWrites:0};
 const manifestBytes=bytes(manifest),manifestSha256=sha(manifestBytes),selection=clone(baseAmendment.selection);
 selection.kind='immutable_exact_56_complete_diagrams_three_additive_release_selection';selection.revisionId=REVISION_ID;selection.baseReleaseSelection=ref(path.join(A02_ROOT,'release_selection.json'),BASE_SELECTION_SHA);selection.newRoot=COMPLETE_DIAGRAMS_ROOT;selection.newProductionPlanSha256=newContext.planSha256;selection.manifest=ref(MANIFEST_FILE,manifestSha256);
 selection.lessons=selection.lessons.map(o=>{const r=rows.find(r=>r.key===o.key);return r?{...o,selected:'complete-diagrams',selectedRoot:COMPLETE_DIAGRAMS_ROOT,selectedPlanSha256:newContext.planSha256,selectedWorkDirectory:work(o.lessonNo),sourceHashes:clone(r.futureSourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:o;});validateCompleteSelection(baseAmendment.selection,selection,newContext.planSha256,manifestSha256,rows);
 for(const r of rows){const b=bytes({schemaVersion:1,kind:'inherited_complete_diagrams_pending_actual_new_video_acceptance',revisionId:REVISION_ID,key:r.key,courseId:r.courseId,lessonNo:r.lessonNo,newProductionPlanSha256:newContext.planSha256,manifest:ref(MANIFEST_FILE,manifestSha256),immutableSeed:r.upstreamHoldSeed,actualNewMp4Inspected:false,holdResolved:false,publicationApproved:false});activeHolds.push({path:r.activeHoldFile,sha256:sha(b),bytes:b});}
 outputs.push([MANIFEST_FILE,manifestBytes],[SELECTION_FILE,bytes(selection)],[newContext.planFile,planBytes]);
 return {baseAmendment,layoutContext,newContext,manifest,manifestSha256,selection,selectionSha256:sha(bytes(selection)),rows,backup,outputs,activeHolds};
}

async function exists(p){try{await fs.lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function roots(){const named=[EVIDENCE_ROOT,PI_ROOT,LAYOUT_ROOT,A02_ROOT,PUBLIC_ROOT,path.resolve('tools'),path.resolve('tmp/physics_teacher_voice_full_2ab_20261024'),path.resolve('tmp/physics_teacher_voice_20261022'),path.resolve('tmp/physics_teacher_voice_20261023'),COMPLETE_DIAGRAMS_ROOT];const result=[];for(const n of named){result.push(n);if(await exists(n))result.push(await fs.realpath(n));}return [...new Set(result)];}
async function fixedReader(){const allowed=await roots();return async(p,h)=>{const root=allowed.find(r=>inside(r,p));need(root,'unapproved immutable evidence root');return readExactFile(root,p,h);};}
async function tree(root,dir){const real=await physicalRoot(root),out=[];async function walk(d){const s=await fs.lstat(d);need(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(d)===path.join(real,path.relative(root,d)),'material directory alias');for(const e of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);need(!e.isSymbolicLink(),'material link');if(e.isDirectory())await walk(f);else{need(e.isFile(),'nonregular material');out.push(path.relative(dir,f));}}}await walk(dir);return out.sort();}
async function independentPair(a,b){const[x,y]=await Promise.all([fs.lstat(a,{bigint:true}),fs.lstat(b,{bigint:true})]);need(x.nlink===1n&&y.nlink===1n&&!(x.dev===y.dev&&x.ino===y.ino)&&await fs.realpath(a)!==await fs.realpath(b),'historical copy inode alias');}
async function loadFixedBase(read){
 for(const[root,name,h]of PLAN_PINS)await read(path.join(root,name),h);
 const newContext=await loadProductionPlan(A02_ROOT),layoutContext=await loadProductionPlan(LAYOUT_ROOT);
 need(newContext.planSha256===BASE_PLAN_SHA&&layoutContext.planSha256===LAYOUT_PLAN_SHA,'base plan drift');
 const manifest=JSON.parse(await read(path.join(A02_ROOT,'amendment_manifest.json'),BASE_MANIFEST_SHA)),selection=JSON.parse(await read(path.join(A02_ROOT,'release_selection.json'),BASE_SELECTION_SHA));
 return {baseAmendment:{newContext,manifest,manifestSha256:BASE_MANIFEST_SHA,selection,selectionSha256:BASE_SELECTION_SHA},layoutContext};
}
function visualName(n){return /visual.*hold|hold.*visual|visual.*review|visual.*resolution|visual.*acceptance|hold_seed|archived.*sentinel/i.test(n);}
async function collectVisual(read,no){const result=[];const rootsForLesson=[PI_ROOT,LAYOUT_ROOT,...(no===2?[A02_ROOT]:[])];for(const root of rootsForLesson){const w=path.join(root,'dawua',`lesson${String(no).padStart(2,'0')}`);for(const d of [w,path.join(w,'inherited_issues')]){if(!await exists(d))continue;await physicalRoot(d);for(const name of (await fs.readdir(d)).sort())if(visualName(name)){need(name.endsWith('.json'),'unknown visual evidence extension');const p=path.join(d,name),b=await read(p),value=JSON.parse(b);need(value&&typeof value==='object'&&!Array.isArray(value),'invalid visual evidence');result.push({original:ref(p,sha(b),b.length),raw:b});}}}need(result.length>0,'raw visual history empty');return result.map((x,i)=>({...x,path:path.join(work(no),'inherited_issues',`upstream-${String(i+1).padStart(3,'0')}.json`),sha256:x.original.sha256}));}
async function readInputs({loading=false}={}){
 const read=await fixedReader(),{baseAmendment,layoutContext}=await loadFixedBase(read),backupBytes=await read(RECEIPT,BACKUP_RECEIPT_SHA),backup={path:RECEIPT,sha256:BACKUP_RECEIPT_SHA,receipt:validateReceipt(JSON.parse(backupBytes))};
 const historicalIndexes=[];
 for(const[i,p]of FIXED_INDEXES.entries()){const f=backup.receipt.protectedFiles.find(f=>at(f.path,p));need(f,'fixed historical index absent');const file=path.join(COMPLETE_DIAGRAMS_ROOT,'protected_history',`index-${i+1}.md`),b=loading?await readExactFile(COMPLETE_DIAGRAMS_ROOT,file,f.sha256):await read(p,f.sha256);need(b.length===f.bytes,'historical index size');historicalIndexes.push({original:ref(p,f.sha256,f.bytes),path:file,sha256:f.sha256,raw:b});}
 const historicalRead=async(p,h)=>{const route=routeCompleteDiagramsEvidenceRead({loading,path:p,sha256:h,historicalIndexes,backup:backup.receipt});return route.kind==='historical-index-bytes'?route.raw:read(route.path,route.sha256);};
 for(const f of backup.receipt.protectedFiles){const b=await historicalRead(f.path,f.sha256);need(b.length===f.bytes,'protected evidence size drift');}
 for(const l of backup.receipt.lessons){
  const expected=l.materials.map(f=>path.normalize(f.relative)).sort();for(const dirname of ['backups','staging'])need(same(await tree(EVIDENCE_ROOT,path.join(MATERIAL_ROOT,dirname,`A${String(l.lessonNo).padStart(2,'0')}`,'materials')),expected),'complete independent material closure differs');
  need(same((await tree(PUBLIC_ROOT,path.join(l.sourceDirectory,'assets'))).map(p=>path.join('assets',p)).sort(),expected.filter(p=>p.startsWith('assets'+path.sep))),'canonical assets file set changed');
  for(const f of [...l.materials,...l.publicDeliverables]){for(const p of [f.backup,f.staging]){const b=await read(p,f.sha256);need(b.length===f.bytes,'backup bytes differ');}await independentPair(f.backup,f.staging);if(f.relative==='lesson.pdf'){const current=sha(await read(f.path));if(loading)classifyCompleteCanonicalPdf(l.lessonNo,current);else validateInitialCompleteCanonicalBaseline(l.lessonNo,current);}else if(!l.publicDeliverables.includes(f)||!loading){const b=await read(f.path,f.sha256);need(b.length===f.bytes,'canonical stable material changed');await independentPair(f.path,f.backup);await independentPair(f.path,f.staging);}}
  if(l.publicDeliverables.length)for(const d of ['backups','staging'])need(same(await tree(EVIDENCE_ROOT,path.join(MATERIAL_ROOT,d,`A${String(l.lessonNo).padStart(2,'0')}`,'public-deliverables')),l.publicDeliverables.map(f=>f.relative).sort()),'historical five-output snapshot closure differs');
 }
 const reports=[];for(const s of CANDIDATES){const p=candidateRefs(s);const pdf=await read(p.pdf.path,p.pdf.sha256);need(pdf.subarray(0,5).toString()==='%PDF-','real candidate PDF missing');reports.push(JSON.parse(await read(p.structuralReport.path,p.structuralReport.sha256)));}
 const qa=JSON.parse(await read(STATIC_QA.path,STATIC_QA.sha256));validateCompleteCandidateEvidence(reports,qa);await read(DESIGN.path,DESIGN.sha256);
 async function verifyRefs(o){if(!o||typeof o!=='object')return;if(path.isAbsolute(o.path||'')&&digest(o.sha256))await historicalRead(o.path,o.sha256);for(const v of Object.values(o))if(v&&typeof v==='object')await verifyRefs(v);}
 for(const r of reports)await verifyRefs(r);for(const r of [qa.structuralAndRenderInventory,qa.originalComparisonInventory]){const file=path.resolve(r.path),b=await read(file,r.sha256);await verifyRefs(JSON.parse(b));}
 const rawBundles={},visualSnapshots={};
 for(const s of CANDIDATES){const context=s.lessonNo===2?baseAmendment.newContext:layoutContext,l=context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===s.lessonNo),raw={};for(const[n,p]of [['spec',path.join(l.workDirectory,'script.json')],['narrationReview',path.join(l.workDirectory,'narration_review.json')]]){const f=backup.receipt.protectedFiles.find(f=>at(f.path,p));need(f,'historical raw absent from fixed backup');raw[n]=await read(p,f.sha256);}const review=JSON.parse(raw.narrationReview);raw.sourceReview=await read(l.reviewedNarrationFile,review.sourceReviewSha256);rawBundles[s.lessonNo]=raw;visualSnapshots[s.lessonNo]=await collectVisual(read,s.lessonNo);}
 return {baseAmendment,layoutContext,backup,reports,qa,rawBundles,visualSnapshots,historicalIndexes,toolSha256:await hashFile(SELF)};
}
// Before a new plan is initialized, no historical substitution is allowed:
// all protected refs (including repeated canonical/public/index refs) are read
// at their CURRENT exact path with the pinned old SHA. Loading an already fixed
// private plan has a distinct archive route; it still grants no commit readiness.
export function routeCompleteDiagramsEvidenceRead({loading,path:p,sha256:h,historicalIndexes,backup}){
 need(typeof loading==='boolean','explicit first-init vs initialized-load mode');
 if(!loading)return {kind:'current-file',path:p,sha256:h};
 const oldIndex=historicalIndexes.find(v=>at(v.original.path,p));if(oldIndex){need(h===oldIndex.sha256,'historical index expected hash');return {kind:'historical-index-bytes',raw:oldIndex.raw};}
 for(const l of backup.lessons){
  const f=l.materials.find(f=>at(f.path,p)&&f.relative==='lesson.pdf');if(f){need(h===f.sha256,'historical source PDF hash');return {kind:'historical-copy',path:f.backup,sha256:h};}
  const pub=l.publicDeliverables.find(f=>at(f.path,p));if(pub){need(h===pub.sha256,'historical public hash');return {kind:'historical-copy',path:pub.backup,sha256:h};}
 }
 return {kind:'current-file',path:p,sha256:h};
}
export function validateInitialCompleteCanonicalBaseline(no,h){
 need(CANDIDATES.some(s=>s.lessonNo===no)&&digest(h)&&h===PDF_SHAS[no],'first prepare/preflight/init requires exact OLD canonical PDF, never candidate SHA or unowned recovery');return 'baseline';
}
export async function prepareCompleteDiagramsRevision({write=false}={}){need(write===false,'API read-only; explicit CLI --init required');return buildCompleteDiagramsArtifacts(await readInputs());}
export async function loadCompleteDiagramsRevision(root=COMPLETE_DIAGRAMS_ROOT){need(at(root,COMPLETE_DIAGRAMS_ROOT),'only fixed complete-diagrams root');await physicalRoot(COMPLETE_DIAGRAMS_ROOT);const r=buildCompleteDiagramsArtifacts(await readInputs({loading:true}));for(const[p,b]of r.outputs)need((await readExactFile(COMPLETE_DIAGRAMS_ROOT,p,sha(b))).equals(b),'immutable three-lesson artifact differs');const newContext=await loadProductionPlan(COMPLETE_DIAGRAMS_ROOT);need(newContext.planSha256===r.newContext.planSha256,'new plan drift');return {...r,newContext};}
export function classifyCompleteCanonicalPdf(no,h){const s=CANDIDATES.find(s=>s.lessonNo===no);need(s&&digest(h)&&(h===PDF_SHAS[no]||h===s.pdf),'canonical PDF third/unapproved hash');return h===PDF_SHAS[no]?'baseline':'amended';}
export function validateCompleteCommitEvidence({revision,row,receipt,intent,staged,intentBytes,stagedBytes,canonicalIdentity,stagePresent}){
 need(revision.rows?.some(r=>same(r,row)),'fixed manifest row required');const w=work(row.lessonNo),common={schemaVersion:1,revisionId:REVISION_ID,key:row.key,courseId:'dawua',lessonNo:row.lessonNo,manifestSha256:revision.manifestSha256,newProductionPlanSha256:revision.newContext.planSha256,baseSelectedPlanSha256:row.baseSelected.planSha256,baselineSourceHashes:row.baselineSourceHashes,futureSourceHashes:row.futureSourceHashes,onlyChangedCore:'lesson.pdf'};
 for(const[o,kind]of [[intent,'complete_diagrams_source_intent'],[staged,'complete_diagrams_source_staged'],[receipt,'complete_diagrams_source_commit']])need(o?.kind===kind&&Object.entries(common).every(([k,v])=>same(o[k],v)),'unsupported/unbound source commit schema');
 need(typeof intent.token==='string'&&intent.token.trim()&&Number.isFinite(Date.parse(intent.createdAt))&&Number.isFinite(Date.parse(staged.stagedAt)),'source ownership/time missing');
 const ir=ref(path.join(w,'source_commit_journal/intent.json'),sha(intentBytes)),sr=ref(path.join(w,'source_commit_journal/staged.json'),sha(stagedBytes));need(same(staged.intent,ir)&&same(receipt.journal,{intent:ir,staged:sr}),'commit journals/raw bytes differ');
 const i=staged.stageIdentity;need(i&&same(Object.keys(i).sort(),['bytes','dev','ino','nlink','sha256'])&&i.nlink==='1'&&typeof i.dev==='string'&&i.dev&&typeof i.ino==='string'&&i.ino&&i.ino!=='0'&&Number.isSafeInteger(i.bytes)&&i.bytes>0&&i.sha256===row.candidate.pdf.sha256&&same(i,canonicalIdentity)&&same(receipt.stageIdentity,i)&&stagePresent===false,'owned stage canonical inode/bytes differ');
 need(receipt.committed===true&&receipt.actualCanonicalPdfSha256===i.sha256&&typeof receipt.recoveredAfterAtomicRename==='boolean'&&Number.isFinite(Date.parse(receipt.committedAt)),'actual source commit not proven');return true;
}
export async function verifyCompleteDiagramsBaseline(revision,row,{requireCommitted=true}={}){
 need(typeof requireCommitted==='boolean','explicit boolean source requirement');const r=await loadCompleteDiagramsRevision();need(r.manifestSha256===revision?.manifestSha256&&r.newContext.planSha256===revision.newContext.planSha256&&r.rows.some(x=>same(x,row)),'caller foreign revision/row');
 let currentIdentity,currentStatus;for(const f of row.backupMaterials){const b=await readExactFile(PUBLIC_ROOT,f.path);if(f.relative==='lesson.pdf'){const st=await fs.lstat(f.path);currentStatus=classifyCompleteCanonicalPdf(row.lessonNo,sha(b));currentIdentity={dev:String(st.dev),ino:String(st.ino),nlink:String(st.nlink),bytes:st.size,sha256:sha(b)};}else need(b.length===f.bytes&&sha(b)===f.sha256,'canonical non-PDF closure drift');}
 if(!requireCommitted)return {ready:true,currentStatus,materialOnly:true,productionApproval:false};if(currentStatus==='baseline')return {ready:false,currentStatus,reason:'waiting_for_exact_complete_diagrams_pdf_source_commit'};
 if(!await exists(row.sourceCommitReceiptFile))return {ready:false,currentStatus,reason:'amended_pdf_present_without_owned_source_commit_receipt'};
 const w=work(row.lessonNo),receiptBytes=await readExactFile(COMPLETE_DIAGRAMS_ROOT,row.sourceCommitReceiptFile),intentBytes=await readExactFile(COMPLETE_DIAGRAMS_ROOT,path.join(w,'source_commit_journal/intent.json')),stagedBytes=await readExactFile(COMPLETE_DIAGRAMS_ROOT,path.join(w,'source_commit_journal/staged.json'));
 const stage=path.join(row.sourceDirectory,`.lesson.complete-diagrams-${r.manifestSha256.slice(0,12)}-${row.key}.staging.pdf`);
 const receipt=JSON.parse(receiptBytes);validateCompleteCommitEvidence({revision:r,row,receipt,intent:JSON.parse(intentBytes),staged:JSON.parse(stagedBytes),intentBytes,stagedBytes,canonicalIdentity:currentIdentity,stagePresent:await exists(stage)});
 const file=row.futureSourceHashes['lesson.pdf'].path,st=await fs.lstat(file);need(String(st.dev)===currentIdentity.dev&&String(st.ino)===currentIdentity.ino&&st.nlink===1&&st.size===currentIdentity.bytes&&sha(await readExactFile(PUBLIC_ROOT,file))===currentIdentity.sha256,'canonical changed during commit verification');return {ready:true,currentStatus,receipt,receiptSha256:sha(receiptBytes),productionApproval:false};
}
export async function main(args=process.argv.slice(2)){
 const {init}=parseCompleteDiagramsArguments(args),r=await prepareCompleteDiagramsRevision();if(init){await assertDisjointRealOutput(COMPLETE_DIAGRAMS_ROOT,[PI_ROOT,LAYOUT_ROOT,A02_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT]);if(await exists(r.newContext.planFile))for(const s of r.activeHolds)need((await readExactFile(COMPLETE_DIAGRAMS_ROOT,s.path)).equals(s.bytes),'init cannot reseed archived/unknown sentinel');const plan=r.outputs.find(([p])=>at(p,r.newContext.planFile));await writeIndependentFiles(COMPLETE_DIAGRAMS_ROOT,[...r.outputs.filter(([p])=>!at(p,r.newContext.planFile)),...r.activeHolds.map(s=>[s.path,s.bytes]),plan]);await loadCompleteDiagramsRevision();}
 console.log(JSON.stringify({status:init?'private-complete-diagrams-initialized':'read-only-complete-diagrams-preflight',root:COMPLETE_DIAGRAMS_ROOT,planSha256:r.newContext.planSha256,manifestSha256:r.manifestSha256,selectionSha256:r.selectionSha256,lessons:56,initializedLessons:r.rows.map(r=>r.key),unchangedSelectionObjects:53,sourceCommits:0,newApprovals:0,ttsCalls:0,publicWrites:0}));
}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

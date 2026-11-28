// LOCAL, immutable PDF-layout revision preparation. This module does not commit
// sources, render PDFs/video, call a speech/ASR service, publish, or create passes.
// Original text-review bytes are historical evidence, never a newly claimed read.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,hashFile,
 requireCondition as gate,loadProductionPlan,validatePlanShape,validateNarrationBundle} from './full_physics_production_plan.mjs';

export const OLD_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const LAYOUT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const EVIDENCE_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
export const OLD_PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
export const REVISION_ID='physics-layout-only-20261024';
export const MANIFEST_NAME='layout_revision_manifest.json';
export const SELECTION_NAME='release_selection.json';
export const TEXT_CERTIFICATE_NAME='inherited_text_review.json';
export const COMMIT_RECEIPT_NAME='source_commit_receipt.json';
const MODULE_FILE=fileURLToPath(import.meta.url);
const jsonBytes=v=>Buffer.from(JSON.stringify(v,null,2)+'\n');
const clone=v=>structuredClone(v);
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const validSha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const keyOf=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const stem=l=>`lesson${String(l.lessonNo).padStart(2,'0')}`;
const ref=(p,h)=>({path:p,sha256:h});
const failErrors=(o,label)=>{
 gate(o&&typeof o==='object'&&!Array.isArray(o),label+' must be an object');
 for(const k of ['errors','unresolvedErrors'])if(Object.hasOwn(o,k))gate(Array.isArray(o[k])&&!o[k].length,label+'.'+k+' must be an empty array');
 gate(o.passed!==false,label+' explicitly failed');
};

// Exact confirmed scope, not arbitrary future fixes or a generic skip selector.
export const TARGETS=Object.freeze([
 ['dawua',1,[14,16,28]],['dawua',2,[28]],['dawua',3,[7,10,17]],['dawua',4,[19]],
 ['dawua',5,[14,16,18,22,25]],['dawua',6,[17,21,24]],['dawua',8,[10]],['dawua',9,[5,9,12]],
 ['dawua',10,[10,12,14,21,23]],['dawua',11,[5,20,24]],['dawua',12,[21,27]],['dawua',13,[10,17,21]],
 ['dawua',14,[14]],['dawua',15,[20,27,30]],['dawua',16,[9,11,17,20]],['dawua',17,[11,15,18,22,25]],
 ['dawua',18,[17,21,24]],['dawua',19,[13,20,24]],['dawua',20,[11,16,18,22,25,28]],
 ['dawub',2,[19,23]],['dawub',3,[8,11,19,24]],['dawub',4,[19]],['dawub',5,[19]],['dawub',6,[19]],
 ['dawub',7,[11,16,19,24]],['dawub',8,[22,27]],['dawub',9,[19,24]],['dawub',10,[9,12,20]],
 ['dawub',11,[9,12,20,25]],['dawub',12,[17,20,25]],['dawub',13,[20,25]],['dawub',14,[10]],
 ['dawub',15,[13]],['dawub',16,[10,16,19,28,32]],['dawub',17,[8,10]],['dawub',18,[12,17]],
 ['dawub',19,[11,27]],['dawub',20,[10,22]],
].map(([courseId,lessonNo,pages])=>Object.freeze({courseId,lessonNo,pages:Object.freeze(pages)})));
const targetFor=l=>TARGETS.find(t=>t.courseId===l.courseId&&t.lessonNo===l.lessonNo);
const EVIDENCE_PINS=Object.freeze({
 authorization:['USER_AUTHORIZATION.json','6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'],
 scope:['CONFIRMED_ANSWER_CLIPPING_SCOPE.json','512c07d64307c5136baf463147536a4e4f8e25c161c8610a0f4039ab984b8278'],
 backupFour:['BACKUP_RECEIPT.json','bdb01aee0bb7b5fc8ff812dce0710273df07c58e81055b089766b448d6341d0d'],
 backupThirtySix:['remaining_originals_36/BACKUP_RECEIPT.json','80289440bdef0f369bb197b9f7d4209328fad3fcd83cfac9cc8fcfa939ffda1a'],
 structuralFour:['candidates/original-svg-001/CANDIDATE_STRUCTURAL_REPORT.json','9be9d14e38bda355ba90abf6815d7cb3d1b9004acf7c3fde2e3254e9b3247c1a'],
 staticFour:['candidates/original-svg-001/CANDIDATE_VISUAL_OBSERVATIONS_ROOT.json','7edac57e64e33c05cc8031eb669688a4697d78c0095825fe3da6752cafd804ed'],
 structuralThirtyFour:['candidates/remaining94-form-002/CANDIDATE_STRUCTURAL_REPORT.json','880b9b9c78ce98067a64726c97178ba50776a8d65bc15810a9b749ba2f91d4e1'],
 staticNinetyFour:['candidates/remaining94-form-002/STATIC_TARGET_QA_COVERAGE_94.json','0e617c787d613a711045b6668eca259ebc5d28d90faad9678030d9f6629a7079'],
 staticInventory:['candidates/remaining94-form-002/PROVISIONAL_VISUAL_OBSERVATIONS_INVENTORY_20261024T155211Z.json','13755b6dbb38eb5b6a58861de85419a965faf0441c79bba5bad5566836323f84'],
 staticNarration:['candidates/remaining94-form-002/PROVISIONAL_VISUAL_OBSERVATIONS_NARRATION_A10_A17_20261024.json','39ec12f34df31ae62e67bafd886c7625cc90e34f14f4b451e0f0965da4a9277c'],
 staticRoot:['candidates/remaining94-form-002/CANDIDATE_VISUAL_OBSERVATIONS_ROOT_36.json','00a15078188d87a88712a12d9617564f5dde8880294894dfc197fd08d6caaeaf'],
 architecture:['design/LAYOUT_REVISION_ARCHITECTURE_NARRATION_20261024.md','4c8c413f290ed3cdf49ef099b5f80b554924b9504aee1425a564ab1d99bef4f8'],
 actualReopenAudit:['audits/actual_reopen_remaining94_20261024T160155Z_by_author_developer.json','6856878163e8fbcfc2cdeb7ad9c03657a0618dd628128048e41eb0a2a881908a'],
});
const TEXT_AUDIT=ref(path.join(OLD_ROOT,'audits/pi_revision_input_audit_2026-10-24T10-20-03-154Z_eb79ac.json'),'92658dc6caa2012c3db2bc1203fb971d828c885f0a7f84783453052ef170bcf4');
const HOLD_PINS=Object.freeze([
 [1,'015fb3167bb67f1e7ceb5b3fd5ee9c92c8b567223c30c6f929b9dc2862284abc'],
 [2,'055d145f08431c32db1302c4bd3a03412198e8661e1bcdcbf11023651a634536'],
 [3,'f2c2232129af4a15fe739828ac179ba51880287a2eb25737dafd08ff4b78aefe'],
 [4,'aa19fc85f4c9ccc8feb04a6d7e85b92eae798fbdb3c9a54c51f23cff199cc948'],
 [5,'76a57d741f19e03153c7403ffefdfb15b8645afc3f3c929c03d73fadd7c6c771'],
 [8,'c6674f63a2f47f9f0d688278e697b3f7a91323177333f70c417676c41d7f8724'],
].map(([lessonNo,h])=>({courseId:'dawua',lessonNo,...ref(path.join(OLD_ROOT,'dawua',`lesson${String(lessonNo).padStart(2,'0')}`,'visual_review_hold.json'),h)})));
const SOURCE_KEYS=Object.freeze({'lesson.md':'lesson_markdown','lesson.pdf':'pdf','lesson.pptx':'powerpoint','逐字稿.md':'script_markdown','逐字稿.pdf':'script_pdf'});

// The parent tmp junction is allowed. The named root and every child component
// must be physical and resolve to the precise expected real descendant.
export async function physicalRoot(root){
 const s=await fs.lstat(root),real=await fs.realpath(root),expected=path.join(await fs.realpath(path.dirname(root)),path.basename(root));
 gate(s.isDirectory()&&!s.isSymbolicLink()&&real===expected,'root alias/foreign realpath: '+root);
 return real;
}
export async function readExactFile(root,file,expectedSha){
 gate(at(file,path.resolve(file))&&inside(root,file),'file escaped its exact root');
 const rootReal=await physicalRoot(root),relative=path.relative(root,file);let current=root;
 for(const component of relative.split(path.sep).slice(0,-1)){
  current=path.join(current,component);const st=await fs.lstat(current);
  gate(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(current)===path.join(rootReal,path.relative(root,current)),'aliased file ancestor: '+current);
 }
 const st=await fs.lstat(file),real=await fs.realpath(file);
 gate(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&real===path.join(rootReal,relative),'file must be independent physical nlink1: '+file);
 const b=await fs.readFile(file);gate(expectedSha===undefined||(validSha(expectedSha)&&sha(b)===expectedSha),'file hash drift: '+file);return b;
}
const pinnedJson=async(root,r)=>JSON.parse(await readExactFile(root,r.path,r.sha256));

export function validateScope(scope){
 gate(scope.schemaVersion===1&&scope.basePlanSha256===OLD_PLAN_SHA&&scope.authorizationSha256===EVIDENCE_PINS.authorization[1]&&scope.lessonCount===38&&scope.pageCount===102&&same(scope.lessons,TARGETS),'confirmed 38/102 scope differs');
 gate(scope.publicationAllowed===false&&scope.publicWrites===0&&scope.ttsCalls===0,'scope is not source-only evidence');return scope;
}

// All report bytes are pinned before this pure structural reconciliation runs.
export function buildCandidateCatalog(oldContext,evidence){
 validateScope(evidence.scope);
 const first=evidence.structuralFour,rest=evidence.structuralThirtyFour,observed=evidence.staticFour,coverage=evidence.staticNinetyFour;
 gate(first.basePlanSha256===OLD_PLAN_SHA&&rest.basePlanSha256===OLD_PLAN_SHA&&first.lessons?.length===4&&rest.lessons?.length===34,'candidate reports not exact 4+34');
 gate(first.publicationAllowed===false&&rest.publicationAllowed===false&&first.visualReviewPassed===false&&rest.visualReviewPassed===false,'candidate evidence must not be relabeled production approval');
 gate(observed.actuallyViewed===true&&observed.structuralReportSha256===EVIDENCE_PINS.structuralFour[1]&&observed.observations?.length===8&&observed.candidateOutcome==='target_clipping_restored_in_all_eight_viewed_pairs'&&observed.fullVideoReviewPassed===false,'first eight static observations missing');
 gate(coverage.structuralReportSha256===EVIDENCE_PINS.structuralThirtyFour[1]&&coverage.candidateLessonCount===34&&coverage.targetPageCount===94&&coverage.uniqueActuallyViewedTargetPages===94&&same(coverage.missingTargetPages,[])&&same(coverage.duplicateTargetPages,[])&&coverage.allObservationCandidatePngAndPdfBindingsMatch===true&&coverage.newMp4VisualReviewPerformed===false&&coverage.visualHoldsResolved===false&&coverage.entries?.length===94,'94 actual static observations incomplete');
 const all=[...first.lessons.map(l=>({...l,courseId:'dawua',first:true})),...rest.lessons];
 gate(new Set(all.map(keyOf)).size===38,'duplicate candidate lesson');
 const catalog=[];
 for(const t of TARGETS){
  const l=oldContext.plan.lessons.find(l=>keyOf(l)===keyOf(t)),r=all.find(r=>keyOf(r)===keyOf(t));
  gate(l&&r&&same(r.targetPages,t.pages)&&r.pageCount===l.scopePages.length&&r.sourcePdfSha256===l.sourceHashes['lesson.pdf'].sha256&&validSha(r.candidatePdfSha256)&&r.candidatePdfSha256!==r.sourcePdfSha256,'candidate identity/scope/PDF differs: '+keyOf(t));
  const expected=path.join(EVIDENCE_ROOT,'candidates',r.first?'original-svg-001':'remaining94-form-002',r.first?`A${String(t.lessonNo).padStart(2,'0')}`:keyOf(t),'lesson.pdf');
  gate(at(r.candidatePdf,expected)&&same(r.pages?.map(p=>p.page),t.pages),'candidate path/page report differs');
  if(r.first)gate(r.nonTargetContentsResourcesIdentical===true&&r.nativeGlyphBytesAndPhysicalFontsPreserved===true&&r.allAnnotationsCatalogNamesAndEmbeddedMp4Preserved===true,'first candidate protected proof missing');
  else gate(r.originalNativeFontsResourcesMediaBoxesPreserved===true,'remaining candidate protected proof missing');
  const pages=[];
  for(const p of r.pages){
   const q=r.first?p.sourcePngComparison:p.pngDifference;
   gate(q&&(r.first?q.changedOutsideDiagramEnvelope===0:q.changedOutsideOldClipUnionNewFrame===0&&q.addedPaddingPixels===0),'candidate changed pixels outside approved envelope');
   const record=r.first?observed.observations.find(x=>x.lesson===`A${String(t.lessonNo).padStart(2,'0')}`&&x.page===p.page):coverage.entries.find(x=>keyOf(x)===keyOf(t)&&x.page===p.page);
   gate(record&&record.candidatePngSha256===q.candidatePngSha256&&(r.first||record.candidatePdfSha256===r.candidatePdfSha256),'actual static observation does not bind candidate');
   if(r.first)gate(record.sourcePngSha256===q.originalPngSha256&&at(path.resolve(EVIDENCE_ROOT,'candidates/original-svg-001',record.candidatePng),q.candidatePng),'first actual observation source/path differs');
   const source=ref(r.first?q.originalPng:q.sourcePng,r.first?q.originalPngSha256:q.sourcePngSha256),candidate=ref(q.candidatePng,q.candidatePngSha256);
   gate(inside(path.dirname(expected),source.path)&&inside(path.dirname(expected),candidate.path),'static PNG escaped candidate lesson');
   pages.push({page:p.page,sourcePng:source,candidatePng:candidate,staticObservation:ref(path.join(EVIDENCE_ROOT,...EVIDENCE_PINS[r.first?'staticFour':'staticNinetyFour'][0].split('/')),EVIDENCE_PINS[r.first?'staticFour':'staticNinetyFour'][1])});
  }
  catalog.push({courseId:t.courseId,lessonNo:t.lessonNo,targetPages:clone(t.pages),candidatePdf:ref(expected,r.candidatePdfSha256),structuralReport:ref(path.join(EVIDENCE_ROOT,EVIDENCE_PINS[r.first?'structuralFour':'structuralThirtyFour'][0]),EVIDENCE_PINS[r.first?'structuralFour':'structuralThirtyFour'][1]),staticQa:ref(path.join(EVIDENCE_ROOT,EVIDENCE_PINS[r.first?'staticFour':'staticNinetyFour'][0]),EVIDENCE_PINS[r.first?'staticFour':'staticNinetyFour'][1]),pages});
 }
 return catalog;
}

export function validateHistoricalText(oldContext,lesson,files,auditRow){
 gate(auditRow&&auditRow.passed===true&&auditRow.courseId===lesson.courseId&&auditRow.lessonNo===lesson.lessonNo&&auditRow.pages===lesson.scopePages.length,'historical pinned text audit identity missing');
 for(const [name,k]of [['spec','newSpec'],['sourceReview','newSourceReview'],['narrationReview','newNarrationReview']])gate(Buffer.isBuffer(files[name])&&sha(files[name])===auditRow.rawInputSha256?.[k],'historical raw text/review drift: '+name);
 for(const name of CORE_NAMES)gate(auditRow.sourceHashes?.[name]===lesson.sourceHashes[name].sha256,'historical text audit old source baseline drift');
 const bundle=validateNarrationBundle(oldContext,lesson,files.spec,files.narrationReview,files.sourceReview);
 for(const [name,o]of [['source',bundle.source],['narration',bundle.review]]){
  failErrors(o,name);for(const p of o.pages||[])failErrors(p,name+' page '+p.page);
 }
 gate(bundle.review.productionPlanSha256===OLD_PLAN_SHA&&at(bundle.review.sourceReviewFile,lesson.reviewedNarrationFile)&&bundle.review.allPagesActuallyRead===true&&bundle.review.questionAnswerPageBoundariesPreserved===true,'historical narration review not original plan/reading/boundary bound');
 gate(bundle.spec.segments.length===auditRow.segments&&bundle.spec.segments.every(s=>!s.spokenText.includes('圆周率')),'historical pi narration scope changed');
 return bundle;
}

export function createLayoutPlanAndInventory(oldContext,catalog,evidenceRefs){
 gate(at(oldContext.root,OLD_ROOT)&&oldContext.planSha256===OLD_PLAN_SHA,'layout revision requires pinned old pi context');validatePlanShape(oldContext.plan,OLD_ROOT);
 gate(catalog.length===38&&same(catalog.map(c=>({courseId:c.courseId,lessonNo:c.lessonNo,pages:c.targetPages})),TARGETS),'candidate catalog scope changed');
 const plan=clone(oldContext.plan),rows=[];
 plan.inventory.path=path.join(LAYOUT_ROOT,'course_inventory.json');
 for(const c of plan.courses)c.workDirectory=path.join(LAYOUT_ROOT,c.id);
 for(const l of plan.lessons){
  const original=oldContext.inventory.lessons.filter(r=>r.course===l.course&&r.lesson_order===l.lessonNo);gate(original.length===1,'old inventory duplicate/missing course lesson');
  const c=catalog.find(c=>keyOf(c)===keyOf(l));
  l.workDirectory=path.join(LAYOUT_ROOT,l.courseId,stem(l));l.reviewedNarrationFile=path.join(LAYOUT_ROOT,'reviewed_narration',l.courseId,stem(l)+'.json');
  if(c)l.sourceHashes['lesson.pdf'].sha256=c.candidatePdf.sha256;
  const r=clone(original[0]);r.global_order=l.globalOrder;r.source_paths={};r.source_sha256={};
  for(const name of CORE_NAMES){r.source_paths[SOURCE_KEYS[name]]=l.sourceHashes[name].path;r.source_sha256[SOURCE_KEYS[name]]=l.sourceHashes[name].sha256;}
  r.layout_revision={revision_id:REVISION_ID,selected:c?'layout':'pi',changed_core_names:c?['lesson.pdf']:[],old_pdf_sha256:oldContext.plan.lessons.find(o=>keyOf(o)===keyOf(l)).sourceHashes['lesson.pdf'].sha256,new_pdf_sha256:l.sourceHashes['lesson.pdf'].sha256,narration_inventory_text_unchanged:true};rows.push(r);
 }
 const inventory={schema_version:1,kind:'fixed_56_pdf_layout_revision_inventory',public_root:PUBLIC_ROOT,production_plan_file:path.join(LAYOUT_ROOT,'production_plan.json'),source_inventory:ref(oldContext.plan.inventory.path,oldContext.plan.inventory.sha256),scope:'Only Physics 2/A/B: 56 lessons, original page order and historical narration inventory preserved; 38 PDFs changed, 18 pi releases selected.',read_only_source_operation:true,remote_tts_calls:0,summary:{course_count:3,lesson_count:56,page_count:rows.reduce((n,r)=>n+r.pages.length,0),layout_changed_lesson_count:38,pi_selected_lesson_count:18,layout_target_page_count:102},courses:COURSES.map(c=>({course:c.course,course_id:c.id,lesson_count:c.lessonCount,page_count:rows.filter(r=>r.course===c.course).reduce((n,r)=>n+r.pages.length,0)})),lessons:rows};
 const inventoryBytes=jsonBytes(inventory);plan.inventory.sha256=sha(inventoryBytes);
 plan.layoutRevision={schemaVersion:1,revisionId:REVISION_ID,kind:'pdf-layout-only',oldRoot:OLD_ROOT,oldProductionPlanPath:oldContext.planFile,oldProductionPlanSha256:OLD_PLAN_SHA,manifestFile:path.join(LAYOUT_ROOT,MANIFEST_NAME),releaseSelectionFile:path.join(LAYOUT_ROOT,SELECTION_NAME),changedCoreNames:['lesson.pdf'],scriptBytesUnchanged:true,affectedLessons:38,unaffectedLessons:18,targetPages:102,sourceCommitRequiredForAffectedLessons:true,upstreamHoldsMustBeInherited:true,newWholeVideoVisualReviewRequired:true,staticQaIsNotVideoApproval:true,evidence:clone(evidenceRefs)};
 validatePlanShape(plan,LAYOUT_ROOT);return {plan,planBytes:jsonBytes(plan),inventory,inventoryBytes};
}

export function makeTextInheritance(oldContext,newContext,oldLesson,newLesson,files){
 gate(oldLesson.courseId===newLesson.courseId&&oldLesson.lessonNo===newLesson.lessonNo&&oldLesson.title===newLesson.title&&same(oldLesson.scopePages,newLesson.scopePages),'text inheritance lesson identity changed');
 for(const name of CORE_NAMES.filter(n=>n!=='lesson.pdf'))gate(same(oldLesson.sourceHashes[name],newLesson.sourceHashes[name]),'layout changed a non-PDF source');
 return {schemaVersion:1,kind:'historical_actual_text_review_inheritance_not_new_reading',revisionId:REVISION_ID,productionId:PRODUCTION_ID,oldRoot:OLD_ROOT,newRoot:LAYOUT_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,newProductionPlanSha256:newContext.planSha256,courseId:newLesson.courseId,course:newLesson.course,lessonNo:newLesson.lessonNo,scopePages:clone(newLesson.scopePages),oldFiles:{spec:ref(path.join(oldLesson.workDirectory,'script.json'),sha(files.spec)),sourceReview:ref(oldLesson.reviewedNarrationFile,sha(files.sourceReview)),narrationReview:ref(path.join(oldLesson.workDirectory,'narration_review.json'),sha(files.narrationReview))},copiedFiles:{spec:ref(path.join(newLesson.workDirectory,'script.json'),sha(files.spec)),sourceReview:ref(newLesson.reviewedNarrationFile,sha(files.sourceReview)),narrationReview:ref(path.join(newLesson.workDirectory,'narration_review.json'),sha(files.narrationReview))},historicalTextAudit:clone(TEXT_AUDIT),sourceLessonMarkdownSha256:oldLesson.sourceHashes['lesson.md'].sha256,sourceTranscriptMarkdownSha256:oldLesson.sourceHashes['逐字稿.md'].sha256,rawScriptBytesUnchanged:true,rawReviewBytesUnchanged:true,orderedIdsPagesTitlesSpeechCaptionsAndSourceNarrationHashesUnchanged:true,inheritedPriorActualTextReview:true,newTextReadingPerformed:false,newListeningPerformed:false,newVisualReviewPerformed:false,newAsrInferencePerformed:false,productionApprovalCreated:false,limitations:'Original actual text-reading and pi-delta review records are retained byte-for-byte as historical evidence with their original plan/path claims. This deterministic PDF-only copy is not a new full-page reread, listening review, ASR inference, video inspection, hold resolution, source commit or publication approval.'};
}

export function makeReleaseSelection(newPlanSha256,manifestSha256,lessons){
 gate(validSha(newPlanSha256)&&validSha(manifestSha256)&&lessons.length===56,'selection bindings incomplete');
 return {schemaVersion:1,kind:'immutable_exact_56_layout38_pi18_release_selection',revisionId:REVISION_ID,productionId:PRODUCTION_ID,oldRoot:OLD_ROOT,newRoot:LAYOUT_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,newProductionPlanSha256:newPlanSha256,manifest:ref(path.join(LAYOUT_ROOT,MANIFEST_NAME),manifestSha256),fallbackAllowed:false,lessons:lessons.map(l=>({globalOrder:l.globalOrder,key:l.key,courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,selected:l.selected,selectedRoot:l.selected==='layout'?LAYOUT_ROOT:OLD_ROOT,selectedPlanSha256:l.selected==='layout'?newPlanSha256:OLD_PLAN_SHA,selectedWorkDirectory:l.selected==='layout'?l.newWorkDirectory:l.oldWorkDirectory,sourceHashes:clone(l.newSourceHashes),sourceCommitRequired:l.selected==='layout',upstreamHoldResolutionRequired:l.selected==='layout'}))};
}

function backupFor(lesson,evidence,evidenceRefs){
 const first=lesson.courseId==='dawua'&&lesson.lessonNo<=4,name=first?'backupFour':'backupThirtySix',r=evidence[name].lessons.filter(x=>keyOf(x)===keyOf(lesson));
 gate(r.length===1&&at(r[0].source,lesson.sourceDirectory)&&same(r[0].sourceHashes,lesson.sourceHashes),'backup row differs from original plan');
 const b=r[0],branch=first?EVIDENCE_ROOT:path.join(EVIDENCE_ROOT,'remaining_originals_36');
 gate(at(b.backup,path.join(branch,'backups',lesson.course,path.basename(lesson.sourceDirectory)))&&at(b.staging,path.join(branch,'staging',lesson.course,path.basename(lesson.sourceDirectory))),'backup/staging paths are not fixed original copies');
 return {receipt:clone(evidenceRefs[name]),backupDirectory:b.backup,stagingDirectory:b.staging,coreFiles:Object.fromEntries(CORE_NAMES.map(n=>[n,ref(path.join(b.backup,n),lesson.sourceHashes[n].sha256)])),stagingCoreFiles:Object.fromEntries(CORE_NAMES.map(n=>[n,ref(path.join(b.staging,n),lesson.sourceHashes[n].sha256)]))};
}

export function buildLayoutArtifacts(oldContext,{evidence,evidenceRefs,catalog,textFiles}){
 const created=createLayoutPlanAndInventory(oldContext,catalog,evidenceRefs),newContext={root:LAYOUT_ROOT,plan:created.plan,planFile:path.join(LAYOUT_ROOT,'production_plan.json'),planSha256:sha(created.planBytes),inventory:created.inventory};
 const copies=[],lessons=[],holdSeeds=[];
 for(const [i,l]of created.plan.lessons.entries()){
  const old=oldContext.plan.lessons[i],files=textFiles.get(keyOf(l));gate(files,'missing historical raw text bundle');
  const certificate=makeTextInheritance(oldContext,newContext,old,l,files),certificateBytes=jsonBytes(certificate),c=catalog.find(c=>keyOf(c)===keyOf(l)),backup=c?backupFor(old,evidence,evidenceRefs):null;
  // This validates, but does NOT reauthor/rebind the copied historical reviews.
  validateNarrationBundle(newContext,l,files.spec,files.narrationReview,files.sourceReview);
  const textInheritance={certificate:ref(path.join(l.workDirectory,TEXT_CERTIFICATE_NAME),sha(certificateBytes)),spec:certificate.copiedFiles.spec,sourceReview:certificate.copiedFiles.sourceReview,narrationReview:certificate.copiedFiles.narrationReview};
  copies.push([textInheritance.spec.path,files.spec],[textInheritance.sourceReview.path,files.sourceReview],[textInheritance.narrationReview.path,files.narrationReview],[textInheritance.certificate.path,certificateBytes]);
  const initialHolds=HOLD_PINS.filter(h=>keyOf(h)===keyOf(l)).map(clone);
  const snapshots=initialHolds.map(h=>({...ref(path.join(l.workDirectory,'inherited_issues','pi_visual_review_hold.json'),h.sha256),original:ref(h.path,h.sha256)}));
  const seed=c?{schemaVersion:1,kind:'inherited_layout_revision_pending_actual_new_video_acceptance_seed',revisionId:REVISION_ID,productionId:PRODUCTION_ID,courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,key:keyOf(l),scopePages:clone(l.scopePages),targetPages:clone(c.targetPages),newProductionPlanSha256:newContext.planSha256,oldProductionPlanSha256:OLD_PLAN_SHA,scopeIssue:clone(evidenceRefs.scope),upstreamRawHolds:snapshots,lateUpstreamHoldsMustBeEnumeratedAtRelease:true,actualNewMp4Inspected:false,holdResolved:false,publicationApproved:false,limitations:'This is a pending-acceptance safety hold, not a claim of seeing a new video. Static source samples cannot resolve upstream video defects. Preserve every old raw hold and require actual new whole-video inspection and issue-by-issue resolution before archiving the exact sentinel.'}:null;
  const seedBytes=seed?jsonBytes(seed):null,seedRef=seed?ref(path.join(l.workDirectory,'inherited_issues','layout_revision_hold_seed.json'),sha(seedBytes)):null;
  if(seed){copies.push([seedRef.path,seedBytes]);holdSeeds.push({lesson:l,seed,seedRef,snapshots});}
  lessons.push({globalOrder:l.globalOrder,key:keyOf(l),courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,title:l.title,scopePages:clone(l.scopePages),selected:c?'layout':'pi',targetPages:c?clone(c.targetPages):[],sourceDirectory:l.sourceDirectory,oldWorkDirectory:old.workDirectory,newWorkDirectory:l.workDirectory,oldSourceHashes:clone(old.sourceHashes),newSourceHashes:clone(l.sourceHashes),candidatePdf:c?clone(c.candidatePdf):null,backedUpOldPdf:backup?clone(backup.coreFiles['lesson.pdf']):null,backup,proof:c?{structuralReport:clone(c.structuralReport),staticQa:clone(c.staticQa),pages:clone(c.pages)}:null,textInheritance,sourceCommitReceiptFile:c?path.join(l.workDirectory,COMMIT_RECEIPT_NAME):null,initialUpstreamVisualHolds:initialHolds,upstreamHoldSeed:seedRef,rawUpstreamHoldSnapshots:snapshots,activeHoldFile:c?path.join(l.workDirectory,'visual_review_hold.json'):null});
 }
 const manifest={schemaVersion:1,kind:'immutable_pdf_layout_only_revision_manifest',revisionId:REVISION_ID,productionId:PRODUCTION_ID,oldRoot:OLD_ROOT,newRoot:LAYOUT_ROOT,oldPlan:ref(oldContext.planFile,OLD_PLAN_SHA),newPlan:ref(newContext.planFile,newContext.planSha256),oldInventory:ref(oldContext.plan.inventory.path,oldContext.plan.inventory.sha256),newInventory:ref(created.plan.inventory.path,created.plan.inventory.sha256),releaseSelectionFile:path.join(LAYOUT_ROOT,SELECTION_NAME),authorization:clone(evidenceRefs.authorization),scope:clone(evidenceRefs.scope),evidence:clone(evidenceRefs),historicalTextAudit:clone(TEXT_AUDIT),lessonCount:56,layoutSelectedLessons:38,piSelectedLessons:18,staticTargetPages:102,onlyPermittedChangedSourceBasename:'lesson.pdf',scriptBytesUnchanged:true,sourceCommitsCreated:false,newReviewApprovalsCreated:false,visualHoldsResolved:false,newMp4VisualReviewRequired:true,lateUpstreamVisualHoldsMustBeEnumeratedAtRelease:true,oldProductionRootAndEvidenceImmutable:true,ttsCalls:0,publicWrites:0,lessons,limitations:'Future PDF hashes are commitments, not current-source readiness. Static 102-page observations do not resolve any upstream video hold. Historical raw text reviews keep their original claims; this preparation creates no reread, ASR, listening, video pass, source commit, or publication approval.'};
 const manifestBytes=jsonBytes(manifest),selection=makeReleaseSelection(newContext.planSha256,sha(manifestBytes),lessons),selectionBytes=jsonBytes(selection);
 const activeHoldOutputs=holdSeeds.map(({lesson,seedRef})=>[path.join(lesson.workDirectory,'visual_review_hold.json'),jsonBytes({schemaVersion:1,kind:'inherited_layout_revision_pending_actual_new_video_acceptance',revisionId:REVISION_ID,courseId:lesson.courseId,lessonNo:lesson.lessonNo,key:keyOf(lesson),newProductionPlanSha256:newContext.planSha256,manifest:ref(path.join(LAYOUT_ROOT,MANIFEST_NAME),sha(manifestBytes)),immutableSeed:seedRef,actualNewMp4Inspected:false,holdResolved:false,publicationApproved:false,note:'Pending new whole-video inspection and explicit inherited-issue resolution. Archive only this exact sentinel after the narrow release gate validates actual new MP4 evidence; never delete or ignore an unknown hold.'})]);
 return {...created,newContext,manifest,manifestBytes,selection,selectionBytes,activeHoldOutputs,outputs:[[created.plan.inventory.path,created.inventoryBytes],[newContext.planFile,created.planBytes],[path.join(LAYOUT_ROOT,MANIFEST_NAME),manifestBytes],[path.join(LAYOUT_ROOT,SELECTION_NAME),selectionBytes],...copies]};
}

async function readInputs(){
 await physicalRoot(OLD_ROOT);await physicalRoot(EVIDENCE_ROOT);
 const oldContext=await loadProductionPlan(OLD_ROOT);gate(oldContext.planSha256===OLD_PLAN_SHA,'old pi plan drift');
 await readExactFile(OLD_ROOT,oldContext.planFile,OLD_PLAN_SHA);await readExactFile(OLD_ROOT,oldContext.plan.inventory.path,oldContext.plan.inventory.sha256);
 const evidence={},evidenceRefs={};
 for(const [name,[relative,h]]of Object.entries(EVIDENCE_PINS)){
  const r=ref(path.join(EVIDENCE_ROOT,relative),h);evidenceRefs[name]=r;
  const b=await readExactFile(EVIDENCE_ROOT,r.path,h);if(name!=='architecture')evidence[name]=JSON.parse(b);
 }
 // Freeze the exact new preparation implementation into its own output evidence.
 // A post-init edit therefore changes the expected immutable manifest and fails.
 evidenceRefs.preparationTool=ref(MODULE_FILE,await hashFile(MODULE_FILE));
 const auth=evidence.authorization;gate(auth.allowsLayoutOnlySourceCorrection===true&&auth.allowsNarrationRegeneration===false&&auth.allowsChangingExistingFrozenPlanOrEvidence===false&&auth.allowsPublicationWithoutActualRevisedVisualReview===false&&auth.sourceProductionPlanSha256===OLD_PLAN_SHA,'layout-only user authority differs');
 for(const name of ['backupFour','backupThirtySix'])gate(evidence[name].basePlanSha256===OLD_PLAN_SHA&&evidence[name].authorizationSha256===evidenceRefs.authorization.sha256&&evidence[name].canonicalFilesChanged===false,'original backup authorization/baseline differs');
 const audit=await pinnedJson(OLD_ROOT,TEXT_AUDIT);gate(audit.passed===true&&audit.newPlanSha256===OLD_PLAN_SHA&&audit.rows?.length===56,'pinned pi input audit differs');
 const textFiles=new Map();
 for(const l of oldContext.plan.lessons){
  const row=audit.rows.find(r=>keyOf(r)===keyOf(l)),files={spec:await readExactFile(OLD_ROOT,path.join(l.workDirectory,'script.json'),row?.rawInputSha256?.newSpec),sourceReview:await readExactFile(OLD_ROOT,l.reviewedNarrationFile,row?.rawInputSha256?.newSourceReview),narrationReview:await readExactFile(OLD_ROOT,path.join(l.workDirectory,'narration_review.json'),row?.rawInputSha256?.newNarrationReview)};
  validateHistoricalText(oldContext,l,files,row);textFiles.set(keyOf(l),files);
 }
 const holdFiles=new Map();for(const h of HOLD_PINS)holdFiles.set(h.path,await readExactFile(OLD_ROOT,h.path,h.sha256));
 const catalog=buildCandidateCatalog(oldContext,evidence);
 for(const c of catalog){
  const b=await readExactFile(EVIDENCE_ROOT,c.candidatePdf.path,c.candidatePdf.sha256);gate(b.subarray(0,5).toString()==='%PDF-','candidate is not an actual PDF');
  for(const p of c.pages)for(const r of [p.sourcePng,p.candidatePng])await readExactFile(EVIDENCE_ROOT,r.path,r.sha256);
 }
 // Aggregation is not a new visual review: retain all three actual source records.
 for(const source of evidence.staticNinetyFour.sources||[]){
  const expected=Object.values(evidenceRefs).find(r=>at(r.path,source.file));gate(expected&&source.sha256===expected.sha256,'static aggregation contains unpinned observer evidence');
 }
 gate(evidence.staticNinetyFour.sources?.length===3,'static aggregation source list incomplete');
 return {oldContext,evidence,evidenceRefs,catalog,textFiles,holdFiles};
}

function appendRawHoldSnapshots(result,input){
 for(const row of result.manifest.lessons)for(const snapshot of row.rawUpstreamHoldSnapshots){
  const raw=input.holdFiles.get(snapshot.original.path);gate(raw&&sha(raw)===snapshot.sha256,'original upstream raw hold snapshot unavailable');
  result.outputs.push([snapshot.path,raw]);
 }
 return result;
}

async function backupTreeFiles(root,directory){
 gate(inside(root,directory),'backup tree escaped evidence root');
 const rootReal=await physicalRoot(root),out=[];
 const walk=async d=>{
  const s=await fs.lstat(d);gate(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(d)===path.join(rootReal,path.relative(root,d)),'backup tree directory alias');
  for(const e of await fs.readdir(d,{withFileTypes:true})){
   const f=path.join(d,e.name);gate(!e.isSymbolicLink(),'backup tree symlink');
   if(e.isDirectory())await walk(f);else{gate(e.isFile(),'backup tree contains non-regular entry');out.push(path.relative(directory,f));}
  }
 };await walk(directory);return out.sort();
}

async function verifyOriginalBackupClosures(input){
 let files=0;
 for(const name of ['backupFour','backupThirtySix'])for(const r of input.evidence[name].lessons){
  const lesson=input.oldContext.plan.lessons.find(l=>keyOf(l)===keyOf(r));gate(lesson&&same(r.sourceHashes,lesson.sourceHashes),'backup original lesson identity differs');
  const expected=r.files.map(f=>f.relative).sort();gate(new Set(expected).size===expected.length&&expected.every(x=>typeof x==='string'&&!path.isAbsolute(x)&&!x.split(/[\\/]/).some(p=>!p||p==='.'||p==='..')),'unsafe/duplicate backup closure entry');
  for(const d of [r.backup,r.staging]){
   gate(same(await backupTreeFiles(EVIDENCE_ROOT,d),expected),'private backup/staging closure changed');
   for(const f of r.files){const b=await readExactFile(EVIDENCE_ROOT,path.join(d,f.relative),f.sha256);gate(b.length===f.bytes,'backup closure file size differs');files++;}
  }
  // Newly published teaching-video files may be appended in canonical trees.
  // Only the immutable original material ledger is checked, never tree equality.
  for(const f of r.files){const b=await readExactFile(PUBLIC_ROOT,path.join(r.source,f.relative),f.sha256);gate(b.length===f.bytes,'original canonical material changed');files++;}
 }
 return files;
}

// A real-material preflight, with no output-directory creation or writes. It is
// deliberately separate from loader readiness after some PDFs are committed.
export async function prepareLayoutRevision({write=false}={}){
 gate(write===false,'preparation API is read-only; explicit CLI --init is required for exclusive private writes');
 const input=await readInputs(),result=appendRawHoldSnapshots(buildLayoutArtifacts(input.oldContext,input),input);
 for(const l of input.oldContext.plan.lessons)for(const n of CORE_NAMES)await readExactFile(PUBLIC_ROOT,l.sourceHashes[n].path,l.sourceHashes[n].sha256);
 const backupMaterialInstances=await verifyOriginalBackupClosures(input);
 gate(await hashFile(input.oldContext.planFile)===OLD_PLAN_SHA,'old plan changed during preparation');
 return {...result,backupMaterialInstances};
}

async function futureRealPath(file){
 let ancestor=path.resolve(file);const suffix=[];
 for(;;){
  try{return path.join(await fs.realpath(ancestor),...suffix.reverse());}catch(e){if(e.code!=='ENOENT')throw e;}
  const parent=path.dirname(ancestor);gate(parent!==ancestor,'no existing output ancestor');suffix.push(path.basename(ancestor));ancestor=parent;
 }
}
export async function assertDisjointRealOutput(root,protectedRoots){
 const resolved=await futureRealPath(root);
 for(const p of protectedRoots){
  const real=await futureRealPath(p);
  gate(!at(resolved,real)&&!inside(real,resolved)&&!inside(resolved,real),'output realpath overlaps a protected root: '+root);
 }
 return resolved;
}

export async function writeIndependentFiles(root,outputs){
 const protectedRoots=[OLD_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT,path.resolve('tmp/physics_teacher_voice_full_2ab_20261024')];
 gate(Array.isArray(outputs)&&outputs.length>0&&!protectedRoots.some(r=>at(root,r)||inside(r,root)),'writes must stay in a separate private root');
 await assertDisjointRealOutput(root,protectedRoots);
 const expectedRoot=path.join(await fs.realpath(path.dirname(root)),path.basename(root));
 try{await fs.mkdir(root);}catch(e){if(e.code!=='EEXIST')throw e;}gate(await physicalRoot(root)===expectedRoot,'new root alias');
 const seen=new Set();
 for(const [f,b]of outputs){
  gate(inside(root,f)&&Buffer.isBuffer(b)&&!seen.has(path.resolve(f)),'invalid/duplicate output');seen.add(path.resolve(f));let d=root;
  for(const part of path.relative(root,path.dirname(f)).split(path.sep).filter(Boolean)){d=path.join(d,part);try{await fs.mkdir(d);}catch(e){if(e.code!=='EEXIST')throw e;}const s=await fs.lstat(d);gate(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(d)===path.join(expectedRoot,path.relative(root,d)),'output parent alias');}
  try{gate((await readExactFile(root,f)).equals(b),'immutable destination collision: '+f);}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 for(const [f,b]of outputs){try{await fs.writeFile(f,b,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||!(await readExactFile(root,f)).equals(b))throw e;}await readExactFile(root,f,sha(b));}
}

export async function loadLayoutRevision(root=LAYOUT_ROOT){
 gate(at(root,LAYOUT_ROOT),'only the fixed new layout root is allowed');await physicalRoot(LAYOUT_ROOT);
 const input=await readInputs(),expected=appendRawHoldSnapshots(buildLayoutArtifacts(input.oldContext,input),input);
 for(const [f,b]of expected.outputs)gate((await readExactFile(LAYOUT_ROOT,f,sha(b))).equals(b),'immutable layout preparation differs: '+f);
 const newContext=await loadProductionPlan(LAYOUT_ROOT);gate(newContext.planSha256===expected.newContext.planSha256,'layout plan identity drift');
 const revision={oldContext:input.oldContext,newContext,manifest:expected.manifest,manifestSha256:sha(expected.manifestBytes),selection:expected.selection,selectionSha256:sha(expected.selectionBytes),expectedActiveHoldSentinels:expected.activeHoldOutputs.map(([file,b])=>({path:file,sha256:sha(b),bytes:b}))};
 return revision;
}

export function validateCommitReceipt(r,revision,row){
 const {newContext,manifestSha256}=revision;
 gate(r&&r.schemaVersion===1&&r.kind==='physics_layout_source_commit'&&r.revisionId===REVISION_ID&&r.key===row.key&&r.courseId===row.courseId&&r.lessonNo===row.lessonNo,'source commit receipt identity differs');
 gate(r.committed===true&&r.onlyChangedCore==='lesson.pdf'&&r.otherFourCoreUnchanged===true&&r.manifestSha256===manifestSha256&&r.newProductionPlanSha256===newContext.planSha256&&r.oldProductionPlanSha256===OLD_PLAN_SHA&&r.authorizationSha256===revision.manifest.authorization.sha256,'source commit receipt binding/authority differs');
 gate(at(r.sourceDirectory,row.sourceDirectory)&&at(r.sourcePdfPath,row.newSourceHashes['lesson.pdf'].path)&&same(r.candidatePdf,row.candidatePdf)&&same(r.oldSourceHashes,row.oldSourceHashes)&&same(r.newSourceHashes,row.newSourceHashes),'source commit exact source/candidate baseline differs');
 gate(r.journal&&same(Object.keys(r.journal).sort(),['intent','staged']),'commit journal must contain exactly intent and staged');
 for(const name of ['intent','staged'])gate(at(r.journal?.[name]?.path,path.join(row.newWorkDirectory,'source_commit_journal',name+'.json'))&&validSha(r.journal[name].sha256),'source commit journal binding missing');
 return r;
}

export function canonicalPdfStatus(row,pdfSha){
 const oldSha=row.oldSourceHashes['lesson.pdf'].sha256,newSha=row.newSourceHashes['lesson.pdf'].sha256;
 gate(validSha(pdfSha)&&(pdfSha===oldSha||pdfSha===newSha),'canonical PDF is neither approved old nor exact future candidate');
 if(row.selected==='pi'){gate(oldSha===newSha&&row.candidatePdf===null&&row.backup===null,'unaffected pi lesson was changed');return 'old';}
 gate(row.selected==='layout'&&oldSha!==newSha&&row.backup&&row.candidatePdf?.sha256===newSha,'affected layout lesson missing exact future PDF/backup');
 return pdfSha===newSha?'new':'old';
}

export async function verifyLayoutLessonBaseline(revision,lesson,{requireCommitted=true}={}){
 gate(revision?.newContext&&at(revision.newContext.root,LAYOUT_ROOT)&&revision.oldContext?.planSha256===OLD_PLAN_SHA,'not a loaded fixed layout revision');
 const current=revision.newContext.plan.lessons.find(l=>keyOf(l)===keyOf(lesson));gate(current&&same(current,lesson),'lesson is not the exact new immutable record');
 const row=revision.manifest.lessons.find(r=>r.key===keyOf(lesson));gate(row&&same(row.newSourceHashes,lesson.sourceHashes),'manifest lesson/source differs');
 gate(await hashFile(revision.newContext.planFile)===revision.newContext.planSha256&&await hashFile(path.join(LAYOUT_ROOT,MANIFEST_NAME))===revision.manifestSha256&&await hashFile(path.join(LAYOUT_ROOT,SELECTION_NAME))===revision.selectionSha256,'layout plan/manifest/selection drift');
 let pdfSha;
 for(const name of CORE_NAMES){
  const f=lesson.sourceHashes[name],b=await readExactFile(PUBLIC_ROOT,f.path);const h=sha(b);
  if(name==='lesson.pdf')pdfSha=h;else gate(h===f.sha256&&h===row.oldSourceHashes[name].sha256,'unchanged canonical source drift: '+name);
 }
 const currentStatus=canonicalPdfStatus(row,pdfSha);
 if(row.selected==='pi')return {ready:true,currentStatus,row,sourceCommitRequired:false};
 await readExactFile(EVIDENCE_ROOT,row.candidatePdf.path,row.candidatePdf.sha256);
 for(const set of [row.backup.coreFiles,row.backup.stagingCoreFiles])for(const name of CORE_NAMES)await readExactFile(EVIDENCE_ROOT,set[name].path,row.oldSourceHashes[name].sha256);
 if(!requireCommitted)return {ready:true,currentStatus,row,sourceCommitRequired:true};
 if(currentStatus==='old')return {ready:false,currentStatus,row,reason:'waiting_for_exact_future_pdf_source_commit'};
 let receiptBytes;try{receiptBytes=await readExactFile(LAYOUT_ROOT,row.sourceCommitReceiptFile);}catch(e){if(e.code==='ENOENT')return {ready:false,currentStatus,row,reason:'future_pdf_present_but_source_commit_receipt_missing'};throw e;}
 const receipt=validateCommitReceipt(JSON.parse(receiptBytes),revision,row);
 for(const r of Object.values(receipt.journal))await readExactFile(LAYOUT_ROOT,r.path,r.sha256);
 return {ready:true,currentStatus,row,sourceCommitRequired:true,receipt,receiptSha256:sha(receiptBytes)};
}

// Late issues are deliberately NOT frozen out by the initial six-hold snapshot.
// Call this again at release and bind every returned old issue to new MP4 QA.
export async function listCurrentLayoutVisualHolds(revision,lesson){
 const row=revision.manifest.lessons.find(r=>r.key===keyOf(lesson));gate(row&&row.selected==='layout','hold inheritance only for exact selected layout lesson');
 const found=[];
 for(const [root,work,origin]of [[OLD_ROOT,row.oldWorkDirectory,'upstream-pi'],[LAYOUT_ROOT,row.newWorkDirectory,'new-layout']]){
  const file=path.join(work,'visual_review_hold.json');try{const b=await readExactFile(root,file);found.push({origin,...ref(file,sha(b))});}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 for(const h of row.initialUpstreamVisualHolds)gate(found.some(f=>at(f.path,h.path)&&f.sha256===h.sha256),'initial upstream hold disappeared/changed');
 return {scopeIssue:clone(revision.manifest.scope),targetPages:clone(row.targetPages),holds:found,requiresActualNewMp4Resolution:true,staticQaDoesNotResolveHolds:true};
}

export function parseLayoutArguments(args){gate(args.length===1&&['--init','--preflight'].includes(args[0]),'only --init or --preflight is supported; no source commit, renderer, worker, TTS, or publication options');return {init:args[0]==='--init'};}
export async function main(args=process.argv.slice(2)){
 const options=parseLayoutArguments(args),result=await prepareLayoutRevision({write:false});
 const summary={root:LAYOUT_ROOT,planSha256:result.newContext.planSha256,manifestSha256:sha(result.manifestBytes),selectionSha256:sha(result.selectionBytes),lessons:56,layoutSelected:38,piSelected:18,staticTargets:102,rawTextFiles:168,inheritedTextCertificates:56,initialPendingVisualHolds:38,backupMaterialInstances:result.backupMaterialInstances,sourceCommits:0,newReviewApprovals:0,ttsCalls:0,publicWrites:0};
 if(!options.init){console.log(JSON.stringify({preflightPassed:true,privateWrites:0,...summary}));return;}
 // Initial sentinel creation is separate from permanent immutable evidence. A
 // later explicitly archived sentinel must not be silently re-created by init.
 let initialized=false;try{await fs.lstat(path.join(LAYOUT_ROOT,'production_plan.json'));initialized=true;}catch(e){if(e.code!=='ENOENT')throw e;}
 if(initialized)for(const [f,b]of result.activeHoldOutputs)gate((await readExactFile(LAYOUT_ROOT,f)).equals(b),'already initialized root has missing/archived/unknown active sentinel; init will not reseed it');
 // The shared loader cannot see an initialized production until this final
 // plan write. Interrupted preparation before it can safely resume exclusive
 // byte-identical copies, without confusing missing holds with archived holds.
 const planOutput=result.outputs.find(([f])=>at(f,result.newContext.planFile));
 await writeIndependentFiles(LAYOUT_ROOT,[...result.outputs.filter(([f])=>!at(f,result.newContext.planFile)),...result.activeHoldOutputs,planOutput]);
 console.log(JSON.stringify({initialized:true,...summary}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();

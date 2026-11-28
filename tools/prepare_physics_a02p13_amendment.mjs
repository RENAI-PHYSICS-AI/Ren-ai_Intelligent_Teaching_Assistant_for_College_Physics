// Additive A02/p13 branch only. No source commit, TTS, ASR, video, pass,
// hold-resolution, publication, or index action is implemented here.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PUBLIC_ROOT,CORE_NAMES,sha,same,inside,hashFile,validatePlanShape,loadProductionPlan,validateNarrationBundle} from './full_physics_production_plan.mjs';
import {LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,loadLayoutRevision,physicalRoot,readExactFile,assertDisjointRealOutput,writeIndependentFiles} from './prepare_physics_layout_revision.mjs';
import {AMENDMENT_ID,AMENDMENT_ROOT,AMENDMENT_MATERIAL_ROOT,CANDIDATE_ROOT,BASELINE_PDF_SHA,BASE_PLAN_SHA,BASE_MANIFEST_SHA,BASE_SELECTION_SHA,SOURCE_DIRECTORY,BACKUP_DIRECTORY,BACKUP_RECEIPT_FILE,SCOPE_FILE,AUTHORIZATION,DESIGN,UPSTREAM_PINS,loadA02CurrentBackup} from './stage_physics_a02p13_current_materials.mjs';
export {AMENDMENT_ID,AMENDMENT_ROOT,AMENDMENT_MATERIAL_ROOT,CANDIDATE_ROOT,BASELINE_PDF_SHA,BASE_PLAN_SHA,BASE_MANIFEST_SHA,BASE_SELECTION_SHA,stageA02CurrentMaterials,loadA02CurrentBackup} from './stage_physics_a02p13_current_materials.mjs';

const SELF=fileURLToPath(import.meta.url),WORK=path.join(AMENDMENT_ROOT,'dawua','lesson02'),BASE_WORK=path.join(LAYOUT_ROOT,'dawua','lesson02');
export const MANIFEST_FILE=path.join(AMENDMENT_ROOT,'amendment_manifest.json');
export const SELECTION_FILE=path.join(AMENDMENT_ROOT,'release_selection.json');
export const TEXT_CERTIFICATE_FILE=path.join(WORK,'inherited_text_review.json');
export const BACKUP_RECEIPT_SHA='4e7366ddd8c09d2abc38a44741a525ddbd19d2edd41c79c36902565810c2ed3e';
export const BACKUP_SCOPE_SHA='1e6aa325ae16d93582689148c8bb854928b2ed4e8c85d501767f00e2fd26c7c5';
export const PROBE=Object.freeze({path:path.join(AMENDMENT_MATERIAL_ROOT,'probes/current-baseline-001/structural_probe.json'),sha256:'6c098a7caf4c5148af7bb1f70fbda733220649a5b230d40931249f94e3009906'});
export const QUALIFICATION=Object.freeze({path:path.join(AMENDMENT_MATERIAL_ROOT,'probes/current-baseline-001/span_qualification.json'),sha256:'317d703c1046dc649c62ea4929a613d8e44697a6b9b7a6d8b2ab7d4b4be71102'});
const ORIGINAL_PPT_SVG=Object.freeze({path:path.join(AMENDMENT_MATERIAL_ROOT,'probes/current-baseline-001/A02-p013/picture-01-variant-01-original.svg'),sha256:'8265597c4414c37a81e2c7dcc7cbc2003f2153734ef643b0d3aa580af29fa689'});
const AUTHOR=Object.freeze({path:path.resolve('tools/repair_physics_a02_p013_amended_candidate.py'),sha256:'e5503925976c74d5fc35d53357ef3cf520251b5483d0c1fb5fa3be3159ac2ab1'});
// Frozen only AFTER the root's actual private author run and static inspection.
// These are not whole-video approval, source commit, ASR, or listening passes.
export const CANDIDATE_PROOF_PINS=Object.freeze({
 pdf:Object.freeze({path:path.join(CANDIDATE_ROOT,'lesson.pdf'),sha256:'8b4ed404a658eb006874c17c9ebcccd30340d8817f759744f9a70428cd75f236'}),
 report:Object.freeze({path:path.join(CANDIDATE_ROOT,'CANDIDATE_STRUCTURAL_REPORT.json'),sha256:'39b7192914b69b0c25c2a62b72a09de456933c537a2fe224b79365cd0a95e7dc'}),
 staticQa:Object.freeze({path:path.join(AMENDMENT_MATERIAL_ROOT,'reviews','ROOT_STATIC_CANDIDATE_REVIEW.json'),sha256:'2c1b44d48e382ee30088a45f8d044a970c38dcf5c9fac2692807e0d49e6069d3'}),
});
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o),ref=(p,h)=>({path:p,sha256:h});
const need=(v,m)=>{if(!v)throw Error('A02 amendment preparation: '+m);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const hash=h=>typeof h==='string'&&/^[0-9a-f]{64}$/u.test(h);
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const a02=l=>l.courseId==='dawua'&&l.lessonNo===2;
const SOURCE_KEYS={'lesson.md':'lesson_markdown','lesson.pdf':'pdf','lesson.pptx':'powerpoint','逐字稿.md':'script_markdown','逐字稿.pdf':'script_pdf'};
const HOLD_FILES=Object.freeze([path.join(BASE_WORK,'visual_review_hold.json'),UPSTREAM_PINS.piVisualHold.path,UPSTREAM_PINS.additionalHold.path,path.join(BASE_WORK,'inherited_issues','layout_revision_hold_seed.json'),path.join(BASE_WORK,'inherited_issues','pi_visual_review_hold.json')]);
function noErrors(o,label){need(o&&typeof o==='object'&&!Array.isArray(o),label+' object required');for(const k of ['errors','unresolvedErrors'])if(Object.hasOwn(o,k))need(Array.isArray(o[k])&&o[k].length===0,label+' unresolved/type error');need(o.passed!==false,label+' explicitly failed');}

export function validateA02CandidateEvidence(report,qa,pins){
 need(pins&&hash(pins.report?.sha256)&&hash(pins.staticQa?.sha256)&&hash(pins.pdf?.sha256),'real candidate/report/actual-static-QA pins have not been frozen');
 need(at(pins.report.path,path.join(CANDIDATE_ROOT,'CANDIDATE_STRUCTURAL_REPORT.json'))&&at(pins.staticQa.path,path.join(AMENDMENT_MATERIAL_ROOT,'reviews','ROOT_STATIC_CANDIDATE_REVIEW.json'))&&at(pins.pdf.path,path.join(CANDIDATE_ROOT,'lesson.pdf')),'candidate proof paths differ');
 need(report?.schemaVersion===1&&report.kind==='a02_p013_only_private_pdf_candidate'&&report.status==='candidate_only_not_visually_reviewed'&&report.amendmentId===AMENDMENT_ID&&report.courseId==='dawua'&&report.lessonNo===2,'candidate report identity');
 need(report.basePdfSha256===BASELINE_PDF_SHA&&report.pageCount===34&&same(report.deltaTargetPages,[13])&&same(report.carriedForwardTargets,[28])&&same(report.actualVisualResolutionTargets,[13,28])&&same(report.nonTargetPages,Array.from({length:34},(_,i)=>i+1).filter(p=>p!==13)),'candidate scope/carry-forward differs');
 need(at(report.sourcePdf,path.join(BACKUP_DIRECTORY,'lesson.pdf'))&&report.sourcePdfSha256===BASELINE_PDF_SHA&&at(report.candidatePdf,pins.pdf.path)&&report.candidatePdfSha256===pins.pdf.sha256&&pins.pdf.sha256!==BASELINE_PDF_SHA,'candidate PDF binding');
 const s=report.targetPageStructuralProof;
 need(s?.all33NonTargetPagesRawDecodedResourcesIdentical===true&&s.allPageBoxesPresenceAndOtherEntriesIdentical===true&&s.allOriginalNativeFontsMediaAnnotationsCatalogPreserved===true,'protected 33 pages/native resources not proven');
 need(report.p13PixelDifference?.changedOutsideOldClipUnionNewFrame===0&&report.p13PixelDifference.addedPaddingPixels===0,'p13 changed outside exact approved envelope');
 need(report.p28CarryProof?.changedPixels===0&&report.p28CarryProof.rawDecodedContentsAndResourcesUnchanged===true,'p28 earlier repair was not carried forward exactly');
 need(report.allCanonicalBackupStagingFilesAndVoiceHoldLedgerReverified===true&&report.visualReviewPassed===false&&report.holdResolved===false&&report.publicationAllowed===false&&report.publicWrites===0&&report.ttsCalls===0,'structural proof relabeled production approval');
 need(same(report.authorTool,AUTHOR)&&report.completeOriginalPptxSvgSha256===ORIGINAL_PPT_SVG.sha256,'exact actual author/original PPT SVG proof differs');
 for(const [name,r]of [['probe',PROBE],['qualification',QUALIFICATION],['backupReceipt',ref(BACKUP_RECEIPT_FILE,BACKUP_RECEIPT_SHA)],['backupScope',ref(SCOPE_FILE,BACKUP_SCOPE_SHA)]])need(at(report.evidence?.[name]?.path,r.path)&&report.evidence[name].sha256===r.sha256,'candidate evidence differs: '+name);
 need(qa?.schemaVersion===1&&qa.kind==='a02_p013_static_candidate_review'&&qa.amendmentId===AMENDMENT_ID&&qa.passed===true&&typeof qa.reviewer==='string'&&qa.reviewer.trim()&&Number.isFinite(Date.parse(qa.reviewedAt))&&same(qa.actuallyViewedPages,[13,28])&&same(qa.deltaTargetPages,[13])&&same(qa.carriedForwardTargets,[28]),'real root static review absent');
 need(same(qa.candidatePdf,pins.pdf)&&same(qa.structuralReport,pins.report)&&qa.wholeVideoReviewed===false&&qa.holdResolved===false&&qa.sourceCommitPerformed===false&&qa.publicationAllowed===false,'static observations must bind candidate but not approve video');
 need(Array.isArray(qa.observations)&&same(qa.observations.map(o=>o.page),[13,28])&&qa.observations.every(o=>typeof o.observation==='string'&&o.observation.trim()),'static actual observations incomplete');
 for(const o of qa.observations)noErrors(o,'static observation');
 noErrors(qa,'static QA');return true;
}

export function validateUnchangedSelection(base,newSelection,planSha,manifestSha,futureSourceHashes){
 need(base?.lessons?.length===56&&newSelection?.lessons?.length===56&&base.fallbackAllowed===false&&newSelection.fallbackAllowed===false,'exact56 no-fallback selection required');
 need(newSelection.amendmentId===AMENDMENT_ID&&newSelection.baseReleaseSelection.sha256===BASE_SELECTION_SHA&&newSelection.newProductionPlanSha256===planSha&&same(newSelection.manifest,ref(MANIFEST_FILE,manifestSha)),'new selection root binding');
 for(let i=0;i<56;i++){const old=base.lessons[i],n=newSelection.lessons[i];if(!a02(old))need(same(n,old),'an unaffected selected lesson changed');else need(same(n,{...clone(old),selected:'amendment',selectedRoot:AMENDMENT_ROOT,selectedPlanSha256:planSha,selectedWorkDirectory:WORK,sourceHashes:clone(futureSourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}),'A02 selection differs outside exact amendment override');}
 return true;
}

export function buildA02AmendmentArtifacts(input){
 const {baseRevision,backup,pins,report,qa,raw,holdSnapshots,toolSha256}=input;
 need(baseRevision?.newContext?.planSha256===BASE_PLAN_SHA&&baseRevision.manifestSha256===BASE_MANIFEST_SHA&&baseRevision.selectionSha256===BASE_SELECTION_SHA&&at(baseRevision.newContext.root,LAYOUT_ROOT),'fixed base revision required');
 validatePlanShape(baseRevision.newContext.plan,LAYOUT_ROOT);validateA02CandidateEvidence(report,qa,pins);
 need(backup?.sha256===BACKUP_RECEIPT_SHA&&at(backup.path,BACKUP_RECEIPT_FILE)&&backup.receipt.scope.sha256===BACKUP_SCOPE_SHA&&same(backup.receipt.sourceHashes,baseRevision.newContext.plan.lessons.find(a02).sourceHashes),'exact actual CURRENT double backup required');
 need(hash(toolSha256),'self tool pin missing');
 const baseLesson=baseRevision.newContext.plan.lessons.find(a02),plan=clone(baseRevision.newContext.plan),inventory=clone(baseRevision.newContext.inventory);
 plan.inventory.path=path.join(AMENDMENT_ROOT,'course_inventory.json');
 for(const c of plan.courses)c.workDirectory=path.join(AMENDMENT_ROOT,c.id);
 for(const l of plan.lessons){l.workDirectory=path.join(AMENDMENT_ROOT,l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}`);l.reviewedNarrationFile=path.join(AMENDMENT_ROOT,'reviewed_narration',l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}.json`);if(a02(l))l.sourceHashes['lesson.pdf'].sha256=pins.pdf.sha256;}
 const lesson=plan.lessons.find(a02),future=clone(lesson.sourceHashes);
 for(const r of inventory.lessons)if(r.course==='大学物理A'&&r.lesson_order===2){r.source_sha256[SOURCE_KEYS['lesson.pdf']]=pins.pdf.sha256;r.layout_amendment={amendment_id:AMENDMENT_ID,changed_core_names:['lesson.pdf'],baseline_pdf_sha256:BASELINE_PDF_SHA,future_pdf_sha256:pins.pdf.sha256,delta_target_pages:[13],carried_forward_targets:[28],narration_inventory_text_unchanged:true};}
 inventory.kind='fixed_56_a02_p013_additive_amendment_inventory';inventory.production_plan_file=path.join(AMENDMENT_ROOT,'production_plan.json');inventory.source_inventory=ref(baseRevision.newContext.plan.inventory.path,baseRevision.newContext.plan.inventory.sha256);
 const inventoryBytes=bytes(inventory);plan.inventory.sha256=sha(inventoryBytes);
 const baseLayoutMetadata=clone(plan.layoutRevision);delete plan.layoutRevision;
 plan.layoutAmendment={schemaVersion:1,kind:'a02-p013-additive-pdf-layout-only',amendmentId:AMENDMENT_ID,baseRoot:LAYOUT_ROOT,basePlanSha256:BASE_PLAN_SHA,baseManifestSha256:BASE_MANIFEST_SHA,baseSelectionSha256:BASE_SELECTION_SHA,baseLayoutRevisionMetadata:baseLayoutMetadata,manifestFile:MANIFEST_FILE,releaseSelectionFile:SELECTION_FILE,changedCoreNames:['lesson.pdf'],scriptBytesUnchanged:true,audioMode:'independent_identical_byte_import_only_no_tts_authorized',onlyInitializedLessons:['dawua-02'],sourceCommitRequired:true,allUpstreamHoldsMustBeInherited:true,newWholeVideoVisualReviewRequired:true,preparationTool:ref(SELF,toolSha256),candidate:clone(pins),backupReceipt:ref(BACKUP_RECEIPT_FILE,BACKUP_RECEIPT_SHA)};
 validatePlanShape(plan,AMENDMENT_ROOT);
 const planBytes=bytes(plan),newContext={root:AMENDMENT_ROOT,planFile:path.join(AMENDMENT_ROOT,'production_plan.json'),plan,planSha256:sha(planBytes),inventory,profile:baseRevision.newContext.profile};
 for(const n of ['spec','sourceReview','narrationReview'])need(Buffer.isBuffer(raw[n]),'raw historical evidence absent');
 const bundle=validateNarrationBundle(newContext,lesson,raw.spec,raw.narrationReview,raw.sourceReview);need(bundle.spec.segments.length===92,'exact A02 92 unchanged segments required');
 for(const o of [bundle.source,bundle.review,...bundle.source.pages])noErrors(o,'historical review');
 const oldFiles={spec:ref(path.join(BASE_WORK,'script.json'),sha(raw.spec)),sourceReview:ref(baseLesson.reviewedNarrationFile,sha(raw.sourceReview)),narrationReview:ref(path.join(BASE_WORK,'narration_review.json'),sha(raw.narrationReview))};
 const copiedFiles={spec:ref(path.join(WORK,'script.json'),sha(raw.spec)),sourceReview:ref(lesson.reviewedNarrationFile,sha(raw.sourceReview)),narrationReview:ref(path.join(WORK,'narration_review.json'),sha(raw.narrationReview))};
 const certificate={schemaVersion:1,kind:'a02_additive_historical_text_review_inheritance_not_new_reading',amendmentId:AMENDMENT_ID,courseId:'dawua',course:'大学物理A',lessonNo:2,scopePages:clone(lesson.scopePages),oldRoot:LAYOUT_ROOT,newRoot:AMENDMENT_ROOT,basePlanSha256:BASE_PLAN_SHA,newPlanSha256:newContext.planSha256,oldFiles,copiedFiles,rawScriptBytesUnchanged:true,rawReviewBytesUnchanged:true,inheritedPriorActualTextReview:true,newTextReadingPerformed:false,newListeningPerformed:false,newVisualReviewPerformed:false,newAsrInferencePerformed:false,productionApprovalCreated:false,limitations:'The raw existing source/segment reviews retain all original claims, plan hashes and paths. This byte-copy certificate is not a new read, listening test, ASR, visual inspection, source commit, or publication approval.'};
 const certificateBytes=bytes(certificate),snapshots=clone(holdSnapshots);
 need(snapshots.length===HOLD_FILES.length&&new Set(snapshots.map(s=>s.original.path)).size===snapshots.length,'all five upstream holds/seed/additional issue must be snapshotted');
 for(const [i,s]of snapshots.entries()){const protectedRef=backup.receipt.protectedFiles.find(f=>at(f.path,HOLD_FILES[i]));need(protectedRef&&at(s.original.path,HOLD_FILES[i])&&s.sha256===protectedRef.sha256&&s.original.sha256===s.sha256&&at(s.path,path.join(WORK,'inherited_issues',`upstream-${String(i+1).padStart(2,'0')}.json`)),'raw hold snapshot boundary/hash differs');}
 const seed={schemaVersion:1,kind:'a02_p013_amendment_pending_actual_new_video_acceptance_seed',amendmentId:AMENDMENT_ID,courseId:'dawua',lessonNo:2,scopePages:clone(lesson.scopePages),deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],newProductionPlanSha256:newContext.planSha256,baseProductionPlanSha256:BASE_PLAN_SHA,upstreamRawHolds:snapshots,lateUpstreamHoldsMustBeEnumeratedAtRelease:true,actualNewMp4Inspected:false,holdResolved:false,publicationApproved:false};
 const seedBytes=bytes(seed),seedRef=ref(path.join(WORK,'inherited_issues','amendment_hold_seed.json'),sha(seedBytes));
 const manifest={schemaVersion:1,kind:'immutable_a02_p013_additive_amendment_manifest',amendmentId:AMENDMENT_ID,productionId:PRODUCTION_ID,baseRoot:LAYOUT_ROOT,newRoot:AMENDMENT_ROOT,basePlan:ref(baseRevision.newContext.planFile,BASE_PLAN_SHA),newPlan:ref(newContext.planFile,newContext.planSha256),baseManifest:ref(path.join(LAYOUT_ROOT,'layout_revision_manifest.json'),BASE_MANIFEST_SHA),baseSelection:ref(path.join(LAYOUT_ROOT,'release_selection.json'),BASE_SELECTION_SHA),newInventory:ref(plan.inventory.path,plan.inventory.sha256),preparationTool:ref(SELF,toolSha256),authorization:clone(AUTHORIZATION),design:clone(DESIGN),baselineBackupReceipt:ref(BACKUP_RECEIPT_FILE,BACKUP_RECEIPT_SHA),baselineBackupScope:ref(SCOPE_FILE,BACKUP_SCOPE_SHA),courseId:'dawua',lessonNo:2,key:'dawua-02',sourceDirectory:SOURCE_DIRECTORY,baselineSourceHashes:clone(baseLesson.sourceHashes),futureSourceHashes:future,candidate:{pdf:clone(pins.pdf),structuralReport:clone(pins.report),staticQa:clone(pins.staticQa),probe:clone(PROBE),qualification:clone(QUALIFICATION)},deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],sourceCommitReceiptFile:path.join(WORK,'source_commit_receipt.json'),rawText:copiedFiles,textInheritance:ref(TEXT_CERTIFICATE_FILE,sha(certificateBytes)),rawUpstreamHoldSnapshots:snapshots,upstreamHoldSeed:seedRef,activeHoldFile:path.join(WORK,'visual_review_hold.json'),onlyInitializedLessons:['dawua-02'],other55SelectionObjectsUnchanged:true,scriptBytesUnchanged:true,newTextReadingsClaimed:0,newAsrInferences:0,sourceCommitsCreated:false,visualHoldsResolved:false,productionApprovalsCreated:false,ttsCalls:0,publicWrites:0};
 const manifestBytes=bytes(manifest),manifestSha=sha(manifestBytes),selection=clone(baseRevision.selection);
 selection.kind='immutable_exact_56_a02_p013_additive_release_selection';selection.amendmentId=AMENDMENT_ID;selection.baseReleaseSelection=ref(path.join(LAYOUT_ROOT,'release_selection.json'),BASE_SELECTION_SHA);selection.newRoot=AMENDMENT_ROOT;selection.newProductionPlanSha256=newContext.planSha256;selection.manifest=ref(MANIFEST_FILE,manifestSha);
 selection.lessons=selection.lessons.map(o=>a02(o)?{...o,selected:'amendment',selectedRoot:AMENDMENT_ROOT,selectedPlanSha256:newContext.planSha256,selectedWorkDirectory:WORK,sourceHashes:future,sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:o);
 validateUnchangedSelection(baseRevision.selection,selection,newContext.planSha256,manifestSha,future);
 const activeBytes=bytes({schemaVersion:1,kind:'inherited_a02_p013_amendment_pending_actual_new_video_acceptance',amendmentId:AMENDMENT_ID,courseId:'dawua',lessonNo:2,key:'dawua-02',newProductionPlanSha256:newContext.planSha256,manifest:ref(MANIFEST_FILE,manifestSha),immutableSeed:seedRef,actualNewMp4Inspected:false,holdResolved:false,publicationApproved:false});
 const outputs=[[plan.inventory.path,inventoryBytes],[MANIFEST_FILE,manifestBytes],[SELECTION_FILE,bytes(selection)],[copiedFiles.spec.path,raw.spec],[copiedFiles.sourceReview.path,raw.sourceReview],[copiedFiles.narrationReview.path,raw.narrationReview],[TEXT_CERTIFICATE_FILE,certificateBytes],[seedRef.path,seedBytes],[newContext.planFile,planBytes]];
 return {newContext,baseRevision,lesson,baseLesson,manifest,manifestSha256:manifestSha,manifestBytes,selection,selectionSha256:sha(bytes(selection)),baselineBackupReceipt:backup,outputs,activeHold:{path:manifest.activeHoldFile,sha256:sha(activeBytes),bytes:activeBytes}};
}

async function readInputs(){
 need(CANDIDATE_PROOF_PINS!==null,'candidate and real root static-QA have not yet been produced/frozen; no placeholder init allowed');
 const baseRevision=await loadLayoutRevision(LAYOUT_ROOT),backup=await loadA02CurrentBackup();need(backup.sha256===BACKUP_RECEIPT_SHA&&backup.receipt.scope.sha256===BACKUP_SCOPE_SHA,'current backup binding drift');
 const pins=clone(CANDIDATE_PROOF_PINS),report=JSON.parse(await readExactFile(EVIDENCE_ROOT,pins.report.path,pins.report.sha256)),qa=JSON.parse(await readExactFile(EVIDENCE_ROOT,pins.staticQa.path,pins.staticQa.sha256));
 validateA02CandidateEvidence(report,qa,pins);const pdf=await readExactFile(EVIDENCE_ROOT,pins.pdf.path,pins.pdf.sha256);need(pdf.subarray(0,5).toString()==='%PDF-','candidate is not actual PDF');
 // Reopen every fixed report evidence and PNG reference; no trust in JSON's
 // claim that a referenced file exists. No inference or render is run here.
 const named=[EVIDENCE_ROOT,LAYOUT_ROOT,OLD_ROOT,PUBLIC_ROOT,path.resolve('tools')],roots=[...new Set([...named,...await Promise.all(named.map(p=>fs.realpath(p)))])];
 async function verifyRefs(o){if(!o||typeof o!=='object')return;if(path.isAbsolute(o.path||'')&&hash(o.sha256)){const root=roots.find(r=>inside(r,o.path));need(root,'unknown candidate evidence root');await readExactFile(root,o.path,o.sha256);}for(const v of Object.values(o))if(v&&typeof v==='object')await verifyRefs(v);}
 await verifyRefs(report.evidence);await verifyRefs(qa);
 for(const q of [report.p13PixelDifference,report.p28CarryProof])for(const which of ['source','candidate']){const file=q[which+'Png'],h=q[which+'PngSha256'];need(at(path.dirname(file||''),CANDIDATE_ROOT)&&hash(h),'candidate PNG proof escaped exact candidate root');await readExactFile(EVIDENCE_ROOT,file,h);}
 await readExactFile(EVIDENCE_ROOT,path.join(CANDIDATE_ROOT,'p13-vector-donor.pdf'),report.donorPdfSha256);await readExactFile(EVIDENCE_ROOT,path.join(CANDIDATE_ROOT,'p13-original-picture-overlay.svg'),report.overlaySvgSha256);await readExactFile(EVIDENCE_ROOT,ORIGINAL_PPT_SVG.path,ORIGINAL_PPT_SVG.sha256);await verifyRefs(report.authorTool);
 need(report.helperPins&&typeof report.helperPins==='object'&&!Array.isArray(report.helperPins),'actual author helper ledger missing');for(const [file,h]of Object.entries(report.helperPins)){need(file.startsWith('tools/')&&!file.includes('..')&&hash(h),'invalid actual helper reference');await readExactFile(path.resolve('tools'),path.resolve(file),h);}
 classifyA02CanonicalPdf(sha(await readExactFile(PUBLIC_ROOT,path.join(SOURCE_DIRECTORY,'lesson.pdf'))),pins.pdf.sha256);
 const baseLesson=baseRevision.newContext.plan.lessons.find(a02),raw={};
 for(const [name,file]of [['spec',path.join(BASE_WORK,'script.json')],['sourceReview',baseLesson.reviewedNarrationFile],['narrationReview',path.join(BASE_WORK,'narration_review.json')]]){const original=backup.receipt.protectedFiles.find(p=>at(p.path,file));need(original,'original raw text evidence not in baseline ledger');raw[name]=await readExactFile(LAYOUT_ROOT,file,original.sha256);}
 const holdSnapshots=[],holdBuffers=new Map();
 for(const [i,file]of HOLD_FILES.entries()){const source=backup.receipt.protectedFiles.find(p=>at(p.path,file));need(source,'protected original hold/seed missing');const root=file.startsWith(OLD_ROOT)?OLD_ROOT:LAYOUT_ROOT,b=await readExactFile(root,file,source.sha256),s={path:path.join(WORK,'inherited_issues',`upstream-${String(i+1).padStart(2,'0')}.json`),sha256:sha(b),original:ref(file,sha(b))};holdSnapshots.push(s);holdBuffers.set(s.path,b);}
 return {baseRevision,backup,pins,report,qa,raw,holdSnapshots,holdBuffers,toolSha256:await hashFile(SELF)};
}
export async function prepareA02Amendment({write=false}={}){need(write===false,'API is read-only; private init requires explicit CLI --init');const input=await readInputs(),r=buildA02AmendmentArtifacts(input);for(const s of r.manifest.rawUpstreamHoldSnapshots)r.outputs.push([s.path,input.holdBuffers.get(s.path)]);return r;}
export async function loadA02Amendment(root=AMENDMENT_ROOT){
 need(at(root,AMENDMENT_ROOT),'only fixed additive amendment root allowed');await physicalRoot(AMENDMENT_ROOT);const expected=await prepareA02Amendment();for(const [f,b]of expected.outputs)need((await readExactFile(AMENDMENT_ROOT,f,sha(b))).equals(b),'immutable additive branch drift');
 const newContext=await loadProductionPlan(AMENDMENT_ROOT);need(newContext.planSha256===expected.newContext.planSha256,'new branch plan changed');return {...expected,newContext};
}

export function classifyA02CanonicalPdf(digest,futureSha){need(hash(futureSha)&&futureSha!==BASELINE_PDF_SHA&&hash(digest),'real future and canonical hashes required');need(digest===BASELINE_PDF_SHA||digest===futureSha,'canonical PDF is neither current baseline nor approved exact amendment');return digest===BASELINE_PDF_SHA?'baseline':'amended';}
export function validateA02CommitEvidence({revision,receipt,intent,staged,intentBytes,stagedBytes,canonicalIdentity,stagePresent}){
 const m=revision.manifest,common={schemaVersion:1,amendmentId:AMENDMENT_ID,key:'dawua-02',courseId:'dawua',lessonNo:2,manifestSha256:revision.manifestSha256,newPlanSha256:revision.newContext.planSha256,basePlanSha256:BASE_PLAN_SHA,baselineSourceHashes:m.baselineSourceHashes,futureSourceHashes:m.futureSourceHashes,onlyChangedCore:'lesson.pdf'};
 const work=revision.lesson.workDirectory,ir=ref(path.join(work,'source_commit_journal','intent.json'),sha(intentBytes)),sr=ref(path.join(work,'source_commit_journal','staged.json'),sha(stagedBytes));
 for(const [o,k]of [[intent,'a02-p013-amendment-source-intent'],[staged,'a02-p013-amendment-source-staged'],[receipt,'a02-p013-amendment-source-commit']])need(o?.kind===k&&Object.entries(common).every(([k,v])=>same(o[k],v)),'commit evidence identity/baseline binding differs');
 need(typeof intent.token==='string'&&intent.token.trim()&&Number.isFinite(Date.parse(intent.createdAt))&&Number.isFinite(Date.parse(staged.stagedAt)),'intent/staging time/ownership missing');
 need(same(staged.intent,ir)&&same(receipt.journal,{intent:ir,staged:sr}),'actual receipt does not bind exact raw journals');
 const i=staged.stageIdentity;need(i&&Object.keys(i).length===5&&same(Object.keys(i).sort(),['bytes','dev','ino','nlink','sha256'])&&i.nlink==='1'&&typeof i.dev==='string'&&i.dev&&typeof i.ino==='string'&&i.ino&&Number.isSafeInteger(i.bytes)&&i.bytes>0&&i.sha256===m.futureSourceHashes['lesson.pdf'].sha256,'stage physical identity invalid');
 need(same(i,canonicalIdentity)&&same(receipt.stageIdentity,i)&&stagePresent===false,'canonical inode/size/SHA differs from owned atomically renamed stage');
 need(receipt.committed===true&&receipt.actualCanonicalPdfSha256===i.sha256&&Number.isFinite(Date.parse(receipt.committedAt))&&typeof receipt.recoveredAfterAtomicRename==='boolean','actual commit receipt incomplete');return true;
}
export async function verifyA02AmendmentBaseline(revision,{requireCommitted=true}={}){
 need(typeof requireCommitted==='boolean'&&revision?.newContext&&at(revision.newContext.root,AMENDMENT_ROOT),'loaded fixed amendment context required');
 const loaded=await loadA02Amendment();need(loaded.manifestSha256===revision.manifestSha256&&loaded.newContext.planSha256===revision.newContext.planSha256&&same(loaded.lesson,revision.lesson),'caller supplied foreign revision');
 const backup=loaded.baselineBackupReceipt,shaExpected=loaded.manifest.futureSourceHashes['lesson.pdf'].sha256;let digest,stat;
 // Only ORIGINAL 34 materials are mandatory. A precise same-directory source
 // transaction stage is owned by the commit module, never a hidden-file skip.
 for(const f of backup.receipt.files){const file=path.join(SOURCE_DIRECTORY,f.relative),b=await readExactFile(PUBLIC_ROOT,file);if(path.normalize(f.relative)==='lesson.pdf'){digest=sha(b);stat=await fs.lstat(file);}else need(sha(b)===f.sha256&&b.length===f.bytes,'canonical original non-PDF material changed');}
 const currentStatus=classifyA02CanonicalPdf(digest,shaExpected);
 if(!requireCommitted)return {ready:true,currentStatus,materialOnly:true,productionApproval:false};
 if(currentStatus==='baseline')return {ready:false,currentStatus,reason:'waiting_for_exact_amended_pdf_source_commit'};
 const work=loaded.lesson.workDirectory;let raw;try{raw=await readExactFile(AMENDMENT_ROOT,loaded.manifest.sourceCommitReceiptFile);}catch(e){if(e.code==='ENOENT')return {ready:false,currentStatus,reason:'amended_pdf_present_but_source_commit_receipt_missing'};throw e;}
 const intentBytes=await readExactFile(AMENDMENT_ROOT,path.join(work,'source_commit_journal','intent.json')),stagedBytes=await readExactFile(AMENDMENT_ROOT,path.join(work,'source_commit_journal','staged.json')),receipt=JSON.parse(raw);
 const stage=path.join(SOURCE_DIRECTORY,`.lesson.a02p13-${loaded.manifestSha256.slice(0,12)}.staging.pdf`);let stagePresent=false;try{await fs.lstat(stage);stagePresent=true;}catch(e){if(e.code!=='ENOENT')throw e;}
 validateA02CommitEvidence({revision:loaded,receipt,intent:JSON.parse(intentBytes),staged:JSON.parse(stagedBytes),intentBytes,stagedBytes,canonicalIdentity:{dev:String(stat.dev),ino:String(stat.ino),nlink:String(stat.nlink),bytes:stat.size,sha256:digest},stagePresent});
 const last=await fs.lstat(path.join(SOURCE_DIRECTORY,'lesson.pdf'));need(String(last.dev)===String(stat.dev)&&String(last.ino)===String(stat.ino)&&last.size===stat.size&&last.nlink===1&&sha(await readExactFile(PUBLIC_ROOT,path.join(SOURCE_DIRECTORY,'lesson.pdf')))===digest,'canonical PDF changed during receipt verification');
 return {ready:true,currentStatus,receipt,receiptSha256:sha(raw),productionApproval:false};
}
export function parseA02AmendmentArguments(args){need(args.length<=1&&args.every(s=>['--preflight','--init'].includes(s)),'only read-only default/--preflight or explicit private --init allowed');return {init:args.includes('--init')};}
export async function main(args=process.argv.slice(2)){
 const {init}=parseA02AmendmentArguments(args),r=await prepareA02Amendment();
 if(init){await assertDisjointRealOutput(AMENDMENT_ROOT,[OLD_ROOT,LAYOUT_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT]);let initialized=false;try{await fs.lstat(r.newContext.planFile);initialized=true;}catch(e){if(e.code!=='ENOENT')throw e;}if(initialized)need((await readExactFile(AMENDMENT_ROOT,r.activeHold.path)).equals(r.activeHold.bytes),'init may not reseed missing/archived/unknown sentinel');const plan=r.outputs.find(([f])=>at(f,r.newContext.planFile));await writeIndependentFiles(AMENDMENT_ROOT,[...r.outputs.filter(([f])=>!at(f,r.newContext.planFile)),[r.activeHold.path,r.activeHold.bytes],plan]);await loadA02Amendment();}
 console.log(JSON.stringify({status:init?'private-a02-amendment-initialized':'read-only-a02-amendment-preflight',root:AMENDMENT_ROOT,planSha256:r.newContext.planSha256,manifestSha256:r.manifestSha256,selectionSha256:r.selectionSha256,completePlanLessons:56,initializedLessons:['dawua-02'],unchangedSelectionObjects:55,sourceCommits:0,newApprovals:0,ttsCalls:0,publicWrites:0}));
}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

// V5 preserves V4 f5a509/156f31; only string-type guards precede collector absolute-path tests.
// Additive fixed A11/A12/A15 private metadata only. Default is read-only.
// No source commit, voice import, worker, inference, rendering, hold or release action.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PUBLIC_ROOT,COURSES,CORE_NAMES,PROFILE_PATH,REFERENCE_SHA,sha,same,inside,validatePlanShape,validateNarrationBundle} from './full_physics_production_plan.mjs';
import {readExactFile,physicalRoot,assertDisjointRealOutput} from './prepare_physics_layout_revision.mjs';

const SELF=fileURLToPath(import.meta.url);
export const TIGHT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_tight_edges_20261025');
export const BASE_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');
export const LAYOUT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const PI_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const EVIDENCE_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
export const MATERIAL_ROOT=path.join(EVIDENCE_ROOT,'amendments/A11_A12_A15_tight_edges_20261025');
export const CANDIDATE_ROOT=path.join(EVIDENCE_ROOT,'candidates/a11-a12-a15-tight-edges-additive-001');
export const REVISION_ID='physics-layout-tight-edges-20261025';
export const MANIFEST_FILE=path.join(TIGHT_ROOT,'tight_edges_manifest.json');
export const SELECTION_FILE=path.join(TIGHT_ROOT,'release_selection.json');
// Fixed actual author input-ledger executables: reads only, never executed.
export const RUNTIME_FILES=Object.freeze([
 r('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe','3602f2bb1a10f2cbab4c36886218a33c1ab3db87290e73b033c46c77147d0237',92825416),
 r('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe','7ca29857be967e4a8c57309e65ef2c3fc62c7993e2ea8da64aaff94749a0cd35',65840),
 r('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','4bb4545b4ab80a3cf463a588ce570ca42de38fe6db16e3baeb0798ac75b4648b',5438280)
].map(x=>Object.freeze({...x,path:path.resolve(x.path)})));
const QA_DIR=path.join(MATERIAL_ROOT,'reviews/CANDIDATE_COMPLETE_PRIVATE_QA_INVENTORY_20261025_001/actual-observations-001');
function r(p,h,b){return {path:p,sha256:h,...(b===undefined?{}:{bytes:b})};}
export const PINS=Object.freeze({
 basePlan:r(path.join(BASE_ROOT,'production_plan.json'),'8ab4fb59d9a34b3df690666b161e0af04d99e94a3210ead9f138e490847c2f61'),
 baseManifest:r(path.join(BASE_ROOT,'complete_diagrams_manifest.json'),'c81edb86bec3408db24b333c2f524adef4681424cc2d921726cf2dcf1bc8d4a8'),
 baseSelection:r(path.join(BASE_ROOT,'release_selection.json'),'1e52a89bff84b39fde4234060f52149d2663e1b92b91bb79c9d39d7a213cf385'),
 baseInventory:r(path.join(BASE_ROOT,'course_inventory.json'),'8fd75ac6b6bc0e3abd79921bc9d9204e85605bffb516f7cd6460683a55d3ec4e'),
 layoutPlan:r(path.join(LAYOUT_ROOT,'production_plan.json'),'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09'),
 layoutManifest:r(path.join(LAYOUT_ROOT,'layout_revision_manifest.json'),'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905'),
 backup:r(path.join(MATERIAL_ROOT,'BASELINE_BACKUP_RECEIPT.json'),'02c86842b345dd625dbd5ea39414d322cfad523970fa6ce95e88928dbd2f98d8'),
 oldBackup:r(path.join(EVIDENCE_ROOT,'remaining_originals_36/BACKUP_RECEIPT.json'),'80289440bdef0f369bb197b9f7d4209328fad3fcd83cfac9cc8fcfa939ffda1a'),
 old94:r(path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002/CANDIDATE_STRUCTURAL_REPORT.json'),'880b9b9c78ce98067a64726c97178ba50776a8d65bc15810a9b749ba2f91d4e1'),
 old94Qa:r(path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002/STATIC_TARGET_QA_COVERAGE_94.json'),'0e617c787d613a711045b6668eca259ebc5d28d90faad9678030d9f6629a7079'),
 transfer:r(path.join(MATERIAL_ROOT,'audits/canonical_to_old94_transfer_inventory_20261025_001/TRANSFER_FACTS.json'),'0c59039671508a7008220d6a6e0330c7f85d40eb1861a9f7e420395bfefaf8ac'),
 qualification:r(path.join(MATERIAL_ROOT,'probes/current-baselines-001/structural_qualification_report.json'),'f9ef830df96280047f930970f03ef58de6e3f975e4b769855ddc449c5f26502f'),
 a15Qualification:r(path.join(MATERIAL_ROOT,'probes/a15-nested-qualifier-v4-001/A15_NESTED_QUALIFICATION_V4_ADDENDUM.json'),'2343a81bf1839f392514c8b39c12060501a3e90fdc49234b7b477b16588ae46d'),
 aggregate:r(path.join(CANDIDATE_ROOT,'CANDIDATE_STRUCTURAL_REPORT.json'),'88d513844661fb3b75b15c271d11113a75facc67a912cb7776ee4234709be11f'),
 qa:r(path.join(QA_DIR,'ACTUAL_PRIVATE_CANDIDATE_VISUAL_OBSERVATIONS_INVENTORY_20261025_001.json'),'360a0db192d650a9975ec87a75725239a06bb76f4d9f8d9318bdd14d31721d76'),
 observations:r(path.join(QA_DIR,'ACTUAL_PRIVATE_VISUAL_PAGE_AND_VIEW_LEDGER.json'),'1b224a118943d69077e0bdd3c845e2d41b9ccc93612e426b2081cb26629df200'),
 post:r(path.join(QA_DIR,'POST_VISUAL_INPUT_RECHECK_LEDGER.json'),'accc227f977666a85f5731e3e25b1721eaac4caa126e4241ec58dd932a023459'),
 authorization:r(path.join(EVIDENCE_ROOT,'USER_AUTHORIZATION.json'),'6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'),
 design:r(path.join(MATERIAL_ROOT,'design/REMAINING34_ADDITIVE_INPUT_SELECTION_STATIC_REVIEW_PIPELINE_20261025_001.md'),'b02cd83b5592d2bc4e9a47892ae35c75343e2a3f6db1a741d544765143c46925')
});
for(const value of Object.values(PINS))Object.freeze(value);
export const TARGETS=Object.freeze([
 {lessonNo:11,pages:33,segments:92,delta:[27],carry:[5,20,24],baseline:'30275bbdd0e9bad3849630e4d6f4510b4a0e4a90149a8910f0e6cb96e643149e',old94:'1aade7b6c5fa46d97bdf5587fc2a008cfa8b0146a6c021b561c39fb0b86011cc',pdf:'daaac2cb7bc729270224c8c50c71d79bcc4de12ffbeeaeb3fd27c3be207f188a',report:'d6476636b25a359102d56d8aa1cb3e1f2620b02a3843c6837b190eea61614517'},
 {lessonNo:12,pages:30,segments:83,delta:[24],carry:[21,27],baseline:'4c49beb7162463e5781138f75de4db50f7b1c352bb7d222f60cdd25fc950f1da',old94:'e73df2f9ffd4769f45c4ab282e3dc84a2ce54cc3e9e2276a781cd9f1f940b934',pdf:'b313123cf11cca5dd82a9ba568a0e423efd78cdeb8c1a1f2f388cd5c375372c2',report:'38fcfca6fcfd85e4fa85fc421a86bbd880dab3ae25946273c600f3dc70658d7f'},
 {lessonNo:15,pages:33,segments:94,delta:[18,24],carry:[20,27,30],baseline:'7d7bbd98b9852ec8f593904c280e57992071acbe8e9932774fcc06e76c9d2a10',old94:'54443bcfacb8abd9c1d7f4dc8cb055be4e0fb91c34008b6f1cc55fe4ea4e7fe4',pdf:'972f3259b9b826928d97174caabd1b31436d2b370baf54c7d646a59fc3281087',report:'4976f9cae84d16b0fabced0d950dfe5a0d078b2428d82f6ff83e2718a74ea92c'}
].map(x=>Object.freeze({...x,delta:Object.freeze(x.delta),carry:Object.freeze(x.carry)})));
const need=(ok,m)=>{if(!ok)throw Error('Tight-edge preparation: '+m);};
// Exact logical paths from pinned02c868. Physical aliases are not extra routes.
export const FIXED_TIGHT_CLOSURE_ROUTES=Object.freeze([
 ...[[11,'11_静电场与电场强度'],[12,'12_高斯定理及其应用'],[15,'15_磁感应强度与磁通量']].flatMap(([no,title])=>[
  {path:path.join(PUBLIC_ROOT,'大学物理A和B/大学物理A',title,'assets'),root:PUBLIC_ROOT},
  ...['backups','staging'].map(label=>({path:path.join(EVIDENCE_ROOT,'remaining_originals_36',label,'大学物理A',title),root:EVIDENCE_ROOT})),
  {path:path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002',`dawua-${no}`),root:EVIDENCE_ROOT},
  {path:path.join(PI_ROOT,'dawua',`lesson${no}`,'local_asr'),root:PI_ROOT},
  {path:path.join(PI_ROOT,'asr_independent/dawua',`lesson${no}`),root:PI_ROOT},
  {path:path.join(MATERIAL_ROOT,'probes/current-baselines-001',`A${no}`),root:EVIDENCE_ROOT}
 ]),
 {path:path.join(MATERIAL_ROOT,'probes/a15-nested-qualifier-v4-001'),root:EVIDENCE_ROOT}
].map(x=>Object.freeze(x)));
export function fixedTightClosureRoot(p){
 need(typeof p==='string'&&path.isAbsolute(p)&&p===path.resolve(p),'closure must use its exact canonical logical path');
 const found=FIXED_TIGHT_CLOSURE_ROUTES.find(x=>x.path===p);need(found,'unknown fixed22 closure; no fallback root');return found.root;
}
export function validateFixedTightClosureSet(closures){
 need(Array.isArray(closures)&&closures.length===22&&same(closures.map(c=>c?.path).sort(),FIXED_TIGHT_CLOSURE_ROUTES.map(x=>x.path).sort()),'exact pinned22 closure paths required');
 for(const c of closures)fixedTightClosureRoot(c.path);return true;
}
// Pure physical/type/identity gate also used by initial and late closure reads.
export function validateFixedTightClosureDirectory(closurePath,expected,observed,realRoot){
 const root=fixedTightClosureRoot(closurePath);need(expected&&typeof expected.path==='string'&&expected.path===path.resolve(expected.path)&&(expected.path===closurePath||inside(closurePath,expected.path)),'closure directory escaped its pinned subtree');
 need(typeof realRoot==='string'&&path.isAbsolute(realRoot)&&observed?.path===expected.path&&observed.directory===true&&observed.symbolic===false&&expected.identity?.nlink===1&&observed.identity?.nlink===1&&String(observed.identity.dev)===expected.identity.dev&&String(observed.identity.ino)===expected.identity.ino&&observed.realPath===expected.realPath&&observed.realPath===path.join(realRoot,path.relative(root,expected.path)),'pinned closure directory identity/type/physical suffix changed');
 return true;
}

const clone=x=>structuredClone(x),bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const digest=h=>typeof h==='string'&&/^[0-9a-f]{64}$/u.test(h);
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const work=n=>path.join(TIGHT_ROOT,'dawua',`lesson${String(n).padStart(2,'0')}`);
const selected=l=>l.courseId==='dawua'&&TARGETS.some(s=>s.lessonNo===l.lessonNo);
const candidate=s=>r(path.join(CANDIDATE_ROOT,`dawua-${s.lessonNo}`,'lesson.pdf'),s.pdf);
const report=s=>r(path.join(CANDIDATE_ROOT,`dawua-${s.lessonNo}`,'CANDIDATE_STRUCTURAL_REPORT.json'),s.report);
function clean(o,label){need(o&&typeof o==='object'&&!Array.isArray(o),label+' object');for(const n of ['errors','unresolvedErrors','newDefectsObserved'])if(Object.hasOwn(o,n))need(Array.isArray(o[n])&&o[n].length===0,label+' error/type');need(o.passed!==false,label+' failed');}
function checkRef(v,expected){need(v&&at(v.path,expected.path)&&v.sha256===expected.sha256,'fixed reference differs: '+expected.path);if(Object.hasOwn(expected,'bytes'))need(v.bytes===expected.bytes,'reference byte count');}
export function parseTightArguments(args){need(Array.isArray(args)&&args.length<=1&&args.every(x=>['--preflight','--import','--init'].includes(x)),'only default/--preflight/--import(read-only) or explicit --init');return {init:args[0]==='--init'};}
export function validateInitialTightPdf(no,h){const s=TARGETS.find(x=>x.lessonNo===no);need(s&&h===s.baseline,'initial canonical must be original baseline, never old94/future without owned commit');return 'baseline';}
export function validateTightStagedOld94CandidateRef(value,lessonNo){
 const s=TARGETS.find(x=>x.lessonNo===lessonNo);need(s&&value&&typeof value==='object'&&!Array.isArray(value)&&same(Object.keys(value).sort(),['path','sha256'])&&value.path===path.join(MATERIAL_ROOT,'staging/candidateBases',`A${s.lessonNo}`,'lesson.pdf')&&value.sha256===s.old94,'exact two-key staged old94 candidate path/SHA required');
 return true;
}

// These are pinned, already performed static observations, never a new review.
export function validateTightCandidateEvidence({aggregate,reports,qa,observations,post}){
 need(aggregate?.kind==='three_private_additive_candidate_reports_not_approval'&&aggregate.totalPages===96&&aggregate.exactNewTargets===4&&aggregate.carryPages===8&&aggregate.unchangedPages===92&&aggregate.sameParentSpanGroups===25&&aggregate.visualReviewPassed===false&&aggregate.publicationAllowed===false,'aggregate scope/approval differs');
 need(same(reports?.map(x=>x.lessonNo),[11,12,15])&&same(aggregate.reports?.map(x=>x.lessonNo),[11,12,15]),'exact ordered three reports');
 need(qa?.schemaVersion===1&&qa.kind==='actual_private_candidate_pdf_visual_and_independent_preservation_summary'&&typeof qa.reviewer==='string'&&qa.reviewer.trim(),'actual static QA missing');clean(qa,'static QA');
 for(const n of ['mp4ReviewPerformed','listeningPerformed','nativePptRenderingPerformed','productionVisualPass','sourceCommitApproval','publicationAllowed'])need(qa[n]===false,'static review mislabeled '+n);
 need(qa.pdfWrites===0&&same(qa.actualViewedCounts,{candidatePagesOnContacts:96,completeMdOriginalRefs:70,completePptOriginalVariantsIncludingExtraFormulas:20,contactSheets:17,nativeCandidatePages:28,threeXBoundaryZooms:4}),'actual static view scope differs');
 checkRef(qa.aggregateReport,PINS.aggregate);checkRef(qa.actualObservationLedger,PINS.observations);checkRef(qa.postVisualInputRecheck,PINS.post);
 need(observations?.kind==='limited_actual_private_candidate_visual_observations'&&observations.reviewer===qa.reviewer,'actual observation ledger identity');clean(observations,'observation ledger');
 for(const n of ['listeningPerformed','mp4ReviewPerformed','nativePptRenderingPerformed','productionVisualPass'])need(observations[n]===false,'observation ledger fake production approval');
 for(const[n,count]of [['candidatePages',96],['completeOriginalComparisonsActuallyViewed',90],['contactsActuallyViewed',17],['nativeSizeViewsActuallyViewed',28],['threeXLowerBoundaryZoomsActuallyViewed',4]])need(Array.isArray(observations[n])&&observations[n].length===count,'actual observation coverage '+n);
 need(post?.kind==='actual_same_python_pre_post_visual_input_check'&&post.originalRecordedInputCount===336&&Array.isArray(post.files)&&post.files.length===545&&post.sameRuntimeIdentityAndShaUnchanged===true&&post.notCrossRuntimeDeviceIdentityComparison===true,'original post-visual byte ledger missing');clean(post,'post ledger');
 for(const f of post.files)need(path.isAbsolute(f.path||'')&&digest(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&Array.isArray(f.pythonIdentity)&&f.pythonIdentity.length===3&&f.pythonIdentity[2]===1,'malformed historical post file');
 need(new Set(post.files.map(x=>path.resolve(x.path))).size===545,'duplicate post-visual input paths');
 need(same(qa.lessons?.map(x=>x.lessonNo),[11,12,15]),'static lesson scope');
 need(same(qa.targets?.map(x=>[x.lessonNo,x.page]),TARGETS.flatMap(s=>s.delta.map(p=>[s.lessonNo,p])))&&same(qa.carryPagesActuallyCompared?.map(x=>[x.lessonNo,x.page]),TARGETS.flatMap(s=>s.carry.map(p=>[s.lessonNo,p]))),'exact four delta/eight carry actual observations');
 for(const[i,s]of TARGETS.entries()){
  const t=reports[i],q=qa.lessons[i];checkRef(aggregate.reports[i],report(s));checkRef(t.candidatePdf,candidate(s));checkRef(t.actualBackupReceipt,PINS.backup);checkRef(t.old94Report,PINS.old94);checkRef(t.transferFacts,PINS.transfer);checkRef(q.candidatePdf,candidate(s));checkRef(q.actualReport,report(s));
  need(t.schemaVersion===1&&t.kind==='fixed_four_tight_edges_additive_private_candidate_not_approval'&&t.courseId==='dawua'&&t.pageCount===s.pages&&t.canonicalQualificationPdfSha256===s.baseline&&validateTightStagedOld94CandidateRef(t.baseIsActualStagedOld94Candidate,s.lessonNo)&&same(t.deltaTargetPages,s.delta)&&same(t.carriedForwardTargets,s.carry),'per-lesson baseline/scope differs');
  need(q.pageCount===s.pages&&same(q.newTargets,s.delta)&&same(q.carry,s.carry)&&q.allOtherStructuresAndPixelsRecomputedExact===true&&q.globalAnnotationsNamesFontsMp4BoxesRetained===true,'static lesson evidence differs');
  need(t.visualReviewPassed===false&&t.holdResolved===false&&t.publicationAllowed===false&&t.sourceWrites===0&&t.voiceWrites===0&&t.publicWrites===0,'candidate converted into production approval');
  need(t.structural?.allNonTargetAndCarryRawDecodedOperatorsGlyphResourcesExact===true&&t.structural.originalBoxesPresenceAnnotationsNamesFontsMp4AndResourceStreamMultiplicityRetained===true&&same(t.structural.targetOutsideProofs?.map(x=>x.page),s.delta),'native/outside/source preservation missing');
  need(same(t.targetPixelProofs?.map(x=>x.page),s.delta)&&t.targetPixelProofs.every(x=>x.proof?.changedOutsideOldClipUnionNewFrame===0&&x.proof.addedPaddingPixels===0&&x.independentArrayProof?.changedOutside===0&&x.independentArrayProof.paddingPixels===0),'delta union/padding evidence');
  const other=Array.from({length:s.pages},(_,i)=>i+1).filter(n=>!s.delta.includes(n));need(same(t.allNonTargetPixelProofs?.map(x=>x.page),other)&&t.allNonTargetPixelProofs.every(x=>x.changedPixels===0&&x.old94Carry===s.carry.includes(x.page))&&t.wholeNonTargetPixelPageCount===other.length,'all non-delta and carry pixels missing');
  const pages=observations.candidatePages.filter(x=>x.lessonNo===s.lessonNo);need(same(pages.map(x=>x.page),Array.from({length:s.pages},(_,i)=>i+1))&&pages.every(x=>x.candidateActuallyViewedOnContact===true&&typeof x.observation==='string'&&x.observation.trim()&&x.newTarget===s.delta.includes(x.page)&&x.old94Carry===s.carry.includes(x.page)),'not all actual candidate pages viewed');
  for(const n of [...s.delta,...s.carry])need(qa.targets.concat(qa.carryPagesActuallyCompared).some(x=>x.lessonNo===s.lessonNo&&x.page===n&&typeof x.observation==='string'&&x.observation.trim()),'target/carry observation absent');
 }
 return true;
}

export function validateTightSelection(base,selection,planSha,manifestSha,rows){
 need(base?.fallbackAllowed===false&&selection?.fallbackAllowed===false&&base.lessons?.length===56&&selection.lessons?.length===56,'fixed56 no fallback');
 need(selection.revisionId===REVISION_ID&&selection.newProductionPlanSha256===planSha&&same(selection.baseReleaseSelection,PINS.baseSelection)&&same(selection.manifest,r(MANIFEST_FILE,manifestSha)),'selection bindings');
 for(let i=0;i<56;i++){const old=base.lessons[i],row=rows.find(x=>x.key===old.key),expected=row?{...clone(old),selected:'tight-edges',selectedRoot:TIGHT_ROOT,selectedPlanSha256:planSha,selectedWorkDirectory:work(old.lessonNo),sourceHashes:clone(row.futureSourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:old;need(same(expected,selection.lessons[i]),'only exact3 overrides; other53 must remain byte-meaning exact');}
 for(const[n,c]of [['tight-edges',3],['complete-diagrams',3],['layout',32],['pi',18]])need(selection.lessons.filter(x=>x.selected===n).length===c,'fixed routing counts '+n);return true;
}

const RAW_NAMES=Object.freeze(['spec','sourceReview','narrationReview']);
const PI_PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const TEXT_AUDIT=r(path.join(PI_ROOT,'audits/pi_revision_input_audit_2026-10-24T10-20-03-154Z_eb79ac.json'),'92658dc6caa2012c3db2bc1203fb971d828c885f0a7f84783453052ef170bcf4');
function rawPaths(root,l){const w=path.join(root,l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}`);return {spec:path.join(w,'script.json'),sourceReview:path.join(root,'reviewed_narration',l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}.json`),narrationReview:path.join(w,'narration_review.json')};}
export function fixedTextDescriptor(layoutManifest,l){
 const s=TARGETS.find(x=>l?.courseId==='dawua'&&x.lessonNo===l.lessonNo);need(s&&l.course==='大学物理A'&&same(l.scopePages,Array.from({length:s.pages},(_,i)=>i+1))&&at(l.workDirectory,path.join(LAYOUT_ROOT,'dawua',`lesson${s.lessonNo}`))&&at(l.reviewedNarrationFile,path.join(LAYOUT_ROOT,'reviewed_narration/dawua',`lesson${s.lessonNo}.json`)),'only fixed three original layout raw namespaces');
 need(layoutManifest?.schemaVersion===1&&Array.isArray(layoutManifest.lessons)&&layoutManifest.lessons.length===56,'fixed0bce text manifest required');const rows=layoutManifest.lessons.filter(x=>x.key===key(l));need(rows.length===1&&rows[0].courseId===l.courseId&&rows[0].lessonNo===l.lessonNo&&same(rows[0].scopePages,l.scopePages),'fixed text manifest lesson identity');const d=rows[0].textInheritance,p=rawPaths(LAYOUT_ROOT,l);
 need(d&&same(Object.keys(d).sort(),['certificate','narrationReview','sourceReview','spec']),'fixed0bce four text refs required');
 for(const n of RAW_NAMES)need(d[n]&&same(Object.keys(d[n]).sort(),['path','sha256'])&&at(d[n].path,p[n])&&digest(d[n].sha256),'fixed0bce raw text ref '+n);
 need(d.certificate&&same(Object.keys(d.certificate).sort(),['path','sha256'])&&at(d.certificate.path,path.join(l.workDirectory,'inherited_text_review.json'))&&digest(d.certificate.sha256),'fixed0bce certificate ref');return d;
}
export function validateFrozenHistoricalText({layoutManifest,lesson,backup,raw,historical}){
 const d=fixedTextDescriptor(layoutManifest,lesson);need(historical&&Buffer.isBuffer(historical.certificateRaw)&&historical.certificateRaw.length>0&&sha(historical.certificateRaw)===d.certificate.sha256,'original text certificate raw bytes differ');const c=JSON.parse(historical.certificateRaw),pi=rawPaths(PI_ROOT,lesson);
 need(c.schemaVersion===1&&c.kind==='historical_actual_text_review_inheritance_not_new_reading'&&c.revisionId==='physics-layout-only-20261024'&&c.productionId===PRODUCTION_ID&&at(c.oldRoot,PI_ROOT)&&at(c.newRoot,LAYOUT_ROOT)&&c.oldProductionPlanSha256===PI_PLAN_SHA&&c.newProductionPlanSha256===PINS.layoutPlan.sha256&&c.courseId===lesson.courseId&&c.course===lesson.course&&c.lessonNo===lesson.lessonNo&&same(c.scopePages,lesson.scopePages),'original certificate plan/lesson identity');
 need(c.sourceLessonMarkdownSha256===lesson.sourceHashes['lesson.md'].sha256&&c.sourceTranscriptMarkdownSha256===lesson.sourceHashes['逐字稿.md'].sha256&&same(c.historicalTextAudit,TEXT_AUDIT),'original certificate source/audit identity');
 for(const n of ['rawScriptBytesUnchanged','rawReviewBytesUnchanged','orderedIdsPagesTitlesSpeechCaptionsAndSourceNarrationHashesUnchanged','inheritedPriorActualTextReview'])need(c[n]===true,'original certificate inheritance claim differs');
 for(const n of ['newTextReadingPerformed','newListeningPerformed','newVisualReviewPerformed','newAsrInferencePerformed','productionApprovalCreated'])need(c[n]===false,'certificate must not claim new approval');
 need(c.oldFiles&&c.copiedFiles&&same(Object.keys(c.oldFiles).sort(),RAW_NAMES.slice().sort())&&same(Object.keys(c.copiedFiles).sort(),RAW_NAMES.slice().sort())&&backup.protectedStableFiles?.length===931,'original Pi931 and both certificate raw maps required');const originalPiFiles={},selectedLayoutFiles={};
 for(const n of RAW_NAMES){
  need(Buffer.isBuffer(raw?.[n])&&raw[n].length>0&&sha(raw[n])===d[n].sha256&&same(c.copiedFiles[n],d[n]),'selected layout raw not original0bce bytes '+n);
  need(same(c.oldFiles[n],r(pi[n],d[n].sha256)),'certificate original Pi path/SHA differs '+n);const preserved=backup.protectedStableFiles.filter(f=>at(f.path,pi[n]));need(preserved.length===1&&preserved[0].sha256===d[n].sha256&&Number.isSafeInteger(preserved[0].bytes)&&preserved[0].bytes>0,'original Pi raw absent/changed in fixed931 '+n);const old=historical.piRaw?.[n];need(Buffer.isBuffer(old)&&old.length===preserved[0].bytes&&raw[n].length===preserved[0].bytes&&sha(old)===d[n].sha256&&old.equals(raw[n]),'original Pi/layout raw byte/length equality differs '+n);
  originalPiFiles[n]=r(pi[n],d[n].sha256,old.length);selectedLayoutFiles[n]=r(d[n].path,d[n].sha256,raw[n].length);
 }
 return {layoutManifest:clone(PINS.layoutManifest),certificate:r(d.certificate.path,d.certificate.sha256,historical.certificateRaw.length),originalPiFiles,selectedLayoutFiles};
}

// Pure construction. All actual I/O is a separate qualification/writer below.
export function buildTightArtifacts(input){
 const {baseContext,layoutContext,baseSelection,baseManifest,layoutManifest,backup,rawBundles,historicalText,evidence,upstreamRefs,inputLedger,toolSha256}=input;
 need(baseContext?.planSha256===PINS.basePlan.sha256&&at(baseContext.root,BASE_ROOT)&&layoutContext?.planSha256===PINS.layoutPlan.sha256&&at(layoutContext.root,LAYOUT_ROOT),'fixed actual contexts');
 need(at(baseContext.plan?.voiceProfile?.path,PROFILE_PATH)&&baseContext.plan.voiceProfile.sha256==='4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1'&&same(baseContext.plan.voiceProfile,layoutContext.plan?.voiceProfile),'exact unchanged approved voice profile');
 need(baseManifest?.newPlan?.sha256===PINS.basePlan.sha256&&baseManifest.newInventory?.sha256===PINS.baseInventory.sha256&&same(baseSelection.manifest,PINS.baseManifest)&&baseSelection.newProductionPlanSha256===PINS.basePlan.sha256,'base metadata binding');
 validatePlanShape(baseContext.plan,BASE_ROOT);validatePlanShape(layoutContext.plan,LAYOUT_ROOT);need(digest(toolSha256),'self SHA required');validateTightCandidateEvidence(evidence);
 need(backup?.schemaVersion===1&&backup.kind==='a11_a12_a15_four_tight_edges_dual_baseline_preservation'&&at(backup.materialRoot,MATERIAL_ROOT)&&same(backup.currentSources?.map(x=>x.lessonNo),[11,12,15])&&same(backup.candidateBases?.map(x=>x.lessonNo),[11,12,15]),'fixed dual baseline receipt');
 const plan=clone(baseContext.plan),inventory=clone(baseContext.inventory);
 plan.inventory.path=path.join(TIGHT_ROOT,'course_inventory.json');for(const c of plan.courses)c.workDirectory=path.join(TIGHT_ROOT,c.id);
 for(const l of plan.lessons){l.workDirectory=path.join(TIGHT_ROOT,l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}`);l.reviewedNarrationFile=path.join(TIGHT_ROOT,'reviewed_narration',l.courseId,`lesson${String(l.lessonNo).padStart(2,'0')}.json`);if(selected(l))l.sourceHashes['lesson.pdf'].sha256=TARGETS.find(s=>s.lessonNo===l.lessonNo).pdf;}
 for(const s of TARGETS){const row=inventory.lessons.find(x=>x.course==='大学物理A'&&x.lesson_order===s.lessonNo);need(row&&row.actual_markdown_slide_count===s.pages,'inventory fixed page coverage');row.source_sha256.pdf=s.pdf;row.tight_edges_revision={revision_id:REVISION_ID,changed_core_names:['lesson.pdf'],canonical_baseline_pdf_sha256:s.baseline,old94_candidate_pdf_sha256:s.old94,future_pdf_sha256:s.pdf,delta_target_pages:clone(s.delta),carried_forward_targets:clone(s.carry),narration_inventory_text_unchanged:true};}
 inventory.kind='fixed56_three_tight_edges_additive_inventory';inventory.production_plan_file=path.join(TIGHT_ROOT,'production_plan.json');inventory.source_inventory=clone(PINS.baseInventory);const inventoryBytes=bytes(inventory);plan.inventory.sha256=sha(inventoryBytes);
 const prior=clone(plan.completeDiagramsRevision);delete plan.completeDiagramsRevision;
 plan.tightEdgesRevision={schemaVersion:1,kind:'four-tight-edges-three-pdf-private-metadata-only',revisionId:REVISION_ID,baseRoot:BASE_ROOT,basePlan:clone(PINS.basePlan),baseManifest:clone(PINS.baseManifest),baseSelection:clone(PINS.baseSelection),priorCompleteDiagramsMetadata:prior,manifestFile:MANIFEST_FILE,releaseSelectionFile:SELECTION_FILE,changedCoreNames:['lesson.pdf'],scriptBytesUnchanged:true,onlyInitializedLessons:['dawua-11','dawua-12','dawua-15'],sourceCommitRequired:true,allUpstreamHoldsMustBeInherited:true,newWholeVideoVisualReviewRequired:true,holdArtifactsNotCreatedByPreparation:true,noProductionRoutingAuthorized:true,preparationTool:r(SELF,toolSha256)};
 validatePlanShape(plan,TIGHT_ROOT);need(plan.lessons.reduce((n,x)=>n+x.scopePages.length,0)===1699,'original1699 pages required');const planBytes=bytes(plan),planSha=sha(planBytes),newContext={root:TIGHT_ROOT,planFile:path.join(TIGHT_ROOT,'production_plan.json'),plan,planSha256:planSha,inventory,profile:baseContext.profile};
 const outputs=[[plan.inventory.path,inventoryBytes],[newContext.planFile,planBytes]],rows=[];
 for(const s of TARGETS){
  const l=plan.lessons.find(x=>x.courseId==='dawua'&&x.lessonNo===s.lessonNo),old=layoutContext.plan.lessons.find(x=>x.courseId==='dawua'&&x.lessonNo===s.lessonNo),choice=baseSelection.lessons.find(x=>x.key===key(l)),cur=backup.currentSources.find(x=>x.lessonNo===s.lessonNo),cb=backup.candidateBases.find(x=>x.lessonNo===s.lessonNo);
  need(choice?.selected==='layout'&&at(choice.selectedRoot,LAYOUT_ROOT)&&choice.selectedPlanSha256===PINS.layoutPlan.sha256&&at(choice.selectedWorkDirectory,old.workDirectory)&&same(choice.sourceHashes,old.sourceHashes)&&same(baseContext.plan.lessons.find(x=>key(x)===key(l)).sourceHashes,old.sourceHashes)&&old.sourceHashes['lesson.pdf'].sha256===s.old94&&old.scopePages.length===s.pages,'selected original narration must be exact layout5e, not complete3 empty work/fallback');
  need(cur?.courseId==='dawua'&&cur.pdfSha256===s.baseline&&at(cur.sourceDirectory,l.sourceDirectory)&&cb.pdfSha256===s.old94&&at(cb.sourceDirectory,path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002',key(l)))&&cur.files?.length>=5&&cb.files?.length>=2,'actual selected dual closures');
  const baseline=clone(old.sourceHashes);baseline['lesson.pdf'].sha256=s.baseline;for(const name of CORE_NAMES){const f=cur.files.find(x=>path.normalize(x.relative)===name);need(f&&at(f.path,l.sourceHashes[name].path)&&f.sha256===baseline[name].sha256,'five baseline sources differ');}
  const raw=rawBundles?.[s.lessonNo];need(raw&&['spec','sourceReview','narrationReview'].every(n=>Buffer.isBuffer(raw[n])),'three exact historical raw buffers required');const authority=validateFrozenHistoricalText({layoutManifest,lesson:old,backup,raw,historical:historicalText?.[s.lessonNo]});const b=validateNarrationBundle(newContext,l,raw.spec,raw.narrationReview,raw.sourceReview);for(const o of [b.source,b.review,...b.source.pages])clean(o,'inherited historical text');if(s.segments)need(b.spec.segments.length===s.segments,'known original segment count');
  const original={spec:r(path.join(old.workDirectory,'script.json'),sha(raw.spec),raw.spec.length),sourceReview:r(old.reviewedNarrationFile,sha(raw.sourceReview),raw.sourceReview.length),narrationReview:r(path.join(old.workDirectory,'narration_review.json'),sha(raw.narrationReview),raw.narrationReview.length)},copied={spec:r(path.join(l.workDirectory,'script.json'),sha(raw.spec),raw.spec.length),sourceReview:r(l.reviewedNarrationFile,sha(raw.sourceReview),raw.sourceReview.length),narrationReview:r(path.join(l.workDirectory,'narration_review.json'),sha(raw.narrationReview),raw.narrationReview.length)};
  const namespaces=[PI_ROOT,LAYOUT_ROOT].flatMap(root=>{const w=path.join(root,'dawua',`lesson${s.lessonNo}`);return [w,path.join(w,'inherited_issues')];});const refs=upstreamRefs?.[s.lessonNo];need(Array.isArray(refs)&&refs.length>0&&refs.every(x=>path.isAbsolute(x.path||'')&&digest(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&namespaces.some(w=>at(path.dirname(x.path),w))&&evidenceName(path.basename(x.path))),'all current exact-lesson upstream evidence references required');need(new Set(refs.map(x=>path.resolve(x.path))).size===refs.length,'duplicate current evidence refs');
  const cert={schemaVersion:1,kind:'tight_edges_historical_raw_text_review_inheritance_not_new_reading',revisionId:REVISION_ID,key:key(l),courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,scopePages:clone(l.scopePages),oldRoot:LAYOUT_ROOT,newRoot:TIGHT_ROOT,oldProductionPlanSha256:PINS.layoutPlan.sha256,newProductionPlanSha256:planSha,oldFiles:original,copiedFiles:copied,frozenHistoricalAuthority:authority,rawScriptBytesUnchanged:true,rawReviewBytesUnchanged:true,inheritedPriorActualTextReview:true,newTextReadingPerformed:false,newListeningPerformed:false,newVisualReviewPerformed:false,newAsrInferencePerformed:false,productionApprovalCreated:false};const certBytes=bytes(cert);
  const row={key:key(l),courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,scopePages:clone(l.scopePages),sourceDirectory:l.sourceDirectory,baseSelected:clone(choice),baselineSourceHashes:baseline,futureSourceHashes:clone(l.sourceHashes),candidate:{pdf:candidate(s),structuralReport:report(s),aggregate:clone(PINS.aggregate),staticQa:clone(PINS.qa),actualObservationLedger:clone(PINS.observations),postVisualInputRecheck:clone(PINS.post)},deltaTargetPages:clone(s.delta),carriedForwardTargets:clone(s.carry),requiredVisualTargets:[...s.delta,...s.carry].sort((a,b)=>a-b),rawText:{original,copied},textInheritance:r(path.join(l.workDirectory,'inherited_text_review.json'),sha(certBytes)),currentMaterials:clone(cur),old94CandidateMaterials:clone(cb),upstreamEvidenceRefs:clone(refs),sourceCommitReceiptFile:path.join(l.workDirectory,'source_commit_receipt.json'),sourceCommitSchemaNotYetImplemented:true,readiness:'uncommitted_no_render_or_release_route',upstreamHoldsUnresolved:true,holdReferencesOnly:true};rows.push(row);
  for(const n of ['spec','sourceReview','narrationReview'])outputs.push([copied[n].path,raw[n]]);outputs.push([row.textInheritance.path,certBytes]);
 }
 need(Array.isArray(inputLedger)&&inputLedger.length>0&&inputLedger.every(x=>path.isAbsolute(x.path||'')&&digest(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&x.identity?.nlink===1),'actual stable qualification ledger required');
 need(new Set(inputLedger.map(x=>path.resolve(x.path))).size===inputLedger.length,'duplicate qualification file paths');for(const x of inputLedger)validateStableRead(null,x);
 const ledgerBytes=bytes({schemaVersion:1,kind:'tight_edges_current_readonly_input_identity_and_hash_ledger',revisionId:REVISION_ID,files:clone(inputLedger),limits:['Same-runtime input hashes/identities re-opened before and after preparation. Not a PDF proof recomputation or actual visual/listening review.','No whole Q34 namespace freeze and no source readiness, hold clearance or production approval.']});const ledgerRef=r(path.join(TIGHT_ROOT,'preparation_input_ledger.json'),sha(ledgerBytes));outputs.push([ledgerRef.path,ledgerBytes]);
 const manifest={schemaVersion:1,kind:'immutable_four_tight_edges_three_pdf_private_metadata_manifest',revisionId:REVISION_ID,productionId:PRODUCTION_ID,newRoot:TIGHT_ROOT,baseRoot:BASE_ROOT,basePlan:clone(PINS.basePlan),baseManifest:clone(PINS.baseManifest),baseSelection:clone(PINS.baseSelection),newPlan:r(newContext.planFile,planSha),newInventory:r(plan.inventory.path,plan.inventory.sha256),preparationTool:r(SELF,toolSha256),evidence:clone(PINS),rows,inputQualificationLedger:ledgerRef,onlyInitializedLessons:rows.map(x=>x.key),other53SelectionObjectsUnchanged:true,rawTextReviewBytesUnchanged:true,holdsAreReferencesOnly:true,holdFilesCreated:false,newTextReadingsClaimed:0,newAsrInferences:0,sourceCommitsCreated:false,visualHoldsResolved:false,productionApprovalsCreated:false,ttsCalls:0,publicWrites:0,futureSourceCommitRequiresAllQ34PhasesNaturallyTerminal:true};
 const manifestBytes=bytes(manifest),manifestSha=sha(manifestBytes),selection=clone(baseSelection);Object.assign(selection,{kind:'immutable_exact56_three_tight_edges_additive_release_selection',revisionId:REVISION_ID,baseReleaseSelection:clone(PINS.baseSelection),newRoot:TIGHT_ROOT,newProductionPlanSha256:planSha,manifest:r(MANIFEST_FILE,manifestSha)});selection.lessons=selection.lessons.map(o=>{const row=rows.find(x=>x.key===o.key);return row?{...o,selected:'tight-edges',selectedRoot:TIGHT_ROOT,selectedPlanSha256:planSha,selectedWorkDirectory:work(o.lessonNo),sourceHashes:clone(row.futureSourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:o;});validateTightSelection(baseSelection,selection,planSha,manifestSha,rows);
 outputs.push([MANIFEST_FILE,manifestBytes],[SELECTION_FILE,bytes(selection)]);validateTightOutputSet(outputs);return {newContext,manifest,manifestSha256:manifestSha,selection,selectionSha256:sha(bytes(selection)),rows,outputs};
}

export function validateTightOutputSet(outputs){
 const allowed=new Set(['course_inventory.json','production_plan.json','tight_edges_manifest.json','release_selection.json','preparation_input_ledger.json',...TARGETS.flatMap(s=>[`dawua/lesson${s.lessonNo}/script.json`,`dawua/lesson${s.lessonNo}/narration_review.json`,`dawua/lesson${s.lessonNo}/inherited_text_review.json`,`reviewed_narration/dawua/lesson${s.lessonNo}.json`])].map(x=>path.join(TIGHT_ROOT,x)));
 need(Array.isArray(outputs)&&outputs.length===allowed.size,'exact private17 output files');for(const[p,b]of outputs){need(allowed.delete(path.resolve(p))&&Buffer.isBuffer(b)&&b.length>0,'unexpected/duplicate/empty output (no hold/source/voice writes)');}need(!allowed.size,'missing output');return true;
}

// Each repeat read must retain the same bytes AND physical identity; no cache
// overwrites and no Python-vs-Node device identity comparison.
export function validateStableRead(previous,current){
 need(current&&path.isAbsolute(current.path||'')&&path.isAbsolute(current.realPath||'')&&digest(current.sha256)&&Number.isSafeInteger(current.bytes)&&current.bytes>0&&current.identity&&same(Object.keys(current.identity).sort(),['dev','ino','nlink'])&&typeof current.identity.dev==='string'&&current.identity.dev.length>0&&typeof current.identity.ino==='string'&&current.identity.ino.length>0&&current.identity.ino!=='0'&&current.identity.nlink===1,'invalid physical input record');
 if(previous)need(same(previous,current),'same-path input bytes/identity drift');return current;
}
export function collectHashedRefs(value,out=[]){
 if(!value||typeof value!=='object')return out;if(Array.isArray(value)){for(const x of value)collectHashedRefs(x,out);return out;}
 if(typeof value.path==='string'&&path.isAbsolute(value.path)&&digest(value.sha256))out.push(r(value.path,value.sha256,value.bytes));
 for(const[k,h]of Object.entries(value))if(k.endsWith('Sha256')&&digest(h)){const p=value[k.slice(0,-6)];if(typeof p==='string'&&path.isAbsolute(p))out.push(r(p,h));}
 for(const v of Object.values(value))if(v&&typeof v==='object')collectHashedRefs(v,out);return out;
}
export async function createStableReader({io=fs,approvedRoots,approvedFiles=[]}={}){
 need(Array.isArray(approvedRoots)&&approvedRoots.length>0,'fixed approved roots required');const records=new Map(),buffers=new Map();
 async function read(p,h,expectedBytes){
  need(typeof p==='string'&&path.isAbsolute(p)&&(h===undefined||digest(h)),'invalid input path/hash');const exact=approvedFiles.find(x=>at(x.path,p));if(exact){need(h===undefined||h===exact.sha256,'fixed runtime SHA differs');need(expectedBytes===undefined||expectedBytes===exact.bytes,'fixed runtime size differs');h=exact.sha256;expectedBytes=exact.bytes;}const root=exact?path.dirname(exact.path):approvedRoots.find(x=>at(p,x)||inside(x,p));need(root,'unapproved evidence root: '+p);
  // Real production uses the established strict ancestor/root regular-file gate.
  const before=await io.lstat(p),beforeReal=await io.realpath(p),raw=io===fs?await readExactFile(root,p,h):await io.readStrict(root,p,h),st=await io.lstat(p),realPath=await io.realpath(p);need(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&before.isFile()&&!before.isSymbolicLink()&&before.nlink===1&&String(before.dev)===String(st.dev)&&String(before.ino)===String(st.ino)&&before.size===st.size&&beforeReal===realPath,'input regular nlink1/identity stable only');const b=Buffer.from(raw);
  const v={path:path.resolve(p),sha256:sha(b),bytes:b.length,realPath,identity:{dev:String(st.dev),ino:String(st.ino),nlink:st.nlink}};need(h===undefined||v.sha256===h,'input SHA drift');need(expectedBytes===undefined||v.bytes===expectedBytes,'input size drift');const id=path.resolve(p);validateStableRead(records.get(id),v);records.set(id,v);buffers.set(id,b);return b;
 }
 return {read,records,buffers,async finish(){for(const v of [...records.values()])await read(v.path,v.sha256,v.bytes);return [...records.values()].sort((a,b)=>a.path.localeCompare(b.path));}};
}

async function exists(p){try{await fs.lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function namedRoots(){const named=[BASE_ROOT,LAYOUT_ROOT,PI_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT,path.resolve('tools'),path.resolve('tmp/physics_teacher_voice_full_2ab_20261024'),path.resolve('tmp/physics_teacher_voice_20261022'),path.resolve('tmp/physics_teacher_voice_20261023')],all=[];for(const p of named){all.push(p);if(await exists(p))all.push(await fs.realpath(p));}return [...new Set(all)];}
async function tree(dir,root){const realRoot=await physicalRoot(root),out=[];async function walk(d){const st=await fs.lstat(d);need(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(d)===path.join(realRoot,path.relative(root,d)),'directory alias');for(const e of await fs.readdir(d,{withFileTypes:true})){need(!e.isSymbolicLink(),'material symlink');const p=path.join(d,e.name);if(e.isDirectory())await walk(p);else{need(e.isFile(),'nonregular closure member');out.push(path.relative(dir,p));}}}await walk(dir);return out.sort();}
async function pair(a,b){const[x,y]=await Promise.all([fs.lstat(a),fs.lstat(b)]);need(x.nlink===1&&y.nlink===1&&!(x.dev===y.dev&&x.ino===y.ino)&&await fs.realpath(a)!==await fs.realpath(b),'copies are aliases/hardlinks');}
const evidenceName=n=>/\.json$/iu.test(n)&&/asr|hold|review|receipt|certificate/iu.test(n)||/visual.*hold|hold.*visual/iu.test(n);
export function validateEvidenceListing(previous,current){need(current&&path.isAbsolute(current.path||''),'evidence directory path');if(current.absent===true)need(same(Object.keys(current).sort(),['absent','path']),'absent directory exact record');else need(path.isAbsolute(current.realPath||'')&&Array.isArray(current.files)&&current.files.every(x=>typeof x==='string'&&path.basename(x)===x)&&current.identity&&typeof current.identity.dev==='string'&&typeof current.identity.ino==='string'&&current.identity.ino&&current.identity.nlink===1,'malformed evidence directory record');if(previous)need(same(previous,current),'late evidence directory identity/name drift');return current;}
async function listingRecord(w){const realPath=await physicalRoot(w),st=await fs.lstat(w);return {path:w,realPath,identity:{dev:String(st.dev),ino:String(st.ino),nlink:st.nlink},files:(await fs.readdir(w)).filter(evidenceName).sort()};}
async function evidenceListing(read,no){const refs=[],listing=[];for(const root of [PI_ROOT,LAYOUT_ROOT])for(const sub of ['', 'inherited_issues']){const w=path.join(root,'dawua',`lesson${no}`,sub);if(!await exists(w)){listing.push({path:w,absent:true});continue;}const entry=validateEvidenceListing(null,await listingRecord(w));listing.push(entry);for(const n of entry.files){const p=path.join(w,n),b=await read(p);refs.push(r(p,sha(b),b.length));}validateEvidenceListing(entry,await listingRecord(w));}need(refs.length>0,'upstream evidence absent');return {refs,listing};}

// Read-only current qualification, not a loader/source-ready/publication factory.
export async function qualifyTightInputs(){
 const reader=await createStableReader({approvedRoots:await namedRoots(),approvedFiles:RUNTIME_FILES}),read=reader.read,json=async ref=>JSON.parse(await read(ref.path,ref.sha256,ref.bytes));const pinned={};for(const[n,ref]of Object.entries(PINS))pinned[n]=await jsonOrBytes(ref,n);
 async function jsonOrBytes(ref,n){const b=await read(ref.path,ref.sha256);return n==='design'?b:JSON.parse(b);}
 const basePlan=pinned.basePlan,layoutPlan=pinned.layoutPlan;validatePlanShape(basePlan,BASE_ROOT);validatePlanShape(layoutPlan,LAYOUT_ROOT);checkRef(basePlan.inventory,PINS.baseInventory);checkRef(basePlan.voiceProfile,{...basePlan.voiceProfile,path:PROFILE_PATH,sha256:'4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1'});need(basePlan.voiceProfile.referenceSha256===REFERENCE_SHA&&same(basePlan.voiceProfile,layoutPlan.voiceProfile),'approved voice differs');const profile=await json(basePlan.voiceProfile);await read(basePlan.voiceProfile.referenceFile,REFERENCE_SHA);
 const layoutInventory=await json(layoutPlan.inventory),baseContext={root:BASE_ROOT,planFile:PINS.basePlan.path,plan:basePlan,planSha256:PINS.basePlan.sha256,inventory:pinned.baseInventory,profile},layoutContext={root:LAYOUT_ROOT,planFile:PINS.layoutPlan.path,plan:layoutPlan,planSha256:PINS.layoutPlan.sha256,inventory:layoutInventory,profile};
 const backup=pinned.backup;need(backup.kind==='a11_a12_a15_four_tight_edges_dual_baseline_preservation','fixed backup kind');
 for(const collection of [backup.currentSources,backup.candidateBases])for(const row of collection){const s=TARGETS.find(x=>x.lessonNo===row.lessonNo);need(s&&row.courseId==='dawua','unknown backup lesson');const wanted=row.files.map(f=>path.normalize(f.relative)).sort();for(const label of ['backup','staging']){const rootDir=path.join(MATERIAL_ROOT,label==='backup'?'backups':'staging',collection===backup.currentSources?'currentSources':'candidateBases',`A${row.lessonNo}`);need(same(await tree(rootDir,EVIDENCE_ROOT),wanted),'full independent copy closure differs');}
  for(const f of row.files){need(path.relative(row.sourceDirectory,f.path)===path.normalize(f.relative),'material relative path escaped');for(const label of ['path','backup','staging']){await read(f[label],f.sha256,f.bytes);const st=await fs.lstat(f[label]),real=await fs.realpath(f[label]),i=f[label==='path'?'sourceIdentity':label+'Identity'];need(i&&String(st.dev)===i.dev&&String(st.ino)===i.ino&&st.nlink===i.nlink&&real===f[label==='path'?'sourceRealPath':label+'RealPath'],'fixed backup file identity drift');}await pair(f.path,f.backup);await pair(f.path,f.staging);await pair(f.backup,f.staging);}
  if(collection===backup.currentSources){const core=row.files.find(f=>path.normalize(f.relative)==='lesson.pdf');validateInitialTightPdf(row.lessonNo,sha(await read(core.path)));const assets=row.files.filter(f=>path.normalize(f.relative).startsWith('assets'+path.sep)).map(f=>path.relative('assets',path.normalize(f.relative))).sort();need(same(await tree(path.join(row.sourceDirectory,'assets'),PUBLIC_ROOT),assets),'canonical assets closure drift');}
 }
 async function fixedIdentity(p,i,real){const st=await fs.lstat(p);need(i&&String(st.dev)===i.dev&&String(st.ino)===i.ino&&st.nlink===i.nlink&&await fs.realpath(p)===real,'pinned material/support identity changed');}
 for(const f of backup.supportingEvidence){for(const label of ['path','backup','staging']){await read(f[label],f.sha256,f.bytes);await fixedIdentity(f[label],f[label==='path'?'sourceIdentity':label+'Identity'],f[label==='path'?'sourceRealPath':label+'RealPath']);}await pair(f.path,f.backup);await pair(f.path,f.staging);await pair(f.backup,f.staging);}
 for(const f of backup.protectedStableFiles){await read(f.path,f.sha256,f.bytes);await fixedIdentity(f.path,f.sourceIdentity,f.sourceRealPath);}
 async function fixedClosure(c){
  const root=fixedTightClosureRoot(c.path),realRoot=await physicalRoot(root);
  for(const d of [c,...c.directories]){const st=await fs.lstat(d.path);validateFixedTightClosureDirectory(c.path,d,{path:d.path,realPath:await fs.realpath(d.path),identity:{dev:String(st.dev),ino:String(st.ino),nlink:st.nlink},directory:st.isDirectory(),symbolic:st.isSymbolicLink()},realRoot);}
  return tree(c.path,root);
 }
 validateFixedTightClosureSet(backup.closures);for(const c of backup.closures)need(same(await fixedClosure(c),c.files),'fixed material directory closure drift');
 for(const s of TARGETS){const old=pinned.oldBackup.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===s.lessonNo);need(old&&old.sourceHashes['lesson.pdf'].sha256===s.baseline,'old36 selected baseline missing');for(const dir of [old.backup,old.staging])need(same(await tree(dir,EVIDENCE_ROOT),old.files.map(f=>path.normalize(f.relative)).sort()),'old36 exact selected closure');for(const f of old.files){const a=path.join(old.backup,f.relative),b=path.join(old.staging,f.relative);await read(a,f.sha256,f.bytes);await read(b,f.sha256,f.bytes);await pair(a,b);}}
 const reports=[];for(const s of TARGETS){const b=await read(candidate(s).path,s.pdf);need(b.subarray(0,5).toString()==='%PDF-','actual candidate PDF signature');reports.push(await json(report(s)));}
 const evidence={aggregate:pinned.aggregate,reports,qa:pinned.qa,observations:pinned.observations,post:pinned.post};validateTightCandidateEvidence(evidence);
 // Reopen actual refs, including static images, original diagrams, saved donors,
 // input ledgers and the 545-entry post-visual closure; never trust true alone.
 for(const o of [...reports,pinned.aggregate,pinned.qa,pinned.observations,pinned.post,pinned.transfer,pinned.qualification,pinned.a15Qualification])for(const ref of collectHashedRefs(o))await read(ref.path,ref.sha256,ref.bytes);
 const rawBundles={},historicalText={},upstreamRefs={},listings=[];for(const s of TARGETS){const l=layoutPlan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===s.lessonNo),d=fixedTextDescriptor(pinned.layoutManifest,l),raw={},piRaw={},pi=rawPaths(PI_ROOT,l);for(const n of RAW_NAMES){raw[n]=await read(d[n].path,d[n].sha256);const entries=backup.protectedStableFiles.filter(f=>at(f.path,pi[n]));need(entries.length===1&&entries[0].sha256===d[n].sha256,'fixed931 Pi raw binding missing');piRaw[n]=await read(pi[n],d[n].sha256,entries[0].bytes);}const certificateRaw=await read(d.certificate.path,d.certificate.sha256);rawBundles[s.lessonNo]=raw;historicalText[s.lessonNo]={certificateRaw,piRaw};validateFrozenHistoricalText({layoutManifest:pinned.layoutManifest,lesson:l,backup,raw,historical:historicalText[s.lessonNo]});for(const ref of collectHashedRefs(JSON.parse(certificateRaw)))await read(ref.path,ref.sha256,ref.bytes);const found=await evidenceListing(read,s.lessonNo);upstreamRefs[s.lessonNo]=found.refs;listings.push(...found.listing);}
 const toolSha256=sha(await read(SELF)),inputLedger=await reader.finish();async function recheck(){for(const l of listings)validateEvidenceListing(l,await exists(l.path)?await listingRecord(l.path):{path:l.path,absent:true});validateFixedTightClosureSet(backup.closures);for(const c of backup.closures)need(same(await fixedClosure(c),c.files),'late material directory closure drift');await reader.finish();}
 await recheck();return {baseContext,layoutContext,baseSelection:pinned.baseSelection,baseManifest:pinned.baseManifest,layoutManifest:pinned.layoutManifest,backup,rawBundles,historicalText,evidence,upstreamRefs,inputLedger,toolSha256,recheck};
}

// EXCL root is a one-shot private initialization. Failed/partial roots are kept
// and refused on retry; this is not a multi-file atomic transaction/recovery API.
export async function writeInitialTightArtifacts(built,{io=fs,recheck}={}){
 validateTightOutputSet(built.outputs);need(typeof recheck==='function','fresh input recheck required');
 const originals=built.outputs.map(([p,b])=>[p,Buffer.from(b)]),binding={manifestSha256:built.manifestSha256,planFile:built.newContext.planFile,planSha256:built.newContext.planSha256,selectionSha256:built.selectionSha256};
 function verifyOriginalArguments(){validateTightOutputSet(built.outputs);need(built.outputs.every(([p,b],i)=>p===originals[i][0]&&b.equals(originals[i][1]))&&same(binding,{manifestSha256:built.manifestSha256,planFile:built.newContext.planFile,planSha256:built.newContext.planSha256,selectionSha256:built.selectionSha256}),'original output bytes/binding changed; never rebind expectations');}
 if(io===fs)await assertDisjointRealOutput(TIGHT_ROOT,[BASE_ROOT,LAYOUT_ROOT,PI_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT,path.resolve('tmp/physics_teacher_voice_full_2ab_20261024')]);
 const dirs=new Map(),files=new Map(),existing=new Set(),mount=path.dirname(TIGHT_ROOT);
 async function directoryIdentity(p,{mountPoint=false}={}){const s=await io.lstat(p),realPath=await io.realpath(p);need((mountPoint?(s.isDirectory()||s.isSymbolicLink()):(s.isDirectory()&&!s.isSymbolicLink()))&&s.nlink===1,'output directory type/link changed');return {path:p,realPath,dev:String(s.dev),ino:String(s.ino),nlink:s.nlink,symbolic:s.isSymbolicLink()};}
 async function verifyDirs(){for(const d of dirs.values())need(same(await directoryIdentity(d.path,{mountPoint:existing.has(d.path)}),d),'first-created output ancestor identity changed');}
 async function existingAncestors(p){for(;;){const d=await directoryIdentity(p,{mountPoint:true});if(dirs.has(p))need(same(dirs.get(p),d),'existing ancestor identity changed');else{dirs.set(p,d);existing.add(p);}const up=path.dirname(p);if(up===p)break;p=up;}}
 await recheck();await existingAncestors(mount);const mountRecord=dirs.get(mount);await existingAncestors(mountRecord.realPath);await io.mkdir(TIGHT_ROOT);const realRoot=await io.realpath(TIGHT_ROOT),expected=path.join(mountRecord.realPath,path.basename(TIGHT_ROOT));need(realRoot===expected,'exclusive output root alias');const firstRoot=await directoryIdentity(TIGHT_ROOT);need(firstRoot.realPath===realRoot,'root changed between first observations');dirs.set(TIGHT_ROOT,firstRoot);await verifyDirs();
 async function parent(d){if(dirs.has(d))return;need(inside(TIGHT_ROOT,d),'output parent escaped');await parent(path.dirname(d));await verifyDirs();await io.mkdir(d);const rec=await directoryIdentity(d);need(rec.realPath===path.join(realRoot,path.relative(TIGHT_ROOT,d)),'output parent alias');dirs.set(d,rec);await verifyDirs();}
 function matches(s,f){return s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.size===f.bytes&&String(s.dev)===f.identity.dev&&String(s.ino)===f.identity.ino;}
 async function verifyFile(f){const before=await io.lstat(f.path),firstReal=await io.realpath(f.path);need(matches(before,f)&&firstReal===f.realPath,'new file original identity differs');const b=Buffer.from(await io.readFile(f.path));need(b.equals(f.raw)&&sha(b)===f.sha256,'new file original bytes differ');const after=await io.lstat(f.path);need(matches(after,f)&&await io.realpath(f.path)===f.realPath,'new file identity changed during read');}
 async function wx(p,b){const original=Buffer.from(b),hash=sha(original);await parent(path.dirname(p));await verifyDirs();const h=await io.open(p,'wx');let createdIdentity;try{const created=await h.stat();need(created.isFile()&&!created.isSymbolicLink()&&created.nlink===1&&String(created.ino)!=='0','EXCL handle has no independent created identity');createdIdentity={dev:String(created.dev),ino:String(created.ino),nlink:1};await h.writeFile(Buffer.from(original));await h.sync();}finally{await h.close();}const f={path:p,sha256:hash,bytes:original.length,identity:createdIdentity,realPath:path.join(realRoot,path.relative(TIGHT_ROOT,p)),raw:original};need(![...files.values()].some(x=>same(x.identity,f.identity)),'new output hardlink');files.set(p,f);await verifyFile(f);await verifyDirs();}
 const receiptFile=path.join(TIGHT_ROOT,'preparation_receipt.json');
 async function terminal(){verifyOriginalArguments();await recheck();await verifyDirs();const order=()=>[...(files.has(receiptFile)?[files.get(receiptFile)]:[]),...[...files.values()].filter(x=>x.path!==receiptFile)];for(const f of order())await verifyFile(f);await verifyDirs();await recheck();for(const f of order())await verifyFile(f);await verifyDirs();verifyOriginalArguments();}
 for(const[p,b]of originals)await wx(p,b);await terminal();
 const written=[...files.values()].map(({raw,realPath,...f})=>clone(f)),receipt={schemaVersion:1,kind:'tight_edges_exclusive_private_metadata_initialization',revisionId:REVISION_ID,manifest:r(MANIFEST_FILE,binding.manifestSha256),productionPlan:r(binding.planFile,binding.planSha256),selection:r(SELECTION_FILE,binding.selectionSha256),files:written,sourceWrites:0,holdWrites:0,voiceWrites:0,ttsCalls:0,publicWrites:0,noProductionReadinessOrApprovalGranted:true,limits:'FileHandle.sync and EXCL files with repeated sampled input/output/receipt and first-created ancestor identity checks. Not a hardware/directory-fsync, cross-file atomicity or post-observation guarantee. Failed evidence retained; no automatic repair/rebinding/retry.'};await wx(receiptFile,bytes(receipt));await terminal();return receipt;
}
export async function prepareRemainingTightEdgesRevision({write=false}={}){need(write===false,'API is read-only; explicit CLI --init required');return buildTightArtifacts(await qualifyTightInputs());}
async function main(){const args=parseTightArguments(process.argv.slice(2));if(args.init)need(!await exists(TIGHT_ROOT),'fixed private root already exists; never overwrite/resume');const input=await qualifyTightInputs(),built=buildTightArtifacts(input);if(args.init)await writeInitialTightArtifacts(built,{recheck:input.recheck});console.log(JSON.stringify({status:args.init?'private_metadata_initialized_not_source_ready':'readonly_qualified_not_initialized',root:TIGHT_ROOT,lessonCount:56,initializedLessonKeys:built.rows.map(x=>x.key),manifestSha256:built.manifestSha256,planSha256:built.newContext.planSha256,selectionSha256:built.selectionSha256,sourceWrites:0,holdWrites:0,voiceWrites:0,publicWrites:0,ttsCalls:0}));}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().catch(e=>{console.error(e.stack||e);process.exitCode=1;});

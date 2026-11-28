// The fixed PDF-layout release gate. Default CLI operation is read-only.
// This module never authors visual/ASR/listening decisions or generates media.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {PRODUCTION_ID,PUBLIC_ROOT,REQUIRED_VIDEO_CHECKS,sha,same,hashFile,inside,lessonNarrationReadiness,verifyCompleteVoice,verifyVideoInputs} from './full_physics_production_plan.mjs';
import {QUALITY_NAME,validateStrictIdentity,compareReceiptToStrict,runStrictPublisher,rejectNonemptyOrMalformedErrors} from './full_physics_publication_gate.mjs';
import {LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,OLD_PLAN_SHA,REVISION_ID,loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,physicalRoot} from './prepare_physics_layout_revision.mjs';
import {inspectAudioBundle,makeImportedVoice} from './reuse_physics_layout_audio.mjs';
import {verifyA19AsrInheritance as verifyAsrInheritance} from 'file:///D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024/a_completion_20261029/a19_two_phrase_contract_candidate_001/physics_a19_two_phrase_asr_inheritance_v1.mjs';
const ASR_INHERITANCE_NAME='inherited_asr_certificate.json';

export const RESOLUTION_NAME='layout_visual_resolution.json';
export const ACCEPTANCE_NAME='layout_visual_acceptance.json';
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const check=(c,m)=>{if(!c)throw Error('Layout publication gate: '+m);};
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/u.test(s);
const text=s=>typeof s==='string'&&s.trim().length>0;
const absolute=s=>typeof s==='string'&&s===s.trim()&&!/[\u0000-\u001f]/u.test(s)&&path.isAbsolute(s);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const ref=(p,h)=>({path:p,sha256:h});
const keyOf=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const errors=(o,label)=>{check(Array.isArray(o.unresolvedErrors),label+' needs explicit unresolvedErrors:[]');rejectNonemptyOrMalformedErrors(o,label);};
const validRef=r=>r&&absolute(r.path)&&hash(r.sha256);

// Additive fixed A19 gate. All unchanged visual, 11-check, source, import and
// original-inner publication predicates below retain the frozen a040 body.
export const A19_NAMED_WRAPPER=path.resolve('tools/publish_full_physics_course_video.mjs');
export function validateA19Lesson(lesson){
 check(lesson?.courseId==='dawua'&&lesson.course==='大学物理A'&&lesson.lessonNo===19&&same(lesson.scopePages,Array.from({length:33},(_,i)=>i+1))&&at(lesson.workDirectory,path.join(LAYOUT_ROOT,'dawua','lesson19')),'A19 gate requires exactly layout A19/all33 pages');return true;
}
export function validateNamedA19Wrapper(file){check(at(file,A19_NAMED_WRAPPER),'A19 mutations require the unique named strict wrapper');return true;}

// This exact new executor proof supplements the unchanged baseline receipt
// subset. The failed Source002 producer remains historical journal provenance.
const A19_FINALIZER_REAL=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024/a_completion_20261029/a19_staged_finalize_001');
const A19_SOURCE_PROOF_SPECS=Object.freeze({
 rootAcceptance:{relative:'a_completion_20261029/A19_STAGED_FINALIZER_ACTUAL001_ROOT_SOURCE_ACCEPTANCE_001.json',bytes:10938,sha256:'3951624e917f9de1c9a31f4b16939f6367be1d7a4c38dfd120d2ccb8862b95f5'},
 audit:{relative:'a_completion_20261029/a19_staged_finalize_actual001_independent_source_audit_001.json',bytes:25344,sha256:'37b538128ffba8b580e160abe6d9242e64a40b4644705a4d342e0bdbcc5c75e9'},
 decision:{relative:'a_completion_20261029/a19_staged_finalize_001/A19_STAGED_FINALIZE_ROOT_DECISION_001.json',bytes:17937,sha256:'7dbbddf67541d6eacae5b2287a792af4d34780aa64af9f160aac1d069e2f910e'},
 result:{relative:'a_completion_20261029/a19_staged_finalize_001/a19_staged_finalize_actual_001/result.json',bytes:41279,sha256:'6d44ec2689ebbd01cb437eb3f556ab6016b0cb230be77a2725a4d60c56865c9c'},
 terminal:{relative:'a_completion_20261029/a19_staged_finalize_001/actual_capture_001/natural_terminal.json',bytes:545,sha256:'b88f93271a4be0abad771ac879e969a78b3bf4ffe852b241d68971a945b57fae'},
 receipt:{relative:'dawua/lesson19/source_commit_receipt.json',bytes:15053,sha256:'e019716f5bc1c9e796ba2f073e90c3f0da3bfbc7a923e3c0066e19a3c1cf8f47'}
});
const A19_FINALIZER_CALLER=path.join(A19_FINALIZER_REAL,'finalize_a19_exact_staged_source_once_v1.mjs'),A19_FINALIZER_MODE='--finalize-A19-existing-staged-once';
function a19ProofRef(name){const s=A19_SOURCE_PROOF_SPECS[name];return{path:path.join(name==='receipt'?LAYOUT_ROOT:OLD_ROOT,s.relative),bytes:s.bytes,sha256:s.sha256};}
function a19SameProofRef(actual,name){const expected=a19ProofRef(name),physical=name==='receipt'?path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_layout_20261024',A19_SOURCE_PROOF_SPECS[name].relative):path.resolve(path.dirname(path.dirname(A19_FINALIZER_REAL)),A19_SOURCE_PROOF_SPECS[name].relative);check(actual&&actual.bytes===expected.bytes&&actual.sha256===expected.sha256&&(at(actual.path,expected.path)||at(actual.path,physical)),'exact new A19 executor proof ref '+name);}
export function validateA19RecoveredSourceChain({rootAcceptance,audit,decision,result,terminal,receipt}){
 check(rootAcceptance?.schemaVersion===1&&rootAcceptance.kind==='Root_A19_actual_staged_finalizer_source_only_acceptance'&&rootAcceptance.author==='/root'&&rootAcceptance.passed===true&&rootAcceptance.sourceReady===true&&rootAcceptance.currentSourceReady===true&&rootAcceptance.publicationReady===false&&rootAcceptance.BPaused===true&&rootAcceptance.originalJournalHistoricalProducerRemains3d61===true,'Root exact new A19 source-only acceptance mandatory');for(const [k,n]of [['independent','audit'],['decision','decision'],['result','result'],['terminal','terminal'],['receipt','receipt']])a19SameProofRef(rootAcceptance.refs?.[k],n);check(rootAcceptance.actualActor?.pid===35032&&rootAcceptance.actualActor.parentPid===35064&&rootAcceptance.actualActor.naturalExitCode===0&&rootAcceptance.actualActor.childStarts===1&&rootAcceptance.actualActor.renameSyscalls===1&&rootAcceptance.actualActor.receiptWXAttempts===1&&rootAcceptance.actualActor.oldLockUnlinks===1&&rootAcceptance.actualActor.NativeReads===280&&rootAcceptance.actualActor.phases===5,'Root accepted the exact new executor, not old Source002');
 check(audit?.schemaVersion===1&&audit.kind==='A19_staged_finalize_actual001_independent_source_only_audit'&&audit.scope==='exact_A19_original_Source002_staged_single_transaction_new_finalizer_only'&&audit.nonAuthor===true&&audit.passed===true&&audit.actualSourceReady===true&&audit.currentSourceReady===true&&audit.sourceReady===true&&audit.publicationReady===false&&audit.BPaused===true,'new independent A19 source-only qualification mandatory');
 const f=audit.actualFinalizer;check(f?.actorPid===35032&&f.parentPid===35064&&f.naturalExitCode===0&&f.oneChild===true,'one actual new A19 executor identity');a19SameProofRef(f.actualDecision,'decision');a19SameProofRef(f.result,'result');a19SameProofRef(audit.actualReceipt,'receipt');
 check(decision?.kind==='root_exact_A19_staged_finalize_once_native_reader'&&decision.author==='/root'&&decision.actualAuthorization===true&&decision.purpose==='complete_only_original_A19_source002_staged_transaction'&&decision.sourceOnlyAcceptanceRequired===true&&decision.courseId==='dawua'&&decision.lessonNo===19&&decision.BPaused===true,'exact actual finalizer Root authorization');
 check(at(decision.caller?.path,A19_FINALIZER_CALLER)&&decision.caller.bytes===19688&&decision.caller.sha256==='4074d6204fe5057c03c1a8c786666e1d26d3559022a0fad7d5d3a93222a4a4bd'&&decision.maximumPendingRenames===1&&decision.maximumReceiptWrites===1&&decision.maximumOriginalLockUnlinks===1&&decision.maximumNativeReads===280,'new executor code and bounded operation authorization');
 check(terminal?.kind==='Root_fixed_A19_staged_finalize_actual_natural_terminal'&&terminal.Pid===35032&&terminal.ParentPid===35064&&terminal.NaturalExitCode===0&&terminal.ChildStarts===1&&terminal.NoRetry===true&&terminal.BPaused===true&&terminal.StderrBytes===0,'new executor natural terminal zero required');
 check(result?.kind==='A19_new_exact_staged_finalizer_source_ready_candidate'&&result.sourceReady===false&&result.sourceReadyCandidate===true&&result.pendingIndependent===true&&result.historicalProducerSource002RemainsFailed===true&&result.actor?.pid===35032&&result.actor.parentPid===35064&&at(result.actor.caller,A19_FINALIZER_CALLER)&&result.actor.mode===A19_FINALIZER_MODE,'candidate is new actor evidence, not self-approved Source002');a19SameProofRef(result.actualDecision,'decision');a19SameProofRef(result.receipt,'receipt');
 check(result.counts?.rename===1&&result.counts.receiptWX===1&&result.counts.originalLockUnlink===1&&result.nativeReads===280&&Array.isArray(result.phases)&&result.phases.length===5&&result.phases.every((p,i)=>p.phase==='E'+i&&p.closed===true&&Array.isArray(p.NativeIDs)&&p.NativeIDs.length===56&&new Set(p.NativeIDs).size===56&&same(p.NativeIDs,result.phases[0].NativeIDs)&&p.clock?.sticky===null&&p.clock.phaseElapsedMs>=0&&p.clock.phaseElapsedMs<=120000&&p.clock.actorElapsedMs>=0&&p.clock.actorElapsedMs<=600000),'five real finalizer barrier witnesses and unchanged finite Native scope');
 const wanted=['rename/rename','receiptWX/openWX','receiptWX/write','receiptWX/sync','receiptWX/close','originalLockUnlink/unlink'];check(Array.isArray(result.actualSyscallLog)&&same(result.actualSyscallLog.map(e=>e.operation+'/'+e.stage),wanted)&&result.actualSyscallLog.every(e=>e.returned===true&&e.threw===null)&&result.mutationProvenance?.rename&&result.mutationProvenance.receipt&&result.mutationProvenance.cleanup&&result.oldLockAbsent===true&&result.sourceOnly===true&&result.publicationReady===false&&result.ttsCalls===0&&result.newAsrOrListening===false,'new actor actual syscall returns/provenance, not a historical subset');
 const t=audit.transaction;check(t?.renameSyscalls===1&&t.receiptWXAttempts===1&&t.oldLockUnlinks===1&&t.actualSyscallReturns===6&&t.allReturnedWithoutError===true&&t.oldLockAbsent===true&&t.stageAbsent===true&&t.sourceInventory31Exact===true&&t.exactReceiptKeys===26&&t.recoveredAfterAtomicRename===false&&t.historicalSource001And002StillNatural1===true&&t.newExecutorIsSeparateFromHistoricalProducer===true&&t.newIndependentAcceptance?.qualifiedNewSourceOnly===true&&t.newIndependentAcceptance.legacy9a6SubsetNotUsedAsAcceptance===true,'independent new executor acceptance required beyond9a6');
 check(audit.nativeEvidence?.reads===280&&audit.nativeEvidence.perPhaseOrderedIDs===56&&audit.nativeEvidence.fourLiveWin32FD7AllBasic5AllTagFieldsAndSeparateNodeFDVerified===true,'new independent full Native closure');
 const pdf='3a214d9a126000f30b01c3eec54b2ad294b5beb155a7ce9e03acef0a27804fa1',historical='3d61b40ebd7f273bdbc85e96f0e3555ba4035e0007bc04b6d5017cc2e891d188';check(receipt?.key==='dawua-19'&&receipt.courseId==='dawua'&&receipt.lessonNo===19&&receipt.committed===true&&Object.keys(receipt).length===26&&receipt.actualCanonicalPdfSha256===pdf&&receipt.actualCanonicalBytes===6958254&&receipt.stageIdentity?.dev==='2280308021'&&receipt.stageIdentity.ino==='281474977386704'&&receipt.recoveredAfterAtomicRename===false&&receipt.retirementEvidence?.sourceCommitTool?.sha256===historical&&t.historicalProducerSHA===historical,'exact new receipt plus unchanged historical journal identity');
 check(receipt.journal?.intent?.sha256==='0c108b26132a4fe5af2abe3fed71c95b897c1c091439afc6aaa25e43d834141c'&&receipt.journal?.staged?.sha256==='c34bb6e6c6775a18a6b8bba24f7fbc82923743b072926473b69d8aa131461471'&&decision.original?.intent?.sha256===receipt.journal.intent.sha256&&decision.original?.staged?.sha256===receipt.journal.staged.sha256,'original intent/staged preserved, not rewritten success history');
 check(result.canonical?.sha256===pdf&&result.canonical.native7?.dev==='2280308021'&&result.canonical.native7.ino==='281474977386704'&&result.canonical.native7.nlink==='1'&&result.canonical.native7.size==='6958254'&&audit.canonical?.sha256===pdf&&audit.canonical.originalStageInodePreserved===true,'new canonical stage identity in independent actual evidence');
 return{kind:'exact_A19_source_only_independent_new_executor_proof',rootAcceptance:a19ProofRef('rootAcceptance'),audit:a19ProofRef('audit'),decision:a19ProofRef('decision'),result:a19ProofRef('result'),terminal:a19ProofRef('terminal'),receipt:a19ProofRef('receipt'),actorPid:35032,parentPid:35064,historicalProducerOnly:historical,sourceOnly:true,publicationApprovedByThisProof:false};
}
async function verifyA19RecoveredSourceProof(){const parsed={};for(const name of Object.keys(A19_SOURCE_PROOF_SPECS)){const r=a19ProofRef(name),raw=await readExactFile(name==='receipt'?LAYOUT_ROOT:OLD_ROOT,r.path,r.sha256);check(raw.length===r.bytes,'new A19 source proof exact bytes '+name);parsed[name]=JSON.parse(raw);}return validateA19RecoveredSourceChain(parsed);}
export function validateA19DynamicPhaseScope(e){
 const media=e.media,verified=e.report?.mediaVerification,resolved=e.resolution?.media,index=e.mediaIndex;check(Array.isArray(media)&&media.length===1&&media[0].page===32&&media[0].sourceSha256==='153bd871720f9f2e74221b775b346125229a81c1e44960ce7e5bf7e7b612e022','A19 only actual dynamic page32 source');
 check(Array.isArray(verified)&&verified.length===1&&verified[0].page===32&&Array.isArray(verified[0].sampleTimes)&&verified[0].sampleTimes.length===3&&new Set(verified[0].sampleTimes).size===3&&Array.isArray(resolved)&&resolved.length===1&&resolved[0].page===32&&resolved[0].samples?.length===3&&new Set(resolved[0].samples.map(s=>s.time)).size===3&&Array.isArray(index?.samples)&&index.samples.length===3&&index.samples.every(s=>s.page===32),'A19 three actual page32 phases required; generic binding checks still follow');return true;
}


export function resolveVisualSamplePath(lesson,sample,report){
 check(sample&&typeof sample.path==='string'&&sample.path===sample.path.trim()&&sample.path.length>0&&!/[\u0000-\u001f]/u.test(sample.path)&&hash(sample.sha256),'invalid visual sample path/hash');
 if(!path.isAbsolute(sample.path))check(!/^[a-z][a-z0-9+.-]*:/iu.test(sample.path)&&!sample.path.split(/[\\/]/u).some(p=>p==='..'||p==='.'||!p),'unsafe relative decoded-frame path');
 const file=path.resolve(lesson.workDirectory,sample.path);
 check(inside(path.join(lesson.workDirectory,'decoded_review_full'),file)&&Array.isArray(report.decodeVerification)&&report.decodeVerification.some(d=>d.page===sample.page&&at(file,d.file)),'visual sample is not an exact current report decoded frame');
 return file;
}

export function parseLayoutPublicationArguments(args){
 if(args.includes('--help'))return {help:true};
 check(args.every(a=>/^--root=.+$/u.test(a)||/^--course=(dawua|dawub)$/u.test(a)||/^--lesson=\d+$/u.test(a)||['--dry-run','--publish','--accept-layout-visual'].includes(a)),'invalid layout publication argument');
 for(const k of ['root','course','lesson'])check(args.filter(a=>a.startsWith('--'+k+'=')).length===1,'exactly one '+k+' required');
 const get=k=>args.find(a=>a.startsWith('--'+k+'=')).slice(k.length+3),root=get('root'),course=get('course'),lesson=Number(get('lesson'));
 check(absolute(root)&&at(root,LAYOUT_ROOT),'only explicit exact layout root allowed');
 check(Number.isInteger(lesson)&&lesson>=1&&lesson<=20&&!(course==='dawua'&&lesson===7)&&!(course==='dawub'&&lesson===1),'lesson not one of fixed 38 layout releases');
 check(course==='dawua'&&lesson===19,'only exact A19 arguments enter this additive gate');
 const modes=args.filter(a=>['--dry-run','--publish','--accept-layout-visual'].includes(a));check(modes.length<=1,'one action only; accept is separate from publish/dry-run');
 return {root:LAYOUT_ROOT,course,lesson,action:modes[0]||'--dry-run'};
}

export function originalMainAsset(markdown,page,sourceDirectory){
 const markers=[...markdown.matchAll(/<!--\s*slide:\s*(\d+)\s*;[^]*?-->/gu)],i=markers.findIndex(m=>Number(m[1])===page);check(i>=0,'target page absent from Markdown');
 const body=markdown.slice(markers[i].index+markers[i][0].length,markers[i+1]?.index??markdown.length);
 const images=[...body.matchAll(/!\[[^\]]*\]\(([^\s)]+)(?:\s+"[^"]*")?\)|<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/giu)].map(m=>m[1]||m[2]);
 check(images.length>0,'target lacks an original main diagram');
 const raw=images[0];check(!/^[a-z][a-z0-9+.-]*:|^[/\\]|[?#]/iu.test(raw)&&!raw.split(/[\\/]/u).some(s=>s==='..'||s==='.'||!s),'main asset is not a safe original relative path');
 const file=path.resolve(sourceDirectory,raw);check(inside(sourceDirectory,file)&&/\.(svg|png)$/iu.test(file),'main diagram must be original local SVG/PNG');return file;
}

export function enumerateOriginalHoldIssues(raw,descriptor,lesson,row){
 check(raw.schemaVersion===1&&raw.productionId===PRODUCTION_ID&&raw.planSha256===OLD_PLAN_SHA&&raw.courseId===lesson.courseId&&raw.course===lesson.course&&raw.lessonNo===lesson.lessonNo&&same(raw.scopePages,lesson.scopePages),'unsupported/foreign upstream hold identity: '+descriptor.path);
 // This single historical A04 hold predates the finalized 102-page repair
 // scope. Preserve its raw wording/status; only the exact manifest-pinned
 // original descriptor may use this compatibility path, never a new hold.
 const originalA04CaptionHold=raw.status==='hold_visual_source_caption_clipping_pending_root_scope_decision'
  &&lesson.courseId==='dawua'&&lesson.course==='大学物理A'&&lesson.lessonNo===4&&row.key==='dawua-04'&&same(row.targetPages,[19])
  &&at(descriptor.path,path.join(OLD_ROOT,'dawua','lesson04','visual_review_hold.json'))
  &&descriptor.sha256==='aa19fc85f4c9ccc8feb04a6d7e85b92eae798fbdb3c9a54c51f23cff199cc948'
  &&Array.isArray(row.initialUpstreamVisualHolds)&&row.initialUpstreamVisualHolds.some(h=>at(h.path,descriptor.path)&&h.sha256===descriptor.sha256);
 check(raw.passed===false&&(raw.status==='hold_visual_source_diagram_clipping'||originalA04CaptionHold)&&Array.isArray(raw.unresolvedErrors)&&raw.unresolvedErrors.length>0,'unknown upstream hold shape; explicit new review support required: '+descriptor.path);
 if(Object.hasOwn(raw,'errors'))check(Array.isArray(raw.errors)&&raw.errors.length===0,'additional unknown upstream hold errors');
 return raw.unresolvedErrors.map((issue,issueIndex)=>{
  check(row.targetPages.includes(issue.page)&&text(issue.observation),'upstream issue is outside authorized 102-page scope or unknown format');
  return {issueIndex,page:issue.page,originalIssueSha256:sha(Buffer.from(JSON.stringify(issue)))};
 });
}

export function assertKnownUpstreamVisualHoldNames(names){
 check(Array.isArray(names)&&names.every(n=>typeof n==='string'),'upstream directory names invalid');
 for(const n of names)if(/visual.*hold|hold.*visual/iu.test(n))check(n==='visual_review_hold.json','unknown late upstream visual hold; explicit review support required: '+n);
 return true;
}

export function assertKnownNewLayoutHoldNames(names,location){
 check(Array.isArray(names)&&names.every(n=>typeof n==='string'),'new layout directory names invalid');
 check(['work','inherited_issues'].includes(location),'unknown new layout hold directory');
 const allowed=location==='work'?['visual_review_hold.json']:['layout_revision_hold_seed.json','pi_visual_review_hold.json'];
 // Retain the previous ANY hold*.json whitelist, and additionally recognize
 // visual holds under any extension/suffix rather than silently ignoring them.
 for(const n of names)if(/hold.*\.json$/iu.test(n)||/visual.*hold|hold.*visual/iu.test(n))check(allowed.includes(n),'unknown new layout hold in '+location+': '+n);
 return true;
}

export function classifyExactSentinelPair(active,archive,expectedBytes){
 check(Buffer.isBuffer(expectedBytes)&&(active||archive),'sentinel missing without exact archive');
 for(const entry of [active,archive].filter(Boolean))check(entry.regular===true&&entry.symbolicLink===false&&[1,2].includes(entry.nlink)&&Buffer.isBuffer(entry.bytes)&&entry.bytes.equals(expectedBytes),'unknown sentinel object/bytes');
 if(active&&archive){check(active.nlink===2&&archive.nlink===2&&active.dev===archive.dev&&active.ino===archive.ino,'archive recovery is not the exact two-link owned sentinel');return 'linked-pending-unlink';}
 check((active||archive).nlink===1,'sentinel has an unknown hardlink');return active?'active':'archived';
}

export function validateLayoutVisualResolution(r,e){
 const {revision,lesson,row,report,visual,holds,assets,mediaIndex}=e;
 check(r?.schemaVersion===1&&r.kind==='actual-new-layout-mp4-inherited-visual-issue-resolution'&&r.productionId===PRODUCTION_ID&&r.revisionId===REVISION_ID&&r.newProductionPlanSha256===revision.newContext.planSha256&&r.manifestSha256===revision.manifestSha256,'resolution revision/plan differs');
 check(r.courseId===lesson.courseId&&r.course===lesson.course&&r.lessonNo===lesson.lessonNo&&same(r.scopePages,lesson.scopePages)&&text(r.reviewer)&&Number.isFinite(Date.parse(r.reviewedAt)),'resolution identity/reviewer/time differs');
 for(const [k,v]of Object.entries({video:e.videoRef,automatedReport:e.reportRef,visualReview:e.visualRef,sourceCommitReceipt:e.commitRef,sourcePdf:lesson.sourceHashes['lesson.pdf'],pendingHoldSeed:row.upstreamHoldSeed,scopeIssue:revision.manifest.scope}))check(same(r[k],v),'resolution is not exact-current bound: '+k);
 check(r.actualWholeNewMp4Reviewed===true&&r.allTargetPagesActuallyComparedWithCompleteOriginalAssets===true&&r.allMediaActualPhasesViewed===true&&r.noNewListening===true&&r.pronunciationVerified===false&&r.captionSemanticAlignmentVerified===false,'resolution must state real visual scope, not listening');errors(r,'visual resolution');
 check(r.captionBar?.heightPixels===80&&r.captionBar.actuallyChecked===true&&r.captionBar.sourceFooterNotCovered===true&&r.captionBar.bodyOrPicturesNotOverlapped===true,'80-pixel subtitle/footer/non-overlap review missing');
 check(report.passed===true&&same(Object.keys(report.checks||{}).sort(),REQUIRED_VIDEO_CHECKS.slice().sort())&&Object.values(report.checks).every(x=>x===true),'all eleven actual automated checks required');
 check(visual.passed===true&&visual.videoSha256===e.videoRef.sha256&&visual.automatedReportSha256===e.reportRef.sha256&&text(visual.reviewer)&&text(visual.note)&&Number.isFinite(Date.parse(visual.reviewedAt)),'whole visual review not bound to new video/report');
 check(Array.isArray(visual.samples)&&same([...new Set(visual.samples.map(s=>s.page))].sort((a,b)=>a-b),lesson.scopePages),'actual whole visual samples do not cover every source page');
 for(const sample of visual.samples)resolveVisualSamplePath(lesson,sample,report);
 check(Array.isArray(r.targetPages)&&same(r.targetPages.map(p=>p.page),row.targetPages),'every exact scope target must be individually resolved');
 for(const t of r.targetPages){
  const a=assets.find(a=>a.page===t.page),p=row.proof.pages.find(p=>p.page===t.page);
  check(a&&same(t.originalAsset,a.originalAsset)&&same(t.candidatePage,p.candidatePng)&&same(t.preparedSourceSlide,a.preparedSourceSlide),'target original asset/committed slide/candidate bindings differ');
  check(validRef(t.decodedFrame)&&report.decodeVerification.some(d=>d.page===t.page&&at(t.decodedFrame.path,d.file))&&validRef(t.completeOriginalAssetView)&&t.completeOriginalAssetViewSourceSha256===a.originalAsset.sha256,'target must bind new MP4 frame and complete original-asset view');
  check(t.actualNewDecodedFrameViewed===true&&t.completeOriginalAssetViewed===true&&t.completeOriginalAssetViewUncropped===true&&t.candidatePageViewed===true&&t.clippingRestored===true&&t.noNewOverlapOrOutOfBounds===true&&text(t.observation),'target is not actually viewed/resolved or has no observation');errors(t,'target '+t.page);
 }
 check(Array.isArray(r.upstreamHolds)&&r.upstreamHolds.length===holds.length,'all re-enumerated raw upstream holds must be explicitly covered');
 for(const [i,h]of holds.entries()){
  const q=r.upstreamHolds[i];check(q.path===h.path&&q.sha256===h.sha256&&Array.isArray(q.issues)&&q.issues.length===h.issues.length,'upstream raw hold changed/omitted');
  for(const [j,issue]of h.issues.entries()){const d=q.issues[j];for(const k of ['issueIndex','page','originalIssueSha256'])check(d[k]===issue[k],'upstream issue-level resolution differs');check(d.resolvedInNewMp4===true&&text(d.observation)&&r.targetPages.some(t=>t.page===d.page),'one upstream issue remains unresolved');errors(d,'upstream issue');}
 }
 check(Array.isArray(report.mediaVerification)&&Array.isArray(r.media)&&same(r.media.map(m=>m.page),e.media.map(m=>m.page))&&same(report.mediaVerification.map(m=>m.page),e.media.map(m=>m.page)),'every current embedded dynamic media must be re-enumerated');
 if(e.media.length)check(mediaIndex?.videoSha256===e.videoRef.sha256&&mediaIndex.automatedReportSha256===e.reportRef.sha256&&Array.isArray(mediaIndex.samples),'new MP4 media-phase index binding missing');
 for(const [i,m]of e.media.entries()){
  const q=r.media[i],v=report.mediaVerification[i];check(q.page===m.page&&same(q.sourceMedia,ref(m.file,m.sourceSha256))&&v.sourceSha256===m.sourceSha256&&v.actualFramesNotPosterOnly===true&&q.actualDifferentPhasesViewed===true&&text(q.observation),'media source or actual phase observation missing');
  check(Array.isArray(q.samples)&&q.samples.length>=2&&new Set(q.samples.map(s=>s.time)).size>=2&&new Set(q.samples.map(s=>s.sha256)).size>=2,'need at least two different actual decoded phases');
  for(const sample of q.samples)check(validRef(sample)&&Number.isFinite(sample.time)&&Array.isArray(v.sampleTimes)&&v.sampleTimes.includes(sample.time)&&mediaIndex.samples.some(s=>s.page===m.page&&s.time===sample.time&&at(s.file,sample.path)&&s.sha256===sample.sha256),'phase is not an actual current MP4 verified sample');errors(q,'media '+m.page);
 }
 return r;
}

export function expectedImportedAudio(revision,lesson,bundle,createdAt){
 const oldLesson=revision.oldContext.plan.lessons.find(l=>keyOf(l)===keyOf(lesson)),work=lesson.workDirectory,receiptPath=path.join(work,'audio_reuse_receipt.json');
 const voice=makeImportedVoice(bundle,{oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson:lesson,importedAt:createdAt,receiptPath}),stateBytes=bytes(voice),outputs=[];
 const add=(n,b)=>outputs.push({path:path.join(work,n),sha256:sha(b),bytes:b.length,buffer:b});
 add('audio_reuse_source_voice_state.json',bundle.voiceBytes);add('audio_reuse_source_timeline.json',bundle.timelineBytes);add('audio_reuse_source_captions.json',bundle.captionBytes);
 for(const row of bundle.rows)add(path.join('audio',row.id+'.wav'),row.buffer);
 add('narration.wav',bundle.combinedBytes);add('timeline.json',bundle.newTimelineBytes);add('captions.json',bundle.newCaptionBytes);add('字幕.srt',bundle.srtBytes);add('voice_state.json',stateBytes);
 const receipt={schemaVersion:1,kind:'layout_audio_byte_exact_local_import',productionId:revision.newContext.plan.productionId,createdAt,courseId:lesson.courseId,lessonNo:lesson.lessonNo,oldRoot:revision.oldContext.root,newRoot:revision.newContext.root,oldPlanSha256:revision.oldContext.planSha256,newPlanSha256:revision.newContext.planSha256,manifestSha256:revision.manifestSha256,scriptSha256:sha(bundle.oldSpec),oldVoiceStateSha256:sha(bundle.voiceBytes),newVoiceStateSha256:sha(stateBytes),segmentIds:bundle.rows.map(r=>r.id),sourceInputs:bundle.inputs,outputs:outputs.map(({buffer,...o})=>o),pathOnlyMigrations:['timeline.combinedAudio','timeline.segments[].audioPath','captions.sourceTimelinePath','captions.sourceTimelineSha256','captions.segments[].audioPath'],combinedAudioAndSrtByteIdentical:true,remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false};
 return {receipt,outputs,voice};
}

async function verifyAudioImport(revision,lesson){
 const oldLesson=revision.oldContext.plan.lessons.find(l=>keyOf(l)===keyOf(lesson)),bundle=await inspectAudioBundle({oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson:lesson});
 const file=path.join(lesson.workDirectory,'audio_reuse_receipt.json'),raw=await readExactFile(LAYOUT_ROOT,file),r=JSON.parse(raw),expected=expectedImportedAudio(revision,lesson,bundle,r.createdAt);
 check(same(r,expected.receipt),'local audio import receipt differs from actual recomputed immutable PCM/text/timing copy');
 for(const o of expected.outputs)check((await readExactFile(LAYOUT_ROOT,o.path,o.sha256)).equals(o.buffer),'local import output bytes differ');
 const operationPath=path.join(lesson.workDirectory,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 check(same(operation,{schemaVersion:1,createdAt:r.createdAt,courseId:lesson.courseId,lessonNo:lesson.lessonNo,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:sha(bundle.voiceBytes),scriptSha256:sha(bundle.oldSpec)}),'audio import operation differs');
 return {file,sha256:sha(raw),operation:ref(operationPath,sha(operationRaw)),receipt:r};
}

async function sentinelState(revision,lesson){
 const active=path.join(lesson.workDirectory,'visual_review_hold.json'),archive=path.join(lesson.workDirectory,'inherited_issues','archived_sentinel.json'),expected=revision.expectedActiveHoldSentinels.find(s=>at(s.path,active));check(expected,'fixed sentinel not in immutable revision');
 const rootReal=await physicalRoot(LAYOUT_ROOT);
 for(const d of [lesson.workDirectory,path.dirname(archive)]){const s=await fs.lstat(d);check(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(d)===path.join(rootReal,path.relative(LAYOUT_ROOT,d)),'sentinel parent alias');}
 assertKnownNewLayoutHoldNames(await fs.readdir(lesson.workDirectory),'work');
 assertKnownNewLayoutHoldNames(await fs.readdir(path.dirname(archive)),'inherited_issues');
 async function one(file){try{const st=await fs.lstat(file);check(st.isFile()&&!st.isSymbolicLink()&&[1,2].includes(st.nlink)&&await fs.realpath(file)===path.join(rootReal,path.relative(LAYOUT_ROOT,file)),'sentinel/archive alias or non-independent file');const raw=await fs.readFile(file);check(raw.equals(expected.bytes)&&sha(raw)===expected.sha256,'unknown new hold/archive bytes: '+file);return {st,raw};}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 const a=await one(active),b=await one(archive),descriptor=x=>x?{regular:x.st.isFile(),symbolicLink:x.st.isSymbolicLink(),nlink:x.st.nlink,dev:x.st.dev,ino:x.st.ino,bytes:x.raw}:null;
 const status=classifyExactSentinelPair(descriptor(a),descriptor(b),expected.bytes);
 return {status,active,archive,sha256:expected.sha256,bytes:expected.bytes,activeStat:a?.st,archiveStat:b?.st};
}

async function currentUpstreamHolds(revision,lesson,row){
 // Standard holds are the supported raw schema. A second/renamed visual hold
 // must not disappear merely because a late reviewer used a different name.
 // ASR holds are deliberately not misclassified by this visual-only guard.
 assertKnownUpstreamVisualHoldNames(await fs.readdir(row.oldWorkDirectory));
 const found=[],file=path.join(row.oldWorkDirectory,'visual_review_hold.json');let raw;
 try{raw=await readExactFile(OLD_ROOT,file);}catch(e){if(e.code!=='ENOENT')throw e;}
 if(raw){const descriptor=ref(file,sha(raw));found.push({...descriptor,issues:enumerateOriginalHoldIssues(JSON.parse(raw),descriptor,lesson,row)});}
 for(const h of row.initialUpstreamVisualHolds)check(found.some(f=>at(f.path,h.path)&&f.sha256===h.sha256),'initial upstream raw hold disappeared/changed');
 return found;
}

async function readVisualEvidenceFile(lesson,r,{png=false}={}){
 check(validRef(r),'invalid visual evidence path/hash');
 const root=inside(LAYOUT_ROOT,r.path)?LAYOUT_ROOT:inside(EVIDENCE_ROOT,r.path)?EVIDENCE_ROOT:inside(OLD_ROOT,r.path)?OLD_ROOT:null;check(root,'visual evidence escaped approved private roots');
 if(root===LAYOUT_ROOT)check(inside(lesson.workDirectory,r.path),'visual evidence belongs to another new lesson');
 const b=await readExactFile(root,r.path,r.sha256);if(png)check(b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR'&&b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0,'visual sample is not PNG');return b;
}

async function verifyVisualAndReport(revision,lesson,baseline,prepared,inputs){
 const work=lesson.workDirectory,row=baseline.row,reportPath=path.join(work,'full_video_report.json'),reportRaw=await readExactFile(LAYOUT_ROOT,reportPath),report=JSON.parse(reportRaw),videoPath=path.join(work,'lesson-full.mp4'),videoHash=sha(await readExactFile(LAYOUT_ROOT,videoPath));
 check(report.outputSha256===videoHash&&at(report.output,videoPath)&&same(report.scopePages,lesson.scopePages),'new final MP4/report identity differs');
 for(const [key,name]of Object.entries({script:'script.json',timeline:'timeline.json',captions:'captions.json',narration:'narration.wav',manifest:'media_manifest.json'})){check(hash(report.sourceHashes?.[key]),'report input hash absent: '+key);await readExactFile(LAYOUT_ROOT,path.join(work,name),report.sourceHashes[key]);}
 check(Array.isArray(report.sourceSlides)&&same(report.sourceSlides.map(s=>s.page),lesson.scopePages),'report source slide scope differs');
 for(const s of report.sourceSlides){check(at(s.file,path.join(work,'slides',`page-${String(s.page).padStart(3,'0')}.png`)),'slide path differs');await readExactFile(LAYOUT_ROOT,s.file,s.sha256);}
 const manifest=JSON.parse(await readExactFile(LAYOUT_ROOT,path.join(work,'media_manifest.json'))),media=manifest.media||[];
 check(new Set(media.map(m=>m.page)).size===media.length&&Array.isArray(report.sourceMedia)&&report.sourceMedia.length===media.length,'embedded-media source count/uniqueness differs');
 for(const m of media){check(report.sourceMedia.some(s=>at(s.file,m.file)&&s.sha256===m.sourceSha256),'report media does not match exact actual manifest');await readExactFile(PUBLIC_ROOT,m.file,m.sourceSha256);}
 const visualPath=path.join(work,'visual_review_full.json'),visualRaw=await readExactFile(LAYOUT_ROOT,visualPath),visual=JSON.parse(visualRaw);rejectNonemptyOrMalformedErrors(visual,'new whole-video visual');
 // Existing utility paths are relative; safely resolve in-memory for I/O only.
 // Do not rewrite or rebind any bytes in the actual authored visual record.
 for(const sample of visual.samples||[])await readVisualEvidenceFile(lesson,{...sample,path:resolveVisualSamplePath(lesson,sample,report)},{png:true});
 const markdown=(await readExactFile(PUBLIC_ROOT,lesson.sourceHashes['lesson.md'].path,lesson.sourceHashes['lesson.md'].sha256)).toString('utf8');
 const backupReceipt=JSON.parse(await readExactFile(EVIDENCE_ROOT,row.backup.receipt.path,row.backup.receipt.sha256)),backup=backupReceipt.lessons.find(l=>l.courseId===lesson.courseId&&l.lessonNo===lesson.lessonNo);check(backup,'original backup material row absent');
 const assets=[];
 for(const page of row.targetPages){const file=originalMainAsset(markdown,page,lesson.sourceDirectory),relative=path.relative(lesson.sourceDirectory,file),entry=backup.files.find(f=>path.normalize(f.relative)===path.normalize(relative));check(entry&&hash(entry.sha256),'original main asset missing from immutable original-material ledger');await readExactFile(PUBLIC_ROOT,file,entry.sha256);const slide=report.sourceSlides.find(s=>s.page===page);assets.push({page,originalAsset:ref(file,entry.sha256),preparedSourceSlide:ref(slide.file,slide.sha256)});}
 const holds=await currentUpstreamHolds(revision,lesson,row),resolutionPath=path.join(work,RESOLUTION_NAME),resolutionRaw=await readExactFile(LAYOUT_ROOT,resolutionPath),resolution=JSON.parse(resolutionRaw);
 let mediaIndex=null;if(media.length)mediaIndex=JSON.parse(await readExactFile(LAYOUT_ROOT,path.join(work,'review_sheets_full','media_frames_index.json')));
 const expectation={revision,lesson,row,report,visual,holds,assets,media,mediaIndex,videoRef:ref(videoPath,videoHash),reportRef:ref(reportPath,sha(reportRaw)),visualRef:ref(visualPath,sha(visualRaw)),commitRef:ref(row.sourceCommitReceiptFile,baseline.receiptSha256)};
 validateA19DynamicPhaseScope({...expectation,resolution});
 validateLayoutVisualResolution(resolution,expectation);
 for(const t of resolution.targetPages){for(const r of [t.decodedFrame,t.preparedSourceSlide,t.candidatePage,t.completeOriginalAssetView])await readVisualEvidenceFile(lesson,r,{png:true});}
 for(const m of resolution.media)for(const s of m.samples)await readVisualEvidenceFile(lesson,s,{png:true});
 return {report,visual,resolution,holds,reportRef:expectation.reportRef,visualRef:expectation.visualRef,videoRef:expectation.videoRef,resolutionRef:ref(resolutionPath,sha(resolutionRaw)),mediaIndexRef:media.length?ref(path.join(work,'review_sheets_full','media_frames_index.json'),await hashFile(path.join(work,'review_sheets_full','media_frames_index.json'))):null};
}

export function makeLayoutAcceptance(revision,lesson,ready,archivedAt){
 check(Number.isFinite(Date.parse(archivedAt)),'invalid archive time');
 return {schemaVersion:1,kind:'exact-layout-sentinel-archive-after-actual-new-video-resolution',revisionId:REVISION_ID,productionId:PRODUCTION_ID,newProductionPlanSha256:revision.newContext.planSha256,manifestSha256:revision.manifestSha256,courseId:lesson.courseId,lessonNo:lesson.lessonNo,archivedAt,actualRecoveredSourceProof:ready.sourceOnlyProof,activePath:ready.sentinel.active,archivedSentinel:ref(ready.sentinel.archive,ready.sentinel.sha256),sourceCommitReceipt:ref(ready.baseline.row.sourceCommitReceiptFile,ready.baseline.receiptSha256),audioImport:ref(ready.audioImport.file,ready.audioImport.sha256),inheritedAsrCertificate:ready.asrCertificateRef,newVideo:ready.visual.videoRef,newAutomatedReport:ready.visual.reportRef,newWholeVisualReview:ready.visual.visualRef,actualIssueResolution:ready.visual.resolutionRef,upstreamRawHolds:ready.visual.holds.map(({issues,...h})=>h),sourceHoldsModified:false,newVisualDecisionAuthoredByThisTool:false,newAsrInferencePerformed:false,newListeningPerformed:false,publicationPerformed:false};
}
export function validateLayoutAcceptance(a,expected){
 check(a&&Number.isFinite(Date.parse(a.archivedAt)),'archive receipt missing valid time');const x={...a,archivedAt:expected.archivedAt};check(same(x,expected),'archive receipt no longer matches exact new evidence/old holds');return a;
}

export async function verifyLayoutPublicationPreparation(revision,lesson,{allowPendingSentinel=false}={}){
 validateA19Lesson(lesson);
 await readExactFile(path.resolve('tools'),path.resolve('tools/full_physics_layout_publication_gate.mjs'),'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483');
 await readExactFile(OLD_ROOT,path.join(OLD_ROOT,'a_completion_20261029/a19_two_phrase_contract_candidate_001/physics_a19_two_phrase_asr_inheritance_v1.mjs'),'7132bf19c935374abeec12a98b4ac503df6c2f7a14876db6e93133a1612d94b3');
 await readExactFile(OLD_ROOT,path.join(OLD_ROOT,'a_completion_20261029/a19_two_phrase_contract_candidate_001/inherit_physics_a19_original_asr_002.mjs'),'00078a9aec52c12031f3f156ebb162ba9e7b56ebc85cd21d00adfed001542125');
 const sourceOnlyProof=await verifyA19RecoveredSourceProof();
 const actual=await loadLayoutRevision(LAYOUT_ROOT);check(revision.manifestSha256===actual.manifestSha256&&revision.selectionSha256===actual.selectionSha256&&revision.newContext.planSha256===actual.newContext.planSha256,'caller revision not current loaded fixed manifest');revision=actual;
 const baseline=await verifyLayoutLessonBaseline(revision,lesson,{requireCommitted:true});check(baseline.ready===true&&baseline.row.selected==='layout'&&baseline.row.key==='dawua-19'&&same(baseline.row.targetPages,[13,20,24]),'exact selected A19 PDF/three targets not actually committed');
 check(baseline.receiptSha256===sourceOnlyProof.receipt.sha256,'current source baseline is not the independently accepted finalizer receipt');
 const prepared=await lessonNarrationReadiness(revision.newContext,lesson);check(prepared.ready,'historical text copies/current five-source readiness missing');
 const audioImport=await verifyAudioImport(revision,lesson),voice=await verifyCompleteVoice(revision.newContext,lesson,prepared.spec);check(voice.ready,'complete imported voice not ready');
 const inputs=await verifyVideoInputs(revision.newContext,lesson,prepared.spec);check(inputs.ready,'complete video inputs not ready');
 const asrFile=path.join(lesson.workDirectory,ASR_INHERITANCE_NAME),asrRaw=await readExactFile(LAYOUT_ROOT,asrFile),asrCertificate=JSON.parse(asrRaw),oldLesson=revision.oldContext.plan.lessons.find(l=>keyOf(l)===keyOf(lesson));
 await verifyAsrInheritance(asrCertificate,{oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson:lesson});
 const visual=await verifyVisualAndReport(revision,lesson,baseline,prepared,inputs),sentinel=await sentinelState(revision,lesson);
 const ready={sourceOnlyProof,baseline,prepared,audioImport,voice,inputs,asrCertificate,asrCertificateRef:ref(asrFile,sha(asrRaw)),visual,sentinel};
 if(!allowPendingSentinel){check(sentinel.status==='archived','exact pending sentinel blocks publication; use explicit --accept-layout-visual only after real review');const file=path.join(lesson.workDirectory,ACCEPTANCE_NAME),raw=await readExactFile(LAYOUT_ROOT,file),a=JSON.parse(raw);validateLayoutAcceptance(a,makeLayoutAcceptance(revision,lesson,ready,a.archivedAt));ready.acceptanceRef=ref(file,sha(raw));ready.strict=validateStrictIdentity(await runStrictPublisher(lesson.workDirectory),lesson,prepared.spec,{dryRun:true});}
 return ready;
}

async function withPublicationLock(revision,lesson,operation){
 validateNamedA19Wrapper(process.argv[1]);validateA19Lesson(lesson);
 const loaded=await loadLayoutRevision(LAYOUT_ROOT);
 check(revision.newContext.planSha256===loaded.newContext.planSha256&&revision.manifestSha256===loaded.manifestSha256&&revision.selectionSha256===loaded.selectionSha256&&same(loaded.newContext.plan.lessons.find(l=>keyOf(l)===keyOf(lesson)),lesson),'lock request is not exact current fixed layout lesson');
 check(loaded.manifest.lessons.find(r=>r.key===keyOf(lesson))?.selected==='layout','unaffected pi release cannot enter the layout write workflow');
 const realRoot=await physicalRoot(LAYOUT_ROOT),workStat=await fs.lstat(lesson.workDirectory);check(workStat.isDirectory()&&!workStat.isSymbolicLink()&&await fs.realpath(lesson.workDirectory)===path.join(realRoot,path.relative(LAYOUT_ROOT,lesson.workDirectory)),'publisher lock parent alias');
 const file=path.join(lesson.workDirectory,'.layout_publication.lock.json'),lockBytes=bytes({schemaVersion:1,pid:process.pid,token:crypto.randomUUID(),planSha256:revision.newContext.planSha256,courseId:lesson.courseId,lessonNo:lesson.lessonNo}),handle=await fs.open(file,'wx');let closed=false;
 try{await handle.writeFile(lockBytes);await handle.sync();await handle.close();closed=true;return await operation();}
 finally{if(!closed)await handle.close();const st=await fs.lstat(file);check(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&(await fs.readFile(file)).equals(lockBytes),'layout publisher lock ownership changed; preserve it');await fs.unlink(file);}
}

async function saveExactJson(file,value,validateExisting){
 const data=bytes(value),temporary=path.join(path.dirname(file),'.'+path.basename(file)+'.writing-'+crypto.randomUUID()),handle=await fs.open(temporary,'wx');
 let closed=false,owned;
 try{
  await handle.writeFile(data);await handle.sync();await handle.close();closed=true;owned=await fs.lstat(temporary);
  check(owned.isFile()&&!owned.isSymbolicLink()&&owned.nlink===1&&(await fs.readFile(temporary)).equals(data),'private receipt staging differs');
  try{await fs.link(temporary,file);}catch(e){if(e.code!=='EEXIST')throw e;const current=JSON.parse(await readExactFile(LAYOUT_ROOT,file));validateExisting(current);}
 }finally{
  if(!closed)await handle.close();const now=await fs.lstat(temporary);check(owned&&now.isFile()&&!now.isSymbolicLink()&&now.dev===owned.dev&&now.ino===owned.ino&&(await fs.readFile(temporary)).equals(data),'receipt staging ownership changed; preserving it');await fs.unlink(temporary);
 }
}

export async function acceptLayoutVisual(revision,lesson){
 return withPublicationLock(revision,lesson,async()=>{
  const ready=await verifyLayoutPublicationPreparation(revision,lesson,{allowPendingSentinel:true}),s=ready.sentinel;
  if(s.status==='active')await fs.link(s.active,s.archive); // atomic NO-REPLACE archive
  if(s.status!=='archived'){
   const a=await fs.lstat(s.active),b=await fs.lstat(s.archive);check(a.isFile()&&b.isFile()&&!a.isSymbolicLink()&&!b.isSymbolicLink()&&a.nlink===2&&b.nlink===2&&a.dev===b.dev&&a.ino===b.ino&&(await fs.readFile(s.active)).equals(s.bytes)&&(await fs.readFile(s.archive)).equals(s.bytes),'only exact two-link sentinel may finish archival');
   await fs.unlink(s.active);
  }
  await readExactFile(LAYOUT_ROOT,s.archive,s.sha256);
  const file=path.join(lesson.workDirectory,ACCEPTANCE_NAME);let old;
  try{old=JSON.parse(await readExactFile(LAYOUT_ROOT,file));}catch(e){if(e.code!=='ENOENT')throw e;}
  const record=makeLayoutAcceptance(revision,lesson,ready,old?.archivedAt||new Date().toISOString());if(old)validateLayoutAcceptance(old,record);else await saveExactJson(file,record,a=>validateLayoutAcceptance(a,record));
  const final=await verifyLayoutPublicationPreparation(revision,lesson);return {status:'exact-sentinel-archived-not-published',archive:s.archive,archiveSha256:s.sha256,acceptance:file,acceptanceSha256:final.acceptanceRef.sha256,publicationPerformed:false,newVisualDecisionAuthoredByThisTool:false};
 });
}

export function makeLayoutQualityGate(revision,lesson,ready,receipt,receiptSha256,checkedAt=new Date().toISOString()){
 check(receipt.status==='published'&&receipt.fullLessonVideoComplete===true&&hash(receiptSha256),'quality requires actual original-inner publication');
 return {schemaVersion:2,kind:'layout-only-release-with-original-asr-inheritance',productionId:PRODUCTION_ID,revisionId:REVISION_ID,newProductionPlanSha256:revision.newContext.planSha256,manifestSha256:revision.manifestSha256,selectionSha256:revision.selectionSha256,status:'passed_after_actual_publication',passed:true,checkedAt,actualRecoveredSourceProof:ready.sourceOnlyProof,courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,scopePages:lesson.scopePages,receiptPath:path.join(lesson.workDirectory,'full_publication_receipt.json'),receiptSha256,sourceCommitReceipt:ref(ready.baseline.row.sourceCommitReceiptFile,ready.baseline.receiptSha256),audioImport:ref(ready.audioImport.file,ready.audioImport.sha256),inheritedAsrCertificate:ready.asrCertificateRef,originalAsrReview:ready.asrCertificate.originalIndependentReview,originalAsrReport:ready.asrCertificate.originalAsrReport,originalCandidates:ready.asrCertificate.originalCandidates,actualNewVisualResolution:ready.visual.resolutionRef,actualWholeVisualReview:ready.visual.visualRef,sentinelAcceptance:ready.acceptanceRef,sourceHashes:receipt.sourceHashes,videoSha256:receipt.videoSha256,scriptSha256:receipt.scriptSha256,automatedReportSha256:receipt.automatedReportSha256,publicFiveFileHashesVerified:true,strictOriginalInnerPublisherUsed:true,upstreamRawHoldsPreserved:true,all102ScopeIssuesForThisLessonExplicitlyResolved:true,noNewAsrInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,limitations:'Publication of a new PDF-layout video with original byte-identical narration and honestly inherited original ASR decisions. Actual new whole-video/target/media visual evidence is separately authored. No new ASR, listening or all-pronunciation claim.'};
}
export function validateLayoutQualityGate(q,expected){check(q?.schemaVersion===2&&q.kind===expected.kind&&q.passed===true&&Number.isFinite(Date.parse(q.checkedAt)),'not an actual layout quality gate');check(same({...q,checkedAt:expected.checkedAt},expected),'layout publication quality evidence drift');return q;}

export async function verifyPublishedLayoutLesson(revision,lesson){
 const ready=await verifyLayoutPublicationPreparation(revision,lesson),receiptPath=path.join(lesson.workDirectory,'full_publication_receipt.json'),raw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=validateStrictIdentity(JSON.parse(raw),lesson,ready.prepared.spec,{dryRun:false});compareReceiptToStrict(receipt,ready.strict);
 const qualityPath=path.join(lesson.workDirectory,QUALITY_NAME),qualityRaw=await readExactFile(LAYOUT_ROOT,qualityPath),quality=validateLayoutQualityGate(JSON.parse(qualityRaw),makeLayoutQualityGate(revision,lesson,ready,receipt,sha(raw)));
 return {ready,receipt,receiptPath,receiptSha256:sha(raw),quality,qualityPath,qualitySha256:sha(qualityRaw)};
}

export function compareLayoutPreparation(a,b){
 for(const k of ['sourceOnlyProof','asrCertificateRef','acceptanceRef'])check(same(a[k],b[k]),'preparation evidence drift: '+k);
 for(const get of [x=>x.baseline.receiptSha256,x=>x.audioImport.sha256,x=>x.visual.resolutionRef,x=>x.visual.reportRef,x=>x.visual.visualRef,x=>x.visual.videoRef,x=>x.visual.holds,x=>x.strict.files])check(same(get(a),get(b)),'layout preparation changed during publication');
}

export async function main(args=process.argv.slice(2)){
 const opts=parseLayoutPublicationArguments(args);if(opts.help){console.log('Use the unique tools/publish_full_physics_course_video.mjs entry with exact layout --root, --course=dawua|dawub --lesson=N. Default/--dry-run is zero-write. Separate --accept-layout-visual archives only the exact pending sentinel after independently authored real new visual/issue resolution; --publish then uses unchanged original inner five-file publisher. No source, audio, ASR or visual approvals are generated here.');return;}
 const revision=await loadLayoutRevision(opts.root),lesson=revision.newContext.plan.lessons.find(l=>l.courseId===opts.course&&l.lessonNo===opts.lesson);check(lesson,'lesson missing from fixed layout plan');
 if(opts.action==='--accept-layout-visual'){console.log(JSON.stringify(await acceptLayoutVisual(revision,lesson),null,2));return;}
 let ready=await verifyLayoutPublicationPreparation(revision,lesson);
 const receiptPath=path.join(lesson.workDirectory,'full_publication_receipt.json'),qualityPath=path.join(lesson.workDirectory,QUALITY_NAME);
 async function existing(){let raw;try{raw=await readExactFile(LAYOUT_ROOT,receiptPath);}catch(e){if(e.code!=='ENOENT')throw e;}if(raw){const r=validateStrictIdentity(JSON.parse(raw),lesson,ready.prepared.spec,{dryRun:false});compareReceiptToStrict(r,ready.strict);return {raw,receipt:r};}return null;}
 let prior=await existing();try{const q=JSON.parse(await readExactFile(LAYOUT_ROOT,qualityPath));check(prior,'quality exists without actual publication');validateLayoutQualityGate(q,makeLayoutQualityGate(revision,lesson,ready,prior.receipt,sha(prior.raw)));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(opts.action==='--dry-run'){console.log(JSON.stringify({status:'validated-not-published',dryRun:true,courseId:lesson.courseId,lessonNo:lesson.lessonNo,wouldCreatePublicFiles:ready.strict.wouldCreate,existingActualReceiptUnchanged:!!prior,publicationPerformed:false,privateWrites:0,newAsrInference:false,newListening:false},null,2));return;}
 return withPublicationLock(revision,lesson,async()=>{
  const before=ready;ready=await verifyLayoutPublicationPreparation(revision,lesson);compareLayoutPreparation(before,ready);prior=await existing();
  if(!prior){const actual=await runStrictPublisher(lesson.workDirectory,{dryRun:false});validateStrictIdentity(actual,lesson,ready.prepared.spec,{dryRun:false});const raw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=validateStrictIdentity(JSON.parse(raw),lesson,ready.prepared.spec,{dryRun:false});prior={raw,receipt};check(same(actual,receipt),'actual inner output and saved receipt differ');}
  const after=await verifyLayoutPublicationPreparation(revision,lesson);compareLayoutPreparation(ready,after);compareReceiptToStrict(prior.receipt,after.strict);
  const expected=makeLayoutQualityGate(revision,lesson,after,prior.receipt,sha(prior.raw));let q;
  try{q=JSON.parse(await readExactFile(LAYOUT_ROOT,qualityPath));validateLayoutQualityGate(q,expected);}catch(e){if(e.code!=='ENOENT')throw e;await saveExactJson(qualityPath,expected,q=>validateLayoutQualityGate(q,expected));}
  const verified=await verifyPublishedLayoutLesson(revision,lesson);console.log(JSON.stringify({status:'published_and_layout_quality_verified',courseId:lesson.courseId,lessonNo:lesson.lessonNo,receipt:verified.receiptPath,receiptSha256:verified.receiptSha256,qualityGate:verified.qualityPath,qualityGateSha256:verified.qualitySha256,files:verified.receipt.files,noNewAsrInference:true,noNewListening:true},null,2));
 });
}


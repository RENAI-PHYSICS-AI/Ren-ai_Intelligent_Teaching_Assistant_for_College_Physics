// Read-only, transitive pi -> layout -> A02/p13 ASR evidence bridge.
// No writes, inference, ASR rerun, listening, hold clearance or publication.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha,same,PRODUCTION_ID} from './full_physics_production_plan.mjs';
import {verifyAsrInheritance,validateInheritanceCertificateShape} from './physics_layout_asr_inheritance.mjs';
import {PI_ROOT,BASE_ROOT,NEW_ROOT,AMENDMENT_ID,BASE_PLAN_SHA,NEW_PLAN_SHA,MANIFEST_SHA,SELECTION_SHA,RAW_SPEC_SHA,BASE_VOICE_SHA,RECEIPT_NAME,verifyImportedA02Audio,createA02AudioLedger,loadCommittedA02AudioContext} from './reuse_physics_a02p13_audio.mjs';

export const ASR_AMENDMENT_CERTIFICATE_NAME='inherited_asr_amendment_certificate.json';
export const BASE_ASR_CERTIFICATE_SHA='982fdec623ed2a701f86b250c6acc69947f997ed8e5231d57e2f282c1d469933';
const need=(v,m)=>{if(!v)throw Error('A02/p13 transitive ASR inheritance rejected: '+m);};
const SELF=fileURLToPath(import.meta.url);
const hash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/u.test(h);
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const ref=(p,h)=>({path:p,sha256:h});
const baseWork=path.join(BASE_ROOT,'dawua','lesson02'),newWork=path.join(NEW_ROOT,'dawua','lesson02');

export function validateTransitiveA02CertificateShape(c){
 need(c?.schemaVersion===1&&c.kind==='a02-p013-transitive-byte-identical-original-asr-inheritance'&&c.status==='original-passed-asr-evidence-transitively-inherited-not-new-inference'&&c.amendmentId===AMENDMENT_ID&&c.productionId===PRODUCTION_ID,'certificate identity differs');
 need(c.courseId==='dawua'&&c.course==='大学物理A'&&c.lessonNo===2&&same(c.scopePages,Array.from({length:34},(_,i)=>i+1)),'only A02 complete coverage can inherit');
 for(const k of ['noNewInference','noNewListening','noNewCandidateReadingClaimed','originalEvidencePathsPreserved','rawScriptBytesIdentical','rawReviewBytesIdentical'])need(c[k]===true,'missing honest scope: '+k);
 for(const k of ['pronunciationVerified','captionSemanticAlignmentVerified','visualHoldResolutionGranted','publicationAuthorized','pendingUncertaintyAutomaticallyResolved'])need(c[k]===false,'certificate overclaims: '+k);
 need(!Object.hasOwn(c,'passed')&&!Object.hasOwn(c,'reviewer')&&!Object.hasOwn(c,'reviewedAt'),'certificate must not impersonate a new passed human review');
 need(at(c.bridgeTool?.path,SELF)&&hash(c.bridgeTool.sha256),'exact read-only bridge tool binding missing');return c;
}

// A02 had no original ASR hold. New or late uncertainty must stop, including
// unknown hold extensions; it must not be mistaken for an inherited visual hold.
export function validateA02AsrNamespace(names,{amendment=false}={}){
 for(const name of names){
  need(typeof name==='string'&&!name.includes('/')&&!name.includes('\\'),'invalid namespace name');
  need(!/asr.*hold|hold.*asr/iu.test(name),'new/late A02 ASR hold requires a separate actual review: '+name);
  if(amendment)need(!['local_asr','asr_review_full.json'].includes(name.toLowerCase())&&!/\.started\.json$/iu.test(name),'new inference/review cannot be silently replaced by transitive inheritance: '+name);
 }
 return true;
}
export function assertTransitiveA02CertificateMatches(certificate,expected){validateTransitiveA02CertificateShape(certificate);need(same(certificate,expected),'transitive certificate no longer matches actual unchanged evidence/local WAVs');return expected;}

export function validateOriginalA02AsrBindings(original,originalSha256,audioReceipt,spec){
 validateInheritanceCertificateShape(original);
 need(originalSha256===BASE_ASR_CERTIFICATE_SHA&&original.productionId===PRODUCTION_ID&&original.courseId==='dawua'&&original.course==='大学物理A'&&original.lessonNo===2&&same(original.scopePages,Array.from({length:34},(_,i)=>i+1)),'wrong actual base certificate/course/scope');
 need(at(original.oldRoot,PI_ROOT)&&at(original.newRoot,BASE_ROOT)&&original.newProductionPlanSha256===BASE_PLAN_SHA&&original.rawScriptSha256===RAW_SPEC_SHA&&original.newVoiceStateSha256===BASE_VOICE_SHA,'original pi-to-layout binding drift');
 need(original.originalIndependentReview?.wasActuallyPassed===true&&hash(original.originalIndependentReview.sha256)&&original.holdInheritance?.kind==='no-original-asr-hold'&&original.holdInheritance.pendingAutomaticallyResolved===false,'pending/unknown original A02 ASR uncertainty cannot be inherited');
 need(audioReceipt?.kind==='a02_p013_audio_byte_exact_local_import'&&audioReceipt.amendmentId===AMENDMENT_ID&&audioReceipt.newPlanSha256===NEW_PLAN_SHA&&audioReceipt.basePlanSha256===BASE_PLAN_SHA&&audioReceipt.manifestSha256===MANIFEST_SHA&&audioReceipt.selectionSha256===SELECTION_SHA&&audioReceipt.rawScriptSha256===RAW_SPEC_SHA&&audioReceipt.sourceVoiceStateSha256===BASE_VOICE_SHA,'actual new local audio receipt differs');
 need(audioReceipt.remoteTtsCalls===0&&audioReceipt.newRequestsSubmitted===0&&audioReceipt.noNewInference===true&&audioReceipt.noNewListening===true&&audioReceipt.pronunciationVerified===false&&audioReceipt.captionSemanticAlignmentVerified===false&&audioReceipt.visualHoldResolutionGranted===false&&audioReceipt.publicationAuthorized===false,'audio receipt scope overclaim');
 need(spec?.segments?.length===92&&same(original.segmentIds,spec.segments.map(s=>s.id))&&same(audioReceipt.segmentIds,original.segmentIds)&&original.wavMappings?.length===92&&audioReceipt.wavMappings?.length===92,'all 92 original/new IDs must be exactly covered');
 const wavMappings=[];
 for(let i=0;i<92;i++){
  const s=spec.segments[i],a=original.wavMappings[i],b=audioReceipt.wavMappings[i];
  need(a.id===s.id&&b.id===s.id&&a.page===s.page&&b.page===s.page&&a.title===s.title&&a.spokenTextSha256===sha(Buffer.from(s.spokenText))&&a.captionTextSha256===sha(Buffer.from(s.captionText))&&a.sourceNarrationSha256===s.sourceNarrationSha256,'original mapping text/title/page/source differs');
  need(at(a.newPath,path.join(baseWork,'audio',s.id+'.wav'))&&at(b.sourcePath,a.newPath)&&at(b.newPath,path.join(newWork,'audio',s.id+'.wav'))&&a.sha256===b.sha256&&a.bytes===b.bytes&&a.pcmSha256===b.pcmSha256&&a.sampleFrames===b.sampleFrames&&a.inspection.duration===b.durationSeconds,'not an exact same-ID byte/PCM transitive mapping');
  wavMappings.push({id:s.id,page:s.page,title:s.title,spokenTextSha256:a.spokenTextSha256,captionTextSha256:a.captionTextSha256,sourceNarrationSha256:s.sourceNarrationSha256,originalPiPath:a.oldPath,baseLayoutPath:a.newPath,newPath:b.newPath,sha256:b.sha256,bytes:b.bytes,pcmSha256:b.pcmSha256,sampleFrames:b.sampleFrames,durationSeconds:b.durationSeconds});
 }
 return wavMappings;
}

export function buildTransitiveA02AsrCertificate({original,originalSha256,audio,snapshot,toolSha256}){
 const {revision,baseline,bundle,receipt,receiptPath,receiptSha256}=audio;
 const wavMappings=validateOriginalA02AsrBindings(original,originalSha256,receipt,bundle.spec);
 need(hash(receiptSha256)&&hash(baseline.receiptSha256)&&Array.isArray(snapshot)&&snapshot.length>0&&hash(toolSha256),'actual local receipt/source/evidence snapshot/tool binding missing');
 return validateTransitiveA02CertificateShape({schemaVersion:1,kind:'a02-p013-transitive-byte-identical-original-asr-inheritance',status:'original-passed-asr-evidence-transitively-inherited-not-new-inference',amendmentId:AMENDMENT_ID,productionId:PRODUCTION_ID,courseId:'dawua',course:'大学物理A',lessonNo:2,scopePages:structuredClone(bundle.spec.scopePages),
  inheritanceChain:[{root:PI_ROOT,planSha256:original.oldProductionPlanSha256},{root:BASE_ROOT,planSha256:BASE_PLAN_SHA},{root:NEW_ROOT,planSha256:NEW_PLAN_SHA}],
  manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,bridgeTool:ref(SELF,toolSha256),
  actualSourceCommitReceipt:ref(revision.manifest.sourceCommitReceiptFile,baseline.receiptSha256),
  audioImportReceipt:ref(receiptPath,receiptSha256),baseInheritanceCertificate:ref(path.join(baseWork,'inherited_asr_certificate.json'),originalSha256),
  originalScriptPath:original.oldScriptPath,baseScriptPath:original.newScriptPath,newScriptPath:path.join(newWork,'script.json'),rawScriptSha256:RAW_SPEC_SHA,rawScriptBytesIdentical:true,
  originalNarrationReviewPath:original.oldNarrationReviewPath,baseNarrationReviewPath:original.newNarrationReviewPath,newNarrationReviewPath:path.join(newWork,'narration_review.json'),narrationReviewSha256:original.narrationReviewSha256,
  originalSourceReviewPath:original.oldSourceReviewPath,baseSourceReviewPath:original.newSourceReviewPath,newSourceReviewPath:revision.lesson.reviewedNarrationFile,sourceReviewSha256:original.sourceReviewSha256,rawReviewBytesIdentical:true,
  baseVoiceStateSha256:BASE_VOICE_SHA,newVoiceStateSha256:receipt.newVoiceStateSha256,
  approvedProfilePath:original.approvedProfilePath,approvedProfileSha256:original.approvedProfileSha256,approvedReferencePath:original.approvedReferencePath,approvedReferenceSha256:original.approvedReferenceSha256,
  segmentIds:structuredClone(original.segmentIds),wavMappings,
  originalAsrReport:structuredClone(original.originalAsrReport),originalCandidates:structuredClone(original.originalCandidates),originalIndependentReview:structuredClone(original.originalIndependentReview),candidateSegmentIds:structuredClone(original.candidateSegmentIds),
  originalBaseFileCount:original.originalBaseFileCount,originalIndependentFileCount:original.originalIndependentFileCount,originalEvidencePathsPreserved:true,
  originalEvidenceSnapshot:structuredClone(original.evidenceSnapshot),actualAmendmentEvidenceSnapshot:structuredClone(snapshot),holdInheritance:structuredClone(original.holdInheritance),
  noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false,pendingUncertaintyAutomaticallyResolved:false,
  limitations:'The actually passed original pi ASR and independent textual review are reverified at their original unchanged paths through the existing pi-to-layout certificate, then bound to 92 independent byte- and PCM-identical A02/p13 WAVs and unchanged scripts/reviews. No new ASR, candidate reading, listening or pronunciation verification is claimed. Original report, candidates, per-segment/small/window evidence, human confirmations and raw review bytes are neither moved nor relabeled as new inference. Actual future-PDF commit is a prerequisite, not an audio/visual/publication approval. Every inherited visual issue and new full-video review remains for the separate release gate.',
 });
}

// This reuses only the existing strict ASR verifier, which does NOT call old
// five-source readiness/public PDF checks. A changed PDF cannot relabel ASR.
export async function createA02AsrInheritance(){
 const toolSha256=sha(await fs.readFile(SELF));
 const tools=path.resolve('tools');
 for(const [name,h]of [['physics_layout_asr_inheritance.mjs','648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce'],['full_physics_publication_gate.mjs','1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c']])need(sha(await fs.readFile(path.join(tools,name)))===h,'frozen ASR verifier drift');
 const audio=await verifyImportedA02Audio(),{revision,baseline,bundle}=audio,ledger=await createA02AudioLedger(revision);
 const piWork=path.join(PI_ROOT,'dawua','lesson02');
 const namespaces=[];
 for(const [work,amendment]of [[piWork,false],[baseWork,false],[newWork,true]]){const names=(await fs.readdir(work)).sort();validateA02AsrNamespace(names,{amendment});namespaces.push({work,names,amendment});}
 const newIndependent=path.join(NEW_ROOT,'asr_independent','dawua','lesson02');
 try{await fs.lstat(newIndependent);need(false,'amendment independent ASR directory already exists; no pending/rerun evidence may be superseded');}catch(e){if(e.code!=='ENOENT')throw e;}
 const certPath=path.join(baseWork,'inherited_asr_certificate.json'),raw=await ledger.read(certPath,'actual-original-pi-to-layout-certificate',BASE_ASR_CERTIFICATE_SHA),original=JSON.parse(raw);
 const oldContext=revision.baseRevision.oldContext,newContext=revision.baseRevision.newContext,oldLesson=oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===2),newLesson=revision.baseLesson;
 await verifyAsrInheritance(original,{oldContext,newContext,oldLesson,newLesson});
 validateOriginalA02AsrBindings(original,sha(raw),audio.receipt,bundle.spec);
 for(const f of audio.outputEvidence)await ledger.read(f.path,'actual-amendment-local-import-evidence',f.sha256);
 const snapshot=await ledger.finish();
 const result=buildTransitiveA02AsrCertificate({original,originalSha256:sha(raw),audio,snapshot,toolSha256});
 // Final raw/state/commit check; no old-public-PDF readiness is called.
 const after=await loadCommittedA02AudioContext();need(after.baseline.receiptSha256===baseline.receiptSha256,'actual source commit changed during evidence inheritance');
 await verifyAsrInheritance(original,{oldContext,newContext,oldLesson,newLesson});
 for(const row of namespaces){const names=(await fs.readdir(row.work)).sort();validateA02AsrNamespace(names,{amendment:row.amendment});need(same(names,row.names),'ASR namespace changed during inheritance');}
 try{await fs.lstat(newIndependent);need(false,'new independent ASR appeared during inheritance');}catch(e){if(e.code!=='ENOENT')throw e;}
 await bundle.ledger.finish();await ledger.finish();need(sha(await fs.readFile(SELF))===toolSha256,'bridge changed during verification');
 return result;
}
export async function verifyA02AsrInheritance(certificate){
 validateTransitiveA02CertificateShape(certificate);return assertTransitiveA02CertificateMatches(certificate,await createA02AsrInheritance());
}

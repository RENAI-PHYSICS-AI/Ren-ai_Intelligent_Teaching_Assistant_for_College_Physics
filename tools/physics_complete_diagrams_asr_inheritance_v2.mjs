// V2: close unknown-ASR separator names and scan every destination subtree.
// Original 94d89409 module is preserved, never used as an actual entry.
// Fixed A01/A02/A04: truthful inheritance of original passed ASR evidence.
// This module has no write, inference, network, subprocess, visual-review or
// publication operation. Explicit CLI emission is stdout only, never a new
// asr_review_full.json. Old live PDF-readiness factories are NOT called.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,sha,same} from './full_physics_production_plan.mjs';
import {NEW_ROOT,REVISION_ID,NEW_PLAN_SHA,MANIFEST_SHA,SELECTION_SHA,RECEIPT_NAME,validateCompleteAudioContext,createCompleteAudioLedger,verifyImportedCompleteAudio} from './reuse_physics_complete_diagrams_audio.mjs';
import {HISTORY,PI_ROOT,LAYOUT_ROOT,A02_ROOT,PLAN_PINS,validateArchiveInspectionShape,validateHistoricalAsrNamespaces} from './physics_complete_diagrams_archive_provenance_v2.mjs';
import {validateInheritanceCertificateShape} from './physics_layout_asr_inheritance.mjs';
import {validateTransitiveA02CertificateShape} from './physics_a02p13_asr_inheritance.mjs';

export const ASR_COMPLETE_DIAGRAMS_CERTIFICATE_NAME='inherited_asr_complete_diagrams_certificate.json';
export const DEPENDENCIES=Object.freeze({
 'reuse_physics_complete_diagrams_audio.mjs':'40a2baf8395df10bd59fbf7a4749684abb705ede5aa05ea006e0ec5dd34605a6',
 'physics_complete_diagrams_archive_provenance_v2.mjs':'e807268838e184c8b4eb79b9cb9dc80c2efe04fdefb9478e41a2ea90d4622ae6',
 'prepare_physics_complete_diagrams_revision_v2.mjs':'ef20d9cb6b851b3d0a50870653d1be569f82a7236d2d0a1979242903870f30fc',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
 'physics_a02p13_asr_inheritance.mjs':'25a8dca812f83981919524ff96475f0266af89c1b3320ab3cb653f874ae97779',
 'full_physics_publication_gate.mjs':'1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c',
 'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04',
});
// These are DIFFERENT original full-lesson reports, not a shared approval.
export const ORIGINAL_ASR_PINS=Object.freeze({
 1:Object.freeze({report:'f02cd32575f70bf46fc8fed2a5c6919c0536be3c64b9a59fe20d88d97e4b8dbf',candidates:'a3e46a2e90bf8da9bad4be94e44198da2785e5df539c8047edae798bd085f604',review:'31e0906cc07c5639670cb8f77aca257301da0b1b37f61c2aa8ae998b5c743ad5',candidateIds:Object.freeze(['p27-03','p28-03']),baseFiles:84,independentFiles:8}),
 2:Object.freeze({report:'5cc14e2292217451e49bd98fc27bddf60eeb6055ad2df77c4973a415bbf7b200',candidates:'02972922964540b0e04056169288bc58e3776b8f671429f38834325eb3f176a6',review:'6b7b21c759fa5dcb1bc4aaf07a14d9912a355dcdf9a9ee0644be56a47a7ed9d1',candidateIds:Object.freeze([]),baseFiles:94,independentFiles:2}),
 4:Object.freeze({report:'b31bcf45837e0b532bd49c27bcf2cb6bb9b0635c20925bb94f03cd5e3095ee13',candidates:'1bdaff51cb8a9178ae70afdc18188e54a48c05c28e8c7981253f363b1d65e392',review:'ad0d3bdb2360c15bf85fb7b858a037e430466f3b90a843e018f1aa0656484780',candidateIds:Object.freeze(['p17-01','p19-01']),baseFiles:83,independentFiles:6}),
});
const SELF=fileURLToPath(import.meta.url),clone=o=>structuredClone(o);
const need=(v,m)=>{if(!v)throw Error('Complete-diagrams ASR inheritance rejected: '+m);};
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/u.test(v);
const absolute=v=>typeof v==='string'&&v===v.trim()&&!/[\u0000-\u001f]/u.test(v)&&path.isAbsolute(v);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const ref=(p,h)=>({path:p,sha256:h});
const work=(r,n)=>path.join(r,'dawua','lesson'+String(n).padStart(2,'0'));
const select=n=>{need(Number.isInteger(n)&&Object.hasOwn(HISTORY,n),'only exact integer A01/A02/A04, no root/course fallback');return HISTORY[n];};
const noErrors=(o,label)=>{for(const k of ['errors','unresolvedErrors'])if(Object.hasOwn(o,k))need(Array.isArray(o[k])&&o[k].length===0,label+'.'+k+' is not empty');};
function exactRef(a,p,h,label){need(at(a?.path,p)&&a.sha256===h,label+' path/hash drift');}

export function validateCompleteAsrNamespace(names,{destination=false}={}){
 validateHistoricalAsrNamespaces(names,{inherited:destination});
 if(destination)for(const name of names){
  need(!/asr/iu.test(name)||[ASR_COMPLETE_DIAGRAMS_CERTIFICATE_NAME,'historical_sound_asr_archive_inspection.json'].includes(name),'unknown destination ASR name cannot be superseded: '+name);
  need(!/started/iu.test(name),'new/pending destination work cannot inherit: '+name);
  need(name.toLowerCase()!=='.complete_diagrams_audio_import.lock'&&!/\.complete-audio-.*\.tmp$/iu.test(name),'active/unfinished local audio import cannot inherit');
  if(name.toLowerCase()===ASR_COMPLETE_DIAGRAMS_CERTIFICATE_NAME.toLowerCase())need(name===ASR_COMPLETE_DIAGRAMS_CERTIFICATE_NAME,'case-confused bridge output');
 }
 return true;
}

// This pure builder is NOT readiness. The sole actual entry first calls the
// frozen imported-audio verifier (all-three owned commit + archived strict ASR).
export function validateCompleteAsrBindings(original,originalSha256,audio){
 const n=audio?.row?.lessonNo,h=select(n),p=ORIGINAL_ASR_PINS[n];
 validateCompleteAudioContext(audio.revision,audio.baselines,n);validateArchiveInspectionShape(audio.history);
 const {receipt,spec}= {receipt:audio.receipt,spec:audio.bundle?.spec};
 need(audio.history.lessonNo===n&&audio.history.asr?.originalEvidencePathsPreserved===true,'actual archive lesson differs');
 need(originalSha256===h.asrCertificateSha256,'fixed selected historical ASR certificate differs');
 exactRef(audio.row.upstreamEvidence?.asrCertificate,path.join(work(h.root,n),n===2?'inherited_asr_amendment_certificate.json':'inherited_asr_certificate.json'),h.asrCertificateSha256,'selected historical certificate');
 if(n===2)validateTransitiveA02CertificateShape(original);else validateInheritanceCertificateShape(original);
 need(original.productionId===PRODUCTION_ID&&original.courseId==='dawua'&&original.course==='大学物理A'&&original.lessonNo===n&&same(original.scopePages,audio.lesson.scopePages),'selected original certificate identity/scope differs');
 need(original.rawScriptSha256===h.rawScriptSha256&&original.rawScriptBytesIdentical===true,'selected raw script differs');
 need(original.narrationReviewSha256===audio.row.rawText.original.narrationReview.sha256&&original.sourceReviewSha256===audio.row.rawText.original.sourceReview.sha256,'selected raw historical reviews differ');
 if(n===2){need(original.newVoiceStateSha256===h.voiceSha256&&same(original.inheritanceChain?.map(c=>c.root),[PI_ROOT,LAYOUT_ROOT,A02_ROOT])&&original.inheritanceChain[2].planSha256===h.planSha256,'A02 must retain pi -> layout -> A02p13 branch');}
 else need(at(original.oldRoot,PI_ROOT)&&at(original.newRoot,LAYOUT_ROOT)&&original.oldProductionPlanSha256===PLAN_PINS.pi&&original.newProductionPlanSha256===h.planSha256&&original.newVoiceStateSha256===h.voiceSha256,'A01/A04 must retain original layout branch');
 need(at(original.approvedProfilePath,PROFILE_PATH)&&original.approvedProfileSha256===audio.revision.newContext.plan.voiceProfile.sha256&&at(original.approvedReferencePath,audio.revision.newContext.profile.referenceFile)&&original.approvedReferenceSha256===REFERENCE_SHA,'approved profile/reference differs');
 need(original.holdInheritance?.kind==='no-original-asr-hold'&&original.holdInheritance.pendingAutomaticallyResolved===false,'pending/new/unknown ASR uncertainty cannot inherit');
 const piWork=work(PI_ROOT,n);
 exactRef(original.originalAsrReport,path.join(piWork,'local_asr/local_asr_report.json'),p.report,'original ASR report');
 exactRef(original.originalCandidates,path.join(piWork,'local_asr/review_candidates.json'),p.candidates,'original candidates');
 exactRef(original.originalIndependentReview,path.join(piWork,'asr_review_full.json'),p.review,'original actually passed review');
 need(original.originalIndependentReview.wasActuallyPassed===true&&same(original.candidateSegmentIds,p.candidateIds)&&original.originalBaseFileCount===p.baseFiles&&original.originalIndependentFileCount===p.independentFiles,'original per-lesson coverage/candidate decisions differ');
 need(receipt?.kind==='complete_diagrams_audio_byte_exact_historical_local_import'&&receipt.revisionId===REVISION_ID&&receipt.productionId===PRODUCTION_ID&&receipt.courseId==='dawua'&&receipt.lessonNo===n&&at(receipt.newRoot,NEW_ROOT)&&receipt.newPlanSha256===NEW_PLAN_SHA&&receipt.manifestSha256===MANIFEST_SHA&&receipt.selectionSha256===SELECTION_SHA,'actual complete-diagrams local audio receipt differs');
 need(receipt.rawScriptSha256===h.rawScriptSha256&&receipt.sourceVoiceStateSha256===h.voiceSha256&&digest(receipt.newVoiceStateSha256)&&at(receipt.sourceRoot,h.root)&&receipt.sourcePlanSha256===h.planSha256,'actual audio provenance differs');
 need(receipt.remoteTtsCalls===0&&receipt.newRequestsSubmitted===0&&receipt.noNewInference===true&&receipt.noNewListening===true&&receipt.combinedAudioAndSrtByteIdentical===true&&receipt.allNewFilesIndependent===true&&receipt.newAsrApprovalCreated===false&&receipt.visualHoldResolutionGranted===false&&receipt.publicationAuthorized===false,'audio receipt overclaims or is not independent identical audio');
 need(at(audio.receiptPath,path.join(work(NEW_ROOT,n),RECEIPT_NAME))&&digest(audio.receiptSha256),'actual receipt path/hash missing');
 need(same(receipt.allThreeActualSourceCommits,audio.baselines.map(b=>({key:b.key,path:path.join(work(NEW_ROOT,Number(b.key.slice(-2))),'source_commit_receipt.json'),sha256:b.receiptSha256}))),'all-three current source receipt map differs');
 need(spec?.fullLesson===true&&spec.courseId==='dawua'&&spec.course==='大学物理A'&&spec.lessonNo===n&&same(spec.scopePages,audio.lesson.scopePages)&&spec.segments?.length===h.segments,'full exact frozen script required');
 const ids=spec.segments.map(s=>s.id);need(new Set(ids).size===h.segments&&ids.every(id=>typeof id==='string'&&/^[A-Za-z0-9_-]+$/u.test(id))&&same(original.segmentIds,ids)&&same(receipt.segmentIds,ids)&&original.wavMappings?.length===h.segments&&receipt.wavMappings?.length===h.segments&&audio.history.audio.wavMappings?.length===h.segments,'all same-ID segment maps required');
 need(same([...new Set(spec.segments.map(s=>s.page))],audio.lesson.scopePages)&&p.candidateIds.every(id=>ids.includes(id)),'missing/out-of-order page coverage or candidate ID');
 const mappings=[];
 for(let i=0;i<ids.length;i++){
  const s=spec.segments[i],a=original.wavMappings[i],b=receipt.wavMappings[i],v=audio.history.audio.wavMappings[i],oldPath=a.newPath,piPath=n===2?a.originalPiPath:a.oldPath;
  const sourceHash=sha(Buffer.from(s.spokenText)),captionHash=sha(Buffer.from(s.captionText));
  need(s.captionText===s.spokenText&&audio.lesson.scopePages.includes(s.page)&&typeof s.title==='string'&&s.title.trim()&&digest(s.sourceNarrationSha256),'frozen segment text/title/page/source malformed');
  for(const x of [a,b,v])need(x.id===s.id&&x.page===s.page&&x.title===s.title&&x.spokenTextSha256===sourceHash&&x.captionTextSha256===captionHash&&x.sourceNarrationSha256===s.sourceNarrationSha256,'same-ID text/title/page/source mapping differs');
  need(at(piPath,path.join(piWork,'audio',s.id+'.wav'))&&at(oldPath,path.join(work(h.root,n),'audio',s.id+'.wav'))&&at(b.sourcePath,oldPath)&&at(b.newPath,path.join(work(NEW_ROOT,n),'audio',s.id+'.wav'))&&at(v.path,oldPath),'WAV branch/path fallback differs');
  const duration=n===2?a.durationSeconds:a.inspection?.duration;
  need(digest(a.sha256)&&digest(a.pcmSha256)&&Number.isSafeInteger(a.bytes)&&a.bytes>0&&Number.isSafeInteger(a.sampleFrames)&&a.sampleFrames>0&&Number.isFinite(duration)&&duration>=1&&duration<40.7,'original PCM metadata missing/capped');
  for(const x of [b,v])need(x.sha256===a.sha256&&x.pcmSha256===a.pcmSha256&&x.sampleFrames===a.sampleFrames&&x.durationSeconds===duration,'raw/PCM/duration mismatch');
  need(b.bytes===a.bytes,'WAV byte count differs');
  if(n===2)need(at(a.baseLayoutPath,path.join(work(LAYOUT_ROOT,n),'audio',s.id+'.wav')),'A02 intermediate layout path differs');
  mappings.push({id:s.id,page:s.page,title:s.title,spokenTextSha256:sourceHash,captionTextSha256:captionHash,sourceNarrationSha256:s.sourceNarrationSha256,originalPiPath:piPath,baseLayoutPath:n===2?a.baseLayoutPath:a.newPath,selectedHistoricalPath:oldPath,newPath:b.newPath,sha256:b.sha256,bytes:b.bytes,pcmSha256:b.pcmSha256,sampleFrames:b.sampleFrames,durationSeconds:b.durationSeconds});
 }
 return mappings;
}

export function validateCompleteAsrCertificateShape(c){
 const h=select(c?.lessonNo);need(c?.schemaVersion===1&&c.kind==='complete-diagrams-transitive-identical-audio-original-asr-inheritance'&&c.status==='original-passed-asr-evidence-inherited-not-new-inference'&&c.revisionId===REVISION_ID&&c.productionId===PRODUCTION_ID&&c.courseId==='dawua'&&c.course==='大学物理A'&&same(c.scopePages,Array.from({length:h.pages},(_,i)=>i+1)),'certificate fixed identity/scope differs');
 for(const k of ['noNewInference','noNewListening','noNewCandidateReadingClaimed','originalEvidencePathsPreserved','rawScriptBytesIdentical','rawReviewBytesIdentical'])need(c[k]===true,'missing honest claim '+k);
 for(const k of ['pronunciationVerified','captionSemanticAlignmentVerified','newVisualReviewPerformed','staticQaIsVideoVisualApproval','visualHoldResolutionGranted','publicationAuthorized','pendingUncertaintyAutomaticallyResolved','wholeLessonListeningClaimed'])need(c[k]===false,'overclaim '+k);
 for(const k of ['passed','reviewer','reviewedAt'])need(!Object.hasOwn(c,k),'must not impersonate a new human pass');
 need(at(c.bridgeTool?.path,SELF)&&digest(c.bridgeTool.sha256)&&c.newProductionPlanSha256===NEW_PLAN_SHA&&c.manifestSha256===MANIFEST_SHA&&c.selectionSha256===SELECTION_SHA,'fixed tool/metadata binding differs');return c;
}

export function buildCompleteDiagramsAsrCertificate({original,originalSha256,audio,snapshot,toolSha256}){
 const mappings=validateCompleteAsrBindings(original,originalSha256,audio),n=audio.row.lessonNo,h=HISTORY[n];
 need(digest(toolSha256)&&Array.isArray(snapshot?.files)&&snapshot.files.length>0&&Array.isArray(snapshot.directories)&&digest(audio.receiptSha256),'actual evidence snapshot/tool required');
 const originalSnapshots=n===2?{originalPiEvidence:original.originalEvidenceSnapshot,actualA02AmendmentEvidence:original.actualAmendmentEvidenceSnapshot}:{originalPiEvidence:original.evidenceSnapshot};
 for(const evidence of Object.values(originalSnapshots)){const files=Array.isArray(evidence)?evidence:evidence?.files;need(Array.isArray(files)&&files.length>0,'raw original evidence snapshots missing');for(const f of files)need(digest(f.sha256)&&(absolute(f.path)||Array.isArray(f.paths)&&f.paths.length>0&&f.paths.every(absolute)),'raw original evidence snapshot malformed');}
 const seen=new Set();for(const f of snapshot.files){need(absolute(f.path)&&digest(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&!seen.has(path.resolve(f.path)),'actual snapshot malformed/duplicate');seen.add(path.resolve(f.path));}
 const required=[audio.row.upstreamEvidence.asrCertificate,...Object.values(audio.row.rawText.original),...Object.values(audio.row.rawText.copied),audio.row.textInheritance,original.originalAsrReport,original.originalCandidates,original.originalIndependentReview,...audio.receipt.allThreeActualSourceCommits,ref(audio.receiptPath,audio.receiptSha256),...audio.receipt.outputs];
 for(const r of required){const found=snapshot.files.filter(f=>at(f.path,r.path));need(found.length===1&&found[0].sha256===r.sha256&&(r.bytes===undefined||r.bytes===found[0].bytes),'actual evidence snapshot lacks exact required input: '+r.path);}
 return validateCompleteAsrCertificateShape({schemaVersion:1,kind:'complete-diagrams-transitive-identical-audio-original-asr-inheritance',status:'original-passed-asr-evidence-inherited-not-new-inference',revisionId:REVISION_ID,productionId:PRODUCTION_ID,courseId:'dawua',course:'大学物理A',lessonNo:n,scopePages:clone(audio.lesson.scopePages),
  newRoot:NEW_ROOT,newProductionPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,bridgeTool:ref(SELF,toolSha256),
  inheritanceChain:[{root:PI_ROOT,planSha256:PLAN_PINS.pi},{root:LAYOUT_ROOT,planSha256:PLAN_PINS.layout},...(n===2?[{root:A02_ROOT,planSha256:PLAN_PINS.a02}]:[]),{root:NEW_ROOT,planSha256:NEW_PLAN_SHA}],
  allThreeActualSourceCommits:clone(audio.receipt.allThreeActualSourceCommits),currentFutureSourceHashes:clone(audio.row.futureSourceHashes),
  audioImportReceipt:ref(audio.receiptPath,audio.receiptSha256),selectedHistoricalCertificate:clone(audio.row.upstreamEvidence.asrCertificate),
  historicalArchiveInspection:clone(audio.receipt.historicalArchiveInspection),historicalArchiveInputSnapshot:clone(audio.history.inputs),rawHistoricalEvidenceSnapshots:clone(originalSnapshots),
  originalRawText:clone(audio.row.rawText.original),newRawText:clone(audio.row.rawText.copied),newTextInheritance:clone(audio.row.textInheritance),
  rawScriptSha256:h.rawScriptSha256,rawScriptBytesIdentical:true,rawReviewBytesIdentical:true,sourceVoiceStateSha256:h.voiceSha256,newVoiceStateSha256:audio.receipt.newVoiceStateSha256,
  approvedProfilePath:original.approvedProfilePath,approvedProfileSha256:original.approvedProfileSha256,approvedReferencePath:original.approvedReferencePath,approvedReferenceSha256:original.approvedReferenceSha256,
  segmentIds:clone(original.segmentIds),segmentCount:h.segments,fixedThreeLessonSegmentTotal:255,wavMappings:mappings,
  originalAsrReport:clone(original.originalAsrReport),originalCandidates:clone(original.originalCandidates),originalIndependentReview:clone(original.originalIndependentReview),candidateSegmentIds:clone(original.candidateSegmentIds),originalBaseFileCount:original.originalBaseFileCount,originalIndependentFileCount:original.originalIndependentFileCount,holdInheritance:clone(original.holdInheritance),originalEvidencePathsPreserved:true,currentAudioAndOriginalEvidenceSnapshot:clone(snapshot),
  noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,wholeLessonListeningClaimed:false,newVisualReviewPerformed:false,staticQaIsVideoVisualApproval:false,visualHoldResolutionGranted:false,publicationAuthorized:false,pendingUncertaintyAutomaticallyResolved:false,
  destinationNamespaceLimitations:'All current destination subtrees are enumerated only for new/pending ASR naming and started/ASR-hold evidence. Existing ordinary or visual hold files are not cleared, interpreted as an audio defect, or granted approval. The two exact historical-inspection/own-certificate exceptions require current provenance/shape verification; this is not a claim that every kind of issue in the directory has been resolved.',
  limitations:'The fixed 82/92/81 segment scripts, selected historical voices, per-WAV bytes/PCM, original pi reports/candidates/per-segment/small/window evidence and actually passed textual reviews are reverified at their unchanged paths by the frozen audio/archive verifiers. A02 strictly retains its pi->layout->A02p13 chain, not a fallback to layout. This certificate records inheritance, not a new ASR run, candidate reading, listening, pronunciation or visual approval. These three original reviews had no ASR hold; any late/unknown ASR hold is rejected, never cleared. Actual all-three new owned PDF commits and independent imported audio are prerequisites, not a new MP4 approval. Static PDF QA, historical visual reviews and this certificate cannot resolve any new-video sentinel or authorize publication.',
 });
}

export function assertCompleteAsrCertificateMatches(certificate,expected){validateCompleteAsrCertificateShape(certificate);need(same(certificate,expected),'certificate no longer equals current exact original evidence/committed-source/imported-audio mapping');return expected;}
async function dependencyPins(){for(const[name,h]of Object.entries(DEPENDENCIES))need(sha(await fs.readFile(path.join(path.dirname(SELF),name)))===h,'frozen dependency changed: '+name);}
async function optionalStat(io,p){try{return await io.lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
// Injected read-only directory scanner allows MemoryFS tests without invoking
// the production loader. Late holds inside nested inherited_issues still stop.
export async function scanCompleteAsrDestinationNamespace(io,n,{historicalInspection}={}){
 select(n);const p=work(NEW_ROOT,n),physicalRoot=await io.realpath(NEW_ROOT),result=[];let count=0,entryCount=0,existingCertificate=null;
 async function scan(dir){
  const s=await io.lstat(dir),real=await io.realpath(dir);need(s.isDirectory()&&!s.isSymbolicLink()&&at(real,path.join(physicalRoot,path.relative(NEW_ROOT,dir))),'destination namespace alias/foreign directory');
  const names=(await io.readdir(dir)).sort();validateCompleteAsrNamespace(names,{destination:true});need(++count<1000,'unbounded destination ASR namespace');
  result.push({path:dir,realPath:real,dev:String(s.dev),ino:String(s.ino),names:names.filter(name=>name!==ASR_COMPLETE_DIAGRAMS_CERTIFICATE_NAME)});
  for(const name of names){
   need(++entryCount<100000,'unbounded destination namespace entries');
   const child=path.join(dir,name),st=await io.lstat(child);need(!st.isSymbolicLink()&&(st.isFile()||st.isDirectory()),'destination namespace link/nonregular entry');
   if(name===ASR_COMPLETE_DIAGRAMS_CERTIFICATE_NAME){
    need(at(dir,p)&&st.isFile()&&st.nlink===1&&at(await io.realpath(child),path.join(physicalRoot,path.relative(NEW_ROOT,child))),'own certificate must be one exact root regular independent file');
    const b=await io.readFile(child);need(Buffer.isBuffer(b)&&b.length>0&&b.length<=32*1024*1024,'own certificate raw bytes missing/unbounded');const certificate=JSON.parse(b);validateCompleteAsrCertificateShape(certificate);need(certificate.lessonNo===n,'own certificate wrong lesson');
    existingCertificate={path:child,realPath:await io.realpath(child),sha256:sha(b),bytes:b.length,dev:String(st.dev),ino:String(st.ino),certificate};
   }else if(name==='historical_sound_asr_archive_inspection.json'){
    need(at(dir,p)&&st.isFile()&&st.nlink===1&&at(await io.realpath(child),path.join(physicalRoot,path.relative(NEW_ROOT,child))),'historical ASR artifact only at exact independent imported work root');
    need(at(historicalInspection?.path,child)&&digest(historicalInspection.sha256),'historical ASR artifact lacks exact current import receipt binding');
    const b=await io.readFile(child);need(Buffer.isBuffer(b)&&b.length>0&&b.length<=32*1024*1024&&sha(b)===historicalInspection.sha256,'historical ASR artifact differs from actual current imported bytes');const inspection=JSON.parse(b);validateArchiveInspectionShape(inspection);need(inspection.lessonNo===n,'historical ASR artifact wrong lesson');
   }
   if(st.isDirectory())await scan(child);
  }
 }
 await scan(p);need(!await optionalStat(io,path.join(NEW_ROOT,'asr_independent','dawua','lesson'+String(n).padStart(2,'0'))),'new independent ASR namespace cannot be superseded');return {directories:result,existingCertificate};
}
async function bindSnapshot(ledger,snapshot){
 need(Array.isArray(snapshot?.files)&&Array.isArray(snapshot.directories),'actual audio/history snapshot missing');
 for(const f of snapshot.files){const b=await ledger.read(f.path,'current-byte-exact-audio-and-historical-ASR-input',f.sha256),s=await fs.lstat(f.path);need(b.length===f.bytes&&String(s.dev)===f.dev&&String(s.ino)===f.ino,'actual evidence bytes/inode drift');}
 for(const d of snapshot.directories){const names=await ledger.names(d.path),s=await fs.lstat(d.path);need(same(names,d.names)&&String(s.dev)===d.dev&&String(s.ino)===d.ino&&at(await fs.realpath(d.path),d.realPath),'actual evidence namespace/inode drift');}
}
export async function createCompleteDiagramsAsrInheritance(n){
 select(n);await dependencyPins();const toolSha256=sha(await fs.readFile(SELF));
 // FIRST production inspection: exact all-three current owned source commits,
 // independently imported bytes/PCM, AND strict archived original ASR chain.
 const audio=await verifyImportedCompleteAudio(n),ledger=await createCompleteAudioLedger(audio.revision),ns=await scanCompleteAsrDestinationNamespace(fs,n,{historicalInspection:audio.receipt.historicalArchiveInspection});
 await bindSnapshot(ledger,audio.outputEvidence);
 const certRef=audio.row.upstreamEvidence.asrCertificate,raw=await ledger.read(certRef.path,'unchanged-selected-historical-ASR-certificate',HISTORY[n].asrCertificateSha256),original=JSON.parse(raw);
 validateCompleteAsrBindings(original,sha(raw),audio);
 for(const r of [original.originalAsrReport,original.originalCandidates,original.originalIndependentReview])await ledger.read(r.path,'original-report-candidates-actually-passed-raw-review',r.sha256);
 const actualReview=JSON.parse(await ledger.read(original.originalIndependentReview.path,'original-actual-review-not-new-review',original.originalIndependentReview.sha256));
 need(actualReview.passed===true&&actualReview.confirmedTtsDefect!==true&&actualReview.productionId===PRODUCTION_ID&&actualReview.productionPlanSha256===PLAN_PINS.pi&&actualReview.courseId==='dawua'&&actualReview.lessonNo===n&&actualReview.specSha256===HISTORY[n].rawScriptSha256&&same(actualReview.scopePages,audio.lesson.scopePages),'original raw review is not the bound actual full passed textual review');noErrors(actualReview,'original review');
 await ledger.read(audio.row.textInheritance.path,'unchanged-honest-new-text-inheritance',audio.row.textInheritance.sha256);
 const snapshot=await ledger.finish(),result=buildCompleteDiagramsAsrCertificate({original,originalSha256:sha(raw),audio,snapshot,toolSha256});
 // An exact existing output name is not a blanket exemption: it must be a
 // genuine current deterministic certificate, not stale/pending/foreign JSON.
 if(ns.existingCertificate)assertCompleteAsrCertificateMatches(ns.existingCertificate.certificate,result);
 // Reopens original strict ASR (no new model) and every source/import after
 // snapshot collection. Never catch an invalid live old-PDF factory as fallback.
 const after=await verifyImportedCompleteAudio(n);need(after.receiptSha256===audio.receiptSha256&&same(after.baselines.map(b=>b.receiptSha256),audio.baselines.map(b=>b.receiptSha256))&&same(after.history,audio.history),'source/audio/original ASR changed while binding');
 await bindSnapshot(ledger,after.outputEvidence);await ledger.finish();
 need(same(await scanCompleteAsrDestinationNamespace(fs,n,{historicalInspection:after.receipt.historicalArchiveInspection}),ns),'ASR namespace changed during inheritance');await dependencyPins();need(sha(await fs.readFile(SELF))===toolSha256,'bridge changed during verification');return result;
}
export async function verifyCompleteDiagramsAsrInheritance(certificate,n=certificate?.lessonNo){select(n);need(certificate?.lessonNo===n,'requested lesson differs');return assertCompleteAsrCertificateMatches(certificate,await createCompleteDiagramsAsrInheritance(n));}
export function parseCompleteAsrArguments(args){need(args.every(a=>/^--lesson=(1|2|4)$/u.test(a)||['--preflight','--emit-certificate'].includes(a))&&args.filter(a=>a.startsWith('--lesson=')).length===1&&args.filter(a=>['--preflight','--emit-certificate'].includes(a)).length<=1,'one exact lesson and optional preflight/stdout emission only');return {lessonNo:Number(args.find(a=>a.startsWith('--lesson=')).slice(9)),emit:args.includes('--emit-certificate')};}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)try{const a=parseCompleteAsrArguments(process.argv.slice(2)),c=await createCompleteDiagramsAsrInheritance(a.lessonNo);console.log(JSON.stringify(a.emit?c:{status:'validated-original-asr-inheritance-not-emitted',lessonNo:a.lessonNo,segments:c.segmentCount,noWrites:true,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false},null,2));}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

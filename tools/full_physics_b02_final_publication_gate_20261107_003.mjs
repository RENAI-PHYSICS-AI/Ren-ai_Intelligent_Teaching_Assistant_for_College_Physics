// PRIVATE CANDIDATE. Deploy only after separate code/data review.
// No CLI or import-time IO. Public writes require the unique canonical wrapper.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
const SELF=fileURLToPath(import.meta.url);
export const ROOT=path.resolve('tmp/physics_b02_finish_20261107_001/production');
export const PHYSICAL_ROOT=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_b02_finish_20261107_001/production');
export const OPS=path.dirname(ROOT),PI=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const WORK=path.join(ROOT,'dawub','lesson02');
export const CANONICAL=path.resolve('tools/publish_full_physics_course_video.mjs');
export const LIVE_MODULE=path.resolve('tools/full_physics_b02_final_publication_gate_20261107_003.mjs');
export const SEAL_FILE=path.join(OPS,'B02_STRICT_PUBLICATION_DATA_SEAL_003.json');
export const DATA_REVIEW_FILE=path.join(OPS,'B02_STRICT_PUBLICATION_DATA_INDEPENDENT_REVIEW_003.json');
const PLAN_SHA='3a6892eb13127a7171c0c19bd15962fa95ca7523e3d19a81af570305d3b801a7';
const V1={path:path.join(OPS,'b02_successor_gate_inert_001.mjs'),sha256:'dc7d38d4442ca08b299c6562a5b83f4b1d9156d04e3b740552dec9d8d0f605a3'};
const V3={path:path.join(OPS,'b02_upstream_visual_gate_inert_003.mjs'),sha256:'87456c080ef1d872ad1d5d2593285a25433b44756c90a8c85b180f56a90fe1eb'};
const SOURCE_RECEIPT_SHA='8715eff1e7eec937b0636eda86fa73d4004780ad2e939917f38ec133f641d8df';
const VIDEO_SHA='e599fa6b03f138cb3c02932c28a4331e590e846c484eb7ba1bb91abfa5fc009b';
const MANIFEST_SHA='74ca970c64b193fcd2bbbe4ec860282a86c2d5f526e613b77e9739a48e6689d0';
const THREE_SHA='947ad10d4a01732457ca9267290af39dbf7a1497f6af754a11e69e52e988497d';
const EIGHT_SHA='ef9684a9909b1aff3f6113b70b97a532a60f23a9791723d315ada1f2b1ea45f1';
const EIGHT_IDS=['p07-02','p16-01','p17-02','p19-04','p20-01','p20-02','p21-02','p28-02'];
export const REQUIRED_TOOL_NAMES=Object.freeze(['full_physics_production_plan.mjs','full_physics_publication_gate.mjs','physics_layout_asr_inheritance.mjs','physics_native_bigint_epoch_v1.mjs','full_physics_layout_publication_gate.mjs','prepare_physics_layout_revision.mjs','reuse_physics_layout_audio.mjs','align_physics_lesson_captions.mjs','publish_physics_full_lesson_video.mjs']);
const need=(v,m)=>{if(!v)throw Error('B02 strict publication: '+m);};
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/u.test(s),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ref=(p,h)=>({path:p,sha256:h});
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const inside=(r,p)=>{const d=path.relative(r,p);return d!==''&&d!=='..'&&!d.startsWith('..'+path.sep)&&!path.isAbsolute(d);};
async function hashFile(p){const{createReadStream}=await import('node:fs');const h=crypto.createHash('sha256');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');}
const tool=async n=>import(pathToFileURL(path.resolve('tools',n)).href);
async function maybe(p){let st;try{st=await fs.lstat(p,{bigint:true});}catch(e){if(e.code==='ENOENT')return null;throw e;}need(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1n,'existing receipt/gate leaf is not an independent regular file');const b=await fs.readFile(p);await readRef({path:p,sha256:sha(b),bytes:b.length},{anchor:ROOT});return b;}

export function parseB02PublicationArguments(args){
 need(Array.isArray(args)&&args.every(a=>typeof a==='string'),'argument strings required');
 need(args.length===3||args.length===4,'only root/course/lesson and one optional explicit mode');
 const roots=args.filter(a=>a.startsWith('--root=')),modes=args.filter(a=>a==='--dry-run'||a==='--publish');
 need(roots.length===1&&args.filter(a=>a==='--course=dawub').length===1&&args.filter(a=>a==='--lesson=2').length===1&&modes.length<=1,'exact one root/dawub/lesson2; no duplicate flags');
 need(args.every(a=>a===roots[0]||a==='--course=dawub'||a==='--lesson=2'||a==='--dry-run'||a==='--publish'),'foreign flag/course/lesson rejected');
 const given=roots[0].slice(7);need(given===given.trim()&&!/[\u0000-\u001f]/u.test(given)&&path.isAbsolute(given)&&[ROOT,PHYSICAL_ROOT].includes(path.resolve(given)),'only exact logical K or fixed physical K root');
 return{root:path.resolve(given),course:'dawub',lesson:2,publish:modes[0]==='--publish'};
}

async function assertRoot(given){
 const st=await fs.lstat(ROOT),real=await fs.realpath(ROOT);
 need(st.isDirectory()&&!st.isSymbolicLink()&&real===PHYSICAL_ROOT&&await fs.realpath(given)===real,'exact K logical/physical root identity drift');
 return path.join(real,'dawub','lesson02');
}
async function readRef(r,{anchor=OPS,json=false,maxBytes=4n*1024n*1024n,native=false}={}){
 need(r&&hash(r.sha256)&&typeof r.path==='string'&&path.isAbsolute(r.path),'unsealed evidence reference');
 const physicalAnchor=await fs.realpath(anchor),p=await fs.realpath(r.path),s=await fs.lstat(r.path,{bigint:true});
 need(inside(physicalAnchor,p)&&s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n,'evidence escaped exact anchor or independent regular-file identity');
 need(await hashFile(path.resolve('tools/physics_native_bigint_epoch_v1.mjs'))==='1e7b990658fb230697f5c7cbd33399f6901da825dfa5409821187c51102cf540','approved Native7 kernel drift');
 const{readNativeEpoch}=await tool('physics_native_bigint_epoch_v1.mjs');
 const q=await readNativeEpoch(fs,{rootPath:path.dirname(p),physicalRoot:path.dirname(p),filePath:p,expected:{sha256:r.sha256,bytes:String(r.bytes??s.size),native7:native?r.native7:null},maxBytes,collectBytes:json,maxCollectBytes:json?maxBytes:undefined});
 return{value:json?JSON.parse(q.content):null,file:p,sha256:q.sha256,bytes:Number(q.bytesRead),native7:q.native7};
}

async function loadDataSeal(){
 const bytes=await fs.readFile(SEAL_FILE),seal=JSON.parse(bytes),sealSha256=sha(bytes);
 await readRef({path:SEAL_FILE,sha256:sealSha256,bytes:bytes.length});
 need(seal.kind==='B02_exact_K_final_publication_binding_seal'&&seal.sealStatus==='sealed_for_exact_B02_only'&&seal.sealedBy==='/root'&&seal.productionPlanSha256===PLAN_SHA,'data seal missing/not reviewed; template never authorizes publication');
 need(seal.basePins?.productionPlan?.sha256===PLAN_SHA&&seal.basePins?.sourceCommit?.sha256===SOURCE_RECEIPT_SHA&&seal.visualPins?.newVideo?.sha256===VIDEO_SHA&&seal.sourceManifest?.sha256===MANIFEST_SHA,'exact final plan/source/video/manifest pins differ');
 need(hash(seal.basePins?.originalAsrReview?.sha256)&&at(seal.basePins.originalAsrReview.path,path.join(PI,'dawub','lesson02','asr_review_full.json')),'actual independently reviewed original Pi ASR review required');
 need(seal.confirmedThree?.sha256===THREE_SHA&&seal.confirmedEight?.sha256===EIGHT_SHA,'both exact human confirmation records required');
 need(seal.codePins?.length===REQUIRED_TOOL_NAMES.length&&same(seal.codePins.map(r=>path.basename(r.path)),REQUIRED_TOOL_NAMES),'exact shared tool set required');
 for(const r of seal.codePins){need(at(r.path,path.resolve('tools',path.basename(r.path))),'tool path escaped current tools');await readRef(r,{anchor:path.resolve('tools')});}
 need(at(seal.deployedModule?.path,LIVE_MODULE)&&hash(seal.deployedModule.sha256)&&await hashFile(SELF)===seal.deployedModule.sha256,'exact reviewed module bytes differ');
 need(at(seal.canonicalWrapper?.path,CANONICAL)&&hash(seal.canonicalWrapper.sha256)&&await hashFile(CANONICAL)===seal.canonicalWrapper.sha256,'only exact reviewed unique wrapper allowed');
 await readRef(seal.deployedModule,{anchor:path.resolve('tools')});await readRef(seal.canonicalWrapper,{anchor:path.resolve('tools')});
 await readRef(V1);await readRef(V3);
 const auditBytes=await fs.readFile(DATA_REVIEW_FILE),audit=JSON.parse(auditBytes);
 await readRef({path:DATA_REVIEW_FILE,sha256:sha(auditBytes),bytes:auditBytes.length});
 need(audit.passed===true&&audit.nonAuthor===true&&audit.dataSealSha256===sealSha256&&audit.moduleSha256===seal.deployedModule.sha256&&audit.wrapperSha256===seal.canonicalWrapper.sha256,'independent exact data/code deployment review required');
 return{seal,sealRef:ref(SEAL_FILE,sealSha256),auditRef:ref(DATA_REVIEW_FILE,sha(auditBytes))};
}

async function verifySource40(seal,ready){
 const m=(await readRef(seal.sourceManifest,{json:true})).value,rows=[...m.coreFiles,...m.assets],r=ready.sourceCommit.value;
 need(rows.length===40&&m.exactChangedFileCount===9&&m.sourceDirectory===ready.lesson.sourceDirectory,'exact final five+35 source inventory required');
 const retained=[...r.unchangedCoreFiles,...r.unchangedAssets],out=[];
 need(seal.source40CurrentMetadataSuccessor?.sha256==='f84ffadf3647cd32c96c8d5a8cde1266e1eae171e086e1c34c085f2dc615d3d2','exact separately approved current metadata successor required');
 const cert=(await readRef(seal.source40CurrentMetadataSuccessor,{json:true})).value,audit=(await readRef(seal.source40MetadataIndependentReview,{json:true})).value;
 need(audit.passed===true&&audit.nonAuthor===true&&audit.metadataSuccessorSha256===seal.source40CurrentMetadataSuccessor.sha256&&audit.originalSourceReceiptSha256===SOURCE_RECEIPT_SHA,'independent exact current metadata qualification required');
 need(cert.schemaVersion===1&&cert.kind==='B02_source40_current_native_metadata_successor'&&cert.courseId==='dawub'&&cert.lessonNo===2&&cert.sourceDirectory===ready.lesson.sourceDirectory&&cert.productionPlanSha256===PLAN_SHA&&cert.sourceManifest?.sha256===MANIFEST_SHA&&cert.originalSourceReceipt?.sha256===SOURCE_RECEIPT_SHA&&cert.rootDecision?.reviewer==='/root'&&cert.rootDecision.approveOnlyRetainedCtimeSuccessor===true,'metadata successor scope/authority differs');
 need(cert.changedSourceNineCount===9&&cert.retainedSourceCount===31&&cert.changedSourceNineAllOriginalNative7Unchanged===true&&cert.retainedOnlyCtimeMayDiffer===true&&cert.all40CurrentNativeEpochClosed===true&&cert.sourceBodiesUnchangedFromFinalManifest===true&&cert.oldReceiptsAndFailuresUnmodified===true&&cert.noHistoricalNativeContinuityClaimForChangedCtime===true&&cert.sourceWrites===0&&cert.toolsWrites===0&&cert.publicWrites===0&&same(cert.items?.map(x=>x.relativePath),rows.map(x=>x.relativePath)),'metadata successor cannot change source bytes, old evidence or scope');
 const keys=['dev','ino','nlink','size','mode','mtimeNs','ctimeNs'];
 for(const [i,row]of rows.entries()){
  const changed=r.files.find(f=>f.relativePath===row.relativePath),f=changed??retained.find(f=>f.relativePath===row.relativePath),item=cert.items[i];
  need(f&&f.path===row.canonicalTarget&&f.sha256===row.after.sha256&&f.bytes===row.after.bytes&&item.path===f.path&&item.bytes===f.bytes&&item.sha256===f.sha256&&item.changedBySource9===!!changed&&same(item.historicalNative7,f.native7),'source40/receipt/certificate mapping differs');
  need(item.currentNative7&&same(Object.keys(item.currentNative7).sort(),keys.slice().sort())&&keys.every(k=>typeof item.currentNative7[k]==='string'&&/^(0|[1-9][0-9]*)$/u.test(item.currentNative7[k]))&&item.currentNative7.nlink==='1'&&item.currentNative7.size===String(f.bytes),'exact current Native7 required');
  const differences=keys.filter(k=>item.historicalNative7[k]!==item.currentNative7[k]);
  need(same(differences,item.differentFields)&&(changed?differences.length===0:differences.every(k=>k==='ctimeNs')),'changed9 must retain original7; retained31 may differ only in explicitly recorded ctime');
  need(item.epochClosed===true&&item.expectedHashMatched===true&&item.nativeObservation?.epochClosed===true&&item.nativeObservation.expectedHashMatched===true&&item.nativeObservation.sha256===f.sha256&&same(item.nativeObservation.native7,item.currentNative7),'certificate current epoch not closed');
  await readRef({...f,native7:item.currentNative7},{anchor:ready.lesson.sourceDirectory,maxBytes:32n*1024n*1024n,native:true});out.push(ref(f.path,f.sha256));
 }
 ready.source40CurrentMetadataSuccessorRef=ref(seal.source40CurrentMetadataSuccessor.path,seal.source40CurrentMetadataSuccessor.sha256);ready.source40MetadataIndependentReviewRef=ref(seal.source40MetadataIndependentReview.path,seal.source40MetadataIndependentReview.sha256);
 return out;
}
async function verifyHumanEvidence(seal,ready){
 const three=await readRef(seal.confirmedThree,{anchor:PI,json:true}),eight=await readRef(seal.confirmedEight,{anchor:PI,json:true}),e=eight.value;
 need(e.kind==='B02_exact_eight_original_audio_focus_user_confirmation'&&e.courseId==='dawub'&&e.lessonNo===2&&e.exactAnswer==='8处均读对'&&e.allEightFocusConfirmedCorrect===true&&same(e.confirmedFocusItems?.map(x=>x.segmentId),EIGHT_IDS)&&e.pronunciationVerified===false&&e.captionSemanticAlignmentVerified===false&&e.all88SegmentsPerceptuallyListened===false,'exact8 reply/scope/limitations differ');
 need(e.priorThreeConfirmation?.sha256===THREE_SHA,'original3 confirmation not inherited');
 const{readPcmWav}=await tool('align_physics_lesson_captions.mjs');
 for(const q of e.confirmedFocusItems){need(q.userConfirmedCorrect===true&&q.sourceOriginal.sha256===ready.voice.voice.segments[q.segmentId].sha256,'confirmed focus belongs to another original WAV');await readRef(q.sourceOriginal,{anchor:PI,maxBytes:4n*1024n*1024n});await readRef(q.focusClip);const a=readPcmWav(await fs.readFile(q.sourceOriginal.path)),b=readPcmWav(await fs.readFile(q.focusClip.path));need(q.sampleRate===24000&&a.sampleRate===24000&&b.sampleRate===24000&&b.data.equals(a.data.subarray(q.sourceFirstFrame*2,q.sourceEndFrameExclusive*2))&&sha(b.data)===q.pcmSha256,'typed human confirmation not bound to exact original PCM range');}
 const{explicitReviewReferences}=await tool('physics_layout_asr_inheritance.mjs'),refs=explicitReviewReferences(ready.independent.review);
 for(const h of[seal.confirmedThree,seal.confirmedEight])need(refs.some(r=>r.sha256===h.sha256),'formal original ASR review omitted a real human confirmation');
 return{confirmedThree:ref(three.file,three.sha256),confirmedEight:ref(eight.file,eight.sha256),fullPerceptualListening:false};
}

export function preparationFingerprint(ready){
 return{source40MetadataSuccessor:ready.source40CurrentMetadataSuccessorRef,source40MetadataReview:ready.source40MetadataIndependentReviewRef,plan:ready.context.planSha256,script:ready.prepared.specSha256,sourceNarration:ready.prepared.sourceReviewSha256,narrationReview:ready.narrationReviewSha256,voice:ready.voiceStateSha256,source40:ready.currentSource40,voiceWavs:Object.entries(ready.voice.voice.segments).map(([id,v])=>[id,v.sha256]),sourceCommit:ready.sourceCommit.sha256,audioImport:ready.audioImport.sha256,asrReport:ready.asr.reportSha256,asrCandidates:ready.asr.candidatesSha256,asrReview:ready.independent.sha256,small21:ready.small21,upstream:ready.upstreamVisualClosure.resolution,strict:{script:ready.strict.scriptSha256,report:ready.strict.automatedReportSha256,visual:ready.strict.visualReviewSha256,video:ready.strict.videoSha256,baseline:ready.strict.sourceBaselineSha256,sourceHashes:ready.strict.sourceHashes,files:ready.strict.files},seal:ready.sealRef,audit:ready.dataAuditRef,human:ready.humanEvidence,codePins:ready.bindings.codePins,wrapper:ready.bindings.canonicalWrapper,module:ready.bindings.deployedModule};
}
export async function prepareB02Publication(givenRoot=ROOT){
 const physicalWork=await assertRoot(givenRoot),loaded=await loadDataSeal(),{seal}=loaded;
 const v3=await import(pathToFileURL(V3.path).href),ready=await v3.inspectB02PublicationPreparationV2({basePins:seal.basePins,visualPins:seal.visualPins});
 ready.physicalWork=physicalWork;ready.bindings=seal;ready.sealRef=loaded.sealRef;ready.dataAuditRef=loaded.auditRef;
 ready.currentSource40=await verifySource40(seal,ready);ready.humanEvidence=await verifyHumanEvidence(seal,ready);
 const shared=await tool('full_physics_production_plan.mjs'),pub=await tool('full_physics_publication_gate.mjs');
 ready.voiceStateSha256=await hashFile(path.join(WORK,'voice_state.json'));ready.narrationReviewSha256=await hashFile(path.join(WORK,'narration_review.json'));
 // The immutable report uses the exact physical K path. Do not rewrite it.
 ready.strict=pub.validateStrictIdentity(await pub.runStrictPublisher(physicalWork,{dryRun:true}),ready.lesson,ready.prepared.spec,{dryRun:true});
 need(ready.strict.scriptSha256===ready.prepared.specSha256&&ready.strict.videoSha256===VIDEO_SHA,'strict reconstructed media differs from reviewed final lesson');
 await shared.assertPlanUnchanged(ready.context);
 const closed=await loadDataSeal();need(same(closed.sealRef,loaded.sealRef)&&same(closed.auditRef,loaded.auditRef),'sealed binding/data review/code changed during preparation');
 for(const r of[seal.basePins.originalAsrReview,seal.basePins.sourceCommit,seal.basePins.audioImport,seal.visualPins.finalWholeVisualReview,seal.visualPins.resolution,seal.sourceManifest,seal.confirmedThree,seal.confirmedEight])need(await hashFile(r.path)===r.sha256,'review/source/human binding drift at preparation close');
 return ready;
}

function quality(ready,receipt,receiptSha256,pub){
 return{...pub.makeQualityGate(ready.context,ready.lesson,ready,receipt,receiptSha256),kind:'B02_only_final_composite_original_Pi_ASR_and_upstream_visual_closure',source40CurrentMetadataSuccessor:ready.source40CurrentMetadataSuccessorRef,source40MetadataIndependentReview:ready.source40MetadataIndependentReviewRef,currentSourceMetadataPointNotHistoricalContinuity:true,sourceCommitReceipt:ref(ready.sourceCommit.file,ready.sourceCommit.sha256),audioImport:ref(ready.audioImport.file,ready.audioImport.sha256),originalAsrPlanSha256:ready.oldContext.planSha256,originalSmall21Evidence:ready.small21.originalSmallAggregate,humanFocusEvidence:ready.humanEvidence,exactNewVisualResolution:ready.upstreamVisualClosure.resolution,originalLHoldAndSeedPreserved:true,noNewAsrInference:true,noNewTtsInference:true,dataSeal:ready.sealRef,independentDataReview:ready.dataAuditRef,canonicalWrapper:ready.bindings.canonicalWrapper,deployedModule:ready.bindings.deployedModule};
}
async function existing(ready,pub){
 const rp=path.join(WORK,'full_publication_receipt.json'),qp=path.join(WORK,'publication_quality_gate.json'),raw=await maybe(rp),qraw=await maybe(qp);let receipt=null;
 if(raw){receipt=pub.validateStrictIdentity(JSON.parse(raw),ready.lesson,ready.prepared.spec,{dryRun:false});pub.compareReceiptToStrict(receipt,ready.strict);}
 if(qraw){need(raw,'quality exists without actual receipt');pub.validateQualityGate(JSON.parse(qraw),quality(ready,receipt,sha(raw),pub));}
 return{raw,qraw,receipt,receiptPath:rp,qualityPath:qp};
}
async function saveQualityNoReplace(file,value){
 const b=Buffer.from(JSON.stringify(value,null,2)+'\n'),h=await fs.open(file,'wx');let error=null;
 try{await h.writeFile(b);await h.sync();}catch(e){error=e;}finally{try{await h.close();}catch(e){if(error)throw new AggregateError([error,e],'quality write and close failed');throw e;}}
 if(error)throw error;need(await hashFile(file)===sha(b),'new actual quality bytes changed');return sha(b);
}
async function claimLock(ready){
 const file=path.join(WORK,'publication.lock.json'),token=crypto.randomUUID(),body=Buffer.from(JSON.stringify({kind:'B02_exact_canonical_publication_owner',pid:process.pid,token,productionPlanSha256:PLAN_SHA,courseId:'dawub',lessonNo:2,dataSeal:ready.sealRef,argv:process.argv,startedAt:new Date().toISOString()},null,2)+'\n');
 let opened=false;
 try{const h=await fs.open(file,'wx');opened=true;try{await h.writeFile(body);await h.sync();}finally{await h.close();}
  const s=await fs.lstat(file,{bigint:true});need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n&&await hashFile(file)===sha(body),'new publication lock ownership differs');
  return{file,token,body,dev:s.dev,ino:s.ino};
 }catch(error){error.b02LockEvidence={path:file,openReturned:opened,preserved:true};throw error;}
}
async function releaseOwnedLock(lock){const s=await fs.lstat(lock.file,{bigint:true});need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n&&s.dev===lock.dev&&s.ino===lock.ino&&(await fs.readFile(lock.file)).equals(lock.body),'lock custody changed; preserve it');await fs.unlink(lock.file);}

export async function main(args=process.argv.slice(2)){
 const opts=parseB02PublicationArguments(args);await assertRoot(opts.root);
 need(at(path.resolve(process.argv[1]??''),CANONICAL)&&await fs.realpath(process.argv[1])===await fs.realpath(CANONICAL)&&await fs.realpath(SELF)===await fs.realpath(LIVE_MODULE),'only deployed module through unique named canonical wrapper may act');
 const pub=await tool('full_physics_publication_gate.mjs');let ready=await prepareB02Publication(opts.root),prior=await existing(ready,pub);
 if(!opts.publish)return{status:'validated-not-published',dryRun:true,courseId:'dawub',lessonNo:2,productionPlanSha256:PLAN_SHA,scopePages:ready.lesson.scopePages,asrReviewedSegments:88,candidatesIndependentlyReviewed:7,originalSmallReviewedSegments:21,wouldCreatePublicFiles:ready.strict.wouldCreate,actualReceiptPresent:!!prior.raw,qualityGatePresent:!!prior.qraw,privateWrites:0,publicationPerformed:false};
 if(prior.raw&&prior.qraw)return{status:'published_and_quality_verified',existingReceiptBytesPreserved:true,publicationPerformed:false,receipt:prior.receiptPath,receiptSha256:sha(prior.raw),qualityGate:prior.qualityPath,qualityGateSha256:sha(prior.qraw),publicFiles:prior.receipt.files};
 // Unknown or partial original-inner results require explicit event recovery.
 if(!prior.raw)need(ready.strict.wouldCreate?.length===5,'matching public outputs without actual receipt require recovery; do not blindly repeat the original publisher');
 let lock=null,phase='before_lock',innerActualStarted=false;
 try{
  lock=await claimLock(ready);phase='owned_preparation';const before=preparationFingerprint(ready),owned=await prepareB02Publication(opts.root);need(same(before,preparationFingerprint(owned)),'source/audio/ASR/visual/code changed before publication');ready=owned;prior=await existing(ready,pub);
  if(!prior.raw){need(ready.strict.wouldCreate?.length===5,'public five changed under ownership; recover original event');phase='strict_inner_actual';innerActualStarted=true;const actual=pub.validateStrictIdentity(await pub.runStrictPublisher(ready.physicalWork,{dryRun:false}),ready.lesson,ready.prepared.spec,{dryRun:false});const raw=await fs.readFile(prior.receiptPath),receipt=pub.validateStrictIdentity(JSON.parse(raw),ready.lesson,ready.prepared.spec,{dryRun:false});need(same(actual,receipt),'actual inner returned output differs from saved actual receipt');prior={...prior,raw,receipt};}
  phase='actual_after_checks';const after=await prepareB02Publication(opts.root);need(same(preparationFingerprint(ready),preparationFingerprint(after)),'source/audio/ASR/visual/code changed during actual publication');pub.compareReceiptToStrict(prior.receipt,after.strict);const rh=sha(prior.raw);need(await hashFile(prior.receiptPath)===rh,'actual receipt drift');
  const expected=quality(after,prior.receipt,rh,pub),old=await maybe(prior.qualityPath);let qh;
  if(old){pub.validateQualityGate(JSON.parse(old),expected);qh=sha(old);}else{phase='quality_wx';qh=await saveQualityNoReplace(prior.qualityPath,expected);}
  need(await hashFile(prior.receiptPath)===rh&&await hashFile(prior.qualityPath)===qh,'actual receipt/gate drift at closure');pub.validateQualityGate(JSON.parse(await fs.readFile(prior.qualityPath)),expected);
  phase='release_owned_lock';await releaseOwnedLock(lock);lock=null;
  return{status:'published_and_quality_verified',productionPlanSha256:PLAN_SHA,courseId:'dawub',lessonNo:2,receipt:prior.receiptPath,receiptSha256:rh,qualityGate:prior.qualityPath,qualityGateSha256:qh,publicFiles:prior.receipt.files,originalLHoldAndSeedPreserved:true,noNewTtsOrAsrInference:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false};
 }catch(error){error.b02PublicationEvidence={phase,innerActualStarted,publicationLockPreserved:!!lock||error.b02LockEvidence?.preserved===true,lockPath:lock?.file??error.b02LockEvidence?.path??null,lockOpenReturned:error.b02LockEvidence?.openReturned??null,automaticRetry:false,rollbackAttempted:false};throw error;}
}
export async function serializeB02PublicationError(error){const{errorEvidence}=await tool('physics_native_bigint_epoch_v1.mjs');return errorEvidence(error);}

// Fixed A18 one-unit ASR evidence bridge v2; additive successor, read-only and never a new review.
// No CLI, writes, subprocesses, inference, network client or listening occurs.
// A returned certificate is NOT a publication/visual/pronunciation approval.
import fs from 'node:fs/promises';
import path from 'node:path';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,CORE_NAMES,sha,same,hashFile,inside,loadProductionPlan,assertPlanUnchanged,validateNarrationBundle,verifyAsrReport} from './full_physics_production_plan.mjs';
import {verifyIndependentAsrReview} from './full_physics_publication_gate.mjs';
import {readPcmWav} from './align_physics_lesson_captions.mjs';
import {validateInheritanceContextPair,validateExactInheritedScript,validateInheritedVoiceState,inspectInheritedPcm,validateOptionalOriginalReviewBindings,validateInheritanceCertificateShape,verifyOriginalAsrEvidence} from './physics_layout_asr_inheritance.mjs';

export const ASR_INHERITANCE_NAME='inherited_asr_certificate.json';
export const OLD_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const NEW_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const OLD_PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const check=(c,m)=>{if(!c)throw Error('Fixed A18 ASR inheritance rejected: '+m);};
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const text=s=>typeof s==='string'&&s.trim().length>0;
const absolute=s=>typeof s==='string'&&s===s.trim()&&!/[\u0000-\u001f]/u.test(s)&&path.isAbsolute(s);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const canonical=o=>sha(Buffer.from(JSON.stringify(o)));
const clone=o=>structuredClone(o);
const sorted=a=>a.slice().sort();
const noErrors=(o,label)=>{for(const k of ['errors','unresolvedErrors'])if(Object.hasOwn(o,k))check(Array.isArray(o[k])&&o[k].length===0,label+'.'+k+' is not empty');};

// Reuse the already frozen generic pure guards; fixed A18 authority is additive.

export const A18_PINS=Object.freeze({
 bridge:'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
 oldPlan:OLD_PLAN_SHA,newPlan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',
 oldPdf:'f6ff8afa1d70ac929b350d3b8fec9f9dcf08c0a9c928e0975e57239054e2061d',
 futurePdf:'73f5f3573166822f0b649c79a95931185a5a5a6681c714648d29139b8161fed0',
 script:'bb13a9f93c5400eb2e954e71af5775381c23ec1b1fff983c30f43f1b099bdafd',
 voice:'cea386cd59a1c61bc8fc94ef78ae69c6ed7230ee6008dd04386671723a3f9c04',
 narrationReview:'c04f43b23de7d3df7e48020a5e848ecad88552262b733f7a0bd54174a5b366e4',
 sourceReview:'79062e3cc99634b3145db2e31e945c1ca276302140672bb671c8f11f71e51650',
 full:'4244f45a2641fe2f77c9f29f18d797d4de71226884f8215a4ee36e61a7f4fa74',
 base:'b2ec63fec90ff334913c7d5006d8471310f416dc6f6a148d63e5267658573464',
 candidates:'cdb1a86b0ee4bffc379f989391ac7b866ab3fb51845d739157417b87ce7e455f',
 hold:'224aace41a00a8f799fe814ba9eb4852004179a7f59842ed6cc3658681ca67b6',
 human:'80cde34db9fa0b0d3955dcad2fc6ed43b13a460ccc32d56fba3fe649ddf56e8e',
 request:'5538287dd26329d9e8326a732580ecba832a7bcf2adbed022c360a6a686e36c7',
 presentation:'35604f54181878b8a43900b87d7c0d786ccfc028657b674b52c2e4254d9edc8d',
 sourceWav:'44e6bf6a061f46646807dea0eec82df69231c30d7d8f3eadac3aec522951dfcf',
 clip:'12c238069cc75f587cf09a6d9a3bdebd55b0437951b156492a9979ee3e9c4085',
 pcm:'526379c11fc27474672eda09fe290f3f5c3ef40a3e1370f09bcf64d7d9d9e1a1',
 segmentBase:'3524688f74ddb461924e022d44a960bf4eee277ba2c6bb7fd84210bfc0ce46e7',
 segmentSmall:'fb1e5ded2273352322def661a7a912469a6637081c4c50cca5f66d0a5cb99bbf'
});
export const A18_PHYSICAL_OLD_ROOT=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const A18_SEGMENT_IDS=Object.freeze(["p01-01","p02-01","p02-02","p02-03","p03-01","p03-02","p03-03","p04-01","p04-02","p04-03","p05-01","p05-02","p05-03","p06-01","p06-02","p06-03","p07-01","p07-02","p07-03","p08-01","p08-02","p08-03","p09-01","p09-02","p09-03","p10-01","p10-02","p10-03","p11-01","p11-02","p11-03","p12-01","p12-02","p12-03","p12-04","p13-01","p13-02","p13-03","p14-01","p14-02","p14-03","p15-01","p15-02","p16-01","p16-02","p16-03","p17-01","p17-02","p17-03","p18-01","p18-02","p18-03","p19-01","p19-02","p19-03","p20-01","p20-02","p20-03","p21-01","p21-02","p22-01","p22-02","p22-03","p23-01","p23-02","p23-03","p24-01","p24-02","p25-01","p25-02","p25-03","p26-01","p26-02","p26-03","p27-01","p27-02","p27-03","p28-01","p28-02","p28-03","p29-01","p29-02","p30-01","p30-02","p30-03"]);
export const A18_CANDIDATE_IDS=Object.freeze(['p10-03','p12-02','p28-01']);
export const A18_QUESTION_ID='["request_user_input_async","call_2fc4b831d0a54279812b7905d98400fa",0]';
export const A18_QUESTION='请核对大学物理A第18课上方约4秒录音：末句实际读的是“零点零一米”，还是“零点零一厘米”？';
const work=path.join(OLD_ROOT,'dawua','lesson18');
export const A18_PATHS=Object.freeze({
 hold:path.join(work,'asr_review_hold.json'),full:path.join(work,'asr_review_full.json'),
 human:path.join(OLD_ROOT,'manual_listening_requests','USER_CONFIRMATION_A18_20261025_001.json'),
 request:path.join(OLD_ROOT,'manual_listening_requests','A18_length_unit_20261025','listening_request.json'),
 presentation:path.join(OLD_ROOT,'manual_listening_requests','A18_length_unit_20261025','USER_QUESTION_PRESENTED_20261025_001.json'),
 source:path.join(work,'audio','p21-01.wav'),
 clip:path.join(OLD_ROOT,'manual_listening_requests','A18_length_unit_20261025','A18_p21-01_13p80-17p52_original_pcm.wav'),
 base:path.join(work,'local_asr','p21-01.json'),
 small:path.join(OLD_ROOT,'asr_independent','dawua','lesson18','p21-01.json')
});
const physical=file=>path.join(A18_PHYSICAL_OLD_ROOT,path.relative(OLD_ROOT,file));
export function validateA18FixedScope(input){
 validateInheritanceContextPair(input);
 const {oldContext,newContext,oldLesson,newLesson}=input;
 check(oldContext.planSha256===A18_PINS.oldPlan&&newContext.planSha256===A18_PINS.newPlan,'A18 fixed original/layout plan differs');
 check(at(oldContext.rootReal,A18_PHYSICAL_OLD_ROOT),'A18 approved original physical root differs');
 check(oldLesson.courseId==='dawua'&&oldLesson.lessonNo===18&&newLesson.courseId==='dawua'&&newLesson.lessonNo===18&&same(oldLesson.scopePages,Array.from({length:30},(_,i)=>i+1)),'only fixed A18/30 pages');
 check(oldLesson.sourceHashes['lesson.pdf'].sha256===A18_PINS.oldPdf&&newLesson.sourceHashes['lesson.pdf'].sha256===A18_PINS.futurePdf,'A18 frozen original/future PDF metadata differs');
 return true;
}
export function validateA18Spec(spec){
 check(spec.courseId==='dawua'&&spec.lessonNo===18&&spec.course==='大学物理A'&&spec.fullLesson===true&&same(spec.scopePages,Array.from({length:30},(_,i)=>i+1))&&same(spec.segments?.map(s=>s.id),A18_SEGMENT_IDS),'A18 fixed85 IDs/order/pages differ');
 check(spec.segments.find(s=>s.id==='p21-01')?.page===21&&spec.segments.find(s=>s.id==='p21-01')?.spokenText.endsWith('小写阿尔换成零点零一米。'),'A18 exact unit ending differs');return true;
}
export function validateA18FixedRawBytes(label,buffer){
 check(Object.hasOwn(A18_PINS,label)&&Buffer.isBuffer(buffer)&&sha(buffer)===A18_PINS[label],'A18 fixed raw '+label+' differs');return buffer;
}
export function validateA18KnownPcmPath(file,kind){
 check(['source','clip'].includes(kind)&&absolute(file)&&(at(file,A18_PATHS[kind])||at(file,physical(A18_PATHS[kind]))),'A18 only two fixed logical/physical PCM pairs');return A18_PATHS[kind];
}

// Deliberately follow explicit review evidence slots, not arbitrary historical
// audit metadata (e.g. an old public PDF hash or model-cache diagnostic path).
export function explicitReviewReferences(review){
 const refs=[];
 const visit=(value,selected=false)=>{
  if(Array.isArray(value)){for(const v of value)visit(v,selected);return;}
  if(!value||typeof value!=='object')return;
  if(selected&&Object.hasOwn(value,'path')){check(absolute(value.path)&&hash(value.sha256),'malformed explicit evidence path/hash');refs.push({path:value.path,sha256:value.sha256});}
  for(const [key,v]of Object.entries(value))if(v&&typeof v==='object')visit(v,selected||['coverageEvidence','evidence','directListeningConfirmation','listeningClipManifest'].includes(key));
 };
 visit(review);return refs;
}


/** Pure semantic/PCM join. Production must first read every named raw ref at A18_PINS. */
export function validateA18OneUnitMetadata({hold,review,confirmation,request,presentation,spec,wavMappings}){
 validateA18Spec(spec);
 check(hold?.schemaVersion===1&&hold.kind==='full_asr_text_review_pending_one_direct_unit_confirmation'&&hold.productionId===PRODUCTION_ID&&hold.productionPlanSha256===OLD_PLAN_SHA&&hold.courseId==='dawua'&&hold.lessonNo===18&&hold.rawSpecSha256===A18_PINS.script&&hold.passed===false&&hold.confirmedTtsDefect===false,'A18 original single-item hold identity differs');
 check(Array.isArray(hold.unresolvedErrors)&&hold.unresolvedErrors.length===1,'A18 hold must retain exactly one unresolved item');
 check(review?.passed===true&&review.specSha256===A18_PINS.script&&review.voiceStateSha256===A18_PINS.voice&&review.priorHoldPreservedSha256===A18_PINS.hold&&same(review.segmentIds,A18_SEGMENT_IDS)&&same(review.candidateSegmentIds,A18_CANDIDATE_IDS),'A18 original passed85 review binding differs');
 noErrors(review,'A18 original review');
 check(review.pronunciationVerified===false&&review.captionSemanticAlignmentVerified===false&&review.wholeLessonListeningClaimed===false&&review.newInferencePerformed===false&&review.newListeningPerformed===false&&review.visualHoldResolutionGranted===false&&review.publicationAuthorized===false,'A18 review scope overclaims');
 const c=confirmation,r=review.resolvedPriorUncertainties?.[0],u=hold.unresolvedErrors[0];
 check(c?.schemaVersion===1&&c.kind==='user_supplied_narrow_listening_confirmation_not_full_asr_pass'&&c.productionPlanSha256===OLD_PLAN_SHA&&c.courseId==='dawua'&&c.lessonNo===18&&c.segmentId==='p21-01','A18 actual one-item human schema differs');
 check(c.questionItemId===A18_QUESTION_ID&&c.question===A18_QUESTION&&c.verbatimUserAnswer==='零点零一米'&&c.confirmedRequestedPhrase==='零点零一米'&&c.rawScriptSha256===A18_PINS.script&&c.voiceStateSha256===A18_PINS.voice&&c.originalHoldSha256===A18_PINS.hold&&c.requestSha256===A18_PINS.request&&c.actualPresentationAddendumSha256===A18_PINS.presentation,'A18 exact human answer/raw authorities differ');
 check(c.originalWavSha256===A18_PINS.sourceWav&&c.clipSha256===A18_PINS.clip&&c.baseEvidenceSha256===A18_PINS.segmentBase&&c.smallEvidenceSha256===A18_PINS.segmentSmall,'A18 human WAV/result SHA differs');
 check(c.wholeLessonListeningClaimed===false&&c.allSegmentPronunciationVerified===false&&c.originalHoldOrRequestModified===false&&c.asrFullReviewCreated===false&&c.visualHoldsResolved===false&&c.publicationApproved===false&&c.newTtsRequestsAuthorized===0&&!Object.hasOwn(c,'passed'),'A18 human confirmation overclaims');
 check(Array.isArray(review.resolvedPriorUncertainties)&&review.resolvedPriorUncertainties.length===1&&u.segmentId==='p21-01'&&u.page===21&&u.expectedPhrase==='小写阿尔换成零点零一米'&&u.originalWavSha256===A18_PINS.sourceWav&&u.baseEvidenceSha256===A18_PINS.segmentBase&&u.smallEvidenceSha256===A18_PINS.segmentSmall,'A18 exact old uncertainty differs');
 check(r&&r.segmentId==='p21-01'&&r.page===21&&r.expectedPhrase===u.expectedPhrase&&r.confirmedPhrase==='零点零一米'&&r.sourceAudioSha256===A18_PINS.sourceWav&&r.clipSha256===A18_PINS.clip&&text(r.resolution),'A18 one explicit resolution differs');
 const d=review.directListeningConfirmation;
 check(d&&at(d.path,A18_PATHS.human)&&d.sha256===A18_PINS.human&&d.questionItemId===A18_QUESTION_ID&&d.userAnswerVerbatim===c.verbatimUserAnswer,'A18 review-human reference differs');
 check(request?.schemaVersion===1&&request.kind==='prepared_one_fixed_original_pcm_unit_clip_not_confirmation'&&request.productionPlanSha256===OLD_PLAN_SHA&&request.courseId==='dawua'&&request.lessonNo===18&&request.segmentId==='p21-01'&&request.expectedEnding===u.expectedPhrase&&request.baseEvidenceSha256===A18_PINS.segmentBase&&request.smallEvidenceSha256===A18_PINS.segmentSmall,'A18 actual single request differs');
 check(request.questionPresented===false&&request.humanConfirmed===false&&request.wholeLessonListeningClaimed===false&&request.productionPassCreated===false&&request.ttsCalls===0,'A18 prepared historical flags must not be rewritten');
 check(presentation?.schemaVersion===1&&presentation.kind==='actual_narrow_audio_presentation_and_question_not_confirmation'&&presentation.courseId==='dawua'&&presentation.lessonNo===18&&presentation.segmentId==='p21-01'&&presentation.requestSha256===A18_PINS.request&&presentation.asrHoldSha256===A18_PINS.hold&&presentation.question===c.question&&presentation.absolutePathMarkdownAudioActuallyEmitted===true&&presentation.asyncQuestionToolAccepted===true&&presentation.displayedCopy?.sha256===A18_PINS.clip&&presentation.wholeLessonListeningClaimed===false&&presentation.humanAnswerReceived===false,'A18 actual presentation binding differs');
 const a=request.sourceAudio,m=request.clip,wav=wavMappings.find(w=>w.id==='p21-01');
 validateA18KnownPcmPath(a?.path,'source');validateA18KnownPcmPath(m?.path,'clip');
 check(a.sha256===A18_PINS.sourceWav&&a.durationSeconds===17.52&&m.sha256===A18_PINS.clip&&m.fixedStartSeconds===13.8&&m.fixedEndSeconds===17.52&&m.startSampleInclusive===331200&&m.endSampleExclusive===420480&&m.frames===89280&&m.sampleRate===24000&&m.channels===1&&m.bits===16&&m.durationSeconds===3.72&&m.bytes===178638&&m.sourceWindowAndDecodedClipPcmSha256===A18_PINS.pcm&&m.decodedPcmExactlyEqualToOriginalContiguousWindow===true&&m.windowsAttempted===1&&m.resamplingFilteringGainOrSpeedChangeApplied===false&&m.asrRunOnClip===false,'A18 fixed PCM window differs');
 check(wav&&wav.page===21&&at(wav.oldPath,A18_PATHS.source)&&wav.sha256===A18_PINS.sourceWav&&wav.sampleFrames===420480,'A18 same-ID imported WAV mapping differs');
 return {kind:'preexisting_A18_one_exact_unit_confirmation_only',priorHoldSha256:A18_PINS.hold,confirmationSha256:A18_PINS.human,requestSha256:A18_PINS.request,presentationSha256:A18_PINS.presentation,segmentIds:['p21-01'],confirmedPhrase:'零点零一米',wholeLessonListeningClaimed:false,pendingAutomaticallyResolved:false};
}

export function validateA18OneUnitResolution(input){
 const metadata=validateA18OneUnitMetadata(input),{sourceBytes,clipBytes}=input;
 check(Buffer.isBuffer(sourceBytes)&&Buffer.isBuffer(clipBytes)&&sha(sourceBytes)===A18_PINS.sourceWav&&sha(clipBytes)===A18_PINS.clip,'A18 source/clip raw bytes differ');
 const source=readPcmWav(sourceBytes),clip=readPcmWav(clipBytes);
 check(source.format===1&&source.channels===1&&source.sampleRate===24000&&source.bits===16&&source.samples===420480&&clip.format===1&&clip.channels===1&&clip.sampleRate===24000&&clip.bits===16&&clip.samples===89280&&clip.data.equals(source.data.subarray(331200*2,420480*2))&&sha(clip.data)===A18_PINS.pcm,'A18 exact original contiguous PCM proof differs');

 return metadata;
}

async function reloaded(input){
 const {oldContext,newContext,oldLesson,newLesson}=input;
 validateA18FixedScope(input);
 const actualOld=await loadProductionPlan(OLD_ROOT),actualNew=await loadProductionPlan(NEW_ROOT);
 for(const [given,actual]of [[oldContext,actualOld],[newContext,actualNew]])for(const key of ['root','rootReal','planFile','planSha256','plan','profile','inventory'])check(same(given[key],actual[key]),'caller context is not current loaded plan: '+key);
 validateA18FixedScope({oldContext:actualOld,newContext:actualNew,oldLesson,newLesson});
 return {oldContext:actualOld,newContext:actualNew,oldLesson,newLesson};
}


const native=(st,directory=false)=>({dev:String(st.dev),ino:String(st.ino),nlink:String(st.nlink),mode:String(st.mode),bytes:directory?null:Number(st.size)});
const regular=(st,directory=false)=>!st.isSymbolicLink()&&(directory?st.isDirectory():st.isFile())&&String(st.nlink)==='1'&&BigInt(st.ino)>0n;
// Testable I/O kernel only. Neither public production creator/verifier accepts an I/O override.

// Successor v2 closes the two independently reproduced namespace holes.
// Exact current names only: no arbitrary directory exclusions or caller overrides.
// Ordinary WORK media are metadata-screened, not reread as ASR or perceptually reviewed.
export const A18_WORK_NAMESPACE=Object.freeze({
 "":Object.freeze(["after_a06_cap_asr.log","after_a06_cap_audio.log","after_a06_cap_video.log","asr_review_full.json","asr_review_hold.json","audio","audio_reuse_receipt.json","captions.json","decoded_review_full","encode_full","full_video_report.json","input_preparation.json","lesson-full.mp4","local_asr","media_manifest.json","narration.wav","narration_review.json","script.json","slides","source_hashes.json","timeline.json","voice_state.json","字幕.srt"]),
 "audio":Object.freeze(["p01-01.sse","p01-01.wav","p02-01.sse","p02-01.wav","p02-02.sse","p02-02.wav","p02-03.sse","p02-03.wav","p03-01.sse","p03-01.wav","p03-02.sse","p03-02.wav","p03-03.sse","p03-03.wav","p04-01.sse","p04-01.wav","p04-02.sse","p04-02.wav","p04-03.sse","p04-03.wav","p05-01.sse","p05-01.wav","p05-02.sse","p05-02.wav","p05-03.sse","p05-03.wav","p06-01.sse","p06-01.wav","p06-02.sse","p06-02.wav","p06-03.sse","p06-03.wav","p07-01.sse","p07-01.wav","p07-02.sse","p07-02.wav","p07-03.sse","p07-03.wav","p08-01.sse","p08-01.wav","p08-02.sse","p08-02.wav","p08-03.sse","p08-03.wav","p09-01.sse","p09-01.wav","p09-02.sse","p09-02.wav","p09-03.sse","p09-03.wav","p10-01.sse","p10-01.wav","p10-02.sse","p10-02.wav","p10-03.sse","p10-03.wav","p11-01.sse","p11-01.wav","p11-02.sse","p11-02.wav","p11-03.sse","p11-03.wav","p12-01.sse","p12-01.wav","p12-02.sse","p12-02.wav","p12-03.sse","p12-03.wav","p12-04.sse","p12-04.wav","p13-01.sse","p13-01.wav","p13-02.sse","p13-02.wav","p13-03.sse","p13-03.wav","p14-01.sse","p14-01.wav","p14-02.sse","p14-02.wav","p14-03.sse","p14-03.wav","p15-01.sse","p15-01.wav","p15-02.sse","p15-02.wav","p16-01.sse","p16-01.wav","p16-02.sse","p16-02.wav","p16-03.sse","p16-03.wav","p17-01.sse","p17-01.wav","p17-02.sse","p17-02.wav","p17-03.sse","p17-03.wav","p18-01.sse","p18-01.wav","p18-02.sse","p18-02.wav","p18-03.sse","p18-03.wav","p19-01.sse","p19-01.wav","p19-02.sse","p19-02.wav","p19-03.sse","p19-03.wav","p20-01.sse","p20-01.wav","p20-02.sse","p20-02.wav","p20-03.sse","p20-03.wav","p21-01.sse","p21-01.wav","p21-02.sse","p21-02.wav","p22-01.sse","p22-01.wav","p22-02.sse","p22-02.wav","p22-03.sse","p22-03.wav","p23-01.sse","p23-01.wav","p23-02.sse","p23-02.wav","p23-03.sse","p23-03.wav","p24-01.sse","p24-01.wav","p24-02.sse","p24-02.wav","p25-01.sse","p25-01.wav","p25-02.sse","p25-02.wav","p25-03.sse","p25-03.wav","p26-01.sse","p26-01.wav","p26-02.sse","p26-02.wav","p26-03.sse","p26-03.wav","p27-01.sse","p27-01.wav","p27-02.sse","p27-02.wav","p27-03.sse","p27-03.wav","p28-01.sse","p28-01.wav","p28-02.sse","p28-02.wav","p28-03.sse","p28-03.wav","p29-01.sse","p29-01.wav","p29-02.sse","p29-02.wav","p30-01.sse","p30-01.wav","p30-02.sse","p30-02.wav","p30-03.sse","p30-03.wav"]),
 "decoded_review_full":Object.freeze(["page-001-1.png","page-001-2.png","page-002-1.png","page-002-2.png","page-003-1.png","page-003-2.png","page-004-1.png","page-004-2.png","page-005-1.png","page-005-2.png","page-006-1.png","page-006-2.png","page-007-1.png","page-007-2.png","page-008-1.png","page-008-2.png","page-009-1.png","page-009-2.png","page-010-1.png","page-010-2.png","page-011-1.png","page-011-2.png","page-012-1.png","page-012-2.png","page-013-1.png","page-013-2.png","page-014-1.png","page-014-2.png","page-015-1.png","page-015-2.png","page-016-1.png","page-016-2.png","page-017-1.png","page-017-2.png","page-018-1.png","page-018-2.png","page-019-1.png","page-019-2.png","page-020-1.png","page-020-2.png","page-021-1.png","page-021-2.png","page-022-1.png","page-022-2.png","page-023-1.png","page-023-2.png","page-024-1.png","page-024-2.png","page-025-1.png","page-025-2.png","page-026-1.png","page-026-2.png","page-027-1.png","page-027-2.png","page-028-1.png","page-028-2.png","page-029-1.png","page-029-2.png","page-030-1.png","page-030-2.png"]),
 "encode_full":Object.freeze(["page-001","page-002","page-003","page-004","page-005","page-006","page-007","page-008","page-009","page-010","page-011","page-012","page-013","page-014","page-015","page-016","page-017","page-018","page-019","page-020","page-021","page-022","page-023","page-024","page-025","page-026","page-027","page-028","page-029","page-030","pages.ffconcat","state.json"]),
 "encode_full/page-001":Object.freeze(["caption-0000.png","caption-0001.png","caption-0002.png","caption-0003.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-002":Object.freeze(["caption-0004.png","caption-0005.png","caption-0006.png","caption-0007.png","caption-0008.png","caption-0009.png","caption-0010.png","caption-0011.png","caption-0012.png","caption-0013.png","caption-0014.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-003":Object.freeze(["caption-0015.png","caption-0016.png","caption-0017.png","caption-0018.png","caption-0019.png","caption-0020.png","caption-0021.png","caption-0022.png","caption-0023.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-004":Object.freeze(["caption-0024.png","caption-0025.png","caption-0026.png","caption-0027.png","caption-0028.png","caption-0029.png","caption-0030.png","caption-0031.png","caption-0032.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-005":Object.freeze(["caption-0033.png","caption-0034.png","caption-0035.png","caption-0036.png","caption-0037.png","caption-0038.png","caption-0039.png","caption-0040.png","caption-0041.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-006":Object.freeze(["caption-0042.png","caption-0043.png","caption-0044.png","caption-0045.png","caption-0046.png","caption-0047.png","caption-0048.png","caption-0049.png","caption-0050.png","caption-0051.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-007":Object.freeze(["caption-0052.png","caption-0053.png","caption-0054.png","caption-0055.png","caption-0056.png","caption-0057.png","caption-0058.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-008":Object.freeze(["caption-0059.png","caption-0060.png","caption-0061.png","caption-0062.png","caption-0063.png","caption-0064.png","caption-0065.png","caption-0066.png","caption-0067.png","caption-0068.png","caption-0069.png","caption-0070.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-009":Object.freeze(["caption-0071.png","caption-0072.png","caption-0073.png","caption-0074.png","caption-0075.png","caption-0076.png","caption-0077.png","caption-0078.png","caption-0079.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-010":Object.freeze(["caption-0080.png","caption-0081.png","caption-0082.png","caption-0083.png","caption-0084.png","caption-0085.png","caption-0086.png","caption-0087.png","caption-0088.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-011":Object.freeze(["caption-0089.png","caption-0090.png","caption-0091.png","caption-0092.png","caption-0093.png","caption-0094.png","caption-0095.png","caption-0096.png","caption-0097.png","caption-0098.png","caption-0099.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-012":Object.freeze(["caption-0100.png","caption-0101.png","caption-0102.png","caption-0103.png","caption-0104.png","caption-0105.png","caption-0106.png","caption-0107.png","caption-0108.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-013":Object.freeze(["caption-0109.png","caption-0110.png","caption-0111.png","caption-0112.png","caption-0113.png","caption-0114.png","caption-0115.png","caption-0116.png","caption-0117.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-014":Object.freeze(["caption-0118.png","caption-0119.png","caption-0120.png","caption-0121.png","caption-0122.png","caption-0123.png","caption-0124.png","caption-0125.png","caption-0126.png","caption-0127.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-015":Object.freeze(["caption-0128.png","caption-0129.png","caption-0130.png","caption-0131.png","caption-0132.png","caption-0133.png","caption-0134.png","caption-0135.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-016":Object.freeze(["caption-0136.png","caption-0137.png","caption-0138.png","caption-0139.png","caption-0140.png","caption-0141.png","caption-0142.png","caption-0143.png","caption-0144.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-017":Object.freeze(["caption-0145.png","caption-0146.png","caption-0147.png","caption-0148.png","caption-0149.png","caption-0150.png","caption-0151.png","caption-0152.png","caption-0153.png","caption-0154.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-018":Object.freeze(["caption-0155.png","caption-0156.png","caption-0157.png","caption-0158.png","caption-0159.png","caption-0160.png","caption-0161.png","caption-0162.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-019":Object.freeze(["caption-0163.png","caption-0164.png","caption-0165.png","caption-0166.png","caption-0167.png","caption-0168.png","caption-0169.png","caption-0170.png","caption-0171.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-020":Object.freeze(["caption-0172.png","caption-0173.png","caption-0174.png","caption-0175.png","caption-0176.png","caption-0177.png","caption-0178.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-021":Object.freeze(["caption-0179.png","caption-0180.png","caption-0181.png","caption-0182.png","caption-0183.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-022":Object.freeze(["caption-0184.png","caption-0185.png","caption-0186.png","caption-0187.png","caption-0188.png","caption-0189.png","caption-0190.png","caption-0191.png","caption-0192.png","caption-0193.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-023":Object.freeze(["caption-0194.png","caption-0195.png","caption-0196.png","caption-0197.png","caption-0198.png","caption-0199.png","caption-0200.png","caption-0201.png","caption-0202.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-024":Object.freeze(["caption-0203.png","caption-0204.png","caption-0205.png","caption-0206.png","caption-0207.png","caption-0208.png","caption-0209.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-025":Object.freeze(["caption-0210.png","caption-0211.png","caption-0212.png","caption-0213.png","caption-0214.png","caption-0215.png","caption-0216.png","caption-0217.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-026":Object.freeze(["caption-0218.png","caption-0219.png","caption-0220.png","caption-0221.png","caption-0222.png","caption-0223.png","caption-0224.png","caption-0225.png","caption-0226.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-027":Object.freeze(["caption-0227.png","caption-0228.png","caption-0229.png","caption-0230.png","caption-0231.png","caption-0232.png","caption-0233.png","caption-0234.png","caption-0235.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-028":Object.freeze(["caption-0236.png","caption-0237.png","caption-0238.png","caption-0239.png","caption-0240.png","caption-0241.png","caption-0242.png","caption-0243.png","caption-0244.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-029":Object.freeze(["caption-0245.png","caption-0246.png","caption-0247.png","caption-0248.png","caption-0249.png","caption-0250.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "encode_full/page-030":Object.freeze(["caption-0251.png","caption-0252.png","caption-0253.png","caption-0254.png","caption-0255.png","caption-0256.png","caption-0257.png","caption-0258.png","caption-0259.png","caption-0260.png","caption-none.png","frames.ffconcat","page.mp4"]),
 "local_asr":Object.freeze(["local_asr_report.json","p01-01.json","p02-01.json","p02-02.json","p02-03.json","p03-01.json","p03-02.json","p03-03.json","p04-01.json","p04-02.json","p04-03.json","p05-01.json","p05-02.json","p05-03.json","p06-01.json","p06-02.json","p06-03.json","p07-01.json","p07-02.json","p07-03.json","p08-01.json","p08-02.json","p08-03.json","p09-01.json","p09-02.json","p09-03.json","p10-01.json","p10-02.json","p10-03.json","p11-01.json","p11-02.json","p11-03.json","p12-01.json","p12-02.json","p12-03.json","p12-04.json","p13-01.json","p13-02.json","p13-03.json","p14-01.json","p14-02.json","p14-03.json","p15-01.json","p15-02.json","p16-01.json","p16-02.json","p16-03.json","p17-01.json","p17-02.json","p17-03.json","p18-01.json","p18-02.json","p18-03.json","p19-01.json","p19-02.json","p19-03.json","p20-01.json","p20-02.json","p20-03.json","p21-01.json","p21-02.json","p22-01.json","p22-02.json","p22-03.json","p23-01.json","p23-02.json","p23-03.json","p24-01.json","p24-02.json","p25-01.json","p25-02.json","p25-03.json","p26-01.json","p26-02.json","p26-03.json","p27-01.json","p27-02.json","p27-03.json","p28-01.json","p28-02.json","p28-03.json","p29-01.json","p29-02.json","p30-01.json","p30-02.json","p30-03.json","review_candidates.json"]),
 "slides":Object.freeze(["page-001.png","page-002.png","page-003.png","page-004.png","page-005.png","page-006.png","page-007.png","page-008.png","page-009.png","page-010.png","page-011.png","page-012.png","page-013.png","page-014.png","page-015.png","page-016.png","page-017.png","page-018.png","page-019.png","page-020.png","page-021.png","page-022.png","page-023.png","page-024.png","page-025.png","page-026.png","page-027.png","page-028.png","page-029.png","page-030.png"]),
});
export const A18_BASE_FILE_PINS=Object.freeze({
 "local_asr_report.json": "b2ec63fec90ff334913c7d5006d8471310f416dc6f6a148d63e5267658573464",
 "p01-01.json": "88849889c315afe75206d34aba1fe54e531c56c2434de9d8c70ac964b2642877",
 "p02-01.json": "0d8a025aa1f371de9253f7658ae168405974bf42e4760176bcb095ebfa2fbb9f",
 "p02-02.json": "3c4987e1a39ac1b3e54213dfc184ee62a59fa1e465e61470bdc358e67a6e90c3",
 "p02-03.json": "e6b2f935ac7773f161e09af1f72f68e1d541e4459db328d2521288f9dcce224a",
 "p03-01.json": "c3fdf10b95126546f3e5d92cb8613bba014bc73b1b006e8a983726d3c0d66e73",
 "p03-02.json": "11ceaa1a1951c00ed2f49e8bca6e6ae80ea5ab87334292eee9963452560bd885",
 "p03-03.json": "89e80633e8d8e6a10920f595686dd021c88d0527e6fb7f8a5f2e602c9bd551d3",
 "p04-01.json": "2149342a018cb7bc6760828f15a1843905c968761ca8b202dc448cee13c7fd59",
 "p04-02.json": "4ca4eca0350df4059d7bad255cff0fb5a6d4d7869f3a449373055a22081929cf",
 "p04-03.json": "c2b0e744ed8548b8428f7e51d0ba4a7ee75d703421b866431ebcd4ee771b1113",
 "p05-01.json": "6cfcbf06c82a3e85d35c05a9c97febfe41afcf026bcf122b95bad715d33ac956",
 "p05-02.json": "ba7b9ccc7471229e4455e04f944933499ba2fb6459427053d05682eab078582e",
 "p05-03.json": "bea263c5164f3ecd2f1ce655cc5e02de4d5fd4fc8c9780e8acb8b2540e584ff6",
 "p06-01.json": "419e39bbc5f5c325b67a890261a90cec2101baaf11a9b283c2f4aa2805981fd0",
 "p06-02.json": "e2b527504c96696515cfcd723d4c89ac30c810e8ba0ea1d511b0b040a66e713e",
 "p06-03.json": "234fc701f292d54099a1b0b64884817d3e45f11b20e975078c7afa087d8e5f24",
 "p07-01.json": "5d995076d0341d6034377573535b716e99c1fd4e123a57cf0d391c77ed7c3577",
 "p07-02.json": "37851a6aa26d48328e90795768dea013a74980ecbfb6348c1cd84ee1818a9ef5",
 "p07-03.json": "7487ba3d0c887b6b7fb121a8e134b5409365eda71744b959a72dc8367228c508",
 "p08-01.json": "f643dc489fe0011b12b8b98ab4d7721a438f17ec2ece210341430516c325127d",
 "p08-02.json": "56950d141e41b52aed6506ca9dc77bd9be9fa42d568cd69df4be65b3d16c968b",
 "p08-03.json": "cc32b1cdecef109707b1035885df3b1aaf42d0cc63f6558a2cc7839b0ba84a77",
 "p09-01.json": "d7ccd47f46b91924b6e76ef4cc08092890d32fa84ae934b7ec0244a9e813129e",
 "p09-02.json": "11b3687d3f85f0b42c7bd7a37f7cdaad363aa7e1197370f5576ecb4c7de03997",
 "p09-03.json": "0d10a5460752eda6b22c58ea02caf4a61315413c508fd2e8d9c12922b3acf162",
 "p10-01.json": "baa6f3ac4cf4536b2538522e77fdf41081ea134a147fb88bacbd5d098c3a41bc",
 "p10-02.json": "c48e03e52b4225ede3938217280647004d7464ce7a8224bde040a882cbd8a8e3",
 "p10-03.json": "e5030ea8ffa5820ebc1e9103ff187cf1dfb6c2d4a0cece9b18545d9dc37df650",
 "p11-01.json": "568bec5f7102c59aad315915a0f865397359dc38ffad7db0f1af6888bc759b73",
 "p11-02.json": "62c75b7bc35c51332916077914cd56f9752391011a50869fece411da9c07c4d7",
 "p11-03.json": "381fda108b313cfe706be81e47d700f8da4b6cfba332dcb97d02eb01340030bf",
 "p12-01.json": "9ee39901e265bdfdc792cd50865cf4d791754ab47d5d99156e740c89ff1820f7",
 "p12-02.json": "a0221dbb131398b13c5bdfab07dcd3fe203d685e40b68093f45fee95ad29254f",
 "p12-03.json": "3b3f79f76912558fc4a9a04cda8eb0f06e3ab9665132ce769d7bfa4c5ebf8ba2",
 "p12-04.json": "ec0d84a355296bf0bb27b4ad10a707113c7a93ef4a5dcbf88c8120d92c07c78f",
 "p13-01.json": "e1472ce1e643c7e4cfefa7373c22e8c6f7a0ff9363159ead2e287526788fd86a",
 "p13-02.json": "f45c7311131deba3ebb6a7c6d03fe57ad6998e9fea720324b017eeedec5c12d5",
 "p13-03.json": "bb7f676d7263b4fd7c37c50e263def860d7785a971c412c774b31119b2240eea",
 "p14-01.json": "e1237253c0c60423b3dbfa07d329f74264947c29b554510024395ffbd3414a20",
 "p14-02.json": "99a19ee5f962499424e287e8ed102cf30374a262701395d9a0b5f92f399577d4",
 "p14-03.json": "52257129c3309f0272da962bf2b5be9c128ea5cf14b137f1052797304a046706",
 "p15-01.json": "ae61a43fcb1eb9709964b667956537392cea96d8b0db065f95d3e6dc80e1d3d2",
 "p15-02.json": "67e5c587dbf31066f5633a679fe68e3327e3a8a9c7ee9fa9102b45b0b2326c8f",
 "p16-01.json": "f8f551c177e4032dfd0fa62bddddca7e03218416e2b67c40c651c0c3c2f0051a",
 "p16-02.json": "09838ba6b59cac2647fbe97c949583fe69293212356f411b96e39f275f744fba",
 "p16-03.json": "c483698e6fb40ac9c4db89d5110ab324e8bfa75050bf2a022f40945a717c3941",
 "p17-01.json": "b1fd17f614c29a7f735ff699ff6f53bd71c1b8f66a940da30a010f46e80d90bb",
 "p17-02.json": "b45bed2c17c07d31027ca9de11f7641d7e6662eadb020ce94d98c57314509251",
 "p17-03.json": "f03d3e1a93cb7906cc84f8099920ae95d1f96ee71f9884e7ca05f745ac3dce88",
 "p18-01.json": "eb63440c860a68914f765546888f8e7af572542780de7f23388836d2d6cd5d46",
 "p18-02.json": "e5161fd49b6504750f6d49a4357325f5abdecbf37d27ed1bcb82c997f35f3834",
 "p18-03.json": "c58eca1a77953457f77ad3ef79e3d73bf3e82a6abf362cfb9394f5835a93f28a",
 "p19-01.json": "3b44293e97904c665eba82dd07b4a452109945b1ef3aefbd229727b54bd5fd22",
 "p19-02.json": "7208dea65bd141af66f7911fd28180755d7e04144c4de85b74080921fdfbb1a2",
 "p19-03.json": "0184df992a36f21092362aafdd5f65ee4a31d0afa31c78debc5c355c7e7589ea",
 "p20-01.json": "df2af359810029d099938c4bdc59fc1a446dc6425b431a4d6253ba53663a53b0",
 "p20-02.json": "8dffc445c3c2d02fcb189aa875bc258b354d5cfe67fd9df7c394a36c60360bb3",
 "p20-03.json": "5d886ed8fa4f36be62cbf0961004f80adae66ee3f4f24c7e185ea83ecef76ae5",
 "p21-01.json": "3524688f74ddb461924e022d44a960bf4eee277ba2c6bb7fd84210bfc0ce46e7",
 "p21-02.json": "67f26b06c44717d7848b783cfad7d08c9369cdc8dc9b532d20559ba6ca7cbf3d",
 "p22-01.json": "44d88509ce00d82ddca34e1347ba4fc564efd356efe00fb4f49aef6ee045fc02",
 "p22-02.json": "203b4a1276d24382d73e9d69cfbe45b10f10f67455b735f4b26afc267423f0dc",
 "p22-03.json": "f8f14f94d0f6e99f6f56cf12d67fb949029b030745cbaadb9ef121d80ca78635",
 "p23-01.json": "77bd4ca4dc5b4450b586e9b31add193ab3d33cf6dae5e85f0c3ee9aa00dff26d",
 "p23-02.json": "3f624377a6d499cd4e5ac3d77ea5aca92608fafb5a6cfb004b14b8ed181e2d52",
 "p23-03.json": "c617d60a52fdeb2c490019c15c8c9f7e3801b4980d63bb57451294a85fe2f77b",
 "p24-01.json": "5ae8bbcc6a3a9d19f9bc4709030590637e733b9a50be36a8a64571743978b949",
 "p24-02.json": "6c8292b5612437506d243518698c2b39f7ca2971a777903ed7df28515f79bc6d",
 "p25-01.json": "9c66d43515273c8c564942b73df88903061da0b863922ff993f070cc0610a140",
 "p25-02.json": "091a6d2f546cecea144dc0162fe8876046c2a942e40897b8e90c1b5483618d86",
 "p25-03.json": "f923ea540ebafb024ebafda929a888659e351bfb74432400439ad42f21233dc8",
 "p26-01.json": "0579588aa9936547b43ecdbe9de668fb43ff698d07decdd5eacdcf615c284cee",
 "p26-02.json": "e0da3e38d6c2f0bc4c4953c87cefd68e3fff74ff31c24524d56da2b97d814191",
 "p26-03.json": "c37376a148c565af56fdf449ebde85c0b130988290c5f9567ca3b08419cbbce2",
 "p27-01.json": "4d1b28bca80eb1b5796992579bc23e8071f345c60892b7cd8266f45e4b9c8352",
 "p27-02.json": "2239a94a4ffc862a22ba37effc6e39d6ea560ad5a00882b64c826aaba7bdaf30",
 "p27-03.json": "8aaaeb8d21fbccb3f2116b2ce3d8bd53fce4aeb5be98748bd2f9bc164da91741",
 "p28-01.json": "7f1de2f2c95110569ec0588b3184276e9eb931da58ba70b6067671a47050e5f5",
 "p28-02.json": "53ae48671bf9fec080b830ed148c9ebcfd13aa8c643a9a9cd828d7a5320f347a",
 "p28-03.json": "4c7b0e49c08993c5561a8bdb4dc7053ce02345620aa045f3c1d60f65523e2395",
 "p29-01.json": "9f8973d876e2aaba2580d547d78f3269842c97d0ceb62f476fa4da504de768fe",
 "p29-02.json": "fd76afafd9829af4f150b9a61388ea7ae669f8f6aab9f88a054f2762a63f1477",
 "p30-01.json": "08d7e8e362f76d3727426cd7953a17ec4205d2f2b08dab84fd1d41093af121ff",
 "p30-02.json": "7a4d3e7d2b9ff23c335e554ec476fbbd7c48fbf7ca38c41da221e1c4cc327390",
 "p30-03.json": "c2f088f03864e1e638d5ad1daefdb4043ad7695c25a2749438195ce093d719ee",
 "review_candidates.json": "cdb1a86b0ee4bffc379f989391ac7b866ab3fb51845d739157417b87ce7e455f"
});
export const A18_SMALL_FILE_PINS=Object.freeze({
 "FULL_TEXT_RECHECK_NARRATION_20261025_001.json": "2bfe49a93cde408cd39fe0858fc17a31c7be9067a5d9753c13ebc6f09caf77de",
 "POST_FULL_REVIEW_RECHECK_NARRATION_20261025_001.json": "1ade94d3757c62f5198ab1c5143eb74089da4acad30f78f627c22084ab9871e8",
 "READ_ONLY_RECHECK_NARRATION_20261025_001.mjs": "5109bfc05f586ed30e6612264ef8c939dd0a13cb6db7bfa29143758a97d43e78",
 "independent_review-20261024T211839-e09ba0ad6b.json": "cdccfd3d72967a046321b9ff0f1d61db23469ea0cdf584e8ad36b13009fa06eb",
 "p05-01.json": "78f44fa81af6b7c2633f50d769042fac593e311449adfa139f968681615ba0ab",
 "p05-01.started.json": "a28b7db41bef68af1fd9b5a04a9b64d1d8217fa6ba4aef2c2f38352fe6f1150c",
 "p06-01.json": "d997f098376ad3b390ee3e1cd51ab00c6a434d1d4ac065e89351d2b58a5fae88",
 "p06-01.started.json": "cb67a02735735a57f94d4b98d98cc00ef8f7d3fa9eaa04bebe49798ffc7f106f",
 "p06-02.json": "1917b9d8b9c0ed0271dbadd876c5877aec627d52d0af3e771715a19a2eab9272",
 "p06-02.started.json": "98a579cc18a53a75364bc4eacdc1fe6bdaecd860a7d1c586dd02018428e50d71",
 "p10-03.json": "f4620f2b189c6641dc0979958ac3a69f28da0379a95f84b8b7d0f6f6d7a6bac5",
 "p10-03.started.json": "2bde1f565f6bafeb8e36eb2e86cbf64f7fc62fcfe0c927c94857514e28229539",
 "p11-01.json": "d9d2ebb6eada788c3436631ada42247337a2410fb92ecbbc2463d70e5bb634de",
 "p11-01.started.json": "2d496d6d43a3ea8fdae3aaf39270de07bc3730f6ca23bb84dd1fdf4c05b4e20c",
 "p12-01.json": "8213c7d87f0301337e9c096a2fc2e450137b8cf4ce2588e360a27bfb910eabbf",
 "p12-01.started.json": "c11cea62d8a5a166263cb274978966bde22627bc1fa8bb82d43217bd1e2746ce",
 "p12-02.json": "1e0043730eba48ff55d7b79227a9b5ca2df7a4757547fb09d57e31c3db10d146",
 "p12-02.started.json": "aad47853f6b030a5244e9065586393c43a681dbb756a41fbb089ec4fc1c2f85a",
 "p12-03.json": "16869254cedd9565d1a17e2b17afab52ec1686d18643a28670a419590abe15d9",
 "p12-03.started.json": "37b37e36ea4502fa2d48e94e8bcef394456a8bf4993fdf3ad56eff2df1a45139",
 "p17-02.json": "ba6942e10ead531b91c7f0d9088f270117f4c80d4632daa0dcd0bf4374470710",
 "p17-02.started.json": "d933d74a6b460a14cd41020a3560ab4e22c05e7f202655b35045b8f04ee8ff03",
 "p17-03.json": "bc0fa52d193e0f32d760397c8f66fec31c4a25c926ed9ee7c3dce9a99b67eb9c",
 "p17-03.started.json": "8e07888795bac52013dd1bac429405c1295f0ecf931dff6847a6213da89d9a81",
 "p20-01.json": "7a76ac1e9b8938e2154ac81dc80dcc746ce239af37c2c946505e33de2eef529c",
 "p20-01.started.json": "fcba56133ec54b04ba53a0c5452462d6090fbb1d54ab27c61e77a2e232e38376",
 "p21-01.json": "fb1e5ded2273352322def661a7a912469a6637081c4c50cca5f66d0a5cb99bbf",
 "p21-01.started.json": "06b144d4d3b541c06d5e6b923141f085fa094d95c124c9c790ce35ba33dbba40",
 "p21-02.json": "5b8a46b947dc6f11b62683d46b07d9b839cc6c62afe103ff844b903689890a8d",
 "p21-02.started.json": "eb05bd71dc5cfd93cf36b45dad95b912f389ad09a6203dafcdf7cfb34fc1d752",
 "p22-01.json": "c74eb46a53dff697350bd946baea73d745fcee6b0590f067822321f723932538",
 "p22-01.started.json": "55f6177643c4fe8330c76da1eb028f09b1474d00d55a3e21b959728782a56e58",
 "p24-01.json": "15992ce3ae37a24039b4844580cb586a8ceb4f7d86520f062d774f416a47479e",
 "p24-01.started.json": "4bbf9d11e16f2e8004efade7cc7fe18c74fe96e2404fbada2b6bdb26d50c0b06",
 "p28-01.json": "7583995fc0aa2f2a0422005617b1e9d668b13cf384ee1a530c8c07e076f9f6b2",
 "p28-01.started.json": "276762970b7e309aa5870afbbcdeb149d6daebd29d6782fed70b87561d65b4b6",
 "p30-01.json": "cacefeaf3d2174d996fd985b1853fada95dfd2487e64a2de204cf8f48cc42c76",
 "p30-01.started.json": "41bf78dfb7d705f16a9136b033a98ee186783c9b5ae31eb82c608172a4c177e3",
 "source_and_asr_coverage_audit.json": "345818b1e5b1148c9a89aeadf5c24e9b42a2259517e38b608154757ae8bf3969"
});
export const A18_SMALL_SEGMENT_IDS=Object.freeze(["p05-01","p06-01","p06-02","p10-03","p11-01","p12-01","p12-02","p12-03","p17-02","p17-03","p20-01","p21-01","p21-02","p22-01","p24-01","p28-01","p30-01"]);
const A18_SMALL_DIRECTORY=path.join(OLD_ROOT,'asr_independent','dawua','lesson18');
const A18_WORK_DIRECTORY=path.join(OLD_ROOT,'dawua','lesson18');
const A18_BASE_DIRECTORY=path.join(A18_WORK_DIRECTORY,'local_asr');
const A18_INVENTORY_SHA='79387e0c68931af2bbd66bf118e24b3586ee6a85ae5d1dab4da97755c9c87d0f';
const A18_STARTED_KEYS=Object.freeze(['productionId','course','courseId','lessonNo','rawSpecSha256','productionPlanSha256','inventorySha256','segment_id','pid','token','status','policy']);
const A18_SMALL_KEYS=Object.freeze(['productionId','course','courseId','lessonNo','rawSpecSha256','productionPlanSha256','inventorySha256','segment_id','page','audio_sha256','duration_seconds','expected_text','small_transcript','base_transcript','small_cer','last_sentence_alignment','elapsed_seconds','asr_chunks','full_reference_initial_prompt_used','hotwords_used','audio_uploaded','tts_defect_confirmed']);
export function validateA18CompletedSmallPair(id,started,result,segment,mapping){
 check(A18_SMALL_SEGMENT_IDS.includes(id)&&segment?.id===id&&mapping?.id===id,'unknown small recognition ID');
 check(same(sorted(Object.keys(started||{})),sorted(A18_STARTED_KEYS))&&same(sorted(Object.keys(result||{})),sorted(A18_SMALL_KEYS)),'unknown started/result schema or pending result');
 for(const row of [started,result])check(row.productionId===PRODUCTION_ID&&row.course==='大学物理A'&&row.courseId==='dawua'&&row.lessonNo===18&&row.rawSpecSha256===A18_PINS.script&&row.productionPlanSha256===OLD_PLAN_SHA&&row.inventorySha256===A18_INVENTORY_SHA&&row.segment_id===id,'small recognition identity differs');
 check(started.status==='started'&&started.pid===28436&&started.token==='e09ba0ad6bf042b6a0709eac9b8569e9'&&started.policy==='Retained even after interruption; never automatically infer this ID again.','unknown started event/state');
 check(result.page===segment.page&&result.expected_text===segment.spokenText&&result.audio_sha256===mapping.sha256&&hash(result.audio_sha256)&&result.duration_seconds===mapping.inspection?.duration,'small completed result speech/WAV differs');
 check(text(result.small_transcript)&&text(result.base_transcript)&&Array.isArray(result.asr_chunks)&&result.asr_chunks.length>0&&Number.isFinite(result.elapsed_seconds)&&result.elapsed_seconds>=0&&result.full_reference_initial_prompt_used===false&&result.hotwords_used===false&&result.audio_uploaded===false&&result.tts_defect_confirmed===false,'small result is not completed offline diagnostic evidence');
 return true;
}
export function validateA18CompletedBaseResult(id,result,segment,mapping){
 check(A18_SEGMENT_IDS.includes(id)&&segment?.id===id&&mapping?.id===id,'unknown base recognition ID');
 check(result?.segment_id===id&&result.page===segment.page&&result.expected_text===segment.spokenText&&result.audio_sha256===mapping.sha256&&result.duration_seconds===mapping.inspection?.duration,'base completed result speech/WAV differs');
 check(['no_obvious_asr_discrepancy','review_required'].includes(result.status)&&result.model==='Systran/faster-whisper-base'&&result.device==='cpu'&&result.compute_type==='int8'&&result.language_forced==='zh'&&result.audio_uploaded===false&&result.network_blocked_during_inference===true&&result.tts_defect_confirmed===false&&text(result.transcript)&&Array.isArray(result.asr_segments)&&result.asr_segments.length>0,'unknown base recognition state');
 return true;
}

export function createA18EvidenceLedgerForIo(io,oldContext,newContext){
 const files=new Map(),directories=new Map(),absences=new Set(),namespaceFiles=new Map(),profile=oldContext.plan.voiceProfile;
 let workNamespaceClosed=false;
 async function directory(file,{closed=false}={}){
  const st=await io.lstat(file),real=await io.realpath(file);check(regular(st,true)&&real===file,'A18 physical evidence parent differs');
  const row=directories.get(real),id=native(st,true),names=closed?(await io.readdir(file)).sort():null;
  if(row){check(same(row.native,id),'A18 directory identity replaced');if(row.names!==null&&closed)check(same(row.names,names),'A18 directory names changed');if(row.names===null&&closed)row.names=names;}
  else directories.set(real,{path:file,realPath:real,native:id,names});
  return real;
 }

 async function closeA18WorkNamespace(){
  check(at(oldContext.root,OLD_ROOT)&&at(oldContext.rootReal,A18_PHYSICAL_OLD_ROOT),'fixed WORK namespace root differs');
  check(!workNamespaceClosed,'WORK namespace already enrolled');
  let count=0;
  async function scan(relative){
   const logical=path.join(A18_WORK_DIRECTORY,relative),real=path.join(oldContext.rootReal,path.relative(OLD_ROOT,logical));
   await directory(real,{closed:true});
   const expected=A18_WORK_NAMESPACE[relative];
   check(Array.isArray(expected)&&same((await io.readdir(real)).sort(),expected),'unknown/missing WORK namespace name');
   for(const name of expected){
    check(name===path.basename(name)&&!['.','..'].includes(name),'malformed fixed WORK name');
    const rel=relative?relative+'/'+name:name,p=path.join(real,name),st=await io.lstat(p),r=await io.realpath(p);
    check(r===p&&++count<10000,'WORK namespace alias or bound differs');
    if(Object.hasOwn(A18_WORK_NAMESPACE,rel)){check(regular(st,true),'WORK namespace directory differs');await scan(rel);}
    else{
     check(regular(st),'WORK namespace file is not independent regular');
     const id=native(st);for(const other of namespaceFiles.values())check(other.native.dev!==id.dev||other.native.ino!==id.ino,'distinct WORK namespace files share inode');
     namespaceFiles.set(p,{path:p,realPath:r,native:id});
    }
   }
  }
  await scan('');workNamespaceClosed=true;
  return {directories:Object.keys(A18_WORK_NAMESPACE).length,files:namespaceFiles.size};
 }
 async function assertA18RecognitionNamespaces(spec,wavMappings){
  check(workNamespaceClosed,'complete WORK namespace must be closed first');
  const segments=new Map(spec.segments.map(s=>[s.id,s])),mappings=new Map(wavMappings.map(m=>[m.id,m]));
  for(const [dir,pins]of [[A18_BASE_DIRECTORY,A18_BASE_FILE_PINS],[A18_SMALL_DIRECTORY,A18_SMALL_FILE_PINS]]){
   const real=path.join(oldContext.rootReal,path.relative(OLD_ROOT,dir));await directory(real,{closed:true});
   check(same((await io.readdir(real)).sort(),sorted(Object.keys(pins))),'unknown/missing fixed ASR or diagnostic namespace');
   for(const [name,digest]of Object.entries(pins)){
    const b=await read(path.join(dir,name),'fixed-v2-ASR-or-diagnostic-raw',digest);
    if(dir===A18_BASE_DIRECTORY&&/^p[0-9]{2}-[0-9]{2}\.json$/u.test(name)){
     const id=name.slice(0,6);validateA18CompletedBaseResult(id,JSON.parse(b),segments.get(id),mappings.get(id));
    }
   }
  }
  for(const id of A18_SMALL_SEGMENT_IDS){
   const started=JSON.parse(await read(path.join(A18_SMALL_DIRECTORY,id+'.started.json'),'fixed-v2-completed-started-pair',A18_SMALL_FILE_PINS[id+'.started.json']));
   const result=JSON.parse(await read(path.join(A18_SMALL_DIRECTORY,id+'.json'),'fixed-v2-completed-small-result',A18_SMALL_FILE_PINS[id+'.json']));
   validateA18CompletedSmallPair(id,started,result,segments.get(id),mappings.get(id));
  }
  return true;
 }
 async function checkNamespaceFiles(){
  for(const row of namespaceFiles.values()){
   const st=await io.lstat(row.path);check(regular(st)&&same(native(st),row.native)&&await io.realpath(row.path)===row.realPath,'WORK namespace file identity changed');
  }
 }

 async function read(file,purpose,expected,{newPrivate=false,externalApproved=false}={}){
  check(absolute(file),'non-absolute evidence path');
  const context=newPrivate?newContext:oldContext;
  if(externalApproved)check(at(file,PROFILE_PATH)||at(file,profile.referenceFile),'unapproved external evidence');
  else check(inside(context.root,file)||inside(context.rootReal,file),'evidence escaped fixed production before I/O');
  const st=await io.lstat(file),real=await io.realpath(file);check(regular(st),'A18 independent regular file required');
  let base=null;
  if(!externalApproved){
   base=context.rootReal;const logical=inside(context.root,file)?context.root:inside(context.rootReal,file)?context.rootReal:null;
   check(logical&&inside(base,real)&&path.join(base,path.relative(logical,file))===real,'A18 exact physical suffix/alias differs');
   let parent=base;await directory(parent);
   for(const name of path.relative(base,real).split(path.sep).slice(0,-1)){parent=path.join(parent,name);await directory(parent);}
  }
  const id=native(st),b=await io.readFile(file),digest=sha(b),after=await io.lstat(file);
  check(regular(after)&&same(id,native(after))&&await io.realpath(file)===real&&b.length===id.bytes,'A18 file changed during read');
  if(expected!==undefined)check(hash(expected)&&digest===expected,'A18 fixed evidence raw SHA differs');
  const previous=files.get(real);
  if(previous)check(previous.sha256===digest&&previous.bytes===b.length&&same(previous.native,id),'A18 same file changed identity/bytes');
  for(const other of files.values())if(other.realPath!==real)check(other.native.dev!==id.dev||other.native.ino!==id.ino,'A18 separate evidence paths share one inode');
  const row=previous||{realPath:real,sha256:digest,bytes:b.length,native:id,paths:new Set(),purposes:new Set()};
  row.paths.add(file);row.purposes.add(purpose);files.set(real,row);check(files.size<10000,'bounded A18 evidence closure');return b;
 }
 async function walk(dir,purpose,{optional=false}={}){
  check(absolute(dir)&&(inside(oldContext.root,dir)||inside(oldContext.rootReal,dir)),'A18 original ASR tree escaped before I/O');
  let st;try{st=await io.lstat(dir);}catch(e){if(optional&&e.code==='ENOENT'){absences.add(dir);return [];}throw e;}
  const real=await io.realpath(dir);check(regular(st,true)&&inside(oldContext.rootReal,real),'A18 physical original ASR tree required');
  const logical=inside(oldContext.root,dir)?oldContext.root:oldContext.rootReal;
  check(path.join(oldContext.rootReal,path.relative(logical,dir))===real,'A18 tree alias differs');
  await directory(real,{closed:true});const names=(await io.readdir(dir)).sort(),out=[];
  for(const name of names){const p=path.join(dir,name),s=await io.lstat(p);check(!s.isSymbolicLink(),'A18 ASR symlink');
   if(s.isDirectory())out.push(...await walk(p,purpose));else{check(s.isFile(),'A18 unknown ASR object');await read(p,purpose);out.push(p);}}
  return out;
 }
 async function checkFiles(){
  for(const row of files.values())for(const p of row.paths){
   const a=await io.lstat(p);check(regular(a)&&same(native(a),row.native)&&await io.realpath(p)===row.realPath,'A18 terminal file identity/alias changed');
   const b=await io.readFile(p),z=await io.lstat(p);
   check(regular(z)&&same(native(z),row.native)&&await io.realpath(p)===row.realPath&&b.length===row.bytes&&sha(b)===row.sha256,'A18 terminal file raw changed');
  }
 }
 async function checkDirectories(){
  for(const absent of absences){let found=false;try{await io.lstat(absent);found=true;}catch(e){if(e.code!=='ENOENT')throw e;}check(!found,'optional absent ASR tree appeared');}
  await checkNamespaceFiles();
  for(const row of directories.values()){
   const st=await io.lstat(row.path);check(regular(st,true)&&same(native(st,true),row.native)&&await io.realpath(row.path)===row.realPath,'A18 terminal directory identity changed');
   if(row.names!==null)check(same((await io.readdir(row.path)).sort(),row.names),'A18 terminal closed tree changed');
  }
 }
 async function finish(){
  // Explicit finite repeated samples; never advertised as an atomic filesystem snapshot.
  for(let i=0;i<2;i++){await checkDirectories();await checkFiles();await checkDirectories();}
  await checkFiles();await checkDirectories();
  return {files:[...files.values()].sort((a,b)=>a.realPath.localeCompare(b.realPath)).map(r=>({...r,paths:sorted([...r.paths]),purposes:sorted([...r.purposes])})),
   directories:[...directories.values()].sort((a,b)=>a.realPath.localeCompare(b.realPath)),
   namespaceFiles:[...namespaceFiles.values()].sort((a,b)=>a.path.localeCompare(b.path)),absentPaths:sorted([...absences]),workNamespaceClosed};
 }
 async function readReferenceClosure(seedFiles){
  const queue=seedFiles.slice(),seen=new Set();
  while(queue.length){
   const file=queue.shift(),external=at(file,PROFILE_PATH)||at(file,profile.referenceFile);
   const b=await read(file,'original-transitive-explicit-evidence',undefined,{externalApproved:external}),real=await io.realpath(file);
   if(seen.has(real))continue;seen.add(real);check(seen.size<10000,'bounded A18 explicit closure');
   if(!file.toLowerCase().endsWith('.json'))continue;check(b.length<=16*1024*1024,'bounded A18 evidence JSON');
   for(const e of explicitReviewReferences(JSON.parse(b))){const approved=at(e.path,PROFILE_PATH)||at(e.path,profile.referenceFile);
    await read(e.path,'original-transitive-explicit-evidence-reference',e.sha256,{externalApproved:approved});queue.push(e.path);}
  }
 }
 return {read,walk,finish,readReferenceClosure,closeA18WorkNamespace,assertA18RecognitionNamespaces};
}
export function assertA18KnownRecognitionPaths(files){
 check(Array.isArray(files)&&files.every(absolute),'malformed ASR namespace paths');
 const expected=[...Object.keys(A18_BASE_FILE_PINS).map(n=>path.join(A18_BASE_DIRECTORY,n)),...Object.keys(A18_SMALL_FILE_PINS).map(n=>path.join(A18_SMALL_DIRECTORY,n))].sort();
 const logical=files.map(file=>inside(OLD_ROOT,file)?file:inside(A18_PHYSICAL_OLD_ROOT,file)?path.join(OLD_ROOT,path.relative(A18_PHYSICAL_OLD_ROOT,file)):null);
 check(logical.every(Boolean)&&new Set(logical).size===logical.length&&same(logical.sort(),expected),'unknown/missing/duplicate recognition or diagnostic namespace');
 return true;
}

export function assertA18StartedPairs(files){
 check(Array.isArray(files)&&files.every(absolute)&&new Set(files).size===files.length,'A18 ASR tree paths malformed');
 for(const file of files.filter(p=>/started/iu.test(path.basename(p)))){
  const logical=inside(OLD_ROOT,file)?file:inside(A18_PHYSICAL_OLD_ROOT,file)?path.join(OLD_ROOT,path.relative(A18_PHYSICAL_OLD_ROOT,file)):null;
  check(logical&&path.dirname(logical)===A18_SMALL_DIRECTORY&&A18_SMALL_SEGMENT_IDS.includes(path.basename(logical).slice(0,6))&&file.endsWith('.started.json')&&Object.hasOwn(A18_SMALL_FILE_PINS,path.basename(logical))&&files.includes(file.slice(0,-'.started.json'.length)+'.json'),'A18 unknown or unpaired started recognition remains pending');
 }
 return true;
}

async function frozenBridgeProof(){
 const file=path.resolve('tools/physics_layout_asr_inheritance.mjs'),before=await fs.lstat(file),real=await fs.realpath(file);
 check(regular(before)&&real===file,'A18 frozen bridge is not an independent exact source file');
 const b=await fs.readFile(file);validateA18FixedRawBytes('bridge',b);
 const after=await fs.lstat(file);check(regular(after)&&same(native(before),native(after))&&await fs.realpath(file)===real,'A18 frozen bridge changed during read');
 return {file,real,native:native(before),sha256:sha(b)};
}

export async function createA18AsrInheritance(input){
 const dependency=await frozenBridgeProof();
 const {oldContext,newContext,oldLesson,newLesson}=await reloaded(input),ledger=createA18EvidenceLedgerForIo(fs,oldContext,newContext),read=ledger.read;
 await ledger.closeA18WorkNamespace();
 await read(oldContext.planFile,'old-frozen-plan',OLD_PLAN_SHA);await read(newContext.planFile,'new-frozen-plan',newContext.planSha256,{newPrivate:true});
 await read(path.join(NEW_ROOT,'layout_revision_manifest.json'),'fixed-layout-revision-manifest',A18_PINS.manifest,{newPrivate:true});
 await read(oldContext.plan.inventory.path,'old-inventory',oldContext.plan.inventory.sha256);await read(newContext.plan.inventory.path,'new-inventory',newContext.plan.inventory.sha256,{newPrivate:true});
 await read(PROFILE_PATH,'approved-profile',oldContext.plan.voiceProfile.sha256,{externalApproved:true});await read(oldContext.profile.referenceFile,'approved-reference',REFERENCE_SHA,{externalApproved:true});
 const oldScriptPath=path.join(oldLesson.workDirectory,'script.json'),newScriptPath=path.join(newLesson.workDirectory,'script.json');
 const oldScript=await read(oldScriptPath,'old-raw-script',A18_PINS.script),newScript=await read(newScriptPath,'new-identical-raw-script',sha(oldScript),{newPrivate:true});
 const spec=validateExactInheritedScript(oldScript,newScript,oldLesson),specSha256=sha(oldScript);validateA18Spec(spec);
 const oldNarrationReviewPath=path.join(oldLesson.workDirectory,'narration_review.json'),newNarrationReviewPath=path.join(newLesson.workDirectory,'narration_review.json');
 const oldReview=await read(oldNarrationReviewPath,'old-narration-review',A18_PINS.narrationReview),oldSource=await read(oldLesson.reviewedNarrationFile,'old-full-page-source-review',A18_PINS.sourceReview);
 const newReview=await read(newNarrationReviewPath,'new-byte-identical-narration-review',sha(oldReview),{newPrivate:true}),newSource=await read(newLesson.reviewedNarrationFile,'new-byte-identical-source-review',sha(oldSource),{newPrivate:true});
 validateNarrationBundle(oldContext,oldLesson,oldScript,oldReview,oldSource);validateNarrationBundle(newContext,newLesson,newScript,newReview,newSource);
 const oldVoicePath=path.join(oldLesson.workDirectory,'voice_state.json'),newVoicePath=path.join(newLesson.workDirectory,'voice_state.json');
 const oldVoiceBytes=await read(oldVoicePath,'old-completed-voice-state',A18_PINS.voice),newVoiceBytes=await read(newVoicePath,'new-imported-completed-voice-state',undefined,{newPrivate:true});
 const oldVoice=JSON.parse(oldVoiceBytes),newVoice=JSON.parse(newVoiceBytes);validateInheritedVoiceState(oldVoice,spec,oldContext.profile);validateInheritedVoiceState(newVoice,spec,newContext.profile);
 const wavMappings=[];
 for(const s of spec.segments){
  const oldPath=path.join(oldLesson.workDirectory,'audio',s.id+'.wav'),newPath=path.join(newLesson.workDirectory,'audio',s.id+'.wav'),a=oldVoice.segments[s.id],b=newVoice.segments[s.id];
  check(at(a.audioPath,oldPath)&&at(b.audioPath,newPath)&&a.sha256===b.sha256,'WAV checkpoint path/hash is not exact same-ID import');
  const oldWav=await read(oldPath,'old-completed-WAV',a.sha256),newWav=await read(newPath,'new-independent-byte-identical-WAV',a.sha256,{newPrivate:true});
  check(oldWav.equals(newWav)&&await fs.realpath(oldPath)!==await fs.realpath(newPath),'WAV is not an independent byte-identical copy');
  const stats=inspectInheritedPcm(oldWav,s,a);inspectInheritedPcm(newWav,s,b);
  wavMappings.push({id:s.id,page:s.page,title:s.title,spokenTextSha256:sha(Buffer.from(s.spokenText)),captionTextSha256:sha(Buffer.from(s.captionText)),sourceNarrationSha256:s.sourceNarrationSha256,oldPath,newPath,sha256:a.sha256,bytes:oldWav.length,...stats});
 }
 // Neither strict verifier calls lessonNarrationReadiness or reads public PDF.
 const {asr,independent}=await verifyOriginalAsrEvidence(oldContext,oldLesson,spec,specSha256),review=independent.review;
 validateOptionalOriginalReviewBindings(review,{voiceStateSha256:sha(oldVoiceBytes),narrationReviewSha256:sha(oldReview),sourceReviewSha256:sha(oldSource),approvedProfileSha256:oldContext.plan.voiceProfile.sha256,referenceSha256:REFERENCE_SHA});
 check(independent.sha256===A18_PINS.full&&asr.reportSha256===A18_PINS.base&&asr.candidatesSha256===A18_PINS.candidates&&same(asr.candidateSegmentIds,A18_CANDIDATE_IDS),'A18 actual fixed original full/base/candidates differ');
 await read(independent.file,'original-actual-independent-ASR-review',A18_PINS.full);
 for(const e of explicitReviewReferences(review))await read(e.path,'original-explicit-review-evidence',e.sha256,{externalApproved:at(e.path,PROFILE_PATH)||at(e.path,oldContext.profile.referenceFile)});
 const baseFiles=await ledger.walk(path.join(oldLesson.workDirectory,'local_asr'),'original-base-ASR-complete-tree');
 const independentDirectory=path.join(OLD_ROOT,'asr_independent',oldLesson.courseId,'lesson'+String(oldLesson.lessonNo).padStart(2,'0'));
 const independentFiles=await ledger.walk(independentDirectory,'original-small-window-audit-started-clip-tree',{optional:true});
 assertA18KnownRecognitionPaths([...baseFiles,...independentFiles]);
 assertA18StartedPairs([...baseFiles,...independentFiles]);
 await ledger.assertA18RecognitionNamespaces(spec,wavMappings);
 const holdPath=A18_PATHS.hold,holdBytes=await read(holdPath,'original-ASR-hold-preserved',A18_PINS.hold);
 const hold=JSON.parse(holdBytes),confirmation=JSON.parse(await read(A18_PATHS.human,'original-exact-one-unit-confirmation',A18_PINS.human));
 const request=JSON.parse(await read(A18_PATHS.request,'original-single-unit-prepared-request',A18_PINS.request));
 const presentation=JSON.parse(await read(A18_PATHS.presentation,'original-single-unit-actual-presentation',A18_PINS.presentation));
 await read(A18_PATHS.base,'original-exact-unit-base-result',A18_PINS.segmentBase);await read(A18_PATHS.small,'original-exact-unit-small-result',A18_PINS.segmentSmall);
 const sourceBytes=await read(A18_PATHS.source,'original-exact-confirmed-source-WAV',A18_PINS.sourceWav);
 const clipBytes=await read(A18_PATHS.clip,'original-exact-confirmed-PCM-clip',A18_PINS.clip);
 const holdInheritance=validateA18OneUnitResolution({hold,review,confirmation,request,presentation,spec,wavMappings,sourceBytes,clipBytes});
 const coverageReal=new Set(await Promise.all(review.coverageEvidence.map(e=>fs.realpath(e.path))));
 for(const file of [holdPath,A18_PATHS.human,A18_PATHS.request,A18_PATHS.presentation,A18_PATHS.source,A18_PATHS.clip,A18_PATHS.base,A18_PATHS.small])check(coverageReal.has(await fs.realpath(file)),'A18 original full lacks exact human/source/clip evidence coverage');
 await ledger.readReferenceClosure([...baseFiles,...independentFiles,independent.file,holdPath,A18_PATHS.human,A18_PATHS.request,A18_PATHS.presentation]);
 // Re-run only read-only checks after collecting raw result trees, so changing
 // a non-candidate per-segment JSON between first verification and snapshot
 // cannot turn unverified later bytes into inherited evidence.
 const finalOriginal=await verifyOriginalAsrEvidence(oldContext,oldLesson,spec,specSha256);
 check(finalOriginal.independent.sha256===independent.sha256&&same(finalOriginal.asr,asr),'original ASR/review changed while binding evidence');
 await assertPlanUnchanged(oldContext);await assertPlanUnchanged(newContext);
 const evidence=await ledger.finish();
 check(same(dependency,await frozenBridgeProof()),'A18 frozen bridge raw/identity drifted before certificate return');
 return validateInheritanceCertificateShape({
  schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',policyId:'fixed-A18-one-exact-unit-v2-closed-known-recognition-namespaces',
  status:'original-passed-asr-evidence-inherited-not-new-inference',productionId:PRODUCTION_ID,
  courseId:oldLesson.courseId,course:oldLesson.course,lessonNo:oldLesson.lessonNo,scopePages:clone(oldLesson.scopePages),
  oldRoot:OLD_ROOT,newRoot:NEW_ROOT,
  oldProductionPlanPath:oldContext.planFile,oldProductionPlanSha256:oldContext.planSha256,
  newProductionPlanPath:newContext.planFile,newProductionPlanSha256:newContext.planSha256,
  oldScriptPath,newScriptPath,rawScriptSha256:specSha256,rawScriptBytesIdentical:true,
  oldNarrationReviewPath,newNarrationReviewPath,narrationReviewSha256:sha(oldReview),
  oldSourceReviewPath:oldLesson.reviewedNarrationFile,newSourceReviewPath:newLesson.reviewedNarrationFile,sourceReviewSha256:sha(oldSource),
  oldVoiceStatePath:oldVoicePath,oldVoiceStateSha256:sha(oldVoiceBytes),newVoiceStatePath:newVoicePath,newVoiceStateSha256:sha(newVoiceBytes),
  approvedProfilePath:PROFILE_PATH,approvedProfileSha256:oldContext.plan.voiceProfile.sha256,
  approvedReferencePath:oldContext.profile.referenceFile,approvedReferenceSha256:REFERENCE_SHA,
  segmentIds:spec.segments.map(s=>s.id),wavMappings,
  originalAsrReport:{path:asr.report,sha256:asr.reportSha256},
  originalCandidates:{path:asr.candidatesFile,sha256:asr.candidatesSha256},
  originalIndependentReview:{path:independent.file,sha256:independent.sha256,reviewer:review.reviewer,reviewedAt:review.reviewedAt,wasActuallyPassed:true},
  candidateSegmentIds:asr.candidateSegmentIds,
  originalBaseFileCount:baseFiles.length,originalIndependentFileCount:independentFiles.length,
  originalEvidencePathsPreserved:true,evidenceSnapshot:evidence,holdInheritance,
  noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,
  pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false,
  limitations:'Only byte-identical frozen speech and completed PCM WAVs inherit the original offline ASR coverage and actually passed independent textual decisions at their unchanged paths. No ASR was rerun, no candidate text or audio was newly perceptually reviewed, and no pending uncertainty is automatically resolved. Historical diagnostic source/model metadata is retained verbatim, not rebound to changed public PDF hashes. This bridge never checks/approves the new PDF, video, visual holds, publication or all pronunciation; the separate layout baseline/actual-video/hold gates remain mandatory.',
 });
}

export async function verifyA18AsrInheritance(certificate,input){
 validateInheritanceCertificateShape(certificate);
 const expected=await createA18AsrInheritance(input);
 check(same(certificate,expected),'certificate does not match current exact original evidence/WAV mapping');
 return expected;
}



// Fixed A18 one-unit ASR evidence bridge; additive, read-only and never a new review.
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
export function createA18EvidenceLedgerForIo(io,oldContext,newContext){
 const files=new Map(),directories=new Map(),profile=oldContext.plan.voiceProfile;
 async function directory(file,{closed=false}={}){
  const st=await io.lstat(file),real=await io.realpath(file);check(regular(st,true)&&real===file,'A18 physical evidence parent differs');
  const row=directories.get(real),id=native(st,true),names=closed?(await io.readdir(file)).sort():null;
  if(row){check(same(row.native,id),'A18 directory identity replaced');if(row.names!==null&&closed)check(same(row.names,names),'A18 directory names changed');if(row.names===null&&closed)row.names=names;}
  else directories.set(real,{path:file,realPath:real,native:id,names});
  return real;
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
  let st;try{st=await io.lstat(dir);}catch(e){if(optional&&e.code==='ENOENT')return [];throw e;}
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
   directories:[...directories.values()].sort((a,b)=>a.realPath.localeCompare(b.realPath))};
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
 return {read,walk,finish,readReferenceClosure};
}
export function assertA18StartedPairs(files){
 check(Array.isArray(files)&&files.every(absolute)&&new Set(files).size===files.length,'A18 ASR tree paths malformed');
 for(const file of files.filter(p=>/started/iu.test(path.basename(p)))){
  check(file.endsWith('.started.json')&&files.includes(file.slice(0,-'.started.json'.length)+'.json'),'A18 unknown or unpaired started recognition remains pending');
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
 assertA18StartedPairs([...baseFiles,...independentFiles]);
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
  schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',policyId:'fixed-A18-one-exact-unit-v1',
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


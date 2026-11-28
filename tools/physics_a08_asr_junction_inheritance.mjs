// UNUSED A08-only fork of frozen 648b; original ASR gates remain intact.
// Only the three pinned original logical/physical confirmation paths are compatible.
// No CLI, writes, subprocesses, inference, network client or listening occurs.
// A returned certificate is NOT a publication/visual/pronunciation approval.
import fs from 'node:fs/promises';
import path from 'node:path';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,CORE_NAMES,sha,same,hashFile,inside,loadProductionPlan,assertPlanUnchanged,validateNarrationBundle,verifyAsrReport} from './full_physics_production_plan.mjs';
import {verifyIndependentAsrReview} from './full_physics_publication_gate.mjs';
import {readPcmWav} from './align_physics_lesson_captions.mjs';
import {physicalRoot} from './prepare_physics_layout_revision.mjs';

export const ASR_INHERITANCE_NAME='inherited_asr_certificate.json';
export const OLD_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const NEW_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const OLD_PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const check=(c,m)=>{if(!c)throw Error('Layout ASR inheritance rejected: '+m);};
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const text=s=>typeof s==='string'&&s.trim().length>0;
const absolute=s=>typeof s==='string'&&s===s.trim()&&!/[\u0000-\u001f]/u.test(s)&&path.isAbsolute(s);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const canonical=o=>sha(Buffer.from(JSON.stringify(o)));
const clone=o=>structuredClone(o);
const sorted=a=>a.slice().sort();
const noErrors=(o,label)=>{for(const k of ['errors','unresolvedErrors'])if(Object.hasOwn(o,k))check(Array.isArray(o[k])&&o[k].length===0,label+'.'+k+' is not empty');};


// A08-only compatibility for the already pinned, preexisting manifest spellings.
// This is not a global alias rule; the original at(), ledger and schema stay unchanged.
export const A08_PINS=Object.freeze({
 rawSpecSha256:'450c1c7802f50f8932f3c0c4b4848534e21e3f31a840ef972fc2e038309ee33f',
 oldVoiceStateSha256:'230a81c4b909380c60fed38feca9cc3b16a5b583b67bee2f3fdb68d5b091fee5',
 confirmationSha256:'1f45293697c017393d45c339eb6f9e9d53e88f3e970dc8850bec01156d0f11eb',
 manifestSha256:'b88493a85fe297e82719faac5c9df95a488ea96c708ebccc296d440c3c5a24cf',
 newPlanSha256:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 frozenOriginalBridgeSha256:'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
});
export const A08_PHYSICAL_OLD_ROOT=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const A08_CLIPS=Object.freeze([
 {id:'p10-01',name:'p10-01_10.3-14.3.wav',wavSha256:'eab0c562d8159e81ae68691fec8640605c11355e46dea489c45cb16e75705137',clipSha256:'028eecfc3859672d7a9a9fae5ffa188dec966d5d97130cb4c66082ca38450815',firstFrame:247200,exclusiveLastFrame:343200},
 {id:'p15-01',name:'p15-01_11.5-16.9.wav',wavSha256:'43cf08543e534b6d855e4c94f6ac60f3ba7b1786c9ed0dec840e5ab7db96042c',clipSha256:'b086a472e1eb8ca0a8b05a3d6605eb6f8b830da9a49a7afa445b3cf045df1bf2',firstFrame:276000,exclusiveLastFrame:405600},
 {id:'p22-01',name:'p22-01_2.8-11.8.wav',wavSha256:'f7e6cf4116a00e976348b772d0c3642e82d144d9e5287666fd518e5006804512',clipSha256:'e3d30de3f734450984a2bb1ee9fbccc3fe24dfcbe804ca793eec319207cad30d',firstFrame:67200,exclusiveLastFrame:283200},
].map(Object.freeze));
const a08Pages=Array.from({length:27},(_,i)=>i+1);
export function assertA08FactoryInput(input){
 check(input?.oldLesson?.courseId==='dawua'&&input.oldLesson.lessonNo===8&&input.newLesson?.courseId==='dawua'&&input.newLesson.lessonNo===8&&same(input.oldLesson.scopePages,a08Pages)&&same(input.newLesson.scopePages,a08Pages),'only original A08/27-page inheritance is supported');
 check(input.oldContext?.root===OLD_ROOT&&input.newContext?.root===NEW_ROOT&&input.oldContext.planSha256===OLD_PLAN_SHA&&input.newContext.planSha256===A08_PINS.newPlanSha256,'only fixed A08 Pi/layout contexts are supported');
 return true;
}
export function qualifyA08ExactAliasPlan({oldContext,spec,rawSpecSha256,oldVoiceStateSha256,confirmationSha256,manifestSha256,m,h,oldPath,clipPath}){
 check(oldContext?.root===OLD_ROOT&&oldContext.rootReal===A08_PHYSICAL_OLD_ROOT,'A08 approved logical/physical root differs');
 check(spec?.courseId==='dawua'&&spec.lessonNo===8&&same(spec.scopePages,a08Pages)&&spec.segments?.length===62&&new Set(spec.segments.map(s=>s.id)).size===62,'A08 exact27/62 scope differs');
 check(rawSpecSha256===A08_PINS.rawSpecSha256&&oldVoiceStateSha256===A08_PINS.oldVoiceStateSha256&&confirmationSha256===A08_PINS.confirmationSha256&&manifestSha256===A08_PINS.manifestSha256,'A08 original raw authority differs');
 const fixed=A08_CLIPS.find(x=>x.id===m?.segmentId);check(fixed&&h?.segmentId===fixed.id&&spec.segments.some(s=>s.id===fixed.id&&s.page===Number(fixed.id.slice(1,3))),'only the three exact original clip IDs are supported');
 const sourceRelative=path.join('dawua','lesson08','audio',fixed.id+'.wav'),clipRelative=path.join('asr_independent','dawua','lesson08','listening_hold_clips',fixed.name);
 const expectedSource=path.join(OLD_ROOT,sourceRelative),expectedClip=path.join(OLD_ROOT,clipRelative),actualSource=path.join(A08_PHYSICAL_OLD_ROOT,sourceRelative),actualClip=path.join(A08_PHYSICAL_OLD_ROOT,clipRelative);
 check(oldPath===expectedSource&&clipPath===expectedClip&&m.sourceAudio===actualSource&&m.clip===actualClip,'unknown A08 alias spelling/pair');
 check(h.clip===clipRelative.split(path.sep).join('/')&&h.confirmed===true&&m.sourceAudioSha256===fixed.wavSha256&&h.sourceAudioSha256===fixed.wavSha256&&m.clipSha256===fixed.clipSha256&&h.clipSha256===fixed.clipSha256&&m.firstFrame===fixed.firstFrame&&m.exclusiveLastFrame===fixed.exclusiveLastFrame,'original A08 clip/source/window binding differs');
 return {id:fixed.id,pairs:[{actual:actualSource,expected:expectedSource,real:actualSource,sha256:fixed.wavSha256},{actual:actualClip,expected:expectedClip,real:actualClip,sha256:fixed.clipSha256}]};
}
export function validateA08AliasObservations(plan,observations){
 check(plan?.pairs?.length===2&&observations?.length===2,'two exact A08 alias observations required');
 for(let i=0;i<2;i++){
  const pair=plan.pairs[i],o=observations[i];
  check(o.actual.path===pair.actual&&o.expected.path===pair.expected,'observed path pair differs');
  for(const r of [o.actual,o.expected])check(r.regular===true&&r.symbolicLink===false&&r.nlink==='1'&&r.realpath===pair.real&&typeof r.dev==='string'&&r.dev&&typeof r.ino==='string'&&r.ino&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&typeof r.mtimeNs==='string','A08 alias is not the exact regular physical file');
  check(o.actual.dev===o.expected.dev&&o.actual.ino===o.expected.ino&&o.actual.bytes===o.expected.bytes&&o.actual.mtimeNs===o.expected.mtimeNs,'A08 aliases do not identify the same native file');
 }
 return true;
}
// Injectable read-only adapter is used only for RAM tests; production supplies fs
// plus the unchanged strict ledger.read. No factory accepts an IO override.
export async function inspectA08ExactAliasPaths(plan,io){
 check(await io.rootReal()===A08_PHYSICAL_OLD_ROOT,'approved tmp junction changed');
 const observations=[];
 for(const pair of plan.pairs){
  const a=await io.observe(pair.actual),b=await io.observe(pair.expected);
  const before={actual:a,expected:b};validateA08AliasObservations({pairs:[pair,pair]},[before,before]);
  for(const p of [pair.actual,pair.expected]){const raw=await io.read(p,pair.sha256);check(Buffer.isBuffer(raw)&&sha(raw)===pair.sha256&&raw.length===a.bytes,'A08 alias bytes/SHA differ');}
  check(same(a,await io.observe(pair.actual))&&same(b,await io.observe(pair.expected)),'A08 alias changed during native read');
  observations.push(before);
 }
 validateA08AliasObservations(plan,observations);check(await io.rootReal()===A08_PHYSICAL_OLD_ROOT,'approved tmp junction changed after alias read');
 return {plan:clone(plan),observations:clone(observations)};
}
export async function recheckA08ExactAliasPaths(proof,io){
 const current=await inspectA08ExactAliasPaths(proof.plan,io);
 check(same(current,proof),'A08 alias native identity changed before final evidence return');return true;
}
function a08AliasIo(oldContext,read){
 return {
  rootReal:async()=>{const real=await physicalRoot(OLD_ROOT);check(real===oldContext.rootReal&&real===A08_PHYSICAL_OLD_ROOT,'fixed approved Pi physical root differs');return real;},
  observe:async p=>{const s=await fs.lstat(p,{bigint:true});return {path:p,realpath:await fs.realpath(p),dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:Number(s.size),mtimeNs:String(s.mtimeNs),regular:s.isFile(),symbolicLink:s.isSymbolicLink()};},
  read:async(p,h)=>read(p,'original-A08-fixed-logical-physical-alias',h),
 };
}

// Pure guards and read-only ledger/verifier helpers support synthetic tests.
export function validateInheritanceContextPair({oldContext,newContext,oldLesson,newLesson}){
 check(at(oldContext?.root,OLD_ROOT)&&at(newContext?.root,NEW_ROOT)&&oldContext.planSha256===OLD_PLAN_SHA&&hash(newContext.planSha256),'fixed roots/plan differ');
 const rev=newContext.plan?.layoutRevision;
 check(rev?.schemaVersion===1&&rev.kind==='pdf-layout-only'&&at(rev.oldRoot,OLD_ROOT)&&at(rev.oldProductionPlanPath,path.join(OLD_ROOT,'production_plan.json'))&&rev.oldProductionPlanSha256===OLD_PLAN_SHA&&same(rev.changedCoreNames,['lesson.pdf'])&&rev.scriptBytesUnchanged===true,'new plan is not the fixed PDF-only revision');
 check(oldContext.plan.productionId===PRODUCTION_ID&&newContext.plan.productionId===PRODUCTION_ID,'production identity differs');
 check(same(oldContext.profile,newContext.profile)&&same(oldContext.plan.voiceProfile,newContext.plan.voiceProfile)&&at(newContext.plan.voiceProfile.path,PROFILE_PATH)&&newContext.plan.voiceProfile.referenceSha256===REFERENCE_SHA,'approved profile/reference differs');
 check(['dawua','dawub'].includes(oldLesson?.courseId)&&Number.isInteger(oldLesson.lessonNo)&&oldLesson.lessonNo>=1&&oldLesson.lessonNo<=20,'only affected A/B lessons are eligible');
 check(!(oldLesson.courseId==='dawua'&&oldLesson.lessonNo===7)&&!(oldLesson.courseId==='dawub'&&oldLesson.lessonNo===1),'unchanged release-selection lesson must retain pi evidence directly');
 check(same(oldContext.plan.lessons.filter(l=>l.courseId===oldLesson.courseId&&l.lessonNo===oldLesson.lessonNo),[oldLesson])&&same(newContext.plan.lessons.filter(l=>l.courseId===newLesson.courseId&&l.lessonNo===newLesson.lessonNo),[newLesson]),'lesson object is not exact plan member');
 const stem='lesson'+String(oldLesson.lessonNo).padStart(2,'0');
 check(at(oldLesson.workDirectory,path.join(OLD_ROOT,oldLesson.courseId,stem))&&at(newLesson.workDirectory,path.join(NEW_ROOT,oldLesson.courseId,stem)),'work directory escaped same lesson');
 check(at(oldLesson.reviewedNarrationFile,path.join(OLD_ROOT,'reviewed_narration',oldLesson.courseId,stem+'.json'))&&at(newLesson.reviewedNarrationFile,path.join(NEW_ROOT,'reviewed_narration',oldLesson.courseId,stem+'.json')),'source-review path differs');
 const expected=clone(oldLesson);expected.workDirectory=newLesson.workDirectory;expected.reviewedNarrationFile=newLesson.reviewedNarrationFile;
 check(hash(newLesson.sourceHashes?.['lesson.pdf']?.sha256)&&newLesson.sourceHashes['lesson.pdf'].sha256!==oldLesson.sourceHashes['lesson.pdf'].sha256,'changed PDF hash missing/not changed');
 expected.sourceHashes['lesson.pdf'].sha256=newLesson.sourceHashes['lesson.pdf'].sha256;
 check(same(expected,newLesson),'layout lesson changed metadata or a non-PDF baseline');
 for(const name of CORE_NAMES)check(at(newLesson.sourceHashes[name].path,oldLesson.sourceHashes[name].path),'source path changed: '+name);
 return true;
}

export function validateExactInheritedScript(oldBytes,newBytes,lesson){
 check(Buffer.isBuffer(oldBytes)&&Buffer.isBuffer(newBytes)&&oldBytes.equals(newBytes),'every raw script byte must be identical');
 const spec=JSON.parse(oldBytes);
 check(spec.fullLesson===true&&spec.courseId===lesson.courseId&&spec.course===lesson.course&&spec.lessonNo===lesson.lessonNo&&same(spec.scopePages,lesson.scopePages),'script identity/pages differ');
 check(Array.isArray(spec.segments)&&spec.segments.length>0,'empty script');
 const ids=new Set();let previous=0;
 for(const s of spec.segments){
  check(typeof s.id==='string'&&/^[A-Za-z0-9_-]+$/u.test(s.id)&&!ids.has(s.id),'unsafe/duplicate ID');ids.add(s.id);
  check(lesson.scopePages.includes(s.page)&&s.page>=previous&&text(s.title)&&text(s.spokenText)&&s.captionText===s.spokenText&&hash(s.sourceNarrationSha256),'segment text/page/title/source differs');
  check([...s.spokenText.replace(/\s/gu,'')].length<=100,'utterance exceeds frozen limit');previous=s.page;
 }
 check(same([...new Set(spec.segments.map(s=>s.page))],lesson.scopePages),'script misses page');
 return spec;
}

export function validateInheritedVoiceState(voice,spec,profile){
 check(voice?.status==='audio_complete'&&voice.specSha===canonical(spec)&&same(voice.profile,profile),'complete voice/canonical script/approved profile required');
 check(same(sorted(Object.keys(voice.segments||{})),sorted(spec.segments.map(s=>s.id))),'missing/foreign voice IDs');
 for(const s of spec.segments)check(voice.segments[s.id]?.status==='completed'&&hash(voice.segments[s.id].sha256),'non-completed/pending voice segment: '+s.id);
 return true;
}

export function inspectInheritedPcm(buffer,segment,entry){
 check(entry?.status==='completed'&&hash(entry.sha256)&&sha(buffer)===entry.sha256,'completed WAV hash differs');
 const w=readPcmWav(buffer);
 check(w.format===1&&w.channels===1&&w.sampleRate===24000&&w.bits===16&&w.byteRate===48000&&w.blockAlign===2&&w.duration>=1&&w.duration<40.7,'requires uncapped mono PCM16 24k WAV');
 let peak=0,power=0;for(let i=0;i<w.data.length;i+=2){const x=w.data.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));power+=x*x;}
 const inspection={format:1,channels:1,sampleRate:24000,byteRate:48000,bits:16,duration:w.duration,peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(power/(w.data.length/2))||1e-12)};
 const charactersPerSecond=segment.spokenText.replace(/[\s，。！？、；：,.!?]/gu,'').length/w.duration;
 check(inspection.rmsDbfs>=-50&&charactersPerSecond>=1&&charactersPerSecond<=11,'silent/unreasonable speech rate');
 for(const [k,v]of Object.entries(inspection))check(Number.isFinite(entry.inspection?.[k])&&Math.abs(entry.inspection[k]-v)<1e-8,'stored PCM statistic drift: '+k);
 check(Number.isFinite(entry.charactersPerSecond)&&Math.abs(entry.charactersPerSecond-charactersPerSecond)<1e-8,'stored character rate drift');
 return {inspection,charactersPerSecond,pcmSha256:sha(w.data),sampleFrames:w.samples};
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

export function validateOptionalOriginalReviewBindings(review,expected){
 for(const [key,value]of Object.entries(expected))if(Object.hasOwn(review,key))check(hash(value)&&review[key]===value,'optional original review binding differs: '+key);
 return true;
}

// Raw formatting is independently supplied, never reconstructed as authority.
export function validateHoldResolution({hold,holdSha256,rawSpecSha256,review,confirmation,confirmationSha256,manifest,spec,wavMappings}){
 check(hash(rawSpecSha256)&&hash(holdSha256)&&review.passed===true&&review.priorHoldPreservedSha256===holdSha256,'existing ASR hold lacks passed-review exact raw binding');
 check(hold.productionId===PRODUCTION_ID&&hold.productionPlanSha256===OLD_PLAN_SHA&&hold.courseId===spec.courseId&&hold.course===spec.course&&hold.lessonNo===spec.lessonNo&&hold.specSha256===rawSpecSha256&&same(hold.scopePages,spec.scopePages),'hold identity/raw script differs');
 return validateHoldBody({hold,holdSha256,review,confirmation,confirmationSha256,manifest,spec,wavMappings,rawSpecSha256});
}

function validateHoldBody({hold,holdSha256,review,confirmation,confirmationSha256,manifest,spec,wavMappings,rawSpecSha256}){
 check(hold.passed===false&&hold.confirmedTtsDefect!==true&&Array.isArray(hold.unresolvedErrors)&&hold.unresolvedErrors.length>0,'unknown hold shape/confirmed defect cannot be inherited');
 check(review.confirmedTtsDefect!==true&&review.directListeningConfirmation?.sha256===confirmationSha256&&hash(confirmationSha256),'hold has no bound direct human confirmation');
 const c=confirmation;
 check(c?.schemaVersion===1&&c.kind==='direct_user_confirmation_of_three_exact_listening_clips'&&c.productionId===PRODUCTION_ID&&c.productionPlanSha256===OLD_PLAN_SHA&&c.courseId===spec.courseId&&c.lessonNo===spec.lessonNo&&c.specSha256===rawSpecSha256&&c.priorHoldSha256===holdSha256,'human confirmation identity/raw source/hold differs');
 check(c.directHumanReplyReceived===true&&c.rootRehashedAllThreeFullWavsAndThreeClipsBeforeRecording===true&&text(c.questionItemId)&&text(c.userAnswerVerbatim)&&c.questionItemId===review.directListeningConfirmation.questionItemId&&c.userAnswerVerbatim===review.directListeningConfirmation.userAnswerVerbatim,'actual direct human reply binding missing');
 noErrors(c,'human confirmation');
 const ids=hold.unresolvedErrors.map(u=>u.segmentId);
 check(ids.length===3&&new Set(ids).size===ids.length&&same(review.resolvedPriorUncertainties?.map(u=>u.segmentId),ids)&&same(c.confirmations?.map(u=>u.segmentId),ids)&&same(manifest?.clips?.map(u=>u.segmentId),ids),'unresolved/confirmed/clip IDs not exactly covered by the three-phrase confirmation schema');
 check(manifest.schemaVersion===1&&manifest.courseId===spec.courseId&&manifest.lessonNo===spec.lessonNo&&manifest.specSha256===rawSpecSha256&&manifest.asrRuns===0&&manifest.ttsCalls===0,'clip manifest identity/scope differs');
 for(let i=0;i<ids.length;i++){
  const u=hold.unresolvedErrors[i],r=review.resolvedPriorUncertainties[i],h=c.confirmations[i],m=manifest.clips[i],wav=wavMappings.find(x=>x.id===ids[i]);
  check(wav&&spec.segments.some(s=>s.id===u.segmentId&&s.page===u.page)&&u.sourceAudioSha256===wav.sha256&&r.sourceAudioSha256===wav.sha256&&h.sourceAudioSha256===wav.sha256&&m.sourceAudioSha256===wav.sha256,'hold/confirmation does not reference same source WAV');
  check(h.confirmed===true&&text(h.confirmedPhrase)&&h.confirmedPhrase===r.confirmedPhrase&&hash(h.clipSha256)&&h.clipSha256===r.clipSha256&&h.clipSha256===m.clipSha256&&text(r.resolution),'one unresolved phrase lacks exact explicit resolution');
  check(m.expectedPhrase===u.expectedPhrase&&m.pcmExactOriginalContiguousFrames===true&&Number.isSafeInteger(m.firstFrame)&&Number.isSafeInteger(m.exclusiveLastFrame)&&m.firstFrame>=0&&m.exclusiveLastFrame>m.firstFrame&&m.exclusiveLastFrame<=wav.sampleFrames,'clip frame range/phrase does not bind original PCM');
 }
 return {kind:'preexisting_exact_phrase_human_confirmation_only',priorHoldSha256:holdSha256,confirmationSha256,segmentIds:ids,wholeLessonListeningClaimed:false,pendingAutomaticallyResolved:false};
}

export function validateInheritanceCertificateShape(c){
 check(c?.schemaVersion===1&&c.kind==='byte-identical-audio-original-asr-evidence-inheritance'&&c.status==='original-passed-asr-evidence-inherited-not-new-inference'&&c.noNewInference===true&&c.noNewListening===true&&c.noNewCandidateReadingClaimed===true&&c.pronunciationVerified===false&&c.captionSemanticAlignmentVerified===false&&c.visualHoldResolutionGranted===false&&c.publicationAuthorized===false&&!Object.hasOwn(c,'passed'),'certificate overclaims review/inference/publication');
 return c;
}

async function reloaded(input){
 const {oldContext,newContext,oldLesson,newLesson}=input;
 validateInheritanceContextPair(input);
 const actualOld=await loadProductionPlan(OLD_ROOT),actualNew=await loadProductionPlan(NEW_ROOT);
 for(const [given,actual]of [[oldContext,actualOld],[newContext,actualNew]])for(const key of ['root','rootReal','planFile','planSha256','plan','profile','inventory'])check(same(given[key],actual[key]),'caller context is not current loaded plan: '+key);
 validateInheritanceContextPair({oldContext:actualOld,newContext:actualNew,oldLesson,newLesson});
 return {oldContext:actualOld,newContext:actualNew,oldLesson,newLesson};
}

// Ledger entries bind original bytes and aliases; nothing is copied or rewritten.
export function createAsrEvidenceLedger(oldContext,newContext){
 const files=new Map(),directories=new Map();
 const profile=oldContext.plan.voiceProfile;
 async function read(file,purpose,expected,{newPrivate=false,externalApproved=false}={}){
  check(absolute(file),'non-absolute evidence path');
  const context=newPrivate?newContext:oldContext;
  // Reject arbitrary absolute/UNC paths before any filesystem operation. This
  // is also the boundary for references discovered in preserved child JSON.
  if(externalApproved)check(at(file,PROFILE_PATH)||at(file,profile.referenceFile),'unapproved external evidence');
  else check(inside(context.root,file)||inside(context.rootReal,file),'evidence escaped its fixed production: '+file);
  const st=await fs.lstat(file),real=await fs.realpath(file);
  check(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'evidence/WAV must be an independent regular file: '+file);
  let base=newPrivate?newContext.rootReal:oldContext.rootReal;
  if(externalApproved){check(at(file,PROFILE_PATH)||at(file,profile.referenceFile),'unapproved external evidence');base=null;}
  else {
   check(inside(base,real),'evidence escaped its fixed production: '+file);
   const logicalBase=inside(context.root,file)?context.root:inside(context.rootReal,file)?context.rootReal:null;
   check(logicalBase&&path.join(base,path.relative(logicalBase,file))===real,'evidence alias/junction escaped its exact physical path: '+file);
  }
  if(base){
   const rel=path.relative(base,real).split(path.sep);let p=base;
   for(const name of rel.slice(0,-1)){p=path.join(p,name);const s=await fs.lstat(p);check(s.isDirectory()&&!s.isSymbolicLink(),'evidence parent is not physical: '+p);}
  }
  const b=await fs.readFile(file),digest=sha(b);if(expected!==undefined)check(hash(expected)&&digest===expected,'evidence SHA differs: '+file);
  const previous=files.get(real);if(previous)check(previous.sha256===digest&&previous.bytes===b.length,'evidence changed during inspection');
  const row=previous||{realPath:real,sha256:digest,bytes:b.length,paths:new Set(),purposes:new Set()};row.paths.add(file);row.purposes.add(purpose);files.set(real,row);return b;
 }
 async function walk(dir,purpose,{optional=false}={}){
  check(absolute(dir)&&(inside(oldContext.root,dir)||inside(oldContext.rootReal,dir)),'ASR folder escaped old production before traversal');
  let st;try{st=await fs.lstat(dir);}catch(e){if(optional&&e.code==='ENOENT')return [];throw e;}
  const real=await fs.realpath(dir);check(st.isDirectory()&&!st.isSymbolicLink()&&inside(oldContext.rootReal,real),'ASR evidence folder must remain physical in old root');
  const names=(await fs.readdir(dir)).sort();directories.set(real,{path:dir,realPath:real,names});const result=[];
  for(const name of names){const file=path.join(dir,name),s=await fs.lstat(file);check(!s.isSymbolicLink(),'symlink in original ASR evidence tree');if(s.isDirectory())result.push(...await walk(file,purpose));else{check(s.isFile(),'unknown original ASR evidence object');await read(file,purpose);result.push(file);}}
  check(files.size<10000,'unbounded ASR evidence tree');return result;
 }
 async function finish(){
  for(const row of files.values())for(const file of row.paths){const st=await fs.lstat(file);check(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&await fs.realpath(file)===row.realPath&&await hashFile(file)===row.sha256,'evidence changed after inspection: '+file);}
  for(const row of directories.values())check(await fs.realpath(row.path)===row.realPath&&same((await fs.readdir(row.path)).sort(),row.names),'ASR evidence tree changed during inspection');
  return {files:[...files.values()].sort((a,b)=>a.realPath.localeCompare(b.realPath)).map(r=>({...r,paths:sorted([...r.paths]),purposes:sorted([...r.purposes])})),directories:[...directories.values()].sort((a,b)=>a.realPath.localeCompare(b.realPath))};
 }
 async function readReferenceClosure(seedFiles){
  const queue=seedFiles.slice(),seen=new Set();
  while(queue.length){
   const file=queue.shift();
   const externalApproved=at(file,PROFILE_PATH)||at(file,profile.referenceFile);
   const b=await read(file,'original-transitive-explicit-evidence',undefined,{externalApproved});
   const real=await fs.realpath(file);if(seen.has(real))continue;seen.add(real);
   check(seen.size<10000,'unbounded explicit evidence closure');
   if(!file.toLowerCase().endsWith('.json'))continue;
   check(b.length<=16*1024*1024,'unbounded evidence JSON');
   for(const e of explicitReviewReferences(JSON.parse(b))){
    const external=at(e.path,PROFILE_PATH)||at(e.path,profile.referenceFile);
    await read(e.path,'original-transitive-explicit-evidence-reference',e.sha256,{externalApproved:external});
    queue.push(e.path);
   }
  }
 }
 return {read,walk,finish,readReferenceClosure};
}

export async function verifyOriginalAsrEvidence(oldContext,oldLesson,spec,rawSpecSha256){
 check(hash(rawSpecSha256)&&await hashFile(path.join(oldLesson.workDirectory,'script.json'))===rawSpecSha256,'old raw script drift before ASR verification');
 const asr=await verifyAsrReport(oldContext,oldLesson,spec);asr.specSha256=rawSpecSha256;
 const independent=await verifyIndependentAsrReview(oldContext,oldLesson,spec,asr);
 check(independent.review.confirmedTtsDefect!==true,'passed review still declares a confirmed TTS defect');
 return {asr,independent};
}

export async function createA08AsrInheritance(input){
 assertA08FactoryInput(input);
 const {oldContext,newContext,oldLesson,newLesson}=await reloaded(input),ledger=createAsrEvidenceLedger(oldContext,newContext),read=ledger.read,aliasIo=a08AliasIo(oldContext,read),aliasProofs=[];
 await read(oldContext.planFile,'old-frozen-plan',OLD_PLAN_SHA);await read(newContext.planFile,'new-frozen-plan',newContext.planSha256,{newPrivate:true});
 await read(oldContext.plan.inventory.path,'old-inventory',oldContext.plan.inventory.sha256);await read(newContext.plan.inventory.path,'new-inventory',newContext.plan.inventory.sha256,{newPrivate:true});
 await read(PROFILE_PATH,'approved-profile',oldContext.plan.voiceProfile.sha256,{externalApproved:true});await read(oldContext.profile.referenceFile,'approved-reference',REFERENCE_SHA,{externalApproved:true});
 const oldScriptPath=path.join(oldLesson.workDirectory,'script.json'),newScriptPath=path.join(newLesson.workDirectory,'script.json');
 const oldScript=await read(oldScriptPath,'old-raw-script'),newScript=await read(newScriptPath,'new-identical-raw-script',sha(oldScript),{newPrivate:true});
 const spec=validateExactInheritedScript(oldScript,newScript,oldLesson),specSha256=sha(oldScript);
 check(specSha256===A08_PINS.rawSpecSha256&&spec.segments.length===62,'fixed A08 raw script/62 segments differ');
 const oldNarrationReviewPath=path.join(oldLesson.workDirectory,'narration_review.json'),newNarrationReviewPath=path.join(newLesson.workDirectory,'narration_review.json');
 const oldReview=await read(oldNarrationReviewPath,'old-narration-review'),oldSource=await read(oldLesson.reviewedNarrationFile,'old-full-page-source-review');
 const newReview=await read(newNarrationReviewPath,'new-byte-identical-narration-review',sha(oldReview),{newPrivate:true}),newSource=await read(newLesson.reviewedNarrationFile,'new-byte-identical-source-review',sha(oldSource),{newPrivate:true});
 validateNarrationBundle(oldContext,oldLesson,oldScript,oldReview,oldSource);validateNarrationBundle(newContext,newLesson,newScript,newReview,newSource);
 const oldVoicePath=path.join(oldLesson.workDirectory,'voice_state.json'),newVoicePath=path.join(newLesson.workDirectory,'voice_state.json');
 const oldVoiceBytes=await read(oldVoicePath,'old-completed-voice-state'),newVoiceBytes=await read(newVoicePath,'new-imported-completed-voice-state',undefined,{newPrivate:true});
 check(sha(oldVoiceBytes)===A08_PINS.oldVoiceStateSha256,'fixed A08 original voice checkpoint differs');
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
 await read(independent.file,'original-actual-independent-ASR-review',independent.sha256);
 for(const e of explicitReviewReferences(review))await read(e.path,'original-explicit-review-evidence',e.sha256,{externalApproved:at(e.path,PROFILE_PATH)||at(e.path,oldContext.profile.referenceFile)});
 const baseFiles=await ledger.walk(path.join(oldLesson.workDirectory,'local_asr'),'original-base-ASR-complete-tree');
 const independentDirectory=path.join(OLD_ROOT,'asr_independent',oldLesson.courseId,'lesson'+String(oldLesson.lessonNo).padStart(2,'0'));
 const independentFiles=await ledger.walk(independentDirectory,'original-small-window-audit-started-clip-tree',{optional:true});
 for(const file of independentFiles.filter(p=>p.endsWith('.started.json'))){const result=file.slice(0,-'.started.json'.length)+'.json';check(independentFiles.includes(result),'pending independent recognition must not be resolved by layout inheritance: '+file);}
 let holdInheritance={kind:'no-original-asr-hold',pendingAutomaticallyResolved:false};
 const holdPath=path.join(oldLesson.workDirectory,'asr_review_hold.json');
 let holdBytes;try{holdBytes=await read(holdPath,'original-ASR-hold-preserved');}catch(e){if(e.code!=='ENOENT')throw e;}
 if(holdBytes){
  const hold=JSON.parse(holdBytes),holdSha256=sha(holdBytes),confirmationRef=review.directListeningConfirmation;
  check(confirmationRef&&absolute(confirmationRef.path)&&hash(confirmationRef.sha256),'unresolved original ASR hold blocks inheritance');
  const confirmation=JSON.parse(await read(confirmationRef.path,'original-exact-human-phrase-confirmation',confirmationRef.sha256));
  check(absolute(confirmation.clipManifest)||typeof confirmation.clipManifest==='string'&&!path.isAbsolute(confirmation.clipManifest),'invalid relative clip manifest');
  const manifestPath=path.resolve(OLD_ROOT,confirmation.clipManifest),manifestBytes=await read(manifestPath,'original-human-confirmation-clip-manifest',confirmation.clipManifestSha256),manifest=JSON.parse(manifestBytes);
  holdInheritance=validateHoldResolution({hold,holdSha256,rawSpecSha256:specSha256,review,confirmation,confirmationSha256:confirmationRef.sha256,manifest,spec,wavMappings});
  const coverageReal=new Set(await Promise.all(review.coverageEvidence.map(e=>fs.realpath(e.path))));
  for(const file of [holdPath,confirmationRef.path,manifestPath])check(coverageReal.has(await fs.realpath(file)),'passed review does not explicitly preserve hold/confirmation/manifest evidence');
  for(const m of manifest.clips){
   const h=confirmation.confirmations.find(x=>x.segmentId===m.segmentId),oldPath=wavMappings.find(x=>x.id===m.segmentId).oldPath,clipPath=path.resolve(OLD_ROOT,h.clip);
   const aliasPlan=qualifyA08ExactAliasPlan({oldContext,spec,rawSpecSha256:specSha256,oldVoiceStateSha256:sha(oldVoiceBytes),confirmationSha256:confirmationRef.sha256,manifestSha256:sha(manifestBytes),m,h,oldPath,clipPath});
   aliasProofs.push(await inspectA08ExactAliasPaths(aliasPlan,aliasIo));
   const clipBytes=await read(clipPath,'original-exact-confirmed-PCM-clip',m.clipSha256),sourceBytes=await read(oldPath,'original-human-clip-source-WAV',m.sourceAudioSha256),clip=readPcmWav(clipBytes),source=readPcmWav(sourceBytes);
   check(clip.format===1&&clip.channels===1&&clip.sampleRate===24000&&clip.bits===16&&clip.data.equals(source.data.subarray(m.firstFrame*2,m.exclusiveLastFrame*2))&&sha(clip.data)===m.pcmSha256,'human confirmation clip is not exact contiguous original PCM');
   check(coverageReal.has(await fs.realpath(clipPath)),'confirmed clip absent from actual passed-review coverage');
  }
 }
 await ledger.readReferenceClosure([...baseFiles,...independentFiles,independent.file,...(holdBytes?[holdPath]:[])]);
 // Re-run only read-only checks after collecting raw result trees, so changing
 // a non-candidate per-segment JSON between first verification and snapshot
 // cannot turn unverified later bytes into inherited evidence.
 const finalOriginal=await verifyOriginalAsrEvidence(oldContext,oldLesson,spec,specSha256);
 check(finalOriginal.independent.sha256===independent.sha256&&same(finalOriginal.asr,asr),'original ASR/review changed while binding evidence');
 await assertPlanUnchanged(oldContext);await assertPlanUnchanged(newContext);
 const evidence=await ledger.finish();
 check(same(aliasProofs.map(p=>p.plan.id),A08_CLIPS.map(x=>x.id)),'all three original A08 alias proofs are required');
 for(const proof of aliasProofs)await recheckA08ExactAliasPaths(proof,aliasIo);
 return validateInheritanceCertificateShape({
  schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',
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

export async function verifyA08AsrInheritance(certificate,input){
 validateInheritanceCertificateShape(certificate);
 const expected=await createA08AsrInheritance(input);
 check(same(certificate,expected),'certificate does not match current exact original evidence/WAV mapping');
 return expected;
}

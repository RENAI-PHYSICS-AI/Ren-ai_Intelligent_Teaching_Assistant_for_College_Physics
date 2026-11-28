// Read-only ASR evidence bridge for the separate, fixed PDF-layout revision.
// No CLI, writes, subprocesses, inference, network client or listening occurs.
// A returned certificate is NOT a publication/visual/pronunciation approval.
import fs from 'node:fs/promises';
import path from 'node:path';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,CORE_NAMES,sha,same,hashFile,inside,loadProductionPlan,assertPlanUnchanged,validateNarrationBundle,verifyAsrReport} from './full_physics_production_plan.mjs';
import {verifyIndependentAsrReview} from './full_physics_publication_gate.mjs';
import {readPcmWav} from './align_physics_lesson_captions.mjs';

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

export async function createAsrInheritance(input){
 const {oldContext,newContext,oldLesson,newLesson}=await reloaded(input),ledger=createAsrEvidenceLedger(oldContext,newContext),read=ledger.read;
 await read(oldContext.planFile,'old-frozen-plan',OLD_PLAN_SHA);await read(newContext.planFile,'new-frozen-plan',newContext.planSha256,{newPrivate:true});
 await read(oldContext.plan.inventory.path,'old-inventory',oldContext.plan.inventory.sha256);await read(newContext.plan.inventory.path,'new-inventory',newContext.plan.inventory.sha256,{newPrivate:true});
 await read(PROFILE_PATH,'approved-profile',oldContext.plan.voiceProfile.sha256,{externalApproved:true});await read(oldContext.profile.referenceFile,'approved-reference',REFERENCE_SHA,{externalApproved:true});
 const oldScriptPath=path.join(oldLesson.workDirectory,'script.json'),newScriptPath=path.join(newLesson.workDirectory,'script.json');
 const oldScript=await read(oldScriptPath,'old-raw-script'),newScript=await read(newScriptPath,'new-identical-raw-script',sha(oldScript),{newPrivate:true});
 const spec=validateExactInheritedScript(oldScript,newScript,oldLesson),specSha256=sha(oldScript);
 const oldNarrationReviewPath=path.join(oldLesson.workDirectory,'narration_review.json'),newNarrationReviewPath=path.join(newLesson.workDirectory,'narration_review.json');
 const oldReview=await read(oldNarrationReviewPath,'old-narration-review'),oldSource=await read(oldLesson.reviewedNarrationFile,'old-full-page-source-review');
 const newReview=await read(newNarrationReviewPath,'new-byte-identical-narration-review',sha(oldReview),{newPrivate:true}),newSource=await read(newLesson.reviewedNarrationFile,'new-byte-identical-source-review',sha(oldSource),{newPrivate:true});
 validateNarrationBundle(oldContext,oldLesson,oldScript,oldReview,oldSource);validateNarrationBundle(newContext,newLesson,newScript,newReview,newSource);
 const oldVoicePath=path.join(oldLesson.workDirectory,'voice_state.json'),newVoicePath=path.join(newLesson.workDirectory,'voice_state.json');
 const oldVoiceBytes=await read(oldVoicePath,'old-completed-voice-state'),newVoiceBytes=await read(newVoicePath,'new-imported-completed-voice-state',undefined,{newPrivate:true});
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
   check(at(m.sourceAudio,oldPath)&&at(m.clip,clipPath),'human clip paths differ from exact original source');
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

export async function verifyAsrInheritance(certificate,input){
 validateInheritanceCertificateShape(certificate);
 const expected=await createAsrInheritance(input);
 check(same(certificate,expected),'certificate does not match current exact original evidence/WAV mapping');
 return expected;
}

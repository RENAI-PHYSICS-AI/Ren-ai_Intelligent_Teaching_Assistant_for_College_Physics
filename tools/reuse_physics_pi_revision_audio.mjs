// Exact, local-only WAV import into the separately frozen 2/A/B pi revision.
// This is not a TTS client and never rebinds an existing live checkpoint.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadProductionPlan, lessonNarrationReadiness, assertPlanUnchanged, sha, same, hashFile, CORE_NAMES} from './full_physics_production_plan.mjs';
import {readPcmWav} from './align_physics_lesson_captions.mjs';
import {buildPiBundle} from './prepare_physics_pi_revision.mjs';

export const OLD_ROOT = path.resolve('tmp/physics_teacher_voice_full_2ab_20261024');
export const NEW_ROOT = path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const OLD_PLAN_SHA = 'c8f76a814d1c360da57699b35f9bd20f248ef5ef55835cd3ab48bcd305c27599';
export const PENDING_AUTHORIZATION_SHA = 'ab2524beac834e059efbc4a90f3e385d138f1b5b87775f126152b95a3564a12b';
const PENDING_AUTHORIZATION_FILE = path.join(OLD_ROOT,'pi_authorized_pending_regeneration.json');
const APPROVED_REFERENCE_SHA = 'ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e';
const APPROVED_PENDING_EVENT = '1954b287a26d4400a0769de04a81fea5';
const SELF = fileURLToPath(import.meta.url);
const POLICY = {from:'圆周率', to:'派', replacement:'literal-replaceAll'};
const COURSES = {dawu2:['大学物理2',16], dawua:['大学物理A',20], dawub:['大学物理B',20]};
const bytes = o => Buffer.from(JSON.stringify(o,null,2)+'\n');
const canonicalSha = o => sha(Buffer.from(JSON.stringify(o)));
const validSha = s => typeof s === 'string' && /^[0-9a-f]{64}$/u.test(s);
const at = (a,b) => typeof a === 'string' && path.isAbsolute(a) && path.resolve(a) === path.resolve(b);
const required = (c,m) => {if(!c)throw Error('Pi audio import rejected: '+m);};
const clone = o => structuredClone(o);

export function parseArguments(args) {
 required(args.every(a=>/^--root=.+$/u.test(a)||/^--course=(dawu2|dawua|dawub)$/u.test(a)||/^--lesson=[0-9]+$/u.test(a)), 'unknown/invalid argument');
 for(const key of ['root','course','lesson'])required(args.filter(a=>a.startsWith('--'+key+'=')).length===1,'exactly one --'+key+' required');
 const get = key => args.find(a=>a.startsWith('--'+key+'=')).slice(key.length+3);
 const rawRoot=get('root'), course=get('course'), lesson=Number(get('lesson'));
 required(rawRoot===rawRoot.trim()&&!/[\u0000-\u001f]/u.test(rawRoot)&&path.resolve(rawRoot)===NEW_ROOT,'only the fixed new pi production root is allowed');
 required(COURSES[course]&&Number.isInteger(lesson)&&lesson>=1&&lesson<=COURSES[course][1], 'course/lesson outside 2/A/B scope');
 return {root:NEW_ROOT,course,lesson};
}

export function validateImportContexts(oldContext,newContext) {
 required(at(oldContext.root,OLD_ROOT)&&at(newContext.root,NEW_ROOT),'production context escaped fixed old/new roots');
 required(oldContext.planSha256===OLD_PLAN_SHA,'old production plan bytes changed');
 const rev=newContext.plan.pronunciationRevision;
 required(rev?.schemaVersion===1&&same(rev.policy,POLICY)&&at(rev.oldRoot,OLD_ROOT)&&at(rev.oldProductionPlanPath,path.join(OLD_ROOT,'production_plan.json'))&&rev.oldProductionPlanSha256===OLD_PLAN_SHA&&rev.approval==='user-requested-pi-pronunciation','new plan is not the explicitly approved pi revision');
 required(same(oldContext.profile,newContext.profile)&&oldContext.plan.voiceProfile.sha256===newContext.plan.voiceProfile.sha256,'approved profile/reference differs between plans');
}

export function validateVoiceSnapshot(voice,spec,profile) {
 required(voice.specSha===canonicalSha(spec)&&same(voice.profile,profile),'old voice checkpoint canonical spec/profile binding differs');
 required(voice.segments&&Object.keys(voice.segments).every(id=>spec.segments.some(s=>s.id===id)),'old checkpoint contains foreign IDs');
}

export function reusableSourceStatus(entry) {
 if(!entry||entry.status==='prepared'&&!entry.eventId&&!entry.result&&!entry.startedAt)return 'not-completed';
 required(entry.status==='completed','matching old speech has an unresolved request/checkpoint; inspect before any new submission');
 return 'completed';
}

export function validatePendingAuthorization(approval,rawSha,{courseId,lessonNo,segmentId,entry}) {
 required(rawSha===PENDING_AUTHORIZATION_SHA,'unknown regeneration authorization bytes');
 required(courseId==='dawua'&&lessonNo===2&&segmentId==='p25-01'&&entry?.status!=='completed'&&entry?.eventId===APPROVED_PENDING_EVENT,'authorization does not apply to this exact old pending segment/event');
 required(approval.schemaVersion===1&&approval.productionId==='physics-full-2ab-20261024'&&approval.sourcePlanSha256===OLD_PLAN_SHA&&approval.approvedBy==='human_user_explicit_reply'&&approval.userReply==='允许，仅重新生成这一段','explicit human single-segment authorization missing');
 required(approval.courseId===courseId&&approval.lessonNo===lessonNo&&approval.segmentId===segmentId&&approval.oldEventId===entry.eventId&&at(approval.oldRoot,OLD_ROOT)&&at(approval.newRoot,NEW_ROOT),'authorization identity/root differs');
 required(approval.previousOutcomeStillUnknown===true&&approval.oldEventRecordMayBeDeleted===false&&approval.approvedReferenceSha256===APPROVED_REFERENCE_SHA,'authorization weakened unknown-event/reference preservation');
 return {authorizationFile:PENDING_AUTHORIZATION_FILE,authorizationSha256:rawSha,courseId,lessonNo,segmentId,oldEventId:entry.eventId,oldCheckpointEntry:clone(entry),previousOutcomeStillUnknown:true,maximumNewGenerations:1,oldEventRecordPreserved:true};
}

// Pure structural guard, also used by the isolated synthetic tests. All real
// on-disk plan/review/source/profile checks are mandatory in main() below.
export function validateExactRevisionPair(oldSpec,newSpec) {
 required(oldSpec.courseId in COURSES && newSpec.courseId===oldSpec.courseId && oldSpec.course===COURSES[oldSpec.courseId][0] && newSpec.course===oldSpec.course,'cross-course revision');
 required(Number.isInteger(oldSpec.lessonNo)&&oldSpec.lessonNo>=1&&oldSpec.lessonNo<=COURSES[oldSpec.courseId][1]&&newSpec.lessonNo===oldSpec.lessonNo,'cross-lesson revision');
 required(Array.isArray(oldSpec.segments)&&oldSpec.segments.length>0&&Array.isArray(newSpec.segments)&&newSpec.segments.length===oldSpec.segments.length,'segment count differs');
 const oldMeta=clone(oldSpec),newMeta=clone(newSpec); delete oldMeta.segments; delete newMeta.segments;
 required(same(oldMeta,newMeta),'revision changed non-speech spec metadata');
 const ids=new Set(), decisions=[];
 for(let i=0;i<oldSpec.segments.length;i++){
  const a=oldSpec.segments[i],b=newSpec.segments[i];
  required(typeof a.id==='string'&&/^[A-Za-z0-9_-]+$/u.test(a.id)&&!ids.has(a.id),'unsafe/duplicate old segment ID'); ids.add(a.id);
  required(a.id===b.id&&a.page===b.page&&a.title===b.title&&validSha(a.sourceNarrationSha256)&&a.sourceNarrationSha256===b.sourceNarrationSha256,'ID/page/title/source narration drift');
  required(typeof a.spokenText==='string'&&a.spokenText.trim()&&a.captionText===a.spokenText&&b.captionText===b.spokenText,'empty or divergent caption text');
  required(b.spokenText===a.spokenText.replaceAll(POLICY.from,POLICY.to),'speech change is not the exact approved literal replacement');
  required([...b.spokenText.replace(/\s/gu,'')].length<=100,'new utterance exceeds 100 nonwhite characters');
  const am=clone(a),bm=clone(b);delete am.spokenText;delete am.captionText;delete bm.spokenText;delete bm.captionText;
  required(same(am,bm),'other segment metadata changed');
  decisions.push({id:b.id,page:b.page,unchanged:a.spokenText===b.spokenText});
 }
 return decisions;
}

export function inspectReusablePcm(buffer,segment,entry) {
 required(entry?.status==='completed'&&validSha(entry.sha256)&&sha(buffer)===entry.sha256,'old WAV not completed or SHA differs');
 const w=readPcmWav(buffer);
 required(w.format===1&&w.channels===1&&w.sampleRate===24000&&w.bits===16&&w.byteRate===48000&&w.blockAlign===2,'expected mono 24k PCM16');
 required(w.duration>=1&&w.duration<40.7,'WAV duration is too short or at the rejected ceiling');
 let peak=0,power=0;
 for(let i=0;i<w.data.length;i+=2){const x=w.data.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));power+=x*x;}
 const stats={format:1,channels:1,sampleRate:24000,byteRate:48000,bits:16,duration:w.duration,peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(power/(w.data.length/2))||1e-12)};
 const cps=segment.spokenText.replace(/[\s，。！？、；：,.!?]/gu,'').length/w.duration;
 required(stats.rmsDbfs>=-50&&cps>=1&&cps<=11,'WAV sanity/rate check failed');
 for(const [k,v]of Object.entries(stats))required(Number.isFinite(entry.inspection?.[k])&&Math.abs(entry.inspection[k]-v)<1e-8,'old WAV inspection differs: '+k);
 required(Number.isFinite(entry.charactersPerSecond)&&Math.abs(entry.charactersPerSecond-cps)<1e-8,'old characters-per-second differs');
 return {inspection:stats,charactersPerSecond:cps};
}

export function validateIndependentFileStat(st,file='fixture') {
 required(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'file must be a regular independent file: '+file);
}
async function regular(file) {
 const st=await fs.lstat(file);validateIndependentFileStat(st,file);
 return st;
}
async function directory(file) {
 const st=await fs.lstat(file);required(st.isDirectory()&&!st.isSymbolicLink(),'directory cannot be a symlink/junction: '+file);
}
async function maybeBytes(file) {
 try{await regular(file);return await fs.readFile(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
// Independent byte copy, never a link. Existing different bytes or linked files
// fail closed; exact identical output is the only permitted local resumption.
export async function copyIndependentWav(file,buffer) {
 try{await fs.writeFile(file,buffer,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;required((await fs.readFile(file)).equals(buffer),'existing destination WAV has different bytes: '+file);}
 await regular(file);required((await fs.readFile(file)).equals(buffer),'destination WAV changed after copy: '+file);
}
export async function writeExclusiveExact(file,buffer) {
 try{await fs.writeFile(file,buffer,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;await regular(file);required((await fs.readFile(file)).equals(buffer),'existing checkpoint/receipt is not exactly idempotent: '+file);}
 await regular(file);required((await fs.readFile(file)).equals(buffer),'checkpoint/receipt changed during write: '+file);
}

export function validateExistingImportState(existingState,expectedState) {
 if(!existingState)return;
 const state=JSON.parse(existingState);
 required(state.status==='prepared'&&Object.values(state.segments||{}).every(e=>!e.eventId&&!e.result&&!e.startedAt),'new checkpoint has begun remote production');
 required(existingState.equals(expectedState),'new checkpoint is not an exact prior import');
}

export function buildImportedEntry({oldEntry,oldSegment,newSegment,audioPath,oldWork,oldSpecRawSha256,oldVoiceStateSha256,oldCanonicalSpecSha256,importedAt}) {
 required(oldEntry.status==='completed'&&oldSegment.spokenText===newSegment.spokenText&&oldSegment.captionText===newSegment.captionText&&oldSegment.id===newSegment.id&&oldSegment.page===newSegment.page&&oldSegment.title===newSegment.title&&oldSegment.sourceNarrationSha256===newSegment.sourceNarrationSha256,'cannot import a changed or incomplete segment');
 return {status:'completed',audioPath,sha256:oldEntry.sha256,inspection:clone(oldEntry.inspection),charactersPerSecond:oldEntry.charactersPerSecond,transcriptVerified:false,
  completedAt:oldEntry.completedAt,importedAt,
  reuse:{method:'independent-copy-exact-spoken-caption-source-identity-and-approved-profile',sourceWorkDirectory:oldWork,sourceSegmentId:oldSegment.id,sourceSpecRawSha256:oldSpecRawSha256,sourceCanonicalSpecSha256:oldCanonicalSpecSha256,sourceVoiceStateSha256:oldVoiceStateSha256,sourceEntrySha256:canonicalSha(oldEntry),sourceAudioSha256:oldEntry.sha256,oldCheckpointEntry:clone(oldEntry)}};
}

export async function main(args=process.argv.slice(2)) {
 const opt=parseArguments(args),oldContext=await loadProductionPlan(OLD_ROOT),newContext=await loadProductionPlan(NEW_ROOT);
 validateImportContexts(oldContext,newContext);
 const oldLesson=oldContext.plan.lessons.find(l=>l.courseId===opt.course&&l.lessonNo===opt.lesson),newLesson=newContext.plan.lessons.find(l=>l.courseId===opt.course&&l.lessonNo===opt.lesson);
 required(oldLesson&&newLesson&&same(oldLesson.sourceHashes,newLesson.sourceHashes),'old/new lesson public source baselines differ');
 const oldReady=await lessonNarrationReadiness(oldContext,oldLesson),newReady=await lessonNarrationReadiness(newContext,newLesson);
 required(oldReady.ready&&newReady.ready,'old/new frozen narration review is not ready');
 const oldFiles={spec:await fs.readFile(path.join(oldLesson.workDirectory,'script.json')),narrationReview:await fs.readFile(path.join(oldLesson.workDirectory,'narration_review.json')),sourceReview:await fs.readFile(oldLesson.reviewedNarrationFile)};
 const deltaFile=path.join(OLD_ROOT,'pi_revision_reviews',opt.course,`lesson${String(opt.lesson).padStart(2,'0')}.json`);
 await regular(deltaFile);
 const deltaReal=await fs.realpath(deltaFile),oldReal=await fs.realpath(OLD_ROOT),deltaRelative=path.relative(oldReal,deltaReal);
 required(deltaRelative&&!deltaRelative.startsWith('..'+path.sep)&&deltaRelative!=='..'&&!path.isAbsolute(deltaRelative),'delta review resolved outside original private root');
 const deltaBytes=await fs.readFile(deltaFile),expectedBundle=buildPiBundle(oldContext,oldLesson,newContext,newLesson,oldFiles,deltaBytes,deltaFile);
 for(const [file,expected]of [[path.join(newLesson.workDirectory,'script.json'),expectedBundle.spec],[path.join(newLesson.workDirectory,'narration_review.json'),expectedBundle.narrationReview],[newLesson.reviewedNarrationFile,expectedBundle.sourceReview]])required((await fs.readFile(file)).equals(expected),'new frozen file is not exact reviewed pi migration: '+file);
 const decisions=validateExactRevisionPair(oldReady.spec,newReady.spec),work=newLesson.workDirectory,oldWork=oldLesson.workDirectory;
 await directory(work);await directory(oldWork);
 const oldVoicePath=path.join(oldWork,'voice_state.json'),oldVoiceBytes=await maybeBytes(oldVoicePath),oldVoice=oldVoiceBytes?JSON.parse(oldVoiceBytes):null;
 if(oldVoice)validateVoiceSnapshot(oldVoice,oldReady.spec,newContext.profile);
 const receiptPath=path.join(work,'audio_reuse_receipt.json'),statePath=path.join(work,'voice_state.json');
 const previousReceiptBytes=await maybeBytes(receiptPath),previousReceipt=previousReceiptBytes?JSON.parse(previousReceiptBytes):null;
 const oldStateHash=oldVoiceBytes?sha(oldVoiceBytes):null;
 if(previousReceipt)required(previousReceipt.oldVoiceStateSha256===oldStateHash&&previousReceipt.newSpecRawSha256===newReady.specSha256,'old snapshot/new script changed after an exclusive import receipt');
 const importedAt=previousReceipt?.importedAt??new Date().toISOString();
 required(typeof importedAt==='string'&&Number.isFinite(Date.parse(importedAt)),'invalid import timestamp');
 const state={specSha:canonicalSha(newReady.spec),profile:clone(newContext.profile),createdAt:importedAt,status:'prepared',segments:{},cloudServiceCalled:false,
  audioImport:{method:'approved-pi-revision-exact-local-wav-copy',receiptPath,oldProductionRoot:OLD_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,oldVoiceStateSha256:oldStateHash,remoteTtsCalls:0}};
 const imports=[],skipped=[],wavCopies=[],ledger=new Map(),authorizedPending=[];
 async function snapshot(file,expected) {
  await regular(file);const b=await fs.readFile(file),h=sha(b);if(expected)required(h===expected,'input changed before snapshot: '+file);ledger.set(file,h);return b;
 }
 for(const [context,lesson,ready]of [[oldContext,oldLesson,oldReady],[newContext,newLesson,newReady]]){
  await snapshot(context.planFile,context.planSha256);await snapshot(context.plan.inventory.path,context.plan.inventory.sha256);
  await snapshot(path.join(lesson.workDirectory,'script.json'),ready.specSha256);
  await snapshot(path.join(lesson.workDirectory,'narration_review.json'),sha(context===oldContext?oldFiles.narrationReview:expectedBundle.narrationReview));
  await snapshot(lesson.reviewedNarrationFile,ready.sourceReviewSha256);
  for(const name of CORE_NAMES)await snapshot(lesson.sourceHashes[name].path,lesson.sourceHashes[name].sha256);
 }
 await snapshot(newContext.plan.voiceProfile.path,newContext.plan.voiceProfile.sha256);
 await snapshot(newContext.profile.referenceFile,newContext.profile.referenceSha256);
 await snapshot(deltaFile,sha(deltaBytes));
 if(oldVoiceBytes){required((await snapshot(oldVoicePath)).equals(oldVoiceBytes),'old checkpoint was being written');}
 for(const [id,e]of Object.entries(oldVoice?.segments||{}))if(e.status!=='completed'&&(e.status==='submitting'||e.eventId||e.result||e.startedAt)){
  const authBytes=await snapshot(PENDING_AUTHORIZATION_FILE,PENDING_AUTHORIZATION_SHA);
  authorizedPending.push(validatePendingAuthorization(JSON.parse(authBytes),sha(authBytes),{courseId:opt.course,lessonNo:opt.lesson,segmentId:id,entry:e}));
 }
 state.provenance={authorizedPendingRegenerations:authorizedPending};
 for(let i=0;i<decisions.length;i++){
  const d=decisions[i],a=oldReady.spec.segments[i],b=newReady.spec.segments[i],e=oldVoice?.segments[d.id];
  const target=path.join(work,'audio',d.id+'.wav');
  if(authorizedPending.some(p=>p.segmentId===d.id)){
   required(!await maybeBytes(target),'authorized pending regeneration already has destination audio; no second generation permitted');
   skipped.push({id:d.id,page:d.page,reason:'explicit-human-one-segment-pending-regeneration',authorizationSha256:PENDING_AUTHORIZATION_SHA,oldEventId:APPROVED_PENDING_EVENT});continue;
  }
  if(!d.unchanged){
   required(!await maybeBytes(target),'changed speech already has a destination WAV; never overwrite or silently reuse');
   skipped.push({id:d.id,page:d.page,reason:'approved-pi-replacement-changed-spoken-text'});continue;
  }
  if(reusableSourceStatus(e)==='not-completed'){required(!await maybeBytes(target),'uncompleted source has an unexplained destination WAV');skipped.push({id:d.id,page:d.page,reason:'source-not-yet-completed'});continue;}
  const oldAudio=path.join(oldWork,'audio',d.id+'.wav');await directory(path.dirname(oldAudio));
  required(path.dirname(await fs.realpath(oldAudio))===await fs.realpath(path.join(oldWork,'audio')),'old canonical audio path escaped exact old lesson');
  const wav=await snapshot(oldAudio,e.sha256),stats=inspectReusablePcm(wav,a,e);
  const imported=buildImportedEntry({oldEntry:e,oldSegment:a,newSegment:b,audioPath:target,oldWork,oldSpecRawSha256:oldReady.specSha256,oldVoiceStateSha256:oldStateHash,oldCanonicalSpecSha256:oldVoice.specSha,importedAt});
  imported.inspection=stats.inspection;imported.charactersPerSecond=stats.charactersPerSecond;
  state.segments[d.id]=imported;wavCopies.push({file:target,bytes:wav});
  imports.push({id:d.id,page:d.page,audioSha256:e.sha256,sourceAudioPath:oldAudio,destinationAudioPath:target,sourceEntrySha256:canonicalSha(e),spokenTextSha256:sha(Buffer.from(b.spokenText)),captionTextSha256:sha(Buffer.from(b.captionText)),sourceNarrationSha256:b.sourceNarrationSha256});
 }
 // Existing events, downloaded results, live/rebound state, or merely different
 // bytes are never overwritten, even if a canonical spec happens to match.
 const stateBytes=bytes(state),existingState=await maybeBytes(statePath);
 validateExistingImportState(existingState,stateBytes);
 const receipt={schemaVersion:1,method:'approved-pi-revision-exact-local-wav-copy',course:newLesson.course,courseId:opt.course,lessonNo:opt.lesson,scopePages:newLesson.scopePages,
  oldRoot:OLD_ROOT,newRoot:NEW_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,newProductionPlanSha256:newContext.planSha256,
  oldSpecRawSha256:oldReady.specSha256,newSpecRawSha256:newReady.specSha256,oldCanonicalSpecSha256:canonicalSha(oldReady.spec),newCanonicalSpecSha256:state.specSha,
  oldVoiceStateSha256:oldStateHash,oldSourceReviewSha256:oldReady.sourceReviewSha256,newSourceReviewSha256:newReady.sourceReviewSha256,
  approvedProfileSha256:newContext.plan.voiceProfile.sha256,approvedReferenceSha256:newContext.profile.referenceSha256,
  importedAt,imports,skipped,importedSegments:imports.length,expectedSegments:newReady.spec.segments.length,newVoiceStateSha256:sha(stateBytes),
  authorizationProvenance:authorizedPending,originalVoiceStateSnapshotFile:oldVoiceBytes?path.join(work,'reused_source_voice_state_snapshot.json'):null,
  protectedInputs:[...ledger].map(([file,sha256])=>({file,sha256})),remoteTtsCalls:0,networkCalls:0,publicWrites:0,createdTimeline:false,createdAsrApproval:false,createdVisualApproval:false};
 const receiptBytes=bytes(receipt);if(previousReceiptBytes)required(previousReceiptBytes.equals(receiptBytes),'existing receipt is not exactly idempotent');
 // Preflight every possible output collision before creating any WAV bytes.
 for(const item of wavCopies){const prior=await maybeBytes(item.file);if(prior)required(prior.equals(item.bytes),'existing destination WAV has different bytes: '+item.file);}
 if(oldVoiceBytes){const prior=await maybeBytes(path.join(work,'reused_source_voice_state_snapshot.json'));if(prior)required(prior.equals(oldVoiceBytes),'old source checkpoint snapshot collision');}
 await assertPlanUnchanged(oldContext);await assertPlanUnchanged(newContext);
 for(const [file,h]of ledger)required(await hashFile(file)===h,'protected input changed before copy: '+file);
 await fs.mkdir(path.join(work,'audio'),{recursive:true});await directory(path.join(work,'audio'));
 required(path.dirname(await fs.realpath(path.join(work,'audio')))===await fs.realpath(work),'destination audio directory escaped exact new lesson');
 for(const item of wavCopies)await copyIndependentWav(item.file,item.bytes);
 for(const [file,h]of ledger)required(await hashFile(file)===h,'protected input changed during copy; no checkpoint approved: '+file);
 // Receipt first permits exact resumption after interruption without claiming
 // generation. Neither fixed file can be replaced with a different snapshot.
 if(oldVoiceBytes)await writeExclusiveExact(path.join(work,'reused_source_voice_state_snapshot.json'),oldVoiceBytes);
 await writeExclusiveExact(receiptPath,receiptBytes);await writeExclusiveExact(statePath,stateBytes);
 console.log(JSON.stringify({courseId:opt.course,lessonNo:opt.lesson,imported:imports.length,changed:skipped.filter(s=>s.reason.includes('changed')).length,notCompleted:skipped.filter(s=>s.reason==='source-not-yet-completed').length,voiceStatus:'prepared',receipt:receiptPath,receiptSha256:sha(receiptBytes),stateSha256:sha(stateBytes),remoteTtsCalls:0,publicWrites:0}));
}

if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(SELF)){
 try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}
}

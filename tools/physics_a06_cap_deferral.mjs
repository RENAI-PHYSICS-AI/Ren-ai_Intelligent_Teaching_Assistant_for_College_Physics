// A single fixed, known-terminal A06 cap may be deferred, NEVER retried here.
// No network, child process, TTS, publisher or worker startup in this module.
import fs from 'node:fs/promises';
import path from 'node:path';
import {PRODUCTION_ID,REFERENCE_SHA,PROFILE_PATH,sha,same,requireCondition as gate,hashFile,readJson,inside,loadProductionPlan,assertPlanUnchanged} from './full_physics_production_plan.mjs';
import {readPcmWav} from './align_physics_lesson_captions.mjs';

export const ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const CONTINUATION_ID='physics-after-known-a06-cap-20261024';
export const PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
export const EVENT_ID='356bcf8b4c2a49f39accf85ace7480a3';
export const PROFILE_SHA='4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1';
// V1 was initialized locally before a pre-start code review improved resume
// behavior. It was never used by a live worker and is retained byte-for-byte.
export const PRIOR_UNSTARTED_MANIFEST=path.join(ROOT,'a06_known_cap_deferral_manifest.json');
export const PRIOR_UNSTARTED_MANIFEST_SHA='2675aff419176ef94b271d02b71ce7d1afaf2a396558c15b937dcbc919ce1c5e';
export const MANIFEST=path.join(ROOT,'a06_known_cap_deferral_manifest_v2.json');
export const CAP_PINS={
 'audits/dawua06_p01-01_generation_cap_hold.json':'480253f508952bd31f10015bb40f0d4837b7d3a4c4c3d6f374c03f87b892927e',
 'dawua/lesson06/voice_state.json':'5d5f1edbc1b2799e2ba61218409fb39dbe5c55eb8bac04c799b7a456ef9d7385',
 'dawua/lesson06/script.json':'edbd697fe7c3ef85e17b37934365a010e0c905cba09a8d7767b3e9648b76277e',
 'dawua/lesson06/audio/p01-01.sse':'709b531418eaf7d33344c6071eaea71bbe96000ec87d06a7b9a591653e39d9f0',
 'dawua/lesson06/audio/p01-01.wav.rejected.wav':'376e661d3010bc34ec08d72a56314cbc8e7aca308dd1ac9129eac01d267eaa43',
 'audio_batch_state.json':'57b34bedc83dd8ac082315a45e362e8dbb8320366bbfddb303eeae95467d859f',
 'video_batch_state.json':'d216d6676aea59adc802d9ed64146bd2f453576b203f6d9dea2869152093d291',
 'asr_batch_state.json':'f2a1e2399e1316963e1c89a15e64bba55644b1048b40a9407fb5d3fbc9b0b578',
};
export const CODE_PINS={
 'tools/run_full_physics_course_batch.mjs':'c73c5a112935051f710a9e956e54673a9b663f8bf2758b25742eefe33c61e008',
 'tools/full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04',
 'tools/synthesize_physics_narration.mjs':'7c32f9088cc9b528fb43112dba4abf165b68db42166587d376ba2e6a408d432a',
 'tools/align_physics_lesson_captions.mjs':'28996552cd7477b97c04ae144a02a9e67e40e7934f3596209370c3b2c45b5590',
 'tools/mux_physics_full_lesson_video.mjs':'0a092eb4f136e30a5f8e0f37d38e56cbf52a2a905f13fc12964a16e17cc0a098',
 'tools/verify_full_lesson_local_asr.py':'0818ef78c887f1b37888f81b92fcab137a4eab3328d9285f4ebeab9a5a926090',
 'tools/reuse_physics_pi_revision_audio.mjs':'d4b7bc94c5b828782db9cf71852eb798bce5eb524196e116ebe1c9b57a518272',
};
export const SELF_CODE=['tools/physics_a06_cap_deferral.mjs','tools/run_physics_after_a06_cap_batch.mjs'];
export const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
export const expectedKeys=()=>[...Array.from({length:14},(_,i)=>`dawua-${String(i+7).padStart(2,'0')}`),...Array.from({length:20},(_,i)=>`dawub-${String(i+1).padStart(2,'0')}`)];
export function selectContinuationLessons(plan){
 const selected=plan.lessons.filter(l=>l.courseId==='dawua'&&l.lessonNo>=7&&l.lessonNo<=20||l.courseId==='dawub'&&l.lessonNo>=1&&l.lessonNo<=20);
 gate(selected.length===34&&same(selected.map(key),expectedKeys())&&selected.every((l,i)=>l.globalOrder===i+23),'fixed A07--20 then B01--20 continuation identity/order differs');
 return selected;
}
export function validateCapObjects(hold,voice,spec,profile,sse,rejectedWav){
 gate(hold.schemaVersion===1&&hold.kind==='known_result_rejected_by_generation_ceiling_guard'&&hold.productionPlanSha256===PLAN_SHA,'different cap hold identity');
 gate(hold.courseId==='dawua'&&hold.lessonNo===6&&hold.segmentId==='p01-01'&&hold.eventId===EVENT_ID&&hold.resultIsUnknown===false&&hold.knownResultIsPreserved===true,'not the exact known-terminal A06 cap');
 gate(hold.status==='hold_waiting_for_single_regeneration_authorization'&&hold.completedValidSegmentsInLesson===0&&hold.published===false&&hold.requiredDurationBelowSeconds===40.7&&hold.durationSecondsReportedBySynthGuard===40.88,'cap gate may not be relaxed');
 gate(voice.status==='needs_attention'&&same(voice.profile,profile)&&voice.specSha===sha(Buffer.from(JSON.stringify(spec)))&&same(Object.keys(voice.segments),['p01-01']),'A06 checkpoint is not the immutable rejected one');
 gate(spec.courseId==='dawua'&&spec.lessonNo===6&&spec.fullLesson===true&&spec.segments.length===78&&spec.segments[0].id==='p01-01','A06 spec identity differs');
 const entry=voice.segments['p01-01'];
 gate(entry.status==='submitted'&&entry.eventId===EVENT_ID&&entry.startedAt==='2026-10-24T13:30:08.855Z'&&Array.isArray(entry.result)&&entry.result.length===2,'A06 entry is not the saved terminal-result entry');
 const completes=[...sse.replaceAll('\r\n','\n').matchAll(/event: complete\ndata: (.+)\n(?:\n|$)/g)].map(m=>JSON.parse(m[1]));
 gate(completes.length===1&&same(completes[0],entry.result)&&!sse.includes('event: error'),'exact complete SSE/result proof missing');
 const output=entry.result[0];gate(typeof output?.url==='string'&&new URL(output.url).origin==='http://192.168.1.237:8001'&&entry.result[1]==='Finished. (生成完成)','saved terminal result differs');
 const wav=readPcmWav(rejectedWav);
 gate(wav.format===1&&wav.channels===1&&wav.sampleRate===24000&&wav.bits===16&&wav.duration===40.88&&wav.duration>=40.7,'physical rejected WAV is not the exact cap');
 return entry;
}
export function makeManifest(context,entry,selfCodeHashes){
 return {schemaVersion:1,kind:'fixed_known_cap_whole_lesson_deferral_not_regeneration',continuationId:CONTINUATION_ID,productionId:PRODUCTION_ID,root:ROOT,productionPlanSha256:PLAN_SHA,
  retainedUnstartedInitialManifest:{path:PRIOR_UNSTARTED_MANIFEST,sha256:PRIOR_UNSTARTED_MANIFEST_SHA,liveWorkerWasNeverStarted:true},
  selectedLessonKeys:selectContinuationLessons(context.plan).map(key),deferredLessonKeys:['dawua-06'],preservedCompletedStageLessonKeys:context.plan.lessons.slice(0,21).map(key),
  protectedInputSha256:CAP_PINS,codeSha256:{...CODE_PINS,...selfCodeHashes},approvedProfilePath:PROFILE_PATH,approvedProfileSha256:PROFILE_SHA,approvedReferenceSha256:REFERENCE_SHA,
  deferred:{courseId:'dawua',lessonNo:6,segmentId:'p01-01',eventId:EVENT_ID,entry,entrySha256:sha(Buffer.from(JSON.stringify(entry))),statusMustRemain:'needs_attention',validCompletedSegments:0},
  policy:{maximumA06GenerationPosts:0,maximumA06EventGets:0,noA06CheckpointWrites:true,noA06Publication:true,noCapThresholdChange:true,noPlanOrSpecChange:true,noOriginalBatchStateWrites:true,oneApprovedGlobalSpeechQueue:true,unresolvedForeignEventsBlockNewWork:true},
  authorizationScope:'Only continue the previously user-requested remaining lessons in their original order. This is not new authorization to retry A06 or to regenerate completed voices.',
  limitations:'A06 remains deferred/needs_attention and incomplete. A new error or cap in any other lesson is not automatically deferred. No visual/ASR/publication approval is created.'};
}
export function validateManifest(saved,expected){gate(same(saved,expected),'deferral manifest differs from the exact immutable cap/range/policy/code binding');return saved;}
async function exactFile(context,file){
 const st=await fs.lstat(file),real=await fs.realpath(file);gate(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&inside(context.rootReal,real),'nonphysical/aliased private evidence: '+file);return fs.readFile(file);
}
async function absent(file){try{await fs.lstat(file);gate(false,'A06 has changed or been published; controlled handoff required: '+file);}catch(e){if(e.code!=='ENOENT')throw e;}}
export async function readFixedDeferralInputs(){
 const context=await loadProductionPlan(ROOT);gate(context.planSha256===PLAN_SHA&&path.resolve(context.root)===ROOT,'wrong immutable pi production');
 gate(context.rootReal===path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024'),'fixed root realpath changed');
 gate(await hashFile(PROFILE_PATH)===PROFILE_SHA,'approved profile drift');
 gate(sha(await exactFile(context,PRIOR_UNSTARTED_MANIFEST))===PRIOR_UNSTARTED_MANIFEST_SHA,'retained initial unstarted manifest changed');
 for(const [rel,h]of Object.entries(CAP_PINS))gate(sha(await exactFile(context,path.join(ROOT,rel)))===h,'protected cap/previous-stage checkpoint drift: '+rel);
 for(const [rel,h]of Object.entries(CODE_PINS))gate(await hashFile(path.resolve(rel))===h,'reviewed production helper drift: '+rel);
 const selfHashes={};for(const rel of SELF_CODE)selfHashes[rel]=await hashFile(path.resolve(rel));
 const work=path.join(ROOT,'dawua','lesson06'),hold=await readJson(path.join(ROOT,'audits/dawua06_p01-01_generation_cap_hold.json')),voice=await readJson(path.join(work,'voice_state.json')),spec=await readJson(path.join(work,'script.json'));
 const entry=validateCapObjects(hold,voice,spec,context.profile,await fs.readFile(path.join(work,'audio/p01-01.sse'),'utf8'),await fs.readFile(path.join(work,'audio/p01-01.wav.rejected.wav')));
 for(const name of ['audio/p01-01.wav','full_publication_receipt.json','publication_quality_gate.json'])await absent(path.join(work,name));
 for(const phase of ['audio','video','asr']){
  const state=await readJson(path.join(ROOT,phase+'_batch_state.json'));
  gate(state.status==='needs_attention'&&state.currentKey==='dawua-06'&&same(Object.keys(state.lessons),context.plan.lessons.slice(0,22).map(key)),'old stage scope/status differs');
  for(const l of context.plan.lessons.slice(0,21))gate(/complete|encoded_pending/.test(state.lessons[key(l)].status),'a preserved first-21 stage is not complete');
 }
 await assertPlanUnchanged(context);
 return {context,entry,expected:makeManifest(context,entry,selfHashes)};
}
export async function loadFixedDeferral(){
 const input=await readFixedDeferralInputs(),bytes=await exactFile(input.context,MANIFEST);
 validateManifest(JSON.parse(bytes),input.expected);return {...input,manifestSha256:sha(bytes),lessons:selectContinuationLessons(input.context.plan)};
}
export async function initializeFixedDeferral(){
 const input=await readFixedDeferralInputs(),bytes=Buffer.from(JSON.stringify(input.expected,null,2)+'\n');
 try{await fs.writeFile(MANIFEST,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;gate((await fs.readFile(MANIFEST)).equals(bytes),'refusing to overwrite different deferral manifest');}
 await loadFixedDeferral();return {manifest:MANIFEST,sha256:sha(bytes),selectedLessons:34,deferredA06:true,workerStarted:false,networkCalls:0};
}
export function validateUnknownEvents(records,currentLessonKey){
 for(const r of records){
  if(r.key==='dawua-06'){gate(r.id==='p01-01'&&r.entry.eventId===EVENT_ID,'foreign A06 incomplete entry');continue;}
  const e=r.entry;
  gate(['prepared','submitting','submitted'].includes(e.status),'unknown incomplete checkpoint status; manual audit required');
  gate(e.status!=='submitting'||!!e.eventId,'ambiguous submission without an event ID; no new work');
  gate(!(e.startedAt||e.eventId||e.result)||r.key===currentLessonKey&&typeof e.eventId==='string'&&/^[0-9a-f]{32}$/.test(e.eventId),'unresolved event outside the exact current lesson blocks continuation');
 }
}
export async function assertNoForeignPending(context,currentLesson){
 const pending=[];
 for(const l of context.plan.lessons){
  const file=path.join(l.workDirectory,'voice_state.json'),voice=JSON.parse(await exactFile(context,file));
  const spec=JSON.parse(await exactFile(context,path.join(l.workDirectory,'script.json')));
  gate(voice.specSha===sha(Buffer.from(JSON.stringify(spec)))&&same(voice.profile,context.profile),'voice spec/profile differs in pending-event audit');
  for(const [id,entry]of Object.entries(voice.segments||{})){
   gate(spec.segments.some(s=>s.id===id),'foreign checkpoint segment');
   if(entry.status!=='completed')pending.push({key:key(l),id,entry});
  }
 }
 validateUnknownEvents(pending,key(currentLesson));
}

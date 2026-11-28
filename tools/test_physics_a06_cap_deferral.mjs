// Offline/pure tests only. No real manifest initialization, workers or TTS.
import assert from 'node:assert/strict';
import path from 'node:path';
import {PRODUCTION_ID,REFERENCE_SHA,sha} from './full_physics_production_plan.mjs';
import {ROOT,CONTINUATION_ID,PLAN_SHA,EVENT_ID,PROFILE_SHA,CAP_PINS,CODE_PINS,selectContinuationLessons,expectedKeys,validateCapObjects,makeManifest,validateManifest,validateUnknownEvents} from './physics_a06_cap_deferral.mjs';
import {parseArguments,validateContinuationState,validateToolCall,completedAudioEntryMustBeReadOnly} from './run_physics_after_a06_cap_batch.mjs';
const clone=x=>structuredClone(x);let count=0;
const ok=(name,fn)=>{fn();count++;};
const no=(name,fn)=>{assert.throws(fn,undefined,name);count++;};
function plan(){let n=0;return {lessons:[...Array.from({length:16},(_,i)=>({courseId:'dawu2',lessonNo:i+1,globalOrder:++n})),...Array.from({length:20},(_,i)=>({courseId:'dawua',lessonNo:i+1,globalOrder:++n})),...Array.from({length:20},(_,i)=>({courseId:'dawub',lessonNo:i+1,globalOrder:++n}))]};}
function wav(seconds){const data=Buffer.alloc(Math.round(seconds*48000)),b=Buffer.alloc(44+data.length);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(24000,24);b.writeUInt32LE(48000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(data.length,40);return b;}
function fixture(){
 const profile={referenceSha256:REFERENCE_SHA,mode:'x_vector_only'},spec={courseId:'dawua',lessonNo:6,fullLesson:true,segments:Array.from({length:78},(_,i)=>({id:i===0?'p01-01':'x'+i}))};
 const entry={status:'submitted',eventId:EVENT_ID,startedAt:'2026-10-24T13:30:08.855Z',result:[{url:'http://192.168.1.237:8001/gradio_api/file=/tmp/cap.wav'},'Finished. (生成完成)']};
 const voice={status:'needs_attention',profile,specSha:sha(Buffer.from(JSON.stringify(spec))),segments:{'p01-01':entry}};
 const hold={schemaVersion:1,kind:'known_result_rejected_by_generation_ceiling_guard',productionPlanSha256:PLAN_SHA,courseId:'dawua',lessonNo:6,segmentId:'p01-01',eventId:EVENT_ID,resultIsUnknown:false,knownResultIsPreserved:true,status:'hold_waiting_for_single_regeneration_authorization',completedValidSegmentsInLesson:0,published:false,requiredDurationBelowSeconds:40.7,durationSecondsReportedBySynthGuard:40.88};
 return {hold,voice,spec,profile,sse:'event: complete\ndata: '+JSON.stringify(entry.result)+'\n\n',rejected:wav(40.88)};
}
const check=f=>validateCapObjects(f.hold,f.voice,f.spec,f.profile,f.sse,f.rejected);
ok('exact 34 selected',()=>assert.deepEqual(selectContinuationLessons(plan()).map(l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`),expectedKeys()));
for(const mutate of [p=>p.lessons.reverse(),p=>p.lessons[22].lessonNo=6,p=>p.lessons[22].globalOrder=22,p=>p.lessons.splice(30,1),p=>p.lessons.push({...p.lessons[55]})])no('foreign/duplicate/misordered selection',()=>{const p=plan();mutate(p);selectContinuationLessons(p);});
ok('exact known complete cap fixture',()=>assert.equal(check(fixture()).eventId,EVENT_ID));
for(const [field,value]of [['resultIsUnknown',true],['knownResultIsPreserved',false],['lessonNo',7],['segmentId','p01-02'],['eventId','f'.repeat(32)],['requiredDurationBelowSeconds',41],['completedValidSegmentsInLesson',1],['published',true],['productionPlanSha256','0'.repeat(64)],['status','approved']])no('cap hold '+field,()=>{const f=fixture();f.hold[field]=value;check(f);});
for(const mutate of [f=>f.voice.status='audio_complete',f=>f.voice.profile={...f.profile,mode:'other'},f=>f.voice.specSha='0'.repeat(64),f=>f.voice.segments['p01-02']={},f=>f.voice.segments['p01-01'].status='completed',f=>delete f.voice.segments['p01-01'].eventId,f=>f.voice.segments['p01-01'].startedAt='2026-10-24T13:30:08Z',f=>f.spec.lessonNo=7,f=>f.spec.segments.pop(),f=>f.sse=f.sse.replace('complete','error'),f=>f.sse+=f.sse,f=>f.voice.segments['p01-01'].result[0].url='https://other.test/cap.wav',f=>f.rejected=wav(40.6),f=>f.rejected=Buffer.alloc(44)])no('invalid cap/checkpoint/complete proof',()=>{const f=fixture();mutate(f);check(f);});
const context={root:ROOT,planSha256:PLAN_SHA,plan:plan()},manifest=makeManifest(context,fixture().voice.segments['p01-01'],{'tools/physics_a06_cap_deferral.mjs':'1'.repeat(64),'tools/run_physics_after_a06_cap_batch.mjs':'2'.repeat(64)});
ok('exact manifest shape',()=>assert.equal(validateManifest(clone(manifest),manifest).selectedLessonKeys.length,34));
for(const mutate of [m=>m.selectedLessonKeys.unshift('dawua-06'),m=>m.selectedLessonKeys.reverse(),m=>m.deferredLessonKeys=[],m=>m.policy.maximumA06GenerationPosts=1,m=>m.policy.maximumA06EventGets=1,m=>m.policy.noCapThresholdChange=false,m=>m.approvedProfileSha256='0'.repeat(64),m=>m.productionPlanSha256='0'.repeat(64),m=>m.codeSha256['tools/synthesize_physics_narration.mjs']='0'.repeat(64),m=>m.protectedInputSha256['dawua/lesson06/voice_state.json']='0'.repeat(64),m=>m.extraSkip='dawua-07'])no('manifest scope/authority drift',()=>{const m=clone(manifest);mutate(m);validateManifest(m,manifest);});
for(const args of [[],['--root=anything'],['--phase=audio','--skip=dawua-06'],['--phase=audio','--from=7'],['--phase=audio','--retry-missing-events'],['--phase=audio','--phase=video'],['--phase=audio','--init-manifest'],['--phase=all'],['--phase=audio','--check-once','--check-once']])no('no arbitrary CLI scope/retry',()=>parseArguments(args));
ok('exact init',()=>assert.deepEqual(parseArguments(['--init-manifest']),{init:true}));
for(const phase of ['audio','video','asr'])ok('phase '+phase,()=>assert.equal(parseArguments(['--phase='+phase,'--check-once']).phase,phase));
const l={courseId:'dawua',lessonNo:7,workDirectory:path.join(ROOT,'dawua','lesson07')};
ok('exact synth call',()=>validateToolCall('audio',l,'synthesize_physics_narration.mjs',[path.join(l.workDirectory,'script.json')]));
for(const [phase,lesson,tool,argv]of [['audio',{courseId:'dawua',lessonNo:6,workDirectory:path.join(ROOT,'dawua','lesson06')},'synthesize_physics_narration.mjs',[path.join(ROOT,'dawua','lesson06','script.json')]],['audio',l,'synthesize_physics_narration.mjs',[path.join(l.workDirectory,'script.json'),'--retry-missing-events']],['audio',l,'synthesize_physics_narration.mjs',[path.join(ROOT,'dawua','lesson06','script.json')]],['video',l,'synthesize_physics_narration.mjs',[path.join(l.workDirectory,'script.json')]],['asr',l,'verify_full_lesson_local_asr.py',['--work',l.workDirectory,'--download-model']]])no('helper call cannot touch deferred/foreign work',()=>validateToolCall(phase,lesson,tool,argv));
const entry={status:'submitted',eventId:'a'.repeat(32),startedAt:'today'};
ok('same selected lesson may recover same saved event',()=>validateUnknownEvents([{key:'dawua-07',id:'p01-01',entry}],'dawua-07'));
ok('unstarted prepared is not an unknown event',()=>validateUnknownEvents([{key:'dawua-08',id:'x',entry:{status:'prepared'}}],'dawua-07'));
for(const records of [[{key:'dawua-08',id:'x',entry}],[{key:'dawua-07',id:'x',entry:{status:'submitting'}}],[{key:'dawua-07',id:'x',entry:{status:'prepared',startedAt:'y'}}],[{key:'dawua-06',id:'p01-02',entry:{status:'submitted',eventId:EVENT_ID}}],[{key:'dawua-07',id:'x',entry:{status:'failed'}}]])no('ambiguous/foreign events fail closed',()=>validateUnknownEvents(records,'dawua-07'));
const state={schemaVersion:1,productionId:PRODUCTION_ID,root:ROOT,planSha256:PLAN_SHA,phase:'audio',continuationId:CONTINUATION_ID,deferralManifestSha256:'a'.repeat(64),selectedLessonKeys:expectedKeys(),deferredLessonKeys:['dawua-06'],lessons:{}};
ok('fixed state binding',()=>validateContinuationState(state,context,'audio','a'.repeat(64)));
for(const mutate of [s=>s.lessons['dawua-06']={},s=>s.planSha256='0'.repeat(64),s=>s.selectedLessonKeys.pop(),s=>s.deferralManifestSha256='b'.repeat(64),s=>s.phase='video'])no('saved state/range drift',()=>{const s=clone(state);mutate(s);validateContinuationState(s,context,'audio','a'.repeat(64));});
ok('pins remain exact reviewed scope',()=>{assert.equal(PROFILE_SHA,'4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1');assert.equal(Object.keys(CAP_PINS).length,8);assert.equal(Object.keys(CODE_PINS).length,7);});
ok('completed predecessors are validation-only on resume',()=>assert.equal(completedAudioEntryMustBeReadOnly({status:'audio_and_captions_complete'},true),true));
no('missing previously complete voice cannot be regenerated',()=>completedAudioEntryMustBeReadOnly({status:'audio_and_captions_complete'},false));
ok('unfinished current lesson uses the normal guarded workflow',()=>assert.equal(completedAudioEntryMustBeReadOnly({status:'producing_audio'},false),false));
console.log(JSON.stringify({passed:count,remoteCalls:0,workerStarts:0,realManifestWrites:0}));

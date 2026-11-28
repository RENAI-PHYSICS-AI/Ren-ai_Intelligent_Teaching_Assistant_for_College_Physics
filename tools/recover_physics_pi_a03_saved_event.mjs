// Explicit single saved-event recovery only. No POST/upload/new synthesis call.
// Stops after preserving this one already-authorized result; never advances queue.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {loadProductionPlan,lessonNarrationReadiness,same,hashFile,requireCondition} from './full_physics_production_plan.mjs';
import {acquireOwnedLock,inspectConflictingAudioProcesses} from './run_full_physics_course_batch.mjs';
const root=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const context=await loadProductionPlan(root);
requireCondition(context.planSha256==='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b','wrong frozen new-pi plan');
const lesson=context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===3);
const ready=await lessonNarrationReadiness(context,lesson);
requireCondition(ready.ready,'frozen new-pi speech required');
const sid='p14-02',eventId='58e5bea1f5a445658d5924c285f7e282';
const segment=ready.spec.segments.find(s=>s.id===sid);
const work=lesson.workDirectory,stateFile=path.join(work,'voice_state.json');
const originalBytes=await fs.readFile(stateFile),state=JSON.parse(originalBytes),entry=state.segments[sid];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
requireCondition(state.specSha===sha(Buffer.from(JSON.stringify(ready.spec)))&&same(state.profile,context.profile),'checkpoint identity drift');
requireCondition(entry?.eventId===eventId&&segment,'exact saved event required');
const audioFile=path.join(work,'audio',sid+'.wav');
if(entry.status==='completed'){
 requireCondition(await hashFile(audioFile)===entry.sha256,'saved completed audio changed');
 console.log(JSON.stringify({alreadyRecovered:true,sid,eventId,sha256:entry.sha256}));
 process.exit(0);
}
requireCondition(entry.status==='submitted'&&entry.startedAt,'not a known submitted request');
async function save(){const temp=stateFile+'.pi-recovery-'+process.pid;await fs.writeFile(temp,JSON.stringify(state,null,2)+'\n',{flag:'wx'});await fs.rename(temp,stateFile);}
async function get(address,timeout){
 const url=new URL(address,context.profile.serviceOrigin);
 requireCondition(url.origin==='http://192.168.1.237:8001','foreign result origin');
 const response=await fetch(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(timeout)});
 requireCondition(response.ok,`saved-event GET failed: ${response.status}; no resubmission authorized`);
 return response;
}
const conflicts=await inspectConflictingAudioProcesses();
requireCondition(!conflicts.length,'an audio worker/synth is active; do not race saved-event recovery');
const token=crypto.randomBytes(16).toString('hex'),locks=[];
const binding={schemaVersion:1,productionId:context.plan.productionId,root,planSha256:context.planSha256,phase:'audio',pid:process.pid,token,startedAt:new Date().toISOString(),method:'single saved-event GET only'};
try{
 for(const lock of [path.resolve('tmp/physics_teacher_voice_20261022/qwen_voice_service.lock.json'),path.join(root,'audio_batch.lock.json')]){
  await acquireOwnedLock(lock,binding);locks.push(lock);
 }
 requireCondition(sha(await fs.readFile(stateFile))===sha(originalBytes),'checkpoint changed before recovery');
let result=entry.result;
if(!result){
 const response=await get(`/gradio_api/call/run_voice_clone/${eventId}`,60000);
 const decoder=new TextDecoder();let pending='';
 for await(const chunk of response.body){
  const part=decoder.decode(chunk,{stream:true});
  await fs.appendFile(path.join(work,'audio',sid+'.sse'),part);
  pending+=part.replace(/\r\n/g,'\n');let end;
  while((end=pending.indexOf('\n\n'))>=0){
   const lines=pending.slice(0,end).split('\n');pending=pending.slice(end+2);
   const kind=lines.find(x=>x.startsWith('event:'))?.slice(6).trim();
   const payload=lines.filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');
   requireCondition(kind!=='error',`saved-event error ${payload}; do not resubmit`);
   if(kind==='complete'){result=JSON.parse(payload);break;}
  }
  if(result)break;
 }
 requireCondition(result,'saved event ended without completion; preserve ID, never POST');
 requireCondition(sha(await fs.readFile(stateFile))===sha(originalBytes),'checkpoint changed concurrently');
 entry.result=result;await save();
}
const output=result[0];requireCondition(output?.url||output?.path,'saved result has no audio URL');
const bytes=Buffer.from(await(await get(output.url||`/gradio_api/file=${encodeURIComponent(output.path)}`,30000)).arrayBuffer());
requireCondition(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE','invalid recovered WAV');
let fmt,data;
for(let offset=12;offset+8<=bytes.length;){
 const kind=bytes.toString('ascii',offset,offset+4),length=bytes.readUInt32LE(offset+4);
 requireCondition(offset+8+length<=bytes.length,'truncated recovered WAV');
 if(kind==='fmt ')fmt={format:bytes.readUInt16LE(offset+8),channels:bytes.readUInt16LE(offset+10),sampleRate:bytes.readUInt32LE(offset+12),byteRate:bytes.readUInt32LE(offset+16),bits:bytes.readUInt16LE(offset+22)};
 if(kind==='data')data=bytes.subarray(offset+8,offset+8+length);
 offset+=8+length+length%2;
}
requireCondition(fmt?.format===1&&fmt.channels===1&&fmt.sampleRate===24000&&fmt.bits===16&&fmt.byteRate===48000&&data?.length,'wrong recovered PCM');
let sum=0,peak=0;for(let i=0;i<data.length;i+=2){const x=data.readInt16LE(i)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));}
const duration=data.length/fmt.byteRate,rmsDbfs=20*Math.log10(Math.sqrt(sum/(data.length/2))||1e-12),peakDbfs=20*Math.log10(peak||1e-12);
const rate=segment.spokenText.replace(/[\s，。！？、；：,.!?]/g,'').length/duration;
requireCondition(duration>=1&&duration<40.7&&rmsDbfs>=-50&&rate>=1&&rate<=11,'recovered audio failed physical sanity checks');
try{await fs.writeFile(audioFile,bytes,{flag:'wx'});}catch(e){requireCondition(e.code==='EEXIST'&&await hashFile(audioFile)===sha(bytes),'refuse recovered WAV overwrite');}
Object.assign(entry,{status:'completed',audioPath:audioFile,sha256:sha(bytes),inspection:{...fmt,duration,rmsDbfs,peakDbfs},charactersPerSecond:rate,transcriptVerified:false,completedAt:new Date().toISOString(),recoveredSameSavedEvent:true});
state.status='saved_event_recovered_waiting_for_single_queue_resume';state.stopReason='Recovered existing A03 event after service/network disconnection. No new synthesis or later segment submitted by this tool.';
await save();
const receipt={courseId:'dawua',lessonNo:3,sid,eventId,sourcePlanSha256:context.planSha256,specSha256:ready.specSha256,sha256:sha(bytes),duration,method:'GET existing saved event/result only',newTtsPostRequests:0,nextSegmentSubmitted:false};
await fs.writeFile(path.join(work,'pi_a03_same_event_recovery.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(receipt));


}finally{
 for(const lock of locks.reverse()){
  const saved=JSON.parse(await fs.readFile(lock,'utf8'));
  requireCondition(saved.pid===process.pid&&saved.token===token,'recovery lock ownership changed');
  await fs.unlink(lock);
 }
}

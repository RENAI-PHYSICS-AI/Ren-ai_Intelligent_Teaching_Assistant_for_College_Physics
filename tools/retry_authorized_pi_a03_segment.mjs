// Exactly ONE user-authorized replacement of the specific terminal-404 event.
// Never iterates other segments, changes a frozen spec, or retries an unknown POST.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadProductionPlan,lessonNarrationReadiness,same,hashFile,requireCondition} from './full_physics_production_plan.mjs';
import {acquireOwnedLock,inspectConflictingAudioProcesses} from './run_full_physics_course_batch.mjs';
const ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const PLAN='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const AUTH=path.join(ROOT,'a03_p14-02_user_authorized_retry_20261024T115308Z.json');
const AUTH_SHA='b0ea7a92c0ff1c719eacdc9b96bb3208b1e923cbbd12e483f55ef48c1ab9e557';
const SID='p14-02',OLD_EVENT='58e5bea1f5a445658d5924c285f7e282';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export function validateAuthorization(a){
 requireCondition(a.schemaVersion===1&&a.kind==='single_terminal404_regeneration_authorization'&&a.productionId==='physics-full-2ab-20261024'&&a.productionPlanSha256===PLAN,'authorization production differs');
 requireCondition(a.courseId==='dawua'&&a.lessonNo===3&&a.segmentId===SID&&a.priorEventId===OLD_EVENT,'authorization is not for this exact A03 segment/event');
 requireCondition(a.maxReplacementSubmissions===1&&a.allowsOtherUnknownEventRetry===false&&a.allowsOldRootRestart===false,'authorization exceeds one replacement');
 requireCondition(a.userAnswerVerbatim==='允许，仅重新生成这一段'&&a.questionItemId==='["request_user_input_async","call_96fb7fcc9ab94807896679ceb1b77fcd",0]','direct human authorization missing');
 requireCondition(a.serviceOrigin==='http://192.168.1.237:8001'&&a.referenceSha256==='ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e','voice authorization differs');
 return a;
}
export function replacementMode(entry){
 if(!entry.authorizedReplacement)return 'initial';
 requireCondition(entry.authorizedReplacement.authorizationSha256===AUTH_SHA&&entry.authorizedReplacement.priorEventId===OLD_EVENT,'foreign previous replacement');
 requireCondition(entry.eventId&&entry.eventId!==OLD_EVENT,'replacement submission outcome unknown; never POST again');
 return entry.status==='completed'?'completed':'recover-existing-replacement';
}
export function sameAuthorizedPriorEntry(actual,authorized){
 if(same(actual,authorized))return true;
 // The raw checkpoint SHA is still exact. Only the observed PowerShell ISO
 // display trimming of this one event's millisecond trailing zero is allowed.
 return actual?.startedAt==='2026-10-24T11:25:53.260Z'&&authorized?.startedAt==='2026-10-24T11:25:53.26Z'
  &&same({...actual,startedAt:authorized.startedAt},authorized);
}
export function validatePreservedEntries(current,baseline){
 const original=Object.fromEntries(Object.entries(baseline).filter(([id])=>id!==SID));
 const actual=Object.fromEntries(Object.entries(current).filter(([id])=>id!==SID));
 requireCondition(Object.keys(original).length===30&&Object.values(original).every(e=>e.status==='completed'),'authorization baseline must contain exactly thirty completed other segments');
 requireCondition(same(actual,original),'current prior segment entries differ from immutable authorized baseline');
 return original;
}
export function inspectPcm(b){
 requireCondition(b.length>=44&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE','invalid WAV');
 let fmt,data;
 for(let p=12;p+8<=b.length;){
  const kind=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4);requireCondition(p+8+n<=b.length,'truncated WAV');
  if(kind==='fmt '){requireCondition(n>=16,'short WAV format');fmt={format:b.readUInt16LE(p+8),channels:b.readUInt16LE(p+10),sampleRate:b.readUInt32LE(p+12),byteRate:b.readUInt32LE(p+16),bits:b.readUInt16LE(p+22)};}
  if(kind==='data')data=b.subarray(p+8,p+8+n);p+=8+n+n%2;
 }
 requireCondition(fmt?.format===1&&fmt.channels===1&&fmt.sampleRate===24000&&fmt.bits===16&&fmt.byteRate===48000&&data?.length&&data.length%2===0,'wrong recovered PCM');
 let sum=0,peak=0;for(let p=0;p<data.length;p+=2){const x=data.readInt16LE(p)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));}
 return {...fmt,duration:data.length/fmt.byteRate,rmsDbfs:20*Math.log10(Math.sqrt(sum/(data.length/2))||1e-12),peakDbfs:20*Math.log10(peak||1e-12)};
}
export async function main(){
 requireCondition(process.argv.length===2,'this pinned tool takes no retry flags or foreign targets');
 const context=await loadProductionPlan(ROOT);requireCondition(context.planSha256===PLAN,'wrong frozen pi plan');
 requireCondition(await hashFile(AUTH)===AUTH_SHA,'authorization evidence changed');
 const auth=validateAuthorization(JSON.parse(await fs.readFile(AUTH,'utf8')));
 const lesson=context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===3),ready=await lessonNarrationReadiness(context,lesson);
 requireCondition(ready.ready&&ready.specSha256===auth.rawSpecSha256,'frozen source/spec differs');
 const work=lesson.workDirectory,stateFile=path.join(work,'voice_state.json'),audioFile=path.join(work,'audio',SID+'.wav');
 let stateBytes=await fs.readFile(stateFile),state=JSON.parse(stateBytes),checkpointSha=sha(stateBytes),entry=state.segments[SID];
 requireCondition(state.specSha===sha(Buffer.from(JSON.stringify(ready.spec)))&&same(state.profile,context.profile),'voice checkpoint/profile differs');
 const mode=replacementMode(entry);
 const segment=ready.spec.segments.find(s=>s.id===SID);
 requireCondition(segment&&[...segment.spokenText.replace(/\s/g,'')].length<=100,'missing or oversized exact frozen segment');
 if(mode==='initial'){
  requireCondition(checkpointSha===auth.priorVoiceStateSha256&&sameAuthorizedPriorEntry(entry,auth.priorEntry),'original checkpoint changed before authorized replacement');
  requireCondition(entry.status==='submitted'&&entry.eventId===OLD_EVENT&&!entry.result,'original event is not exactly unresolved');
  requireCondition(await hashFile(path.join(work,'audio',SID+'.sse'))===auth.priorSseSha256,'terminal-404 evidence changed');
  requireCondition(/event: error\s+data: "404: Not Found"/.test(await fs.readFile(path.join(work,'audio',SID+'.sse'),'utf8')),'terminal 404 absent');
 }
 const priorCheckpoint=path.join(work,'a03_p14-02_authorized_retry_prior_voice_state.json');
 async function independentPrior(){
  const st=await fs.lstat(priorCheckpoint),real=await fs.realpath(priorCheckpoint);
  requireCondition(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&path.dirname(real)===await fs.realpath(work),'prior checkpoint must be an independent regular file in exact work directory');
  requireCondition(await hashFile(priorCheckpoint)===auth.priorVoiceStateSha256,'immutable original checkpoint changed');
 }
 let priorBytes,priorExists=true;
 try{priorBytes=await fs.readFile(priorCheckpoint);}catch(e){requireCondition(e.code==='ENOENT'&&mode==='initial','immutable prior checkpoint required for recovery');priorBytes=stateBytes;priorExists=false;}
 if(priorExists)await independentPrior();
 requireCondition(sha(priorBytes)===auth.priorVoiceStateSha256,'immutable original checkpoint differs from direct authorization');
 const priorState=JSON.parse(priorBytes);
 requireCondition(sameAuthorizedPriorEntry(priorState.segments[SID],auth.priorEntry),'immutable original pending event differs');
 const preserved=validatePreservedEntries(state.segments,priorState.segments);
 const preservedSha=sha(Buffer.from(JSON.stringify(preserved)));
 for(const [id,e]of Object.entries(preserved)){requireCondition(e.status==='completed'&&await hashFile(path.join(work,'audio',id+'.wav'))===e.sha256,'other completed audio changed: '+id);}
 requireCondition(Object.keys(preserved).length===30,'expected exactly thirty preserved prior segments');
 const receiptFile=path.join(work,'a03_authorized_single_retry_receipt.json');
 const makeReceipt=(duration,requestsThisRun)=>({schemaVersion:1,productionPlanSha256:PLAN,rawSpecSha256:ready.specSha256,courseId:'dawua',lessonNo:3,segmentId:SID,authorizationSha256:AUTH_SHA,oldEventId:OLD_EVENT,newEventId:entry.eventId,audioSha256:entry.sha256,duration,priorCheckpoint,priorVoiceStateSha256:auth.priorVoiceStateSha256,preservedCompletedSegments:30,preservedOtherEntriesSha256:preservedSha,totalAuthorizedReplacementGenerationPosts:1,newGenerationPostRequestsThisRun:requestsThisRun,nextSegmentSubmitted:false,pronunciationVerified:false});
 if(mode==='completed'){
  requireCondition(await hashFile(audioFile)===entry.sha256,'completed replacement changed');
  const inspection=inspectPcm(await fs.readFile(audioFile)),expected=makeReceipt(inspection.duration,0);
  let existing;
  try{
   const st=await fs.lstat(receiptFile);requireCondition(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&path.dirname(await fs.realpath(receiptFile))===await fs.realpath(work),'receipt must be an independent exact-work regular file');
   existing=JSON.parse(await fs.readFile(receiptFile,'utf8'));
   for(const [key,value]of Object.entries(expected))if(key!=='newGenerationPostRequestsThisRun')requireCondition(same(existing[key],value),'saved receipt differs: '+key);
  }catch(e){if(e.code!=='ENOENT')throw e;await fs.writeFile(receiptFile,JSON.stringify(expected,null,2)+'\n',{flag:'wx'});}
  console.log(JSON.stringify({status:'already_completed_no_submission',eventId:entry.eventId,originalThirtySegmentsVerified:true,receiptVerifiedOrLocallyRepaired:true}));return;
 }
 requireCondition(!(await inspectConflictingAudioProcesses()).length,'another voice worker/synth is active');
 const locks=[],token=crypto.randomBytes(16).toString('hex');
 const binding={schemaVersion:1,productionId:context.plan.productionId,root:ROOT,planSha256:PLAN,phase:'audio',pid:process.pid,token,startedAt:new Date().toISOString(),method:'one explicitly authorized A03 replacement'};
 async function save(){
  requireCondition(await hashFile(stateFile)===checkpointSha,'checkpoint changed concurrently');
  await independentPrior();
  requireCondition(sha(Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(state.segments).filter(([id])=>id!==SID)))))===preservedSha,'unrelated segment entries changed');
  const bytes=Buffer.from(JSON.stringify(state,null,2)+'\n'),temp=stateFile+'.authorized-retry-'+token;
  await fs.writeFile(temp,bytes,{flag:'wx'});await fs.rename(temp,stateFile);checkpointSha=sha(bytes);
 }
 async function req(address,options={},timeout=15000){
  const url=new URL(address,context.profile.serviceOrigin);requireCondition(url.origin==='http://192.168.1.237:8001','foreign service/result origin');
  const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(timeout)});requireCondition(r.ok,'approved service request failed: '+r.status);return r;
 }
 try{
  for(const lock of [path.resolve('tmp/physics_teacher_voice_20261022/qwen_voice_service.lock.json'),path.join(ROOT,'audio_batch.lock.json')]){await acquireOwnedLock(lock,binding);locks.push(lock);}
  requireCondition(await hashFile(stateFile)===checkpointSha,'checkpoint changed before lock');
  try{await fs.writeFile(priorCheckpoint,priorBytes,{flag:'wx'});}catch(e){requireCondition(e.code==='EEXIST'&&await hashFile(priorCheckpoint)===auth.priorVoiceStateSha256,'refuse original checkpoint replacement');}
  await independentPrior();
  const reference=await fs.readFile(context.profile.referenceFile);requireCondition(sha(reference)===auth.referenceSha256,'approved voice reference changed');
  if(mode==='initial'){
   const [html,info]=await Promise.all([req('/').then(r=>r.text()),req('/gradio_api/info').then(r=>r.json())]);
   const config=JSON.parse(html.match(/window\.gradio_config = (.*?);<\/script>/s)?.[1]||'null');
   const header=config?.components?.find(x=>x.type==='markdown')?.props?.value||'';
   requireCondition(header.includes(context.profile.model)&&header.includes('`base`'),'remote model no longer matches approved Base voice');
   requireCondition(same(info.named_endpoints?.['/run_voice_clone']?.parameters?.map(x=>x.parameter_name),['ref_aud','ref_txt','use_xvec','text','lang_disp']),'voice API signature changed');
   requireCondition((await(await req('/gradio_api/queue/status')).json()).queue_size===0,'other remote work is queued');
   const form=new FormData();form.append('files',new Blob([reference],{type:'audio/wav'}),'teacher_reference_approved.wav');
   const uploaded=await(await req('/gradio_api/upload',{method:'POST',body:form},30000)).json();
   requireCondition(Array.isArray(uploaded)&&typeof uploaded[0]==='string','unexpected reference upload');
   // Save an ambiguous-submission guard BEFORE the one generation POST.
   entry={status:'submitting',startedAt:new Date().toISOString(),authorizedReplacement:{authorizationPath:AUTH,authorizationSha256:AUTH_SHA,priorEventId:OLD_EVENT,priorEntry:priorState.segments[SID],priorCheckpoint,priorVoiceStateSha256:auth.priorVoiceStateSha256,terminal404Sha256:auth.priorSseSha256,maxReplacementSubmissions:1}};
   state.segments[SID]=entry;state.status='authorized_single_segment_submitting';await save();
   const data=[{path:uploaded[0],orig_name:'teacher_reference_approved.wav',mime_type:'audio/wav',meta:{_type:'gradio.FileData'}},'',true,segment.spokenText,'Chinese'];
   const submitted=await(await req('/gradio_api/call/run_voice_clone',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})})).json();
   requireCondition(typeof submitted.event_id==='string'&&submitted.event_id&&submitted.event_id!==OLD_EVENT,'new submission has no unique event ID; do not submit again');
   entry.eventId=submitted.event_id;entry.status='submitted';await save();
   console.log(JSON.stringify({status:'single_replacement_submitted',segmentId:SID,eventId:entry.eventId,oldEventId:OLD_EVENT,newGenerationPostRequests:1,preservedOtherSegments:30}));
  }
  let result=entry.result;
  if(!result){
   const response=await req('/gradio_api/call/run_voice_clone/'+entry.eventId,{},600000),decoder=new TextDecoder();let pending='';
   for await(const chunk of response.body){
    const text=decoder.decode(chunk,{stream:true});await fs.appendFile(path.join(work,'audio',SID+'.authorized-replacement.sse'),text);pending+=text.replace(/\r\n/g,'\n');let end;
    while((end=pending.indexOf('\n\n'))>=0){
     const lines=pending.slice(0,end).split('\n');pending=pending.slice(end+2);
     const kind=lines.find(x=>x.startsWith('event:'))?.slice(6).trim(),payload=lines.filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');
     requireCondition(kind!=='error','replacement event error '+payload+'; never automatically POST again');
     if(kind==='complete'){result=JSON.parse(payload);break;}
    }if(result)break;
   }requireCondition(result,'replacement event ended without result; keep same event');entry.result=result;await save();
  }
  requireCondition(result[0]?.url||result[0]?.path,'replacement result has no audio');
  const bytes=Buffer.from(await(await req(result[0].url||'/gradio_api/file='+encodeURIComponent(result[0].path),{},30000)).arrayBuffer()),inspection=inspectPcm(bytes);
  const rate=segment.spokenText.replace(/[\s，。！？、；：,.!?]/g,'').length/inspection.duration;
  requireCondition(inspection.duration>=1&&inspection.duration<40.7&&inspection.rmsDbfs>=-50&&rate>=1&&rate<=11,'replacement WAV failed duration/level/rate checks');
  try{await fs.writeFile(audioFile,bytes,{flag:'wx'});}catch(e){requireCondition(e.code==='EEXIST'&&await hashFile(audioFile)===sha(bytes),'refuse audio overwrite');}
  Object.assign(entry,{status:'completed',audioPath:audioFile,sha256:sha(bytes),inspection,charactersPerSecond:rate,transcriptVerified:false,completedAt:new Date().toISOString()});
  state.status='single_authorized_replacement_completed_waiting_queue_resume';await save();
  for(const [id,e]of Object.entries(preserved))requireCondition(await hashFile(path.join(work,'audio',id+'.wav'))===e.sha256,'unrelated completed WAV changed');
  const receipt=makeReceipt(inspection.duration,mode==='initial'?1:0);
  await fs.writeFile(receiptFile,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(receipt));
 }finally{
  for(const lock of locks.reverse()){const owned=JSON.parse(await fs.readFile(lock,'utf8'));requireCondition(owned.pid===process.pid&&owned.token===token,'retry lock ownership changed');await fs.unlink(lock);}
 }
}
if(path.resolve(process.argv[1]||'')===path.resolve(fileURLToPath(import.meta.url)))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

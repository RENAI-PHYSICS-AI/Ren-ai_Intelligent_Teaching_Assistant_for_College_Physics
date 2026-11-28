// New plan-bound Physics 2/A/B workers. NEVER publishes, fabricates visual QA,
// invokes cloud services, or automatically retries an unknown TTS submission.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,COURSES,PROFILE_PATH,REQUIRED_VIDEO_CHECKS,sha,same,requireCondition,hashFile,readJson,inside,
 loadProductionPlan,assertPlanUnchanged,validateStateBinding,savedOwnerIsAlive,lessonNarrationReadiness,verifyCompleteVoice,verifyVideoInputs,verifyAsrReport} from './full_physics_production_plan.mjs';

const SELF=fileURLToPath(import.meta.url);
const PYTHON='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const ALLOWED_TOOLS=new Set(['synthesize_physics_narration.mjs','align_physics_lesson_captions.mjs','mux_physics_full_lesson_video.mjs','verify_full_lesson_local_asr.py']);
const stamp=()=>new Date().toISOString();
export function parseArguments(args){
 if(args.includes('--help'))return {help:true};
 requireCondition(args.every(a=>/^--phase=(audio|video|asr)$/.test(a)||/^--root=.+$/.test(a)||/^--course=(all|dawu2|dawua|dawub)$/.test(a)||a==='--check-once'),'unknown/invalid argument');
 for(const k of ['phase','root','course'])requireCondition(args.filter(a=>a.startsWith('--'+k+'=')).length<2,'duplicate --'+k);
 const value=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
 const phase=value('phase'),root=value('root'),course=value('course')||'all';
 requireCondition(phase&&root&&root===root.trim()&&!/[\u0000-\u001f]/u.test(root),'--phase and explicit safe --root are required');
 return {phase,root:path.resolve(root),course,checkOnce:args.includes('--check-once')};
}
function alive(pid){requireCondition(Number.isInteger(pid)&&pid>0,'invalid ownership PID');try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}}
async function maybe(file,{transient=false}={}){try{return await readJson(file);}catch(e){if(e.code==='ENOENT')return null;if(transient&&e instanceof SyntaxError)return {status:'being_written'};throw e;}}
async function exists(file){try{await fs.access(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function atomicJson(file,value){const t=file+'.writing-'+crypto.randomBytes(12).toString('hex');await fs.writeFile(t,JSON.stringify(value,null,2)+'\n',{flag:'wx'});await fs.rename(t,file);}
export async function inspectConflictingAudioProcesses(){
 // A service-wide lock cannot retroactively cover legacy/manual clients.
 // Refuse when a local old synth/worker exists; the remote synth itself also
 // checks the same-origin queue before submitting. No process is terminated.
 if(process.platform!=='win32')return [];
 const command="Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(node|python|pythonw)(\\.exe)?$' -and $_.CommandLine -match '(synthesize_physics_narration\\.mjs|run_full_dawu1_audio_batch\\.mjs|run_full_physics_course_batch\\.mjs.*--phase=audio)' } | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress";
 const output=await new Promise((resolve,reject)=>{const p=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,stdio:['ignore','pipe','pipe']});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.once('error',reject);p.once('close',code=>code===0?resolve(out):reject(Error('Read-only process audit failed: '+err)));});
 if(!String(output).trim())return [];
 const records=JSON.parse(String(output).replace(/^\uFEFF/,''));
 return (Array.isArray(records)?records:[records]).filter(r=>Number(r.ProcessId)!==process.pid).map(r=>({pid:Number(r.ProcessId),commandLine:r.CommandLine}));
}
export async function acquireOwnedLock(file,record,isAlive=alive){
 const prior=await maybe(file);
 if(prior){
  requireCondition(Number.isInteger(prior.pid)&&prior.pid>0,'malformed old lock owner; preserve for manual inspection');
  const owner=savedOwnerIsAlive(prior,isAlive);
  requireCondition(!owner.alive,`live ${owner.key} ${owner.pid} still owns ${file}; do not start another worker`);
  // Dead lock never discarded. Its event/child history remains recoverable.
  await fs.rename(file,file+'.dead-'+Date.now()+'-'+crypto.randomBytes(6).toString('hex')+'.json');
 }
 await fs.writeFile(file,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
}
async function releaseOwnedLock(file,pid,token){const r=await maybe(file);if(r?.pid===pid&&r?.token===token){requireCondition(!r.activeChildPid||!alive(r.activeChildPid),'refusing to release ownership of a live child');await fs.unlink(file);}}

// A durable proxy prevents a spawn/checkpoint race: it waits for the parent to
// persist its PID in BOTH state and locks before running a real tool. If the
// worker dies after GO, the proxy remains alive until its tool really exits.
async function internalChild(){
 requireCondition(typeof process.send==='function'&&process.connected,'internal child requires a private parent IPC channel');
 const request=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('No checkpointed parent GO; no tool started')),30000);process.once('message',m=>{clearTimeout(timer);resolve(m);});process.once('disconnect',()=>{clearTimeout(timer);reject(Error('Parent exited before checkpointed GO'));});});
 requireCondition(request?.type==='checkpointed-go'&&ALLOWED_TOOLS.has(request.tool)&&Array.isArray(request.argv)&&request.argv.every(s=>typeof s==='string'),'invalid private child request');
 requireCondition((request.tool.endsWith('.py')?request.exe===PYTHON:request.exe===process.execPath)&&path.resolve(request.cwd)===process.cwd(),'unexpected child interpreter or workspace');
 const cp=spawn(request.exe,[path.resolve('tools',request.tool),...request.argv],{cwd:process.cwd(),windowsHide:true,stdio:['ignore','inherit','inherit'],env:{...process.env,...(request.tool.endsWith('.py')?{PYTHONUTF8:'1',HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',HF_HUB_DISABLE_TELEMETRY:'1',DO_NOT_TRACK:'1'}:{})}});
 cp.once('error',e=>{console.error(String(e));process.exitCode=1;if(process.connected)process.disconnect();});
 cp.once('close',code=>{process.exitCode=Number.isInteger(code)?code:1;if(process.connected)process.disconnect();});
}

async function verifyVideoReport(l,spec){
 const work=l.workDirectory,r=await readJson(path.join(work,'full_video_report.json'));
 requireCondition(r.passed===true&&r.status!=='preflight_passed_not_encoded'&&same(r.scopePages,l.scopePages)&&REQUIRED_VIDEO_CHECKS.every(k=>r.checks?.[k]===true),'video report incomplete/not passed');
 requireCondition(path.resolve(r.output)===path.join(work,'lesson-full.mp4')&&await hashFile(r.output)===r.outputSha256,'video output changed');
 for(const [key,name]of Object.entries({script:'script.json',timeline:'timeline.json',captions:'captions.json',narration:'narration.wav',manifest:'media_manifest.json'}))requireCondition(await hashFile(path.join(work,name))===r.sourceHashes?.[key],'video source input changed: '+key);
 requireCondition(same(r.sourceSlides?.map(x=>x.page),l.scopePages),'video source slide coverage differs');
 for(const s of r.sourceSlides){requireCondition(inside(path.join(work,'slides'),s.file)&&await hashFile(s.file)===s.sha256,'verified slide changed');}
 for(const m of r.sourceMedia||[])requireCondition(await hashFile(m.file)===m.sha256,'verified animation changed');
 return {output:r.output,outputSha256:r.outputSha256,outputBytes:r.outputBytes,durationSeconds:r.container.duration,pages:spec.scopePages.length,pendingActualVisualReview:true,publishedByThisWorker:false};
}

export async function main(args=process.argv.slice(2)){
 const options=parseArguments(args);
 if(options.help){console.log('node tools/run_full_physics_course_batch.mjs --phase=audio|video|asr --root=NEW_PRIVATE_ROOT [--course=all|dawu2|dawua|dawub] [--check-once]\nExplicit root requires immutable production_plan.json. All means course 2 -> A -> B. Missing actual narration review/spec waits, never auto-prepares. One worker per phase per root; all audio courses additionally share the approved-profile directory service lock. Saved live child proxies prevent duplicate recovery. Unknown TTS events are never automatically resubmitted; confirmed-404 recovery remains an explicit audited manual operation. No worker publishes or writes visual-pass records. --check-once is read-only: no locks/checkpoints/children/network/TTS/ASR/encode.');return;}
 const context=await loadProductionPlan(options.root),{root,planSha256}=context,phase=options.phase;
 const lessons=context.plan.lessons.filter(l=>options.course==='all'||l.courseId===options.course);
 const stateFile=path.join(root,phase+'_batch_state.json'),phaseLock=path.join(root,phase+'_batch.lock.json'),serviceLock=path.join(path.dirname(PROFILE_PATH),'qwen_voice_service.lock.json');
 const prior=await maybe(stateFile);
 if(prior)validateStateBinding(prior,context,phase);
 async function readiness(l){
  const prepared=await lessonNarrationReadiness(context,l);if(!prepared.ready)return prepared;
  if(phase==='audio')return prepared;
  const a=await maybe(path.join(root,'audio_batch_state.json'),{transient:true});
  if(a&&a.status!=='being_written'){validateStateBinding(a,context,'audio');requireCondition(a.status!=='needs_attention','audio worker needs attention; no new local jobs');}
  const voice=await verifyCompleteVoice(context,l,prepared.spec);if(!voice.ready)return voice;
  if(phase==='video'){const inputs=await verifyVideoInputs(context,l,prepared.spec);if(!inputs.ready)return inputs;}
  return {...prepared,voice:voice.voice};
 }
 if(options.checkOnce){
  const rows=[];for(const l of lessons){const r=await readiness(l);rows.push({courseId:l.courseId,lessonNo:l.lessonNo,ready:r.ready,reason:r.reason??'approved_frozen_inputs_ready',segments:r.spec?.segments.length});}
  console.log(JSON.stringify({readOnly:true,phase,root,planSha256,course:options.course,lessons:rows,workerStarted:false,remoteTtsCalls:0,encodingStarted:false,asrStarted:false,publicationPerformed:false},null,2));return;
 }
 const token=crypto.randomBytes(16).toString('hex');
 const binding={schemaVersion:1,productionId:PRODUCTION_ID,root,planSha256,phase,pid:process.pid,token,startedAt:stamp(),courseSelection:options.course};
 let ownPhase=false,ownService=false,activeChild=null,stop=false,wake;
 let state=prior||{...binding,createdAt:stamp(),lessons:{},remoteTtsCalled:phase==='audio',publicationPerformed:false};
 const save=async()=>{state.updatedAt=stamp();await atomicJson(stateFile,state);};
 const ownedLocks=()=>[...(ownPhase?[phaseLock]:[]),...(ownService?[serviceLock]:[])];
 async function updateLocks(childPid){for(const file of ownedLocks()){const lock=await readJson(file);requireCondition(lock.pid===process.pid&&lock.token===token,'lock ownership changed');if(childPid)lock.activeChildPid=childPid;else delete lock.activeChildPid;lock.updatedAt=stamp();await atomicJson(file,lock);}}
 async function runTool(l,tool,argv){
  await assertPlanUnchanged(context);
  const logFile=path.join(l.workDirectory,phase+'_batch.log'),log=await fs.open(logFile,'a');
  const child=spawn(process.execPath,[SELF,'--internal-child'],{cwd:process.cwd(),windowsHide:true,stdio:['ignore',log.fd,log.fd,'ipc']});
  activeChild=child;
  const closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>resolve(code));});closed.catch(()=>{});
  try{
   requireCondition(Number.isInteger(child.pid),'private child did not start');
   state.activeChildPid=child.pid;state.activeChildTool=tool;state.activeChildLesson={courseId:l.courseId,lessonNo:l.lessonNo};
   await updateLocks(child.pid);await save();
   child.send({type:'checkpointed-go',tool,argv,exe:tool.endsWith('.py')?PYTHON:process.execPath,cwd:process.cwd()});
   return await closed;
  }finally{
   // Do not release ownership when a failed parent checkpoint leaves a live
   // child. It has not received GO; it exits itself after 30 s without work.
   if(child.exitCode!==null){activeChild=null;delete state.activeChildPid;delete state.activeChildTool;delete state.activeChildLesson;await updateLocks(null);await save();}
   await log.close();
  }
 }
 const requestStop=()=>{stop=true;if(wake)wake();};process.on('SIGINT',requestStop);process.on('SIGTERM',requestStop);
 const sleep=()=>new Promise(resolve=>{const timer=setTimeout(done,30000);function done(){clearTimeout(timer);wake=undefined;resolve();}wake=done;});
 try{
  const saved=savedOwnerIsAlive(prior?{activeChildPid:prior.activeChildPid}:null,alive);
  requireCondition(!saved.alive,'previous durable child still alive; wait for its result');
  if(phase==='audio'){
   const conflicts=await inspectConflictingAudioProcesses();requireCondition(!conflicts.length,'another local remote-speech client is active: '+JSON.stringify(conflicts));
   const previousService=await maybe(serviceLock);
   if(previousService&&path.resolve(previousService.root||'')===root)validateStateBinding(previousService,context,'audio');
   await acquireOwnedLock(serviceLock,binding);ownService=true;
  }
  const previousPhase=await maybe(phaseLock);if(previousPhase)validateStateBinding(previousPhase,context,phase);
  await acquireOwnedLock(phaseLock,binding);ownPhase=true;
  Object.assign(state,binding,{status:'running',runStartedAt:stamp()});delete state.error;delete state.activeChildPid;await save();
  console.log(JSON.stringify({phase:'worker_started',workerPhase:phase,pid:process.pid,root,planSha256,courseSelection:options.course,publicationPerformed:false}));
  for(const l of lessons){
   if(stop)break;
   const key=l.courseId+'-'+String(l.lessonNo).padStart(2,'0'),entry=state.lessons[key]||={courseId:l.courseId,lessonNo:l.lessonNo};
   state.currentCourse=l.courseId;state.currentLesson=l.lessonNo;state.currentKey=key;
   let ready,lastWaiting;
   for(;;){
    if(stop)break;ready=await readiness(l);if(ready.ready)break;
    const signature=JSON.stringify({reason:ready.reason,missing:ready.missing,voiceStatus:ready.voiceStatus});
    if(signature!==lastWaiting){state.status='waiting_for_approved_inputs';entry.status='waiting_for_approved_inputs';entry.waiting=JSON.parse(signature);await save();console.log(JSON.stringify({phase:'waiting',workerPhase:phase,key,...entry.waiting}));lastWaiting=signature;}
    await sleep();
   }
   if(stop)break;
   await assertPlanUnchanged(context);entry.startedAt||=stamp();delete entry.waiting;
   if(phase==='audio'){
    const previousVoice=await maybe(path.join(l.workDirectory,'voice_state.json'),{transient:true});
    if(previousVoice&&previousVoice.status!=='being_written'){
     requireCondition(previousVoice.specSha===sha(Buffer.from(JSON.stringify(ready.spec)))&&same(previousVoice.profile,context.profile),'prior voice checkpoint spec/profile differs');
     for(const [id,e]of Object.entries(previousVoice.segments||{})){
      requireCondition(ready.spec.segments.some(s=>s.id===id),'foreign existing voice ID');
      requireCondition(!(e.status==='submitting'&&!e.eventId),'unknown previous submission; inspect its server result before explicit authorization');
     }
    }
    const completed=await verifyCompleteVoice(context,l,ready.spec);
    if(!completed.ready){
     state.status='producing_audio';entry.status='producing_audio';await save();
     const code=await runTool(l,'synthesize_physics_narration.mjs',[path.join(l.workDirectory,'script.json')]);
     requireCondition(code===0,'audio needs attention; event IDs/results preserved. Rerun only same-event recovery, never blind resubmission; see '+path.join(l.workDirectory,'audio_batch.log'));
    }
    const voice=await verifyCompleteVoice(context,l,ready.spec);requireCondition(voice.ready,'audio helper exited without complete verified WAV coverage');
    const code=await runTool(l,'align_physics_lesson_captions.mjs',[l.workDirectory]);requireCondition(code===0,'caption preparation failed');
    Object.assign(entry,{status:'audio_and_captions_complete',durationSeconds:voice.voice.totalDuration,segments:ready.spec.segments.length});
   }else if(phase==='video'){
    const output=path.join(l.workDirectory,'lesson-full.mp4');
    if(!await exists(output)){
     state.status='encoding';entry.status='encoding';await save();
     const code=await runTool(l,'mux_physics_full_lesson_video.mjs',[l.workDirectory]);requireCondition(code===0,'video encode/verification failed; preserve its cache and inspect log');
    }
    Object.assign(entry,await verifyVideoReport(l,ready.spec),{status:'encoded_pending_actual_visual_and_asr_review'});
   }else{
    let verified;
    if(await exists(path.join(l.workDirectory,'local_asr','local_asr_report.json')))verified=await verifyAsrReport(context,l,ready.spec);
    else{
     state.status='local_asr_screening';entry.status='local_asr_screening';await save();
     const code=await runTool(l,'verify_full_lesson_local_asr.py',['--work',l.workDirectory,'--all-completed','--threads','4']);requireCondition(code===0,'local ASR failed; resume exact cached segments, never regenerate voice automatically');
     verified=await verifyAsrReport(context,l,ready.spec);
    }
    Object.assign(entry,verified,{status:verified.candidateCount?'asr_complete_candidates_pending_independent_review':'asr_complete_screening_only'});
   }
   await assertPlanUnchanged(context);entry.completedAt=stamp();state.status='running';await save();
   console.log(JSON.stringify({phase:'lesson_stage_complete',workerPhase:phase,key,status:entry.status,publicationPerformed:false}));
  }
  state.status=stop?'stopped_after_current_job':'selected_courses_stage_complete_pending_review_and_publication';state.finishedAt=stamp();await save();
 }catch(e){if(ownPhase){state.status='needs_attention';state.error=String(e.stack||e);state.failedAt=stamp();try{await save();}catch{}}throw e;}
 finally{
  process.off('SIGINT',requestStop);process.off('SIGTERM',requestStop);
  if(!activeChild){if(ownPhase)await releaseOwnedLock(phaseLock,process.pid,token);if(ownService)await releaseOwnedLock(serviceLock,process.pid,token);}
 }
}

if(path.resolve(process.argv[1]||'')===path.resolve(SELF)){
 try{if(process.argv.length===3&&process.argv[2]==='--internal-child')await internalChild();else await main();}
 catch(e){console.error(String(e.stack||e));process.exitCode=1;}
}

// Fixed continuation of A07--20 then B01--20. A06 is NEVER invoked or mutated.
// Existing root/plan/specs, remote safety gates and publication gates stay fixed.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PROFILE_PATH,REQUIRED_VIDEO_CHECKS,sha,same,requireCondition as gate,hashFile,readJson,inside,assertPlanUnchanged,validateStateBinding,savedOwnerIsAlive,lessonNarrationReadiness,verifyCompleteVoice,verifyVideoInputs,verifyAsrReport} from './full_physics_production_plan.mjs';
import {acquireOwnedLock,inspectConflictingAudioProcesses} from './run_full_physics_course_batch.mjs';
import {inspectReusablePcm} from './reuse_physics_pi_revision_audio.mjs';
import {ROOT,CONTINUATION_ID,PLAN_SHA,loadFixedDeferral,initializeFixedDeferral,assertNoForeignPending,key,expectedKeys} from './physics_a06_cap_deferral.mjs';

const SELF=fileURLToPath(import.meta.url),PROXY=path.resolve('tools/run_full_physics_course_batch.mjs');
const PYTHON='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const stamp=()=>new Date().toISOString();
export function parseArguments(args){
 if(same(args,['--help']))return {help:true};
 if(same(args,['--init-manifest']))return {init:true};
 gate(args.every(a=>/^--phase=(audio|video|asr)$/.test(a)||a==='--check-once')&&args.filter(a=>a.startsWith('--phase=')).length===1&&args.filter(a=>a==='--check-once').length<=1,'only one explicit phase and optional read-only check are allowed; no root/course/skip/retry options');
 return {phase:args.find(a=>a.startsWith('--phase=')).slice(8),checkOnce:args.includes('--check-once')};
}
export function validateContinuationState(state,context,phase,manifestSha){
 validateStateBinding(state,context,phase);
 gate(state.continuationId===CONTINUATION_ID&&state.deferralManifestSha256===manifestSha&&same(state.selectedLessonKeys,expectedKeys())&&same(state.deferredLessonKeys,['dawua-06']),'continuation state is not exact fixed manifest/range');
 gate(Object.keys(state.lessons||{}).every(k=>expectedKeys().includes(k)),'foreign/deferred lesson in continuation checkpoint');
}
export function validateToolCall(phase,lesson,tool,argv){
 gate(expectedKeys().includes(key(lesson))&&lesson.workDirectory===path.join(ROOT,lesson.courseId,`lesson${String(lesson.lessonNo).padStart(2,'0')}`),'tool target is not one of the exact 34 continuation lessons');
 const calls={audio:{'synthesize_physics_narration.mjs':[path.join(lesson.workDirectory,'script.json')],'align_physics_lesson_captions.mjs':[lesson.workDirectory]},video:{'mux_physics_full_lesson_video.mjs':[lesson.workDirectory]},asr:{'verify_full_lesson_local_asr.py':['--work',lesson.workDirectory,'--all-completed','--threads','4']}};
 gate(calls[phase]&&same(calls[phase][tool],argv),'unexpected helper/arguments; A06 and retry flags are forbidden');
}
export function completedAudioEntryMustBeReadOnly(entry,voiceReady){
 if(entry.status!=='audio_and_captions_complete')return false;
 gate(voiceReady,'a saved complete audio stage lost its verified voice; do not regenerate');return true;
}
function alive(pid){gate(Number.isInteger(pid)&&pid>0,'malformed saved PID');try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}}
async function maybe(file){try{return await readJson(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function exists(file){try{await fs.lstat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function atomic(file,value){const temp=file+'.writing-'+crypto.randomBytes(10).toString('hex');await fs.writeFile(temp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});await fs.rename(temp,file);}
async function release(file,token){const r=await maybe(file);if(r?.pid===process.pid&&r?.token===token){gate(!r.activeChildPid||!alive(r.activeChildPid),'live durable child still owns lock');await fs.unlink(file);}}
async function continuationAudioConflicts(){
 const prior=await inspectConflictingAudioProcesses();
 const command="Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^node(\\.exe)?$' -and $_.CommandLine -match 'run_physics_after_a06_cap_batch\\.mjs.*--phase=audio' } | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress";
 if(process.platform!=='win32')return prior;
 const raw=await new Promise((resolve,reject)=>{const p=spawn('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,stdio:['ignore','pipe','pipe']});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err+=b);p.once('error',reject);p.once('close',c=>c===0?resolve(out):reject(Error('CIM audit failed: '+err)));});
 const found=String(raw).trim()?JSON.parse(String(raw).replace(/^\uFEFF/,'')):[];
 return [...prior,...(Array.isArray(found)?found:[found]).filter(r=>Number(r.ProcessId)!==process.pid).map(r=>({pid:Number(r.ProcessId),commandLine:r.CommandLine}))];
}
async function inspectPartialVoice(context,lesson,spec){
 const voice=await readJson(path.join(lesson.workDirectory,'voice_state.json'));
 gate(voice.specSha===sha(Buffer.from(JSON.stringify(spec)))&&same(voice.profile,context.profile),'partial voice spec/profile drift');
 for(const [id,e]of Object.entries(voice.segments||{})){
  const segment=spec.segments.find(s=>s.id===id);gate(segment,'foreign voice segment');
  if(e.status==='completed'){
   const file=path.join(lesson.workDirectory,'audio',id+'.wav'),st=await fs.lstat(file);
   gate(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&path.dirname(await fs.realpath(file))===await fs.realpath(path.join(lesson.workDirectory,'audio')),'completed audio is not this independent canonical WAV');
   inspectReusablePcm(await fs.readFile(file),segment,e);
  }
 }
}
async function verifyVideoReport(lesson,spec){
 const work=lesson.workDirectory,r=await readJson(path.join(work,'full_video_report.json'));
 gate(r.passed===true&&r.status!=='preflight_passed_not_encoded'&&same(r.scopePages,lesson.scopePages)&&REQUIRED_VIDEO_CHECKS.every(k=>r.checks?.[k]===true),'complete current video checks required');
 gate(path.resolve(r.output)===path.join(work,'lesson-full.mp4')&&await hashFile(r.output)===r.outputSha256,'video changed');
 for(const [k,n]of Object.entries({script:'script.json',timeline:'timeline.json',captions:'captions.json',narration:'narration.wav',manifest:'media_manifest.json'}))gate(await hashFile(path.join(work,n))===r.sourceHashes?.[k],'verified input drift: '+k);
 gate(same(r.sourceSlides?.map(s=>s.page),lesson.scopePages),'source-slide coverage differs');
 for(const s of r.sourceSlides)gate(inside(path.join(work,'slides'),s.file)&&await hashFile(s.file)===s.sha256,'source PNG drift');
 for(const m of r.sourceMedia||[])gate(await hashFile(m.file)===m.sha256,'physical animation drift');
 return {output:r.output,outputSha256:r.outputSha256,pages:spec.scopePages.length,pendingActualVisualReview:true,publishedByThisWorker:false};
}

export async function main(args=process.argv.slice(2)){
 const opts=parseArguments(args);
 if(opts.help){console.log('Fixed pi-root A07--20 then B01--20 ONLY. --init-manifest creates only the exact private immutable known-cap deferral manifest after local checks. --phase=audio|video|asr [--check-once]. No arbitrary skip/range/root/retry options. A06 state/SSE/rejected WAV/spec/event/hold and old three batch states remain exact. No A06 event GET/POST, no publication, no review-pass creation.');return;}
 if(opts.init){console.log(JSON.stringify(await initializeFixedDeferral(),null,2));return;}
 const frozen=await loadFixedDeferral(),{context,manifestSha256,lessons}=frozen,phase=opts.phase;
 const stateFile=path.join(ROOT,phase+'_after_a06_cap_state.json'),phaseLock=path.join(ROOT,phase+'_batch.lock.json'),serviceLock=path.join(path.dirname(PROFILE_PATH),'qwen_voice_service.lock.json');
 const prior=await maybe(stateFile);if(prior)validateContinuationState(prior,context,phase,manifestSha256);
 const guard=async()=>{const now=await loadFixedDeferral();gate(now.manifestSha256===manifestSha256,'deferral manifest drift after start');await assertPlanUnchanged(context);};
 async function ready(lesson){
  await guard();const p=await lessonNarrationReadiness(context,lesson);if(!p.ready)return p;
  if(phase==='audio')return p;
  const audio=await maybe(path.join(ROOT,'audio_after_a06_cap_state.json'));
  if(audio){validateContinuationState(audio,context,'audio',manifestSha256);gate(audio.status!=='needs_attention','new continuation audio failure blocks new local work; A06 is the only permitted fixed deferral');}
  const voice=await verifyCompleteVoice(context,lesson,p.spec);if(!voice.ready)return voice;
  if(phase==='video'){const inputs=await verifyVideoInputs(context,lesson,p.spec);if(!inputs.ready)return inputs;}
  return {...p,voice:voice.voice};
 }
 if(opts.checkOnce){const rows=[];for(const lesson of lessons){const r=await ready(lesson);rows.push({key:key(lesson),ready:r.ready,reason:r.reason||'frozen_inputs_ready'});}console.log(JSON.stringify({readOnly:true,selectedLessons:34,deferredA06:true,manifestSha256,phase,rows,networkCalls:0,workerStarted:false},null,2));return;}
 const token=crypto.randomBytes(16).toString('hex'),binding={schemaVersion:1,productionId:PRODUCTION_ID,root:ROOT,planSha256:PLAN_SHA,phase,pid:process.pid,token,startedAt:stamp(),continuationId:CONTINUATION_ID,deferralManifestSha256:manifestSha256,selectedLessonKeys:expectedKeys(),deferredLessonKeys:['dawua-06']};
 let state=prior||{...binding,createdAt:stamp(),lessons:{},publicationPerformed:false,originalBatchStatesUntouched:true},ownPhase=false,ownService=false,activeChild=null,stop=false,wake;
 const save=()=>{state.updatedAt=stamp();return atomic(stateFile,state);};
 const owned=()=>[...(ownPhase?[phaseLock]:[]),...(ownService?[serviceLock]:[])];
 async function updateLocks(pid){for(const file of owned()){const r=await readJson(file);gate(r.pid===process.pid&&r.token===token,'ownership changed');if(pid)r.activeChildPid=pid;else delete r.activeChildPid;r.updatedAt=stamp();await atomic(file,r);}}
 async function runTool(lesson,tool,argv){
  validateToolCall(phase,lesson,tool,argv);await guard();
  if(phase==='audio')await assertNoForeignPending(context,lesson);
  const log=await fs.open(path.join(lesson.workDirectory,'after_a06_cap_'+phase+'.log'),'a');
  const child=spawn(process.execPath,[PROXY,'--internal-child'],{cwd:process.cwd(),windowsHide:true,stdio:['ignore',log.fd,log.fd,'ipc']});activeChild=child;
  const closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>resolve(code));});closed.catch(()=>{});
  try{gate(Number.isInteger(child.pid),'proxy did not start');state.activeChildPid=child.pid;state.activeChildTool=tool;state.activeChildLesson={courseId:lesson.courseId,lessonNo:lesson.lessonNo};await updateLocks(child.pid);await save();child.send({type:'checkpointed-go',tool,argv,exe:tool.endsWith('.py')?PYTHON:process.execPath,cwd:process.cwd()});return await closed;}
  finally{if(child.exitCode!==null){activeChild=null;delete state.activeChildPid;delete state.activeChildTool;delete state.activeChildLesson;await updateLocks(null);await save();}await log.close();await guard();}
 }
 const requestStop=()=>{stop=true;if(wake)wake();};process.on('SIGINT',requestStop);process.on('SIGTERM',requestStop);
 const sleep=()=>new Promise(resolve=>{const timer=setTimeout(done,30000);function done(){clearTimeout(timer);wake=undefined;resolve();}wake=done;});
 try{
  gate(!savedOwnerIsAlive(prior,alive).alive,'saved continuation parent/durable child still alive; do not duplicate');
  if(phase==='audio'){
   gate(!(await continuationAudioConflicts()).length,'another remote speech client exists');
   const previous=await maybe(serviceLock);if(previous&&path.resolve(previous.root||'')===ROOT)validateStateBinding(previous,context,'audio');
   await acquireOwnedLock(serviceLock,binding);ownService=true;
  }
  const previous=await maybe(phaseLock);if(previous)validateStateBinding(previous,context,phase);
  await acquireOwnedLock(phaseLock,binding);ownPhase=true;
  Object.assign(state,binding,{status:'running',runStartedAt:stamp()});delete state.error;delete state.activeChildPid;await save();
  for(const lesson of lessons){
   if(stop)break;const k=key(lesson),entry=state.lessons[k]||={courseId:lesson.courseId,lessonNo:lesson.lessonNo};state.currentKey=k;
   let p,last;
   for(;;){if(stop)break;p=await ready(lesson);if(p.ready)break;const signature=JSON.stringify({reason:p.reason,missing:p.missing,voiceStatus:p.voiceStatus});if(signature!==last){state.status='waiting_for_approved_inputs';entry.status='waiting_for_approved_inputs';entry.waiting=JSON.parse(signature);await save();last=signature;}await sleep();}
   if(stop)break;await guard();delete entry.waiting;entry.startedAt||=stamp();
   if(phase==='audio'){
    await inspectPartialVoice(context,lesson,p.spec);
    const complete=await verifyCompleteVoice(context,lesson,p.spec);
    if(completedAudioEntryMustBeReadOnly(entry,complete.ready)){
     // Revalidate completed prior stages without spawning alignment/synth. This
     // reaches a later saved pending event in order instead of blocking on an
     // unrelated, already completed predecessor. No new work is done before
     // the pending event's own lesson is selected and audited.
     gate((await verifyVideoInputs(context,lesson,p.spec)).ready,'previously completed caption/source inputs missing; do not recreate silently');
    }else{
     await assertNoForeignPending(context,lesson);
     if(!complete.ready){state.status='producing_audio';entry.status='producing_audio';await save();gate(await runTool(lesson,'synthesize_physics_narration.mjs',[path.join(lesson.workDirectory,'script.json')])===0,'new audio failure/cap/unknown result needs attention; no automatic further deferral or generation retry');}
     gate(await runTool(lesson,'align_physics_lesson_captions.mjs',[lesson.workDirectory])===0,'caption preparation failed');
    }
    const voice=await verifyCompleteVoice(context,lesson,p.spec);gate(voice.ready,'full verified voice coverage missing');
    Object.assign(entry,{status:'audio_and_captions_complete',durationSeconds:voice.voice.totalDuration,segments:p.spec.segments.length});
   }else if(phase==='video'){
    if(!await exists(path.join(lesson.workDirectory,'lesson-full.mp4'))){state.status='encoding';entry.status='encoding';await save();gate(await runTool(lesson,'mux_physics_full_lesson_video.mjs',[lesson.workDirectory])===0,'video failure; preserve cache');}
    Object.assign(entry,await verifyVideoReport(lesson,p.spec),{status:'encoded_pending_actual_visual_and_asr_review'});
   }else{
    if(!await exists(path.join(lesson.workDirectory,'local_asr/local_asr_report.json'))){state.status='local_asr_screening';entry.status='local_asr_screening';await save();gate(await runTool(lesson,'verify_full_lesson_local_asr.py',['--work',lesson.workDirectory,'--all-completed','--threads','4'])===0,'offline ASR failure; do not regenerate voice');}
    const asr=await verifyAsrReport(context,lesson,p.spec);Object.assign(entry,asr,{status:asr.candidateCount?'asr_complete_candidates_pending_independent_review':'asr_complete_screening_only'});
   }
   await guard();entry.completedAt=stamp();state.status='running';await save();console.log(JSON.stringify({phase,key:k,status:entry.status,deferredA06:true,publicationPerformed:false}));
  }
  state.status=stop?'stopped_after_current_job':'selected_34_lessons_stage_complete_a06_still_deferred';state.finishedAt=stamp();await guard();await save();
 }catch(e){if(ownPhase){state.status='needs_attention';state.error=String(e.stack||e);state.failedAt=stamp();try{await save();}catch{}}throw e;}
 finally{process.off('SIGINT',requestStop);process.off('SIGTERM',requestStop);if(!activeChild){if(ownPhase)await release(phaseLock,token);if(ownService)await release(serviceLock,token);}}
}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

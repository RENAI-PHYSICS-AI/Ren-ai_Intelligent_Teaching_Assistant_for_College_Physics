// Durable, sequential, checkpointed LAN synthesis in numeric lesson order.
// Does not change the service configuration or use a cloud voice provider.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {resolveDawu1LessonWork} from './dawu1_production_revision.mjs';
const args=process.argv.slice(2),from=Number(args.find(x=>/^--from=/.test(x))?.split('=')[1]||1);
const root=path.resolve(args.find(x=>/^--root=/.test(x))?.slice(7)||'tmp/physics_teacher_voice_full_dawu1_20261023');
const node=process.execPath;
const planFile=path.join(root,'audio_batch_state.json');
const lockFile=path.join(root,'audio_batch.lock.json');
await fs.mkdir(root,{recursive:true});
if(!Number.isInteger(from)||from<1||from>16)throw Error('Invalid first lesson');
// A running lock is never stolen. A dead owner's file is archived, not deleted.
try{
 const lock=JSON.parse(await fs.readFile(lockFile,'utf8'));
 let alive=true;try{process.kill(lock.pid,0);}catch(e){if(e.code==='ESRCH')alive=false;else throw e;}
 if(alive)throw Error(`Batch already running with PID ${lock.pid}`);
 await fs.rename(lockFile,path.join(root,`audio_batch.dead-lock.${Date.now()}.json`));
}catch(e){if(e.code!=='ENOENT')throw e;}
await fs.writeFile(lockFile,JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}),{flag:'wx'});
let state;
try{state=JSON.parse(await fs.readFile(planFile,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
state??={course:'大学物理1',lessonCount:16,createdAt:new Date().toISOString(),lessons:{}};
const save=async()=>{state.updatedAt=new Date().toISOString();await fs.writeFile(planFile,JSON.stringify(state,null,2)+'\n');};
async function run(script,argv,logFile){
 return new Promise(async(resolve,reject)=>{
  const log=await fs.open(logFile,'a');
  const child=spawn(node,[script,...argv],{cwd:process.cwd(),stdio:['ignore','pipe','pipe'],windowsHide:true});
  const append=b=>{log.write(b).catch(reject);process.stdout.write(b);};
  child.stdout.on('data',append);child.stderr.on('data',append);child.once('error',reject);
  child.once('close',async code=>{await log.close();resolve(code);});
 });
}
try{
 state.status='running';state.pid=process.pid;await save();
 for(let n=from;n<=16;n++){
  const work=resolveDawu1LessonWork(root,n),specFile=path.join(work,'script.json');
  const spec=JSON.parse(await fs.readFile(specFile,'utf8'));
  const review=JSON.parse(await fs.readFile(path.join(work,'narration_review.json'),'utf8'));
  if(spec.lessonNo!==n||!spec.fullLesson||!spec.segments?.length)throw Error(`Invalid complete-lesson spec ${n}`);
  if(review.unresolvedErrors?.length||review.errors?.length||review.passed===false)throw Error(`Unresolved narration review ${n}`);
  const entry=state.lessons[n]??={};Object.assign(entry,{status:'generating',startedAt:entry.startedAt||new Date().toISOString(),segments:spec.segments.length});
  state.currentLesson=n;await save();
  const logFile=path.join(work,'audio_batch.log');
  let code=await run('tools/synthesize_physics_narration.mjs',[specFile],logFile);
  if(code!==0){
   // Reconnect to the SAME event. Only a subsequently observed terminal 404
   // permits the synthesis tool's one bounded missing-event recovery.
   entry.status='reconnecting';await save();
   code=await run('tools/synthesize_physics_narration.mjs',[specFile,'--retry-missing-events'],logFile);
   if(code!==0){
    const voice=JSON.parse(await fs.readFile(path.join(work,'voice_state.json'),'utf8'));
    if(/404: Not Found/.test(voice.lastError||''))code=await run('tools/synthesize_physics_narration.mjs',[specFile,'--retry-missing-events'],logFile);
   }
  }
  if(code!==0)throw Error(`Lesson ${n} audio needs attention; preserved remote event IDs, see ${logFile}`);
  const voice=JSON.parse(await fs.readFile(path.join(work,'voice_state.json'),'utf8'));
  const captionCode=await run('tools/align_physics_lesson_captions.mjs',[work],logFile);
  if(captionCode!==0)throw Error(`Lesson ${n} caption preparation failed`);
  Object.assign(entry,{status:'audio_and_captions_complete',durationSeconds:voice.totalDuration,completedAt:new Date().toISOString()});await save();
  console.log(JSON.stringify({phase:'lesson_audio_complete',lesson:n,durationSeconds:voice.totalDuration}));
 }
 state.status='all_audio_and_captions_complete';await save();
}catch(e){state.status='needs_attention';state.error=String(e.stack||e);await save();console.error(state.error);process.exitCode=1;}
finally{await fs.unlink(lockFile);}

// Exact spoken-text/profile matching only. Reuses already approved, generated audio.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve(process.argv[2]);
const spec=JSON.parse(await fs.readFile(path.join(work,'script.json'),'utf8'));
const profile=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261022/voice_profile_approved.json','utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const file=path.join(work,'voice_state.json');
let state;
try{state=JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
const specSha=sha(Buffer.from(JSON.stringify(spec)));
state??={specSha,profile,createdAt:new Date().toISOString(),status:'prepared',segments:{},cloudServiceCalled:false};
if(state.specSha!==specSha)throw Error('Spec hash changed');
await fs.mkdir(path.join(work,'audio'),{recursive:true});
let reused=0;
for(const module of ['module01','module02']){
 const oldWork=path.resolve('tmp/physics_teacher_voice_20261023',module);
 const oldSpec=JSON.parse(await fs.readFile(path.join(oldWork,'script.json'),'utf8'));
 const oldState=JSON.parse(await fs.readFile(path.join(oldWork,'voice_state.json'),'utf8'));
 if(JSON.stringify(oldState.profile)!==JSON.stringify(profile))throw Error('Different approved voice profile');
 if(spec.lessonNo!==oldSpec.lessonNo||spec.course!==oldSpec.course)continue;
 for(const segment of spec.segments){
  if(state.segments[segment.id])continue;
  const old=oldSpec.segments.find(s=>s.id===segment.id&&s.page===segment.page&&s.spokenText===segment.spokenText);
  const entry=old&&oldState.segments[old.id];if(entry?.status!=='completed')continue;
  const bytes=await fs.readFile(entry.audioPath);if(sha(bytes)!==entry.sha256)throw Error('Cached audio hash mismatch');
  const output=path.join(work,'audio',`${segment.id}.wav`);
  try{await fs.writeFile(output,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||sha(await fs.readFile(output))!==entry.sha256)throw e;}
  state.segments[segment.id]={...entry,audioPath:output,reusedFrom:{module,originalAudio:entry.audioPath},reusedAt:new Date().toISOString()};reused++;
 }
}
await fs.writeFile(file,JSON.stringify(state,null,2)+'\n');
console.log(JSON.stringify({work,reused,total:spec.segments.length}));

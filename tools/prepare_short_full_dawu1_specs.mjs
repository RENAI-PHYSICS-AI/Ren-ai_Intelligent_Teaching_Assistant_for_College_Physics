// Preserve all reviewed speech; reduce utterance size below the observed TTS cap.
// Old long-run artifacts are retained for diagnosis and are never overwritten.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const base=path.resolve('tmp/physics_teacher_voice_full_dawu1_20261023');
const root=path.join(base,'short_segments');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const profile=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261022/voice_profile_approved.json','utf8'));
const length=s=>[...s.replace(/\s/g,'')].length;
function split(text){
 let remainder=text;const chunks=[];
 while(length(remainder)>135){
  const chars=[...remainder];let count=0,limit=0,last=-1;
  for(let i=0;i<chars.length;i++){
   if(!/\s/u.test(chars[i]))count++;
   if(count>135)break;
   limit=i+1;if(/[，。！？；：、,.!?;:]/u.test(chars[i])&&count>=45)last=i+1;
  }
  const cut=last>0?last:limit;if(cut<=0)throw Error('Unable to split');
  chunks.push(chars.slice(0,cut).join(''));remainder=chars.slice(cut).join('');
 }
 if(remainder)chunks.push(remainder);
 if(chunks.join('')!==text||chunks.some(c=>length(c)>135))throw Error('Speech changed during splitting');
 return chunks;
}
await fs.mkdir(root,{recursive:true});
const summary=[];
for(let n=1;n<=16;n++){
 const folder=`lesson${String(n).padStart(2,'0')}`,prior=path.join(base,folder),work=path.join(root,folder);
 const spec=JSON.parse(await fs.readFile(path.join(prior,'script.json'),'utf8'));
 let oldState;try{oldState=JSON.parse(await fs.readFile(path.join(prior,'voice_state.json'),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 const oldSegments=spec.segments;
 spec.segments=oldSegments.flatMap(s=>{
  if(s.captionText!==s.spokenText)throw Error('Caption/spoken normalization must match before safe resegmentation');
  const parts=split(s.spokenText);
  return parts.map((t,i)=>({...s,id:parts.length===1?s.id:`${s.id}-${String.fromCharCode(97+i)}`,spokenText:t,captionText:t,parentSegmentId:s.id}));
 });
 spec.generationSafety={maximumUtteranceCharacters:135,observedSuspiciousCeilingSeconds:40.88,keepAllReviewedText:true,noServerConfigurationChanged:true};
 const specBytes=Buffer.from(JSON.stringify(spec,null,2)+'\n');
 await fs.mkdir(path.join(work,'audio'),{recursive:true});
 const specFile=path.join(work,'script.json');
 try{await fs.writeFile(specFile,specBytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||hash(await fs.readFile(specFile))!==hash(specBytes))throw e;}
 for(const name of ['source_hashes.json','media_manifest.json','input_preparation.json','narration_review.json']){
  const target=path.join(work,name),bytes=await fs.readFile(path.join(prior,name));
  try{await fs.writeFile(target,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||hash(await fs.readFile(target))!==hash(bytes))throw e;}
 }
 const slides=path.join(work,'slides');
 try{await fs.symlink(path.join(prior,'slides'),slides,'junction');}catch(e){if(e.code!=='EEXIST')throw e;}
 const state={specSha:hash(Buffer.from(JSON.stringify(spec))),profile,createdAt:new Date().toISOString(),status:'prepared',segments:{},cloudServiceCalled:false};
 let reused=0;
 if(oldState){
  if(JSON.stringify(oldState.profile)!==JSON.stringify(profile))throw Error('Old voice reference changed');
  for(const s of spec.segments){
   const original=oldSegments.find(o=>o.id===s.id&&o.spokenText===s.spokenText),entry=original&&oldState.segments[s.id];
   if(entry?.status!=='completed'||entry.inspection.duration>=39.5)continue;
   const bytes=await fs.readFile(entry.audioPath);if(hash(bytes)!==entry.sha256)throw Error('Cached audio changed');
   const output=path.join(work,'audio',s.id+'.wav');
   try{await fs.writeFile(output,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||hash(await fs.readFile(output))!==entry.sha256)throw e;}
   state.segments[s.id]={...entry,audioPath:output,reusedFrom:{work:prior,id:s.id},reusedAt:new Date().toISOString()};reused++;
  }
 }
 const stateFile=path.join(work,'voice_state.json');
 try{await fs.writeFile(stateFile,JSON.stringify(state,null,2)+'\n',{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
 const diagnostic={lessonNo:n,originalSegmentCount:oldSegments.length,shortSegmentCount:spec.segments.length,reusedAudioSegments:reused,
  completeTextPreserved:oldSegments.map(s=>s.spokenText).join('')===spec.segments.map(s=>s.spokenText).join(''),pages:spec.scopePages};
 await fs.writeFile(path.join(work,'short_chunk_preparation.json'),JSON.stringify(diagnostic,null,2)+'\n');summary.push(diagnostic);
}
await fs.writeFile(path.join(root,'preparation_summary.json'),JSON.stringify({lessons:summary},null,2)+'\n');
console.log(JSON.stringify({root,lessons:summary.length,segments:summary.reduce((n,s)=>n+s.shortSegmentCount,0),reused:summary.reduce((n,s)=>n+s.reusedAudioSegments,0)}));

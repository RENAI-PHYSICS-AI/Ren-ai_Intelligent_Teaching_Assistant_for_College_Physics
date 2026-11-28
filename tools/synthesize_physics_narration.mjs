// Checkpointed narration production for the user-approved, LAN-only Qwen voice.
// Never automatically resubmits a request whose submission outcome is unknown.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const specPath=path.resolve(process.argv[2]||'tmp/physics_teacher_voice_20261023/module01/script.json');
const work=path.dirname(specPath),statePath=path.join(work,'voice_state.json');
const spec=JSON.parse(await fs.readFile(specPath,'utf8'));
const profile=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261022/voice_profile_approved.json','utf8'));
if(!profile.approvedByUser||profile.mode!=='x_vector_only')throw Error('Approved voice profile missing or changed');
const base=new URL(profile.serviceOrigin);
if(base.origin!=='http://192.168.1.237:8001')throw Error('Unapproved service origin');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const specSha=sha(Buffer.from(JSON.stringify(spec)));
let state;
try{state=JSON.parse(await fs.readFile(statePath,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
state??={specSha,profile,createdAt:new Date().toISOString(),status:'prepared',segments:{},cloudServiceCalled:false};
if(state.specSha!==specSha){
 if(state.status==='prepared'&&Object.keys(state.segments).length===0){state.previousPreparedSpecSha=state.specSha;state.specSha=specSha;}
 else throw Error('Script changed since this checkpoint; use a new module work directory');
}
await fs.mkdir(path.join(work,'audio'),{recursive:true});
async function save(){await fs.writeFile(statePath,JSON.stringify(state,null,2)+'\n');}
async function req(url,options={},timeout=15000){
 const target=new URL(url,base);if(target.origin!==base.origin)throw Error('Refusing external URL');
 const r=await fetch(target,{...options,redirect:'error',signal:AbortSignal.timeout(timeout)});
 if(!r.ok)throw Error(`${target.pathname}: HTTP ${r.status}: ${(await r.text()).slice(0,1200)}`);
 return r;
}
function pcmWav(b){
 if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE')throw Error('Invalid WAV');
 let fmt,data;for(let p=12;p+8<=b.length;){const kind=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4);if(p+8+n>b.length)throw Error('Truncated WAV');
 if(kind==='fmt ')fmt={format:b.readUInt16LE(p+8),channels:b.readUInt16LE(p+10),sampleRate:b.readUInt32LE(p+12),byteRate:b.readUInt32LE(p+16),bits:b.readUInt16LE(p+22)};
 if(kind==='data')data=b.subarray(p+8,p+8+n);p+=8+n+(n%2);}
 if(!fmt||!data||fmt.format!==1||fmt.channels!==1||fmt.sampleRate!==24000||fmt.bits!==16)throw Error('Expected mono 24k PCM16');
 let peak=0,sum=0;for(let i=0;i<data.length;i+=2){const x=data.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));sum+=x*x;}
 return {...fmt,data,duration:data.length/fmt.byteRate,peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(sum/(data.length/2))||1e-12)};
}
function wav(data){const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+data.length,4);h.write('WAVE',8);h.write('fmt ',12);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(24000,24);h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(data.length,40);return Buffer.concat([h,data]);}
async function receive(eventId,logPath){
 const r=await req(`/gradio_api/call/run_voice_clone/${eventId}`,{},600000);
 const decoder=new TextDecoder();let pending='';
 for await(const chunk of r.body){const s=decoder.decode(chunk,{stream:true});await fs.appendFile(logPath,s);pending+=s.replace(/\r\n/g,'\n');let end;
  while((end=pending.indexOf('\n\n'))>=0){const block=pending.slice(0,end);pending=pending.slice(end+2);const lines=block.split('\n'),event=lines.find(x=>x.startsWith('event:'))?.slice(6).trim(),payload=lines.filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');
   if(event==='error')throw Error(`Generation error: ${payload}`);if(event==='complete')return JSON.parse(payload);
  }
 }
 throw Error('Stream ended without completion; preserve event ID and do not resubmit blindly');
}
try{
 if(!Array.isArray(spec.segments)||!spec.segments.length)throw Error('No script segments');
 if(spec.fullLesson&&spec.segments.some(s=>[...s.spokenText.replace(/\s/g,'')].length>135))throw Error('Full-lesson safety gate: use short_segments specs with at most 135 characters per utterance; long output may hit the observed service duration ceiling');
 const ids=new Set();for(const s of spec.segments){if(!/^[a-zA-Z0-9_-]+$/.test(s.id)||ids.has(s.id)||!s.spokenText?.trim()||!Number.isInteger(s.page))throw Error('Invalid or duplicate segment');ids.add(s.id);}
 const reference=await fs.readFile(profile.referenceFile);if(sha(reference)!==profile.referenceSha256)throw Error('Approved reference audio changed');
 await save();
 if(process.argv.includes('--prepare-only')){console.log(JSON.stringify({status:'prepared',specPath,segments:spec.segments.length,characters:spec.segments.reduce((n,s)=>n+s.spokenText.length,0)}));process.exit(0);}
 let info,html;
 try{[info,html]=await Promise.all([req('/gradio_api/info').then(r=>r.json()),req('/').then(r=>r.text())]);}
 catch(e){state.status='service_unavailable';state.lastError=String(e);await save();throw e;}
 const config=JSON.parse(html.match(/window\.gradio_config = (.*?);<\/script>/s)?.[1]||'null');
 const header=config?.components?.find(x=>x.type==='markdown')?.props?.value||'';
 if(!header.includes(profile.model)||!header.includes('`base`'))throw Error('Remote model no longer matches approved voice');
 const parameters=info.named_endpoints?.['/run_voice_clone']?.parameters?.map(x=>x.parameter_name);
 if(JSON.stringify(parameters)!==JSON.stringify(['ref_aud','ref_txt','use_xvec','text','lang_disp']))throw Error('Voice API signature changed');
 state.modelHeader=header;
 const queue=await(await req('/gradio_api/queue/status')).json();if(queue.queue_size>0)throw Error('Other work is queued; no new generation submitted');
 const form=new FormData();form.append('files',new Blob([reference],{type:'audio/wav'}),'teacher_reference_approved.wav');
 const uploaded=await(await req('/gradio_api/upload',{method:'POST',body:form},30000)).json();
 if(!Array.isArray(uploaded)||typeof uploaded[0]!=='string')throw Error('Unexpected upload response');
 state.status='producing';state.uploadedReference=uploaded[0];await save();
 for(const segment of spec.segments){
  const audioPath=path.join(work,'audio',`${segment.id}.wav`);let entry=state.segments[segment.id];
  if(entry?.status==='completed'){
   const b=await fs.readFile(audioPath);if(sha(b)!==entry.sha256)throw Error(`Previously completed audio changed: ${segment.id}`);continue;
  }
  // Explicit bounded recovery only after an observed terminal 404 on retrieval.
  // A merely disconnected or timed-out event is never resubmitted here.
  if(entry?.eventId&&process.argv.includes('--retry-missing-events')&&!entry.missingEventRecovered){
   let log='';try{log=await fs.readFile(path.join(work,'audio',`${segment.id}.sse`),'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
   if(/event: error\s+data: "404: Not Found"/.test(log)){
    entry.lostEventHistory=[...(entry.lostEventHistory||[]),{eventId:entry.eventId,reason:'retrieval returned terminal 404',at:new Date().toISOString()}];
    entry.missingEventRecovered=true;delete entry.eventId;entry.status='prepared';await save();
    console.log(JSON.stringify({phase:'retry_confirmed_missing_event',id:segment.id,previousEvents:entry.lostEventHistory}));
   }
  }
  if(entry?.status==='submitting'&&!entry.eventId)throw Error(`Ambiguous previous submission for ${segment.id}; inspect server before authorizing resubmission`);
  entry??={status:'prepared'};state.segments[segment.id]=entry;
  if(!entry.eventId){
   entry.status='submitting';entry.startedAt=new Date().toISOString();await save();
   const data=[{path:uploaded[0],orig_name:'teacher_reference_approved.wav',mime_type:'audio/wav',meta:{_type:'gradio.FileData'}},'',true,segment.spokenText,'Chinese'];
   const q=await(await req('/gradio_api/call/run_voice_clone',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})})).json();
   if(!q.event_id)throw Error('No event ID');entry.eventId=q.event_id;entry.status='submitted';await save();
  }
  console.log(JSON.stringify({phase:'generating',segment:segment.id,page:segment.page,eventId:entry.eventId,completed:Object.values(state.segments).filter(x=>x.status==='completed').length,total:spec.segments.length}));
  // A completed event can disappear from Gradio after retrieval. If the only
  // interrupted step was its download, use the persisted same-origin result.
  const result=entry.result||await receive(entry.eventId,path.join(work,'audio',`${segment.id}.sse`));entry.result=result;await save();
  const output=result[0];if(!output?.url&&!output?.path)throw Error(`No output audio: ${JSON.stringify(result)}`);
  const url=output.url||`/gradio_api/file=${encodeURIComponent(output.path)}`;
  const b=Buffer.from(await(await req(url,{},30000)).arrayBuffer()),inspection=pcmWav(b);
  const chars=segment.spokenText.replace(/[\s，。！？、；：,.!?]/g,'').length,rate=chars/inspection.duration;
  if(spec.fullLesson&&inspection.duration>=40.7){
   await fs.writeFile(audioPath+'.rejected.wav',b,{flag:'wx'});
   throw Error(`Possible generation ceiling/repetition for ${segment.id}: ${inspection.duration}s; retained rejected WAV for diagnosis, do not publish`);
  }
  if(inspection.duration<1||inspection.rmsDbfs < -50 || rate>11 || rate<1)throw Error(`Audio sanity check failed for ${segment.id}: ${inspection.duration}s, ${rate} chars/s`);
  try{await fs.writeFile(audioPath,b,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||sha(await fs.readFile(audioPath))!==sha(b))throw e;}
  const {data,...stats}=inspection;Object.assign(entry,{status:'completed',audioPath,sha256:sha(b),inspection:stats,charactersPerSecond:rate,transcriptVerified:false,completedAt:new Date().toISOString()});await save();
  console.log(JSON.stringify({phase:'segment_completed',id:segment.id,duration:inspection.duration,stats}));
 }
 const gapSeconds=.3,gap=Buffer.alloc(Math.round(48000*gapSeconds)),buffers=[],segments=[];let cursor=0;
 for(let i=0;i<spec.segments.length;i++){
  const s=spec.segments[i],b=await fs.readFile(state.segments[s.id].audioPath),p=pcmWav(b);buffers.push(p.data);segments.push({...s,start:cursor,end:cursor+p.duration,audioPath:state.segments[s.id].audioPath});cursor+=p.duration;
  if(i<spec.segments.length-1){buffers.push(gap);cursor+=gapSeconds;}
 }
 const combined=wav(Buffer.concat(buffers)),combinedPath=path.join(work,'narration.wav');
 try{await fs.writeFile(combinedPath,combined,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||sha(await fs.readFile(combinedPath))!==sha(combined))throw e;}
 const timeline={course:spec.course,lessonNo:spec.lessonNo,moduleTitle:spec.moduleTitle,durationSeconds:cursor,gapSeconds,combinedAudio:combinedPath,combinedAudioSha256:sha(combined),segments,exactSegmentBoundaries:true,withinSegmentWordAlignmentVerified:false};
 await fs.writeFile(path.join(work,'timeline.json'),JSON.stringify(timeline,null,2)+'\n');
 state.status='audio_complete';state.completedAt=new Date().toISOString();state.totalDuration=cursor;await save();console.log(JSON.stringify({status:state.status,work,duration:cursor,segments:segments.length}));
}catch(e){state.lastError=String(e.stack||e);state.lastFailureAt=new Date().toISOString();if(state.status!=='service_unavailable')state.status='needs_attention';await save();console.error(state.lastError);process.exitCode=1;}

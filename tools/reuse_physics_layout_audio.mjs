// Local-only byte-exact audio migration for the separate PDF-layout revision.
// No synth import, HTTP client, event submission, or inference is used here.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {sha,same,hashFile} from './full_physics_production_plan.mjs';
import {readPcmWav,srtTime} from './align_physics_lesson_captions.mjs';

export const OLD_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const NEW_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const OLD_PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const canonical=o=>sha(Buffer.from(JSON.stringify(o)));
const check=(condition,message)=>{if(!condition)throw Error('Layout audio migration rejected: '+message);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);

export function inspectCompletedAudio(buffer,segment,entry){
 check(entry?.status==='completed'&&hash(entry.sha256)&&sha(buffer)===entry.sha256,'completed WAV SHA differs');
 check(typeof segment.id==='string'&&/^[A-Za-z0-9_-]+$/u.test(segment.id),'unsafe segment ID');
 check(segment.captionText===segment.spokenText&&segment.spokenText.trim()&&[...segment.spokenText.replace(/\s/gu,'')].length<=100,'speech/caption or utterance size differs');
 const w=readPcmWav(buffer);
 check(w.format===1&&w.channels===1&&w.sampleRate===24000&&w.bits===16&&w.byteRate===48000&&w.blockAlign===2,'requires mono PCM16 24k WAV');
 check(w.duration>=1&&w.duration<40.7,'short or capped WAV cannot be imported');
 let peak=0,power=0;
 for(let i=0;i<w.data.length;i+=2){const x=w.data.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));power+=x*x;}
 const inspection={format:1,channels:1,sampleRate:24000,byteRate:48000,bits:16,duration:w.duration,peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(power/(w.data.length/2))||1e-12)};
 const charactersPerSecond=segment.spokenText.replace(/[\s，。！？、；：,.!?]/gu,'').length/w.duration;
 check(inspection.rmsDbfs>=-50&&charactersPerSecond>=1&&charactersPerSecond<=11,'silent or unreasonable rate');
 for(const [k,v]of Object.entries(inspection))check(Number.isFinite(entry.inspection?.[k])&&Math.abs(entry.inspection[k]-v)<1e-8,'stored PCM inspection drift: '+k);
 check(Number.isFinite(entry.charactersPerSecond)&&Math.abs(entry.charactersPerSecond-charactersPerSecond)<1e-8,'stored character rate drift');
 return {wav:w,inspection,charactersPerSecond};
}

export function validateExactScripts(oldBytes,newBytes,voice,profile){
 check(Buffer.isBuffer(oldBytes)&&Buffer.isBuffer(newBytes)&&oldBytes.equals(newBytes),'layout may not change any script byte');
 const spec=JSON.parse(oldBytes);
 check(['dawua','dawub'].includes(spec.courseId)&&Number.isInteger(spec.lessonNo)&&spec.lessonNo>=1&&spec.lessonNo<=20,'only fixed affected A/B lessons');
 check(!(spec.courseId==='dawua'&&spec.lessonNo===7)&&!(spec.courseId==='dawub'&&spec.lessonNo===1),'unaffected lesson must retain old production');
 check(spec.fullLesson===true&&spec.segments?.length>0&&voice?.status==='audio_complete','requires entire completed old narration, never partial/rejected audio');
 check(voice.specSha===canonical(spec)&&same(voice.profile,profile),'old voice spec/profile differs');
 check(same(Object.keys(voice.segments||{}).sort(),spec.segments.map(s=>s.id).sort()),'foreign or missing voice IDs');
 check(new Set(spec.segments.map(s=>s.id)).size===spec.segments.length,'duplicate IDs');
 return spec;
}

export function migrateTimeline(spec,oldTimeline,pcmRows,oldWork,newWork,combinedBytes){
 check(oldTimeline.course===spec.course&&oldTimeline.lessonNo===spec.lessonNo&&oldTimeline.moduleTitle===spec.moduleTitle,'timeline lesson identity differs');
 check(oldTimeline.gapSeconds===.3&&oldTimeline.exactSegmentBoundaries===true&&oldTimeline.withinSegmentWordAlignmentVerified===false,'unexpected timeline timing/verification policy');
 check(at(oldTimeline.combinedAudio,path.join(oldWork,'narration.wav'))&&oldTimeline.combinedAudioSha256===sha(combinedBytes),'old combined audio binding differs');
 check(Array.isArray(oldTimeline.segments)&&oldTimeline.segments.length===spec.segments.length&&pcmRows.length===spec.segments.length,'timeline/PCM count differs');
 const combined=readPcmWav(combinedBytes),parts=[];let cursor=0;
 check(combined.format===1&&combined.channels===1&&combined.sampleRate===24000&&combined.bits===16&&combined.byteRate===48000,'combined PCM geometry differs');
 for(let i=0;i<spec.segments.length;i++){
  const s=spec.segments[i],old=oldTimeline.segments[i],row=pcmRows[i];
  check(row.id===s.id,'PCM rows reordered');
  const expected={...s,start:cursor,end:cursor+row.wav.duration,audioPath:path.join(oldWork,'audio',s.id+'.wav')};
  check(same(old,expected),'timeline changed frozen speech/identity/path/bounds: '+s.id);
  parts.push(row.wav.data);cursor+=row.wav.duration;
  if(i<spec.segments.length-1){parts.push(Buffer.alloc(14400));cursor+=.3;}
 }
 check(cursor===oldTimeline.durationSeconds&&Math.abs(combined.duration-cursor)<1e-7,'combined duration differs');
 check(combined.data.equals(Buffer.concat(parts)),'combined WAV is not exact ordered source PCM with .3s zero gaps');
 const next=structuredClone(oldTimeline);next.combinedAudio=path.join(newWork,'narration.wav');
 for(const s of next.segments)s.audioPath=path.join(newWork,'audio',s.id+'.wav');
 return next;
}

export function exactSrt(cues,segments){
 const byId=new Map(segments.map(s=>[s.id,s]));let previousEnd=0;
 return cues.map((c,i)=>{const s=byId.get(c.segmentId);check(s,'foreign SRT cue ID');
  const start=Math.max(previousEnd,Math.ceil(s.start*1000-1e-7),Math.round(c.start*1000));
  const end=Math.min(Math.floor(s.end*1000+1e-7),Math.round(c.end*1000));
  check(end>start,'invalid SRT cue quantization');previousEnd=end;
  return `${i+1}\n${srtTime(start)} --> ${srtTime(end)}\n${c.text}\n`;
 }).join('\n');
}

export function migrateCaptions(oldCaptions,oldTimelineBytes,newTimelineBytes,oldWork,newWork,voice,srtBytes){
 const oldTimeline=JSON.parse(oldTimelineBytes),nextTimeline=JSON.parse(newTimelineBytes);
 check(at(oldCaptions.sourceTimelinePath,path.join(oldWork,'timeline.json'))&&oldCaptions.sourceTimelineSha256===sha(oldTimelineBytes),'caption timeline binding differs');
 for(const k of ['alignmentVerified','wordOrSentenceRecognitionPerformed','listeningVerificationPerformed','audioModified','spokenTextModified','remoteServiceCalled'])check(oldCaptions[k]===false,'caption verification/scope silently broadened: '+k);
 check(oldCaptions.exactSegmentBoundaries===true&&oldCaptions.totalDurationSeconds===oldTimeline.durationSeconds,'caption duration differs');
 check(oldCaptions.segments?.length===oldTimeline.segments.length&&oldCaptions.cues?.length>0,'caption coverage missing');
 let previousCueEnd=0;const byId=new Map(oldTimeline.segments.map(s=>[s.id,s]));
 for(let i=0;i<oldTimeline.segments.length;i++){
  const s=oldTimeline.segments[i],c=oldCaptions.segments[i],e=voice.segments[s.id];
  check(c.id===s.id&&c.page===s.page&&c.start===s.start&&c.end===s.end&&c.sourceCaptionText===s.captionText&&c.sourceSpokenText===s.spokenText,'caption segment text/order/bounds differs');
  check(at(c.audioPath,path.join(oldWork,'audio',s.id+'.wav'))&&c.audioSha256===e.sha256&&Math.abs(c.audioDuration-(s.end-s.start))<1e-7,'caption audio differs');
  const cues=oldCaptions.cues.filter(c=>c.segmentId===s.id);
  check(cues.length===c.cueCount&&cues.length>0&&cues.map(c=>c.text).join('').replace(/\s/gu,'')===s.captionText.replace(/\s/gu,''),'caption exact complete text differs');
 }
 for(const c of oldCaptions.cues){const s=byId.get(c.segmentId);check(s&&c.page===s.page&&c.alignmentVerified===false&&typeof c.text==='string'&&c.text.trim(),'foreign/empty/overclaimed caption cue');
  check(Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.end>c.start&&c.start>=s.start&&c.end<=s.end&&c.start>=previousCueEnd,'cue bounds/order differ');previousCueEnd=c.end;
 }
 check(Buffer.from(exactSrt(oldCaptions.cues,oldTimeline.segments)).equals(srtBytes),'original SRT is not exact current cues');
 const next=structuredClone(oldCaptions);next.sourceTimelinePath=path.join(newWork,'timeline.json');next.sourceTimelineSha256=sha(newTimelineBytes);
 for(const s of next.segments)s.audioPath=path.join(newWork,'audio',s.id+'.wav');
 check(same(next.cues,oldCaptions.cues)&&same(nextTimeline.segments.map(({audioPath,...s})=>s),oldTimeline.segments.map(({audioPath,...s})=>s)),'timing/text changed during path-only migration');
 return next;
}

export async function regularIndependent(file){
 const st=await fs.lstat(file);check(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'requires independent regular file: '+file);return st;
}
export async function writeExactIndependent(file,data){
 try{await fs.writeFile(file,data,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}
 await regularIndependent(file);check((await fs.readFile(file)).equals(data),'existing/output bytes differ: '+file);
}

const voiceTemporary=(file,data)=>path.join(path.dirname(file),'.voice_state.layout-import-'+sha(data)+'.tmp');
export async function inspectVoiceDestination(file,data){
 let st;try{st=await fs.lstat(file);}catch(e){if(e.code==='ENOENT')return {exists:false};throw e;}
 check(st.isFile()&&!st.isSymbolicLink()&&[1,2].includes(st.nlink)&&(await fs.readFile(file)).equals(data),'destination voice already produced or differs');
 if(st.nlink===1)return {exists:true,linkedStage:false};
 const temporary=voiceTemporary(file,data),t=await fs.lstat(temporary);
 check(t.isFile()&&!t.isSymbolicLink()&&t.nlink===2&&t.dev===st.dev&&t.ino===st.ino&&(await fs.readFile(temporary)).equals(data),'two-link checkpoint lacks its exact owned staging inode');
 return {exists:true,linkedStage:true,temporary,dev:t.dev,ino:t.ino};
}
export async function writeVoiceStateAtomically(file,data){
 // Hard-link commit is atomic and no-replace, unlike a platform rename which
 // could overwrite a concurrently created checkpoint. Remove only our exact
 // staging inode; the finished checkpoint is independent nlink=1 afterward.
 const existing=await inspectVoiceDestination(file,data);
 if(existing.exists){if(existing.linkedStage){const t=await fs.lstat(existing.temporary);check(t.dev===existing.dev&&t.ino===existing.ino&&t.nlink===2&&(await fs.readFile(existing.temporary)).equals(data),'staging changed during recovery');await fs.unlink(existing.temporary);await regularIndependent(file);}return;}
 const temporary=voiceTemporary(file,data);
 try{const h=await fs.open(temporary,'wx');try{await h.writeFile(data);await h.sync();}finally{await h.close();}}catch(e){if(e.code!=='EEXIST')throw e;}
 const before=await regularIndependent(temporary);check((await fs.readFile(temporary)).equals(data),'voice staging bytes differ');
 try{
  try{await fs.link(temporary,file);}catch(e){if(e.code!=='EEXIST')throw e;check((await fs.readFile(file)).equals(data),'concurrent voice checkpoint differs');}
 }finally{
  const current=await fs.lstat(temporary);check(current.isFile()&&!current.isSymbolicLink()&&current.dev===before.dev&&current.ino===before.ino&&(await fs.readFile(temporary)).equals(data),'voice staging ownership changed; retaining evidence');
  await fs.unlink(temporary);
 }
 await regularIndependent(file);check((await fs.readFile(file)).equals(data),'atomic checkpoint readback differs');
}

// Disk orchestration is deliberately not a production CLI until the separate
// immutable layout-plan/commit guard is available and independently reviewed.
export async function inspectAudioBundle({oldContext,newContext,oldLesson,newLesson}){
 check(at(oldContext.root,OLD_ROOT)&&at(newContext.root,NEW_ROOT)&&oldContext.planSha256===OLD_PLAN_SHA,'fixed root/old plan differs');
 check(oldLesson.courseId===newLesson.courseId&&oldLesson.lessonNo===newLesson.lessonNo&&same(oldContext.profile,newContext.profile),'cross lesson/profile');
 const inputs=new Map();
 async function read(file){await regularIndependent(file);const b=await fs.readFile(file);inputs.set(file,sha(b));return b;}
 const oldSpec=await read(path.join(oldLesson.workDirectory,'script.json')),newSpec=await read(path.join(newLesson.workDirectory,'script.json'));
 const voiceBytes=await read(path.join(oldLesson.workDirectory,'voice_state.json')),voice=JSON.parse(voiceBytes),spec=validateExactScripts(oldSpec,newSpec,voice,newContext.profile);
 const rows=[];
 for(const s of spec.segments){const file=path.join(oldLesson.workDirectory,'audio',s.id+'.wav'),entry=voice.segments[s.id];check(at(entry.audioPath,file),'checkpoint WAV path differs');const buffer=await read(file);rows.push({id:s.id,buffer,entry,...inspectCompletedAudio(buffer,s,entry)});}
 const timelineBytes=await read(path.join(oldLesson.workDirectory,'timeline.json')),combinedBytes=await read(path.join(oldLesson.workDirectory,'narration.wav'));
 const timeline=migrateTimeline(spec,JSON.parse(timelineBytes),rows,oldLesson.workDirectory,newLesson.workDirectory,combinedBytes),newTimelineBytes=bytes(timeline);
 const captionBytes=await read(path.join(oldLesson.workDirectory,'captions.json')),srtBytes=await read(path.join(oldLesson.workDirectory,'字幕.srt'));
 const captions=migrateCaptions(JSON.parse(captionBytes),timelineBytes,newTimelineBytes,oldLesson.workDirectory,newLesson.workDirectory,voice,srtBytes);
 for(const [file,h]of inputs)check(await hashFile(file)===h,'old input changed during local inspection: '+file);
 return {spec,oldSpec,newSpec,voice,voiceBytes,rows,combinedBytes,timelineBytes,newTimelineBytes,captionBytes,newCaptionBytes:bytes(captions),srtBytes,inputs:[...inputs].map(([path,sha256])=>({path,sha256})),noNetworkCalls:true,noNewInference:true,noNewListening:true};
}

export function makeImportedVoice(bundle,{oldContext,newContext,oldLesson,newLesson,importedAt,receiptPath}){
 check(Number.isFinite(Date.parse(importedAt)),'invalid import timestamp');
 const voice={specSha:canonical(bundle.spec),profile:structuredClone(newContext.profile),createdAt:importedAt,status:'audio_complete',segments:{},cloudServiceCalled:false,completedAt:importedAt,totalDuration:JSON.parse(bundle.newTimelineBytes).durationSeconds,
  audioImport:{method:'layout-only-independent-exact-completed-audio-copy',receiptPath,oldProductionRoot:oldContext.root,oldProductionPlanSha256:oldContext.planSha256,sourceVoiceStateSha256:sha(bundle.voiceBytes),remoteTtsCalls:0,noNewListening:true,noNewInference:true}};
 for(const row of bundle.rows)voice.segments[row.id]={status:'completed',audioPath:path.join(newLesson.workDirectory,'audio',row.id+'.wav'),sha256:sha(row.buffer),inspection:row.inspection,charactersPerSecond:row.charactersPerSecond,transcriptVerified:false,completedAt:row.entry.completedAt,importedAt,
  reuse:{sourceWorkDirectory:oldLesson.workDirectory,sourceSpecRawSha256:sha(bundle.oldSpec),sourceVoiceStateSha256:sha(bundle.voiceBytes),sourceEntrySha256:canonical(row.entry),oldCheckpointEntry:structuredClone(row.entry),newRequestSubmitted:false}};
 return voice;
}

export function parseArguments(args){
 check(args.every(a=>/^--course=(dawua|dawub)$/u.test(a)||/^--lesson=\d+$/u.test(a)||a==='--import'||a==='--dry-run'),'unknown argument');
 for(const k of ['course','lesson'])check(args.filter(a=>a.startsWith('--'+k+'=')).length===1,'exactly one '+k+' required');
 check(args.filter(a=>a==='--import'||a==='--dry-run').length===1,'explicit one --dry-run or --import required');
 const course=args.find(a=>a.startsWith('--course=')).slice(9),lesson=Number(args.find(a=>a.startsWith('--lesson=')).slice(9));
 check(Number.isInteger(lesson)&&lesson>=1&&lesson<=20&&!(course==='dawua'&&lesson===7)&&!(course==='dawub'&&lesson===1),'only affected 38 lessons');
 return {course,lesson,write:args.includes('--import')};
}

// This operation cannot generate sound or recover any event. A missing/partial
// old voice (including A06's rejected 40.88s output) always stops at inspection.
export async function importLayoutAudio({course,lesson,write=false}){
 const guard=await import('./prepare_physics_layout_revision.mjs');
 const revision=await guard.loadLayoutRevision(NEW_ROOT),{oldContext,newContext}=revision;
 const oldLesson=oldContext.plan.lessons.find(l=>l.courseId===course&&l.lessonNo===lesson),newLesson=newContext.plan.lessons.find(l=>l.courseId===course&&l.lessonNo===lesson);
 check(oldLesson&&newLesson,'lesson missing from fixed plans');
 const baseline=await guard.verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});check(baseline.ready===true,'new canonical PDF is not actually committed');
 const bundle=await inspectAudioBundle({oldContext,newContext,oldLesson,newLesson});
 if(!write)return {status:'validated-not-imported',course,lesson,segments:bundle.rows.length,sourceInputs:bundle.inputs.length,noNetworkCalls:true,noNewInference:true,noNewListening:true};
 const work=newLesson.workDirectory,lockPath=path.join(work,'.layout_audio_import.lock'),operationPath=path.join(work,'audio_reuse_operation.json'),receiptPath=path.join(work,'audio_reuse_receipt.json');
 const lock=await fs.open(lockPath,'wx'),lockBytes=bytes({pid:process.pid,token:crypto.randomUUID(),startedAt:new Date().toISOString(),course,lesson,operation:'local-audio-import-no-TTS'});let lockClosed=false;
 try{
  await lock.writeFile(lockBytes);await lock.sync();await lock.close();lockClosed=true;
  let operation;
  try{await regularIndependent(operationPath);operation=JSON.parse(await fs.readFile(operationPath));}catch(e){if(e.code!=='ENOENT')throw e;operation={schemaVersion:1,createdAt:new Date().toISOString(),courseId:course,lessonNo:lesson,newPlanSha256:newContext.planSha256,oldPlanSha256:oldContext.planSha256,oldVoiceSha256:sha(bundle.voiceBytes),scriptSha256:sha(bundle.oldSpec)};await writeExactIndependent(operationPath,bytes(operation));}
  check(operation.schemaVersion===1&&operation.courseId===course&&operation.lessonNo===lesson&&operation.newPlanSha256===newContext.planSha256&&operation.oldPlanSha256===oldContext.planSha256&&operation.oldVoiceSha256===sha(bundle.voiceBytes)&&operation.scriptSha256===sha(bundle.oldSpec),'operation checkpoint differs; no rebinding');
  const state=makeImportedVoice(bundle,{oldContext,newContext,oldLesson,newLesson,importedAt:operation.createdAt,receiptPath}),stateBytes=bytes(state),voicePath=path.join(work,'voice_state.json');
  await inspectVoiceDestination(voicePath,stateBytes);
  const audioDir=path.join(work,'audio');await fs.mkdir(audioDir,{recursive:true});const ads=await fs.lstat(audioDir);check(ads.isDirectory()&&!ads.isSymbolicLink(),'destination audio directory cannot be linked');
  const expectedNames=new Set(bundle.rows.map(r=>r.id+'.wav'));for(const name of await fs.readdir(audioDir))check(expectedNames.has(name),'destination has unexpected event/SSE/foreign audio file');
  const outputs=[];
  async function copy(name,data){const file=path.join(work,name);await writeExactIndependent(file,data);outputs.push({path:file,sha256:sha(data),bytes:data.length});}
  await copy('audio_reuse_source_voice_state.json',bundle.voiceBytes);
  await copy('audio_reuse_source_timeline.json',bundle.timelineBytes);
  await copy('audio_reuse_source_captions.json',bundle.captionBytes);
  for(const row of bundle.rows)await copy(path.join('audio',row.id+'.wav'),row.buffer);
  await copy('narration.wav',bundle.combinedBytes);await copy('timeline.json',bundle.newTimelineBytes);await copy('captions.json',bundle.newCaptionBytes);await copy('字幕.srt',bundle.srtBytes);
  const receipt={schemaVersion:1,kind:'layout_audio_byte_exact_local_import',productionId:newContext.plan.productionId,createdAt:operation.createdAt,courseId:course,lessonNo:lesson,oldRoot:oldContext.root,newRoot:newContext.root,oldPlanSha256:oldContext.planSha256,newPlanSha256:newContext.planSha256,manifestSha256:revision.manifestSha256,scriptSha256:sha(bundle.oldSpec),oldVoiceStateSha256:sha(bundle.voiceBytes),newVoiceStateSha256:sha(stateBytes),segmentIds:bundle.rows.map(r=>r.id),sourceInputs:bundle.inputs,outputs:[...outputs,{path:voicePath,sha256:sha(stateBytes),bytes:stateBytes.length}],pathOnlyMigrations:['timeline.combinedAudio','timeline.segments[].audioPath','captions.sourceTimelinePath','captions.sourceTimelineSha256','captions.segments[].audioPath'],combinedAudioAndSrtByteIdentical:true,remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false};
  // Recheck both immutable contexts, actual committed source and every old
  // input before making the complete destination checkpoint visible.
  for(const e of bundle.inputs)check(await hashFile(e.path)===e.sha256,'source changed during copy: '+e.path);
  const again=await guard.loadLayoutRevision(NEW_ROOT);check(again.newContext.planSha256===newContext.planSha256&&again.manifestSha256===revision.manifestSha256,'layout revision drift');
  const after=await guard.verifyLayoutLessonBaseline(again,newLesson,{requireCommitted:true});check(after.ready===true,'source commit no longer ready');
  await writeExactIndependent(receiptPath,bytes(receipt));await writeVoiceStateAtomically(voicePath,stateBytes);
  for(const e of receipt.outputs)check(await hashFile(e.path)===e.sha256,'destination changed after copy: '+e.path);
  return {status:'local-audio-imported',course,lesson,segments:bundle.rows.length,receiptPath,receiptSha256:await hashFile(receiptPath),noNetworkCalls:true,noNewInference:true,noNewListening:true};
 }finally{if(!lockClosed)await lock.close();await regularIndependent(lockPath);check((await fs.readFile(lockPath)).equals(lockBytes),'import lock ownership changed; not removing it');await fs.unlink(lockPath);}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(await importLayoutAudio(parseArguments(process.argv.slice(2)))));}catch(e){console.error(String(e.stack||e));process.exitCode=1;}
}

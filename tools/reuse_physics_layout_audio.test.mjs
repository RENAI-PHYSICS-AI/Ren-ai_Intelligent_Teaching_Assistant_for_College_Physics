import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import {sha} from './full_physics_production_plan.mjs';
import {inspectCompletedAudio,validateExactScripts,migrateTimeline,migrateCaptions,exactSrt,makeImportedVoice,parseArguments,writeVoiceStateAtomically,inspectVoiceDestination} from './reuse_physics_layout_audio.mjs';

const json=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const clone=o=>structuredClone(o);
function wav(data,rate=24000){const b=Buffer.alloc(44+data.length);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(data.length,40);data.copy(b,44);return b;}
function fixture(){
 const oldWork=path.resolve('fixture/old/A01'),newWork=path.resolve('fixture/new/A01'),profile={referenceSha256:'a'.repeat(64)};
 const segments=[1,2].map(n=>({id:`p0${n}-01`,page:n,title:'题目',spokenText:'请先独立判断',captionText:'请先独立判断',sourceNarrationSha256:'b'.repeat(64)}));
 const spec={courseId:'dawua',course:'大学物理A',lessonNo:1,moduleTitle:'测试',fullLesson:true,segments};
 const data=Buffer.alloc(48000);for(let i=0;i<data.length;i+=2)data.writeInt16LE(1000,i);
 const audio=wav(data),db=20*Math.log10(1000/32768),inspection={format:1,channels:1,sampleRate:24000,byteRate:48000,bits:16,duration:1,peakDbfs:db,rmsDbfs:db};
 const voice={status:'audio_complete',profile,specSha:sha(Buffer.from(JSON.stringify(spec))),segments:{}};
 const rows=segments.map(s=>{const entry={status:'completed',audioPath:path.join(oldWork,'audio',s.id+'.wav'),sha256:sha(audio),inspection,charactersPerSecond:6};voice.segments[s.id]=entry;return {id:s.id,buffer:audio,entry,...inspectCompletedAudio(audio,s,entry)};});
 const combined=wav(Buffer.concat([data,Buffer.alloc(14400),data]));
 const timeline={course:spec.course,lessonNo:1,moduleTitle:spec.moduleTitle,durationSeconds:2.3,gapSeconds:.3,combinedAudio:path.join(oldWork,'narration.wav'),combinedAudioSha256:sha(combined),segments:segments.map((s,i)=>({...s,start:i?1.3:0,end:i?2.3:1,audioPath:path.join(oldWork,'audio',s.id+'.wav')})),exactSegmentBoundaries:true,withinSegmentWordAlignmentVerified:false};
 const timelineBytes=json(timeline),next=migrateTimeline(spec,timeline,rows,oldWork,newWork,combined),newTimelineBytes=json(next);
 const cues=timeline.segments.map(s=>({start:s.start,end:s.end,text:s.captionText,segmentId:s.id,page:s.page,alignmentVerified:false}));
 const captions={sourceTimelinePath:path.join(oldWork,'timeline.json'),sourceTimelineSha256:sha(timelineBytes),alignmentVerified:false,wordOrSentenceRecognitionPerformed:false,listeningVerificationPerformed:false,audioModified:false,spokenTextModified:false,remoteServiceCalled:false,exactSegmentBoundaries:true,totalDurationSeconds:2.3,cues,segments:timeline.segments.map(s=>({id:s.id,page:s.page,start:s.start,end:s.end,sourceCaptionText:s.captionText,sourceSpokenText:s.spokenText,audioDuration:1,cueCount:1,audioPath:s.audioPath,audioSha256:sha(audio)}))};
 const srt=Buffer.from(exactSrt(cues,timeline.segments));return {oldWork,newWork,profile,spec,audio,voice,rows,combined,timeline,timelineBytes,newTimelineBytes,captions,srt};
}
test('whole exact scripts, PCM, ordered combined PCM and path-only captions accepted',()=>{
 const f=fixture();assert.deepEqual(validateExactScripts(json(f.spec),json(f.spec),f.voice,f.profile),f.spec);
 const c=migrateCaptions(f.captions,f.timelineBytes,f.newTimelineBytes,f.oldWork,f.newWork,f.voice,f.srt);
 assert.deepEqual(c.cues,f.captions.cues);assert.equal(c.sourceTimelineSha256,sha(f.newTimelineBytes));assert.equal(c.segments[0].audioPath,path.join(f.newWork,'audio','p01-01.wav'));assert.equal(c.listeningVerificationPerformed,false);
});
for(const [name,change]of [
 ['whitespace byte change',f=>[Buffer.concat([json(f.spec),Buffer.from(' ')]),json(f.spec),f.voice,f.profile]],
 ['incomplete old voice',f=>{f.voice.status='needs_attention';return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['wrong spec hash',f=>{f.voice.specSha='c'.repeat(64);return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['wrong profile',f=>[json(f.spec),json(f.spec),f.voice,{referenceSha256:'c'.repeat(64)}]],
 ['foreign segment',f=>{f.voice.segments.bad={};return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['missing segment',f=>{delete f.voice.segments['p01-01'];return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['unaffected A07',f=>{f.spec.lessonNo=7;return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['unaffected B01',f=>{f.spec.courseId='dawub';return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['Physics1',f=>{f.spec.courseId='dawu1';return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['Physics2',f=>{f.spec.courseId='dawu2';return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['outside lesson',f=>{f.spec.lessonNo=21;return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['not full lesson',f=>{f.spec.fullLesson=false;return [json(f.spec),json(f.spec),f.voice,f.profile];}],
 ['duplicate IDs',f=>{f.spec.segments[1].id=f.spec.segments[0].id;return [json(f.spec),json(f.spec),f.voice,f.profile];}]
])test('script rejects '+name,()=>{const f=fixture();assert.throws(()=>validateExactScripts(...change(f)),/rejected/);});

for(const [name,mutate]of [
 ['bad SHA',(f,e)=>{e.sha256='e'.repeat(64);}],['incomplete entry',(f,e)=>{e.status='submitted';}],
 ['rate drift',(f,e)=>{e.charactersPerSecond=5;}],['inspection drift',(f,e)=>{e.inspection={...e.inspection,rmsDbfs:-10};}],
 ['unsafe ID',f=>{f.spec.segments[0].id='../x';}],['caption change',f=>{f.spec.segments[0].captionText='答案';}],
 ['over100',f=>{f.spec.segments[0].spokenText='字'.repeat(101);f.spec.segments[0].captionText='字'.repeat(101);}],
 ['bad RIFF',f=>{f.audio[0]=0;}],['wrong 16k rate',f=>{f.audio.writeUInt32LE(16000,24);f.audio.writeUInt32LE(32000,28);}],
 ['too quiet',f=>{f.audio.fill(0,44);}],['PCM changed',f=>{f.audio[44]=0;}]
])test('PCM rejects '+name,()=>{const f=fixture(),e=clone(f.voice.segments['p01-01']);mutate(f,e);assert.throws(()=>inspectCompletedAudio(f.audio,f.spec.segments[0],e));});

for(const [name,mutate]of [
 ['gap',f=>{f.timeline.gapSeconds=0;}],['false exact bounds',f=>{f.timeline.exactSegmentBoundaries=false;}],
 ['word verified',f=>{f.timeline.withinSegmentWordAlignmentVerified=true;}],['source combined path',f=>{f.timeline.combinedAudio=path.join(f.newWork,'narration.wav');}],
 ['combined SHA',f=>{f.timeline.combinedAudioSha256='f'.repeat(64);}],['lesson',f=>{f.timeline.lessonNo=2;}],
 ['title',f=>{f.timeline.moduleTitle='changed';}],['row order',f=>{f.rows.reverse();}],['segment order',f=>{f.timeline.segments.reverse();}],
 ['time bound',f=>{f.timeline.segments[0].end=.9;}],['speech',f=>{f.timeline.segments[0].spokenText='答案';}],
 ['segment audio path',f=>{f.timeline.segments[0].audioPath=path.join(f.newWork,'audio','p01-01.wav');}],
 ['duration',f=>{f.timeline.durationSeconds=3;}],['nonzero gap',f=>{f.combined[44+48000]=1;f.timeline.combinedAudioSha256=sha(f.combined);}],
 ['changed PCM but rebound hash',f=>{f.combined[44]=1;f.timeline.combinedAudioSha256=sha(f.combined);}]
])test('timeline rejects '+name,()=>{const f=fixture();mutate(f);assert.throws(()=>migrateTimeline(f.spec,f.timeline,f.rows,f.oldWork,f.newWork,f.combined),/rejected/);});

for(const flag of ['alignmentVerified','wordOrSentenceRecognitionPerformed','listeningVerificationPerformed','audioModified','spokenTextModified','remoteServiceCalled'])test('captions reject overclaim '+flag,()=>{const f=fixture();f.captions[flag]=true;assert.throws(()=>migrateCaptions(f.captions,f.timelineBytes,f.newTimelineBytes,f.oldWork,f.newWork,f.voice,f.srt),/rejected/);});
for(const [name,mutate]of [
 ['wrong timeline hash',f=>{f.captions.sourceTimelineSha256='f'.repeat(64);}],['wrong timeline path',f=>{f.captions.sourceTimelinePath=path.join(f.newWork,'timeline.json');}],
 ['false exact',f=>{f.captions.exactSegmentBoundaries=false;}],['wrong duration',f=>{f.captions.totalDurationSeconds=1;}],
 ['missing coverage',f=>{f.captions.segments.pop();}],['wrong source caption',f=>{f.captions.segments[0].sourceCaptionText='答案';}],
 ['wrong source speech',f=>{f.captions.segments[0].sourceSpokenText='答案';}],['wrong path',f=>{f.captions.segments[0].audioPath=path.join(f.newWork,'audio','p01-01.wav');}],
 ['wrong audioSHA',f=>{f.captions.segments[0].audioSha256='f'.repeat(64);}],['wrong durationsegment',f=>{f.captions.segments[0].audioDuration=.5;}],
 ['cueCount',f=>{f.captions.segments[0].cueCount=2;}],['cue text',f=>{f.captions.cues[0].text='答案';}],
 ['cue bounds',f=>{f.captions.cues[0].end=1.1;}],['cue page',f=>{f.captions.cues[0].page=2;}],
 ['cue overclaim',f=>{f.captions.cues[0].alignmentVerified=true;}],['cue order',f=>{f.captions.cues.reverse();}],
 ['SRT bytes',f=>{f.srt=Buffer.concat([f.srt,Buffer.from('\n')]);}]
])test('captions reject '+name,()=>{const f=fixture();mutate(f);assert.throws(()=>migrateCaptions(f.captions,f.timelineBytes,f.newTimelineBytes,f.oldWork,f.newWork,f.voice,f.srt),/rejected/);});

test('new imported checkpoint retains old event only as provenance, never pending request',()=>{
 const f=fixture();f.rows[0].entry.eventId='old-event';
 const bundle={...f,oldSpec:json(f.spec),voiceBytes:json(f.voice)};
 const v=makeImportedVoice(bundle,{oldContext:{root:'old',planSha256:'a'.repeat(64)},newContext:{profile:f.profile},oldLesson:{workDirectory:f.oldWork},newLesson:{workDirectory:f.newWork},importedAt:'2026-10-24T17:00:00Z',receiptPath:'fixture-receipt'});
 assert.equal(v.status,'audio_complete');assert.equal(v.audioImport.remoteTtsCalls,0);assert.equal(v.audioImport.noNewListening,true);
 assert.equal(v.segments['p01-01'].eventId,undefined);assert.equal(v.segments['p01-01'].reuse.oldCheckpointEntry.eventId,'old-event');assert.equal(v.segments['p01-01'].reuse.newRequestSubmitted,false);assert.equal(v.segments['p01-01'].transcriptVerified,false);
});
test('explicit readonly versus import mode parses',()=>{
 assert.deepEqual(parseArguments(['--course=dawua','--lesson=1','--dry-run']),{course:'dawua',lesson:1,write:false});
 assert.deepEqual(parseArguments(['--import','--lesson=20','--course=dawub']),{course:'dawub',lesson:20,write:true});
});
for(const args of [[],['--course=dawua','--lesson=1'],['--course=dawua','--lesson=1','--import','--dry-run'],['--course=dawua','--lesson=1','--dry-run','--dry-run'],['--course=dawua','--course=dawua','--lesson=1','--dry-run'],['--course=dawu1','--lesson=1','--import'],['--course=dawu2','--lesson=1','--import'],['--course=dawua','--lesson=7','--import'],['--course=dawub','--lesson=1','--import'],['--course=dawua','--lesson=0','--import'],['--course=dawua','--lesson=21','--import'],['--course=dawua','--lesson=1','--root=elsewhere','--import']])test('CLI rejects '+JSON.stringify(args),()=>assert.throws(()=>parseArguments(args),/rejected/));

async function privateFixture(t){
 const parent=await fs.realpath(os.tmpdir()),dir=await fs.mkdtemp(path.join(parent,'physics-layout-audio-test-'));
 assert.equal(path.dirname(await fs.realpath(dir)),parent);
 t.after(async()=>{assert.equal(path.dirname(await fs.realpath(dir)),parent);for(const name of await fs.readdir(dir)){const f=path.join(dir,name),st=await fs.lstat(f);assert.ok(st.isFile()||st.isSymbolicLink());await fs.unlink(f);}await fs.rmdir(dir);});
 const file=path.join(dir,'voice_state.json'),data=Buffer.from('{"status":"audio_complete","fixture":true}\n'),temporary=path.join(dir,'.voice_state.layout-import-'+sha(data)+'.tmp');return {dir,file,data,temporary};
}
test('atomic voice publication has full bytes and independent final inode',async t=>{
 const f=await privateFixture(t);await writeVoiceStateAtomically(f.file,f.data);assert.deepEqual(await fs.readFile(f.file),f.data);assert.equal((await fs.lstat(f.file)).nlink,1);assert.deepEqual(await fs.readdir(f.dir),['voice_state.json']);await writeVoiceStateAtomically(f.file,f.data);
});
test('different complete checkpoint is not overwritten',async t=>{
 const f=await privateFixture(t);await fs.writeFile(f.file,'different',{flag:'wx'});await assert.rejects(writeVoiceStateAtomically(f.file,f.data),/differs/);assert.equal(await fs.readFile(f.file,'utf8'),'different');
});
test('crash after atomic link recovers only exact two-name same inode',async t=>{
 const f=await privateFixture(t);await fs.writeFile(f.temporary,f.data,{flag:'wx'});await fs.link(f.temporary,f.file);assert.equal((await fs.lstat(f.file)).nlink,2);assert.equal((await inspectVoiceDestination(f.file,f.data)).linkedStage,true);await writeVoiceStateAtomically(f.file,f.data);assert.equal((await fs.lstat(f.file)).nlink,1);assert.deepEqual(await fs.readdir(f.dir),['voice_state.json']);
});
test('unowned hardlink checkpoint fails closed, even same bytes',async t=>{
 const f=await privateFixture(t),foreign=path.join(f.dir,'foreign.json');await fs.writeFile(foreign,f.data,{flag:'wx'});await fs.link(foreign,f.file);await assert.rejects(writeVoiceStateAtomically(f.file,f.data));assert.equal((await fs.lstat(f.file)).nlink,2);assert.deepEqual(await fs.readFile(foreign),f.data);
});
test('different partial staging bytes retained, not rewritten',async t=>{
 const f=await privateFixture(t);await fs.writeFile(f.temporary,'partial',{flag:'wx'});await assert.rejects(writeVoiceStateAtomically(f.file,f.data),/staging bytes differ/);assert.equal(await fs.readFile(f.temporary,'utf8'),'partial');await assert.rejects(fs.lstat(f.file),{code:'ENOENT'});
});

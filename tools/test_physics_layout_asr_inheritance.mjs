// Offline synthetic fixtures only. No production root is created or mutated.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {sha,PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,CORE_NAMES} from './full_physics_production_plan.mjs';
import {OLD_ROOT,NEW_ROOT,OLD_PLAN_SHA,validateInheritanceContextPair,validateExactInheritedScript,validateInheritedVoiceState,inspectInheritedPcm,explicitReviewReferences,validateOptionalOriginalReviewBindings,validateHoldResolution,validateInheritanceCertificateShape,verifyOriginalAsrEvidence,createAsrEvidenceLedger,createAsrInheritance,verifyAsrInheritance} from './physics_layout_asr_inheritance.mjs';

const clone=o=>structuredClone(o),h=n=>String(n).repeat(64),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
async function removeTestTemporaryDirectory(target,prefix){
 assert.ok(['physics-layout-asr-test-','physics-layout-outside-test-'].includes(prefix),'unknown temporary fixture prefix');
 assert.ok(path.isAbsolute(target),'cleanup target must already be absolute');
 const resolved=path.resolve(target),temporaryRoot=path.resolve(os.tmpdir()),name=path.basename(resolved);
 assert.equal(target,resolved,'cleanup target must be the exact mkdtemp absolute path');
 assert.equal(path.dirname(resolved),temporaryRoot,'cleanup target must be a direct child of os.tmpdir');
 assert.ok(name.startsWith(prefix)&&/^[A-Za-z0-9]{6}$/u.test(name.slice(prefix.length)),'cleanup target is not this fixture mkdtemp prefix');
 const stat=await fs.lstat(resolved);
 assert.ok(stat.isDirectory()&&!stat.isSymbolicLink(),'cleanup target must be a physical directory, never a junction/symlink');
 const realTemporaryRoot=await fs.realpath(temporaryRoot),realTarget=await fs.realpath(resolved);
 assert.equal(realTarget,path.join(realTemporaryRoot,name),'cleanup realpath differs from exact temporary child');
 assert.equal(path.dirname(realTarget),realTemporaryRoot,'cleanup realpath escaped temporary root');
 await fs.rm(resolved,{recursive:true,force:true});
}
const specFixture=()=>({courseId:'dawua',course:'大学物理A',lessonNo:8,scopePages:[1],fullLesson:true,segments:[{id:'p01-01',page:1,title:'转动',spokenText:'先选择转轴，再分析质量的分布。',captionText:'先选择转轴，再分析质量的分布。',sourceNarrationSha256:h(3)}]});
function pairFixture(){
 const profile={referenceFile:path.resolve('tmp/synthetic-reference.wav'),referenceSha256:REFERENCE_SHA,approvedByUser:true};
 const vp={path:PROFILE_PATH,sha256:h(4),...profile};
 const oldLesson={courseId:'dawua',course:'大学物理A',lessonNo:8,title:'转动',scopePages:[1],sourceDirectory:path.resolve('synthetic-public/08_转动'),workDirectory:path.join(OLD_ROOT,'dawua','lesson08'),reviewedNarrationFile:path.join(OLD_ROOT,'reviewed_narration','dawua','lesson08.json'),sourceHashes:{}};
 for(const name of CORE_NAMES)oldLesson.sourceHashes[name]={path:path.join(oldLesson.sourceDirectory,name),sha256:h(1)};
 const newLesson=clone(oldLesson);newLesson.workDirectory=path.join(NEW_ROOT,'dawua','lesson08');newLesson.reviewedNarrationFile=path.join(NEW_ROOT,'reviewed_narration','dawua','lesson08.json');newLesson.sourceHashes['lesson.pdf'].sha256=h(2);
 return {oldContext:{root:OLD_ROOT,planSha256:OLD_PLAN_SHA,profile,plan:{productionId:PRODUCTION_ID,voiceProfile:vp,lessons:[oldLesson]}},newContext:{root:NEW_ROOT,planSha256:h(9),profile:clone(profile),plan:{productionId:PRODUCTION_ID,voiceProfile:clone(vp),lessons:[newLesson],layoutRevision:{schemaVersion:1,kind:'pdf-layout-only',oldRoot:OLD_ROOT,oldProductionPlanPath:path.join(OLD_ROOT,'production_plan.json'),oldProductionPlanSha256:OLD_PLAN_SHA,changedCoreNames:['lesson.pdf'],scriptBytesUnchanged:true}}},oldLesson,newLesson};
}
test('fixed same-lesson PDF-only context pair accepted',()=>assert.equal(validateInheritanceContextPair(pairFixture()),true));
const contextNegatives=[
 ['arbitrary old root',x=>x.oldContext.root=path.resolve('tmp/other-old')],
 ['arbitrary new root',x=>x.newContext.root=path.resolve('tmp/other-new')],
 ['old plan SHA drift',x=>x.oldContext.planSha256=h(6)],
 ['missing new plan SHA',x=>delete x.newContext.planSha256],
 ['not PDF-only',x=>x.newContext.plan.layoutRevision.kind='audio-edit'],
 ['wrong revision old root',x=>x.newContext.plan.layoutRevision.oldRoot=NEW_ROOT],
 ['wrong revision parent SHA',x=>x.newContext.plan.layoutRevision.oldProductionPlanSha256=h(2)],
 ['changed markdown allowed',x=>x.newContext.plan.layoutRevision.changedCoreNames.push('lesson.md')],
 ['script change allowed',x=>x.newContext.plan.layoutRevision.scriptBytesUnchanged=false],
 ['profile differs',x=>x.newContext.profile.approvedByUser=false],
 ['reference differs',x=>x.newContext.plan.voiceProfile.referenceSha256=h(2)],
 ['course differs',x=>x.newLesson.courseId='dawub'],
 ['lesson differs',x=>x.newLesson.lessonNo=9],
 ['foreign lesson object',x=>x.oldLesson={...x.oldLesson,title:'foreign'}],
 ['wrong work path',x=>x.newLesson.workDirectory=path.join(NEW_ROOT,'dawua','lesson09')],
 ['wrong source review',x=>x.newLesson.reviewedNarrationFile=path.join(NEW_ROOT,'reviewed_narration','dawua','lesson09.json')],
 ['non-PDF hash changed',x=>x.newLesson.sourceHashes['lesson.pptx'].sha256=h(2)],
 ['PDF not changed',x=>x.newLesson.sourceHashes['lesson.pdf'].sha256=h(1)],
 ['PDF path changed',x=>x.newLesson.sourceHashes['lesson.pdf'].path=path.resolve('elsewhere.pdf')],
 ['unaffected A07',x=>{x.oldLesson.lessonNo=7;x.newLesson.lessonNo=7;}],
 ['unaffected B01',x=>{x.oldLesson.courseId=x.newLesson.courseId='dawub';x.oldLesson.lessonNo=x.newLesson.lessonNo=1;}],
 ['Physics2 excluded',x=>x.oldLesson.courseId='dawu2'],
];
for(const [name,mutate]of contextNegatives)test('reject context: '+name,()=>{const x=pairFixture();mutate(x);assert.throws(()=>validateInheritanceContextPair(x));});

test('raw script remains byte-for-byte including whitespace',()=>{const s=specFixture(),b=bytes(s);assert.deepEqual(validateExactInheritedScript(b,Buffer.from(b),pairFixture().oldLesson),s);assert.throws(()=>validateExactInheritedScript(b,Buffer.from(JSON.stringify(s)),pairFixture().oldLesson));});
for(const [name,mutate]of [
 ['caption differs',s=>s.segments[0].captionText+='不相同'],
 ['duplicate ID',s=>s.segments.push(clone(s.segments[0]))],
 ['unsafe ID',s=>s.segments[0].id='../p01-01'],
 ['source SHA missing',s=>delete s.segments[0].sourceNarrationSha256],
 ['wrong page',s=>s.segments[0].page=2],
 ['missing page',s=>s.scopePages=[1,2]],
 ['empty speech',s=>s.segments[0].spokenText=s.segments[0].captionText=''],
 ['too long',s=>s.segments[0].spokenText=s.segments[0].captionText='字'.repeat(101)],
 ['wrong lesson',s=>s.lessonNo=9],
 ['not full lesson',s=>s.fullLesson=false],
])test('reject script: '+name,()=>{const s=specFixture();mutate(s);const b=bytes(s);assert.throws(()=>validateExactInheritedScript(b,b,pairFixture().oldLesson));});

function pcmFixture(seconds=3,{rate=24000,channels=1,silent=false}={}){
 const frames=Math.round(seconds*rate),data=Buffer.alloc(frames*channels*2);for(let i=0;i<frames*channels;i++)data.writeInt16LE(silent?0:Math.round(Math.sin(i*.1)*8000),i*2);
 const b=Buffer.alloc(44+data.length);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*channels*2,28);b.writeUInt16LE(channels*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(data.length,40);data.copy(b,44);return b;
}
function entryFor(b,s){
 const n=b.readUInt32LE(40)/2,duration=n/24000;let peak=0,power=0;
 for(let i=44;i<b.length;i+=2){const x=b.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));power+=x*x;}
 return {status:'completed',sha256:sha(b),inspection:{format:1,channels:1,sampleRate:24000,byteRate:48000,bits:16,duration,peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(power/n)||1e-12)},charactersPerSecond:s.spokenText.replace(/[\s，。！？、；：,.!?]/gu,'').length/duration};
}
test('completed byte-identical PCM statistics accepted without inference',()=>{const s=specFixture().segments[0],b=pcmFixture(),entry=entryFor(b,s),r=inspectInheritedPcm(b,s,entry);assert.equal(r.sampleFrames,72000);assert.equal(r.inspection.duration,3);assert.equal(r.pcmSha256,sha(b.subarray(44)));});
for(const [name,mutate]of [
 ['pending entry',(x)=>x.entry.status='submitting'],
 ['WAV byte drift',x=>x.b[200]^=1],
 ['WAV hash drift',x=>x.entry.sha256=h(2)],
 ['duration statistic drift',x=>x.entry.inspection.duration=4],
 ['RMS statistic drift',x=>x.entry.inspection.rmsDbfs-=1],
 ['cps statistic drift',x=>x.entry.charactersPerSecond+=.1],
 ['missing inspection',x=>delete x.entry.inspection],
])test('reject PCM: '+name,()=>{const s=specFixture().segments[0],b=pcmFixture(),x={b,entry:entryFor(b,s)};mutate(x);assert.throws(()=>inspectInheritedPcm(x.b,s,x.entry));});
for(const [name,b]of [['silent',pcmFixture(3,{silent:true})],['short',pcmFixture(.5)],['capped40.88',pcmFixture(40.88)],['boundary40.7',pcmFixture(40.7)],['wrongrate',pcmFixture(3,{rate:16000})],['stereo',pcmFixture(3,{channels:2})]])test('reject PCM geometry/rate: '+name,()=>{const s=specFixture().segments[0];assert.throws(()=>inspectInheritedPcm(b,s,entryFor(b,s)));});
test('complete same-spec profile-bound voice accepted',()=>{const spec=specFixture(),voice={status:'audio_complete',specSha:sha(Buffer.from(JSON.stringify(spec))),profile:{approved:true},segments:{'p01-01':{status:'completed',sha256:h(2)}}};assert.equal(validateInheritedVoiceState(voice,spec,{approved:true}),true);for(const mutate of [v=>v.status='prepared',v=>v.specSha=h(4),v=>v.profile.approved=false,v=>delete v.segments['p01-01'],v=>v.segments.foreign={status:'completed',sha256:h(2)},v=>v.segments['p01-01'].status='needs_attention']){const v=clone(voice);mutate(v);assert.throws(()=>validateInheritedVoiceState(v,spec,{approved:true}));}});

test('only explicit evidence slots followed; historical PDF/model diagnostics not rebound',()=>{const p=path.resolve('synthetic-evidence.json'),r={sourceHashes:{'lesson.pdf':{path:path.resolve('old.pdf'),sha256:h(1)}},model:{path:path.resolve('model.bin'),sha256:h(2)},coverageEvidence:[{path:p,sha256:h(3)}],decisions:[{evidence:[{path:p,sha256:h(3)}]}],directListeningConfirmation:{path:p,sha256:h(3)}};assert.equal(explicitReviewReferences(r).length,3);});
for(const ref of [{path:'https://example.invalid/evidence',sha256:h(2)},{path:'relative.json',sha256:h(2)},{path:path.resolve('x.json'),sha256:'bad'}])test('reject malformed explicit evidence '+ref.path,()=>assert.throws(()=>explicitReviewReferences({coverageEvidence:[ref]})));
test('optional old review byte/profile bindings never silently drift',()=>{const expected={voiceStateSha256:h(1),sourceReviewSha256:h(2),narrationReviewSha256:h(3),approvedProfileSha256:h(4),referenceSha256:h(5)};assert.equal(validateOptionalOriginalReviewBindings({},expected),true);assert.equal(validateOptionalOriginalReviewBindings(expected,expected),true);for(const key of Object.keys(expected)){const changed=clone(expected);changed[key]=h(9);assert.throws(()=>validateOptionalOriginalReviewBindings(changed,expected));}});

function holdFixture(){
 const spec=specFixture();spec.segments=Array.from({length:3},(_,i)=>({...spec.segments[0],id:'p01-0'+(i+1)}));
 const rawSpecSha256=h(5),holdSha256=h(6),confirmationSha256=h(7),ids=spec.segments.map(s=>s.id),wavMappings=ids.map((id,i)=>({id,sha256:h(i+1),sampleFrames:240000}));
 const unresolvedErrors=ids.map((segmentId,i)=>({segmentId,page:1,expectedPhrase:'精确短语'+i,sourceAudioSha256:h(i+1)}));
 const hold={productionId:PRODUCTION_ID,productionPlanSha256:OLD_PLAN_SHA,courseId:spec.courseId,course:spec.course,lessonNo:8,scopePages:[1],specSha256:rawSpecSha256,passed:false,confirmedTtsDefect:false,unresolvedErrors};
 const confirmations=ids.map((segmentId,i)=>({segmentId,sourceAudioSha256:h(i+1),confirmedPhrase:'确认短语'+i,clipSha256:h(i+4),confirmed:true}));
 const review={passed:true,priorHoldPreservedSha256:holdSha256,directListeningConfirmation:{sha256:confirmationSha256,questionItemId:'real-user-question',userAnswerVerbatim:'三段均读对'},resolvedPriorUncertainties:confirmations.map(c=>({...c,resolution:'仅该精确短语'}))};
 const confirmation={schemaVersion:1,kind:'direct_user_confirmation_of_three_exact_listening_clips',productionId:PRODUCTION_ID,productionPlanSha256:OLD_PLAN_SHA,courseId:spec.courseId,lessonNo:8,specSha256:rawSpecSha256,priorHoldSha256:holdSha256,directHumanReplyReceived:true,rootRehashedAllThreeFullWavsAndThreeClipsBeforeRecording:true,questionItemId:'real-user-question',userAnswerVerbatim:'三段均读对',confirmations};
 const manifest={schemaVersion:1,courseId:spec.courseId,lessonNo:8,specSha256:rawSpecSha256,asrRuns:0,ttsCalls:0,clips:confirmations.map((c,i)=>({...c,firstFrame:24000,exclusiveLastFrame:48000,pcmExactOriginalContiguousFrames:true,expectedPhrase:unresolvedErrors[i].expectedPhrase}))};
 return {hold,holdSha256,rawSpecSha256,review,confirmation,confirmationSha256,manifest,spec,wavMappings};
}
test('preexisting three exact human-confirmed phrases may be inherited, never newly listened',()=>{const r=validateHoldResolution(holdFixture());assert.equal(r.wholeLessonListeningClaimed,false);assert.equal(r.pendingAutomaticallyResolved,false);assert.equal(r.segmentIds.length,3);});
const holdNegatives=[
 ['no passed review',x=>x.review.passed=false],['hold SHA differs',x=>x.review.priorHoldPreservedSha256=h(2)],['raw formatting hash differs',x=>x.hold.specSha256=h(2)],['confirmed defect',x=>x.hold.confirmedTtsDefect=true],['review confirmed defect',x=>x.review.confirmedTtsDefect=true],['no human reply',x=>x.confirmation.directHumanReplyReceived=false],['confirmation hash differs',x=>x.confirmationSha256=h(2)],['old plan differs',x=>x.confirmation.productionPlanSha256=h(2)],['confirmation lesson differs',x=>x.confirmation.lessonNo=5],['confirmation question differs',x=>x.confirmation.questionItemId='different'],['confirmation answer differs',x=>x.confirmation.userAnswerVerbatim='未知'],['missing direct resolution',x=>x.review.resolvedPriorUncertainties.pop()],['extra resolution',x=>x.review.resolvedPriorUncertainties.push(clone(x.review.resolvedPriorUncertainties[0]))],['missing phrase confirmation',x=>x.confirmation.confirmations[0].confirmed=false],['wrong phrase',x=>x.review.resolvedPriorUncertainties[0].confirmedPhrase='别的短语'],['wrong source WAV',x=>x.confirmation.confirmations[0].sourceAudioSha256=h(9)],['wrong clip',x=>x.manifest.clips[0].clipSha256=h(9)],['non-exact clip',x=>x.manifest.clips[0].pcmExactOriginalContiguousFrames=false],['clip past WAV',x=>x.manifest.clips[0].exclusiveLastFrame=999999],['clip phrase changed',x=>x.manifest.clips[0].expectedPhrase='别的短语'],['new ASR hidden in clip manifest',x=>x.manifest.asrRuns=1],['pending error in confirmation',x=>x.confirmation.unresolvedErrors=['pending']],['unknown hold format',x=>x.hold.unresolvedErrors=[]],['nonunique hold IDs',x=>x.hold.unresolvedErrors[1].segmentId=x.hold.unresolvedErrors[0].segmentId],
];
for(const [name,mutate]of holdNegatives)test('reject hold: '+name,()=>{const x=holdFixture();mutate(x);assert.throws(()=>validateHoldResolution(x));});

const certificateFixture=()=>({schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',status:'original-passed-asr-evidence-inherited-not-new-inference',noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false});
test('certificate states no newly performed inference/listening/review or production pass',()=>assert.equal(validateInheritanceCertificateShape(certificateFixture()).noNewListening,true));
for(const key of ['noNewInference','noNewListening','noNewCandidateReadingClaimed','pronunciationVerified','captionSemanticAlignmentVerified','visualHoldResolutionGranted','publicationAuthorized'])test('reject certificate overclaim '+key,()=>{const c=certificateFixture();c[key]=!c[key];assert.throws(()=>validateInheritanceCertificateShape(c));});
test('certificate cannot masquerade as passed review',()=>assert.throws(()=>validateInheritanceCertificateShape({...certificateFixture(),passed:true})));
test('public factory refuses arbitrary test roots before reading production',async()=>{const input=pairFixture();input.newContext.root=path.join(os.tmpdir(),'not-production');await assert.rejects(createAsrInheritance(input),/fixed roots/);});
test('public verifier rejects overclaim before reading production',async()=>assert.rejects(verifyAsrInheritance({...certificateFixture(),noNewListening:false},pairFixture()),/overclaims/));

async function asrFixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout-asr-test-'));t.after(()=>removeTestTemporaryDirectory(root,'physics-layout-asr-test-'));
 const work=path.join(root,'dawua','lesson08'),dir=path.join(work,'local_asr'),audio=path.join(work,'audio');await fs.mkdir(dir,{recursive:true});await fs.mkdir(audio);
 const spec=specFixture(),s=spec.segments[0],script=path.join(work,'script.json'),wav=path.join(audio,s.id+'.wav'),result=path.join(dir,s.id+'.json'),reportFile=path.join(dir,'local_asr_report.json'),candidates=path.join(dir,'review_candidates.json'),reviewFile=path.join(work,'asr_review_full.json');
 await fs.writeFile(script,bytes(spec));await fs.writeFile(wav,pcmFixture());
 const row={segment_id:s.id,page:1,expected_text:s.spokenText,audio_path:wav,audio_sha256:sha(await fs.readFile(wav)),audio_uploaded:false,network_blocked_during_inference:true};await fs.writeFile(result,bytes(row));
 const report={lesson:8,spec_path:script,complete_for_frozen_spec:true,missing_segment_ids:[],spec_sha256:sha(bytes(spec)),source_audio_and_frozen_spec_unchanged:true,tested_segments:1,completed_wav_segments:1,expected_frozen_spec_segments:1,segment_results:[result],supports_chinese_verified:true,is_multilingual:true,audio_uploaded:false,remote_tts_calls:0,blocked_network_attempts:[],candidate_count:1};
 await fs.writeFile(reportFile,bytes(report));await fs.writeFile(candidates,bytes({lesson:8,candidate_count:1,candidates:[{segment_id:s.id}]}));
 const context={root,rootReal:await fs.realpath(root),planSha256:h(8),plan:{voiceProfile:{referenceFile:path.join(root,'approved.wav')}}},lesson={courseId:'dawua',course:'大学物理A',lessonNo:8,scopePages:[1],workDirectory:work};
 const review={schemaVersion:1,productionId:PRODUCTION_ID,productionPlanSha256:context.planSha256,...lesson,passed:true,reviewer:'synthetic-offline-test',reviewedAt:'2026-10-25T00:00:00Z',allSegmentsCoverageReviewed:true,specSha256:sha(bytes(spec)),asrReportSha256:sha(bytes(report)),asrCandidatesSha256:sha(await fs.readFile(candidates)),segmentIds:[s.id],candidateSegmentIds:[s.id],pronunciationVerified:false,captionSemanticAlignmentVerified:false,unresolvedErrors:[],note:'ASR 识别覆盖，非听审。',coverageEvidence:[{path:reportFile,sha256:sha(bytes(report))}],decisions:[{segmentId:s.id,decision:'accepted_asr_homophone',basis:'Synthetic transcript comparison only; not listening.',unresolvedErrors:[],evidence:[{path:result,sha256:sha(bytes(row))}]}]};
 await fs.writeFile(reviewFile,bytes(review));
 return {root,work,dir,audio,spec,script,wav,result,reportFile,candidates,reviewFile,context,lesson,report,review,row};
}
test('original strict ASR and actual review verify with NO PDF/core source present',async t=>{const x=await asrFixture(t),r=await verifyOriginalAsrEvidence(x.context,x.lesson,x.spec,sha(bytes(x.spec)));assert.equal(r.asr.testedSegments,1);assert.equal(r.independent.review.passed,true);assert.equal(r.independent.review.pronunciationVerified,false);await assert.rejects(fs.access(path.join(x.work,'lesson.pdf')));});
for(const [name,mutate]of [
 ['missing full review',async x=>fs.unlink(x.reviewFile)],['pending independent review',async x=>{x.review.passed=false;await fs.writeFile(x.reviewFile,bytes(x.review));}],['unresolved independent review',async x=>{x.review.unresolvedErrors=['pending'];await fs.writeFile(x.reviewFile,bytes(x.review));}],['source WAV byte drift',async x=>fs.appendFile(x.wav,Buffer.from([0]))],['raw script byte drift',async x=>fs.appendFile(x.script,' ')],['base expected speech drift',async x=>{x.row.expected_text+='错';await fs.writeFile(x.result,bytes(x.row));}],['incomplete coverage',async x=>{x.report.tested_segments=0;await fs.writeFile(x.reportFile,bytes(x.report));}],['uploaded inference',async x=>{x.report.audio_uploaded=true;await fs.writeFile(x.reportFile,bytes(x.report));}],['candidate evidence drift',async x=>fs.appendFile(x.result,' ')],['new listening overclaim in review',async x=>{x.review.pronunciationVerified=true;await fs.writeFile(x.reviewFile,bytes(x.review));}],['review source hash drift',async x=>{x.review.specSha256=h(2);await fs.writeFile(x.reviewFile,bytes(x.review));}],['review evidence outside old root',async x=>{x.review.coverageEvidence.push({path:path.join(os.tmpdir(),'outside.json'),sha256:h(1)});await fs.writeFile(x.reviewFile,bytes(x.review));}],['confirmed TTS defect remains',async x=>{x.review.confirmedTtsDefect=true;await fs.writeFile(x.reviewFile,bytes(x.review));}],
])test('strict original ASR refuses '+name,async t=>{const x=await asrFixture(t);await mutate(x);await assert.rejects(verifyOriginalAsrEvidence(x.context,x.lesson,x.spec,sha(bytes(x.spec))));});

test('evidence ledger snapshots original small/window/raw files without rewriting',async t=>{const x=await asrFixture(t),other=path.join(x.root,'new'),otherContext={root:other,rootReal:other};await fs.mkdir(other);const ledger=createAsrEvidenceLedger(x.context,otherContext),before=await fs.readFile(x.result);await ledger.walk(x.dir,'synthetic-original-tree');await ledger.read(x.result,'explicit-review',sha(before));const snapshot=await ledger.finish();assert.equal(snapshot.files.length,3);assert.deepEqual(await fs.readFile(x.result),before);assert.equal(snapshot.files.find(r=>r.paths.includes(x.result)).purposes.length,2);});
test('ledger rejects changed bytes after snapshot',async t=>{const x=await asrFixture(t),ledger=createAsrEvidenceLedger(x.context,x.context);await ledger.read(x.result,'evidence');await fs.appendFile(x.result,' ');await assert.rejects(ledger.finish(),/changed after/);});
test('ledger rejects added/deleted directory evidence',async t=>{const x=await asrFixture(t),ledger=createAsrEvidenceLedger(x.context,x.context);await ledger.walk(x.dir,'tree');await fs.writeFile(path.join(x.dir,'added.json'),'{}');await assert.rejects(ledger.finish(),/tree changed/);});
test('ledger rejects wrong claimed hash',async t=>{const x=await asrFixture(t),ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.read(x.result,'evidence',h(1)),/SHA differs/);});
test('ledger refuses unapproved external evidence',async t=>{const x=await asrFixture(t),ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.read(x.result,'external',undefined,{externalApproved:true}),/unapproved external/);});
test('ledger refuses hardlinked independent evidence',async t=>{const x=await asrFixture(t),alias=path.join(x.dir,'linked.json');await fs.link(x.result,alias);const ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.read(alias,'evidence'),/independent regular/);});
test('ledger refuses symbolic links/junctions even pointing within old root',async t=>{const x=await asrFixture(t),alias=path.join(x.work,'alias');await fs.symlink(x.dir,alias,'junction');const ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.read(path.join(alias,path.basename(x.result)),'evidence'),/alias\/junction/);});
test('ledger rejects evidence outside the old physical root',async t=>{const x=await asrFixture(t),other=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout-outside-test-'));t.after(()=>removeTestTemporaryDirectory(other,'physics-layout-outside-test-'));const file=path.join(other,'outside.json');await fs.writeFile(file,'{}');const ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.read(file,'evidence'),/escaped/);});
test('ledger rejects arbitrary nonexistent/UNC paths BEFORE filesystem access',async t=>{const x=await asrFixture(t),ledger=createAsrEvidenceLedger(x.context,x.context);for(const file of [path.resolve('not-a-real-evidence-file.json'),'\\\\nonexistent-host.invalid\\not-a-share\\evidence.json'])await assert.rejects(ledger.read(file,'evidence'),/escaped/);});
test('bounded transitive explicit JSON references preserve original child bytes',async t=>{const x=await asrFixture(t),child=path.join(x.root,'small-proof.json'),parent=path.join(x.root,'review-proof.json'),childBytes=bytes({note:'original offline transcript'});await fs.writeFile(child,childBytes);await fs.writeFile(parent,bytes({coverageEvidence:[{path:child,sha256:sha(childBytes)}]}));const ledger=createAsrEvidenceLedger(x.context,x.context);await ledger.readReferenceClosure([parent]);const snapshot=await ledger.finish();assert.equal(snapshot.files.length,2);assert.deepEqual(await fs.readFile(child),childBytes);});
test('transitive JSON hash drift refused',async t=>{const x=await asrFixture(t),child=path.join(x.root,'child.json'),parent=path.join(x.root,'parent.json');await fs.writeFile(child,'{}');await fs.writeFile(parent,bytes({evidence:[{path:child,sha256:h(2)}]}));const ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.readReferenceClosure([parent]),/SHA differs/);});
test('transitive JSON URL refused without any network client',async t=>{const x=await asrFixture(t),parent=path.join(x.root,'parent.json');await fs.writeFile(parent,bytes({evidence:[{path:'http://192.168.1.237:8001/forbidden',sha256:h(2)}]}));const ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.readReferenceClosure([parent]),/malformed explicit/);});
test('transitive JSON outside-root evidence refused',async t=>{const x=await asrFixture(t),parent=path.join(x.root,'parent.json');await fs.writeFile(parent,bytes({evidence:[{path:path.resolve('tools/full_physics_publication_gate.mjs'),sha256:h(2)}]}));const ledger=createAsrEvidenceLedger(x.context,x.context);await assert.rejects(ledger.readReferenceClosure([parent]),/escaped/);});
test('transitive JSON does not follow historical source/model path metadata',async t=>{const x=await asrFixture(t),parent=path.join(x.root,'parent.json');await fs.writeFile(parent,bytes({model:{path:'https://example.invalid/model',sha256:h(2)},sourceHashes:{'lesson.pdf':{path:'D:/does-not-exist.pdf',sha256:h(2)}}}));const ledger=createAsrEvidenceLedger(x.context,x.context);await ledger.readReferenceClosure([parent]);assert.equal((await ledger.finish()).files.length,1);});

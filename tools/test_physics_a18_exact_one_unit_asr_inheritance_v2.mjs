// Synthetic structs + MemoryFS only. No actual creator/verifier/plan or data factory is called.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,CORE_NAMES,sha} from './full_physics_production_plan.mjs';
import {validateInheritanceCertificateShape,validateExactInheritedScript,validateInheritedVoiceState} from './physics_layout_asr_inheritance.mjs';
import {OLD_ROOT,NEW_ROOT,OLD_PLAN_SHA,A18_PINS as P,A18_PATHS as F,A18_PHYSICAL_OLD_ROOT as REAL,A18_SEGMENT_IDS as IDS,A18_CANDIDATE_IDS as CAND,A18_QUESTION_ID as QID,A18_QUESTION as QUESTION,validateA18FixedScope,validateA18Spec,validateA18FixedRawBytes,validateA18KnownPcmPath,validateA18OneUnitMetadata,validateA18OneUnitResolution,createA18EvidenceLedgerForIo,assertA18StartedPairs,createA18AsrInheritance,verifyA18AsrInheritance,A18_WORK_NAMESPACE,A18_BASE_FILE_PINS,A18_SMALL_FILE_PINS,A18_SMALL_SEGMENT_IDS,assertA18KnownRecognitionPaths,validateA18CompletedSmallPair,validateA18CompletedBaseResult} from './physics_a18_exact_one_unit_asr_inheritance_v2.mjs';

const clone=structuredClone,h=n=>String(n).repeat(64),pages=Array.from({length:30},(_,i)=>i+1),physical=f=>path.join(REAL,path.relative(OLD_ROOT,f));
function specFixture(){return {courseId:'dawua',course:'大学物理A',lessonNo:18,fullLesson:true,scopePages:pages,segments:IDS.map(id=>({id,page:Number(id.slice(1,3)),title:'Synthetic',spokenText:id==='p21-01'?'小写阿尔换成零点零一米。':'只用于本地合成夹具。',captionText:id==='p21-01'?'小写阿尔换成零点零一米。':'只用于本地合成夹具。',sourceNarrationSha256:h(1)}))};}
function pair(){
 const profile={referenceFile:path.resolve('synthetic-reference.wav'),referenceSha256:REFERENCE_SHA,approvedByUser:true},vp={path:PROFILE_PATH,sha256:h(4),...profile};
 const oldLesson={courseId:'dawua',course:'大学物理A',lessonNo:18,title:'Synthetic A18',scopePages:pages,sourceDirectory:path.resolve('synthetic-source/A18'),workDirectory:path.join(OLD_ROOT,'dawua','lesson18'),reviewedNarrationFile:path.join(OLD_ROOT,'reviewed_narration','dawua','lesson18.json'),sourceHashes:{}};
 for(const n of CORE_NAMES)oldLesson.sourceHashes[n]={path:path.join(oldLesson.sourceDirectory,n),sha256:n==='lesson.pdf'?P.oldPdf:h(1)};
 const newLesson=clone(oldLesson);newLesson.workDirectory=path.join(NEW_ROOT,'dawua','lesson18');newLesson.reviewedNarrationFile=path.join(NEW_ROOT,'reviewed_narration','dawua','lesson18.json');newLesson.sourceHashes['lesson.pdf'].sha256=P.futurePdf;
 return {oldContext:{root:OLD_ROOT,rootReal:REAL,planSha256:OLD_PLAN_SHA,profile,plan:{productionId:PRODUCTION_ID,voiceProfile:vp,lessons:[oldLesson]}},newContext:{root:NEW_ROOT,rootReal:path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_layout_20261024'),planSha256:P.newPlan,profile:clone(profile),plan:{productionId:PRODUCTION_ID,voiceProfile:clone(vp),lessons:[newLesson],layoutRevision:{schemaVersion:1,kind:'pdf-layout-only',oldRoot:OLD_ROOT,oldProductionPlanPath:path.join(OLD_ROOT,'production_plan.json'),oldProductionPlanSha256:OLD_PLAN_SHA,changedCoreNames:['lesson.pdf'],scriptBytesUnchanged:true}}},oldLesson,newLesson};
}
test('fixed A18 context and metadata-only85 shape accepted',()=>{assert.equal(validateA18FixedScope(pair()),true);assert.equal(validateA18Spec(specFixture()),true);});
for(const [name,mutate]of [
 ['oldroot',x=>x.oldContext.root=path.resolve('foreign')],['newroot',x=>x.newContext.root=path.resolve('foreign')],['physicalroot',x=>x.oldContext.rootReal=path.resolve('foreign')],
 ['oldplan',x=>x.oldContext.planSha256=h(1)],['newplan',x=>x.newContext.planSha256=h(1)],['anotherlesson',x=>x.oldLesson.lessonNo=17],['othercourse',x=>x.oldLesson.courseId='dawub'],
 ['pages',x=>x.oldLesson.scopePages=pages.slice(1)],['foreignmember',x=>x.oldLesson={...x.oldLesson,title:'different'}],['oldPDF',x=>x.oldLesson.sourceHashes['lesson.pdf'].sha256=h(3)],['futurePDF',x=>x.newLesson.sourceHashes['lesson.pdf'].sha256=h(3)],
 ['nonPDF',x=>x.newLesson.sourceHashes['lesson.md'].sha256=h(4)],['profile',x=>x.newContext.profile.approvedByUser=false],['reference',x=>x.newContext.plan.voiceProfile.referenceSha256=h(4)],['notPDFonly',x=>x.newContext.plan.layoutRevision.changedCoreNames.push('lesson.md')]
])test('fixed context rejects '+name,()=>{const x=pair();mutate(x);assert.throws(()=>validateA18FixedScope(x));});
for(const [name,mutate]of [
 ['84ids',s=>s.segments.pop()],['86ids',s=>s.segments.push(clone(s.segments[0]))],['order',s=>s.segments.reverse()],['foreignID',s=>s.segments[0].id='../../foreign'],['wronglesson',s=>s.lessonNo=17],['wrongcourse',s=>s.courseId='dawub'],['wrongpages',s=>s.scopePages=[21]],['wrongunit',s=>s.segments.find(x=>x.id==='p21-01').spokenText='小写阿尔换成零点零一厘米。'],['unitpage',s=>s.segments.find(x=>x.id==='p21-01').page=20],['notfull',s=>s.fullLesson=false]
])test('fixed spec rejects '+name,()=>{const s=specFixture();mutate(s);assert.throws(()=>validateA18Spec(s));});
test('generic raw/script/caption/profile guards remain the frozen original functions',()=>{
 const s=specFixture(),b=Buffer.from(JSON.stringify(s));assert.deepEqual(validateExactInheritedScript(b,b,pair().oldLesson),s);assert.throws(()=>validateExactInheritedScript(b,Buffer.concat([b,Buffer.from(' ')]),pair().oldLesson));
 const v={status:'audio_complete',specSha:sha(b),profile:{approved:true},segments:Object.fromEntries(IDS.map(id=>[id,{status:'completed',sha256:h(2)}]))};assert.equal(validateInheritedVoiceState(v,s,{approved:true}),true);v.segments['p21-01'].status='submitted';assert.throws(()=>validateInheritedVoiceState(v,s,{approved:true}));
});
for(const [label,pin]of Object.entries(P))test('fixed raw authority rejects unrelated bytes for '+label,()=>{assert.match(pin,/^[a-f0-9]{64}$/);assert.throws(()=>validateA18FixedRawBytes(label,Buffer.from('unrelated synthetic bytes')));assert.throws(()=>validateA18FixedRawBytes(label,'not buffer'));});
test('no caller-created raw label or mutable pin table',()=>{assert.throws(()=>validateA18FixedRawBytes('foreign',Buffer.alloc(0)));assert.ok(Object.isFrozen(P));assert.ok(Object.isFrozen(IDS));assert.ok(Object.isFrozen(CAND));assert.ok(Object.isFrozen(F));});

function evidence(){
 const hold={schemaVersion:1,kind:'full_asr_text_review_pending_one_direct_unit_confirmation',productionId:PRODUCTION_ID,productionPlanSha256:OLD_PLAN_SHA,courseId:'dawua',lessonNo:18,rawSpecSha256:P.script,passed:false,confirmedTtsDefect:false,unresolvedErrors:[{segmentId:'p21-01',page:21,expectedPhrase:'小写阿尔换成零点零一米',originalWavSha256:P.sourceWav,baseEvidenceSha256:P.segmentBase,smallEvidenceSha256:P.segmentSmall}]};
 const review={passed:true,specSha256:P.script,voiceStateSha256:P.voice,priorHoldPreservedSha256:P.hold,segmentIds:[...IDS],candidateSegmentIds:[...CAND],errors:[],unresolvedErrors:[],pronunciationVerified:false,captionSemanticAlignmentVerified:false,wholeLessonListeningClaimed:false,newInferencePerformed:false,newListeningPerformed:false,visualHoldResolutionGranted:false,publicationAuthorized:false,resolvedPriorUncertainties:[{segmentId:'p21-01',page:21,expectedPhrase:'小写阿尔换成零点零一米',confirmedPhrase:'零点零一米',sourceAudioSha256:P.sourceWav,clipSha256:P.clip,resolution:'Synthetic exact-one-item join, not actual audio evidence.'}],directListeningConfirmation:{path:F.human,sha256:P.human,questionItemId:QID,userAnswerVerbatim:'零点零一米'}};
 const confirmation={schemaVersion:1,kind:'user_supplied_narrow_listening_confirmation_not_full_asr_pass',productionPlanSha256:OLD_PLAN_SHA,courseId:'dawua',lessonNo:18,segmentId:'p21-01',questionItemId:QID,question:QUESTION,verbatimUserAnswer:'零点零一米',confirmedRequestedPhrase:'零点零一米',rawScriptSha256:P.script,voiceStateSha256:P.voice,originalHoldSha256:P.hold,requestSha256:P.request,actualPresentationAddendumSha256:P.presentation,originalWavSha256:P.sourceWav,clipSha256:P.clip,baseEvidenceSha256:P.segmentBase,smallEvidenceSha256:P.segmentSmall,wholeLessonListeningClaimed:false,allSegmentPronunciationVerified:false,originalHoldOrRequestModified:false,asrFullReviewCreated:false,visualHoldsResolved:false,publicationApproved:false,newTtsRequestsAuthorized:0};
 const request={schemaVersion:1,kind:'prepared_one_fixed_original_pcm_unit_clip_not_confirmation',productionPlanSha256:OLD_PLAN_SHA,courseId:'dawua',lessonNo:18,segmentId:'p21-01',expectedEnding:'小写阿尔换成零点零一米',baseEvidenceSha256:P.segmentBase,smallEvidenceSha256:P.segmentSmall,questionPresented:false,humanConfirmed:false,wholeLessonListeningClaimed:false,productionPassCreated:false,ttsCalls:0,sourceAudio:{path:physical(F.source),sha256:P.sourceWav,durationSeconds:17.52},clip:{path:physical(F.clip),sha256:P.clip,fixedStartSeconds:13.8,fixedEndSeconds:17.52,startSampleInclusive:331200,endSampleExclusive:420480,frames:89280,sampleRate:24000,channels:1,bits:16,durationSeconds:3.72,bytes:178638,sourceWindowAndDecodedClipPcmSha256:P.pcm,decodedPcmExactlyEqualToOriginalContiguousWindow:true,windowsAttempted:1,resamplingFilteringGainOrSpeedChangeApplied:false,asrRunOnClip:false}};
 const presentation={schemaVersion:1,kind:'actual_narrow_audio_presentation_and_question_not_confirmation',courseId:'dawua',lessonNo:18,segmentId:'p21-01',requestSha256:P.request,asrHoldSha256:P.hold,question:QUESTION,absolutePathMarkdownAudioActuallyEmitted:true,asyncQuestionToolAccepted:true,displayedCopy:{sha256:P.clip},wholeLessonListeningClaimed:false,humanAnswerReceived:false};
 return {hold,review,confirmation,request,presentation,spec:specFixture(),wavMappings:[{id:'p21-01',page:21,oldPath:F.source,sha256:P.sourceWav,sampleFrames:420480}]};
}
test('actual one-item field shapes join without rewriting prepared false flags',()=>{const x=evidence(),before=clone(x),r=validateA18OneUnitMetadata(x);assert.deepEqual(x,before);assert.deepEqual(r.segmentIds,['p21-01']);assert.equal(r.wholeLessonListeningClaimed,false);assert.equal(r.pendingAutomaticallyResolved,false);assert.equal(Object.hasOwn(r,'passed'),false);});
const mutations=[
 ['holdkind',x=>x.hold.kind='foreign'],['holdspec',x=>x.hold.rawSpecSha256=h(1)],['holdlesson',x=>x.hold.lessonNo=8],['holdpassed',x=>x.hold.passed=true],['holddefect',x=>x.hold.confirmedTtsDefect=true],['missingholditem',x=>x.hold.unresolvedErrors=[]],['secondholditem',x=>x.hold.unresolvedErrors.push(clone(x.hold.unresolvedErrors[0]))],['holditemID',x=>x.hold.unresolvedErrors[0].segmentId='p21-02'],['holditempage',x=>x.hold.unresolvedErrors[0].page=20],['holdphrase',x=>x.hold.unresolvedErrors[0].expectedPhrase+='厘米'],['holdwav',x=>x.hold.unresolvedErrors[0].originalWavSha256=h(1)],['holdbase',x=>x.hold.unresolvedErrors[0].baseEvidenceSha256=h(1)],
 ['reviewpending',x=>x.review.passed=false],['reviewholdSHA',x=>x.review.priorHoldPreservedSha256=h(1)],['reviewmissingID',x=>x.review.segmentIds.pop()],['reviewextraCandidate',x=>x.review.candidateSegmentIds.push('p21-01')],['reviewerrors',x=>x.review.errors.push('pending')],['reviewmalformederrors',x=>x.review.errors={}],['reviewunresolved',x=>x.review.unresolvedErrors.push('pending')],['reviewwholelistening',x=>x.review.wholeLessonListeningClaimed=true],['reviewpronunciation',x=>x.review.pronunciationVerified=true],['reviewnewinference',x=>x.review.newInferencePerformed=true],['reviewnewlisten',x=>x.review.newListeningPerformed=true],['reviewvisual',x=>x.review.visualHoldResolutionGranted=true],['reviewpub',x=>x.review.publicationAuthorized=true],
 ['human3kind',x=>x.confirmation.kind='direct_user_confirmation_of_three_exact_listening_clips'],['humanA13',x=>x.confirmation.lessonNo=13],['humanquestion',x=>x.confirmation.questionItemId='other-call'],['humanquestiontext',x=>x.confirmation.question=''],['humananswer',x=>x.confirmation.verbatimUserAnswer='零点零一厘米'],['humanphrase',x=>x.confirmation.confirmedRequestedPhrase='整课正确'],['humanrequest',x=>x.confirmation.requestSha256=h(1)],['humanpresentation',x=>x.confirmation.actualPresentationAddendumSha256=h(1)],['humanvoice',x=>x.confirmation.voiceStateSha256=h(1)],['humanscript',x=>x.confirmation.rawScriptSha256=h(1)],['humanhold',x=>x.confirmation.originalHoldSha256=h(1)],['humansmall',x=>x.confirmation.smallEvidenceSha256=h(1)],['humanwav',x=>x.confirmation.originalWavSha256=h(1)],['humanclip',x=>x.confirmation.clipSha256=h(1)],['humanwhole',x=>x.confirmation.wholeLessonListeningClaimed=true],['humanpass',x=>x.confirmation.passed=true],['humantts',x=>x.confirmation.newTtsRequestsAuthorized=1],['humanglobalpronunciation',x=>x.confirmation.allSegmentPronunciationVerified=true],['humanvisual',x=>x.confirmation.visualHoldsResolved=true],['humanpub',x=>x.confirmation.publicationApproved=true],
 ['reviewrefpath',x=>x.review.directListeningConfirmation.path=F.hold],['reviewrefSHA',x=>x.review.directListeningConfirmation.sha256=h(1)],['reviewrefanswer',x=>x.review.directListeningConfirmation.userAnswerVerbatim='是'],['resolutionmissing',x=>x.review.resolvedPriorUncertainties=[]],['resolutionextra',x=>x.review.resolvedPriorUncertainties.push(clone(x.review.resolvedPriorUncertainties[0]))],['resolutionphrase',x=>x.review.resolvedPriorUncertainties[0].confirmedPhrase='厘米'],['resolutiontext',x=>x.review.resolvedPriorUncertainties[0].resolution=''],
 ['requestkind',x=>x.request.kind='three-clips'],['requestwronglesson',x=>x.request.lessonNo=17],['requestupdatedflag',x=>x.request.humanConfirmed=true],['requestpresentedflag',x=>x.request.questionPresented=true],['requestscope',x=>x.request.wholeLessonListeningClaimed=true],['requestpass',x=>x.request.productionPassCreated=true],['requesttts',x=>x.request.ttsCalls=1],['requestfocus',x=>x.request.expectedEnding+='厘米'],['requestbase',x=>x.request.baseEvidenceSha256=h(1)],
 ['presentationkind',x=>x.presentation.kind='confirmation'],['presentationnotactual',x=>x.presentation.absolutePathMarkdownAudioActuallyEmitted=false],['presentationnotasked',x=>x.presentation.asyncQuestionToolAccepted=false],['presentationotheranswer',x=>x.presentation.humanAnswerReceived=true],['presentationclip',x=>x.presentation.displayedCopy.sha256=h(1)],['presentationquestion',x=>x.presentation.question='other'],
 ['sourcesamehashforeignpath',x=>x.request.sourceAudio.path=path.join(OLD_ROOT,'dawua','lesson19','audio','p21-01.wav')],['clipthirdalias',x=>x.request.clip.path=path.resolve('third-alias.wav')],['sourceSHA',x=>x.request.sourceAudio.sha256=h(1)],['sourceDuration',x=>x.request.sourceAudio.durationSeconds=18],['clipSHA',x=>x.request.clip.sha256=h(1)],['framefirst',x=>x.request.clip.startSampleInclusive++],['framelast',x=>x.request.clip.endSampleExclusive--],['frames',x=>x.request.clip.frames--],['rate',x=>x.request.clip.sampleRate=16000],['channels',x=>x.request.clip.channels=2],['bits',x=>x.request.clip.bits=24],['duration',x=>x.request.clip.durationSeconds=4],['clipbytes',x=>x.request.clip.bytes--],['pcmhash',x=>x.request.clip.sourceWindowAndDecodedClipPcmSha256=h(1)],['pcmdifferent',x=>x.request.clip.decodedPcmExactlyEqualToOriginalContiguousWindow=false],['reclip',x=>x.request.clip.windowsAttempted=2],['resampled',x=>x.request.clip.resamplingFilteringGainOrSpeedChangeApplied=true],['clipASR',x=>x.request.clip.asrRunOnClip=true],['mappingmissing',x=>x.wavMappings=[]],['mappingsource',x=>x.wavMappings[0].oldPath=F.clip],['mappingframes',x=>x.wavMappings[0].sampleFrames--],['mappinghash',x=>x.wavMappings[0].sha256=h(1)]
];
for(const [name,mutate]of mutations)test('one-item metadata rejects '+name,()=>{const x=evidence();mutate(x);assert.throws(()=>validateA18OneUnitMetadata(x));});
for(const kind of ['source','clip'])for(const [name,p]of [['logical',F[kind]],['physical',physical(F[kind])]])test('only fixed pair accepts '+kind+' '+name,()=>assert.equal(validateA18KnownPcmPath(p,kind),F[kind]));
for(const p of ['relative.wav','https://example.invalid/clip.wav',path.join(OLD_ROOT,'dawua','lesson17','audio','p21-01.wav'),path.join(REAL,'dawua','lesson18','audio','other.wav'),String.raw`\\server\share\p21-01.wav`])test('fixed pairs reject '+p,()=>assert.throws(()=>validateA18KnownPcmPath(p,'source')));
test('raw PCM resolution never accepts synthetic metadata as raw proof',()=>{const x=evidence();for(const [a,b]of [[undefined,undefined],[Buffer.alloc(44),Buffer.alloc(44)],[Buffer.from('wrong original'),Buffer.from('wrong clip')]])assert.throws(()=>validateA18OneUnitResolution({...x,sourceBytes:a,clipBytes:b}));});
test('module API is readonly create/verify, with no caller relaxation flags',()=>{assert.equal(typeof createA18AsrInheritance,'function');assert.equal(typeof verifyA18AsrInheritance,'function');assert.equal(createA18AsrInheritance.length,1);assert.equal(verifyA18AsrInheritance.length,2);});
const cert=()=>({schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',status:'original-passed-asr-evidence-inherited-not-new-inference',noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false});
test('honest inherited certificate shape is frozen generic guard',()=>assert.deepEqual(validateInheritanceCertificateShape(cert()),cert()));
for(const key of ['passed','pronunciationVerified','captionSemanticAlignmentVerified','visualHoldResolutionGranted','publicationAuthorized'])test('certificate overclaim rejects '+key,()=>{const c=cert();c[key]=true;assert.throws(()=>validateInheritanceCertificateShape(c));});
for(const key of ['noNewInference','noNewListening','noNewCandidateReadingClaimed'])test('certificate missing no-new flag '+key,()=>{const c=cert();delete c[key];assert.throws(()=>validateInheritanceCertificateShape(c));});

class MemoryFS{
 constructor(){this.nodes=new Map();this.serial=1;this.calls=0;this.hook=null;this.mkdir(REAL);this.newReal=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_layout_20261024');this.mkdir(this.newReal);}
 real(p){p=path.resolve(p);if(p===OLD_ROOT||p.startsWith(OLD_ROOT+path.sep))return path.join(REAL,path.relative(OLD_ROOT,p));if(p===NEW_ROOT||p.startsWith(NEW_ROOT+path.sep))return path.join(this.newReal,path.relative(NEW_ROOT,p));return p;}
 mkdir(p){p=this.real(p);if(this.nodes.has(p))return;const parent=path.dirname(p);if(parent!==p)this.mkdir(parent);this.nodes.set(p,{dir:true,dev:1,ino:this.serial++,nlink:1,mode:16895});}
 file(p,b='abc'){p=this.real(p);this.mkdir(path.dirname(p));this.nodes.set(p,{dir:false,dev:1,ino:this.serial++,nlink:1,mode:33206,b:Buffer.from(b)});return p;}
 fire(op,p){this.calls++;this.hook?.(op,p,this);}
 async lstat(p){p=this.real(p);this.fire('lstat',p);const n=this.nodes.get(p);if(!n)throw Object.assign(Error('missing'),{code:'ENOENT'});return {...n,size:n.dir?0:n.b.length,isFile:()=>!n.dir,isDirectory:()=>n.dir,isSymbolicLink:()=>!!n.symlink};}
 async realpath(p){p=this.real(p);this.fire('realpath',p);return this.nodes.get(p)?.alias||p;}
 async readFile(p){p=this.real(p);const b=Buffer.from(this.nodes.get(p).b);this.fire('readFile',p);return b;}
 async readdir(p){p=this.real(p);const out=[...this.nodes.keys()].filter(x=>path.dirname(x)===p&&x!==p).map(x=>path.basename(x));this.fire('readdir',p);return out;}
}
function ram(){const io=new MemoryFS(),x=pair(),file=path.join(OLD_ROOT,'evidence','one.json');io.file(file,'{"n":1}');const ledger=createA18EvidenceLedgerForIo(io,x.oldContext,x.newContext);return {io,x,file,ledger,real:io.real(file),dir:path.join(OLD_ROOT,'evidence')};}
test('RAM regular logical/physical aliases share one stable evidence record',async()=>{const x=ram();await x.ledger.read(x.file,'logical');await x.ledger.read(x.real,'physical');const r=await x.ledger.finish();assert.equal(r.files.length,1);assert.equal(r.files[0].paths.length,2);assert.equal(r.files[0].native.nlink,'1');});
for(const [name,mutate]of [
 ['bytes',n=>n.b=Buffer.from('changed')],['samebytesinode',n=>n.ino+=1000],['dev',n=>n.dev++],['hardlink',n=>n.nlink=2],['symlink',n=>n.symlink=true],['directory',n=>n.dir=true],['mode',n=>n.mode=33060],['alias',n=>n.alias=path.resolve('foreign')]
])test('RAM repeated evidence rejects '+name,async()=>{const x=ram();await x.ledger.read(x.file,'initial');mutate(x.io.nodes.get(x.real));await assert.rejects(()=>x.ledger.read(x.file,'later'));});
for(const [name,mutate]of [['samebytesinode',n=>n.ino+=1000],['bytes',n=>n.b=Buffer.from('same length different')],['nlink',n=>n.nlink=2],['alias',n=>n.alias=path.resolve('foreign')]])test('RAM terminal evidence rejects '+name,async()=>{const x=ram();await x.ledger.read(x.file,'initial');mutate(x.io.nodes.get(x.real));await assert.rejects(()=>x.ledger.finish());});
test('RAM file changed during read is not rebound',async()=>{const x=ram();x.io.hook=(op,p,io)=>{if(op==='readFile'&&p===x.real){io.nodes.get(p).ino+=99;io.hook=null;}};await assert.rejects(()=>x.ledger.read(x.file,'race'));});
test('RAM identical inode under distinct physical files is refused',async()=>{const x=ram(),f=path.join(OLD_ROOT,'evidence','two.json');x.io.file(f);x.io.nodes.get(x.io.real(f)).ino=x.io.nodes.get(x.real).ino;await x.ledger.read(x.file,'first');await assert.rejects(()=>x.ledger.read(f,'second'));});
test('RAM escape rejected before any I/O',async()=>{const x=ram(),n=x.io.calls;await assert.rejects(()=>x.ledger.read(path.resolve('outside/file.json'),'escape'));assert.equal(x.io.calls,n);});
for(const [name,mutate]of [['parentinode',n=>n.ino+=99],['parentalias',n=>n.alias=path.resolve('foreign')],['parentsymlink',n=>n.symlink=true],['parentnlink',n=>n.nlink=2]])test('RAM parent identity rejects '+name,async()=>{const x=ram();await x.ledger.read(x.file,'initial');mutate(x.io.nodes.get(x.io.real(x.dir)));await assert.rejects(()=>x.ledger.finish());});
test('RAM complete tree traverses empty directories and terminal captures them',async()=>{const x=ram();x.io.mkdir(path.join(x.dir,'empty'));await x.ledger.walk(x.dir,'tree');const r=await x.ledger.finish();assert.ok(r.directories.some(d=>path.basename(d.path)==='empty'));});
for(const name of ['latefile','lateempty','latenestedempty','removedempty','emptyinode'])test('RAM closed tree rejects '+name,async()=>{const x=ram(),empty=path.join(x.dir,'empty');x.io.mkdir(empty);await x.ledger.walk(x.dir,'tree');if(name==='latefile')x.io.file(path.join(x.dir,'new.json'));if(name==='lateempty')x.io.mkdir(path.join(x.dir,'new'));if(name==='latenestedempty')x.io.mkdir(path.join(empty,'new','nested'));if(name==='removedempty')x.io.nodes.delete(x.io.real(empty));if(name==='emptyinode')x.io.nodes.get(x.io.real(empty)).ino+=50;await assert.rejects(()=>x.ledger.finish());});
test('RAM optional absent original tree does not create any directory',async()=>{const x=ram(),n=x.io.nodes.size;assert.deepEqual(await x.ledger.walk(path.join(OLD_ROOT,'absent'),'optional',{optional:true}),[]);assert.equal(x.io.nodes.size,n);});
test('RAM SHA mismatch and malformed evidence JSON fail closed',async()=>{const x=ram();await assert.rejects(()=>x.ledger.read(x.file,'wronghash',h(1)));x.io.file(x.file,'not JSON');await assert.rejects(()=>x.ledger.readReferenceClosure([x.file]));});
test('RAM explicit reference closure stays inside fixed roots',async()=>{const x=ram();x.io.file(x.file,JSON.stringify({evidence:[{path:path.resolve('outside.json'),sha256:h(1)}]}));await assert.rejects(()=>x.ledger.readReferenceClosure([x.file]));});
for(const round of [1,2,3])test('RAM empty directory late at terminal file round'+round+' is refused',async()=>{
 const x=ram();await x.ledger.walk(x.dir,'closed');let reads=0;
 x.io.hook=(op,p,io)=>{if(op==='readFile'&&p===x.real&&++reads===round){io.mkdir(path.join(x.dir,'late-empty'));io.hook=null;}};
 await assert.rejects(()=>x.ledger.finish());
});
for(const round of [1,2,3])test('RAM inode change at terminal file round'+round+' is refused',async()=>{
 const x=ram();await x.ledger.read(x.file,'tracked');let reads=0;
 x.io.hook=(op,p,io)=>{if(op==='readFile'&&p===x.real&&++reads===round){io.nodes.get(p).ino+=100;io.hook=null;}};
 await assert.rejects(()=>x.ledger.finish());
});
const start=path.join(OLD_ROOT,'asr_independent','dawua','lesson18','p21-01.started.json'),result=start.replace('.started.json','.json');
test('known exact paired started+result allowed, never executes inference',()=>assert.equal(assertA18StartedPairs([start,result]),true));
for(const files of [[start],[start,start,result],[start.toUpperCase(),result],[path.join(OLD_ROOT,'unknown-started.txt')],[path.join(OLD_ROOT,'p21-01.started.json.bak')],['relative.started.json']])test('unknown/pending started refuses '+JSON.stringify(files),()=>assert.throws(()=>assertA18StartedPairs(files)));
test('code-only wiring preserves strict85 loop/final original verification and no main/write/network',async()=>{
 const s=await fs.readFile(new URL('./physics_a18_exact_one_unit_asr_inheritance_v2.mjs',import.meta.url),'utf8');
 assert.match(s,/for\(const s of spec\.segments\)/);assert.match(s,/inspectInheritedPcm\(oldWav,s,a\);inspectInheritedPcm\(newWav,s,b\)/);assert.match(s,/const finalOriginal=await verifyOriginalAsrEvidence/);assert.match(s,/assertPlanUnchanged\(oldContext\);await assertPlanUnchanged\(newContext\)/);assert.match(s,/validateA18OneUnitResolution\(/);assert.match(s,/same\(dependency,await frozenBridgeProof\(\)\)/);
 assert.doesNotMatch(s,/export (?:async )?function main\b|writeFile|mkdir|rename\(|unlink\(|fetch\(|spawn\(|execFile\(/);assert.doesNotMatch(s,/catch\([^)]*\).*createAsrInheritance/);assert.match(s,/No CLI, writes, subprocesses/);
 const old=await fs.readFile(new URL('./physics_layout_asr_inheritance.mjs',import.meta.url));assert.equal(sha(old),P.bridge);
});


// All 203 predecessor assertions above target this successor; originals stay byte-frozen.
// Twenty-three additional rejecting regressions below use only MemoryFS/pure values.
const WORK=path.join(OLD_ROOT,'dawua','lesson18'),BASE=path.join(WORK,'local_asr'),SMALL=path.join(OLD_ROOT,'asr_independent','dawua','lesson18');
function namespaceRam(){
 const io=new MemoryFS(),x=pair();
 for(const [relative,names]of Object.entries(A18_WORK_NAMESPACE)){
  io.mkdir(path.join(WORK,relative));
  for(const name of names){const rel=relative?relative+'/'+name:name,p=path.join(WORK,rel);if(Object.hasOwn(A18_WORK_NAMESPACE,rel))io.mkdir(p);else io.file(p,'{"ordinary":true}');}
 }
 io.mkdir(SMALL);for(const name of Object.keys(A18_SMALL_FILE_PINS))io.file(path.join(SMALL,name),'{"ordinary":true}');
 return {io,x,work:WORK,base:BASE,small:SMALL,ordinary:path.join(BASE,'p21-01.json'),ledger:createA18EvidenceLedgerForIo(io,x.oldContext,x.newContext)};
}
async function enrollNamespaces(x){
 await x.ledger.closeA18WorkNamespace();
 const paths=[...await x.ledger.walk(x.base,'namespace-only-base-RAM'),...await x.ledger.walk(x.small,'namespace-only-small-RAM')];
 assert.equal(assertA18KnownRecognitionPaths(paths),true);assert.equal(assertA18StartedPairs(paths),true);
 await x.ledger.readReferenceClosure(paths);return paths;
}
async function namespaceComposed(x){await enrollNamespaces(x);return x.ledger.finish();}
function smallFixture(id='p21-01'){
 const segment=specFixture().segments.find(s=>s.id===id),mapping={id,sha256:h(1),inspection:{duration:17.52}};
 const header={productionId:PRODUCTION_ID,course:'大学物理A',courseId:'dawua',lessonNo:18,rawSpecSha256:P.script,productionPlanSha256:OLD_PLAN_SHA,inventorySha256:'79387e0c68931af2bbd66bf118e24b3586ee6a85ae5d1dab4da97755c9c87d0f',segment_id:id};
 return {id,segment,mapping,started:{...header,pid:28436,token:'e09ba0ad6bf042b6a0709eac9b8569e9',status:'started',policy:'Retained even after interruption; never automatically infer this ID again.'},result:{...header,page:segment.page,audio_sha256:mapping.sha256,duration_seconds:17.52,expected_text:segment.spokenText,small_transcript:'合成识别文本',base_transcript:'合成识别文本',small_cer:{},last_sentence_alignment:{},elapsed_seconds:1,asr_chunks:[{start:0,end:1,text:'合成识别文本'}],full_reference_initial_prompt_used:false,hotwords_used:false,audio_uploaded:false,tts_defect_confirmed:false}};
}
test('v2 RAM complete fixed namespace accepted, ordinary media never read',async()=>{
 const x=namespaceRam(),media=path.join(WORK,'lesson-full.mp4');let mediaReads=0;
 x.io.hook=(op,p)=>{if(op==='readFile'&&p===x.io.real(media))mediaReads++;};
 const paths=await enrollNamespaces(x),snapshot=await x.ledger.finish();
 assert.equal(paths.length,126);assert.equal(snapshot.workNamespaceClosed,true);assert.equal(snapshot.namespaceFiles.length,718);assert.equal(mediaReads,0);
 assert.equal(snapshot.directories.find(d=>d.path===x.io.real(WORK)).names.length,A18_WORK_NAMESPACE[''].length);
});
test('v2 pure known completed small pair accepted without inference or SHA qualification claim',()=>{const x=smallFixture();assert.equal(validateA18CompletedSmallPair(x.id,x.started,x.result,x.segment,x.mapping),true);});
test('v2 pure base completed diagnostic accepted, not a pronunciation decision',()=>{
 const x=smallFixture(),r={segment_id:x.id,page:x.segment.page,expected_text:x.segment.spokenText,audio_sha256:x.mapping.sha256,duration_seconds:17.52,status:'review_required',model:'Systran/faster-whisper-base',device:'cpu',compute_type:'int8',language_forced:'zh',audio_uploaded:false,network_blocked_during_inference:true,tts_defect_confirmed:false,transcript:'合成文本',asr_segments:[{}]};
 assert.equal(validateA18CompletedBaseResult(x.id,r,x.segment,x.mapping),true);r.status='pending';assert.throws(()=>validateA18CompletedBaseResult(x.id,r,x.segment,x.mapping));
});
test('v2 counter01 unknown unpaired started rejected',()=>assert.throws(()=>assertA18StartedPairs([path.join(SMALL,'p99-99.started.json')])));
for(const [index,location]of ['small_top','small_nested','base_nested'].entries())test('v2 counter0'+(index+2)+' unknown paired started '+location,async()=>{
 const x=namespaceRam(),dir=location==='small_top'?SMALL:location==='small_nested'?path.join(SMALL,'unreviewed','nested'):path.join(BASE,'unreviewed','nested');
 x.io.file(path.join(dir,'p99-99.started.json'),'{"segment_id":"p99-99","status":"running","unknown_model":true}');
 x.io.file(path.join(dir,'p99-99.json'),'{"segment_id":"p99-99","status":"pending","not_an_ASR_result":true}');
 await assert.rejects(()=>namespaceComposed(x),/unknown\/missing WORK namespace name|unknown\/missing\/duplicate recognition/);
});
for(const [index,location]of ['small_nested','base_nested'].entries())test('v2 counter0'+(index+5)+' unknown recognition without started '+location,async()=>{
 const x=namespaceRam(),dir=path.join(location==='small_nested'?SMALL:BASE,'unknown','recognition');
 x.io.file(path.join(dir,'recognition_state.json'),'{"status":"running","pending_request_id":"unknown-event","recognition_complete":false}');
 await assert.rejects(()=>namespaceComposed(x),/unknown\/missing WORK namespace name|unknown\/missing\/duplicate recognition/);
});
test('v2 counter07 preexisting WORK root started rejected',async()=>{const x=namespaceRam();x.io.file(path.join(WORK,'unreviewed.started.json'),'{"status":"running"}');await assert.rejects(()=>namespaceComposed(x),/unknown\/missing WORK namespace name/);});
test('v2 counter08 preexisting nested ordinary WORK recognition rejected',async()=>{const x=namespaceRam();x.io.file(path.join(WORK,'unknown','recognition','state.json'),'{"status":"pending"}');await assert.rejects(()=>namespaceComposed(x),/unknown\/missing WORK namespace name/);});
for(const round of [1,2,3])test('v2 counter'+String(round+8).padStart(2,'0')+' late WORK started at terminal round'+round,async()=>{
 const x=namespaceRam();await enrollNamespaces(x);let reads=0,added=false;
 x.io.hook=(op,p,io)=>{if(op==='readFile'&&p===io.real(x.ordinary)&&++reads===round){io.file(path.join(WORK,'late-pending.started.json'),'{"status":"running"}');added=true;io.hook=null;}};
 await assert.rejects(()=>x.ledger.finish(),/terminal closed tree changed/);assert.equal(added,true);
});
test('v2 counter12 optional absent ASR tree appearance rejected',async()=>{
 const x=namespaceRam();for(const p of [...x.io.nodes.keys()])if(p===x.io.real(SMALL)||p.startsWith(x.io.real(SMALL)+path.sep))x.io.nodes.delete(p);
 await x.ledger.closeA18WorkNamespace();await x.ledger.walk(BASE,'base');
 assert.deepEqual(await x.ledger.walk(SMALL,'absent',{optional:true}),[]);x.io.file(path.join(SMALL,'pending.started.json'),'{}');
 await assert.rejects(()=>x.ledger.finish(),/optional absent ASR tree appeared/);
});
for(const round of [1,2,3])test('v2 counter'+String(round+12).padStart(2,'0')+' late closed ASR started at terminal round'+round,async()=>{
 const x=namespaceRam();await enrollNamespaces(x);let reads=0,added=false;
 x.io.hook=(op,p,io)=>{if(op==='readFile'&&p===io.real(x.ordinary)&&++reads===round){io.file(path.join(BASE,'late-pending.started.json'),'{}');added=true;io.hook=null;}};
 await assert.rejects(()=>x.ledger.finish(),/terminal closed tree changed/);assert.equal(added,true);
});
for(const [index,[label,mutate]]of [
 ['samebytes_inode',(x,n)=>n.ino+=10000],['samebytes_dev',(x,n)=>n.dev+=1],['samebytes_nlink',(x,n)=>n.nlink=2],['samebytes_symlink',(x,n)=>n.symlink=true],['WORK_parent_inode',(x,n)=>x.io.nodes.get(x.io.real(WORK)).ino+=10000],['WORK_parent_alias',(x,n)=>x.io.nodes.get(x.io.real(WORK)).alias=path.resolve('foreign')]
].entries())test('v2 counter'+String(index+16).padStart(2,'0')+' tracked identity '+label+' rejected',async()=>{
 const x=namespaceRam();await enrollNamespaces(x);mutate(x,x.io.nodes.get(x.io.real(x.ordinary)));await assert.rejects(()=>x.ledger.finish());
});
test('v2 counter22 escaped tree rejected before I/O',async()=>{const x=namespaceRam(),calls=x.io.calls;await assert.rejects(()=>x.ledger.walk(path.resolve('outside','asr'),'escape'));assert.equal(x.io.calls,calls);});
test('v2 counter23 known ID pair with pending/non-result body rejected',()=>{const x=smallFixture();x.result.status='pending';x.result.not_an_ASR_result=true;assert.throws(()=>validateA18CompletedSmallPair(x.id,x.started,x.result,x.segment,x.mapping),/unknown started\/result schema or pending result/);});
for(const [label,mutate]of [
 ['wrong_started_status',x=>x.started.status='running'],['unknown_started_id',x=>x.started.segment_id='p99-99'],['foreign_started_lesson',x=>x.started.lessonNo=17],['unknown_started_token',x=>x.started.token='unknown'],['unknown_started_pid',x=>x.started.pid=1],
 ['wrong_result_id',x=>x.result.segment_id='p99-99'],['wrong_result_WAV',x=>x.result.audio_sha256=h(2)],['wrong_result_text',x=>x.result.expected_text='另一句'],['wrong_result_duration',x=>x.result.duration_seconds=18],
 ['missing_result_transcript',x=>x.result.small_transcript=''],['empty_result_chunks',x=>x.result.asr_chunks=[]],['result_uploaded',x=>x.result.audio_uploaded=true],['result_defect',x=>x.result.tts_defect_confirmed=true],['result_foreign_inventory',x=>x.result.inventorySha256=h(3)]
])test('v2 additional pure completed-pair reject '+label,()=>{const x=smallFixture();mutate(x);assert.throws(()=>validateA18CompletedSmallPair(x.id,x.started,x.result,x.segment,x.mapping));});
test('v2 fixed raw pins reject synthetic result bodies before any real qualification',async()=>{const x=namespaceRam();await x.ledger.closeA18WorkNamespace();await assert.rejects(()=>x.ledger.assertA18RecognitionNamespaces(specFixture(),[]),/fixed evidence raw SHA differs/);});
test('v2 namespace metadata identity covers otherwise unread media',async()=>{const x=namespaceRam();await enrollNamespaces(x);x.io.nodes.get(x.io.real(path.join(WORK,'lesson-full.mp4'))).ino+=10000;await assert.rejects(()=>x.ledger.finish(),/WORK namespace file identity changed/);});
test('v2 code-only wiring cannot omit new closure or silently reuse rejected v1',async()=>{
 const source=await fs.readFile(new URL('./physics_a18_exact_one_unit_asr_inheritance_v2.mjs',import.meta.url),'utf8');
 assert.match(source,/await ledger\.closeA18WorkNamespace\(\)/);assert.match(source,/assertA18KnownRecognitionPaths\(\[\.\.\.baseFiles,\.\.\.independentFiles\]\)/);assert.match(source,/await ledger\.assertA18RecognitionNamespaces\(spec,wavMappings\)/);
 assert.match(source,/await checkNamespaceFiles\(\)/);assert.match(source,/fixed-A18-one-exact-unit-v2-closed-known-recognition-namespaces/);
 const old=await fs.readFile(new URL('./physics_a18_exact_one_unit_asr_inheritance.mjs',import.meta.url));assert.equal(sha(old),'4d0b3a10871441bcafa1167224a4be50747bdab57e35cb82f799827cc8394a04');
 const oldTest=await fs.readFile(new URL('./test_physics_a18_exact_one_unit_asr_inheritance.mjs',import.meta.url));assert.equal(sha(oldTest),'de201a80413f6f334c3fcb6fcf70fc100715a3941abab9dc227ddada9986d0b1');
});


// Pure/RAM tests only. Semantic fixtures are deliberately synthetic; their
// pinned-looking digest strings do NOT establish actual byte/native evidence.
import assert from 'node:assert/strict';
import path from 'node:path';
import {PI,M,PI_REAL,M_REAL,IND,WORK,PINS,IDS,SMALL_IDS,HUMAN_IDS,COPY_ROWS,
 a20ProposedCopies,validateA20CopyAttestation,assertA20RawHasNoSelectedExternalReferences,
 a20CoverageReferences,buildA20StrictReviewProposal,buildA20StrictReviewProposalFromBytes,
 validateA20RecursiveInventory,captureA20RecursiveInventory,a20NamespaceLocation,finishA20FiniteClosure} from './prepare_physics_a20_formal_asr_proposal.mjs';
import {explicitReviewReferences} from './physics_layout_asr_inheritance.mjs';
let count=0;
const okay=(label,fn)=>{fn();count++;};
const refuses=(label,fn)=>{assert.throws(fn,undefined,label);count++;};
const rejects=async(label,fn)=>{await assert.rejects(fn,undefined,label);count++;};
const clone=x=>structuredClone(x);
const hash='a'.repeat(64);
function copies(){
 return a20ProposedCopies().map((row,i)=>({...row,
  sourceRealPath:path.join(M_REAL,COPY_ROWS[i][0]),targetRealPath:path.join(PI_REAL,IND,COPY_ROWS[i][1]),
  sourceIdentity:'1:'+String(100+i),targetIdentity:'1:'+String(1000+i),sourceNlink:1,targetNlink:1,rawBytesEqual:true
 }));
}
function fixture(){
 return {
  rawDigests:{...PINS},copyAttestation:copies(),
  spec:{fullLesson:true,courseId:'dawua',course:'大学物理A',lessonNo:20,
   scopePages:Array.from({length:31},(_,i)=>i+1),segments:IDS.map(id=>({id}))},
  rootReading:{kind:'root_actual_full_a20_text_recheck_and_six_human_focus_joins_not_formal_asr_file',
   reviewer:'/root',reviewedAt:'2026-10-25T23:49:27.485Z',rawScriptSha256:PINS.script,voiceStateSha256:PINS.voice,
   actualReading:{all87ExpectedAndBaseCompleteTextsActuallyReadByRootThisTurn:true,
    all20SelectedSmallCompleteTextsChunksAndTailProjectionsActuallyReadByRootThisTurn:true,
    orderedIds:clone(IDS),selectedSmallIds:clone(SMALL_IDS),rootPerceptualListeningPerformed:false},
   confirmedTtsDefect:false,pronunciationVerified:false,captionSemanticAlignmentVerified:false,formalAsrReviewCreated:false,
   candidateDecision:{segmentId:'p05-02',baseResultSha256:PINS.candidateBase,
    smallResultSha256:COPY_ROWS.find(r=>r[1]==='p05-02.json')[2],baseCandidateCount:1,
    decision:'no_confirmed_tts_defect_in_reviewed_text_evidence',
    finding:'Synthetic fixture only: same-segment base/small textual reading, not hearing or arithmetic.'},
   criticalSameSegmentObservations:[{id:'p20-01',observation:'Synthetic same-small only, never transfer p18 human answer.'}]},
  human:{kind:'user_supplied_six_exact_a20_listening_confirmations_not_full_asr_pass',courseId:'dawua',lessonNo:20,
   rawScriptSha256:PINS.script,voiceStateSha256:PINS.voice,
   questionItemId:'["request_user_input_async","call_9dc0367f09324aa694ccbbacf6a50f29",0]',verbatimUserAnswer:'六段均正确',
   wholeLessonListeningClaimed:false,allSegmentPronunciationVerified:false,assistantNewListeningClaimed:false,
   confirmedItems:HUMAN_IDS.map((id,i)=>({segmentId:id,questionFocus:'Synthetic focus '+i,
    sourceAudioSha256:hash,clipSha256:hash,pcmSha256:hash,fixedRangeFrames:[0,2]}))}
 };
}
okay('exact fixed map counts',()=>{assert.equal(COPY_ROWS.length,52);assert.equal(IDS.length,87);assert.equal(SMALL_IDS.length,20);assert.equal(HUMAN_IDS.length,6);});
okay('all proposed aliases exact',()=>{for(const r of a20ProposedCopies()){assert.ok(r.sourcePath.startsWith(M+path.sep));assert.ok(r.targetPath.startsWith(path.join(PI,IND)+path.sep));}});
okay('copy attestations shape only',()=>validateA20CopyAttestation(copies()));
for(const [label,change]of [
 ['reorder',r=>r.reverse()],['missing',r=>r.pop()],['foreignlogical',r=>r[0].targetPath+='x'],
 ['foreignphysical',r=>r[0].targetRealPath+='x'],['foreignsource',r=>r[0].sourceRealPath+='x'],
 ['hash',r=>r[0].sha256=hash],['bytes',r=>r[0].bytes++],['nlink',r=>r[0].targetNlink=2],
 ['sharedinode',r=>r[0].targetIdentity=r[0].sourceIdentity],['notcompared',r=>r[0].rawBytesEqual=false]
])refuses(label,()=>{const r=copies();change(r);validateA20CopyAttestation(r);});
okay('46 originals have no selected refs in RAM fixture',()=>assertA20RawHasNoSelectedExternalReferences(Array.from({length:46},()=>({historicalPath:path.join(M,'old.json')}))));
refuses('must closure-check all original JSON',()=>assertA20RawHasNoSelectedExternalReferences([{}]));
for(const key of ['coverageEvidence','evidence','directListeningConfirmation','listeningClipManifest'])
 refuses('nested selected '+key,()=>assertA20RawHasNoSelectedExternalReferences(Array.from({length:46},(_,i)=>i?{}:{history:{nested:{[key]:[{path:path.join(M,'old.json'),sha256:hash}]}}})));
const review=buildA20StrictReviewProposal(fixture());
okay('strict candidate structure passes real unchanged schema pure gate',()=>assert.equal(review.decisions.length,1));
okay('actual review timestamp retained',()=>assert.equal(review.reviewedAt,'2026-10-25T23:49:27.485Z'));
okay('not whole listening / not captions aligned',()=>{assert.equal(review.pronunciationVerified,false);assert.equal(review.captionSemanticAlignmentVerified,false);assert.equal(review.narrowUserListeningConfirmation.wholeLessonListeningClaimed,false);});
okay('strict references all inside Pi',()=>{for(const r of explicitReviewReferences(review))assert.ok(r.path.startsWith(PI+path.sep));});
okay('coverage full52copies+7existing',()=>assert.equal(a20CoverageReferences().length,59));
okay('no new history rewrite in candidate',()=>assert.equal(review.priorHoldPreservedSha256,undefined));
for(const [label,change]of [
 ['foreignplan',f=>f.rawDigests.plan=hash],['scriptpin',f=>f.rawDigests.script=hash],
 ['voicestatepin',f=>f.rawDigests.voice=hash],['readingpin',f=>f.rawDigests.rootReading=hash],
 ['humanpin',f=>f.rawDigests.human=hash],['lesson',f=>f.spec.lessonNo=19],
 ['scope',f=>f.spec.scopePages.pop()],['idorder',f=>f.spec.segments.reverse()],
 ['readernotroot',f=>f.rootReading.reviewer='someone'],['readingnotactual',f=>f.rootReading.actualReading.all87ExpectedAndBaseCompleteTextsActuallyReadByRootThisTurn=false],
 ['smallnotread',f=>f.rootReading.actualReading.all20SelectedSmallCompleteTextsChunksAndTailProjectionsActuallyReadByRootThisTurn=false],
 ['listeningoverclaim',f=>f.rootReading.actualReading.rootPerceptualListeningPerformed=true],
 ['confirmeddefect',f=>f.rootReading.confirmedTtsDefect=true],['candidateforeign',f=>f.rootReading.candidateDecision.segmentId='p20-01'],
 ['candidatecount',f=>f.rootReading.candidateDecision.baseCandidateCount=2],['candidatebase',f=>f.rootReading.candidateDecision.baseResultSha256=hash],
 ['candidatesmall',f=>f.rootReading.candidateDecision.smallResultSha256=hash],['blankbasis',f=>f.rootReading.candidateDecision.finding=' '],
 ['humanforeign',f=>f.human.lessonNo=19],['humanqid',f=>f.human.questionItemId='another'],
 ['humanverbatim',f=>f.human.verbatimUserAnswer='大概正确'],['humanorder',f=>f.human.confirmedItems.reverse()],
 ['humanwhole',f=>f.human.wholeLessonListeningClaimed=true],['humanphoneme',f=>f.human.allSegmentPronunciationVerified=true],
 ['humanwavmissing',f=>f.human.confirmedItems[0].sourceAudioSha256=''],['timefabricated',f=>f.rootReading.reviewedAt='not a date']
])refuses(label,()=>{const f=fixture();change(f);buildA20StrictReviewProposal(f);});
refuses('production wrapper rejects synthetic text bytes even if caller supplies pinned digest strings',()=>buildA20StrictReviewProposalFromBytes({specBytes:Buffer.from('{}'),rootReadingBytes:Buffer.from('{}'),humanBytes:Buffer.from('{}'),copyAttestation:copies(),rawDigests:{...PINS}}));
refuses('production wrapper requires raw Buffers',()=>buildA20StrictReviewProposalFromBytes({specBytes:'{}',rootReadingBytes:'{}',humanBytes:'{}',copyAttestation:copies(),rawDigests:{...PINS}}));
function row(p,type='file',i=0){return {relativePath:p,type,dev:'1',ino:String(10+i),nlink:'1',bytes:type==='directory'?null:5};}
function inventory(kind){
 let files=[],dirs=[];
 if(kind==='work'){files=['after_a06_cap_asr.log',...IDS.map(id=>'local_asr/'+id+'.json'),'local_asr/local_asr_report.json','local_asr/review_candidates.json'];dirs=['local_asr','notes','notes/deeper'];}
 if(kind==='small')files=COPY_ROWS.slice(0,42).map(r=>r[1]);
 if(kind==='staged'){files=COPY_ROWS.map(r=>r[1]);dirs=['provenance','provenance/clips'];}
 if(kind==='sourceClips')files=[...COPY_ROWS.filter(r=>r[0].includes('A20_SIX_ACTUAL_REVIEW_CLIPS')).map(r=>r[0].split('/').at(-1)),'make_fixed_six_pcm_clips.py'];
 if(kind==='sourcePresentation')files=['copy_fixed_six_for_user.py','QUESTION_ISSUED_AWAITING_REAL_REPLY.json','SIX_PUBLIC_CLIP_DELIVERY_NOT_CONFIRMATION.json'];
 return [row('','directory'),...dirs.map((d,i)=>row(d,'directory',i+1)),...files.map((f,i)=>row(f,'file',i+10))];
}
function allInventories(){return Object.fromEntries(['work','small','staged','sourceClips','sourcePresentation'].map(k=>[k,inventory(k)]));}
function memoryIo(kind,rows=inventory(kind)){
 const root=a20NamespaceLocation(kind),byPath=new Map(rows.map(r=>[path.join(root.logical,r.relativePath),r]));
 return {
  lstat:async(file,options)=>{
   assert.equal(options.bigint,true);
   const r=byPath.get(file);if(!r)throw Object.assign(Error('RAM absent'),{code:'ENOENT'});
   return {dev:BigInt(r.dev),ino:BigInt(r.ino),nlink:BigInt(r.nlink),size:BigInt(r.bytes||0),
    isSymbolicLink:()=>r.type==='symlink',isDirectory:()=>r.type==='directory',isFile:()=>r.type==='file'};
  },
  realpath:async file=>path.join(root.physical,path.relative(root.logical,file)),
  readdir:async file=>{
   const p=path.relative(root.logical,file).split(path.sep).join('/');
   return rows.filter(r=>r.relativePath!==p&&(r.relativePath.includes('/')?r.relativePath.slice(0,r.relativePath.lastIndexOf('/')):'')===p).map(r=>r.relativePath.split('/').at(-1));
  }
 };
}
for(const k of Object.keys(allInventories())){
 const r=await captureA20RecursiveInventory(k,{io:memoryIo(k)});
 okay('actual collector code against pure RAM tree '+k,()=>{assert.equal(r.length,inventory(k).length);validateA20RecursiveInventory(r,k);});
}
await rejects('collector rejects physical alias escape',async()=>{const io=memoryIo('work');io.realpath=async()=>path.join(M_REAL,'foreign');await captureA20RecursiveInventory('work',{io});});
await rejects('collector rejects unknown nested started in RAM',async()=>captureA20RecursiveInventory('work',{io:memoryIo('work',[...inventory('work'),row('notes/deeper/pending.started.json')])}));
await rejects('collector catches last child read followed by late child injection',async()=>{
 const rows=inventory('work'),io=memoryIo('work',rows),read=io.readdir;
 let calls=0;
 io.readdir=async file=>{
  if(file===a20NamespaceLocation('work').logical&&++calls===2)rows.push(row('late.started.json'));
  return read(file);
 };
 await captureA20RecursiveInventory('work',{io});
});
for(const k of Object.keys(allInventories()))okay('valid full recursive inventory '+k,()=>validateA20RecursiveInventory(inventory(k),k));
for(const n of ['notes/pending.started.json','notes/recognition.json','notes/deeper/new_asr.json','notes/deeper/recognition.started.json'])
 refuses('unknown initial nested '+n,()=>validateA20RecursiveInventory([...inventory('work'),row(n)],'work'));
for(const n of ['local_asr/unknown.json','local_asr/new.started.json','asr_review_hold.json','asr_review_full.json'])
 refuses('unknown initial protected '+n,()=>validateA20RecursiveInventory([...inventory('work'),row(n)],'work'));
for(const k of ['small','staged','sourceClips','sourcePresentation'])refuses('unknown closed ordinary '+k,()=>validateA20RecursiveInventory([...inventory(k),row('ordinary.json')],k));
for(const [label,change]of [
 ['missingroot',r=>r.shift()],['unknownparent',r=>r.push(row('unknown/a.txt'))],['traversal',r=>r.push(row('../x'))],
 ['symlink',r=>r[0].type='symlink'],['hardlink',r=>r[0].nlink='2'],['numericnative',r=>r[0].ino=5],
 ['unknownmode',r=>r[1].type='device'],['sameentry',r=>r.push(clone(r[1]))]
])refuses(label,()=>{const r=inventory('work');change(r);validateA20RecursiveInventory(r,'work');});
const baselineNamespaces=allInventories(),baselineFiles=[{path:'synthetic-fixed-input',sha256:hash,dev:'1',ino:'2'}];
let dirsCalled=0,filesCalled=0;
okay('baseline fixtures explicit',()=>assert.equal(baselineNamespaces.work[0].relativePath,''));
await finishA20FiniteClosure({baselineNamespaces,baselineFiles,
 captureNamespaces:async()=>{dirsCalled++;return clone(baselineNamespaces);},
 recheckFixedFiles:async()=>{filesCalled++;return clone(baselineFiles);}});
okay('closing sequence has final names check after last file read',()=>{assert.equal(dirsCalled,5);assert.equal(filesCalled,3);});
for(const at of [1,2,3])await rejects('late nested started on file-read '+at,async()=>{
 let calls=0,changed=false;
 await finishA20FiniteClosure({baselineNamespaces,baselineFiles,
  captureNamespaces:async()=>{const n=clone(baselineNamespaces);if(changed)n.work.push(row('notes/deeper/pending.started.json'));return n;},
  recheckFixedFiles:async()=>{if(++calls===at)changed=true;return clone(baselineFiles);}});
});
await rejects('last file-read inserts a harmless-named child under protected local_asr',async()=>{
 let calls=0,changed=false;
 await finishA20FiniteClosure({baselineNamespaces,baselineFiles,
 captureNamespaces:async()=>{const n=clone(baselineNamespaces);if(changed)n.work.push(row('local_asr/final.json'));return n;},
 recheckFixedFiles:async()=>{if(++calls===3)changed=true;return clone(baselineFiles);}});
});
await rejects('native replacement same bytes after final read',async()=>{
 let calls=0,changed=false;
 await finishA20FiniteClosure({baselineNamespaces,baselineFiles,
 captureNamespaces:async()=>{const n=clone(baselineNamespaces);if(changed)n.work[0].ino='9999';return n;},
 recheckFixedFiles:async()=>{if(++calls===3)changed=true;return clone(baselineFiles);}});
});
await rejects('fixed file drift',async()=>finishA20FiniteClosure({baselineNamespaces,baselineFiles,
 captureNamespaces:async()=>clone(baselineNamespaces),recheckFixedFiles:async()=>[{...baselineFiles[0],sha256:'b'.repeat(64)}]}));
console.log(JSON.stringify({status:'pure_ram_tests_passed',checks:count,
 productionFileReads:0,productionWrites:0,actualCopyOrFormalPassCreated:false,
 listeningOrRecognitionPerformed:false,syntheticFixturesDoNotEstablishRawPins:true}));


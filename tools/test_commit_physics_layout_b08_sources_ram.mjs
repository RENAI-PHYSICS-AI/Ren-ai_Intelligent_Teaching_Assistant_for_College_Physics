// B08-only RAM transaction fixtures. No production loader, actual CIM, adapter main or host source writes.
import assert from 'node:assert/strict';
import path from 'node:path';
import crypto from 'node:crypto';
import {constants} from 'node:fs';
import {parseRemainingArguments,validateRemainingSelection,validateRemainingRow,remainingPaths,assessRetirementStates,validateRetiredQueueSnapshot,validateRemainingBackup,verifyCanonicalExtras,verifyRemainingMaterials,inspectRemainingLesson,commitRemainingLesson,parseActualCimOutput,LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,OLD_PLAN_SHA,CORE_NAMES,PLAN_SHA,MANIFEST_SHA,BASE_SELECTION_SHA,SELECTION_SHA,AMEND_PLAN_SHA,AMEND_MANIFEST_SHA,AMEND_ROOT,AUTH_SHA,BACKUP_SHA,STRUCTURE_SHA,STATIC_SHA,DEFERRAL_SHA,NATURAL_END,PHASES,Q34,R34,TARGETS,CIM_COMMAND,CIM_EXE} from './commit_physics_remaining_layout_sources.mjs';
import {requireB08,validateB08RetiredSnapshot} from './commit_physics_layout_b08_sources.mjs';
import {verifyMaterialCopies} from './commit_physics_layout_sources.mjs';
import {PUBLIC_ROOT,PRODUCTION_ID} from './full_physics_production_plan.mjs';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),buf=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),hash=x=>sha(Buffer.from(x));
const SELF=path.resolve('tools/commit_physics_layout_b08_sources.mjs'),NOW='2026-10-25T00:00:00.000Z';let count=0;
async function test(name,fn){await fn();count++;console.log('ok '+count+' '+name);}
const err=c=>Object.assign(Error(c),{code:c});
class MemoryFS{
 constructor(){this.nodes=new Map();this.serial=1;this.log=[];this.fault=null;}
 key(p){return path.resolve(p);}node(p){const n=this.nodes.get(this.key(p));if(!n)throw err('ENOENT');return n;}
 dir(p){p=this.key(p);if(this.nodes.has(p))return;const up=path.dirname(p);if(up!==p)this.dir(up);this.nodes.set(p,{kind:'dir',ino:this.serial++,dev:1,nlink:1});}
 put(p,b){p=this.key(p);this.dir(path.dirname(p));this.nodes.set(p,{kind:'file',bytes:Buffer.from(b),ino:this.serial++,dev:1,nlink:1});}
 trip(op,p){this.fault?.(op,this.key(p));}
 async lstat(p){const n=this.node(p);return {size:n.bytes?.length||0,ino:n.ino,dev:n.dev,nlink:n.nlink,isDirectory:()=>n.kind==='dir',isFile:()=>n.kind==='file',isSymbolicLink:()=>n.kind==='link'};}
 async realpath(p){return this.node(p).real||this.key(p);}async readFile(p){this.trip('read',p);return Buffer.from(this.node(p).bytes);}
 async readdir(p){p=this.key(p);this.node(p);return [...this.nodes.keys()].filter(x=>x!==p&&path.dirname(x)===p).map(x=>path.basename(x));}
 async mkdir(p){this.trip('mkdir',p);p=this.key(p);if(this.nodes.has(p))throw err('EEXIST');this.node(path.dirname(p));this.nodes.set(p,{kind:'dir',ino:this.serial++,dev:1,nlink:1});this.log.push(['mkdir',p]);}
 async open(p,flags){this.trip('open:'+flags,p);p=this.key(p);if(flags==='wx'){if(this.nodes.has(p))throw err('EEXIST');this.node(path.dirname(p));this.put(p,Buffer.alloc(0));this.log.push(['open',p]);}else this.node(p);const io=this;return {async writeFile(b){io.node(p).bytes=Buffer.from(b);io.log.push(['write',p]);},async sync(){io.log.push(['sync',p]);},async close(){}};}
 async copyFile(from,to,flags){this.trip('copy',to);assert.equal(flags,constants.COPYFILE_EXCL);if(this.nodes.has(this.key(to)))throw err('EEXIST');this.put(to,await this.readFile(from));this.log.push(['copy',this.key(to)]);}
 async rename(from,to){this.trip('rename',to);const n=this.node(from);this.nodes.set(this.key(to),n);this.nodes.delete(this.key(from));this.log.push(['rename',this.key(to)]);}
 async unlink(p){this.trip('unlink',p);this.node(p);this.nodes.delete(this.key(p));this.log.push(['unlink',this.key(p)]);}
 snapshot(){return [...this.nodes].map(([p,n])=>[p,n.kind,n.bytes?sha(n.bytes):null,n.dev,n.ino,n.nlink,n.real]).sort();}
}
function naturalStates(){return Object.fromEntries(PHASES.map((phase,i)=>[phase,{schemaVersion:1,productionId:PRODUCTION_ID,root:OLD_ROOT,planSha256:OLD_PLAN_SHA,phase,pid:1001+i,token:'a'.repeat(32),continuationId:'physics-after-known-a06-cap-20261024',deferralManifestSha256:DEFERRAL_SHA,selectedLessonKeys:[...Q34],deferredLessonKeys:['dawua-06'],status:NATURAL_END,finishedAt:NOW,currentKey:Q34.at(-1),lessons:Object.fromEntries(Q34.map(k=>[k,{courseId:k.split('-')[0],lessonNo:Number(k.slice(-2)),status:{audio:'audio_and_captions_complete',video:'encoded_pending_actual_visual_and_asr_review',asr:'asr_complete_screening_only'}[phase],completedAt:NOW}]))}]))}
const selfArgs=['--commit'];
function snapshot(){return [{ProcessId:0,ParentProcessId:0,Name:'System Idle Process',ExecutablePath:null,CommandLine:null},{ProcessId:400,ParentProcessId:300,Name:'node.exe',ExecutablePath:process.execPath,CommandLine:`"${process.execPath}" "${SELF}" ${selfArgs.join(' ')}`}];}
function cimOptions(states=naturalStates()){return {states,locks:{audio:null,video:null,asr:null,service:null},currentPid:400,exe:process.execPath,argv:[SELF,...selfArgs]};}
function fixture(){
 const io=new MemoryFS();io.dir(LAYOUT_ROOT);io.dir(OLD_ROOT);io.dir(AMEND_ROOT);io.dir(EVIDENCE_ROOT);
 const r={oldContext:{root:OLD_ROOT,planSha256:OLD_PLAN_SHA,plan:{lessons:[]}},newContext:{root:LAYOUT_ROOT,planSha256:PLAN_SHA,plan:{lessons:[]}},manifestSha256:MANIFEST_SHA,selectionSha256:BASE_SELECTION_SHA,manifest:{lessons:[]},selection:{fallbackAllowed:false,lessons:[]}};
 const backups={kind:'remaining_36_independent_original_material_snapshots',basePlanSha256:OLD_PLAN_SHA,authorizationSha256:AUTH_SHA,lessons:[]};
 let order=0;for(const [courseId,course,lessons]of [['dawu2','大学物理2',16],['dawua','大学物理A',20],['dawub','大学物理B',20]])for(let n=1;n<=lessons;n++){
  order++;const no=String(n).padStart(2,'0'),key=courseId+'-'+no,sourceDirectory=path.resolve(PUBLIC_ROOT,courseId==='dawu2'?'大学物理1和2':'大学物理A和B',course,no+'_fixture'),oldSourceHashes={},newSourceHashes={},files=[];
  for(const name of CORE_NAMES){const old=Buffer.from('old:'+key+':'+name),fresh=name==='lesson.pdf'&&(R34.includes(key)||courseId==='dawua'&&n<=4)?Buffer.from('%PDF-new:'+key):old;io.put(path.join(sourceDirectory,name),old);oldSourceHashes[name]={path:path.join(sourceDirectory,name),sha256:sha(old)};newSourceHashes[name]={path:path.join(sourceDirectory,name),sha256:sha(fresh)};files.push({relative:name,sha256:sha(old),bytes:old.length});}
  const asset=Buffer.from('unchanged diagram:'+key);io.put(path.join(sourceDirectory,'assets/main.svg'),asset);files.push({relative:'assets/main.svg',sha256:sha(asset),bytes:asset.length});
  const workDirectory=path.join(LAYOUT_ROOT,courseId,'lesson'+no),oldWork=path.join(OLD_ROOT,courseId,'lesson'+no);io.dir(workDirectory);io.dir(oldWork);
  const old={globalOrder:order,courseId,course,lessonNo:n,sourceDirectory,workDirectory:oldWork,scopePages:Array.from({length:(key==='dawub-08'?33:30)},(_,i)=>i+1),sourceHashes:oldSourceHashes},fresh={...old,workDirectory,sourceHashes:newSourceHashes};r.oldContext.plan.lessons.push(old);r.newContext.plan.lessons.push(fresh);
  const selected=R34.includes(key)||courseId==='dawua'&&n<=4?'layout':'pi',row={key,globalOrder:order,courseId,course,lessonNo:n,selected,targetPages:TARGETS[key]||[],scopePages:Array.from({length:(key==='dawub-08'?33:30)},(_,i)=>i+1),sourceDirectory,oldWorkDirectory:oldWork,newWorkDirectory:workDirectory,oldSourceHashes,newSourceHashes};r.manifest.lessons.push(row);r.selection.lessons.push({key,globalOrder:order,courseId,lessonNo:n,selected,sourceHashes:newSourceHashes});
  if(courseId==='dawua'&&n>=5||courseId==='dawub'){
   const branch=path.join(EVIDENCE_ROOT,'remaining_originals_36'),backupDirectory=path.join(branch,'backups',course,path.basename(sourceDirectory)),stagingDirectory=path.join(branch,'staging',course,path.basename(sourceDirectory));
   for(const d of [backupDirectory,stagingDirectory])for(const f of files)io.put(path.join(d,f.relative),io.node(path.join(sourceDirectory,f.relative)).bytes);
   row.backup={receipt:{path:path.join(branch,'BACKUP_RECEIPT.json'),sha256:BACKUP_SHA},backupDirectory,stagingDirectory};row.backedUpOldPdf={path:path.join(backupDirectory,'lesson.pdf'),sha256:oldSourceHashes['lesson.pdf'].sha256};row.candidatePdf={path:path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002',key,'lesson.pdf'),sha256:newSourceHashes['lesson.pdf'].sha256};io.put(row.candidatePdf.path,Buffer.from('%PDF-new:'+key));row.proof={structuralReport:{path:path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002/CANDIDATE_STRUCTURAL_REPORT.json'),sha256:STRUCTURE_SHA},staticQa:{path:path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002/STATIC_TARGET_QA_COVERAGE_94.json'),sha256:STATIC_SHA}};row.sourceCommitReceiptFile=path.join(workDirectory,'source_commit_receipt.json');backups.lessons.push({courseId,lessonNo:n,source:sourceDirectory,backup:backupDirectory,staging:stagingDirectory,sourceHashes:oldSourceHashes,files});
  }
 }
 const base=r.selection.lessons.find(l=>l.key==='dawua-02'),baseLesson=r.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===2),future=structuredClone(baseLesson.sourceHashes);future['lesson.pdf'].sha256=hash('A02-third-PDF');const a={newContext:{root:AMEND_ROOT,planSha256:AMEND_PLAN_SHA},manifestSha256:AMEND_MANIFEST_SHA,selectionSha256:SELECTION_SHA,baseRevision:{manifestSha256:MANIFEST_SHA},lesson:{...baseLesson,workDirectory:path.join(AMEND_ROOT,'dawua/lesson02')},manifest:{futureSourceHashes:future},selection:{fallbackAllowed:false,lessons:structuredClone(r.selection.lessons)}};a.selection.lessons=a.selection.lessons.map(s=>s.key==='dawua-02'?{...structuredClone(base),selected:'amendment',selectedRoot:AMEND_ROOT,selectedPlanSha256:AMEND_PLAN_SHA,selectedWorkDirectory:a.lesson.workDirectory,sourceHashes:future,sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:s);
 const states=naturalStates(),evidence={terminalStates:PHASES.map(phase=>({path:path.join(OLD_ROOT,phase+'_after_a06_cap_state.json'),sha256:sha(buf(states[phase]))})),deferralManifest:{path:path.join(OLD_ROOT,'a06_known_cap_deferral_manifest_v2.json'),sha256:DEFERRAL_SHA}},retirement={...assessRetirementStates(states),states,evidence};
 let queueCalls=0;const f={io,r,a,backups,states,retirement,missingAudio:new Set(),busyAt:0,row:k=>r.manifest.lessons.find(l=>l.key===k),queueCalls:()=>queueCalls};
 f.options={io,now:()=>NOW,readRetirement:async()=>f.retirement,verifyBaseline:async(rr,row)=>{assert.equal(rr,r);requireB08(row);for(const name of CORE_NAMES){const h=sha(await io.readFile(row.newSourceHashes[name].path));assert.ok(h===row.oldSourceHashes[name].sha256||name==='lesson.pdf'&&h===row.newSourceHashes[name].sha256);}return {ready:true};},verifyMaterials:async(rr,row)=>{requireB08(row);validateRemainingRow(rr,row);assert.equal(sha(await io.readFile(row.candidatePdf.path)),row.candidatePdf.sha256);const {b,expected}=validateRemainingBackup(backups,row);await verifyMaterialCopies(row,b,expected,io);await verifyCanonicalExtras(rr,row,expected,io);},verifyAudio:async(rr,row)=>{requireB08(row);return {ready:!f.missingAudio.has(row.key)};},verifyQueueSafety:async()=>{queueCalls++;if(f.busyAt===queueCalls)throw Error('actual queue busy');return validateB08RetiredSnapshot(snapshot(),cimOptions(states));}};return f;
}


const only=f=>f.row('dawub-08');
await test('B08 read-only synthetic transaction has zero RAM writes and no process probe',async()=>{const f=fixture(),before=f.io.snapshot(),v=await commitRemainingLesson(f.r,only(f),f.options);assert.equal(v.status,'ready_source_commit');assert.deepEqual(f.io.snapshot(),before);assert.equal(f.io.log.length,0);assert.equal(f.queueCalls(),0);});
await test('B08 exact synthetic commit changes only its PDF among all56 five-core objects',async()=>{const f=fixture(),row=only(f),p=remainingPaths(f.r,row),before=new Map();for(const l of f.r.manifest.lessons)for(const n of CORE_NAMES)before.set(l.oldSourceHashes[n].path,sha(await f.io.readFile(l.oldSourceHashes[n].path)));const v=await commitRemainingLesson(f.r,row,{...f.options,commit:true});assert.equal(v.committed,true);assert.equal(f.io.log.filter(x=>x[0]==='rename').length,1);for(const [file,h]of before)assert.equal(sha(await f.io.readFile(file)),file===p.source?row.candidatePdf.sha256:h);const rc=JSON.parse(await f.io.readFile(p.receipt));assert.equal(rc.key,'dawub-08');assert.equal(rc.onlyChangedCore,'lesson.pdf');assert.equal(rc.otherFourCoreUnchanged,true);assert.deepEqual(rc.targetPages,undefined);assert.equal(rc.recoveredAfterAtomicRename,false);assert.equal(f.io.nodes.has(p.stage),false);assert.equal(f.io.nodes.has(p.lock),false);});
await test('B08 current exact owned receipt never performs a second rename',async()=>{const f=fixture(),row=only(f);await commitRemainingLesson(f.r,row,{...f.options,commit:true});const before=f.io.snapshot();f.io.log=[];const v=await commitRemainingLesson(f.r,row,{...f.options,commit:true});assert.equal(v.status,'already_committed_verified');assert.equal(f.io.log.filter(x=>x[0]==='rename').length,0);assert.deepEqual(f.io.snapshot(),before);});
await test('B08 incomplete original audio waits without a stage or inference',async()=>{const f=fixture();f.missingAudio.add('dawub-08');const before=f.io.snapshot(),v=await commitRemainingLesson(f.r,only(f),{...f.options,commit:true});assert.equal(v.status,'waiting_complete_original_audio');assert.deepEqual(f.io.snapshot(),before);assert.equal(f.queueCalls(),0);});
await test('pending retirement rejects action without RAM writes',async()=>{const f=fixture();f.retirement.ready=false;await assert.rejects(()=>commitRemainingLesson(f.r,only(f),{...f.options,commit:true}));assert.equal(f.io.log.length,0);});
for(const [name,mutate]of [
 ['target scope',f=>only(f).targetPages=[]],
 ['p22 only cannot exclude p27',f=>only(f).targetPages=[22]],
 ['p27 only cannot exclude p22',f=>only(f).targetPages=[27]],
 ['target order',f=>only(f).targetPages=[27,22]],
 ['extra target',f=>only(f).targetPages=[22,27,30]],
 ['scope missing p33',f=>only(f).scopePages.pop()],
 ['scope extra p34',f=>only(f).scopePages.push(34)],
 ['scope duplicate p32',f=>only(f).scopePages[32]=32],
 ['foreign source',f=>only(f).sourceDirectory=path.resolve('outside')],
 ['candidate path',f=>only(f).candidatePdf.path=path.join(LAYOUT_ROOT,'foreign.pdf')],
 ['backup receipt',f=>only(f).backup.receipt.sha256=hash('wrong')],
 ['non-PDF plan',f=>only(f).newSourceHashes['lesson.pptx'].sha256=hash('other')],
 ['work alias',f=>f.io.node(only(f).newWorkDirectory).real=path.resolve('alias')],
 ['canonical hardlink',f=>f.io.node(remainingPaths(f.r,only(f)).source).nlink=2],
 ['canonical alias',f=>f.io.node(only(f).sourceDirectory).real=path.resolve('alias')],
 ['third canonical PDF',f=>f.io.put(remainingPaths(f.r,only(f)).source,Buffer.from('foreign'))],
 ['candidate byte mutation',f=>f.io.put(only(f).candidatePdf.path,Buffer.from('different'))],
 ['original asset mutation',f=>f.io.put(path.join(only(f).sourceDirectory,'assets/main.svg'),Buffer.from('changed'))],
 ['backup core missing',f=>f.io.nodes.delete(path.join(only(f).backup.backupDirectory,'lesson.pptx'))],
 ['unknown backup file',f=>f.io.put(path.join(only(f).backup.backupDirectory,'extra.txt'),Buffer.from('x'))],
 ['second staging copy changed',f=>f.io.put(path.join(only(f).backup.stagingDirectory,'lesson.pdf'),Buffer.from('x'))],
 ['backup/staging same inode',f=>f.io.node(path.join(only(f).backup.stagingDirectory,'lesson.pdf')).ino=f.io.node(path.join(only(f).backup.backupDirectory,'lesson.pdf')).ino],
 ['backup hardlink',f=>f.io.node(path.join(only(f).backup.backupDirectory,'lesson.md')).nlink=2],
 ['unowned future bytes cannot be adopted',f=>f.io.put(remainingPaths(f.r,only(f)).source,Buffer.from('%PDF-new:dawub-08'))],
 ['unowned stage cannot be adopted',f=>f.io.put(remainingPaths(f.r,only(f)).stage,Buffer.from('%PDF-new:dawub-08'))],
 ['unreceipted MP4 addition',f=>f.io.put(path.join(only(f).sourceDirectory,'教学视频/new.mp4'),Buffer.from('x'))],
 ['unknown source addition',f=>f.io.put(path.join(only(f).sourceDirectory,'mystery.txt'),Buffer.from('x'))]
])await test('B08 RAM source refuses '+name,async()=>{const f=fixture();mutate(f);await assert.rejects(()=>commitRemainingLesson(f.r,only(f),{...f.options,commit:true}));assert.equal(f.io.log.length,0);});
for(const [name,override]of [['nonboolean audio',{verifyAudio:async()=>({ready:'true'})}],['nonexplicit baseline',{verifyBaseline:async()=>({})}],['absent material guard',{verifyMaterials:undefined}]])await test('B08 mandatory guard rejects '+name,async()=>{const f=fixture();await assert.rejects(()=>commitRemainingLesson(f.r,only(f),{...f.options,...override}));assert.equal(f.io.log.length,0);});
await test('B08 rename sharing failure keeps original PDF and owned recovery journal',async()=>{const f=fixture(),row=only(f),p=remainingPaths(f.r,row),before=await f.io.readFile(p.source);f.io.fault=op=>{if(op==='rename')throw err('EPERM');};await assert.rejects(()=>commitRemainingLesson(f.r,row,{...f.options,commit:true}),/EPERM/u);assert.ok((await f.io.readFile(p.source)).equals(before));assert.ok(f.io.nodes.has(p.stage)&&f.io.nodes.has(p.intent)&&f.io.nodes.has(p.staged));assert.equal(f.io.nodes.has(p.receipt),false);});
await test('B08 post-rename receipt failure recovers only exact native inode without second rename',async()=>{const f=fixture(),row=only(f),p=remainingPaths(f.r,row);f.io.fault=(op,file)=>{if(op==='open:wx'&&file===p.receipt)throw err('EIO');};await assert.rejects(()=>commitRemainingLesson(f.r,row,{...f.options,commit:true}),/EIO/u);f.io.fault=null;const moves=f.io.log.filter(x=>x[0]==='rename').length;await commitRemainingLesson(f.r,row,{...f.options,commit:true});assert.equal(f.io.log.filter(x=>x[0]==='rename').length,moves);assert.equal(JSON.parse(await f.io.readFile(p.receipt)).recoveredAfterAtomicRename,true);});
await test('B08 current queue turns busy before rename and original source survives',async()=>{const f=fixture(),row=only(f),p=remainingPaths(f.r,row),before=await f.io.readFile(p.source);f.busyAt=4;await assert.rejects(()=>commitRemainingLesson(f.r,row,{...f.options,commit:true}),/busy/u);assert.ok((await f.io.readFile(p.source)).equals(before));assert.equal(f.io.log.filter(x=>x[0]==='rename').length,0);});
for(const [name,mutate]of [
 ['stage native identity changed',f=>f.io.node(remainingPaths(f.r,only(f)).stage).ino++],
 ['same-byte stage replaced',f=>{const p=remainingPaths(f.r,only(f));f.io.put(p.stage,Buffer.from('%PDF-new:dawub-08'));}],
 ['staged journal forged',f=>{const p=remainingPaths(f.r,only(f)),v=JSON.parse(f.io.node(p.staged).bytes);v.stageIdentity.ino='999';f.io.node(p.staged).bytes=buf(v);}],
 ['retirement raw evidence changed',f=>f.retirement.evidence.terminalStates[0].sha256=hash('changed')]
])await test('B08 RAM owned recovery refuses '+name,async()=>{const f=fixture(),row=only(f);f.io.fault=op=>{if(op==='rename')throw err('EPERM');};await assert.rejects(()=>commitRemainingLesson(f.r,row,{...f.options,commit:true}));f.io.fault=null;mutate(f);await assert.rejects(()=>commitRemainingLesson(f.r,row,{...f.options,commit:true}));});
await test('B08 unknown transaction lock is retained, never stolen',async()=>{const f=fixture(),row=only(f),p=remainingPaths(f.r,row);f.io.put(p.lock,Buffer.from('unknown-owner'));await assert.rejects(()=>commitRemainingLesson(f.r,row,{...f.options,commit:true}));assert.equal((await f.io.readFile(p.lock)).toString(),'unknown-owner');assert.equal(f.io.log.filter(x=>x[0]==='rename').length,0);});
for(const k of ['dawub-06','dawub-04','dawua-20','dawua-14','dawua-13','dawua-18','dawu2-01','dawub-01','dawub-02','dawua-11','dawua-12','dawua-15'])await test('B08 bounded RAM callbacks refuse any other transaction '+k,async()=>{const f=fixture(),before=f.io.snapshot();await assert.rejects(()=>commitRemainingLesson(f.r,f.row(k),{...f.options,commit:true}));assert.deepEqual(f.io.snapshot(),before);});
console.log(JSON.stringify({passed:true,tests:count,actualAdapterMainCalls:0,actualLoaderCalls:0,actualCimCalls:0,hostFileWrites:0,sourceCommits:0,ttsCalls:0,allTransactionsInMemory:true,syntheticGuardNotRealAudioAcceptance:true}));

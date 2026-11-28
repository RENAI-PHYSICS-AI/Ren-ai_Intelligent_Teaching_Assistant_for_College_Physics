// Pure synthetic object and MemoryFS tests only. Never call actual main/factory.
import assert from 'node:assert/strict';import path from 'node:path';
import {PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same} from './full_physics_production_plan.mjs';
import {OLD_ROOT,LAYOUT_ROOT,OLD_PLAN_SHA,REVISION_ID as LAYOUT_ID} from './prepare_physics_layout_revision.mjs';
import {AMENDMENT_ID,AMENDMENT_ROOT,MANIFEST_FILE as A02_MANIFEST_FILE,BASE_PLAN_SHA,BASE_MANIFEST_SHA,BASE_SELECTION_SHA} from './prepare_physics_a02p13_amendment.mjs';
import {PLAN_SHA as A02_PLAN_SHA,MANIFEST_SHA as A02_MANIFEST_SHA,SELECTION_SHA as A02_SELECTION_SHA,HEADER as LEGACY_HEADER} from './update_physics_a02p13_selection_index.mjs';
import {REVISION_ID,MANIFEST_FILE} from './prepare_physics_complete_diagrams_revision_v2.mjs';
import {ROOT,PLAN_SHA,MANIFEST_SHA,SELECTION_SHA,HEADER,GLOBAL_LOCK,COMPLETE_GATE_SHA,parseCompleteIndexArguments,validateCompleteFixedSelection,completeIndexDescriptors,completeCompletedEntry,collectCompleteSelectionRows,assertCompleteNoCompletedRegression,renderCompleteIndexes,makeCompleteTakeover,validateCompleteIndexReceipt,verifyCompleteLastIndexReceiptEvidence,assertCompleteIndexOwnership,validateCompleteIndexOperation,writeCompleteIndexTransaction,acquireCompleteIndexLocks,releaseCompleteIndexLocks,verifyCompleteCommittedIndexGeneration,verifyCompleteNoopIndexGeneration} from './update_physics_complete_diagrams_selection_index_v4.mjs';
let tests=0;async function test(name,fn){await fn();console.log('ok '+(++tests)+' '+name);}
const H='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64),D='d'.repeat(64),jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),cp=o=>structuredClone(o),ref=(p,h=H)=>({path:p,sha256:h}),isA02=l=>l.courseId==='dawua'&&l.lessonNo===2,selected=l=>l.courseId==='dawua'&&[1,2,4].includes(l.lessonNo);
const token='11111111-1111-4111-8111-111111111111',stamp='2026-10-25T00:00:00.000Z';
function baseFixture(){
 const oldLessons=[],newLessons=[],originalSelection=[],manifestRows=[];let n=0;
 for(const c of COURSES)for(let lessonNo=1;lessonNo<=c.lessonCount;lessonNo++){
  const globalOrder=++n,affected=c.id==='dawua'?lessonNo!==7:c.id==='dawub'?lessonNo!==1:false,stem='lesson'+String(lessonNo).padStart(2,'0'),sourceDirectory=path.join(PUBLIC_ROOT,c.relativeDirectory,String(lessonNo).padStart(2,'0')+'_fixture'),scopePages=Array.from({length:c.id==='dawua'&&[1,2,4].includes(lessonNo)?(lessonNo===1?31:34):1},(_,i)=>i+1),core=Object.fromEntries(CORE_NAMES.map(name=>[name,ref(path.join(sourceDirectory,name))]));
  const old={globalOrder,courseId:c.id,course:c.course,lessonNo,title:'fixture '+globalOrder,scopePages,sourceDirectory,workDirectory:path.join(OLD_ROOT,c.id,stem),reviewedNarrationFile:path.join(OLD_ROOT,'reviewed_narration',c.id,stem+'.json'),sourceHashes:cp(core)},fresh={...cp(old),workDirectory:path.join(LAYOUT_ROOT,c.id,stem),reviewedNarrationFile:path.join(LAYOUT_ROOT,'reviewed_narration',c.id,stem+'.json')};if(affected)fresh.sourceHashes['lesson.pdf'].sha256=B;
  oldLessons.push(old);newLessons.push(fresh);manifestRows.push({key:c.id+'-'+String(lessonNo).padStart(2,'0'),selected:affected?'layout':'pi',newSourceHashes:cp(fresh.sourceHashes),oldSourceHashes:cp(old.sourceHashes)});originalSelection.push({globalOrder,key:manifestRows.at(-1).key,courseId:c.id,course:c.course,lessonNo,selected:affected?'layout':'pi',selectedRoot:affected?LAYOUT_ROOT:OLD_ROOT,selectedPlanSha256:affected?BASE_PLAN_SHA:OLD_PLAN_SHA,selectedWorkDirectory:affected?fresh.workDirectory:old.workDirectory,sourceHashes:cp(fresh.sourceHashes),sourceCommitRequired:affected,upstreamHoldResolutionRequired:affected});
 }
 const baseRevision={oldContext:{root:OLD_ROOT,planSha256:OLD_PLAN_SHA,plan:{lessons:oldLessons}},newContext:{root:LAYOUT_ROOT,planSha256:BASE_PLAN_SHA,plan:{publicRoot:PUBLIC_ROOT,courseOrder:COURSES.map(c=>c.id),lessons:newLessons}},manifestSha256:BASE_MANIFEST_SHA,selectionSha256:BASE_SELECTION_SHA,manifest:{revisionId:LAYOUT_ID,lessons:manifestRows},selection:{fallbackAllowed:false,lessons:originalSelection}};
 const amended=newLessons.map(l=>({...cp(l),workDirectory:path.join(AMENDMENT_ROOT,l.courseId,'lesson'+String(l.lessonNo).padStart(2,'0')),reviewedNarrationFile:path.join(AMENDMENT_ROOT,'reviewed_narration',l.courseId,'lesson'+String(l.lessonNo).padStart(2,'0')+'.json')}));amended.find(isA02).sourceHashes['lesson.pdf'].sha256=C;const lesson=amended.find(isA02);
 const selection={kind:'immutable_exact_56_a02_p013_additive_release_selection',amendmentId:AMENDMENT_ID,newProductionPlanSha256:A02_PLAN_SHA,manifest:ref(A02_MANIFEST_FILE,A02_MANIFEST_SHA),baseReleaseSelection:ref(path.join(LAYOUT_ROOT,'release_selection.json'),BASE_SELECTION_SHA),fallbackAllowed:false,lessons:originalSelection.map(o=>isA02(o)?{...cp(o),selected:'amendment',selectedRoot:AMENDMENT_ROOT,selectedPlanSha256:A02_PLAN_SHA,selectedWorkDirectory:lesson.workDirectory,sourceHashes:cp(lesson.sourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:cp(o))};
 return {baseRevision,newContext:{root:AMENDMENT_ROOT,planSha256:A02_PLAN_SHA,plan:{lessons:amended}},manifestSha256:A02_MANIFEST_SHA,selectionSha256:A02_SELECTION_SHA,manifest:{amendmentId:AMENDMENT_ID,deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],futureSourceHashes:cp(lesson.sourceHashes)},selection,lesson};
}

function fixture(){
 const a=baseFixture(),lessons=a.newContext.plan.lessons.map(l=>({...cp(l),workDirectory:path.join(ROOT,l.courseId,'lesson'+String(l.lessonNo).padStart(2,'0')),sourceHashes:cp(l.sourceHashes)}));for(const l of lessons.filter(selected))l.sourceHashes['lesson.pdf'].sha256=D;
 const rows=lessons.filter(selected).map(l=>({key:l.courseId+'-'+String(l.lessonNo).padStart(2,'0'),courseId:l.courseId,lessonNo:l.lessonNo,futureSourceHashes:cp(l.sourceHashes),baseSelected:{workDirectory:path.join(l.lessonNo===2?AMENDMENT_ROOT:LAYOUT_ROOT,'dawua','lesson'+String(l.lessonNo).padStart(2,'0'))},historicalPublicationReceipt:null,publicSnapshots:[]}));
 const selection={...cp(a.selection),kind:'immutable_exact_56_complete_diagrams_three_additive_release_selection',revisionId:REVISION_ID,newRoot:ROOT,newProductionPlanSha256:PLAN_SHA,manifest:ref(MANIFEST_FILE,MANIFEST_SHA),baseReleaseSelection:ref(path.join(AMENDMENT_ROOT,'release_selection.json'),A02_SELECTION_SHA),lessons:a.selection.lessons.map(o=>{const r=rows.find(r=>r.key===o.key),l=lessons[o.globalOrder-1];return r?{...cp(o),selected:'complete-diagrams',selectedRoot:ROOT,selectedPlanSha256:PLAN_SHA,selectedWorkDirectory:l.workDirectory,sourceHashes:cp(r.futureSourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true}:cp(o);})};
 return {newContext:{root:ROOT,planSha256:PLAN_SHA,plan:{lessons}},baseAmendment:{newContext:cp(a.newContext),selection:cp(a.selection)},legacyLayout:a.baseRevision,legacyAmendment:a,manifest:{revisionId:REVISION_ID,rows:cp(rows)},manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,selection,rows};
}
const selectedLesson=(r,s,i)=>s.selected==='complete-diagrams'?r.newContext.plan.lessons[i]:s.selected==='layout'?r.legacyLayout.newContext.plan.lessons[i]:r.legacyLayout.oldContext.plan.lessons[i];
function verified(l){const target=path.join(l.sourceDirectory,'教学视频'),stem='isolated-fixture',files=[stem+'.mp4',stem+'_配音.wav',stem+'_字幕.srt',stem+'_口播稿.md',stem+'_章节时间表.md'].map(n=>({path:path.join(target,n),sha256:H,bytes:20}));return {ready:{fixtureOnly:true},receipt:{status:'published',fullLessonVideoComplete:true,course:l.course,lessonNo:l.lessonNo,lessonTitle:l.title,scopePages:l.scopePages,target,outputStem:stem,files,durationSeconds:20,sourceHashes:Object.fromEntries(CORE_NAMES.map(n=>[n,l.sourceHashes[n].sha256]))},receiptPath:path.join(l.workDirectory,'full_publication_receipt.json'),receiptSha256:H,qualityPath:path.join(l.workDirectory,'publication_quality_gate.json'),qualitySha256:B};}
async function pendingRows(r){return collectCompleteSelectionRows(r,{has:async()=>false,legacyBaseline:async()=>({ready:false}),completeBaseline:async()=>({ready:false})});}
function capture(r){const ds=completeIndexDescriptors(r),prior=ds.map((d,i)=>{const bytes=Buffer.from(LEGACY_HEADER+'current synthetic legacy '+d.id+'\n');return {path:d.path,bytes,identity:{dev:'1',ino:String(i+1),nlink:'1',bytes:bytes.length,sha256:sha(bytes)}};}),files=ds.map((d,i)=>({path:d.path,sha256:sha(prior[i].bytes),bytes:prior[i].bytes.length,snapshot:ref(path.join(AMENDMENT_ROOT,'index_runs',token,d.id+'.md'),sha(prior[i].bytes))})),receipt={schemaVersion:1,token,generationId:sha(jb(ds.map((d,i)=>({id:d.id,path:d.path,sha256:files[i].sha256})))),operation:ref(path.join(AMENDMENT_ROOT,'index_runs',token,'operation.json')),files,completedLessons:[]},receiptBytes=jb(receipt);return {receipt,receiptBytes,receiptSha256:sha(receiptBytes),prior,staged:ref(path.join(AMENDMENT_ROOT,'index_runs',token,'staged.json'))};}
function takeover(r){const c=capture(r),manifest=makeCompleteTakeover(r,c,H);return {manifest,sha256:sha(jb(manifest)),raw:jb(manifest),capture:c,initialized:true};}
await test('production binding is exact separately frozen gate pin',()=>assert.equal(COMPLETE_GATE_SHA,'f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f'));
await test('fixed56 preserves literal53, counts3/35/18, and each3 only once',()=>{const r=validateCompleteFixedSelection(fixture());assert.equal(r.selection.lessons.filter(s=>s.selected==='complete-diagrams').length,3);assert.equal(r.selection.lessons.filter(s=>s.selected==='layout').length,35);assert.equal(r.selection.lessons.filter(s=>s.selected==='pi').length,18);});
for(const args of [[],['--dry-run'],['--write'],['--init-takeover']])await test('exact CLI '+args,()=>assert(parseCompleteIndexArguments(args)));
for(const args of [['--root='+ROOT],['--write','--write'],['--resume'],['--publish'],['--init-takeover','--write']])await test('reject expanded CLI '+args,()=>assert.throws(()=>parseCompleteIndexArguments(args)));
for(const [label,mutate]of [['root',r=>r.newContext.root+='x'],['plan',r=>r.newContext.planSha256=H],['manifest',r=>r.manifestSha256=H],['selection',r=>r.selectionSha256=H],['53 extra field',r=>r.selection.lessons[0].extra=true],['53 different root',r=>r.selection.lessons[0].selectedRoot=ROOT],['fallback',r=>r.selection.fallbackAllowed=true],['three fallback',r=>r.selection.lessons[16].selected='layout'],['new wrong work',r=>r.newContext.plan.lessons[16].workDirectory+='x'],['missing page',r=>r.newContext.plan.lessons[16].scopePages.pop()],['missing row',r=>r.rows.pop()],['order',r=>r.selection.lessons.reverse()]])await test('reject selection '+label,()=>{const r=fixture();mutate(r);assert.throws(()=>validateCompleteFixedSelection(r));});
await test('pending56 calls only exact35legacy+3new baseline and no published verifier',async()=>{const r=fixture();let old=0,fresh=0;const rows=await collectCompleteSelectionRows(r,{has:async()=>false,verifyPi:async()=>{throw Error('not called');},verifyLayout:async()=>{throw Error('not called');},verifyComplete:async()=>{throw Error('not called');},legacyBaseline:async()=>{old++;return {ready:false};},completeBaseline:async()=>{fresh++;return {ready:false};}});assert.equal(rows.length,56);assert.equal(old,35);assert.equal(fresh,3);assert(rows.every(x=>x.status==='制作中'));});
await test('three routes exact selected current roots, no all56 legacycollector',async()=>{const r=fixture(),wanted=new Set([r.legacyLayout.oldContext.plan.lessons[0].workDirectory,r.legacyLayout.newContext.plan.lessons[18].workDirectory,r.newContext.plan.lessons[16].workDirectory]),seen=[];const rows=await collectCompleteSelectionRows(r,{has:async p=>wanted.has(path.dirname(p)),verifyPi:async(c,l)=>{assert.equal(c.root,OLD_ROOT);seen.push('pi');return verified(l);},verifyLayout:async(c,l)=>{assert.equal(c,r.legacyLayout);assert(!selected(l));seen.push('layout');return verified(l);},verifyComplete:async(c,row)=>{assert.equal(c,r);assert.equal(row.key,'dawua-01');seen.push('complete');return verified(r.newContext.plan.lessons[16]);},legacyBaseline:async()=>({ready:false}),completeBaseline:async()=>({ready:false})});assert.deepEqual(seen,['pi','complete','layout']);assert.equal(rows.filter(x=>x.status==='已完成').length,3);});
for(const branch of ['pi','layout','complete-diagrams'])await test('invalid actual '+branch+' never becomes pending',async()=>{const r=fixture(),s=r.selection.lessons.find(s=>s.selected===branch),err=async()=>{throw Error('unknown invalid hold');};await assert.rejects(collectCompleteSelectionRows(r,{has:async p=>path.dirname(p)===s.selectedWorkDirectory,verifyPi:err,verifyLayout:err,verifyComplete:err,legacyBaseline:async()=>({ready:false}),completeBaseline:async()=>({ready:false})}),/invalid actual.*unknown invalid/);});
for(const name of ['full_publication_receipt.json','publication_quality_gate.json'])await test('one actual evidence file cannot be pending '+name,async()=>{const r=fixture();await assert.rejects(collectCompleteSelectionRows(r,{has:async p=>path.dirname(p)===r.newContext.plan.lessons[16].workDirectory&&path.basename(p)===name,legacyBaseline:async()=>({ready:false}),completeBaseline:async()=>({ready:false})}),/partial actual/);});
await test('no hardcoded complete counts or old18 fallback in output',async()=>{const r=fixture(),rows=await pendingRows(r),out=renderCompleteIndexes(r,rows);assert.equal(out.length,4);assert(out.every(o=>o.bytes.toString().startsWith(HEADER)));assert.match(out[3].bytes.toString(),/已完成0\/56/);assert.match(out[3].bytes.toString(),/35课原版式.*18课原pi.*3课完整原图/);assert(!HEADER.startsWith(LEGACY_HEADER));});
await test('previous other53 completed is immutable',async()=>{const r=fixture(),s=r.selection.lessons[0],l=selectedLesson(r,s,0),row=completeCompletedEntry(l,s,verified(l)),p={key:row.key,selected:row.selected,receipt:row.receipt,quality:row.quality};assert(assertCompleteNoCompletedRegression([row],[p]));assert.throws(()=>assertCompleteNoCompletedRegression([{...row,status:'制作中'}],[p]));assert.throws(()=>assertCompleteNoCompletedRegression([{...row,quality:ref(row.quality.path,C)}],[p]));});
await test('only explicit exact A01/A04 historical supersession is excluded',async()=>{const r=fixture(),rows=await pendingRows(r),p={key:'dawua-01',selected:'layout',receipt:ref(path.join(LAYOUT_ROOT,'dawua','lesson01','full_publication_receipt.json')),quality:ref(path.join(LAYOUT_ROOT,'dawua','lesson01','publication_quality_gate.json'))};assert(assertCompleteNoCompletedRegression(rows,[p],[{previous:cp(p),historicalOnly:true,notCountedAsNewComplete:true,historicalReceipt:cp(p.receipt),historicalFive:Array(5).fill({})}]));assert.throws(()=>assertCompleteNoCompletedRegression(rows,[p],[]));const bad={...p,key:'dawua-03'};assert.throws(()=>assertCompleteNoCompletedRegression(rows,[bad],[{previous:cp(bad)}]));assert.throws(()=>assertCompleteNoCompletedRegression(rows,[p],[{previous:{...p,quality:ref(p.quality.path,B)}}]));});
for(const [label,mutate]of [['bytes',c=>c.prior[0].bytes=Buffer.from(LEGACY_HEADER+'manual')],['inode',c=>c.prior[0].identity.nlink='2'],['no stage',c=>delete c.staged],['noncanonical',c=>c.receiptBytes=Buffer.from(JSON.stringify(c.receipt))],['foreign output',c=>c.prior[0].path+='x']])await test('takeover rejects '+label,()=>{const r=fixture(),c=capture(r);mutate(c);assert.throws(()=>makeCompleteTakeover(r,c,H));});
class MemoryFS{
 constructor(){this.files=new Map();this.dirs=new Set();this.next=1;this.writes=0;this.publicRenames=0;this.failPublicRename=0;this.failHistory=false;this.failArchive=false;this.poisonFourthStage=false;}
 dir(d){let p=d;while(!this.dirs.has(p)){this.dirs.add(p);const up=path.dirname(p);if(up===p)break;p=up;}}
 file(f,b){this.dir(path.dirname(f));this.files.set(f,{bytes:Buffer.from(b),dev:1,ino:this.next++,nlink:1});}
 async lstat(f){if(this.dirs.has(f))return {isDirectory:()=>true,isFile:()=>false,isSymbolicLink:()=>false};const s=this.files.get(f);if(!s)throw Object.assign(Error('absent '+f),{code:'ENOENT'});return {...s,size:s.bytes.length,isDirectory:()=>false,isFile:()=>true,isSymbolicLink:()=>false};}
 async realpath(f){await this.lstat(f);return f;}
 async readFile(f){await this.lstat(f);return Buffer.from(this.files.get(f).bytes);}
 async mkdir(d){assert(this.dirs.has(path.dirname(d)));this.dirs.add(d);this.writes++;}
 async open(f,mode){assert.equal(mode,'wx');if(this.files.has(f))throw Object.assign(Error('exists'),{code:'EEXIST'});if(this.failHistory&&f.endsWith(path.sep+'receipt.json'))throw Error('history interruption');this.file(f,Buffer.alloc(0));this.writes++;return {stat:async()=>this.lstat(f),writeFile:async b=>{this.files.get(f).bytes=Buffer.from(b);this.writes++;},sync:async()=>{},close:async()=>{if(this.poisonFourthStage&&f.endsWith('staged.json')){const stages=[...this.files.keys()].filter(p=>p.includes('.complete-diagrams-writing-'));this.files.get(stages[3]).nlink=2;}}};}
 async rename(from,to){if(to.endsWith('.md')&&inRoot(PUBLIC_ROOT,to)){if(this.failPublicRename===this.publicRenames+1)throw Error('Windows sharing error');this.publicRenames++;}if(this.failArchive&&to.endsWith('completed_pending.json'))throw Error('archive interruption');assert(this.files.has(from));this.files.set(to,this.files.get(from));this.files.delete(from);this.writes++;}
 async unlink(f){assert(this.files.has(f));this.files.delete(f);this.writes++;}
}
function inRoot(root,f){const p=path.relative(root,f);return !!p&&!path.isAbsolute(p)&&p!=='..'&&!p.startsWith('..'+path.sep);}
async function protocol(){const revision=fixture(),rows=await pendingRows(revision),outputs=renderCompleteIndexes(revision,rows),t=takeover(revision),io=new MemoryFS();io.dir(ROOT);for(const p of t.capture.prior)io.file(p.path,p.bytes);let calls=0;return {revision,takeover:t,rows,outputs,last:null,io,token,now:()=>stamp,verifyInputs:async()=>{calls++;},regular:async(f,root)=>{assert(inRoot(root,f));const s=await io.lstat(f);assert(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1);},ensureDirectory:async d=>io.dir(d),calls:()=>calls};}
const operationOf=f=>JSON.parse(f.io.files.get(path.join(ROOT,'index_runs',token,'operation.json')).bytes);
function latestOf(f){const raw=f.io.files.get(path.join(ROOT,'index_receipt.json'))?.bytes;if(!raw)return null;const value=JSON.parse(raw),ledger=JSON.parse(f.io.files.get(value.stagedLedger.path).bytes);return {value,raw,sha256:sha(raw),evidence:{stageLedger:ledger}};}
await test('all4 staged sync ledger before any public rename',async()=>{const f=await protocol();let first=true;const rename=f.io.rename.bind(f.io);f.io.rename=async(a,b)=>{if(b.endsWith('.md')&&inRoot(PUBLIC_ROOT,b)&&first){first=false;assert(f.io.files.has(path.join(ROOT,'index_runs',token,'staged.json')));assert.equal([...f.io.files.keys()].filter(p=>p.includes('.complete-diagrams-writing-')).length,4);}return rename(a,b);};const r=await writeCompleteIndexTransaction(f);assert.equal(f.io.publicRenames,4);assert.equal(r.notACrossFileAtomicTransaction,true);validateCompleteIndexReceipt(r.receipt,f.revision,f.takeover);assert(f.calls()>=4);});
await test('poisoned fourth stage prevents all public renames',async()=>{const f=await protocol();f.io.poisonFourthStage=true;await assert.rejects(writeCompleteIndexTransaction(f));assert.equal(f.io.publicRenames,0);});
await test('partial rename resumes same owned inode and old4 identity',async()=>{const f=await protocol();f.io.failPublicRename=2;await assert.rejects(writeCompleteIndexTransaction(f),/sharing/);assert.equal(f.io.publicRenames,1);f.io.failPublicRename=0;await writeCompleteIndexTransaction({...f,operation:operationOf(f)});assert.equal(f.io.publicRenames,4);});
await test('same old bytes new inode rejected before any initial private writes',async()=>{const f=await protocol();f.io.file(f.outputs[0].path,f.takeover.capture.prior[0].bytes);await assert.rejects(writeCompleteIndexTransaction(f),/ownership|pending outputs/);assert.equal(f.io.writes,0);});
await test('same new bytes unowned replacement inode cannot resume',async()=>{const f=await protocol();f.io.failPublicRename=2;await assert.rejects(writeCompleteIndexTransaction(f));f.io.file(f.outputs[0].path,f.outputs[0].bytes);f.io.failPublicRename=0;await assert.rejects(writeCompleteIndexTransaction({...f,operation:operationOf(f)}));assert.equal(f.io.publicRenames,1);});
await test('same old bytes substituted during pause cannot resume',async()=>{const f=await protocol();f.io.failPublicRename=2;await assert.rejects(writeCompleteIndexTransaction(f));f.io.file(f.outputs[2].path,f.takeover.capture.prior[2].bytes);f.io.failPublicRename=0;await assert.rejects(writeCompleteIndexTransaction({...f,operation:operationOf(f)}));assert.equal(f.io.publicRenames,1);});
await test('failed latest receipt/history and pending archive retain owned resumability',async()=>{const f=await protocol();f.io.failArchive=true;await assert.rejects(writeCompleteIndexTransaction(f),/archive/);const last=latestOf(f),old=Buffer.from(last.raw);f.io.failArchive=false;await writeCompleteIndexTransaction({...f,operation:operationOf(f),last});assert.equal(f.io.publicRenames,4);assert((await f.io.readFile(path.join(ROOT,'index_receipt.json'))).equals(old));});
await test('unknown edited marker cannot become pending recovery',async()=>{const f=await protocol();f.io.file(f.outputs[0].path,Buffer.from(HEADER+'manual'));await assert.rejects(writeCompleteIndexTransaction(f));assert.equal(f.io.writes,0);});
await test('late input failure before first rename leaves old4 intact',async()=>{const f=await protocol();let calls=0;await assert.rejects(writeCompleteIndexTransaction({...f,verifyInputs:async()=>{if(++calls===3)throw Error('late invalid publication');}}));assert.equal(f.io.publicRenames,0);});
async function history(){const f=await protocol();await writeCompleteIndexTransaction(f);const last=latestOf(f);return {...f,last,readGuard:async(root,p,h)=>{assert.equal(root,ROOT);assert(inRoot(root,p));const b=await f.io.readFile(p);if(h!==undefined)assert.equal(sha(b),h);return b;}};}
async function verifyHistory(f){return verifyCompleteLastIndexReceiptEvidence(f.last.value,f.last.raw,{revision:f.revision,takeover:f.takeover,readGuard:f.readGuard});}
await test('history reopens latest/immutable history/op/staged/four snapshots, independent of current rows',async()=>{const f=await history();await verifyHistory(f);f.rows[0].title='new legitimate future rows';f.outputs[0].bytes=Buffer.from('future generation');await verifyHistory(f);});
for(const name of ['staged.json','operation.json','dawu2.md','receipt.json'])await test('missing historical '+name+' refuses',async()=>{const f=await history();f.io.files.delete(path.join(ROOT,'index_runs',token,name));await assert.rejects(verifyHistory(f));});
await test('welltyped staged inode mutation with old ledger SHA refuses',async()=>{const f=await history(),p=f.last.value.stagedLedger.path,l=JSON.parse(f.io.files.get(p).bytes);l.files[0].ino='999';f.io.file(p,jb(l));await assert.rejects(verifyHistory(f));});
await test('operation old inode rebind cannot survive receipt opSHA',async()=>{const f=await history(),p=f.last.value.operation.path,o=JSON.parse(f.io.files.get(p).bytes);o.outputs[0].previousIdentity.ino='999';f.io.file(p,jb(o));await assert.rejects(verifyHistory(f));});
await test('global then new/A02/layout/pi index lock order, reverse owner release',async()=>{const io=new MemoryFS();for(const root of [ROOT,AMENDMENT_ROOT,LAYOUT_ROOT,OLD_ROOT])io.dir(root);const seen=[],readGuard=async(root,p,h)=>{assert(inRoot(root,p));const b=await io.readFile(p);assert.equal(sha(b),h);return b;};const locks=await acquireCompleteIndexLocks({io,inspectRoot:async root=>seen.push(root),readGuard});assert.deepEqual(seen,[ROOT,ROOT,AMENDMENT_ROOT,LAYOUT_ROOT,OLD_ROOT]);assert.equal(locks[0].file,GLOBAL_LOCK);assert.equal(locks.length,5);await releaseCompleteIndexLocks(locks,{io,readGuard});assert.equal(io.files.size,0);});
for(const [root,name]of [[ROOT,path.basename(GLOBAL_LOCK)],[ROOT,'complete_diagrams_index_write.lock.json'],[AMENDMENT_ROOT,'a02p13_index_write.lock.json'],[LAYOUT_ROOT,'layout_index_write.lock.json'],[OLD_ROOT,'index_write.lock.json']])await test('busy lock never stolen '+name,async()=>{const io=new MemoryFS();for(const r of [ROOT,AMENDMENT_ROOT,LAYOUT_ROOT,OLD_ROOT])io.dir(r);const p=path.join(root,name);io.file(p,Buffer.from('foreign'));await assert.rejects(acquireCompleteIndexLocks({io,inspectRoot:async()=>{},readGuard:async(root,p,h)=>{const b=await io.readFile(p);assert.equal(sha(b),h);return b;}}));assert.equal(io.files.size,1);assert.equal(String(await io.readFile(p)),'foreign');});
await test('same lock bytes substituted inode retained not unlinked',async()=>{const io=new MemoryFS();for(const r of [ROOT,AMENDMENT_ROOT,LAYOUT_ROOT,OLD_ROOT])io.dir(r);const readGuard=async(root,p,h)=>{const b=await io.readFile(p);assert.equal(sha(b),h);return b;},locks=await acquireCompleteIndexLocks({io,inspectRoot:async()=>{},readGuard}),last=locks.at(-1);io.file(last.file,await io.readFile(last.file));await assert.rejects(releaseCompleteIndexLocks(locks,{io,readGuard}),/inode/);assert(io.files.has(last.file));});

function rebindReceipt(f,r){const raw=jb(r);f.io.file(path.join(ROOT,'index_receipt.json'),raw);f.io.file(path.join(ROOT,'index_runs',r.token,'receipt.json'),raw);f.last={value:r,raw,sha256:sha(raw)};}
function rebindOperation(f,mutate){const r=cp(f.last.value),o=JSON.parse(f.io.files.get(r.operation.path).bytes);mutate(o);const raw=jb(o);f.io.file(r.operation.path,raw);r.operation.sha256=sha(raw);rebindReceipt(f,r);}
function rebindStage(f,mutate){const r=cp(f.last.value),p=r.stagedLedger.path,l=JSON.parse(f.io.files.get(p).bytes);mutate(l);const raw=jb(l);f.io.file(p,raw);r.stagedLedger.sha256=sha(raw);rebindReceipt(f,r);}
for(const [label,edit]of Object.entries({kind:o=>o.kind='other',revision:o=>o.revisionId='other',plan:o=>o.newPlanSha256=H,manifest:o=>o.manifestSha256=H,selection:o=>o.selectionSha256=H,takeover:o=>o.takeoverManifestSha256=H,token:o=>o.token='22222222-2222-4222-8222-222222222222',time:o=>o.createdAt='2026-10-25T00:00:10Z',generation:o=>o.generationId=H,path:o=>o.outputs[0].path+='x',bytes:o=>o.outputs[0].bytes++,snapshot:o=>o.outputs[0].snapshotPath=path.join(AMENDMENT_ROOT,'foreign.md'),stage:o=>o.outputs[0].stagePath+='x',previous:o=>o.outputs[0].previousSha256=H,oldinode:o=>o.outputs[0].previousIdentity.ino='999',missingOldInode:o=>delete o.outputs[0].previousIdentity,order:o=>o.outputs.reverse(),extra:o=>o.unbound=true}))await test('historical independently rebound operation rejects '+label,async()=>{const f=await history();rebindOperation(f,edit);await assert.rejects(verifyHistory(f));});
for(const [label,edit]of Object.entries({schema:l=>l.schemaVersion=2,kind:l=>l.kind='other',op:l=>l.operationSha256=H,missing:l=>l.files.pop(),order:l=>l.files.reverse(),sha:l=>l.files[0].sha256=H,bytes:l=>l.files[0].bytes++,link:l=>l.files[0].nlink='2',devtype:l=>l.files[0].dev=1,inotype:l=>l.files[0].ino={},emptydev:l=>l.files[0].dev='',badino:l=>l.files[0].ino='notinode',extra:l=>l.files[0].unbound=true}))await test('historical rebound complete-stage ledger rejects '+label,async()=>{const f=await history();rebindStage(f,edit);await assert.rejects(verifyHistory(f));});
for(const [label,edit]of Object.entries({missingLedger:r=>delete r.stagedLedger,foreignLedger:r=>r.stagedLedger.path=path.join(AMENDMENT_ROOT,'foreign.json'),wrongLedger:r=>r.stagedLedger.sha256=H,extra:r=>r.unbound=true,unselectedComplete:r=>r.completedLessons=[{key:'dawua-01',selected:'layout',receipt:ref(path.join(LAYOUT_ROOT,'dawua','lesson01','full_publication_receipt.json')),quality:ref(path.join(LAYOUT_ROOT,'dawua','lesson01','publication_quality_gate.json'))}]}))await test('historical receipt rejects '+label,async()=>{const f=await history(),r=cp(f.last.value);edit(r);rebindReceipt(f,r);await assert.rejects(verifyHistory(f));});
await test('same own marker with manual bytes is not overwrite authority',async()=>{const f=await history(),d=f.outputs[0];assert.throws(()=>assertCompleteIndexOwnership(Buffer.from(HEADER+'edited'),d,{takeover:f.takeover,last:f.last.value}));});
await test('foreign preexisting stage even desired bytes refuses before any write',async()=>{const f=await protocol();f.io.file(f.outputs[0].path+'.complete-diagrams-writing-'+token,f.outputs[0].bytes);await assert.rejects(writeCompleteIndexTransaction(f),/unowned stage/);assert.equal(f.io.writes,0);assert.equal(f.io.publicRenames,0);});
await test('two completed lessons can be superseded but count derives current statuses',async()=>{const r=fixture(),rows=await pendingRows(r),prior=['dawua-01','dawua-04'].map(key=>({key,selected:'layout',receipt:ref(path.join(LAYOUT_ROOT,'dawua','lesson'+key.slice(-2),'full_publication_receipt.json')),quality:ref(path.join(LAYOUT_ROOT,'dawua','lesson'+key.slice(-2),'publication_quality_gate.json'))})),proofs=prior.map(previous=>({previous,historicalOnly:true,notCountedAsNewComplete:true,historicalReceipt:cp(previous.receipt),historicalFive:Array(5).fill({})}));assert(assertCompleteNoCompletedRegression(rows,prior,proofs));assert.equal(renderCompleteIndexes(r,rows).at(-1).completed,0);});

console.log(JSON.stringify({cases:tests,pureSyntheticAndMemoryFsOnly:true,actualFactories:0,productionWrites:0,newApprovals:0}));


// V4 changes only the frozen gate binding to V3; all V1 protocol fixtures above
// continue unchanged. These checks only read code bytes / use pure objects.
const codeFs=await import('node:fs');
const currentCode=codeFs.readFileSync(path.resolve('tools/update_physics_complete_diagrams_selection_index_v4.mjs'),'utf8');
const originalCode=codeFs.readFileSync(path.resolve('tools/update_physics_complete_diagrams_selection_index.mjs'),'utf8');
const originalTests=codeFs.readFileSync(path.resolve('tools/test_update_physics_complete_diagrams_selection_index.mjs'));
const oldIndex=await import('./update_physics_complete_diagrams_selection_index.mjs');
const {COMPLETE_GATE_FILE}=await import('./update_physics_complete_diagrams_selection_index_v4.mjs');
await test('V4 retains V3 terminal delta and changes only the reviewed gate binding',()=>{
 const previous=codeFs.readFileSync(path.resolve('tools/update_physics_complete_diagrams_selection_index_v2.mjs'),'utf8');
 assert.equal(sha(Buffer.from(previous)),'c9c8c012061795d211ce6edbf785acd6bd9fe98e672d23682ba069587bb78458');
 const start=currentCode.indexOf('// V3 terminal checkpoints read the saved generation, never rebind expected'),finish=currentCode.indexOf('export async function writeCompleteIndexTransaction(',start);
 assert(start>=0&&finish>start);
 let normalized=(currentCode.slice(0,start)+currentCode.slice(finish)).replaceAll('full_physics_complete_diagrams_publication_gate_v3.mjs','full_physics_complete_diagrams_publication_gate_v2.mjs').replace('f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f','0c9dbda60283982159c51963b5da8077fdcdac24f7baf149a965822c5732405e');
 normalized=normalized.replace('await verifyInputs();await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,io,regular});await regular(ledgerFile,ROOT);','await verifyInputs();await regular(ledgerFile,ROOT);');
 normalized=normalized.replace('await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,receipt,receiptRaw:raw,io,regular});\n const latest=', 'const latest=');
 normalized=normalized.replace("await io.rename(pendingFile,archive);await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,receipt,receiptRaw:raw,requireLatest:true,pendingState:'archived',io,regular});return", 'await io.rename(pendingFile,archive);return');
 normalized=normalized.replace('result=await verifyCompleteNoopIndexGeneration({revision:r,takeover,last,outputs,regular:(f,root)=>readExactFile(root,f),verifyInputs:()=>reverify(r,rows,takeover)});','await reverify(r,rows,takeover);result={publicWrites:0,alreadyCurrent:true};');
 assert.equal(normalized,previous);
});
await test('V1 test raw bytes remain the reviewed c101 pin',()=>assert.equal(sha(originalTests),'c101ce94416caff4122295498b2c3ba851a8b2573eac3a85c54ae6654c0de9df'));
await test('V4 exact file pin and default dynamic verifier use only gate V3',()=>{
 assert.equal(COMPLETE_GATE_FILE,path.resolve('tools/full_physics_complete_diagrams_publication_gate_v3.mjs'));
 assert.equal(COMPLETE_GATE_SHA,'f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f');
 assert.equal(currentCode.includes("import('./full_physics_complete_diagrams_publication_gate.mjs')"),false);
 assert.equal(currentCode.match(/import\('\.\/full_physics_complete_diagrams_publication_gate_v3\.mjs'\)/gu)?.length,1);
});
await test('V4 self identity is its exact new basename in takeover',()=>{
 const r=fixture(),c=capture(r),fresh=makeCompleteTakeover(r,c,H),prior=oldIndex.makeCompleteTakeover(r,c,H);
 assert.equal(fresh.newWriter.path,path.resolve('tools/update_physics_complete_diagrams_selection_index_v4.mjs'));
 assert.equal(prior.newWriter.path,path.resolve('tools/update_physics_complete_diagrams_selection_index.mjs'));
 assert(same({...fresh,newWriter:prior.newWriter},prior));
});
await test('all four legacy synthetic output bytes and pending rows remain identical',async()=>{
 const r=fixture(),rows=await pendingRows(r),priorRows=await oldIndex.collectCompleteSelectionRows(r,{has:async()=>false,legacyBaseline:async()=>({ready:false}),completeBaseline:async()=>({ready:false})});
 assert(same(rows,priorRows));const newer=renderCompleteIndexes(r,rows),prior=oldIndex.renderCompleteIndexes(r,priorRows);
 assert.equal(newer.length,4);for(let i=0;i<4;i++){assert.equal(newer[i].path,prior[i].path);assert(newer[i].bytes.equals(prior[i].bytes));}
});
await test('selection and all 53 nonselected objects remain bytewise-equivalent JSON in V2',()=>{
 const r=fixture(),before=JSON.stringify(r.selection.lessons.filter(s=>s.selected!=='complete-diagrams'));
 validateCompleteFixedSelection(r);oldIndex.validateCompleteFixedSelection(r);
 assert.equal(JSON.stringify(r.selection.lessons.filter(s=>s.selected!=='complete-diagrams')),before);
 assert.equal(r.selection.lessons.filter(s=>s.selected!=='complete-diagrams').length,53);
});
const pinsBegin=currentCode.indexOf('async function pins(){'),pinsEnd=currentCode.indexOf('async function loadIndexRevision()',pinsBegin);
assert(pinsBegin>=0&&pinsEnd>pinsBegin);
const pinsCode=currentCode.slice(pinsBegin,pinsEnd),AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
async function purePins(actualGateSha,{declared=COMPLETE_GATE_SHA,file=COMPLETE_GATE_FILE}={}){
 const run=new AsyncFunction('hashFile','SELF','check','hash','COMPLETE_GATE_SHA','LEGACY_WRITER','LEGACY_WRITER_SHA','COMPLETE_GATE_FILE','readExactFile','path','sha','let firstSelf=null;\n'+pinsCode+'\nreturn pins();');
 return run(async p=>{assert.equal(p,path.resolve('tools/update_physics_complete_diagrams_selection_index_v4.mjs'));return H;},path.resolve('tools/update_physics_complete_diagrams_selection_index_v4.mjs'),(v,m)=>{if(!v)throw Error(m);},s=>typeof s==='string'&&/^[0-9a-f]{64}$/u.test(s),declared,path.resolve('tools/update_physics_a02p13_selection_index.mjs'),'6ab0326939eb44a951dfa717cadd2295c1f9a5b2c18e3cbd0a7797b0127863c5',file,async(root,p,h)=>{assert.equal(root,path.resolve('tools'));if(p===file){assert.equal(p,COMPLETE_GATE_FILE);assert.equal(actualGateSha,h,'actual fixed gate bytes drift');}return Buffer.from(h);},path,b=>b.toString());
}
await test('pure copied dependency gate accepts only the exact V3 content pin',async()=>purePins(COMPLETE_GATE_SHA));
await test('pure copied dependency gate refuses retired V1 content',async()=>assert.rejects(purePins('55d845103cfe3a1e6b68eccec78bf984193121af8a493f88d194d84e0a2cd7a8')));
await test('pure copied dependency gate refuses arbitrary changed V3 bytes',async()=>assert.rejects(purePins(H)));
await test('pure copied dependency gate refuses foreign same-basename binding',async()=>assert.rejects(purePins(COMPLETE_GATE_SHA,{file:path.resolve('tmp/full_physics_complete_diagrams_publication_gate_v3.mjs')})));
console.log(JSON.stringify({inheritedV2Cases:tests,originalCasesRetained:100,additionalPureBindingCases:10,actualFactories:0,productionWrites:0}));


// New V3 terminal checkpoints. All injections below affect MemoryFS only.
const transactionHistory=f=>path.join(ROOT,'index_runs',token,'receipt.json');
const transactionLatest=()=>path.join(ROOT,'index_receipt.json');
function interceptFourthRename(f,edit){const rename=f.io.rename.bind(f.io);f.io.rename=async(a,b)=>{await rename(a,b);if(f.io.publicRenames===4&&b===f.outputs[3].path)edit();};}
for(const index of [0,1,2,3])await test('terminal rejects late changed public target '+index+' before any new receipt',async()=>{
 const f=await protocol();interceptFourthRename(f,()=>f.io.file(f.outputs[index].path,Buffer.from(HEADER+'external changed target '+index)));
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal|not exact staged renamed inode/);assert.equal(f.io.publicRenames,4);assert(!f.io.files.has(transactionHistory(f)));assert(!f.io.files.has(transactionLatest()));assert(f.io.files.has(path.join(ROOT,'index_pending.json')));
 assert.equal(String(await f.io.readFile(f.outputs[index].path)),HEADER+'external changed target '+index);
});
for(const index of [0,1,2,3])await test('terminal refuses same bytes substituted staged inode '+index,async()=>{
 const f=await protocol();interceptFourthRename(f,()=>f.io.file(f.outputs[index].path,f.outputs[index].bytes));
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal|not exact staged renamed inode/);assert.equal(f.io.publicRenames,4);assert(!f.io.files.has(transactionHistory(f)));assert(!f.io.files.has(transactionLatest()));
});
await test('terminal reopens original operation before saving receipt',async()=>{
 const f=await protocol();interceptFourthRename(f,()=>f.io.file(path.join(ROOT,'index_runs',token,'operation.json'),Buffer.from('{"changed":true}\n')));
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert(!f.io.files.has(transactionHistory(f)));assert(!f.io.files.has(transactionLatest()));
});
for(const id of ['dawu2','dawua','dawub','total'])await test('terminal reopens every original private snapshot '+id,async()=>{
 const f=await protocol();interceptFourthRename(f,()=>f.io.file(path.join(ROOT,'index_runs',token,id+'.md'),Buffer.from(HEADER+'changed snapshot')));
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert(!f.io.files.has(transactionHistory(f)));assert(!f.io.files.has(transactionLatest()));
});
await test('stage drift during history creation cannot promote latest receipt',async()=>{
 const f=await protocol(),open=f.io.open.bind(f.io);f.io.open=async(p,m)=>{const h=await open(p,m);if(p===transactionHistory(f))f.io.file(path.join(ROOT,'index_runs',token,'staged.json'),Buffer.from('{"changed":true}\n'));return h;};
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert(f.io.files.has(transactionHistory(f)));assert(!f.io.files.has(transactionLatest()));assert(f.io.files.has(path.join(ROOT,'index_pending.json')));
});
await test('history drift after latest promotion fails final strict history check',async()=>{
 const f=await protocol(),rename=f.io.rename.bind(f.io);f.io.rename=async(a,b)=>{await rename(a,b);if(b===transactionLatest())f.io.file(transactionHistory(f),Buffer.from('{"changed":true}\n'));};
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert(f.io.files.has(transactionLatest()));assert(f.io.files.has(path.join(ROOT,'index_runs',token,'completed_pending.json')));assert.equal(String(await f.io.readFile(transactionHistory(f))),'{"changed":true}\n');
});
await test('late public edit during history creation prevents latest promotion',async()=>{
 const f=await protocol(),open=f.io.open.bind(f.io);f.io.open=async(p,m)=>{const h=await open(p,m);if(p===transactionHistory(f))f.io.file(f.outputs[0].path,Buffer.from(HEADER+'late public after history open'));return h;};
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert(f.io.files.has(transactionHistory(f)));assert(!f.io.files.has(transactionLatest()));
});
await test('late public edit after latest promotion does not return verified4',async()=>{
 const f=await protocol(),rename=f.io.rename.bind(f.io);f.io.rename=async(a,b)=>{await rename(a,b);if(b===transactionLatest())f.io.file(f.outputs[0].path,Buffer.from(HEADER+'late public after latest'));};
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert(f.io.files.has(transactionLatest()));assert.equal(String(await f.io.readFile(f.outputs[0].path)),HEADER+'late public after latest');
});
await test('archived pending pointer cannot be changed before verified return',async()=>{
 const f=await protocol(),rename=f.io.rename.bind(f.io),archive=path.join(ROOT,'index_runs',token,'completed_pending.json');f.io.rename=async(a,b)=>{await rename(a,b);if(b===archive)f.io.file(archive,Buffer.from('{"changed":true}\n'));};
 await assert.rejects(writeCompleteIndexTransaction(f),/terminal/);assert.equal(String(await f.io.readFile(archive)),'{"changed":true}\n');assert(f.io.files.has(transactionLatest()));
});
function noOpArgs(f,verifyInputs=async()=>{}){return {revision:f.revision,takeover:f.takeover,last:f.last,outputs:f.outputs,io:f.io,regular:f.regular,verifyInputs};}
await test('alreadyCurrent pure final verifier reopens exact history and four targets with zero writes',async()=>{
 const f=await history(),before=f.io.writes;assert.deepEqual(await verifyCompleteNoopIndexGeneration(noOpArgs(f)),{publicWrites:0,alreadyCurrent:true});assert.equal(f.io.writes,before);
});
for(const index of [0,1,2,3])await test('alreadyCurrent final check rejects late changed target '+index,async()=>{
 const f=await history(),before=f.io.writes;await assert.rejects(verifyCompleteNoopIndexGeneration(noOpArgs(f,async()=>f.io.file(f.outputs[index].path,Buffer.from(HEADER+'external noop edit')))),/terminal/);assert.equal(f.io.writes,before);
});
for(const index of [0,1,2,3])await test('alreadyCurrent refuses identical bytes at changed inode '+index,async()=>{
 const f=await history(),before=f.io.writes;await assert.rejects(verifyCompleteNoopIndexGeneration(noOpArgs(f,async()=>f.io.file(f.outputs[index].path,f.outputs[index].bytes))),/terminal/);assert.equal(f.io.writes,before);
});
for(const name of ['operation.json','dawu2.md','staged.json','receipt.json'])await test('alreadyCurrent final check rejects historical drift '+name,async()=>{
 const f=await history(),before=f.io.writes;await assert.rejects(verifyCompleteNoopIndexGeneration(noOpArgs(f,async()=>f.io.file(path.join(ROOT,'index_runs',token,name),Buffer.from('{"changed":true}\n')))));assert.equal(f.io.writes,before);
});
await test('alreadyCurrent final check rejects changed latest receipt',async()=>{
 const f=await history(),before=f.io.writes;await assert.rejects(verifyCompleteNoopIndexGeneration(noOpArgs(f,async()=>f.io.file(transactionLatest(),Buffer.from('{"changed":true}\n')))));assert.equal(f.io.writes,before);
});
await test('alreadyCurrent final check refuses changed owned archive pointer',async()=>{
 const f=await history(),before=f.io.writes;await assert.rejects(verifyCompleteNoopIndexGeneration(noOpArgs(f,async()=>f.io.file(path.join(ROOT,'index_runs',token,'completed_pending.json'),Buffer.from('{"changed":true}\n')))),/terminal/);assert.equal(f.io.writes,before);
});
await test('alreadyCurrent selected evidence failure cannot write or report success',async()=>{
 const f=await history(),before=f.io.writes;await assert.rejects(verifyCompleteNoopIndexGeneration(noOpArgs(f,async()=>{throw Error('new current selected hold');})),/new current selected hold/);assert.equal(f.io.writes,before);
});
await test('pre-receipt transient read interruption retains owned stages and can resume once',async()=>{
 const f=await protocol(),read=f.io.readFile.bind(f.io);let stopped=false;f.io.readFile=async p=>{if(!stopped&&f.io.publicRenames===4&&p===path.join(ROOT,'index_runs',token,'operation.json')){stopped=true;throw Error('transient terminal sharing failure');}return read(p);};
 await assert.rejects(writeCompleteIndexTransaction(f),/transient/);assert(!f.io.files.has(transactionLatest()));const op=operationOf(f),before=await f.io.readFile(path.join(ROOT,'index_runs',token,'operation.json'));
 const result=await writeCompleteIndexTransaction({...f,operation:op});assert.equal(result.publicIndexFilesVerified,4);assert.equal(f.io.publicRenames,4);assert((await f.io.readFile(path.join(ROOT,'index_runs',token,'operation.json'))).equals(before));
});
await test('history-created transient read interruption preserves exact history raw and inode on resume',async()=>{
 const f=await protocol(),read=f.io.readFile.bind(f.io);let stopped=false;f.io.readFile=async p=>{if(!stopped&&f.io.files.has(transactionHistory(f))&&!f.io.files.has(transactionLatest())&&p===path.join(ROOT,'index_runs',token,'operation.json')){stopped=true;throw Error('transient history terminal failure');}return read(p);};
 await assert.rejects(writeCompleteIndexTransaction(f),/transient/);const saved=Buffer.from(await f.io.readFile(transactionHistory(f))),st=await f.io.lstat(transactionHistory(f));await writeCompleteIndexTransaction({...f,operation:operationOf(f)});
 assert((await f.io.readFile(transactionHistory(f))).equals(saved));assert.equal((await f.io.lstat(transactionHistory(f))).ino,st.ino);assert.equal(f.io.publicRenames,4);
});
await test('post-archive transient failure leaves valid generation readonly-verifiable without a new write',async()=>{
 const f=await protocol(),read=f.io.readFile.bind(f.io),archive=path.join(ROOT,'index_runs',token,'completed_pending.json');let stopped=false;f.io.readFile=async p=>{if(!stopped&&p===archive){stopped=true;throw Error('transient final archive read');}return read(p);};
 await assert.rejects(writeCompleteIndexTransaction(f),/transient/);assert(!f.io.files.has(path.join(ROOT,'index_pending.json')));f.last=latestOf(f);const before=f.io.writes;assert.deepEqual(await verifyCompleteNoopIndexGeneration(noOpArgs(f)),{publicWrites:0,alreadyCurrent:true});assert.equal(f.io.writes,before);assert.equal(f.io.publicRenames,4);
});
await test('V3 main no-op branch delegates to final current/history verifier without new CLI',()=>{
 assert(currentCode.includes('result=await verifyCompleteNoopIndexGeneration({revision:r,takeover,last,outputs,regular:(f,root)=>readExactFile(root,f),verifyInputs:()=>reverify(r,rows,takeover)});'));
 assert.equal(parseCompleteIndexArguments([]).mode,'--dry-run');assert.throws(()=>parseCompleteIndexArguments(['--resume-write']));
});
await test('terminal helper cannot be used without physical guards',async()=>assert.rejects(verifyCompleteCommittedIndexGeneration({})));
await test('no-op helper cannot omit current input revalidation',async()=>{const f=await history();const args=noOpArgs(f);delete args.verifyInputs;await assert.rejects(verifyCompleteNoopIndexGeneration(args));});
console.log(JSON.stringify({v3FinalCases:tests,inheritedCases:110,terminalChecksArePointInTimeNotCrossFileAtomic:true,pureSyntheticAndMemoryFsOnly:true,actualFactories:0,productionWrites:0}));

// V4 is an unused additive gate-binding clone. No actual factory is called.
const v3ModuleRaw=codeFs.readFileSync(path.resolve('tools/update_physics_complete_diagrams_selection_index_v3.mjs'));
const v3TestRaw=codeFs.readFileSync(path.resolve('tools/test_update_physics_complete_diagrams_selection_index_v3.mjs'));
const v4NormalizedToV3=currentCode.replaceAll('full_physics_complete_diagrams_publication_gate_v3.mjs','full_physics_complete_diagrams_publication_gate_v2.mjs').replace('f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f','0c9dbda60283982159c51963b5da8077fdcdac24f7baf149a965822c5732405e');
await test('V4 exact module is V3 bytes plus exactly the three reviewed binding replacements',()=>{
 assert.equal(currentCode.split('f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f').length-1,1);
 assert.equal(currentCode.split('full_physics_complete_diagrams_publication_gate_v3.mjs').length-1,2);
 assert(Buffer.from(v4NormalizedToV3).equals(v3ModuleRaw));
});
await test('frozen V3 module raw SHA remains original independent-reviewed bytes',()=>assert.equal(sha(v3ModuleRaw),'1e497d9a7e0a86b7c38b31c33460390f5541fcbbaa4f60e008c69bd378cd0e37'));
await test('frozen V3 test raw SHA remains original independent-reviewed bytes',()=>assert.equal(sha(v3TestRaw),'d2462146ae247bf02ada334c27cef9a0fbcb758f884ec67ce8c113ceb4d878f0'));
await test('separately reviewed gate V3 actual code bytes equal the fixed binding without a factory',()=>assert.equal(sha(codeFs.readFileSync(COMPLETE_GATE_FILE)),COMPLETE_GATE_SHA));
await test('dependency binding refuses former gate V2 actual SHA',async()=>assert.rejects(purePins('0c9dbda60283982159c51963b5da8077fdcdac24f7baf149a965822c5732405e')));
await test('dynamic collector has no old V2 or V1 gate fallback',()=>{
 assert.equal(currentCode.includes("import('./full_physics_complete_diagrams_publication_gate_v2.mjs')"),false);
 assert.equal(currentCode.includes("import('./full_physics_complete_diagrams_publication_gate.mjs')"),false);
});
await test('V4 retains V3 protocol marker/header and complete pending output bytes',async()=>{
 const v3=await import('./update_physics_complete_diagrams_selection_index_v3.mjs');assert.equal(v3.HEADER,HEADER);
 const r=fixture(),rows=await pendingRows(r),fresh=renderCompleteIndexes(r,rows),prior=v3.renderCompleteIndexes(r,rows);
 for(let i=0;i<4;i++)assert(fresh[i].bytes.equals(prior[i].bytes));
});
await test('V4 never adds a version override or production-expanded CLI',()=>{
 for(const a of [['--gate-v3'],['--root='+ROOT],['--gate-sha='+COMPLETE_GATE_SHA],['--force']])assert.throws(()=>parseCompleteIndexArguments(a));
 assert.equal(parseCompleteIndexArguments([]).mode,'--dry-run');
});
console.log(JSON.stringify({v4FinalCases:tests,inheritedV3Cases:150,additionalPureBindingCases:8,pureSyntheticAndMemoryFsOnly:true,actualFactories:0,productionWrites:0}));

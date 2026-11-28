import assert from 'node:assert/strict';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import {ROOT,CANDIDATE_ROOT,BASE_PDF,BASE_PLAN,AMENDMENT_ID,validateInvocation,transactionSpec,inspectA02,commitA02} from './commit_physics_a02p13_source.mjs';
let count=0;const test=async(name,f)=>{await f();count++;console.log('ok '+name);};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const H='a'.repeat(64),FRESH=Buffer.from('new reviewed candidate');
class MemoryFS{
 constructor(){this.files=new Map();this.directories=new Set();this.next=1;this.writes=0;this.renames=0;this.failRename=false;this.failReceipt=false;}
 dir(p){let cur=path.resolve(p);while(!this.directories.has(cur)){this.directories.add(cur);const up=path.dirname(cur);if(up===cur)break;cur=up;}}
 file(p,b){this.dir(path.dirname(p));this.files.set(p,{b:Buffer.from(b),ino:this.next++,dev:1,nlink:1});}
 async lstat(p){if(this.directories.has(p))return {isDirectory:()=>true,isFile:()=>false,isSymbolicLink:()=>false};const f=this.files.get(p);if(!f)throw Object.assign(Error('absent '+p),{code:'ENOENT'});return {...f,size:f.b.length,isFile:()=>true,isDirectory:()=>false,isSymbolicLink:()=>false};}
 async realpath(p){await this.lstat(p);return p;}
 async readFile(p){await this.lstat(p);return Buffer.from(this.files.get(p).b);}
 async mkdir(p){assert(this.directories.has(path.dirname(p)));this.directories.add(p);this.writes++;}
 async open(p,mode){
  if(mode==='wx'){if(this.files.has(p))throw Object.assign(Error('exists'),{code:'EEXIST'});if(this.failReceipt&&p.endsWith('source_commit_receipt.json'))throw Error('simulated receipt interruption');this.file(p,Buffer.alloc(0));this.writes++;}
  else await this.lstat(p);
  return {writeFile:async b=>{this.files.get(p).b=Buffer.from(b);this.writes++;},sync:async()=>{},close:async()=>{}};
 }
 async copyFile(a,b){if(this.files.has(b))throw Error('exists');this.file(b,await this.readFile(a));this.writes++;}
 async rename(a,b){if(this.failRename)throw Object.assign(Error('locked'),{code:'EPERM'});this.files.set(b,this.files.get(a));this.files.delete(a);this.renames++;this.writes++;}
 async unlink(p){assert(this.files.has(p));this.files.delete(p);this.writes++;}
}
function setup(){
 const io=new MemoryFS(),source=path.resolve('tmp/test-canonical-a02'),work=path.join(ROOT,'dawua','lesson02');
 const before=Object.fromEntries(['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'].map(n=>[n,{path:path.join(source,n),sha256:n==='lesson.pdf'?BASE_PDF:H}]));
 const after=structuredClone(before);after['lesson.pdf'].sha256=hash(FRESH);
 const revision={newContext:{root:ROOT,planSha256:H},baseRevision:{newContext:{planSha256:BASE_PLAN}},baseLesson:{courseId:'dawua',lessonNo:2,sourceDirectory:source},manifestSha256:H,lesson:{courseId:'dawua',lessonNo:2,course:'大学物理A',workDirectory:work,sourceDirectory:source,sourceHashes:after},manifest:{amendmentId:AMENDMENT_ID,deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],baselineSourceHashes:before,futureSourceHashes:after,candidate:{pdf:{path:path.join(CANDIDATE_ROOT,'lesson.pdf'),sha256:hash(FRESH)}},sourceCommitReceiptFile:path.join(work,'source_commit_receipt.json')}};
 io.dir(ROOT);io.dir(work);io.dir(CANDIDATE_ROOT);io.dir(source);io.file(path.join(CANDIDATE_ROOT,'lesson.pdf'),FRESH);
 io.file(path.join(source,'lesson.pdf'),Buffer.from('baseline bytes'));
 return {io,revision,s:transactionSpec(revision),verifyBaseline:async()=>({ready:true})};
}
// Pure guards cover baseline's frozen actual hash without manufacturing a
// SHA-256 preimage. Transaction fixtures start at the exact candidate with
// owned intent/stage/rename identity, exercising interruption/recovery instead.
async function ownedRenamed(f){
 const {io,s}=f,bound={schemaVersion:1,amendmentId:AMENDMENT_ID,key:'dawua-02',courseId:'dawua',lessonNo:2,manifestSha256:H,newPlanSha256:H,basePlanSha256:BASE_PLAN,baselineSourceHashes:s.baselineSourceHashes,futureSourceHashes:s.futureSourceHashes,onlyChangedCore:'lesson.pdf'};
 const intent={...bound,kind:'a02-p013-amendment-source-intent',token:'owned-test-token',createdAt:'2026-10-25T00:00:00Z'};
 const ib=Buffer.from(JSON.stringify(intent)+'\n');io.file(s.intent,ib);io.file(s.source,FRESH);const st=await io.lstat(s.source);
 const staged={...bound,kind:'a02-p013-amendment-source-staged',intent:{path:s.intent,sha256:hash(ib)},stagedAt:'2026-10-25T00:00:00Z',stageIdentity:{dev:String(st.dev),ino:String(st.ino),nlink:String(st.nlink),bytes:st.size,sha256:hash(FRESH)}};
 io.file(s.staged,Buffer.from(JSON.stringify(staged)+'\n'));return f;
}
await test('default read-only exact invocation',()=>assert.deepEqual(validateInvocation([]),{commit:false}));
await test('explicit selector',()=>assert.equal(validateInvocation(['--commit','--course=dawua','--lesson=2']).commit,true));
for(const args of [['--commit'],['--commit','--lesson=3'],['--preflight','--commit'],['--course=dawub'],['--preflight','--preflight'],['--force']])await test('refuse '+args.join(' '),()=>assert.throws(()=>validateInvocation(args)));
await test('exact specification',()=>assert.equal(setup().s.baselineSourceHashes['lesson.pdf'].sha256,BASE_PDF));
for(const [label,mutate] of [
 ['wrong root',r=>r.newContext.root+='x'],['wrong plan',r=>r.baseRevision.newContext.planSha256=H],['wrong lesson',r=>r.lesson.lessonNo=3],['foreign source',r=>r.baseLesson.sourceDirectory+='x'],
 ['p28 regression',r=>r.manifest.baselineSourceHashes['lesson.pdf'].sha256=H],['scope expansion',r=>r.manifest.deltaTargetPages.push(28)],['carry dropped',r=>r.manifest.carriedForwardTargets=[]],
 ['nonpdf change',r=>r.manifest.futureSourceHashes['lesson.md'].sha256='b'.repeat(64)],['escaped candidate',r=>r.manifest.candidate.pdf.path+='x'],['foreign receipt',r=>r.manifest.sourceCommitReceiptFile+='x'],
 ['incomplete cores',r=>delete r.manifest.baselineSourceHashes['逐字稿.pdf']],['bad new core',r=>r.lesson.sourceHashes={}]
])await test(label,()=>{const f=setup();mutate(f.revision);assert.throws(()=>transactionSpec(f.revision));});
await test('unknown baseline bytes refuse zero writes',async()=>{const f=setup();await assert.rejects(inspectA02(f.revision,f));assert.equal(f.io.writes,0);});
await test('unowned amended canonical refuse',async()=>{const f=setup();f.io.file(f.s.source,FRESH);await assert.rejects(inspectA02(f.revision,f),/unowned/);});
await test('changed candidate refuses',async()=>{const f=await ownedRenamed(setup());f.io.file(f.s.candidate.path,Buffer.from('evil'));await assert.rejects(inspectA02(f.revision,f),/candidate changed/);});
await test('actual owned post-rename read-only zero writes',async()=>{const f=await ownedRenamed(setup());const r=await commitA02(f.revision,f);assert.equal(r.currentStatus,'amended');assert.equal(f.io.writes,0);});
await test('no material guard refused',async()=>{const f=await ownedRenamed(setup());await assert.rejects(inspectA02(f.revision,{io:f.io}),/material guard/);});
await test('fresh guard failure no mutation',async()=>{const f=await ownedRenamed(setup());await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{throw Error('busy');}}),/busy/);assert.equal(f.io.writes,0);});
await test('no queue guard refused',async()=>{const f=await ownedRenamed(setup());await assert.rejects(commitA02(f.revision,{...f,commit:true}),/CIM/);assert.equal(f.io.writes,0);});
await test('new scope lock refuses without stealing',async()=>{const f=await ownedRenamed(setup());f.io.file(f.s.lock,Buffer.from('foreign'));await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}}),/already locked/);assert.equal((await f.io.readFile(f.s.lock)).toString(),'foreign');});
await test('owned rename recovery writes actual receipt not video pass',async()=>{const f=await ownedRenamed(setup());let calls=0;const r=await commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{calls++;}});assert(r.committed);assert.equal(f.io.renames,0);const receipt=JSON.parse(await f.io.readFile(f.s.receipt));assert.equal(receipt.recoveredAfterAtomicRename,true);assert.equal(receipt.passed,undefined);assert.equal(receipt.actualCanonicalPdfSha256,hash(FRESH));assert(calls>=2);assert.equal(f.io.files.has(f.s.lock),false);});
await test('exact receipted rerun is idempotent',async()=>{const f=await ownedRenamed(setup()),options={...f,commit:true,verifyQueueSafety:async()=>{}};await commitA02(f.revision,options);const bytes=await f.io.readFile(f.s.receipt);const r=await commitA02(f.revision,options);assert(r.alreadyReceipted);assert((await f.io.readFile(f.s.receipt)).equals(bytes));});
await test('stage inode substitution refused',async()=>{const f=await ownedRenamed(setup());f.io.file(f.s.source,FRESH);await assert.rejects(inspectA02(f.revision,f),/inode proof/);});
await test('receipt hash mutation refused',async()=>{const f=await ownedRenamed(setup());await commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}});const r=JSON.parse(await f.io.readFile(f.s.receipt));r.actualCanonicalPdfSha256=H;f.io.file(f.s.receipt,JSON.stringify(r));await assert.rejects(inspectA02(f.revision,f),/invalid actual/);});
await test('truthy commit refused',async()=>{const f=await ownedRenamed(setup());await assert.rejects(commitA02(f.revision,{...f,commit:'true'}),/boolean/);});
await test('protected baseline error propagated read-only',async()=>{const f=await ownedRenamed(setup());await assert.rejects(inspectA02(f.revision,{...f,verifyBaseline:async()=>{throw Error('protected voice changed');}}),/protected voice/);assert.equal(f.io.writes,0);});
for(const value of [undefined,null,false,{}, {ready:'true'}])await test('material guard incomplete '+JSON.stringify(value),async()=>{const f=await ownedRenamed(setup());await assert.rejects(inspectA02(f.revision,{...f,verifyBaseline:async()=>value}),/explicitly pass/);assert.equal(f.io.writes,0);});
// Optional local corpus mode ONLY reads the explicitly selected actual frozen
// baseline into MemoryFS. It does not relax a production hash or write to that
// path. This permits full pre-rename protocol tests without a SHA preimage seam.
let actualBaselineRead=false;
if(process.argv.length>2){
 assert.equal(process.argv.length,3);assert(process.argv[2].startsWith('--baseline-fixture='));
 const file=path.resolve(process.argv[2].slice('--baseline-fixture='.length)),bytes=await fs.readFile(file);
 assert.equal(hash(bytes),BASE_PDF);actualBaselineRead=true;
 const baseline=()=>{const f=setup();f.io.file(f.s.source,bytes);return f;};
 await test('actual frozen corpus read-only baseline',async()=>{const f=baseline(),r=await commitA02(f.revision,f);assert.equal(r.currentStatus,'baseline');assert.equal(f.io.writes,0);});
 await test('actual corpus clean atomic rename',async()=>{const f=baseline();let calls=0,post=false;const result=await commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{calls++;},verifyBaseline:async(_r,o)=>{if(o.requireCommitted)post=true;return {ready:true};}});assert(result.committed);assert(post);assert(calls>=2);assert.equal(f.io.renames,1);assert.equal(hash(await f.io.readFile(f.s.source)),hash(FRESH));const r=JSON.parse(await f.io.readFile(f.s.receipt));assert.equal(r.recoveredAfterAtomicRename,false);assert.equal(f.io.files.has(f.s.lock),false);});
 await test('Windows sharing failure preserves frozen original',async()=>{const f=baseline();f.io.failRename=true;await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}}),/locked/);assert.equal(hash(await f.io.readFile(f.s.source)),BASE_PDF);assert.equal(f.io.files.has(f.s.receipt),false);assert.equal(f.io.files.has(f.s.lock),false);assert.equal(hash(await f.io.readFile(f.s.stage)),hash(FRESH));f.io.failRename=false;const r=await commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}});assert(r.committed);assert.equal(f.io.renames,1);});
 await test('receipt interruption retains owned inode for recovery',async()=>{const f=baseline();f.io.failReceipt=true;await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}}),/receipt interruption/);assert.equal(f.io.renames,1);assert.equal(hash(await f.io.readFile(f.s.source)),hash(FRESH));assert.equal(f.io.files.has(f.s.receipt),false);f.io.failReceipt=false;await commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}});assert.equal(f.io.renames,1);assert.equal(JSON.parse(await f.io.readFile(f.s.receipt)).recoveredAfterAtomicRename,true);});
 await test('fresh guard prevents rename after staging',async()=>{const f=baseline();let calls=0;await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{if(++calls===2)throw Error('new renderer active');}}),/renderer active/);assert.equal(hash(await f.io.readFile(f.s.source)),BASE_PDF);assert.equal(f.io.renames,0);assert.equal(f.io.files.has(f.s.receipt),false);});
 await test('foreign stage beside baseline rejected zero writes',async()=>{const f=baseline();f.io.file(f.s.stage,FRESH);await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}}),/unowned stage/);assert.equal(f.io.writes,0);});
 await test('candidate nlink alias refused before mutation',async()=>{const f=baseline();f.io.files.get(f.s.candidate.path).nlink=2;await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}}),/independent/);assert.equal(f.io.writes,0);});
 await test('original transaction lock blocks without stealing',async()=>{const f=baseline(),oldLock=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024/source_commit_A01_A04.lock.json');f.io.file(oldLock,Buffer.from('foreign'));await assert.rejects(commitA02(f.revision,{...f,commit:true,verifyQueueSafety:async()=>{}}),/old source/);assert.equal(f.io.writes,0);assert.equal((await f.io.readFile(oldLock)).toString(),'foreign');});
}
console.log(JSON.stringify({passed:true,cases:count,actualBaselineRead,allTransactionMutationsInMemory:true,productionWrites:0,productionInference:0}));

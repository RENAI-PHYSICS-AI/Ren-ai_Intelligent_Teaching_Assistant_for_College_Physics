import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {constants} from 'node:fs';
import {
 A18_IO_PATHS,A18_READ_ROOTS,A18_WRITES as W,A18_NATIVE_FIELDS,a18Native7,a18ProjectedStat,a18SafeSize,createA18PreciseSourceIoForRam
} from './physics_layout_a18_precise_source_io_v4.mjs';
const bytes=x=>Buffer.from(x),norm=p=>path.resolve(p);
function fixture(){
 const nodes=new Map(),calls=[],hooks={};let tick=1000n,next=9007199254740992n;
 const nt=(type,data=Buffer.alloc(0),ino=next++)=>({type,data:Buffer.from(data),dev:77n,ino,mode:type==='dir'?16877n:33188n,nlink:1n,size:BigInt(data.length),mtimeNs:tick++,ctimeNs:tick++});
 const putDir=p=>{p=norm(p);if(nodes.has(p))return;const d=path.dirname(p);if(d!==p)putDir(d);nodes.set(p,nt('dir'));};
 const put=(p,data)=>{p=norm(p);putDir(path.dirname(p));const n=nt('file',data);nodes.set(p,n);return n;};
 const eno=p=>Object.assign(Error('ENOENT '+p),{code:'ENOENT'});
 const get=p=>{p=norm(p);if(!nodes.has(p))throw eno(p);return nodes.get(p);};
 const touch=p=>{const n=get(p);n.mtimeNs=tick++;n.ctimeNs=tick++;};
 const st=n=>({...Object.fromEntries(A18_NATIVE_FIELDS.map(k=>[k,n[k]])),isFile:()=>n.type==='file',isDirectory:()=>n.type==='dir',isSymbolicLink:()=>n.type==='symlink'});
 for(const p of A18_READ_ROOTS)putDir(p);putDir(A18_IO_PATHS.work);
 put(W.source,bytes('original'));put(W.candidate,bytes('candidate-future'));
 const io={
  async lstat(p,o){assert.equal(o.bigint,true);return st(get(p));},
  async realpath(p){get(p);return hooks.realpath?hooks.realpath(norm(p)):norm(p);},
  async readdir(p){get(p);return [...nodes.keys()].filter(q=>q!==norm(p)&&path.dirname(q)===norm(p)).map(q=>path.basename(q));},
  async open(p,flag){
   p=norm(p);if(flag==='wx'){if(nodes.has(p))throw Object.assign(Error('EEXIST'),{code:'EEXIST'});put(p,Buffer.alloc(0));touch(path.dirname(p));}
   const n=get(p);let closed=false,statCount=0;calls.push(['open',p,flag]);
   return {
    async stat(o){assert.equal(o.bigint,true);assert.equal(closed,false);statCount++;if(hooks.fdStat)hooks.fdStat(p,n,statCount);return st(n);},
    async readFile(){assert.equal(closed,false);const b=Buffer.from(n.data);if(hooks.readAfter)hooks.readAfter(p,n);return b;},
    async writeFile(b){assert.equal(closed,false);n.data=Buffer.from(b);if(hooks.writeAfter)hooks.writeAfter(p,n);n.size=BigInt(n.data.length);n.mtimeNs=tick++;n.ctimeNs=tick++;calls.push(['write',p]);},
    async sync(){assert.equal(closed,false);calls.push(['sync',p]);if(hooks.syncAfter)hooks.syncAfter(p,n);},
    async close(){assert.equal(closed,false);closed=true;calls.push(['close',p]);if(hooks.closeAfter)hooks.closeAfter(p,n);},
   };
  },
  async mkdir(p){p=norm(p);if(nodes.has(p))throw Error('EEXIST');putDir(p);touch(path.dirname(p));if(hooks.mkdirAfter)hooks.mkdirAfter(p);},
  async copyFile(a,b,flag){assert.equal(flag,constants.COPYFILE_EXCL);if(nodes.has(norm(b)))throw Error('EEXIST');put(b,get(a).data);touch(path.dirname(norm(b)));if(hooks.copyAfter)hooks.copyAfter(norm(b));},
  async rename(a,b){a=norm(a);b=norm(b);const n=get(a);nodes.delete(a);nodes.set(b,n);n.ctimeNs=tick++;touch(path.dirname(a));if(hooks.renameAfter)hooks.renameAfter(a,b,n);},
  async unlink(p){p=norm(p);get(p);nodes.delete(p);touch(path.dirname(p));},
 };
 return {io,nodes,calls,hooks,get,put,putDir,touch,make:()=>createA18PreciseSourceIoForRam(io)};
}
async function writeOwned(x,p,data){const h=await x.io.open(p,'wx');await h.writeFile(bytes(data));await h.sync();await h.close();}
async function stage(x){await x.io.readFile(W.source);await x.io.copyFile(W.candidate,W.stage,constants.COPYFILE_EXCL);const h=await x.io.open(W.stage,'r+');await h.sync();await h.close();}
test('native7 decimal strings preserve adjacent unsafe Number inode identities',()=>{
 const f=fixture(),s=f.get(W.source);s.ino=9007199254740992n;const a=a18ProjectedStat({...s,isFile:()=>true,isDirectory:()=>false,isSymbolicLink:()=>false});s.ino++;
 const b=a18ProjectedStat({...s,isFile:()=>true,isDirectory:()=>false,isSymbolicLink:()=>false});
 assert.notEqual(a.ino,b.ino);assert.equal(Number(a.ino),Number(b.ino));assert.equal(typeof a.size,'number');assert.deepEqual(Object.keys(a18Native7(s)),A18_NATIVE_FIELDS);
});
test('safe byte size conversion permits zero and rejects overflow, negatives and Number input',()=>{
 assert.equal(a18SafeSize(0n),0);assert.equal(a18SafeSize(BigInt(Number.MAX_SAFE_INTEGER)),Number.MAX_SAFE_INTEGER);
 for(const x of [-1n,BigInt(Number.MAX_SAFE_INTEGER)+1n,1])assert.throws(()=>a18SafeSize(x),/unsafe size/);
});
for(const field of A18_NATIVE_FIELDS)test('complete file native7 closing rejects changed '+field,async()=>{
 const f=fixture(),x=f.make();await x.io.readFile(W.source);f.get(W.source)[field]+=1n;await assert.rejects(x.closePhase('changed_'+field),/native7 drift/);
});
for(const field of A18_NATIVE_FIELDS)test('complete parent native7 closing rejects changed '+field,async()=>{
 const f=fixture(),x=f.make();await x.io.readFile(W.source);f.get(path.dirname(W.source))[field]+=1n;await assert.rejects(x.closePhase('changed_dir_'+field),/native7 drift/);
});
test('file read uses native BigInt FD stat before/after/closing and close',async()=>{
 const f=fixture(),x=f.make();await x.io.readFile(W.source);assert.deepEqual(f.calls.filter(c=>c[1]===W.source).map(c=>c[0]),['open','close']);await x.closePhase('complete');
});
test('FD read counterfixture catches same-Number adjacent inode replacement',async()=>{
 const f=fixture(),x=f.make();let once=true;f.hooks.readAfter=(p,n)=>{if(p===W.source&&once){once=false;f.nodes.set(p,{...n,ino:n.ino+1n,data:Buffer.from(n.data)});}};
 await assert.rejects(x.io.readFile(W.source),/native7 drift/);
});
test('FD closing ctime change is rejected',async()=>{
 const f=fixture(),x=f.make();f.hooks.fdStat=(p,n,k)=>{if(p===W.source&&k===3)n.ctimeNs++;};
 await assert.rejects(x.io.readFile(W.source),/FD closing drift/);
});
test('same native7 but changed bytes fails terminal SHA recheck',async()=>{
 const f=fixture(),x=f.make();await x.io.readFile(W.source);f.get(W.source).data=bytes('ORIGINAL');await assert.rejects(x.closePhase('changed_bytes'),/SHA|changed bytes/);
});
test('unknown read path and ancestor realpath alias reject',async()=>{
 const f=fixture(),x=f.make();const unknown=path.resolve('tmp/foreign/one');f.put(unknown,bytes('x'));await assert.rejects(x.io.readFile(unknown),/unknown fixed/);
 f.hooks.realpath=p=>p===A18_IO_PATHS.sourceDir?p+'-foreign':p;await assert.rejects(x.io.readFile(W.source),/ancestor alias/);
});
test('unknown added directory entry is rejected without mutation',async()=>{
 const f=fixture(),x=f.make();await x.io.readFile(W.source);f.put(path.join(path.dirname(W.source),'foreign.json'),bytes('x'));await assert.rejects(x.closePhase('unknown_child'),/directory names drift/);
});
test('wx lock persists original legacy schema, flushes and closes; exact lock cleanup has new parent epoch',async()=>{
 const f=fixture(),x=f.make();const data='{"schemaVersion":1,"kind":"remaining34_single_pdf_source_commit_lock"}\n';await writeOwned(x,W.lock,data);
 assert.equal((await x.io.readFile(W.lock)).toString(),data);assert.deepEqual(f.calls.filter(c=>c[1]===W.lock&&c[0]!=='open'&&c[0]!=='close').map(c=>c[0]),['write','sync']);
 await x.io.unlink(W.lock);assert.equal(f.nodes.has(W.lock),false);assert.ok(x.ledger.some(p=>p.phase==='owned_parent_new_epoch'&&p.removed.includes(path.basename(W.lock))));
 await x.closePhase('lock_closed');
});
test('wx without write/sync refuses close; no silent cleanup',async()=>{
 const f=fixture(),x=f.make(),h=await x.io.open(W.lock,'wx');await assert.rejects(h.close(),/flush/);assert.equal(f.nodes.has(W.lock),true);
});
test('partial owned FD write rejects byte count mismatch',async()=>{
 const f=fixture(),x=f.make();f.hooks.writeAfter=(p,n)=>{n.data=n.data.subarray(0,1);};const h=await x.io.open(W.lock,'wx');await assert.rejects(h.writeFile(bytes('longer')),/partial owned write/);
});
test('wx closing rejects same byte/path replacement with different precise inode',async()=>{
 const f=fixture(),x=f.make(),h=await x.io.open(W.lock,'wx');await h.writeFile(bytes('data'));await h.sync();f.hooks.closeAfter=(p,n)=>{if(p===W.lock)f.nodes.set(p,{...n,ino:n.ino+1n});};await assert.rejects(h.close(),/post-close native7/);
});
test('owned FD close settles a changed parent timestamp as a new closed-name epoch',async()=>{
 const f=fixture(),x=f.make(),h=await x.io.open(W.lock,'wx');await h.writeFile(bytes('data'));await h.sync();
 f.hooks.closeAfter=(p,n)=>{if(p===W.lock){f.touch(path.dirname(p));f.hooks.closeAfter=null;}};await h.close();await x.closePhase('closed_parent_new_epoch');
 assert.ok(x.ledger.filter(p=>p.phase==='owned_parent_new_epoch'&&p.path===path.dirname(W.lock)).length>=2);
});
test('only exact A18 mutation allowlist accepted',async()=>{
 const f=fixture(),x=f.make();for(const p of [W.source,W.candidate,path.join(A18_IO_PATHS.work,'foreign.json')])await assert.rejects(x.io.open(p,'wx'),/foreign wx/);
 await assert.rejects(x.io.open(W.source,'r+'),/owned stage/);await assert.rejects(x.io.mkdir(A18_IO_PATHS.work),/journal mkdir/);
 await assert.rejects(x.io.copyFile(W.source,W.stage,constants.COPYFILE_EXCL),/exact candidate/);await assert.rejects(x.io.rename(W.source,W.stage),/stage-to-current/);await assert.rejects(x.io.unlink(W.source),/owned lock/);
});
test('owned journal mkdir and three immutable evidence creates form explicit directory epochs',async()=>{
 const f=fixture(),x=f.make();await x.io.mkdir(W.journal);for(const p of [W.intent,W.staged,W.receipt])await writeOwned(x,p,'{"schemaVersion":1}\n');await x.closePhase('journal_closed');
 assert.ok(x.ledger.some(p=>p.phase==='owned_journal_directory_new_epoch'));for(const p of [W.intent,W.staged,W.receipt])assert.ok(f.nodes.has(p));
});
test('foreign sibling created with owned mutation is rejected rather than rebaselined',async()=>{
 const f=fixture(),x=f.make();f.hooks.mkdirAfter=()=>f.put(path.join(A18_IO_PATHS.work,'unowned.json'),bytes('x'));await assert.rejects(x.io.mkdir(W.journal),/unowned namespace/);
});
test('stage copy, r+ FD sync-close, rename preserve precise inode and explicitly accept new ctime epoch',async()=>{
 const f=fixture(),x=f.make();await stage(x);const original=f.get(W.stage),ino=original.ino,ctime=original.ctimeNs;await x.io.rename(W.stage,W.source);
 assert.equal(f.get(W.source).ino,ino);assert.notEqual(f.get(W.source).ctimeNs,ctime);assert.equal(f.nodes.has(W.stage),false);await x.closePhase('post_rename');
 const e=x.ledger.find(p=>p.phase==='stage_to_current_new_epoch');assert.equal(e.preRenameStageNative7.ino,e.postRenameCurrentNative7.ino);assert.notEqual(e.preRenameStageNative7.ctimeNs,e.postRenameCurrentNative7.ctimeNs);
});
test('stage rename inode substitution fails despite identical candidate bytes',async()=>{
 const f=fixture(),x=f.make();await stage(x);f.hooks.renameAfter=(a,b,n)=>{n.ino++;};await assert.rejects(x.io.rename(W.stage,W.source),/precise stage inode/);
});
test('stage rename content mtime drift rejects; does not disguise it as permitted ctime epoch',async()=>{
 const f=fixture(),x=f.make();await stage(x);f.hooks.renameAfter=(a,b,n)=>{n.mtimeNs++;};await assert.rejects(x.io.rename(W.stage,W.source),/content time changed/);
});
test('stage rename changed bytes fails FD SHA join',async()=>{
 const f=fixture(),x=f.make();await stage(x);f.hooks.renameAfter=(a,b,n)=>{n.data=bytes('candidate-FUTURE');};await assert.rejects(x.io.rename(W.stage,W.source),/bytes differ|changed bytes/);
});
test('tracked absence cannot silently become an unexpected external file',async()=>{
 const f=fixture(),x=f.make(),p=path.join(A18_IO_PATHS.work,'not-there.json');await assert.rejects(x.io.lstat(p),/ENOENT/);f.put(p,bytes('x'));await assert.rejects(x.closePhase('foreign_appearance'),/absence closing drift/);
});


for(const kind of ['COPYFILE_EXCL','WX_CLOSE','STAGE_RENAME','MKDIR'])test('V4 rejects parent nlink1->777 during '+kind+' owned epoch',async()=>{
 const f=fixture(),x=f.make();await x.io.readFile(W.source);
 if(kind==='COPYFILE_EXCL'){f.hooks.copyAfter=()=>{f.get(path.dirname(W.source)).nlink=777n;};await assert.rejects(x.io.copyFile(W.candidate,W.stage,constants.COPYFILE_EXCL),/owned parent replaced/);}
 if(kind==='WX_CLOSE'){const h=await x.io.open(W.lock,'wx');await h.writeFile(bytes('owned'));await h.sync();f.hooks.closeAfter=p=>{if(p===W.lock){f.get(path.dirname(p)).nlink=777n;f.hooks.closeAfter=null;}};await assert.rejects(h.close(),/owned parent replaced/);}
 if(kind==='STAGE_RENAME'){await stage(x);f.hooks.renameAfter=()=>{f.get(path.dirname(W.source)).nlink=777n;};await assert.rejects(x.io.rename(W.stage,W.source),/owned parent replaced/);}
 if(kind==='MKDIR'){f.hooks.mkdirAfter=()=>{f.get(path.dirname(W.journal)).nlink=777n;};await assert.rejects(x.io.mkdir(W.journal),/owned parent replaced/);}
});
test('V3 is exactly frozen V2 IO plus parent nlink invariant, no other predicate changes',async()=>{
 const fs=await import('node:fs/promises'),crypto=await import('node:crypto');
 const old=await fs.readFile(new URL('./physics_layout_a18_precise_source_io_v2.mjs',import.meta.url));
 assert.equal(crypto.createHash('sha256').update(old).digest('hex'),'1d443535c9056b7ed752b2562b657a8c630b5e1b029560a5df1e2e6d8a247b27');
 const fixed=(await fs.readFile(new URL('./physics_layout_a18_precise_source_io_v3.mjs',import.meta.url))).toString('utf8');
 assert.equal(fixed,old.toString('utf8').replace("const directoryIdentity=(a,b)=>['dev','ino','mode'].every(k=>a[k]===b[k]);","const directoryIdentity=(a,b)=>['dev','ino','mode','nlink'].every(k=>a[k]===b[k]);"));
});

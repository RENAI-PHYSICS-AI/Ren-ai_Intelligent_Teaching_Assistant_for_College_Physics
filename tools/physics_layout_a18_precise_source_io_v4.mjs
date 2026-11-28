// Fixed A18 precise I/O for the frozen R34 transaction; no producer, ASR or publication API.
// Actual factory always uses node fs and the fixed A18 paths. The RAM factory is test-only.
import fs from 'node:fs/promises';
import path from 'node:path';
import {constants} from 'node:fs';
import crypto from 'node:crypto';

// UNUSED private code-only proposal: telemetry is evaluated only after a read guard has already failed.
const need=(v,m,readTelemetry)=>{if(!v){let suffix='';if(typeof readTelemetry==='function'){try{suffix='\nA18_READ_FAILURE_EVIDENCE_JSON '+JSON.stringify(readTelemetry());}catch{suffix='\nA18_READ_FAILURE_EVIDENCE_JSON {"schemaVersion":1,"telemetryUnavailable":true}';}}throw Error('A18 precise source IO: '+m+suffix);}};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export const A18_IO_PATHS=Object.freeze({
 layout:path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024'),
 work:path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024/dawua/lesson18'),
 sourceDir:path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new/大学物理A和B/大学物理A/18_安培环路定理'),
 evidence:path.resolve('tmp/physics_courseware_layout_revision_20261024'),
});
const P=A18_IO_PATHS;
export const A18_READ_ROOTS=Object.freeze([
 path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024'),P.layout,P.evidence,
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025'),
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025'),
 path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new'),
 path.resolve('tools'),
]);
export const A18_WRITES=Object.freeze({
 lock:path.join(P.layout,'source_commit_remaining34.lock.json'),
 journal:path.join(P.work,'source_commit_journal'),
 intent:path.join(P.work,'source_commit_journal/intent.json'),
 staged:path.join(P.work,'source_commit_journal/staged.json'),
 receipt:path.join(P.work,'source_commit_receipt.json'),
 candidate:path.join(P.evidence,'candidates/remaining94-form-002/dawua-18/lesson.pdf'),
 stage:path.join(P.sourceDir,'.lesson.remaining-layout-0bce5b291caf-dawua-18.staging.pdf'),
 source:path.join(P.sourceDir,'lesson.pdf'),
});
export const A18_NATIVE_FIELDS=Object.freeze(['dev','ino','mode','nlink','size','mtimeNs','ctimeNs']);
export function a18Native7(st){
 need(st&&A18_NATIVE_FIELDS.every(k=>typeof st[k]==='bigint'),'BigInt native7 required');
 return Object.fromEntries(A18_NATIVE_FIELDS.map(k=>[k,String(st[k])]));
}
export function a18SafeSize(size){
 need(typeof size==='bigint'&&size>=0n&&size<=BigInt(Number.MAX_SAFE_INTEGER),'unsafe size');return Number(size);
}
export function a18ProjectedStat(st){
 const n=a18Native7(st);a18SafeSize(st.size);
 return {dev:n.dev,ino:n.ino,mode:n.mode,nlink:n.nlink,size:a18SafeSize(st.size),mtimeNs:n.mtimeNs,ctimeNs:n.ctimeNs,
  isFile:()=>st.isFile(),isDirectory:()=>st.isDirectory(),isSymbolicLink:()=>st.isSymbolicLink()};
}
const parent=p=>path.dirname(p),name=p=>path.basename(p),norm=p=>path.resolve(p);
const decimalIdentity=(a,b)=>['dev','ino','mode','nlink','size'].every(k=>a[k]===b[k]);
const directoryIdentity=(a,b)=>['dev','ino','mode','nlink'].every(k=>a[k]===b[k]);
const names=x=>x.slice().sort();
const errAbsent=e=>e&&e.code==='ENOENT';

// Exported only for in-memory counterfixtures. Production caller cannot supply an I/O override.
export function createA18PreciseSourceIoForRam(io){
 const files=new Map(),dirs=new Map(),missing=new Set(),ledger=[],activeHandles=new Set();
 const paths=new Map(),observations=new Map();
 async function raw(p){return io.lstat(norm(p),{bigint:true});}
 async function absent(p){p=norm(p);try{await raw(p);return false;}catch(e){if(errAbsent(e))return true;throw e;}}
 async function sample(p,{adopt=false}={}){
  p=norm(p);let st;try{st=await raw(p);}catch(e){if(errAbsent(e)){need(!paths.has(p),'tracked object disappeared '+p);missing.add(p);throw e;}throw e;}
  need(!st.isSymbolicLink(),'symlink '+p);const n=a18Native7(st);
  need(!missing.has(p),'previously absent object appeared '+p);
  if(paths.has(p)&&!adopt)need(same(paths.get(p),n),'native7 drift '+p);
  paths.set(p,n);observations.set(p,{native7:n,type:st.isDirectory()?'directory':st.isFile()?'file':'other'});
  return st;
 }
 async function directory(p){
  p=norm(p);const st=await sample(p);need(st.isDirectory(),'expected directory '+p);
  const list=names(await io.readdir(p));if(dirs.has(p))need(same(dirs.get(p).names,list),'directory names drift '+p);
  const real=await io.realpath(p);if(dirs.has(p))need(dirs.get(p).real===real,'directory realpath drift '+p);
  dirs.set(p,{names:list,real});await sample(p);return {native7:paths.get(p),names:list,real};
 }
 async function read(p,expected){
  p=norm(p);const root=A18_READ_ROOTS.find(r=>{const rel=path.relative(r,p);return rel!==''&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep);});
  need(root,'unknown fixed source/evidence read path');const rootReal=await io.realpath(root);
  need(rootReal===path.join(await io.realpath(parent(root)),name(root)),'root realpath boundary');
  await directory(root);let ancestor=root;
  for(const part of path.relative(root,parent(p)).split(path.sep).filter(Boolean)){ancestor=path.join(ancestor,part);const d=await directory(ancestor);need(d.real===path.join(rootReal,path.relative(root,ancestor)),'ancestor alias boundary');}
  const before=await sample(p);need(before.isFile()&&before.nlink===1n,'independent file '+p);
  const first=a18Native7(before),real=await io.realpath(p);
  need(real===path.join(await io.realpath(parent(p)),name(p)),'file alias '+p);
  const h=await io.open(p,'r');let data,fdBefore,fdAfter,fdClose,closingPath=null,digest=null;
  const readFailure=(phase,subPredicates)=>{
   const size=BigInt(first.size),safe=size>=0n&&size<=BigInt(Number.MAX_SAFE_INTEGER),dataLength=Buffer.isBuffer(data)?data.length:null;
   return {schemaVersion:1,kind:'existing_A18_read_guard_failure_saved_operands',phase,path:p,expectedSha256:typeof expected==='string'?expected:null,native7:{pathBefore:first,fdBefore:fdBefore??null,fdAfter:fdAfter??null,fdClose:fdClose??null,pathAfter:closingPath},dataLength,expectedNativeSize:first.size,expectedSafeSize:safe?Number(size):null,expectedSafeSizeDerivedOnlyFromSavedPathSize:true,digestAlreadyComputed:digest,subPredicates,noAdditionalIoOrSample:true,noNewHashForTelemetry:true,sourceReady:false};
  };
  try{
   fdBefore=a18Native7(await h.stat({bigint:true}));need(same(fdBefore,first),'FD/path identity at open '+p,()=>readFailure('FD_PATH_OPEN',{fdBeforeEqualsInitialPath:same(fdBefore,first)}));
   data=await h.readFile();fdAfter=a18Native7(await h.stat({bigint:true}));
   need(same(fdBefore,fdAfter)&&data.length===a18SafeSize(before.size),'FD read drift '+p,()=>readFailure('FD_READ',{fdBeforeEqualsAfter:same(fdBefore,fdAfter),dataLengthEqualsExpected:same(fdBefore,fdAfter)?data.length===a18SafeSize(before.size):'not_evaluated_short_circuit'}));
   fdClose=a18Native7(await h.stat({bigint:true}));need(same(fdAfter,fdClose),'FD closing drift '+p,()=>readFailure('FD_CLOSING',{fdAfterEqualsClosing:same(fdAfter,fdClose)}));
  }finally{await h.close();}
  const after=a18Native7(await sample(p));closingPath=after;need(same(first,after)&&same(fdClose,after),'path/FD closing join '+p,()=>readFailure('PATH_FD_CLOSING',{initialPathEqualsAfter:same(first,after),fdClosingEqualsPathAfter:same(first,after)?same(fdClose,after):'not_evaluated_short_circuit'}));
  digest=sha(data);need(!expected||digest===expected,'expected SHA '+p,()=>readFailure('EXPECTED_SHA',{expectedOmitted:!expected,digestMatchesExpected:expected?digest===expected:'not_evaluated_short_circuit'}));
  if(files.has(p))need(files.get(p).sha256===digest,'same-native changed bytes '+p);
  files.set(p,{path:p,real,dev:first.dev,ino:first.ino,nlink:Number(first.nlink),bytes:data.length,sha256:digest,native7:first});
  return data;
 }
 async function closePhase(label){
  need(typeof label==='string'&&label&&activeHandles.size===0,'phase has active FD');
  const ds=[...dirs.keys()],fl=[...files.entries()];
  for(const p of ds)await directory(p);
  for(const [p,r]of fl)await read(p,r.sha256);
  for(const p of [...paths.keys()])await sample(p);
  for(const p of missing)need(await absent(p),'absence closing drift '+p);
  for(const p of ds)await directory(p);
  const snapshot={phase:label,native7:[...observations].map(([p,r])=>({path:p,...r})),absent:[...missing],fileSha256:[...files].map(([p,r])=>({path:p,sha256:r.sha256}))};
  ledger.push(snapshot);return snapshot;
 }
 async function beforeMutation(kind,p){
  await closePhase('before_'+kind);const d=await directory(parent(p));return {parent:parent(p),...d};
 }
 async function parentEpoch(before,added=[],removed=[]){
  const p=before.parent,st=await raw(p),after=a18Native7(st),list=names(await io.readdir(p));
  need(st.isDirectory()&&!st.isSymbolicLink()&&directoryIdentity(before.native7,after),'owned parent replaced '+p);
  const wanted=names([...before.names.filter(n=>!removed.includes(n)),...added]);
  need(new Set(wanted).size===wanted.length&&same(list,wanted),'unowned namespace mutation '+p);
  need(await io.realpath(p)===before.real,'owned parent alias changed '+p);
  paths.set(p,after);dirs.set(p,{names:list,real:before.real});observations.set(p,{native7:after,type:'directory'});
  ledger.push({phase:'owned_parent_new_epoch',path:p,oldNative7:before.native7,newNative7:after,added,removed});
 }
 async function adoptNew(p,kind){
  p=norm(p);missing.delete(p);paths.delete(p);files.delete(p);
  const st=await sample(p,{adopt:true});if(st.isFile())await read(p);else if(st.isDirectory())await directory(p);else need(false,'new object type');
  ledger.push({phase:kind,path:p,newNative7:paths.get(p)});
 }
 async function open(p,flags){
  p=norm(p);need(flags==='wx'||flags==='r+','only fixed owned writing opens');
  if(flags==='wx')need([A18_WRITES.lock,A18_WRITES.intent,A18_WRITES.staged,A18_WRITES.receipt].includes(p),'foreign wx destination');
  else need(p===A18_WRITES.stage,'r+ only owned stage');
  const before=await beforeMutation('open_'+flags,p);
  let original;if(flags==='wx')need(await absent(p),'wx target already exists');else original=a18Native7(await sample(p));
  const h=await io.open(p,flags);activeHandles.add(h);let last=a18Native7(await h.stat({bigint:true})),wrote=false,synced=false,closed=false;
  need(last.nlink==='1','created FD not independent');
  if(flags==='r+')need(same(last,original),'stage FD mismatch');
  if(flags==='wx'){need(last.size==='0','wx existing bytes');await parentEpoch(before,[name(p)]);}
  const closingParent={parent:before.parent,...await directory(before.parent)};
  async function fdJoin(allowContentChange=false){
   const fd=a18Native7(await h.stat({bigint:true})),st=await raw(p),pn=a18Native7(st);
   need(st.isFile()&&!st.isSymbolicLink()&&same(fd,pn),'owned FD/path identity differs');
   need(allowContentChange?decimalIdentity({...last,size:fd.size},fd):same(last,fd),'owned FD unexpected drift');
   last=fd;return fd;
  }
  return {
   async writeFile(b){need(!closed&&flags==='wx'&&!wrote,'one wx write');await fdJoin();await h.writeFile(b);await fdJoin(true);need(last.size===String(Buffer.byteLength(b)),'partial owned write');wrote=true;},
   async sync(){need(!closed&&(flags==='r+'||wrote),'sync before write');await fdJoin();await h.sync();await fdJoin();synced=true;},
   async stat(){need(!closed,'closed FD');return a18ProjectedStat(await h.stat({bigint:true}));},
   async close(){
    let failure=null,closing;
    try{need(!closed&&synced,'owned FD must flush before close');await fdJoin();closing=last;}catch(e){failure=e;}
    if(!closed){try{await h.close();closed=true;}finally{activeHandles.delete(h);}}
    if(failure)throw failure;
    const st=await raw(p),pn=a18Native7(st);need(same(closing,pn),'post-close native7 drift');need(flags==='wx'||same(original,pn),'stage changed on flush');
    await parentEpoch(closingParent,[],[]);
    missing.delete(p);paths.delete(p);files.delete(p);await sample(p,{adopt:true});await read(p);
    ledger.push({phase:flags==='wx'?'owned_wx_fd_write_flush_close_epoch':'owned_stage_flush_close',path:p,native7:pn});
    await closePhase('after_owned_fd_close');
   }
  };
 }
 const facade={
  async lstat(p){return a18ProjectedStat(await sample(p));},
  realpath:p=>io.realpath(norm(p)),
  async readdir(p){return (await directory(p)).names.slice();},
  readFile:p=>read(p),
  open,
  async mkdir(p){p=norm(p);need(p===A18_WRITES.journal,'only A18 journal mkdir');const before=await beforeMutation('mkdir',p);need(await absent(p),'journal exists');await io.mkdir(p);await parentEpoch(before,[name(p)]);await adoptNew(p,'owned_journal_directory_new_epoch');await closePhase('after_mkdir');},
  async copyFile(a,b,flags){a=norm(a);b=norm(b);need(a===A18_WRITES.candidate&&b===A18_WRITES.stage&&flags===constants.COPYFILE_EXCL,'only exact candidate COPYFILE_EXCL to owned stage');const original=await read(a);const before=await beforeMutation('stage_copy',b);need(await absent(b),'stage exists');await io.copyFile(a,b,flags);await parentEpoch(before,[name(b)]);await adoptNew(b,'owned_stage_copy_new_epoch');need((await read(b)).equals(original),'copied stage bytes differ');await closePhase('after_stage_copy');},
  async rename(a,b){
   a=norm(a);b=norm(b);need(a===A18_WRITES.stage&&b===A18_WRITES.source&&parent(a)===parent(b),'only exact A18 stage-to-current rename');
   const data=await read(a),oldStage=paths.get(a),oldCurrent=paths.get(b);need(oldCurrent,'current source not sampled');const before=await beforeMutation('stage_to_current_rename',a);
   await io.rename(a,b);need(await absent(a),'stage remains after rename');const st=await raw(b),current=a18Native7(st);
   need(st.isFile()&&!st.isSymbolicLink()&&decimalIdentity(oldStage,current),'renamed current is not precise stage inode');
   paths.delete(a);files.delete(a);observations.delete(a);missing.add(a);paths.delete(b);files.delete(b);missing.delete(b);
   await parentEpoch(before,[],[name(a)]);await sample(b,{adopt:true});need((await read(b)).equals(data),'renamed current bytes differ');
   ledger.push({phase:'stage_to_current_new_epoch',stagePath:a,currentPath:b,oldCurrentNative7:oldCurrent,preRenameStageNative7:oldStage,postRenameCurrentNative7:current,ctimeMayChangeOnRename:true,mtimeJoined:oldStage.mtimeNs===current.mtimeNs});
   need(oldStage.mtimeNs===current.mtimeNs,'stage content time changed during rename');await closePhase('after_stage_to_current_rename');
  },
  async unlink(p){p=norm(p);need(p===A18_WRITES.lock,'only owned lock unlink');const before=await beforeMutation('lock_unlink',p);need(files.has(p),'lock ownership bytes not sampled');await io.unlink(p);need(await absent(p),'lock unlink failed');paths.delete(p);files.delete(p);observations.delete(p);missing.add(p);await parentEpoch(before,[],[name(p)]);await closePhase('after_owned_lock_unlink');},
 };
 return {io:facade,read,finish:()=>closePhase('authority_read_finish'),closePhase,files,ledger};
}
export function createA18PreciseSourceIO(){return createA18PreciseSourceIoForRam(fs);}


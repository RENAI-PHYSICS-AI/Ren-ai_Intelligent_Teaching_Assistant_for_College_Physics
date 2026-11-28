// A02-only additive PDF transaction. Import/default invocation is read-only.
// The old four-lesson transaction and its immutable receipts are never edited.
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {validateLiveQueueSnapshot,parseActualCimOutput} from './commit_physics_layout_sources.mjs';

export const ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
export const MATERIAL=path.resolve('tmp/physics_courseware_layout_revision_20261024/amendments/A02_p013_20261025');
export const CANDIDATE_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024/candidates/a02-p013-amended-001/A02');
export const BASE_PDF='0fffdfc109f0a03bf263dfac5e0fb7873ab127c0e0e75861361559a37079e01d';
export const BASE_PLAN='5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09';
export const AMENDMENT_ID='physics-layout-a02-p013-20261025';
const LIVE_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const OLD_LAYOUT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
const CORE=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
const HASH=/^[0-9a-f]{64}$/;
const need=(yes,message)=>{if(!yes)throw Error('A02 p13 source commit: '+message);};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const inside=(root,file)=>{const rel=path.relative(root,file);return rel!==''&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep);};

export function validateInvocation(args){
 const seen=new Set();let commit=false;
 for(const a of args){need(!seen.has(a),'duplicate argument');seen.add(a);need(['--preflight','--commit','--course=dawua','--lesson=2'].includes(a),'unknown/out-of-scope argument '+a);if(a==='--commit')commit=true;}
 need(!(seen.has('--preflight')&&commit),'mutually exclusive modes');
 if(commit)need(seen.has('--course=dawua')&&seen.has('--lesson=2'),'explicit exact A02 selector required');
 return {commit};
}
export function transactionSpec(revision){
 const m=revision?.manifest,l=revision?.lesson,c=revision?.newContext;
 need(c&&exact(c.root,ROOT)&&HASH.test(c.planSha256)&&m?.amendmentId===AMENDMENT_ID,'wrong fixed amendment');
 need(revision.baseRevision?.newContext?.planSha256===BASE_PLAN&&HASH.test(revision.manifestSha256),'wrong baseline plan/manifest');
 need(l?.courseId==='dawua'&&l.lessonNo===2&&l.course==='大学物理A'&&exact(l.workDirectory,path.join(ROOT,'dawua','lesson02')),'wrong A02 lesson/work');
 need(revision.baseLesson?.courseId==='dawua'&&revision.baseLesson?.lessonNo===2&&exact(revision.baseLesson.sourceDirectory,l.sourceDirectory),'foreign canonical source directory');
 need(same(m.deltaTargetPages,[13])&&same(m.carriedForwardTargets,[28])&&same(m.actualVisualResolutionTargets,[13,28]),'delta/carry-forward scope changed');
 const before=m.baselineSourceHashes,after=m.futureSourceHashes;
 for(const record of [before,after]){
  need(record&&same(Object.keys(record).sort(),CORE.slice().sort()),'exact five core records required');
  for(const name of CORE)need(exact(record[name]?.path,path.join(l.sourceDirectory,name))&&HASH.test(record[name]?.sha256),'foreign core mapping '+name);
 }
 need(before['lesson.pdf'].sha256===BASE_PDF&&after['lesson.pdf'].sha256!==BASE_PDF,'current p28-preserving baseline required');
 for(const name of CORE)if(name!=='lesson.pdf')need(same(before[name],after[name]),'non-PDF change refused');
 need(same(l.sourceHashes,after),'new lesson/source mapping mismatch');
 const candidate=m.candidate?.pdf;need(candidate&&exact(candidate.path,path.join(CANDIDATE_ROOT,'lesson.pdf'))&&candidate.sha256===after['lesson.pdf'].sha256,'exact reviewed candidate required');
 const work=l.workDirectory;
 const spec={sourceDirectory:l.sourceDirectory,source:after['lesson.pdf'].path,candidate,work,
  stage:path.join(l.sourceDirectory,'.lesson.a02p13-'+revision.manifestSha256.slice(0,12)+'.staging.pdf'),
  intent:path.join(work,'source_commit_journal','intent.json'),staged:path.join(work,'source_commit_journal','staged.json'),
  receipt:path.join(work,'source_commit_receipt.json'),lock:path.join(ROOT,'source_commit_A02_p013.lock.json'),
  baselineSourceHashes:before,futureSourceHashes:after,manifestSha256:revision.manifestSha256,newPlanSha256:c.planSha256};
 need(exact(m.sourceCommitReceiptFile,spec.receipt),'foreign receipt destination');
 return spec;
}
async function stat(io,p){try{return await io.lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function physicalDirectory(io,root,dir,{create=false}={}){
 need(exact(root,dir)||inside(root,dir),'directory outside boundary');
 const st=await io.lstat(root),real=await io.realpath(root);need(st.isDirectory()&&!st.isSymbolicLink(),'physical root required');
 let cur=root;for(const part of path.relative(root,dir).split(path.sep).filter(Boolean)){
  need(part!=='.'&&part!=='..','unsafe component');cur=path.join(cur,part);let s=await stat(io,cur);
  if(!s){if(!create)return false;await io.mkdir(cur);s=await io.lstat(cur);}
  need(s.isDirectory()&&!s.isSymbolicLink()&&await io.realpath(cur)===path.join(real,path.relative(root,cur)),'aliased parent');
 }return true;
}
async function regular(io,p,root){
 need(inside(root,p)&&await physicalDirectory(io,root,path.dirname(p)),'file boundary/parent changed');
 const s=await io.lstat(p);need(s.isFile()&&!s.isSymbolicLink()&&String(s.nlink)==='1'&&await io.realpath(p)===path.join(await io.realpath(root),path.relative(root,p)),'independent regular file required '+p);return s;
}
async function digest(io,p,root){await regular(io,p,root);return sha(await io.readFile(p));}
async function optionalJson(io,p){
 if(!await physicalDirectory(io,ROOT,path.dirname(p))||!await stat(io,p))return null;
 await regular(io,p,ROOT);const bytes=await io.readFile(p);return {path:p,sha256:sha(bytes),bytes,value:JSON.parse(bytes)};
}
async function exclusiveJson(io,p,value){
 need(!await stat(io,p),'immutable evidence already exists '+p);const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');
 const h=await io.open(p,'wx');try{await h.writeFile(bytes);await h.sync();}finally{await h.close();}
 need((await io.readFile(p)).equals(bytes),'durable evidence reread differs');await regular(io,p,ROOT);return {path:p,sha256:sha(bytes),bytes,value};
}
const identity=s=>({dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:s.size});
const bound=s=>({schemaVersion:1,amendmentId:AMENDMENT_ID,key:'dawua-02',courseId:'dawua',lessonNo:2,
 manifestSha256:s.manifestSha256,newPlanSha256:s.newPlanSha256,basePlanSha256:BASE_PLAN,
 baselineSourceHashes:s.baselineSourceHashes,futureSourceHashes:s.futureSourceHashes,onlyChangedCore:'lesson.pdf'});
function validateBound(v,s,kind){const b=bound(s);need(v&&v.kind===kind&&Object.entries(b).every(([k,value])=>same(v[k],value)),'foreign/mutated '+kind);}

export async function inspectA02(revision,{io=fs,verifyBaseline}={}){
 need(typeof verifyBaseline==='function','fresh complete amendment material guard required');
 const s=transactionSpec(revision),baselineCheck=await verifyBaseline(revision,{requireCommitted:false});
 need(baselineCheck?.ready===true,'complete amendment material guard did not explicitly pass');
 need(await digest(io,s.candidate.path,CANDIDATE_ROOT)===s.candidate.sha256,'candidate changed');
 const current=await digest(io,s.source,s.sourceDirectory),currentStatus=current===BASE_PDF?'baseline':current===s.candidate.sha256?'amended':'unknown';
 need(currentStatus!=='unknown','unknown canonical PDF; never overwrite');
 const intent=await optionalJson(io,s.intent),staged=await optionalJson(io,s.staged),receipt=await optionalJson(io,s.receipt),stageStat=await stat(io,s.stage);
 if(intent){validateBound(intent.value,s,'a02-p013-amendment-source-intent');need(typeof intent.value.token==='string'&&Number.isFinite(Date.parse(intent.value.createdAt)),'invalid owned intent');}
 if(staged){
  validateBound(staged.value,s,'a02-p013-amendment-source-staged');
  need(intent&&same(staged.value.intent,{path:intent.path,sha256:intent.sha256})&&staged.value.stageIdentity?.sha256===s.candidate.sha256,'stage lacks exact owned intent');
 }
 if(stageStat){
  need(intent&&currentStatus==='baseline','unowned stage or stage beside amended canonical');
  await regular(io,s.stage,s.sourceDirectory);need(await digest(io,s.stage,s.sourceDirectory)===s.candidate.sha256,'stage bytes changed');
  if(staged)need(same(identity(stageStat),(({sha256,...rest})=>rest)(staged.value.stageIdentity)),'staged inode/size changed');
 }
 if(currentStatus==='amended'){
  const currentStat=await regular(io,s.source,s.sourceDirectory);
  need(intent&&staged&&!stageStat&&same(identity(currentStat),(({sha256,...rest})=>rest)(staged.value.stageIdentity)),'unowned amended PDF or rename inode proof missing');
 }
 if(receipt){
  validateBound(receipt.value,s,'a02-p013-amendment-source-commit');
  need(currentStatus==='amended'&&receipt.value.committed===true&&receipt.value.actualCanonicalPdfSha256===current&&same(receipt.value.journal,{intent:{path:intent.path,sha256:intent.sha256},staged:{path:staged.path,sha256:staged.sha256}})&&same(receipt.value.stageIdentity,staged.value.stageIdentity)&&Number.isFinite(Date.parse(receipt.value.committedAt)),'invalid actual source receipt');
 }
 return {s,currentStatus,intent,staged,receipt,stageStat};
}
export async function commitA02(revision,{commit=false,io=fs,verifyBaseline,verifyQueueSafety,now=()=>new Date().toISOString()}={}){
 need(typeof commit==='boolean','explicit boolean commit required');let x=await inspectA02(revision,{io,verifyBaseline});
 if(!commit)return {mode:'read-only-preflight',committed:false,currentStatus:x.currentStatus,alreadyReceipted:!!x.receipt,publicWrites:0};
 need(typeof verifyQueueSafety==='function','fresh actual full CIM/queue guard required');await verifyQueueSafety();
 need(!await stat(io,path.join(OLD_LAYOUT_ROOT,'source_commit_A01_A04.lock.json')),'old source transaction is locked');
 need(!await stat(io,x.s.lock),'A02 source scope already locked; no stale lock stealing');
 const lock=await exclusiveJson(io,x.s.lock,{kind:'a02-p013-source-lock',pid:process.pid,token:crypto.randomUUID(),manifestSha256:x.s.manifestSha256,createdAt:now()});
 try{
  x=await inspectA02(revision,{io,verifyBaseline});
  if(x.receipt)return {mode:'actual-source-commit',committed:true,alreadyReceipted:true,receipt:{path:x.receipt.path,sha256:x.receipt.sha256}};
  await physicalDirectory(io,ROOT,path.dirname(x.s.intent),{create:true});
  if(!x.intent)await exclusiveJson(io,x.s.intent,{...bound(x.s),kind:'a02-p013-amendment-source-intent',token:crypto.randomUUID(),createdAt:now()});
  x=await inspectA02(revision,{io,verifyBaseline});
  if(x.currentStatus==='baseline'&&!x.stageStat){
   await io.copyFile(x.s.candidate.path,x.s.stage,constants.COPYFILE_EXCL);
   const h=await io.open(x.s.stage,'r+');try{await h.sync();}finally{await h.close();}
   const st=await regular(io,x.s.stage,x.s.sourceDirectory);need(String(st.dev)===String((await io.lstat(x.s.source)).dev),'stage filesystem differs');
  }
  x=await inspectA02(revision,{io,verifyBaseline});
  if(!x.staged){
   need(x.stageStat&&x.currentStatus==='baseline','missing recoverable stage');
   await exclusiveJson(io,x.s.staged,{...bound(x.s),kind:'a02-p013-amendment-source-staged',intent:{path:x.intent.path,sha256:x.intent.sha256},stagedAt:now(),stageIdentity:{...identity(x.stageStat),sha256:x.s.candidate.sha256}});
  }
  await verifyQueueSafety();x=await inspectA02(revision,{io,verifyBaseline});
  const recovered=x.currentStatus==='amended';
  if(!recovered){
   // No remove/copy-over fallback. A Windows sharing error preserves original.
   await io.rename(x.s.stage,x.s.source);x=await inspectA02(revision,{io,verifyBaseline});
   need(x.currentStatus==='amended','atomic rename not verified');
  }
  const receipt=await exclusiveJson(io,x.s.receipt,{...bound(x.s),kind:'a02-p013-amendment-source-commit',committed:true,committedAt:now(),journal:{intent:{path:x.intent.path,sha256:x.intent.sha256},staged:{path:x.staged.path,sha256:x.staged.sha256}},actualCanonicalPdfSha256:await digest(io,x.s.source,x.s.sourceDirectory),stageIdentity:x.staged.value.stageIdentity,recoveredAfterAtomicRename:recovered});
  await inspectA02(revision,{io,verifyBaseline});
  need((await verifyBaseline(revision,{requireCommitted:true}))?.ready===true,'post-commit baseline guard did not explicitly pass');
  return {mode:'actual-A02-only-source-commit',committed:true,onlyChangedCore:'lesson.pdf',receipt:{path:receipt.path,sha256:receipt.sha256},noNewVoiceOrAsrOrVisualApproval:true};
 }finally{
  need(await digest(io,lock.path,ROOT)===lock.sha256,'lock ownership changed; refusing removal');await io.unlink(lock.path);
 }
}
async function queryActualProcesses(){
 need(process.platform==='win32','actual full Windows CIM required');
 const command='[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new(); Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress';
 const raw=await new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,encoding:'buffer',maxBuffer:32*1024*1024,timeout:30000},(e,out,err)=>e?reject(Error(String(e)+' '+err)):resolve(out)));
 return parseActualCimOutput(raw);
}
export async function main(argv=process.argv.slice(2)){
 const args=validateInvocation(argv),{loadA02Amendment,verifyA02AmendmentBaseline}=await import('./prepare_physics_a02p13_amendment.mjs');
 const revision=await loadA02Amendment();let lastQueueSafety=null;
 const verifyQueueSafety=async()=>{
  const {loadFixedDeferral}=await import('./physics_a06_cap_deferral.mjs'),fixed=await loadFixedDeferral();
  need(fixed.lessons.length===34&&fixed.lessons.every(l=>l.courseId!=='dawua'||l.lessonNo!==2),'live queue includes A02');
  const states={},locks={};for(const phase of ['audio','video','asr']){
   states[phase]=JSON.parse(await fs.readFile(path.join(LIVE_ROOT,phase+'_after_a06_cap_state.json')));
   const f=path.join(LIVE_ROOT,phase+'_batch.lock.json');locks[phase]=await stat(fs,f)?JSON.parse(await fs.readFile(f)):null;
  }
  lastQueueSafety=validateLiveQueueSnapshot(await queryActualProcesses(),{states,locks,fixedManifestSha256:fixed.manifestSha256});
 };
 return {...await commitA02(revision,{commit:args.commit,verifyBaseline:verifyA02AmendmentBaseline,verifyQueueSafety}),actualQueueSafety:lastQueueSafety};
}
if(path.resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))try{console.log(JSON.stringify(await main()));}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

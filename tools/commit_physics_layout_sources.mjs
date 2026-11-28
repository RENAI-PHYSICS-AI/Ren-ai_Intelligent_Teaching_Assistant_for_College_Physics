// Narrow PDF-only source transaction. Import/default invocation are read-only.
// This module never starts/stops a worker, calls TTS, renders, or publishes.
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {TextDecoder} from 'node:util';

export const REVISION_ID='physics-layout-only-20261024';
export const NEW_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const OLD_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const MATERIAL_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
export const OLD_PLAN_SHA='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
export const AUTH_SHA='6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8';
export const BACKUP_SHA='bdb01aee0bb7b5fc8ff812dce0710273df07c58e81055b089766b448d6341d0d';
export const CORE_NAMES=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
const FOUR=[1,2,3,4],PAGES={1:[14,16,28],2:[28],3:[7,10,17],4:[19]};
const PDF='lesson.pdf',HASH=/^[0-9a-f]{64}$/;
const fail=m=>{throw Error('Layout source commit: '+m);};
const need=(c,m)=>{if(!c)fail(m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const validTime=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const exact=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const within=(root,file)=>{const r=path.relative(root,file);return r!==''&&r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r);};

export function validateInvocation(argv){
 need(Array.isArray(argv),'arguments must be an array');
 const seen=new Set(),out={commit:false,course:'dawua',lessons:FOUR.slice()};
 for(const arg of argv){
  need(typeof arg==='string','non-string argument');
  const k=arg.split('=')[0];need(!seen.has(k),'duplicate argument '+k);seen.add(k);
  if(arg==='--commit')out.commit=true;
  else if(arg==='--preflight'){}
  else if(arg==='--course=dawua'){}
  else if(arg==='--lessons=1,2,3,4'){}
  else fail('only the exact first four A lessons are implemented; all other source commits are refused until complete CIM/phase/durable-lock safety is implemented: '+arg);
 }
 need(!(seen.has('--commit')&&seen.has('--preflight')),'commit and preflight are mutually exclusive');
 if(out.commit)need(seen.has('--course')&&seen.has('--lessons'),'actual commit requires explicit --commit --course=dawua --lessons=1,2,3,4');
 return out;
}

const EXPECTED_34=[...Array.from({length:14},(_,i)=>`dawua-${String(i+7).padStart(2,'0')}`),...Array.from({length:20},(_,i)=>`dawub-${String(i+1).padStart(2,'0')}`)];
const PHASES=['audio','video','asr'];
const PYTHON='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
// Narrow Windows command tokenization. These fixed invocations contain no
// embedded quotes, escaped quote syntax, or arbitrary shell command strings.
function commandTokens(line){
 need(typeof line==='string'&&line.length>0&&!/[\r\n\0]/u.test(line),'missing/unsafe complete CIM command line');
 const out=[];let i=0;
 while(i<line.length){while(/\s/u.test(line[i]||''))i++;if(i===line.length)break;
  if(line[i]==='"'){const end=line.indexOf('"',i+1);need(end>i+1&&(end===line.length-1||/\s/u.test(line[end+1])),'unsupported quoted CIM command');out.push(line.slice(i+1,end));i=end+1;}
  else{let end=i;while(end<line.length&&!/\s/u.test(line[end]))end++;const s=line.slice(i,end);need(!s.includes('"'),'unsupported embedded CIM quote');out.push(s);i=end;}
 }
 return out;
}
const idOf=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
// Pure interpretation of an actual full CIM snapshot and durable checkpoint
// evidence. Video/ASR must be in a natural idle/waiting window, not merely an
// encoder whose command happens to contain a selected work-directory string.
// Unknown/uninspectable related families fail closed. No process is stopped.
export function validateLiveQueueSnapshot(processes,{states,locks,fixedManifestSha256,currentPid=process.pid,exe=process.execPath}={}){
 need(Array.isArray(processes)&&processes.length>0&&HASH.test(fixedManifestSha256),'complete actual CIM snapshot/fixed manifest required');
 const byPid=new Map();for(const p of processes){
  const exactSystemIdle=p.ProcessId===0&&p.ParentProcessId===0&&p.Name==='System Idle Process'&&p.ExecutablePath===null&&p.CommandLine===null;
  need(Number.isInteger(p.ProcessId)&&(p.ProcessId>0||exactSystemIdle)&&Number.isInteger(p.ParentProcessId)&&p.ParentProcessId>=0&&typeof p.Name==='string'&&!byPid.has(p.ProcessId),'malformed/duplicate CIM identity');byPid.set(p.ProcessId,p);
 }
 const allowed=new Set([currentPid]),controllers=[],proxies=[],helpers=[];
 for(const phase of PHASES){
  const s=states?.[phase];need(s&&s.phase===phase&&s.root===OLD_ROOT&&s.planSha256===OLD_PLAN_SHA&&s.continuationId==='physics-after-known-a06-cap-20261024'&&s.deferralManifestSha256===fixedManifestSha256&&same(s.selectedLessonKeys,EXPECTED_34)&&same(s.deferredLessonKeys,['dawua-06'])&&Number.isInteger(s.pid)&&s.pid>0&&typeof s.token==='string'&&s.token.length>=16,'phase checkpoint is not exact fixed34 '+phase);
  need(Object.keys(s.lessons||{}).every(k=>EXPECTED_34.includes(k))&&(!s.currentKey||EXPECTED_34.includes(s.currentKey)),'phase contains excluded lesson');
  const owner=byPid.get(s.pid),lock=locks?.[phase];
  if(phase!=='audio')need(!s.activeChildPid&&!lock?.activeChildPid&&['running','waiting_for_approved_inputs','selected_34_lessons_stage_complete_a06_still_deferred','stopped_after_current_job'].includes(s.status),'first-four source commit requires a natural video/ASR idle window with no durable/render/recognition child');
  if(owner){
   need(lock&&lock.pid===s.pid&&lock.token===s.token&&lock.phase===phase&&lock.root===OLD_ROOT&&lock.planSha256===OLD_PLAN_SHA&&lock.continuationId===s.continuationId&&lock.deferralManifestSha256===fixedManifestSha256&&same(lock.selectedLessonKeys,EXPECTED_34),'live phase lacks matching durable ownership lock');
   const t=commandTokens(owner.CommandLine);need(owner.Name.toLowerCase()==='node.exe'&&exact(owner.ExecutablePath,exe)&&exact(t[0],exe)&&t.length===3&&[path.resolve('tools/run_physics_after_a06_cap_batch.mjs'),'tools/run_physics_after_a06_cap_batch.mjs','tools\\run_physics_after_a06_cap_batch.mjs'].includes(t[1])&&t[2]==='--phase='+phase,'live PID is not exact known fixed34 controller');
   allowed.add(owner.ProcessId);controllers.push(owner.ProcessId);
  }else if(lock){need(lock.pid===s.pid&&lock.token===s.token&&!byPid.has(lock.activeChildPid),'dead-parent phase still has a live or foreign durable child');}
  if(s.activeChildPid){
   need(owner&&lock&&lock.activeChildPid===s.activeChildPid&&s.activeChildLesson&&EXPECTED_34.includes(idOf(s.activeChildLesson)),'live durable proxy is not exact fixed34 scope');
   const proxy=byPid.get(s.activeChildPid);need(proxy&&proxy.ParentProcessId===s.pid,'missing/misparented durable proxy');
   const pt=commandTokens(proxy.CommandLine);need(proxy.Name.toLowerCase()==='node.exe'&&exact(proxy.ExecutablePath,exe)&&exact(pt[0],exe)&&same(pt.slice(1),[path.resolve('tools/run_full_physics_course_batch.mjs'),'--internal-child']),'durable child is not fixed proxy');
   allowed.add(proxy.ProcessId);proxies.push(proxy.ProcessId);
   const work=path.join(OLD_ROOT,s.activeChildLesson.courseId,'lesson'+String(s.activeChildLesson.lessonNo).padStart(2,'0'));
   const calls={audio:{'synthesize_physics_narration.mjs':[path.join(work,'script.json')],'align_physics_lesson_captions.mjs':[work]},video:{'mux_physics_full_lesson_video.mjs':[work]},asr:{'verify_full_lesson_local_asr.py':['--work',work,'--all-completed','--threads','4']}};
   const argv=calls[phase]?.[s.activeChildTool];need(argv,'unknown durable helper tool');
   for(const child of processes.filter(p=>p.ParentProcessId===proxy.ProcessId)){
    const ct=commandTokens(child.CommandLine),binary=s.activeChildTool.endsWith('.py')?PYTHON:exe;
    need(exact(child.ExecutablePath,binary)&&exact(ct[0],binary)&&same(ct.slice(1),[path.resolve('tools',s.activeChildTool),...argv]),'proxy has unknown helper/arguments');
    allowed.add(child.ProcessId);helpers.push(child.ProcessId);
    need(processes.every(p=>p.ParentProcessId!==child.ProcessId),'no nested helper/renderer child is accepted during first-four source commit');
   }
  }else need(!lock?.activeChildPid,'phase/lock durable child mismatch');
 }
 const related=/(?:physics|full_lesson|lesson-full\.mp4|大学物理)/iu;
 for(const p of processes){
  if(allowed.has(p.ProcessId))continue;
  if(/^(?:node|python|pythonw|ffmpeg|ffprobe|pdftoppm|mutool|chrome|msedge)(?:\.exe)?$/iu.test(p.Name)){
   need(typeof p.CommandLine==='string'&&p.CommandLine.trim().length>0&&typeof p.ExecutablePath==='string'&&path.isAbsolute(p.ExecutablePath),'uninspectable related executable family blocks commit: '+p.ProcessId+' '+p.Name);
   need(!/^ff(?:mpeg|probe)(?:\.exe)?$/iu.test(p.Name)&&!/^pdftoppm(?:\.exe)?$/iu.test(p.Name)&&!/^mutool(?:\.exe)?$/iu.test(p.Name),'an active renderer/probe blocks the required idle snapshot: '+p.ProcessId);
   if(related.test(p.CommandLine))fail('unknown related process blocks first-four PDF commit: '+p.ProcessId+' '+p.CommandLine);
  }
 }
 return {actualCimInspected:true,processCount:processes.length,fixed34ControllerPids:controllers,durableProxyPids:proxies,helperPids:helpers,excludedFirstFour:true,videoAndAsrIdleWindowRequired:true,noRendererOrAsrChildAccepted:true};
}

export function parseActualCimOutput(raw){
 need(Buffer.isBuffer(raw),'CIM output must be raw bytes, not a possibly lossy decoded string');
 let decoded;try{decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw);}catch{fail('complete CIM output is not valid UTF-8; refusing damaged process evidence');}
 const text=decoded.replace(/^\uFEFF/u,'');
 need(text.trim().length>0&&!text.includes('\uFFFD'),'empty/replacement-damaged CIM output');
 let parsed;try{parsed=JSON.parse(text);}catch{fail('complete CIM output is not valid JSON');}
 // JSON escapes can introduce replacement characters only after parsing;
 // inspect keys and nested values too, rather than accepting a damaged path.
 need(!JSON.stringify(parsed).includes('\uFFFD'),'replacement-damaged parsed CIM output');
 const rows=Array.isArray(parsed)?parsed:[parsed];
 need(rows.length>0&&rows.every(p=>p&&typeof p==='object'&&!Array.isArray(p)),'CIM JSON must contain a nonempty process object/array');
 return rows;
}
async function queryActualProcesses(){
 need(process.platform==='win32','actual Windows CIM safety is mandatory; unsupported platform cannot commit');
 const command='[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new(); Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress';
 const raw=await new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{windowsHide:true,encoding:'buffer',maxBuffer:32*1024*1024,timeout:30000},(error,stdout,stderr)=>error?reject(Error('Read-only full CIM audit failed: '+error+' '+stderr)):resolve(stdout)));
 return parseActualCimOutput(raw);
}

export function transactionPaths(revision,row){
 const no=String(row.lessonNo).padStart(2,'0'),work=path.join(NEW_ROOT,'dawua','lesson'+no);
 return {work,sourcePdf:path.join(row.sourceDirectory,PDF),
  stage:path.join(row.sourceDirectory,`.lesson.layout-${revision.manifestSha256.slice(0,12)}-dawua-${no}.staging.pdf`),
  journalDirectory:path.join(work,'source_commit_journal'),
  intent:path.join(work,'source_commit_journal','intent.json'),
  staged:path.join(work,'source_commit_journal','staged.json'),
  receipt:path.join(work,'source_commit_receipt.json'),
  lock:path.join(NEW_ROOT,'source_commit_A01_A04.lock.json')};
}

function requireRef(r,label){need(r&&typeof r.path==='string'&&path.isAbsolute(r.path)&&HASH.test(r.sha256),label+' needs an exact absolute path/SHA');}
export function validateRow(revision,row){
 need(revision&&exact(revision.oldContext?.root,OLD_ROOT)&&exact(revision.newContext?.root,NEW_ROOT),'wrong fixed old/new production roots');
 need(revision.oldContext.planSha256===OLD_PLAN_SHA&&HASH.test(revision.newContext.planSha256)&&HASH.test(revision.manifestSha256)&&HASH.test(revision.selectionSha256),'plan/manifest/selection hash missing');
 need(row?.courseId==='dawua'&&row.course==='大学物理A'&&FOUR.includes(row.lessonNo)&&row.key===`dawua-${String(row.lessonNo).padStart(2,'0')}`&&row.selected==='layout','only A01--04 layout rows are commit eligible');
 const old=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===row.lessonNo),fresh=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===row.lessonNo);
 need(old&&fresh&&exact(row.sourceDirectory,old.sourceDirectory)&&exact(fresh.sourceDirectory,old.sourceDirectory),'foreign canonical lesson identity');
 need(same(row.targetPages,PAGES[row.lessonNo]),'exact confirmed first-four target pages required');
 for(const rec of [row.oldSourceHashes,row.newSourceHashes]){
  need(rec&&same(Object.keys(rec).sort(),CORE_NAMES.slice().sort()),'exact five core keys required');
  for(const name of CORE_NAMES)need(exact(rec[name]?.path,path.join(row.sourceDirectory,name))&&HASH.test(rec[name]?.sha256),'foreign core file '+name);
 }
 need(same(row.oldSourceHashes,old.sourceHashes)&&same(row.newSourceHashes,fresh.sourceHashes),'manifest/plan five-core mapping differs');
 for(const name of CORE_NAMES)if(name!==PDF)need(same(row.oldSourceHashes[name],row.newSourceHashes[name]),'non-PDF core change forbidden');
 requireRef(row.candidatePdf,'candidate PDF');requireRef(row.backedUpOldPdf,'original PDF backup');requireRef(row.backup?.receipt,'backup receipt');
 need(row.candidatePdf.sha256===row.newSourceHashes[PDF].sha256&&row.candidatePdf.sha256!==row.oldSourceHashes[PDF].sha256,'candidate must equal a distinct future PDF SHA, not an actual-commit claim');
 need(row.backedUpOldPdf.sha256===row.oldSourceHashes[PDF].sha256&&exact(row.backedUpOldPdf.path,path.join(row.backup.backupDirectory,PDF)),'old PDF is not the exact independent backup');
 need(exact(row.backup.receipt.path,path.join(MATERIAL_ROOT,'BACKUP_RECEIPT.json'))&&row.backup.receipt.sha256===BACKUP_SHA,'only the pinned first-four backup receipt is permitted');
 need(within(path.join(MATERIAL_ROOT,'candidates','original-svg-001'),row.candidatePdf.path)&&path.basename(row.candidatePdf.path)===PDF,'candidate escaped the reviewed first-four attempt');
 const p=transactionPaths(revision,row);
 need(exact(row.newWorkDirectory,p.work)&&exact(row.sourceCommitReceiptFile,p.receipt),'journal/receipt escaped exact new work');
 need(path.dirname(p.stage)===path.dirname(p.sourcePdf)&&p.stage!==p.sourcePdf,'staging must be a distinct same-directory file');
 for(const proof of [row.proof?.structuralReport,row.proof?.staticQa])requireRef(proof,'structural/static QA proof');
 return p;
}

async function maybeStat(io,file){try{return await io.lstat(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function physicalDirectory(io,root,directory,{create=false}={}){
 need(exact(directory,root)||within(root,directory),'directory escaped fixed boundary');
 const r=await io.lstat(root),realRoot=await io.realpath(root);
 need(r.isDirectory()&&!r.isSymbolicLink(),'fixed root must be a physical directory');
 let current=root;
 for(const part of path.relative(root,directory).split(path.sep).filter(Boolean)){
  need(part!=='.'&&part!=='..','unsafe directory component');current=path.join(current,part);
  let st=await maybeStat(io,current);
  if(!st){if(!create)return false;await io.mkdir(current);st=await io.lstat(current);}
  need(st.isDirectory()&&!st.isSymbolicLink()&&await io.realpath(current)===path.join(realRoot,path.relative(root,current)),'directory alias/reparse rejected');
 }
 return true;
}
async function regular(io,file,root){
 need(within(root,file),'file escaped fixed boundary');
 need(await physicalDirectory(io,root,path.dirname(file)),'missing physical parent');
 const st=await io.lstat(file),rootReal=await io.realpath(root);
 need(st.isFile()&&!st.isSymbolicLink()&&String(st.nlink)==='1'&&await io.realpath(file)===path.join(rootReal,path.relative(root,file)),'file is not independent regular nlink=1: '+file);
 return st;
}
async function digest(io,file,root){await regular(io,file,root);return sha(await io.readFile(file));}
async function refMatches(io,ref,root){requireRef(ref,'evidence');need(await digest(io,ref.path,root)===ref.sha256,'actual evidence SHA changed: '+ref.path);}
async function optionalJson(io,file){
 if(!(await physicalDirectory(io,NEW_ROOT,path.dirname(file))))return null;
 if(!(await maybeStat(io,file)))return null;
 await regular(io,file,NEW_ROOT);const bytes=await io.readFile(file);
 let value;try{value=JSON.parse(bytes);}catch{fail('malformed immutable transaction evidence '+file);}
 return {value,bytes,sha256:sha(bytes),path:file};
}
async function exclusiveJson(io,file,value){
 need(!(await maybeStat(io,file)),'never overwrite a journal/receipt: '+file);
 const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n'),handle=await io.open(file,'wx');
 try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}
 need((await io.readFile(file)).equals(bytes),'durable journal reread differs');
 await regular(io,file,NEW_ROOT);return {path:file,sha256:sha(bytes),value};
}
function safeRelative(relative){
 need(typeof relative==='string'&&relative.length>0&&!path.isAbsolute(relative),'unsafe material relative path');
 const parts=relative.replaceAll('\\','/').split('/');need(parts.every(x=>x&&x!=='.'&&x!=='..'),'unsafe material relative component');return path.join(...parts);
}
async function tree(io,root,directory=root){
 const out=[];
 for(const name of (await io.readdir(directory)).sort()){
  const file=path.join(directory,name),st=await io.lstat(file);need(!st.isSymbolicLink(),'material tree contains an alias');
  if(st.isDirectory())out.push(...await tree(io,root,file));else{await regular(io,file,root);out.push({relative:path.relative(root,file).replaceAll('\\','/'),bytes:st.size,sha256:sha(await io.readFile(file)),identity:String(st.dev)+':'+String(st.ino)});}
 }
 return out;
}
export function validateBackupReceipt(receipt,row){
 need(receipt.basePlanSha256===OLD_PLAN_SHA&&receipt.authorizationSha256===AUTH_SHA&&Array.isArray(receipt.lessons)&&receipt.lessons.length===4,'backup receipt identity differs');
 const matches=receipt.lessons.filter(x=>x.courseId===row.courseId&&x.lessonNo===row.lessonNo);need(matches.length===1,'duplicate/missing backup lesson');
 const b=matches[0];need(exact(b.source,row.sourceDirectory)&&exact(b.backup,row.backup.backupDirectory)&&exact(b.staging,row.backup.stagingDirectory)&&same(b.sourceHashes,row.oldSourceHashes),'manifest backup identity differs from pinned receipt');
 need(exact(b.backup,path.join(MATERIAL_ROOT,'backups','大学物理A',path.basename(row.sourceDirectory)))&&exact(b.staging,path.join(MATERIAL_ROOT,'staging','大学物理A',path.basename(row.sourceDirectory))),'foreign independent backup directory');
 need(Array.isArray(b.files)&&b.files.length>0,'empty material closure');
 const expected=b.files.map(x=>{need(HASH.test(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0,'invalid closure row');return {relative:safeRelative(x.relative).replaceAll('\\','/'),bytes:x.bytes,sha256:x.sha256};}).sort((a,z)=>a.relative.localeCompare(z.relative,'en'));
 need(new Set(expected.map(x=>x.relative)).size===expected.length,'duplicate closure paths');
 return {b,expected};
}
export async function verifyBackupClosures(revision,row,io=fs){
 await refMatches(io,row.backup.receipt,MATERIAL_ROOT);
 const {b,expected}=validateBackupReceipt(JSON.parse(await io.readFile(row.backup.receipt.path)),row);
 return verifyMaterialCopies(row,b,expected,io);
}
// Separately testable closure comparison; production reaches it only after the
// immutable receipt bytes and exact row have passed the pinned guards above.
export async function verifyMaterialCopies(row,b,expected,io=fs){
 const identities=new Set();
 for(const root of [b.backup,b.staging]){
  need(await physicalDirectory(io,MATERIAL_ROOT,root),'backup tree missing');const actual=await tree(io,root);
  const simple=actual.map(({identity,...x})=>x).sort((a,z)=>a.relative.localeCompare(z.relative,'en'));
  need(same(simple,expected),'independent backup/staging full closure changed');
  for(const x of actual){need(!identities.has(x.identity),'backup/staging inode alias');identities.add(x.identity);}
 }
 // Canonical folders may legitimately gain teaching-video deliverables, but no
 // byte of an original non-PDF material may change or disappear.
 for(const x of expected)if(x.relative!==PDF){const file=path.join(row.sourceDirectory,safeRelative(x.relative));await regular(io,file,row.sourceDirectory);need(sha(await io.readFile(file))===x.sha256&&(await io.lstat(file)).size===x.bytes,'original non-PDF material changed');}
 return {receipt:row.backup.receipt,materialFilesPerCopy:expected.length,independentBackupAndStagingExact:true};
}

// Kept as a single IO dependency so isolated in-memory tests can exercise the
// transaction protocol. The production CLI always supplies this exact function;
// no CLI argument, environment flag or stored JSON can replace these checks.
export async function verifyMaterialEvidence(revision,row,io=fs){
 await refMatches(io,{path:path.join(MATERIAL_ROOT,'USER_AUTHORIZATION.json'),sha256:AUTH_SHA},MATERIAL_ROOT);
 for(const ref of [row.candidatePdf,row.proof.structuralReport,row.proof.staticQa])await refMatches(io,ref,MATERIAL_ROOT);
 return verifyBackupClosures(revision,row,io);
}

function binding(revision,row,p){
 return {schemaVersion:1,revisionId:REVISION_ID,courseId:row.courseId,lessonNo:row.lessonNo,key:row.key,
  manifestSha256:revision.manifestSha256,newProductionPlanSha256:revision.newContext.planSha256,oldProductionPlanSha256:OLD_PLAN_SHA,
  authorizationSha256:AUTH_SHA,sourceDirectory:row.sourceDirectory,sourcePdfPath:p.sourcePdf,stagePath:p.stage,
  candidatePdf:row.candidatePdf,oldSourceHashes:row.oldSourceHashes,newSourceHashes:row.newSourceHashes,targetPages:row.targetPages};
}
function checkBound(saved,wanted,label,extraKeys){
 need(saved&&Object.keys(saved).length===Object.keys(wanted).length+extraKeys.length,label+' has foreign/missing fields');
 for(const [key,value]of Object.entries(wanted))need(same(saved[key],value),label+' binding changed: '+key);
 for(const key of extraKeys)need(Object.hasOwn(saved,key),label+' missing '+key);
}
function checkIntent(record,b){
 if(!record)return;checkBound(record.value,{...b,kind:'physics_layout_source_commit_intent'},'intent',['createdAt','token']);
 need(validTime(record.value.createdAt)&&/^[0-9a-f-]{36}$/.test(record.value.token),'invalid intent timestamp/token');
}
function checkStaged(record,b,intent){
 if(!record)return;need(intent,'staged evidence without intent');
 checkBound(record.value,{...b,kind:'physics_layout_source_commit_staged',intent:{path:intent.path,sha256:intent.sha256}},'staged',['stagedAt','stageIdentity']);
 const s=record.value.stageIdentity;need(validTime(record.value.stagedAt)&&s&&same(Object.keys(s).sort(),['bytes','dev','ino','nlink','sha256'].sort())&&s.nlink==='1'&&typeof s.dev==='string'&&typeof s.ino==='string'&&Number.isSafeInteger(s.bytes)&&s.bytes>0&&s.sha256===b.candidatePdf.sha256,'invalid exact staging identity');
}
function coreReceipt(revision,row,p,intent,staged){
 return {schemaVersion:1,kind:'physics_layout_source_commit',revisionId:REVISION_ID,courseId:row.courseId,lessonNo:row.lessonNo,key:row.key,
  manifestSha256:revision.manifestSha256,newProductionPlanSha256:revision.newContext.planSha256,oldProductionPlanSha256:OLD_PLAN_SHA,
  authorizationSha256:AUTH_SHA,sourceDirectory:row.sourceDirectory,sourcePdfPath:p.sourcePdf,candidatePdf:row.candidatePdf,
  oldSourceHashes:row.oldSourceHashes,newSourceHashes:row.newSourceHashes,onlyChangedCore:PDF,otherFourCoreUnchanged:true,committed:true,
  journal:{intent:{path:intent.path,sha256:intent.sha256},staged:{path:staged.path,sha256:staged.sha256}}};
}
async function inspectLesson(revision,row,io,verifyBaseline,verifyMaterials){
 const p=validateRow(revision,row);await verifyBaseline(revision,row);
 const backup=await verifyMaterials(revision,row,io);
 await physicalDirectory(io,row.sourceDirectory,row.sourceDirectory);
 const st=await regular(io,p.sourcePdf,row.sourceDirectory),current=sha(await io.readFile(p.sourcePdf));
 need(current===row.oldSourceHashes[PDF].sha256||current===row.newSourceHashes[PDF].sha256,'canonical PDF is neither exact old nor exact approved new');
 const status=current===row.oldSourceHashes[PDF].sha256?'old':'new',b=binding(revision,row,p);
 const intent=await optionalJson(io,p.intent),staged=await optionalJson(io,p.staged),receipt=await optionalJson(io,p.receipt);
 checkIntent(intent,b);checkStaged(staged,b,intent);
 const stageStat=await maybeStat(io,p.stage);
 if(stageStat){await regular(io,p.stage,row.sourceDirectory);need(intent&&sha(await io.readFile(p.stage))===row.candidatePdf.sha256,'foreign or changed same-directory stage');}
 if(staged&&stageStat)need(String(stageStat.dev)===staged.value.stageIdentity.dev&&String(stageStat.ino)===staged.value.stageIdentity.ino&&stageStat.size===staged.value.stageIdentity.bytes,'stage physical identity changed');
 if(status==='new'){
  need(intent&&staged&&!stageStat,'exact new canonical bytes require original intent/staged rename evidence, not merely a candidate SHA');
  need(String(st.dev)===staged.value.stageIdentity.dev&&String(st.ino)===staged.value.stageIdentity.ino&&st.size===staged.value.stageIdentity.bytes,'canonical new file is not the recorded atomic-renamed staging inode');
 }else need(!receipt&&(!staged||stageStat),'committed receipt rolled back or recorded stage disappeared');
 if(receipt){
  checkBound(receipt.value,coreReceipt(revision,row,p,intent,staged),'actual receipt',['committedAt','actualCanonicalPdfSha256','actualCanonicalBytes','stageIdentity','recoveredAfterAtomicRename']);
  need(status==='new'&&validTime(receipt.value.committedAt)&&receipt.value.actualCanonicalPdfSha256===current&&receipt.value.actualCanonicalBytes===st.size&&same(receipt.value.stageIdentity,staged.value.stageIdentity)&&typeof receipt.value.recoveredAfterAtomicRename==='boolean','actual receipt lacks canonical rename proof');
 }
 return {row,p,b,currentStatus:status,canonicalSha256:current,intent,staged,receipt,stageStat,backup};
}

export async function preflightFirstFour(revision,{io=fs,verifyBaseline,verifyMaterials=verifyMaterialEvidence}={}){
 need(typeof verifyBaseline==='function','a fresh strict layout baseline guard is mandatory');
 need(typeof verifyMaterials==='function','a strict material evidence guard is mandatory');
 need(Array.isArray(revision.manifest?.lessons)&&revision.manifest.lessons.length===56,'complete frozen 56-lesson manifest required');
 const rows=FOUR.map(n=>{const a=revision.manifest.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===n);need(a.length===1,'first-four manifest row missing/duplicate');return a[0];});
 const result=[];for(const row of rows)result.push(await inspectLesson(revision,row,io,verifyBaseline,verifyMaterials));
 return result;
}

async function takeLock(revision,io,isAlive,now){
 const file=path.join(NEW_ROOT,'source_commit_A01_A04.lock.json');
 await physicalDirectory(io,NEW_ROOT,NEW_ROOT);
 if(await maybeStat(io,file)){
  const saved=await optionalJson(io,file),v=saved.value;
  need(v?.schemaVersion===1&&v.kind==='first_four_pdf_source_commit_lock'&&v.manifestSha256===revision.manifestSha256&&same(v.keys,FOUR.map(n=>'dawua-0'+n))&&Number.isInteger(v.pid)&&v.pid>0&&validTime(v.createdAt)&&/^[0-9a-f-]{36}$/.test(v.token),'foreign/malformed source commit lock');
  need(!(await isAlive(v.pid)),'another source commit owner is alive');
  need(await digest(io,file,NEW_ROOT)===saved.sha256,'stale lock changed during ownership check');
  await io.unlink(file); // only this exact dead-owner private scope lock
 }
 const value={schemaVersion:1,kind:'first_four_pdf_source_commit_lock',manifestSha256:revision.manifestSha256,keys:FOUR.map(n=>'dawua-0'+n),pid:process.pid,createdAt:now(),token:crypto.randomUUID()};
 const saved=await exclusiveJson(io,file,value);return {...saved,file};
}
async function releaseLock(lock,io){
 const record=await optionalJson(io,lock.file);need(record&&record.sha256===lock.sha256,'scope lock ownership changed; not removing');await io.unlink(lock.file);
}

// The injected IO/guards make offline failure/recovery tests possible without
// touching production. The CLI always supplies the fixed real guard and fs.
export async function commitFirstFour(revision,{commit=false,io=fs,verifyBaseline,verifyMaterials=verifyMaterialEvidence,verifyQueueSafety,isAlive=async pid=>{try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}},now=()=>new Date().toISOString()}={}){
 need(typeof commit==='boolean','commit must be an explicit boolean, not a truthy stored value');
 let progress=await preflightFirstFour(revision,{io,verifyBaseline,verifyMaterials});
 if(!commit)return {mode:'read-only-preflight',committed:false,publicWrites:0,lessons:progress.map(x=>({key:x.row.key,currentStatus:x.currentStatus,actualCommitReceipted:!!x.receipt,recoverableRenamedWithoutReceipt:x.currentStatus==='new'&&!x.receipt}))};
 need(typeof verifyQueueSafety==='function','first-four live-queue exclusion guard is mandatory');await verifyQueueSafety(revision);
 const lock=await takeLock(revision,io,isAlive,now);
 try{
  progress=await preflightFirstFour(revision,{io,verifyBaseline,verifyMaterials});
  // Prepare ALL four independent same-directory stages before renaming any PDF.
  for(let i=0;i<progress.length;i++){
   let x=progress[i];if(x.receipt||x.currentStatus==='new')continue;
   await verifyQueueSafety(revision);x=await inspectLesson(revision,x.row,io,verifyBaseline,verifyMaterials);
   await physicalDirectory(io,NEW_ROOT,x.p.journalDirectory,{create:true});
   if(!x.intent)x.intent=await exclusiveJson(io,x.p.intent,{...x.b,kind:'physics_layout_source_commit_intent',createdAt:now(),token:crypto.randomUUID()});
   if(!x.stageStat){
    await refMatches(io,x.row.candidatePdf,MATERIAL_ROOT);
    await io.copyFile(x.row.candidatePdf.path,x.p.stage,constants.COPYFILE_EXCL);
    const handle=await io.open(x.p.stage,'r+');try{await handle.sync();}finally{await handle.close();}
   }
   const st=await regular(io,x.p.stage,x.row.sourceDirectory);need(String(st.dev)===String((await io.lstat(x.p.sourcePdf)).dev),'same-directory stage is not on target filesystem');
   need(sha(await io.readFile(x.p.stage))===x.row.candidatePdf.sha256,'staged PDF SHA differs');
   if(!x.staged)x.staged=await exclusiveJson(io,x.p.staged,{...x.b,kind:'physics_layout_source_commit_staged',intent:{path:x.intent.path,sha256:x.intent.sha256},stagedAt:now(),stageIdentity:{dev:String(st.dev),ino:String(st.ino),nlink:String(st.nlink),bytes:st.size,sha256:x.row.candidatePdf.sha256}});
   progress[i]=await inspectLesson(revision,x.row,io,verifyBaseline,verifyMaterials);
  }
  progress=await preflightFirstFour(revision,{io,verifyBaseline,verifyMaterials});
  need(progress.every(x=>x.receipt||x.currentStatus==='new'||x.staged&&x.stageStat),'all four verified stages must exist before the first rename');
  const committed=[];
  for(const prior of progress){
   await verifyQueueSafety(revision);let x=await inspectLesson(revision,prior.row,io,verifyBaseline,verifyMaterials);
   if(x.receipt){committed.push({key:x.row.key,path:x.p.receipt,sha256:x.receipt.sha256,alreadyReceipted:true});continue;}
   const recovered=x.currentStatus==='new';
   if(!recovered){
    // No unlink/delete/cross-directory move fallback is permitted. Windows
    // sharing/permission errors leave the original canonical file untouched.
    await io.rename(x.p.stage,x.p.sourcePdf);
    x=await inspectLesson(revision,x.row,io,verifyBaseline,verifyMaterials);
    need(x.currentStatus==='new','atomic rename did not produce exact approved bytes');
   }
   const st=await regular(io,x.p.sourcePdf,x.row.sourceDirectory);
   const receipt=await exclusiveJson(io,x.p.receipt,{...coreReceipt(revision,x.row,x.p,x.intent,x.staged),committedAt:now(),actualCanonicalPdfSha256:await digest(io,x.p.sourcePdf,x.row.sourceDirectory),actualCanonicalBytes:st.size,stageIdentity:x.staged.value.stageIdentity,recoveredAfterAtomicRename:recovered});
   await inspectLesson(revision,x.row,io,verifyBaseline,verifyMaterials);committed.push({key:x.row.key,path:receipt.path,sha256:receipt.sha256,alreadyReceipted:false});
  }
  await verifyQueueSafety(revision);await preflightFirstFour(revision,{io,verifyBaseline,verifyMaterials});
  return {mode:'actual-first-four-pdf-only-commit',committed:true,committedLessonCount:4,onlyChangedCore:PDF,receipts:committed,notACrossFileAtomicTransaction:true,noVideoOrHoldApproval:true};
 }finally{await releaseLock(lock,io);}
}

export async function main(argv=process.argv.slice(2)){
 const invocation=validateInvocation(argv);
 const {loadLayoutRevision,verifyLayoutLessonBaseline}=await import('./prepare_physics_layout_revision.mjs');
 const revision=await loadLayoutRevision(NEW_ROOT);
 const verifyBaseline=async(r,row)=>{
  const l=r.newContext.plan.lessons.find(x=>x.courseId===row.courseId&&x.lessonNo===row.lessonNo);
  const checked=await verifyLayoutLessonBaseline(r,l,{requireCommitted:false});
  need(checked.ready===true&&checked.row.key===row.key&&['old','new'].includes(checked.currentStatus),'strict baseline guard returned foreign/incomplete row');
 };
 let lastQueueSafety=null;
 const verifyQueueSafety=async()=>{
  const {loadFixedDeferral}=await import('./physics_a06_cap_deferral.mjs');
  const fixed=await loadFixedDeferral();
  need(fixed.context.planSha256===OLD_PLAN_SHA&&fixed.lessons.length===34&&fixed.lessons.every(x=>!(x.courseId==='dawua'&&FOUR.includes(x.lessonNo))),'old live queue is not the reviewed fixed34 range excluding A01--04');
  const states={},locks={};
  for(const phase of PHASES){
   const stateFile=path.join(OLD_ROOT,phase+'_after_a06_cap_state.json');
   await regular(fs,stateFile,OLD_ROOT);states[phase]=JSON.parse(await fs.readFile(stateFile));
   const lockFile=path.join(OLD_ROOT,phase+'_batch.lock.json');
   if(await maybeStat(fs,lockFile)){await regular(fs,lockFile,OLD_ROOT);locks[phase]=JSON.parse(await fs.readFile(lockFile));}else locks[phase]=null;
  }
  lastQueueSafety=validateLiveQueueSnapshot(await queryActualProcesses(),{states,locks,fixedManifestSha256:fixed.manifestSha256});
 };
 const result=await commitFirstFour(revision,{commit:invocation.commit,verifyBaseline,verifyMaterials:verifyMaterialEvidence,verifyQueueSafety});
 return {...result,actualQueueSafety:lastQueueSafety,queueSafetyNotPerformedInReadOnlyPreflight:!invocation.commit};
}
if(path.resolve(process.argv[1]||'')===path.resolve(fileURLToPath(import.meta.url)))try{console.log(JSON.stringify(await main()));}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

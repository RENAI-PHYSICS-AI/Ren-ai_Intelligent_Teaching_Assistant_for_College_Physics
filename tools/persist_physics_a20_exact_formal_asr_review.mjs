// UNUSED sole fixed A20 formal-file persistence. Imports are safe; no top-level I/O.
// Copies one already reviewed/pinned proposal, never authors passed semantics.
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import * as H from './prepare_physics_a20_formal_asr_proposal.mjs';
import {verifyAsrReport} from './full_physics_production_plan.mjs';
import {validateAsrReviewShape,verifyIndependentAsrReview} from './full_physics_publication_gate.mjs';

export const SELF=fileURLToPath(import.meta.url);
export const PROPOSAL=path.join(H.M,'audits/A20_STRICT_REVIEW_PROPOSAL_ACTUAL_BYTES_20261026_0837_001.json');
export const PROPOSAL_SHA='c7bcb38d396b4dff220a37f1e657e3e2f00ce3c0a40fa56d9972236ddacdeab7';
export const OUTPUT=H.FORMAL;
const HOLD=path.join(H.PI,H.WORK,'asr_review_hold.json'),KINDS=['work','small','staged','sourceClips','sourcePresentation'];
const OLD=path.join(H.M,'audits/INDEPENDENT_A20_ORIGINAL_DATA_AND_TEXT_REVIEW_BEFORE_STAGE_20261026_001.json'),OLD_SHA='bbab2498e556428c1820495e8c1103b5fef22996b8f9b982dd0421660ab6eb98';
const STAGE=path.join(H.M,'audits/A20_FIXED_52_BYTE_STAGE_ACTUAL_RESULT_20261026_0837_001.json'),STAGE_SHA='16c0ae306edb3f222819de38aa64ecff231a710133ce16f929746578dee65568';
const POST=path.join(H.M,'audits/INDEPENDENT_A20_52_COPY_POST_STAGE_DATA_AUDIT_20261026_001.json'),POST_SHA='0b71becf8931dbc7b694c4da9aa44c21d6f517e85fb70f1c2fe6a8bbe307f003';
const VOICE=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_20261022'),ASR=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_local_asr_20261023');
const PUBLIC=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
const ROOTS=[[H.PI,H.PI_REAL],[H.PI_REAL,H.PI_REAL],[H.M,H.M_REAL],[H.M_REAL,H.M_REAL],[VOICE,VOICE],[ASR,ASR],[PUBLIC,PUBLIC],[path.dirname(SELF),path.dirname(SELF)]];
const TOOL_PINS={
 'prepare_physics_a20_formal_asr_proposal.mjs':'5301da07774b10daa4a2497ebdb14f377f22be0ffb43964fe1b0e3184e93b45f',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
 'full_physics_publication_gate.mjs':'1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c',
 'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04'
};
const sha=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(v,m)=>{if(!v)throw Error('Sole A20 formal persistence refused: '+m);};
const within=(r,p)=>{const s=path.relative(r,p);return !!s&&!s.startsWith('..')&&!path.isAbsolute(s);};
const native=s=>{need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n&&s.dev>0n&&s.ino>0n&&s.size>0n&&s.size<=BigInt(Number.MAX_SAFE_INTEGER),'independent positive native file');return {dev:String(s.dev),ino:String(s.ino),nlink:'1',mode:String(s.mode),bytes:Number(s.size),mtimeNs:String(s.mtimeNs)};};
const legacy=r=>[r.dev,r.ino,r.nlink,r.mode,r.bytes];
const absent=async(io,p)=>{try{await io.lstat(p);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}};
export function parseA20PersistenceArguments(args){need(Array.isArray(args)&&args.length===1&&args.every(a=>a==='--inspect'||a==='--create'),'only explicit fixed --inspect / --create; no selectors/force/resume');return args[0];}

// Only a pure projection rule. Runtime supplies records obtained AFTER its own
// successful COPYFILE_EXCL, and re-hashes the owned output before/after capture.
export function projectA20OwnedFormalNames(directory,names,owned,current){
 need(Array.isArray(names)&&names.every(n=>typeof n==='string')&&new Set(names).size===names.length,'invalid directory names');
 if(path.resolve(directory)!==path.dirname(OUTPUT))return names.slice();
 need(owned?.path===path.join(H.PI_REAL,H.WORK,'asr_review_full.json')&&owned.sha256===PROPOSAL_SHA&&owned.real===path.join(H.PI_REAL,H.WORK,'asr_review_full.json')&&owned.nlink==='1'&&/^[1-9][0-9]*$/u.test(owned.dev)&&/^[1-9][0-9]*$/u.test(owned.ino)&&owned.bytes===28753&&same(owned,current),'sole output raw/native ownership differs');
 need(names.filter(n=>n==='asr_review_full.json').length===1,'exact owned output name absent/duplicate');
 return names.filter(n=>n!=='asr_review_full.json');
}
export function makeA20PersistenceReader(io=fs){
 const files=new Map(),parents=new Map();
 async function directory(p,real){const s=await io.lstat(p,{bigint:true});need(s.isDirectory()&&!s.isSymbolicLink()&&s.dev>0n&&s.ino>0n&&s.nlink===1n&&await io.realpath(p)===real,'parent alias: '+p);const id={real,dev:String(s.dev),ino:String(s.ino),nlink:'1'};need(!parents.has(p)||same(parents.get(p),id),'owned parent changed: '+p);parents.set(p,id);}
 async function parentChain(file){const pair=ROOTS.find(([r])=>within(r,file));need(pair,'unknown fixed root: '+file);const[root,physical]=pair;await directory(root,physical);let p=root;for(const n of path.relative(root,path.dirname(file)).split(path.sep).filter(Boolean)){p=path.join(p,n);await directory(p,path.join(physical,path.relative(root,p)));}return path.join(physical,path.relative(root,file));}
 async function read(file,pin,expectedNative){file=path.resolve(file);const real=await parentChain(file),a=native(await io.lstat(file,{bigint:true}));need(await io.realpath(file)===real,'file alias');if(expectedNative)need(same(legacy(a),expectedNative),'original recorded native identity changed');const b=await io.readFile(file),z=native(await io.lstat(file,{bigint:true}));need(same(a,z)&&b.length===a.bytes&&await io.realpath(file)===real,'raw/native read drift');const row={path:real,real,...a,sha256:sha(b)};need(!pin||row.sha256===pin,'fixed SHA differs: '+file);need(!files.has(real)||same(files.get(real),row),'tracked file changed');for(const old of files.values())need(old.path===real||old.dev!==row.dev||old.ino!==row.ino,'different files share native identity');files.set(real,row);return b;}
 async function recheck(rows){for(const r of rows)await read(r.path,r.sha256,legacy(r));for(const[p,r]of parents)await directory(p,r.real);return rows.map(r=>files.get(r.path));}
 return {files,parents,read,parentChain,recheck};
}
function tokens(s){need(typeof s==='string'&&s.trim()&&!/[\r\n\0]/u.test(s),'missing actual command');return s.match(/"[^"]+"|\S+/gu).map(t=>t.startsWith('"')?t.slice(1,-1):t);}
export const CIM_EXE=path.resolve('C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe');
export const CIM_COMMAND='[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new(); Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress';
export function parseA20PersistenceCimBytes(raw){need(Buffer.isBuffer(raw)&&raw.length>0,'actual CIM Buffer required');const ps=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw).replace(/^\uFEFF/u,''));need(Array.isArray(ps)&&!JSON.stringify(ps).includes('\uFFFD'),'invalid/replacement CIM bytes');return ps;}
export function validateA20PersistenceSnapshot(ps,{currentPid=process.pid,exe=process.execPath,mode,cimProbePid=null}){
 parseA20PersistenceArguments([mode]);need(Array.isArray(ps)&&ps.length>1,'full actual CIM array');const ids=new Set();for(const p of ps){const idle=p?.ProcessId===0&&p.ParentProcessId===0&&p.Name==='System Idle Process'&&p.ExecutablePath===null&&p.CommandLine===null;need(Number.isInteger(p.ProcessId)&&(p.ProcessId>0||idle)&&!ids.has(p.ProcessId)&&Number.isInteger(p.ParentProcessId)&&p.ParentProcessId>=0&&typeof p.Name==='string','malformed/duplicate CIM');ids.add(p.ProcessId);}
 const owner=ps.find(p=>p.ProcessId===currentPid),t=tokens(owner?.CommandLine);need(owner?.Name.toLowerCase()==='node.exe'&&typeof owner.ExecutablePath==='string'&&path.isAbsolute(owner.ExecutablePath)&&path.resolve(owner.ExecutablePath)===path.resolve(exe)&&t.length===3&&path.resolve(t[0])===path.resolve(exe)&&path.resolve(t[1])===SELF&&t[2]===mode,'only this exact fixed actor');
 const os=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
 for(const p of ps){if(p.ProcessId===currentPid)continue;if(p.ParentProcessId===currentPid){need(p.ProcessId===cimProbePid&&p.Name.toLowerCase()==='powershell.exe'&&os(p.ExecutablePath,CIM_EXE),'unknown actor child');const c=tokens(p.CommandLine);need(c.length===5&&os(c[0],CIM_EXE)&&same(c.slice(1),['-NoProfile','-NonInteractive','-Command',CIM_COMMAND]),'foreign CIM child');const children=ps.filter(v=>v.ParentProcessId===p.ProcessId),ch=path.resolve('C:/Windows/System32/conhost.exe');need(children.length<=1&&children.every(v=>v.Name==='conhost.exe'&&os(v.ExecutablePath,ch)&&v.ExecutablePath.toLowerCase()===ch.toLowerCase()&&same(tokens(v.CommandLine).map((x,i)=>i?x:x.toLowerCase()),[('\\\\??\\\\'+ch).replaceAll('\\\\','\\').toLowerCase(),'0x4'])&&!ps.some(d=>d.ParentProcessId===v.ProcessId)),'foreign CIM descendants');continue;}
  if(/^(?:node|python|pythonw|ffmpeg|ffprobe|pdftoppm|mutool|chrome|msedge)(?:\.exe)?$/iu.test(p.Name)){need(typeof p.CommandLine==='string'&&p.CommandLine.trim()&&typeof p.ExecutablePath==='string'&&path.isAbsolute(p.ExecutablePath),'unknown family command/path');need(!/^(?:ffmpeg|ffprobe|pdftoppm|mutool)(?:\.exe)?$/iu.test(p.Name),'active render/probe');need(!/(?:physics|full_lesson|lesson-full\.mp4|大学物理|dawua|dawub|qwen_teacher_voice_trial|run_.*voice|run_.*asr|run_full_dawu1_(?:audio|video|asr)_batch|mux_90minute|stage_a20_evidence)/iu.test(p.CommandLine),'related producer/helper process');}
 }
 return {actualCimInspected:true,processCount:ps.length,relatedProducers:0};
}
const LOCKS=[
 path.join(H.PI,'audio_batch.lock.json'),path.join(H.PI,'video_batch.lock.json'),path.join(H.PI,'asr_batch.lock.json'),path.join(VOICE,'qwen_voice_service.lock.json'),
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025/.complete_diagrams_release_index.lock.json'),
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025/complete_diagrams_index_write.lock.json'),
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025/a02p13_index_write.lock.json'),
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024/layout_index_write.lock.json'),path.join(H.PI,'index_write.lock.json'),
 path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024/source_commit_remaining34.lock.json')
];
async function actualSafety(mode){for(const p of LOCKS)need(await absent(fs,p),'existing lock; never steal');need(process.platform==='win32','actual Windows CIM required');let child;const raw=await new Promise((resolve,reject)=>{child=execFile(CIM_EXE,['-NoProfile','-NonInteractive','-Command',CIM_COMMAND],{windowsHide:true,encoding:'buffer',maxBuffer:32*1024*1024,timeout:30000},(e,out)=>e?reject(e):resolve(out));});const result=validateA20PersistenceSnapshot(parseA20PersistenceCimBytes(raw),{mode,cimProbePid:child.pid});for(const p of LOCKS)need(await absent(fs,p),'lock appeared');return {...result,checkedAt:new Date().toISOString(),locksAbsent:LOCKS};}

// RAM-friendly finite protocol only. Actual main supplies ALL the fixed guards;
// fixture callbacks cannot establish real evidence qualification.
export async function runA20SolePersistence(mode,{preflight,prewrite,copyExclusive,bindOwned,postflight}){
 parseA20PersistenceArguments([mode]);need([preflight,prewrite,copyExclusive,bindOwned,postflight].every(f=>typeof f==='function'),'all fixed guards required');
 const before=await preflight();if(mode==='--inspect')return {mode,status:'exact_A20_proposal_inspected_not_saved',before,formalWritten:false};
 await prewrite(before);await copyExclusive();const owned=await bindOwned();const after=await postflight(before,owned);
 return {mode,status:'exact_owned_A20_existing_proposal_bytes_saved_and_strictly_verified',formalWritten:true,owned,after};
}
export async function main(args=process.argv.slice(2)){
 const mode=parseA20PersistenceArguments(args),r=makeA20PersistenceReader(),json=async(p,h)=>JSON.parse(await r.read(p,h));
 need(await absent(fs,OUTPUT)&&await absent(fs,HOLD),'formal/hold exists; never adopt, overwrite or resume');
 await r.read(SELF);for(const[n,h]of Object.entries(TOOL_PINS))await r.read(path.join(path.dirname(SELF),n),h);
 const old=await json(OLD,OLD_SHA),stage=await json(STAGE,STAGE_SHA),post=await json(POST,POST_SHA),proposalBytes=await r.read(PROPOSAL,PROPOSAL_SHA);
 need(proposalBytes.length===28753,'fixed proposal size');
 const original=old.independentActualChecks.actualValidation,check=post.actualReadonlyVerification.result,att=stage.actualTools.stage.actualStage.copyAttestation;
 need(original.fileCount===249&&original.fileLedger.length===249&&stage.actualTools.stage.exitCode===0&&check.allAssertionsPassed===true&&check.filesTracked===303&&check.formalAndHoldStillAbsent===true,'fixed actual original/post-stage reports differ');
 H.validateA20CopyAttestation(att);
 const protected303=new Set([await fs.realpath(OLD),await fs.realpath(STAGE)]);
 for(const[file,h,...nativeId]of original.fileLedger){await r.read(file,h,nativeId);protected303.add(await fs.realpath(file));}
 const sourceJson=[],targetJson=[];
 for(let i=0;i<H.COPY_ROWS.length;i++){const[s,t,h,bytes]=H.COPY_ROWS[i],a=att[i],source=path.join(H.M,s),target=path.join(H.PI,H.IND,t),x=await r.read(source,h),y=await r.read(target,h),sr=r.files.get(await fs.realpath(source)),tr=r.files.get(await fs.realpath(target));need(x.equals(y)&&x.length===bytes&&a.sourceIdentity===sr.dev+':'+sr.ino&&a.targetIdentity===tr.dev+':'+tr.ino,'current52 raw/native attestation changed');protected303.add(tr.path);if(s.endsWith('.json')){sourceJson.push(JSON.parse(x));targetJson.push(JSON.parse(y));}}
 need(protected303.size===303,'original303 inventory boundary differs');H.assertA20RawHasNoSelectedExternalReferences(sourceJson);H.assertA20RawHasNoSelectedExternalReferences(targetJson);
 const plan=await json(path.join(H.PI,'production_plan.json'),H.PINS.plan),spec=await json(path.join(H.PI,H.WORK,'script.json'),H.PINS.script),context={root:H.PI,rootReal:H.PI_REAL,plan,planSha256:H.PINS.plan};
 const lesson=plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===20);need(lesson?.workDirectory===path.join(H.PI,H.WORK)&&same(spec.segments.map(s=>s.id),H.IDS),'exact87 original lesson');
 const asr=await verifyAsrReport(context,lesson,spec);asr.specSha256=H.PINS.script;
 need(asr.testedSegments===87&&asr.reportSha256===H.PINS.base&&asr.candidatesSha256===H.PINS.candidates&&same(asr.candidateSegmentIds,['p05-02']),'actual strict base ASR identity differs');
 validateAsrReviewShape(JSON.parse(proposalBytes),{context,lesson,spec,asr});
 const baselineNamespaces=Object.fromEntries(await Promise.all(KINDS.map(async k=>[k,await H.captureA20RecursiveInventory(k,{io:fs})])));
 for(const k of KINDS)need(baselineNamespaces[k].length===check.namespaces[k].entries&&sha(Buffer.from(JSON.stringify(baselineNamespaces[k])))===check.namespaces[k].digest,'post52 namespace changed '+k);
 const baselineFiles=[...r.files.values()];let owned=null;
 async function verifyOwned(){need(owned,'no owned output');await r.read(OUTPUT,PROPOSAL_SHA,legacy(owned));const current=r.files.get(owned.real);need(same(current,owned),'owned output changed');return current;}
 const capture=async()=>{const io=owned?{lstat:(...a)=>fs.lstat(...a),realpath:(...a)=>fs.realpath(...a),readdir:async d=>{const names=await fs.readdir(d);if(path.resolve(d)!==path.dirname(OUTPUT))return names;return projectA20OwnedFormalNames(d,names,owned,await verifyOwned());}}:fs;const sets=Object.fromEntries(await Promise.all(KINDS.map(async k=>[k,await H.captureA20RecursiveInventory(k,{io})])));if(owned)await verifyOwned();return sets;};
 const closing=async()=>H.finishA20FiniteClosure({baselineNamespaces,baselineFiles,captureNamespaces:capture,recheckFixedFiles:async()=>{const result=await r.recheck(baselineFiles);if(owned)await verifyOwned();need(await absent(fs,HOLD),'hold appeared; never remove');return result;}});
 const protocol=await runA20SolePersistence(mode,{
  preflight:async()=>{await closing();need(await absent(fs,OUTPUT)&&await absent(fs,HOLD),'formal/hold appeared');return {safety:await actualSafety(mode),protectedOriginalFiles:303,strictBaseSegments:87,coverageEvidence:59};},
  prewrite:async()=>{await closing();await actualSafety(mode);await r.read(PROPOSAL,PROPOSAL_SHA);await r.parentChain(OUTPUT);need(await absent(fs,OUTPUT)&&await absent(fs,HOLD),'formal/hold appeared before exclusive copy');},
  copyExclusive:()=>fs.copyFile(PROPOSAL,OUTPUT,constants.COPYFILE_EXCL),
  bindOwned:async()=>{const b=await r.read(OUTPUT,PROPOSAL_SHA);need(b.equals(proposalBytes),'copied proposal byte mismatch');owned=r.files.get(await fs.realpath(OUTPUT));need(owned.path===path.join(H.PI_REAL,H.WORK,'asr_review_full.json'),'owned output escaped');return owned;},
  postflight:async()=>{await verifyOwned();const verified=await verifyIndependentAsrReview(context,lesson,spec,asr);need(verified.sha256===PROPOSAL_SHA&&verified.file===OUTPUT,'unchanged strict saved ASR binding');const closed=await closing(),safety=await actualSafety(mode);await closing();return {unchangedStrictIndependentReviewVerified:true,coverageEvidence:verified.coverageEvidence.length,protectedOriginalFiles:303,finiteClosure:closed,safety};}
 });
 return {...protocol,key:'dawua-20',proposal:{path:PROPOSAL,sha256:PROPOSAL_SHA},formalPath:OUTPUT,proposalSemanticsAuthoredHere:false,sourceOrPublicWrites:0,ttsOrAsrInferenceCalls:0,sourceImportCertificateRenderPublicationCalled:false,crossFileAtomicityClaimed:false,limits:['Exact prior reviewed bytes only. Not new reading, listening, video visual acceptance or publication permission.','Failure retains any created output; no overwrite/adopt/resume/delete/hold rewrite path.']};
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(v=>console.log(JSON.stringify(v,null,2))).catch(e=>{console.error(e.stack);process.exitCode=1;});


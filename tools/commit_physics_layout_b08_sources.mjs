// UNUSED fixed B08 source-only authority adapter. No plan/voice/render/review/release writer.
// Reuses the frozen R34 transaction, never its main/currentRevision/A02 factory.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import * as old from './commit_physics_remaining_layout_sources.mjs';
import {loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,physicalRoot} from './prepare_physics_layout_revision.mjs';
import {validateCompleteSelection,validateCompleteCommitEvidence} from './prepare_physics_complete_diagrams_revision_v2.mjs';
import {inspectAudioBundle} from './reuse_physics_layout_audio.mjs';
import {PROFILE_PATH,PUBLIC_ROOT,CORE_NAMES,sha,same,loadProductionPlan} from './full_physics_production_plan.mjs';

export const SELF=fileURLToPath(import.meta.url);
const TOOLS=path.dirname(SELF),COMPLETE=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');
const A02=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
export const FIXED_KEY='dawub-08';
export const BLOCKED_SPECIALS=Object.freeze(['dawu2-01','dawub-01','dawub-02','dawua-11','dawua-12','dawua-15']);
export const NEW3_PLAN_SHA='8ab4fb59d9a34b3df690666b161e0af04d99e94a3210ead9f138e490847c2f61';
export const NEW3_MANIFEST_SHA='c81edb86bec3408db24b333c2f524adef4681424cc2d921726cf2dcf1bc8d4a8';
export const NEW3_SELECTION_SHA='1e52a89bff84b39fde4234060f52149d2663e1b92b91bb79c9d39d7a213cf385';
const TX={path:path.join(COMPLETE,'complete_diagrams_source_transaction.json'),sha256:'166bd130183209469b061992541667286057b6f0cf4a6ff1a5626d252b4239f3'};
const BARRIER={path:path.join(COMPLETE,'complete_diagrams_all_three_stages.json'),sha256:'8c5ce6c191a10a4c085488663ab25a05b7fdaabfca7893061c1c98095f7e88d9'};
const RECEIPT_SHAS={1:'a7067056c83ae368c91c75a09650e737aa942c90a3b20358c9e9a2bb8a3265a0',2:'ec237140db5909cb824e8eb8ee2e7653d58192273a97a5fd76cfae9e5443f2b3',4:'fcac0bc137a0ff2a9abdc6ae054c4ee9e734011c4a99b8db59fa480619c59e9f'};
const KEYS=['dawua-01','dawua-02','dawua-04'];
const SCRIPT_SHA='570a13bfe2235f249f4321ef048bc024f2ae16850063b965735de4dcaffb8d47';
const VOICE_SHA='38167d9e36bd4ff7fbaa449835d19f75a54b95240ea94c9a7ab03e336ceddedb';
export const DEPENDENCIES=Object.freeze({...old.TOOL_PINS,
 'commit_physics_remaining_layout_sources.mjs':'75ff0769821a39077d7b49e37e2cd2ad560b0eda73379a0be574c6aefd65cf0d',
 'prepare_physics_complete_diagrams_revision_v2.mjs':'ef20d9cb6b851b3d0a50870653d1be569f82a7236d2d0a1979242903870f30fc'});
const need=(v,m)=>{if(!v)throw Error('Fixed B08 source adapter: '+m);};
const jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const inside=(r,p)=>{const s=path.relative(r,p);return s!==''&&!s.startsWith('..')&&!path.isAbsolute(s);};
const ref=(p,h)=>({path:p,sha256:h}),key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const identity=(s,h)=>({dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:s.size,sha256:h});
const maybe=async p=>{try{return await fs.lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}};

export function parseB08Arguments(args){need(Array.isArray(args)&&args.length<=1&&args.every(a=>['--describe','--inspect','--commit'].includes(a)),'only fixed --describe/--inspect/--commit; no root/course/lesson/skip/force');return {mode:args[0]||'--describe',commit:args[0]==='--commit'};}
export function requireB08(row){need(row?.key===FIXED_KEY&&row.courseId==='dawub'&&row.lessonNo===8&&!BLOCKED_SPECIALS.includes(row.key)&&same(row.targetPages,[22,27])&&same(row.scopePages,Array.from({length:33},(_,i)=>i+1)),'only B08; six special lessons remain untouched/pending');return true;}
export function validateReloadedContexts(revision,current){
 for(const [name,root,planSha]of [['oldContext',old.OLD_ROOT,old.OLD_PLAN_SHA],['newContext',old.LAYOUT_ROOT,old.PLAN_SHA]]){
  const before=revision?.[name],after=current?.[name];need(before&&after&&at(before.root,root)&&at(after.root,root)&&before.planSha256===planSha&&after.planSha256===planSha,'fixed Pi/layout plan changed');
  need(before.profile&&before.inventory&&before.plan?.inventory&&same(before.plan.inventory,after.plan?.inventory)&&same(before.inventory,after.inventory)&&same(before.profile,after.profile),'current inventory/profile/reference binding changed');
 }
 return true;
}
export function validateAuthorityMetadata(r,{completePlan,manifest,baseSelection,selection}){
 need(r?.newContext?.planSha256===old.PLAN_SHA&&r.manifestSha256===old.MANIFEST_SHA&&r.selectionSha256===old.BASE_SELECTION_SHA&&at(r.newContext.root,old.LAYOUT_ROOT)&&r.oldContext?.planSha256===old.OLD_PLAN_SHA,'original layout context must remain exact');
 need(completePlan.lessons?.length===56&&manifest.rows?.length===3&&same(manifest.rows.map(x=>x.key),KEYS),'exact New3 full metadata');
 validateCompleteSelection(baseSelection,selection,NEW3_PLAN_SHA,NEW3_MANIFEST_SHA,manifest.rows);
 need(selection.lessons.length===r.selection.lessons.length&&selection.lessons.length===56,'whole56 selector');
 for(let i=0;i<56;i++){const s=selection.lessons[i],prior=r.selection.lessons[i];need(s.key===prior.key&&s.globalOrder===i+1,'selection order drift');if(!KEYS.includes(s.key))need(same(s,prior),'one of existing53 whole objects changed');}
 const row=r.manifest.lessons.find(x=>x.key===FIXED_KEY),lesson=r.newContext.plan.lessons.find(x=>key(x)===FIXED_KEY);requireB08(row);old.validateRemainingRow(r,row);
 const selected=selection.lessons.find(x=>x.key===FIXED_KEY);need(selected.selected==='layout'&&selected.selectedPlanSha256===old.PLAN_SHA&&at(selected.selectedRoot,old.LAYOUT_ROOT)&&at(selected.selectedWorkDirectory,lesson.workDirectory)&&same(selected.sourceHashes,row.newSourceHashes),'B08 selected identity/source/work changed');
 need(BLOCKED_SPECIALS.every(k=>same(selection.lessons.find(s=>s.key===k),r.selection.lessons.find(s=>s.key===k))),'six special selection objects changed');return {row,lesson};
}
export function validateOwnedNew3({manifest,row,transaction,barrier,receipt,intentRaw,stagedRaw,canonicalIdentity,stagePresent}){
 need(same(manifest.rows.map(x=>x.key),KEYS)&&KEYS.includes(row.key),'fixed three owned source rows');
 need(transaction.schemaVersion===1&&transaction.kind==='complete_diagrams_exact_three_source_transaction'&&transaction.newProductionPlanSha256===NEW3_PLAN_SHA&&transaction.manifestSha256===NEW3_MANIFEST_SHA&&transaction.selectionSha256===NEW3_SELECTION_SHA&&same(transaction.keys,KEYS),'transaction identity differs');
 need(barrier.kind==='complete_diagrams_all_three_stages'&&same(barrier.transaction,TX)&&same(barrier.files.map(f=>f.key),KEYS),'complete all-three stage barrier required');
 const work=path.join(COMPLETE,'dawua',`lesson${String(row.lessonNo).padStart(2,'0')}`),ir=ref(path.join(work,'source_commit_journal/intent.json'),sha(intentRaw)),sr=ref(path.join(work,'source_commit_journal/staged.json'),sha(stagedRaw)),f=barrier.files.find(f=>f.key===row.key);
 need(same(receipt.transaction,TX)&&same(receipt.allThreeStages,BARRIER)&&same(receipt.journal,{intent:ir,staged:sr})&&same(f.intent,ir)&&same(f.staged,sr)&&same(f.stageIdentity,receipt.stageIdentity),'receipt/immutable journal/barrier mismatch');
 validateCompleteCommitEvidence({revision:{rows:manifest.rows,manifestSha256:NEW3_MANIFEST_SHA,newContext:{planSha256:NEW3_PLAN_SHA}},row,receipt,intent:JSON.parse(intentRaw),staged:JSON.parse(stagedRaw),intentBytes:intentRaw,stagedBytes:stagedRaw,canonicalIdentity,stagePresent});return true;
}
export function validateB08AudioBundle(bundle){need(bundle?.voice?.status==='audio_complete'&&bundle.spec?.courseId==='dawub'&&bundle.spec.lessonNo===8&&bundle.spec.segments?.length===98&&bundle.rows?.length===98&&new Set(bundle.rows.map(x=>x.id)).size===98&&same(bundle.rows.map(x=>x.id),bundle.spec.segments.map(x=>x.id))&&sha(bundle.voiceBytes)===VOICE_SHA&&sha(bundle.oldSpec)===SCRIPT_SHA&&bundle.oldSpec.equals(bundle.newSpec)&&bundle.noNetworkCalls===true&&bundle.noNewInference===true&&bundle.noNewListening===true,'requires exact complete98 local byte/PCM bundle, never generate sound');return {ready:true,segments:98,sourceVoiceSha256:VOICE_SHA,scriptSha256:SCRIPT_SHA,remoteCalls:0};}

// Actual I/O begins only at explicit CLI invocation. No actual loader at import.
function stableReader(){const files=new Map(),dirs=new Map(),roots=[old.OLD_ROOT,old.LAYOUT_ROOT,old.EVIDENCE_ROOT,COMPLETE,A02,PUBLIC_ROOT,TOOLS];
 async function directory(p,expected){const st=await fs.lstat(p,{bigint:true}),real=await fs.realpath(p);need(st.isDirectory()&&!st.isSymbolicLink()&&at(real,expected),'directory alias');const r={dev:String(st.dev),ino:String(st.ino),real};need(!dirs.has(p)||same(dirs.get(p),r),'directory identity drift');dirs.set(p,r);}
 async function parents(p){const root=roots.find(r=>inside(r,p));need(root,'unknown source/evidence path');const physical=await physicalRoot(root);await directory(root,physical);let d=root;for(const n of path.relative(root,path.dirname(p)).split(path.sep).filter(Boolean)){d=path.join(d,n);await directory(d,path.join(physical,path.relative(root,d)));}}
 async function read(p,h){p=path.resolve(p);await parents(p);const a=await fs.lstat(p,{bigint:true});need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n,'file alias/hardlink');const real=await fs.realpath(p);need(real===path.join(await fs.realpath(path.dirname(p)),path.basename(p)),'file realpath');const b=await fs.readFile(p),z=await fs.lstat(p,{bigint:true}),id=s=>({dev:String(s.dev),ino:String(s.ino),bytes:Number(s.size),nlink:Number(s.nlink),mtimeNs:String(s.mtimeNs)});need(same(id(a),id(z))&&Number(a.size)===b.length,'read drift');const record={path:p,real,...id(a),sha256:sha(b)};need(!h||record.sha256===h,'expected hash differs');need(!files.has(p)||same(files.get(p),record),'stable source/evidence identity drift');files.set(p,record);return b;}
 async function finish(){for(const r of [...files.values()])await read(r.path,r.sha256);for(const [p,r]of [...dirs])await directory(p,r.real);}
 return {read,finish,files};
}
async function toolPins(reader){for(const[n,h]of Object.entries(DEPENDENCIES))await reader.read(path.join(TOOLS,n),h);await reader.read(SELF);}
async function authority(reader,r){
 await toolPins(reader);const readJson=async(p,h)=>JSON.parse(await reader.read(p,h));
 const completePlan=await readJson(path.join(COMPLETE,'production_plan.json'),NEW3_PLAN_SHA),manifest=await readJson(path.join(COMPLETE,'complete_diagrams_manifest.json'),NEW3_MANIFEST_SHA),baseSelection=await readJson(path.join(A02,'release_selection.json'),old.SELECTION_SHA),selection=await readJson(path.join(COMPLETE,'release_selection.json'),NEW3_SELECTION_SHA);
 validateAuthorityMetadata(r,{completePlan,manifest,baseSelection,selection});
 const transaction=await readJson(TX.path,TX.sha256),barrier=await readJson(BARRIER.path,BARRIER.sha256),owned=[];
 for(const row of manifest.rows){const w=path.join(COMPLETE,'dawua',`lesson${String(row.lessonNo).padStart(2,'0')}`),receiptPath=path.join(w,'source_commit_receipt.json');need(at(row.sourceCommitReceiptFile,receiptPath),'fixed New3 receipt path');const receiptRaw=await reader.read(receiptPath,RECEIPT_SHAS[row.lessonNo]),receipt=JSON.parse(receiptRaw),ir=path.join(w,'source_commit_journal/intent.json'),sr=path.join(w,'source_commit_journal/staged.json');
  need(at(receipt.journal?.intent?.path,ir)&&at(receipt.journal?.staged?.path,sr),'fixed journal paths');const intentRaw=await reader.read(ir,receipt.journal.intent.sha256),stagedRaw=await reader.read(sr,receipt.journal.staged.sha256);
  for(const name of CORE_NAMES)await reader.read(row.futureSourceHashes[name].path,row.futureSourceHashes[name].sha256);
  const pdf=row.futureSourceHashes['lesson.pdf'],record=reader.files.get(path.resolve(pdf.path)),stage=path.join(row.sourceDirectory,`.lesson.complete-diagrams-${NEW3_MANIFEST_SHA.slice(0,12)}-${row.key}.staging.pdf`),ci={dev:record.dev,ino:record.ino,nlink:String(record.nlink),bytes:record.bytes,sha256:record.sha256};
  validateOwnedNew3({manifest,row,transaction,barrier,receipt,intentRaw,stagedRaw,canonicalIdentity:ci,stagePresent:!!await maybe(stage)});owned.push({key:row.key,receipt:ref(receiptPath,sha(receiptRaw)),canonicalIdentity:ci});
 }
 await reader.finish();
 // Re-open actual immutable plans, their inventories, approved profile and
 // reference bytes at every authority barrier, without the old A02 factory.
 validateReloadedContexts(r,{oldContext:await loadProductionPlan(old.OLD_ROOT),newContext:await loadProductionPlan(old.LAYOUT_ROOT)});
 return {selection:ref(path.join(COMPLETE,'release_selection.json'),NEW3_SELECTION_SHA),transaction:TX,barrier:BARRIER,ownedNew3Sources:owned,sixSpecialsDenied:[...BLOCKED_SPECIALS]};
}
async function loadAuthority(reader){await toolPins(reader);const r=await loadLayoutRevision();need(r.newContext.planSha256===old.PLAN_SHA&&r.manifestSha256===old.MANIFEST_SHA,'exact original metadata');await authority(reader,r);const row=r.manifest.lessons.find(x=>x.key===FIXED_KEY);requireB08(row);return {r,row};}
async function retired(reader,r){await toolPins(reader);const file=path.join(old.OLD_ROOT,'a06_known_cap_deferral_manifest_v2.json');await reader.read(file,old.DEFERRAL_SHA);const {CAP_PINS}=await import('./physics_a06_cap_deferral.mjs'),history=[];for(const[rel,h]of Object.entries(CAP_PINS)){if(rel==='dawua/lesson06/voice_state.json')continue;const p=path.join(old.OLD_ROOT,rel);await reader.read(p,h);history.push(ref(p,h));}const states={},records=[];for(const phase of old.PHASES){const p=path.join(old.OLD_ROOT,phase+'_after_a06_cap_state.json'),b=await reader.read(p);states[phase]=JSON.parse(b);records.push(ref(p,sha(b)));}const assessment=old.assessRetirementStates(states),a=await authority(reader,r);return {...assessment,states,evidence:{sourceCommitTool:ref(SELF,sha(await reader.read(SELF))),frozenTransactionTool:ref(path.join(TOOLS,'commit_physics_remaining_layout_sources.mjs'),DEPENDENCIES['commit_physics_remaining_layout_sources.mjs']),deferralManifest:ref(file,old.DEFERRAL_SHA),terminalStates:records,retainedKnownCapHistory:history,oldPlanSha256:old.OLD_PLAN_SHA,Q34:old.Q34,R34:old.R34,currentSelectionAuthority:a}};}
function tokens(s){need(typeof s==='string'&&s.trim()&&!/[\r\n\0]/u.test(s),'uninspectable command');const out=[];let i=0;while(i<s.length){while(/\s/u.test(s[i]||''))i++;if(i===s.length)break;if(s[i]==='"'){const end=s.indexOf('"',i+1);need(end>i+1&&(end===s.length-1||/\s/u.test(s[end+1])),'unsupported quoted command');out.push(s.slice(i+1,end));i=end+1;}else{let end=i;while(end<s.length&&!/\s/u.test(s[end]))end++;const x=s.slice(i,end);need(!x.includes('"'),'embedded quote');out.push(x);i=end;}}return out;}
export function validateB08RetiredSnapshot(processes,{states,locks,currentPid=process.pid,exe=process.execPath,argv=process.argv.slice(1),cimProbePid=null}={}){
 need(old.assessRetirementStates(states).ready,'all exact Q34 stages must naturally finish');need(Array.isArray(processes)&&processes.length>0,'full actual CIM snapshot');need(locks&&same(Object.keys(locks).sort(),['audio','asr','service','video'].sort())&&Object.values(locks).every(x=>x===null),'phase/service locks block; never steal');
 const pids=new Map();for(const p of processes){const idle=p?.ProcessId===0&&p.ParentProcessId===0&&p.Name==='System Idle Process'&&p.ExecutablePath===null&&p.CommandLine===null;need(p&&Number.isInteger(p.ProcessId)&&(p.ProcessId>0||idle)&&Number.isInteger(p.ParentProcessId)&&p.ParentProcessId>=0&&typeof p.Name==='string'&&!pids.has(p.ProcessId),'invalid/duplicate PID');pids.set(p.ProcessId,p);}
 for(const s of Object.values(states))need(!pids.has(s.pid),'retired controller PID still present');
 const owner=pids.get(currentPid);need(owner?.Name.toLowerCase()==='node.exe'&&at(owner.ExecutablePath,exe)&&at(argv[0],SELF)&&same(argv.slice(1),['--commit']),'actual actor must be this fixed adapter --commit');const t=tokens(owner.CommandLine);need(at(t[0],exe)&&t.length===3&&at(path.resolve(t[1]),SELF)&&t[2]==='--commit','actual actor argv/SELF differs');
 const osExe=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
 for(const p of processes){if(p.ProcessId===currentPid)continue;if(p.ParentProcessId===currentPid){need(p.ProcessId===cimProbePid&&Number.isInteger(cimProbePid)&&cimProbePid>0&&p.Name.toLowerCase()==='powershell.exe'&&osExe(p.ExecutablePath,old.CIM_EXE),'unknown actor child');const a=tokens(p.CommandLine);need(a.length===5&&osExe(a[0],old.CIM_EXE)&&same(a.slice(1),['-NoProfile','-NonInteractive','-Command',old.CIM_COMMAND]),'unknown CIM command/descendant');
   // The exact read-only Windows CIM probe may own one console host (actual
   // 2026-10-25 probe 5332 -> conhost 19036). This is not a general child allowlist.
   const children=processes.filter(c=>c.ParentProcessId===p.ProcessId),conhost=path.resolve(process.env.SystemRoot||'C:/Windows','System32/conhost.exe');
   need(children.length<=1&&children.every(c=>{if(c.Name!=='conhost.exe'||typeof c.ExecutablePath!=='string'||c.ExecutablePath.toLowerCase()!==conhost.toLowerCase())return false;const ct=tokens(c.CommandLine);return ct.length===2&&ct[0].toLowerCase()===('\\??\\'+conhost).toLowerCase()&&ct[1]==='0x4'&&!processes.some(d=>d.ParentProcessId===c.ProcessId);}),'unknown CIM command/descendant');continue;}if(/^(?:node|python|pythonw|ffmpeg|ffprobe|pdftoppm|mutool|chrome|msedge)(?:\.exe)?$/iu.test(p.Name)){need(typeof p.CommandLine==='string'&&p.CommandLine.trim()&&typeof p.ExecutablePath==='string'&&path.isAbsolute(p.ExecutablePath),'unknown executable family cmd/path');need(!/^(?:ffmpeg|ffprobe|pdftoppm|mutool)(?:\.exe)?$/iu.test(p.Name),'renderer/probe blocks commit');need(!/(?:physics|full_lesson|lesson-full\.mp4|大学物理|dawua|dawub)/iu.test(p.CommandLine),'related live tool blocks commit');}}
 return {actualCimInspected:true,fixedB08ActorVerified:true,allThreeNaturalTerminals:true,noPhaseOrServiceLock:true,noLiveQueueOrRelatedRenderer:true,processCount:processes.length,processSnapshotSha256:sha(jb(processes)),checkedAt:new Date().toISOString()};
}
async function queueSafety(reader,r,retirement){
 const readLocks=async()=>{const locks={};for(const phase of old.PHASES)locks[phase]=await maybe(path.join(old.OLD_ROOT,phase+'_batch.lock.json'))?true:null;locks.service=await maybe(path.join(path.dirname(PROFILE_PATH),'qwen_voice_service.lock.json'))?true:null;return locks;};
 const locks=await readLocks();need(process.platform==='win32','actual Windows CIM required');let child;const bytes=await new Promise((resolve,reject)=>{child=execFile(old.CIM_EXE,['-NoProfile','-NonInteractive','-Command',old.CIM_COMMAND],{windowsHide:true,encoding:'buffer',maxBuffer:32*1024*1024,timeout:30000},(e,out,err)=>e?reject(Error(String(e)+' '+err)):resolve(out));});need(Number.isInteger(child.pid)&&child.pid>0,'CIM child identity');const current=await retired(reader,r);need(current.ready&&same(current.evidence,retirement.evidence)&&same(locks,await readLocks()),'retirement/authority/locks drift during CIM');return validateB08RetiredSnapshot(old.parseActualCimOutput(bytes),{states:retirement.states,locks,cimProbePid:child.pid});
}
export async function main(args=process.argv.slice(2)){
 const mode=parseB08Arguments(args);if(mode.mode==='--describe')return {kind:'unused_fixed_B08_source_only_adapter',fixedKey:FIXED_KEY,sixSpecialsDenied:BLOCKED_SPECIALS,productionContextCreated:false,actualIoCalled:false,sourceCommits:0};
 const reader=stableReader(),{r,row}=await loadAuthority(reader);requireB08(row);
 const options={commit:mode.commit,readRetirement:()=>retired(reader,r),verifyQueueSafety:x=>queueSafety(reader,r,x),verifyBaseline:async(rr,l)=>{need(rr===r,'foreign revision');requireB08(l);await authority(reader,r);const lesson=r.newContext.plan.lessons.find(x=>key(x)===FIXED_KEY),v=await verifyLayoutLessonBaseline(r,lesson,{requireCommitted:false});need(v.ready===true&&v.row.key===FIXED_KEY,'per-B08 material baseline');return v;},verifyMaterials:async(rr,l,io)=>{requireB08(l);return old.verifyRemainingMaterials(rr,l,io);},verifyAudio:async(rr,l)=>{need(rr===r,'foreign revision');requireB08(l);const oldLesson=r.oldContext.plan.lessons.find(x=>key(x)===FIXED_KEY),newLesson=r.newContext.plan.lessons.find(x=>key(x)===FIXED_KEY);await reader.read(path.join(oldLesson.workDirectory,'voice_state.json'),VOICE_SHA);await reader.read(path.join(oldLesson.workDirectory,'script.json'),SCRIPT_SHA);await reader.read(path.join(newLesson.workDirectory,'script.json'),SCRIPT_SHA);const bundle=await inspectAudioBundle({oldContext:r.oldContext,newContext:r.newContext,oldLesson,newLesson});const result=validateB08AudioBundle(bundle);for(const f of bundle.inputs)await reader.read(f.path,f.sha256);await reader.finish();return result;}};
 const result=await old.commitRemainingLesson(r,row,options);await authority(reader,r);await reader.finish();return {mode:mode.mode,key:FIXED_KEY,...result,sourceReady:result.committed===true||result.status==='already_committed_verified',transactionEligibilityOnly:result.ready===true&&!result.committed&&result.status!=='already_committed_verified',publicationReady:false,originalLayoutContextAndB08ReceiptSchemaRetained:true,all56SelectionObjectsRetained:true,sixSpecialsTouched:false,audioWritten:false,ttsCalls:0,renderOrReviewOrPublicationCalled:false,limits:['Source-only; inherited ready means transaction eligibility unless an owned commit is verified.','Current B08 hold resolution and published-index validation require the selected reviewed gates; this tool does not bypass them.','Finite byte/inode/hash samples and single-file owned rename, not a global atomic snapshot.']};
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.stack);process.exitCode=1;});

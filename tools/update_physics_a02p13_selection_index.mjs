// Fixed 55-original / one-A02-amendment indexes. Default is READ ONLY.
// Never publishes media, commits sources, starts inference/renderers, or creates
// review/pass records. Used legacy writer/gates remain byte-for-byte unchanged.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,hashFile} from './full_physics_production_plan.mjs';
import {verifyPublishedLesson} from './full_physics_publication_gate.mjs';
import {OLD_ROOT,LAYOUT_ROOT,loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,physicalRoot,writeIndependentFiles} from './prepare_physics_layout_revision.mjs';
import {AMENDMENT_ID,AMENDMENT_ROOT,MANIFEST_FILE,SELECTION_FILE,BASE_PLAN_SHA,BASE_MANIFEST_SHA,BASE_SELECTION_SHA,loadA02Amendment,verifyA02AmendmentBaseline} from './prepare_physics_a02p13_amendment.mjs';
import {INDEX_HEADER as LEGACY_HEADER,MARKER as LEGACY_MARKER,validateFixedSelection,makeTakeoverManifest as makeLegacyTakeover,validateLastIndexReceipt,verifyLastIndexReceiptEvidence} from './update_physics_layout_selection_index.mjs';

export const PLAN_SHA='7d57824def6495d0fc8fa4955519821b6b19801dd2b2528c3af6d20e3261f177';
export const MANIFEST_SHA='8c31fef5cb89560c6640abd9e9a47f6decb9adb8eeb219bd66dbc377fcccc0e5';
export const SELECTION_SHA='46d12cd6b1766982ba5c524111764198119840c227fcda3586c1af3ff471561d';
export const LEGACY_WRITER=path.resolve('tools/update_physics_layout_selection_index.mjs');
export const LEGACY_WRITER_SHA='1d9eb6486a79a99c21b1eb27146c3b45d0657bcd83978232fa78262f16de4fa6';
export const LEGACY_TAKEOVER_SHA='51b268663433617f0459edbddf423659b469c64be330d094b5a4a40db689da58';
export const MARKER='<!-- generated: physics-a02p13-selection-index-v1; fixed-original55-amendment1 -->';
export const HEADER=`${MARKER}\n<!-- selection-sha256: ${SELECTION_SHA}; plan-sha256: ${PLAN_SHA}; manifest-sha256: ${MANIFEST_SHA}; base-selection-sha256: ${BASE_SELECTION_SHA} -->\n`;
export const TAKEOVER_FILE=path.join(AMENDMENT_ROOT,'index_takeover_manifest.json');
const SELF=fileURLToPath(import.meta.url),jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o),ref=(p,h)=>({path:p,sha256:h});
const check=(v,m)=>{if(!v)throw Error('A02 fixed56 index: '+m);},at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b),hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/u.test(s);
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(s);
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`,isA02=l=>l.courseId==='dawua'&&l.lessonNo===2,clean=s=>String(s).replace(/[\r\n|]/gu,' ').trim();
const receiptPath=l=>path.join(l.workDirectory,'full_publication_receipt.json'),qualityPath=l=>path.join(l.workDirectory,'publication_quality_gate.json');
function decoded(b){let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{throw Error('A02 fixed56 index: invalid UTF8 bytes');}check(!s.includes('\uFFFD'),'replacement-damaged index bytes');return s;}
export function parseA02IndexArguments(args){check(Array.isArray(args)&&args.length<=1&&(!args.length||['--dry-run','--write','--init-takeover'].includes(args[0])),'only fixed default/--dry-run, --write or --init-takeover; no arbitrary root/override');return {mode:args[0]||'--dry-run'};}
export function validateA02FixedSelection(a){
 check(a?.newContext&&at(a.newContext.root,AMENDMENT_ROOT)&&a.newContext.planSha256===PLAN_SHA&&a.manifestSha256===MANIFEST_SHA&&a.selectionSha256===SELECTION_SHA&&a.manifest?.amendmentId===AMENDMENT_ID,'not exact initialized amendment');
 const b=validateFixedSelection(a.baseRevision);check(b.newContext.planSha256===BASE_PLAN_SHA&&b.manifestSha256===BASE_MANIFEST_SHA&&b.selectionSha256===BASE_SELECTION_SHA,'base selection differs');
 check(same(a.manifest.deltaTargetPages,[13])&&same(a.manifest.carriedForwardTargets,[28])&&same(a.manifest.actualVisualResolutionTargets,[13,28])&&same(a.lesson?.scopePages,Array.from({length:34},(_,i)=>i+1)),'A02 fixed delta/carry/whole-page scope differs');
 check(a.selection?.kind==='immutable_exact_56_a02_p013_additive_release_selection'&&a.selection.amendmentId===AMENDMENT_ID&&a.selection.newProductionPlanSha256===PLAN_SHA&&same(a.selection.manifest,ref(MANIFEST_FILE,MANIFEST_SHA))&&a.selection.baseReleaseSelection?.sha256===BASE_SELECTION_SHA&&a.selection.fallbackAllowed===false&&a.selection.lessons?.length===56&&a.newContext.plan.lessons?.length===56,'fixed56 header/shape/fallback differs');
 let counts={pi:0,layout:0,amendment:0};
 for(let i=0;i<56;i++){
  const old=b.selection.lessons[i],s=a.selection.lessons[i],l=a.newContext.plan.lessons[i];check(s.key===old.key&&s.globalOrder===i+1&&s.key===key(l),'selection order differs');
  if(isA02(s))check(same(s,{...clone(old),selected:'amendment',selectedRoot:AMENDMENT_ROOT,selectedPlanSha256:PLAN_SHA,selectedWorkDirectory:l.workDirectory,sourceHashes:clone(l.sourceHashes),sourceCommitRequired:true,upstreamHoldResolutionRequired:true})&&same(l,a.lesson)&&at(l.workDirectory,path.join(AMENDMENT_ROOT,'dawua','lesson02'))&&same(l.sourceHashes,a.manifest.futureSourceHashes),'A02 exact single override differs');
  else check(same(s,old),'one of55 original selection objects changed');
  check(Object.hasOwn(counts,s.selected),'unknown selection kind');counts[s.selected]++;
 }
 check(counts.pi===18&&counts.layout===37&&counts.amendment===1,'expected 18pi/37layout/oneA02');return a;
}
export function a02IndexDescriptors(a){validateA02FixedSelection(a);return [...COURSES.map(c=>({id:c.id,course:c.course,path:path.join(PUBLIC_ROOT,c.relativeDirectory,'教学视频_课次索引.md'),snapshotPath:path.join(AMENDMENT_ROOT,'index_takeover_snapshots',c.id+'.md')})),{id:'total',course:null,path:path.join(PUBLIC_ROOT,'大学物理2AB_教学视频总索引.md'),snapshotPath:path.join(AMENDMENT_ROOT,'index_takeover_snapshots','total.md')}];}
function selectedLesson(a,s,i){return s.selected==='amendment'?a.lesson:s.selected==='layout'?a.baseRevision.newContext.plan.lessons[i]:a.baseRevision.oldContext.plan.lessons[i];}
export function a02CompletedEntry(l,s,v){
 const r=v?.receipt,target=path.join(l.sourceDirectory,'教学视频');check(v?.ready===true||v?.ready&&typeof v.ready==='object'&&!Array.isArray(v.ready),'verifier did not explicitly return readiness');check(r?.status==='published'&&r.fullLessonVideoComplete===true&&r.course===l.course&&r.lessonNo===l.lessonNo&&r.lessonTitle===l.title&&same(r.scopePages,l.scopePages)&&at(r.target,target),'verifier did not return exact actual publication');
 const names=[r.outputStem+'.mp4',r.outputStem+'_配音.wav',r.outputStem+'_字幕.srt',r.outputStem+'_口播稿.md',r.outputStem+'_章节时间表.md'];check(typeof r.outputStem==='string'&&r.outputStem.trim()&&r.files?.length===5&&same(r.files.map(f=>path.basename(f.path)).sort(),names.sort()),'exact public five-file set required');
 for(const f of r.files)check(at(path.dirname(f.path),target)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'foreign public file');for(const n of CORE_NAMES)check(r.sourceHashes?.[n]===l.sourceHashes[n].sha256,'public source baseline differs from selected record');
 check(at(v.receiptPath,receiptPath(l))&&hash(v.receiptSha256)&&at(v.qualityPath,qualityPath(l))&&hash(v.qualitySha256)&&Number.isFinite(r.durationSeconds)&&r.durationSeconds>0,'receipt/quality identity/duration missing');
 return {courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,key:key(l),title:l.title,selected:s.selected,status:'已完成',pageCount:l.scopePages.length,durationSeconds:r.durationSeconds,video:r.files.find(f=>f.path.endsWith('.mp4')).path,chapters:r.files.find(f=>f.path.endsWith('_章节时间表.md')).path,receipt:ref(v.receiptPath,v.receiptSha256),quality:ref(v.qualityPath,v.qualitySha256),publicFiles:clone(r.files),sourceHashes:clone(l.sourceHashes),reason:s.selected==='amendment'?'A02追加修正版已实际提交、整课验收并发布；原声与原ASR传递证据和公开五文件已核验':s.selected==='layout'?'所选原版式修订版已实际发布并通过当前完整验收':'所选原pi验收版已实际发布并通过当前完整验收'};
}
const exists=async p=>{try{await fs.lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
export async function collectA02SelectionRows(a,{has=exists,verifyPi=verifyPublishedLesson,verifyLayout,verifyAmendment,legacyBaseline=verifyLayoutLessonBaseline,amendmentBaseline=verifyA02AmendmentBaseline}={}){
 validateA02FixedSelection(a);const rows=[];
 for(const [i,s]of a.selection.lessons.entries()){
  const l=selectedLesson(a,s,i),hasReceipt=await has(receiptPath(l)),hasQuality=await has(qualityPath(l));
  if(hasReceipt||hasQuality){
   check(hasReceipt&&hasQuality,'partial actual receipt/quality blocks whole index: '+key(l));let v;
   try{if(s.selected==='amendment')v=await (verifyAmendment||(await import('./full_physics_a02p13_publication_gate.mjs')).verifyPublishedA02Amendment)(a);else if(s.selected==='layout')v=await (verifyLayout||(await import('./full_physics_layout_publication_gate.mjs')).verifyPublishedLayoutLesson)(a.baseRevision,l);else v=await verifyPi(a.baseRevision.oldContext,l);}catch(e){throw Error('A02 fixed56 index: invalid actual selected publication '+key(l)+': '+e.message,{cause:e});}
   rows.push(a02CompletedEntry(l,s,v));continue;
  }
  let reason='等待整课视频、实际视觉与ASR证据验收及五文件真实发布；待审MP4或配音完成不计成片';
  if(s.selected!=='pi'){
   const b=s.selected==='amendment'?await amendmentBaseline(a,{requireCommitted:true}):await legacyBaseline(a.baseRevision,l,{requireCommitted:true});check(b&&typeof b.ready==='boolean','source guard must return explicit readiness');
   if(!b.ready)reason='所选修正版尚未完成精确源提交与全部验收；不回退旧片';else if(await has(path.join(l.workDirectory,'visual_review_hold.json')))reason='所选修正版仍待真实整课及逐缺口验收；保留原声，不回退旧片';else reason='所选修正版源已提交，等待完整新片、继承证据、实际验收和公开五文件';
  }
  rows.push({courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,key:key(l),title:l.title,selected:s.selected,status:'制作中',pageCount:l.scopePages.length,reason});
 }return rows;
}
export function assertA02NoCompletedRegression(rows,previous){for(const p of previous||[])check(rows.some(r=>r.key===p.key&&r.selected===p.selected&&r.status==='已完成'&&same(r.receipt,p.receipt)&&same(r.quality,p.quality)),'previous actually published selected lesson disappeared/changed');return true;}
export function renderA02Indexes(a,rows){
 const ds=a02IndexDescriptors(a);check(rows.length===56&&same(rows.map(r=>r.key),a.selection.lessons.map(s=>s.key)),'rows not exact fixed56 sequence');
 const duration=t=>{const n=Math.floor(t);return(n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0');},label=s=>s==='amendment'?'A02追加修订版':s==='layout'?'原版式修订版':'原pi验收版';
 const disclaimer='使用已确认的本人音色AI合成配音，不是90分钟课堂实录。ASR与字节覆盖不等于逐句听审；配音尚未逐句听审，字幕逐词语义对齐尚未核验。';
 const outputs=ds.slice(0,3).map(d=>{const group=rows.filter(r=>r.courseId===d.id),done=group.filter(r=>r.status==='已完成').length;let t=HEADER+`# ${d.course}：教学视频课次索引\n\n已完成${done}/${group.length}课。固定55课原选版、A02唯一追加修订；未完成不回退旧片。\n\n${disclaimer}\n\n| 课次 | 内容 | 选版 | 状态 | 时长 | 文件与进度 |\n|---:|---|:---:|:---:|:---:|---|\n`;for(const r of group)t+=`| ${String(r.lessonNo).padStart(2,'0')} | ${clean(r.title)} | ${label(r.selected)} | ${r.status} | ${r.status==='已完成'?duration(r.durationSeconds):'—'} | ${r.status==='已完成'?`[播放视频](<${r.video.replaceAll('\\','/')}>) · [章节时间表](<${r.chapters.replaceAll('\\','/')}>)`:clean(r.reason)} |\n`;return {...d,bytes:Buffer.from(t+'\n只统计当前所选版本的实际完整成片；原课件及已有分模块视频保留，分模块不计完整课次。\n'),completed:done,total:group.length};});
 let t=HEADER+`# 大学物理2、A、B：教学视频总索引\n\n已完成${rows.filter(r=>r.status==='已完成').length}/56课。固定37课原版式修订版、18课原pi验收版、1课A02追加修订版；缺少所选成品绝不回退。\n\n| 课程 | 完整成片 | 课次索引 |\n|---|:---:|---|\n`;for(const o of outputs)t+=`| ${o.course} | ${o.completed}/${o.total} | [按课次查看](<${o.path.replaceAll('\\','/')}>) |\n`;t+=`\n仅所选实际receipt、质量门、源和公开五文件当前核验通过才计完成。\n\n${disclaimer}\n`;outputs.push({...ds[3],bytes:Buffer.from(t),completed:rows.filter(r=>r.status==='已完成').length,total:56});return outputs;
}

export function makeA02Takeover(a,capture,toolSha){
 const ds=a02IndexDescriptors(a);check(hash(toolSha)&&capture&&hash(capture.receiptSha256)&&capture.receipt?.files?.length===4&&capture.prior.length===4,'incomplete actual legacy capture');
 check(capture.receiptSha256===sha(capture.receiptBytes)&&capture.receiptBytes.equals(jb(capture.receipt)),'legacy raw receipt must be canonical actual bytes');
 const entries=ds.map((d,i)=>{const old=capture.receipt.files[i],p=capture.prior[i];check(at(old.path,d.path)&&at(p.path,d.path)&&Buffer.isBuffer(p.bytes)&&sha(p.bytes)===old.sha256&&p.bytes.length===old.bytes&&decoded(p.bytes).startsWith(LEGACY_HEADER),'legacy current four files are not exact receipted bytes/header');return {...d,priorSha256:old.sha256,priorBytes:old.bytes,priorSnapshot:ref(d.snapshotPath,old.sha256)};});
 check(capture.staged&&hash(capture.staged.sha256)&&at(capture.staged.path,path.join(LAYOUT_ROOT,'index_runs',capture.receipt.token,'staged.json')),'legacy complete stage ledger missing');
 return {schemaVersion:1,kind:'fixed55_original_one_a02_amendment_index_takeover',amendmentId:AMENDMENT_ID,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,basePlanSha256:BASE_PLAN_SHA,baseManifestSha256:BASE_MANIFEST_SHA,baseSelectionSha256:BASE_SELECTION_SHA,oldWriter:ref(LEGACY_WRITER,LEGACY_WRITER_SHA),newWriter:ref(SELF,toolSha),oldMarker:LEGACY_MARKER,newMarker:MARKER,outputHeader:HEADER,legacyTakeover:ref(path.join(LAYOUT_ROOT,'index_takeover_manifest.json'),LEGACY_TAKEOVER_SHA),priorIndexReceipt:ref(path.join(LAYOUT_ROOT,'index_receipt.json'),capture.receiptSha256),priorReceiptSnapshot:ref(path.join(AMENDMENT_ROOT,'index_takeover_snapshots','index_receipt.json'),capture.receiptSha256),priorGenerationId:capture.receipt.generationId,priorToken:capture.receipt.token,priorOperation:clone(capture.receipt.operation),priorStageLedger:clone(capture.staged),priorCompletedLessons:clone(capture.receipt.completedLessons),entries,publicWrites:0,newApprovalsCreated:false};
}
async function maybe(root,p){try{return await readExactFile(root,p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function verifyLegacyEvidence(a){
 check(await hashFile(LEGACY_WRITER)===LEGACY_WRITER_SHA,'used legacy writer drift');
 const raw=await readExactFile(LAYOUT_ROOT,path.join(LAYOUT_ROOT,'index_takeover_manifest.json'),LEGACY_TAKEOVER_SHA),t=JSON.parse(raw),oldPrior=[];
 for(const d of t.entries)oldPrior.push({path:d.path,bytes:await readExactFile(LAYOUT_ROOT,d.snapshotPath,d.priorSha256)});
 check(raw.equals(jb(makeLegacyTakeover(a.baseRevision,oldPrior,LEGACY_WRITER_SHA))),'legacy takeover/selfpin/original snapshots drift');
 await readExactFile(path.resolve('tools'),t.oldWriter.path,t.oldWriter.sha256);
 const receiptBytes=await readExactFile(LAYOUT_ROOT,path.join(LAYOUT_ROOT,'index_receipt.json')),receipt=validateLastIndexReceipt(JSON.parse(receiptBytes),a.baseRevision,{sha256:LEGACY_TAKEOVER_SHA});await verifyLastIndexReceiptEvidence(receipt,receiptBytes);
 const stagedPath=path.join(LAYOUT_ROOT,'index_runs',receipt.token,'staged.json'),stageRaw=await readExactFile(LAYOUT_ROOT,stagedPath),ledger=JSON.parse(stageRaw);check(ledger.schemaVersion===1&&ledger.kind==='all_four_index_stages_complete'&&ledger.operationSha256===receipt.operation.sha256&&same(ledger.files?.map(f=>f.id),a02IndexDescriptors(a).map(d=>d.id)),'legacy complete staged ledger differs');for(const [i,d]of a02IndexDescriptors(a).entries()){const q=ledger.files.find(f=>f.id===d.id);check(q&&q.sha256===receipt.files[i].sha256&&q.bytes===receipt.files[i].bytes&&q.nlink==='1'&&typeof q.dev==='string'&&typeof q.ino==='string','legacy staged identity invalid');}
 check(!await exists(path.join(LAYOUT_ROOT,'index_pending.json')),'legacy index transaction pending; finish its exact journal first');
 return {receipt,receiptBytes,receiptSha256:sha(receiptBytes),staged:ref(stagedPath,sha(stageRaw)),stageLedger:ledger};
}
async function captureLegacyCurrent(a){const c=await verifyLegacyEvidence(a),prior=[];for(const d of a02IndexDescriptors(a)){const b=await readExactFile(PUBLIC_ROOT,d.path),s=await fs.lstat(d.path),w=c.stageLedger.files.find(f=>f.id===d.id);check(String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes,'legacy current index no longer exact staged inode');prior.push({path:d.path,bytes:b});}const manifest=makeA02Takeover(a,{...c,prior},await hashFile(SELF));check(await hashFile(path.join(LAYOUT_ROOT,'index_receipt.json'))===c.receiptSha256,'legacy generation changed while capture');return {manifest,raw:jb(manifest),sha256:sha(jb(manifest)),capture:{...c,prior},initialized:false};}
async function readTakeover(a,{draftAllowed=false}={}){
 const raw=await maybe(AMENDMENT_ROOT,TAKEOVER_FILE);if(!raw){check(draftAllowed,'explicit --init-takeover is required before writing');return captureLegacyCurrent(a);}
 const t=JSON.parse(raw),c=await verifyLegacyEvidence(a);check(c.receiptSha256===t.priorIndexReceipt?.sha256,'retired legacy latest receipt changed after takeover');
 check((await readExactFile(AMENDMENT_ROOT,t.priorReceiptSnapshot.path,t.priorReceiptSnapshot.sha256)).equals(c.receiptBytes),'captured actual legacy receipt snapshot changed');const prior=[];
 for(const d of a02IndexDescriptors(a))prior.push({path:d.path,bytes:await readExactFile(AMENDMENT_ROOT,d.snapshotPath)});
 const expected=makeA02Takeover(a,{...c,prior},await hashFile(SELF));check(raw.equals(jb(expected)),'new takeover/selfSHA/original four snapshots drift');return {manifest:t,raw,sha256:sha(raw),capture:{...c,prior},initialized:true};
}
export function validateA02IndexReceipt(r,a,takeover){
 const ds=a02IndexDescriptors(a);check(r?.schemaVersion===1&&r.kind==='actual_a02_fixed56_index_write'&&r.amendmentId===AMENDMENT_ID&&r.newPlanSha256===PLAN_SHA&&r.manifestSha256===MANIFEST_SHA&&r.selectionSha256===SELECTION_SHA&&r.takeoverManifestSha256===takeover.sha256&&r.actualIndexesWritten===true,'latest index receipt binding differs');
 check(hash(r.generationId)&&uuid(r.token)&&Number.isFinite(Date.parse(r.createdAt))&&r.files?.length===4&&Array.isArray(r.completedLessons)&&new Set(r.completedLessons.map(x=>x.key)).size===r.completedLessons.length,'invalid generation/completed ledger');
 for(const [i,d]of ds.entries()){const f=r.files[i];check(at(f.path,d.path)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&at(f.snapshot?.path,path.join(AMENDMENT_ROOT,'index_runs',r.token,d.id+'.md'))&&f.snapshot.sha256===f.sha256,'receipt output path/hash differs');}
 check(r.generationId===sha(jb(r.files.map((f,i)=>({id:ds[i].id,path:f.path,sha256:f.sha256}))))&&at(r.operation?.path,path.join(AMENDMENT_ROOT,'index_runs',r.token,'operation.json'))&&hash(r.operation.sha256),'receipt generation/operation differs');
 check(at(r.stagedLedger?.path,path.join(AMENDMENT_ROOT,'index_runs',r.token,'staged.json'))&&hash(r.stagedLedger.sha256),'receipt complete staged ledger path/hash missing');
 for(const v of r.completedLessons){const s=a.selection.lessons.find(s=>s.key===v.key);check(s&&s.selected===v.selected&&at(v.receipt?.path,path.join(s.selectedWorkDirectory,'full_publication_receipt.json'))&&hash(v.receipt.sha256)&&at(v.quality?.path,path.join(s.selectedWorkDirectory,'publication_quality_gate.json'))&&hash(v.quality.sha256),'receipt completed selection escaped exact root');}return r;
}
// Verify a PAST generation from its OWN immutable operation and snapshots.
// Never reconstruct it from today's rows/new rendered outputs. The readGuard
// seam permits pure fixtures; production retains exact physical-path checks.
export async function verifyA02LastIndexReceiptEvidence(r,raw,{amendment:a,takeover,readGuard=readExactFile}={}){
 validateA02IndexReceipt(r,a,takeover);check(Buffer.isBuffer(raw)&&raw.equals(jb(r)),'latest receipt is not canonical raw JSON');
 async function read(file,h){const b=await readGuard(AMENDMENT_ROOT,file,h);check(Buffer.isBuffer(b)&&sha(b)===h,'historical evidence raw SHA differs');return b;}
 const receiptSha=sha(raw),history=path.join(AMENDMENT_ROOT,'index_runs',r.token,'receipt.json');
 check((await read(path.join(AMENDMENT_ROOT,'index_receipt.json'),receiptSha)).equals(raw)&&(await read(history,receiptSha)).equals(raw),'latest receipt does not equal immutable actual history');
 const opRaw=await read(r.operation.path,r.operation.sha256),op=JSON.parse(opRaw),ds=a02IndexDescriptors(a);
 check(opRaw.equals(jb(op)),'historical operation is not canonical raw JSON');
 check(op.priorReceiptSha256===null||hash(op.priorReceiptSha256),'historical operation lacks prior receipt identity');
 check(Array.isArray(op.outputs)&&op.outputs.length===4,'historical operation needs exact four outputs');
 const expectedOutputs=ds.map((d,i)=>{const p=op.outputs[i],f=r.files[i];check(p&&p.id===d.id&&hash(p.previousSha256),'historical output ID/previous bytes differ');if(op.priorReceiptSha256===null)check(p.previousSha256===takeover.manifest.entries[i].priorSha256,'historical first generation did not start from captured old bytes');return {id:d.id,path:d.path,sha256:f.sha256,bytes:f.bytes,previousSha256:p.previousSha256,snapshotPath:f.snapshot.path,stagePath:d.path+'.a02p13-writing-'+r.token};});
 const expectedOp={schemaVersion:1,kind:'fixed55_one_a02_index_transaction',amendmentId:AMENDMENT_ID,token:r.token,generationId:r.generationId,createdAt:r.createdAt,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,priorReceiptSha256:op.priorReceiptSha256,outputs:expectedOutputs};
 check(same(op,expectedOp),'historical operation/receipt full binding differs');
 check(op.generationId===sha(jb(expectedOutputs.map(p=>({id:p.id,path:p.path,sha256:p.sha256})))),'historical operation generation differs');
 const expectedReceipt={schemaVersion:1,kind:'actual_a02_fixed56_index_write',amendmentId:AMENDMENT_ID,token:op.token,generationId:op.generationId,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,actualIndexesWritten:true,createdAt:op.createdAt,operation:ref(r.operation.path,sha(opRaw)),stagedLedger:ref(r.stagedLedger.path,r.stagedLedger.sha256),files:expectedOutputs.map(p=>({path:p.path,sha256:p.sha256,bytes:p.bytes,snapshot:ref(p.snapshotPath,p.sha256)})),completedLessons:r.completedLessons.map(v=>({key:v.key,selected:v.selected,receipt:ref(v.receipt.path,v.receipt.sha256),quality:ref(v.quality.path,v.quality.sha256)}))};
 check(same(r,expectedReceipt),'historical actual receipt contains unexpected/unbound fields');
 for(const f of r.files){const b=await read(f.snapshot.path,f.sha256);check(b.length===f.bytes&&decoded(b).startsWith(HEADER),'historical snapshot size/header differs');}
 const ledgerPath=r.stagedLedger.path,ledgerRaw=await read(ledgerPath,r.stagedLedger.sha256),ledger=JSON.parse(ledgerRaw);
 check(Buffer.isBuffer(ledgerRaw)&&ledgerRaw.equals(jb(ledger)),'historical stage ledger is not canonical raw JSON');
 check(ledger.schemaVersion===1&&ledger.kind==='all_four_a02_index_stages_complete'&&ledger.operationSha256===sha(opRaw)&&same(ledger.files?.map(v=>v.id),ds.map(d=>d.id)),'historical complete stage ledger binding differs');
 const expectedStageFiles=ds.map((d,i)=>{const p=ledger.files[i],f=r.files[i];check(typeof p.dev==='string'&&/^\d+$/u.test(p.dev)&&typeof p.ino==='string'&&/^\d+$/u.test(p.ino)&&p.nlink==='1'&&p.bytes===f.bytes&&p.sha256===f.sha256,'historical stage hash/bytes/independent inode fields differ');return {id:d.id,dev:p.dev,ino:p.ino,nlink:'1',bytes:f.bytes,sha256:f.sha256};});
 check(same(ledger,{schemaVersion:1,kind:'all_four_a02_index_stages_complete',operationSha256:sha(opRaw),files:expectedStageFiles}),'historical stage ledger contains unexpected/unbound fields');
 return {operation:op,operationRef:ref(r.operation.path,sha(opRaw)),stageLedger:ledger,stageLedgerRef:ref(ledgerPath,sha(ledgerRaw))};
}
async function lastReceipt(a,t){const raw=await maybe(AMENDMENT_ROOT,path.join(AMENDMENT_ROOT,'index_receipt.json'));if(!raw)return null;const r=validateA02IndexReceipt(JSON.parse(raw),a,t);await verifyA02LastIndexReceiptEvidence(r,raw,{amendment:a,takeover:t});return {value:r,raw,sha256:sha(raw)};}
export function assertA02IndexOwnership(current,d,{takeover,last,expectedBytes,operation}={}){
 check(Buffer.isBuffer(current),'missing public index; do not restore a deleted/user file');const h=sha(current),prior=takeover.manifest.entries.find(x=>x.id===d.id);check(prior&&at(prior.path,d.path),'foreign index output');
 if(operation){const p=operation.outputs.find(x=>x.id===d.id);check(p&&[p.previousSha256,p.sha256].includes(h),'current bytes not exact pending old/new');return h;}
 if(last){const p=last.files.find(x=>at(x.path,d.path));check(p&&decoded(current).startsWith(HEADER)&&h===p.sha256,'own-marker index was edited or latest receipt differs');return h;}
 check(decoded(current).startsWith(LEGACY_HEADER)&&h===prior.priorSha256&&current.length===prior.priorBytes,'first takeover requires exact frozen legacy current bytes');return h;
}
export function validateA02IndexOperation(op,{amendment:a,takeover,outputs,last}){
 const ds=a02IndexDescriptors(a);check(op?.schemaVersion===1&&op.kind==='fixed55_one_a02_index_transaction'&&op.amendmentId===AMENDMENT_ID&&uuid(op.token)&&op.newPlanSha256===PLAN_SHA&&op.manifestSha256===MANIFEST_SHA&&op.selectionSha256===SELECTION_SHA&&op.takeoverManifestSha256===takeover.sha256&&Number.isFinite(Date.parse(op.createdAt))&&op.outputs?.length===4&&outputs.length===4,'foreign/incomplete pending operation');
 const already=last?.value?.operation?.sha256===sha(jb(op));check(op.priorReceiptSha256===(last?.sha256||null)||already,'pending previous receipt drift');
 for(const [i,d]of ds.entries()){const p=op.outputs[i],authorized=already?p.previousSha256:last?.value?.files[i]?.sha256||takeover.manifest.entries[i].priorSha256;check(p.id===d.id&&at(p.path,d.path)&&p.previousSha256===authorized&&p.sha256===sha(outputs[i].bytes)&&p.bytes===outputs[i].bytes.length&&at(p.snapshotPath,path.join(AMENDMENT_ROOT,'index_runs',op.token,d.id+'.md'))&&at(p.stagePath,d.path+'.a02p13-writing-'+op.token),'pending outputs/previous ownership differ');}
 check(op.generationId===sha(jb(outputs.map(o=>({id:o.id,path:o.path,sha256:sha(o.bytes)})))),'pending reconstructed generation differs');return op;
}
async function pending(a,t,outputs,last){const raw=await maybe(AMENDMENT_ROOT,path.join(AMENDMENT_ROOT,'index_pending.json'));if(!raw)return null;const p=JSON.parse(raw);check(p.kind==='pending_a02_fixed56_index_transaction'&&p.schemaVersion===1&&hash(p.operation?.sha256)&&inside(path.join(AMENDMENT_ROOT,'index_runs'),p.operation.path),'unknown pending pointer');const b=await readExactFile(AMENDMENT_ROOT,p.operation.path,p.operation.sha256),op=validateA02IndexOperation(JSON.parse(b),{amendment:a,takeover:t,outputs,last});check(at(p.operation.path,path.join(AMENDMENT_ROOT,'index_runs',op.token,'operation.json')),'pending pointer escaped own run');for(const f of op.outputs)await readExactFile(AMENDMENT_ROOT,f.snapshotPath,f.sha256);return op;}

// IO injection is solely for pure MemoryFS protocol fixtures. Production main
// supplies physical guards and fixed inputs, with no override CLI option.
export async function writeA02IndexTransaction({amendment:a,takeover,rows,outputs,last,operation,io=fs,verifyInputs,regular,ensureDirectory,now=()=>new Date().toISOString(),token=crypto.randomUUID()}){
 check(typeof verifyInputs==='function'&&typeof regular==='function'&&typeof ensureDirectory==='function','strict physical/input guards required');const pendingFile=path.join(AMENDMENT_ROOT,'index_pending.json');
 const save=async(f,b)=>{check(inside(AMENDMENT_ROOT,f),'private write escaped amendment root');await ensureDirectory(path.dirname(f),AMENDMENT_ROOT);const h=await io.open(f,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await regular(f,AMENDMENT_ROOT);check((await io.readFile(f)).equals(b),'exclusive evidence reread differs');};
 await verifyInputs();let op=operation;
 if(!op){
  const generationId=sha(jb(outputs.map(o=>({id:o.id,path:o.path,sha256:sha(o.bytes)}))));op={schemaVersion:1,kind:'fixed55_one_a02_index_transaction',amendmentId:AMENDMENT_ID,token,generationId,createdAt:now(),newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,priorReceiptSha256:last?.sha256||null,outputs:[]};
  for(const o of outputs)op.outputs.push({id:o.id,path:o.path,sha256:sha(o.bytes),bytes:o.bytes.length,previousSha256:sha(await io.readFile(o.path)),snapshotPath:path.join(AMENDMENT_ROOT,'index_runs',token,o.id+'.md'),stagePath:o.path+'.a02p13-writing-'+token});validateA02IndexOperation(op,{amendment:a,takeover,outputs,last});
  // A fresh random token has no owned public stage yet, even if a colliding
  // object happens to contain the desired bytes. Only a saved pending op may
  // resume its exact pre-ledger stages after an interruption.
  for(const p of op.outputs)try{await io.lstat(p.stagePath);throw Error('A02 fixed56 index: unowned stage exists for a fresh token');}catch(e){if(e.code!=='ENOENT')throw e;}
  await save(path.join(AMENDMENT_ROOT,'index_runs',token,'operation.json'),jb(op));for(const o of outputs)await save(op.outputs.find(p=>p.id===o.id).snapshotPath,o.bytes);await save(pendingFile,jb({schemaVersion:1,kind:'pending_a02_fixed56_index_transaction',operation:ref(path.join(AMENDMENT_ROOT,'index_runs',token,'operation.json'),sha(jb(op)))}));
 }
 validateA02IndexOperation(op,{amendment:a,takeover,outputs,last});await verifyInputs();
 const ledgerFile=path.join(AMENDMENT_ROOT,'index_runs',op.token,'staged.json');let ledger;try{await regular(ledgerFile,AMENDMENT_ROOT);ledger=JSON.parse(await io.readFile(ledgerFile));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!ledger){const files=[];for(const p of op.outputs){check(sha(await io.readFile(p.path))===p.previousSha256,'public index changed before all stages');try{await regular(p.stagePath,PUBLIC_ROOT);check(sha(await io.readFile(p.stagePath))===p.sha256,'foreign existing stage');}catch(e){if(e.code!=='ENOENT')throw e;const h=await io.open(p.stagePath,'wx');try{await h.writeFile(outputs.find(o=>o.id===p.id).bytes);await h.sync();}finally{await h.close();}}await regular(p.stagePath,PUBLIC_ROOT);const s=await io.lstat(p.stagePath);files.push({id:p.id,dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:s.size,sha256:p.sha256});}ledger={schemaVersion:1,kind:'all_four_a02_index_stages_complete',operationSha256:sha(jb(op)),files};await save(ledgerFile,jb(ledger));}
 check(ledger.schemaVersion===1&&ledger.kind==='all_four_a02_index_stages_complete'&&ledger.operationSha256===sha(jb(op))&&same(ledger.files?.map(f=>f.id),op.outputs.map(p=>p.id)),'complete stage ledger missing/drift');
 check(same(ledger,{schemaVersion:1,kind:'all_four_a02_index_stages_complete',operationSha256:sha(jb(op)),files:ledger.files.map(f=>({id:f.id,dev:f.dev,ino:f.ino,nlink:f.nlink,bytes:f.bytes,sha256:f.sha256}))}),'stage ledger contains unbound fields');
 // Verify EVERY stage/renamed target BEFORE performing this attempt's first
 // rename, including recovery. A poisoned fourth stage cannot yield three new
 // public indexes and then fail validation.
 for(const p of op.outputs){const w=ledger.files.find(f=>f.id===p.id);check(w&&w.nlink==='1'&&w.sha256===p.sha256,'stage record differs');await regular(p.path,PUBLIC_ROOT);const st=await io.lstat(p.path),h=sha(await io.readFile(p.path)),done=h===p.sha256&&String(st.dev)===w.dev&&String(st.ino)===w.ino&&st.size===w.bytes;if(!done){check(h===p.previousSha256,'public output no longer exact owned old/new');await regular(p.stagePath,PUBLIC_ROOT);const s=await io.lstat(p.stagePath);check(String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes&&sha(await io.readFile(p.stagePath))===p.sha256,'stage inode/bytes drift');}}
 await verifyInputs();
 for(const p of op.outputs){const w=ledger.files.find(f=>f.id===p.id);await regular(p.path,PUBLIC_ROOT);let s=await io.lstat(p.path),h=sha(await io.readFile(p.path));if(!(h===p.sha256&&String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes)){check(h===p.previousSha256,'public index changed during rename');await regular(p.stagePath,PUBLIC_ROOT);const st=await io.lstat(p.stagePath);check(String(st.dev)===w.dev&&String(st.ino)===w.ino&&st.size===w.bytes&&sha(await io.readFile(p.stagePath))===p.sha256,'stage changed during rename');await io.rename(p.stagePath,p.path);s=await io.lstat(p.path);h=sha(await io.readFile(p.path));}check(h===p.sha256&&String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes,'not exact staged renamed inode');}
 await verifyInputs();await regular(ledgerFile,AMENDMENT_ROOT);const stageRaw=await io.readFile(ledgerFile);check(stageRaw.equals(jb(ledger)),'complete staged ledger changed before receipt recording');const receipt={schemaVersion:1,kind:'actual_a02_fixed56_index_write',amendmentId:AMENDMENT_ID,token:op.token,generationId:op.generationId,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,actualIndexesWritten:true,createdAt:op.createdAt,operation:ref(path.join(AMENDMENT_ROOT,'index_runs',op.token,'operation.json'),sha(jb(op))),stagedLedger:ref(ledgerFile,sha(stageRaw)),files:op.outputs.map(p=>({path:p.path,sha256:p.sha256,bytes:p.bytes,snapshot:ref(p.snapshotPath,p.sha256)})),completedLessons:rows.filter(r=>r.status==='已完成').map(r=>({key:r.key,selected:r.selected,receipt:r.receipt,quality:r.quality}))};
 const raw=jb(receipt),history=path.join(AMENDMENT_ROOT,'index_runs',op.token,'receipt.json');try{check((await io.readFile(history)).equals(raw),'immutable receipt collision');}catch(e){if(e.code!=='ENOENT')throw e;await save(history,raw);}
 const latest=path.join(AMENDMENT_ROOT,'index_receipt.json');let prior=null;try{prior=await io.readFile(latest);}catch(e){if(e.code!=='ENOENT')throw e;}check(prior===null?op.priorReceiptSha256===null:sha(prior)===op.priorReceiptSha256||prior.equals(raw),'latest receipt changed');if(!prior?.equals(raw)){const stage=path.join(AMENDMENT_ROOT,'index_runs',op.token,'latest-receipt.writing.json');try{await regular(stage,AMENDMENT_ROOT);check((await io.readFile(stage)).equals(raw),'foreign latest-receipt stage');}catch(e){if(e.code!=='ENOENT')throw e;await save(stage,raw);}await io.rename(stage,latest);await regular(latest,AMENDMENT_ROOT);}
 const p=JSON.parse(await io.readFile(pendingFile));check(p.operation.sha256===sha(jb(op)),'pending ownership changed');const archive=path.join(AMENDMENT_ROOT,'index_runs',op.token,'completed_pending.json');try{await io.lstat(archive);throw Error('A02 fixed56 index: completed pending already exists');}catch(e){if(e.code!=='ENOENT')throw e;}await io.rename(pendingFile,archive);return {receipt,receiptSha256:sha(raw),publicWrites:4,notACrossFileAtomicTransaction:true};
}
export async function acquireA02IndexLocks({io=fs,inspectRoot=physicalRoot,readGuard=readExactFile}={}){
 const owned=[],token=crypto.randomUUID(),files=[[AMENDMENT_ROOT,'a02p13_index_write.lock.json'],[LAYOUT_ROOT,'layout_index_write.lock.json'],[OLD_ROOT,'index_write.lock.json']];
 try{for(const [root,name]of files){await inspectRoot(root);const file=path.join(root,name),b=jb({schemaVersion:1,kind:'a02_fixed56_index_write_lock',pid:process.pid,token,selectionSha256:SELECTION_SHA}),h=await io.open(file,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await readGuard(root,file,sha(b));owned.push({root,file,sha256:sha(b)});}return owned;}catch(e){for(const o of owned.slice().reverse()){await readGuard(o.root,o.file,o.sha256);await io.unlink(o.file);}throw e;}
}
export async function releaseA02IndexLocks(owned,{io=fs,readGuard=readExactFile}={}){for(const o of owned.slice().reverse()){await readGuard(o.root,o.file,o.sha256);await io.unlink(o.file);}}
async function ensureDirectory(dir,root){check(at(dir,root)||inside(root,dir),'directory escaped root');const real=await physicalRoot(root);let d=root;for(const p of path.relative(root,dir).split(path.sep).filter(Boolean)){d=path.join(d,p);try{await fs.mkdir(d);}catch(e){if(e.code!=='EEXIST')throw e;}const s=await fs.lstat(d);check(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(d)===path.join(real,path.relative(root,d)),'directory alias');}}
async function reverify(a,rows,takeover){
 const fresh=validateA02FixedSelection(await loadA02Amendment());check(fresh.newContext.planSha256===PLAN_SHA&&fresh.manifestSha256===MANIFEST_SHA&&fresh.selectionSha256===SELECTION_SHA,'amendment drift');await readTakeover(fresh);
 for(const row of rows.filter(r=>r.status==='已完成')){const i=a.selection.lessons.findIndex(s=>s.key===row.key),s=a.selection.lessons[i],l=selectedLesson(a,s,i);let v;if(s.selected==='amendment')v=await (await import('./full_physics_a02p13_publication_gate.mjs')).verifyPublishedA02Amendment(a);else if(s.selected==='layout')v=await (await import('./full_physics_layout_publication_gate.mjs')).verifyPublishedLayoutLesson(a.baseRevision,l);else v=await verifyPublishedLesson(a.baseRevision.oldContext,l);check(same(a02CompletedEntry(l,s,v),row),'completed publication changed after initial verification');const root=s.selected==='amendment'?AMENDMENT_ROOT:s.selected==='layout'?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,row.receipt.path,row.receipt.sha256);await readExactFile(root,row.quality.path,row.quality.sha256);for(const f of row.publicFiles)check((await readExactFile(PUBLIC_ROOT,f.path,f.sha256)).length===f.bytes,'published file size drift');for(const n of CORE_NAMES)await readExactFile(PUBLIC_ROOT,row.sourceHashes[n].path,row.sourceHashes[n].sha256);}
 check(await hashFile(TAKEOVER_FILE)===takeover.sha256,'takeover drift during transaction');
}
export async function main(args=process.argv.slice(2)){
 const {mode}=parseA02IndexArguments(args),a=validateA02FixedSelection(await loadA02Amendment());
 if(mode==='--init-takeover'){
  const locks=await acquireA02IndexLocks();try{check(!await exists(TAKEOVER_FILE),'already initialized; never recapture indexes');const t=await captureLegacyCurrent(a),rows=await collectA02SelectionRows(a);assertA02NoCompletedRegression(rows,t.manifest.priorCompletedLessons);const outputs=t.manifest.entries.map(e=>[e.snapshotPath,t.capture.prior.find(p=>at(p.path,e.path)).bytes]);outputs.push([t.manifest.priorReceiptSnapshot.path,t.capture.receiptBytes],[TAKEOVER_FILE,t.raw]);for(const e of t.manifest.entries)check(await hashFile(e.path)===e.priorSha256,'legacy bytes changed under takeover locks');await writeIndependentFiles(AMENDMENT_ROOT,outputs);await readTakeover(a);console.log(JSON.stringify({privateTakeoverInitialized:true,takeoverManifestSha256:t.sha256,publicWrites:0,actualPublicationPerformed:false}));return;}finally{await releaseA02IndexLocks(locks);}
 }
 let takeover=await readTakeover(a,{draftAllowed:mode==='--dry-run'}),rows=await collectA02SelectionRows(a),outputs=renderA02Indexes(a,rows),last=takeover.initialized?await lastReceipt(a,takeover):null,operation=takeover.initialized?await pending(a,takeover,outputs,last):null;assertA02NoCompletedRegression(rows,last?.value.completedLessons||takeover.manifest.priorCompletedLessons);
 for(const o of outputs)assertA02IndexOwnership(await readExactFile(PUBLIC_ROOT,o.path),o,{takeover,last:last?.value,expectedBytes:o.bytes,operation});let result=null;
 if(mode==='--write'){const locks=await acquireA02IndexLocks();try{
  takeover=await readTakeover(a);rows=await collectA02SelectionRows(a);outputs=renderA02Indexes(a,rows);last=await lastReceipt(a,takeover);operation=await pending(a,takeover,outputs,last);assertA02NoCompletedRegression(rows,last?.value.completedLessons||takeover.manifest.priorCompletedLessons);for(const o of outputs)assertA02IndexOwnership(await readExactFile(PUBLIC_ROOT,o.path),o,{takeover,last:last?.value,operation});
  if(last&&!operation&&(await Promise.all(outputs.map(async o=>(await readExactFile(PUBLIC_ROOT,o.path)).equals(o.bytes)))).every(Boolean))result={publicWrites:0,alreadyCurrent:true};else result=await writeA02IndexTransaction({amendment:a,takeover,rows,outputs,last,operation,regular:(f,r)=>readExactFile(r,f),ensureDirectory,verifyInputs:()=>reverify(a,rows,takeover)});
 }finally{await releaseA02IndexLocks(locks);}}
 console.log(JSON.stringify({dryRun:mode==='--dry-run',takeoverInitialized:takeover.initialized,takeoverManifestSha256:takeover.sha256,completed:rows.filter(r=>r.status==='已完成').length,total:56,allComplete:rows.every(r=>r.status==='已完成'),selectionSha256:SELECTION_SHA,outputs:outputs.map(o=>({path:o.path,sha256:sha(o.bytes),completed:o.completed,total:o.total})),lessons:rows,...result,actualPublicationPerformed:false,newReviewsCreated:false,ttsCalls:0},null,2));
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

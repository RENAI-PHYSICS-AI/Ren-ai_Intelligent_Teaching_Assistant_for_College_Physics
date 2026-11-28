// Fixed 38-layout / 18-pi indexes. Default is read-only. No inference, rendering,
// source commit, media publication, visual approval or review fabrication.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,hashFile} from './full_physics_production_plan.mjs';
import {verifyPublishedLesson} from './full_physics_publication_gate.mjs';
import {OLD_ROOT,LAYOUT_ROOT,OLD_PLAN_SHA,REVISION_ID,loadLayoutRevision,verifyLayoutLessonBaseline,
 readExactFile,writeIndependentFiles,physicalRoot} from './prepare_physics_layout_revision.mjs';

export const MARKER='<!-- generated: physics-layout-selection-index-v1; fixed-layout38-pi18 -->';
export const OLD_MARKER='<!-- generated-by: update_full_physics_course_video_index.mjs -->';
export const PLAN_SHA='5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09';
export const MANIFEST_SHA='0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905';
export const SELECTION_SHA='8eaae4395173941e61c4a49102c54e12b7823d7cc965de12c6d082eb0d39bde6';
export const TAKEOVER_NAME='index_takeover_manifest.json';
const SELF=fileURLToPath(import.meta.url),OLD_WRITER=path.resolve('tools/update_full_physics_course_video_index.mjs');
const OLD_WRITER_SHA='8e87fa09e96a2407d0a9bf38c3213bf977c96d4ef072e7bc5f0ff9af164e1452';
const jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o);
const check=(v,m)=>{if(!v)throw Error('Layout selection index: '+m);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const ref=(p,h)=>({path:p,sha256:h});
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const clean=s=>String(s).replace(/[\r\n|]/g,' ').trim();
const receiptPath=l=>path.join(l.workDirectory,'full_publication_receipt.json');
const qualityPath=l=>path.join(l.workDirectory,'publication_quality_gate.json');
const HEADER=`${MARKER}\n<!-- selection-sha256: ${SELECTION_SHA}; plan-sha256: ${PLAN_SHA}; manifest-sha256: ${MANIFEST_SHA} -->\n`;
export const INDEX_HEADER=HEADER;
const decoded=b=>{let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{throw Error('Layout selection index: invalid UTF8 index bytes');}check(!s.includes('\uFFFD'),'replacement-damaged index bytes');return s;};

export function parseSelectionIndexArguments(args){
 check(Array.isArray(args)&&args.length<=1,'use only --dry-run, --write, or --init-takeover; roots are fixed');
 check(!args.length||['--dry-run','--write','--init-takeover'].includes(args[0]),'unknown or expanded index option');
 return {mode:args[0]||'--dry-run'};
}
export function validateFixedSelection(revision){
 const {oldContext:o,newContext:n,manifest:m,selection:s}=revision||{};
 check(o&&n&&at(o.root,OLD_ROOT)&&at(n.root,LAYOUT_ROOT)&&o.planSha256===OLD_PLAN_SHA&&n.planSha256===PLAN_SHA&&revision.manifestSha256===MANIFEST_SHA&&revision.selectionSha256===SELECTION_SHA,'not the exact initialized fixed layout revision');
 check(m?.revisionId===REVISION_ID&&m.lessons?.length===56&&s?.fallbackAllowed===false&&s.lessons?.length===56&&o.plan.lessons.length===56&&n.plan.lessons.length===56,'fixed 56-lesson manifest/selection incomplete');
 check(at(n.plan.publicRoot,PUBLIC_ROOT)&&same(n.plan.courseOrder,COURSES.map(c=>c.id)),'public root/course order changed');
 let layouts=0;
 for(const [i,l]of n.plan.lessons.entries()){
  const p=o.plan.lessons[i],r=m.lessons[i],v=s.lessons[i],affected=l.courseId==='dawua'?l.lessonNo!==7:l.courseId==='dawub'?l.lessonNo!==1:false;
  const selected=affected?'layout':'pi',root=affected?LAYOUT_ROOT:OLD_ROOT,planSha=affected?PLAN_SHA:OLD_PLAN_SHA;
  check(p&&r&&v&&l.globalOrder===i+1&&p.courseId===l.courseId&&p.lessonNo===l.lessonNo&&r.key===key(l)&&v.key===key(l)&&r.selected===selected&&v.selected===selected&&v.globalOrder===l.globalOrder,'fixed order/selected lesson differs');
  check(at(v.selectedRoot,root)&&v.selectedPlanSha256===planSha&&at(v.selectedWorkDirectory,affected?l.workDirectory:p.workDirectory)&&same(v.sourceHashes,l.sourceHashes)&&same(r.newSourceHashes,l.sourceHashes)&&same(r.oldSourceHashes,p.sourceHashes),'selected root/work/five-source baseline differs');
  if(!affected)check(same(l.sourceHashes,p.sourceHashes),'unaffected pi lesson source changed');else layouts++;
 }
 check(layouts===38,'exactly 38 layout / 18 pi required');return revision;
}
export function outputDescriptors(revision){
 validateFixedSelection(revision);
 const out=COURSES.map(c=>({id:c.id,course:c.course,path:path.join(PUBLIC_ROOT,c.relativeDirectory,'教学视频_课次索引.md'),snapshotPath:path.join(LAYOUT_ROOT,'index_takeover_snapshots',c.id+'.md')}));
 out.push({id:'total',course:null,path:path.join(PUBLIC_ROOT,'大学物理2AB_教学视频总索引.md'),snapshotPath:path.join(LAYOUT_ROOT,'index_takeover_snapshots','total.md')});return out;
}
export function makeTakeoverManifest(revision,prior,toolSha256){
 const expected=outputDescriptors(revision);check(hash(toolSha256)&&prior.length===4,'takeover input incomplete');
 const entries=expected.map((d,i)=>{
  const f=prior[i];check(at(f.path,d.path)&&Buffer.isBuffer(f.bytes)&&decoded(f.bytes).startsWith(OLD_MARKER+'\n'),'only exact old generated filenames/marker may be captured');
  return {...d,priorSha256:sha(f.bytes),priorBytes:f.bytes.length,priorSnapshot:ref(d.snapshotPath,sha(f.bytes))};
 });
 return {schemaVersion:1,kind:'exact_index_marker_takeover',revisionId:REVISION_ID,oldRoot:OLD_ROOT,newRoot:LAYOUT_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,newProductionPlanSha256:PLAN_SHA,layoutManifestSha256:MANIFEST_SHA,releaseSelectionSha256:SELECTION_SHA,oldWriter:ref(OLD_WRITER,OLD_WRITER_SHA),newWriter:ref(SELF,toolSha256),oldMarker:OLD_MARKER,newMarker:MARKER,outputHeader:HEADER,entries,scope:'Only these four generated Markdown indexes; no lesson sources or teaching media.',newReviewApprovals:false,actualPublicWrites:0};
}

export function completedEntry(lesson,selection,verified){
 const r=verified?.receipt,target=path.join(lesson.sourceDirectory,'教学视频');
 check(r?.status==='published'&&r.fullLessonVideoComplete===true&&r.course===lesson.course&&r.lessonNo===lesson.lessonNo&&r.lessonTitle===lesson.title&&same(r.scopePages,lesson.scopePages)&&at(r.target,target),'verifier did not return exact actually published lesson');
 const names=[r.outputStem+'.mp4',r.outputStem+'_配音.wav',r.outputStem+'_字幕.srt',r.outputStem+'_口播稿.md',r.outputStem+'_章节时间表.md'];
 check(typeof r.outputStem==='string'&&r.outputStem.length>0&&r.files?.length===5&&same(r.files.map(f=>path.basename(f.path)).sort(),names.slice().sort()),'exact five public deliverables required');
 for(const f of r.files)check(at(path.dirname(f.path),target)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'public receipt contains foreign/invalid file');
 for(const n of CORE_NAMES)check(r.sourceHashes?.[n]===lesson.sourceHashes[n].sha256,'published source baseline differs from selected five-core plan');
 check(at(verified.receiptPath,receiptPath(lesson))&&hash(verified.receiptSha256)&&at(verified.qualityPath,qualityPath(lesson))&&hash(verified.qualitySha256),'actual receipt/quality evidence differs');
 check(Number.isFinite(r.durationSeconds)&&r.durationSeconds>0,'published duration invalid');
 return {courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,key:key(lesson),title:lesson.title,selected:selection.selected,status:'已完成',pageCount:lesson.scopePages.length,durationSeconds:r.durationSeconds,video:r.files.find(f=>f.path.endsWith('.mp4')).path,chapters:r.files.find(f=>f.path.endsWith('_章节时间表.md')).path,receipt:ref(verified.receiptPath,verified.receiptSha256),quality:ref(verified.qualityPath,verified.qualitySha256),publicFiles:clone(r.files),sourceHashes:clone(lesson.sourceHashes),reason:selection.selected==='layout'?'修正版完整课视频已实际发布；新片全页及继承问题验收、原音频与原ASR证据继承、公开五文件均已核验':'所选原验收版本已实际发布；当前完整视觉、ASR、源及公开五文件均已核验'};
}
const actualFileState=async file=>{try{await fs.lstat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
export async function collectSelectionRows(revision,{exists=actualFileState,verifyPi=verifyPublishedLesson,verifyLayout,baseline=verifyLayoutLessonBaseline}={}){
 validateFixedSelection(revision);const rows=[];
 for(const [i,selected]of revision.selection.lessons.entries()){
  const lesson=selected.selected==='layout'?revision.newContext.plan.lessons[i]:revision.oldContext.plan.lessons[i];
  const hasReceipt=await exists(receiptPath(lesson)),hasQuality=await exists(qualityPath(lesson));
  if(hasReceipt||hasQuality){
   check(hasReceipt&&hasQuality,'incomplete actual receipt/quality pair blocks index: '+key(lesson));
   const verifier=selected.selected==='layout'?(verifyLayout||(await import('./full_physics_layout_publication_gate.mjs')).verifyPublishedLayoutLesson):verifyPi;
   let verified;try{verified=selected.selected==='layout'?await verifier(revision,lesson):await verifier(revision.oldContext,lesson);}catch(e){throw Error('Layout selection index: invalid actual selected publication '+key(lesson)+': '+String(e.message),{cause:e});}
   rows.push(completedEntry(lesson,selected,verified));continue;
  }
  let reason='等待完整视频、实际视觉与ASR审核及五文件实际发布；待审MP4或配音完成不计成片';
  if(selected.selected==='layout'){
   const b=await baseline(revision,lesson,{requireCommitted:true});
   check(b&&typeof b.ready==='boolean','layout baseline did not return explicit readiness');
   if(!b.ready)reason='修正版式尚未完成精确源提交与全部验收；不回退原有缺口画面';
   else if(await exists(path.join(lesson.workDirectory,'visual_review_hold.json')))reason='修正版完整画面仍待真实全课及逐缺口验收；原配音保留，不回退旧片';
   else reason='修正版源已提交，等待新完整视频及继承证据、实际视觉验收与公开五文件';
  }
  rows.push({courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,key:key(lesson),title:lesson.title,selected:selected.selected,status:'制作中',pageCount:lesson.scopePages.length,reason});
 }
 return rows;
}
export function renderSelectionIndexes(revision,rows){
 const descriptors=outputDescriptors(revision);check(rows.length===56&&same(rows.map(r=>r.key),revision.selection.lessons.map(l=>l.key)),'index rows not exact fixed sequence');
 const stamp=seconds=>{const n=Math.floor(seconds);return(n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
 const disclaimer='视频使用已确认的本人音色AI合成配音，不是90分钟课堂实录。ASR与字节覆盖核验不等于逐句听审；配音尚未逐句听审，字幕逐词语义对齐尚未核验。';
 const outputs=descriptors.slice(0,3).map(d=>{
  const group=rows.filter(r=>r.courseId===d.id),done=group.filter(r=>r.status==='已完成').length;
  let text=HEADER+`# ${d.course}：教学视频课次索引\n\n已完成${done}/${group.length}课。固定选版：受影响课只使用修正版新片；未完成不得回退旧片。\n\n${disclaimer}\n\n| 课次 | 内容 | 选版 | 状态 | 时长 | 文件与进度 |\n|---:|---|:---:|:---:|:---:|---|\n`;
  for(const r of group){const links=r.status==='已完成'?`[播放视频](<${r.video.replaceAll('\\','/')}>) · [章节时间表](<${r.chapters.replaceAll('\\','/')}>)`:clean(r.reason);text+=`| ${String(r.lessonNo).padStart(2,'0')} | ${clean(r.title)} | ${r.selected==='layout'?'画面修订版':'原验收版'} | ${r.status} | ${r.status==='已完成'?stamp(r.durationSeconds):'—'} | ${links} |\n`;}
  text+='\n只统计当前所选版本经严格核验的实际五文件成片；保留原课件和已有分模块视频，分模块不计完整课次。\n';return {...d,bytes:Buffer.from(text),completed:done,total:group.length};
 });
 const done=rows.filter(r=>r.status==='已完成').length;let text=HEADER+`# 大学物理2、A、B：教学视频总索引\n\n已完成${done}/56课。固定38课画面修订版、18课原验收版；缺少修订成品绝不回退旧片。\n\n| 课程 | 完整成片 | 课次索引 |\n|---|:---:|---|\n`;
 for(const o of outputs)text+=`| ${o.course} | ${o.completed}/${o.total} | [按课次查看](<${o.path.replaceAll('\\','/')}>) |\n`;
 text+=`\n仅实际receipt、质量门、所选课件和公开五文件当前哈希核验通过的课次计完成。配音完成、待审MP4及分模块短片仍为制作中。\n\n${disclaimer}\n`;
 outputs.push({...descriptors[3],bytes:Buffer.from(text),completed:done,total:56});return outputs;
}

async function maybePrivate(file){try{return await readExactFile(LAYOUT_ROOT,file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function publicBytes(file){return readExactFile(PUBLIC_ROOT,file);}
async function readTakeover(revision,{draftAllowed=false}={}){
 const file=path.join(LAYOUT_ROOT,TAKEOVER_NAME),raw=await maybePrivate(file),toolSha=await hashFile(SELF);
 check(await hashFile(OLD_WRITER)===OLD_WRITER_SHA,'old index writer changed after migration review');
 if(!raw){
  check(draftAllowed,'initialize the private exact takeover manifest before --write');
  const prior=await Promise.all(outputDescriptors(revision).map(async d=>({path:d.path,bytes:await publicBytes(d.path)})));
  const manifest=makeTakeoverManifest(revision,prior,toolSha);return {manifest,sha256:sha(jb(manifest)),raw:jb(manifest),initialized:false};
 }
 const manifest=JSON.parse(raw),prior=[];
 for(const d of outputDescriptors(revision))prior.push({path:d.path,bytes:await readExactFile(LAYOUT_ROOT,d.snapshotPath)});
 const expected=makeTakeoverManifest(revision,prior,toolSha);check(raw.equals(jb(expected)),'takeover manifest/snapshot/tool/header drift');return {manifest,sha256:sha(raw),raw,initialized:true};
}
export function validateLastIndexReceipt(receipt,revision,takeover){
 check(receipt?.schemaVersion===1&&receipt.kind==='actual_fixed_selection_index_write'&&receipt.revisionId===REVISION_ID&&receipt.newProductionPlanSha256===PLAN_SHA&&receipt.layoutManifestSha256===MANIFEST_SHA&&receipt.selectionSha256===SELECTION_SHA&&receipt.takeoverManifestSha256===takeover.sha256&&receipt.actualIndexesWritten===true,'last index receipt identity/bindings invalid');
 check(hash(receipt.generationId)&&/^[0-9a-f-]{36}$/.test(receipt.token)&&receipt.files?.length===4,'last index generation identity missing');
 const desc=outputDescriptors(revision);
 for(const [i,d]of desc.entries()){const r=receipt.files[i];check(at(r.path,d.path)&&hash(r.sha256)&&Number.isSafeInteger(r.bytes)&&r.bytes>0&&at(r.snapshot.path,path.join(LAYOUT_ROOT,'index_runs',receipt.token,d.id+'.md'))&&r.snapshot.sha256===r.sha256,'last index file identity invalid');}
 check(receipt.generationId===sha(jb(receipt.files.map((f,i)=>({id:desc[i].id,path:f.path,sha256:f.sha256})))),'last generation does not bind exact four output hashes');
 check(at(receipt.operation?.path,path.join(LAYOUT_ROOT,'index_runs',receipt.token,'operation.json'))&&hash(receipt.operation.sha256),'last receipt operation missing/foreign');
 check(Array.isArray(receipt.completedLessons)&&new Set(receipt.completedLessons.map(l=>l.key)).size===receipt.completedLessons.length,'last receipt completed lesson ledger invalid');
 for(const l of receipt.completedLessons){const s=revision.selection.lessons.find(s=>s.key===l.key);check(s&&s.selected===l.selected&&at(l.receipt?.path,path.join(s.selectedWorkDirectory,'full_publication_receipt.json'))&&hash(l.receipt.sha256)&&at(l.quality?.path,path.join(s.selectedWorkDirectory,'publication_quality_gate.json'))&&hash(l.quality.sha256),'last completed lesson evidence differs from fixed selected root');}
 return receipt;
}
export function assertIndexOwnership(current,descriptor,{takeover,lastReceipt,expectedBytes,pendingOperation}={}){
 check(Buffer.isBuffer(current),'missing generated index; refusing to silently restore a deleted/user-owned file');
 const digest=sha(current),entry=takeover.manifest.entries.find(e=>e.id===descriptor.id);
 check(entry&&at(entry.path,descriptor.path),'foreign index descriptor');
 if(pendingOperation){
  const p=pendingOperation.outputs.find(o=>o.id===descriptor.id);check(p&&[p.previousSha256,p.sha256].includes(digest),'index differs from exact pending transaction old/new bytes');return digest;
 }
 if(lastReceipt){
  const last=lastReceipt.files.find(f=>at(f.path,descriptor.path));check(last,'last receipt omitted current index');
  check(decoded(current).startsWith(HEADER)&&(digest===last.sha256||Buffer.isBuffer(expectedBytes)&&current.equals(expectedBytes)),'own-marker index was user-modified or has a different fixed-selection header');return digest;
 }
 check(decoded(current).startsWith(OLD_MARKER+'\n')&&digest===entry.priorSha256&&current.length===entry.priorBytes,'first takeover requires frozen exact old generated bytes');return digest;
}
async function lastReceipt(revision,takeover){
 const file=path.join(LAYOUT_ROOT,'index_receipt.json'),raw=await maybePrivate(file);if(!raw)return null;
 const r=validateLastIndexReceipt(JSON.parse(raw),revision,takeover);
 await verifyLastIndexReceiptEvidence(r,raw);
 return {value:r,raw,sha256:sha(raw)};
}
export async function verifyLastIndexReceiptEvidence(receipt,raw,readGuard=readExactFile){
 const history=path.join(LAYOUT_ROOT,'index_runs',receipt.token,'receipt.json');
 check((await readGuard(LAYOUT_ROOT,history,sha(raw))).equals(raw),'last index receipt does not match immutable actual history');
 await readGuard(LAYOUT_ROOT,receipt.operation.path,receipt.operation.sha256);
 for(const f of receipt.files)await readGuard(LAYOUT_ROOT,f.snapshot.path,f.sha256);
}
async function verifyCapturedPublishedBytes(rows){
 for(const r of rows.filter(r=>r.status==='已完成')){
  const root=r.selected==='layout'?LAYOUT_ROOT:OLD_ROOT;
  await readExactFile(root,r.receipt.path,r.receipt.sha256);await readExactFile(root,r.quality.path,r.quality.sha256);
  for(const f of r.publicFiles){const b=await readExactFile(PUBLIC_ROOT,f.path,f.sha256);check(b.length===f.bytes,'public deliverable size changed during index update');}
  for(const n of CORE_NAMES)await readExactFile(PUBLIC_ROOT,r.sourceHashes[n].path,r.sourceHashes[n].sha256);
 }
}
export async function reverifyCompletedSelectionRows(revision,rows,{verifyPi=verifyPublishedLesson,verifyLayout}={}){
 validateFixedSelection(revision);
 for(const row of rows.filter(r=>r.status==='已完成')){
  const i=revision.selection.lessons.findIndex(l=>l.key===row.key),selected=revision.selection.lessons[i];check(i>=0&&row.selected===selected.selected,'completed row no longer selected');
  const lesson=selected.selected==='layout'?revision.newContext.plan.lessons[i]:revision.oldContext.plan.lessons[i];
  const verifier=selected.selected==='layout'?(verifyLayout||(await import('./full_physics_layout_publication_gate.mjs')).verifyPublishedLayoutLesson):verifyPi;
  const actual=selected.selected==='layout'?await verifier(revision,lesson):await verifier(revision.oldContext,lesson);
  check(same(completedEntry(lesson,selected,actual),row),'actual selected publication changed after initial index verification');
 }
}

// Index-only IO kernel is injectable for MemoryFS protocol tests. The production
// CLI supplies actual fs and fixed path/material guards, never an override flag.
export async function writeIndexTransaction({revision,takeover,rows,outputs,last,operation,io=fs,verifyInputs,regular,ensureDirectory,now=()=>new Date().toISOString(),token=crypto.randomUUID()}={}){
 check(typeof verifyInputs==='function'&&typeof regular==='function'&&typeof ensureDirectory==='function','real index/input/directory guards required');
 const pendingFile=path.join(LAYOUT_ROOT,'index_pending.json');
 const writeExclusive=async(f,b)=>{check(inside(LAYOUT_ROOT,f),'private index write escaped new root');await ensureDirectory(path.dirname(f),LAYOUT_ROOT);const h=await io.open(f,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await regular(f,LAYOUT_ROOT);check((await io.readFile(f)).equals(b),'exclusive private index evidence differs');};
 await verifyInputs();let op=operation;
 if(!op){
  check(/^[0-9a-f-]{36}$/.test(token),'index transaction token invalid');
  const generationId=sha(jb(outputs.map(o=>({id:o.id,path:o.path,sha256:sha(o.bytes)}))));
  op={schemaVersion:1,kind:'fixed_selection_index_transaction',revisionId:REVISION_ID,token,generationId,createdAt:now(),newProductionPlanSha256:PLAN_SHA,selectionSha256:SELECTION_SHA,layoutManifestSha256:MANIFEST_SHA,takeoverManifestSha256:takeover.sha256,priorReceiptSha256:last?.sha256||null,outputs:[]};
  for(const o of outputs){const previous=await io.readFile(o.path);op.outputs.push({id:o.id,path:o.path,sha256:sha(o.bytes),bytes:o.bytes.length,previousSha256:sha(previous),snapshotPath:path.join(LAYOUT_ROOT,'index_runs',token,o.id+'.md'),stagePath:o.path+'.layout-writing-'+token});}
  validatePendingIndexOperation(op,{revision,takeover,outputs,last});
  const opFile=path.join(LAYOUT_ROOT,'index_runs',token,'operation.json');await writeExclusive(opFile,jb(op));
  for(const o of outputs)await writeExclusive(op.outputs.find(p=>p.id===o.id).snapshotPath,o.bytes);
  await writeExclusive(pendingFile,jb({schemaVersion:1,kind:'pending_fixed_selection_index_transaction',operation:ref(opFile,sha(jb(op)))}));
 }
 validatePendingIndexOperation(op,{revision,takeover,outputs,last});
 await verifyInputs();
 const ledgerFile=path.join(LAYOUT_ROOT,'index_runs',op.token,'staged.json');let ledger;
 try{await regular(ledgerFile,LAYOUT_ROOT);ledger=JSON.parse(await io.readFile(ledgerFile));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!ledger){
  const staged=[];
  for(const p of op.outputs){
   const current=await io.readFile(p.path);check(sha(current)===p.previousSha256,'index changed before complete staging');
   try{await regular(p.stagePath,PUBLIC_ROOT);check(sha(await io.readFile(p.stagePath))===p.sha256,'foreign existing index stage');}catch(e){if(e.code!=='ENOENT')throw e;const h=await io.open(p.stagePath,'wx');try{await h.writeFile(outputs.find(o=>o.id===p.id).bytes);await h.sync();}finally{await h.close();}}
   await regular(p.stagePath,PUBLIC_ROOT);const st=await io.lstat(p.stagePath);staged.push({id:p.id,dev:String(st.dev),ino:String(st.ino),nlink:String(st.nlink),bytes:st.size,sha256:p.sha256});
  }
  ledger={schemaVersion:1,kind:'all_four_index_stages_complete',operationSha256:sha(jb(op)),files:staged};await writeExclusive(ledgerFile,jb(ledger));
 }
 check(ledger.kind==='all_four_index_stages_complete'&&ledger.operationSha256===sha(jb(op))&&ledger.files?.length===4,'stage ledger identity differs');
 for(const p of op.outputs){
  const wanted=ledger.files.find(f=>f.id===p.id);check(wanted&&wanted.sha256===p.sha256&&wanted.nlink==='1','stage ledger lacks exact output');
  await regular(p.path,PUBLIC_ROOT);let st=await io.lstat(p.path),h=sha(await io.readFile(p.path));
  const alreadyRenamed=h===p.sha256&&String(st.dev)===wanted.dev&&String(st.ino)===wanted.ino&&st.size===wanted.bytes;
  if(!alreadyRenamed&&h===p.previousSha256){
   await regular(p.stagePath,PUBLIC_ROOT);const stage=await io.lstat(p.stagePath);check(String(stage.dev)===wanted.dev&&String(stage.ino)===wanted.ino&&stage.size===wanted.bytes&&sha(await io.readFile(p.stagePath))===p.sha256,'staging file identity changed');
   await io.rename(p.stagePath,p.path);st=await io.lstat(p.path);h=sha(await io.readFile(p.path));
  }
  check(h===p.sha256&&String(st.dev)===wanted.dev&&String(st.ino)===wanted.ino&&st.size===wanted.bytes,'current index is not the exact staged/renamed file');
 }
 await verifyInputs();
 const completedLessons=rows.filter(r=>r.status==='已完成').map(r=>({key:r.key,selected:r.selected,receipt:r.receipt,quality:r.quality}));
 const receipt={schemaVersion:1,kind:'actual_fixed_selection_index_write',revisionId:REVISION_ID,token:op.token,generationId:op.generationId,newProductionPlanSha256:PLAN_SHA,layoutManifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,actualIndexesWritten:true,createdAt:op.createdAt,operation:ref(path.join(LAYOUT_ROOT,'index_runs',op.token,'operation.json'),sha(jb(op))),files:op.outputs.map(o=>({path:o.path,sha256:o.sha256,bytes:o.bytes,snapshot:ref(o.snapshotPath,o.sha256)})),completedLessons};
 const raw=jb(receipt),history=path.join(LAYOUT_ROOT,'index_runs',op.token,'receipt.json');
 try{check((await io.readFile(history)).equals(raw),'immutable index receipt collision');}catch(e){if(e.code!=='ENOENT')throw e;await writeExclusive(history,raw);}
 const latest=path.join(LAYOUT_ROOT,'index_receipt.json');let prior=null;try{prior=await io.readFile(latest);}catch(e){if(e.code!=='ENOENT')throw e;}
 check(prior===null?op.priorReceiptSha256===null:sha(prior)===op.priorReceiptSha256||prior.equals(raw),'latest index receipt changed during transaction');
 if(!prior?.equals(raw)){
  const staged=path.join(LAYOUT_ROOT,'index_runs',op.token,'latest-receipt.writing.json');
  try{await regular(staged,LAYOUT_ROOT);check((await io.readFile(staged)).equals(raw),'foreign existing latest-receipt stage');}catch(e){if(e.code!=='ENOENT')throw e;await writeExclusive(staged,raw);}
  await io.rename(staged,latest);await regular(latest,LAYOUT_ROOT);
 }
 const savedPending=await io.readFile(pendingFile);check(JSON.parse(savedPending).operation.sha256===sha(jb(op)),'pending ownership changed');
 const archive=path.join(LAYOUT_ROOT,'index_runs',op.token,'completed_pending.json');try{await io.lstat(archive);throw Error('Layout selection index: immutable completed pending archive already exists');}catch(e){if(e.code!=='ENOENT')throw e;}
 await io.rename(pendingFile,archive);
 return {receipt,receiptSha256:sha(raw),publicWrites:4,notACrossFileAtomicTransaction:true};
}

async function strictRegular(file,root){await readExactFile(root,file);}
async function strictDirectory(dir,root){
 check(at(dir,root)||inside(root,dir),'index directory escaped private root');const realRoot=await physicalRoot(root);let current=root;
 for(const part of path.relative(root,dir).split(path.sep).filter(Boolean)){
  current=path.join(current,part);try{await fs.mkdir(current);}catch(e){if(e.code!=='EEXIST')throw e;}
  const s=await fs.lstat(current);check(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(current)===path.join(realRoot,path.relative(root,current)),'index evidence parent alias');
 }
}
export async function acquireIndexLocks({io=fs,inspectRoot=physicalRoot,readGuard=readExactFile}={}){
 const token=crypto.randomUUID(),files=[path.join(LAYOUT_ROOT,'layout_index_write.lock.json'),path.join(OLD_ROOT,'index_write.lock.json')],owned=[];
 try{for(const file of files){const root=at(path.dirname(file),OLD_ROOT)?OLD_ROOT:LAYOUT_ROOT;await inspectRoot(root);const b=jb({schemaVersion:1,kind:'fixed_layout_selection_index_write_lock',pid:process.pid,token,selectionSha256:SELECTION_SHA});const h=await io.open(file,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await readGuard(root,file,sha(b));owned.push({file,root,sha256:sha(b)});}return owned;}catch(e){for(const l of owned){await readGuard(l.root,l.file,l.sha256);await io.unlink(l.file);}throw e;}
}
export async function releaseIndexLocks(owned,{io=fs,readGuard=readExactFile}={}){for(const l of owned.slice().reverse()){await readGuard(l.root,l.file,l.sha256);await io.unlink(l.file);}}
async function pendingOperation(revision,takeover,outputs,last){
 const raw=await maybePrivate(path.join(LAYOUT_ROOT,'index_pending.json'));if(!raw)return null;
 const pointer=JSON.parse(raw),p=pointer.operation;check(pointer.schemaVersion===1&&pointer.kind==='pending_fixed_selection_index_transaction'&&p&&hash(p.sha256)&&inside(path.join(LAYOUT_ROOT,'index_runs'),p.path)&&path.basename(p.path)==='operation.json','invalid pending index pointer');
 const b=await readExactFile(LAYOUT_ROOT,p.path,p.sha256),op=JSON.parse(b);
 check(at(p.path,path.join(LAYOUT_ROOT,'index_runs',op.token,'operation.json')),'pending operation path differs');validatePendingIndexOperation(op,{revision,takeover,outputs,last});
 for(const x of op.outputs)await readExactFile(LAYOUT_ROOT,x.snapshotPath,x.sha256);
 return op;
}

export function validatePendingIndexOperation(op,{revision,takeover,outputs,last}){
 check(op?.schemaVersion===1&&op.kind==='fixed_selection_index_transaction'&&op.revisionId===REVISION_ID&&/^[0-9a-f-]{36}$/.test(op.token)&&op.newProductionPlanSha256===PLAN_SHA&&op.selectionSha256===SELECTION_SHA&&op.layoutManifestSha256===MANIFEST_SHA&&op.takeoverManifestSha256===takeover.sha256&&Number.isFinite(Date.parse(op.createdAt)),'foreign pending transaction');
 const selfHash=sha(jb(op)),alreadyReceipted=last?.value?.operation?.sha256===selfHash;
 check(op.priorReceiptSha256===(last?.sha256||null)||alreadyReceipted,'pending prior receipt binding changed');
 const desc=outputDescriptors(revision);check(op.outputs?.length===4&&outputs.length===4,'pending output set incomplete');
 for(const [i,d]of desc.entries()){
  const x=op.outputs[i],authorizedOld=alreadyReceipted?x.previousSha256:last?.value?.files[i]?.sha256||takeover.manifest.entries[i].priorSha256;
  check(x.id===d.id&&at(x.path,d.path)&&hash(x.previousSha256)&&[authorizedOld,sha(outputs[i].bytes)].includes(x.previousSha256)&&x.sha256===sha(outputs[i].bytes)&&x.bytes===outputs[i].bytes.length&&at(x.snapshotPath,path.join(LAYOUT_ROOT,'index_runs',op.token,d.id+'.md'))&&at(x.stagePath,d.path+'.layout-writing-'+op.token),'pending output path/bytes/authorized prior not fresh verified reconstruction');
 }
 check(op.generationId===sha(jb(outputs.map(o=>({id:o.id,path:o.path,sha256:sha(o.bytes)})))),'pending generation hash differs');return op;
}

export async function main(args=process.argv.slice(2)){
 const {mode}=parseSelectionIndexArguments(args),revision=validateFixedSelection(await loadLayoutRevision()),takeover=await readTakeover(revision,{draftAllowed:mode!=='--write'});
 if(mode==='--init-takeover'){
  check(!takeover.initialized,'takeover manifest already initialized; do not recapture old indexes');
  const outputs=takeover.manifest.entries.map(e=>[e.snapshotPath,null]);for(const o of outputs)o[1]=await publicBytes(takeover.manifest.entries.find(e=>e.snapshotPath===o[0]).path);
  for(const [f,b]of outputs)check(sha(b)===takeover.manifest.entries.find(e=>e.snapshotPath===f).priorSha256,'old index changed during takeover capture');
  await writeIndependentFiles(LAYOUT_ROOT,[...outputs,[path.join(LAYOUT_ROOT,TAKEOVER_NAME),takeover.raw]]);console.log(JSON.stringify({privateTakeoverInitialized:true,takeoverManifestSha256:takeover.sha256,publicWrites:0,actualPublicationPerformed:false}));return;
 }
 const rows=await collectSelectionRows(revision),outputs=renderSelectionIndexes(revision,rows),last=await lastReceipt(revision,takeover),operation=takeover.initialized?await pendingOperation(revision,takeover,outputs,last):null;
 if(last)for(const completed of last.value.completedLessons)check(rows.some(r=>r.key===completed.key&&r.status==='已完成'&&same(r.receipt,completed.receipt)&&same(r.quality,completed.quality)),'previously receipted selected publication disappeared or changed');
 for(const o of outputs)assertIndexOwnership(await publicBytes(o.path),o,{takeover,lastReceipt:last?.value,expectedBytes:o.bytes,pendingOperation:operation});
 let writeResult=null;
 if(mode==='--write'){
  const locks=await acquireIndexLocks();try{
   for(const o of outputs)assertIndexOwnership(await publicBytes(o.path),o,{takeover,lastReceipt:last?.value,expectedBytes:o.bytes,pendingOperation:operation});
   if(last&&!operation&&(await Promise.all(outputs.map(async o=>(await publicBytes(o.path)).equals(o.bytes)))).every(Boolean))writeResult={publicWrites:0,alreadyCurrent:true};
   else writeResult=await writeIndexTransaction({revision,takeover,rows,outputs,last,operation,regular:strictRegular,ensureDirectory:strictDirectory,verifyInputs:async()=>{check(await hashFile(revision.oldContext.planFile)===OLD_PLAN_SHA&&await hashFile(revision.newContext.planFile)===PLAN_SHA&&await hashFile(path.join(LAYOUT_ROOT,'layout_revision_manifest.json'))===MANIFEST_SHA&&await hashFile(path.join(LAYOUT_ROOT,'release_selection.json'))===SELECTION_SHA,'fixed revision drift during index write');await reverifyCompletedSelectionRows(revision,rows);await verifyCapturedPublishedBytes(rows);}});
  }finally{await releaseIndexLocks(locks);}
 }
 console.log(JSON.stringify({dryRun:mode==='--dry-run',takeoverInitialized:takeover.initialized,takeoverManifestSha256:takeover.sha256,completed:rows.filter(r=>r.status==='已完成').length,total:56,allComplete:rows.every(r=>r.status==='已完成'),selectionSha256:SELECTION_SHA,outputs:outputs.map(o=>({path:o.path,sha256:sha(o.bytes),completed:o.completed,total:o.total})),lessons:rows,...writeResult,actualPublicationPerformed:false,newReviewsCreated:false,ttsCalls:0},null,2));
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

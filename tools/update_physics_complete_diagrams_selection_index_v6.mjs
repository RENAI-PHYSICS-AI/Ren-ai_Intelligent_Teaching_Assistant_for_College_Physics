// UNUSED A08 exact-hold gate successor. Production selection/HEADER remain literal 1e52.
// Ownership metadata only: M/index_A08_v6_20261026. Never overwrite v4 history.
// Fixed original53 / complete-diagrams3 release indexes. Default zero-write.
// No media publication, source/voice/model/ASR/render/visual approval action.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,hashFile,loadProductionPlan} from './full_physics_production_plan.mjs';
import {verifyPublishedLesson} from './full_physics_publication_gate.mjs';
import {OLD_ROOT,LAYOUT_ROOT,loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,physicalRoot} from './prepare_physics_layout_revision.mjs';
import {AMENDMENT_ROOT} from './prepare_physics_a02p13_amendment.mjs';
import {HEADER as LEGACY_HEADER,MARKER as LEGACY_MARKER,validateA02FixedSelection,a02CompletedEntry,makeA02Takeover as makePreviousTakeover,validateA02IndexReceipt,verifyA02LastIndexReceiptEvidence} from './update_physics_a02p13_selection_index.mjs';
import {makeTakeoverManifest as makeOriginalTakeover,validateLastIndexReceipt,verifyLastIndexReceiptEvidence} from './update_physics_layout_selection_index.mjs';
import {COMPLETE_DIAGRAMS_ROOT as ROOT,REVISION_ID,MANIFEST_FILE,BASE_PLAN_SHA,BASE_MANIFEST_SHA,BASE_SELECTION_SHA,BACKUP_RECEIPT_SHA,loadCompleteDiagramsRevision,validateCompleteSelection,verifyCompleteDiagramsBaseline} from './prepare_physics_complete_diagrams_revision_v2.mjs';
import {makeCompleteTakeover as makeHistoricalV4Takeover,verifyCompleteLastIndexReceiptEvidence as verifyHistoricalV4ReceiptEvidence} from './update_physics_complete_diagrams_selection_index_v4.mjs';
export {ROOT};
export const INDEX_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024/index_A08_v6_20261026');
export const HISTORICAL_V4_FILE=path.resolve('tools/update_physics_complete_diagrams_selection_index_v4.mjs');
export const HISTORICAL_V4_SHA='6b0b565424cb691b6e16646e36f6f2915f569518400d8f03ec80aadc6736feb5';
export const HISTORICAL_V4_TAKEOVER_SHA='b347bd7fafb333432df5f849121dda22565323f97b56344f388c952c61aa0da8';
export const HISTORICAL_V4_RECEIPT_SHA='491095aaeb8a62b497ca7568dd1f99e319e9fcabce49038df374e89a9a7fce97';
export const HISTORICAL_V4_OPERATION_SHA='0c6a7e37de648d097d849a11de0e634bb28024cc2db4ce1614efc76ba6455eb8';
export const HISTORICAL_V4_STAGE_SHA='b8c8efa089cc739e597393b2abd23fd2b8fa3bd2153022557c5a764a7c025d9b';
export const HISTORICAL_V4_TOKEN='49768bf2-9ced-4f19-88ea-4681e22e208b';
export const HISTORICAL_V4_GENERATION='e2055e20794e1f574c6077a142e6eb584b9294332a755f5ad0abed4a3a97e20c';
export const A08_GATE_FILE=path.resolve('tools/full_physics_layout_publication_gate_a08_v2.mjs');
export const A08_GATE_SHA='9fd9ef84a8edf5f95ada2ffd2d1e040a142b69052a6d42fc93a61268942dec0e';
export const PLAN_SHA='8ab4fb59d9a34b3df690666b161e0af04d99e94a3210ead9f138e490847c2f61';
export const MANIFEST_SHA='c81edb86bec3408db24b333c2f524adef4681424cc2d921726cf2dcf1bc8d4a8';
export const SELECTION_SHA='1e52a89bff84b39fde4234060f52149d2663e1b92b91bb79c9d39d7a213cf385';
export const LEGACY_WRITER=path.resolve('tools/update_physics_a02p13_selection_index.mjs');
export const LEGACY_WRITER_SHA='6ab0326939eb44a951dfa717cadd2295c1f9a5b2c18e3cbd0a7797b0127863c5';
export const LEGACY_TAKEOVER_SHA='26936b69e61f3214473c275706706ef490e29fa43c8be007fbc1d94987574a56';
// Separately frozen gate binding; no caller/root/pin override is accepted.
// Pure injected fixture seams never authorize a production invocation.
export const COMPLETE_GATE_SHA='f1ef52d05b4206b58d74124b6d6c3aef74c5a20d557674ff01a1372a35cbdc3f';
export const COMPLETE_GATE_FILE=path.resolve('tools/full_physics_complete_diagrams_publication_gate_v3.mjs');
export const GLOBAL_LOCK=path.join(ROOT,'.complete_diagrams_release_index.lock.json');
export const MARKER='<!-- generated: physics-complete-diagrams-selection-index-v1; fixed-original53-complete3 -->';
export const HEADER=MARKER+'\n<!-- selection-sha256: '+SELECTION_SHA+'; plan-sha256: '+PLAN_SHA+'; manifest-sha256: '+MANIFEST_SHA+'; base-selection-sha256: '+BASE_SELECTION_SHA+' -->\n';
export const TAKEOVER_FILE=path.join(INDEX_ROOT,'index_takeover_manifest.json');
const SELF=fileURLToPath(import.meta.url),jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o),ref=(p,h)=>({path:p,sha256:h});
const check=(v,m)=>{if(!v)throw Error('Complete fixed56 index: '+m);},at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b),hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/u.test(s);
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(s);
const key=l=>l.courseId+'-'+String(l.lessonNo).padStart(2,'0'),fixed=k=>['dawua-01','dawua-02','dawua-04'].includes(k),clean=s=>String(s).replace(/[\r\n|]/gu,' ').trim();
const receiptPath=l=>path.join(l.workDirectory,'full_publication_receipt.json'),qualityPath=l=>path.join(l.workDirectory,'publication_quality_gate.json');
function decoded(b){let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{throw Error('Complete fixed56 index: invalid UTF8 bytes');}check(!s.includes('\uFFFD'),'replacement-damaged index bytes');return s;}
const exists=async p=>{try{await fs.lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const identity=(s,b)=>({dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:b.length,sha256:sha(b)});
const validIdentity=s=>s&&typeof s.dev==='string'&&/^\d+$/u.test(s.dev)&&typeof s.ino==='string'&&/^\d+$/u.test(s.ino)&&s.nlink==='1'&&Number.isSafeInteger(s.bytes)&&s.bytes>0&&hash(s.sha256)&&same(Object.keys(s).sort(),['dev','ino','nlink','bytes','sha256'].sort());
export function parseCompleteIndexArguments(args){check(Array.isArray(args)&&args.length<=1&&(!args.length||['--dry-run','--write','--init-takeover'].includes(args[0])),'fixed default/--dry-run, --write or --init-takeover only');return {mode:args[0]||'--dry-run'};}
export function validateCompleteFixedSelection(r){
 check(r?.newContext&&at(r.newContext.root,ROOT)&&r.newContext.planSha256===PLAN_SHA&&r.manifestSha256===MANIFEST_SHA&&r.selectionSha256===SELECTION_SHA&&r.manifest?.revisionId===REVISION_ID&&same(r.rows?.map(x=>x.key),['dawua-01','dawua-02','dawua-04'])&&same(r.manifest.rows,r.rows),'exact initialized new three revision');
 const a=validateA02FixedSelection(r.legacyAmendment);check(a.newContext.planSha256===BASE_PLAN_SHA&&a.manifestSha256===BASE_MANIFEST_SHA&&a.selectionSha256===BASE_SELECTION_SHA&&same(a.selection,r.baseAmendment.selection)&&same(a.newContext.plan,r.baseAmendment.newContext.plan)&&same(r.legacyLayout,a.baseRevision),'exact base A02/layout histories');
 validateCompleteSelection(a.selection,r.selection,PLAN_SHA,MANIFEST_SHA,r.rows);
 check(r.selection.kind==='immutable_exact_56_complete_diagrams_three_additive_release_selection'&&at(r.selection.newRoot,ROOT)&&r.newContext.plan.lessons.length===56,'selection identity/full56');
 for(let i=0;i<56;i++){const s=r.selection.lessons[i],l=r.newContext.plan.lessons[i];check(s.globalOrder===i+1&&s.key===key(l),'exact ordered key');if(fixed(s.key)){const row=r.rows.find(x=>x.key===s.key),n=l.lessonNo,p=n===1?31:34;check(l.courseId==='dawua'&&l.course==='大学物理A'&&same(l.scopePages,Array.from({length:p},(_,j)=>j+1))&&same(l.sourceHashes,row.futureSourceHashes)&&at(l.workDirectory,path.join(ROOT,'dawua','lesson'+String(n).padStart(2,'0'))),'new three page/source/work identity');}}
 return r;
}
export function completeIndexDescriptors(r){validateCompleteFixedSelection(r);return [...COURSES.map(c=>({id:c.id,course:c.course,path:path.join(PUBLIC_ROOT,c.relativeDirectory,'教学视频_课次索引.md'),snapshotPath:path.join(INDEX_ROOT,'index_takeover_snapshots',c.id+'.md')})),{id:'total',course:null,path:path.join(PUBLIC_ROOT,'大学物理2AB_教学视频总索引.md'),snapshotPath:path.join(INDEX_ROOT,'index_takeover_snapshots','total.md')}];}
function selectedLesson(r,s,i){return s.selected==='complete-diagrams'?r.newContext.plan.lessons[i]:s.selected==='layout'?r.legacyLayout.newContext.plan.lessons[i]:r.legacyLayout.oldContext.plan.lessons[i];}
export function completeCompletedEntry(l,s,v){const row=a02CompletedEntry(l,s,v);return {...row,reason:s.selected==='complete-diagrams'?'完整原图修订版已实际新片验收并发布；原声与历史ASR传递链、当前五文件已核验':s.selected==='layout'?'所选原版式修订版已通过当前严格门并实际发布':'所选原pi版已通过当前严格门并实际发布'};}
export async function collectCompleteSelectionRows(r,{has=exists,verifyPi=verifyPublishedLesson,verifyLayout,verifyA08,verifyComplete,legacyBaseline=verifyLayoutLessonBaseline,completeBaseline=verifyCompleteDiagramsBaseline}={}){
 validateCompleteFixedSelection(r);const rows=[];
 for(const [i,s]of r.selection.lessons.entries()){const l=selectedLesson(r,s,i),receipt=await has(receiptPath(l)),quality=await has(qualityPath(l));if(receipt||quality){check(receipt&&quality,'partial actual selected receipt/quality: '+s.key);let v;try{if(s.selected==='complete-diagrams')v=await(verifyComplete||(await import('./full_physics_complete_diagrams_publication_gate_v3.mjs')).verifyPublishedCompleteDiagramsLesson)(r,r.rows.find(x=>x.key===s.key));else if(s.selected==='layout')v=await(s.key==='dawua-08'?(verifyA08||(await import('./full_physics_layout_publication_gate_a08_v2.mjs')).verifyPublishedLayoutLesson):(verifyLayout||(await import('./full_physics_layout_publication_gate.mjs')).verifyPublishedLayoutLesson))(r.legacyLayout,l);else v=await verifyPi(r.legacyLayout.oldContext,l);}catch(e){throw Error('Complete fixed56 index: invalid actual selected publication '+s.key+': '+e.message,{cause:e});}rows.push(completeCompletedEntry(l,s,v));continue;}
  let reason='等待所选完整课实际验收与五文件发布，配音/待审视频不计完成';
  if(s.selected!=='pi'){const b=s.selected==='complete-diagrams'?await completeBaseline(r,r.rows.find(x=>x.key===s.key),{requireCommitted:true}):await legacyBaseline(r.legacyLayout,l,{requireCommitted:true});check(b&&typeof b.ready==='boolean','source readiness must be explicit');reason=!b.ready?'所选源尚未完成精确owned提交；不回退旧片':await has(path.join(l.workDirectory,'visual_review_hold.json'))?'所选新片仍待整课及完整原图逐缺口真实验收；不回退旧片':'所选源已提交，等待新片、继承证据、真实验收与五文件发布';}
  rows.push({courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,key:s.key,title:l.title,selected:s.selected,status:'制作中',pageCount:l.scopePages.length,reason});
 }return rows;
}
export function assertCompleteNoCompletedRegression(rows,previous,superseded=[]){for(const p of previous||[]){const old=superseded.find(x=>same(x.previous,p));if(old){check(['dawua-01','dawua-04'].includes(p.key)&&p.selected==='layout'&&old.historicalOnly===true&&old.notCountedAsNewComplete===true&&same({path:old.historicalReceipt?.path,sha256:old.historicalReceipt?.sha256},p.receipt)&&old.historicalFive?.length===5&&rows.some(r=>r.key===p.key&&r.selected==='complete-diagrams'),'only exact historical A01/A04 supersession');continue;}check(rows.some(r=>r.key===p.key&&r.selected===p.selected&&r.status==='已完成'&&same(r.receipt,p.receipt)&&same(r.quality,p.quality)),'previous completed selected publication disappeared/changed: '+p.key);}return true;}
export function renderCompleteIndexes(r,rows){
 const ds=completeIndexDescriptors(r);check(rows.length===56&&same(rows.map(x=>x.key),r.selection.lessons.map(s=>s.key)),'exact rows56 order');const time=t=>{const n=Math.floor(t);return(n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0');},label=s=>s==='complete-diagrams'?'完整原图修订版':s==='layout'?'原版式修订版':'原pi验收版',note='已确认本人音色AI合成配音，不是90分钟课堂实录。ASR与字节覆盖不等于逐句听审；字幕逐词语义对齐尚未核验。';
 const outputs=ds.slice(0,3).map(d=>{const group=rows.filter(x=>x.courseId===d.id),done=group.filter(x=>x.status==='已完成').length;let t=HEADER+'# '+d.course+'：教学视频课次索引\n\n已完成'+done+'/'+group.length+'课。固定其余53课原选版、三课完整原图修订；缺少新片不回退旧版。\n\n'+note+'\n\n| 课次 | 内容 | 选版 | 状态 | 时长 | 文件与进度 |\n|---:|---|:---:|:---:|:---:|---|\n';for(const x of group)t+='| '+String(x.lessonNo).padStart(2,'0')+' | '+clean(x.title)+' | '+label(x.selected)+' | '+x.status+' | '+(x.status==='已完成'?time(x.durationSeconds):'—')+' | '+(x.status==='已完成'?'[播放视频](<'+x.video.replaceAll('\\','/')+'>) · [章节时间表](<'+x.chapters.replaceAll('\\','/')+'>)':clean(x.reason))+' |\n';return {...d,bytes:Buffer.from(t+'\n只统计当前所选完整成片；原课件和已有分模块视频保留。\n'),completed:done,total:group.length};});
 let t=HEADER+'# 大学物理2、A、B：教学视频总索引\n\n已完成'+rows.filter(x=>x.status==='已完成').length+'/56课。固定35课原版式修订版、18课原pi验收版、3课完整原图修订版；未验收新版不得回退旧片。\n\n| 课程 | 完整成片 | 课次索引 |\n|---|:---:|---|\n';for(const o of outputs)t+='| '+o.course+' | '+o.completed+'/'+o.total+' | [按课次查看](<'+o.path.replaceAll('\\','/')+'>) |\n';outputs.push({...ds[3],bytes:Buffer.from(t+'\n仅当前所选receipt、严格质量门、源和公开五件当前通过才计完成。\n\n'+note+'\n'),completed:rows.filter(x=>x.status==='已完成').length,total:56});return outputs;
}
export function makeCompleteTakeover(r,capture,toolSha){
 const ds=completeIndexDescriptors(r),h=capture?.historical;
 check(hash(toolSha)&&h&&h.receiptSha256===HISTORICAL_V4_RECEIPT_SHA&&h.takeoverSha256===HISTORICAL_V4_TAKEOVER_SHA&&h.operationSha256===HISTORICAL_V4_OPERATION_SHA&&h.stageLedgerSha256===HISTORICAL_V4_STAGE_SHA&&capture.prior?.length===4&&h.receipt.files?.length===4,'verified fixed v4 closure and current four bytes required');
 check(h.receipt.schemaVersion===1&&h.receipt.kind==='actual_complete_diagrams_fixed56_index_write'&&h.receipt.actualIndexesWritten===true&&h.receipt.newPlanSha256===PLAN_SHA&&h.receipt.manifestSha256===MANIFEST_SHA&&h.receipt.selectionSha256===SELECTION_SHA&&h.receipt.takeoverManifestSha256===HISTORICAL_V4_TAKEOVER_SHA&&h.receipt.token===HISTORICAL_V4_TOKEN&&h.receipt.generationId===HISTORICAL_V4_GENERATION&&same(h.receipt.operation,ref(path.join(ROOT,'index_runs',HISTORICAL_V4_TOKEN,'operation.json'),HISTORICAL_V4_OPERATION_SHA))&&same(h.receipt.stagedLedger,ref(path.join(ROOT,'index_runs',HISTORICAL_V4_TOKEN,'staged.json'),HISTORICAL_V4_STAGE_SHA)),'fixed v4 plan/selection/generation/op/stage identity required');
 check(Array.isArray(h.stageLedger?.files)&&same(h.stageLedger.files.map(f=>f.id),ds.map(d=>d.id)),'fixed ordered v4 four-stage proof required');
 check(Array.isArray(h.receipt.completedLessons)&&h.receipt.completedLessons.length===19&&new Set(h.receipt.completedLessons.map(v=>v.key)).size===19,'fixed19 historical completed entries required');
 const entries=ds.map((d,i)=>{const f=h.receipt.files[i],p=capture.prior[i],w=h.stageLedger.files[i];check(at(f.path,d.path)&&at(p.path,d.path)&&Buffer.isBuffer(p.bytes)&&sha(p.bytes)===f.sha256&&p.bytes.length===f.bytes&&decoded(p.bytes).startsWith(HEADER)&&validIdentity(p.identity)&&same(p.identity,stageIdentity(w))&&p.identity.sha256===f.sha256&&p.identity.bytes===f.bytes,'first successor requires exact v4 current four original stage inodes/bytes');return {...d,priorSha256:f.sha256,priorBytes:f.bytes,priorIdentity:clone(p.identity),priorSnapshot:ref(d.snapshotPath,f.sha256)};});
 const snap=n=>path.join(INDEX_ROOT,'index_takeover_snapshots',n);
 return {schemaVersion:1,kind:'owned_fixed56_a08_exact_hold_gate_index_successor_takeover',revisionId:REVISION_ID,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,oldWriter:ref(HISTORICAL_V4_FILE,HISTORICAL_V4_SHA),newWriter:ref(SELF,toolSha),a08Gate:ref(A08_GATE_FILE,A08_GATE_SHA),other55VerifierRoutesUnchanged:true,productionSelectionObjectsUnchanged:true,outputHeader:HEADER,oldMarker:MARKER,newMarker:MARKER,priorTakeover:ref(path.join(ROOT,'index_takeover_manifest.json'),HISTORICAL_V4_TAKEOVER_SHA),priorIndexReceipt:ref(path.join(ROOT,'index_receipt.json'),HISTORICAL_V4_RECEIPT_SHA),priorOperation:clone(h.receipt.operation),priorStageLedger:clone(h.receipt.stagedLedger),priorTakeoverSnapshot:ref(snap('v4_takeover.json'),HISTORICAL_V4_TAKEOVER_SHA),priorReceiptSnapshot:ref(snap('v4_receipt.json'),HISTORICAL_V4_RECEIPT_SHA),priorOperationSnapshot:ref(snap('v4_operation.json'),HISTORICAL_V4_OPERATION_SHA),priorStageLedgerSnapshot:ref(snap('v4_staged.json'),HISTORICAL_V4_STAGE_SHA),priorGenerationId:h.receipt.generationId,priorToken:h.receipt.token,priorCompletedLessons:clone(h.receipt.completedLessons),supersededCompletedLessons:[],entries,publicWrites:0,newApprovalsCreated:false};
}
// V6 INIT-ONLY FIXED SNAPSHOTS BEGIN. This is not the generic evidence writer.
const takeoverPaths=()=>[...['dawu2','dawua','dawub','total'].map(id=>path.join(INDEX_ROOT,'index_takeover_snapshots',id+'.md')),...['v4_takeover.json','v4_receipt.json','v4_operation.json','v4_staged.json'].map(n=>path.join(INDEX_ROOT,'index_takeover_snapshots',n)),TAKEOVER_FILE];
export function deriveCompleteTakeoverWrites(r,t,toolSha){
 check(t?.initialized===false&&t.capture&&Buffer.isBuffer(t.raw),'only a fresh fully verified v4 capture can seed private init');
 const expected=makeCompleteTakeover(r,t.capture,toolSha),raw=jb(expected),h=t.capture.historical;
 check(same(t.manifest,expected)&&t.raw.equals(raw)&&t.sha256===sha(raw),'fresh takeover does not equal its fixed capture');
 const historical=[['takeoverBytes',HISTORICAL_V4_TAKEOVER_SHA],['receiptBytes',HISTORICAL_V4_RECEIPT_SHA],['operationBytes',HISTORICAL_V4_OPERATION_SHA],['stageLedgerBytes',HISTORICAL_V4_STAGE_SHA]];
 for(const [name,digest]of historical)check(Buffer.isBuffer(h[name])&&sha(h[name])===digest,'fixed v4 raw snapshot differs: '+name);
 check(h.receiptBytes.equals(jb(h.receipt))&&h.stageLedgerBytes.equals(jb(h.stageLedger)),'v4 raw/parsed capture differs');
 const result=expected.entries.map(e=>[e.snapshotPath,Buffer.from(t.capture.prior.find(p=>at(p.path,e.path)).bytes)]);
 for(const [name,property]of [['priorTakeoverSnapshot','takeoverBytes'],['priorReceiptSnapshot','receiptBytes'],['priorOperationSnapshot','operationBytes'],['priorStageLedgerSnapshot','stageLedgerBytes']])result.push([expected[name].path,Buffer.from(h[property])]);
 result.push([TAKEOVER_FILE,Buffer.from(raw)]);check(same(result.map(x=>x[0]),takeoverPaths()),'exact nine fixed takeover paths required');return result;
}
// IO injection is for RAM fixtures only; there is no root or permission override.
// Successful private copying is not source/publication readiness. Failed attempts
// remain untouched: no identical-existing-file adoption, cleanup or auto-resume.
export async function writeFreshCompleteTakeoverFiles(writes,{io=fs}={}){
 check(Array.isArray(writes)&&writes.length===9&&same(writes.map(x=>Array.isArray(x)?x[0]:null),takeoverPaths()),'only the exact fixed nine private init files are writable');
 const expected=writes.map(([file,b])=>{check(Buffer.isBuffer(b)&&b.length>0,'nonempty exact raw buffers required');return {path:file,bytes:Buffer.from(b)};});
 const parent=path.dirname(INDEX_ROOT),snapshots=path.join(INDEX_ROOT,'index_takeover_snapshots'),dirs=new Map(),created=new Map();
 const dirId=s=>({dev:String(s.dev),ino:String(s.ino)});
 const fileId=s=>({dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:s.size});
 const regular=s=>s?.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&/^\d+$/u.test(String(s.dev))&&/^\d+$/u.test(String(s.ino));
 async function directory(p,real){const s=await io.lstat(p),actual=await io.realpath(p);check(s.isDirectory()&&!s.isSymbolicLink()&&actual===real,'private init directory alias: '+p);const id={...dirId(s),realPath:actual};check(/^\d+$/u.test(id.dev)&&/^\d+$/u.test(id.ino)&&(!dirs.has(p)||same(dirs.get(p),id)),'private init directory identity drift');dirs.set(p,id);}
 const parentReal=path.join(await io.realpath(path.dirname(parent)),path.basename(parent));await directory(parent,parentReal);
 const rootReal=path.join(parentReal,path.basename(INDEX_ROOT)),snapshotReal=path.join(rootReal,'index_takeover_snapshots');
 // The one M-child exception must still be physically disjoint from every
 // production root and the public tree; only the evidence parent is exempt.
 for(const protectedRoot of [ROOT,AMENDMENT_ROOT,LAYOUT_ROOT,OLD_ROOT,PUBLIC_ROOT]){const real=path.join(await io.realpath(path.dirname(protectedRoot)),path.basename(protectedRoot));await directory(protectedRoot,real);check(!at(rootReal,real)&&!inside(real,rootReal)&&!inside(rootReal,real),'private init physical root overlaps production/public');}
 try{await io.lstat(INDEX_ROOT);throw Error('Complete fixed56 index: fresh V6 init root already exists; preserve partial attempt');}catch(e){if(e.code!=='ENOENT')throw e;}
 await io.mkdir(INDEX_ROOT);await directory(INDEX_ROOT,rootReal);await directory(parent,parentReal);
 await io.mkdir(snapshots);await directory(snapshots,snapshotReal);
 const checkDirs=async()=>{for(const [p,r]of [...dirs])await directory(p,r.realPath);};
 async function readSaved(f){
  await checkDirs();const a=await io.lstat(f.path),real=await io.realpath(f.path);check(regular(a)&&real===path.join(rootReal,path.relative(INDEX_ROOT,f.path)),'private init output alias/hardlink');
  const b=await io.readFile(f.path),z=await io.lstat(f.path);check(regular(z)&&same(fileId(a),fileId(z))&&Buffer.isBuffer(b)&&b.equals(f.bytes)&&z.size===b.length&&same(fileId(z),created.get(f.path)),'private init output bytes/identity drift');
 }
 async function names(){
  await checkDirs();check(same((await io.readdir(INDEX_ROOT)).sort(),['index_takeover_manifest.json','index_takeover_snapshots']),'unknown/missing private init root entry');
  check(same((await io.readdir(snapshots)).sort(),takeoverPaths().slice(0,8).map(f=>path.basename(f)).sort()),'unknown/missing private snapshot entry');
 }
 for(const f of expected){
  await checkDirs();const h=await io.open(f.path,'wx');let id;
  try{const before=await h.stat();check(regular(before),'new private file is not independent regular nlink1');await h.writeFile(f.bytes);await h.sync();const after=await h.stat();check(regular(after)&&same(dirId(before),dirId(after))&&after.size===f.bytes.length,'private handle identity/write differs');id=fileId(after);}finally{await h.close();}
  check(![...created.values()].some(v=>v.dev===id.dev&&v.ino===id.ino),'private snapshots share an inode');created.set(f.path,id);await readSaved(f);
 }
 const verify=async()=>{await names();for(const f of expected)await readSaved(f);await names();for(const f of expected)await readSaved(f);await names();return true;};
 await verify();return {fileCount:9,files:expected.map(f=>({path:f.path,sha256:sha(f.bytes),...created.get(f.path)})),verify,failedAttemptCleanupPerformed:false,notACrossFileAtomicTransaction:true};
}
// V6 INIT-ONLY FIXED SNAPSHOTS END.
async function maybe(root,p){try{return await readExactFile(root,p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function verifyLegacyEvidence(r){
 check(await hashFile(LEGACY_WRITER)===LEGACY_WRITER_SHA,'retired writer byte drift');const traw=await readExactFile(AMENDMENT_ROOT,path.join(AMENDMENT_ROOT,'index_takeover_manifest.json'),LEGACY_TAKEOVER_SHA),t=JSON.parse(traw);check(traw.equals(jb(t))&&same(t.newWriter,ref(LEGACY_WRITER,LEGACY_WRITER_SHA))&&t.outputHeader===LEGACY_HEADER,'old immutable takeover/selfpin/header');
 const prior=[];for(const e of t.entries){check(completeIndexDescriptors(r).some(d=>d.id===e.id&&at(d.path,e.path)),'old snapshot path');const b=await readExactFile(AMENDMENT_ROOT,e.snapshotPath,e.priorSha256);check(b.length===e.priorBytes,'old snapshot size');prior.push({path:e.path,bytes:b});}
 // Reopen the retired layout-generation closure as history, never as current
 // selected publications or canonical-PDF readiness for superseded lessons.
 const originalRaw=await readExactFile(LAYOUT_ROOT,t.legacyTakeover.path,t.legacyTakeover.sha256),original=JSON.parse(originalRaw),originalPrior=[];
 for(const e of original.entries)originalPrior.push({path:e.path,bytes:await readExactFile(LAYOUT_ROOT,e.snapshotPath,e.priorSha256)});
 check(originalRaw.equals(jb(makeOriginalTakeover(r.legacyLayout,originalPrior,'1d9eb6486a79a99c21b1eb27146c3b45d0657bcd83978232fa78262f16de4fa6'))),'original layout takeover/history drift');
 await readExactFile(path.resolve('tools'),original.oldWriter.path,original.oldWriter.sha256);
 const olderRaw=await readExactFile(LAYOUT_ROOT,t.priorIndexReceipt.path,t.priorIndexReceipt.sha256),older=validateLastIndexReceipt(JSON.parse(olderRaw),r.legacyLayout,{sha256:t.legacyTakeover.sha256});await verifyLastIndexReceiptEvidence(older,olderRaw);
 check((await readExactFile(AMENDMENT_ROOT,t.priorReceiptSnapshot.path,t.priorReceiptSnapshot.sha256)).equals(olderRaw),'previous layout receipt snapshot drift');
 const olderStageRaw=await readExactFile(LAYOUT_ROOT,t.priorStageLedger.path,t.priorStageLedger.sha256),olderStage=JSON.parse(olderStageRaw);
 check(olderStage.kind==='all_four_index_stages_complete'&&olderStage.operationSha256===older.operation.sha256&&same(olderStage.files?.map(f=>f.id),completeIndexDescriptors(r).map(d=>d.id)),'previous layout staged ledger drift');
 for(const [i,f]of olderStage.files.entries())check(f.nlink==='1'&&typeof f.dev==='string'&&typeof f.ino==='string'&&f.sha256===older.files[i].sha256&&f.bytes===older.files[i].bytes,'previous layout stage identity/hash');
 check(traw.equals(jb(makePreviousTakeover(r.legacyAmendment,{receipt:older,receiptBytes:olderRaw,receiptSha256:sha(olderRaw),staged:t.priorStageLedger,prior},LEGACY_WRITER_SHA))),'retired A02 takeover full reconstruction differs');
 const raw=await readExactFile(AMENDMENT_ROOT,path.join(AMENDMENT_ROOT,'index_receipt.json')),value=validateA02IndexReceipt(JSON.parse(raw),r.legacyAmendment,{sha256:LEGACY_TAKEOVER_SHA}),proof=await verifyA02LastIndexReceiptEvidence(value,raw,{amendment:r.legacyAmendment,takeover:{sha256:LEGACY_TAKEOVER_SHA,manifest:t}});
 check(!await exists(path.join(AMENDMENT_ROOT,'index_pending.json'))&&!await exists(path.join(LAYOUT_ROOT,'index_pending.json'))&&!await exists(path.join(OLD_ROOT,'index_pending.json')),'retired pending transaction must finish before takeover/use');return {receipt:value,receiptBytes:raw,receiptSha256:sha(raw),staged:proof.stageLedgerRef,stageLedger:proof.stageLedger};
}
async function verifySupersessionArchives(r,t){for(const s of t.manifest.supersededCompletedLessons){const row=r.rows.find(x=>x.key===s.previous.key);await readExactFile(LAYOUT_ROOT,s.previous.receipt.path,s.previous.receipt.sha256);await readExactFile(LAYOUT_ROOT,s.previous.quality.path,s.previous.quality.sha256);const receipt=JSON.parse(await readExactFile(LAYOUT_ROOT,row.historicalPublicationReceipt.path,row.historicalPublicationReceipt.sha256));check(receipt.files.length===5&&same(receipt.files.map(f=>({path:f.path,sha256:f.sha256,bytes:f.bytes})),row.publicSnapshots.map(f=>({path:f.path,sha256:f.sha256,bytes:f.bytes}))),'historical oldfive receipt/archive mapping');for(const f of row.publicSnapshots){const a=await readExactFile(r.backup.receipt.materialRoot,f.backup,f.sha256),b=await readExactFile(r.backup.receipt.materialRoot,f.staging,f.sha256),sa=await fs.lstat(f.backup),sb=await fs.lstat(f.staging);check(a.length===f.bytes&&b.length===f.bytes&&a.equals(b)&&!(sa.dev===sb.dev&&sa.ino===sb.ino)&&await fs.realpath(f.backup)!==await fs.realpath(f.staging),'historical dual copies not exact independent');}}}
// Reopen v4 and every retired predecessor as immutable HISTORY, never invoke v4 main.
async function historicalV4(r){
 check(await hashFile(HISTORICAL_V4_FILE)===HISTORICAL_V4_SHA,'v4 frozen writer drift');
 const takeoverBytes=await readExactFile(ROOT,path.join(ROOT,'index_takeover_manifest.json'),HISTORICAL_V4_TAKEOVER_SHA),t=JSON.parse(takeoverBytes),c=await verifyLegacyEvidence(r),prior=[];
 for(const e of t.entries)prior.push({path:e.path,bytes:await readExactFile(ROOT,e.snapshotPath,e.priorSha256),identity:e.priorIdentity});
 check(takeoverBytes.equals(jb(makeHistoricalV4Takeover(r,{...c,prior},HISTORICAL_V4_SHA))),'v4 original SELF/history/snapshots reconstruction drift');
 await verifySupersessionArchives(r,{manifest:t});
 const receiptBytes=await readExactFile(ROOT,path.join(ROOT,'index_receipt.json'),HISTORICAL_V4_RECEIPT_SHA),receipt=JSON.parse(receiptBytes);
 const proof=await verifyHistoricalV4ReceiptEvidence(receipt,receiptBytes,{revision:r,takeover:{manifest:t,sha256:HISTORICAL_V4_TAKEOVER_SHA}});
 check(receipt.operation.sha256===HISTORICAL_V4_OPERATION_SHA&&receipt.stagedLedger.sha256===HISTORICAL_V4_STAGE_SHA&&receipt.completedLessons.length===19,'v4 fixed latest19/op/stage differ');
 const operationBytes=await readExactFile(ROOT,receipt.operation.path,HISTORICAL_V4_OPERATION_SHA),stageLedgerBytes=await readExactFile(ROOT,receipt.stagedLedger.path,HISTORICAL_V4_STAGE_SHA);
 check(!await exists(path.join(ROOT,'index_pending.json')),'v4 pending transaction must naturally finish, never take it over');
 return {takeoverBytes,takeoverSha256:HISTORICAL_V4_TAKEOVER_SHA,receipt,receiptBytes,receiptSha256:HISTORICAL_V4_RECEIPT_SHA,operationBytes,operationSha256:HISTORICAL_V4_OPERATION_SHA,stageLedgerBytes,stageLedgerSha256:HISTORICAL_V4_STAGE_SHA,stageLedger:proof.stageLedger};
}
async function captureLegacyCurrent(r){
 const h=await historicalV4(r),prior=[];
 for(const d of completeIndexDescriptors(r)){const b=await readExactFile(PUBLIC_ROOT,d.path),s=await fs.lstat(d.path),w=h.stageLedger.files.find(f=>f.id===d.id);check(same(identity(s,b),stageIdentity(w)),'successor capture requires original v4 current four stage inodes');prior.push({path:d.path,bytes:b,identity:identity(s,b)});}
 const capture={historical:h,prior},manifest=makeCompleteTakeover(r,capture,await hashFile(SELF));
 check(await hashFile(path.join(ROOT,'index_receipt.json'))===HISTORICAL_V4_RECEIPT_SHA,'v4 latest changed during capture');
 return {manifest,raw:jb(manifest),sha256:sha(jb(manifest)),capture,initialized:false};
}
async function readTakeover(r,{draftAllowed=false}={}){
 const raw=await maybe(INDEX_ROOT,TAKEOVER_FILE);
 if(!raw){check(draftAllowed&&!await exists(INDEX_ROOT),'fresh successor namespace required; preserve partial/unknown attempts');return captureLegacyCurrent(r);}
 const t=JSON.parse(raw),h=await historicalV4(r),prior=[];
 for(const e of t.entries)prior.push({path:e.path,bytes:await readExactFile(INDEX_ROOT,e.snapshotPath,e.priorSha256),identity:e.priorIdentity});
 const capture={historical:h,prior},expected=makeCompleteTakeover(r,capture,await hashFile(SELF));check(raw.equals(jb(expected)),'successor SELF/v4 history/four snapshot drift');
 for(const [name,b]of [['priorTakeoverSnapshot',h.takeoverBytes],['priorReceiptSnapshot',h.receiptBytes],['priorOperationSnapshot',h.operationBytes],['priorStageLedgerSnapshot',h.stageLedgerBytes]])check((await readExactFile(INDEX_ROOT,t[name].path,t[name].sha256)).equals(b),'successor historical independent snapshot drift '+name);
 return {manifest:t,raw,sha256:sha(raw),capture,initialized:true};
}

const stageIdentity=f=>({dev:f.dev,ino:f.ino,nlink:f.nlink,bytes:f.bytes,sha256:f.sha256});
export function validateCompleteIndexReceipt(r,a,takeover){
 const ds=completeIndexDescriptors(a);check(r?.schemaVersion===1&&r.kind==='actual_complete_diagrams_fixed56_index_write'&&r.revisionId===REVISION_ID&&r.newPlanSha256===PLAN_SHA&&r.manifestSha256===MANIFEST_SHA&&r.selectionSha256===SELECTION_SHA&&r.takeoverManifestSha256===takeover.sha256&&r.actualIndexesWritten===true,'latest index receipt binding differs');
 check(hash(r.generationId)&&uuid(r.token)&&Number.isFinite(Date.parse(r.createdAt))&&r.files?.length===4&&Array.isArray(r.completedLessons)&&new Set(r.completedLessons.map(x=>x.key)).size===r.completedLessons.length,'invalid generation/completed ledger');
 for(const [i,d]of ds.entries()){const f=r.files[i];check(at(f.path,d.path)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&at(f.snapshot?.path,path.join(INDEX_ROOT,'index_runs',r.token,d.id+'.md'))&&f.snapshot.sha256===f.sha256,'receipt output path/hash differs');}
 check(r.generationId===sha(jb(r.files.map((f,i)=>({id:ds[i].id,path:f.path,sha256:f.sha256}))))&&at(r.operation?.path,path.join(INDEX_ROOT,'index_runs',r.token,'operation.json'))&&hash(r.operation.sha256),'receipt generation/operation differs');
 check(at(r.stagedLedger?.path,path.join(INDEX_ROOT,'index_runs',r.token,'staged.json'))&&hash(r.stagedLedger.sha256),'receipt complete staged ledger path/hash missing');
 for(const v of r.completedLessons){const s=a.selection.lessons.find(s=>s.key===v.key);check(s&&s.selected===v.selected&&at(v.receipt?.path,path.join(s.selectedWorkDirectory,'full_publication_receipt.json'))&&hash(v.receipt.sha256)&&at(v.quality?.path,path.join(s.selectedWorkDirectory,'publication_quality_gate.json'))&&hash(v.quality.sha256),'receipt completed selection escaped exact root');}return r;
}
// Verify a PAST generation from its OWN immutable operation and snapshots.
// Never reconstruct it from today's rows/new rendered outputs. The readGuard
// seam permits pure fixtures; production retains exact physical-path checks.
export async function verifyCompleteLastIndexReceiptEvidence(r,raw,{revision:a,takeover,readGuard=readExactFile}={}){
 validateCompleteIndexReceipt(r,a,takeover);check(Buffer.isBuffer(raw)&&raw.equals(jb(r)),'latest receipt is not canonical raw JSON');
 async function read(file,h){const b=await readGuard(INDEX_ROOT,file,h);check(Buffer.isBuffer(b)&&sha(b)===h,'historical evidence raw SHA differs');return b;}
 const receiptSha=sha(raw),history=path.join(INDEX_ROOT,'index_runs',r.token,'receipt.json');
 check((await read(path.join(INDEX_ROOT,'index_receipt.json'),receiptSha)).equals(raw)&&(await read(history,receiptSha)).equals(raw),'latest receipt does not equal immutable actual history');
 const opRaw=await read(r.operation.path,r.operation.sha256),op=JSON.parse(opRaw),ds=completeIndexDescriptors(a);
 check(opRaw.equals(jb(op)),'historical operation is not canonical raw JSON');
 check(op.priorReceiptSha256===null||hash(op.priorReceiptSha256),'historical operation lacks prior receipt identity');
 check(Array.isArray(op.outputs)&&op.outputs.length===4,'historical operation needs exact four outputs');
 const expectedOutputs=ds.map((d,i)=>{const p=op.outputs[i],f=r.files[i];check(p&&p.id===d.id&&hash(p.previousSha256),'historical output ID/previous bytes differ');if(op.priorReceiptSha256===null)check(p.previousSha256===takeover.manifest.entries[i].priorSha256,'historical first generation did not start from captured old bytes');check(validIdentity(p.previousIdentity)&&p.previousIdentity.sha256===p.previousSha256,'historical previous inode binding');if(op.priorReceiptSha256===null)check(same(p.previousIdentity,takeover.manifest.entries[i].priorIdentity),'historical first previous inode differs');return {id:d.id,path:d.path,sha256:f.sha256,bytes:f.bytes,previousSha256:p.previousSha256,previousIdentity:p.previousIdentity,snapshotPath:f.snapshot.path,stagePath:d.path+'.complete-diagrams-writing-'+r.token};});
 const expectedOp={schemaVersion:1,kind:'fixed53_three_complete_diagrams_index_transaction',revisionId:REVISION_ID,token:r.token,generationId:r.generationId,createdAt:r.createdAt,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,priorReceiptSha256:op.priorReceiptSha256,outputs:expectedOutputs};
 check(same(op,expectedOp),'historical operation/receipt full binding differs');
 check(op.generationId===sha(jb(expectedOutputs.map(p=>({id:p.id,path:p.path,sha256:p.sha256})))),'historical operation generation differs');
 const expectedReceipt={schemaVersion:1,kind:'actual_complete_diagrams_fixed56_index_write',revisionId:REVISION_ID,token:op.token,generationId:op.generationId,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,actualIndexesWritten:true,createdAt:op.createdAt,operation:ref(r.operation.path,sha(opRaw)),stagedLedger:ref(r.stagedLedger.path,r.stagedLedger.sha256),files:expectedOutputs.map(p=>({path:p.path,sha256:p.sha256,bytes:p.bytes,snapshot:ref(p.snapshotPath,p.sha256)})),completedLessons:r.completedLessons.map(v=>({key:v.key,selected:v.selected,receipt:ref(v.receipt.path,v.receipt.sha256),quality:ref(v.quality.path,v.quality.sha256)}))};
 check(same(r,expectedReceipt),'historical actual receipt contains unexpected/unbound fields');
 for(const f of r.files){const b=await read(f.snapshot.path,f.sha256);check(b.length===f.bytes&&decoded(b).startsWith(HEADER),'historical snapshot size/header differs');}
 const ledgerPath=r.stagedLedger.path,ledgerRaw=await read(ledgerPath,r.stagedLedger.sha256),ledger=JSON.parse(ledgerRaw);
 check(Buffer.isBuffer(ledgerRaw)&&ledgerRaw.equals(jb(ledger)),'historical stage ledger is not canonical raw JSON');
 check(ledger.schemaVersion===1&&ledger.kind==='all_four_complete_diagrams_index_stages_complete'&&ledger.operationSha256===sha(opRaw)&&same(ledger.files?.map(v=>v.id),ds.map(d=>d.id)),'historical complete stage ledger binding differs');
 const expectedStageFiles=ds.map((d,i)=>{const p=ledger.files[i],f=r.files[i];check(typeof p.dev==='string'&&/^\d+$/u.test(p.dev)&&typeof p.ino==='string'&&/^\d+$/u.test(p.ino)&&p.nlink==='1'&&p.bytes===f.bytes&&p.sha256===f.sha256,'historical stage hash/bytes/independent inode fields differ');return {id:d.id,dev:p.dev,ino:p.ino,nlink:'1',bytes:f.bytes,sha256:f.sha256};});
 check(same(ledger,{schemaVersion:1,kind:'all_four_complete_diagrams_index_stages_complete',operationSha256:sha(opRaw),files:expectedStageFiles}),'historical stage ledger contains unexpected/unbound fields');
 return {operation:op,operationRef:ref(r.operation.path,sha(opRaw)),stageLedger:ledger,stageLedgerRef:ref(ledgerPath,sha(ledgerRaw))};
}
async function lastReceipt(a,t){const raw=await maybe(INDEX_ROOT,path.join(INDEX_ROOT,'index_receipt.json'));if(!raw)return null;const r=validateCompleteIndexReceipt(JSON.parse(raw),a,t);const evidence=await verifyCompleteLastIndexReceiptEvidence(r,raw,{revision:a,takeover:t});return {value:r,raw,sha256:sha(raw),evidence};}
export function assertCompleteIndexOwnership(current,d,{takeover,last,expectedBytes,operation}={}){
 check(Buffer.isBuffer(current),'missing public index; do not restore a deleted/user file');const h=sha(current),prior=takeover.manifest.entries.find(x=>x.id===d.id);check(prior&&at(prior.path,d.path),'foreign index output');
 if(operation){const p=operation.outputs.find(x=>x.id===d.id);check(p&&[p.previousSha256,p.sha256].includes(h),'current bytes not exact pending old/new');return h;}
 if(last){const p=last.files.find(x=>at(x.path,d.path));check(p&&decoded(current).startsWith(HEADER)&&h===p.sha256,'own-marker index was edited or latest receipt differs');return h;}
 check(decoded(current).startsWith(HEADER)&&h===prior.priorSha256&&current.length===prior.priorBytes,'first takeover requires exact frozen legacy current bytes');return h;
}
export function validateCompleteIndexOperation(op,{revision:a,takeover,outputs,last}){
 const ds=completeIndexDescriptors(a);check(op?.schemaVersion===1&&op.kind==='fixed53_three_complete_diagrams_index_transaction'&&op.revisionId===REVISION_ID&&uuid(op.token)&&op.newPlanSha256===PLAN_SHA&&op.manifestSha256===MANIFEST_SHA&&op.selectionSha256===SELECTION_SHA&&op.takeoverManifestSha256===takeover.sha256&&Number.isFinite(Date.parse(op.createdAt))&&op.outputs?.length===4&&outputs.length===4,'foreign/incomplete pending operation');
 const already=last?.value?.operation?.sha256===sha(jb(op));check(op.priorReceiptSha256===(last?.sha256||null)||already,'pending previous receipt drift');
 for(const [i,d]of ds.entries()){const p=op.outputs[i],authorized=already?p.previousSha256:last?.value?.files[i]?.sha256||takeover.manifest.entries[i].priorSha256;check(p.id===d.id&&at(p.path,d.path)&&p.previousSha256===authorized&&validIdentity(p.previousIdentity)&&p.previousIdentity.sha256===authorized&&(already||same(p.previousIdentity,last?stageIdentity(last.evidence.stageLedger.files[i]):takeover.manifest.entries[i].priorIdentity))&&p.sha256===sha(outputs[i].bytes)&&p.bytes===outputs[i].bytes.length&&at(p.snapshotPath,path.join(INDEX_ROOT,'index_runs',op.token,d.id+'.md'))&&at(p.stagePath,d.path+'.complete-diagrams-writing-'+op.token),'pending outputs/previous ownership differ');}
 check(op.generationId===sha(jb(outputs.map(o=>({id:o.id,path:o.path,sha256:sha(o.bytes)})))),'pending reconstructed generation differs');return op;
}
async function pending(a,t,outputs,last){const raw=await maybe(INDEX_ROOT,path.join(INDEX_ROOT,'index_pending.json'));if(!raw)return null;const p=JSON.parse(raw);check(p.kind==='pending_complete_diagrams_fixed56_index_transaction'&&p.schemaVersion===1&&hash(p.operation?.sha256)&&inside(path.join(INDEX_ROOT,'index_runs'),p.operation.path),'unknown pending pointer');const b=await readExactFile(INDEX_ROOT,p.operation.path,p.operation.sha256),op=validateCompleteIndexOperation(JSON.parse(b),{revision:a,takeover:t,outputs,last});check(at(p.operation.path,path.join(INDEX_ROOT,'index_runs',op.token,'operation.json')),'pending pointer escaped own run');for(const f of op.outputs)await readExactFile(INDEX_ROOT,f.snapshotPath,f.sha256);return op;}

// IO injection is solely for pure MemoryFS protocol fixtures. Production main
// supplies physical guards and fixed inputs, with no override CLI option.
// V3 terminal checkpoints read the saved generation, never rebind expected
// hashes/inodes from current files. They do not make four renames atomic.
export async function verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,receipt,receiptRaw,requireLatest=false,pendingState='pending',io=fs,regular}){
 check(typeof regular==='function'&&['pending','archived'].includes(pendingState),'terminal physical guards/pending state required');
 validateCompleteIndexOperation(op,{revision:a,takeover,outputs,last});
 check(ledger&&same(ledger,{schemaVersion:1,kind:'all_four_complete_diagrams_index_stages_complete',operationSha256:sha(jb(op)),files:ledger.files?.map(f=>({id:f.id,dev:f.dev,ino:f.ino,nlink:f.nlink,bytes:f.bytes,sha256:f.sha256}))})&&same(ledger.files.map(f=>f.id),op.outputs.map(p=>p.id)),'terminal original full stage ledger differs');
 const readStable=async(file,root,expected)=>{
  check(inside(root,file),'terminal evidence escaped fixed root');await regular(file,root);
  const first=await io.lstat(file);check(first.isFile()&&!first.isSymbolicLink()&&first.nlink===1,'terminal file is not independent regular original');
  const b=await io.readFile(file),second=await io.lstat(file);
  check(Buffer.isBuffer(b)&&second.isFile()&&!second.isSymbolicLink()&&second.nlink===1&&String(first.dev)===String(second.dev)&&String(first.ino)===String(second.ino)&&first.size===b.length&&second.size===b.length,'terminal file identity changed during read');
  if(expected!==undefined)check(Buffer.isBuffer(expected)&&b.equals(expected),'terminal immutable generation raw bytes changed');
  return {bytes:b,identity:identity(second,b)};
 };
 const operationFile=path.join(INDEX_ROOT,'index_runs',op.token,'operation.json'),ledgerFile=path.join(INDEX_ROOT,'index_runs',op.token,'staged.json');
 await readStable(operationFile,INDEX_ROOT,jb(op));await readStable(ledgerFile,INDEX_ROOT,jb(ledger));
 for(const [i,p]of op.outputs.entries()){
  const w=ledger.files[i],o=outputs[i];check(w.id===p.id&&validIdentity(stageIdentity(w))&&w.sha256===p.sha256&&w.bytes===p.bytes&&o.id===p.id&&at(o.path,p.path)&&Buffer.isBuffer(o.bytes)&&sha(o.bytes)===p.sha256&&o.bytes.length===p.bytes,'terminal expected output/stage identity differs');
  await readStable(p.snapshotPath,INDEX_ROOT,o.bytes);
 }
 const pointer={schemaVersion:1,kind:'pending_complete_diagrams_fixed56_index_transaction',operation:ref(operationFile,sha(jb(op)))},pointerFile=pendingState==='pending'?path.join(INDEX_ROOT,'index_pending.json'):path.join(INDEX_ROOT,'index_runs',op.token,'completed_pending.json');
 await readStable(pointerFile,INDEX_ROOT,jb(pointer));
 if(receiptRaw!==undefined){
  check(receipt&&Buffer.isBuffer(receiptRaw)&&receiptRaw.equals(jb(receipt)),'terminal canonical actual receipt required');
  validateCompleteIndexReceipt(receipt,a,takeover);
  check(same(receipt.operation,ref(operationFile,sha(jb(op))))&&same(receipt.stagedLedger,ref(ledgerFile,sha(jb(ledger))))&&same(receipt.files,op.outputs.map(p=>({path:p.path,sha256:p.sha256,bytes:p.bytes,snapshot:ref(p.snapshotPath,p.sha256)}))),'terminal receipt not bound to saved generation');
  await readStable(path.join(INDEX_ROOT,'index_runs',op.token,'receipt.json'),INDEX_ROOT,receiptRaw);
  if(requireLatest){
   await readStable(path.join(INDEX_ROOT,'index_receipt.json'),INDEX_ROOT,receiptRaw);
   const proof=await verifyCompleteLastIndexReceiptEvidence(receipt,receiptRaw,{revision:a,takeover,readGuard:async(root,file,h)=>{check(at(root,INDEX_ROOT),'terminal historical verifier root differs');const value=await readStable(file,INDEX_ROOT);check(sha(value.bytes)===h,'terminal historical raw SHA differs');return value.bytes;}});
   check(same(proof.operation,op)&&same(proof.stageLedger,ledger),'terminal reconstructed historical generation differs');
  }
 }else check(!requireLatest,'terminal latest cannot omit actual receipt');
 // Read ALL four destinations after generation/history checks, including outputs
 // renamed earlier. Same bytes at a different inode are not owned completion.
 for(const [i,p]of op.outputs.entries()){const actual=await readStable(p.path,PUBLIC_ROOT,outputs[i].bytes);check(same(actual.identity,stageIdentity(ledger.files[i])),'terminal public output no longer exact original staged inode/hash');}
 return {publicIndexFilesVerified:4};
}
export async function verifyCompleteNoopIndexGeneration({revision:a,takeover,last,outputs,io=fs,regular,verifyInputs}){
 check(last?.value&&Buffer.isBuffer(last.raw)&&typeof regular==='function'&&typeof verifyInputs==='function','no-op final current/history guards required');
 await verifyInputs();
 const proof=await verifyCompleteLastIndexReceiptEvidence(last.value,last.raw,{revision:a,takeover,readGuard:async(root,file,h)=>{check(at(root,INDEX_ROOT)&&inside(INDEX_ROOT,file),'no-op historical evidence escaped exact root');await regular(file,INDEX_ROOT);const b=await io.readFile(file);check(Buffer.isBuffer(b)&&sha(b)===h,'no-op historical evidence raw SHA drift');return b;}});
 await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op:proof.operation,ledger:proof.stageLedger,outputs,last,receipt:last.value,receiptRaw:last.raw,requireLatest:true,pendingState:'archived',io,regular});
 return {publicWrites:0,alreadyCurrent:true};
}

export async function writeCompleteIndexTransaction({revision:a,takeover,rows,outputs,last,operation,io=fs,verifyInputs,regular,ensureDirectory,now=()=>new Date().toISOString(),token=crypto.randomUUID()}){
 check(typeof verifyInputs==='function'&&typeof regular==='function'&&typeof ensureDirectory==='function','strict physical/input guards required');const pendingFile=path.join(INDEX_ROOT,'index_pending.json');let actualPublicRenames=0;
 const save=async(f,b)=>{check(inside(INDEX_ROOT,f),'private write escaped amendment root');await ensureDirectory(path.dirname(f),INDEX_ROOT);const h=await io.open(f,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await regular(f,INDEX_ROOT);check((await io.readFile(f)).equals(b),'exclusive evidence reread differs');};
 await verifyInputs();let op=operation;
 if(!op){
  const generationId=sha(jb(outputs.map(o=>({id:o.id,path:o.path,sha256:sha(o.bytes)}))));op={schemaVersion:1,kind:'fixed53_three_complete_diagrams_index_transaction',revisionId:REVISION_ID,token,generationId,createdAt:now(),newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,priorReceiptSha256:last?.sha256||null,outputs:[]};
  for(const o of outputs){await regular(o.path,PUBLIC_ROOT);const b=await io.readFile(o.path),s=await io.lstat(o.path);op.outputs.push({id:o.id,path:o.path,sha256:sha(o.bytes),bytes:o.bytes.length,previousSha256:sha(b),previousIdentity:identity(s,b),snapshotPath:path.join(INDEX_ROOT,'index_runs',token,o.id+'.md'),stagePath:o.path+'.complete-diagrams-writing-'+token});}validateCompleteIndexOperation(op,{revision:a,takeover,outputs,last});
  // A fresh random token has no owned public stage yet, even if a colliding
  // object happens to contain the desired bytes. Only a saved pending op may
  // resume its exact pre-ledger stages after an interruption.
  for(const p of op.outputs)try{await io.lstat(p.stagePath);throw Error('Complete fixed56 index: unowned stage exists for a fresh token');}catch(e){if(e.code!=='ENOENT')throw e;}
  await save(path.join(INDEX_ROOT,'index_runs',token,'operation.json'),jb(op));for(const o of outputs)await save(op.outputs.find(p=>p.id===o.id).snapshotPath,o.bytes);await save(pendingFile,jb({schemaVersion:1,kind:'pending_complete_diagrams_fixed56_index_transaction',operation:ref(path.join(INDEX_ROOT,'index_runs',token,'operation.json'),sha(jb(op)))}));
 }
 validateCompleteIndexOperation(op,{revision:a,takeover,outputs,last});await verifyInputs();
 const ledgerFile=path.join(INDEX_ROOT,'index_runs',op.token,'staged.json');let ledger;try{await regular(ledgerFile,INDEX_ROOT);ledger=JSON.parse(await io.readFile(ledgerFile));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!ledger){const files=[];for(const p of op.outputs){await regular(p.path,PUBLIC_ROOT);check(same(identity(await io.lstat(p.path),await io.readFile(p.path)),p.previousIdentity),'public index bytes/inode changed before all stages');try{await regular(p.stagePath,PUBLIC_ROOT);check(sha(await io.readFile(p.stagePath))===p.sha256,'foreign existing stage');}catch(e){if(e.code!=='ENOENT')throw e;const h=await io.open(p.stagePath,'wx');try{await h.writeFile(outputs.find(o=>o.id===p.id).bytes);await h.sync();}finally{await h.close();}}await regular(p.stagePath,PUBLIC_ROOT);const s=await io.lstat(p.stagePath);files.push({id:p.id,dev:String(s.dev),ino:String(s.ino),nlink:String(s.nlink),bytes:s.size,sha256:p.sha256});}ledger={schemaVersion:1,kind:'all_four_complete_diagrams_index_stages_complete',operationSha256:sha(jb(op)),files};await save(ledgerFile,jb(ledger));}
 check(ledger.schemaVersion===1&&ledger.kind==='all_four_complete_diagrams_index_stages_complete'&&ledger.operationSha256===sha(jb(op))&&same(ledger.files?.map(f=>f.id),op.outputs.map(p=>p.id)),'complete stage ledger missing/drift');
 check(same(ledger,{schemaVersion:1,kind:'all_four_complete_diagrams_index_stages_complete',operationSha256:sha(jb(op)),files:ledger.files.map(f=>({id:f.id,dev:f.dev,ino:f.ino,nlink:f.nlink,bytes:f.bytes,sha256:f.sha256}))}),'stage ledger contains unbound fields');
 // Verify EVERY stage/renamed target BEFORE performing this attempt's first
 // rename, including recovery. A poisoned fourth stage cannot yield three new
 // public indexes and then fail validation.
 for(const p of op.outputs){const w=ledger.files.find(f=>f.id===p.id);check(w&&w.nlink==='1'&&w.sha256===p.sha256,'stage record differs');await regular(p.path,PUBLIC_ROOT);const st=await io.lstat(p.path),h=sha(await io.readFile(p.path)),done=h===p.sha256&&String(st.dev)===w.dev&&String(st.ino)===w.ino&&st.size===w.bytes;if(!done){check(h===p.previousSha256&&same(identity(st,await io.readFile(p.path)),p.previousIdentity),'public output no longer exact owned old/new inode');await regular(p.stagePath,PUBLIC_ROOT);const s=await io.lstat(p.stagePath);check(String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes&&sha(await io.readFile(p.stagePath))===p.sha256,'stage inode/bytes drift');}}
 await verifyInputs();
 for(const p of op.outputs){const w=ledger.files.find(f=>f.id===p.id);await regular(p.path,PUBLIC_ROOT);let s=await io.lstat(p.path),h=sha(await io.readFile(p.path));if(!(h===p.sha256&&String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes)){check(h===p.previousSha256&&same(identity(s,await io.readFile(p.path)),p.previousIdentity),'public index changed during rename');await regular(p.stagePath,PUBLIC_ROOT);const st=await io.lstat(p.stagePath);check(String(st.dev)===w.dev&&String(st.ino)===w.ino&&st.size===w.bytes&&sha(await io.readFile(p.stagePath))===p.sha256,'stage changed during rename');await io.rename(p.stagePath,p.path);actualPublicRenames++;s=await io.lstat(p.path);h=sha(await io.readFile(p.path));}check(h===p.sha256&&String(s.dev)===w.dev&&String(s.ino)===w.ino&&s.size===w.bytes,'not exact staged renamed inode');}
 await verifyInputs();await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,io,regular});await regular(ledgerFile,INDEX_ROOT);const stageRaw=await io.readFile(ledgerFile);check(stageRaw.equals(jb(ledger)),'complete staged ledger changed before receipt recording');const receipt={schemaVersion:1,kind:'actual_complete_diagrams_fixed56_index_write',revisionId:REVISION_ID,token:op.token,generationId:op.generationId,newPlanSha256:PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,takeoverManifestSha256:takeover.sha256,actualIndexesWritten:true,createdAt:op.createdAt,operation:ref(path.join(INDEX_ROOT,'index_runs',op.token,'operation.json'),sha(jb(op))),stagedLedger:ref(ledgerFile,sha(stageRaw)),files:op.outputs.map(p=>({path:p.path,sha256:p.sha256,bytes:p.bytes,snapshot:ref(p.snapshotPath,p.sha256)})),completedLessons:rows.filter(r=>r.status==='已完成').map(r=>({key:r.key,selected:r.selected,receipt:r.receipt,quality:r.quality}))};
 const raw=jb(receipt),history=path.join(INDEX_ROOT,'index_runs',op.token,'receipt.json');try{check((await io.readFile(history)).equals(raw),'immutable receipt collision');}catch(e){if(e.code!=='ENOENT')throw e;await save(history,raw);}
 await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,receipt,receiptRaw:raw,io,regular});
 const latest=path.join(INDEX_ROOT,'index_receipt.json');let prior=null;try{prior=await io.readFile(latest);}catch(e){if(e.code!=='ENOENT')throw e;}check(prior===null?op.priorReceiptSha256===null:sha(prior)===op.priorReceiptSha256||prior.equals(raw),'latest receipt changed');if(!prior?.equals(raw)){const stage=path.join(INDEX_ROOT,'index_runs',op.token,'latest-receipt.writing.json');try{await regular(stage,INDEX_ROOT);check((await io.readFile(stage)).equals(raw),'foreign latest-receipt stage');}catch(e){if(e.code!=='ENOENT')throw e;await save(stage,raw);}await io.rename(stage,latest);await regular(latest,INDEX_ROOT);check((await io.readFile(latest)).equals(raw),'latest receipt post-rename bytes differ');}
 const p=JSON.parse(await io.readFile(pendingFile));check(p.operation.sha256===sha(jb(op)),'pending ownership changed');const archive=path.join(INDEX_ROOT,'index_runs',op.token,'completed_pending.json');try{await io.lstat(archive);throw Error('Complete fixed56 index: completed pending already exists');}catch(e){if(e.code!=='ENOENT')throw e;}await io.rename(pendingFile,archive);await verifyCompleteCommittedIndexGeneration({revision:a,takeover,op,ledger,outputs,last,receipt,receiptRaw:raw,requireLatest:true,pendingState:'archived',io,regular});return {receipt,receiptSha256:sha(raw),publicWrites:actualPublicRenames,publicIndexFilesVerified:4,notACrossFileAtomicTransaction:true};
}

export async function acquireCompleteIndexLocks({io=fs,inspectRoot=physicalRoot,readGuard=readExactFile}={}){
 const owned=[],token=crypto.randomUUID(),files=[[ROOT,path.basename(GLOBAL_LOCK)],[ROOT,'complete_diagrams_index_write.lock.json'],[AMENDMENT_ROOT,'a02p13_index_write.lock.json'],[LAYOUT_ROOT,'layout_index_write.lock.json'],[OLD_ROOT,'index_write.lock.json']];
 try{for(const [root,name]of files){await inspectRoot(root);const file=path.join(root,name),raw=jb({schemaVersion:1,kind:'complete_diagrams_release_index_exclusion',pid:process.pid,token,newPlanSha256:PLAN_SHA,selectionSha256:SELECTION_SHA}),h=await io.open(file,'wx');let st;try{st=await h.stat();await h.writeFile(raw);await h.sync();}finally{await h.close();}await readGuard(root,file,sha(raw));const now=await io.lstat(file);check(now.isFile()&&!now.isSymbolicLink()&&now.nlink===1&&String(now.dev)===String(st.dev)&&String(now.ino)===String(st.ino),'lock identity changed while acquiring');owned.push({root,file,sha256:sha(raw),dev:String(st.dev),ino:String(st.ino)});}return owned;}catch(e){await releaseCompleteIndexLocks(owned,{io,readGuard});throw e;}
}
export async function releaseCompleteIndexLocks(owned,{io=fs,readGuard=readExactFile}={}){for(const o of owned.slice().reverse()){await readGuard(o.root,o.file,o.sha256);const s=await io.lstat(o.file);check(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&String(s.dev)===o.dev&&String(s.ino)===o.ino,'lock ownership inode changed; preserve it');await io.unlink(o.file);}}
async function ensureDirectory(dir,root){check(at(dir,root)||inside(root,dir),'directory escaped root');const real=await physicalRoot(root);let d=root;for(const p of path.relative(root,dir).split(path.sep).filter(Boolean)){d=path.join(d,p);try{await fs.mkdir(d);}catch(e){if(e.code!=='EEXIST')throw e;}const s=await fs.lstat(d);check(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(d)===path.join(real,path.relative(root,d)),'directory alias');}}
let firstSelf=null;
async function pins(){const h=await hashFile(SELF);if(firstSelf===null)firstSelf=h;else check(h===firstSelf,'writer changed during operation');check(hash(COMPLETE_GATE_SHA),'new gate has not been reviewed and frozen: production index is disabled');for(const [p,h]of [[HISTORICAL_V4_FILE,HISTORICAL_V4_SHA],[A08_GATE_FILE,A08_GATE_SHA],[LEGACY_WRITER,LEGACY_WRITER_SHA],[COMPLETE_GATE_FILE,COMPLETE_GATE_SHA],[path.resolve('tools/prepare_physics_complete_diagrams_revision_v2.mjs'),'ef20d9cb6b851b3d0a50870653d1be569f82a7236d2d0a1979242903870f30fc'],[path.resolve('tools/full_physics_production_plan.mjs'),'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04'],[path.resolve('tools/prepare_physics_layout_revision.mjs'),'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9'],[path.resolve('tools/prepare_physics_a02p13_amendment.mjs'),'ec2f04b44a3a85d7015c80f9987d2f33f7669b68fcd4e9673b983d6b99c55791'],[path.resolve('tools/update_physics_layout_selection_index.mjs'),'1d9eb6486a79a99c21b1eb27146c3b45d0657bcd83978232fa78262f16de4fa6'],[path.resolve('tools/full_physics_layout_publication_gate.mjs'),'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483'],[path.resolve('tools/full_physics_publication_gate.mjs'),'1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c']])check(sha(await readExactFile(path.resolve('tools'),p,h))===h,'frozen dependency changed '+p);}
async function loadIndexRevision(){const r=await loadCompleteDiagramsRevision(),layout=await loadLayoutRevision(LAYOUT_ROOT);const a={...r.baseAmendment,baseRevision:layout,lesson:r.baseAmendment.newContext.plan.lessons.find(l=>key(l)==='dawua-02'),baseLesson:layout.newContext.plan.lessons.find(l=>key(l)==='dawua-02')};return validateCompleteFixedSelection({...r,legacyLayout:layout,legacyAmendment:a});}
async function reverify(r,rows,takeover){await pins();const fresh=await loadIndexRevision(),t=await readTakeover(fresh);check(t.sha256===takeover.sha256,'takeover changed during transaction');const current=await collectCompleteSelectionRows(fresh);check(same(current,rows),'selected current publication/hold/source evidence changed');for(const row of current.filter(x=>x.status==='已完成')){const s=fresh.selection.lessons.find(s=>s.key===row.key),root=s.selected==='complete-diagrams'?ROOT:s.selected==='layout'?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,row.receipt.path,row.receipt.sha256);await readExactFile(root,row.quality.path,row.quality.sha256);for(const f of row.publicFiles)check((await readExactFile(PUBLIC_ROOT,f.path,f.sha256)).length===f.bytes,'actual public file size drift');for(const name of CORE_NAMES)await readExactFile(PUBLIC_ROOT,row.sourceHashes[name].path,row.sourceHashes[name].sha256);}await pins();}
async function verifyCurrentIndexInodes(t,last,operation,outputs){for(const [i,o]of outputs.entries()){const b=await readExactFile(PUBLIC_ROOT,o.path);assertCompleteIndexOwnership(b,o,{takeover:t,last:last?.value,operation});if(!operation){const expected=last?stageIdentity(last.evidence.stageLedger.files[i]):t.manifest.entries[i].priorIdentity;check(same(identity(await fs.lstat(o.path),b),expected),'current receipted index inode changed');}}}
export async function main(args=process.argv.slice(2)){
 const {mode}=parseCompleteIndexArguments(args);await pins();let r=await loadIndexRevision();
 if(mode==='--init-takeover'){const locks=await acquireCompleteIndexLocks();try{await pins();r=await loadIndexRevision();check(!await exists(INDEX_ROOT),'fresh successor namespace required; no overwritten/partial init');const t=await captureLegacyCurrent(r),rows=await collectCompleteSelectionRows(r);assertCompleteNoCompletedRegression(rows,t.manifest.priorCompletedLessons,t.manifest.supersededCompletedLessons);const writes=deriveCompleteTakeoverWrites(r,t,await hashFile(SELF));await verifyCurrentIndexInodes(t,null,null,completeIndexDescriptors(r));for(const e of t.manifest.entries)check(await hashFile(e.path)===e.priorSha256,'old indexes changed under takeover locks');const initProof=await writeFreshCompleteTakeoverFiles(writes);await readTakeover(r);await verifyCurrentIndexInodes(t,null,null,completeIndexDescriptors(r));await pins();await initProof.verify();return {privateTakeoverInitialized:true,takeoverManifestSha256:t.sha256,publicWrites:0,newApprovals:0};}finally{await releaseCompleteIndexLocks(locks);}}
 let takeover=await readTakeover(r,{draftAllowed:mode==='--dry-run'}),rows=await collectCompleteSelectionRows(r),outputs=renderCompleteIndexes(r,rows),last=takeover.initialized?await lastReceipt(r,takeover):null,operation=takeover.initialized?await pending(r,takeover,outputs,last):null;assertCompleteNoCompletedRegression(rows,last?.value.completedLessons||takeover.manifest.priorCompletedLessons,last?[]:takeover.manifest.supersededCompletedLessons);await verifyCurrentIndexInodes(takeover,last,operation,outputs);let result=null;
 if(mode==='--write'){const locks=await acquireCompleteIndexLocks();try{await pins();r=await loadIndexRevision();takeover=await readTakeover(r);rows=await collectCompleteSelectionRows(r);outputs=renderCompleteIndexes(r,rows);last=await lastReceipt(r,takeover);operation=await pending(r,takeover,outputs,last);assertCompleteNoCompletedRegression(rows,last?.value.completedLessons||takeover.manifest.priorCompletedLessons,last?[]:takeover.manifest.supersededCompletedLessons);await verifyCurrentIndexInodes(takeover,last,operation,outputs);
 if(last&&!operation&&(await Promise.all(outputs.map(async o=>(await readExactFile(PUBLIC_ROOT,o.path)).equals(o.bytes)))).every(Boolean)){result=await verifyCompleteNoopIndexGeneration({revision:r,takeover,last,outputs,regular:(f,root)=>readExactFile(root,f),verifyInputs:()=>reverify(r,rows,takeover)});}else result=await writeCompleteIndexTransaction({revision:r,takeover,rows,outputs,last,operation,regular:(f,root)=>readExactFile(root,f),ensureDirectory,verifyInputs:()=>reverify(r,rows,takeover)});
 }finally{await releaseCompleteIndexLocks(locks);}}
 await pins();return {dryRun:mode==='--dry-run',takeoverInitialized:takeover.initialized,takeoverManifestSha256:takeover.sha256,completed:rows.filter(x=>x.status==='已完成').length,total:56,allComplete:rows.every(x=>x.status==='已完成'),selectionSha256:SELECTION_SHA,outputs:outputs.map(o=>({path:o.path,sha256:sha(o.bytes),completed:o.completed,total:o.total})),lessons:rows,...result,actualPublicationPerformed:false,newReviewsCreated:false,ttsCalls:0};
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(String(e.stack||e));process.exitCode=1;});


// UNUSED read-only contract. No CLI, writers, factories, models, locks or queue actions.
// Actual source-ready remains false until a separately reviewed writer is frozen.
import fs from 'node:fs/promises';
import path from 'node:path';
import {PUBLIC_ROOT,PROFILE_PATH,CORE_NAMES,sha,same,inside,validatePlanShape} from './full_physics_production_plan.mjs';
import {physicalRoot} from './prepare_physics_layout_revision.mjs';
import {TIGHT_ROOT,BASE_ROOT,LAYOUT_ROOT,PI_ROOT,EVIDENCE_ROOT,MATERIAL_ROOT,REVISION_ID,PINS,TARGETS,RUNTIME_FILES,buildTightArtifacts,validateTightOutputSet,validateStableRead,createStableReader,fixedTextDescriptor,validateFixedTightClosureSet,fixedTightClosureRoot,validateFixedTightClosureDirectory} from './prepare_physics_remaining_tight_edges_revision_v5.mjs';
import {validateCompleteCommitEvidence} from './prepare_physics_complete_diagrams_revision_v2.mjs';

export {TIGHT_ROOT};
const need=(x,m)=>{if(!x)throw Error('Tight readiness: '+m);};
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const jb=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const clone=x=>structuredClone(x),ref=(p,h)=>({path:p,sha256:h});
const work=n=>path.join(TIGHT_ROOT,'dawua',`lesson${n}`);
export const INITIAL_PINS=Object.freeze({
 plan:'989def239a8325f329a9c8ffc143ec05d45c7713bbc9d6bfc3a10eaec84cae98',
 manifest:'df45efc4de1d7eee6d482a9b444d7cb58bdc7bf6c21285e7f15dd0bf070f2b74',
 selection:'a40105d3af631dd9ebe3c8bc3ae30aed2215bd19f6165b146457e289eb0be646',
 receipt:'04c45e4af441ac6928c7aea4748b719298af0682d0cdfb10dffc64d584ef00cd',
 inputLedger:'81e009c86300409472e9d83d99f485b2521cacc4f0e510fa654acb10e5a5f40a'
});
const PREPARER=ref(path.resolve('tools/prepare_physics_remaining_tight_edges_revision_v5.mjs'),'01b1bf16765914496208136a75417a67d46545fd51ecb7b730874cd1af7443ba');
const AUDIT=ref(path.join(MATERIAL_ROOT,'audits/ACTUAL_NEW_T_METADATA_INTEGRITY_AUDIT_NARRATION_20261025_001.json'),'7134cd8108fb23a5d549bb1f8dc422727f31950342f6b64e1ca56fec0b236320');
const AUDIT_LEDGER=ref(path.join(MATERIAL_ROOT,'audits/ACTUAL_NEW_T_METADATA_INTEGRITY_LEDGER_NARRATION_20261025_001.json'),'604fff2696afe044b6a34caa1c56adf4d176f60d8ab97ceeb54c3a2ea06ea205');
const COMPLETE_TRANSACTION=ref(path.join(BASE_ROOT,'complete_diagrams_source_transaction.json'),'166bd130183209469b061992541667286057b6f0cf4a6ff1a5626d252b4239f3');
const COMPLETE_STAGES=ref(path.join(BASE_ROOT,'complete_diagrams_all_three_stages.json'),'8c5ce6c191a10a4c085488663ab25a05b7fdaabfca7893061c1c98095f7e88d9');
const COMPLETE_RECEIPTS={1:'a7067056c83ae368c91c75a09650e737aa942c90a3b20358c9e9a2bb8a3265a0',2:'ec237140db5909cb824e8eb8ee2e7653d58192273a97a5fd76cfae9e5443f2b3',4:'fcac0bc137a0ff2a9abdc6ae054c4ee9e734011c4a99b8db59fa480619c59e9f'};
const DEPS={'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04','prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9','prepare_physics_complete_diagrams_revision_v2.mjs':'ef20d9cb6b851b3d0a50870653d1be569f82a7236d2d0a1979242903870f30fc'};
const RAW=['spec','sourceReview','narrationReview'];
const evidenceName=n=>/asr|visual|hold|review|cert|started|receipt/iu.test(n);
export function selectReadinessEvidenceNames(names){need(Array.isArray(names)&&names.every(n=>typeof n==='string'&&n===path.basename(n)&&!['.','..'].includes(n)&&!/[\u0000-\u001f]/u.test(n)),'strict evidence names required');return names.filter(evidenceName).sort();}
const journalNames=['intent.json','staged.json'];
const identity=(record)=>({dev:record.identity.dev,ino:record.identity.ino,nlink:'1',bytes:record.bytes,sha256:record.sha256});
const exact=(o,want,label)=>need(o&&same(Object.keys(o).sort(),Object.keys(want).sort())&&same(o,want),label);
function rawJson(b,label){need(Buffer.isBuffer(b),'raw JSON buffer: '+label);const x=JSON.parse(b);need(b.equals(jb(x)),'noncanonical raw JSON: '+label);return x;}
function optional(io,p){return io.lstat(p).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});}
function key(n){return `dawua-${n}`;}
export function tightCommitPaths(row,manifestSha=INITIAL_PINS.manifest){
 need(TARGETS.some(t=>row?.key===key(t.lessonNo)&&row.lessonNo===t.lessonNo)&&row.courseId==='dawua'&&at(row.sourceDirectory,path.dirname(row.futureSourceHashes?.['lesson.pdf']?.path||'')),'fixed three source row required');
 need(H(manifestSha),'manifest SHA required');const w=work(row.lessonNo);need(at(row.sourceCommitReceiptFile,path.join(w,'source_commit_receipt.json')),'foreign source receipt path');
 return {intent:path.join(w,'source_commit_journal/intent.json'),staged:path.join(w,'source_commit_journal/staged.json'),receipt:row.sourceCommitReceiptFile,stage:path.join(row.sourceDirectory,`.lesson.tight-edges-${manifestSha.slice(0,12)}-${row.key}.staging.pdf`)};
}
export function validateInitializedFileSet(names,directories=[]){
 const initial=['course_inventory.json','production_plan.json','tight_edges_manifest.json','release_selection.json','preparation_input_ledger.json','preparation_receipt.json',...TARGETS.flatMap(t=>[`dawua/lesson${t.lessonNo}/script.json`,`dawua/lesson${t.lessonNo}/narration_review.json`,`dawua/lesson${t.lessonNo}/inherited_text_review.json`,`reviewed_narration/dawua/lesson${t.lessonNo}.json`])].map(p=>path.normalize(p));
 const future=TARGETS.flatMap(t=>[`dawua/lesson${t.lessonNo}/source_commit_receipt.json`,...journalNames.map(n=>`dawua/lesson${t.lessonNo}/source_commit_journal/${n}`)]).map(p=>path.normalize(p));
 need(Array.isArray(names)&&new Set(names).size===names.length&&initial.every(p=>names.includes(p))&&names.every(p=>initial.includes(p)||future.includes(p)),'exact18 metadata plus only fixed future source journals; no other work/assets/holds allowed');const allowedDirs=new Set(['.']);for(const f of [...initial,...future])for(let p=path.dirname(f);p!=='.';p=path.dirname(p))allowedDirs.add(p);need(Array.isArray(directories)&&directories.every(p=>allowedDirs.has(p))&&new Set(directories).size===directories.length,'unknown/duplicate initialized directory');return {initial,future};
}
export function validateInitializationEnvelope({receiptRaw,outputs,auditedReceipt},pins=INITIAL_PINS){
 need(sha(receiptRaw)===pins.receipt,'initial receipt raw SHA');const r=rawJson(receiptRaw,'initial receipt');
 const want={schemaVersion:1,kind:'tight_edges_exclusive_private_metadata_initialization',revisionId:REVISION_ID,manifest:ref(path.join(TIGHT_ROOT,'tight_edges_manifest.json'),pins.manifest),productionPlan:ref(path.join(TIGHT_ROOT,'production_plan.json'),pins.plan),selection:ref(path.join(TIGHT_ROOT,'release_selection.json'),pins.selection),files:r.files,sourceWrites:0,holdWrites:0,voiceWrites:0,ttsCalls:0,publicWrites:0,noProductionReadinessOrApprovalGranted:true,limits:r.limits};
 exact(r,want,'unknown/partial initialization receipt');need(typeof r.limits==='string'&&r.limits.length>0&&Array.isArray(r.files)&&r.files.length===17,'initial exact17 file ledger');
 validateTightOutputSet(outputs);need(outputs.length===r.files.length,'metadata output count');const used=new Set(),inodes=new Set();
 for(const f of r.files){need(f&&same(Object.keys(f).sort(),['bytes','identity','path','sha256'])&&at(f.path,path.resolve(f.path))&&!used.has(f.path),'receipt duplicate/unknown file record');used.add(f.path);const pair=outputs.find(([p])=>p===f.path);need(pair&&f.bytes===pair[1].length&&f.sha256===sha(pair[1]),'metadata differs from immutable receipt');validateStableRead(null,{...f,realPath:f.path});const id=f.identity.dev+':'+f.identity.ino;need(!inodes.has(id),'initial output hardlink');inodes.add(id);}
 need(auditedReceipt&&at(auditedReceipt.path,path.join(TIGHT_ROOT,'preparation_receipt.json'))&&auditedReceipt.sha256===pins.receipt&&auditedReceipt.bytes===receiptRaw.length,'receipt original identity authority missing');validateStableRead(null,auditedReceipt);need(!inodes.has(auditedReceipt.identity.dev+':'+auditedReceipt.identity.ino),'receipt aliases metadata');return r;
}
export function validateHistoricalPdfRoute(record,backup){
 validateStableRead(null,record);const found=backup.currentSources.flatMap(r=>r.files.filter(f=>f.relative==='lesson.pdf').map(f=>({row:r,file:f}))).filter(x=>at(x.file.path,record.path));
 need(found.length===1,'only exact three canonical historical PDF descriptors may route');const {row,file:f}=found[0],t=TARGETS.find(t=>t.lessonNo===row.lessonNo);need(t&&f.sha256===t.baseline&&record.sha256===t.baseline&&record.bytes===f.bytes&&same(record.identity,f.sourceIdentity)&&record.realPath===f.sourceRealPath,'historical PDF authority path/SHA/size/identity mismatch');return f;
}
export function validateTightRow(revision,row){
 need(revision?.manifestSha256===INITIAL_PINS.manifest&&sha(jb(revision.manifest))===INITIAL_PINS.manifest&&at(revision.newContext?.root,TIGHT_ROOT)&&revision.newContext?.planSha256===INITIAL_PINS.plan&&revision.selectionSha256===INITIAL_PINS.selection&&same(revision.rows,revision.manifest?.rows)&&revision.rows.length===3&&revision.rows.some(r=>same(r,row)),'exact initialized immutable revision member required');
 const t=TARGETS.find(t=>row?.lessonNo===t.lessonNo);need(t&&row.key===key(t.lessonNo)&&row.courseId==='dawua'&&same(row.scopePages,Array.from({length:t.pages},(_,i)=>i+1))&&same(row.deltaTargetPages,t.delta)&&same(row.carriedForwardTargets,t.carry),'fixed target lesson/scope');
 need(row.baselineSourceHashes['lesson.pdf'].sha256===t.baseline&&row.futureSourceHashes['lesson.pdf'].sha256===t.pdf&&row.candidate.pdf.sha256===t.pdf,'fixed baseline/future PDF');
 need(same(Object.keys(row.futureSourceHashes).sort(),CORE_NAMES.slice().sort())&&same(Object.keys(row.baselineSourceHashes).sort(),CORE_NAMES.slice().sort()),'exact five cores');for(const n of CORE_NAMES){need(at(row.futureSourceHashes[n].path,path.join(row.sourceDirectory,n))&&H(row.futureSourceHashes[n].sha256),'exact source path/hash');if(n!=='lesson.pdf')need(same(row.futureSourceHashes[n],row.baselineSourceHashes[n]),'non-PDF change forbidden');}
 return tightCommitPaths(row);
}
function sourceCommon(revision,row){const p=validateTightRow(revision,row);return {schemaVersion:1,revisionId:REVISION_ID,key:row.key,courseId:'dawua',lessonNo:row.lessonNo,manifestSha256:INITIAL_PINS.manifest,newProductionPlanSha256:INITIAL_PINS.plan,baseSelectedPlanSha256:row.baseSelected.selectedPlanSha256,baselineSourceHashes:row.baselineSourceHashes,futureSourceHashes:row.futureSourceHashes,onlyChangedCore:'lesson.pdf',baselineBackupReceipt:PINS.backup,candidatePdf:row.candidate.pdf,sourceDirectory:row.sourceDirectory,sourcePdfPath:row.futureSourceHashes['lesson.pdf'].path,stagePath:p.stage,targetPages:row.deltaTargetPages,carriedForwardTargets:row.carriedForwardTargets};}
function stageIdentity(i,row){need(i&&same(Object.keys(i).sort(),['bytes','dev','ino','nlink','sha256'])&&typeof i.dev==='string'&&i.dev&&typeof i.ino==='string'&&/^[1-9]\d*$/u.test(i.ino)&&i.nlink==='1'&&Number.isSafeInteger(i.bytes)&&i.bytes>0&&i.sha256===row.candidate.pdf.sha256,'stage identity must be exact original proposed rename inode');}
export function validateTightSourceCommitEvidence({revision,row,intentRaw=null,stagedRaw=null,receiptRaw=null,canonicalRecord,stageRecord=null}){
 const p=validateTightRow(revision,row),common=sourceCommon(revision,row),t=TARGETS.find(t=>t.lessonNo===row.lessonNo),old=row.currentMaterials.files.find(f=>f.relative==='lesson.pdf');validateStableRead(null,canonicalRecord);need(at(canonicalRecord.path,row.futureSourceHashes['lesson.pdf'].path)&&canonicalRecord.realPath===old.sourceRealPath&&canonicalRecord.identity.dev===old.sourceIdentity.dev,'foreign canonical path/physical volume');need([t.baseline,t.pdf].includes(canonicalRecord.sha256),'old94/third canonical PDF rejected');
 const intent=intentRaw&&rawJson(intentRaw,'intent'),staged=stagedRaw&&rawJson(stagedRaw,'staged'),receipt=receiptRaw&&rawJson(receiptRaw,'receipt');
 if(intent){need(typeof intent.token==='string'&&intent.token.trim()&&typeof intent.createdAt==='string'&&Number.isFinite(Date.parse(intent.createdAt)),'intent token/time');exact(intent,{...common,kind:'tight_edges_source_intent',token:intent.token,createdAt:intent.createdAt},'unknown/unbound intent');}
 if(staged){need(intent,'staged without intent');stageIdentity(staged.stageIdentity,row);need(typeof staged.stagedAt==='string'&&Number.isFinite(Date.parse(staged.stagedAt)),'stage time');exact(staged,{...common,kind:'tight_edges_source_staged',intent:ref(p.intent,sha(intentRaw)),stageIdentity:staged.stageIdentity,stagedAt:staged.stagedAt},'unknown/unbound staged evidence');}
 if(stageRecord){need(staged,'unowned/incompletely journaled source stage');validateStableRead(null,stageRecord);need(at(stageRecord.path,p.stage)&&stageRecord.realPath===path.join(path.dirname(old.sourceRealPath),path.basename(p.stage))&&stageRecord.identity.dev===old.sourceIdentity.dev&&same(identity(stageRecord),staged.stageIdentity),'stage file identity/hash/physical volume drift');}
 if(receipt){need(intent&&staged,'receipt lacks both original journals');need(receipt.committed===true&&typeof receipt.recoveredAfterAtomicRename==='boolean'&&typeof receipt.committedAt==='string'&&Number.isFinite(Date.parse(receipt.committedAt)),'actual receipt fields');exact(receipt,{...common,kind:'tight_edges_source_commit',journal:{intent:ref(p.intent,sha(intentRaw)),staged:ref(p.staged,sha(stagedRaw))},stageIdentity:staged.stageIdentity,committed:true,committedAt:receipt.committedAt,actualCanonicalPdfSha256:t.pdf,recoveredAfterAtomicRename:receipt.recoveredAfterAtomicRename},'unknown/unbound actual receipt');}
 if(canonicalRecord.sha256===t.baseline){need(same(canonicalRecord.identity,old.sourceIdentity)&&canonicalRecord.bytes===old.bytes&&!receipt,'baseline original identity/rollback');need(!staged||stageRecord,'staged evidence with missing stage before rename');return {currentStatus:'uncommitted',materialQualified:true,materialOnly:true,ready:false,reason:intent?'owned_transaction_pending':'waiting_source_commit'};}
 need(intent&&staged&&!stageRecord&&same(identity(canonicalRecord),staged.stageIdentity),'future hash requires exact owned renamed inode, not candidate hash alone');return {currentStatus:receipt?'owned_committed_schema_verified':'owned_pending_receipt',materialQualified:true,materialOnly:true,ready:false,reason:receipt?'writer_unbound':'waiting_actual_source_commit_receipt',pureSourceCommitEvidenceVerified:!!receipt,publicationApproved:false};
}
// Everything below is read-only runtime I/O. It is not invoked at import time.
async function reader(){const roots=[TIGHT_ROOT,BASE_ROOT,LAYOUT_ROOT,PI_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT,path.resolve('tools'),path.resolve('tmp/physics_teacher_voice_full_2ab_20261024'),path.resolve('tmp/physics_teacher_voice_20261022'),path.resolve('tmp/physics_teacher_voice_20261023')],all=[];for(const p of roots){all.push(p);all.push(await fs.realpath(p));}return createStableReader({approvedRoots:[...new Set(all)],approvedFiles:RUNTIME_FILES});}
async function recordRead(r,p,h,b,i,real){const raw=await r.read(p,h,b),v=r.records.get(path.resolve(p));if(i)need(same(v.identity,i)&&v.realPath===real,'immutable original identity differs: '+p);return raw;}
async function tree(io,root,p){const rootReal=io===fs?await physicalRoot(root):await io.realpath(root),dirs=[];need(at(root,p)||inside(root,p),'tree escaped fixed root');need(rootReal===path.join(await io.realpath(path.dirname(root)),path.basename(root)),'tree root foreign physical identity');const files=[];async function walk(d){const s=await io.lstat(d);need(s.isDirectory()&&!s.isSymbolicLink()&&s.nlink===1&&await io.realpath(d)===path.join(rootReal,path.relative(root,d)),'directory alias');dirs.push({path:d,realPath:await io.realpath(d),identity:{dev:String(s.dev),ino:String(s.ino),nlink:s.nlink}});for(const n of await io.readdir(d)){need(typeof n==='string'&&n===path.basename(n)&&!['.','..'].includes(n)&&!/[\u0000-\u001f]/u.test(n),'invalid directory entry');const f=path.join(d,n),v=await io.lstat(f);need(!v.isSymbolicLink(),'closure symlink');if(v.isDirectory())await walk(f);else{need(v.isFile(),'unknown closure object');files.push(path.relative(p,f));}}}await walk(p);return {files:files.sort(),dirs};}
export async function validateReadOnlyTreeTwice(io,root,p,expected){const a=await tree(io,root,p);need(same(a.files,expected),'closed file set differs');const b=await tree(io,root,p);need(same(a,b),'directory/name identity drift');return a;}
async function initialMetadata(r){
 await r.read(PREPARER.path,PREPARER.sha256);for(const[n,h]of Object.entries(DEPS))await r.read(path.resolve('tools',n),h);const audit=JSON.parse(await r.read(AUDIT.path,AUDIT.sha256));need(at(audit.execution?.ledger?.path&&path.resolve(audit.execution.ledger.path),AUDIT_LEDGER.path)&&audit.execution.ledger.sha256===AUDIT_LEDGER.sha256,'fixed audit ledger reference');const auditLedger=JSON.parse(await r.read(AUDIT_LEDGER.path,AUDIT_LEDGER.sha256));need(auditLedger.actualListing?.directories?.length===7,'original seven directory identities missing');for(const d of auditLedger.actualListing.directories){const s=await fs.lstat(d.path);need(s.isDirectory()&&!s.isSymbolicLink()&&same({dev:String(s.dev),ino:String(s.ino),nlink:s.nlink},d.identity)&&await fs.realpath(d.path)===d.realPath,'initial root/directory original identity changed');}
 const receiptFile=path.join(TIGHT_ROOT,'preparation_receipt.json'),receiptRaw=await recordRead(r,receiptFile,INITIAL_PINS.receipt,audit.receipt.bytes,audit.receipt.identity,audit.receipt.realPath),receipt=rawJson(receiptRaw,'initial receipt'),outputs=[];
 for(const f of receipt.files||[]){const b=await recordRead(r,f.path,f.sha256,f.bytes,f.identity,path.join(await fs.realpath(TIGHT_ROOT),path.relative(TIGHT_ROOT,f.path)));outputs.push([f.path,b]);}
 validateInitializationEnvelope({receiptRaw,outputs,auditedReceipt:audit.receipt});const map=new Map(outputs);need(sha(map.get(path.join(TIGHT_ROOT,'preparation_input_ledger.json')))===INITIAL_PINS.inputLedger,'initial2029 ledger raw SHA');return {receiptRaw,receipt,outputs,map,manifest:JSON.parse(map.get(path.join(TIGHT_ROOT,'tight_edges_manifest.json'))),input:JSON.parse(map.get(path.join(TIGHT_ROOT,'preparation_input_ledger.json')))};
}
export function selectLegacyRemainingRows(layoutManifest,baseSelection){
 need(sha(jb(layoutManifest))===PINS.layoutManifest.sha256&&sha(jb(baseSelection))===PINS.baseSelection.sha256,'exact original 0bce/1e52 metadata only');const keys=[5,6,...Array.from({length:13},(_,i)=>i+8)].map(n=>`dawua-${String(n).padStart(2,'0')}`).concat(Array.from({length:19},(_,i)=>`dawub-${String(i+2).padStart(2,'0')}`)).filter(k=>!TARGETS.some(t=>k===key(t.lessonNo)));need(keys.length===31,'R34 legacy31 scope');return keys.map(k=>{const row=layoutManifest.lessons.find(x=>x.key===k),s=baseSelection.lessons.find(x=>x.key===k);need(row&&s?.selected==='layout'&&s.selectedPlanSha256===PINS.layoutPlan.sha256&&at(s.selectedRoot,LAYOUT_ROOT)&&same(s.sourceHashes,row.newSourceHashes),'legacy31 original manifest/selector differs');return clone(row);});
}
async function verifyClosures(r,backup){
 validateFixedTightClosureSet(backup.closures);const remembered=[];
 for(const c of backup.closures){const root=fixedTightClosureRoot(c.path),real=await physicalRoot(root),a=await tree(fs,root,c.path);need(same(a.files,c.files),'fixed22 closure changed');for(const d of [c,...c.directories]){const s=await fs.lstat(d.path);validateFixedTightClosureDirectory(c.path,d,{path:d.path,realPath:await fs.realpath(d.path),identity:{dev:String(s.dev),ino:String(s.ino),nlink:s.nlink},directory:s.isDirectory(),symbolic:s.isSymbolicLink()},real);}remembered.push({root,path:c.path,record:a});}
 for(const collection of [backup.currentSources,backup.candidateBases])for(const row of collection)for(const label of ['backup','staging']){const p=path.join(MATERIAL_ROOT,label==='backup'?'backups':'staging',collection===backup.currentSources?'currentSources':'candidateBases',`A${row.lessonNo}`),a=await tree(fs,EVIDENCE_ROOT,p);need(same(a.files,row.files.map(f=>path.normalize(f.relative)).sort()),'full independent baseline copy closure');remembered.push({root:EVIDENCE_ROOT,path:p,record:a});}
 return async()=>{for(const x of remembered)need(same(await tree(fs,x.root,x.path),x.record),'late closed tree/identity drift');};
}
// Same-runtime recursive namespace snapshots, not historical parent-inode authority.
// Every exception is one immutable exact path/hash/size; there is no basename allowlist.
export async function verifyRecursiveTightEvidenceNamespaces({io=fs,read,rows,inputFiles=[]}={}){
 need(typeof read==='function'&&Array.isArray(rows)&&rows.length>0&&new Set(rows.map(r=>r.lessonNo)).size===rows.length&&rows.every(r=>TARGETS.some(t=>t.lessonNo===r.lessonNo)&&Array.isArray(r.upstreamEvidenceRefs))&&Array.isArray(inputFiles),'fixed lesson evidence authority required');
 const authorities=new Map(),seenRequired=new Set();
 for(const f of [...inputFiles,...rows.flatMap(r=>r.upstreamEvidenceRefs)]){
  need(f&&typeof f.path==='string'&&path.isAbsolute(f.path)&&H(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'exact evidence path/SHA/size authority');
  const p=path.resolve(f.path),prior=authorities.get(p);if(prior)need(prior.sha256===f.sha256&&prior.bytes===f.bytes,'conflicting exact evidence authority');else authorities.set(p,f);
 }
 const roots=rows.flatMap(row=>[PI_ROOT,LAYOUT_ROOT].flatMap(root=>['','inherited_issues'].map(sub=>({fixedRoot:root,path:path.join(root,'dawua',`lesson${row.lessonNo}`,sub)}))));
 const required=rows.flatMap(r=>r.upstreamEvidenceRefs.map(f=>path.resolve(f.path)));
 need(new Set(required).size===required.length&&required.every(p=>roots.some(r=>at(p,r.path)||inside(r.path,p))),'upstream evidence outside exact four namespaces or duplicated');
 const dirIdentity=s=>({dev:String(s.dev),ino:String(s.ino),nlink:s.nlink});
 const fileIdentity=s=>({...dirIdentity(s),bytes:s.size});
 const simpleNames=names=>{need(Array.isArray(names)&&new Set(names).size===names.length,'duplicate directory names');selectReadinessEvidenceNames(names);return names.slice().sort();};
 const snapshots=[];
 async function sample(root){
  const fixedReal=io===fs?await physicalRoot(root.fixedRoot):await io.realpath(root.fixedRoot),entries=[],ids=new Set();
  if(!await optional(io,root.path))return {path:root.path,absent:true};
  async function walk(p,contextSensitive=false){
   const s=await io.lstat(p),realPath=await io.realpath(p),relative=path.relative(root.fixedRoot,p);
   need(s.isDirectory()&&!s.isSymbolicLink()&&s.nlink===1&&relative!==''&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative)&&realPath===path.join(fixedReal,relative),'recursive evidence directory alias/physical identity');
   const original={path:p,realPath,identity:dirIdentity(s)},names=simpleNames(await io.readdir(p));
   entries.push({...original,names});
   for(const n of names){
    const f=path.join(p,n),st=await io.lstat(f),real=await io.realpath(f),sensitive=contextSensitive||evidenceName(n);
    need(!st.isSymbolicLink()&&st.nlink===1&&real===path.join(fixedReal,path.relative(root.fixedRoot,f)),'recursive evidence alias or hardlink');
    if(st.isDirectory()){
     if(sensitive)need([...authorities.keys()].some(a=>inside(f,a)),'unknown evidence directory without exact descendant authority: '+f);
     await walk(f,sensitive);
    }else{
     need(st.isFile(),'unknown evidence namespace object');
     const id=String(st.dev)+':'+String(st.ino);need(!ids.has(id),'two namespace files share inode');ids.add(id);
     const record={path:f,realPath:real,identity:fileIdentity(st)},prior=authorities.get(path.resolve(f));
     if(sensitive||required.includes(path.resolve(f))){
      need(prior,'new/unknown recursive ASR/visual/hold/review/cert/started evidence: '+f);
      const raw=await read(f,prior.sha256,prior.bytes);need(Buffer.isBuffer(raw)&&raw.length===prior.bytes&&sha(raw)===prior.sha256,'recursive evidence raw SHA/size');
      if(prior.identity)need(same(dirIdentity(st),prior.identity)&&real===prior.realPath,'original evidence input identity drift');
      record.sha256=sha(raw);if(required.includes(path.resolve(f)))seenRequired.add(path.resolve(f));
     }
     const after=await io.lstat(f);need(after.isFile()&&!after.isSymbolicLink()&&same(fileIdentity(after),record.identity)&&await io.realpath(f)===real,'during recursive evidence file identity drift');
     entries.push(record);
    }
   }
   const after=await io.lstat(p);need(after.isDirectory()&&!after.isSymbolicLink()&&same(dirIdentity(after),original.identity)&&await io.realpath(p)===realPath&&same(simpleNames(await io.readdir(p)),names),'during recursive evidence directory/name identity drift');
  }
  await walk(root.path);return {path:root.path,entries};
 }
 for(const root of roots)snapshots.push(await sample(root));
 need(required.every(p=>seenRequired.has(p)),'removed exact upstream raw evidence');
 return async()=>{for(let i=0;i<roots.length;i++)need(same(await sample(roots[i]),snapshots[i]),'late recursive evidence tree/identity/bytes changed');};
}
// Finite stable terminal sampling, not a filesystem transaction or atomic snapshot.
// Each round ends in directory/tree checks AFTER the last complete file reread.
// No callback after the final tree may mutate or rebind any expected authority.
export async function finalizeTightReadinessSnapshot({finishFiles,checkMetadata,checkSources,checkClosures,checkEvidence,checkOriginalDirectories,captureInitializedTree,expectedTree}={}){
 const callbacks={finishFiles,checkMetadata,checkSources,checkClosures,checkEvidence,checkOriginalDirectories,captureInitializedTree};
 need(Object.values(callbacks).every(f=>typeof f==='function')&&expectedTree&&typeof expectedTree==='object','complete terminal adapter callbacks and original tree required');
 for(let round=0;round<2;round++){
  await finishFiles();await checkMetadata();await checkSources();await finishFiles();
  await checkClosures();await checkEvidence();await checkOriginalDirectories();
  need(same(await captureInitializedTree(),expectedTree),'terminal initialized tree/directory identity changed');
 }
 return {stableTerminalSamples:2,atomicSnapshotClaimed:false,sourceReadyGranted:false};
}

async function completeSources(r,baseManifest){
 const tx=await r.read(COMPLETE_TRANSACTION.path,COMPLETE_TRANSACTION.sha256),barRaw=await r.read(COMPLETE_STAGES.path,COMPLETE_STAGES.sha256),bar=rawJson(barRaw,'all-three stages');need(same(bar.transaction,COMPLETE_TRANSACTION)&&same(bar.files.map(f=>f.key),['dawua-01','dawua-02','dawua-04']),'exact owned complete3 all-stage barrier');const out=[];
 for(const row of baseManifest.rows){need([1,2,4].includes(row.lessonNo),'unknown complete3 row');for(const f of Object.values(row.futureSourceHashes))await r.read(f.path,f.sha256);const w=path.join(BASE_ROOT,'dawua',`lesson${String(row.lessonNo).padStart(2,'0')}`),receiptRaw=await r.read(row.sourceCommitReceiptFile,COMPLETE_RECEIPTS[row.lessonNo]),receipt=rawJson(receiptRaw,'complete3 receipt'),ir=await r.read(path.join(w,'source_commit_journal/intent.json'),receipt.journal.intent.sha256),sr=await r.read(path.join(w,'source_commit_journal/staged.json'),receipt.journal.staged.sha256),pdf=row.futureSourceHashes['lesson.pdf'];await r.read(pdf.path,pdf.sha256);const v=r.records.get(path.resolve(pdf.path));need(same(receipt.transaction,COMPLETE_TRANSACTION)&&same(receipt.allThreeStages,COMPLETE_STAGES),'complete3 receipt transaction/barrier');const f=bar.files.find(f=>f.key===row.key);need(same(f.intent,receipt.journal.intent)&&same(f.staged,receipt.journal.staged)&&same(f.stageIdentity,receipt.stageIdentity),'complete3 per-row all-stage binding');const stage=path.join(row.sourceDirectory,`.lesson.complete-diagrams-${PINS.baseManifest.sha256.slice(0,12)}-${row.key}.staging.pdf`);validateCompleteCommitEvidence({revision:{rows:baseManifest.rows,manifestSha256:PINS.baseManifest.sha256,newContext:{planSha256:PINS.basePlan.sha256}},row,receipt,intent:rawJson(ir,'complete3 intent'),staged:rawJson(sr,'complete3 staged'),intentBytes:ir,stagedBytes:sr,canonicalIdentity:identity(v),stagePresent:await optional(fs,stage)});out.push({key:row.key,receiptSha256:sha(receiptRaw),sourceIdentity:identity(v)});}
 need(tx.length>0&&out.length===3,'complete3 evidence missing');return out;
}
async function inspectSource(r,revision,row){const p=validateTightRow(revision,row),pdf=row.futureSourceHashes['lesson.pdf'];for(const f of row.currentMaterials.files)if(f.relative!=='lesson.pdf')await recordRead(r,f.path,f.sha256,f.bytes,f.sourceIdentity,f.sourceRealPath);await r.read(pdf.path);const docs={};for(const[n,file]of [['intentRaw',p.intent],['stagedRaw',p.staged],['receiptRaw',p.receipt]])docs[n]=await optional(fs,file)?await r.read(file):null;let stageRecord=null;if(await optional(fs,p.stage)){await r.read(p.stage,row.candidate.pdf.sha256);stageRecord=r.records.get(path.resolve(p.stage));}return validateTightSourceCommitEvidence({revision,row,...docs,canonicalRecord:r.records.get(path.resolve(pdf.path)),stageRecord});}
export async function loadRemainingTightEdgesRevision(){
 const r=await reader(),init=await initialMetadata(r),{manifest,input}=init;need(sha(jb(manifest))===INITIAL_PINS.manifest&&input.files?.length===2029&&sha(jb(input))===INITIAL_PINS.inputLedger,'fixed manifest/input2029');const backup=JSON.parse(await r.read(PINS.backup.path,PINS.backup.sha256));
 const historical=[];for(const v of input.files){const match=backup.currentSources.some(row=>row.files.some(f=>f.relative==='lesson.pdf'&&at(f.path,v.path)));if(match){const f=validateHistoricalPdfRoute(v,backup);for(const label of ['backup','staging'])await recordRead(r,f[label],f.sha256,f.bytes,f[label+'Identity'],f[label+'RealPath']);need(!same(f.backupIdentity,f.stagingIdentity),'historical PDF archives alias');historical.push(v.path);}else await recordRead(r,v.path,v.sha256,v.bytes,v.identity,v.realPath);}need(historical.length===3,'exact three historical canonical PDF routes');
 const recheckClosure=await verifyClosures(r,backup),recheckHolds=await verifyRecursiveTightEvidenceNamespaces({read:r.read,rows:manifest.rows,inputFiles:input.files}),pinned={};for(const[k,v]of Object.entries(PINS)){const b=await r.read(v.path,v.sha256);pinned[k]=k==='design'?b:JSON.parse(b);}
 const profile=JSON.parse(await r.read(PROFILE_PATH,pinned.basePlan.voiceProfile.sha256)),baseContext={root:BASE_ROOT,planFile:PINS.basePlan.path,plan:pinned.basePlan,planSha256:PINS.basePlan.sha256,inventory:pinned.baseInventory,profile},layoutInventory=JSON.parse(await r.read(pinned.layoutPlan.inventory.path,pinned.layoutPlan.inventory.sha256)),layoutContext={root:LAYOUT_ROOT,planFile:PINS.layoutPlan.path,plan:pinned.layoutPlan,planSha256:PINS.layoutPlan.sha256,inventory:layoutInventory,profile},rawBundles={},historicalText={},upstreamRefs={};
 for(const row of manifest.rows){const l=pinned.layoutPlan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===row.lessonNo),d=fixedTextDescriptor(pinned.layoutManifest,l),raw={},piRaw={};for(const n of RAW){raw[n]=await r.read(d[n].path,d[n].sha256);const old=backup.protectedStableFiles.find(f=>at(f.path,row.rawText.original[n].path.replace(LAYOUT_ROOT,PI_ROOT)));need(old,'original Pi authority absent');piRaw[n]=await r.read(old.path,old.sha256,old.bytes);}rawBundles[row.lessonNo]=raw;historicalText[row.lessonNo]={certificateRaw:await r.read(d.certificate.path,d.certificate.sha256),piRaw};upstreamRefs[row.lessonNo]=row.upstreamEvidenceRefs;}
 const built=buildTightArtifacts({baseContext,layoutContext,baseSelection:pinned.baseSelection,baseManifest:pinned.baseManifest,layoutManifest:pinned.layoutManifest,backup,rawBundles,historicalText,evidence:{aggregate:pinned.aggregate,reports:await Promise.all(TARGETS.map(async s=>JSON.parse(await r.read(path.join(path.dirname(PINS.aggregate.path),`dawua-${s.lessonNo}`,'CANDIDATE_STRUCTURAL_REPORT.json'),s.report)))),qa:pinned.qa,observations:pinned.observations,post:pinned.post},upstreamRefs,inputLedger:input.files,toolSha256:PREPARER.sha256});
 need(built.newContext.planSha256===INITIAL_PINS.plan&&built.manifestSha256===INITIAL_PINS.manifest&&built.selectionSha256===INITIAL_PINS.selection&&built.outputs.every(([p,b])=>init.map.get(p)?.equals(b)),'pure reconstruction of exact17/56/1699/53same failed');validatePlanShape(built.newContext.plan,TIGHT_ROOT);
 const piPlanFile=path.join(PI_ROOT,'production_plan.json'),piPlanSha='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',piPlan=JSON.parse(await r.read(piPlanFile,piPlanSha)),piContext={root:PI_ROOT,planFile:piPlanFile,plan:piPlan,planSha256:piPlanSha,inventory:JSON.parse(await r.read(piPlan.inventory.path,piPlan.inventory.sha256)),profile};validatePlanShape(piPlan,PI_ROOT);
 const revision={...built,baseContext,layoutContext,piContext,legacyRows:selectLegacyRemainingRows(pinned.layoutManifest,pinned.baseSelection),backup,initializationReceipt:init.receipt,completeSources:await completeSources(r,pinned.baseManifest),inputLedgerSha256:INITIAL_PINS.inputLedger,productionApproval:false},sourceStates=[];for(const row of built.rows)sourceStates.push({key:row.key,...await inspectSource(r,revision,row)});
 const names=await tree(fs,TIGHT_ROOT,TIGHT_ROOT);validateInitializedFileSet(names.files,names.dirs.map(d=>path.relative(TIGHT_ROOT,d.path)||'.'));
 const auditLedger=JSON.parse(await r.read(AUDIT_LEDGER.path,AUDIT_LEDGER.sha256));
 await finalizeTightReadinessSnapshot({
  finishFiles:()=>r.finish(),checkMetadata:()=>initialMetadata(r),
  checkSources:async()=>{need(same(await completeSources(r,pinned.baseManifest),revision.completeSources),'late complete3 owned source evidence changed');for(const row of built.rows)need(same({key:row.key,...await inspectSource(r,revision,row)},sourceStates.find(s=>s.key===row.key)),'late tight source/journal/stage state changed');},
  checkClosures:recheckClosure,checkEvidence:recheckHolds,
  checkOriginalDirectories:async()=>{for(const d of auditLedger.actualListing.directories){const s=await fs.lstat(d.path);need(s.isDirectory()&&!s.isSymbolicLink()&&same({dev:String(s.dev),ino:String(s.ino),nlink:s.nlink},d.identity)&&await fs.realpath(d.path)===d.realPath,'terminal original initialized directory identity changed');}},
  captureInitializedTree:()=>tree(fs,TIGHT_ROOT,TIGHT_ROOT),expectedTree:names
 });return {...revision,sourceStates,readiness:'metadata_and_materials_only_no_approved_writer',ready:false,materialQualified:true,sourceCommitWriterBound:false,newReviewOrApprovalCreated:false};
}
export async function verifyTightLessonBaseline(revision,row,{requireCommitted=true}={}){
 need(typeof requireCommitted==='boolean','explicit boolean source requirement');validateTightRow(revision,row);const current=await loadRemainingTightEdgesRevision();need(same(current.manifest,revision.manifest)&&same(current.rows,revision.rows),'caller revision bytes differ');const state=current.sourceStates.find(s=>s.key===row.key);need(state,'unknown source row');return {...state,requireCommitted,ready:false,materialQualified:true,materialOnly:true,reason:state.pureSourceCommitEvidenceVerified?'writer_unbound':state.reason,publicationApproved:false,renderApproved:false,q34RetirementOrCimChecked:false};
}


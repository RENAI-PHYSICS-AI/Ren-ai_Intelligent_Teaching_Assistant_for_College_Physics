// Fixed A02/p13 additive amendment: independent CURRENT-material preservation.
// Default/preflight is read-only. No PDF authoring, source commit, speech/ASR,
// video, review/pass creation, hold resolution, publication or index writing.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PUBLIC_ROOT,CORE_NAMES,sha,same,inside,hashFile} from './full_physics_production_plan.mjs';
import {LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,loadLayoutRevision,verifyLayoutLessonBaseline,physicalRoot,readExactFile} from './prepare_physics_layout_revision.mjs';
import {verifyAsrInheritance} from './physics_layout_asr_inheritance.mjs';

export const AMENDMENT_ID='physics-layout-a02-p013-20261025';
export const AMENDMENT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
export const AMENDMENT_MATERIAL_ROOT=path.join(EVIDENCE_ROOT,'amendments','A02_p013_20261025');
export const CANDIDATE_ROOT=path.join(EVIDENCE_ROOT,'candidates','a02-p013-amended-001','A02');
export const BASELINE_PDF_SHA='0fffdfc109f0a03bf263dfac5e0fb7873ab127c0e0e75861361559a37079e01d';
export const BASE_PLAN_SHA='5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09';
export const BASE_MANIFEST_SHA='0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905';
export const BASE_SELECTION_SHA='8eaae4395173941e61c4a49102c54e12b7823d7cc965de12c6d082eb0d39bde6';
export const SOURCE_DIRECTORY=path.join(PUBLIC_ROOT,'大学物理A和B','大学物理A','02_位移、速度与加速度');
export const BACKUP_DIRECTORY=path.join(AMENDMENT_MATERIAL_ROOT,'backups','current-A02');
export const STAGING_DIRECTORY=path.join(AMENDMENT_MATERIAL_ROOT,'staging','current-A02');
export const BACKUP_RECEIPT_FILE=path.join(AMENDMENT_MATERIAL_ROOT,'BASELINE_BACKUP_RECEIPT.json');
export const SCOPE_FILE=path.join(AMENDMENT_MATERIAL_ROOT,'AMENDMENT_SCOPE.json');
export const AUTHORIZATION={path:path.join(EVIDENCE_ROOT,'USER_AUTHORIZATION.json'),sha256:'6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'};
export const DESIGN={path:path.join(EVIDENCE_ROOT,'design','A02_P013_ADDITIVE_REVISION_DESIGN_INVENTORY_20261024T174509Z.md'),sha256:'aa4ecdabde5a5c40584251c3acc6695b37a87cb779d76ee1c339ea25e6b615c2'};
export const CURRENT_MATERIAL_SCOPE={path:path.join(AMENDMENT_MATERIAL_ROOT,'probes','current-baseline-001','ADDITIONAL_SCOPE_SEED.json'),sha256:'8089548fa0bc5596caf8adb24ce0bee866557d31c560ec071fae0aa3675c43f8'};
const SELF=fileURLToPath(import.meta.url),WORK=path.join(LAYOUT_ROOT,'dawua','lesson02'),PI_WORK=path.join(OLD_ROOT,'dawua','lesson02');
const PROFILE_ROOT=path.resolve('tmp/physics_teacher_voice_20261022');
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o),ref=(p,h)=>({path:p,sha256:h});
const need=(v,m)=>{if(!v)throw Error('A02 current backup: '+m);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const hash=h=>typeof h==='string'&&/^[0-9a-f]{64}$/u.test(h);
const ordered=a=>a.slice().sort((x,y)=>x<y?-1:x>y?1:0);
const relative=r=>typeof r==='string'&&r.length>0&&!path.isAbsolute(r)&&!r.split(/[\\/]/u).some(s=>!s||s==='.'||s==='..')&&!/[\u0000-\u001f]/u.test(r);
export const UPSTREAM_PINS=Object.freeze({
 sourceCommit:ref(path.join(WORK,'source_commit_receipt.json'),'0468d15bd46ddad3afe4f8c1cae25e4861c52d08db6e1b53fbbceb2318f6b93e'),
 audioImport:ref(path.join(WORK,'audio_reuse_receipt.json'),'ffae18b03abf7a911b3fada73aeab484a2a5ff4420d2c66092f0e9a7156f8b88'),
 asrInheritance:ref(path.join(WORK,'inherited_asr_certificate.json'),'982fdec623ed2a701f86b250c6acc69947f997ed8e5231d57e2f282c1d469933'),
 piVisualHold:ref(path.join(PI_WORK,'visual_review_hold.json'),'055d145f08431c32db1302c4bd3a03412198e8661e1bcdcbf11023651a634536'),
 additionalHold:ref(path.join(WORK,'additional_visual_hold_p013.json'),'3ac6734c494726f2206d3e296250f099f46327fb771f4c1f58b4eb7d449e8909'),
 additionalObservations:ref(path.join(WORK,'review_sheets_full','p013_additional_clipping_observations.json'),'c1ab86ba14da4ae1e862ca93f57cd285e9154d2311fbe8e923753d7b70458ab1'),
 originalDiagram:ref(path.join(SOURCE_DIRECTORY,'assets','page-13.svg'),'d123e3b07a27fa8a99b607e3279292ea19e31ae34a2fba54b39a9c9c76475559'),
 priorUnpublishedVideo:ref(path.join(WORK,'lesson-full.mp4'),'daf8c2d5abdd80f9b3ac1b4d85769afba3a9ab3af206b78a350d4fa9d2cfc1a2'),
 priorVideoReport:ref(path.join(WORK,'full_video_report.json'),'96c60c6b03c5b800008dcdd2612a42f7a7fd87ead5ba0d1b1101cc8c9921a9cb'),
});

export function assertA02HoldNames(names,location){
 need(Array.isArray(names)&&names.every(n=>typeof n==='string'),'bad hold directory names');
 const allowed={pi:['visual_review_hold.json'],layout:['visual_review_hold.json','additional_visual_hold_p013.json'],inherited:['layout_revision_hold_seed.json','pi_visual_review_hold.json']}[location];need(allowed,'unknown hold directory');
 for(const n of names)if(/hold/iu.test(n))need(allowed.includes(n),'unknown upstream hold '+location+': '+n);
 return true;
}
export function validateA02AdditionalHold(o){
 need(o?.passed===false&&o.courseId==='dawua'&&o.lessonNo===2&&same(o.unresolvedErrors?.map(x=>x.page),[13])&&at(o.observations?.path,UPSTREAM_PINS.additionalObservations.path)&&o.observations.sha256===UPSTREAM_PINS.additionalObservations.sha256,'additional p13 issue not exact actual evidence');return o;
}
export function validateA02BackupReceipt(r){
 need(r?.schemaVersion===1&&r.kind==='a02_p013_current_baseline_backup'&&r.amendmentId===AMENDMENT_ID&&r.productionId===PRODUCTION_ID&&r.courseId==='dawua'&&r.lessonNo===2,'receipt identity');
 need(r.basePlanSha256===BASE_PLAN_SHA&&r.baseManifestSha256===BASE_MANIFEST_SHA&&r.baseSelectionSha256===BASE_SELECTION_SHA&&r.currentPdfSha256===BASELINE_PDF_SHA,'base revision/PDF differs');
 need(at(r.source,SOURCE_DIRECTORY)&&at(r.backup,BACKUP_DIRECTORY)&&at(r.staging,STAGING_DIRECTORY)&&same(r.deltaTargetPages,[13])&&same(r.carriedForwardTargets,[28])&&same(r.actualVisualResolutionTargets,[13,28]),'paths/scope differ');
 need(Number.isFinite(Date.parse(r.createdAt))&&same(r.authorization,AUTHORIZATION)&&same(r.design,DESIGN)&&same(r.currentMaterialScope,CURRENT_MATERIAL_SCOPE)&&at(r.scope?.path,SCOPE_FILE)&&hash(r.scope.sha256)&&at(r.stageTool?.path,SELF)&&hash(r.stageTool.sha256),'authority/scope/tool binding');
 need(same(Object.keys(r.sourceHashes||{}).sort(),CORE_NAMES.slice().sort()),'five core ledger required');
 need(Array.isArray(r.files)&&r.files.length>=5&&new Set(r.files.map(f=>path.normalize(f.relative))).size===r.files.length,'unique current material closure required');
 for(const f of r.files)need(relative(f.relative)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'unsafe material record');
 for(const n of CORE_NAMES){const c=r.sourceHashes[n],f=r.files.find(f=>path.normalize(f.relative)===n);need(at(c?.path,path.join(SOURCE_DIRECTORY,n))&&hash(c.sha256)&&f?.sha256===c.sha256,'core missing from material closure '+n);}
 need(r.sourceHashes['lesson.pdf'].sha256===BASELINE_PDF_SHA,'must preserve current p28 baseline, not earliest pi PDF');
 need(Array.isArray(r.protectedFiles)&&r.protectedFiles.length>0&&new Set(r.protectedFiles.map(f=>f.path)).size===r.protectedFiles.length,'protected ledger required');
 for(const f of r.protectedFiles)need(path.isAbsolute(f.path)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&!at(f.path,path.join(SOURCE_DIRECTORY,'lesson.pdf')),'invalid protected input');
 need(Array.isArray(r.upstreamSnapshots)&&r.upstreamSnapshots.length>0&&new Set(r.upstreamSnapshots.map(f=>f.path)).size===r.upstreamSnapshots.length,'raw snapshots required');
 for(const f of r.upstreamSnapshots)need(at(f.path,path.join(AMENDMENT_MATERIAL_ROOT,'upstream_snapshot',path.basename(f.path)))&&/^[a-z0-9_-]+\.(json|srt)$/u.test(path.basename(f.path))&&hash(f.sha256)&&path.isAbsolute(f.original.path)&&f.original.sha256===f.sha256&&r.protectedFiles.some(p=>at(p.path,f.original.path)&&p.sha256===f.sha256),'snapshot not exact protected source');
 need(r.canonicalFilesChanged===false&&r.voiceFilesChanged===false&&r.reviewApprovalsCreated===false&&r.workerOrTtsStarted===false,'backup may not claim production mutations');return r;
}
export function makeA02BackupArtifacts(input){
 const scope={schemaVersion:1,kind:'a02_p013_additive_layout_scope',amendmentId:AMENDMENT_ID,productionId:PRODUCTION_ID,courseId:'dawua',lessonNo:2,basePlanSha256:BASE_PLAN_SHA,baseManifestSha256:BASE_MANIFEST_SHA,baseSelectionSha256:BASE_SELECTION_SHA,authorization:clone(AUTHORIZATION),design:clone(DESIGN),source:SOURCE_DIRECTORY,currentPdfSha256:BASELINE_PDF_SHA,deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],narrationBytesMustRemainUnchanged:true,oldPlansAndEvidenceMustRemainUnchanged:true,staticCandidateIsNotVideoApproval:true,productionApprovalCreated:false};
 const r={schemaVersion:1,kind:'a02_p013_current_baseline_backup',amendmentId:AMENDMENT_ID,productionId:PRODUCTION_ID,courseId:'dawua',lessonNo:2,createdAt:input.createdAt,basePlanSha256:BASE_PLAN_SHA,baseManifestSha256:BASE_MANIFEST_SHA,baseSelectionSha256:BASE_SELECTION_SHA,currentPdfSha256:BASELINE_PDF_SHA,source:SOURCE_DIRECTORY,backup:BACKUP_DIRECTORY,staging:STAGING_DIRECTORY,sourceHashes:clone(input.sourceHashes),deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],authorization:clone(AUTHORIZATION),design:clone(DESIGN),currentMaterialScope:clone(CURRENT_MATERIAL_SCOPE),scope:ref(SCOPE_FILE,sha(bytes(scope))),stageTool:ref(SELF,input.toolSha256),files:clone(input.files),protectedFiles:clone(input.protectedFiles),upstreamSnapshots:clone(input.upstreamSnapshots),canonicalFilesChanged:false,voiceFilesChanged:false,reviewApprovalsCreated:false,workerOrTtsStarted:false};
 validateA02BackupReceipt(r);return {scope,scopeBytes:bytes(scope),receipt:r,receiptBytes:bytes(r)};
}

export async function exactTree(root,directory){
 const realRoot=await physicalRoot(root),result=[];
 async function walk(dir){const st=await fs.lstat(dir);need(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(dir)===path.join(realRoot,path.relative(root,dir)),'material directory alias');for(const e of await fs.readdir(dir,{withFileTypes:true})){const f=path.join(dir,e.name);need(!e.isSymbolicLink(),'material symlink');if(e.isDirectory())await walk(f);else{need(e.isFile(),'nonregular material');result.push(path.relative(directory,f));}}}
 need(inside(root,directory),'tree outside exact root');await walk(directory);return ordered(result);
}
export function assertCurrentMaterialScope(seed,files){
 need(seed?.courseId==='dawua'&&seed.lessonNo===2&&seed.baseLayoutPlanSha256===BASE_PLAN_SHA&&seed.baseLayoutManifestSha256===BASE_MANIFEST_SHA&&seed.currentCanonicalPdf?.sha256===BASELINE_PDF_SHA&&at(seed.currentCanonicalPdf.path,path.join(SOURCE_DIRECTORY,'lesson.pdf'))&&same(seed.deltaTargetPages,[13])&&same(seed.carriedForwardTargets,[28])&&same(seed.actualVisualResolutionTargets,[13,28]),'pinned current-material scope identity');
 const normalized=a=>a.map(f=>({relative:path.normalize(f.relative),sha256:f.sha256,bytes:f.bytes})).sort((a,b)=>a.relative<b.relative?-1:a.relative>b.relative?1:0);
 need(Array.isArray(seed.currentCanonicalMaterialLedger)&&same(normalized(seed.currentCanonicalMaterialLedger),normalized(files)),'current source closure differs from separately pinned inventory scope');return true;
}
export function selectApprovedA02InputRoot(file,roots){
 need(typeof file==='string'&&path.isAbsolute(file)&&Array.isArray(roots)&&roots.every(r=>typeof r==='string'&&path.isAbsolute(r)),'invalid approved root selection');
 const root=roots.find(r=>inside(r,file));need(root,'unapproved stable input '+file);return root;
}
async function approvedReader(){
 // Only the real identities of these FIXED known roots are added. A Python
 // evidence path can name the physical tmp junction target, but cannot supply
 // another root or gain access to unrelated children of the physical tmp.
 const named=[LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,PUBLIC_ROOT,PROFILE_ROOT,path.resolve('tools')];
 const roots=[...new Set([...named,...await Promise.all(named.map(r=>fs.realpath(r)))])],inputs=new Map(),buffers=new Map();
 async function read(file,expected){const root=selectApprovedA02InputRoot(file,roots);const b=await readExactFile(root,file,expected),old=inputs.get(file);need(!old||old.sha256===sha(b),'input changed during read');inputs.set(file,{path:file,sha256:sha(b),bytes:b.length});buffers.set(file,b);return b;}
 return {read,inputs,buffers};
}
async function readCurrentInputs(){
 const base=await loadLayoutRevision(LAYOUT_ROOT);need(base.newContext.planSha256===BASE_PLAN_SHA&&base.manifestSha256===BASE_MANIFEST_SHA&&base.selectionSha256===BASE_SELECTION_SHA,'fixed layout provenance changed');
 const lesson=base.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===2),row=base.manifest.lessons.find(l=>l.key==='dawua-02');need(lesson&&at(lesson.sourceDirectory,SOURCE_DIRECTORY)&&lesson.sourceHashes['lesson.pdf'].sha256===BASELINE_PDF_SHA,'not current A02 metadata');
 need((await verifyLayoutLessonBaseline(base,lesson,{requireCommitted:true})).ready===true,'current p28 source commit not ready');
 for(const work of [WORK,PI_WORK])for(const n of ['full_publication_receipt.json','publication_quality_gate.json'])try{await fs.lstat(path.join(work,n));throw Error('A02 already has a publication; separate authority required');}catch(e){if(e.code!=='ENOENT')throw e;}
 try{await fs.lstat(path.join(SOURCE_DIRECTORY,'教学视频'));throw Error('A02 public video directory unexpectedly exists');}catch(e){if(e.code!=='ENOENT')throw e;}
 assertA02HoldNames(await fs.readdir(PI_WORK),'pi');assertA02HoldNames(await fs.readdir(WORK),'layout');assertA02HoldNames(await fs.readdir(path.join(WORK,'inherited_issues')),'inherited');
 const io=await approvedReader();for(const r of [AUTHORIZATION,DESIGN,CURRENT_MATERIAL_SCOPE,...Object.values(UPSTREAM_PINS)])await io.read(r.path,r.sha256);
 const auth=JSON.parse(io.buffers.get(AUTHORIZATION.path));need(auth.allowsLayoutOnlySourceCorrection===true&&auth.allowsNarrationRegeneration===false&&auth.allowsChangingExistingFrozenPlanOrEvidence===false,'layout-only authority differs');
 validateA02AdditionalHold(JSON.parse(io.buffers.get(UPSTREAM_PINS.additionalHold.path)));
 const pending=base.expectedActiveHoldSentinels.find(s=>at(s.path,path.join(WORK,'visual_review_hold.json')));need(pending,'current pending seed missing');need((await io.read(pending.path,pending.sha256)).equals(pending.bytes),'old pending sentinel changed');
 const mandatory=[base.newContext.planFile,base.newContext.plan.inventory.path,path.join(LAYOUT_ROOT,'layout_revision_manifest.json'),path.join(LAYOUT_ROOT,'release_selection.json'),base.oldContext.planFile,base.oldContext.plan.inventory.path,lesson.reviewedNarrationFile,path.join(WORK,'script.json'),path.join(WORK,'narration_review.json'),path.join(WORK,'inherited_text_review.json'),path.join(WORK,'voice_state.json'),path.join(WORK,'narration.wav'),path.join(WORK,'timeline.json'),path.join(WORK,'captions.json'),path.join(WORK,'字幕.srt'),path.join(WORK,'audio_reuse_operation.json'),path.join(WORK,'source_hashes.json'),path.join(WORK,'input_preparation.json'),path.join(WORK,'media_manifest.json'),path.join(WORK,'inherited_issues','layout_revision_hold_seed.json'),path.join(WORK,'inherited_issues','pi_visual_review_hold.json')];
 for(const file of mandatory)await io.read(file);
 const spec=JSON.parse(io.buffers.get(path.join(WORK,'script.json'))),voice=JSON.parse(io.buffers.get(path.join(WORK,'voice_state.json')));need(spec.segments?.length===92&&voice.status==='audio_complete','A02 must have92 complete segments');
 const cert=JSON.parse(io.buffers.get(UPSTREAM_PINS.asrInheritance.path)),oldLesson=base.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===2);await verifyAsrInheritance(cert,{oldContext:base.oldContext,newContext:base.newContext,oldLesson,newLesson:lesson});
 for(const f of cert.evidenceSnapshot.files){const alias=f.paths[0];need(await fs.realpath(alias)===f.realPath,'ASR alias changed');await io.read(alias,f.sha256);for(const a of f.paths)need(await fs.realpath(a)===f.realPath,'ASR alias escaped');}
 for(const s of spec.segments)await io.read(path.join(WORK,'audio',s.id+'.wav'),voice.segments[s.id]?.sha256);
 function refs(o){if(!o||typeof o!=='object')return [];const out=path.isAbsolute(o.path||'')&&hash(o.sha256)?[o]:[];for(const v of Object.values(o))if(v&&typeof v==='object')out.push(...refs(v));return out;}
 for(const f of refs(JSON.parse(io.buffers.get(UPSTREAM_PINS.additionalObservations.path))))await io.read(f.path,f.sha256);
 await io.read(SELF);const sourceNames=await exactTree(PUBLIC_ROOT,SOURCE_DIRECTORY),files=[];
 for(const name of sourceNames){const b=await readExactFile(PUBLIC_ROOT,path.join(SOURCE_DIRECTORY,name));files.push({relative:name,sha256:sha(b),bytes:b.length});io.buffers.set(path.join(SOURCE_DIRECTORY,name),b);}
 assertCurrentMaterialScope(JSON.parse(io.buffers.get(CURRENT_MATERIAL_SCOPE.path)),files);
 const protectedFiles=[...io.inputs.values()].filter(f=>!inside(SOURCE_DIRECTORY,f.path)).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 const snapshots=[];
 for(const [i,file]of [lesson.reviewedNarrationFile,...mandatory.filter(f=>f.endsWith('.json')),...Object.values(UPSTREAM_PINS).filter(f=>f.path.endsWith('.json')).map(f=>f.path)].filter((f,i,a)=>a.indexOf(f)===i).entries()){
  const b=io.buffers.get(file);need(b,'snapshot raw absent');snapshots.push({path:path.join(AMENDMENT_MATERIAL_ROOT,'upstream_snapshot',`record-${String(i+1).padStart(3,'0')}.json`),sha256:sha(b),bytes:b.length,original:ref(file,sha(b))});
 }
 return {baseRevision:base,baseLesson:lesson,sourceHashes:clone(lesson.sourceHashes),sourceNames,files,protectedFiles,upstreamSnapshots:snapshots,buffers:io.buffers,toolSha256:sha(io.buffers.get(SELF))};
}

export async function ensureMaterialDirectory(directory){
 need(at(directory,AMENDMENT_MATERIAL_ROOT)||inside(AMENDMENT_MATERIAL_ROOT,directory),'write directory outside fixed amendment material root');
 const rootReal=await physicalRoot(EVIDENCE_ROOT);let d=EVIDENCE_ROOT;
 for(const c of path.relative(EVIDENCE_ROOT,directory).split(path.sep)){d=path.join(d,c);try{await fs.mkdir(d);}catch(e){if(e.code!=='EEXIST')throw e;}const st=await fs.lstat(d);need(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(d)===path.join(rootReal,path.relative(EVIDENCE_ROOT,d)),'output directory alias');}
}
// Injectable IO kernel only for synthetic tests; the CLI always supplies the
// actual physical-path and original-input guards below, with no override flag.
export async function writeA02BackupArtifacts({artifacts,buffers,verifyInputs,io=fs,ensureDirectory=ensureMaterialDirectory,readGuard=(f,h)=>readExactFile(EVIDENCE_ROOT,f,h)}){
 const r=validateA02BackupReceipt(artifacts.receipt);need(sha(artifacts.scopeBytes)===r.scope.sha256&&artifacts.receiptBytes.equals(bytes(r)),'artifact raw bytes differ');need(typeof verifyInputs==='function','actual input guard required');
 const outputs=[[SCOPE_FILE,artifacts.scopeBytes]];
 for(const f of r.files){const b=buffers.get(path.join(SOURCE_DIRECTORY,f.relative));need(Buffer.isBuffer(b)&&sha(b)===f.sha256&&b.length===f.bytes,'material buffer differs');for(const root of [BACKUP_DIRECTORY,STAGING_DIRECTORY])outputs.push([path.join(root,f.relative),b]);}
 for(const f of r.upstreamSnapshots){const b=buffers.get(f.original.path);need(Buffer.isBuffer(b)&&sha(b)===f.sha256,'raw snapshot buffer differs');outputs.push([f.path,b]);}
 async function save(file,b){need(inside(AMENDMENT_MATERIAL_ROOT,file),'output escaped fixed material root');await ensureDirectory(path.dirname(file));try{const h=await io.open(file,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}}catch(e){if(e.code!=='EEXIST')throw e;}need((await readGuard(file,sha(b))).equals(b),'existing/output bytes differ');}
 await verifyInputs();for(const [file,b]of outputs)await save(file,b);await verifyInputs();
 for(const d of [BACKUP_DIRECTORY,STAGING_DIRECTORY]){const names=await exactTreeForIo(io,d);need(same(names,ordered(r.files.map(f=>f.relative))),'complete private closure differs');}
 await save(BACKUP_RECEIPT_FILE,artifacts.receiptBytes);await verifyInputs();return {receipt:r,receiptPath:BACKUP_RECEIPT_FILE,receiptSha256:sha(artifacts.receiptBytes),materialFileCopies:r.files.length*2,upstreamSnapshots:r.upstreamSnapshots.length};
}
async function exactTreeForIo(io,directory){const out=[];async function walk(d){const st=await io.lstat(d);need(st.isDirectory()&&!st.isSymbolicLink(),'backup directory alias');for(const e of await io.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);need(!e.isSymbolicLink(),'backup symlink');if(e.isDirectory())await walk(f);else{const st=await io.lstat(f);need(e.isFile()&&st.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'backup non-independent file');out.push(path.relative(directory,f));}}}await walk(directory);return ordered(out);}
export async function loadA02CurrentBackup(){
 const raw=await readExactFile(EVIDENCE_ROOT,BACKUP_RECEIPT_FILE),receipt=validateA02BackupReceipt(JSON.parse(raw));await readExactFile(path.dirname(SELF),SELF,receipt.stageTool.sha256);await readExactFile(EVIDENCE_ROOT,SCOPE_FILE,receipt.scope.sha256);
 const reconstructed=makeA02BackupArtifacts({sourceHashes:receipt.sourceHashes,files:receipt.files,protectedFiles:receipt.protectedFiles,upstreamSnapshots:receipt.upstreamSnapshots,toolSha256:receipt.stageTool.sha256,createdAt:receipt.createdAt});need(raw.equals(reconstructed.receiptBytes)&&(await readExactFile(EVIDENCE_ROOT,SCOPE_FILE)).equals(reconstructed.scopeBytes),'backup receipt/scope not exact deterministic evidence');
 const base=await loadLayoutRevision(LAYOUT_ROOT),lesson=base.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===2);need(base.newContext.planSha256===BASE_PLAN_SHA&&same(receipt.sourceHashes,lesson.sourceHashes),'backup five-source metadata differs from pinned base plan');
 assertCurrentMaterialScope(JSON.parse(await readExactFile(EVIDENCE_ROOT,CURRENT_MATERIAL_SCOPE.path,CURRENT_MATERIAL_SCOPE.sha256)),receipt.files);
 // The canonical PDF may later become the separately guarded amendment. Every
 // other original core/asset remains exact CURRENT baseline at every load.
 for(const f of receipt.files)if(path.normalize(f.relative)!=='lesson.pdf'){const b=await readExactFile(PUBLIC_ROOT,path.join(SOURCE_DIRECTORY,f.relative),f.sha256);need(b.length===f.bytes,'canonical non-PDF original material changed');}
 for(const d of [receipt.backup,receipt.staging]){need(same(await exactTree(EVIDENCE_ROOT,d),ordered(receipt.files.map(f=>f.relative))),'backup closure drift');for(const f of receipt.files){const b=await readExactFile(EVIDENCE_ROOT,path.join(d,f.relative),f.sha256);need(b.length===f.bytes,'backup size drift');}}
 const io=await approvedReader();for(const f of receipt.protectedFiles)need((await io.read(f.path,f.sha256)).length===f.bytes,'protected input size drift');for(const f of receipt.upstreamSnapshots)await readExactFile(EVIDENCE_ROOT,f.path,f.sha256);
 assertA02HoldNames(await fs.readdir(PI_WORK),'pi');assertA02HoldNames(await fs.readdir(WORK),'layout');assertA02HoldNames(await fs.readdir(path.join(WORK,'inherited_issues')),'inherited');
 return {path:BACKUP_RECEIPT_FILE,sha256:sha(raw),receipt};
}
export async function stageA02CurrentMaterials({write=false}={}){
 need(typeof write==='boolean','write must be explicit boolean');const input=await readCurrentInputs();let createdAt=new Date().toISOString();
 try{createdAt=validateA02BackupReceipt(JSON.parse(await readExactFile(EVIDENCE_ROOT,BACKUP_RECEIPT_FILE))).createdAt;}catch(e){if(e.code!=='ENOENT')throw e;}
 const artifacts=makeA02BackupArtifacts({...input,createdAt});
 if(!write)return {...artifacts,sourceFileCount:input.files.length,protectedFileCount:input.protectedFiles.length,privateWrites:0,productionWrites:0};
 const verifyInputs=async()=>{need(same(await exactTree(PUBLIC_ROOT,SOURCE_DIRECTORY),input.sourceNames),'source closure changed during backup');for(const f of input.files)await readExactFile(PUBLIC_ROOT,path.join(SOURCE_DIRECTORY,f.relative),f.sha256);const io=await approvedReader();for(const f of input.protectedFiles)await io.read(f.path,f.sha256);assertA02HoldNames(await fs.readdir(PI_WORK),'pi');assertA02HoldNames(await fs.readdir(WORK),'layout');assertA02HoldNames(await fs.readdir(path.join(WORK,'inherited_issues')),'inherited');};
 return {...await writeA02BackupArtifacts({artifacts,buffers:input.buffers,verifyInputs}),productionWrites:0,newApprovals:0};
}
export function parseA02StageArguments(args){need(args.length<=1&&args.every(x=>['--preflight','--stage-current-materials','--help'].includes(x)),'only default/--preflight or explicit --stage-current-materials allowed');return {help:args.includes('--help'),write:args.includes('--stage-current-materials')};}
export async function main(args=process.argv.slice(2)){const o=parseA02StageArguments(args);if(o.help){console.log('Fixed A02 current-material double backup only. Default/--preflight is zero-write; --stage-current-materials explicitly creates independent private copies and immutable provenance. No source, TTS, review/pass, candidate authoring, publication or index action.');return;}const r=await stageA02CurrentMaterials(o);console.log(JSON.stringify({status:o.write?'private-current-material-backup-complete':'read-only-current-material-preflight',receipt:BACKUP_RECEIPT_FILE,receiptSha256:r.receiptSha256||sha(r.receiptBytes),sourceFiles:r.sourceFileCount||r.receipt.files.length,productionWrites:0,newApprovals:0},null,2));}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

// Fixed A11/A12/A15 preservation only. This does not author, commit, render,
// approve, publish, invoke a model, or freeze an entire live Q34 namespace.
import fs from 'node:fs/promises';
import path from 'node:path';
import {constants} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CORE_NAMES,PUBLIC_ROOT,sha,same,inside} from './full_physics_production_plan.mjs';
import {physicalRoot,readExactFile} from './prepare_physics_layout_revision.mjs';

const SELF=fileURLToPath(import.meta.url),REPO=path.dirname(path.dirname(SELF));
export const EVIDENCE_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
export const MATERIAL_ROOT=path.join(EVIDENCE_ROOT,'amendments/A11_A12_A15_tight_edges_20261025');
export const PI_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const BASE_ROOT=path.join(EVIDENCE_ROOT,'candidates/remaining94-form-002');
export const RECEIPT=path.join(MATERIAL_ROOT,'BASELINE_BACKUP_RECEIPT.json');
export const LESSONS=Object.freeze([11,12,15]);
export const SCOPE=Object.freeze({11:{pages:33,delta:[27],carry:[5,20,24],sourcePdf:'30275bbdd0e9bad3849630e4d6f4510b4a0e4a90149a8910f0e6cb96e643149e',candidatePdf:'1aade7b6c5fa46d97bdf5587fc2a008cfa8b0146a6c021b561c39fb0b86011cc'},12:{pages:30,delta:[24],carry:[21,27],sourcePdf:'4c49beb7162463e5781138f75de4db50f7b1c352bb7d222f60cdd25fc950f1da',candidatePdf:'e73df2f9ffd4769f45c4ab282e3dc84a2ce54cc3e9e2276a781cd9f1f940b934'},15:{pages:33,delta:[18,24],carry:[20,27,30],sourcePdf:'7d7bbd98b9852ec8f593904c280e57992071acbe8e9932774fcc06e76c9d2a10',candidatePdf:'54443bcfacb8abd9c1d7f4dc8cb055be4e0fb91c34008b6f1cc55fe4ea4e7fe4'}});
export const PINS=Object.freeze([
  [path.join(PI_ROOT,'production_plan.json'),'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b'],
  [path.join(EVIDENCE_ROOT,'USER_AUTHORIZATION.json'),'6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'],
  [path.join(MATERIAL_ROOT,'design/FOUR_TIGHT_EDGE_ADDITIVE_THREE_PDF_DESIGN_INVENTORY_20261025_001.md'),'c51913451b93ebdcf4957ad5ebd0b20ff665d08dd5cea625b603238b0313b48e'],
  [path.join(MATERIAL_ROOT,'FOUR_TIGHT_EDGES_PROBE_SCOPE.json'),'40460c321acbbd981ac345899f9e8cfba04abfbb3d2faec4cd7ba71f5f265c34'],
  [path.join(MATERIAL_ROOT,'probes/current-baselines-001/structural_qualification_report.json'),'f9ef830df96280047f930970f03ef58de6e3f975e4b769855ddc449c5f26502f'],
  [path.join(MATERIAL_ROOT,'probes/a15-nested-qualifier-v4-001/A15_NESTED_QUALIFICATION_V4_ADDENDUM.json'),'2343a81bf1839f392514c8b39c12060501a3e90fdc49234b7b477b16588ae46d'],
  [path.join(BASE_ROOT,'CANDIDATE_STRUCTURAL_REPORT.json'),'880b9b9c78ce98067a64726c97178ba50776a8d65bc15810a9b749ba2f91d4e1'],
  [path.join(EVIDENCE_ROOT,'remaining_originals_36/BACKUP_RECEIPT.json'),'80289440bdef0f369bb197b9f7d4209328fad3fcd83cfac9cc8fcfa939ffda1a'],
]);
export const CODE_PINS=Object.freeze([
  [path.join(REPO,'tools/full_physics_production_plan.mjs'),'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04'],
  [path.join(REPO,'tools/prepare_physics_layout_revision.mjs'),'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9'],
]);
const need=(v,m)=>{if(!v)throw Error('Four-tight-edge preservation: '+m);};
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const digest=h=>typeof h==='string'&&/^[0-9a-f]{64}$/u.test(h);
const sorted=a=>a.slice().sort();
const raw=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
export function ledgerKey(p){need(typeof p==='string'&&path.isAbsolute(p),'ledger input must be an absolute path');return path.resolve(p);}
export function rememberReadRecord(ledger,p,record){const key=ledgerKey(p);need(record&&digest(record.sha256)&&Number.isSafeInteger(record.bytes)&&record.bytes>0&&idValid(record.sourceIdentity)&&typeof record.sourceRealPath==='string'&&path.isAbsolute(record.sourceRealPath)&&ledgerKey(record.path)===key,'invalid actual read record');const canonical={...record,path:key};if(ledger.has(key))need(same(ledger.get(key),canonical),'input bytes/identity drift at canonical ledger key');else ledger.set(key,canonical);return ledger.get(key);}
export function regularFileObservation(st,realPath){need(st&&typeof st.isFile==='function'&&typeof st.isSymbolicLink==='function'&&st.isFile()&&!st.isSymbolicLink()&&(st.nlink===1n||st.nlink===1)&&typeof realPath==='string'&&path.isAbsolute(realPath),'not regular independent physical file');const observation={identity:identity(st),realPath};need(idValid(observation.identity),'invalid actual physical identity');return observation;}
export const selectedJsonName=n=>typeof n==='string'&&/\.json$/iu.test(n)&&/asr|hold|review|receipt|certificate/iu.test(n);
export function selectSelectedEvidenceNames(entries){need(Array.isArray(entries),'evidence directory entries must be an array');const names=[];for(const e of entries){need(e&&typeof e.name==='string','bad evidence directory entry');if(selectedJsonName(e.name)){need(typeof e.isFile==='function'&&typeof e.isSymbolicLink==='function'&&e.isFile()&&!e.isSymbolicLink(),'selected evidence namespace alias/nonfile');names.push(e.name);}}need(new Set(names).size===names.length,'duplicate selected evidence filename');return sorted(names);}
const identity=s=>({dev:String(s.dev),ino:String(s.ino),nlink:Number(s.nlink)});
const idValid=i=>i&&/^[0-9]+$/u.test(i.dev)&&/^[0-9]+$/u.test(i.ino)&&i.nlink===1;
export function parseArgs(args){need(args.length<=1&&(!args.length||['--describe','--preflight','--stage','--verify'].includes(args[0])),'only --describe/--preflight/--stage/--verify');return args[0]||'--describe';}
export function safeRelative(s){need(typeof s==='string'&&s.length>0&&!path.isAbsolute(s)&&!/[\x00-\x1f:%]/u.test(s)&&!s.split(/[\\/]/u).some(x=>!x||x==='.'||x==='..'),'unsafe relative');return s;}
export function candidateNames(no){need(LESSONS.includes(no),'lesson outside fixed scope');return sorted(['lesson.pdf',...SCOPE[no].carry.flatMap(p=>{const s='p'+String(p).padStart(3,'0');return [s+'-source.png',s+'-candidate.png',s+'-donor.pdf',...(no===11&&p===5?[]:[s+'-donor-job.json',s+'-original-svg-overlay.svg'])];})]);}
export function copyPaths(section,no,relative){
  need(['currentSources','candidateBases','supportingEvidence'].includes(section),'unknown copy section');safeRelative(relative);
  need(section==='supportingEvidence'?no===null:LESSONS.includes(no),'copy scope');
  const rel=path.join(section,...(no===null?[]:['A'+String(no).padStart(2,'0')]),relative);
  return {backup:path.join(MATERIAL_ROOT,'backups',rel),staging:path.join(MATERIAL_ROOT,'staging',rel)};
}
export function assertIndependent(a,b){need(idValid(a.identity)&&idValid(b.identity)&&typeof a.realPath==='string'&&path.isAbsolute(a.realPath)&&typeof b.realPath==='string'&&path.isAbsolute(b.realPath)&&a.realPath!==b.realPath&&!(a.identity.dev===b.identity.dev&&a.identity.ino===b.identity.ino),'file is aliased/hardlinked/not independent');}
export function validateReceipt(r,{complete=true}={}){
  need(r?.schemaVersion===1&&r.kind==='a11_a12_a15_four_tight_edges_dual_baseline_preservation'&&at(r.materialRoot,MATERIAL_ROOT)&&at(r.stageTool?.path,SELF)&&digest(r.stageTool.sha256),'receipt identity');
  need(r.canonicalWrites===0&&r.pdfAuthoring===0&&r.voiceWrites===0&&r.ttsCalls===0&&r.reviewApprovalsCreated===false&&r.publicationAllowed===false,'not an approval/mutation receipt');
  need(r.noWholeQ34NamespaceFreeze===true&&r.crossBaselineTransferProved===false&&r.pixelOrVisualReviewPerformed===false,'honest preservation boundary');
  need(r.framePtConvention==='xyxy_bounds_not_xywh'&&r.selectedPageCount===96&&r.newDeltaPageCount===4&&r.preservedNonDeltaPageCount===92&&r.carriedForwardPageCount===8,'page/frame interface');
  need(Array.isArray(r.currentSources)&&same(r.currentSources.map(l=>l.lessonNo),LESSONS)&&Array.isArray(r.candidateBases)&&same(r.candidateBases.map(l=>l.lessonNo),LESSONS),'exact three dual baselines');
  const seen=new Set();
  function file(f,section,no,base){
    need(digest(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&idValid(f.sourceIdentity)&&typeof f.sourceRealPath==='string'&&path.isAbsolute(f.sourceRealPath),'file hash/size/identity');
    safeRelative(f.relative);need(at(f.path,path.join(base,f.relative)),'source-relative mismatch');
    need(!seen.has(path.resolve(f.path)),'duplicate source');seen.add(path.resolve(f.path));
    const c=copyPaths(section,no,f.relative);need(at(f.backup,c.backup)&&at(f.staging,c.staging),'copy path drift');
    if(complete){for(const k of ['backupIdentity','stagingIdentity'])need(idValid(f[k]),'missing copy identity');assertIndependent({identity:f.sourceIdentity,realPath:f.sourceRealPath},{identity:f.backupIdentity,realPath:f.backupRealPath});assertIndependent({identity:f.sourceIdentity,realPath:f.sourceRealPath},{identity:f.stagingIdentity,realPath:f.stagingRealPath});assertIndependent({identity:f.backupIdentity,realPath:f.backupRealPath},{identity:f.stagingIdentity,realPath:f.stagingRealPath});}
  }
  for(const l of r.currentSources){const s=SCOPE[l.lessonNo];need(l.courseId==='dawua'&&path.dirname(path.resolve(l.sourceDirectory))===path.resolve(PUBLIC_ROOT,'大学物理A和B/大学物理A')&&path.basename(l.sourceDirectory).startsWith(String(l.lessonNo).padStart(2,'0')+'_')&&l.pdfSha256===s.sourcePdf&&same(l.deltaTargetPages,s.delta)&&same(l.carriedForwardTargets,s.carry),'current baseline scope');need(Array.isArray(l.files)&&l.files.length>5&&same(l.files.map(f=>f.relative),sorted(l.files.map(f=>f.relative)))&&new Set(l.files.map(f=>f.relative)).size===l.files.length&&CORE_NAMES.every(n=>l.files.some(f=>f.relative===n)),'current closure');for(const f of l.files){need(CORE_NAMES.includes(f.relative)||f.relative.startsWith('assets'+path.sep)||f.relative.startsWith('assets/'),'only five cores/assets');file(f,'currentSources',l.lessonNo,l.sourceDirectory);}need(l.files.find(f=>f.relative==='lesson.pdf').sha256===s.sourcePdf,'wrong original PDF');}
  for(const l of r.candidateBases){need(l.courseId==='dawua'&&at(l.sourceDirectory,path.join(BASE_ROOT,'dawua-'+l.lessonNo))&&l.pdfSha256===SCOPE[l.lessonNo].candidatePdf&&l.pageCount===SCOPE[l.lessonNo].pages&&same(l.files.map(f=>f.relative),candidateNames(l.lessonNo)),'candidate exact dependency closure');for(const f of l.files)file(f,'candidateBases',l.lessonNo,l.sourceDirectory);need(l.files.find(f=>f.relative==='lesson.pdf').sha256===l.pdfSha256,'candidate PDF drift');}
  need(Array.isArray(r.supportingEvidence)&&r.supportingEvidence.length>=PINS.length,'missing static support');for(const f of r.supportingEvidence)file(f,'supportingEvidence',null,EVIDENCE_ROOT);
  // The PI plan/approved profile/selected audio are protected, not copied into a
  // misleading whole-Q34 snapshot. Actual growth elsewhere is not an error.
  need(Array.isArray(r.protectedStableFiles)&&r.protectedStableFiles.length>6,'stable selected ledger missing');for(const f of r.protectedStableFiles){need(path.isAbsolute(f.path)&&digest(f.sha256)&&f.bytes>0&&idValid(f.sourceIdentity),'bad stable ref');need(!seen.has(path.resolve(f.path)),'overlapping protected/copy refs');seen.add(path.resolve(f.path));}
  for(const [p,h]of [...PINS,...CODE_PINS])need([...r.supportingEvidence,...r.protectedStableFiles].some(f=>at(f.path,p)&&f.sha256===h),'required pinned evidence missing');
  need(Array.isArray(r.closures)&&r.closures.length>=9,'directory closure ledger missing');for(const d of r.closures)need(path.isAbsolute(d.path)&&typeof d.realPath==='string'&&idValid(d.identity)&&Array.isArray(d.files)&&same(d.files,sorted(d.files))&&new Set(d.files).size===d.files.length,'bad directory ledger');
  need(Array.isArray(r.selectedEvidenceListings)&&same(r.selectedEvidenceListings.map(x=>x.lessonNo),LESSONS),'selected evidence listing scope');for(const d of r.selectedEvidenceListings)need(at(d.path,path.join(PI_ROOT,'dawua','lesson'+d.lessonNo))&&Array.isArray(d.files)&&same(d.files,sorted(d.files))&&d.files.every(selectedJsonName),'selected evidence listing');
  return r;
}
async function absent(p){try{await fs.lstat(p);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}}
async function approvedRoots(){const roots=[PUBLIC_ROOT,EVIDENCE_ROOT,PI_ROOT,path.join(REPO,'tools'),path.resolve('tmp/physics_teacher_voice_20261022')];return [...new Set([...roots,...await Promise.all(roots.map(p=>fs.realpath(p)))])];}
async function statFile(p){return regularFileObservation(await fs.lstat(p,{bigint:true}),await fs.realpath(p));}
async function tree(root,dir){
  const rr=await physicalRoot(root),dirs=[],files=[];
  async function walk(d){const s=await fs.lstat(d,{bigint:true}),realPath=await fs.realpath(d);need(s.isDirectory()&&!s.isSymbolicLink()&&realPath===path.join(rr,path.relative(root,d)),'directory alias');dirs.push({path:d,realPath,identity:identity(s)});for(const e of await fs.readdir(d,{withFileTypes:true})){const p=path.join(d,e.name);need(!e.isSymbolicLink(),'tree alias');if(e.isDirectory())await walk(p);else{need(e.isFile(),'tree nonregular');files.push(path.relative(dir,p));}}}
  need(inside(root,dir),'tree escape');await walk(dir);return {files:sorted(files),dirs};
}
async function buildContext(){
  const roots=await approvedRoots(),ledger=new Map(),closures=[],buffers=new Map(),protectOnly=new Set(),selectedEvidenceListings=[];
  async function read(p,h){p=ledgerKey(p);const root=roots.find(r=>inside(r,p));need(root,'unapproved fixed-root input');const before=await statFile(p),b=await readExactFile(root,p,h),after=await statFile(p);need(same(before,after),'input identity changed during read');rememberReadRecord(ledger,p,{path:p,sha256:sha(b),bytes:b.length,sourceIdentity:after.identity,sourceRealPath:after.realPath});return b;}
  async function addTree(root,dir){const t=await tree(root,dir);closures.push({path:dir,realPath:t.dirs[0].realPath,identity:t.dirs[0].identity,files:t.files,directories:t.dirs});return t.files;}
  function copied(p,relative,section,no){return {relative,...ledger.get(ledgerKey(p)),...copyPaths(section,no,relative)};}
  const pinObjects=[];for(const [p,h]of PINS){const b=await read(p,h);pinObjects.push(p.endsWith('.json')?JSON.parse(b):null);}
  for(const [p,h]of CODE_PINS)await read(p,h);
  const plan=pinObjects[0],auth=pinObjects[1],probe=pinObjects[4],a15=pinObjects[5],old=pinObjects[6],historical=pinObjects[7];
  need(auth.allowsLayoutOnlySourceCorrection===true&&auth.allowsNarrationRegeneration===false&&auth.allowsChangingExistingFrozenPlanOrEvidence===false,'fixed authority policy');
  need(probe.exactTargetPageCount===4&&probe.freshCurrentDualBackupStillRequiredBeforeFutureAuthor===true&&a15.exactEligiblePageCount===2&&a15.repairApproval===false&&old.visualReviewPassed===false&&old.publicationAllowed===false,'report scope/limitations changed');
  need(historical.kind==='remaining_36_independent_original_material_snapshots'&&historical.basePlanSha256===PINS[0][1]&&historical.authorizationSha256===PINS[1][1]&&historical.canonicalFilesChanged===false,'historical original receipt identity');
  await read(plan.inventory.path,plan.inventory.sha256);await read(plan.voiceProfile.path,plan.voiceProfile.sha256);await read(plan.voiceProfile.referenceFile,plan.voiceProfile.referenceSha256);
  const currentSources=[],candidateBases=[];
  for(const no of LESSONS){
    const l=plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===no),p=probe.lessons.find(l=>l.lessonNo===no),c=old.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===no);need(l&&p&&c&&at(l.workDirectory,path.join(PI_ROOT,'dawua','lesson'+no)),'selected fixed plan lesson');
    need(same(l.sourceHashes,p.currentCanonicalSourceHashes)&&l.sourceHashes['lesson.pdf'].sha256===SCOPE[no].sourcePdf&&c.candidatePdfSha256===SCOPE[no].candidatePdf&&c.sourcePdfSha256===SCOPE[no].sourcePdf&&same(c.targetPages,SCOPE[no].carry),'two distinct baselines bound to exact reports');
    const source=l.sourceDirectory,assets=await addTree(PUBLIC_ROOT,path.join(source,'assets')),names=sorted([...CORE_NAMES,...assets.map(n=>path.join('assets',n))]);
    need(same(names,sorted(p.historicalMaterialClosure.map(f=>f.relative.replaceAll('/',path.sep)))),'current five/assets historical closure changed');
    for(const rel of names){const f=p.historicalMaterialClosure.find(f=>f.relative.replaceAll('/',path.sep)===rel);need(f&&at(f.path,path.join(source,rel)),'historical source path mismatch');const b=await read(f.path,f.sha256);need(b.length===f.bytes,'historical source size');if(CORE_NAMES.includes(rel))need(sha(b)===l.sourceHashes[rel].sha256,'source core changed');buffers.set(ledgerKey(f.path),b);}
    // Re-open only these three exact original-receipt entries and their two
    // complete copies; do not invoke a now-inapplicable all-36 live factory or
    // silently ignore changed lessons elsewhere in the historical receipt.
    const hist=historical.lessons.find(x=>x.courseId==='dawua'&&x.lessonNo===no),histRoot=path.join(EVIDENCE_ROOT,'remaining_originals_36');
    need(hist&&at(hist.source,source)&&same(hist.sourceHashes,l.sourceHashes)&&at(hist.backup,path.join(histRoot,'backups/大学物理A',path.basename(source)))&&at(hist.staging,path.join(histRoot,'staging/大学物理A',path.basename(source)))&&same(sorted(hist.files.map(x=>x.relative)),names),'selected historical original closure mismatch');
    for(const dir of [hist.backup,hist.staging]){need(same(await addTree(EVIDENCE_ROOT,dir),names),'selected historical copy closure changed');for(const hf of hist.files){const rel=safeRelative(hf.relative),f=ledger.get(ledgerKey(path.join(source,rel)));need(f&&hf.sha256===f.sha256&&hf.bytes===f.bytes,'historical original entry changed');const copy=path.join(dir,rel),bb=await read(copy,hf.sha256);need(bb.length===hf.bytes,'historical original copy size');protectOnly.add(ledgerKey(copy));assertIndependent({identity:f.sourceIdentity,realPath:f.sourceRealPath},await statFile(copy));} }
    for(const hf of hist.files)assertIndependent(await statFile(path.join(hist.backup,hf.relative)),await statFile(path.join(hist.staging,hf.relative)));
    currentSources.push({courseId:'dawua',lessonNo:no,sourceDirectory:source,pdfSha256:SCOPE[no].sourcePdf,deltaTargetPages:SCOPE[no].delta,carriedForwardTargets:SCOPE[no].carry,files:names.map(n=>copied(path.join(source,n),n,'currentSources',no))});
    const base=path.join(BASE_ROOT,'dawua-'+no),cn=await addTree(EVIDENCE_ROOT,base);need(same(cn,candidateNames(no))&&at(c.candidatePdf,path.join(base,'lesson.pdf')),'candidate closure/path changed');
    for(const n of cn){const b=await read(path.join(base,n),n==='lesson.pdf'?SCOPE[no].candidatePdf:undefined);buffers.set(ledgerKey(path.join(base,n)),b);}
    for(const page of c.pages){const pre='p'+String(page.page).padStart(3,'0');need(sha(buffers.get(ledgerKey(path.join(base,pre+'-donor.pdf'))))===page.donorSha256,'donor differs from saved report');for(const k of ['source','candidate']){const f=path.join(base,pre+'-'+k+'.png');need(at(page.pngDifference[k+'Png'],f)&&ledger.get(ledgerKey(f)).sha256===page.pngDifference[k+'PngSha256'],'old saved PNG differs');}}
    candidateBases.push({courseId:'dawua',lessonNo:no,sourceDirectory:base,pdfSha256:SCOPE[no].candidatePdf,pageCount:SCOPE[no].pages,files:cn.map(n=>copied(path.join(base,n),n,'candidateBases',no))});
    // Read only stable selected lesson files, never a recursive live work root.
    const w=l.workDirectory;for(const n of ['script.json','narration_review.json','source_hashes.json','voice_state.json','narration.wav','timeline.json','captions.json','字幕.srt'])await read(path.join(w,n));await read(l.reviewedNarrationFile);
    const spec=JSON.parse(await read(path.join(w,'script.json'))),voice=JSON.parse(await read(path.join(w,'voice_state.json')));need(spec.courseId==='dawua'&&spec.lessonNo===no&&voice.status==='audio_complete'&&spec.segments.length>0,'selected audio not final/identity');
    const ids=new Set();for(const s of spec.segments){need(typeof s.id==='string'&&/^[A-Za-z0-9_-]+$/u.test(s.id)&&!ids.has(s.id),'unsafe/duplicate audio ID');ids.add(s.id);const v=voice.segments[s.id];need(v?.status==='completed'&&digest(v.sha256),'unfinished selected audio');await read(path.join(w,'audio',s.id+'.wav'),v.sha256);}
    const evidenceNames=await selectedEvidenceNames(w);selectedEvidenceListings.push({lessonNo:no,path:w,files:evidenceNames});for(const n of evidenceNames)await read(path.join(w,n));
    for(const dir of [path.join(w,'local_asr'),path.join(PI_ROOT,'asr_independent/dawua','lesson'+no)])for(const n of await addTree(PI_ROOT,dir))await read(path.join(dir,n));
    // Direct hash-bearing coverage references (including narrow human
    // attestations) are preserved without invoking any ASR verifier/model or
    // recursively interpreting an unrelated production plan as new scope.
    for(const n of ['asr_review_full.json','asr_review_hold.json'])if(evidenceNames.includes(n)){
      const review=JSON.parse(await read(path.join(w,n)));const refs=[];function visit(o){if(!o||typeof o!=='object')return;if(!Array.isArray(o)&&typeof o.path==='string'&&digest(o.sha256))refs.push(o);for(const v of Object.values(o))if(v&&typeof v==='object')visit(v);}visit(review);for(const f of refs)await read(f.path,f.sha256);
    }
    // Whole selected probe directories are private static evidence, not a new
    // qualification run. All hashes are snapshotted, not asserted as new passes.
    const d=path.join(MATERIAL_ROOT,'probes/current-baselines-001','A'+no);for(const n of await addTree(EVIDENCE_ROOT,d))await read(path.join(d,n));
  }
  const d=path.join(MATERIAL_ROOT,'probes/a15-nested-qualifier-v4-001');for(const n of await addTree(EVIDENCE_ROOT,d))await read(path.join(d,n));await read(SELF);
  const already=new Set([...currentSources,...candidateBases].flatMap(l=>l.files.map(f=>ledgerKey(f.path)))),supportingEvidence=[];
  for(const f of ledger.values())if(!already.has(ledgerKey(f.path))&&!protectOnly.has(ledgerKey(f.path))&&inside(EVIDENCE_ROOT,f.path)){const relative=path.relative(EVIDENCE_ROOT,f.path);supportingEvidence.push(copied(f.path,relative,'supportingEvidence',null));buffers.set(ledgerKey(f.path),await read(f.path,f.sha256));already.add(ledgerKey(f.path));}
  supportingEvidence.sort((a,b)=>a.path.localeCompare(b.path));const protectedStableFiles=[...ledger.values()].filter(f=>!already.has(ledgerKey(f.path))).sort((a,b)=>a.path.localeCompare(b.path));
  const receipt=validateReceipt({schemaVersion:1,kind:'a11_a12_a15_four_tight_edges_dual_baseline_preservation',createdAt:new Date().toISOString(),materialRoot:MATERIAL_ROOT,stageTool:ledger.get(ledgerKey(SELF)),currentSources,candidateBases,supportingEvidence,protectedStableFiles,closures,selectedEvidenceListings,canonicalWrites:0,pdfAuthoring:0,voiceWrites:0,ttsCalls:0,reviewApprovalsCreated:false,publicationAllowed:false,noWholeQ34NamespaceFreeze:true,crossBaselineTransferProved:false,pixelOrVisualReviewPerformed:false,framePtConvention:'xyxy_bounds_not_xywh',selectedPageCount:96,newDeltaPageCount:4,preservedNonDeltaPageCount:92,carriedForwardPageCount:8},{complete:false});
  return {receipt,ledger,buffers,read};
}
async function selectedEvidenceNames(w){return selectSelectedEvidenceNames(await fs.readdir(w,{withFileTypes:true}));}
const directoryRoot=p=>inside(PUBLIC_ROOT,p)?PUBLIC_ROOT:inside(PI_ROOT,p)?PI_ROOT:EVIDENCE_ROOT;
async function recheckContext(c){for(const f of c.ledger.values())await c.read(f.path,f.sha256);for(const d of c.receipt.closures){const t=await tree(directoryRoot(d.path),d.path);need(same(t.files,d.files)&&same(t.dirs,d.directories),'closure or directory identity changed');}for(const d of c.receipt.selectedEvidenceListings)need(same(await selectedEvidenceNames(d.path),d.files),'selected evidence/late hold names changed');}
async function mkdirFixed(d){need(at(d,MATERIAL_ROOT)||inside(MATERIAL_ROOT,d),'write escape');const rr=await physicalRoot(EVIDENCE_ROOT);let current=EVIDENCE_ROOT;for(const part of path.relative(EVIDENCE_ROOT,d).split(path.sep)){safeRelative(part);current=path.join(current,part);try{await fs.mkdir(current);}catch(e){if(e.code!=='EEXIST')throw e;}const s=await fs.lstat(current);need(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(current)===path.join(rr,path.relative(EVIDENCE_ROOT,current)),'output directory alias');}}
export const copyRecords=r=>[...r.currentSources.flatMap(l=>l.files),...r.candidateBases.flatMap(l=>l.files),...r.supportingEvidence];
// Injectable I/O is only a pure-test seam. CLI supplies the fixed strict real
// adapter below; it has no root override, force, resume, or evidence bypass.
export async function exclusiveCopyTransaction({receiptPath,outputRoots,records,recheck,finalize},io){
  for(const p of [receiptPath,...outputRoots])need(!(await io.exists(p)),'never reuse an attempt/partial output');await recheck();
  const copies=structuredClone(records);
  for(const f of copies){const source={identity:f.sourceIdentity,realPath:f.sourceRealPath};for(const which of ['backup','staging']){await io.mkdir(path.dirname(f[which]));await io.copyExclusive(f.path,f[which]);const b=await io.read(f[which]);need(sha(b)===f.sha256&&b.length===f.bytes,'copied bytes differ');const info=await io.info(f[which]);assertIndependent(source,info);f[which+'Identity']=info.identity;f[which+'RealPath']=info.realPath;}assertIndependent({identity:f.backupIdentity,realPath:f.backupRealPath},{identity:f.stagingIdentity,realPath:f.stagingRealPath});}
  await recheck();for(const f of copies)for(const k of ['backup','staging']){const b=await io.read(f[k]),s=await io.info(f[k]);need(sha(b)===f.sha256&&b.length===f.bytes&&same(s,{identity:f[k+'Identity'],realPath:f[k+'RealPath']}),'copy drift before receipt');}const r=finalize(copies);await io.writeExclusive(receiptPath,raw(r));need((await io.read(receiptPath)).equals(raw(r)),'receipt readback differs');return r;
}
export async function stagePreparedBackup(c,io){
  validateReceipt(c.receipt,{complete:false});return exclusiveCopyTransaction({receiptPath:RECEIPT,outputRoots:[path.join(MATERIAL_ROOT,'backups'),path.join(MATERIAL_ROOT,'staging')],records:copyRecords(c.receipt),recheck:()=>io.recheck(c),finalize:copies=>{const r=structuredClone(c.receipt),m=new Map(copies.map(f=>[ledgerKey(f.path),f]));for(const f of copyRecords(r))Object.assign(f,m.get(ledgerKey(f.path)));return validateReceipt(r);}},io);
}
const realIO={exists:async p=>!await absent(p),mkdir:mkdirFixed,copyExclusive:async(a,b)=>{await fs.copyFile(a,b,constants.COPYFILE_EXCL);const h=await fs.open(b,'r+');try{await h.sync();}finally{await h.close();}},read:async p=>readExactFile(EVIDENCE_ROOT,p),info:statFile,recheck:recheckContext,writeExclusive:async(p,b)=>{await mkdirFixed(path.dirname(p));const h=await fs.open(p,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}}};
export async function verifySavedBackup(){
  const b=await readExactFile(EVIDENCE_ROOT,RECEIPT),r=validateReceipt(JSON.parse(b)),roots=await approvedRoots();need(sha(await readExactFile(path.join(REPO,'tools'),SELF))===r.stageTool.sha256,'used stage tool bytes changed');
  for(const f of [...copyRecords(r),...r.protectedStableFiles]){const root=roots.find(p=>inside(p,f.path));need(root,'saved source outside roots');const source=await readExactFile(root,f.path,f.sha256),info=await statFile(f.path);need(source.length===f.bytes&&same(info,{identity:f.sourceIdentity,realPath:f.sourceRealPath}),'saved source identity/size changed');if(f.backup)for(const k of ['backup','staging']){const bb=await readExactFile(EVIDENCE_ROOT,f[k],f.sha256),bi=await statFile(f[k]);need(bb.equals(source)&&same(bi,{identity:f[k+'Identity'],realPath:f[k+'RealPath']}),'saved copy identity/bytes changed');}}
  for(const d of r.closures){const t=await tree(directoryRoot(d.path),d.path);need(same(t.files,d.files)&&same(t.dirs,d.directories),'saved closure changed');}for(const d of r.selectedEvidenceListings)need(same(await selectedEvidenceNames(d.path),d.files),'saved selected evidence names changed');
  return {receipt:{path:RECEIPT,sha256:sha(b)},currentSources:r.currentSources.map(l=>({lessonNo:l.lessonNo,files:l.files.length})),candidateBases:r.candidateBases.map(l=>({lessonNo:l.lessonNo,files:l.files.length})),supportingEvidence:r.supportingEvidence.length,protectedStableFiles:r.protectedStableFiles.length,canonicalWrites:0,pdfAuthoring:0,publicationAllowed:false};
}
async function main(){const mode=parseArgs(process.argv.slice(2));if(mode==='--verify'){console.log(JSON.stringify(await verifySavedBackup()));return;}const c=await buildContext();await recheckContext(c);if(mode!=='--stage'){console.log(JSON.stringify({readOnly:true,mode,lessons:LESSONS,currentSourceFiles:c.receipt.currentSources.map(l=>l.files.length),candidateBaseFiles:c.receipt.candidateBases.map(l=>l.files.length),supportingEvidence:c.receipt.supportingEvidence.length,protectedStableFiles:c.receipt.protectedStableFiles.length,receiptWritten:false,canonicalWrites:0,pdfAuthoring:0}));return;}await stagePreparedBackup(c,realIO);console.log(JSON.stringify(await verifySavedBackup()));}
if(process.argv[1]&&at(process.argv[1],SELF))await main();

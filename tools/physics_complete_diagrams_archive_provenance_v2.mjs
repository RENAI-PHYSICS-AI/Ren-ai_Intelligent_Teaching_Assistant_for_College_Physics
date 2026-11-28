// V2: preserve the original 419744 verifier and fix repeated-read/name identity resets.
// Fixed A01/A02/A04 historical archive inspection, not current PDF readiness.
// Read-only: no CLI, writes, copying, event recovery, subprocess or network.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,loadProductionPlan,validateNarrationBundle} from './full_physics_production_plan.mjs';
import {inspectAudioBundle,makeImportedVoice} from './reuse_physics_layout_audio.mjs';
import {inspectA02AudioBundle,createA02AudioLedger,validateA02AudioOperation,buildA02AudioArtifacts} from './reuse_physics_a02p13_audio.mjs';
import {verifyAsrInheritance,validateInheritanceCertificateShape} from './physics_layout_asr_inheritance.mjs';
import {buildTransitiveA02AsrCertificate,validateTransitiveA02CertificateShape} from './physics_a02p13_asr_inheritance.mjs';

export const PI_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const LAYOUT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const A02_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
export const MATERIAL_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024/amendments/A01_A02_A04_complete_diagrams_20261025');
export const ARCHIVE_RECEIPT=path.join(MATERIAL_ROOT,'BASELINE_BACKUP_RECEIPT.json');
export const ARCHIVE_RECEIPT_SHA='b7073c0f5e3d7e13e5b428cff3aaf8e3d63798fda91b6e55d6924fd7d1832148';
export const PLAN_PINS=Object.freeze({pi:'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',layout:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',a02:'7d57824def6495d0fc8fa4955519821b6b19801dd2b2528c3af6d20e3261f177'});
export const MANIFEST_PINS=Object.freeze({layout:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',a02:'8c31fef5cb89560c6640abd9e9a47f6decb9adb8eeb219bd66dbc377fcccc0e5'});
export const SELECTION_PINS=Object.freeze({layout:'8eaae4395173941e61c4a49102c54e12b7823d7cc965de12c6d082eb0d39bde6',a02:'46d12cd6b1766982ba5c524111764198119840c227fcda3586c1af3ff471561d'});
export const HISTORY=Object.freeze({
  1:{root:LAYOUT_ROOT,planSha256:PLAN_PINS.layout,segments:82,pages:31,materials:31,pdfSha256:'00f20d0e50a0026102075229a27e032d87add020053f5e08153e1438ff96e1ba',rawScriptSha256:'614518f30bfbd854fef7acafc128b4089a9adb64fa5279a87f267b48aa3d6ba9',voiceSha256:'8676ce67ab8d576de2679aa8cf15ebe6d9e109f1f1525732b29a826fb2bcaf0a',audioReceiptSha256:'cc1578d117046e7e126af2aba2451476d4842b20673cd9cbf0cfe8fcada59a55',asrCertificateSha256:'0f6ba604522057ccd2c165879665214a64475349235ccd0d5de9754e4a51e3d8'},
  2:{root:A02_ROOT,planSha256:PLAN_PINS.a02,segments:92,pages:34,materials:34,pdfSha256:'8b4ed404a658eb006874c17c9ebcccd30340d8817f759744f9a70428cd75f236',rawScriptSha256:'53ec8e45cf06b20f8281868db0bf1358d3ecc2f1e6e9d6515ba109e26be52cbd',voiceSha256:'ddcfa938727eb6f762529b4ade469d5145a8fe3444699cc455145fe4b83619e8',audioReceiptSha256:'dfe2d1f9b26a3d6ff8018bd2c50f59ff08b2b6aa85de44fc158f200bc1ef2e1f',asrCertificateSha256:'b8342dc1c4e01459f6a05be81956abfb3b75a7b35f89d4d821f1569a2f889c73'},
  4:{root:LAYOUT_ROOT,planSha256:PLAN_PINS.layout,segments:81,pages:34,materials:26,pdfSha256:'bc6267914dd31bc4c527a56b1df92532df8fb1f3e10b7dc37441e83bb6b6e3b0',rawScriptSha256:'889a311e892e2f460fe72e8f99ae9be3976b1eda6f25c73979e97afc0d2ca99e',voiceSha256:'769f33c388d147c187426028f3243b7223d1665a30f871b83ecf9117cc84a4f1',audioReceiptSha256:'0a60da3c326d27674c196f5cdbd9c579fa3bafbe35c839df110275dac256c3d8',asrCertificateSha256:'2e718e89233da24bc0e04207cc987f87d6e14b774befab4b83a83d753667b9ac'},
});
export const DEPENDENCIES=Object.freeze({
 'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'reuse_physics_a02p13_audio.mjs':'1f882b41242e7d554d52b095f5fca3b916d22d0d3aa6d8095dd5aba7157885d3',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
 'physics_a02p13_asr_inheritance.mjs':'25a8dca812f83981919524ff96475f0266af89c1b3320ab3cb653f874ae97779',
 'full_physics_publication_gate.mjs':'1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c',
 'align_physics_lesson_captions.mjs':'28996552cd7477b97c04ae144a02a9e67e40e7934f3596209370c3b2c45b5590',
});
const SELF=fileURLToPath(import.meta.url),jsonBytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const need=(v,m)=>{if(!v)throw Error('Complete-diagrams historical archive rejected: '+m);};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
const absolute=x=>typeof x==='string'&&x===x.trim()&&path.isAbsolute(x)&&!/[\u0000-\u001f]/u.test(x);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const ref=(p,h,b)=>({path:p,sha256:h,...(b===undefined?{}:{bytes:b})});
const work=(root,n)=>path.join(root,'dawua','lesson'+String(n).padStart(2,'0'));
const lesson=(context,n)=>context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===n);
const canonical=x=>sha(Buffer.from(JSON.stringify(x)));
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const indexes=COURSES.map(c=>path.join(PUBLIC_ROOT,c.relativeDirectory,'教学视频_课次索引.md')).concat(path.join(PUBLIC_ROOT,'大学物理2AB_教学视频总索引.md'));

export function validateHistoricalSelector(n){need(Number.isInteger(n)&&Object.hasOwn(HISTORY,n),'only exact A01/A02/A04, no fallback/root override');return HISTORY[n];}
export function validateHistoricalIdentity(context,l,n){
 const h=validateHistoricalSelector(n);
 need(at(context?.root,h.root)&&context.planSha256===h.planSha256&&context.plan?.productionId===PRODUCTION_ID,'fixed historical root/plan differs');
 need(l?.courseId==='dawua'&&l.course==='大学物理A'&&l.lessonNo===n&&same(l.scopePages,Array.from({length:h.pages},(_,i)=>i+1)),'exact complete historical lesson required');
 need(same(context.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===n),[l])&&at(l.workDirectory,work(h.root,n)),'not exact old plan/work member');
 need(l.sourceHashes?.['lesson.pdf']?.sha256===h.pdfSha256&&at(l.reviewedNarrationFile,path.join(h.root,'reviewed_narration','dawua','lesson'+String(n).padStart(2,'0')+'.json')),'archive PDF/source-review differs');
 return true;
}
export function validateArchiveBackupShape(r){
 need(r?.schemaVersion===1&&r.kind==='a01_a02_a04_complete_diagrams_current_dual_backup'&&at(r.materialRoot,MATERIAL_ROOT),'not fixed b707 backup');
 need(r.canonicalFilesChanged===false&&r.reviewApprovalsCreated===false&&r.workerOrTtsStarted===false&&time(r.createdAt),'backup authority/claims differ');
 need(same(r.lessons?.map(l=>l.lessonNo),[1,2,4])&&r.protectedFiles?.length===355,'fixed three lessons/355 protected records required');
 const seen=new Set();
 for(const l of r.lessons){
  const h=validateHistoricalSelector(l.lessonNo),stem='A'+String(l.lessonNo).padStart(2,'0');
  need(l.courseId==='dawua'&&l.currentPdfSha256===h.pdfSha256&&absolute(l.sourceDirectory)&&l.materials?.length===h.materials,'historical material identity/count differs');
  need(path.dirname(l.sourceDirectory)===path.resolve(PUBLIC_ROOT,'大学物理A和B/大学物理A')&&path.basename(l.sourceDirectory).startsWith(String(l.lessonNo).padStart(2,'0')+'_'),'foreign source directory');
  need(l.publicDeliverables?.length===(l.lessonNo===2?0:5),'only archived A01/A04 have five public copies');
  const names=l.materials.map(f=>f.relative);need(new Set(names).size===names.length&&CORE_NAMES.every(n=>names.includes(n)),'missing/duplicate original material');
  for(const [rows,pub]of [[l.materials,false],[l.publicDeliverables,true]])for(const f of rows){
   need(typeof f.relative==='string'&&!path.isAbsolute(f.relative)&&!/[\u0000-\u001f:%]/u.test(f.relative)&&!f.relative.split(/[\\/]/u).some(x=>!x||x==='.'||x==='..'),'unsafe archived relative path');
   need(!pub||path.basename(f.relative)===f.relative,'public archive basename differs');
   need(at(f.path,path.join(l.sourceDirectory,pub?'教学视频':'',f.relative))&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'invalid original material ref');
   for(const k of ['backup','staging'])need(at(f[k],path.join(MATERIAL_ROOT,k==='backup'?'backups':'staging',stem,pub?'public-deliverables':'materials',f.relative)),'wrong independent archive copy path');
   need(!seen.has(path.resolve(f.path)),'duplicate archive original');seen.add(path.resolve(f.path));
  }
  need(l.materials.find(f=>f.relative==='lesson.pdf').sha256===h.pdfSha256,'archived selected PDF differs');
 }
 need(new Set(r.protectedFiles.map(f=>path.resolve(f.path))).size===355,'duplicate protected path');
 for(const f of r.protectedFiles)need(absolute(f.path)&&hash(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'malformed protected ref');
 return r;
}

// This is explicitly a PAST committed state. Do not test the current canonical
// inode or current PDF here: the reviewed new source commit will supersede it.
export function validateHistoricalSourceCommit({n,mode,oldHashes,newHashes,manifestSha256,receipt,intent,staged,receiptPath,intentPath,stagedPath,intentSha256,stagedSha256,candidate}){
 validateHistoricalSelector(n);need(['layout','a02p13'].includes(mode)&&!(mode==='a02p13'&&n!==2),'unknown historical commit scope');
 need(hash(manifestSha256)&&hash(intentSha256)&&hash(stagedSha256)&&candidate&&hash(candidate.sha256)&&absolute(candidate.path),'missing archive/journal refs');
 need(same(Object.keys(oldHashes||{}).sort(),CORE_NAMES.slice().sort())&&same(Object.keys(newHashes||{}).sort(),CORE_NAMES.slice().sort()),'five historical core mappings required');
 for(const k of CORE_NAMES){need(hash(oldHashes[k].sha256)&&hash(newHashes[k].sha256)&&at(oldHashes[k].path,newHashes[k].path),'source path/hash differs');if(k!=='lesson.pdf')need(same(oldHashes[k],newHashes[k]),'historical non-PDF mutation');}
 need(newHashes['lesson.pdf'].sha256===candidate.sha256&&newHashes['lesson.pdf'].sha256!==oldHashes['lesson.pdf'].sha256,'past candidate must be exact distinct committed PDF');
 const root=mode==='layout'?LAYOUT_ROOT:A02_ROOT,p=work(root,n),key='dawua-'+String(n).padStart(2,'0');
 need(at(receiptPath,path.join(p,'source_commit_receipt.json'))&&at(intentPath,path.join(p,'source_commit_journal/intent.json'))&&at(stagedPath,path.join(p,'source_commit_journal/staged.json')),'foreign historical journal path');
 const ik=mode==='layout'?'physics_layout_source_commit_intent':'a02-p013-amendment-source-intent';
 const sk=mode==='layout'?'physics_layout_source_commit_staged':'a02-p013-amendment-source-staged';
 const rk=mode==='layout'?'physics_layout_source_commit':'a02-p013-amendment-source-commit';
 need(intent?.kind===ik&&staged?.kind===sk&&receipt?.kind===rk,'historical journal kinds differ');
 for(const v of [intent,staged,receipt]){
  need(v.schemaVersion===1&&v.courseId==='dawua'&&v.lessonNo===n&&v.key===key&&v.manifestSha256===manifestSha256,'journal identity differs');
  if(mode==='a02p13'||v===receipt)need(v.onlyChangedCore==='lesson.pdf','historical changed core differs');
  if(mode==='layout')need(v.revisionId==='physics-layout-only-20261024'&&v.newProductionPlanSha256===PLAN_PINS.layout&&v.oldProductionPlanSha256===PLAN_PINS.pi&&same(v.oldSourceHashes,oldHashes)&&same(v.newSourceHashes,newHashes)&&same(v.candidatePdf,candidate),'layout archived plan/source differs');
  else need(v.amendmentId==='physics-layout-a02-p013-20261025'&&v.newPlanSha256===PLAN_PINS.a02&&v.basePlanSha256===PLAN_PINS.layout&&same(v.baselineSourceHashes,oldHashes)&&same(v.futureSourceHashes,newHashes),'A02 archived plan/source differs');
 }
 need(time(intent.createdAt)&&typeof intent.token==='string'&&intent.token.length>0&&time(staged.stagedAt)&&time(receipt.committedAt),'historical timestamps/token absent');
 need(same(staged.intent,ref(intentPath,intentSha256))&&same(receipt.journal,{intent:ref(intentPath,intentSha256),staged:ref(stagedPath,stagedSha256)}),'raw journal SHA chain differs');
 const id=staged.stageIdentity;
 need(id&&same(Object.keys(id).sort(),['dev','ino','nlink','bytes','sha256'].sort())&&typeof id.dev==='string'&&typeof id.ino==='string'&&id.dev.length>0&&id.ino.length>0&&id.nlink==='1'&&Number.isSafeInteger(id.bytes)&&id.bytes>0&&id.sha256===candidate.sha256,'historical atomic stage identity missing');
 need(receipt.committed===true&&receipt.actualCanonicalPdfSha256===candidate.sha256&&same(receipt.stageIdentity,id)&&typeof receipt.recoveredAfterAtomicRename==='boolean','past completed rename receipt differs');
 if(mode==='layout')need(receipt.otherFourCoreUnchanged===true&&receipt.actualCanonicalBytes===id.bytes,'historical layout byte count/scope differs');
 return {historicalArchiveOnly:true,currentCanonicalReadinessClaimed:false,pastCommittedPdfSha256:candidate.sha256,recordedPastRenameIdentity:structuredClone(id)};
}

export function validateHistoricalAsrNamespaces(names,{inherited=false}={}){
 const lower=new Set();
 for(const name of names){
  need(typeof name==='string'&&!name.includes('/')&&!name.includes('\\'),'invalid namespace entry');
  need(!lower.has(name.toLowerCase()),'case-confused duplicate ASR namespace');lower.add(name.toLowerCase());
  need(!/asr.*hold|hold.*asr/iu.test(name),'new/late ASR hold is not resolved by archive inspection: '+name);
  if(inherited)need(!['local_asr','asr_review_full.json'].includes(name.toLowerCase())&&!/\.started(?:\.json)?(?:\..*)?$/iu.test(name),'new recognition/review/started cannot replace inherited evidence: '+name);
  if(inherited)need(!['.layout_audio_import.lock','.a02p13_audio_import.lock'].includes(name.toLowerCase())&&!/\.a02p13-.*\.tmp$/iu.test(name),'incomplete/active historical audio import cannot be inherited');
 }
 return true;
}
export function validateCompletedIndependentNamespace(relativeNames){
 const exact=new Set(relativeNames),lower=new Set();
 for(const name of relativeNames){need(typeof name==='string'&&!lower.has(name.toLowerCase()),'case-confused recognition result');lower.add(name.toLowerCase());need(!/asr.*hold|hold.*asr/iu.test(name),'late ASR hold in evidence tree');if(/\.started\.json$/iu.test(name)){need(name.endsWith('.started.json'),'unknown started case');need(exact.has(name.slice(0,-'.started.json'.length)+'.json'),'pending independent recognition remains unresolved');}}
 return true;
}
export function validateHistoricalImportedAudioNamespace(names,spec){
 need(Array.isArray(names)&&Array.isArray(spec?.segments)&&same(names.slice().sort(),spec.segments.map(s=>s.id+'.wav').sort()),'historical imported audio directory has extra/event/foreign/missing WAV files');return true;
}

// A single exact-path policy is applied wherever an old reference recurs (the
// protected ledger, a receipt input, or a preserved snapshot). No basename or
// broad public-directory exemption exists. Null bytes for an old index mean
// expressly excluded non-ASR metadata, never a fabricated old file read.
export function classifyHistoricalReference(file,expected,policy){
 need(absolute(file)&&!file.split(/[\\/]/u).some(s=>s==='.'||s==='..')&&!/[\\/]$/u.test(file),'non-absolute/traversing historical reference');
 const hits=policy.archived.filter(r=>r.aliases.some(p=>at(file,p)));
 const indexHits=policy.indexes.filter(r=>r.aliases.some(p=>at(file,p)));
 need(hits.length+indexHits.length<=1,'ambiguous historical identity');
 if(hits.length){const r=hits[0];need(hash(expected)&&expected===r.sha256,'archived historical SHA must match exact pinned old identity');return {mode:'dual-archive-bytes',record:r,currentRequestedFileRead:false};}
 if(indexHits.length){const r=indexHits[0];need(hash(expected)&&expected===r.sha256,'historical index reference SHA differs');return {mode:'excluded-current-index',record:r,currentRequestedFileRead:false};}
 const retained=policy.retained.filter(r=>r.aliases.some(p=>at(file,p)));
 need(retained.length<=1,'ambiguous retained material identity');
 if(retained.length){need(hash(expected)&&expected===retained[0].sha256,'retained canonical SHA differs');return {mode:'actual-bytes',currentRequestedFileRead:true};}
 if(policy.publicRoots.some(p=>inside(p,file)||at(p,file)))need(false,'unknown public reference, even a same-name/hash file, is not an archived exception');
 return {mode:'actual-bytes',currentRequestedFileRead:true};
}

// Pure reconstruction of the exact ORIGINAL layout import; not a new import.
export function reconstructHistoricalLayoutAudio({oldContext,newContext,oldLesson,newLesson,bundle,operation,manifestSha256}){
 const n=newLesson.lessonNo;need([1,2,4].includes(n)&&at(newContext.root,LAYOUT_ROOT)&&at(oldContext.root,PI_ROOT),'wrong archived layout import pair');
 const expectedOperation={schemaVersion:1,createdAt:operation?.createdAt,courseId:'dawua',lessonNo:n,newPlanSha256:PLAN_PINS.layout,oldPlanSha256:PLAN_PINS.pi,oldVoiceSha256:sha(bundle.voiceBytes),scriptSha256:sha(bundle.oldSpec)};
 need(time(operation?.createdAt)&&same(operation,expectedOperation),'original audio operation drift');
 const receiptPath=path.join(newLesson.workDirectory,'audio_reuse_receipt.json');
 const voice=makeImportedVoice(bundle,{oldContext,newContext,oldLesson,newLesson,importedAt:operation.createdAt,receiptPath}),voiceBytes=jsonBytes(voice);
 const artifacts=[['audio_reuse_source_voice_state.json',bundle.voiceBytes],['audio_reuse_source_timeline.json',bundle.timelineBytes],['audio_reuse_source_captions.json',bundle.captionBytes],...bundle.rows.map(r=>[path.join('audio',r.id+'.wav'),r.buffer]),['narration.wav',bundle.combinedBytes],['timeline.json',bundle.newTimelineBytes],['captions.json',bundle.newCaptionBytes],['字幕.srt',bundle.srtBytes]];
 const outputs=artifacts.map(([name,b])=>ref(path.join(newLesson.workDirectory,name),sha(b),b.length));
 const receipt={schemaVersion:1,kind:'layout_audio_byte_exact_local_import',productionId:PRODUCTION_ID,createdAt:operation.createdAt,courseId:'dawua',lessonNo:n,oldRoot:PI_ROOT,newRoot:LAYOUT_ROOT,oldPlanSha256:PLAN_PINS.pi,newPlanSha256:PLAN_PINS.layout,manifestSha256,scriptSha256:sha(bundle.oldSpec),oldVoiceStateSha256:sha(bundle.voiceBytes),newVoiceStateSha256:sha(voiceBytes),segmentIds:bundle.rows.map(r=>r.id),sourceInputs:bundle.inputs,outputs:[...outputs,ref(path.join(newLesson.workDirectory,'voice_state.json'),sha(voiceBytes),voiceBytes.length)],pathOnlyMigrations:['timeline.combinedAudio','timeline.segments[].audioPath','captions.sourceTimelinePath','captions.sourceTimelineSha256','captions.segments[].audioPath'],combinedAudioAndSrtByteIdentical:true,remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false};
 return {voice,voiceBytes,artifacts:[...artifacts,['voice_state.json',voiceBytes]],receipt,receiptBytes:jsonBytes(receipt)};
}

// Only the production function below supplies fixed roots. IO injection is for
// pure MemoryFS fixtures, and never grants commit/import/publication readiness.
export async function createHistoricalArchiveLedger(roots,{io=fs,exactExternal=[]}={}){
 const bases=[];for(const root of roots){need(absolute(root),'invalid fixed root');const s=await io.lstat(root),real=await io.realpath(root);need(s.isDirectory()&&!s.isSymbolicLink(),'physical archive root required');bases.push({root,real});}
 const rows=new Map(),dirs=new Map(),substitutions=new Map();let referencePolicy=null;
 function configureReferencePolicy(policy){need(!referencePolicy&&policy&&Array.isArray(policy.archived)&&Array.isArray(policy.indexes)&&Array.isArray(policy.retained)&&Array.isArray(policy.publicRoots),'historical identity policy can only be fixed once');referencePolicy=structuredClone(policy);}
 async function readActual(file,purpose,expected){
  need(absolute(file),'non-absolute archive path');const base=bases.find(b=>inside(b.root,file)||inside(b.real,file)),external=exactExternal.some(p=>at(file,p));need(base||external,'archive input escaped fixed roots');
  const s=await io.lstat(file),real=await io.realpath(file);need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1,'independent regular archive input required');
  if(base){const logical=inside(base.root,file)?base.root:base.real;need(at(real,path.join(base.real,path.relative(logical,file))),'archive physical alias drift');let p=base.real;for(const n of path.relative(base.real,real).split(path.sep).slice(0,-1)){p=path.join(p,n);const d=await io.lstat(p);need(d.isDirectory()&&!d.isSymbolicLink(),'archive parent junction');}}
  else need(at(real,path.join(await io.realpath(path.dirname(file)),path.basename(file))),'external reference leaf alias drift');
  const b=await io.readFile(file),h=sha(b);if(expected!==undefined)need(hash(expected)&&h===expected,'archive SHA drift: '+file);
  const key=path.resolve(file),prior=rows.get(key);need(!prior||(prior.sha256===h&&prior.realPath===real&&prior.bytes===b.length&&prior.dev===String(s.dev)&&prior.ino===String(s.ino)),'archive input changed during inspection');
  rows.set(key,{path:prior?.path||file,realPath:real,sha256:h,bytes:b.length,purpose:prior?.purpose||purpose,dev:String(s.dev),ino:String(s.ino)});return b;
 }
 async function read(file,purpose,expected){
  const decision=referencePolicy?classifyHistoricalReference(file,expected,referencePolicy):{mode:'actual-bytes'};
  if(decision.mode==='actual-bytes')return readActual(file,purpose,expected);
  const r=decision.record,record={requestedPath:file,expectedSha256:expected,mode:decision.mode,currentRequestedFileRead:false};
  if(decision.mode==='excluded-current-index'){substitutions.set(path.resolve(file),record);return null;}
  const a=await readActual(r.backup,'historical-reference-independent-backup',expected),b=await readActual(r.staging,'historical-reference-independent-staging',expected);
  const x=await io.lstat(r.backup),y=await io.lstat(r.staging);need(a.equals(b)&&a.length===r.bytes&&(String(x.dev)!==String(y.dev)||String(x.ino)!==String(y.ino)),'historical aliases require exact independent dual copies');
  substitutions.set(path.resolve(file),{...record,backup:ref(r.backup,expected,r.bytes),staging:ref(r.staging,expected,r.bytes)});return a;
 }
 async function names(dir){const base=bases.find(b=>at(b.root,dir)||inside(b.root,dir)||at(b.real,dir)||inside(b.real,dir));need(base,'folder escaped fixed archive');const s=await io.lstat(dir),real=await io.realpath(dir),logical=at(base.root,dir)||inside(base.root,dir)?base.root:base.real;need(s.isDirectory()&&!s.isSymbolicLink()&&at(real,path.join(base.real,path.relative(logical,dir))),'folder alias');const ns=(await io.readdir(dir)).sort(),key=path.resolve(dir),prior=dirs.get(key);need(!prior||(prior.realPath===real&&prior.dev===String(s.dev)&&prior.ino===String(s.ino)&&same(prior.names,ns)),'archive namespace changed during inspection');dirs.set(key,{path:prior?.path||dir,realPath:real,dev:String(s.dev),ino:String(s.ino),names:ns});return ns;}
 async function tree(dir){const out=[];async function walk(d){for(const name of await names(d)){need(typeof name==='string'&&!['.','..'].includes(name)&&!/[\\/\u0000-\u001f]/u.test(name),'unsafe actual directory entry');const p=path.join(d,name),s=await io.lstat(p);need(!s.isSymbolicLink(),'tree alias');if(s.isDirectory())await walk(p);else{need(s.isFile(),'unknown tree object');out.push(path.relative(dir,p));need(out.length<10000,'unbounded archive tree');}}}await walk(dir);return out.sort();}
 async function finish(){for(const r of rows.values()){const s=await io.lstat(r.path);need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&at(await io.realpath(r.path),r.realPath)&&String(s.dev)===r.dev&&String(s.ino)===r.ino&&sha(await io.readFile(r.path))===r.sha256,'archive changed after inspection');}for(const d of dirs.values()){const s=await io.lstat(d.path);need(s.isDirectory()&&!s.isSymbolicLink()&&String(s.dev)===d.dev&&String(s.ino)===d.ino&&at(await io.realpath(d.path),d.realPath)&&same((await io.readdir(d.path)).sort(),d.names),'archive namespace changed after inspection');}return {files:[...rows.values()].sort((a,b)=>a.path.localeCompare(b.path)),directories:[...dirs.values()].sort((a,b)=>a.path.localeCompare(b.path)),historicalReferenceSubstitutions:[...substitutions.values()].sort((a,b)=>a.requestedPath.localeCompare(b.requestedPath))};}
 return {read,names,tree,finish,configureReferencePolicy};
}

async function dependencyPins(){for(const [name,h]of Object.entries(DEPENDENCIES))need(sha(await fs.readFile(path.join(path.dirname(SELF),name)))===h,'frozen dependency changed: '+name);}
async function archiveContexts(){
 const [pi,layout,a02]=await Promise.all([loadProductionPlan(PI_ROOT),loadProductionPlan(LAYOUT_ROOT),loadProductionPlan(A02_ROOT)]);
 for(const [k,c]of Object.entries({pi,layout,a02}))need(c.planSha256===PLAN_PINS[k],'actual historical plan drift');
 need(same(pi.profile,layout.profile)&&same(pi.profile,a02.profile)&&same(pi.plan.voiceProfile,layout.plan.voiceProfile)&&same(pi.plan.voiceProfile,a02.plan.voiceProfile),'approved profile/reference changed');
 return {pi,layout,a02};
}
async function historicalReferencePolicy(backup){
 const realPublic=await fs.realpath(PUBLIC_ROOT),aliases=p=>[p,path.join(realPublic,path.relative(PUBLIC_ROOT,p))].filter((v,i,a)=>a.indexOf(v)===i);
 const archived=[],retained=[];for(const l of backup.lessons){for(const f of l.materials)(f.relative==='lesson.pdf'?archived:retained).push({...f,aliases:aliases(f.path)});for(const f of l.publicDeliverables)archived.push({...f,aliases:aliases(f.path)});}
 const indexRecords=backup.protectedFiles.filter(f=>indexes.some(p=>at(p,f.path))).map(f=>({...f,aliases:aliases(f.path)}));need(archived.length===13&&indexRecords.length===4,'exact historical exception scope differs');
 return {archived,indexes:indexRecords,retained,publicRoots:[PUBLIC_ROOT,realPublic]};
}
async function verifyArchivedMaterials(ledger,r,contexts){
 const {read}=ledger,exclusions=[];
 for(const l of r.lessons){const c=l.lessonNo===2?contexts.a02:contexts.layout,lplan=lesson(c,l.lessonNo);validateHistoricalIdentity(c,lplan,l.lessonNo);need(at(l.sourceDirectory,lplan.sourceDirectory),'archive vs old source directory differs');
  for(const [files,pub]of [[l.materials,false],[l.publicDeliverables,true]])for(const f of files){
   const a=await read(f.backup,'independent-b707-backup',f.sha256),b=await read(f.staging,'independent-b707-staging',f.sha256);need(a.length===f.bytes&&a.equals(b),'dual archive bytes differ');
   const [x,y]=await Promise.all([fs.lstat(f.backup),fs.lstat(f.staging)]);need(String(x.dev)!==String(y.dev)||String(x.ino)!==String(y.ino),'archive copies share inode');
   if(!pub&&f.relative!=='lesson.pdf')need((await read(f.path,'unchanged-canonical-non-PDF-material',f.sha256)).equals(a),'non-PDF canonical differs');
   else exclusions.push({path:f.path,reason:pub?'current public deliverable is intentionally not historical authority':'current canonical PDF is intentionally not read; exact past PDF is in both independent copies'});
  }
  const expected=l.materials.map(f=>path.normalize(f.relative)).sort(),stem='A'+String(l.lessonNo).padStart(2,'0');
  need(same(CORE_NAMES.concat((await ledger.tree(path.join(l.sourceDirectory,'assets'))).map(s=>path.join('assets',s))).sort(),expected),'canonical assets/five-core closure changed');
  for(const copy of ['backups','staging'])need(same(await ledger.tree(path.join(MATERIAL_ROOT,copy,stem,'materials')),expected),'independent archive material closure changed');
 }
 // The four old public index bytes may legitimately be replaced by the new
 // index transaction. They are NOT sound/ASR provenance and cannot be required
 // to remain current, nor used as authority for a current quality claim.
 for(const f of r.protectedFiles){if(indexes.some(p=>at(p,f.path))){exclusions.push({path:f.path,reason:'mutable current public index excluded from historical sound/ASR proof'});continue;}const b=await read(f.path,'b707-immutable-protected-evidence',f.sha256);need(b.length===f.bytes,'protected size differs');}
 return exclusions;
}
async function sourceCommit(ledger,contexts,layoutManifest,a02Manifest,n,mode){
 const root=mode==='layout'?LAYOUT_ROOT:A02_ROOT,c=mode==='layout'?contexts.layout:contexts.a02,l=lesson(c,n),old=mode==='layout'?lesson(contexts.pi,n):lesson(contexts.layout,2);
 const row=mode==='layout'?layoutManifest.lessons.find(x=>x.courseId==='dawua'&&x.lessonNo===n):a02Manifest;
 need(row,'missing fixed historical manifest row');const candidate=mode==='layout'?row.candidatePdf:row.candidate.pdf;
 const p=work(root,n),receiptPath=path.join(p,'source_commit_receipt.json'),intentPath=path.join(p,'source_commit_journal/intent.json'),stagedPath=path.join(p,'source_commit_journal/staged.json');
 const rb=await ledger.read(receiptPath,'original-past-source-commit'),ib=await ledger.read(intentPath,'original-past-source-intent'),sb=await ledger.read(stagedPath,'original-past-source-staged');
 const candidateBytes=await ledger.read(candidate.path,'original-past-source-candidate',candidate.sha256);need(candidateBytes.length===JSON.parse(sb).stageIdentity?.bytes,'past candidate length differs from owned staging identity');
 const proof=validateHistoricalSourceCommit({n,mode,oldHashes:old.sourceHashes,newHashes:l.sourceHashes,manifestSha256:MANIFEST_PINS[mode==='layout'?'layout':'a02'],receipt:JSON.parse(rb),intent:JSON.parse(ib),staged:JSON.parse(sb),receiptPath,intentPath,stagedPath,intentSha256:sha(ib),stagedSha256:sha(sb),candidate});
 return {...proof,receipt:ref(receiptPath,sha(rb)),intent:ref(intentPath,sha(ib)),staged:ref(stagedPath,sha(sb)),candidate};
}
async function inspectLayoutAudio(ledger,contexts,n){
 const pair={oldContext:contexts.pi,newContext:contexts.layout,oldLesson:lesson(contexts.pi,n),newLesson:lesson(contexts.layout,n)};
 const bundle=await inspectAudioBundle(pair),p=work(LAYOUT_ROOT,n),op=JSON.parse(await ledger.read(path.join(p,'audio_reuse_operation.json'),'original-layout-audio-operation'));
 const built=reconstructHistoricalLayoutAudio({...pair,bundle,operation:op,manifestSha256:MANIFEST_PINS.layout});
 need((await ledger.read(path.join(p,'audio_reuse_receipt.json'),'original-layout-audio-receipt')).equals(built.receiptBytes),'original layout receipt does not reconstruct exactly');
 for(const [name,b]of built.artifacts)need((await ledger.read(path.join(p,name),'actual-layout-audio-artifact',sha(b))).equals(b),'original layout audio artifact differs');
 for(const e of [...bundle.inputs,...built.receipt.outputs])await ledger.read(e.path,'original-layout-receipt-evidence',e.sha256);
 return {pair,bundle,built,receipt:built.receipt,receiptPath:path.join(p,'audio_reuse_receipt.json'),receiptSha256:sha(built.receiptBytes)};
}
async function inspectA02History(ledger,contexts,layoutManifest,a02Manifest,commit){
 // Construct the exact ARCHIVED context, without calling the old live loader,
 // verifyImportedA02Audio, createA02AsrInheritance, or any current-PDF gate.
 const revision={baseRevision:{oldContext:contexts.pi,newContext:contexts.layout},newContext:contexts.a02,baseLesson:lesson(contexts.layout,2),lesson:lesson(contexts.a02,2),manifest:a02Manifest,manifestSha256:MANIFEST_PINS.a02,selectionSha256:SELECTION_PINS.a02};
 const receiptRaw=await ledger.read(commit.receipt.path,'historical-A02-source-commit',commit.receipt.sha256);
 const baseline={ready:true,currentStatus:'amended',receiptSha256:commit.receipt.sha256,receipt:JSON.parse(receiptRaw)};
 const bundle=await inspectA02AudioBundle(revision,baseline),p=work(A02_ROOT,2),opBytes=await ledger.read(path.join(p,'audio_amendment_import_operation.json'),'original-A02-audio-operation'),operation=JSON.parse(opBytes);
 validateA02AudioOperation(operation,revision,baseline,bundle,DEPENDENCIES['reuse_physics_a02p13_audio.mjs']);
 const built=buildA02AudioArtifacts(revision,baseline,bundle,operation);need(opBytes.equals(built.operationBytes),'original A02 operation raw bytes differ');
 const receiptPath=path.join(p,'audio_amendment_reuse_receipt.json'),receiptBytes=await ledger.read(receiptPath,'original-A02-audio-receipt',HISTORY[2].audioReceiptSha256);need(receiptBytes.equals(built.receiptBytes),'A02 receipt does not reconstruct exactly');
 const outputLedger=await createA02AudioLedger(revision);await outputLedger.read(path.join(p,'audio_amendment_import_operation.json'),'completed-import-operation');await outputLedger.read(receiptPath,'completed-local-import-receipt',sha(built.receiptBytes));
 for(const [name,b]of built.artifacts){const file=path.join(p,name);need((await ledger.read(file,'actual-A02-audio-artifact',sha(b))).equals(b),'A02 audio artifact differs');await outputLedger.read(file,'actual-imported-output',sha(b));}
 for(const e of bundle.inputs)await ledger.read(e.path,'original-A02-receipt-input',e.sha256);
 return {revision,baseline,bundle,operation,built,receipt:built.receipt,receiptPath,receiptSha256:sha(receiptBytes),outputEvidence:await outputLedger.finish()};
}
async function namespaceSnapshot(ledger,contexts,n){
 const result=[];for(const c of [contexts.pi,contexts.layout,...(n===2?[contexts.a02]:[])]){const p=work(c.root,n),names=await ledger.names(p);validateHistoricalAsrNamespaces(names,{inherited:c!==contexts.pi});result.push({work:p,names});}
 const piDir=path.join(PI_ROOT,'asr_independent','dawua','lesson'+String(n).padStart(2,'0'));
 async function walk(dir,prefix=''){let names;try{names=await ledger.names(dir);}catch(e){if(e.code==='ENOENT')return [];throw e;}let out=[];for(const name of names){const p=path.join(dir,name),s=await fs.lstat(p);need(!s.isSymbolicLink(),'independent ASR alias');if(s.isDirectory())out.push(...await walk(p,prefix+name+'/'));else{need(s.isFile(),'unknown ASR evidence');out.push(prefix+name);}}return out;}
 validateCompletedIndependentNamespace(await walk(piDir));
 // Top-level checks alone are insufficient: an uncertainty file inside an
 // existing base-result tree or inherited-issues directory is still a hold.
 for(const root of [PI_ROOT,LAYOUT_ROOT,...(n===2?[A02_ROOT]:[])])for(const relative of ['local_asr','inherited_issues']){
  const p=path.join(work(root,n),relative),entries=await walk(p);for(const name of entries)need(!/asr.*hold|hold.*asr/iu.test(name),'late ASR hold in '+relative+' evidence tree');
 }
 for(const root of [LAYOUT_ROOT,...(n===2?[A02_ROOT]:[])]){const d=path.join(root,'asr_independent','dawua','lesson'+String(n).padStart(2,'0'));try{await fs.lstat(d);need(false,'inherited namespace has new/pending independent ASR evidence');}catch(e){if(e.code!=='ENOENT')throw e;}}
 return result;
}

export function validateArchiveInspectionShape(v){
 need(v?.schemaVersion===1&&v.kind==='complete-diagrams-historical-sound-asr-archive-inspection','wrong archive inspection kind');const h=validateHistoricalSelector(v.lessonNo);
 need(v.courseId==='dawua'&&v.course==='大学物理A'&&v.segmentCount===h.segments&&at(v.sourceRoot,h.root)&&v.sourcePlanSha256===h.planSha256,'archive result source differs');
 for(const k of ['historicalArchiveOnly','originalEvidencePathsPreserved','noWrites','noNetworkCalls','noNewInference','noNewListening','noNewCandidateReadingClaimed'])need(v[k]===true,'missing honest archive scope');
 for(const k of ['currentCanonicalReadinessClaimed','pronunciationVerified','captionSemanticAlignmentVerified','visualHoldResolutionGranted','publicationAuthorized','pendingUncertaintyAutomaticallyResolved'])need(v[k]===false,'archive overclaims '+k);
 need(!Object.hasOwn(v,'passed')&&!Object.hasOwn(v,'reviewer')&&!Object.hasOwn(v,'reviewedAt'),'archive is not a new human pass/certificate');return v;
}
// Pure adapter for the separately reviewed NEW loader row. This is NOT that
// loader and cannot authorize a future source commit/import on its own.
export function validateCompleteDiagramsHistoricalSelection(row,inspection){
 validateArchiveInspectionShape(inspection);const n=inspection.lessonNo,h=HISTORY[n],p=work(h.root,n);
 need(row?.courseId==='dawua'&&row.course==='大学物理A'&&row.lessonNo===n&&row.key==='dawua-'+String(n).padStart(2,'0')&&same(row.scopePages,inspection.scopePages),'new row differs from exact historical lesson');
 need(at(row.baseSelected?.root,h.root)&&row.baseSelected.planSha256===h.planSha256&&at(row.baseSelected.workDirectory,p),'new row chose an unapproved historical fallback');
 need(at(row.sourceDirectory,inspection.historicalSourceDirectory)&&same(row.baselineSourceHashes,inspection.historicalSourceHashes),'new row historical source baseline differs');
 const actual=(given,wanted)=>{need(given&&wanted&&at(given.path,wanted.path)&&given.sha256===wanted.sha256,'new row historical reference differs');const entries=inspection.inputs?.files?.filter(f=>at(f.path,given.path));need(entries?.length===1&&entries[0].sha256===given.sha256&&Number.isSafeInteger(given.bytes)&&entries[0].bytes===given.bytes,'new row byte count/path absent from actual historical read ledger');};
 for(const [k,v]of Object.entries({spec:inspection.audio.rawScript,narrationReview:inspection.rawReviews.narrationReview,sourceReview:inspection.rawReviews.sourceReview}))actual(row.rawText?.original?.[k],v);
 for(const [k,v]of Object.entries({voice:inspection.audio.voiceState,audioReceipt:inspection.audio.receipt,asrCertificate:inspection.asr.certificate,sourceCommitReceipt:inspection.sourceArchive.at(-1).receipt,textInheritance:inspection.textInheritance}))actual(row.upstreamEvidence?.[k],v);
 return true;
}

// Sole disk entry, takes no caller contexts/paths/IO. It returns an inspection
// only. The future NEW loader/importer must separately require actual source
// commit readiness before copying even one byte or creating a certificate.
export async function inspectCompleteDiagramsHistoricalProvenance(n){
 const h=validateHistoricalSelector(n);await dependencyPins();const selfSha=sha(await fs.readFile(SELF)),contexts=await archiveContexts();
 const ledger=await createHistoricalArchiveLedger([PI_ROOT,LAYOUT_ROOT,A02_ROOT,MATERIAL_ROOT,path.resolve('tmp/physics_courseware_layout_revision_20261024'),path.resolve('tools'),PUBLIC_ROOT,path.dirname(PROFILE_PATH)],{exactExternal:[PROFILE_PATH,contexts.pi.profile.referenceFile]});
 const backupBytes=await ledger.read(ARCHIVE_RECEIPT,'fixed-b707-dual-backup',ARCHIVE_RECEIPT_SHA),backup=validateArchiveBackupShape(JSON.parse(backupBytes));
 ledger.configureReferencePolicy(await historicalReferencePolicy(backup));
 const excludedCurrentPaths=await verifyArchivedMaterials(ledger,backup,contexts);
 for(const [k,c]of Object.entries(contexts)){await ledger.read(c.planFile,'actual-frozen-historical-plan',PLAN_PINS[k]);await ledger.read(c.plan.inventory.path,'actual-frozen-inventory',c.plan.inventory.sha256);}
 await ledger.read(PROFILE_PATH,'approved-user-profile',contexts.pi.plan.voiceProfile.sha256);await ledger.read(contexts.pi.profile.referenceFile,'approved-user-reference',REFERENCE_SHA);
 const layoutManifest=JSON.parse(await ledger.read(path.join(LAYOUT_ROOT,'layout_revision_manifest.json'),'original-layout-manifest',MANIFEST_PINS.layout));
 const a02Manifest=JSON.parse(await ledger.read(path.join(A02_ROOT,'amendment_manifest.json'),'original-A02-manifest',MANIFEST_PINS.a02));
 for(const [root,k]of [[LAYOUT_ROOT,'layout'],[A02_ROOT,'a02']])await ledger.read(path.join(root,'release_selection.json'),'original-fixed-release-selection',SELECTION_PINS[k]);
 const namespaces=await namespaceSnapshot(ledger,contexts,n),sourceArchive=[await sourceCommit(ledger,contexts,layoutManifest,a02Manifest,n,'layout')];
 if(n===2)sourceArchive.push(await sourceCommit(ledger,contexts,layoutManifest,a02Manifest,2,'a02p13'));
 const layoutAudio=await inspectLayoutAudio(ledger,contexts,n),audio=n===2?await inspectA02History(ledger,contexts,layoutManifest,a02Manifest,sourceArchive[1]):layoutAudio;
 const sourceContext=n===2?contexts.a02:contexts.layout,sourceLesson=lesson(sourceContext,n);validateHistoricalIdentity(sourceContext,sourceLesson,n);
 const p=sourceLesson.workDirectory,rawSpec=await ledger.read(path.join(p,'script.json'),'fixed-historical-script',h.rawScriptSha256),spec=JSON.parse(rawSpec);
 need(spec.segments.length===h.segments,'fixed segment count differs');await ledger.read(path.join(p,'voice_state.json'),'fixed-historical-voice',h.voiceSha256);
 validateHistoricalImportedAudioNamespace(await ledger.names(path.join(p,'audio')),spec);
 const review=await ledger.read(path.join(p,'narration_review.json'),'raw-historical-narration-review'),source=await ledger.read(sourceLesson.reviewedNarrationFile,'raw-historical-source-review');validateNarrationBundle(sourceContext,sourceLesson,rawSpec,review,source);
 need(sha(audio.bundle.newSpec)===h.rawScriptSha256&&sha(audio.built.receiptBytes)===h.audioReceiptSha256,'selected historical audio fallback/drift');
 const baseCertPath=path.join(work(LAYOUT_ROOT,n),'inherited_asr_certificate.json'),baseCertBytes=await ledger.read(baseCertPath,'original-pi-to-layout-ASR-certificate'),baseCert=JSON.parse(baseCertBytes);validateInheritanceCertificateShape(baseCert);
 need(baseCert.holdInheritance?.kind==='no-original-asr-hold'&&baseCert.holdInheritance.pendingAutomaticallyResolved===false,'unresolved/unknown original ASR uncertainty');
 await verifyAsrInheritance(baseCert,layoutAudio.pair);
 let certPath=baseCertPath,certBytes=baseCertBytes,cert=baseCert;
 if(n===2){
  certPath=path.join(p,'inherited_asr_amendment_certificate.json');certBytes=await ledger.read(certPath,'original-transitive-A02-ASR-certificate',h.asrCertificateSha256);cert=JSON.parse(certBytes);validateTransitiveA02CertificateShape(cert);
  const evidence=await createA02AudioLedger(audio.revision);await evidence.read(baseCertPath,'actual-original-pi-to-layout-certificate',sha(baseCertBytes));
  for(const f of audio.outputEvidence)await evidence.read(f.path,'actual-amendment-local-import-evidence',f.sha256);
  const expected=buildTransitiveA02AsrCertificate({original:baseCert,originalSha256:sha(baseCertBytes),audio,snapshot:await evidence.finish(),toolSha256:DEPENDENCIES['physics_a02p13_asr_inheritance.mjs']});need(same(cert,expected),'A02 historical transitive certificate does not reconstruct from actual chain');
 }else need(sha(certBytes)===h.asrCertificateSha256,'fixed original layout certificate differs');
 // The frozen verifier reopens ALL original base/small/window/explicit review
 // evidence. The new ledger also binds the immutable certificate snapshots.
 for(const snapshot of [baseCert.evidenceSnapshot,...(n===2?[cert.actualAmendmentEvidenceSnapshot]:[])]){
  const files=Array.isArray(snapshot)?snapshot:snapshot?.files;need(Array.isArray(files)&&files.length>0,'missing original evidence snapshot');
  for(const f of files){const ps=f.paths||[f.path];need(ps.length>0,'empty snapshot aliases');for(const file of ps)await ledger.read(file,'unchanged-original-ASR-evidence-snapshot',f.sha256);}
 }
 await namespaceSnapshot(ledger,contexts,n);for(const a of namespaces)need(same((await fs.readdir(a.work)).sort(),a.names),'ASR work namespace changed');
 await verifyAsrInheritance(baseCert,layoutAudio.pair);await dependencyPins();need(sha(await fs.readFile(SELF))===selfSha,'archive verifier changed during inspection');
 const inputs=await ledger.finish();
 return validateArchiveInspectionShape({schemaVersion:1,kind:'complete-diagrams-historical-sound-asr-archive-inspection',courseId:'dawua',course:'大学物理A',lessonNo:n,segmentCount:h.segments,scopePages:sourceLesson.scopePages,sourceRoot:h.root,sourceWorkDirectory:p,sourcePlanSha256:h.planSha256,
  archiveReceipt:ref(ARCHIVE_RECEIPT,ARCHIVE_RECEIPT_SHA),tool:ref(SELF,selfSha),sourceArchive,excludedCurrentPaths,historicalSourceDirectory:sourceLesson.sourceDirectory,historicalSourceHashes:structuredClone(sourceLesson.sourceHashes),
  rawReviews:{narrationReview:ref(path.join(p,'narration_review.json'),sha(review)),sourceReview:ref(sourceLesson.reviewedNarrationFile,sha(source))},textInheritance:ref(path.join(p,'inherited_text_review.json'),backup.protectedFiles.find(f=>at(f.path,path.join(p,'inherited_text_review.json'))).sha256),
  audio:{receipt:ref(audio.receiptPath,audio.receiptSha256),rawScript:ref(path.join(p,'script.json'),h.rawScriptSha256),voiceState:ref(path.join(p,'voice_state.json'),h.voiceSha256),wavMappings:spec.segments.map(s=>{const row=audio.bundle.rows.find(r=>r.id===s.id);return {id:s.id,page:s.page,title:s.title,spokenTextSha256:sha(Buffer.from(s.spokenText)),captionTextSha256:sha(Buffer.from(s.captionText)),sourceNarrationSha256:s.sourceNarrationSha256,path:path.join(p,'audio',s.id+'.wav'),sha256:sha(row.buffer),pcmSha256:sha(row.wav.data),sampleFrames:row.wav.samples,durationSeconds:row.wav.duration};}),combinedAudio:ref(path.join(p,'narration.wav'),sha(audio.bundle.combinedBytes)),srt:ref(path.join(p,'字幕.srt'),sha(audio.bundle.srtBytes))},
  asr:{certificate:ref(certPath,sha(certBytes)),inheritanceChain:n===2?[PI_ROOT,LAYOUT_ROOT,A02_ROOT]:[PI_ROOT,LAYOUT_ROOT],actualOriginalIndependentReview:baseCert.originalIndependentReview,originalEvidencePathsPreserved:true},inputs,
  historicalArchiveOnly:true,currentCanonicalReadinessClaimed:false,originalEvidencePathsPreserved:true,noWrites:true,noNetworkCalls:true,noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false,pendingUncertaintyAutomaticallyResolved:false,
  limitations:'Past exact source commits are proved by pinned b707 independent PDF copies, immutable plans/manifests and original intent/staged/receipt chains; current canonical PDF readiness/inode is deliberately not claimed. Existing sound, raw scripts/reviews, combined PCM/SRT and the exact original pi→layout→A02p13 (A02 only) ASR chain are reverified at unchanged paths. This result creates no destination files/certificate, never runs or catches an old live factory, and grants no new text reading, listening, pronunciation, visual, source-commit or publication approval. A future new-root importer must independently require its own actual committed PDF guard.',
 });
}


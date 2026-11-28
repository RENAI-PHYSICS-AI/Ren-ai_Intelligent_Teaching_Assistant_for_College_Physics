#!/usr/bin/env node
// Publication is explicit. `plan` only writes a private proposed-file receipt.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const work=path.join(root,'tmp/physics_scene_20261012');
const mode=process.argv[2];if(!['plan','publish'].includes(mode)||process.argv.length!==3)throw new Error('Use plan or publish; publication is never implicit');
const expectedTarget=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
const expectedStage=path.join(root,'output/大学物理课件_情景图修订_20261012');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),slash=p=>p.replaceAll('\\','/');
const hash=async f=>sha(await fs.readFile(f)),json=async f=>JSON.parse((await fs.readFile(f,'utf8')).replace(/^\uFEFF/u,''));
const save=async(f,v)=>fs.writeFile(f,JSON.stringify(v,null,2)+'\n');
const key=a=>`${a.course}:${a.lessonNo}`;
function contained(base,relative){if(typeof relative!=='string'||path.isAbsolute(relative))throw new Error('Expected relative file path: '+relative);const f=path.resolve(base,relative),r=path.relative(base,f);if(!r||r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))throw new Error('Escaping publication path: '+relative);return f;}
async function noLinksToFile(base,relative){const f=contained(base,relative),parts=path.relative(base,f).split(path.sep);let current=base;const start=await fs.lstat(base);if(start.isSymbolicLink()||!start.isDirectory())throw new Error('Linked/non-directory publication root');for(const part of parts){current=path.join(current,part);const st=await fs.lstat(current).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(!st)break;if(st.isSymbolicLink())throw new Error('Linked publication path: '+current);}return f;}
async function snapshot(dir){const files={};const st=await fs.lstat(dir);if(st.isSymbolicLink()||!st.isDirectory())throw new Error('Linked/non-directory snapshot root: '+dir);async function visit(d){for(const e of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isSymbolicLink())throw new Error('Linked publication entry: '+f);if(e.isDirectory())await visit(f);else if(e.isFile())files[slash(path.relative(dir,f))]=await hash(f);else throw new Error('Unsupported publication entry: '+f);}}await visit(dir);return Object.fromEntries(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)));}
const differences=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(f=>a[f]!==b[f]);
function equal(a,b,label){const changed=differences(a,b);if(changed.length)throw new Error(label+': '+changed.join(', '));}
async function maybeBytes(file){return fs.readFile(file).catch(e=>{if(e.code==='ENOENT')return null;throw e;});}
const receiptFile=path.join(work,'publish_receipt.json');
const auditFile=path.join(work,'audit_report.json'),auditBytes=await fs.readFile(auditFile),auditHash=sha(auditBytes);
const plan=await json(path.join(work,'revision_plan.json')),baseline=await json(path.join(work,'target_baseline.json')),audit=JSON.parse(auditBytes.toString('utf8'));
const target=path.resolve(plan.target),stage=path.resolve(plan.stage),backup=path.join(work,'publication_backup');
if(target!==expectedTarget||stage!==expectedStage||path.resolve(baseline.target)!==target||path.resolve(audit.target)!==target||path.resolve(audit.stage)!==stage)throw new Error('Unexpected exact target/stage/baseline/audit path');
if(Object.keys(baseline.files).length!==656)throw new Error('Expected 656 baseline files');
if(!audit.passed||audit.mode!=='complete'||!Array.isArray(audit.errors)||audit.errors.length||audit.checks.lessons!==32||audit.checks.slides!==967||audit.checks.questions!==207||audit.checks.answers!==207||audit.checks.requiredSceneLessonsChecked!==32||!Number.isInteger(audit.checks.requiredSceneQuestionPages)||audit.checks.requiredSceneQuestionPages<0||audit.checks.requiredSceneQuestionPagesWithScenes!==audit.checks.requiredSceneQuestionPages||audit.checks.exactSpeakerNotesChecked!==967||audit.checks.finalizersChecked!==32||audit.checks.renderedPptxDecks!==32||audit.checks.renderedPptxSlides!==967)throw new Error('Complete current source/PDF/PPTX/notes/render audit required');
if(audit.checks.displayMathLessonsChecked!==32||!Number.isInteger(audit.checks.displayMathBlocksPreserved)||audit.checks.displayMathBlocksPreserved<=0||audit.checks.finalVisualCoursesChecked!==2||audit.checks.finalVisualPagesReviewed!==audit.checks.changedPages||audit.checks.pixelRegressionPassed!==true||audit.checks.unchangedPptxPagesCompared!==967-audit.checks.changedPages)throw new Error('Current formula preservation, full changed-page visual review and unchanged-page pixel regression required');
if(audit.checks.changedPages!==259||audit.checks.unchangedPptxPagesCompared!==708||audit.checks.pixelExactPages!==694||audit.checks.typographyExplicitlyReviewed!==14||audit.checks.unexpectedPixelFindings!==0||audit.checks.rawPixelRegressionPassed!==false||audit.checks.rawPixelFindings!==14)throw new Error('Exact 694-page pixel preservation plus 14 specifically approved source-faithful typography repairs required; raw pixel diagnostics must remain intact');
if(audit.checks.isolatedAnswerPdfRepairsVerified!==32||audit.checks.pdfRepairUnchangedStreamsVerified!==935||audit.checks.pdfRepairReplacedStreamsVerified!==32||audit.checks.visuallyReviewedTranscriptPdfs!==32||audit.checks.visuallyReviewedTranscriptPdfPages!==64)throw new Error('Current isolated answer PDF repair and 64-page transcript PDF visual review required');
if(audit.checks.isolatedAnswerPdfPagesVisuallyReviewed!==32)throw new Error('All 32 corrected worked-answer PDF pages require current receipt-bound visual approval');
if(!audit.stageFiles||!audit.baselineFiles||!audit.evidenceFiles||sha(JSON.stringify(audit.stageFiles))!==audit.stageSnapshotSha256)throw new Error('Audit has no intact stage hash snapshot');
equal(audit.baselineFiles,baseline.files,'Audit baseline mismatch');
async function verifyEvidence(){if(await hash(auditFile)!==auditHash)throw new Error('Audit report changed during publication');for(const[f,h]of Object.entries(audit.evidenceFiles))if(await hash(f)!==h)throw new Error('Audited evidence changed: '+f);}
await verifyEvidence();
equal(baseline.files,await snapshot(target),'User files changed since baseline');
const current=await snapshot(stage);equal(audit.stageFiles,current,'Stage changed since complete audit');
if(!Array.isArray(plan.updates)||plan.updates.length!==32||new Set(plan.updates.map(key)).size!==32)throw new Error('Expected exact 32 lesson updates');
const whitelist=new Set(['manifest.json','build-report.json','课件检查报告.json','README.md','PowerPoint课件索引.md','教师逐字稿索引.md','视觉素材来源.json','情景图修订说明.md','情景图配图记录.json']);
const addedAssets=new Set();
for(const u of plan.updates){
  contained(stage,u.directory);
  for(const f of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'])whitelist.add(slash(path.join(u.directory,f)));
  for(const f of u.addedAssets??[]){contained(stage,f);if(!f.startsWith(u.directory+'/assets/')||baseline.files[f])throw new Error('Invalid added asset scope: '+f);whitelist.add(f);addedAssets.add(f);}
}
for(const f of Object.keys(baseline.files))if(!(f in current))throw new Error('Publication cannot delete: '+f);
const changes=Object.keys(current).filter(f=>current[f]!==baseline.files[f]).sort();
for(const f of changes)if(!whitelist.has(f))throw new Error('Out-of-scope publication change: '+f);
if(!changes.length)throw new Error('No publication changes');
if(!Array.isArray(audit.publicationChanges)||JSON.stringify([...audit.publicationChanges].sort())!==JSON.stringify(changes))throw new Error('Audited change set differs');
for(const f of addedAssets)if(!changes.includes(f))throw new Error('Declared added asset missing from changes: '+f);
const proposed={schemaVersion:'physics-scenes-publication-plan.v1',preparedAt:new Date().toISOString(),target,stage,backup,auditSha256:auditHash,stageSnapshotSha256:audit.stageSnapshotSha256,baselineFiles:656,changes:changes.map(file=>({file,before:baseline.files[file]??null,after:current[file]}))};
if(mode==='plan'){await save(path.join(work,'publication_plan.json'),proposed);console.log(JSON.stringify({mode:'plan',target,changedExistingFiles:changes.filter(f=>baseline.files[f]).length,addedFiles:changes.filter(f=>!baseline.files[f]).length,stageFiles:Object.keys(current).length}));process.exit(0);}

// All backups precede all target mutations. An existing backup blocks retries.
if(await fs.lstat(backup).catch(e=>{if(e.code==='ENOENT')return null;throw e;}))throw new Error('Backup already exists; inspect receipt and recover explicitly before retrying');
await fs.mkdir(backup);
try{
  for(const f of changes.filter(f=>baseline.files[f])){
    const source=await noLinksToFile(target,f),dest=contained(backup,f),b=await fs.readFile(source);
    if(sha(b)!==baseline.files[f])throw new Error('User file changed while backing up: '+f);
    await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,b,{flag:'wx'});
    if(await hash(dest)!==baseline.files[f])throw new Error('Backup integrity failed: '+f);
  }
  equal(baseline.files,await snapshot(target),'User files changed during backup');
  equal(current,await snapshot(stage),'Stage changed during backup');await verifyEvidence();
  await save(path.join(work,'publication_plan.json'),proposed);
}catch(error){await save(receiptFile,{status:'backup-failed-target-untouched',error:error.message,backup,target,stage});throw error;}

const applied=[],temps=new Set(),transactionId=crypto.randomUUID();
async function atomicWrite(dest,bytes,label,condition=null){
  const temp=dest+'.codex-scene-'+transactionId+'.tmp';
  if(temps.has(temp))throw new Error('Temporary path reused: '+label);
  temps.add(temp);await fs.writeFile(temp,bytes,{flag:'wx'});
  if(await hash(temp)!==sha(bytes))throw new Error('Temporary copy integrity failed: '+label);
  if(condition){const prior=await maybeBytes(dest);if((prior?sha(prior):undefined)!==condition.expected)throw new Error('Target changed immediately before atomic replacement: '+label);}
  await fs.rename(temp,dest);temps.delete(temp);
}
try{
  for(const f of changes){
    const source=await noLinksToFile(stage,f),dest=await noLinksToFile(target,f),b=await fs.readFile(source);
    if(sha(b)!==current[f])throw new Error('Audited stage file changed: '+f);
    let prior=await maybeBytes(dest);if((prior?sha(prior):undefined)!==baseline.files[f])throw new Error('User file changed before publication: '+f);
    await fs.mkdir(path.dirname(dest),{recursive:true});
    // Validate the prior file again after preparing its parent and source bytes.
    prior=await maybeBytes(dest);if((prior?sha(prior):undefined)!==baseline.files[f])throw new Error('User file changed immediately before publication: '+f);
    applied.push(f);await atomicWrite(dest,b,f,{expected:baseline.files[f]});
    if(await hash(dest)!==current[f])throw new Error('Written target integrity failed: '+f);
  }
  equal(current,await snapshot(target),'Final target/stage mismatch');equal(current,await snapshot(stage),'Stage changed during publication');await verifyEvidence();
}catch(error){
  const rollbackErrors=[],recovered=[],conflicts=[];
  // A single locked file must not prevent restoration of every other file.
  for(const f of [...applied].reverse()){
    try{
      const dest=await noLinksToFile(target,f),now=await maybeBytes(dest),h=now?sha(now):undefined,before=baseline.files[f];
      if(h===before){recovered.push({file:f,action:'already-original'});continue;}
      if(h!==current[f]&&h!==undefined){conflicts.push(f);throw new Error('Target has external edits; preserved instead of overwriting');}
      if(before){const b=await fs.readFile(contained(backup,f));if(sha(b)!==before)throw new Error('Backup changed');await fs.mkdir(path.dirname(dest),{recursive:true});await atomicWrite(dest,b,'rollback '+f,{expected:h});if(await hash(dest)!==before)throw new Error('Restored hash mismatch');recovered.push({file:f,action:'restored-original'});}
      else if(now){const saved=contained(backup,'new-files-rolled-back/'+f);await fs.mkdir(path.dirname(saved),{recursive:true});await fs.rename(dest,saved);if(await hash(saved)!==current[f])throw new Error('Recovered new-file hash mismatch');recovered.push({file:f,action:'new-file-recovered-in-backup'});}
      else recovered.push({file:f,action:'new-file-not-written'});
    }catch(e){rollbackErrors.push({file:f,error:e.message});}
  }
  for(const temp of temps){try{const b=await maybeBytes(temp);if(b){const saved=path.join(backup,'transaction-temp-files',crypto.randomUUID()+'.tmp');await fs.mkdir(path.dirname(saved),{recursive:true});await fs.rename(temp,saved);}}catch(e){rollbackErrors.push({file:temp,error:e.message});}}
  let remaining=[];try{remaining=differences(baseline.files,await snapshot(target));}catch(e){rollbackErrors.push({file:target,error:e.message});}
  const receipt={status:rollbackErrors.length||remaining.length?'rollback-incomplete':'rolled-back',failedAt:new Date().toISOString(),error:error.message,target,stage,backup,applied,recovered,conflicts,rollbackErrors,remainingBaselineDifferences:remaining};
  try{await save(receiptFile,receipt);}catch(e){console.error('Could not save rollback receipt: '+e.message);}
  console.error(JSON.stringify(receipt));throw error;
}
const receipt={schemaVersion:'physics-scenes-publication-receipt.v1',status:'success',publishedAt:new Date().toISOString(),targetRoot:target,stage,backup,auditSha256:proposed.auditSha256,stageSnapshotSha256:audit.stageSnapshotSha256,lessons:32,totalSlides:967,questionAnswerPairs:207,changedFiles:changes.filter(f=>baseline.files[f]).length,addedFiles:changes.filter(f=>!baseline.files[f]).length,unchangedOriginalFiles:Object.keys(baseline.files).filter(f=>!changes.includes(f)).length,finalFiles:Object.keys(current).length,allTargetFilesMatchAuditedStage:true,checks:audit.checks};
// If this private receipt write fails the verified target is still published;
// the preserved backup and publication_plan identify the exact transaction.
await save(receiptFile,receipt);console.log(JSON.stringify(receipt));

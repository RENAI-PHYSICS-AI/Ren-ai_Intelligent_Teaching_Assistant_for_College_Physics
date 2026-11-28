#!/usr/bin/env node
// All publication is explicit and receipt-bound. No deletion is permitted.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const work=path.join(root,'tmp/physics_geometry_20261012'),mode=process.argv[2];
if(!['plan','publish'].includes(mode)||process.argv.length!==3)throw new Error('Use plan or publish; publication is never implicit');
const expectedTarget=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
const expectedStage=path.join(root,'output/大学物理课件_几何标注修订_20261012');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),slash=p=>p.replaceAll('\\','/');
const hash=async file=>sha(await fs.readFile(file));
const json=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/u,''));
const save=async(file,data)=>fs.writeFile(file,JSON.stringify(data,null,2)+'\n');
const key=a=>`${a.course}:${a.lessonNo}`;
function contained(base,relative){
  if(typeof relative!=='string'||path.isAbsolute(relative))throw new Error('Expected relative publication path: '+relative);
  const file=path.resolve(base,relative),r=path.relative(base,file);
  if(!r||r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))throw new Error('Escaping publication path: '+relative);
  return file;
}
async function noLinksToFile(base,relative){
  const file=contained(base,relative),parts=path.relative(base,file).split(path.sep);let current=base;
  const start=await fs.lstat(base);if(start.isSymbolicLink()||!start.isDirectory())throw new Error('Linked/non-directory publication root');
  for(const part of parts){current=path.join(current,part);const st=await fs.lstat(current).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(!st)break;if(st.isSymbolicLink())throw new Error('Linked publication path: '+current);}
  return file;
}
async function snapshot(dir){
  const files={},st=await fs.lstat(dir);if(st.isSymbolicLink()||!st.isDirectory())throw new Error('Linked/non-directory snapshot root: '+dir);
  async function visit(d){for(const entry of await fs.readdir(d,{withFileTypes:true})){const file=path.join(d,entry.name);if(entry.isSymbolicLink())throw new Error('Linked publication entry: '+file);if(entry.isDirectory())await visit(file);else if(entry.isFile())files[slash(path.relative(dir,file))]=await hash(file);else throw new Error('Unsupported publication entry: '+file);}}
  await visit(dir);return Object.fromEntries(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)));
}
const differences=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(file=>a[file]!==b[file]);
function equal(a,b,label){const changed=differences(a,b);if(changed.length)throw new Error(label+': '+changed.join(', '));}
async function maybeBytes(file){return fs.readFile(file).catch(e=>{if(e.code==='ENOENT')return null;throw e;});}

const planFile=path.join(work,'revision_plan.json'),baselineFile=path.join(work,'target_baseline.json'),auditFile=path.join(work,'audit_report.json');
const planBytes=await fs.readFile(planFile),baselineBytes=await fs.readFile(baselineFile),auditBytes=await fs.readFile(auditFile);
const plan=JSON.parse(planBytes),baseline=JSON.parse(baselineBytes),audit=JSON.parse(auditBytes),auditHash=sha(auditBytes);
const target=path.resolve(plan.target),stage=path.resolve(plan.stage),backup=path.join(work,'publication_backup'),receiptFile=path.join(work,'publish_receipt.json');
if(target!==expectedTarget||stage!==expectedStage||path.resolve(baseline.target)!==target||path.resolve(audit.target)!==target||path.resolve(audit.stage)!==stage)throw new Error('Unexpected exact target/stage/baseline/audit path');
if(Object.keys(baseline.files).length!==753||plan.baselineFiles!==753)throw new Error('Expected 753 baseline files');
if(!Array.isArray(plan.updates)||!plan.updates.length||plan.updates.length>32||new Set(plan.updates.map(key)).size!==plan.updates.length)throw new Error('Invalid exact lesson update set');
const changedPages=plan.updates.reduce((n,u)=>n+u.pages.length,0),plannedAssetHashes=new Map(),whitelist=new Set(['manifest.json','build-report.json','课件检查报告.json','README.md','PowerPoint课件索引.md']);
const manifest=await json(path.join(stage,'manifest.json'));
if(manifest.artifacts.length!==32||manifest.totalSlides!==967)throw new Error('Staged lesson/slide coverage changed');
const knownAssetDirs=manifest.artifacts.map(a=>slash(a.directory)+'/assets/');
for(const u of plan.updates){
  const artifact=manifest.artifacts.find(a=>key(a)===key(u));
  if(!artifact||u.directory!==artifact.directory||!Array.isArray(u.pages)||!u.pages.length||new Set(u.pages).size!==u.pages.length||u.pages.some(n=>!Number.isInteger(n)||n<1||n>artifact.slideCount))throw new Error('Invalid planned lesson/page update');
  contained(stage,u.directory);
  for(const ext of ['pdf','pptx'])whitelist.add(slash(path.join(u.directory,'lesson.'+ext)));
  if(!Array.isArray(u.files)||!u.files.length)throw new Error('Every updated lesson requires exact planned changed assets');
  const actualPages=new Set();
  for(const asset of u.files){
    const file=slash(asset.file);contained(stage,file);
    if(!knownAssetDirs.some(d=>file.startsWith(d))||!baseline.files[file]||!/^.+\.(?:svg|png)$/i.test(file)||typeof asset.sha256!=='string'||!/^[a-f0-9]{64}$/.test(asset.sha256)||!Number.isInteger(asset.bytes)||asset.bytes<=0)throw new Error('Invalid exact changed asset: '+file);
    if(plannedAssetHashes.has(file)&&plannedAssetHashes.get(file)!==asset.sha256)throw new Error('Conflicting planned asset hash: '+file);
    plannedAssetHashes.set(file,asset.sha256);whitelist.add(file);
    const uses=artifact.visuals.filter(v=>v.file===file);if(!uses.length||uses.some(v=>v.sha256!==asset.sha256||v.bytes!==asset.bytes))throw new Error('Planned asset/manifest mismatch: '+file);
    for(const v of uses)actualPages.add(v.slide);
  }
  if(JSON.stringify([...actualPages].sort((a,b)=>a-b))!==JSON.stringify([...u.pages].sort((a,b)=>a-b)))throw new Error('Planned pages differ from changed asset placements');
}
if(plan.changedPages!==changedPages||plan.changedAssets!==plannedAssetHashes.size)throw new Error('Declared page/asset totals differ from exact update set');
const checks=audit.checks??{};
if(!audit.passed||audit.mode!=='complete'||!Array.isArray(audit.errors)||audit.errors.length||checks.lessons!==32||checks.slides!==967||checks.exactSpeakerNotesChecked!==967)throw new Error('Complete 32-lesson/967-slide exact-notes audit required');
if(checks.assetCoverageChecked!==550||checks.svgLabelCandidatesReviewed!==133)throw new Error('Full 550-asset and 133-candidate human review required');
if(checks.ellipseSupplementPassed!==true||checks.ellipseSupplementCoursesChecked!==2||checks.ellipseSupplementCandidatesReviewed!==78)throw new Error('Both circle/ellipse supplements require explicit human review of all 78 round-outline candidates');
if(checks.physicalContactGeometryReviewed!==17||checks.svgTextAndMathSourcesPreserved!==true||checks.captionDisplayFixesChecked!==1)throw new Error('Independent contact review, exact SVG text/formula preservation and the sole approved caption display repair are required');
if(checks.changedPages!==changedPages||checks.changedAssets!==plannedAssetHashes.size||checks.changedPptxDecks!==plan.updates.length||checks.changedFinalizersChecked!==plan.updates.length)throw new Error('Changed assets/pages/finalizer coverage does not match revision plan');
if(checks.changedPptxPagesVisuallyReviewed!==changedPages||checks.changedPdfPagesVisuallyReviewed!==changedPages)throw new Error('Every changed PDF/PPT page requires final artifact-bound visual approval');
if(checks.unchangedPptxPagesCompared!==967-changedPages||checks.pixelRegressionPassed!==true||checks.unexpectedPixelFindings!==0)throw new Error('All unaffected pages require a passed strict pixel regression');
if(checks.pdfUnchangedStreamsVerified!==967-changedPages||checks.pdfReplacedStreamsVerified!==changedPages||checks.pdfResourceClosuresVerified!==967)throw new Error('All PDF pages require decoded-program and complete resource-closure preservation/replacement evidence');
if(checks.sourceMarkdownLessonsPreserved!==32||checks.transcriptLessonsPreserved!==32||checks.preservedTimingLessons!==32||checks.sourceLayoutGeometryPreserved!==true)throw new Error('All Markdown, narration, timings and fitted layout geometry must be preserved');
if(!audit.stageFiles||!audit.baselineFiles||!audit.evidenceFiles||sha(JSON.stringify(audit.stageFiles))!==audit.stageSnapshotSha256)throw new Error('Audit has no intact frozen stage snapshot');
equal(audit.baselineFiles,baseline.files,'Audit baseline mismatch');
if(audit.evidenceFiles[planFile]!==sha(planBytes)||audit.evidenceFiles[baselineFile]!==sha(baselineBytes))throw new Error('Audit must bind the exact revision plan and baseline evidence');
async function verifyEvidence(afterPublication=false){
  if(await hash(auditFile)!==auditHash)throw new Error('Audit report changed during publication');
  for(const [file,digest]of Object.entries(audit.evidenceFiles)){
    const relative=path.relative(target,path.resolve(file)),insideTarget=relative!==''&&relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative);
    let expected=digest;
    if(insideTarget){
      const name=slash(relative);
      if(baseline.files[name]!==digest)throw new Error('Target evidence is not the exact audited baseline: '+file);
      if(afterPublication){expected=audit.stageFiles[name];if(typeof expected!=='string')throw new Error('Target evidence absent from frozen stage: '+file);}
    }
    if(await hash(file)!==expected)throw new Error('Audited evidence changed: '+file);
  }
}
await verifyEvidence();
equal(baseline.files,await snapshot(target),'User files changed since baseline');
const current=await snapshot(stage);equal(audit.stageFiles,current,'Stage changed since complete audit');
if(Object.keys(current).length!==753)throw new Error('Geometry revision must preserve the existing 753-file set');
for(const file of Object.keys(baseline.files))if(!(file in current))throw new Error('Publication cannot delete: '+file);
const changes=Object.keys(current).filter(file=>current[file]!==baseline.files[file]).sort();
for(const file of changes)if(!whitelist.has(file))throw new Error('Out-of-scope publication change: '+file);
if(!changes.length)throw new Error('No publication changes');
for(const [file,digest]of plannedAssetHashes)if(!changes.includes(file)||current[file]!==digest)throw new Error('Declared asset differs from frozen stage: '+file);
for(const u of plan.updates)for(const ext of ['pdf','pptx'])if(!changes.includes(slash(path.join(u.directory,'lesson.'+ext))))throw new Error('A changed lesson is missing its synchronized PDF/PPT: '+u.directory);
for(const a of manifest.artifacts)for(const relative of [a.markdown,a.transcript?.markdown,a.transcript?.pdf].filter(Boolean))if(current[slash(relative)]!==baseline.files[slash(relative)])throw new Error('Published Markdown or transcript must be byte-preserved: '+relative);
if(!Array.isArray(audit.publicationChanges)||JSON.stringify([...audit.publicationChanges].sort())!==JSON.stringify(changes))throw new Error('Audited change set differs from planned publication');
const proposed={schemaVersion:'physics-geometry-publication-plan.v1',preparedAt:new Date().toISOString(),target,stage,backup,auditSha256:auditHash,stageSnapshotSha256:audit.stageSnapshotSha256,baselineFiles:753,changedAssets:plannedAssetHashes.size,changedPages,updatedLessons:plan.updates.length,changes:changes.map(file=>({file,before:baseline.files[file],after:current[file]}))};
if(mode==='plan'){await save(path.join(work,'publication_plan.json'),proposed);console.log(JSON.stringify({mode:'plan',target,changedExistingFiles:changes.length,addedFiles:0,stageFiles:753,changedAssets:plannedAssetHashes.size,changedPages}));process.exit(0);}

// All backups precede all target mutations. Existing backups block unsafe retry.
if(await fs.lstat(backup).catch(e=>{if(e.code==='ENOENT')return null;throw e;}))throw new Error('Backup already exists; inspect receipt and recover explicitly before retrying');
await fs.mkdir(backup);
try{
  for(const file of changes){
    const source=await noLinksToFile(target,file),dest=contained(backup,file),bytes=await fs.readFile(source);
    if(sha(bytes)!==baseline.files[file])throw new Error('User file changed while backing up: '+file);
    await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes,{flag:'wx'});
    if(await hash(dest)!==baseline.files[file])throw new Error('Backup integrity failed: '+file);
  }
  equal(baseline.files,await snapshot(target),'User files changed during backup');
  equal(current,await snapshot(stage),'Stage changed during backup');await verifyEvidence();
  await save(path.join(work,'publication_plan.json'),proposed);
}catch(error){await save(receiptFile,{status:'backup-failed-target-untouched',error:error.message,backup,target,stage});throw error;}

const applied=[],temps=new Set(),transactionId=crypto.randomUUID();
async function atomicWrite(dest,bytes,label,condition=null){
  const temp=dest+'.codex-geometry-'+transactionId+'.tmp';
  if(temps.has(temp))throw new Error('Temporary path reused: '+label);
  temps.add(temp);await fs.writeFile(temp,bytes,{flag:'wx'});
  if(await hash(temp)!==sha(bytes))throw new Error('Temporary copy integrity failed: '+label);
  if(condition){const prior=await maybeBytes(dest);if((prior?sha(prior):undefined)!==condition.expected)throw new Error('Target changed immediately before atomic replacement: '+label);}
  await fs.rename(temp,dest);temps.delete(temp);
}
try{
  for(const file of changes){
    const source=await noLinksToFile(stage,file),dest=await noLinksToFile(target,file),bytes=await fs.readFile(source);
    if(sha(bytes)!==current[file])throw new Error('Audited stage file changed: '+file);
    let prior=await maybeBytes(dest);if((prior?sha(prior):undefined)!==baseline.files[file])throw new Error('User file changed before publication: '+file);
    await fs.mkdir(path.dirname(dest),{recursive:true});
    prior=await maybeBytes(dest);if((prior?sha(prior):undefined)!==baseline.files[file])throw new Error('User file changed immediately before publication: '+file);
    applied.push(file);await atomicWrite(dest,bytes,file,{expected:baseline.files[file]});
    if(await hash(dest)!==current[file])throw new Error('Written target integrity failed: '+file);
  }
  equal(current,await snapshot(target),'Final target/stage mismatch');equal(current,await snapshot(stage),'Stage changed during publication');await verifyEvidence(true);
}catch(error){
  const rollbackErrors=[],recovered=[],conflicts=[];
  for(const file of [...applied].reverse()){
    try{
      const dest=await noLinksToFile(target,file),now=await maybeBytes(dest),digest=now?sha(now):undefined,before=baseline.files[file];
      if(digest===before){recovered.push({file,action:'already-original'});continue;}
      if(digest!==current[file]&&digest!==undefined){conflicts.push(file);throw new Error('Target has external edits; preserved instead of overwriting');}
      const bytes=await fs.readFile(contained(backup,file));if(sha(bytes)!==before)throw new Error('Backup changed');
      await fs.mkdir(path.dirname(dest),{recursive:true});await atomicWrite(dest,bytes,'rollback '+file,{expected:digest});
      if(await hash(dest)!==before)throw new Error('Restored hash mismatch');recovered.push({file,action:'restored-original'});
    }catch(e){rollbackErrors.push({file,error:e.message});}
  }
  for(const temp of temps){try{const bytes=await maybeBytes(temp);if(bytes){const saved=path.join(backup,'transaction-temp-files',crypto.randomUUID()+'.tmp');await fs.mkdir(path.dirname(saved),{recursive:true});await fs.rename(temp,saved);}}catch(e){rollbackErrors.push({file:temp,error:e.message});}}
  let remaining=[];try{remaining=differences(baseline.files,await snapshot(target));}catch(e){rollbackErrors.push({file:target,error:e.message});}
  const receipt={status:rollbackErrors.length||remaining.length?'rollback-incomplete':'rolled-back',failedAt:new Date().toISOString(),error:error.message,target,stage,backup,applied,recovered,conflicts,rollbackErrors,remainingBaselineDifferences:remaining};
  try{await save(receiptFile,receipt);}catch(e){console.error('Could not save rollback receipt: '+e.message);}
  console.error(JSON.stringify(receipt));throw error;
}
const receipt={schemaVersion:'physics-geometry-publication-receipt.v1',status:'success',publishedAt:new Date().toISOString(),targetRoot:target,stage,backup,auditSha256:proposed.auditSha256,stageSnapshotSha256:audit.stageSnapshotSha256,lessons:32,totalSlides:967,updatedLessons:plan.updates.length,changedAssets:plannedAssetHashes.size,changedPages,changedFiles:changes.length,addedFiles:0,unchangedOriginalFiles:753-changes.length,finalFiles:753,allTargetFilesMatchAuditedStage:true,checks};
await save(receiptFile,receipt);console.log(JSON.stringify(receipt));

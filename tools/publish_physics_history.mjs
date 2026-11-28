import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_history_20261012');
const json=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const save=async(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const slash=p=>p.replaceAll('\\','/');
const plan=await json(path.join(work,'revision_plan.json')),stage=path.resolve(plan.stage),target=path.resolve(plan.target);
const expectedTarget=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
if(target!==expectedTarget||stage===target||!stage.startsWith(path.join(root,'output')+path.sep))throw new Error('Unexpected publication directory');
async function snapshot(dir){const files={};async function visit(d){for(const item of await fs.readdir(d,{withFileTypes:true})){const file=path.join(d,item.name);if(item.isSymbolicLink())throw new Error('No linked publication files');if(item.isDirectory())await visit(file);else if(item.isFile())files[slash(path.relative(dir,file))]=sha(await fs.readFile(file));}}await visit(dir);return files;}
const assertEqual=(a,b,label)=>{const changed=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);if(changed.length)throw new Error(label+': '+changed.join(', '));};
async function metadata(){
 const audit=await json(path.join(work,'audit_report.json'));if(!audit.passed||audit.mode!=='complete'||audit.checks.exactSpeakerNotesChecked!==967)throw new Error('Complete package audit required');
 const manifest=await json(path.join(stage,'manifest.json')),pptx=await json(path.join(work,'pptx_manifest.json')),transcripts=await json(path.join(work,'transcript_manifest.json'));
 for(const a of manifest.artifacts){
  const p=pptx.artifacts.find(p=>p.course===a.course&&p.lessonNo===a.lessonNo),t=transcripts.artifacts.find(t=>t.course===a.course&&t.lessonNo===a.lessonNo);
  a.pptx=p.pptx;a.sha256.pptx=p.pptxSha256;a.bytes.pptx=(await fs.stat(path.join(stage,p.pptx))).size;
  a.transcript={markdown:slash(path.join(a.directory,'逐字稿.md')),pdf:slash(path.join(a.directory,'逐字稿.pdf')),markdownSha256:t.markdownSha256,pdfSha256:t.pdfSha256,sourcePages:t.sourcePages,pdfPages:t.pdfPages,durationMinutes:t.durationMinutes};
 }
 manifest.generatedAt=new Date().toISOString();await save(path.join(stage,'manifest.json'),manifest);
 console.log(JSON.stringify({phase:'metadata',lessons:manifest.artifacts.length,totalSlides:manifest.totalSlides}));
}
async function publish(){
 const audit=await json(path.join(work,'audit_report.json')),render=await json(path.join(work,'qa_pptx/render_audit.json'));
 const regression=await json(path.join(work,'qa_original_slide_regression.json'));
 if(regression.passed!==true||regression.summary.comparedOldPages!==466)throw new Error('Original-slide visual regression review required');
 if(!audit.passed||audit.mode!=='complete'||audit.errors.length||audit.checks.exactSpeakerNotesChecked!==967)throw new Error('Complete audit required');
 if(render.errors.length||render.artifacts.length!==16||render.artifacts.reduce((n,a)=>n+a.pngs.length,0)!==498)throw new Error('All changed final PPTX pages must be rendered');
 const reviews={};
 for(const name of ['qa_history_final_course1.json','qa_history_final_course2.json','qa_pdf_course1.json','qa_pdf_course2.json','qa_transcript_pdf_course2.json']){
  const review=await json(path.join(work,name));
  if(review.result!=='passed'&&review.passed!==true&&review.status!=='pass')throw new Error('Visual review not passed: '+name);
  reviews[name]=review;
 }
 const manifest=await json(path.join(stage,'manifest.json'));
 for(const a of manifest.artifacts){
  const expected={
   [a.markdown]:a.sha256.markdown,[a.pdf]:a.sha256.pdf,[a.pptx]:a.sha256.pptx,
   [a.transcript.markdown]:a.transcript.markdownSha256,[a.transcript.pdf]:a.transcript.pdfSha256,
   ...Object.fromEntries(a.visuals.map(v=>[v.file,v.sha256]))
  };
  for(const [file,digest] of Object.entries(expected))if(sha(await fs.readFile(path.join(stage,file)))!==digest)throw new Error('Staged artifact changed after audit: '+file);
 }
 for(const a of render.artifacts){const p=manifest.artifacts.find(p=>p.course===a.course&&p.lessonNo===a.lessonNo);if(p.sha256.pptx!==a.pptxSha256)throw new Error('Stale final PPTX render');for(const png of a.pngs)if(sha(await fs.readFile(png.path))!==png.sha256)throw new Error('Stale render PNG');}
 const qa={checkedAt:new Date().toISOString(),passed:true,summary:audit.checks,finalPptxRender:{decks:16,slides:498,renderer:render.renderer},originalSlideRegression:{passed:regression.passed,summary:regression.summary,method:regression.method,review:regression.visualReview??regression.review??null},visualReviews:reviews,limitations:audit.limitations};
 await save(path.join(stage,'课件检查报告.json'),qa);
 const report=await json(path.join(stage,'build-report.json'));report.historyRevision.validationScope={packageAudit:'passed; see 课件检查报告.json',finalPptxRender:'498 changed final pages rendered; all 32 inserted pages visually checked',pdf:'32 lesson PDFs and 32 transcript PDFs independently checked; inserted pages and historical transcript sections rendered and visually reviewed',nativePowerPoint:'Not executed; package integrity, final importer, font and layout checks passed'};await save(path.join(stage,'build-report.json'),report);
 const baseline=(await json(path.join(work,'target_baseline.json'))).files;
 assertEqual(baseline,await snapshot(target),'User files changed since baseline');
 const current=await snapshot(stage),whitelist=new Set(['manifest.json','build-report.json','视觉素材来源.json','README.md','PowerPoint课件索引.md','教师逐字稿索引.md','历史背景补充说明.md','历史背景配图记录.json','课件检查报告.json']);
 for(const u of plan.updates){for(const file of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'])whitelist.add(`${u.directory}/${file}`);const m=plan.modules.find(m=>m.id===u.history.id);whitelist.add(`${u.directory}/assets/history-${m.assetId}.png`);}
 const changes=Object.keys(current).filter(k=>current[k]!==baseline[k]);
 for(const k of Object.keys(baseline))if(!(k in current))throw new Error('Publication cannot delete files');
 for(const k of changes)if(!whitelist.has(k))throw new Error('Out-of-scope publication change: '+k);
 if(changes.length!==105)throw new Error('Unexpected publication change count '+changes.length);
 const backup=path.join(work,'publication_backup');if(await fs.stat(backup).catch(()=>null))throw new Error('Backup already exists; inspect receipt before retrying');await fs.mkdir(backup);
 for(const k of changes.filter(k=>baseline[k])){const dest=path.join(backup,k);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.copyFile(path.join(target,k),dest);if(sha(await fs.readFile(dest))!==baseline[k])throw new Error('Backup integrity failed');}
 await save(path.join(work,'publication_plan.json'),{target,stage,backup,changes:changes.map(file=>({file,before:baseline[file]??null,after:current[file]}))});
 const applied=[];
 try{
  for(const k of changes){
   const dest=path.join(target,k),prior=await fs.readFile(dest).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
   if((prior?sha(prior):undefined)!==baseline[k])throw new Error('File changed during publication: '+k);
   applied.push(k);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.copyFile(path.join(stage,k),dest);if(sha(await fs.readFile(dest))!==current[k])throw new Error('Copied file integrity failed: '+k);
  }
  assertEqual(current,await snapshot(target),'Final publication mismatch');
 }catch(error){
  const recoveryErrors=[];
  for(const k of applied.reverse())try{
   const dest=path.join(target,k),actual=await fs.readFile(dest).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
   if(actual&&sha(actual)!==current[k]&&sha(actual)!==baseline[k])throw new Error('Unrecognized concurrent or partial content; preserve for manual recovery');
   if(baseline[k]){await fs.copyFile(path.join(backup,k),dest);if(sha(await fs.readFile(dest))!==baseline[k])throw new Error('Recovery hash mismatch');}
   else if(actual){const moved=path.join(backup,'new-files-rolled-back',k);await fs.mkdir(path.dirname(moved),{recursive:true});await fs.rename(dest,moved);}
  }catch(recovery){recoveryErrors.push({file:k,error:recovery.message});}
  await save(path.join(work,'publish_receipt.json'),{status:recoveryErrors.length?'recovery-required':'rolled-back',error:error.message,recoveryErrors,backup,target});throw error;
 }
 const receipt={status:'success',publishedAt:new Date().toISOString(),targetRoot:target,backup,lessons:32,totalSlides:967,updatedLessons:16,changedFiles:changes.filter(k=>baseline[k]).length,addedFiles:changes.filter(k=>!baseline[k]).length,unchangedOriginalFiles:Object.keys(baseline).filter(k=>!changes.includes(k)).length,finalFiles:Object.keys(current).length,checks:audit.checks,allTargetFilesMatchStage:true};
 await save(path.join(work,'publish_receipt.json'),receipt);console.log(JSON.stringify(receipt));
}
if(process.argv[2]==='metadata')await metadata();else if(process.argv[2]==='publish')await publish();else throw new Error('Use metadata or publish');

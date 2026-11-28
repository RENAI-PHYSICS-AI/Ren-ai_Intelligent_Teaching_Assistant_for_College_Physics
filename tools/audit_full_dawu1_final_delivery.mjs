// Local independent final-delivery audit. The only write is one NEW private JSON.
// Existing publisher/index are invoked strictly with --dry-run; no media, inputs,
// public index, receipt, worker, remote TTS or visual-pass record is changed.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {inspectDawu1ProductionRevision} from './dawu1_production_revision.mjs';

const args=process.argv.slice(2);
if(args.includes('--help')){
 console.log('node tools/audit_full_dawu1_final_delivery.mjs [--root=PRIVATE_SHORT_SEGMENTS_ROOT] [--report=NEW_PRIVATE_JSON]\nRead-only publication audit of all16 effective receipts, strict source/input/decoded-image/video bindings, 05/12/13 revision pointers, and actual public five-file hashes. Calls publisher/index with --dry-run only. Missing receipts remain pending. Writes one exclusive-create JSON inside root; never overwrites a prior audit.');
 process.exit(0);
}
if(args.some(a=>!a.startsWith('--root=')&&!a.startsWith('--report='))||args.filter(a=>a.startsWith('--root=')).length>1||args.filter(a=>a.startsWith('--report=')).length>1)throw Error('Unknown/duplicate argument; use --help');
const root=path.resolve(args.find(a=>a.startsWith('--root='))?.slice(7)||'tmp/physics_teacher_voice_full_dawu1_20261023/short_segments');
const inventoryFile=path.resolve('tmp/physics_teacher_voice_20261023/course_inventory.json');
const inventory=JSON.parse(await fs.readFile(inventoryFile,'utf8'));
const lessons=inventory.lessons.filter(l=>l.course==='大学物理1').sort((a,b)=>a.lesson_order-b.lesson_order);
if(lessons.length!==16||lessons.some((l,i)=>l.lesson_order!==i+1))throw Error('Expected exactly all16 ordered College Physics1 inventory entries');
const expectedRevisions=new Map([[5,'revisions/spring_center_20261023'],[12,'revisions/helix_tangent_20261023'],[13,'revisions/cap_recovery_20261023'],[15,'revisions/rod_field_direction_20261023']]);
const requiredChecks=['h264AndAacTracks','dimensionsAndFps','exactFrameCount','duration','everyPageDecoded','sourcePageAndFooterPreserved','captionsFitAndMatch','allEmbeddedMoviesActuallyDynamic','sourceIntegrity','pageTransitionsWithinOneFrame','approvedNarrationTrack'];
const coreNames=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const requireCondition=(condition,message)=>{if(!condition)throw Error(message);};
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const hashFile=async p=>{const h=crypto.createHash('sha256');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');};
function inside(base,p){const r=path.relative(path.resolve(base),path.resolve(p));return !!r&&r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r);}
async function maybe(p){try{return await read(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
const rootReal=await fs.realpath(root);
requireCondition((await fs.stat(root)).isDirectory(),'Missing private work root');
const defaultFolder=path.join(root,'final_delivery_audits');
const destination=path.resolve(args.find(a=>a.startsWith('--report='))?.slice(9)||path.join(defaultFolder,`audit-${new Date().toISOString().replace(/[:.]/g,'-')}.json`));
requireCondition(inside(root,destination)&&destination.endsWith('.json'),'Audit output must be a NEW private JSON inside selected root');
try{await fs.lstat(destination);throw Error('Refusing to replace an existing audit');}catch(e){if(e.code!=='ENOENT')throw e;}

async function runDry(tool,toolArgs){
 return await new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[path.resolve('tools',tool),...toolArgs,'--dry-run'],{cwd:process.cwd(),windowsHide:true,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';
  p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8');
  p.stdout.on('data',b=>{stdout+=b;if(stdout.length>10e6)p.kill();});p.stderr.on('data',b=>{stderr+=b;if(stderr.length>2e6)p.kill();});
  p.on('error',reject);p.on('close',code=>{if(code!==0)reject(Error(`${tool} --dry-run failed (${code}): ${stderr.slice(-6000)}`));else try{resolve(JSON.parse(stdout));}catch(e){reject(Error(`${tool} did not return JSON: ${e.message}`));}});
 });
}

async function effective(lessonNo){
 const base=path.join(root,`lesson${String(lessonNo).padStart(2,'0')}`),pointerFile=path.join(base,'current_full_video_revision.json');
 const pointer=await maybe(pointerFile),expected=expectedRevisions.get(lessonNo);
 if(!pointer){requireCondition(!expected,'Required approved publication revision pointer is missing; refusing old base fallback');return {baseWork:base,work:base,pointer:null};}
 requireCondition(expected,'Unexpected lesson publication revision; explicit audit scope must be reviewed');
 requireCondition(pointer.schemaVersion===1&&pointer.lessonNo===lessonNo&&pointer.relativeWorkDirectory===expected&&typeof pointer.reason==='string'&&pointer.reason.trim()&&/^[a-f0-9]{64}$/.test(pointer.receiptSha256||''),'Invalid scoped publication revision pointer');
 requireCondition((await fs.lstat(pointerFile)).isFile()&&!(await fs.lstat(pointerFile)).isSymbolicLink(),'Publication pointer must be a regular file');
 const work=path.resolve(base,pointer.relativeWorkDirectory),revisionParent=path.join(base,'revisions');
 requireCondition(inside(revisionParent,work)&&inside(await fs.realpath(revisionParent),await fs.realpath(work))&&inside(await fs.realpath(base),await fs.realpath(work)),'Publication revision realpath escaped lesson');
 requireCondition(!(await fs.lstat(work)).isSymbolicLink()&&(await fs.stat(work)).isDirectory(),'Publication revision must be physical, not a junction');
 requireCondition(await hashFile(path.join(work,'full_publication_receipt.json'))===pointer.receiptSha256,'Publication receipt is not bound to current pointer');
 if(lessonNo===13)requireCondition(path.resolve(inspectDawu1ProductionRevision(root,13).work)===work,'Lesson13 production/publication revisions disagree');
 return {baseWork:base,work,pointer:{...pointer,path:pointerFile,sha256:await hashFile(pointerFile)}};
}

const startedAt=new Date().toISOString(),rows=[];
for(const lesson of lessons){
 const row={lessonNo:lesson.lesson_order,title:lesson.title,status:'pending',completed:false};
 try{
  const resolved=await effective(row.lessonNo);row.work=resolved.work;row.publicationPointer=resolved.pointer;
  const receiptFile=path.join(resolved.work,'full_publication_receipt.json'),receipt=await maybe(receiptFile);
  if(!receipt){row.reason='No published full-lesson receipt; generation/review/publication still pending';rows.push(row);continue;}
  row.status='invalid';
  const pages=Array.from({length:lesson.actual_markdown_slide_count},(_,i)=>i+1);
  requireCondition(receipt.status==='published'&&receipt.fullLessonVideoComplete===true&&receipt.originalCoursewareUnchanged===true&&receipt.allSourcePagesCovered===true&&receipt.course==='大学物理1'&&receipt.lessonNo===row.lessonNo,'Receipt does not confirm full actual publication');
  requireCondition(equal(receipt.scopePages,pages)&&equal(receipt.visualReviewPages,pages),'Receipt page/visual coverage differs');
  const target=path.resolve(lesson.directory,'教学视频');
  requireCondition(path.resolve(receipt.target)===target&&inside(await fs.realpath(lesson.directory),await fs.realpath(target)),'Public target identity/realpath differs');
  const expectedNames=[receipt.outputStem+'.mp4',receipt.outputStem+'_配音.wav',receipt.outputStem+'_字幕.srt',receipt.outputStem+'_口播稿.md',receipt.outputStem+'_章节时间表.md'].sort();
  requireCondition(Array.isArray(receipt.files)&&receipt.files.length===5&&equal(receipt.files.map(f=>path.basename(f.path)).sort(),expectedNames),'Public five-file names differ');
  const publicFiles=[];
  for(const file of receipt.files){
   requireCondition(inside(target,file.path)&&path.dirname(path.resolve(file.path))===target&&inside(await fs.realpath(target),await fs.realpath(file.path)),'Published file escaped exact target');
   const actual=await hashFile(file.path),size=(await fs.stat(file.path)).size;
   requireCondition(actual===file.sha256&&size===file.bytes,'Actual public file hash/size differs: '+file.path);
   publicFiles.push({path:file.path,sha256:actual,bytes:size});
  }
  const spec=await read(path.join(resolved.work,'script.json')),report=await read(path.join(resolved.work,'full_video_report.json')),visual=await read(path.join(resolved.work,'visual_review_full.json'));
  requireCondition(spec.course==='大学物理1'&&spec.lessonNo===row.lessonNo&&spec.fullLesson===true&&equal(spec.scopePages,pages)&&spec.outputStem===receipt.outputStem,'Frozen full script identity differs');
  requireCondition(report.passed===true&&equal(report.scopePages,pages)&&report.checks&&Object.keys(report.checks).length===11&&requiredChecks.every(k=>report.checks[k]===true),'All11 automated checks and page coverage required');
  requireCondition(visual.passed===true&&typeof visual.reviewer==='string'&&visual.reviewer.trim()&&typeof visual.note==='string'&&visual.note.trim()&&equal([...new Set(visual.samples.map(s=>s.page))].sort((a,b)=>a-b),pages),'Actual per-page visual record missing/incomplete');
  const hashes={receipt:await hashFile(receiptFile),script:await hashFile(path.join(resolved.work,'script.json')),automated:await hashFile(path.join(resolved.work,'full_video_report.json')),visual:await hashFile(path.join(resolved.work,'visual_review_full.json')),sourceBaseline:await hashFile(path.join(resolved.work,'source_hashes.json')),privateVideo:await hashFile(path.join(resolved.work,'lesson-full.mp4'))};
  requireCondition(hashes.script===receipt.scriptSha256&&hashes.automated===receipt.automatedReportSha256&&hashes.visual===receipt.visualReviewSha256&&hashes.sourceBaseline===receipt.sourceBaselineSha256,'Frozen script/report/visual/source-baseline receipt binding differs');
  const publicVideo=publicFiles.find(f=>path.basename(f.path)===receipt.outputStem+'.mp4');
  requireCondition(hashes.privateVideo===receipt.videoSha256&&publicVideo.sha256===receipt.videoSha256&&report.outputSha256===receipt.videoSha256&&visual.videoSha256===receipt.videoSha256&&visual.automatedReportSha256===hashes.automated,'Actual public/private MP4 and report/visual binding differs');
  const sourceCore=[];
  for(const name of coreNames){const file=path.join(lesson.directory,name),h=await hashFile(file);requireCondition(h===receipt.sourceHashes[name],'Public source core changed: '+name);sourceCore.push({name,path:file,sha256:h});}
  requireCondition(Number.isFinite(receipt.durationSeconds)&&receipt.durationSeconds>0&&Math.abs(receipt.durationSeconds-report.container.duration)<.001&&Number.isFinite(receipt.narrationDurationSeconds),'Invalid video duration');
  // The strictly read-only existing publisher additionally re-hashes all decoded
  // visual samples, original PNG pages, media and five inputs; checks timeline /
  // caption/SRT identity; and recreates expected sidecars without writing them.
  const strict=await runDry('publish_physics_full_lesson_video.mjs',[resolved.work]);
  requireCondition(strict.dryRun===true&&strict.status==='validated-not-published'&&strict.fullLessonVideoComplete===false&&strict.wouldCreate?.length===0,'Strict dry-run found missing outputs or unexpected mode');
  requireCondition(strict.videoSha256===receipt.videoSha256&&strict.scriptSha256===receipt.scriptSha256&&strict.automatedReportSha256===receipt.automatedReportSha256&&strict.visualReviewSha256===receipt.visualReviewSha256&&equal(strict.scopePages,pages)&&equal(strict.files,receipt.files),'Strict publisher independently reconstructed different deliverables');
  Object.assign(row,{status:'verified_published',completed:true,reason:'Actual published five-file set and all frozen/report/visual/source/media/decoded-frame bindings verified',receipt:receiptFile,hashes,publicFiles,sourceCore,pageCount:pages.length,durationSeconds:receipt.durationSeconds,narrationDurationSeconds:receipt.narrationDurationSeconds,segmentCount:spec.segments.length,visualReviewer:visual.reviewer,all11Checks:true,strictPublisherDryRunPassed:true});
 }catch(error){row.status='invalid';row.completed=false;row.reason=String(error.message);}
 rows.push(row);
}
const indexCheck=await runDry('update_full_dawu1_video_index.mjs',[root]);
const mismatches=[];
for(const row of rows){const entry=indexCheck.lessons.find(r=>r.lessonNo===row.lessonNo);if(!entry||row.completed!==(entry.status==='已完成')||(row.completed&&path.resolve(entry.receipt)!==path.resolve(row.receipt)))mismatches.push({lessonNo:row.lessonNo,independent:row.status,indexStatus:entry?.status,indexReason:entry?.reason});}
const complete=rows.filter(r=>r.completed),pending=rows.filter(r=>r.status==='pending'),invalid=rows.filter(r=>r.status==='invalid');
const allComplete=complete.length===16&&invalid.length===0&&pending.length===0&&mismatches.length===0;
const report={schemaVersion:1,auditor:'fullvideo_encoder-agent independent final-delivery verifier',startedAt,finishedAt:new Date().toISOString(),root,inventory:{path:inventoryFile,sha256:await hashFile(inventoryFile)},status:allComplete?'all_16_verified_published':invalid.length||mismatches.length?'attention_required':'incomplete_pending_production_or_publication',allComplete,totalLessons:16,completedLessons:complete.length,pendingLessons:pending.map(r=>r.lessonNo),invalidLessons:invalid.map(r=>r.lessonNo),totalVerifiedDurationSeconds:complete.reduce((s,r)=>s+r.durationSeconds,0),totalVerifiedNarrationSeconds:complete.reduce((s,r)=>s+r.narrationDurationSeconds,0),totalVerifiedPages:complete.reduce((s,r)=>s+r.pageCount,0),totalVerifiedSegments:complete.reduce((s,r)=>s+r.segmentCount,0),publicOutputFilesVerified:complete.length*5,indexDryRun:{completed:indexCheck.completed,total:indexCheck.total,publicIndexWritten:false,mismatches},lessons:rows,guarantees:{onlyNewPrivateAuditJSONWritten:true,publicWrites:0,inputModifications:0,workerStartsOrStops:0,ttsOrRemoteCalls:0,newVisualPassesWritten:0},limitations:'Checks exact file hashes and prior actual visual-review bindings. This is not fresh perceptual listening, not a new ASR candidate decision, and not semantic word-level caption alignment. Pending or invalid lessons are never counted complete.'};
// Prevent an output-parent junction from redirecting even this private JSON.
await fs.mkdir(path.dirname(destination),{recursive:true});
requireCondition(inside(rootReal,await fs.realpath(path.dirname(destination))),'Audit parent realpath escaped private root');
await fs.writeFile(destination,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({report:destination,status:report.status,allComplete,completed:complete.length,total:16,pending:report.pendingLessons,invalid:report.invalidLessons,indexMismatches:mismatches,totalDurationSeconds:report.totalVerifiedDurationSeconds,totalPages:report.totalVerifiedPages,publicOutputFilesVerified:report.publicOutputFilesVerified},null,2));
if(invalid.length||mismatches.length)process.exitCode=1;

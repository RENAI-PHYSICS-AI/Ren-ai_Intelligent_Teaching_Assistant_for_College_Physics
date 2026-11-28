// Plan/ASR-gated wrapper of the unchanged strict publisher. Default READ-ONLY.
// Never starts voice/ASR/encoding or manufactures review decisions.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,sha,hashFile,readJson,requireCondition,same,loadProductionPlan,assertPlanUnchanged} from './full_physics_production_plan.mjs';
import {QUALITY_NAME,verifyPublicationPreparation,validateStrictIdentity,compareReceiptToStrict,makeQualityGate,validateQualityGate,runStrictPublisher} from './full_physics_publication_gate.mjs';
const SELF=fileURLToPath(import.meta.url);
export function parsePublicationArguments(args){
 if(args.includes('--help'))return {help:true};
 requireCondition(args.every(a=>/^--root=.+$/.test(a)||/^--course=(dawu2|dawua|dawub)$/.test(a)||/^--lesson=\d+$/.test(a)||a==='--dry-run'||a==='--publish'),'invalid publication argument');
 for(const key of ['root','course','lesson'])requireCondition(args.filter(a=>a.startsWith('--'+key+'=')).length<=1,'duplicate --'+key);
 requireCondition(!(args.includes('--dry-run')&&args.includes('--publish')),'choose --dry-run or --publish, not both');
 const get=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3),root=get('root'),course=get('course'),lesson=Number(get('lesson'));
 requireCondition(root&&root===root.trim()&&!/[\u0000-\u001f]/u.test(root)&&course&&Number.isInteger(lesson)&&lesson>=1,'explicit root/course/lesson required');
 return {root:path.resolve(root),course,lesson,publish:args.includes('--publish')};
}
async function maybe(file){try{return await fs.readFile(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function alive(pid){requireCondition(Number.isInteger(pid)&&pid>0,'invalid publication lock PID');try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}}
async function acquire(file,context,lesson,token){
 const prior=await maybe(file);
 if(prior){const old=JSON.parse(prior);requireCondition(old.productionId===PRODUCTION_ID&&old.productionPlanSha256===context.planSha256&&old.courseId===lesson.courseId&&old.lessonNo===lesson.lessonNo,'old publication ownership plan/identity differs');requireCondition(!alive(old.pid),'another publisher still owns this lesson');await fs.rename(file,file+'.dead-'+Date.now()+'-'+crypto.randomBytes(6).toString('hex')+'.json');}
 await fs.writeFile(file,JSON.stringify({schemaVersion:1,productionId:PRODUCTION_ID,productionPlanSha256:context.planSha256,courseId:lesson.courseId,lessonNo:lesson.lessonNo,pid:process.pid,token,startedAt:new Date().toISOString()},null,2)+'\n',{flag:'wx'});
}
async function saveQuality(file,value){
 const existing=await maybe(file);if(existing){validateQualityGate(JSON.parse(existing),value);return {created:false,sha256:sha(existing)};}
 const staging=file+'.writing-'+crypto.randomBytes(12).toString('hex'),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');
 try{
  await fs.writeFile(staging,bytes,{flag:'wx'});
  try{await fs.link(staging,file);}catch(e){if(e.code!=='EEXIST')throw e;const current=await fs.readFile(file);validateQualityGate(JSON.parse(current),value);return {created:false,sha256:sha(current)};}
  return {created:true,sha256:sha(bytes)};
 }finally{try{await fs.unlink(staging);}catch(e){if(e.code!=='ENOENT')throw e;}}
}
export function comparePreparationBeforeAfter(a,b){
 for(const get of [x=>x.prepared.specSha256,x=>x.prepared.sourceReviewSha256,x=>x.voiceStateSha256,x=>x.asr.reportSha256,x=>x.asr.candidatesSha256,x=>x.independent.sha256,x=>x.strict.scriptSha256,x=>x.strict.automatedReportSha256,x=>x.strict.visualReviewSha256,x=>x.strict.videoSha256,x=>x.strict.files])requireCondition(same(get(a),get(b)),'publication preparation/review changed during commit');
}
export async function main(args=process.argv.slice(2)){
 const opts=parsePublicationArguments(args);
 if(opts.help){console.log('node tools/publish_full_physics_course_video.mjs --root=NEW_PRIVATE_ROOT --course=dawu2|dawua|dawub --lesson=N [--dry-run|--publish]\nDefault dry-run performs no writes and invokes original publisher with --dry-run only. --publish requires actual whole-video visual review AND independently authored full-coverage ASR/candidate review, then commits the original five-file set and post-publication quality receipt. Existing actual receipt bytes and public outputs are never overwritten on rerun. No worker, voice, encoding, ASR inference or review-pass creation.');return;}
 const context=await loadProductionPlan(opts.root),lesson=context.plan.lessons.find(l=>l.courseId===opts.course&&l.lessonNo===opts.lesson);
 requireCondition(lesson,'lesson not in exact immutable production plan');
 const receiptFile=path.join(lesson.workDirectory,'full_publication_receipt.json'),qualityFile=path.join(lesson.workDirectory,QUALITY_NAME);
 let ready=await verifyPublicationPreparation(context,lesson),existingBytes=await maybe(receiptFile),existing;
 if(existingBytes){existing=validateStrictIdentity(JSON.parse(existingBytes),lesson,ready.prepared.spec,{dryRun:false});compareReceiptToStrict(existing,ready.strict);}
 const existingQuality=await maybe(qualityFile);
 if(existingQuality){requireCondition(existingBytes,'quality gate exists without actual receipt');validateQualityGate(JSON.parse(existingQuality),makeQualityGate(context,lesson,ready,existing,sha(existingBytes)));}
 if(!opts.publish){
  console.log(JSON.stringify({status:'validated-not-published',dryRun:true,productionId:PRODUCTION_ID,planSha256:context.planSha256,courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,scopePages:lesson.scopePages,asrReviewedSegments:ready.asr.testedSegments,candidatesIndependentlyReviewed:ready.asr.candidateCount,existingActualReceiptUnchanged:!!existingBytes,qualityGatePresent:!!existingQuality,wouldCreateQualityGate:!existingQuality,wouldCreatePublicFiles:ready.strict.wouldCreate,completePublishedAndQualityVerified:!!existingBytes&&!!existingQuality,remoteCalls:0,publicationPerformed:false},null,2));return;
 }
 const lockFile=path.join(lesson.workDirectory,'publication.lock.json'),token=crypto.randomBytes(16).toString('hex');let own=false;
 try{
  await acquire(lockFile,context,lesson,token);own=true;
  await assertPlanUnchanged(context);
  // Recompute under ownership; preserve any actual receipt committed before
  // this publisher acquired its lock instead of rewriting its publishedAt.
  const before=ready;ready=await verifyPublicationPreparation(context,lesson);comparePreparationBeforeAfter(before,ready);
  existingBytes=await maybe(receiptFile);
  let receipt;
  if(existingBytes){receipt=validateStrictIdentity(JSON.parse(existingBytes),lesson,ready.prepared.spec,{dryRun:false});compareReceiptToStrict(receipt,ready.strict);}
  else{
   const actual=await runStrictPublisher(lesson.workDirectory,{dryRun:false});validateStrictIdentity(actual,lesson,ready.prepared.spec,{dryRun:false});
   existingBytes=await fs.readFile(receiptFile);receipt=validateStrictIdentity(JSON.parse(existingBytes),lesson,ready.prepared.spec,{dryRun:false});
   requireCondition(same(actual,receipt),'actual publisher output differs from saved receipt');
  }
  const after=await verifyPublicationPreparation(context,lesson);comparePreparationBeforeAfter(ready,after);compareReceiptToStrict(receipt,after.strict);
  const receiptHash=sha(existingBytes);requireCondition(await hashFile(receiptFile)===receiptHash,'actual publication receipt changed during quality check');
  const gate=makeQualityGate(context,lesson,after,receipt,receiptHash),saved=await saveQuality(qualityFile,gate);
  requireCondition(await hashFile(receiptFile)===receiptHash,'quality recording must not change actual publication receipt');
  console.log(JSON.stringify({status:'published_and_quality_verified',productionId:PRODUCTION_ID,courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,receipt:receiptFile,receiptSha256:receiptHash,existingReceiptBytesPreserved:!!existing,qualityGate:qualityFile,qualityGateSha256:saved.sha256,qualityGateCreated:saved.created,scopePages:lesson.scopePages,durationSeconds:receipt.durationSeconds,publicFiles:receipt.files,remoteCalls:0,pronunciationVerified:false},null,2));
 }finally{if(own){const lock=await readJson(lockFile);if(lock.pid===process.pid&&lock.token===token)await fs.unlink(lockFile);}}
}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

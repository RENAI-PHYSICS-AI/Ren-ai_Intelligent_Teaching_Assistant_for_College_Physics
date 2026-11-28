// Read-only publication checks for NEW Physics 2/A/B. Actual review records must
// be authored separately after examination. This module never manufactures one.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {PRODUCTION_ID,CORE_NAMES,sha,same,requireCondition,hashFile,readJson,inside,assertPlanUnchanged,lessonNarrationReadiness,verifyCompleteVoice,verifyVideoInputs,verifyAsrReport} from './full_physics_production_plan.mjs';

export const REVIEW_NAME='asr_review_full.json';
export const QUALITY_NAME='publication_quality_gate.json';
export const ACCEPTED_DECISIONS=['no_confirmed_tts_defect','accepted_asr_homophone','accepted_asr_recognition_error'];
const validSha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const text=s=>typeof s==='string'&&!!s.trim();
const exactPath=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
export function rejectNonemptyOrMalformedErrors(object,label){
 for(const key of ['errors','unresolvedErrors'])if(Object.hasOwn(object,key))requireCondition(Array.isArray(object[key])&&object[key].length===0,label+'.'+key+' must be an empty array, not an object/string or unresolved list');
}

export function validateAsrReviewShape(review,{context,lesson,spec,asr}){
 const expectedIds=spec.segments.map(s=>s.id);
 requireCondition(review.schemaVersion===1&&review.productionId===PRODUCTION_ID&&review.productionPlanSha256===context.planSha256,'independent ASR review production/plan binding differs');
 requireCondition(review.courseId===lesson.courseId&&review.course===lesson.course&&review.lessonNo===lesson.lessonNo&&same(review.scopePages,lesson.scopePages),'independent ASR review course/lesson/pages differ');
 requireCondition(review.passed===true&&text(review.reviewer)&&text(review.reviewedAt)&&Number.isFinite(Date.parse(review.reviewedAt))&&review.allSegmentsCoverageReviewed===true,'independent whole-coverage review is missing/not approved');
 requireCondition(review.specSha256===asr.specSha256&&review.asrReportSha256===asr.reportSha256&&review.asrCandidatesSha256===asr.candidatesSha256,'independent review is not bound to current frozen script/base ASR/candidates');
 requireCondition(same(review.segmentIds,expectedIds)&&same(review.candidateSegmentIds,asr.candidateSegmentIds),'independent ASR review must cover exact ordered frozen IDs and exact candidate IDs');
 requireCondition(Array.isArray(review.unresolvedErrors),'independent ASR review needs explicit unresolvedErrors:[]');rejectNonemptyOrMalformedErrors(review,'independent ASR review');
 requireCondition(review.pronunciationVerified===false&&review.captionSemanticAlignmentVerified===false&&text(review.note)&&/ASR|识别|语音识别/u.test(review.note)&&/非听审|不(?:是|代表|等于|表示).*听审|未逐句听审|尚未逐句听审/u.test(review.note),'review note must explicitly distinguish ASR/byte coverage from perceptual listening');
 requireCondition(Array.isArray(review.coverageEvidence)&&review.coverageEvidence.length>0,'zero-candidate lessons still require actual coverage evidence');
 requireCondition(Array.isArray(review.decisions)&&same(review.decisions.map(d=>d.segmentId),asr.candidateSegmentIds),'one ordered explicit decision required for every candidate; no foreign/duplicate decision');
 const evidenceShape=e=>requireCondition(e&&typeof e.path==='string'&&path.isAbsolute(e.path)&&validSha(e.sha256),'invalid review evidence file/hash');
 for(const e of review.coverageEvidence)evidenceShape(e);
 for(const d of review.decisions){
  requireCondition(ACCEPTED_DECISIONS.includes(d.decision)&&text(d.basis),'candidate lacks an accepted explicit evidence-based decision');rejectNonemptyOrMalformedErrors(d,'candidate '+d.segmentId);
  requireCondition(Array.isArray(d.evidence)&&d.evidence.length>0,'candidate decision needs real evidence files');
  for(const e of d.evidence)evidenceShape(e);
 }
 return review;
}

async function evidenceFile(context,e){
 const st=await fs.lstat(e.path),real=await fs.realpath(e.path);
 requireCondition(st.isFile()&&!st.isSymbolicLink()&&inside(context.rootReal,real),'review evidence must be a regular file within this new production root');
 requireCondition(await hashFile(real)===e.sha256,'review evidence file changed: '+e.path);
 return real;
}
export async function verifyIndependentAsrReview(context,lesson,spec,asr){
 const file=path.join(lesson.workDirectory,REVIEW_NAME),stat=await fs.lstat(file);
 requireCondition(stat.isFile()&&!stat.isSymbolicLink()&&inside(context.rootReal,await fs.realpath(file)),'independent review must be an in-root regular file');
 const bytes=await fs.readFile(file),review=validateAsrReviewShape(JSON.parse(bytes),{context,lesson,spec,asr});
 const coverage=[];for(const e of review.coverageEvidence)coverage.push(await evidenceFile(context,e));
 requireCondition(coverage.includes(await fs.realpath(asr.report)),'coverage evidence must include the actual complete local ASR report');
 const decisionEvidence=[];
 for(const d of review.decisions){
  const actual=[];for(const e of d.evidence)actual.push(await evidenceFile(context,e));
  requireCondition(actual.includes(await fs.realpath(path.join(lesson.workDirectory,'local_asr',d.segmentId+'.json'))),'candidate decision must bind its actual per-segment base ASR result');
  decisionEvidence.push({segmentId:d.segmentId,decision:d.decision,evidence:d.evidence});
 }
 return {file,sha256:sha(bytes),review,coverageEvidence:review.coverageEvidence,decisionEvidence};
}

export async function runStrictPublisher(work,{dryRun=true}={}){
 return new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[path.resolve('tools/publish_physics_full_lesson_video.mjs'),work,...(dryRun?['--dry-run']:[])],{cwd:process.cwd(),windowsHide:true,stdio:['ignore','pipe','pipe']});
  let output='',errors='';
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
  child.stdout.on('data',b=>{output+=b;if(output.length>10e6)child.kill();});child.stderr.on('data',b=>{errors+=b;if(errors.length>2e6)child.kill();});
  child.once('error',reject);child.once('close',code=>{if(code!==0)return reject(Error(`Strict original publisher ${dryRun?'--dry-run':'actual publication'} failed (${code}): ${errors.slice(-6000)}`));try{resolve(JSON.parse(output));}catch(e){reject(Error('Strict publisher returned invalid JSON: '+e.message));}});
 });
}

export function validateStrictIdentity(strict,lesson,spec,{dryRun}){
 requireCondition(strict.course===lesson.course&&strict.lessonNo===lesson.lessonNo&&strict.lessonTitle===lesson.title&&strict.outputStem===spec.outputStem&&exactPath(strict.target,path.join(lesson.sourceDirectory,'教学视频')),'strict publisher identity escaped exact plan course/lesson');
 requireCondition(same(strict.scopePages,lesson.scopePages)&&same(strict.visualReviewPages,lesson.scopePages)&&strict.allSourcePagesCovered===true&&strict.originalCoursewareUnchanged===true,'strict full-page/source/visual coverage differs');
 requireCondition(dryRun?strict.status==='validated-not-published'&&strict.dryRun===true&&strict.fullLessonVideoComplete===false:strict.status==='published'&&strict.fullLessonVideoComplete===true,'strict publisher mode is not requested mode');
 const names=[spec.outputStem+'.mp4',spec.outputStem+'_配音.wav',spec.outputStem+'_字幕.srt',spec.outputStem+'_口播稿.md',spec.outputStem+'_章节时间表.md'].sort();
 requireCondition(Array.isArray(strict.files)&&strict.files.length===5&&same(strict.files.map(f=>path.basename(f.path)).sort(),names),'strict publication five-file set differs');
 for(const f of strict.files)requireCondition(typeof f.path==='string'&&path.isAbsolute(f.path)&&path.dirname(path.resolve(f.path))===path.resolve(strict.target)&&validSha(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'publication file escaped exact lesson or invalid hash/size');
 for(const name of CORE_NAMES)requireCondition(strict.sourceHashes?.[name]===lesson.sourceHashes[name].sha256,'strict source baseline differs from original fixed plan');
 for(const key of ['sourceBaselineSha256','scriptSha256','automatedReportSha256','visualReviewSha256','videoSha256'])requireCondition(validSha(strict[key]),'strict publisher lacks hash binding: '+key);
 return strict;
}
export function compareReceiptToStrict(receipt,strict){
 requireCondition(receipt.status==='published'&&receipt.fullLessonVideoComplete===true,'saved receipt is not an actual publication');
 for(const key of ['course','lessonNo','lessonTitle','outputStem','scopePages','allSourcePagesCovered','originalCoursewareUnchanged','narrationDurationSeconds','durationSeconds','target','chapters','files','sourceHashes','sourceBaselineSha256','scriptSha256','automatedReportSha256','visualReviewSha256','videoSha256','visualReviewPages'])requireCondition(same(receipt[key],strict[key]),'saved actual receipt differs from strict reconstruction: '+key);
 requireCondition(strict.wouldCreate?.length===0,'an existing receipt cannot approve missing actual public files');
}

export async function verifyPublicationPreparation(context,lesson){
 const prepared=await lessonNarrationReadiness(context,lesson);requireCondition(prepared.ready,'frozen narration and actual page review are not ready');
 for(const [name,r]of [['frozen narration',prepared.review],['actual source review',prepared.source]]){
  rejectNonemptyOrMalformedErrors(r,name);for(const p of r.pages||[])rejectNonemptyOrMalformedErrors(p,name+' page '+p.page);
 }
 const voice=await verifyCompleteVoice(context,lesson,prepared.spec);requireCondition(voice.ready,'complete immutable source WAV coverage not ready');
 const inputs=await verifyVideoInputs(context,lesson,prepared.spec);requireCondition(inputs.ready,'full page/voice/caption/media inputs not ready');
 const asr=await verifyAsrReport(context,lesson,prepared.spec);asr.specSha256=prepared.specSha256;
 const independent=await verifyIndependentAsrReview(context,lesson,prepared.spec,asr);
 const strict=validateStrictIdentity(await runStrictPublisher(lesson.workDirectory),lesson,prepared.spec,{dryRun:true});
 requireCondition(strict.scriptSha256===prepared.specSha256,'strict video script differs from independently reviewed script');
 await assertPlanUnchanged(context);
 return {prepared,voice,inputs,asr,independent,strict,voiceStateSha256:await hashFile(path.join(lesson.workDirectory,'voice_state.json'))};
}

export function makeQualityGate(context,lesson,ready,receipt,receiptSha256){
 return {schemaVersion:1,productionId:PRODUCTION_ID,productionPlanSha256:context.planSha256,status:'passed_after_actual_publication',passed:true,checkedAt:new Date().toISOString(),courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,scopePages:lesson.scopePages,segmentIds:ready.prepared.spec.segments.map(s=>s.id),candidateSegmentIds:ready.asr.candidateSegmentIds,receiptPath:path.join(lesson.workDirectory,'full_publication_receipt.json'),receiptSha256,specSha256:ready.prepared.specSha256,voiceStateSha256:ready.voiceStateSha256,asrReviewPath:ready.independent.file,asrReviewSha256:ready.independent.sha256,asrReportSha256:ready.asr.reportSha256,asrCandidatesSha256:ready.asr.candidatesSha256,automatedReportSha256:receipt.automatedReportSha256,visualReviewSha256:receipt.visualReviewSha256,sourceBaselineSha256:receipt.sourceBaselineSha256,sourceHashes:receipt.sourceHashes,videoSha256:receipt.videoSha256,reviewer:ready.independent.review.reviewer,allSegmentsCoverageReviewed:true,allCandidatesIndependentlyDecided:true,actualWholeVideoVisualReviewBound:true,strictPublisherDryRunPassed:true,publicFiveFileHashesVerified:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,limitations:'Complete ASR/script/WAV byte coverage and independent candidate review are not perceptual listening. 配音尚未逐句听审，字幕逐词语义对齐尚未核验。'};
}

export function validateQualityGate(gate,expected){
 requireCondition(gate.schemaVersion===1&&gate.productionId===PRODUCTION_ID&&gate.status==='passed_after_actual_publication'&&gate.passed===true&&typeof gate.checkedAt==='string'&&Number.isFinite(Date.parse(gate.checkedAt)),'actual post-publication quality gate missing/invalid');
 for(const [key,value]of Object.entries(expected))if(!['checkedAt','limitations'].includes(key))requireCondition(same(gate[key],value),'publication quality binding changed: '+key);
 return gate;
}

export async function verifyPublishedLesson(context,lesson){
 const ready=await verifyPublicationPreparation(context,lesson),receiptPath=path.join(lesson.workDirectory,'full_publication_receipt.json');
 const stat=await fs.lstat(receiptPath);requireCondition(stat.isFile()&&!stat.isSymbolicLink(),'actual receipt must be a regular file');
 const receiptBytes=await fs.readFile(receiptPath),receipt=validateStrictIdentity(JSON.parse(receiptBytes),lesson,ready.prepared.spec,{dryRun:false});
 compareReceiptToStrict(receipt,ready.strict);
 const expected=makeQualityGate(context,lesson,ready,receipt,sha(receiptBytes));
 const qualityPath=path.join(lesson.workDirectory,QUALITY_NAME),qstat=await fs.lstat(qualityPath);requireCondition(qstat.isFile()&&!qstat.isSymbolicLink(),'quality gate must be a regular file');
 const qualityBytes=await fs.readFile(qualityPath),quality=validateQualityGate(JSON.parse(qualityBytes),expected);
 await assertPlanUnchanged(context);
 return {ready,receipt,receiptPath,receiptSha256:sha(receiptBytes),quality,qualityPath,qualitySha256:sha(qualityBytes)};
}

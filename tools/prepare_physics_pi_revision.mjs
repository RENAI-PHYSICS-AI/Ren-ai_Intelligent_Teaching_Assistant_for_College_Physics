// Separate, immutable, LOCAL-ONLY pronunciation revision. No worker, network,
// TTS, audio reuse, encoding, ASR, public writes or source courseware changes.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
 PRODUCTION_ID,PUBLIC_ROOT,COURSES,CORE_NAMES,sha,same,inside,hashFile,
 requireCondition as gate,loadProductionPlan,validatePlanShape,
 validateNarrationBundle,lessonNarrationReadiness,
} from './full_physics_production_plan.mjs';

export const OLD_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_20261024');
export const PI_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const OLD_PLAN_SHA='c8f76a814d1c360da57699b35f9bd20f248ef5ef55835cd3ab48bcd305c27599';
export const PI_POLICY=Object.freeze({from:'圆周率',to:'派',replacement:'literal-replaceAll'});
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const clone=o=>structuredClone(o);
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const nonempty=s=>typeof s==='string'&&!!s.trim();
const count=s=>s.split(PI_POLICY.from).length-1;
const replace=s=>s.replaceAll(PI_POLICY.from,PI_POLICY.to);
const nonwhite=s=>[...s.replace(/\s/gu,'')].length;

export function requireEmptyErrors(object,label){
 gate(object&&typeof object==='object',label+' must be an object');
 for(const key of ['errors','unresolvedErrors'])gate(object[key]===undefined||(Array.isArray(object[key])&&object[key].length===0),label+'.'+key+' must be absent or an empty array');
 gate(object.passed!==false,label+' explicitly failed');
}

export function createPiPlan(oldContext){
 gate(at(oldContext.root,OLD_ROOT)&&oldContext.planSha256===OLD_PLAN_SHA,'pi revision requires exact pinned original plan');
 validatePlanShape(oldContext.plan,OLD_ROOT);
 gate(oldContext.plan.pronunciationRevision===undefined,'original plan is already a derived pronunciation revision');
 const plan=clone(oldContext.plan);
 plan.inventory.path=path.join(PI_ROOT,'course_inventory.json');
 for(const c of plan.courses)c.workDirectory=path.join(PI_ROOT,c.id);
 for(const l of plan.lessons){
  const stem=`lesson${String(l.lessonNo).padStart(2,'0')}`;
  l.workDirectory=path.join(PI_ROOT,l.courseId,stem);
  l.reviewedNarrationFile=path.join(PI_ROOT,'reviewed_narration',l.courseId,stem+'.json');
 }
 plan.pronunciationRevision={schemaVersion:1,policy:clone(PI_POLICY),oldRoot:OLD_ROOT,oldProductionPlanPath:path.join(OLD_ROOT,'production_plan.json'),oldProductionPlanSha256:OLD_PLAN_SHA,approval:'user-requested-pi-pronunciation'};
 validatePlanShape(plan,PI_ROOT);
 return plan;
}

export function validatePiPlan(oldContext,newContext){
 gate(at(newContext.root,PI_ROOT),'pi destination is not the fixed separate root');
 const expected=bytes(createPiPlan(oldContext));
 gate(newContext.planSha256===sha(expected)&&same(newContext.plan,JSON.parse(expected)),'derived plan is not the exact private-path-only clone plus policy');
 gate(newContext.plan.productionId===PRODUCTION_ID&&same(newContext.plan.voiceProfile,oldContext.plan.voiceProfile),'approved production/voice changed');
 return expected;
}

function validateStrictOldBundle(context,l,bundle){
 const {spec,review,source}=bundle;
 requireEmptyErrors(review,'old narration review');requireEmptyErrors(source,'old source review');
 gate(review.productionPlanSha256===context.planSha256&&at(review.sourceReviewFile,l.reviewedNarrationFile),'old narration review has wrong plan/source-review path');
 gate(review.allPagesActuallyRead===true&&review.questionAnswerPageBoundariesPreserved===true&&Array.isArray(review.pages)&&same(review.pages.map(p=>p.page),l.scopePages),'old narration review lacks actual reading/page boundaries');
 gate(source.pronunciationRevision===undefined&&review.pronunciationRevision===undefined,'old bundle already has pronunciation revision provenance');
 for(const [i,p]of source.pages.entries()){
  const r=review.pages[i],parts=spec.segments.filter(s=>s.page===p.page);
  requireEmptyErrors(p,'old source page '+p.page);requireEmptyErrors(r,'old narration page '+p.page);
  gate(r.title===p.title&&r.role===p.role&&r.sourceNarrationSha256===p.sourceNarrationSha256&&r.completeReviewedTextPreserved===true&&r.spokenTextSha256===sha(Buffer.from(p.spokenText))&&same(r.segmentIds,parts.map(s=>s.id))&&same(r.changes,p.changes),'old per-page narration review differs');
  gate(!/\p{L}/u.test(p.spokenText.replace(/\p{Script=Han}/gu,''))&&!/[\p{N}\p{Sm}°_\\^<>]/u.test(p.spokenText)&&!(/<!--|教师操作|不朗读|史实资料|让学生/.test(p.spokenText)),'old speech is not normalized Chinese');
  // Literal replacements cannot silently miss a word split across boundaries.
  gate(parts.reduce((n,s)=>n+count(s.spokenText),0)===count(p.spokenText),'pi word crosses a segment boundary on page '+p.page);
 }
 gate(review.maximumSegmentCharacters===Math.max(...spec.segments.map(s=>nonwhite(s.spokenText))),'old maximum segment character audit differs');
}

export function validatePiDelta(l,bundle,delta,rawHashes){
 requireEmptyErrors(delta,'pi delta review');
 gate(delta.schemaVersion===1&&same(delta.policy,PI_POLICY)&&delta.courseId===l.courseId&&delta.course===l.course&&delta.lessonNo===l.lessonNo&&same(delta.scopePages,l.scopePages),'delta course/policy/page scope differs');
 gate(delta.passed===true&&delta.allChangedPagesActuallyRead===true&&nonempty(delta.reviewer)&&nonempty(delta.limitations),'real human changed-page delta reading approval missing');
 gate(delta.oldSpecSha256===rawHashes.specSha256&&delta.oldSourceReviewSha256===rawHashes.sourceReviewSha256&&delta.oldNarrationReviewSha256===rawHashes.narrationReviewSha256,'delta is not bound to exact raw old spec/reviews');
 const changedPages=bundle.source.pages.filter(p=>count(p.spokenText)>0).map(p=>p.page);
 const changedSegments=bundle.spec.segments.filter(s=>count(s.spokenText)>0).map(s=>s.id);
 gate(same(delta.changedPages,changedPages)&&same(delta.changedSegments,changedSegments),'delta omitted/added/reordered changed page/segment');
 gate(Array.isArray(delta.pages)&&same(delta.pages.map(p=>p.page),l.scopePages),'delta must account for every page, including unchanged pages');
 for(const [i,p]of bundle.source.pages.entries()){
  const d=delta.pages[i],changed=count(p.spokenText)>0;
  requireEmptyErrors(d,'delta page '+p.page);
  gate(d.oldSpokenTextSha256===sha(Buffer.from(p.spokenText))&&d.newSpokenTextSha256===sha(Buffer.from(replace(p.spokenText)))&&d.changed===changed,'delta page speech hashes/flag differ');
  gate(d.allDeltaTextActuallyRead===changed,'delta actual-reading flags must describe changed text only');
 }
 return {changedPages,changedSegments,occurrences:bundle.spec.segments.reduce((n,s)=>n+count(s.spokenText),0)};
}

// Pure deterministic transform: no reads/writes, preserving original IDs and
// segment boundaries. It deliberately does NOT call splitExact().
export function buildPiBundle(oldContext,oldLesson,newContext,newLesson,oldFiles,deltaBytes,deltaFile){
 validatePiPlan(oldContext,newContext);
 gate(same(oldContext.plan.lessons.find(l=>l.courseId===oldLesson.courseId&&l.lessonNo===oldLesson.lessonNo),oldLesson)&&same(newContext.plan.lessons.find(l=>l.courseId===newLesson.courseId&&l.lessonNo===newLesson.lessonNo),newLesson),'lesson is not the exact record in its immutable plan');
 gate(oldLesson.courseId===newLesson.courseId&&oldLesson.lessonNo===newLesson.lessonNo&&oldLesson.course===newLesson.course&&oldLesson.title===newLesson.title&&same(oldLesson.scopePages,newLesson.scopePages)&&same(oldLesson.sourceHashes,newLesson.sourceHashes),'old/new exact lesson/source identity differs');
 const expectedDelta=path.join(OLD_ROOT,'pi_revision_reviews',oldLesson.courseId,`lesson${String(oldLesson.lessonNo).padStart(2,'0')}.json`);
 gate(at(deltaFile,expectedDelta),'delta review is not exact fixed old-root course/lesson file');
 const bundle=validateNarrationBundle(oldContext,oldLesson,oldFiles.spec,oldFiles.narrationReview,oldFiles.sourceReview);
 validateStrictOldBundle(oldContext,oldLesson,bundle);
 const rawHashes={specSha256:sha(oldFiles.spec),narrationReviewSha256:sha(oldFiles.narrationReview),sourceReviewSha256:sha(oldFiles.sourceReview)};
 const delta=JSON.parse(deltaBytes),deltaInfo=validatePiDelta(oldLesson,bundle,delta,rawHashes);
 const provenance={schemaVersion:1,policy:clone(PI_POLICY),oldRoot:OLD_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,oldSpecSha256:rawHashes.specSha256,oldSourceReviewSha256:rawHashes.sourceReviewSha256,oldNarrationReviewSha256:rawHashes.narrationReviewSha256,deltaReviewFile:deltaFile,deltaReviewSha256:sha(deltaBytes),deltaReviewer:delta.reviewer,...deltaInfo,originalFullPageReadingPreserved:true,changedTextDeltaActuallyRead:true,newFullPageRereadClaimed:false,listeningClaimed:false,limitations:'保留旧版本逐页全文实际文本审读；本修订仅对已人工实读批准的圆周率到派的文字差异进行确定性替换，不声称重新全文审读、听审或画面通过。'};
 const spec=clone(bundle.spec),source=clone(bundle.source),review=clone(bundle.review);
 for(const s of spec.segments){s.spokenText=replace(s.spokenText);s.captionText=replace(s.captionText);gate(s.captionText===s.spokenText&&!s.spokenText.includes(PI_POLICY.from)&&nonwhite(s.spokenText)>0&&nonwhite(s.spokenText)<=100,'new speech/caption/character limit differs');}
 for(const p of source.pages){
  p.spokenText=replace(p.spokenText);
  gate(spec.segments.filter(s=>s.page===p.page).map(s=>s.spokenText).join('')===p.spokenText,'new per-page speech is not exact transformed source');
 }
 source.pronunciationRevision=clone(provenance);
 const specBytes=bytes(spec),sourceBytes=bytes(source);
 review.specSha256=sha(specBytes);review.sourceReviewSha256=sha(sourceBytes);
 review.sourceReviewFile=newLesson.reviewedNarrationFile;review.productionPlanSha256=newContext.planSha256;
 review.maximumSegmentCharacters=Math.max(...spec.segments.map(s=>nonwhite(s.spokenText)));
 for(const p of review.pages)p.spokenTextSha256=sha(Buffer.from(source.pages.find(s=>s.page===p.page).spokenText));
 review.pronunciationRevision=clone(provenance);
 const reviewBytes=bytes(review);
 validateNarrationBundle(newContext,newLesson,specBytes,reviewBytes,sourceBytes);
 gate(same(spec.segments.map(s=>s.id),bundle.spec.segments.map(s=>s.id))&&spec.segments.length===bundle.spec.segments.length,'original segment IDs/boundaries changed');
 return {spec:specBytes,narrationReview:reviewBytes,sourceReview:sourceBytes,provenance};
}

async function readPrivateRegular(root,file){
 const st=await fs.lstat(file),realRoot=await fs.realpath(root),real=await fs.realpath(file);
 gate(st.isFile()&&!st.isSymbolicLink()&&inside(realRoot,real),'private input escaped root/regular-file gate: '+file);
 return fs.readFile(file);
}

async function ensurePhysicalDirectory(root,dir){
 gate(path.resolve(dir)===path.resolve(root)||inside(root,dir),'output directory escaped private root');
 const rootParent=path.dirname(root),expectedRoot=path.join(await fs.realpath(rootParent),path.basename(root));
 try{await fs.mkdir(root);}catch(e){if(e.code!=='EEXIST')throw e;}
 const rootStat=await fs.lstat(root),realRoot=await fs.realpath(root);
 gate(rootStat.isDirectory()&&!rootStat.isSymbolicLink()&&realRoot===expectedRoot,'private output root is a symlink/junction/foreign directory');
 const relative=path.relative(root,dir);let current=root;
 for(const part of relative?relative.split(path.sep):[]){
  current=path.join(current,part);try{await fs.mkdir(current);}catch(e){if(e.code!=='EEXIST')throw e;}
  const st=await fs.lstat(current);gate(st.isDirectory()&&!st.isSymbolicLink()&&inside(realRoot,await fs.realpath(current)),'private output parent escaped root');
 }
}

// Exclusive generated-artifact writes, with all collisions checked BEFORE any
// output bytes are written. Safe to rerun only when bytes are identical.
export async function writeExclusivePrivateFiles(root,outputs){
 gate(Array.isArray(outputs)&&outputs.length>0,'no private output files');
 for(const [file,content]of outputs){gate(inside(root,file)&&Buffer.isBuffer(content),'invalid generated private output');await ensurePhysicalDirectory(root,path.dirname(file));}
 for(const [file,content]of outputs){
  try{const existing=await readPrivateRegular(root,file);gate(existing.equals(content),'immutable output differs: '+file);}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 for(const [file,content]of outputs){
  try{await fs.writeFile(file,content,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||!(await readPrivateRegular(root,file)).equals(content))throw e;}
 }
}

async function verifyAllOriginalSources(context){
 const realPublic=await fs.realpath(PUBLIC_ROOT);
 for(const l of context.plan.lessons){
  const realLesson=await fs.realpath(l.sourceDirectory);gate(inside(realPublic,realLesson),'original source escaped public root');
  for(const name of CORE_NAMES){
   const f=l.sourceHashes[name],st=await fs.lstat(f.path);
   gate(st.isFile()&&!st.isSymbolicLink()&&path.dirname(await fs.realpath(f.path))===realLesson&&await hashFile(f.path)===f.sha256,'original source changed/escaped: '+f.path);
  }
  const md=await fs.readFile(l.sourceHashes['lesson.md'].path,'utf8');
  gate(same([...md.matchAll(/<!--\s*slide:\s*(\d+)\s*;/g)].map(m=>Number(m[1])),l.scopePages),'original Markdown page scope changed');
 }
}

export function parsePiArguments(args){
 gate(args.length>0,'Use --init OR --course=ID --lesson=N; fixed roots only');
 if(args.length===1&&args[0]==='--init')return {init:true};
 gate(args.length===2,'exactly --course and --lesson required');
 const course=args.find(a=>a.startsWith('--course='))?.slice(9),lessonText=args.find(a=>a.startsWith('--lesson='))?.slice(9),lessonNo=Number(lessonText),c=COURSES.find(c=>c.id===course);
 gate(c&&/^(?:[1-9]|1[0-9]|20)$/.test(lessonText||'')&&lessonNo<=c.lessonCount,'invalid fixed course/lesson or extra option');
 return {init:false,courseId:course,lessonNo};
}

export async function main(args=process.argv.slice(2)){
 const options=parsePiArguments(args),oldContext=await loadProductionPlan(OLD_ROOT);
 gate(oldContext.planSha256===OLD_PLAN_SHA,'original raw production plan no longer pinned');
 const expectedPlan=createPiPlan(oldContext),expectedPlanBytes=bytes(expectedPlan);
 if(options.init){
  await verifyAllOriginalSources(oldContext);
  const inventoryBytes=await readPrivateRegular(OLD_ROOT,oldContext.plan.inventory.path);
  gate(sha(inventoryBytes)===oldContext.plan.inventory.sha256,'old inventory changed');
  await writeExclusivePrivateFiles(PI_ROOT,[[path.join(PI_ROOT,'course_inventory.json'),inventoryBytes],[path.join(PI_ROOT,'production_plan.json'),expectedPlanBytes]]);
  console.log(JSON.stringify({initialized:true,root:PI_ROOT,planSha256:sha(expectedPlanBytes),lessons:56,remoteCalls:0,ttsCalls:0,publicWrites:0}));return;
 }
 const newContext=await loadProductionPlan(PI_ROOT);validatePiPlan(oldContext,newContext);
 const select=(c)=>c.plan.lessons.find(l=>l.courseId===options.courseId&&l.lessonNo===options.lessonNo),oldLesson=select(oldContext),newLesson=select(newContext);
 const ready=await lessonNarrationReadiness(oldContext,oldLesson);gate(ready.ready,'old complete reviewed script unavailable');
 const files={spec:await readPrivateRegular(OLD_ROOT,path.join(oldLesson.workDirectory,'script.json')),narrationReview:await readPrivateRegular(OLD_ROOT,path.join(oldLesson.workDirectory,'narration_review.json')),sourceReview:await readPrivateRegular(OLD_ROOT,oldLesson.reviewedNarrationFile)};
 const deltaFile=path.join(OLD_ROOT,'pi_revision_reviews',options.courseId,`lesson${String(options.lessonNo).padStart(2,'0')}.json`),deltaBytes=await readPrivateRegular(OLD_ROOT,deltaFile);
 const result=buildPiBundle(oldContext,oldLesson,newContext,newLesson,files,deltaBytes,deltaFile);
 gate(await hashFile(oldContext.planFile)===oldContext.planSha256&&await hashFile(newContext.planFile)===newContext.planSha256,'production plan changed during preparation');
 await writeExclusivePrivateFiles(PI_ROOT,[[newLesson.reviewedNarrationFile,result.sourceReview],[path.join(newLesson.workDirectory,'script.json'),result.spec],[path.join(newLesson.workDirectory,'narration_review.json'),result.narrationReview]]);
 console.log(JSON.stringify({prepared:true,courseId:options.courseId,lessonNo:options.lessonNo,sourceReviewSha256:sha(result.sourceReview),specSha256:sha(result.spec),narrationReviewSha256:sha(result.narrationReview),changedPages:result.provenance.changedPages,changedSegments:result.provenance.changedSegments,occurrences:result.provenance.occurrences,remoteCalls:0,ttsCalls:0,publicWrites:0}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();

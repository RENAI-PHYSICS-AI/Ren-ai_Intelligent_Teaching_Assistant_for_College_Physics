// Separate A02/p13 release gate. No review/ASR/listening decision or media is
// authored here. Default preparation is zero-write; actual mutations require
// the unique named wrapper and a separate explicit accept/publish action.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PUBLIC_ROOT,REQUIRED_VIDEO_CHECKS,sha,same,inside,lessonNarrationReadiness,verifyCompleteVoice,verifyVideoInputs} from './full_physics_production_plan.mjs';
import {QUALITY_NAME,validateStrictIdentity,compareReceiptToStrict,runStrictPublisher,rejectNonemptyOrMalformedErrors} from './full_physics_publication_gate.mjs';
import {readExactFile,EVIDENCE_ROOT,physicalRoot} from './prepare_physics_layout_revision.mjs';
import {classifyExactSentinelPair,originalMainAsset} from './full_physics_layout_publication_gate.mjs';
import {PI_ROOT,BASE_ROOT,NEW_ROOT,AMENDMENT_ID,BASE_PLAN_SHA,NEW_PLAN_SHA,MANIFEST_SHA,SELECTION_SHA,RAW_SPEC_SHA,FUTURE_PDF_SHA,RECEIPT_NAME,loadCommittedA02AudioContext,verifyImportedA02Audio} from './reuse_physics_a02p13_audio.mjs';
import {ASR_AMENDMENT_CERTIFICATE_NAME,verifyA02AsrInheritance} from './physics_a02p13_asr_inheritance.mjs';

export {QUALITY_NAME};
export const RESOLUTION_NAME='a02p13_visual_resolution.json';
export const ACCEPTANCE_NAME='a02p13_visual_acceptance.json';
export const ARCHIVED_SENTINEL_NAME='archived_amendment_sentinel.json';
export const WORK=path.join(NEW_ROOT,'dawua','lesson02');
export const NAMED_WRAPPER=path.resolve('tools/publish_full_physics_course_video.mjs');
const SELF=fileURLToPath(import.meta.url),PI_WORK=path.join(PI_ROOT,'dawua','lesson02'),BASE_WORK=path.join(BASE_ROOT,'dawua','lesson02');
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),ref=(p,h)=>({path:p,sha256:h}),clone=x=>structuredClone(x);
const need=(v,m)=>{if(!v)throw Error('A02/p13 publication gate: '+m);};
const hash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/u.test(h);
const text=s=>typeof s==='string'&&s.trim().length>0;
const absolute=s=>typeof s==='string'&&s===s.trim()&&!/[\u0000-\u001f]/u.test(s)&&path.isAbsolute(s);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const validRef=r=>r&&absolute(r.path)&&hash(r.sha256);
const validTime=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
const noErrors=(o,label)=>{need(o?.passed!==false&&Array.isArray(o.unresolvedErrors),label+' requires no explicit failure and unresolvedErrors:[]');rejectNonemptyOrMalformedErrors(o,label);};
export const DEPENDENCIES=Object.freeze({
 'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04',
 'full_physics_publication_gate.mjs':'1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'prepare_physics_a02p13_amendment.mjs':'ec2f04b44a3a85d7015c80f9987d2f33f7669b68fcd4e9673b983d6b99c55791',
 'reuse_physics_a02p13_audio.mjs':'1f882b41242e7d554d52b095f5fca3b916d22d0d3aa6d8095dd5aba7157885d3',
 'physics_a02p13_asr_inheritance.mjs':'25a8dca812f83981919524ff96475f0266af89c1b3320ab3cb653f874ae97779',
 'publish_physics_full_lesson_video.mjs':'a8feed14c7b9e06e22ca17c13298107fe08e3bc24042fcffbcb57d9194967945',
});
const TARGETS=Object.freeze([13,28]);
const HOLD_PINS=Object.freeze([
 [path.join(BASE_WORK,'visual_review_hold.json'),'2a662350df57fcf011542e887de3e3d5e5acb295d046686ba9f407d5c20494a8'],
 [path.join(PI_WORK,'visual_review_hold.json'),'055d145f08431c32db1302c4bd3a03412198e8661e1bcdcbf11023651a634536'],
 [path.join(BASE_WORK,'additional_visual_hold_p013.json'),'3ac6734c494726f2206d3e296250f099f46327fb771f4c1f58b4eb7d449e8909'],
 [path.join(BASE_WORK,'inherited_issues','layout_revision_hold_seed.json'),'03c4d2bbeb17620ffe1ba677ce0520c4a80b0f8d349a5132a0815e92ebfc81de'],
 [path.join(BASE_WORK,'inherited_issues','pi_visual_review_hold.json'),'055d145f08431c32db1302c4bd3a03412198e8661e1bcdcbf11023651a634536'],
]);
const OLD_PPT_QUALIFICATION=ref(path.join(EVIDENCE_ROOT,'probes/eight_page_span_qualification.json'),'605a24726739a727aeaff38e4e6df3ca60c61a0e732682350b8e4aa631070a3a');
const ORIGINAL_PPT_PINS=Object.freeze({
 13:ref(path.join(EVIDENCE_ROOT,'amendments/A02_p013_20261025/probes/current-baseline-001/A02-p013/picture-01-variant-01-original.svg'),'8265597c4414c37a81e2c7dcc7cbc2003f2153734ef643b0d3aa580af29fa689'),
 28:ref(path.join(EVIDENCE_ROOT,'probes/eight_pages/A02-p28/picture-01-original.svg'),'e7c4ca6c1eaa77525985dbce2898491f38bd0003b0c007f6c89bb1ff6469c9bb'),
});

export function validateA02AmendmentIdentity(a){
 need(a?.newContext?.planSha256===NEW_PLAN_SHA&&at(a.newContext.root,NEW_ROOT)&&a.manifestSha256===MANIFEST_SHA&&a.selectionSha256===SELECTION_SHA,'exact 7d/8c/46 amendment required');
 need(a.baseRevision?.newContext?.planSha256===BASE_PLAN_SHA&&a.lesson?.courseId==='dawua'&&a.lesson.course==='大学物理A'&&a.lesson.lessonNo===2&&at(a.lesson.workDirectory,WORK)&&same(a.lesson.scopePages,Array.from({length:34},(_,i)=>i+1)),'only complete fixed A02 lesson eligible');
 need(a.manifest?.amendmentId===AMENDMENT_ID&&same(a.manifest.deltaTargetPages,[13])&&same(a.manifest.carriedForwardTargets,[28])&&same(a.manifest.actualVisualResolutionTargets,TARGETS)&&a.lesson.sourceHashes?.['lesson.pdf']?.sha256===FUTURE_PDF_SHA,'target/future PDF differs');
 return true;
}
async function loadCurrent(a){
 for(const [name,h]of Object.entries(DEPENDENCIES))need(sha(await fs.readFile(path.join(path.dirname(SELF),name)))===h,'frozen dependency drift: '+name);
 const loaded=await loadCommittedA02AudioContext();validateA02AmendmentIdentity(loaded.revision);
 if(a){validateA02AmendmentIdentity(a);need(same(a.lesson,loaded.revision.lesson)&&same(a.manifest,loaded.revision.manifest),'caller is not the current exact amendment');}
 return loaded;
}
export function parseA02PublicationArguments(args){
 need(Array.isArray(args)&&args.every(x=>typeof x==='string'),'invalid argument array');
 if(args.length===1&&args[0]==='--help')return {help:true};
 need(args.every(x=>/^--root=.+$/u.test(x)||x==='--course=dawua'||/^--lesson=\d+$/u.test(x)||['--dry-run','--publish','--accept-layout-visual'].includes(x)),'unknown argument');
 for(const n of ['root','course','lesson'])need(args.filter(x=>x.startsWith('--'+n+'=')).length===1,'exactly one '+n+' required');
 const root=args.find(x=>x.startsWith('--root=')).slice(7),lesson=args.find(x=>x.startsWith('--lesson=')).slice(9),modes=args.filter(x=>['--dry-run','--publish','--accept-layout-visual'].includes(x));
 need(root===NEW_ROOT&&absolute(root)&&!root.split(/[\\/]/u).some(p=>p==='.'||p==='..')&&lesson==='2','only literal fixed amendment root/course/lesson=2 allowed');
 need(modes.length<=1,'accept/dry-run/publish are separate actions');return {root:NEW_ROOT,course:'dawua',lesson:2,action:modes[0]||'--dry-run'};
}
export function validateNamedWrapperPath(file){need(at(file,NAMED_WRAPPER),'actual accept/publication must enter through the unique named publish_full_physics_course_video.mjs wrapper');return true;}
const assertNamedWrapper=()=>validateNamedWrapperPath(process.argv[1]);

// Exactly these names are known. ASR-specific names belong to the strict ASR
// bridge, not a visual classification; no visual extension or case is skipped.
export function validateA02HoldNamespace(names,location){
 const allowed={
  'pi-work':['visual_review_hold.json'],'pi-inherited':[],
  'base-work':['visual_review_hold.json','additional_visual_hold_p013.json'],
  'base-inherited':['layout_revision_hold_seed.json','pi_visual_review_hold.json'],
  'new-work':['visual_review_hold.json'],
  'new-inherited':['amendment_hold_seed.json',...Array.from({length:5},(_,i)=>`upstream-0${i+1}.json`),ARCHIVED_SENTINEL_NAME],
 }[location];
 need(allowed&&Array.isArray(names)&&new Set(names).size===names.length,'unknown hold namespace');
 for(const n of names){need(typeof n==='string'&&!/[\\/\u0000-\u001f]/u.test(n),'invalid directory entry');if(location.endsWith('inherited'))need(allowed.includes(n),'unknown inherited object/hold: '+n);else if(!/asr.*hold|hold.*asr/iu.test(n)&&(/hold/iu.test(n)||/visual.*(?:issue|defect|error)|(?:issue|defect|error).*visual/iu.test(n)))need(allowed.includes(n),'unknown late visual hold in '+location+': '+n);}
 return true;
}
export function enumerateA02HoldDescriptors(a,rawOriginals){
 validateA02AmendmentIdentity(a);need(Array.isArray(rawOriginals)&&rawOriginals.length===5,'five original raw holds required');
 const snapshots=a.manifest.rawUpstreamHoldSnapshots;need(snapshots?.length===5,'five immutable snapshots missing');
 for(let i=0;i<5;i++)need(at(snapshots[i].original.path,HOLD_PINS[i][0])&&snapshots[i].sha256===HOLD_PINS[i][1]&&snapshots[i].original.sha256===HOLD_PINS[i][1]&&at(snapshots[i].path,path.join(WORK,'inherited_issues',`upstream-0${i+1}.json`)),'hold snapshot descriptor changed');
 const [pending,pi,extra,seed,piCopy]=rawOriginals;
 need(pi.schemaVersion===1&&pi.productionId===PRODUCTION_ID&&pi.planSha256===a.baseRevision.oldContext.planSha256&&pi.courseId==='dawua'&&pi.lessonNo===2&&pi.passed===false&&pi.status==='hold_visual_source_diagram_clipping'&&same(pi.scopePages,a.lesson.scopePages)&&pi.unresolvedErrors?.length===1&&pi.unresolvedErrors[0].page===28&&text(pi.unresolvedErrors[0].observation)&&same(pi,piCopy),'unknown original pi hold/duplicate shape');
 need(extra.schemaVersion===1&&extra.kind==='layout_additional_visual_issue_hold'&&extra.status==='hold_unresolved_additional_source_svg_geometry_clipped'&&extra.productionId===PRODUCTION_ID&&extra.newProductionPlanSha256===BASE_PLAN_SHA&&extra.courseId==='dawua'&&extra.lessonNo===2&&extra.passed===false&&extra.confirmedVisualDefect===true&&extra.unresolvedErrors?.length===1&&extra.unresolvedErrors[0].page===13&&text(extra.unresolvedErrors[0].description)&&validRef(extra.observations),'unknown additional p13 hold shape');
 need(pending.kind==='inherited_layout_revision_pending_actual_new_video_acceptance'&&pending.newProductionPlanSha256===BASE_PLAN_SHA&&pending.actualNewMp4Inspected===false&&pending.holdResolved===false&&pending.publicationApproved===false&&same(pending.immutableSeed,ref(HOLD_PINS[3][0],HOLD_PINS[3][1])),'historical pending sentinel changed');
 need(seed.kind==='inherited_layout_revision_pending_actual_new_video_acceptance_seed'&&seed.productionId===PRODUCTION_ID&&seed.newProductionPlanSha256===BASE_PLAN_SHA&&same(seed.targetPages,[28])&&seed.actualNewMp4Inspected===false&&seed.holdResolved===false&&seed.publicationApproved===false,'historical scope seed changed');
 const issue=(raw,index,origin)=>({issueIndex:0,page:raw.unresolvedErrors[index].page,originalIssueSha256:sha(Buffer.from(JSON.stringify(raw.unresolvedErrors[index]))),issueOrigin:ref(HOLD_PINS[origin][0],HOLD_PINS[origin][1]),originalIssueIndex:index});
 const oldIssue=issue(pi,0,1),newIssue=issue(extra,0,2),per=[[oldIssue],[oldIssue],[newIssue],[oldIssue],[oldIssue]],found=[];
 for(let i=0;i<5;i++){const supportingEvidence=i===2?[clone(extra.observations)]:[];found.push({path:HOLD_PINS[i][0],sha256:HOLD_PINS[i][1],kind:rawOriginals[i].kind||rawOriginals[i].status,issues:clone(per[i]),supportingEvidence});found.push({path:snapshots[i].path,sha256:snapshots[i].sha256,kind:'immutable-raw-upstream-copy',original:clone(snapshots[i].original),issues:clone(per[i]),supportingEvidence:clone(supportingEvidence)});}
 found.push({...clone(a.manifest.upstreamHoldSeed),kind:'amendment-immutable-pending-seed',issues:[{...clone(newIssue),issueIndex:0},{...clone(oldIssue),issueIndex:1}],supportingEvidence:[]});return found;
}

async function currentUpstreamHolds(a){
 const locations=[[PI_WORK,'pi-work',false],[path.join(PI_WORK,'inherited_issues'),'pi-inherited',true],[BASE_WORK,'base-work',false],[path.join(BASE_WORK,'inherited_issues'),'base-inherited',false],[WORK,'new-work',false],[path.join(WORK,'inherited_issues'),'new-inherited',false]];
 const directories=[];
 for(const [dir,location,optional]of locations){let names;try{const st=await fs.lstat(dir);need(st.isDirectory()&&!st.isSymbolicLink(),'hold directory is not physical');names=(await fs.readdir(dir)).sort();}catch(e){if(!optional||e.code!=='ENOENT')throw e;names=[];}validateA02HoldNamespace(names,location);directories.push({dir,location,names,optional});}
 const originals=[];for(let i=0;i<5;i++){const [file,h]=HOLD_PINS[i],root=inside(PI_ROOT,file)?PI_ROOT:BASE_ROOT,b=await readExactFile(root,file,h),s=a.manifest.rawUpstreamHoldSnapshots[i];need((await readExactFile(NEW_ROOT,s.path,s.sha256)).equals(b),'new raw hold copy differs from original bytes');originals.push(JSON.parse(b));}
 const seedRaw=await readExactFile(NEW_ROOT,a.manifest.upstreamHoldSeed.path,a.manifest.upstreamHoldSeed.sha256),seed=JSON.parse(seedRaw);need(seed.kind==='a02_p013_amendment_pending_actual_new_video_acceptance_seed'&&seed.newProductionPlanSha256===NEW_PLAN_SHA&&same(seed.actualVisualResolutionTargets,TARGETS)&&same(seed.upstreamRawHolds,a.manifest.rawUpstreamHoldSnapshots)&&seed.actualNewMp4Inspected===false&&seed.holdResolved===false&&seed.publicationApproved===false,'new immutable seed changed');
 const holds=enumerateA02HoldDescriptors(a,originals);for(const h of holds)for(const e of h.supportingEvidence){need(inside(path.join(BASE_WORK,'review_sheets_full'),e.path),'unknown supporting visual evidence path');await readExactFile(BASE_ROOT,e.path,e.sha256);}
 for(const d of directories){let names;try{names=(await fs.readdir(d.dir)).sort();}catch(e){if(!d.optional||e.code!=='ENOENT')throw e;names=[];}validateA02HoldNamespace(names,d.location);need(same(names,d.names),'hold namespace changed during enumeration');}
 return holds;
}

// Record utility uses safe relative paths; no edits to authored record bytes.
export function resolveA02VisualSample(sample,report){
 need(sample&&typeof sample.path==='string'&&sample.path===sample.path.trim()&&text(sample.path)&&hash(sample.sha256),'invalid visual sample');
 if(!path.isAbsolute(sample.path))need(!/^[a-z][a-z0-9+.-]*:/iu.test(sample.path)&&!sample.path.split(/[\\/]/u).some(x=>!x||x==='.'||x==='..'),'unsafe relative decoded path');
 const file=path.resolve(WORK,sample.path);need(inside(path.join(WORK,'decoded_review_full'),file)&&report.decodeVerification?.some(d=>d.page===sample.page&&at(d.file,file)),'sample is not an exact new MP4 report decoded frame');return file;
}
export function validateA02VisualResolution(r,e){
 const {amendment:a,report,visual,holds,assets,media,mediaIndex}=e;validateA02AmendmentIdentity(a);
 need(r?.schemaVersion===1&&r.kind==='actual-new-a02-p013-mp4-transitive-visual-issue-resolution'&&r.productionId===PRODUCTION_ID&&r.amendmentId===AMENDMENT_ID&&r.newProductionPlanSha256===NEW_PLAN_SHA&&r.manifestSha256===MANIFEST_SHA&&r.selectionSha256===SELECTION_SHA,'resolution identity differs');
 need(r.courseId==='dawua'&&r.course==='大学物理A'&&r.lessonNo===2&&same(r.scopePages,a.lesson.scopePages)&&text(r.reviewer)&&validTime(r.reviewedAt),'resolution reviewer/course/scope missing');
 for(const [key,value]of Object.entries({video:e.videoRef,automatedReport:e.reportRef,visualReview:e.visualRef,sourceCommitReceipt:e.commitRef,sourcePdf:a.lesson.sourceHashes['lesson.pdf'],pendingHoldSeed:a.manifest.upstreamHoldSeed,candidateStructuralReport:a.manifest.candidate.structuralReport,candidateStaticReview:a.manifest.candidate.staticQa}))need(same(r[key],value),'not current-bound resolution: '+key);
 for(const k of ['actualWholeNewMp4Reviewed','allTargetPagesActuallyComparedWithCompleteOriginalAssets','allMediaActualPhasesViewed','noNewListening'])need(r[k]===true,'missing actual visual scope: '+k);
 need(r.pronunciationVerified===false&&r.captionSemanticAlignmentVerified===false,'visual resolution must not claim listening/alignment');noErrors(r,'visual resolution');
 need(r.captionBar?.heightPixels===80&&r.captionBar.actuallyChecked===true&&r.captionBar.sourceFooterNotCovered===true&&r.captionBar.bodyOrPicturesNotOverlapped===true,'actual independent 80px caption/footer/non-overlap check absent');
 need(report.passed===true&&report.status==='automated_checks_passed_pending_visual_review'&&same(Object.keys(report.checks||{}).sort(),REQUIRED_VIDEO_CHECKS.slice().sort())&&Object.values(report.checks).every(v=>v===true),'all 11 current automated checks required');
 need(same(report.scopePages,a.lesson.scopePages)&&report.expected?.width===1280&&report.expected.height===800&&report.expected.fps===24&&same(report.expected.slideRectangle,[0,0,1280,720])&&same(report.expected.captionRectangle,[0,720,1280,80])&&report.layout?.noCaptionPixelsInSourceSlide===true&&report.layout.sourceSlideCropped===false,'source/footer rectangle or subtitle layout changed');
 need(visual.passed===true&&visual.videoSha256===e.videoRef.sha256&&visual.automatedReportSha256===e.reportRef.sha256&&text(visual.reviewer)&&text(visual.note)&&validTime(visual.reviewedAt)&&visual.pronunciationVerified===false&&visual.captionSemanticAlignmentVerified===false,'actual new whole-video visual binding missing');rejectNonemptyOrMalformedErrors(visual,'whole-video visual');
 need(Array.isArray(visual.samples)&&same([...new Set(visual.samples.map(s=>s.page))].sort((x,y)=>x-y),a.lesson.scopePages),'new visual lacks full 34-page coverage');for(const s of visual.samples)resolveA02VisualSample(s,report);
 need(Array.isArray(r.targetPages)&&same(r.targetPages.map(t=>t.page),TARGETS),'both exact targets 13/28 must be individually compared');
 for(const t of r.targetPages){const asset=assets.find(x=>x.page===t.page);need(asset,'target asset missing');for(const k of ['originalAsset','originalPptPicture','originalPptQualification','candidatePage','preparedSourceSlide'])need(same(t[k],asset[k]),'target asset/candidate/slide differs: '+k);
  need(validRef(t.decodedFrame)&&report.decodeVerification.some(d=>d.page===t.page&&at(d.file,t.decodedFrame.path))&&validRef(t.completeOriginalAssetView)&&t.completeOriginalAssetViewSourceSha256===asset.originalAsset.sha256&&validRef(t.completeOriginalPptPictureView)&&t.completeOriginalPptPictureViewSourceSha256===asset.originalPptPicture.sha256,'target not bound to new MP4/full original SVG/PPT views');
  for(const k of ['actualNewDecodedFrameViewed','preparedSourceSlideViewed','completeOriginalAssetViewed','completeOriginalAssetViewUncropped','completeOriginalPptPictureViewed','completeOriginalPptPictureViewUncropped','candidatePageViewed','clippingRestored','noNewOverlapOrOutOfBounds'])need(t[k]===true,'target not actually compared/restored: '+k);
  need(text(t.observation),'target actual observation missing');noErrors(t,'target '+t.page);
  if(t.page===13)need(t.specificChecks?.redLeftwardAccelerationArrowLowerWingComplete===true&&t.specificChecks.arrowTipAndOriginalColorGeometryComplete===true,'p13 arrow lower wing/tip geometry not checked');
  else need(t.specificChecks?.fullDiagramAndBottomMostUnitComplete===true,'p28 complete diagram and actual bottom-most unit not checked');
 }
 need(Array.isArray(r.upstreamHolds)&&r.upstreamHolds.length===holds.length,'every source/copy/seed descriptor must be explicitly bound');
 for(const [i,h]of holds.entries()){const q=r.upstreamHolds[i];for(const k of ['path','sha256','kind','original','supportingEvidence'])need(same(q[k],h[k]),'upstream descriptor omitted/changed: '+k);need(q.issues?.length===h.issues.length,'one issue omitted');for(const [j,issue]of h.issues.entries()){const u=q.issues[j];for(const [k,v]of Object.entries(issue))need(same(u[k],v),'original issue identity changed: '+k);need(u.resolvedInNewMp4===true&&text(u.observation)&&TARGETS.includes(u.page),'one original/seed/copy issue unresolved');noErrors(u,'upstream issue');}}
 need(Array.isArray(r.media)&&Array.isArray(report.mediaVerification)&&same(r.media.map(m=>m.page),media.map(m=>m.page))&&same(report.mediaVerification.map(m=>m.page),media.map(m=>m.page)),'every actual dynamic media page must be enumerated');
 if(media.length)need(mediaIndex?.videoSha256===e.videoRef.sha256&&mediaIndex.automatedReportSha256===e.reportRef.sha256&&Array.isArray(mediaIndex.samples),'current MP4 media-phase index absent');
 for(const [i,m]of media.entries()){const q=r.media[i],v=report.mediaVerification[i];need(same(q.sourceMedia,ref(m.file,m.sourceSha256))&&v.sourceSha256===m.sourceSha256&&v.actualFramesNotPosterOnly===true&&q.actualDifferentPhasesViewed===true&&text(q.observation),'media source/actual movement observation missing');need(q.samples?.length>=2&&new Set(q.samples.map(s=>s.time)).size>=2&&new Set(q.samples.map(s=>s.sha256)).size>=2,'at least two genuinely different current MP4 phases required');for(const s of q.samples)need(validRef(s)&&Number.isFinite(s.time)&&v.sampleTimes?.includes(s.time)&&mediaIndex.samples.some(d=>d.page===m.page&&d.time===s.time&&at(d.file,s.path)&&d.sha256===s.sha256),'media sample is not an indexed new actual decoded phase');noErrors(q,'media '+m.page);}
 return r;
}

async function readVisualPng(r,{newOnly=false}={}){
 need(validRef(r),'invalid PNG reference');const root=[NEW_ROOT,EVIDENCE_ROOT,BASE_ROOT,PI_ROOT].find(p=>inside(p,r.path));need(root&&(!newOnly||root===NEW_ROOT)&&(!(root===NEW_ROOT)||inside(WORK,r.path)),'visual reference outside exact approved private scope');
 const b=await readExactFile(root,r.path,r.sha256);need(b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR'&&b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0,'visual evidence is not a PNG');return b;
}
export function resolveA02PreparedSlide(prepared,expected,expectedRealPath){
 need(Number.isInteger(expected?.page)&&expected.page>=1&&expected.page<=34&&expected.file===path.join(WORK,'slides',`page-${String(expected.page).padStart(3,'0')}.png`)&&hash(expected.sha256),'fixed logical source slide required');
 need(prepared?.page===expected.page&&prepared.sha256===expected.sha256&&absolute(prepared.file)&&absolute(expectedRealPath),'prepared/report slide identity/hash differs');
 need(!prepared.file.split(/[\\/]/u).some(p=>p==='.'||p==='..')&&(prepared.file===expected.file||prepared.file===expectedRealPath),'prepared slide is not the exact logical file or its verified realpath');
 return expected.file;
}
async function verifyVisual(a,baseline){
 const reportFile=path.join(WORK,'full_video_report.json'),reportRaw=await readExactFile(NEW_ROOT,reportFile),report=JSON.parse(reportRaw),videoFile=path.join(WORK,'lesson-full.mp4'),videoSha=sha(await readExactFile(NEW_ROOT,videoFile));
 need(at(report.work,WORK)&&at(report.output,videoFile)&&report.outputSha256===videoSha&&report.remoteTtsCalled===false&&report.remoteUploadPerformed===false&&report.originalCoursewareModified===false,'new MP4/report work/output/scope differs');
 for(const [k,n]of Object.entries({script:'script.json',timeline:'timeline.json',captions:'captions.json',narration:'narration.wav',manifest:'media_manifest.json'})){need(hash(report.sourceHashes?.[k]),'report input hash missing');await readExactFile(NEW_ROOT,path.join(WORK,n),report.sourceHashes[k]);}
 need(report.sourceHashes.script===RAW_SPEC_SHA&&same(report.sourceSlides?.map(s=>s.page),a.lesson.scopePages),'report source slide identity/coverage differs');
 for(const s of report.sourceSlides){need(at(s.file,path.join(WORK,'slides',`page-${String(s.page).padStart(3,'0')}.png`)),'report source slide escaped exact work');await readVisualPng(ref(s.file,s.sha256),{newOnly:true});}
 const prepFile=path.join(WORK,'input_preparation.json'),prepRaw=await readExactFile(NEW_ROOT,prepFile),prep=JSON.parse(prepRaw);
 need(prep.schemaVersion===1&&prep.courseId==='dawua'&&prep.lessonNo===2&&prep.pageCount===34&&prep.preparedSlides===34&&prep.sourcePlanSha256===NEW_PLAN_SHA&&prep.sourceFilesUntouched===true&&prep.allSlidesRendered===true&&prep.publicWrites===0&&prep.networkCalls===0&&same(prep.slideHashes?.map(s=>s.page),a.lesson.scopePages),'new complete input preparation is not bound to current future-PDF plan');
 for(const s of prep.slideHashes){const expected=report.sourceSlides.find(r=>r.page===s.page);need(expected,'prepared/report slide missing');const actual=await fs.realpath(expected.file),logical=resolveA02PreparedSlide(s,expected,actual);await readExactFile(NEW_ROOT,logical,s.sha256);}
 const manifest=JSON.parse(await readExactFile(NEW_ROOT,path.join(WORK,'media_manifest.json'))),media=manifest.media;
 need(Array.isArray(media)&&same(manifest.coordinateSpace,{width:1280,height:720})&&new Set(media.map(m=>m.page)).size===media.length&&same(media.map(m=>m.page),[33])&&report.sourceMedia?.length===media.length&&prep.mediaCount===media.length,'complete actual media enumeration differs from fixed A02');
 for(const m of media){need(inside(a.lesson.sourceDirectory,m.file)&&report.sourceMedia.some(s=>at(s.file,m.file)&&s.sha256===m.sourceSha256),'report/manifest media source differs');await readExactFile(PUBLIC_ROOT,m.file,m.sourceSha256);}
 const visualFile=path.join(WORK,'visual_review_full.json'),visualRaw=await readExactFile(NEW_ROOT,visualFile),visual=JSON.parse(visualRaw);for(const s of visual.samples||[])await readVisualPng({page:s.page,path:resolveA02VisualSample(s,report),sha256:s.sha256},{newOnly:true});
 const markdown=(await readExactFile(PUBLIC_ROOT,a.lesson.sourceHashes['lesson.md'].path,a.lesson.sourceHashes['lesson.md'].sha256)).toString('utf8'),candidateReport=JSON.parse(await readExactFile(EVIDENCE_ROOT,a.manifest.candidate.structuralReport.path,a.manifest.candidate.structuralReport.sha256));
 const p13q=JSON.parse(await readExactFile(EVIDENCE_ROOT,a.manifest.candidate.qualification.path,a.manifest.candidate.qualification.sha256)),oldq=JSON.parse(await readExactFile(EVIDENCE_ROOT,OLD_PPT_QUALIFICATION.path,OLD_PPT_QUALIFICATION.sha256)),p28q=oldq.pages.find(p=>p.lessonNo===2&&p.page===28);
 need(p13q.completeOriginalPptxSvg?.sha256===ORIGINAL_PPT_PINS[13].sha256&&at(p13q.completeOriginalPptxSvg.extractedPath,ORIGINAL_PPT_PINS[13].path)&&p28q?.completeOriginalPptxSvg?.svgSha256===ORIGINAL_PPT_PINS[28].sha256&&at(p28q.completeOriginalPptxSvg.extractedPath,ORIGINAL_PPT_PINS[28].path),'complete original PPT qualification differs');
 const assets=[];for(const page of TARGETS){const file=originalMainAsset(markdown,page,a.lesson.sourceDirectory),record=a.baselineBackupReceipt.receipt.files.find(f=>path.normalize(f.relative)===path.normalize(path.relative(a.lesson.sourceDirectory,file)));need(record&&hash(record.sha256),'original MD main asset absent from complete current backup');await readExactFile(PUBLIC_ROOT,file,record.sha256);const ppt=ORIGINAL_PPT_PINS[page];await readExactFile(EVIDENCE_ROOT,ppt.path,ppt.sha256);const cp=page===13?candidateReport.p13PixelDifference:candidateReport.p28CarryProof,slide=report.sourceSlides.find(s=>s.page===page);assets.push({page,originalAsset:ref(file,record.sha256),originalPptPicture:clone(ppt),originalPptQualification:page===13?clone(a.manifest.candidate.qualification):clone(OLD_PPT_QUALIFICATION),candidatePage:ref(cp.candidatePng,cp.candidatePngSha256),preparedSourceSlide:ref(slide.file,slide.sha256)});}
 const holds=await currentUpstreamHolds(a),resolutionFile=path.join(WORK,RESOLUTION_NAME),resolutionRaw=await readExactFile(NEW_ROOT,resolutionFile),resolution=JSON.parse(resolutionRaw),mediaIndexFile=path.join(WORK,'review_sheets_full/media_frames_index.json'),mediaRaw=await readExactFile(NEW_ROOT,mediaIndexFile),mediaIndex=JSON.parse(mediaRaw);
 const expectation={amendment:a,report,visual,holds,assets,media,mediaIndex,videoRef:ref(videoFile,videoSha),reportRef:ref(reportFile,sha(reportRaw)),visualRef:ref(visualFile,sha(visualRaw)),commitRef:ref(a.manifest.sourceCommitReceiptFile,baseline.receiptSha256)};
 validateA02VisualResolution(resolution,expectation);
 for(const t of resolution.targetPages){for(const k of ['decodedFrame','preparedSourceSlide'])await readVisualPng(t[k],{newOnly:true});for(const k of ['candidatePage','completeOriginalAssetView','completeOriginalPptPictureView'])await readVisualPng(t[k]);}
 for(const m of resolution.media)for(const s of m.samples)await readVisualPng(s,{newOnly:true});
 return {...expectation,resolution,resolutionRef:ref(resolutionFile,sha(resolutionRaw)),mediaIndexRef:ref(mediaIndexFile,sha(mediaRaw)),inputPreparationRef:ref(prepFile,sha(prepRaw))};
}

async function sentinelState(a){
 const expected=a.activeHold,active=path.join(WORK,'visual_review_hold.json'),archive=path.join(WORK,'inherited_issues',ARCHIVED_SENTINEL_NAME);need(at(expected?.path,active)&&hash(expected.sha256)&&sha(expected.bytes)===expected.sha256,'immutable exact new pending sentinel absent');
 const rootReal=await physicalRoot(NEW_ROOT);for(const dir of [WORK,path.dirname(archive)]){const st=await fs.lstat(dir);need(st.isDirectory()&&!st.isSymbolicLink()&&at(await fs.realpath(dir),path.join(rootReal,path.relative(NEW_ROOT,dir))),'sentinel parent alias');}
 validateA02HoldNamespace(await fs.readdir(WORK),'new-work');validateA02HoldNamespace(await fs.readdir(path.dirname(archive)),'new-inherited');
 async function one(file){try{const s=await fs.lstat(file);need(s.isFile()&&!s.isSymbolicLink()&&[1,2].includes(s.nlink)&&at(await fs.realpath(file),path.join(rootReal,path.relative(NEW_ROOT,file))),'sentinel/archive physical identity differs');const raw=await fs.readFile(file);need(raw.equals(expected.bytes),'unknown sentinel/archive bytes');return {regular:true,symbolicLink:false,nlink:s.nlink,dev:s.dev,ino:s.ino,bytes:raw};}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 const left=await one(active),right=await one(archive),status=classifyExactSentinelPair(left,right,expected.bytes);return {status,active,archive,sha256:expected.sha256,bytes:expected.bytes};
}
export function makeA02Acceptance(a,ready,archivedAt){
 need(validTime(archivedAt),'invalid acceptance time');return {schemaVersion:1,kind:'exact-a02p13-sentinel-archive-after-actual-new-video-resolution',amendmentId:AMENDMENT_ID,productionId:PRODUCTION_ID,newProductionPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,courseId:'dawua',lessonNo:2,archivedAt,activePath:ready.sentinel.active,archivedSentinel:ref(ready.sentinel.archive,ready.sentinel.sha256),sourceCommitReceipt:ref(a.manifest.sourceCommitReceiptFile,ready.baseline.receiptSha256),audioImport:ref(ready.audio.receiptPath,ready.audio.receiptSha256),inheritedAsrCertificate:ready.asrCertificateRef,newVideo:ready.visual.videoRef,newAutomatedReport:ready.visual.reportRef,newWholeVisualReview:ready.visual.visualRef,actualIssueResolution:ready.visual.resolutionRef,upstreamRawHolds:clone(ready.visual.holds),sourceHoldsModified:false,newVisualDecisionAuthoredByThisTool:false,newAsrInferencePerformed:false,newListeningPerformed:false,publicationPerformed:false};
}
export function validateA02Acceptance(value,expected){need(validTime(value?.archivedAt)&&same({...value,archivedAt:expected.archivedAt},expected),'acceptance no longer matches exact new evidence/old holds');return value;}

export async function verifyA02PublicationPreparation(amendment,{allowPendingSentinel=false}={}){
 const loaded=await loadCurrent(amendment),a=loaded.revision,baseline=loaded.baseline,lesson=a.lesson;
 const prepared=await lessonNarrationReadiness(a.newContext,lesson);need(prepared.ready&&prepared.spec.segments.length===92&&prepared.specSha256===RAW_SPEC_SHA,'unchanged actual 92-segment text/five-source readiness missing');
 const audio=await verifyImportedA02Audio();need(audio.revision.manifestSha256===MANIFEST_SHA&&audio.baseline.receiptSha256===baseline.receiptSha256,'actual source/audio import binding drift');
 const voice=await verifyCompleteVoice(a.newContext,lesson,prepared.spec),inputs=await verifyVideoInputs(a.newContext,lesson,prepared.spec);need(voice.ready&&inputs.ready,'actual full voice/video inputs not ready');
 const asrFile=path.join(WORK,ASR_AMENDMENT_CERTIFICATE_NAME),asrRaw=await readExactFile(NEW_ROOT,asrFile),asrCertificate=JSON.parse(asrRaw);await verifyA02AsrInheritance(asrCertificate);
 const visual=await verifyVisual(a,baseline),sentinel=await sentinelState(a),ready={amendment:a,baseline,prepared,audio,voice,inputs,asrCertificate,asrCertificateRef:ref(asrFile,sha(asrRaw)),visual,sentinel};
 if(!allowPendingSentinel){need(sentinel.status==='archived','exact new pending sentinel blocks publication; explicit accept after actual new visual/resolution is required');const f=path.join(WORK,ACCEPTANCE_NAME),raw=await readExactFile(NEW_ROOT,f),acceptance=JSON.parse(raw);validateA02Acceptance(acceptance,makeA02Acceptance(a,ready,acceptance.archivedAt));ready.acceptanceRef=ref(f,sha(raw));ready.strict=validateStrictIdentity(await runStrictPublisher(WORK),lesson,prepared.spec,{dryRun:true});for(const [k,v]of Object.entries({scriptSha256:RAW_SPEC_SHA,videoSha256:visual.videoRef.sha256,automatedReportSha256:visual.reportRef.sha256,visualReviewSha256:visual.visualRef.sha256}))need(ready.strict[k]===v,'strict inner reconstruction differs: '+k);}
 const after=await loadCurrent(a);need(after.baseline.receiptSha256===baseline.receiptSha256&&same(await currentUpstreamHolds(a),visual.holds),'source/late visual hold drift after full preparation');return ready;
}

// Pure I/O kernel: only the exact expected source inode may acquire the
// no-replace second name and only its exact two-link source may be unlinked.
export async function archiveExactA02Sentinel(io,s){
 const one=async file=>{try{const st=await io.lstat(file);return {regular:st.isFile(),symbolicLink:st.isSymbolicLink(),nlink:st.nlink,dev:st.dev,ino:st.ino,bytes:await io.readFile(file)};}catch(e){if(e.code==='ENOENT')return null;throw e;}};
 let a=await one(s.active),b=await one(s.archive),status=classifyExactSentinelPair(a,b,s.bytes);
 if(status==='active'){try{await io.link(s.active,s.archive);}catch(e){if(e.code!=='EEXIST')throw e;}a=await one(s.active);b=await one(s.archive);status=classifyExactSentinelPair(a,b,s.bytes);need(status==='linked-pending-unlink','archive did not acquire exact source inode');}
 if(status==='linked-pending-unlink'){const againA=await one(s.active),againB=await one(s.archive);need(classifyExactSentinelPair(againA,againB,s.bytes)==='linked-pending-unlink'&&againA.dev===a.dev&&againA.ino===a.ino,'sentinel ownership changed before unlink');await io.unlink(s.active);}
 a=await one(s.active);b=await one(s.archive);need(classifyExactSentinelPair(a,b,s.bytes)==='archived','archive is not final independent nlink1');return true;
}
async function withLock(a,operation){
 const loaded=await loadCurrent(a),real=await physicalRoot(NEW_ROOT),st=await fs.lstat(WORK);need(st.isDirectory()&&!st.isSymbolicLink()&&at(await fs.realpath(WORK),path.join(real,'dawua','lesson02')),'lock parent alias');
 const file=path.join(WORK,'.a02p13_publication.lock.json'),data=bytes({schemaVersion:1,pid:process.pid,token:crypto.randomUUID(),newPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,courseId:'dawua',lessonNo:2}),h=await fs.open(file,'wx');let closed=false;
 try{await h.writeFile(data);await h.sync();await h.close();closed=true;return await operation(loaded.revision);}finally{if(!closed)await h.close();const now=await fs.lstat(file);need(now.isFile()&&!now.isSymbolicLink()&&now.nlink===1&&(await fs.readFile(file)).equals(data),'lock ownership changed; preserving it');await fs.unlink(file);}
}
// No-replace private JSON; never overwrite an existing receipt/quality.
async function saveJson(file,value,validate){
 const data=bytes(value);let old;try{old=await readExactFile(NEW_ROOT,file);}catch(e){if(e.code!=='ENOENT')throw e;}if(old){validate(JSON.parse(old));return;}
 const stage=path.join(path.dirname(file),'.'+path.basename(file)+'.writing-'+crypto.randomUUID()),h=await fs.open(stage,'wx');let closed=false,owner;
 try{await h.writeFile(data);await h.sync();await h.close();closed=true;owner=await fs.lstat(stage);need(owner.isFile()&&!owner.isSymbolicLink()&&owner.nlink===1&&(await fs.readFile(stage)).equals(data),'private receipt stage differs');try{await fs.link(stage,file);}catch(e){if(e.code!=='EEXIST')throw e;validate(JSON.parse(await readExactFile(NEW_ROOT,file)));}}
 finally{if(!closed)await h.close();const now=await fs.lstat(stage);need(owner&&now.isFile()&&!now.isSymbolicLink()&&now.dev===owner.dev&&now.ino===owner.ino&&(await fs.readFile(stage)).equals(data),'receipt stage ownership changed; preserving it');await fs.unlink(stage);}
 need((await fs.lstat(file)).nlink===1,'saved JSON is not independent');validate(JSON.parse(await readExactFile(NEW_ROOT,file)));
}
export async function acceptA02Visual(amendment){
 assertNamedWrapper();return withLock(amendment,async a=>{const ready=await verifyA02PublicationPreparation(a,{allowPendingSentinel:true});await archiveExactA02Sentinel(fs,ready.sentinel);await readExactFile(NEW_ROOT,ready.sentinel.archive,ready.sentinel.sha256);const file=path.join(WORK,ACCEPTANCE_NAME);let old;try{old=JSON.parse(await readExactFile(NEW_ROOT,file));}catch(e){if(e.code!=='ENOENT')throw e;}const expected=makeA02Acceptance(a,ready,old?.archivedAt||new Date().toISOString());if(old)validateA02Acceptance(old,expected);else await saveJson(file,expected,v=>validateA02Acceptance(v,expected));const final=await verifyA02PublicationPreparation(a);return {status:'exact-new-amendment-sentinel-archived-not-published',archive:ready.sentinel.archive,archiveSha256:ready.sentinel.sha256,acceptance:file,acceptanceSha256:final.acceptanceRef.sha256,sourceHoldsModified:false,publicationPerformed:false,newVisualDecisionAuthoredByThisTool:false};});
}

export function makeA02QualityGate(a,ready,receipt,receiptSha256,checkedAt=new Date().toISOString()){
 need(receipt?.status==='published'&&receipt.fullLessonVideoComplete===true&&hash(receiptSha256)&&validTime(checkedAt),'quality requires an actual strict inner publication');
 return {schemaVersion:3,kind:'a02-p013-additive-release-with-transitive-original-asr-inheritance',status:'passed_after_actual_publication',passed:true,checkedAt,productionId:PRODUCTION_ID,amendmentId:AMENDMENT_ID,newProductionPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,courseId:'dawua',course:'大学物理A',lessonNo:2,scopePages:clone(a.lesson.scopePages),segmentIds:ready.prepared.spec.segments.map(s=>s.id),receiptPath:path.join(WORK,'full_publication_receipt.json'),receiptSha256,sourceCommitReceipt:ref(a.manifest.sourceCommitReceiptFile,ready.baseline.receiptSha256),audioImport:ref(ready.audio.receiptPath,ready.audio.receiptSha256),transitiveInheritedAsrCertificate:ready.asrCertificateRef,originalPiToLayoutCertificate:ready.asrCertificate.baseInheritanceCertificate,originalAsrReview:ready.asrCertificate.originalIndependentReview,originalAsrReport:ready.asrCertificate.originalAsrReport,originalCandidates:ready.asrCertificate.originalCandidates,actualNewVisualResolution:ready.visual.resolutionRef,actualWholeVisualReview:ready.visual.visualRef,actualInputPreparation:ready.visual.inputPreparationRef,actualMediaPhaseIndex:ready.visual.mediaIndexRef,sentinelAcceptance:ready.acceptanceRef,upstreamRawHolds:clone(ready.visual.holds),sourceHashes:clone(receipt.sourceHashes),videoSha256:receipt.videoSha256,scriptSha256:receipt.scriptSha256,automatedReportSha256:receipt.automatedReportSha256,visualReviewSha256:receipt.visualReviewSha256,publicFiveFileHashesVerified:true,strictOriginalInnerPublisherUsed:true,upstreamRawHoldsPreserved:true,deltaTargetPages:[13],carriedForwardTargets:[28],actualVisualResolutionTargets:[13,28],noNewAsrInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,limitations:'A02-only additive PDF-layout release with 92 independently copied, identical original WAVs and honestly transitive original ASR decisions. Separately authored actual new 34-page, target and dynamic-media visual evidence is required. No new ASR, perceptual listening or all-pronunciation verification is claimed; historical pi/layout holds remain preserved.'};
}
export function validateA02QualityGate(q,expected){need(q?.schemaVersion===3&&q.kind===expected.kind&&q.passed===true&&validTime(q.checkedAt)&&same({...q,checkedAt:expected.checkedAt},expected),'schema3 actual publication quality evidence drift');return q;}
export function compareA02Preparation(a,b){for(const get of [x=>x.baseline.receiptSha256,x=>x.audio.receiptSha256,x=>x.asrCertificateRef,x=>x.acceptanceRef,x=>x.visual.resolutionRef,x=>x.visual.reportRef,x=>x.visual.visualRef,x=>x.visual.videoRef,x=>x.visual.mediaIndexRef,x=>x.visual.inputPreparationRef,x=>x.visual.holds,x=>x.strict.files])need(same(get(a),get(b)),'preparation drift during publication');}
export async function verifyPublishedA02Amendment(amendment){
 const ready=await verifyA02PublicationPreparation(amendment),a=ready.amendment,receiptPath=path.join(WORK,'full_publication_receipt.json'),receiptRaw=await readExactFile(NEW_ROOT,receiptPath),receipt=validateStrictIdentity(JSON.parse(receiptRaw),a.lesson,ready.prepared.spec,{dryRun:false});compareReceiptToStrict(receipt,ready.strict);
 for(const f of receipt.files){const b=await readExactFile(PUBLIC_ROOT,f.path,f.sha256);need(b.length===f.bytes,'actual public file byte size differs');}
 const qualityPath=path.join(WORK,QUALITY_NAME),qualityRaw=await readExactFile(NEW_ROOT,qualityPath),quality=validateA02QualityGate(JSON.parse(qualityRaw),makeA02QualityGate(a,ready,receipt,sha(receiptRaw)));
 const final=await loadCurrent(a);need(final.baseline.receiptSha256===ready.baseline.receiptSha256&&same(await currentUpstreamHolds(a),ready.visual.holds),'source/late hold blocks previously published receipt');return {ready,receipt,receiptPath,receiptSha256:sha(receiptRaw),quality,qualityPath,qualitySha256:sha(qualityRaw)};
}

// No standalone executable entry. The future narrowly reviewed named-wrapper
// dispatch calls main(args); direct actual APIs also enforce that process path.
export async function main(args=process.argv.slice(2)){
 const opts=parseA02PublicationArguments(args);if(opts.help){console.log('Use the unique publish_full_physics_course_video.mjs wrapper with the literal A02/p13 root, --course=dawua --lesson=2. Default/--dry-run writes zero files. Separate --accept-layout-visual archives only the exact new pending sentinel after independent actual visual/resolution records. --publish uses unchanged strict original inner five-file publication.');return;}
 assertNamedWrapper();const loaded=await loadCurrent(),a=loaded.revision;if(opts.action==='--accept-layout-visual'){console.log(JSON.stringify(await acceptA02Visual(a),null,2));return;}
 let ready=await verifyA02PublicationPreparation(a);const receiptPath=path.join(WORK,'full_publication_receipt.json'),qualityPath=path.join(WORK,QUALITY_NAME);
 async function prior({allowMissingQuality=false}={}){let raw,qraw;try{raw=await readExactFile(NEW_ROOT,receiptPath);}catch(e){if(e.code!=='ENOENT')throw e;}try{qraw=await readExactFile(NEW_ROOT,qualityPath);}catch(e){if(e.code!=='ENOENT')throw e;}need(!qraw||raw,'quality exists without actual receipt');if(!raw)return null;const receipt=validateStrictIdentity(JSON.parse(raw),a.lesson,ready.prepared.spec,{dryRun:false});compareReceiptToStrict(receipt,ready.strict);if(qraw)validateA02QualityGate(JSON.parse(qraw),makeA02QualityGate(a,ready,receipt,sha(raw)));else need(allowMissingQuality,'actual receipt without schema3 quality requires explicit reviewed publication recovery, not a dry-run pass');return {raw,receipt};}
 if(opts.action==='--dry-run'){const old=await prior();console.log(JSON.stringify({status:'validated-not-published',dryRun:true,courseId:'dawua',lessonNo:2,wouldCreatePublicFiles:ready.strict.wouldCreate,existingActualReceiptUnchanged:!!old,privateWrites:0,publicationPerformed:false,newAsrInference:false,newListening:false},null,2));return;}
 return withLock(a,async()=>{assertNamedWrapper();const before=ready;ready=await verifyA02PublicationPreparation(a);compareA02Preparation(before,ready);let old=await prior({allowMissingQuality:true});if(!old){need(same(await currentUpstreamHolds(a),ready.visual.holds),'late hold immediately before actual publication');const actual=validateStrictIdentity(await runStrictPublisher(WORK,{dryRun:false}),a.lesson,ready.prepared.spec,{dryRun:false}),raw=await readExactFile(NEW_ROOT,receiptPath),receipt=validateStrictIdentity(JSON.parse(raw),a.lesson,ready.prepared.spec,{dryRun:false});need(same(actual,receipt),'actual inner output and saved receipt differ');old={raw,receipt};}const after=await verifyA02PublicationPreparation(a);compareA02Preparation(ready,after);compareReceiptToStrict(old.receipt,after.strict);const expected=makeA02QualityGate(a,after,old.receipt,sha(old.raw));await saveJson(qualityPath,expected,q=>validateA02QualityGate(q,expected));const v=await verifyPublishedA02Amendment(a);console.log(JSON.stringify({status:'published_and_a02p13_quality_verified',receipt:v.receiptPath,receiptSha256:v.receiptSha256,qualityGate:v.qualityPath,qualityGateSha256:v.qualitySha256,files:v.receipt.files,noNewAsrInference:true,noNewListening:true},null,2));});
}

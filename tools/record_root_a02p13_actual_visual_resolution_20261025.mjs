// A specific record of root's ACTUAL image viewing in this turn, not an auto-review.
// Never accepts a hold or publishes. Frozen to the single newly inspected MP4.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha,PRODUCTION_ID} from './full_physics_production_plan.mjs';
import {loadCommittedA02AudioContext,NEW_ROOT,BASE_ROOT,PI_ROOT,AMENDMENT_ID,NEW_PLAN_SHA,MANIFEST_SHA,SELECTION_SHA} from './reuse_physics_a02p13_audio.mjs';
import {EVIDENCE_ROOT,writeIndependentFiles} from './prepare_physics_layout_revision.mjs';
import {originalMainAsset} from './full_physics_layout_publication_gate.mjs';
import {enumerateA02HoldDescriptors,validateA02VisualResolution} from './full_physics_a02p13_publication_gate.mjs';
const work=path.join(NEW_ROOT,'dawua','lesson02'),base=path.join(BASE_ROOT,'dawua','lesson02');
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const ref=async f=>({path:f,sha256:sha(await fs.readFile(f))});
const loaded=await loadCommittedA02AudioContext(),a=loaded.revision;
const report=await read(path.join(work,'full_video_report.json')),visual=await read(path.join(work,'visual_review_full.json'));
assert.equal(report.outputSha256,'099c2d048568ba8404b5645ee1a83700f668c6b2a3515bb306eab924e644473c');
assert.equal(visual.videoSha256,report.outputSha256);
assert.equal(sha(await fs.readFile(path.join(work,'visual_review_full.json'))),'24bdf06ec463444285c36dbf63e35376dba7b846059898dcc4abc4f77281d1af');
const videoRef=await ref(path.join(work,'lesson-full.mp4')),reportRef=await ref(path.join(work,'full_video_report.json')),visualRef=await ref(path.join(work,'visual_review_full.json')),commitRef=await ref(a.manifest.sourceCommitReceiptFile);
assert.equal(videoRef.sha256,report.outputSha256);
const candidate=await read(a.manifest.candidate.structuralReport.path),markdown=await fs.readFile(a.lesson.sourceHashes['lesson.md'].path,'utf8');
const originals=await Promise.all([path.join(base,'visual_review_hold.json'),path.join(PI_ROOT,'dawua','lesson02','visual_review_hold.json'),path.join(base,'additional_visual_hold_p013.json'),path.join(base,'inherited_issues','layout_revision_hold_seed.json'),path.join(base,'inherited_issues','pi_visual_review_hold.json')].map(read));
const holds=enumerateA02HoldDescriptors(a,originals);
const observations={
 13:'实际查看新MP4第13页原生解码帧、新prepared页、候选页，以及完整MD原图和完整原PPT图。红色左向加速度箭头的上下翼、箭尖均完整，箭下留有空隙，没有被底边切平；a<0标签与箭线分离。汽车、车轮、青色速度箭头、原两处单独矢量补字和右侧参考答案保留，未见新增覆盖。',
 28:'实际查看新MP4第28页原生解码帧、新prepared页、carry候选页，并对照完整MD原图和完整原PPT图。两轴及箭尖、t/s、t=1s点、最高位置和v=0均完整，底注“顶点时刻t=1.5s；加速度恒为−2m/s²”的末尾平方单位没有被裁。题目与答案保留，图和页脚/字幕不重叠。contain后图注较小，本记录不宣称任意投影距离的可读性。',
};
const assets=[],targetPages=[];
for(const page of [13,28]){
 const cp=page===13?candidate.p13PixelDifference:candidate.p28CarryProof;
 const asset={page,originalAsset:await ref(originalMainAsset(markdown,page,a.lesson.sourceDirectory)),originalPptPicture:await ref(page===13?path.join(EVIDENCE_ROOT,'amendments/A02_p013_20261025/probes/current-baseline-001/A02-p013/picture-01-variant-01-original.svg'):path.join(EVIDENCE_ROOT,'probes/eight_pages/A02-p28/picture-01-original.svg')),originalPptQualification:page===13?a.manifest.candidate.qualification:await ref(path.join(EVIDENCE_ROOT,'probes/eight_page_span_qualification.json')),candidatePage:{path:cp.candidatePng,sha256:cp.candidatePngSha256},preparedSourceSlide:await ref(path.join(work,'slides',`page-${String(page).padStart(3,'0')}.png`))};assets.push(asset);
 const pptView=page===13?path.join(EVIDENCE_ROOT,'amendments/A02_p013_20261025/probes/current-baseline-001/complete-ppt-diagram.png'):path.join(EVIDENCE_ROOT,'amendments/A02_p013_20261025/reviews/inventory-static-001/complete-original-ppt-diagram-p28.png');
 targetPages.push({...asset,decodedFrame:await ref(report.decodeVerification.find(x=>x.page===page).file),completeOriginalAssetView:await ref(path.join(base,'review_sheets_full',`complete-original-svg-p${String(page).padStart(3,'0')}.png`)),completeOriginalAssetViewSourceSha256:asset.originalAsset.sha256,completeOriginalPptPictureView:await ref(pptView),completeOriginalPptPictureViewSourceSha256:asset.originalPptPicture.sha256,actualNewDecodedFrameViewed:true,preparedSourceSlideViewed:true,completeOriginalAssetViewed:true,completeOriginalAssetViewUncropped:true,completeOriginalPptPictureViewed:true,completeOriginalPptPictureViewUncropped:true,candidatePageViewed:true,clippingRestored:true,noNewOverlapOrOutOfBounds:true,specificChecks:page===13?{redLeftwardAccelerationArrowLowerWingComplete:true,arrowTipAndOriginalColorGeometryComplete:true}:{fullDiagramAndBottomMostUnitComplete:true},observation:observations[page],unresolvedErrors:[]});
}
const manifest=await read(path.join(work,'media_manifest.json')),mediaIndex=await read(path.join(work,'review_sheets_full/media_frames_index.json'));
const media=manifest.media.map(m=>({page:m.page,sourceMedia:{path:m.file,sha256:m.sourceSha256},actualDifferentPhasesViewed:true,observation:'实际查看新MP4第33页三个不同相位：t=0.838s时x=3.000m、v=3.162m/s，t=3.016s时x=7.516m、v=0.984m/s，t=5.738s时x=6.489m、v=−1.738m/s。物块先向右再向左，速度箭头先缩短再转左，图上黄点沿斜线移动，左向加速度箭头保持。不是静止海报；字幕只在原720px课件下方80px独立底栏。',samples:mediaIndex.samples.filter(s=>s.page===m.page).map(s=>({path:s.file,sha256:s.sha256,time:s.time})),unresolvedErrors:[]}));
const result={schemaVersion:1,kind:'actual-new-a02-p013-mp4-transitive-visual-issue-resolution',productionId:PRODUCTION_ID,amendmentId:AMENDMENT_ID,newProductionPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,courseId:'dawua',course:'大学物理A',lessonNo:2,scopePages:a.lesson.scopePages,reviewer:'Codex-root-actual-A02-additive-MP4-review',reviewedAt:new Date().toISOString(),video:videoRef,automatedReport:reportRef,visualReview:visualRef,sourceCommitReceipt:commitRef,sourcePdf:a.lesson.sourceHashes['lesson.pdf'],pendingHoldSeed:a.manifest.upstreamHoldSeed,candidateStructuralReport:a.manifest.candidate.structuralReport,candidateStaticReview:a.manifest.candidate.staticQa,actualWholeNewMp4Reviewed:true,allTargetPagesActuallyComparedWithCompleteOriginalAssets:true,allMediaActualPhasesViewed:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,captionBar:{heightPixels:80,actuallyChecked:true,sourceFooterNotCovered:true,bodyOrPicturesNotOverlapped:true},targetPages,upstreamHolds:holds.map(h=>({...h,issues:h.issues.map(i=>({...i,resolvedInNewMp4:true,observation:observations[i.page],unresolvedErrors:[]}))})),media,unresolvedErrors:[],limitations:'Root实际查看新片全34页五张接触表、5/7/13/17/21/25/28/31原生帧、全部三个动态相位，另实际对照13/28的原MD/PPT完整图、候选和新prepared页。不冒称逐帧播放或逐句听审。旧pi/layout所有原hold和副本均保留；本记录不归档sentinel或发布文件。'};
validateA02VisualResolution(result,{amendment:a,report,visual,holds,assets,media:manifest.media,mediaIndex,videoRef,reportRef,visualRef,commitRef});
const file=path.join(work,'a02p13_visual_resolution.json'),data=Buffer.from(JSON.stringify(result,null,2)+'\n');
await writeIndependentFiles(NEW_ROOT,[[file,data]]);
console.log(JSON.stringify({file,sha256:sha(data),actuallyViewedPages:34,targetPages:[13,28],actualMediaPhases:media[0].samples.length,holdAcceptancePerformed:false,publicationPerformed:false}));

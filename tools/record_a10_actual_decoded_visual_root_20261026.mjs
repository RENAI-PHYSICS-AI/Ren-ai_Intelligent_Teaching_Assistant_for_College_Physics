// Root's already-performed observations. This is not an automatic visual reviewer.
import fs from 'node:fs/promises';
import path from 'node:path';
import {sha,same,PRODUCTION_ID,PUBLIC_ROOT} from './full_physics_production_plan.mjs';
import {LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,REVISION_ID,loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile} from './prepare_physics_layout_revision.mjs';
import {originalMainAsset,assertKnownUpstreamVisualHoldNames,validateLayoutVisualResolution} from './full_physics_layout_publication_gate.mjs';
const work=path.join(LAYOUT_ROOT,'dawua','lesson10'),VIDEO='99ab7d97c129221d7a5b1c7e90fa7c17caac730785e0bb9f9b9f9e9a184b66b4',REPORT='7b36ed53aaa272b78f364239ecd6a6e42fea811ca89477518cd1ca89d4d6bb49';
const COMMIT='710ed705680339cadc9c9dc6639cb2f12fbc7f82ece28e6c36113d097bfeaca5',MEDIA_INDEX='9ec02fa533d0522bf3ef8fcd0efe961da44796e1f7779c155963a24ebf3c6969';
const need=(v,m)=>{if(!v)throw Error('A10 actual observation record: '+m);},jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),ref=(p,h)=>({path:p,sha256:h});
need(same(process.argv.slice(2),['--record-already-viewed-root-observations']),'explicit fixed recording mode required');
const revision=await loadLayoutRevision(),lesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===10),baseline=await verifyLayoutLessonBaseline(revision,lesson,{requireCommitted:true}),row=baseline.row;
need(baseline.ready===true&&baseline.receiptSha256===COMMIT&&same(row.targetPages,[10,12,14,21,23]),'exact actual source commit required');
const inputs=[];
async function read(root,p,h){const b=await readExactFile(root,p,h);inputs.push({root,path:p,sha256:sha(b)});return b;}
const reportPath=path.join(work,'full_video_report.json'),videoPath=path.join(work,'lesson-full.mp4'),report=JSON.parse(await read(LAYOUT_ROOT,reportPath,REPORT));await read(LAYOUT_ROOT,videoPath,VIDEO);
need(report.passed===true&&report.outputSha256===VIDEO&&same(report.scopePages,Array.from({length:31},(_,i)=>i+1)),'exact new31 MP4/report');
const contacts=JSON.parse(await read(LAYOUT_ROOT,path.join(work,'review_sheets_full/index.json')));need(contacts.files.length===4&&same(contacts.files.flatMap(c=>c.pages),lesson.scopePages),'actually viewed four contacts/all31');
for(const c of contacts.files)await read(LAYOUT_ROOT,c.file);
const samples=[];
for(const page of lesson.scopePages){const d=report.decodeVerification.find(d=>d.page===page);need(d&&path.basename(d.file)===`page-${String(page).padStart(3,'0')}-1.png`,'first decoded sample identity');samples.push({page,path:path.relative(work,d.file),sha256:sha(await read(LAYOUT_ROOT,d.file))});}
const staticProof=JSON.parse(await read(EVIDENCE_ROOT,path.join(EVIDENCE_ROOT,'audits/A10_ROOT_STATIC_TARGETS_ACTUALLY_VIEWED_20261026_001.json'),'8c135304e2a56808e1d961ec808221591d6750fd8e06db3d269b89ff871d0f99'));
need(staticProof.imagesActuallyViewed===10&&same(staticProof.scopePages,row.targetPages),'five candidate and complete-original views');
const markdown=(await read(PUBLIC_ROOT,lesson.sourceHashes['lesson.md'].path,lesson.sourceHashes['lesson.md'].sha256)).toString('utf8'),backup=JSON.parse(await read(EVIDENCE_ROOT,row.backup.receipt.path,row.backup.receipt.sha256)),originalFiles=backup.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===10).files;
const notes=[
 '新MP4完整保留转轴O、r、F及角弧和下端虚线，图不压左题右答或原页脚。已实际对照完整原图及候选。',
 '新MP4的+8/-3面积、0/2/5刻度、t/s轴标及最下方净角冲量5和末角动量7底注完整；与完整原图、候选一致。',
 '新MP4飞轮及反向两弧箭头完整，青色初始转动方向/红色制动力矩方向两行均恢复，右侧公式与答案独立。',
 '新MP4伸臂/收臂两卡底框、人物四肢、砝码、转台椭圆和轴线完整，不压题答；与完整原图和候选实际比较。',
 '新MP4的两人物、初态末态半径和最下整行说明完整；右侧两惯量、角速度分式及答案不与图交叠。'
];
const assets=[],targetPages=[];
for(const [i,page]of row.targetPages.entries()){
 const assetPath=originalMainAsset(markdown,page,lesson.sourceDirectory),old=originalFiles.find(f=>path.normalize(f.relative)===path.relative(lesson.sourceDirectory,assetPath));need(old,'original asset missing from independent backup ledger');await read(PUBLIC_ROOT,assetPath,old.sha256);
 const slide=report.sourceSlides.find(s=>s.page===page),preparedSourceSlide=ref(slide.file,slide.sha256);await read(LAYOUT_ROOT,slide.file,slide.sha256);
 const candidate=row.proof.pages.find(p=>p.page===page).candidatePng,view=staticProof.viewed.find(p=>p.page===page),completeView=view.images.completeOriginalAsset;
 need(same(candidate,{path:view.images.candidate.path,sha256:view.images.candidate.sha256}),'exact already-viewed candidate binding');await read(EVIDENCE_ROOT,candidate.path,candidate.sha256);await read(OLD_ROOT,completeView.path,completeView.sha256);
 const originalAsset=ref(assetPath,old.sha256),d=report.decodeVerification.find(d=>d.page===page);assets.push({page,originalAsset,preparedSourceSlide});
 targetPages.push({page,originalAsset,preparedSourceSlide,candidatePage:candidate,decodedFrame:ref(d.file,samples.find(s=>s.page===page).sha256),completeOriginalAssetView:ref(completeView.path,completeView.sha256),completeOriginalAssetViewSourceSha256:old.sha256,actualNewDecodedFrameViewed:true,completeOriginalAssetViewed:true,completeOriginalAssetViewUncropped:true,candidatePageViewed:true,clippingRestored:true,noNewOverlapOrOutOfBounds:true,observation:notes[i],unresolvedErrors:[]});
}
assertKnownUpstreamVisualHoldNames(await fs.readdir(row.oldWorkDirectory));need(row.initialUpstreamVisualHolds.length===0,'unexpected initial hold');
try{await fs.lstat(path.join(row.oldWorkDirectory,'visual_review_hold.json'));throw Error('late upstream visual hold requires explicit review');}catch(e){if(e.code!=='ENOENT')throw e;}
const holds=[],media=JSON.parse(await read(LAYOUT_ROOT,path.join(work,'media_manifest.json'))).media,mediaIndex=JSON.parse(await read(LAYOUT_ROOT,path.join(work,'review_sheets_full/media_frames_index.json'),MEDIA_INDEX));
need(media.length===1&&media[0].page===30&&mediaIndex.samples.length===3,'exact three actually viewed p30 phases');
for(const m of media)await read(PUBLIC_ROOT,m.file,m.sourceSha256);for(const s of mediaIndex.samples)await read(LAYOUT_ROOT,s.file,s.sha256);
const reviewedAt=new Date().toISOString(),reviewer='Root: actual decoded contacts, full-size frames and complete originals viewed';
const note='本人实际查看新MP4四张真实解码接触表覆盖31页；放大查看p3/7/10/12/14/21/23/27/28/31，并逐一对照五处修订页的候选全页和完整原资产。p12完整底注、p14双方向图例、p21/23人物和转台下沿及说明均完整。p30实际看三相位：两端质点半径0.467→0.626→0.893m、杆方向改变，角速度1.975→1.729→1.338rad/s，非海报停帧。字幕在独立80px底栏，不压原页脚、题答、公式或图。此课所见31页无新增历史人物肖像页。不是连续逐帧播放或原生PowerPoint验证，未新增听审/ASR，不认证全部发音或字幕逐词语义。';
const visual={passed:true,reviewer,reviewedAt,note,videoSha256:VIDEO,automatedReportSha256:REPORT,samples,method:'Actual decoded31-page contacts, ten full-size frames, five complete original assets and candidate pages, three decoded dynamic phases',pronunciationVerified:false,captionSemanticAlignmentVerified:false,unresolvedErrors:[]},visualRaw=jb(visual),visualPath=path.join(work,'visual_review_full.json');
const resolution={schemaVersion:1,kind:'actual-new-layout-mp4-inherited-visual-issue-resolution',productionId:PRODUCTION_ID,revisionId:REVISION_ID,newProductionPlanSha256:revision.newContext.planSha256,manifestSha256:revision.manifestSha256,courseId:lesson.courseId,course:lesson.course,lessonNo:10,scopePages:lesson.scopePages,reviewer,reviewedAt,video:ref(videoPath,VIDEO),automatedReport:ref(reportPath,REPORT),visualReview:ref(visualPath,sha(visualRaw)),sourceCommitReceipt:ref(row.sourceCommitReceiptFile,COMMIT),sourcePdf:lesson.sourceHashes['lesson.pdf'],pendingHoldSeed:row.upstreamHoldSeed,scopeIssue:revision.manifest.scope,actualWholeNewMp4Reviewed:true,allTargetPagesActuallyComparedWithCompleteOriginalAssets:true,allMediaActualPhasesViewed:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,captionBar:{heightPixels:80,actuallyChecked:true,sourceFooterNotCovered:true,bodyOrPicturesNotOverlapped:true},targetPages,upstreamHolds:[],media:media.map(m=>({page:m.page,sourceMedia:ref(m.file,m.sourceSha256),actualDifferentPhasesViewed:true,observation:'实际查看1283.5083/1285.6683/1288.3883秒：杆转向和两质点半径均改变，r=.467/.626/.893，角速度1.975/1.729/1.338，L均显示2.405；图内参数、模型限制与页脚/底栏分开。',samples:mediaIndex.samples.map(s=>({path:s.file,sha256:s.sha256,time:s.time})),unresolvedErrors:[]})),unresolvedErrors:[],limitations:note};
validateLayoutVisualResolution(resolution,{revision,lesson,row,report,visual,holds,assets,media,mediaIndex,videoRef:resolution.video,reportRef:resolution.automatedReport,visualRef:resolution.visualReview,commitRef:resolution.sourceCommitReceipt});
for(const i of inputs)await readExactFile(i.root,i.path,i.sha256);
for(const [file,data]of [[visualPath,visualRaw],[path.join(work,'layout_visual_resolution.json'),jb(resolution)]]){const f=await fs.open(file,'wx');try{await f.writeFile(data);await f.sync();}finally{await f.close();}need((await readExactFile(LAYOUT_ROOT,file,sha(data))).equals(data),'saved observation drift');}
console.log(JSON.stringify({visualReview:ref(visualPath,sha(visualRaw)),resolution:ref(path.join(work,'layout_visual_resolution.json'),sha(jb(resolution))),actualReviewedPages:31,actualFullSizePages:[3,7,10,12,14,21,23,27,28,31],actualMediaPhases:3,acceptanceOrPublicationPerformed:false}));

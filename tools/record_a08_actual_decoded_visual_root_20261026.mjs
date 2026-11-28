// Root's already-performed finite visual observations, not an automatic reviewer.
// Only records the exact new A08 MP4 actually viewed in this conversation.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha,same,PRODUCTION_ID,PUBLIC_ROOT} from './full_physics_production_plan.mjs';
import {LAYOUT_ROOT,OLD_ROOT,EVIDENCE_ROOT,REVISION_ID,loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile} from './prepare_physics_layout_revision.mjs';
import {originalMainAsset,enumerateOriginalHoldIssues,validateLayoutVisualResolution} from './full_physics_layout_publication_gate_a08_v2.mjs';
const self=fileURLToPath(import.meta.url),work=path.join(LAYOUT_ROOT,'dawua','lesson08');
const VIDEO='e4ecbd883b6da6acdabc2be61b8e03f065b0c7f697f237e8f918d666c352f99d',REPORT='d1f6af5037c19a45e0a9b38f4ebeb98120dd0ada904da323427579b1d01b5031';
const COMMIT='5179175737e7a319d276ebdf7b306521069ff166235d75c13b4fc10ca7c73f58';
const reviewedAt='2026-10-25T21:01:11.000Z',reviewer='Root: actual decoded contact sheets and full-size evidence viewed';
const need=(v,m)=>{if(!v)throw Error('A08 actual observation record: '+m);},jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),ref=(p,h)=>({path:p,sha256:h});
export async function main(args=process.argv.slice(2)){
 need(same(args,['--record-already-viewed-root-observations']),'one explicit fixed recording mode only');
 const revision=await loadLayoutRevision(),lesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===8);
 const baseline=await verifyLayoutLessonBaseline(revision,lesson,{requireCommitted:true}),row=baseline.row;
 need(baseline.ready===true&&baseline.receiptSha256===COMMIT&&same(row.targetPages,[10]),'actual fixed source commit differs');
 const inputs=[];
 async function read(root,p,h){const b=await readExactFile(root,p,h);inputs.push({root,path:p,sha256:sha(b)});return b;}
 const reportPath=path.join(work,'full_video_report.json'),videoPath=path.join(work,'lesson-full.mp4');
 const reportRaw=await read(LAYOUT_ROOT,reportPath,REPORT),report=JSON.parse(reportRaw);await read(LAYOUT_ROOT,videoPath,VIDEO);
 need(report.passed===true&&report.outputSha256===VIDEO&&same(report.scopePages,Array.from({length:27},(_,i)=>i+1)),'actual new27 report differs');
 const contactIndex=JSON.parse(await read(LAYOUT_ROOT,path.join(work,'review_sheets_full','index.json')));
 need(same(contactIndex.files.flatMap(f=>f.pages),lesson.scopePages),'viewed contacts do not cover all27');
 for(const c of contactIndex.files)await read(LAYOUT_ROOT,c.file);
 const samples=[];
 for(const page of lesson.scopePages){const d=report.decodeVerification.find(d=>d.page===page);need(d&&path.basename(d.file)===`page-${String(page).padStart(3,'0')}-1.png`,'first decoded page identity');const b=await read(LAYOUT_ROOT,d.file);samples.push({page,path:path.relative(work,d.file),sha256:sha(b)});}
 const visual={passed:true,reviewer,reviewedAt,note:'本人实际查看四张新MP4真实解码接触表覆盖全部27页；放大查看p6/10/15/18/22/27题目、答案、公式、单位和作业。p10与完整未裁原图及候选全页实际对照，端点轴O、中心轴C、d=L/2、I_O=I_C+Md²=ML²/3及整行说明均完整。p26实际查看三个新MP4不同相位，两杆转角、角速度随时间改变，非静止海报。各页字幕在独立80px底栏，未压原页脚、正文或图。未在本课看到新增历史人物肖像页；只对本课实际画面作结论。非连续逐帧播放、非原生PowerPoint验证、未新增听审或ASR、未作字幕逐词语义认证。',videoSha256:VIDEO,automatedReportSha256:REPORT,samples,method:'Actual decoded27-page contact sheets plus six full-size problem/answer/assignment frames, complete original target and three decoded media phases',pronunciationVerified:false,captionSemanticAlignmentVerified:false,unresolvedErrors:[]};
 const visualRaw=jb(visual),visualPath=path.join(work,'visual_review_full.json');
 const markdown=(await read(PUBLIC_ROOT,lesson.sourceHashes['lesson.md'].path,lesson.sourceHashes['lesson.md'].sha256)).toString('utf8');
 const assetPath=originalMainAsset(markdown,10,lesson.sourceDirectory),backup=JSON.parse(await read(EVIDENCE_ROOT,row.backup.receipt.path,row.backup.receipt.sha256));
 const original=backup.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===8).files.find(f=>path.normalize(f.relative)===path.relative(lesson.sourceDirectory,assetPath));need(original,'original asset ledger missing');await read(PUBLIC_ROOT,assetPath,original.sha256);
 const slide=report.sourceSlides.find(s=>s.page===10),preparedSourceSlide=ref(slide.file,slide.sha256);await read(LAYOUT_ROOT,slide.file,slide.sha256);
 const candidate=row.proof.pages.find(p=>p.page===10).candidatePng;await read(EVIDENCE_ROOT,candidate.path,candidate.sha256);
 const completeView=ref(path.join(OLD_ROOT,'static_answer_preflight_narration_20261024/dawua/lesson08/page-010-asset1-complete-source.png'),'f7d421d4f767dbddf11009b7a7f1083ef880c4941bd9208bf3a45ac7cdbe91ef');await read(OLD_ROOT,completeView.path,completeView.sha256);
 const descriptor=row.initialUpstreamVisualHolds[0],holdRaw=await read(OLD_ROOT,descriptor.path,descriptor.sha256),holdIssues=enumerateOriginalHoldIssues(JSON.parse(holdRaw),descriptor,lesson,row),holds=[{path:descriptor.path,sha256:descriptor.sha256,issues:holdIssues}];
 const mediaIndex=JSON.parse(await read(LAYOUT_ROOT,path.join(work,'review_sheets_full','media_frames_index.json'),'0946502001d4747e0b62963241e9ebffb5daee6ce3feb2df1a6224d6b71e6023'));
 const media=JSON.parse(await read(LAYOUT_ROOT,path.join(work,'media_manifest.json'))).media;
 need(media.length===1&&media[0].page===26&&mediaIndex.samples.length===3,'fixed actually viewed dynamic samples');
 for(const m of media)await read(PUBLIC_ROOT,m.file,m.sourceSha256);
 for(const s of mediaIndex.samples)await read(LAYOUT_ROOT,s.file,s.sha256);
 const assets=[{page:10,originalAsset:ref(assetPath,original.sha256),preparedSourceSlide}],decoded=report.decodeVerification.find(d=>d.page===10);
 const resolution={schemaVersion:1,kind:'actual-new-layout-mp4-inherited-visual-issue-resolution',productionId:PRODUCTION_ID,revisionId:REVISION_ID,newProductionPlanSha256:revision.newContext.planSha256,manifestSha256:revision.manifestSha256,courseId:lesson.courseId,course:lesson.course,lessonNo:8,scopePages:lesson.scopePages,reviewer,reviewedAt,video:ref(videoPath,VIDEO),automatedReport:ref(reportPath,REPORT),visualReview:ref(visualPath,sha(visualRaw)),sourceCommitReceipt:ref(row.sourceCommitReceiptFile,COMMIT),sourcePdf:lesson.sourceHashes['lesson.pdf'],pendingHoldSeed:row.upstreamHoldSeed,scopeIssue:revision.manifest.scope,actualWholeNewMp4Reviewed:true,allTargetPagesActuallyComparedWithCompleteOriginalAssets:true,allMediaActualPhasesViewed:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,captionBar:{heightPixels:80,actuallyChecked:true,sourceFooterNotCovered:true,bodyOrPicturesNotOverlapped:true},targetPages:[{page:10,...assets[0],candidatePage:candidate,decodedFrame:ref(decoded.file,samples.find(s=>s.page===10).sha256),completeOriginalAssetView:completeView,completeOriginalAssetViewSourceSha256:original.sha256,actualNewDecodedFrameViewed:true,completeOriginalAssetViewed:true,completeOriginalAssetViewUncropped:true,candidatePageViewed:true,clippingRestored:true,noNewOverlapOrOutOfBounds:true,observation:'新MP4 p10完整保留两轴、整杆、d=L/2及图底I_O=I_C+Md²=ML²/3和中心轴须过质心整句；与完整原图及候选逐项实际对照，未以杆可见代替检查底注。题答、图、原页脚与独立字幕栏分开。',unresolvedErrors:[]}],upstreamHolds:holds.map(h=>({...h,issues:h.issues.map(i=>({...i,resolvedInNewMp4:true,observation:'原图底公式和说明裁切在此新MP4 p10恢复；原raw hold保持不变，caption指图注而不是推断旧字幕缺陷。',unresolvedErrors:[]}))})),media:media.map(m=>({page:m.page,sourceMedia:ref(m.file,m.sourceSha256),actualDifferentPhasesViewed:true,observation:'实际新解码t=969.9667/972.1267/974.8467秒：中心轴杆和端点轴杆角度不同并随模型时间改变；角速度文字0.283→1.018→1.937及0.071→0.254→0.484，未见海报停帧或文字覆盖。',samples:mediaIndex.samples.map(s=>({path:s.file,sha256:s.sha256,time:s.time})),unresolvedErrors:[]})),unresolvedErrors:[],limitations:visual.note};
 validateLayoutVisualResolution(resolution,{revision,lesson,row,report,visual,holds,assets,media,mediaIndex,videoRef:resolution.video,reportRef:resolution.automatedReport,visualRef:resolution.visualReview,commitRef:resolution.sourceCommitReceipt});
 for(const i of inputs)await readExactFile(i.root,i.path,i.sha256);
 for(const [file,data]of [[visualPath,visualRaw],[path.join(work,'layout_visual_resolution.json'),jb(resolution)]]){const h=await fs.open(file,'wx');try{await h.writeFile(data);await h.sync();}finally{await h.close();}need((await readExactFile(LAYOUT_ROOT,file,sha(data))).equals(data),'saved observation differs');}
 return {visualReview:ref(visualPath,sha(visualRaw)),resolution:ref(path.join(work,'layout_visual_resolution.json'),sha(jb(resolution))),actualReviewedPages:27,actualFullSizePages:[6,10,15,18,22,27],actualMediaPhases:3,acceptanceOrPublicationPerformed:false,newListeningOrAsrPerformed:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e.stack);process.exitCode=1;});

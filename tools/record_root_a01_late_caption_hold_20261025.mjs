// Root's actual viewing of three published-video/full-original comparisons.
// Preserves the original publication and review evidence, adding only a fail-closed hold.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha,PRODUCTION_ID} from './full_physics_production_plan.mjs';
import {LAYOUT_ROOT,readExactFile,writeIndependentFiles} from './prepare_physics_layout_revision.mjs';
import {assertKnownNewLayoutHoldNames} from './full_physics_layout_publication_gate.mjs';
const d=path.resolve('tmp/physics_courseware_layout_revision_20261024/audits/published_original_image_recheck_narration_20261025/dawua-01'),work=path.join(LAYOUT_ROOT,'dawua','lesson01');
const invFile=path.join(d,'inventory.json'),raw=await fs.readFile(invFile),inv=JSON.parse(raw);
assert.equal(sha(raw),'ad94f7079805aa6db310752af17ceed51fc1ea959135322f0bf230999d167fc4');
assert.equal(inv.publicVideo.sha256,'8fac25d8a1154738647bf6bde5e111ddfdced83f7c5f8f684752d24385b014dd');
assert.equal(sha(await fs.readFile(inv.publicVideo.path)),inv.publicVideo.sha256);
const observations={18:'完整原SVG底部“图中仅示装置和已知条件，所求物理量留待分析”整行未出现在实际公开MP4图内。位置坐标、初末点与t/s本身仍在；不是字幕覆盖。',22:'完整原SVG底部“路程40 m；平均速度0.50 m/s 向东”整行在公开MP4图内缺失。人形、三条位移/路程箭头和起终点轴标仍在，右侧参考答案含相同结果不代表原图注完整保留。',25:'完整原SVG底部“位置坐标整体改变，初末位置差保持不变”整行在公开MP4图内缺失。两套坐标线、虚投影和位移箭头本身仍完整。'};
const issues=[];
for(const page of [18,22,25]){
 const p=inv.pages.find(p=>p.page===page),img=p.images[0];assert.equal(p.images.length,1);
 for(const r of [{path:img.path,sha256:img.sha256},img.completeRender,img.comparison,p.newPublishedDecode,{path:p.prepared.file,sha256:p.prepared.sha256}])assert.equal(sha(await fs.readFile(r.path)),r.sha256);
 issues.push({page,description:observations[page],actualComparisonViewed:true,originalAsset:{path:img.path,sha256:img.sha256},completeOriginalView:img.completeRender,actualPublishedDecodedFrame:p.newPublishedDecode,preparedSourceSlide:p.prepared,comparison:img.comparison});
}
const record={schemaVersion:1,kind:'late_confirmed_published_video_original_diagram_caption_loss',status:'hold_published_a01_needs_preserved_additive_layout_repair',productionId:PRODUCTION_ID,newProductionPlanSha256:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',courseId:'dawua',course:'大学物理A',lessonNo:1,reviewer:'Codex-root-actual-late-comparison',reviewedAt:new Date().toISOString(),passed:false,confirmedVisualDefect:true,unresolvedErrors:issues,actualPublicVideo:inv.publicVideo,actualPublicationReceipt:inv.receipt,automatedReport:inv.automatedReport,diagnosticInventory:{path:invFile,sha256:sha(raw)},previousPassAndReceiptBytesPreserved:true,priorPublicationNoLongerCountsAsCurrentVisualQualityPassed:true,originalPublicFilesNotDeletedOrOverwritten:true,sourceOrAudioChanged:false,newPublicationAllowed:false,newListeningPerformed:false,newAsrInferencePerformed:false,limitations:'Root实际查看18/22/25三张真实公开MP4解码与完整原MD图并排比较，确认底注遗漏。独立agent在另份报告记录全24有图页观察；本root记录不冒称自己新看了全部24完整原图或原生PPT。所有旧pass/acceptance/receipt/quality保留历史，此新hold使旧strict gate拒绝当前再发布/当前有效性。旧公共索引18是此前实物写入时点，已不代表本课现已复查通过；后续必须保留式修复和受控索引更新，不手改原generation哈希。'};
const file=path.join(work,'additional_visual_hold_full_original_captions_20261025.json'),data=Buffer.from(JSON.stringify(record,null,2)+'\n');
await writeIndependentFiles(LAYOUT_ROOT,[[file,data]]);await readExactFile(LAYOUT_ROOT,file,sha(data));
let blocked=false;try{assertKnownNewLayoutHoldNames(await fs.readdir(work),'work');}catch(e){blocked=String(e).includes(path.basename(file));console.log(String(e));}assert.equal(blocked,true);
console.log(JSON.stringify({file,sha256:sha(data),actualLateIssues:[18,22,25],strictGateRejectsNewHold:true,publicFilesModified:0,indexWrites:0}));

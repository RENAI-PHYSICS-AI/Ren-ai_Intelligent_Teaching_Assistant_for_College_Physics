// Only the two A04 comparisons root actually viewed; not an exhaustive class review.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha,PRODUCTION_ID} from './full_physics_production_plan.mjs';
import {LAYOUT_ROOT,writeIndependentFiles} from './prepare_physics_layout_revision.mjs';
import {assertKnownNewLayoutHoldNames} from './full_physics_layout_publication_gate.mjs';
const inventoryFile=path.resolve('tmp/physics_courseware_layout_revision_20261024/audits/published_original_image_recheck_narration_20261025/dawua-04/inventory.json'),raw=await fs.readFile(inventoryFile),j=JSON.parse(raw);
assert.equal(sha(raw),'f075f1600f7c5bf8f17beb8caad5070e60cf45759a81abcf57d20d6232181c4e');
assert.equal(j.publicVideo.sha256,'6aa878c7d377879d3d1087dec136a42a619b1c55937f6577846c858959da2354');
assert.equal(sha(await fs.readFile(j.publicVideo.path)),j.publicVideo.sha256);
const descriptions={13:'完整原图底行“a = F/(m₁+m₂)；后方物块的 T = m₁a”在实际公开MP4图内缺失。两物块、绳、力/加速度箭头仍在，右侧相同公式不等于原图底注完整保留。',15:'完整原图底行“图中仅示装置和已知条件，所求物理量留待分析”在公开MP4图内缺失。圆轨道下弧完整，不能因此推断原图底注也完整。'};
const issues=[];
for(const page of [13,15]){const p=j.pages.find(x=>x.page===page),im=p.images[0];assert.equal(p.images.length,1);for(const r of [{path:im.path,sha256:im.sha256},im.completeRender,im.comparison,p.newPublishedDecode,{path:p.prepared.file,sha256:p.prepared.sha256}])assert.equal(sha(await fs.readFile(r.path)),r.sha256);issues.push({page,description:descriptions[page],actualComparisonViewed:true,originalAsset:{path:im.path,sha256:im.sha256},completeOriginalView:im.completeRender,actualPublishedDecodedFrame:p.newPublishedDecode,preparedSourceSlide:p.prepared,comparison:im.comparison});}
const work=path.join(LAYOUT_ROOT,'dawua','lesson04'),file=path.join(work,'additional_visual_hold_full_original_captions_20261025.json');
const r={schemaVersion:1,kind:'late_confirmed_published_video_original_diagram_caption_loss',status:'hold_published_a04_needs_preserved_additive_layout_repair',productionId:PRODUCTION_ID,newProductionPlanSha256:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',courseId:'dawua',course:'大学物理A',lessonNo:4,reviewer:'Codex-root-actual-late-comparison',reviewedAt:new Date().toISOString(),passed:false,confirmedVisualDefect:true,unresolvedErrors:issues,actualPublicVideo:j.publicVideo,actualPublicationReceipt:j.receipt,automatedReport:j.automatedReport,diagnosticInventory:{path:inventoryFile,sha256:sha(raw)},previousPassAndReceiptBytesPreserved:true,priorPublicationNoLongerCountsAsCurrentVisualQualityPassed:true,originalPublicFilesNotDeletedOrOverwritten:true,sourceOrAudioChanged:false,newPublicationAllowed:false,newListeningPerformed:false,newAsrInferencePerformed:false,limitations:'Root实际查看p13/p15的真正公开MP4解码与完整原MD图并排比较。独立agent仍在检查本课其余原图，本记录仅确认这两页，不声称scope穷尽或原生PPT应用渲染。所有旧pass/acceptance/receipt/quality保留历史；新hold使现有strict gate拒绝当前有效性和再发布。旧索引18是此前写入时点，不能再当当前有效完成数。后续必须保留式修复/受控索引，不手改generation。'};
const data=Buffer.from(JSON.stringify(r,null,2)+'\n');await writeIndependentFiles(LAYOUT_ROOT,[[file,data]]);
let blocked=false;try{assertKnownNewLayoutHoldNames(await fs.readdir(work),'work');}catch(e){blocked=String(e).includes(path.basename(file));console.log(String(e));}assert.equal(blocked,true);
console.log(JSON.stringify({file,sha256:sha(data),knownLateIssues:[13,15],scopeExhaustive:false,strictGateRejectsNewHold:true,publicFilesModified:0,indexWrites:0}));

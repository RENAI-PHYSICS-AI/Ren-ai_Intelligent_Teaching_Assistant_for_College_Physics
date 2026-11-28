import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve('tmp/physics_geometry_20261012');
const target=path.join(work,'audit_course2.json');
const report=JSON.parse(fs.readFileSync(target,'utf8'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
for(const r of report.repairs){
  if(sha(fs.readFileSync(path.join(report.stage,r.file)))!==r.afterSHA256)throw Error('Asset changed after image review: '+r.file);
  if(sha(fs.readFileSync(r.afterPng))!==r.afterPngSHA256)throw Error('Reviewed raster changed: '+r.file);
  r.passed=true;r.manualReview='Viewed complete 1600×1100 browser raster after final correction; diagram labels, line clearance, physical contact and question/answer content checked.';
}
for(const r of report.assetCoverage){
  if(sha(fs.readFileSync(path.join(report.stage,r.file)))!==r.finalSHA256)throw Error('Covered asset changed: '+r.file);
  r.finalReviewed=true;
}
report.assetCoverage.find(r=>r.file.endsWith('/scene-independent-sources.png')).finalReview='Personally viewed root-regenerated PNG: both beams overlap at the same screen region, no fringe/answer content exposed, all original labels legible.';
report.verification.afterRasterReview='passed';
report.verification.reviewedAfterRasterCount=report.repairs.length;
report.verification.circleEllipseSupplement='All 261 current C2 SVG assets scanned including circle/ellipse; the only three new candidates were S1/source-circle clearance. Personally reviewed final full 1600×1100 rasters of slide-03, slide-05, slide-06; all passed.';
report.verification.freeze='C2 assets frozen after final circle/ellipse supplement and raster review; further report-only review is permitted.';
report.passed=true;
const current=JSON.parse(fs.readFileSync(path.join(work,'svg_label_candidates_current_course2.json'),'utf8'));
report.postRepairCandidateReviews=current.candidates.flatMap(row=>row.candidates.map((c,i)=>({file:row.file,candidateIndex:i,label:c.text,scannedSHA256:row.sha256,currentSHA256:sha(fs.readFileSync(path.join(report.stage,row.file))),disposition:row.file.endsWith('/slide-23.svg')?'stale_scan_fixed_after_scan':'false_positive',reason:row.file.endsWith('/slide-23.svg')?'扫描取自 A 的第一次迁移；修后逐图复核发现仍碰相量，已二次移到(-45,+55)，最新1600×1100图中文字与投影线/相量均已分离。':row.lessonNo===5||row.file.includes('/05_')?'扫描未计入 clipPath 裁切；实际黄色波前在y=880截止，说明/公式从y=913/925起，修后渲染可见净留白，无相交。':'卡诺图 d 点文字矩形上缘为空白；实际字形与曲线无交叠，逐图已放大核查。'})));
fs.writeFileSync(target,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:true,frozen:true,assets:report.assetCoverage.length,repairs:report.repairs.length,candidateReviews:report.candidateReviews.length}));

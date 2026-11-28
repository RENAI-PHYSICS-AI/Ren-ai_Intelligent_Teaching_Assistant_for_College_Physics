import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve('tmp/physics_geometry_20261012');
const stage=path.resolve('output/大学物理课件_几何标注修订_20261012');
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const extraFile=path.join(work,'final_pdf_geometry_repairs.json');
const extra=JSON.parse(fs.readFileSync(extraFile,'utf8'));
const auditFile=path.join(work,'audit_course1.json'),repairFile=path.join(work,'repair_course1.json');
const audit=JSON.parse(fs.readFileSync(auditFile,'utf8')),repairs=JSON.parse(fs.readFileSync(repairFile,'utf8'));
for(const r of extra.records){
  if(sha(path.join(stage,r.file))!==r.afterSha256||sha(r.preview)!==r.previewSha256)throw Error('Changed after final raster review '+r.file);
  r.passed=true;r.review='Personally viewed full 1600×1100 raster: label border clearance, label-label clearance, all vector/physical geometry, and teaching/math content passed.';
  const coverage=audit.assetCoverage.find(c=>c.file===r.file);
  coverage.passed=true;coverage.findings.at(-1).passed=true;coverage.findings.at(-1).review=r.review;
  repairs.records.find(c=>c.file===r.file).changes.at(-1).passed=true;
}
for(const r of audit.assetCoverage)if(sha(path.join(stage,r.file))!==r.sha256)throw Error('Coverage SHA mismatch '+r.file);
extra.passed=true;audit.passed=true;
audit.finalPdfCrossCheck.status='Two geometry refinements passed full-size raster review; asset scope frozen, final PDF/PPT update remains required.';
fs.writeFileSync(extraFile,JSON.stringify(extra,null,2)+'\n');
fs.writeFileSync(auditFile,JSON.stringify(audit,null,2)+'\n');
fs.writeFileSync(repairFile,JSON.stringify(repairs,null,2)+'\n');
console.log(JSON.stringify({passed:true,assetsVerified:audit.assetCoverage.length,refinements:extra.records.length}));

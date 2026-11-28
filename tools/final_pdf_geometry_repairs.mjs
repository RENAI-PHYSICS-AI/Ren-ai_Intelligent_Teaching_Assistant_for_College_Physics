import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const work=path.resolve('tmp/physics_geometry_20261012');
const stage=path.resolve('output/大学物理课件_几何标注修订_20261012');
const auditFile=path.join(work,'audit_course1.json');
const repairFile=path.join(work,'repair_course1.json');
const audit=JSON.parse(fs.readFileSync(auditFile,'utf8'));
const repairs=JSON.parse(fs.readFileSync(repairFile,'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const specs=[
  {file:'大学物理1/05_功、动能定理、功能原理与机械能守恒/assets/slide-05.svg',lessonNo:5,page:5,beforeSha256:'77b54301cd88840a79184bc027ecda0272c1fa395c77c4e083f7ba15807d3988',kind:'label-font-size',text:'总功',fontSizeBefore:44,fontSizeAfter:32,reason:'Final merged-PDF review found total-work label touching both panel borders x760/x840; 32 px label occupies x768..832 and clears both borders.'},
  {file:'大学物理1/12_磁感应强度与磁场的高斯定理/assets/slide-15.svg',lessonNo:12,page:20,beforeSha256:'dff2fd3adc4193e0cf2580850aa3654f1e765abdd4e243740af4d6dbdde50700',kind:'label-label-clearance',text:'圆心',oldTransform:[-35,-35],newTransform:[-110,100],reason:'Final merged-PDF review found circle-center caption crossing F_B math glyph; place caption below and left of center, preserving every math glyph and vector.'}
];
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const {chromium}=require('./index.js');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
const page=await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:1});
for(const spec of specs){
  const row=audit.assetCoverage.find(r=>r.file===spec.file);
  if(row.sha256!==spec.beforeSha256)throw Error('Audit before SHA mismatch '+spec.file);
  const data=fs.readFileSync(path.join(stage,spec.file));spec.afterSha256=hash(data);
  await page.setContent('<style>html,body{margin:0}</style>'+data.toString('utf8'));
  spec.preview=row.preview;
  await page.screenshot({path:spec.preview});spec.previewSha256=hash(fs.readFileSync(spec.preview));
  spec.passed=false;spec.review='pending manual full-size raster review';
  row.previousFinalSha256=row.sha256;row.sha256=spec.afterSha256;
  row.previewSha256=spec.previewSha256;row.previewMatchesCurrentAsset=true;
  row.passed=false;row.findings.push(spec);row.repairedBy='geometry_c1_audit; final PDF cross-check geometry_c2_audit';
  const repair=repairs.records.find(r=>r.file===spec.file);
  repair.previousPassSha256=repair.afterSha256;repair.afterSha256=spec.afterSha256;repair.bytes=data.length;repair.changes.push(spec);
}
await browser.close();
audit.passed=false;
audit.finalPdfCrossCheck={reviewedChangedPages:80,geometryRefinements:specs.map(s=>({lessonNo:s.lessonNo,page:s.page,file:s.file})),status:'pending raster confirmation'};
fs.writeFileSync(auditFile,JSON.stringify(audit,null,2)+'\n');
fs.writeFileSync(repairFile,JSON.stringify(repairs,null,2)+'\n');
fs.writeFileSync(path.join(work,'final_pdf_geometry_repairs.json'),JSON.stringify({reviewer:'geometry_c2_audit cross-check',passed:false,records:specs},null,2)+'\n');
console.log(JSON.stringify(specs.map(s=>({file:s.file,afterSha256:s.afterSha256,preview:s.preview}))));

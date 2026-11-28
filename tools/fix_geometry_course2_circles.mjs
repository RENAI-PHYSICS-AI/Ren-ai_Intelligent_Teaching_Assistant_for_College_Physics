import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const work=path.resolve('tmp/physics_geometry_20261012');
const stage=path.resolve('output/大学物理课件_几何标注修订_20261012');
const target=path.join(work,'audit_course2.json');
const report=JSON.parse(fs.readFileSync(target,'utf8'));
const scan=JSON.parse(fs.readFileSync(path.join(work,'svg_label_candidates_ellipse_current_c2_course2.json'),'utf8'));
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const changed=[];
const reason='S₁ 下标紧贴实心光源圆左上边缘；仅将数学标签外层整体向左上平移(-35,-25)，保留波源位置、传播路径、数学字形和物理内容。';
for(const stem of ['slide-03.svg','slide-05.svg','slide-06.svg']){
  const row=report.assetCoverage.find(r=>r.lessonNo===5&&path.basename(r.file)===stem);
  const file=path.join(stage,row.file),before=fs.readFileSync(file,'utf8');
  if(hash(before)!==row.finalSHA256)throw Error('Unexpected stage edit '+row.file);
  const needle='<g data-math-label="S₁"';
  if(!before.includes(needle))throw Error('Missing exact S1 math group '+row.file);
  const after=before.replace(needle,'<g transform="translate(-35 -25)" data-math-label="S₁"');
  const text=s=>[...s.matchAll(/<(?:title|tspan)\b[^>]*>([^<]*)<\/(?:title|tspan)>/g)].map(m=>m[1]);
  const semantic=s=>[...s.matchAll(/data-math-(?:label|tex)="[^"]*"/g)].map(m=>m[0]);
  const glyph=s=>[...s.matchAll(/<path id="math-[^>]+>|<use [^>]+>/g)].map(m=>m[0]);
  for(const getter of [text,semantic,glyph])if(JSON.stringify(getter(before))!==JSON.stringify(getter(after)))throw Error('Teaching/math modification '+row.file);
  fs.writeFileSync(file,after);
  let repair=report.repairs.find(r=>r.file===row.file);
  if(!repair){repair={file:row.file,lessonNo:5,pages:row.pages,beforeSHA256:row.sha256,reason,textAndMathUnchanged:true};report.repairs.push(repair);}
  else repair.reason+=' '+reason;
  repair.supplementalSteps=[...(repair.supplementalSteps??[]),{kind:'circle-label-clearance',beforeSHA256:hash(before),afterSHA256:hash(after),reason}];
  repair.afterSHA256=hash(after);repair.passed=false;
  repair.manualReview='pending final circle-label raster review';
  row.finalSHA256=repair.afterSHA256;row.status='fixed';row.finalReviewed=false;
  changed.push(repair);
}
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/package.json');
const {chromium}=require('./index.js');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
const page=await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:1});
for(const row of changed){
  const png=path.join(work,'course2_after',`c2_05_${path.basename(row.file,'.svg')}.png`);
  await page.setContent('<style>html,body{margin:0;background:#071e2c}</style>'+fs.readFileSync(path.join(stage,row.file),'utf8'));
  await page.screenshot({path:png});row.afterPng=png;row.afterPngSHA256=hash(fs.readFileSync(png));
}
await browser.close();
report.circleEllipseCandidateReviews=scan.candidates.flatMap(row=>row.candidates.map((c,index)=>({file:row.file,candidateIndex:index,label:c.text,scannedSHA256:row.sha256,currentSHA256:hash(fs.readFileSync(path.join(stage,row.file))),disposition:c.hits.some(h=>['circle','ellipse'].includes(h.tag))?'fixed':'false_positive',reason:c.hits.some(h=>['circle','ellipse'].includes(h.tag))?reason:row.file.includes('/05_')?'已核查的 clipPath 假阳性：下方波前显示范围止于 y880，而实际说明/公式从 y913/y925 起，当前高分预览未相交。':'已核查的卡诺图 d 点 bbox 假阳性：实际字形与曲线有可见间距，命中为空白上沿。'})));
report.summary.svgRepaired=report.repairs.length;
report.summary.circleEllipseScannedFiles=scan.scannedFiles;
report.summary.circleEllipseAdditionalFiles=3;
report.summary.circleEllipseAdditionalItems=3;
report.verification.afterRasterReview='pending_circle_supplement';
report.verification.freeze='C2 temporarily unfrozen for three S1 label clearance refinements only.';
report.passed=false;
fs.writeFileSync(target,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({changed:changed.map(r=>r.file),totalRepairs:report.repairs.length}));

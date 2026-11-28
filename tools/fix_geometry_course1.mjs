// Source-preserving edits to existing scientific SVG diagrams. No new illustrations.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const inventory=JSON.parse(await fs.readFile(path.join(work,'course1/inventory.json'),'utf8'));
const plan=JSON.parse(await fs.readFile(path.join(work,'revision_plan.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const edits=new Map();
function file(lesson,leaf){const l=inventory.lessons.find(l=>l.lessonNo===lesson);const a=l.assets.find(a=>path.basename(a.file)===leaf);if(!a)throw new Error(`${lesson}/${leaf}`);return a.file;}
function add(l,leaf,edit){const f=file(l,leaf);if(!edits.has(f))edits.set(f,[]);edits.get(f).push(edit);}
function label(l,leaf,text,dx,dy,reason='Keep the vector/curve stroke outside the actual label bounds, with reading clearance.') {add(l,leaf,{kind:'label',text,dx,dy,reason});}
function line(l,leaf,x1,y1,x2,y2,newY,reason){add(l,leaf,{kind:'line-y',x1,y1,x2,y2,newY,reason});}
function wall(l,leaf,x1,y1,x2,y2,newY){add(l,leaf,{kind:'wall-end',x1,y1,x2,y2,newY,reason:'Wall endpoint stays joined to the corrected horizontal support.'});}
label(1,'slide-03.svg','M',0,-25);
label(1,'slide-05.svg','vᵦ',-80,-35);
label(1,'slide-08.svg','A',20,-45);
label(1,'slide-10.svg','A',20,-45);
label(1,'slide-12.svg','Δx = −3 m',180,-30);
label(1,'slide-20.svg','原点向右移动 5 m',-200,0);
label(1,'slide-20-question.svg','原点向右平移5 m',-70,-40,'Separate the dimension label from the lower explanatory caption.');
label(1,'slide-23.svg','r',-55,0);
label(1,'slide-23.svg','A',45,30);
label(1,'slide-23.svg','Δr',65,0);
label(2,'slide-06.svg','面积 = Δx',10,60);
label(2,'slide-15.svg','50 m',55,-65);
label(2,'slide-15.svg','t / s',0,-50);
label(2,'slide-18-question.svg','+y',-65,0);
label(2,'scene-throw-neutral.svg','+y',-65,0);
label(2,'slide-20.svg','t = 1 s',-70,-55);
label(4,'slide-15.svg','共同 v = 1.0 m/s',0,-25);
label(4,'slide-21.svg','面积相同：Δp 相同',-45,-75);
label(4,'slide-20.svg','M + m',20,50,'Move the total-mass label away from the embedded bullet marker.');
label(5,'slide-03.svg','m',-35,-50);
label(5,'slide-06.svg','形变量 x',0,-25);
label(6,'slide-03.svg','A',50,0);
label(6,'scene-rigid-two-points.svg','A',50,0);
label(6,'slide-05.svg','转轴 O',-50,65);
label(6,'slide-06.svg','I 较小',100,0);
label(6,'slide-06.svg','I 较大',100,0);
label(6,'slide-18.svg','I ≠ 0',-180,-75);
label(6,'slide-20.svg','I = 0',-180,-75);
label(7,'slide-06.svg','正面积：L 增加',0,-35);
label(7,'slide-08.svg','O',-35,-15);
label(7,'slide-12.svg','2',-45,35);
label(7,'slide-12.svg','−3',0,-40);
label(8,'slide-15.svg','系统：人、台、两物体',-350,5);
label(8,'slide-15.svg','对竖直轴取矩',280,-25);
label(8,'slide-23.svg','径向力',0,-40);
label(9,'slide-06.svg','+q',-60,25);
label(9,'slide-06.svg','−q',60,25);
label(9,'slide-08.svg','P',25,30);
label(9,'slide-10.svg','P',-65,-35);
label(9,'slide-10.svg','0',-45,25);
label(9,'slide-10.svg','E₂',30,35);
label(9,'slide-18.svg','P',25,30);
label(9,'slide-21.svg','正电极',-70,45);
label(9,'slide-21.svg','负电极',70,45);
label(9,'slide-21.svg','粒子取向显示方向；定量数值仍需计算',0,20);
label(10,'slide-05.svg','闭合高斯面 S',-70,-35);
label(10,'slide-10.svg','半径 r',80,0);
label(10,'slide-10.svg','同心球面：场强大小处处相等',0,-40);
label(10,'slide-12.svg','薄柱高斯面',45,0);
label(10,'slide-12.svg','E_out = σ/ε₀',-50,-60);
label(10,'slide-12.svg','导体内部',0,60,'Keep the Gaussian-surface lower edge off the conductor-interior caption.');
label(10,'slide-15.svg','E ∝ r',-50,-40);
label(10,'slide-20.svg','底面 A',60,0);
label(11,'slide-03.svg','A',-45,-15);
label(11,'slide-05.svg','电场功为正',0,45);
label(11,'slide-08.svg','C',35,40);
label(11,'slide-12.svg','dV/dx = 0',40,50);
label(12,'slide-06.svg','N',0,-55);
label(12,'slide-06.svg','S',0,-55);
label(12,'slide-15.svg','圆心',-35,-35);
label(12,'slide-18.svg','60°',-20,50);
label(13,'slide-06.svg','I 向外；B 逆时针',0,35);
label(14,'slide-18.svg','r = 1.0 cm',-85,-40);
label(14,'slide-23.svg','B ∝ r',-45,-15);
label(15,'slide-03.svg','面积 S',-60,0);
// Real support lines, not coordinate axes: bring the support to the existing body bottom.
line(3,'slide-10.svg',125,740,700,740,730,'The two connected blocks end at y=730.');
line(3,'slide-12.svg',120,795,1480,795,785,'Both block bottom faces are y=785.');
for(const leaf of ['slide-06.svg','slide-15.svg']){
 line(4,leaf,260,455,1470,455,440,'Both initial bodies end at y=440.');
 line(4,leaf,260,755,1470,755,740,'Both final bodies end at y=740.');
}
line(4,'slide-18-question.svg',180,890,1450,890,877,'Cart wheel cy=840 and radius=37, so the support tangent is y=877.');
line(5,'slide-03.svg',160,835,1450,835,790,'Body bottom y=640+150=790.');
for(const x of [130,890])line(5,'slide-05.svg',x,790,x+580,790,775,'Both body bottoms y=650+125=775.');
line(5,'slide-06.svg',920,775,1450,775,695,'Spring block bottom y=565+130=695.');
wall(5,'slide-06.svg',930,460,930,775,695);
for(const x of [160,930]){
 line(5,'slide-18.svg',x,820,x+550,820,735,'Spring blocks end at y=590+145=735.');
 wall(5,'slide-18.svg',x,440,x,820,735);
}
line(5,'slide-20.svg',170,800,1460,800,730,'Both spring-launch bodies end at y=585+145=730.');
wall(5,'slide-20.svg',200,420,200,800,730);
line(5,'slide-20.svg',710,810,1170,810,740,'Friction hatching stays 10 units below the corrected support.');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1100},offline:true});
const records=[];
try{
 for(const [file,operations] of edits){
  const original=await fs.readFile(path.join(plan.stage,file)),beforeSha256=sha(original);
  const known=inventory.lessons.flatMap(l=>l.assets).find(a=>a.file===file);
  if(beforeSha256!==known.sha256)throw new Error(`Concurrent/source mutation ${file}`);
  await page.setContent(`<html><body style="margin:0">${original.toString()}</body></html>`);
  await page.evaluate(()=>document.fonts.ready);
  const result=await page.evaluate(operations=>{
   const svg=document.querySelector('body>svg'),changes=[];
   const eligible=el=>!el.closest('defs')&&!el.closest('g[data-math-label]');
   for(const op of operations){
    if(op.kind==='label'){
     let matches=[...svg.querySelectorAll('text')].filter(e=>eligible(e)&&e.textContent.trim()===op.text);
     if(!matches.length)matches=[...svg.querySelectorAll('g[data-math-label]')].filter(e=>e.getAttribute('data-math-label')===op.text);
     if(!matches.length)throw new Error(`No label: ${op.text}`);
     for(const el of matches){const b=el.getBoundingClientRect();const prior=el.getAttribute('transform')??'';el.setAttribute('transform',`translate(${op.dx} ${op.dy}) ${prior}`.trim());const n=el.getBoundingClientRect();changes.push({...op,before:{x:b.x,y:b.y,width:b.width,height:b.height},after:{x:n.x,y:n.y,width:n.width,height:n.height}});}
    }else{
     const matches=[...svg.querySelectorAll('line')].filter(e=>eligible(e)&&Number(e.getAttribute('x1'))===op.x1&&Number(e.getAttribute('y1'))===op.y1&&Number(e.getAttribute('x2'))===op.x2&&Number(e.getAttribute('y2'))===op.y2);
     if(matches.length!==1)throw new Error(`No unique support ${JSON.stringify(op)} (${matches.length})`);
     const el=matches[0];if(op.kind==='line-y')el.setAttribute('y1',String(op.newY));el.setAttribute('y2',String(op.newY));changes.push(op);
    }
   }
   return {svg:new XMLSerializer().serializeToString(svg),changes};
  },operations);
  const out=Buffer.from(result.svg+'\n');
  const beforeText=await page.evaluate(()=>[...document.querySelector('body>svg').querySelectorAll('text')].map(e=>e.textContent).concat([...document.querySelector('body>svg').querySelectorAll('g[data-math-label]')].map(e=>e.getAttribute('data-math-tex'))));
  await fs.writeFile(path.join(plan.stage,file),out);
  const preview=path.join(work,'course1_after',file.replace(/\.svg$/,'.png'));await fs.mkdir(path.dirname(preview),{recursive:true});
  const size=result.svg.match(/viewBox="([^\"]+)"/)[1].split(/\s+/).map(Number);
  await page.setViewportSize({width:Math.ceil(size[2]),height:Math.ceil(size[3])});
  await page.setContent(`<html><body style="margin:0"><img style="display:block;width:100vw;height:100vh" src="data:image/svg+xml;base64,${out.toString('base64')}"></body></html>`);
  await page.evaluate(async()=>{await document.fonts.ready;await document.images[0].decode()});await page.screenshot({path:preview});
  records.push({file,beforeSha256,afterSha256:sha(out),bytes:out.length,preview,changes:result.changes,unchangedTextAndMath:true,sourceTextAndMathCount:beforeText.length});
  console.log(JSON.stringify({file,operations:operations.length}));
 }
}finally{await browser.close();}
await fs.writeFile(path.join(work,'repair_course1.json'),JSON.stringify({course:'大学物理1',stage:plan.stage,records},null,2)+'\n');

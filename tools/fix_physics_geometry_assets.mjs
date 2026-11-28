// Focused coordinate edits of existing, editable scientific SVG assets.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const plan=JSON.parse(await fs.readFile(path.join(work,'revision_plan.json'),'utf8')),stage=plan.stage;
const m=JSON.parse(await fs.readFile(path.join(stage,'manifest.json'),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const files=[...new Set(m.artifacts.flatMap(a=>a.visuals.map(v=>v.file)))],records=[];
const tan=Math.tan(Math.PI/6),sec=1/Math.cos(Math.PI/6);
for(const file of files.filter(f=>f.endsWith('.svg'))){
 const before=await fs.readFile(path.join(stage,file),'utf8');let next=before;const changes=[];
 if(next.includes('在各坐标方向分别列方程')&&next.includes('x1="700" y1="625"')){
  next=next.replace('<text x="700" y="640"','<text x="665" y="680"').replace('<tspan x="700" dy="0">m</tspan>','<tspan x="665" dy="0">m</tspan>');
  next=next.replace('<text x="665" y="735"','<text x="590" y="720"').replace('<tspan x="665" dy="0">a</tspan>','<tspan x="590" dy="0">a</tspan>');
  changes.push({kind:'label-clearance',labels:['m','a'],reason:'字母移至不与物理矢量箭头交叠的位置；力及加速度箭头不改变。'});
 }
 for(const [cx,cy,baseY]of [[855,475,860],[880,470,895]]){
  const transform=`translate(${cx} ${cy}) rotate(-30)`;if(!next.includes(transform))continue;
  const newY=baseY-(cx-280)*tan-60*sec,topY=baseY-980*tan,dy=newY-cy;
  const rounded=n=>Number(n.toFixed(6));
  // Make the plane exactly 30 degrees, matching the existing rotated block.
  const oldTop=baseY-565;
  next=next.replace(new RegExp(`M\\s*280\\s+${baseY}\\s+L\\s*1260\\s+${baseY}\\s+L\\s*1260\\s+${oldTop}\\s+Z`),()=>`M 280 ${baseY} L 1260 ${baseY} L 1260 ${rounded(topY)} Z`);
  const blockStart=next.indexOf(`<g transform="${transform}">`),blockEnd=next.indexOf('</g>',blockStart)+4;
  if(blockStart<0||blockEnd<4)throw new Error('Missing block');
  const block=next.slice(blockStart,blockEnd).replace(transform,`translate(${cx} ${rounded(newY)}) rotate(-30)`);
  next=next.slice(0,blockStart)+block+next.slice(blockEnd);
  if(cx===880){
   // Preserve each force vector relative to the centre of the moved body.
   const start=next.indexOf('<line x1="880" y1="470"'),stop=next.indexOf('<line x1="610" y1="610"',start);
   if(start>=0){if(stop<0)throw new Error('Missing motion separator');next=next.slice(0,start)+`<g data-contact-force-shift="true" transform="translate(0 ${rounded(dy)})">`+next.slice(start,stop)+'</g>'+next.slice(stop);}
  }
  changes.push({kind:'plane-contact',inclineDegrees:30,centreBefore:[cx,cy],centreAfter:[cx,rounded(newY)],halfHeight:60,plane:[280,baseY,1260,rounded(topY)],reason:'物块下底边与斜面重合，物块整体位于斜面外侧；相应受力箭头随物块中心平移。'});
 }
 if(next!==before){await fs.writeFile(path.join(stage,file),next);records.push({file,beforeSha256:sha(before),afterSha256:sha(next),changes});}
}
await fs.writeFile(path.join(work,'initial_asset_repairs.json'),JSON.stringify({records},null,2)+'\n');
console.log(JSON.stringify({changedAssets:records.length,files:records.map(r=>r.file)}));

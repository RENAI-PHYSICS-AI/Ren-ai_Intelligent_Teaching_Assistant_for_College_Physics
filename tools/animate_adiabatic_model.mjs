// Animate the existing code-native scientific SVG using thermodynamic data.
// This is a macroscopic ideal-gas model, not a microscopic gas simulation.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__adiabatic__.cjs');
const sharp=require('sharp');

const work=path.resolve('tmp/physics_motion_revision_20261018');
const inputs=JSON.parse(await fs.readFile('tmp/physics_complete_20261018/media_generation.json','utf8'));
const source=inputs.topics.find(x=>x.topic_id==='adiabatic_expansion');
const original=await fs.readFile(source.source_asset_path,'utf8');
const originalSha=crypto.createHash('sha256').update(original).digest('hex');
if(originalSha!==source.source_asset_sha256)throw Error('Original vector asset changed');
const folder=path.join(work,'adiabatic_frames');
await fs.mkdir(folder,{recursive:true});
const fps=24,count=192,width=1280,height=720;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
let state=914715;
function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
const particles=Array.from({length:24},()=>{
  const angle=2*Math.PI*random(),speed=160+110*random();
  return {x:330+270*random(),y:380+380*random(),vx:speed*Math.cos(angle),vy:speed*Math.sin(angle)};
});
const records=[];
function label(x,y,value,size=34,fill='#c0e8d0'){
  return `<text x="${x}" y="${y}" fill="${fill}" font-family="Microsoft YaHei, sans-serif" font-size="${size}">${value}</text>`;
}
for(let i=0;i<count;i++){
  const t=i/fps,u=Math.max(0,Math.min(1,(t-.8)/6.4));
  const progress=u*u*(3-2*u),V=1+progress,T=V**(-2/3),P=V**(-5/3),W=1-T;
  const piston=315+300*V,scale=Math.sqrt(T);
  if(i)for(const point of particles){
    point.x+=point.vx*scale/fps;point.y+=point.vy*scale/fps;
    const left=326,right=piston-11,top=376,bottom=764;
    if(point.x<left){point.x=2*left-point.x;point.vx=Math.abs(point.vx);}
    if(point.x>right){point.x=2*right-point.x;point.vx=-Math.abs(point.vx);}
    if(point.y<top){point.y=2*top-point.y;point.vy=Math.abs(point.vy);}
    if(point.y>bottom){point.y=2*bottom-point.y;point.vy=-Math.abs(point.vy);}
    if(point.x<left||point.x>right||point.y<top||point.y>bottom)throw Error('Tracer outside vessel');
  }
  let svg=original.replace('width="1600" height="1100" viewBox="0 0 1600 1100"','width="1600" height="900" viewBox="0 0 1600 900"');
  svg=svg.replace(/<circle\b[^>]*\/>/g,'');
  svg=svg.replace(/<text\b[^>]*>[\s\S]*?<\/text>/g,block=>block.includes('>绝热膨胀<')?'':block);
  svg=svg.replace('width="509.80" height="410"',`width="${(piston-315).toFixed(5)}" height="410"`);
  svg=svg.replace('x="812.80" y="343"',`x="${piston.toFixed(5)}" y="343"`);
  svg=svg.replace('x1="836.80" y1="570" x2="1145"',`x1="${(piston+24).toFixed(5)}" y1="570" x2="${(piston+180).toFixed(5)}"`);
  const dots=particles.map(point=>`<circle cx="${point.x.toFixed(5)}" cy="${point.y.toFixed(5)}" r="7" fill="#20c9d8" stroke="#20c9d8" stroke-width="4"/>`).join('');
  // Draw particles after gas fill but behind the existing piston and rod.
  svg=svg.replace(`<rect x="${piston.toFixed(5)}" y="343"`,dots+`<rect x="${piston.toFixed(5)}" y="343"`);
  const extra=[
    label(80,68,'准静态绝热膨胀',46),
    label(80,120,'单原子理想气体，γ = 5/3；时间压缩的公式模型',30,'#b8c9d9'),
    label(1120,360,'归一化状态量',30,'#f4c95d'),
    label(1120,420,`V/V₀ = ${V.toFixed(3)}`),
    label(1120,480,`T/T₀ = ${T.toFixed(3)}`),
    label(1120,540,`p/p₀ = ${P.toFixed(3)}`),
    label(1120,600,`A/U₀ = ${W.toFixed(3)}`),
    label(1120,665,'A为气体对外做功',27,'#b8c9d9'),
    label(80,855,'粒子仅为投影示意；状态量按绝热方程计算；非实验实拍',27,'#b8c9d9'),
    label(1120,740,`模型进程 ${(100*progress).toFixed(0)}%`,27,'#b8c9d9'),
  ].join('');
  svg=svg.replace('</svg>\n','</svg>');
  svg=svg.slice(0,svg.lastIndexOf('</svg>'))+extra+'</svg>';
  const name=`frame_${String(i+1).padStart(5,'0')}`;
  const png=await sharp(Buffer.from(svg)).resize(width,height).png().toBuffer();
  await fs.writeFile(path.join(folder,name+'.png'),png);
  if([0,48,96,144,191].includes(i))await fs.writeFile(path.join(folder,name+'.svg'),svg);
  records.push({frame:i+1,timeSeconds:t,pistonX:piston,volumeRatio:V,temperatureRatio:T,pressureRatio:P,
                workOverInitialInternalEnergy:W,tracers:particles.map(p=>({x:p.x,y:p.y})),
                file:path.join(folder,name+'.png'),sha256:hash(png)});
}
const metadata={topic_id:'adiabatic_expansion',video_kind:'analytic_quasistatic_adiabatic_model',
  source_asset_path:source.source_asset_path,source_asset_sha256:originalSha,
  description:'Existing scientific SVG animated with macroscopic thermodynamic equations; random tracer positions are illustrative only.',
  physics:{system:'fixed amount of monatomic ideal gas',assumptions:['quasistatic reversible adiabatic expansion','no heat exchange','no friction','no claim of microscopic simulation'],
           gamma:5/3,volumeRatio:[1,2],temperatureRatio:'Vratio^(-2/3)',pressureRatio:'Vratio^(-5/3)',workOverInitialInternalEnergy:'1-Tratio'},
  fps,frame_count:count,duration_seconds:count/fps,output_dimensions:[width,height],
  uniqueSourceFrameHashes:new Set(records.map(x=>x.sha256)).size,
  physicalTimeScale:'Playback seconds are compressed model progress, not calibrated physical seconds.',frames:records};
if(metadata.uniqueSourceFrameHashes!==count)throw Error('Frames are not genuinely distinct');
await fs.writeFile(path.join(work,'adiabatic_frame_model.json'),JSON.stringify(metadata,null,2));
console.log(JSON.stringify({frames:count,fps,seconds:count/fps,firstPiston:records[0].pistonX,lastPiston:records.at(-1).pistonX,unique:metadata.uniqueSourceFrameHashes}));

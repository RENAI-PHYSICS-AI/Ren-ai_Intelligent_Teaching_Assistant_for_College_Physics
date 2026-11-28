// Quantitative 1-D oscillator model, synchronized to the user-approved audio.
// All geometry represents physical coordinates or vectors, not decorative art.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {C, text, line, arrow} from './physics_motion_common.mjs';
const require = createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__voice_video__.cjs');
const sharp = require('sharp');
const work = path.resolve(process.argv[3] || 'tmp/physics_teacher_voice_20261022/video_pilot');
const timingPath = process.argv[2];
if (!timingPath) throw new Error('Pass the approved candidate timing JSON path');
const timing = JSON.parse(await fs.readFile(timingPath, 'utf8'));
const cues = timing.cues;
const fps=24, duration=32, count=fps*duration;
for (let i=0;i<cues.length;i++) {
  if (!(cues[i].start>=0 && cues[i].end>cues[i].start && cues[i].end<=duration+.01)) throw new Error('Invalid subtitle bounds');
  if (i && cues[i].start<cues[i-1].end-.01) throw new Error('Subtitle overlap');
}
await fs.mkdir(path.join(work, 'frames'), {recursive:true});
await fs.mkdir(path.join(work, 'review'), {recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function subText(x,y,base,sub,size,color=C.fg,tail='') {
  return `<text x="${x}" y="${y}" font-family="Microsoft YaHei,sans-serif" fill="${color}" font-size="${size}">${base}<tspan baseline-shift="sub" font-size="70%">${sub}</tspan>${tail}</text>`;
}
function wrap(s) {
  const explicit=String(s).split(/\r?\n/);
  if(explicit.length>1) {
    if(explicit.length>2 || explicit.some(x=>[...x].length>37)) throw new Error('Explicit subtitle lines exceed reserved region');
    return explicit;
  }
  const chars=[...s], lines=[];
  while(chars.length>37) {
    let split=37;
    for(let j=36;j>=22;j--) if(/[，。！？、]/.test(chars[j])) {split=j+1; break;}
    lines.push(chars.splice(0,split).join(''));
  }
  if(chars.length)lines.push(chars.join(''));
  if(lines.length>2)throw new Error('Subtitle exceeds reserved two-line region');
  return lines;
}
const selected=new Set([0,36,48,96,108,144,180,192,240,252,288,324,336,384,396,432,468,480,528,540,576,612,624,672,684,720,756,767]);
const states=[];
for(let frame=0;frame<count;frame++) {
  const t=frame/fps, phase=2*Math.PI*t/6, q=Math.cos(phase), vn=-Math.sin(phase), fn=-q;
  const centerX=650+140*q, groundY=500, bh=100, bw=96, left=centerX-bw/2;
  const blockY=groundY-bh, springY=blockY+bh/2;
  if (Math.abs(springY-(blockY+bh/2))>1e-10 || Math.abs(q*q+vn*vn-1)>1e-10) throw new Error('Physical geometry/model invariant failed');
  const cue=cues.find(c=>t>=c.start&&t<c.end);
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${C.bg}"/>`;
  s+=text(56,66,'简谐振动：平衡位置与端点',40,C.fg);
  s+=line(56,87,1224,87,'#235361',1.5);
  s+=text(56,119,'理想无阻尼线性弹簧模型，播放速度仅用于教学示意',19,C.muted);
  s+=text(1224,119,'本人音色 AI 合成配音',17,C.muted,'end');
  s+=line(100,375,100,520,C.muted,6)+line(100,500,905,500,C.muted,3);
  // Reference line sits behind the solid body, never through its mass label.
  s+=line(650,390,650,574,C.muted,1.5,'6 6');
  for(let y=388;y<515;y+=17)s+=line(85,y+10,100,y,C.muted,2);
  // The block remains entirely above the surface; spring attaches to its midpoint.
  s+=`<rect x="${left}" y="${blockY}" width="${bw}" height="${bh}" rx="8" fill="#10334f" stroke="${C.cyan}" stroke-width="3"/>`;
  s+=text(centerX,springY+10,'m',29,C.cyan,'middle');
  const start=120,end=left-15,n=20,points=[[100,springY],[start,springY]];
  for(let k=1;k<n;k++)points.push([start+(end-start)*k/n,springY+(k%2?14:-14)]);
  points.push([end,springY],[left,springY]);
  s+=`<polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${C.cyan}" stroke-width="3" stroke-linejoin="round"/>`;
  s+=text(650,375,'平衡位置',22,C.muted,'middle');
  s+=arrow(160,559,725,0,C.muted,2)+text(900,565,'+x',24,C.muted);
  for(const [x,label]of [[510,'−A'],[650,'0'],[790,'+A']])s+=line(x,553,x,565,C.muted,2)+text(x,590,label,22,C.muted,'middle');
  if(Math.abs(vn)>.025) {
    const dx=112*vn;
    s+=arrow(centerX,238,dx,0,C.gold,4)+text(centerX+dx/2,213,'速度方向',22,C.gold,'middle');
  } else s+=text(centerX,238,'速度为零',22,C.gold,'middle');
  if(Math.abs(fn)>.025) {
    const dx=130*fn;
    s+=arrow(centerX,323,dx,0,C.orange,4)+text(centerX+dx/2,298,'回复力方向',22,C.orange,'middle');
  } else s+=text(centerX,323,'回复力为零',22,C.orange,'middle');
  s+=text(975,202,'瞬时状态',26,C.fg);
  const displayedQ=Math.abs(q)<1e-10?0:q;
  s+=text(975,247,'位移 / 振幅',21,C.muted)+text(975,290,(displayedQ>=0?'+':'')+displayedQ.toFixed(2),38,C.cyan);
  s+=text(975,347,'速率 / 最大速率',21,C.muted)+text(975,390,Math.abs(vn).toFixed(2),38,C.gold);
  s+=text(975,447,'回复力大小 / kA',21,C.muted)+text(975,490,Math.abs(fn).toFixed(2),38,C.orange);
  s+=subText(975,568,'F','x',26,C.orange,' = −kx');
  s+=line(56,614,1224,614,'#235361',1.5);
  if(cue) {
    const lines=wrap(cue.text);
    for(let i=0;i<lines.length;i++)s+=text(640,lines.length===1?666:650+i*38,lines[i],28,C.white,'middle');
  }
  s+='</svg>';
  const png=await sharp(Buffer.from(s)).png().toBuffer();
  await fs.writeFile(path.join(work,'frames',`frame_${String(frame+1).padStart(5,'0')}.png`),png,{flag:'wx'});
  if(selected.has(frame)) {
    const stem=path.join(work,'review',`frame_${String(frame+1).padStart(5,'0')}`);
    await fs.writeFile(stem+'.png',png,{flag:'wx'});
    await fs.writeFile(stem+'.svg',s,{flag:'wx'});
  }
  states.push({frame,time:t,q,vNorm:vn,forceNorm:fn,centerX,springY,blockCenterY:blockY+bh/2,blockBottom:groundY,imageSha256:hash(png),cue:cue?.text||''});
}
const stamp=x=>{let ms=Math.round(x*1000);const h=Math.floor(ms/3600000);ms%=3600000;const m=Math.floor(ms/60000);ms%=60000;return`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(Math.floor(ms/1000)).padStart(2,'0')},${String(ms%1000).padStart(3,'0')}`;};
await fs.writeFile(path.join(work,'本人音色教学示范_简谐振动.srt'),cues.map((c,i)=>`${i+1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${wrap(c.text).join('\n')}\n`).join('\n'),{flag:'wx'});
const report={fps,duration,frameCount:count,dimensions:[1280,720],narrationSource:'user-approved 32-second Qwen3-TTS x-vector-only trial',timingPath:path.resolve(timingPath),captionAlignmentVerified:false,model:{q:'cos(2πt/6)',velocityNorm:'-sin(2πt/6)',forceNorm:'-q',physicalTimeScale:'teaching illustration; not a measured period'},uniqueFrames:new Set(states.map(x=>x.imageSha256)).size,states};
await fs.writeFile(path.join(work,'render_manifest.json'),JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify({work,...Object.fromEntries(Object.entries(report).filter(([k])=>k!=='states'))}));

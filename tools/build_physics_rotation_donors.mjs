// Editable scientific diagrams and native text for the requested rotation method.
// The same numeric scene graph produces the Markdown SVG and vector PDF donor.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {FileBlob,Presentation,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {makeNativeBulletParagraphs} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__physics_rotation__.cjs');
const {chromium}=require('playwright');
const work=await fs.realpath('tmp/physics_rotation_20261019');
const C={bg:'#07172a',fg:'#f7fbff',title:'#c0e8d0',muted:'#b8c9d9',cyan:'#20c9d8',gold:'#f4c95d',orange:'#ed987d',rule:'#20515b'};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const TAU=2*Math.PI;
function wrap(s,w,size){let out='',n=0;for(const ch of s){const adv=/[\u3400-\u9fff\u3000-\u303f\uff01-\uff60]/u.test(ch)?size:size*.57;if(ch==='\n'){out+='\n';n=0;continue;}if(n+adv>w){out+='\n';n=0;}out+=ch;n+=adv;}return out;}
class Scene{
 constructor(slide){this.slide=slide;this.ops=[];this.seq=0;}
 txt(x,y,w,h,value,size=24,color=C.fg,bold=false,align='left'){
  const text=String(value),name='rotation-text-'+(++this.seq);
  const s=this.slide.shapes.add({geometry:'textbox',name,position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});
  s.text=text;s.text.style={fontFamily:'Microsoft YaHei',typeface:'Microsoft YaHei',fontSize:size,color,bold,alignment:align,verticalAlignment:'top',autoFit:'none',wrap:'none',insets:0,lineSpacing:1.24};
  this.ops.push({kind:'text',x,y,w,h,text,size,color,bold,align});return s;
 }
 poly(points,color=C.muted,width=2,fill='none',close=false){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(1,Math.max(...xs)-x),h=Math.max(1,Math.max(...ys)-y);
  const commands=points.map((p,i)=>({[i?'lineTo':'moveTo']:{x:p[0]-x,y:p[1]-y}}));if(close)commands.push({close:{}});
  this.slide.shapes.add({geometry:'custom',name:'rotation-geometry-'+(++this.seq),position:{left:x,top:y,width:w,height:h},fill,line:{style:'solid',fill:color,width},customPaths:[{width:w,height:h,commands}]});
  this.ops.push({kind:'poly',points,color,width,fill,close});
 }
 line(x1,y1,x2,y2,color=C.muted,width=2){this.poly([[x1,y1],[x2,y2]],color,width);}
 dashed(x1,y1,x2,y2,color=C.muted,width=1.7){const len=Math.hypot(x2-x1,y2-y1),n=Math.max(1,Math.floor(len/12));for(let i=0;i<n;i++){const a=i/n,b=Math.min(1,(i+.5)/n);this.line(x1+(x2-x1)*a,y1+(y2-y1)*a,x1+(x2-x1)*b,y1+(y2-y1)*b,color,width);}}
 arrow(x1,y1,x2,y2,color=C.cyan,width=3.5){this.line(x1,y1,x2,y2,color,width);const d=Math.hypot(x2-x1,y2-y1);if(d<1)return;const ux=(x2-x1)/d,uy=(y2-y1)/d,h=11,bx=x2-h*ux,by=y2-h*uy;this.poly([[x2,y2],[bx-4.5*uy,by+4.5*ux],[bx+4.5*uy,by-4.5*ux]],color,1,color,true);}
 circle(x,y,r,color=C.muted,fill='none',width=2){this.slide.shapes.add({geometry:'ellipse',name:'rotation-circle-'+(++this.seq),position:{left:x-r,top:y-r,width:2*r,height:2*r},fill,line:{fill:color,width}});this.ops.push({kind:'circle',x,y,r,color,fill,width});}
 arc(x,y,r,a,b,color=C.gold,width=3,arrow=true){const n=32,pts=Array.from({length:n+1},(_,i)=>{const q=a+(b-a)*i/n;return[x+r*Math.cos(q),y-r*Math.sin(q)];});this.poly(pts,color,width);if(arrow){const p=pts.at(-2),q=pts.at(-1);this.arrow(p[0],p[1],q[0],q[1],color,width);}}
 bullets(items,x=74,y=165,w=510,size=24){
  let yy=y;for(const item of items){const val=wrap(item,w-35,size),lines=val.split('\n').length,h=lines*size*1.35+9;
   const s=this.slide.shapes.add({geometry:'textbox',name:'rotation-bullet-'+(++this.seq),position:{left:x,top:yy,width:w,height:h},fill:'none',line:{fill:'none',width:0}});
   s.text=makeNativeBulletParagraphs([val],{marginLeftPoints:18,hangingPoints:9,spaceAfterPoints:0});
   s.text.style={typeface:'Microsoft YaHei',fontSize:size,color:C.fg,autoFit:'none',wrap:'none',verticalAlignment:'top',insets:0,lineSpacing:1.25};
   this.ops.push({kind:'bullet',x,y:yy,w,h,text:val,size,color:C.fg});yy+=h+15;
  }return yy;
 }
 svg(ops=this.ops,box=[0,0,1280,720]){
  let body='';for(const o of ops){if(o.kind==='poly')body+=`<path d="${o.points.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ')}${o.close?' Z':''}" stroke="${o.color}" stroke-width="${o.width}" fill="${o.fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
   else if(o.kind==='circle')body+=`<circle cx="${o.x}" cy="${o.y}" r="${o.r}" stroke="${o.color}" stroke-width="${o.width}" fill="${o.fill}"/>`;
   else if(o.kind==='image')body+=`<image x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" href="data:image/png;base64,${o.bytes}"/>`;
   else {const bullet=o.kind==='bullet',x=o.x+(bullet?24:0),weight=o.bold?700:400,anchor=o.align==='right'?'end':o.align==='center'?'middle':'start',xx=o.align==='right'?o.x+o.w:o.align==='center'?o.x+o.w/2:x;
    if(bullet)body+=`<circle cx="${o.x+8}" cy="${o.y+o.size*.63}" r="3.7" fill="${o.color}"/>`;
    body+=o.text.split('\n').map((s,i)=>`<text x="${xx}" y="${o.y+o.size*.98+i*o.size*1.25}" fill="${o.color}" font-family="Microsoft YaHei" font-size="${o.size}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`).join('');}}
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2]}" height="${box[3]}" viewBox="${box.join(' ')}"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${C.bg}"/>${body}</svg>`;
 }
}
function circleAxes(g,cx,cy,r,originRight=false){g.circle(cx,cy,r);g.arrow(cx-r-24,cy,cx+r+29,cy,C.muted,1.6);g.line(cx,cy-r-22,cx,cy+r+20,C.muted,1.6);g.txt(cx+(originRight?12:-27),cy+8,24,28,'O',20,C.muted);g.txt(cx+r+70,cy+4,45,26,'+x',20,C.muted);}
function radius(g,cx,cy,r,q,color=C.cyan){const p=[cx+r*Math.cos(q),cy-r*Math.sin(q)];g.arrow(cx,cy,...p,color,3.5);return p;}
function projection(g,cx,cy,r,q,y=545){const p=[cx+r*Math.cos(q),cy-r*Math.sin(q)];g.dashed(...p,p[0],y,C.gold);g.line(cx-r-22,y,cx+r+22,y,C.muted,2);g.circle(p[0],y,7,C.gold,C.gold);g.txt(cx-r-15,y+17,60,28,'−A',21,C.muted);g.txt(cx-9,y+17,30,28,'0',21,C.muted);g.txt(cx+r-6,y+17,50,28,'+A',21,C.muted);}
function intro(g){const cx=915,cy=330,r=125,q=.8;circleAxes(g,cx,cy,r);const p=radius(g,cx,cy,r,q);projection(g,cx,cy,r,q,550);g.circle(...p,5,C.cyan,C.cyan);g.txt(p[0]+13,p[1]-27,150,30,'辅助点 P',22,C.cyan);g.txt(cx+7,cy-65,55,30,'A',23,C.cyan);g.arc(cx,cy,39,0,q,C.gold,2,false);g.txt(cx+49,cy-34,55,30,'θ',24,C.gold);g.arc(cx,cy,151,1.7,2.8,C.cyan,2.5);g.txt(cx-181,cy-170,195,34,'ω：逆时针',23,C.cyan);g.txt(cx-125,600,310,35,'实际振子只沿直线运动',22,C.gold);}
function quarters(g){const data=[['0','0',0,'+A','0'],['T/4','π/2',Math.PI/2,'0','−Aω'],['T/2','π',Math.PI,'−A','0'],['3T/4','3π/2',3*Math.PI/2,'0','+Aω']];
 g.txt(74,151,1132,36,'取初相位 φ=0，沿逆时针方向每转过 π/2，经历 T/4。',25,C.fg);
 for(let i=0;i<4;i++){const cx=205+290*i,cy=315,r=76,d=data[i];g.txt(cx-110,190,220,36,`t=${d[0]}   θ=${d[1]}`,23,C.title,false,'center');g.circle(cx,cy,r);g.line(cx-r-17,cy,cx+r+17,cy,C.muted,1.5);g.line(cx,cy-r-13,cx,cy+r+13,C.muted,1.5);const p=radius(g,cx,cy,r,d[2]);g.dashed(...p,p[0],452,C.gold);g.line(cx-r-15,452,cx+r+15,452,C.muted,2);g.circle(p[0],452,7,C.gold,C.gold);g.txt(cx-110,485,220,34,`x=${d[3]}`,25,C.gold,false,'center');g.txt(cx-110,530,220,34,`v=${d[4]}`,25,C.cyan,false,'center');}
 g.txt(74,615,1132,36,'同一平衡位置在一周期内经过两次；位置相同，速度方向可以相反。',23,C.muted);
}
function ambiguity(g){const cx=936,cy=342,r=128,a=2*Math.PI/3;circleAxes(g,cx,cy,r,true);const up=radius(g,cx,cy,r,a,C.orange),down=radius(g,cx,cy,r,-a,C.cyan);g.dashed(up[0],up[1],down[0],down[1],C.gold);g.circle(up[0],up[1],5,C.orange,C.orange);g.circle(down[0],down[1],5,C.cyan,C.cyan);g.txt(658,202,300,34,'上半圆：v₀<0',24,C.orange);g.txt(658,482,300,34,'下半圆：v₀>0',24,C.cyan);g.txt(cx-102,cy+17,110,30,'同一 x₀',21,C.gold);g.txt(658,570,520,65,'图示取 x₀<0，仅示意两个候选相位。\n先用速度符号选择半圆，再结合位移选点。',21,C.muted);}
function phase(g,answer=false,includeTime=false){const cx=930,cy=332,r=117,q=Math.PI/3;circleAxes(g,cx,cy,r);
 if(!answer){for(const [a,color,name] of [[q,C.orange,'候选 P₁'],[-q,C.cyan,'候选 P₂']]){const p=radius(g,cx,cy,r,a,color);g.circle(...p,5,color,color);g.txt(p[0]+13,p[1]-13,155,30,name,21,color);}g.dashed(cx+r/2,cy-r*Math.sin(q),cx+r/2,cy+r*Math.sin(q),C.gold);g.txt(cx+r/2+13,cy+7,120,30,'x₀=A/2',21,C.gold);g.txt(668,548,510,64,'已知 v₀>0：选择与投影向右运动一致的起点。',23,C.muted);}
 else {const p=radius(g,cx,cy,r,-q,C.cyan);g.circle(...p,6,C.cyan,C.cyan);g.arc(cx,cy,43,0,-q,C.gold,2.8);g.txt(665,476,250,30,'φ=−π/3',23,C.cyan);g.arrow(p[0]-30,505,p[0]+55,505,C.cyan,3);g.txt(p[0]-41,525,200,30,'投影向 +x',22,C.cyan);if(includeTime){g.arc(cx,cy,r+22,-q,0,C.gold,3);g.txt(cx+140,cy+55,125,62,'Δθ=π/3',22,C.gold);g.txt(665,584,520,36,'首次到达 +A：沿逆时针取最小正转角',22,C.muted);}else g.txt(665,584,520,36,'位移定余弦，速度定正弦符号',22,C.muted);}}
function timeMethod(g){const cx=925,cy=350,r=128,a=-.78,b=1.13;circleAxes(g,cx,cy,r);const p=radius(g,cx,cy,r,a,C.cyan),q=radius(g,cx,cy,r,b,C.gold);g.circle(...p,5,C.cyan,C.cyan);g.circle(...q,5,C.gold,C.gold);g.txt(p[0]+11,p[1]+6,100,30,'起点 θ₁',22,C.cyan);g.txt(q[0]+11,q[1]-23,110,30,'终点 θ₂',22,C.gold);g.arc(cx,cy,94,a,b,C.gold,3);g.txt(cx-8,cy-31,95,32,'Δθ',24,C.gold,false,'center');g.txt(650,553,540,74,'先确定完整的起止状态，\n再沿约定方向选第一次到达的转角。',24,C.muted);}
function travel(g,answer){const cx=930,cy=332,r=117,q=-Math.PI/3;if(!answer){phase(g,false,false);g.circle(cx+r,cy,6,C.gold,C.gold);g.txt(cx+r-3,cy-40,130,30,'目标 +A',22,C.gold);return;}circleAxes(g,cx,cy,r);const p=radius(g,cx,cy,r,q,C.cyan);g.circle(...p,5,C.cyan,C.cyan);g.circle(cx+r,cy,6,C.gold,C.gold);g.txt(1065,476,110,30,'初始点',22,C.cyan);g.txt(cx+r-3,cy-40,130,30,'目标 +A',22,C.gold);g.arc(cx,cy,r+24,q,0,C.gold,3);g.txt(cx-13,cy+184,330,36,'Δθ=π/3，Δt=T/6',23,C.gold);g.txt(cx+155,cy+57,100,32,'π/3',25,C.gold);}
function relations(g){const cx=925,cy=355,r=127,q=Math.PI/4;circleAxes(g,cx,cy,r,true);for(const [a,c,label] of [[q,C.gold,'x/A'],[q+Math.PI/2,C.cyan,'v/(Aω)'],[q+Math.PI,C.orange,'a/(Aω²)']]){const p=radius(g,cx,cy,r,a,c);g.txt(p[0]+(Math.cos(a)<0?-155:12),p[1]-26,160,34,label,23,c);}g.arc(cx,cy,55,q,q+Math.PI/2,C.cyan,2.5);g.txt(cx-15,cy-89,65,31,'π/2',21,C.cyan);g.txt(655,568,530,70,'三支相量分别归一化，只比较相位；\n不同量纲的位移、速度、加速度不能直接相加。',21,C.muted);}
function bridge(g){const O=[810,430],a=145,b=125,q=Math.PI/3,dx=b*Math.cos(q),dy=b*Math.sin(q);
 g.arrow(O[0]-22,O[1],1138,O[1],C.muted,1.2);g.txt(1145,O[1]-12,55,30,'+x',20,C.muted);
 g.arrow(...O,O[0]+a,O[1],C.cyan,4);g.arrow(O[0]+a,O[1],O[0]+a+dx,O[1]-dy,C.gold,4);g.arrow(...O,O[0]+a+dx,O[1]-dy,C.orange,5);g.dashed(...O,O[0]+dx,O[1]-dy,C.gold);g.dashed(O[0]+dx,O[1]-dy,O[0]+a+dx,O[1]-dy,C.cyan);
 g.txt(O[0]+45,O[1]+15,100,30,'A₁',24,C.cyan);g.txt(O[0]+a+dx/2+18,O[1]-dy/2-20,80,30,'A₂',24,C.gold);g.txt(O[0]+75,O[1]-dy/2-50,80,30,'A',26,C.orange);g.txt(O[0]-35,O[1]+17,30,30,'O',21,C.muted);g.arc(...O,72,0,q,C.gold,2,false);g.txt(O[0]+3,337,90,32,'Δφ',22,C.gold);
 g.txt(758,171,445,65,'同频矢量共同转过 ωt，\n夹角 Δφ 保持不变。',24,C.muted);
 g.txt(658,508,530,58,'图示取 φ₁=0；橙色合矢量\n与 +x 轴的夹角为初相位 φ。',20,C.orange);
 g.txt(658,567,530,70,'任意时刻：合矢量投影 = 两个分投影之和\nx(t)=x₁(t)+x₂(t)',23,C.title);
}
function resultLines(page){if(page.donorKind==='travel_answer'||page.includeTime)return ['cosφ=1/2，sinφ<0，φ=−π/3','沿逆时针：Δθ=π/3','Δt=Δθ/ω=T/6'];return ['cosφ=1/2，v₀>0 ⇒ sinφ<0','φ=−π/3（或加任意整数个 2π）'];}
function inlineMath(s){return s.replace(/\$([^$]+)\$/g,(_,v)=>v.replaceAll('\\ge','≥').replaceAll('\\omega','ω').replaceAll('\\varphi','φ').replaceAll('\\theta','θ').replaceAll('\\pi','π').replaceAll('\\Delta','Δ').replace(/[{}]/g,''));}
function bulletsFrom(page){const q=page.markdown.split(/^### (?:解题过程|参考答案)/m)[0];return [...q.matchAll(/^- (.+)$/gm)].map(m=>inlineMath(m[1]).replace(/<sub>(.*?)<\/sub>/g,'$1').replaceAll('&gt;','>').replaceAll('&lt;','<'));}
async function createDonor(lesson,page,index){
 const p=Presentation.create({slideSize:{width:1280,height:720}}),s=p.slides.add(),g=new Scene(s);s.background.fill=C.bg;
 g.poly([[0,0],[870,0],[870,6],[0,6]],C.cyan,0,C.cyan,true);g.poly([[870,0],[1280,0],[1280,6],[870,6]],C.gold,0,C.gold,true);
 g.txt(74,49,1132,64,page.title,38,C.title,true);g.line(74,119,1206,119,C.rule,1);
 if(page.role)g.txt(918,91,286,24,page.role,15,page.role==='题目'?C.cyan:C.gold,false,'right');
 const graphStart=g.ops.length;
 const kind=page.donorKind;
 if(kind==='quarters')quarters(g);
 else if(kind==='movie'){
   const poster=path.join(work,'media','rotation-projection.png');const bytes=await fs.readFile(poster);
   s.images.add({blob:bytes,contentType:'image/png',name:'course-media-poster',alt:'course-media-poster',fit:'contain',position:{left:74,top:150,width:900,height:506.25}});
   g.ops.push({kind:'image',x:74,y:150,w:900,h:506.25,bytes:bytes.toString('base64')});
   g.txt(994,163,210,36,'观察任务',23,C.cyan,true);
   g.txt(994,223,210,95,'① 同步追踪矢量、\n投影与曲线点。',21,C.fg);
   g.txt(994,350,210,95,'② 比较同一位移处\n的速度方向。',21,C.fg);
   g.txt(994,485,212,72,'播放8秒，可暂停在\n四分之一周期处。',20,C.muted);
   g.txt(994,580,212,78,'单击画面播放。\nPDF需使用支持富媒体\n的阅读器。',17,C.muted);
 } else {
   const items=kind==='time_method'?['统一坐标正向与时间基准，再确定起止状态','沿逆时针取首次到达的最小正转角 Δθ','同一位置可能经过两次，要核对速度方向','相位增加 2π 对应一个周期 T']:bulletsFrom(page);let y=g.bullets(items,74,165,510,page.role?23:24);
   if(page.role==='题目与参考答案'){
    y=Math.max(435,y+9);g.txt(74,y,520,38,'参考答案',28,C.gold,true);y+=50;
    for(const line of resultLines(page)){g.txt(74,y,530,37,line,24,C.fg);y+=43;}
   } else if(kind==='intro')g.txt(74,526,520,76,'x(t)=A cos(ωt+φ)\n一周 2π 对应一个周期 T',27,C.gold);
   else if(kind==='time_method')g.txt(74,515,530,91,'Δθ=ωΔt\nΔt=Δθ/ω=TΔθ/(2π)',27,C.gold);
   else if(kind==='phase_relations')g.txt(74,500,545,123,'x=A cosθ\nv=Aω cos(θ+π/2)\na=Aω² cos(θ+π)',26,C.gold);
   else if(kind==='phase_ambiguity')g.txt(74,462,530,100,'cosφ=x₀/A\nsinφ=−v₀/(Aω)',27,C.gold);
   else if(kind==='bridge')g.txt(74,550,540,94,'A²=A₁²+A₂²+2A₁A₂ cosΔφ\n取 A≥0；φ由合矢量方向确定',24,C.gold);
   if(kind==='intro')intro(g);else if(kind==='phase_ambiguity')ambiguity(g);else if(kind==='phase_question'||kind==='phase_answer')phase(g,kind==='phase_answer',page.includeTime);
   else if(kind==='time_method')timeMethod(g);else if(kind==='travel_question'||kind==='travel_answer')travel(g,kind==='travel_answer');else if(kind==='phase_relations')relations(g);else if(kind==='bridge')bridge(g);else throw new Error('Unknown donor '+kind);
 }
 const graphEnd=g.ops.length;
 g.line(74,674,1206,674,'#314453',1);g.txt(74,685,320,25,lesson.course,14,'#9eafbd');
 g.txt(475,685,674,25,`第${String(lesson.lessonNo).padStart(2,'0')}课 · ${lesson.title}`,14,'#9eafbd',false,'right');g.txt(1158,685,48,25,`${index+1}/${lesson.pages.length}`,14,C.gold,true,'right');
 s.speakerNotes.textFrame.setText(page.noteText);s.speakerNotes.setVisible(true);
 const stem=path.join(work,'donors',`${lesson.course}_${lesson.lessonNo}_${page.uid}`);await fs.mkdir(path.dirname(stem),{recursive:true});
 await (await PresentationFile.exportPptx(p)).save(stem+'.pptx');
 const png=Buffer.from(await (await p.export({slide:s,format:'png',scale:2})).arrayBuffer());await fs.writeFile(stem+'.png',png);
 const svg=g.svg();await fs.writeFile(stem+'.svg',svg);
 const layout=await s.export({format:'layout'});await fs.writeFile(stem+'.layout.json',await layout.text());
 // A crop of the same scientific scene is used by Markdown; no title repeated.
 const diagram=kind==='quarters'?g.svg(g.ops.slice(graphStart,graphEnd),[70,145,1140,500]):kind==='movie'?null:g.svg(g.ops.slice(graphStart,graphEnd).filter(o=>o.kind==='poly'||o.kind==='circle'||(o.kind==='text'&&o.x>=630)),[630,145,575,505]);
 const diagramPath=path.join(work,'diagrams',`${lesson.course}_${lesson.lessonNo}_${page.uid}.svg`);await fs.mkdir(path.dirname(diagramPath),{recursive:true});if(diagram)await fs.writeFile(diagramPath,diagram);
 return {course:lesson.course,lessonNo:lesson.lessonNo,uid:page.uid,donorKind:kind,pptx:stem+'.pptx',png:stem+'.png',svg:stem+'.svg',pdf:stem+'.pdf',diagram:diagram?diagramPath:null,pptxSha256:sha(await fs.readFile(stem+'.pptx')),pngSha256:sha(png)};
}
const baseline=JSON.parse(await fs.readFile(path.join(work,'baseline.json'),'utf8'));
const beforeOnly=process.argv.includes('--before');
if(beforeOnly){
 for(const l of baseline.lessons){const p=await PresentationFile.importPptx(await FileBlob.load(path.join(work,'baseline',l.directory,'lesson.pptx')));const out=path.join(work,'before',l.directory);await fs.mkdir(out,{recursive:true});
  const inspect=await p.inspect({select:'$.slides[*]',include:['id','index','layout','title','elements.id','elements.kind','elements.text','elements.position','notes.text']});await fs.writeFile(path.join(out,'inspect.ndjson'),inspect.ndjson+'\n');
  for(let i=0;i<p.slides.items.length;i++){const b=await p.export({slide:p.slides.items[i],format:'png',scale:1});await fs.writeFile(path.join(out,`slide-${String(i+1).padStart(2,'0')}.png`),Buffer.from(await b.arrayBuffer()));}
  console.log(JSON.stringify({phase:'source-rendered',course:l.course,lessonNo:l.lessonNo,slides:p.slides.items.length}));}
}else{
 const skipMovie=process.argv.includes('--skip-movie');
 const content=JSON.parse(await fs.readFile(path.join(work,'content_plan.json'),'utf8')),records=[];
 for(const l of content.lessons){const source=baseline.lessons.find(x=>x.course===l.course&&x.lessonNo===l.lessonNo);l.title??=source.title;l.chapter??=source.chapter;let elapsed=0;for(const [i,page]of l.pages.entries()){
   const end=elapsed+page.minutes;page.noteText=`课件第${String(i+1).padStart(2,'0')}页 ${page.title}\n时间：${String(elapsed).padStart(2,'0')}:00-${String(end).padStart(2,'0')}:00 / ${page.minutes}分钟\n页面类型：${page.role||'讲解'}\n\n讲述\n${page.narration.join('\n\n')}\n\n教师操作（不朗读）\n${page.cue}`;elapsed=end;
   if(page.donorKind&&!(skipMovie&&page.donorKind==='movie')){records.push(await createDonor(l,page,i));console.log(JSON.stringify({phase:'donor',course:l.course,lesson:l.lessonNo,uid:page.uid,kind:page.donorKind}));}}
  if(elapsed!==90)throw new Error('Duration mismatch '+l.course+l.lessonNo);}
 if(!skipMovie)await fs.writeFile(path.join(work,'authored_plan.json'),JSON.stringify(content,null,2));
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
 try{const page=await browser.newPage({viewport:{width:1280,height:720}});for(const r of records){const svg=await fs.readFile(r.svg,'utf8');await page.setContent(`<html><head><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}html,body{margin:0;width:1280px;height:720px;background:${C.bg}}svg{display:block}</style></head><body>${svg}</body></html>`);await page.evaluate(()=>document.fonts.ready);await page.pdf({path:r.pdf,width:'1280px',height:'720px',printBackground:true,margin:{top:0,right:0,bottom:0,left:0}});r.pdfSha256=sha(await fs.readFile(r.pdf));}}finally{await browser.close();}
 await fs.writeFile(path.join(work,skipMovie?'donor_receipt.partial.json':'donor_receipt.json'),JSON.stringify({status:skipMovie?'partial':'prepared',records},null,2));
}

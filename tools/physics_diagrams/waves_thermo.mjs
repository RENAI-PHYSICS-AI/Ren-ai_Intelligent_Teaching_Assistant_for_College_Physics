import { Diagram, P } from './common.mjs';
import { MATH_LABELS } from './math_waves_thermo.mjs';

// Original, editable scientific scenes. No bitmap/reference-deck images are used.
const S = [3,5,6,8,10,12,14,15,18,20,21,23];
const TAU = Math.PI * 2;
const mathKeys = Object.keys(MATH_LABELS).sort((a,b)=>b.length-a.length);
const labelWidth = (t,size) => [...t].reduce((sum,ch)=>sum+(/[^\x00-\xff]/.test(ch)?.99:/[MW@]/.test(ch)?.85:.59)*size,0);
// Keep Chinese prose native, but expose each mathematical fragment as an exact,
// independent textContent key for the shared path-label renderer. Geometry and
// anchors stay in this module; the renderer preserves the allocated old width.
function lab(d,x,y,t,c=P.white,size=44,anchor='start') {
  const text=String(t);
  if(MATH_LABELS[text]||!/[\u3400-\u9fff]/.test(text))return d.text(x,y,text,{color:c,size,anchor});
  const pieces=[];let plain='',index=0;
  while(index<text.length){
    const key=mathKeys.find(k=>text.startsWith(k,index));
    if(key){if(plain){pieces.push({text:plain,math:false});plain='';}pieces.push({text:key,math:true});index+=key.length;}
    else plain+=text[index++];
  }
  if(plain)pieces.push({text:plain,math:false});
  if(!pieces.some(p=>p.math))return d.text(x,y,text,{color:c,size,anchor});
  const gap=10, gaps=gap*(pieces.length-1);
  const available=anchor==='middle'?2*Math.min(x-28,1572-x):anchor==='end'?x-28:1572-x;
  const pieceWidth=p=>labelWidth(p.text,size)*(p.math?1.35:1);
  const naturalWidth=pieces.reduce((sum,p)=>sum+pieceWidth(p),0);
  if(naturalWidth+gaps>available&&available>gaps)size=Math.max(30,size*(available-gaps)/naturalWidth);
  const widths=pieces.map(pieceWidth);
  const total=widths.reduce((a,b)=>a+b,0)+gap*(pieces.length-1);
  let xx=x-(anchor==='middle'?total/2:anchor==='end'?total:0);
  pieces.forEach((p,i)=>{d.text(xx,y,p.text,{color:c,size,anchor:'start',maxWidth:widths[i]});xx+=widths[i]+gap;});
  return d;
}
const note = (d,t) => lab(d,800,1046,t,P.muted,38,'middle');
const points = (f,x0=0,x1=1,n=220) => Array.from({length:n+1},(_,i)=>f(x0+(x1-x0)*i/n));
function besselJ1(z) {
  let term=z/2,sum=term;
  for(let k=1;k<38;k++){term*=-(z*z/4)/(k*(k+1));sum+=term;}
  return sum;
}
function axes(d,x=160,y=850,w=1260,h=570,xl='x',yl='y') {
  d.arrow(x,y,x+w,y,{color:P.muted,width:4}); d.arrow(x,y,x,y-h,{color:P.muted,width:4});
  if(xl.length>2)lab(d,x+w,y+115,xl,P.muted,42,'end');else lab(d,x+w+22,y+12,xl,P.muted,42);
  lab(d,x-40,y-h-24,yl,P.muted,42);
  return {x,y,w,h,X:t=>x+w*t,Y:t=>y-h*t};
}
function plot(d,a,fn,{color=P.cyan,width=6,dash='',from=0,to=1,steps=260}={}) {
  d.polyline(points(t=>[a.X(t),a.Y(fn(t))],from,to,steps),{stroke:color,width,dash});
}
function dim(d,x1,y1,x2,y2,t,c=P.gold,offset=-26) {
  d.arrow(x1,y1,x2,y2,{color:c,width:3});d.arrow(x2,y2,x1,y1,{color:c,width:3});
  // Vertical dimensions keep their labels to the left of the witness line.
  lab(d,(x1+x2)/2-(x1===x2?30:0),(y1+y2)/2+offset,t,c,40,x1===x2?'end':'middle');
}
function spring(d,x1,y,x2,n=12,c=P.cyan) {
  const step=(x2-x1)/(n+2);const p=[[x1,y],[x1+step,y]];
  for(let i=1;i<=n;i++)p.push([x1+step*(i+.5),y+(i%2?27:-27)]);
  p.push([x2-step/2,y],[x2,y]);d.polyline(p,{stroke:c,width:5});
}
function oscillator(d,{x=170,y=520,w=1060,position=.67,label='m',k='k',force=true,velocity=false}={}) {
  const z=x+w/2, bx=x+w*position;
  d.line(x,y-145,x,y+150,{width:10}); for(let q=-130;q<150;q+=30)d.line(x-24,y+q+23,x,y+q,{width:3});
  d.line(x,y+105,x+w+100,y+105,{width:5});spring(d,x,y,bx-70);
  d.rect(bx-70,y-64,140,164,{fill:P.panel,stroke:P.cyan,width:5,rx:9});lab(d,bx,y+22,label,P.white,42,'middle');
  d.line(z,y+132,z,y+195,{dash:'9 8'});lab(d,z,y+243,'0',P.muted,42,'middle');
  lab(d,(x+bx-70)/2,y-85,k,P.cyan,44,'middle');
  d.arrow(x,y+190,x+w+110,y+190,{color:P.muted,width:3});lab(d,x+w+130,y+201,'x',P.muted,42);
  if(force){d.arrow(bx,y-105,bx+(position>.5?-210:210),y-105,{color:P.red,width:7});lab(d,bx+(position>.5?-220:220),y-124,'F回复',P.red,40,'middle');}
  if(velocity){d.arrow(bx,y-195,bx+220,y-195,{color:P.gold,width:7});lab(d,bx+120,y-224,'v',P.gold,42,'middle');}
  return {bx,z,y};
}
function pendulum(d,x=1170,y=290,length=340,theta=.24) {
  d.line(x-100,y,x+100,y,{width:8});d.circle(x,y,9,{fill:P.white,stroke:P.white});
  const xx=x+length*Math.sin(theta),yy=y+length*Math.cos(theta);
  d.line(x,y,xx,yy,{color:P.white,width:5});d.circle(xx,yy,38,{fill:P.cyan,stroke:P.cyan});
  d.line(x,y,x,y+length+45,{dash:'9 8'});d.path(`M ${x} ${y+75} A 75 75 0 0 0 ${x+75*Math.sin(theta)} ${y+75*Math.cos(theta)}`,{stroke:P.gold,width:4});
  lab(d,x+55,y+150,'θ',P.gold);lab(d,xx+35,(y+yy)/2,'l',P.white);d.arrow(xx,yy+60,xx,yy+170,{color:P.red});lab(d,xx+26,yy+143,'mg',P.red,40);
}
function phaseCircle(d,{cx=450,cy=550,r=250,theta=Math.PI/3,label='A',components=true,clockwise=false}={}) {
  d.circle(cx,cy,r,{stroke:P.muted,width:3});d.arrow(cx-r-70,cy,cx+r+100,cy,{color:P.muted,width:3});d.arrow(cx,cy+r+65,cx,cy-r-70,{color:P.muted,width:3});
  const px=cx+r*Math.cos(theta),py=cy-r*Math.sin(theta);
  d.arrow(cx,cy,px,py,{color:P.cyan,width:7});lab(d,cx+.75*r*Math.cos(theta)-52*Math.sin(theta),cy-.75*r*Math.sin(theta)-52*Math.cos(theta),label,P.cyan);
  if(components){d.line(px,py,px,cy,{color:P.gold,dash:'10 8'});d.line(px,py,cx,py,{color:P.gold,dash:'10 8'});d.circle(px,cy,12,{fill:P.gold,stroke:P.gold});}
  const mid=theta/2;d.path(`M ${cx+70} ${cy} A 70 70 0 ${Math.abs(theta)>Math.PI?1:0} ${theta>=0?0:1} ${cx+70*Math.cos(theta)} ${cy-70*Math.sin(theta)}`,{stroke:P.gold,width:4});
  lab(d,cx+112*Math.cos(mid),cy-112*Math.sin(mid),'φ',P.gold,42,'middle');
  if(clockwise) d.arrow(cx-70,cy-r+10,cx+50,cy-r+10,{color:P.white,width:3});
  return {px,py,cx,cy,r};
}
function waveRows(d,rows,{left=250,right=1460,top=300,gap=215,cycles=2,amp=64,xlabel='t'}={}) {
  rows.forEach((r,i)=>{const y=top+i*gap;d.arrow(left-20,y,right+20,y,{color:P.muted,width:3});lab(d,100,y-105,r.label,r.color||P.white,42);d.polyline(points(t=>[left+(right-left)*t,y-amp*(r.fn?r.fn(t):Math.cos(TAU*cycles*t+(r.phase||0)))]),{stroke:r.color||P.cyan,width:6});lab(d,right+30,y+15,Array.isArray(xlabel)?xlabel[i]:xlabel,P.muted,38);});
}
function waveScene(d,{direction=1,phase=0,amp=115,cycles=2.3,labels=true,top=550,delay=false}={}) {
  const x=190,w=1220,yy=t=>top-amp*Math.cos(TAU*cycles*t+phase);
  d.arrow(x-30,top,x+w+80,top,{color:P.muted,width:3});lab(d,x+w+90,top+14,'x',P.muted,42);
  d.polyline(points(t=>[x+w*t,yy(t)]),{stroke:P.cyan,width:6});
  for(let i=0;i<=20;i++){const t=i/20;d.circle(x+w*t,yy(t),8,{fill:P.white,stroke:P.white,width:1});}
  d.arrow(550,top-235,550+direction*300,top-235,{color:P.gold,width:7});lab(d,700,top-265,direction>0?'传播方向 +x':'传播方向 −x',P.gold,44,'middle');
  if(labels){const t=.34,xx=x+w*t,y=yy(t);d.arrow(xx,y+75,xx,y-75,{color:P.red,width:5});lab(d,xx+24,top+170,'质点上下振动',P.red,38);dim(d,190,top+195,190+w/cycles,top+195,'λ');}
  if(delay){d.circle(220,yy((220-x)/w),16,{fill:P.gold,stroke:P.gold});d.circle(1060,yy((1060-x)/w),16,{fill:P.gold,stroke:P.gold});dim(d,220,top+300,1060,top+300,'Δx = uΔt');}
}
function phasor(d,{cx=370,cy=700,a=420,b=360,delta=Math.PI/2,labels=['A₁','A₂','A'],phi=0}={}) {
  const x1=cx+a*Math.cos(phi),y1=cy-a*Math.sin(phi),x2=x1+b*Math.cos(phi+delta),y2=y1-b*Math.sin(phi+delta);
  d.arrow(cx-50,cy,cx+800,cy,{color:P.muted,width:3});d.arrow(cx,cy+100,cx,cy-480,{color:P.muted,width:3});
  d.arrow(cx,cy,x1,y1,{color:P.cyan,width:7});d.arrow(x1,y1,x2,y2,{color:P.gold,width:7});d.arrow(cx,cy,x2,y2,{color:P.red,width:7});
  lab(d,(cx+x1)/2,(cy+y1)/2+62,labels[0],P.cyan,42,'middle');lab(d,Math.max((x1+x2)/2+65,x2+35),(y1+y2)/2,labels[1],P.gold,42);lab(d,(cx+x2)/2-45,(cy+y2)/2-32,labels[2],P.red,42,'middle');
  d.line(x2,y2,x2,cy,{color:P.muted,dash:'9 8'});return {cx,cy,x2,y2};
}
function lissajous(d,{cx=800,cy=565,rx=450,ry=295,p=1,q=1,delta=Math.PI/2,label=''}={}) {
  const margin=rx<200?55:100;
  d.arrow(cx-rx-margin,cy,cx+rx+margin,cy,{color:P.muted,width:3});d.arrow(cx,cy+ry+90,cx,cy-ry-100,{color:P.muted,width:3});lab(d,cx+rx+margin+15,cy+15,'x',P.muted,42);lab(d,cx+30,cy-ry-70,'y',P.muted,42);
  d.polyline(points(t=>[cx+rx*Math.cos(TAU*p*t),cy-ry*Math.cos(TAU*q*t+delta)],0,1,420),{stroke:P.cyan,width:6});if(label)lab(d,cx,945,label,P.gold,44,'middle');
}
function standing(d,{n=1,x=180,y=530,w=1240,amp=150,free=false,label='',nodes=true,color=P.cyan}={}) {
  const factor=free?(2*n-1)/2:n;d.line(x,y,x+w,y,{color:P.muted,width:3});d.line(x,y-100,x,y+100,{width:9});if(!free)d.line(x+w,y-100,x+w,y+100,{width:9});
  const fn=t=>Math.sin(Math.PI*factor*t);d.polyline(points(t=>[x+w*t,y-amp*fn(t)]),{stroke:color,width:6});d.polyline(points(t=>[x+w*t,y+amp*fn(t)]),{stroke:color,width:3,dash:'9 8'});
  if(nodes){for(let j=0;j<=Math.floor(factor);j++){const xx=x+w*j/factor;d.circle(xx,y,13,{fill:P.gold,stroke:P.gold});if(j<5)lab(d,xx,y+155,j===0?'0':j===factor?'L':`${j}L/${factor}`,P.gold,38,'middle');}}
  if(free){d.circle(x+w,y,18,{fill:'none',stroke:P.red,width:5});lab(d,x+w,y+210,'自由端',P.red,40,'middle');}
  if(label)lab(d,800,y+290,label,P.white,44,'middle');
}
function interferenceSources(d,{delta=0,opposite=false}={}) {
  const s1=[300,360],s2=[300,770],p=[1280,565];
  for(const [j,s] of [s1,s2].entries()){d.circle(s[0],s[1],25,{fill:j?P.gold:P.cyan,stroke:j?P.gold:P.cyan});for(let r=95;r<760;r+=120){const angle=Math.min(.9,160/r);d.polyline(points(t=>[s[0]+r*Math.cos(t),s[1]+r*Math.sin(t)],-angle,angle,70),{stroke:j?P.gold:P.cyan,width:2});}}
  d.line(...s1,...p,{color:P.cyan,width:5});d.line(...s2,...p,{color:P.gold,width:5});d.circle(...p,19,{fill:P.white,stroke:P.white});lab(d,240,343,'S₁',P.cyan);lab(d,240,817,'S₂',P.gold);lab(d,p[0]+35,p[1]+12,'P',P.white);lab(d,780,365,'r₁',P.cyan);lab(d,780,800,'r₂',P.gold);note(d,opposite?'反相到达：振幅相减，强度减弱':'同频、固定相位差：屏上形成稳定强弱分布');
}
function beamSplitter(d,{slab=false,both=false,labels=true}={}) {
  const x0=150,split=430,merge=1150,top=330,bottom=790;
  d.arrow(x0,bottom,split,bottom,{color:P.gold,width:6});
  // First beam splitter: transmitted ray stays horizontal, reflected ray turns up.
  d.polyline([[split,bottom],[split,top],[merge,top]],{stroke:P.cyan,width:6});
  d.polyline([[split,bottom],[merge,bottom],[merge,top]],{stroke:P.gold,width:6});
  [[split,bottom],[merge,top]].forEach(([x,y])=>d.line(x-43,y+43,x+43,y-43,{color:P.white,width:8}));
  [[split,top],[merge,bottom]].forEach(([x,y])=>d.line(x-43,y+43,x+43,y-43,{color:P.muted,width:10}));
  d.arrow(split,600,split,470,{color:P.cyan,width:5});d.arrow(570,top,700,top,{color:P.cyan,width:5});
  d.arrow(570,bottom,700,bottom,{color:P.gold,width:5});d.arrow(merge,650,merge,510,{color:P.gold,width:5});
  d.arrow(merge,top,1420,top,{color:P.white,width:7});d.rect(1435,220,28,220,{fill:P.panel,stroke:P.cyan,width:4});
  if(slab){d.rect(790,250,70,160,{fill:P.panel,stroke:P.red,width:5,rx:5});lab(d,825,212,'玻璃片 n',P.red,42,'middle');dim(d,790,470,860,470,'d',P.red,-12);}
  if(both){d.rect(790,710,70,160,{fill:P.panel,stroke:P.red,width:5,rx:5});lab(d,825,950,'相同玻璃片',P.red,42,'middle');}
  if(labels){lab(d,175,720,'同一光源',P.gold,40);lab(d,590,280,'光路1',P.cyan,42);lab(d,590,745,'光路2',P.gold,42);lab(d,1460,535,'屏',P.white,40,'middle');lab(d,335,925,'分束',P.white,40,'middle');lab(d,1175,225,'合束',P.white,40,'middle');}
}
function fringes(d,{x=220,y=300,w=1160,h=500,spacing=120,highlight=0,label='',color=P.cyan}={}) {
  d.rect(x,y,w,h,{fill:P.bg,stroke:P.muted,width:3});
  const count=Math.floor(w/spacing);for(let j=-Math.ceil(count/2);j<=Math.ceil(count/2);j++){const xx=x+w/2+j*spacing;if(xx>x+10&&xx<x+w-10){d.rect(xx-15,y+12,30,h-24,{fill:color,stroke:color,width:1});if(j===highlight)d.rect(xx-27,y+5,54,h-10,{fill:'none',stroke:P.gold,width:5});}}
  if(label)lab(d,800,y+h+100,label,P.gold,44,'middle');return {cx:x+w/2,y,w,h,spacing};
}
function doubleSlit(d,{numeric=false,medium=false,geometry=false}={}) {
  const sx=425,sy=570,screen=1330,py=340,dy=130;d.arrow(120,sy,sx-100,sy,{color:P.gold,width:5});d.line(sx,210,sx,sy-dy-22,{width:10});d.line(sx,sy-dy+22,sx,sy+dy-22,{width:10});d.line(sx,sy+dy+22,sx,930,{width:10});
  d.line(screen,180,screen,950,{color:P.muted,width:9});d.line(sx,sy-dy,screen,py,{color:P.cyan,width:5});d.line(sx,sy+dy,screen,py,{color:P.gold,width:5});d.line(sx,sy,screen,sy,{color:P.muted,dash:'8 8',width:3});d.circle(screen,py,13,{fill:P.white,stroke:P.white});
  lab(d,sx-80,sy-dy,'S₁',P.cyan,40);lab(d,sx-80,sy+dy,'S₂',P.gold,40);lab(d,screen+35,py,'P',P.white,44);lab(d,screen+35,sy,'O',P.muted,42);
  dim(d,sx-130,sy-dy,sx-130,sy+dy,numeric?'d=0.25 mm':'d',P.gold,-25);dim(d,sx,945,screen,945,numeric?'D=1.5 m':'D',P.gold,-25);dim(d,screen+90,sy,screen+90,py,'x',P.cyan,-20);
  if(medium)lab(d,900,860,'液体 n=1.50',P.cyan,44,'middle');
  if(geometry){d.path(`M ${sx+130} ${sy} A 130 130 0 0 0 ${sx+126} ${sy-33}`,{stroke:P.red,width:4});lab(d,sx+183,sy-10,'θ',P.red);lab(d,850,210,'δ ≈ dx/D',P.white,44,'middle');}
}
function intensity(d,{type='sinc',width=1,compare=false,labels=true,n=6,grating=false,shade=false}={}) {
  const a=axes(d,160,865,1240,595,'θ / 位置','I');
  const sinc=z=>Math.abs(z)<1e-8?1:Math.sin(z)/z;
  const fun=t=>{const z=(t-.5)*Math.PI*8/width;return grating?Math.pow(sinc(z*.25)*sinc(n*z)/(sinc(z)||1e-12),2):type==='interference'?(1+Math.cos((t-.5)*TAU*8))/2:Math.pow(sinc(z),2);};
  if(grating){plot(d,a,t=>Math.min(1,fun(t)),{color:P.cyan,steps:1000});}else plot(d,a,fun,{color:P.cyan,steps:550});
  if(compare)plot(d,a,t=>Math.pow(sinc((t-.5)*Math.PI*8/(width*1.44)),2),{color:P.red,steps:550});
  d.line(a.X(.5),a.y,a.X(.5),a.Y(1),{color:P.muted,width:2,dash:'8 8'});lab(d,a.X(.5),a.y+64,'0',P.muted,40,'middle');
  if(labels&&!grating&&type!=='interference'){[.375,.625].forEach((v,i)=>{d.circle(a.X(v),a.y,10,{fill:P.gold,stroke:P.gold});lab(d,a.X(v),a.y+75,i?'第1暗纹':'第−1暗纹',P.gold,38,'middle');});dim(d,a.X(.375),a.y-45,a.X(.625),a.y-45,'中央明纹',P.gold,-24);}
  if(shade){const ps=points(t=>[a.X(t),a.Y(fun(t))],.375,.625,180);d.raw(`<polygon points="${[[a.X(.375),a.y],...ps,[a.X(.625),a.y]].map(p=>p.join(',')).join(' ')}" fill="${P.cyan}" opacity=".15"/>`);}
  return a;
}
function thinFilm(d,{wedge=false,numeric=false,filled=false}={}) {
  const left=260,right=1380,yt=450,yb=720;if(wedge){d.path(`M ${left} ${yt} L ${right} ${yt} L ${right} ${yt+230} Z`,{fill:P.panel,stroke:P.cyan,width:5});d.line(left,yt+245,right,yt+245,{color:P.muted,width:9});lab(d,1180,615,filled?'n=1.50':'空气膜',P.cyan,42,'middle');
    d.arrow(540,210,540,450,{color:P.gold,width:5});d.arrow(760,450,760,210,{color:P.red,width:5});d.arrow(930,yt+(930-left)*230/(right-left),930,210,{color:P.cyan,width:5});dim(d,1280,yt,1280,yt+209,'e',P.gold,-24);d.line(330,458,365,540,{color:P.gold,width:2});lab(d,380,585,'θ',P.gold,44);if(numeric)lab(d,820,840,'λ₀=600 nm；θ=10⁻³ rad',P.gold,44,'middle');
  }else{d.rect(left,yt,right-left,yb-yt,{fill:P.panel,stroke:P.cyan,width:5});lab(d,1300,410,'n₁',P.muted);lab(d,1300,610,'n₂',P.cyan);lab(d,1300,805,'n₃',P.muted);
    d.arrow(420,230,660,yt,{color:P.gold,width:6});d.arrow(660,yt,900,230,{color:P.red,width:6});d.line(660,yt,820,yb,{color:P.cyan,width:6});d.line(820,yb,980,yt,{color:P.cyan,width:6});d.arrow(980,yt,1220,230,{color:P.cyan,width:6});d.line(660,250,660,650,{color:P.muted,dash:'8 8',width:3});dim(d,1400,yt,1400,yb,'e',P.gold,-22);
    lab(d,790,210,'反射束1',P.red,40,'middle');lab(d,1160,210,'反射束2',P.cyan,40,'middle');}
}
function newtonRings(d,{cx=1080,cy=580,max=255}={}) {
  for(let m=7;m>=1;m--)d.circle(cx,cy,max*Math.sqrt(m/7),{fill:'none',stroke:m%2?P.cyan:P.muted,width:13});d.circle(cx,cy,17,{fill:P.bg,stroke:P.gold,width:3});lab(d,cx,cy+360,'rₘ² = mλ₀R',P.gold,44,'middle');
}
function aperture(d,{grating=false,n=1,numeric=false,lens=true,theta=.25}={}) {
  const sx=490,sy=565,lx=890,screen=1340;d.arrow(120,sy,420,sy,{color:P.gold,width:7});
  if(grating){for(let i=0;i<=9;i++)d.line(sx,235+i*66,sx,270+i*66,{color:P.white,width:9});lab(d,sx,975,'光栅',P.white,42,'middle');dim(d,sx-105,470,sx-105,536,'d',P.gold,-26);}else{d.line(sx,200,sx,440,{width:10});d.line(sx,690,sx,930,{width:10});dim(d,sx-90,440,sx-90,690,numeric?'a=0.20 mm':'a',P.gold,-25);}
  if(lens){d.ellipse(lx,sy,38,345,{fill:'none',stroke:P.cyan,width:5});d.line(screen,200,screen,940,{width:8});for(let i=0;i<n+3;i++){const yy=450+i*230/(n+2);d.line(sx,yy,lx,yy-180,{color:i%2?P.gold:P.cyan,width:3});d.line(lx,yy-180,screen,sy-180,{color:i%2?P.gold:P.cyan,width:3});}lab(d,lx,995,'透镜',P.cyan,42,'middle');lab(d,screen,995,'焦平面屏',P.white,42,'middle');}
  else{d.line(sx,sy,1440,sy,{color:P.muted,dash:'8 8',width:3});for(let j=-2;j<=2;j++)d.arrow(sx,sy,1370,sy+j*140,{color:j===0?P.white:j>0?P.red:P.cyan,width:5});lab(d,1360,210,'不同级次',P.gold,42,'middle');}
}
function polarizer(d,{angles=[0,60],natural=true,labels=[],y=540}={}) {
  const count=angles.length,left=350,right=1250;d.arrow(100,y,1450,y,{color:P.gold,width:5});
  if(natural){const cx=180,cy=y;for(let i=0;i<6;i++){const t=i*Math.PI/6;d.line(cx-70*Math.cos(t),cy-70*Math.sin(t),cx+70*Math.cos(t),cy+70*Math.sin(t),{color:P.muted,width:3});}lab(d,180,y+170,'自然光',P.muted,40,'middle');}
  angles.forEach((angle,i)=>{const x=count===1?800:left+(right-left)*i/(count-1);d.ellipse(x,y,110,225,{fill:P.panel,stroke:P.cyan,width:5});const rad=angle*Math.PI/180;d.arrow(x-120*Math.sin(rad),y+165*Math.cos(rad),x+120*Math.sin(rad),y-165*Math.cos(rad),{color:i?P.red:P.cyan,width:6});lab(d,x,y-275,`${angle}°`,i?P.red:P.cyan,44,'middle');lab(d,x,y+295,labels[i]||`${i+1}片`,P.white,40,'middle');});
}
function brewster(d,{n1='n₁',n2='n₂',glare=false}={}) {
  const cx=800,cy=570,i=Math.atan(1.5),r=Math.PI/2-i,len=500;
  d.rect(160,cy,1280,340,{fill:P.panel,stroke:P.cyan,width:3});d.line(160,cy,1440,cy,{color:P.white,width:6});d.line(cx,200,cx,910,{color:P.muted,dash:'9 8',width:3});
  d.arrow(cx-len*Math.sin(i),cy-len*Math.cos(i),cx,cy,{color:P.gold,width:6});d.arrow(cx,cy,cx+len*Math.sin(i),cy-len*Math.cos(i),{color:P.red,width:6});d.arrow(cx,cy,cx+len*Math.sin(r),cy+len*Math.cos(r),{color:P.cyan,width:6});
  lab(d,350,215,'入射光',P.gold,42);lab(d,1140,220,'反射光',P.red,42);lab(d,1080,855,'折射光',P.cyan,42);lab(d,210,430,n1,P.muted);lab(d,210,730,n2,P.cyan);lab(d,710,350,'iB',P.gold);lab(d,850,745,'r',P.cyan);
  // Dot marks represent s polarization, perpendicular to the incidence plane.
  for(let j=1;j<=4;j++){const x=cx+j*80,y=cy-j*80/Math.tan(i);d.circle(x,y,13,{fill:'none',stroke:P.red,width:3});d.circle(x,y,3,{fill:P.red,stroke:P.red});}
  const vx=Math.sin(i),vy=-Math.cos(i),ux=Math.sin(r),uy=Math.cos(r);d.polyline([[cx+35*vx,cy+35*vy],[cx+35*(vx+ux),cy+35*(vy+uy)],[cx+35*ux,cy+35*uy]],{stroke:P.white,width:3});
  note(d,glare?'水平界面反射光的强水平偏振分量可被竖直透光轴抑制':'布儒斯特角入射：反射光与折射光互相垂直');
}
function molecules(d,{x=200,y=300,w=1150,h=550,n=22,temperature='T',fast=false,wall=false,color=P.cyan,speedScale=fast?70/43:1}={}) {
  d.rect(x,y,w,h,{fill:P.panel,stroke:P.muted,width:5,rx:14});
  const multipliers=Array.from({length:n},(_,i)=>.6+.8*((i*7)%11)/10),average=multipliers.reduce((a,b)=>a+b,0)/n;
  const locations=[];for(let i=0;i<n;i++){const xx=x+110+((i*173+53)%Math.floor(w-220)),yy=y+110+((i*113+31)%Math.floor(h-220));locations.push([xx,yy]);const angle=i*2.399963;const len=43*speedScale*multipliers[i]/average;d.circle(xx,yy,9,{fill:color,stroke:color});d.arrow(xx,yy,xx+len*Math.cos(angle),yy+len*Math.sin(angle),{color,width:3});}
  lab(d,x+w/2,y-40,temperature,P.gold,46,'middle');
  if(wall){d.arrow(x+w-160,y+h/2-85,x+w-25,y+h/2-85,{color:P.gold,width:7});d.arrow(x+w-25,y+h/2+85,x+w-160,y+h/2+85,{color:P.red,width:7});lab(d,x+w+30,y+h/2,'器壁',P.muted,40);}
  return locations;
}
function collision(d,{derivation=false}={}) {
  const x=240,y=280,w=1040,h=530;d.rect(x,y,w,h,{fill:P.panel,stroke:P.muted,width:5});d.line(x+w,y-40,x+w,y+h+40,{color:P.white,width:10});
  d.circle(820,490,26,{fill:P.cyan,stroke:P.cyan});d.arrow(860,490,1240,490,{color:P.gold,width:8});lab(d,1020,445,'+vₓ',P.gold,44,'middle');d.circle(820,650,26,{fill:P.cyan,stroke:P.cyan});d.arrow(1240,650,860,650,{color:P.red,width:8});lab(d,1040,715,'−vₓ',P.red,44,'middle');
  lab(d,780,215,'碰撞前 / 碰撞后',P.white,46,'middle');lab(d,1330,590,'壁',P.white,44);dim(d,x,910,x+w,910,'L',P.gold,-27);
  if(derivation)lab(d,800,970,'壁获得冲量 2mvₓ；往返时间 2L / |vₓ|',P.white,42,'middle');else note(d,'大量分子碰撞的平均动量传递形成宏观压强');
}
function maxwell(d,{compare=false,ratio=1.414,mass=false,marks=false,interval=false,label=''}={}) {
  const a=axes(d,180,875,1200,590,'v','f(v)');const scale=mass?6.8:compare?4.4:3.3;
  const f=(t,s=1)=>{const z=t*scale/s;return 1.88*z*z*Math.exp(-z*z)/s;};
  if(interval){const lo=.27,hi=.48,ps=points(t=>[a.X(t),a.Y(f(t))],lo,hi,100);d.raw(`<polygon points="${[[a.X(lo),a.y],...ps,[a.X(hi),a.y]].map(p=>p.join(',')).join(' ')}" fill="${P.gold}" opacity=".28"/>`);lab(d,a.X(lo),a.y+67,'v₁',P.gold,42,'middle');lab(d,a.X(hi),a.y+67,'v₂',P.gold,42,'middle');lab(d,970,355,'阴影面积 = 概率',P.gold,42,'middle');}
  plot(d,a,t=>f(t),{color:P.cyan});if(compare)plot(d,a,t=>f(t,ratio),{color:P.red});
  if(compare){lab(d,525,300,mass?'较重分子':'较低温度',P.cyan,42,'middle');lab(d,990,510,mass?'较轻分子':'较高温度',P.red,42,'middle');}
  if(marks){[[1,'vₚ',P.cyan],[2/Math.sqrt(Math.PI),'v̄',P.gold],[Math.sqrt(1.5),'vᵣₘₛ',P.red]].forEach(([z,t,c],i)=>{const xx=a.X(z/scale),lx=480+i*300;d.line(xx,a.y,xx,a.Y(f(z/scale)),{color:c,width:4,dash:'8 7'});d.line(xx,a.y+10,lx,a.y+44,{color:c,width:2});lab(d,lx,a.y+92,t,c,42,'middle');});}
  if(label)note(d,label);return a;
}
function piston(d,{x=310,y=360,w=660,h=420,piston=.72,temperature='T',heat=0,work=0,insulated=false,locked=false,small=false}={}) {
  d.path(`M ${x+w} ${y} L ${x} ${y} L ${x} ${y+h} L ${x+w} ${y+h}`,{stroke:P.muted,width:8});const px=x+w*piston;d.rect(x+5,y+5,w*piston-5,h-10,{fill:P.panel,stroke:'none',width:0});d.rect(px-12,y-17,24,h+34,{fill:P.white,stroke:P.white,width:3});d.line(px+12,y+h/2,x+w+175,y+h/2,{color:P.white,width:14});
  for(let i=0;i<12;i++)d.circle(x+45+((i*83)%Math.floor(w*piston-85)),y+58+((i*61)%Math.floor(h-110)),7,{fill:P.cyan,stroke:P.cyan});
  lab(d,x+w*piston/2,y-(insulated?75:40),temperature,P.gold,44,'middle');
  if(insulated){for(let i=0;i<11;i++){const xx=x+i*w/11;d.line(xx,y-18,xx+25,y-48,{color:P.gold,width:3});d.line(xx,y+h+18,xx+25,y+h+48,{color:P.gold,width:3});}lab(d,x+w/2,y-145,'绝热边界 Q=0',P.gold,44,'middle');}
  if(locked){d.line(px+20,y-42,px+20,y+30,{color:P.red,width:8});d.line(px+20,y+h-30,px+20,y+h+42,{color:P.red,width:8});lab(d,px+55,y-56,'锁定',P.red,40);}
  if(heat){const yy=y+h+115;d.arrow(heat>0?x-100:x+w/2,yy,heat>0?x+w/2:x-100,yy,{color:P.red,width:7});lab(d,x+110,yy+65,heat>0?'Q > 0 吸热':'Q < 0 放热',P.red,42,'middle');}
  if(work){d.arrow(work>0?px+65:x+w+165,y-90,work>0?x+w+165:px+65,y-90,{color:P.gold,width:7});lab(d,x+w+50,y-135,work>0?'A > 0':'A < 0',P.gold,44,'middle');}
  return {x,y,w,h,px};
}
function pv(d,{mode='isothermal',compare=false,area=true,compress=false,numeric=false,small=false}={}) {
  const a=axes(d,180,870,1190,590,'V','p');const V1=numeric?.35:.18,V2=numeric?.70:.82,p1=.87,p2=mode==='isobaric'?p1:mode==='adiabatic'?p1*Math.pow(V1/V2,1.4):p1*V1/V2;
  let f=t=>mode==='isobaric'?p1:p1*Math.pow(V1/t,mode==='adiabatic'?1.4:1);
  if(area&&mode!=='isochoric'){const ps=points(t=>[a.X(t),a.Y(f(t))],V1,V2,180);d.raw(`<polygon points="${[[a.X(V1),a.y],...ps,[a.X(V2),a.y]].map(p=>p.join(',')).join(' ')}" fill="${P.gold}" opacity=".18"/>`);lab(d,750,795,compress?'A < 0':'A > 0',P.gold,48,'middle');}
  if(mode==='isochoric'){d.arrow(a.X(.43),a.Y(.25),a.X(.43),a.Y(.85),{color:P.cyan,width:7});lab(d,920,565,'ΔV=0，A=0',P.gold,44,'middle');}
  else{plot(d,a,f,{color:P.cyan,from:V1,to:V2});const u=compress?.53:.43,v=compress?.43:.53;d.arrow(a.X(u),a.Y(f(u)),a.X(v),a.Y(f(v)),{color:P.cyan,width:7});}
  if(compare){plot(d,a,t=>p1*Math.pow(V1/t,1.4),{color:P.red,from:V1,to:V2});lab(d,850,380,'等温：T不变',P.cyan,44,'middle');lab(d,920,615,'绝热：T下降',P.red,44,'middle');}
  if(mode!=='isochoric'){[V1,V2].forEach((v,i)=>{d.line(a.X(v),a.y,a.X(v),a.Y(i?p2:p1),{color:P.muted,width:3,dash:'8 8'});lab(d,a.X(v),a.y+74,numeric?(i?'2V₁':'V₁'):(i?'V₂':'V₁'),P.muted,42,'middle');});}
  return a;
}
function heatEngine(d,{reverse=false,hot='高温热源 T₁',cold='低温热源 T₂',qin='Q₁',qout='Q₂',work='A',caption=true}={}) {
  d.rect(410,205,780,140,{fill:P.panel,stroke:P.red,width:5,rx:22});lab(d,800,293,hot,P.red,48,'middle');
  d.rect(570,475,460,220,{fill:P.panel,stroke:P.cyan,width:5,rx:34});lab(d,800,605,reverse?'制冷机 / 热泵':'热机',P.white,50,'middle');
  d.rect(410,835,780,135,{fill:P.panel,stroke:P.cyan,width:5,rx:22});lab(d,800,920,cold,P.cyan,48,'middle');
  d.arrow(800,reverse?465:355,800,reverse?355:465,{color:P.red,width:9});lab(d,980,415,qin,P.red,44,'middle');
  d.arrow(800,reverse?820:705,800,reverse?705:820,{color:P.cyan,width:9});lab(d,980,780,qout,P.cyan,44,'middle');
  d.arrow(reverse?1390:1045,585,reverse?1045:1390,585,{color:P.gold,width:9});lab(d,1225,525,work,P.gold,44,'middle');
  if(caption)note(d,reverse?'外界输入功，把热量从低温端搬运到高温端':'吸热 = 对外净做功 + 向冷源放热');
}
function carnot(d,{reverse=false,labels=true}={}) {
  const a=axes(d,180,880,1190,610,'V','p');
  const va=.22,vb=.55,k=.18,tc=.70,g=5/3;
  const vc=vb*Math.pow(1/tc,1/(g-1)),vd=va*Math.pow(1/tc,1/(g-1));
  const scale=.90/vc, V=[va,vb,vc,vd].map(v=>v*scale), C=k*scale;
  const p=t=>C/t, cold=t=>tc*C/t;
  const ab=points(t=>[a.X(t),a.Y(p(t))],V[0],V[1]);const bc=points(t=>[a.X(t),a.Y(p(V[1])*Math.pow(V[1]/t,g))],V[1],V[2]);const cd=points(t=>[a.X(t),a.Y(cold(t))],V[2],V[3]);const da=points(t=>[a.X(t),a.Y(cold(V[3])*Math.pow(V[3]/t,g))],V[3],V[0]);
  d.raw(`<polygon points="${[...ab,...bc,...cd,...da].map(p=>p.join(',')).join(' ')}" fill="${P.gold}" opacity=".15"/>`);
  [ab,bc,cd,da].forEach((p,i)=>{d.polyline(p,{stroke:i%2?P.gold:i===0?P.red:P.cyan,width:6});const j=Math.floor(p.length*.5),r=reverse?[p[j+5],p[j-5]]:[p[j-5],p[j+5]];d.arrow(...r[0],...r[1],{color:i%2?P.gold:i===0?P.red:P.cyan,width:7});});
  [ab[0],ab.at(-1),bc.at(-1),cd.at(-1)].forEach((p,i)=>{d.circle(...p,10,{fill:P.white,stroke:P.white});lab(d,p[0]+15,p[1]-22,['a','b','c','d'][i],P.white,42);});
  if(labels){lab(d,610,280,'高温等温线 T₁',P.red,42,'middle');lab(d,970,960,'低温等温线 T₂',P.cyan,42,'middle');lab(d,1260,460,'绝热',P.gold,42,'middle');lab(d,1180,560,reverse?'逆循环 A<0':'顺循环 A>0',P.gold,44,'middle');}
}

function lesson1(slide) {
  const d=new Diagram({3:'振动从物理模型开始',5:'振幅、周期和初相位',6:'相位圆与运动状态',8:'回复力指向平衡位置',10:'位移、速度、加速度的相位',12:'初始条件确定相位',14:'弹簧振子与小角度单摆',15:'弹簧振子：给定初态',18:'动能与势能的交换',20:'从平衡位置向右出发',21:'阻尼使振幅逐渐衰减',23:'一个周期中的运动与能量'}[slide]);
  if([3,8,15,20].includes(slide)){const numeric=slide>=15;const o=oscillator(d,{position:slide===20?.5:.72,k:numeric?'k=200 N/m':'k',label:numeric?'0.50 kg':'m',velocity:slide===20,force:slide!==20});
    if(slide===3){lab(d,800,255,'稳定平衡 + 线性回复力',P.gold,48,'middle');lab(d,800,900,'x(t) 是同一物体往返运动的位移',P.white,44,'middle');}
    if(slide===8){dim(d,o.z,800,o.bx,800,'x > 0');lab(d,800,930,'F = −kx，a 与 x 反向',P.red,46,'middle');}
    if(slide===15){dim(d,o.z,870,o.bx,870,'x₀ = +3.0 cm');lab(d,800,990,'t=0：v₀=0，位于正向端点',P.gold,46,'middle');}
    if(slide===20){lab(d,1100,440,'F=0',P.red,46,'middle');lab(d,800,865,'x₀=0，v₀=+0.60 m/s',P.gold,46,'middle');lab(d,800,980,'A=0.030 m；φ=−π/2',P.cyan,46,'middle');}}
  if(slide===5){const a=axes(d,190,760,1180,440,'t','x');plot(d,a,t=>.5+.4*Math.cos(TAU*2*t+Math.PI/3));d.line(a.x,a.Y(.5),a.x+a.w,a.Y(.5),{color:P.muted,dash:'8 8'});dim(d,a.X(.4167),890,a.X(.9167),890,'T');dim(d,140,a.Y(.5),140,a.Y(.9),'A');lab(d,820,265,'初相位改变曲线的计时起点',P.gold,44,'middle');}
  if([6,12].includes(slide)){phaseCircle(d,{theta:slide===12?-Math.PI/3:Math.PI/3});lab(d,1140,400,slide===12?'x₀=A/2 > 0':'x = A cosθ',P.cyan,46,'middle');lab(d,1140,555,slide===12?'v₀>0 ⇒ sinφ<0':'v = −Aω sinθ',P.gold,46,'middle');lab(d,1140,710,slide===12?'φ=−π/3':'a = −ω²x',P.red,46,'middle');note(d,'相位用正弦和余弦共同判断，避免象限误判');}
  if(slide===10)waveRows(d,[{label:'x/A',color:P.cyan},{label:'v/Aω',color:P.gold,fn:t=>-Math.sin(TAU*2*t)},{label:'a/Aω²',color:P.red,fn:t=>-Math.cos(TAU*2*t)}],{amp:65,gap:245,top:320});
  if(slide===14){oscillator(d,{x:120,y:565,w:520,position:.65,force:false});pendulum(d,1170,310,360,.25);lab(d,470,890,'ω=√(k/m)',P.cyan,48,'middle');lab(d,1160,890,'ω≈√(g/l)',P.gold,48,'middle');note(d,'单摆结论仅在小角度近似下成立');}
  if(slide===18){const a=axes(d,180,850,1200,570,'x','能量');plot(d,a,t=>.8*Math.pow(2*t-1,2),{color:P.cyan});plot(d,a,t=>.8*(1-Math.pow(2*t-1,2)),{color:P.gold});plot(d,a,()=>.8,{color:P.white});lab(d,450,480,'U=½kx²',P.cyan,44,'middle');lab(d,1060,605,'K=E−U',P.gold,44,'middle');lab(d,1080,350,'E=0.090 J',P.white,44,'middle');lab(d,a.X(0),925,'−A',P.muted,42,'middle');lab(d,a.X(.5),925,'0',P.muted,42,'middle');lab(d,a.X(1),925,'+A',P.muted,42,'middle');note(d,'平衡位置：vmax=0.60 m/s；端点：v=0');}
  if(slide===21){const a=axes(d,180,640,1190,335,'t','x');d.line(a.x,a.Y(.5),a.x+a.w,a.Y(.5),{color:P.muted,dash:'8 8',width:2});lab(d,a.x-45,a.Y(.5)+14,'0',P.muted,40,'middle');plot(d,a,t=>.5+.43*Math.exp(-2.5*t)*Math.cos(TAU*5*t),{color:P.cyan});plot(d,a,t=>.5+.43*Math.exp(-2.5*t),{color:P.gold,dash:'9 8'});plot(d,a,t=>.5-.43*Math.exp(-2.5*t),{color:P.gold,dash:'9 8'});lab(d,800,880,'能量耗散，包络随时间衰减',P.gold,44,'middle');}
  if(slide===23){const xx=[310,800,1290],yy=500;xx.forEach((x,i)=>{d.circle(x,yy,48,{fill:P.cyan,stroke:P.cyan});d.line(x-120,yy+90,x+120,yy+90);lab(d,x,yy+180,['−A','0','+A'][i],P.white,48,'middle');lab(d,x,yy+295,['v=0，U=E','|v|最大，K=E','v=0，U=E'][i],i===1?P.gold:P.cyan,42,'middle');});d.arrow(350,310,1240,310,{color:P.gold,width:6});d.arrow(1240,920,350,920,{color:P.cyan,width:6});lab(d,800,255,'同一周期中来回交换动能与势能',P.white,46,'middle');}
  return d;
}
function lesson2(slide){
  const d=new Diagram({3:'两个信号在同一位置叠加',5:'同相加强与反相抵消',6:'相量首尾相接',8:'合相量的分量',10:'相位差决定二维轨迹',12:'分量法求合振幅与初相位',14:'频率接近时出现拍',15:'3 cm 与 4 cm 相差90°',18:'3—4—5相量三角形',20:'反相后的合振幅为1 cm',21:'示波器上的李萨如图形',23:'波形、相量与轨迹相互对应'}[slide]);
  if(slide===3)waveRows(d,[{label:'x₁',color:P.cyan},{label:'x₂',color:P.gold,phase:Math.PI/2},{label:'x₁+x₂',color:P.red,fn:t=>Math.cos(TAU*2*t)+Math.cos(TAU*2*t+Math.PI/2)}],{amp:55,gap:235});
  if(slide===5){waveRows(d,[{label:'同相',color:P.cyan,fn:t=>2*Math.cos(TAU*2*t)},{label:'反相',color:P.gold,fn:()=>0}],{top:410,gap:360,amp:70});lab(d,800,260,'Amax=A₁+A₂；Amin=|A₁−A₂|',P.white,44,'middle');note(d,'等振幅反相时，合位移在任意时刻都为0');}
  if([6,8,12,15,18].includes(slide)){const numeric=slide>=15;const o=phasor(d,{a:numeric?300:390,b:numeric?400:320,delta:slide===6?Math.PI/3:Math.PI/2,labels:numeric?['3 cm','4 cm','5 cm']:['A₁','A₂','A']});
    if([8,12].includes(slide)){lab(d,1170,420,'X = ΣAᵢcosφᵢ',P.cyan,44,'middle');lab(d,1170,570,'Y = ΣAᵢsinφᵢ',P.gold,44,'middle');lab(d,1170,810,'φ由 X、Y 的象限确定',P.white,38,'middle');}
    if(numeric){lab(d,1170,430,'ω=10 rad/s',P.white,44,'middle');lab(d,1170,590,'φ=53.1°',P.gold,44,'middle');note(d,'合振动仍同频：x=5cos(10t+53.1°) cm');}else note(d,'相量只表示振幅和相位；质点仍沿原方向振动');}
  if(slide===10){[0,Math.PI/3,Math.PI/2].forEach((t,i)=>{lissajous(d,{cx:300+500*i,cy:550,rx:175,ry:175,delta:t});lab(d,300+500*i,860,['δ=0：直线','δ=π/3：椭圆','δ=π/2：圆'][i],P.gold,40,'middle');});}
  if(slide===14){const a=axes(d,160,720,1240,400,'t','x');plot(d,a,t=>.5+.42*Math.cos(TAU*1.7*t)*Math.cos(TAU*18*t),{color:P.cyan,steps:1200});plot(d,a,t=>.5+.42*Math.abs(Math.cos(TAU*1.7*t)),{color:P.gold,dash:'8 7'});plot(d,a,t=>.5-.42*Math.abs(Math.cos(TAU*1.7*t)),{color:P.gold,dash:'8 7'});lab(d,800,930,'包络的强弱频率：|f₁−f₂|',P.gold,46,'middle');}
  if(slide===20){d.arrow(350,450,830,450,{color:P.cyan,width:8});lab(d,590,380,'3 cm',P.cyan,48,'middle');d.arrow(990,625,350,625,{color:P.gold,width:8});lab(d,670,565,'4 cm',P.gold,48,'middle');d.arrow(700,810,540,810,{color:P.red,width:9});lab(d,620,905,'1 cm，初相位 π',P.red,48,'middle');note(d,'相量相减后的方向向左；振幅取正值1 cm');}
  if(slide===21){lissajous(d,{p:1,q:2,delta:Math.PI/2,label:'x方向频率 : y方向频率 = 1 : 2'});}
  if(slide===23){phaseCircle(d,{cx:420,cy:520,r:210,theta:Math.PI/4});lissajous(d,{cx:1160,cy:530,rx:220,ry:170,delta:Math.PI/2});lab(d,420,855,'同方向：相量相加',P.cyan,42,'middle');lab(d,1160,855,'垂直方向：空间轨迹',P.gold,42,'middle');}
  return d;
}
function lesson3(slide){
  const d=new Diagram({3:'质点振动与波形传播',5:'行波沿+x或−x传播',6:'时间曲线与空间波形',8:'传播需要时间',10:'两点相位与传播延迟',12:'从周期、波速到波函数',14:'相位差测量距离',15:'波源位于正向最大位移',18:'波峰平移，质点不随波迁移',20:'沿负方向传播的波',21:'P波与S波的质点运动',23:'时间、空间与传播速度'}[slide]);
  if([3,5,8,10,12,14,15,18,20,23].includes(slide)){waveScene(d,{direction:slide===20?-1:1,phase:slide===15?0:slide===14?Math.PI/2:slide===18?.8:0,delay:[8,10,14].includes(slide),labels:![12,14,15,18,23].includes(slide)});
    if(slide===5){lab(d,800,895,'+x：ωt−kx；−x：ωt+kx',P.white,48,'middle');}
    if(slide===8)note(d,'x处现在的状态 = 波源在 t−x/u 时的状态');
    if(slide===10)note(d,'同一时刻：Δφ=−2πΔx/λ；同一相位点：Δx=uΔt');
    if(slide===12){lab(d,800,880,'ω=2π/T；λ=uT；k=2π/λ',P.gold,48,'middle');}
    if(slide===14){lab(d,800,235,'相位测距须处理2π多值性',P.gold,46,'middle');note(d,'相差整波长的测量点可能具有相同相位');}
    if(slide===15){lab(d,800,235,'A=2.0 cm；T=0.50 s；u=4.0 m/s',P.gold,46,'middle');lab(d,800,880,'λ=2.0 m；y=0.020cos(4πt−πx) m',P.white,44,'middle');}
    if(slide===18){d.polyline(points(t=>[190+1220*t,550-115*Math.cos(TAU*2.3*t-.8)]),{stroke:P.gold,width:5,dash:'9 8'});const crest1=190+1220*(TAU-.8)/(TAU*2.3),crest2=190+1220*(TAU+.8)/(TAU*2.3);d.circle(crest1,435,11,{fill:P.cyan,stroke:P.cyan});d.circle(crest2,435,11,{fill:P.gold,stroke:P.gold});[crest1,crest2].forEach(x=>d.line(x,457,x,875,{color:P.muted,dash:'8 8',width:2}));dim(d,crest1,895,crest2,895,'Δx=uΔt',P.gold,75);lab(d,crest1-70,380,'t',P.cyan,42,'middle');lab(d,crest2+95,380,'t+Δt',P.gold,42,'middle');note(d,'对应波峰向右平移Δx；介质质点只在原处上下振动');}
    if(slide===20){lab(d,800,905,'y=0.020cos(4πt+πx) m',P.white,46,'middle');}
    if(slide===23){lab(d,800,885,'u=λ/T=ω/k',P.gold,54,'middle');}}
  if(slide===6){waveRows(d,[{label:'固定x',color:P.cyan},{label:'固定t',color:P.gold,phase:Math.PI/3}],{top:390,gap:360,xlabel:['t','x'],amp:85});lab(d,800,230,'上：一个质点随时间振动；下：同一时刻各点位移',P.white,42,'middle');}
  if(slide===21){const ys=[405,765];ys.forEach((y,j)=>{for(let i=0;i<13;i++){const xx=300+i*85+(j===0?24*Math.sin(i*.8):0),yy=y+(j===1?45*Math.sin(i*.8):0);d.circle(xx,yy,14,{fill:j?P.gold:P.cyan,stroke:j?P.gold:P.cyan});if(i%3===0)d.arrow(xx-(j===0?35:0),yy-(j===1?48:0),xx+(j===0?35:0),yy+(j===1?48:0),{color:P.red,width:4});}d.arrow(750,y-145,1170,y-145,{color:P.white,width:5});lab(d,160,y,j?'S波':'P波',j?P.gold:P.cyan,48);});note(d,'P波质点运动沿传播方向；S波质点运动垂直传播方向');}
  return d;
}
function lesson4(slide){
  const d=new Diagram({3:'行波传递能量',5:'截面上的功率与强度',6:'体介质与弦的模型',8:'张力通过弦的运动传递能量',10:'局部斜率与质点振动速度',12:'弦上能流的参数',14:'球面扩散使强度下降',15:'弦上的平均功率例题',18:'连续能流：9.87 mW',20:'振幅与频率对功率的影响',21:'超声传播与回波',23:'从波形到能流'}[slide]);
  if([3,8,10,12,15,18,23].includes(slide)){waveScene(d,{amp:slide===15?85:115,labels:slide===10});if([3,18,23].includes(slide)){d.arrow(330,840,1210,840,{color:P.gold,width:9});lab(d,800,935,slide===18?'平均功率 = 9.87×10⁻³ W':'能量沿传播方向输送',P.gold,46,'middle');}
    if(slide===8){d.circle(800,482,12,{fill:P.gold,stroke:P.gold});d.arrow(800,482,990,692,{color:P.gold,width:6});lab(d,1020,750,'沿弦切向的张力',P.gold,40);lab(d,800,915,'质点速度 × 张力竖直分量 → 瞬时功率',P.white,42,'middle');}
    if(slide===10){d.line(790,463,915,633,{color:P.gold,width:5});d.polyline([[915,633],[955,735],[1030,735]],{stroke:P.gold,width:2});lab(d,1060,790,'∂y/∂x',P.gold,40);note(d,'对时间求导给出质点速度，不是波速u');}
    if(slide===12){lab(d,800,235,'μ：单位长度质量；A、ω：振动参数',P.gold,44,'middle');lab(d,800,890,'P̄ = ½μω²A²u',P.white,54,'middle');}
    if(slide===15){lab(d,800,235,'μ=0.010 kg/m，u=20 m/s',P.gold,44,'middle');lab(d,800,865,'A=5.0 mm，f=10 Hz',P.cyan,46,'middle');note(d,'功率计算先把毫米换为米，ω=2πf');}}
  if(slide===5){d.rect(500,320,550,440,{fill:P.panel,stroke:P.muted,width:4});d.ellipse(1050,540,75,220,{fill:'none',stroke:P.cyan,width:5});for(let j=0;j<5;j++)d.arrow(180,390+j*75,1280,390+j*75,{color:P.gold,width:5});lab(d,1100,855,'截面积 S',P.cyan,44,'middle');lab(d,520,910,'I = P̄ / S',P.white,54,'middle');}
  if(slide===6){d.rect(170,315,560,220,{fill:P.panel,stroke:P.cyan,width:4});for(let i=0;i<8;i++)d.circle(210+i*64,420,7,{fill:P.cyan,stroke:P.cyan});d.arrow(220,615,690,615,{color:P.gold,width:5});lab(d,450,730,'体介质：I=w̄ᵥu',P.cyan,42,'middle');spring(d,900,440,1370,16);d.arrow(900,615,1390,615,{color:P.gold,width:5});lab(d,1150,730,'弦：P̄=w̄ℓu',P.gold,42,'middle');note(d,'ρ是体密度；μ是线密度，二者不能混用');}
  if(slide===14){const cx=530,cy=545;[130,265,395].forEach((r,i)=>d.circle(cx,cy,r,{stroke:i===2?P.gold:P.cyan,width:4}));d.circle(cx,cy,23,{fill:P.white,stroke:P.white});for(let j=0;j<8;j++){const t=j*TAU/8;d.arrow(cx+170*Math.cos(t),cy+170*Math.sin(t),cx+355*Math.cos(t),cy+355*Math.sin(t),{color:P.gold,width:4});}lab(d,1110,450,'同一总功率P',P.white,46,'middle');lab(d,1110,620,'I = P / (4πr²)',P.gold,46,'middle');lab(d,1110,800,'r加倍，I变为1/4',P.cyan,44,'middle');}
  if(slide===20){waveRows(d,[{label:'A，f',color:P.cyan,fn:t=>Math.cos(TAU*4*t)},{label:'2A，f/2',color:P.gold,fn:t=>2*Math.cos(TAU*2*t)}],{top:420,gap:350,amp:65});lab(d,800,950,'A²增加4倍，ω²减为1/4：P̄不变',P.white,44,'middle');}
  if(slide===21){d.rect(190,410,100,270,{fill:P.panel,stroke:P.cyan,width:5,rx:15});lab(d,240,780,'探头',P.cyan,42,'middle');d.rect(1110,250,185,590,{fill:P.panel,stroke:P.muted,width:5,rx:20});lab(d,1200,935,'介质 / 界面',P.muted,42,'middle');d.arrow(330,460,1080,460,{color:P.gold,width:7});d.arrow(1080,675,330,675,{color:P.cyan,width:6});lab(d,720,400,'发射超声',P.gold,44,'middle');lab(d,720,755,'较弱回波',P.cyan,44,'middle');note(d,'回波强度受扩散、吸收和界面反射共同影响');}
  return d;
}
function lesson5(slide){
  const d=new Diagram({3:'叠加、干涉与驻波',5:'两条路径决定到达相位',6:'稳定的相位差形成干涉',8:'两列相向行波组成驻波',10:'驻波的波节与波腹',12:'两端固定弦的允许振型',14:'边界条件筛选振型',15:'第三谐波的四个波节',18:'三个半波段组成第三谐波',20:'一端固定、一端自由',21:'乐器中的弦与空气柱',23:'驻波来自反向传播的相干波'}[slide]);
  if([3,5,6].includes(slide)){interferenceSources(d,{opposite:slide===5});if(slide===5)lab(d,820,965,'Δφ = −2πΔr/λ + Δφ₀',P.gold,44,'middle');if(slide===6)lab(d,800,960,'同相：最强；反相：最弱',P.white,44,'middle');}
  if(slide===8){waveRows(d,[{label:'+x波',color:P.cyan,fn:t=>Math.sin(TAU*2*t)},{label:'−x波',color:P.gold,fn:t=>Math.sin(TAU*2*t)},{label:'驻波',color:P.red,fn:t=>2*Math.sin(TAU*2*t)}],{top:310,gap:245,amp:55,xlabel:'x'});note(d,'取sinωt=1时刻：两列行波同相相加；波节始终为0');}
  if([10,15,18,20,23].includes(slide)){const n=[15,18].includes(slide)?3:slide===10?2:1;standing(d,{n,free:slide===20,label:slide===15?'L=0.80 m，u=64 m/s':slide===18?'4个波节；相邻波节 L/3=0.267 m':slide===20?'f₁=20 Hz，下一允许频率60 Hz':slide===23?'两端为波节；平均净能流为0':'波节 A=0，波腹振幅最大'});if([15,18].includes(slide))lab(d,800,245,'f₁=40 Hz；f₃=120 Hz',P.gold,46,'middle');}
  if(slide===12){[1,2,3].forEach((n,i)=>{standing(d,{n,x:220,y:340+i*245,w:1130,amp:65,nodes:false});lab(d,130,355+i*245,`n=${n}`,P.gold,42,'middle');});note(d,'L=nλₙ/2；fₙ=nu/(2L)');}
  if(slide===14){standing(d,{n:1,x:220,y:420,w:1110,amp:95,nodes:false});standing(d,{n:1,x:220,y:790,w:1110,amp:95,free:true,nodes:false,color:P.gold});lab(d,800,240,'固定—固定：λ₁=2L',P.cyan,44,'middle');lab(d,800,635,'固定—自由：λ₁=4L',P.gold,44,'middle');}
  if(slide===21){standing(d,{n:2,x:180,y:390,w:1180,amp:90,nodes:false});lab(d,800,230,'弦：两端固定',P.cyan,44,'middle');d.rect(300,650,1020,210,{fill:P.panel,stroke:P.muted,width:6});d.line(1320,650,1320,860,{color:P.bg,width:12});d.polyline(points(t=>[300+1020*t,755-65*Math.sin(Math.PI*t/2)]),{stroke:P.gold,width:5});lab(d,800,955,'闭口—开口管：位移波节—位移波腹',P.gold,40,'middle');}
  return d;
}
function lesson6(slide){
  const d=new Diagram({3:'同源分束获得相干光',5:'同一路程，不同相位积累',6:'有限波列与相干性',8:'介质中的波长变短',10:'整数与半整数光程差',12:'玻璃片增加光程',14:'条纹移动测量光程变化',15:'玻璃片光程差例题',18:'增加100个周期仍同相',20:'两路同时加入相同介质片',21:'两路光重新会合',23:'光路差决定条纹'}[slide]);
  if([3,12,15,20,21,23].includes(slide)){beamSplitter(d,{slab:[12,15,20].includes(slide),both:slide===20});if(slide===12)note(d,'替换空气段：新增光程 ΔL=(n−1)d');if(slide===15)note(d,'d=0.10 mm，n=1.50，λ₀=500 nm：ΔL=50 μm=100λ₀');if(slide===20)note(d,'两路光程同时增加相同值，光程差保持不变');if(slide===23)lab(d,800,1002,'相同波列 → 光程差 → 相位差 → 明暗',P.white,42,'middle');}
  if([5,8].includes(slide)){const rows=[{label:'真空',color:P.cyan},{label:'介质n',color:P.gold,fn:t=>Math.cos(TAU*3*t)}];waveRows(d,rows,{top:410,gap:350,amp:80,cycles:2,xlabel:'路程'});dim(d,250,900,1460,900,'相同几何路程 r');lab(d,800,245,slide===5?'光程：真空 r；介质 nr':'介质波长 λ=λ₀/n',P.white,48,'middle');note(d,'频率不变；较短波长使同距离积累更多相位');}
  if(slide===6){const a=axes(d,180,645,1210,300,'传播方向','电场');for(let k=0;k<3;k++){const start=.04+k*.32;plot(d,a,t=>.5+.4*Math.sin(TAU*18*t+k*.8),{from:start,to:start+.25,color:k===1?P.gold:P.cyan,steps:150});}lab(d,800,900,'真实光波是有限波列；独立光源初相随机',P.white,42,'middle');dim(d,a.X(.36),800,a.X(.61),800,'相干长度');}
  if([10,18].includes(slide)){waveRows(d,[{label:'光束1',color:P.cyan},{label:slide===18?'ΔL=100λ₀':'ΔL=λ₀',color:P.gold},{label:slide===18?'相位相同':'ΔL=λ₀/2',color:P.red,phase:slide===18?0:Math.PI}],{amp:70,top:330,gap:245});note(d,slide===18?'相位增加200π，回到相同相对相位':'整数波长同相加强；半整数波长反相减弱');}
  if(slide===14){const f=fringes(d,{spacing:125,label:'光程变化一波长，条纹移动一个间距'});d.arrow(f.cx,890,f.cx+f.spacing,890,{color:P.gold,width:6});note(d,'移动条纹数 N=Δ(OPD)/λ₀，可反求微小位移或折射率变化');}
  return d;
}
function lesson7(slide){
  const d=new Diagram({3:'杨氏双缝：同源、两路、同屏',5:'远场路程差的几何',6:'条纹间距与光程差',8:'屏上位置对应干涉级次',10:'等间距的明暗条纹',12:'测量多间隔以反求波长',14:'跨越多个间隔做平均',15:'双缝数值例题的装置',18:'第三级明纹的对称位置',20:'液体中条纹间距缩小',21:'单光子累积成干涉分布',23:'缝距、屏距与波长'}[slide]);
  if([3,5,8,15,23].includes(slide)){doubleSlit(d,{geometry:[5,8].includes(slide),numeric:slide===15});if(slide===15)note(d,'λ=600 nm：条纹间距3.6 mm，第三级位置±10.8 mm');if(slide===23)note(d,'Δx=λD/d：增大λ或D使条纹变宽，增大d使条纹变密');}
  if([6,10,12,14,18,20].includes(slide)){const measured=[12,14,18].includes(slide);const f=fringes(d,{spacing:slide===20?80:120,highlight:slide===18?3:0,label:measured?'':slide===20?'n=1.50：Δx由3.6 mm变为2.4 mm':'相邻同类条纹间距 Δx=λD/d'});
    if([12,14].includes(slide)){lab(d,800,235,'从m=−2到m=+3，共5个间隔',P.white,44,'middle');dim(d,f.cx-2*f.spacing,930,f.cx+3*f.spacing,930,'5个间隔的总跨度');note(d,'平均间距 = 总跨度 / 间隔数，再代入 λ=dΔx/D');}
    if(slide===6)lab(d,800,230,'光程差随屏上位置x近似线性改变',P.white,42,'middle');if(slide===18){d.rect(f.cx-360-27,f.y+5,54,f.h-10,{fill:'none',stroke:P.gold,width:5});lab(d,f.cx-360,880,'−10.8 mm',P.gold,42,'middle');lab(d,f.cx+360,880,'+10.8 mm',P.gold,42,'middle');note(d,'第三级明纹在中心左右对称，m=−3与m=+3');}
  }
  if(slide===21){d.rect(160,230,1290,660,{fill:P.bg,stroke:P.muted,width:4});for(let i=0;i<320;i++){const t=(i*.61803398875)%1,x=200+t*1190,y=260+((i*97)%590);const probability=.12+.88*Math.pow(Math.cos((x-800)*Math.PI/125),2);if(((i*37)%100)/100<probability)d.circle(x,y,4.5,{fill:P.cyan,stroke:P.cyan,width:1});}lab(d,800,980,'每次是局域探测点；大量事件呈干涉概率分布',P.white,42,'middle');}
  return d;
}
function lesson8(slide){
  const d=new Diagram({3:'薄膜把入射光分成两束',5:'反射相变取决于折射率方向',6:'两束反射光分别判断相变',8:'劈尖厚度随位置线性增加',10:'劈尖条纹与牛顿环',12:'实际光路与附加相位',14:'条纹弯曲反映局部厚度变化',15:'空气劈尖的条纹间距',18:'相邻暗纹的膜厚差',20:'充入液体后条纹变密',21:'薄膜反射的相消与相长',23:'从光路到等厚条纹'}[slide]);
  if([3,5,6,12,21,23].includes(slide)){thinFilm(d);if(slide===5){lab(d,650,930,'n₁<n₂：反射束1相变π',P.red,42,'middle');note(d,'高折射率向低折射率反射无π突变');}
    if(slide===6){lab(d,780,945,'相对反射相变 = 两次反射相变之差',P.gold,42,'middle');note(d,'总光程差 = 2ne cos r + 相对反射附加光程');}
    if(slide===12)note(d,'先画真实路径，再判反射相变，最后使用明暗条件');if(slide===21)note(d,'两束反射光相消可用于增透；相长可用于增强反射');if(slide===23)note(d,'厚度改变几何光程，反射相变决定中央明暗');}
  if([8,15,18,20].includes(slide)){thinFilm(d,{wedge:true,numeric:slide!==8,filled:slide===20});if(slide===8)note(d,'相邻反射暗纹：膜厚差λ₀/(2n)，位置差λ₀/(2nθ)');if(slide===15)note(d,'空气n≈1：ℓ=λ₀/(2θ)=0.30 mm');if(slide===18){dim(d,700,960,1050,960,'Δx=0.30 mm');note(d,'厚度差300 nm；示意图角度经过放大');}if(slide===20)note(d,'n=1.50：条纹间距ℓ=0.20 mm，缩小为原来的1/n');}
  if(slide===10){for(let j=0;j<6;j++)d.rect(180+j*75,310,21,520,{fill:P.cyan,stroke:P.cyan,width:1});lab(d,410,920,'劈尖：等间距直条纹',P.cyan,40,'middle');newtonRings(d,{cx:1120,cy:560,max:240});}
  if(slide===14){d.rect(200,250,1200,640,{fill:P.panel,stroke:P.muted,width:4});for(let j=0;j<9;j++){const x=280+j*120;d.path(`M ${x} 265 C ${x} 420 ${x+65} 485 ${x+65} 575 C ${x+65} 690 ${x} 735 ${x} 875`,{stroke:P.cyan,width:9});}lab(d,800,970,'偏离直线的条纹揭示表面高度变化',P.gold,44,'middle');}
  return d;
}
function lesson9(slide){
  const d=new Diagram({3:'有限缝宽使光向侧向扩散',5:'单缝与远场衍射装置',6:'缝内各点作为相干次波源',8:'成对半波带两两抵消',10:'中央明纹宽度是两倍半宽',12:'暗纹位置与屏上几何',14:'孔径决定两点分辨能力',15:'中央明纹宽度例题',18:'第一级暗纹限定中央明纹',20:'红光中央明纹比蓝光宽',21:'小孔与衍射成像',23:'孔径、波长与衍射角'}[slide]);
  if([3,5,12,15,23].includes(slide)){aperture(d,{numeric:slide===15});if(slide===3)note(d,'缝宽有限，各方向次波叠加不再只保留直行方向');if(slide===12)note(d,'暗纹：a sinθ=mλ；小角度时xm≈mλD/a');if(slide===15)note(d,'a=0.20 mm，D=2.0 m，λ=500 nm：w₀=10.0 mm');if(slide===23)note(d,'a减小或λ增大，衍射角与中央明纹宽度增大');}
  if([6,8].includes(slide)){const sx=350,top=315,bottom=815;d.line(sx,200,sx,top,{width:10});d.line(sx,bottom,sx,940,{width:10});for(let i=0;i<8;i++){const y=top+(bottom-top)*(i+.5)/8;d.circle(sx,y,10,{fill:i<4?P.cyan:P.gold,stroke:i<4?P.cyan:P.gold});d.arrow(sx,y,1390,y-180,{color:i<4?P.cyan:P.gold,width:3});}dim(d,220,top,220,bottom,'a',P.gold,-20);if(slide===8){d.line(sx,565,sx+70,565,{color:P.red,width:4});lab(d,850,925,'上下对应点相差λ/2：成对抵消',P.gold,44,'middle');note(d,'第一暗纹：缝两端光程差a sinθ=λ');}else note(d,'同方向次波的相位差随方向变化，形成衍射强弱');}
  if([10,18,20].includes(slide)){intensity(d,{compare:slide===20,shade:slide===18});if(slide===18)note(d,'x±1=±λD/a；中央宽度w₀=2λD/a');if(slide===20){lab(d,400,210,'蓝：450 nm',P.cyan,44,'middle');lab(d,1050,210,'红：650 nm',P.red,44,'middle');note(d,'同一缝宽与屏距：红/蓝中央明纹宽度 = 650/450 ≈ 1.44');}}
  if(slide===14){const a=axes(d,190,820,1180,530,'角位置','I');const ff=(t,c)=>{const z=(t-c)*3.831705970/.2;return Math.abs(z)<1e-8?1:Math.pow(2*besselJ1(z)/z,2);};plot(d,a,t=>.72*ff(t,.40),{color:P.cyan});plot(d,a,t=>.72*ff(t,.60),{color:P.gold});plot(d,a,t=>.72*(ff(t,.40)+ff(t,.60)),{color:P.white});lab(d,800,265,'点像也有有限衍射宽度',P.white,44,'middle');note(d,'圆孔瑞利判据：一点的主峰落在另一点的第一暗环');}
  if(slide===21){d.rect(560,270,28,245,{fill:P.muted,stroke:P.muted});d.rect(560,580,28,330,{fill:P.muted,stroke:P.muted});d.circle(205,550,14,{fill:P.gold,stroke:P.gold});d.line(200,550,1430,550,{color:P.muted,dash:'9 8'});for(let i=-3;i<=3;i++)d.arrow(588,550,1360,550+i*90,{color:P.cyan,width:4});d.line(1430,245,1430,925,{width:8});lab(d,800,215,'孔径减小时衍射扩散增大',P.gold,46,'middle');note(d,'小孔成像在几何模糊和衍射模糊之间存在折中');}
  return d;
}
function lesson10(slide){
  const d=new Diagram({3:'光栅把波长分到不同方向',5:'同一级长波长角度更大',6:'多缝干涉使主极大变窄',8:'相邻缝路程差',10:'可见级次与分辨能力',12:'刻线密度换算为光栅常量',14:'相近波长对应不同角度',15:'500条/mm的光栅',18:'第二级角度与最高级次（光线方向示意）',20:'分辨600.00 nm与600.30 nm',21:'光谱仪的入射、色散与探测',23:'光栅的几何与光谱'}[slide]);
  if([3,8,12,15,18,23].includes(slide)){aperture(d,{grating:true,lens:false});if(slide===8)note(d,'δ=d sinθ=mλ：所有相邻缝同相，因此所有缝同相');if(slide===12)note(d,'每毫米Nɡ条：d=1/Nɡ，注意毫米与米的换算');if(slide===15)note(d,'500条/mm → d=2.0 μm；λ=600 nm');if(slide===18){lab(d,1120,905,'θ₂=36.9°；mmax=3',P.gold,46,'middle');note(d,'第三级sinθ=0.9可见；第四级sinθ=1.2不可见');}if(slide===23)note(d,'主极大方向由d与λ决定；峰宽和分辨能力还取决于有效缝数N');}
  if(slide===5){const cx=430,cy=585,length=1030;for(let i=0;i<10;i++)d.line(cx,245+i*65,cx,275+i*65,{color:P.white,width:9});d.arrow(150,cy,cx,cy,{color:P.gold,width:6});d.arrow(cx,cy,1470,cy,{color:P.muted,width:3});lab(d,1370,655,'零级 θ=0',P.muted,42,'middle');for(const [lambda,color] of [[450,P.cyan],[650,P.red]]){const theta=Math.asin(lambda/2000);for(const sign of [-1,1])d.arrow(cx,cy,cx+length*Math.cos(theta),cy-sign*length*Math.sin(theta),{color,width:6});}lab(d,1130,250,'红：650 nm，m=+1',P.red,42,'middle');lab(d,1120,530,'蓝：450 nm，m=+1',P.cyan,42,'middle');lab(d,780,965,'蓝：450 nm，m=−1',P.cyan,42,'middle');lab(d,1210,965,'红：650 nm，m=−1',P.red,42,'middle');note(d,'同一级比较：红光角度更大；正负级次关于零级对称');}
  if(slide===6){const a=axes(d,180,830,1210,560,'相位偏离','归一化 I');const sinc=z=>Math.abs(z)<1e-9?1:Math.sin(z)/z;plot(d,a,t=>Math.pow(sinc((t-.5)*13),2),{color:P.gold});plot(d,a,t=>Math.pow(sinc((t-.5)*45),2),{color:P.cyan});lab(d,470,440,'较少缝：较宽',P.gold,42,'middle');lab(d,1040,330,'更多缝：较窄',P.cyan,42,'middle');note(d,'此处按峰值归一化比较峰宽；未归一化峰值约正比于N²');}
  if(slide===10){const a=axes(d,190,825,1190,535,'级次 m','sinθ');plot(d,a,t=>1.35*t,{from:0,to:.74,color:P.cyan});d.line(a.x,a.Y(1),a.x+a.w,a.Y(1),{color:P.red,dash:'9 8'});lab(d,1060,245,'|sinθ|≤1',P.red,44,'middle');lab(d,910,715,'允许级次在几何范围内',P.gold,42,'middle');note(d,'高阶色散通常更大；光栅分辨本领R=mN');}
  if(slide===14){const cx=360,cy=815;d.arrow(cx,cy,1390,cy,{color:P.muted,width:3});d.arrow(cx,cy,1250,365,{color:P.cyan,width:6});d.arrow(cx,cy,1250,265,{color:P.red,width:6});lab(d,1160,350,'λ₁',P.cyan,44);lab(d,1160,245,'λ₂>λ₁',P.red,44);lab(d,850,950,'同一级：λ₂>λ₁ ⇒ θ₂>θ₁',P.white,46,'middle');}
  if(slide===20){const a=axes(d,180,850,1230,575,'波长 / nm','I');const ga=(t,c)=>Math.exp(-Math.pow((t-c)/.048,2));plot(d,a,t=>.82*ga(t,.45),{color:P.cyan});plot(d,a,t=>.82*ga(t,.55),{color:P.gold});plot(d,a,t=>.82*(ga(t,.45)+ga(t,.55)),{color:P.white});lab(d,540,330,'600.00',P.cyan,42,'middle');lab(d,1020,330,'600.30',P.gold,42,'middle');note(d,'m=1，N=2000：R=2000，最小波长差Δλ≈0.30 nm（示意峰形）');}
  if(slide===21){d.rect(170,420,100,280,{fill:P.panel,stroke:P.muted,width:4});lab(d,220,820,'狭缝',P.white,44,'middle');d.ellipse(600,550,38,270,{stroke:P.cyan,width:5});lab(d,600,925,'准直透镜',P.cyan,42,'middle');d.line(910,305,830,800,{color:P.white,width:9});lab(d,870,925,'光栅',P.white,44,'middle');d.rect(1300,250,60,580,{fill:P.panel,stroke:P.muted,width:4});lab(d,1310,925,'探测器',P.white,42,'middle');d.arrow(275,550,850,550,{color:P.gold,width:6});d.arrow(860,550,1300,370,{color:P.cyan,width:6});d.arrow(860,550,1300,650,{color:P.red,width:6});note(d,'探测不同方向的谱线以辨识元素和精细波长差');}
  return d;
}
function lesson11(slide){
  const d=new Diagram({3:'偏振显示光是横波',5:'起偏与检偏',6:'自然光先减半，再做轴投影',8:'电场向检偏轴投影',10:'布儒斯特角的几何',12:'多片偏振片逐级投影',14:'偏振片抑制水面眩光',15:'两片透光轴相差60°',18:'两片偏振片的透光强度',20:'加入30°中间偏振片',21:'液晶显示通过偏振控制明暗',23:'透光轴、投影和反射偏振'}[slide]);
  if([5,6,12,15,18,20].includes(slide)){const triple=[12,20].includes(slide);polarizer(d,{angles:triple?[0,30,60]:[0,60],labels:triple?['I₀/2','3I₀/8','9I₀/32']:['I₀/2','I₀/8']});note(d,triple?'相邻两次各乘cos²30°：最终强度9I₀/32':'首次自然光起偏乘1/2；检偏再乘cos²60°=1/4');}
  if(slide===3){d.arrow(200,560,1410,560,{color:P.gold,width:6});lab(d,1300,495,'传播 z',P.gold,44,'middle');d.polyline(points(t=>[240+1050*t,560-140*Math.sin(TAU*3*t)]),{stroke:P.cyan,width:6});for(let i=0;i<13;i++){const x=240+i*87.5,y=560-140*Math.sin(TAU*3*i/12);d.arrow(x,560,x,y,{color:P.cyan,width:3});}lab(d,800,300,'电场E垂直于传播方向',P.cyan,48,'middle');lab(d,800,860,'线偏振：电场保持同一振动方向',P.white,44,'middle');}
  if(slide===8){const cx=650,cy=720,r=430,t=Math.PI/3;d.arrow(cx,cy,cx,cy-r,{color:P.cyan,width:8});d.arrow(cx-180*Math.sin(t),cy+180*Math.cos(t),cx+540*Math.sin(t),cy-540*Math.cos(t),{color:P.muted,width:4});const q=r*Math.cos(t),px=cx+q*Math.sin(t),py=cy-q*Math.cos(t);d.arrow(cx,cy,px,py,{color:P.gold,width:8});d.line(cx,cy-r,px,py,{color:P.red,dash:'9 8',width:4});lab(d,cx-60,cy-r-30,'E',P.cyan,48);lab(d,1040,460,'检偏轴',P.muted,44);lab(d,1060,735,'E∥ = E cosα',P.gold,44,'middle');lab(d,800,950,'光强正比于振幅平方：I=Ip cos²α',P.white,44,'middle');}
  if([10,14,23].includes(slide)){brewster(d,{n1:slide===14?'空气':'n₁',n2:slide===14?'水面 / 路面':'n₂',glare:slide===14});}
  if(slide===21){polarizer(d,{angles:[0,90],labels:['起偏片','检偏片']});d.rect(695,360,210,340,{fill:P.panel,stroke:P.gold,width:5,rx:10});lab(d,800,330,'液晶层',P.gold,44,'middle');d.path('M 725 620 C 780 620 760 425 870 425',{stroke:P.gold,width:8});note(d,'液晶改变偏振状态，使后面的检偏器输出明暗变化');}
  return d;
}
function lesson12(slide){
  const d=new Diagram({3:'微观无规则运动形成宏观状态',5:'器壁压强来自动量传递',6:'碰撞前后法向动量改变',8:'碰撞往返时间与冲量',10:'相同温度具有相同平均平动动能',12:'温度与质量共同决定速率',14:'宏观与微观状态方程',15:'300 K氮气的分子运动',18:'方均根速率不是单一分子速率',20:'600 K氧气与300 K氮气',21:'轮胎升温使压强增加',23:'从分子碰撞到状态方程'}[slide]);
  if([3,14,15,18,23].includes(slide)){molecules(d,{temperature:slide===15?'N₂：T=300 K，M=0.028 kg/mol':slide===18?'N₂：统计速率 vrms=517 m/s':'N个分子，体积V，温度T'});if(slide===14)note(d,'宏观pV=νRT；微观pV=NkT；R=Nₐk');if(slide===15)note(d,'vrms=√(3RT/M)=517 m/s，M须用kg/mol');if(slide===18)note(d,'箭头表示各分子不同速度；517 m/s是统计平方平均后的平方根');if(slide===23)note(d,'碰撞形成p，平均平动动能决定T，状态关系连接p、V、T');}
  if([5,6,8].includes(slide))collision(d,{derivation:slide===8});
  if([10,12,20].includes(slide)){const comparison=slide===20;const same=slide===10;molecules(d,{x:160,y:330,w:560,h:480,n:12,temperature:comparison?'N₂：300 K':same?'较重分子，同T':'T₁，M₁',fast:false});molecules(d,{x:860,y:330,w:560,h:480,n:12,temperature:comparison?'O₂：600 K':same?'较轻分子，同T':'T₂，M₂',fast:true,speedScale:comparison?Math.sqrt(1.75):70/43,color:P.gold});note(d,comparison?'速率比 = √[(600/32)/(300/28)] = √1.75 ≈ 1.32':same?'平均平动动能均为3kT/2；质量小的分子平均速率较大':'vrms ∝ √(T/M)：温度用K，摩尔质量用kg/mol');}
  if(slide===21){d.circle(650,550,290,{fill:P.panel,stroke:P.muted,width:45});d.circle(650,550,165,{fill:P.bg,stroke:P.muted,width:15});for(let i=0;i<20;i++){const t=i*2.4,r=200+30*Math.sin(i);d.circle(650+r*Math.cos(t),550+r*Math.sin(t),8,{fill:P.cyan,stroke:P.cyan});}d.arrow(1060,385,1390,385,{color:P.red,width:7});lab(d,1220,310,'T升高',P.red,46,'middle');d.arrow(1060,660,1390,660,{color:P.gold,width:7});lab(d,1220,800,'近似定容：p升高',P.gold,42,'middle');note(d,'忽略漏气和体积变化时，p/T保持不变');}
  return d;
}
function lesson13(slide){
  const d=new Diagram({3:'自由度、内能与速率分布',5:'相同升温的内能需求',6:'平动与转动自由度',8:'把各分子的平均能量相加',10:'温度升高使分布变宽',12:'三种特征速率',14:'速率区间的面积是概率',15:'双原子气体升温例题',18:'相同初末温度决定相同内能变化',20:'同温度氦气比氮气更快',21:'高速尾部分子从液面逸出',23:'分子运动与统计能量'}[slide]);
  if([3,10,12,14,20,23].includes(slide)){maxwell(d,{compare:[10,20].includes(slide),ratio:slide===20?2.65:Math.sqrt(1.8),mass:slide===20,marks:slide===12,interval:slide===14,label:slide===3?'曲线面积代表分子比例；有效自由度决定平均能量':slide===10?'同一气体升温：峰右移、降低、展宽，总面积仍为1':slide===12?'最概然速率 < 平均速率 < 方均根速率':slide===14?'连续分布中单个精确速率点的概率为0':slide===20?'MHe=4 g/mol，MN₂=28 g/mol：vrms,He/vrms,N₂=√7≈2.65':'统计曲线把大量分子的速率差异组织为可计算的概率'});}
  if(slide===6){const centers=[[430,550],[1110,550]];d.circle(...centers[0],45,{fill:P.cyan,stroke:P.cyan});d.arrow(300,550,560,550,{color:P.gold,width:5});d.arrow(430,690,430,400,{color:P.gold,width:5});lab(d,430,850,'单原子：3个平动自由度',P.cyan,42,'middle');d.line(1000,550,1220,550,{color:P.white,width:12});d.circle(1000,550,44,{fill:P.cyan,stroke:P.cyan});d.circle(1220,550,44,{fill:P.cyan,stroke:P.cyan});d.ellipse(1110,550,230,135,{fill:'none',stroke:P.gold,width:4,dash:'8 8'});lab(d,1110,850,'刚性双原子：3平动+2转动',P.gold,40,'middle');note(d,'常温下忽略振动自由度，每个独立二次型自由度平均能量kT/2');}
  if([5,8,15,18].includes(slide)){molecules(d,{x:230,y:335,w:1080,h:435,n:20,temperature:slide===15?'2.0 mol双原子气体：300 K → 450 K':slide===18?'同一气体，初末温度固定':'有效自由度 i'});if(slide===5){d.arrow(330,875,1130,875,{color:P.red,width:7});lab(d,800,965,'U=(i/2)νRT；CV,m=(i/2)R',P.white,46,'middle');}if(slide===8)note(d,'单分子ikT/2 × 分子数N = 总内能(i/2)νRT');if(slide===15)note(d,'忽略振动：i=5；ΔT=150 K；ΔU=6.24 kJ');if(slide===18){d.arrow(390,900,1220,900,{color:P.gold,width:6});note(d,'无论加热路径怎样，ΔU=νCV,mΔT=6.24 kJ');}}
  if(slide===21){d.rect(170,620,1250,255,{fill:P.panel,stroke:P.cyan,width:4});for(let i=0;i<30;i++){const xx=220+(i*157)%1120,yy=655+(i*79)%175;d.circle(xx,yy,8,{fill:P.cyan,stroke:P.cyan});}for(let i=0;i<5;i++){const xx=430+i*190;d.circle(xx,560,10,{fill:P.gold,stroke:P.gold});d.arrow(xx,570,xx+(i-2)*25,330-i*20,{color:P.gold,width:6});}lab(d,800,250,'高速分子更容易克服吸引而逸出',P.gold,44,'middle');note(d,'剩余液体的平均能量降低，发生蒸发冷却');}
  return d;
}
function lesson14(slide){
  const d=new Diagram({3:'活塞系统的热量、内能与功',5:'吸热与对外做功',6:'第一定律的符号方向',8:'活塞微小移动产生体积功',10:'膨胀功是p—V面积',12:'等体和等压的区别',14:'等压吸热分给内能和功',15:'单原子气体等压加热',18:'3.12 kJ的能量账本',20:'等压降温与压缩',21:'膨胀和压缩的功方向',23:'从活塞约束判断过程'}[slide]);
  if([3,5,6,8,14,15,18,20].includes(slide)){const p=piston(d,{y:slide===18?450:360,h:slide===18?320:420,heat:slide===20?-1:1,work:slide===20?-1:1,temperature:slide===15?'300 K → 450 K':slide===20?'ΔT=−100 K':'理想气体'});if(slide===3)note(d,'系统吸收热量，用于增加内能或推动活塞做功');if(slide===5)note(d,'Q=ΔU+A：吸热Q为正，系统对外做功A为正');if(slide===6)note(d,'箭头进入系统：Q>0；功箭头向外：A>0');if(slide===8){dim(d,p.px,245,p.px+120,245,'dx');lab(d,800,1035,'dV=Sdx；dA=pSdx=p dV',P.white,44,'middle');}
    if(slide===14)note(d,'Qp=νCV,mΔT + νRΔT：内能增加 + 膨胀功');if(slide===15)note(d,'1.0 mol单原子，恒压：ΔU=1.87 kJ，A=1.25 kJ，Q=3.12 kJ');if(slide===18){lab(d,800,235,'3.12 kJ = 1.87 kJ + 1.25 kJ',P.white,48,'middle');note(d,'同一份吸热在增加内能和对外做功之间分配');}if(slide===20)note(d,'ΔU=−1.25 kJ；A=−0.831 kJ；Q=−2.08 kJ');}
  if(slide===10){pv(d,{mode:'isobaric'});note(d,'沿膨胀方向V₂>V₁：曲线下面积为正功');}
  if(slide===12){piston(d,{x:150,y:415,w:510,h:290,piston:.65,locked:true,temperature:'等体',heat:0});piston(d,{x:900,y:415,w:450,h:290,piston:.72,temperature:'等压',heat:0,work:0});lab(d,460,855,'V不变：A=0',P.cyan,44,'middle');lab(d,1180,855,'p不变：A=pΔV',P.gold,42,'middle');note(d,'相同ΔT下，等压吸热多出膨胀做功部分');}
  if(slide===21){const a=pv(d,{mode:'isobaric',area:false});d.arrow(a.X(.22),a.Y(.72),a.X(.74),a.Y(.72),{color:P.gold,width:7});lab(d,950,350,'膨胀 A>0',P.gold,44,'middle');d.arrow(a.X(.74),a.Y(.36),a.X(.22),a.Y(.36),{color:P.red,width:7});lab(d,950,745,'压缩 A<0',P.red,44,'middle');note(d,'只有准静态过程才能直接沿内部状态压强p积分');}
  if(slide===23){pv(d,{mode:'isochoric',area:false});d.arrow(690,480,1230,480,{color:P.gold,width:7});lab(d,1060,415,'等压路径',P.gold,42,'middle');note(d,'竖直：等体无体积功；水平：等压功=pΔV');}
  return d;
}
function lesson15(slide){
  const d=new Diagram({3:'等温与绝热膨胀的能量来源',5:'绝热膨胀使温度降低',6:'同起点等温线与绝热线',8:'绝热条件导出过程方程',10:'绝热做功消耗内能',12:'等温膨胀做功较多',14:'快速压缩：温度升高',15:'等温膨胀到双倍体积',18:'曲线面积给出1.73 kJ',20:'绝热容器向真空自由膨胀',21:'上升气团绝热膨胀降温',23:'热传递约束决定过程'}[slide]);
  if([3,6,12,23].includes(slide)){pv(d,{compare:true});note(d,slide===23?'等温：Q=A、ΔU=0；绝热：Q=0、A=−ΔU':'同一初态膨胀到同一体积：等温曲线更高，曲线下面积更大');}
  if([5,8,10,14].includes(slide)){piston(d,{insulated:true,work:slide===14?-1:1,temperature:slide===14?'压缩：T升高':'膨胀：T降低',piston:slide===14?.5:.78});if(slide===5)note(d,'无热量补充：对外做功导致内能减少');if(slide===8)note(d,'νCV,m dT + p dV=0 → pVᵞ=常量（可逆绝热）');if(slide===10)note(d,'Q=0：A=−ΔU=νCV,m(T₁−T₂)>0');if(slide===14)note(d,'外界输入功，过程短来不及充分传热，气体内能增加');}
  if([15,18].includes(slide)){pv(d,{numeric:true});lab(d,830,270,'1.0 mol；T=300 K',P.white,46,'middle');note(d,slide===15?'可逆等温：V₂=2V₁，ΔU=0，A=Q=RT ln2':'曲线下方面积A=1.73 kJ；吸热Q=1.73 kJ补偿对外做功');}
  if(slide===20){d.rect(150,320,560,440,{fill:P.panel,stroke:P.gold,width:5});d.rect(890,320,560,440,{fill:P.panel,stroke:P.gold,width:5});d.line(430,320,430,760,{color:P.white,width:7});for(let i=0;i<18;i++){d.circle(190+(i*79)%190,370+(i*91)%340,8,{fill:P.cyan,stroke:P.cyan});d.circle(930+(i*79)%470,370+(i*91)%340,8,{fill:P.cyan,stroke:P.cyan});}lab(d,580,550,'真空',P.muted,48,'middle');d.arrow(730,540,870,540,{color:P.white,width:6});lab(d,430,890,'隔板移去前',P.white,44,'middle');lab(d,1170,890,'自由膨胀后',P.white,44,'middle');note(d,'刚性、绝热、向真空：Q=0，A=0，ΔU=0；不可逆，不用泊松方程');}
  if(slide===21){d.path('M 160 895 L 470 530 L 760 895 Z',{fill:P.panel,stroke:P.muted,width:4});d.ellipse(820,765,155,70,{fill:P.panel,stroke:P.gold,width:5});d.ellipse(820,350,260,120,{fill:P.panel,stroke:P.cyan,width:5});d.arrow(820,660,820,475,{color:P.white,width:7});lab(d,1190,775,'低处：p大，V小',P.gold,42,'middle');lab(d,1190,210,'高处：p小，V大',P.cyan,42,'middle');lab(d,1190,510,'膨胀做功，T下降',P.white,42,'middle');note(d,'图示气团随高度上升膨胀，传热较慢时近似绝热');}
  return d;
}
function lesson16(slide){
  const d=new Diagram({3:'热机循环把部分吸热变成功',5:'热机吸热、做功与放热',6:'顺时针与逆时针循环',8:'两条等温线和两条绝热线',10:'卡诺循环给出效率上限',12:'循环内能变化为0',14:'制冷机消耗功搬运热量',15:'600 K与360 K之间的热机',18:'达到40%卡诺效率的可逆极限',20:'500 K与300 K之间的最大功',21:'实际热机受不可逆损耗限制',23:'热机与制冷机的能流方向'}[slide]);
  if([3,5,12,14,15,18,20,21,23].includes(slide)){const num=[15,18].includes(slide),v=slide===20;heatEngine(d,{reverse:[14,23].includes(slide),hot:num?'热源 600 K':v?'热源 500 K':'高温热源 T₁',cold:num?'冷源 360 K':v?'冷源 300 K':'低温热源 T₂',qin:num?'1200 J':v?'2.0 kJ':'Q₁',qout:num?'720 J':v?'至少1.20 kJ':'Q₂',work:num?'480 J':v?'最多0.80 kJ':slide===14?'输入功 A':'A',caption:![12,14,18,20,21,23].includes(slide)});
    if(slide===12)note(d,'循环一周ΔU=0 → A=Q₁−Q₂ → η=A/Q₁');if(slide===18)note(d,'η=480/1200=40%=1−360/600：仅理想可逆极限可达到');if(slide===20)note(d,'ηC=1−300/500=40%；最大做功0.40×2.0=0.80 kJ');if(slide===21)note(d,'摩擦和有限温差传热等不可逆性使实际效率低于卡诺上限');if(slide===14)note(d,'制冷系数Q₂/A可以大于1，表示搬运的热量与付出功之比');if(slide===23)note(d,'反向运行需输入功；热量从低温端传向高温端');}
  if([6,8,10].includes(slide)){carnot(d,{reverse:false});if(slide===6)note(d,'顺时针围成有向面积为正；沿相反方向走完同一路径，净功为负');if(slide===8)note(d,'可逆等温吸热与放热；可逆绝热连接两个热源温度');if(slide===10)note(d,'ηC=1−T₂/T₁，温度使用K，有限非零冷源温度使ηC<1');}
  return d;
}

const makers=[lesson1,lesson2,lesson3,lesson4,lesson5,lesson6,lesson7,lesson8,lesson9,lesson10,lesson11,lesson12,lesson13,lesson14,lesson15,lesson16];
const captions=[
  ['弹簧振子在稳定平衡位置附近往返运动。','周期给出快慢，振幅给出最大位移。','相位圆的水平投影对应振子位移。','正位移处回复力向左，指向平衡位置。','速度与位移相差四分之一周期，加速度与位移反相。','位移和初速度共同确定初相位的象限。','弹簧振子与小角度单摆的频率由系统性质决定。','初态位于正向端点，位移3.0厘米而速度为零。','总能量不变，动能与弹性势能相互转化。','平衡位置回复力为零，振子向右具有最大速率。','阻尼使振幅包络逐渐缩小。','端点势能最大，平衡位置动能最大。'],
  ['分振动的位移逐点相加，形成合振动。','同相时振幅相加，等幅反相时完全抵消。','两个相量首尾相接得到合相量。','合相量横、纵分量决定其长度和象限。','同频垂直振动随相位差形成直线、椭圆或圆。','分别相加分量，再判断合初相位。','接近频率叠加产生周期变化的振幅包络。','3厘米和4厘米的正交相量合成为5厘米。','合相量的长度为5厘米，初相位为53.1度。','反向4厘米相量减去3厘米，剩余1厘米。','频率比1比2形成稳定的双瓣李萨如轨迹。','同方向用相量相加，垂直方向观察二维轨迹。'],
  ['波形向右传播，质点只在平衡位置附近振动。','空间项符号决定波函数描述的传播方向。','固定位置观察时间曲线，固定时刻观察空间波形。','远处质点的当前状态对应波源的较早状态。','两点相位差由间距决定，传播需要有限时间。','周期和波速决定波长，进而得到空间相位。','相位测距需要消除整波长引起的多值性。','例题波长为2.0米，波源初态位于正向端点。','相隔一段时间，波形向右平移而质点不迁移。','负向传播采用正的空间相位项。','纵波振动平行传播方向，横波振动垂直传播方向。','波速连接一个周期内的传播距离与波长。'],
  ['弦上行波传输能量，介质质点并不随波前进。','强度是平均功率除以波穿过的截面积。','体介质使用强度，弦使用传输功率。','局部张力沿弦切线，通过振动传递能量。','时间导数给质点速度，空间导数给局部斜率。','弦的线密度、振幅和角频率决定平均功率。','同一总功率穿过更大的球面，强度随距离降低。','例题使用5毫米振幅与10赫兹频率。','弦以9.87毫瓦平均功率持续传输能量。','振幅加倍、频率减半后，平均功率保持不变。','超声探头接收比发射波更弱的回波。','波函数给出运动参数，再据此计算传输能流。'],
  ['两个相干波源通过不同路径到达观察点。','到达相位差由路程差和波源初相差共同决定。','固定相位差使空间强弱分布保持稳定。','选定同相时刻，两列相向行波相加形成驻波。','驻波有固定波节和振幅最大的波腹。','两端固定弦的长度容纳整数个半波长。','固定端是波节，自由端是位移波腹。','第三谐波含三个半波段和四个波节。','第三谐波的相邻节点间距等于弦长的三分之一。','一端固定一端自由的最低振型只有四分之一波长。','弦和空气柱的边界条件筛选允许的振型。','反向相干行波形成不整体传播的驻波图形。'],
  ['同一光束分成两路，再重新会合形成相干叠加。','相同路程在较高折射率介质中积累更多相位。','真实光束包含有限波列，而非无限连续的单频波。','介质中频率不变，波长缩短为真空波长除以折射率。','整数波长差同相，半整数波长差反相。','玻璃片替换空气段增加光程，但几何路程不变。','每移动一个条纹间距，光程差改变一个波长。','例题玻璃片增加50微米光程，相当于100个周期。','增加100个周期后，两光束仍保持原相位关系。','两路加入相同玻璃片，光程差保持不变。','两路光在分光元件处重新会合并投向观察屏。','同源分束的光程差最终转化为屏上的明暗。'],
  ['一个光源照亮双缝，两束光在同一屏上叠加。','远场条件下双缝路程差近似为缝距乘观察角。','路程差随屏上位置变化，形成近似等间距条纹。','条纹级次对应屏上不同位置的明暗条件。','等间距明纹与暗纹交替排列。','跨越五个间隔测量总长度，再求平均条纹间距。','多间隔平均减少单次读数误差。','例题装置缝距0.25毫米，屏距1.5米。','第三级明纹在中心左右10.8毫米处对称出现。','折射率1.50的液体使条纹间距缩为2.4毫米。','单光子离散探测事件累积呈现干涉分布。','条纹间距随屏距和波长增大，随缝距增大而缩小。'],
  ['薄膜上下表面反射的两束光重新叠加。','低折射率向高折射率界面反射引入相变π。','分别判断两次反射，比较相对附加相位。','劈尖厚度线性增长，因此同类条纹近似等间距。','劈尖是直条纹，牛顿环的暗环半径平方正比于级次。','真实光路给出几何光程，界面反射另加相位。','条纹弯曲显示空气膜厚度的局部变化。','空气劈尖角为千分之一弧度，条纹间距0.30毫米。','相邻暗纹的厚度差等于半个真空波长。','充入折射率1.50的液体后，间距变为0.20毫米。','反射光相消用于增透，相长用于增强反射。','膜厚和相对反射相变共同决定干涉明暗。'],
  ['有限缝宽让光向侧向扩散，形成远场衍射图样。','透镜将同一方向的衍射光会聚到焦平面上一点。','狭缝内不同位置的相干次波在各方向叠加。','第一暗纹处上下成对的半波带次波相互抵消。','中央明纹位于两侧第一级暗纹之间。','先求暗纹方向，再用屏距换算屏上位置。','两点的有限衍射斑重叠，限制光学分辨能力。','例题0.20毫米单缝的中央明纹宽度为10毫米。','第一暗纹的左右间距就是中央明纹宽度。','同一单缝中红光的中央明纹比蓝光宽。','小孔太小时，衍射扩散使像重新变模糊。','孔径减小或波长增大时，衍射扩散更明显。'],
  ['光栅的不同级次沿不同方向传播。','同一级中，长波长光具有更大的衍射角。','按峰值归一化比较，缝数越多主峰越窄。','相邻缝路程差为整数波长时，各缝同相叠加。','可见级次必须满足正弦值不超过一。','刻线密度的倒数是相邻缝间距。','相近波长在同一级光谱中产生小角度差。','500条每毫米对应2.0微米光栅常量。','第二级角为36.9度，第三级可见而第四级不可见。','一级有效缝数2000时，最小波长差约0.30纳米。','光谱仪把波长差转换成探测器上的方向差。','光栅几何决定方向，有效缝数决定分辨能力。'],
  ['线偏振光的电场沿固定方向振动并垂直传播方向。','自然光先被起偏，再由检偏轴选择电场分量。','首片输出一半强度，第二片再按夹角投影。','电场投影乘余弦，光强变化乘余弦平方。','布儒斯特角处，反射光与折射光互相垂直。','相邻偏振轴逐级投影，每次乘相应余弦平方。','水平界面反射光常含较强的水平偏振分量。','两片透光轴相差60度，最终透过自然光的八分之一。','首片输出一半，再乘60度余弦平方得八分之一。','加入中间30度偏振片后，透光强度变为9/32。','液晶改变光的偏振状态，从而控制检偏后的亮暗。','反射的偏振方向显示光作为横波的方向性。'],
  ['宏观温度和压强来自大量分子的无规则运动。','分子碰撞把法向动量传给器壁，形成压强。','弹性反射使分子法向速度反向，器壁获得冲量。','碰撞冲量与往返时间共同确定平均作用力。','同温度平均平动动能相同，轻分子运动更快。','方均根速率同时取决于绝对温度和摩尔质量。','物质的量与分子数两种表达给出同一状态方程。','300开尔文氮气分子的方均根速率为517米每秒。','分子各有不同速率，517米每秒是统计特征值。','600开尔文氧气与300开尔文氮气的速率比约1.32。','近似定容时轮胎升温，器壁受到的压强升高。','碰撞形成压强，平均平动动能决定温度。'],
  ['速率分布组织随机运动，自由度决定平均能量。','内能由温度、物质的量和有效自由度共同决定。','单原子只有平动；常温刚性双原子再有两个转动自由度。','单分子平均能量乘分子数就是总内能。','升温后的曲线峰右移、降低并展宽，总面积不变。','最概然、平均、方均根三种速率依次增大。','一个速率区间的概率等于曲线下对应面积。','双原子气体升温150开尔文，内能增加6.24千焦。','理想气体内能变化只由初末温度决定。','同温度下氦气的方均根速率约为氮气的2.65倍。','高速尾部分子更易逸出，剩余液体平均能量降低。','分布曲线把大量不同分子的速率转化为概率。'],
  ['活塞系统吸热后可增加内能并向外界做功。','热量进入系统为正，功传向外界为正。','第一定律的正负号来自穿过系统边界的能量方向。','活塞面积乘移动距离给体积变化，体积功为p乘dV。','膨胀路径下的面积对应正的系统对外做功。','锁定活塞等体无功，自由移动活塞可等压膨胀。','等压吸热分配给内能增加与膨胀功两部分。','单原子气体等压升温，吸热3.12千焦。','3.12千焦吸热分成1.87千焦内能与1.25千焦功。','等压降温时放热，外界压缩气体使系统功为负。','膨胀时系统功为正，压缩时系统功为负。','等体路径竖直，等压路径水平，体积变化决定功。'],
  ['同一起点等温膨胀路径高于绝热膨胀路径。','绝热膨胀无热补充，对外做功使温度降低。','可逆绝热线比经过同一点的等温线更陡。','无热交换条件连接温度变化和体积功。','绝热膨胀所做的正功来自内能减少。','同体积变化下，等温膨胀曲线面积和功较大。','快速压缩输入功，近似绝热地提高气体温度。','300开尔文气体可逆等温膨胀到原体积的两倍。','等温曲线下的面积给1.73千焦功，并需等量吸热。','向真空自由膨胀无外压，绝热刚性容器中内能不变。','上升气团在更低外压下膨胀，近似绝热地降温。','等温吸热补偿做功，绝热做功消耗内能。'],
  ['循环热机把吸热分成对外功和向冷源放热。','热机效率是对外净功除以从热源吸取的热量。','顺时针路径给正净功，反向路径需要输入功。','卡诺循环用两条等温线和两条绝热线连接初末态。','卡诺上限由两个热源的绝对温度决定。','循环回到初态，净功等于吸热与放热之差。','制冷机输入功，把热量从低温端搬到高温端。','例题吸热1200焦耳、放热720焦耳，净功480焦耳。','40%的效率达到600与360开尔文之间的可逆上限。','吸热2千焦时最大做功0.80千焦，至少放热1.20千焦。','实际摩擦与有限温差传热降低对外净功和效率。','热机反向运行需要输入功，才能将热量搬向高温端。'],
];
export function generate(courseData,visuals) {
  return courseData.lessons.flatMap(lesson=>S.map(slide=>{
    const d=makers[lesson.no-1](slide),q=lesson.slides[slide-1];
    return {course:'大学物理2',lessonNo:lesson.no,slide,svg:d.finish(),alt:`${q.title}：统一配色的原创物理情景示意图`,caption:captions[lesson.no-1][S.indexOf(slide)],sceneType:lesson.no<=2?'oscillator':lesson.no<=5?'wave':lesson.no<=11?'optics':lesson.no<=13?'molecular-statistics':'thermodynamics'};
  }));
}

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Diagram, P } from './physics_diagrams/common.mjs';

// Question scenes are deliberately separate from all answer/teaching scenes.
// Draw only the apparatus, input data and specified initial states. In particular,
// a solved vector, final rotation, numerical trajectory or comparative curve is
// not a harmless decoration: it must not appear before the student responds.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = path.join(root, 'assets/physics_question_diagrams_20261003');
const manifestPath = path.join(root, 'tmp/lesson_data/question_scene_manifest.json');
const readJson = async name => JSON.parse((await fs.readFile(path.join(root, 'tmp/lesson_data', name), 'utf8')).replace(/^\uFEFF/, ''));
const digest = value => createHash('sha256').update(value).digest('hex');
const C = P.cyan, G = P.gold, W = P.white, M = P.muted, R = P.red;
const label = (d, x, y, value, color = W, size = 42, anchor = 'start') => d.text(x, y, value, {color, size, anchor});
const note = (d, value) => label(d, 800, 1035, value, M, 39, 'middle');
const block = (d, x, y, value, width = 180, height = 115) => {d.rect(x, y, width, height, {fill: P.panel, stroke: C, rx: 10}); label(d, x + width / 2, y + height / 2 + 16, value, C, 44, 'middle');};
const dot = (d, x, y, value, color = G) => {d.circle(x, y, 11, {fill: color, stroke: color}); if (value) label(d, x + 21, y - 19, value, color);};
const vector = (d, x1, y1, x2, y2, value, color = C, tx = (x1 + x2) / 2, ty = (y1 + y2) / 2 - 30) => {d.arrow(x1, y1, x2, y2, {color, width: 6}); if (value) label(d, tx, ty, value, color, 40, 'middle');};
const dimension = (d, x1, y1, x2, y2, value) => {d.line(x1, y1, x2, y2, {color: M, width: 3}); for (const [x,y] of [[x1,y1],[x2,y2]]) d.line(x, y - 12, x, y + 12, {color: M, width: 3}); label(d, (x1 + x2) / 2, (y1 + y2) / 2 + 59, value, M, 40, 'middle');};
const verticalDimension = (d, x, y1, y2) => {d.line(x,y1,x,y2,{color:M,width:3});for(const y of[y1,y2])d.line(x-12,y,x+12,y,{color:M,width:3});};
function spring(d, x1, x2, y) {const points = [[x1,y],[x1+25,y]]; for(let i=0;i<=20;i++) points.push([x1+25+(x2-x1-50)*i/20,y+(i%2?25:-25)]); points.push([x2-25,y],[x2,y]);d.polyline(points,{stroke:C,width:5});}
function coil(d,x1,x2,y){const r=(x2-x1-60)/24;d.line(x1,y,x1+30,y,{color:C,width:5});for(let i=0;i<12;i++)d.path(`M${x1+30+i*2*r} ${y} a${r} ${r} 0 0 1 ${2*r} 0`,{stroke:C,width:5});d.line(x2-30,y,x2,y,{color:C,width:5});}
function wheel(d, cx, cy, radius = 175) {d.circle(cx,cy,radius,{fill:P.panel,stroke:C,width:6});for(let i=0;i<6;i++){const a=i*Math.PI/3;d.line(cx,cy,cx+radius*Math.cos(a),cy+radius*Math.sin(a),{color:C,width:3});}dot(d,cx,cy,'',W);label(d,cx-40,cy-20,'O',W,40,'end');}
function arc(d,cx,cy,r,start,end,value,color=G){const pts=Array.from({length:35},(_,i)=>{const a=start+(end-start)*i/34;return[cx+r*Math.cos(a),cy-r*Math.sin(a)];});d.polyline(pts,{stroke:color,width:5});d.arrow(...pts.at(-3),...pts.at(-1),{color,width:5});if(value)label(d,cx,cy+r+75,value,color,40,'middle');}
function person(d,x,feet){d.circle(x,feet-190,28,{stroke:W,width:5});d.line(x,feet-160,x,feet-80,{color:W,width:6});d.line(x,feet-80,x-38,feet,{color:W,width:6});d.line(x,feet-80,x+38,feet,{color:W,width:6});d.line(x,feet-130,x-60,feet-100,{color:W,width:6});d.line(x,feet-130,x+60,feet-100,{color:W,width:6});}
function car(d,cx,y){d.rect(cx-125,y-100,250,70,{fill:P.panel,stroke:C,rx:16});d.path(`M${cx-90},${y-100} L${cx-60},${y-145} L${cx+65},${y-145} L${cx+98},${y-100}`,{stroke:C});for(const x of [cx-75,cx+75])d.circle(x,y-22,25,{fill:P.bg,stroke:C});}
function axes(d,x=250,y=850,width=1050,height=480,xLabel='t',yLabel='x'){vector(d,x,y,x+width,y,'',M);vector(d,x,y,x,y-height,'',M);label(d,x+width+18,y+14,xLabel,M,40);label(d,x-20,y-height-35,yLabel,M,40,'end');label(d,x-20,y+45,'0',M,36,'end');return{X:a=>x+width*a,Y:a=>y-height*a,x,y,width,height};}
function graph(d,{points,xMax,yMin=0,yMax,xLabel,yLabel,ticksX=[],ticksY=[]}){const y0=840, h=480, x0=265,w=1030,Y=v=>y0-(v-yMin)/(yMax-yMin)*h,X=v=>x0+v/xMax*w,zero=Y(0);vector(d,x0,zero,x0+w,zero,'',M);vector(d,x0,y0,x0,y0-h,'',M);label(d,x0+w,zero+90,xLabel,M,39,'end');label(d,x0-22,y0-h-35,yLabel,M,39,'end');label(d,x0-20,zero+43,'0',M,34,'end');for(const[t,s]of ticksX){d.line(X(t),zero-9,X(t),zero+9,{color:M,width:3});label(d,X(t),zero+48,s,M,35,'middle');}for(const[v,s]of ticksY){d.line(x0-9,Y(v),x0+9,Y(v),{color:M,width:3});label(d,x0-25,Y(v)+12,s,M,35,'end');}if(points)d.polyline(points.map(([x,y])=>[X(x),Y(y)]),{stroke:C,width:6});return{X,Y};}
function crossField(d,x,y,w,h,clear=[]){for(let xx=x+45;xx<x+w;xx+=130)for(let yy=y+45;yy<y+h;yy+=125){if(clear.some(([l,t,r,b])=>xx+15>=l&&xx-15<=r&&yy+15>=t&&yy-15<=b))continue;d.line(xx-10,yy-10,xx+10,yy+10,{color:M,width:3});d.line(xx-10,yy+10,xx+10,yy-10,{color:M,width:3});}}
function charge(d,x,y,value,positive=true){d.circle(x,y,47,{fill:P.panel,stroke:positive?R:C,width:5});label(d,x,y+17,positive?'+':'−',positive?R:C,56,'middle');label(d,x,y+112,value,W,42,'middle');}
function gasBox(d,x,y,w=550,h=390,molecule=false){d.rect(x,y,w,h,{fill:P.panel,stroke:C,width:5});const positions=[[.16,.23],[.38,.18],[.68,.28],[.83,.59],[.51,.57],[.2,.76],[.63,.82]];positions.forEach(([u,v],i)=>{const xx=x+w*u,yy=y+h*v;d.circle(xx,yy,12,{fill:G,stroke:G});if(molecule){d.circle(xx+26,yy,12,{fill:G,stroke:G});d.line(xx+12,yy,xx+14,yy,{color:G,width:4});}});}
function cylinder(d,x=570,y=390,w=470,h=440,pistonTop=70){d.rect(x,y,w,h,{fill:P.panel,stroke:C,width:5});d.rect(x,y+pistonTop,w,24,{fill:M,stroke:M,width:2});d.line(x+w/2,y+pistonTop,x+w/2,y-80,{color:M,width:10});const top=y+pistonTop+24,gasHeight=h-pistonTop-24;[[.2,.22],[.6,.2],[.78,.53],[.33,.68],[.57,.8]].forEach(([u,v])=>d.circle(x+w*u,top+gasHeight*v,12,{fill:G,stroke:G}));}
function scene(d,kind,p={}){
  switch(kind){
    case 'points':{vector(d,220,820,1370,820,'',M);vector(d,460,985,460,345,'',M);label(d,1370,890,'x / m',M,40,'end');label(d,475,315,'y / m',M,40);label(d,440,870,'O',M,36,'end');const X=x=>460+x*150,Y=y=>820-y*130;dot(d,X(2),Y(-1),'A(2, −1) m',C);dot(d,X(-1),Y(3),'',G);label(d,X(-1)-22,Y(3)-24,'B(−1, 3) m',G,42,'end');break;}
    case 'endpoints':{const g=graph(d,{xMax:5,yMin:-15,yMax:45,xLabel:'t / s',yLabel:'x / m',ticksX:[[5,'5']],ticksY:[[-10,'−10'],[40,'40']]});dot(d,g.X(0),g.Y(-10),'初态',C);dot(d,g.X(5),g.Y(40),'末态',G);break;}
    case 'walk':{d.line(220,740,1430,740,{color:M});vector(d,270,540,1160,540,'第一段：向东30 m',C);vector(d,1160,665,855,665,'第二段：向西10 m',G);dot(d,270,740,'起点');label(d,1390,790,'东',M,42,'end');break;}
    case 'coordinates':{for(const y of[500,790])vector(d,200,y,1430,y,'+x',M,1430,y-35);dot(d,400,500,'O',G);dot(d,730,790,'O′',G);for(const[x,t]of[[950,'A'],[1240,'B']]){dot(d,x,500,t,C);dot(d,x,790,t,C);d.line(x,470,x,825,{color:C,width:2,dash:'10 10'});}dimension(d,400,935,730,935,'原点向右平移5 m');break;}
    case 'velocityGraph':graph(d,{points:[[0,0],[2,4],[5,4]],xMax:5.5,yMax:5,xLabel:'t / s',yLabel:'v / (m/s)',ticksX:[[2,'2'],[5,'5']],ticksY:[[4,'4']]});break;
    case 'braking':{d.line(200,820,1430,820,{color:M});car(d,450,810);vector(d,390,490,680,490,'v₀=20 m/s',C);vector(d,720,665,470,665,'a=−4.0 m/s²',R);d.rect(1130,660,230,115,{fill:'none',stroke:M,dash:'10 10',rx:10});label(d,1245,880,'停车位置待求',M,40,'middle');break;}
    case 'throw':{d.line(310,900,1300,900,{color:M});vector(d,800,860,800,410,'v₀=19.6 m/s',C,1050,650);d.circle(800,860,27,{fill:G,stroke:G});vector(d,430,780,430,530,'+y',M);label(d,800,330,'最高点位置待求',M,40,'middle');break;}
    case 'positionFunction':{graph(d,{points:Array.from({length:61},(_,i)=>{const t=i*3/60;return[t,2+3*t-t*t];}),xMax:3.2,yMax:5,xLabel:'t / s',yLabel:'x / m',ticksX:[[1,'1']],ticksY:[[2,'2']]});break;}
    case 'blocks':{d.line(220,840,1430,840,{color:M});block(d,450,725,'m₁');block(d,1000,725,'m₂');d.line(630,778,1000,778,{color:G,width:5});vector(d,1180,780,1450,780,'F',C,1320,720);label(d,815,680,'轻绳',M,40,'middle');break;}
    case 'bend':{d.circle(770,635,255,{stroke:M,width:4,dash:'14 10'});dot(d,770,635,'O',M);d.rect(980,535,90,200,{fill:P.panel,stroke:C,rx:22,width:5});d.rect(995,570,60,40,{fill:'none',stroke:C,rx:7});for(const x of[968,1070])for(const y of[565,685])d.rect(x,y,12,30,{fill:P.bg,stroke:C,rx:3});vector(d,1110,530,1110,330,'v=10 m/s',C,1310,440);d.line(770,635,980,635,{color:M,width:3});label(d,850,740,'R=50 m',M,40,'middle');break;}
    case 'incline':{d.path('M280 860 L1260 860 L1260 295 Z',{fill:P.panel,stroke:M,width:5});d.raw(`<g transform="translate(855 475) rotate(-30)"><rect x="-90" y="-60" width="180" height="120" rx="9" fill="${P.panel}" stroke="${C}" stroke-width="5"/></g>`);d.path('M425 860 A145 145 0 0 0 404 788',{stroke:G,width:4});label(d,450,825,'30°',G);label(d,1000,345,'物块',C);vector(d,540,580,350,690,'给定下滑方向',C,370,550);break;}
    case 'elevator':{d.rect(490,350,620,535,{fill:'none',stroke:C,width:5});d.rect(625,792,350,40,{fill:P.panel,stroke:M});person(d,800,790);vector(d,1300,720,1300,430,'a=2.0 m/s²',C,1300,385);label(d,800,945,'体重秤读数待求',M,41,'middle');break;}
    case 'forceGraph':graph(d,{points:[[0,0],[.01,600],[.02,0]],xMax:.022,yMax:700,xLabel:'t / s',yLabel:'F / N',ticksX:[[.01,'0.010'],[.02,'0.020']],ticksY:[[600,'600']]});break;
    case 'collision':{d.line(170,690,1430,690,{color:M});block(d,390,575,'0.50 kg',215);block(d,1050,575,'1.50 kg',240);vector(d,390,480,705,480,'4.0 m/s',C);label(d,1170,505,'静止',M,40,'middle');label(d,800,835,'碰撞后两车粘连',M,43,'middle');break;}
    case 'recoil':{d.line(180,890,1450,890,{color:M});d.rect(580,745,470,55,{fill:P.panel,stroke:C,rx:10});for(const x of[680,945])d.circle(x,840,37,{stroke:C});person(d,790,742);vector(d,900,510,1240,510,'学生向右：3.0 m/s（地面系）',G,1010,440);label(d,790,965,'小车速度待求',M,42,'middle');break;}
    case 'bullet':{d.line(180,820,1460,820,{color:M});block(d,1040,630,'M',250,190);d.ellipse(340,710,50,18,{fill:G,stroke:G});label(d,340,660,'m',G,43,'middle');vector(d,420,710,765,710,'v',C);label(d,800,915,'子弹嵌入木块',M,42,'middle');break;}
    case 'spring':{const blockX=750,blockY=645,blockW=200,blockH=195;d.line(140,350,140,840,{color:M,width:9});d.line(140,840,1450,840,{color:M});spring(d,140,blockX,blockY+blockH/2);block(d,blockX,blockY,'0.50 kg',blockW,blockH);label(d,1050,720,'释放前',M,42);if(p.friction)label(d,800,932,'克服摩擦功0.20 J',R,43,'middle');break;}
    case 'rod':{d.rect(260,620,1090,50,{fill:P.panel,stroke:C,width:5});d.line(260,350,260,900,{color:G,width:4,dash:'12 10'});d.line(805,350,805,900,{color:M,width:4,dash:'12 10'});label(d,260,950,'端点轴O',G,41,'middle');label(d,805,950,'中心轴C',M,41,'middle');dimension(d,260,500,1350,500,'');label(d,1110,560,'长度L',M,40,'middle');break;}
    case 'disc':{wheel(d,800,650,210);arc(d,800,650,265,-.3,1.3,'给定外力矩',G);break;}
    case 'pulley':{wheel(d,790,500,130);d.line(790,290,790,370,{color:M,width:8});d.line(660,500,660,785,{color:G});d.line(920,500,920,700,{color:G});block(d,580,785,'3 kg',160,110);block(d,840,700,'2 kg',160,110);label(d,1100,530,p.massless?'I≈0':'I=0.10 kg·m²',W,39,'middle');break;}
    case 'torqueGraph':{const g=graph(d,{xMax:5.5,yMin:-2,yMax:5,xLabel:'t / s',yLabel:'M / (N·m)',ticksX:[[2,'2'],[5,'5']],ticksY:[[4,'4'],[-1,'−1']]});d.line(g.X(0),g.Y(4),g.X(2),g.Y(4),{color:C,width:6});d.line(g.X(2),g.Y(-1),g.X(5),g.Y(-1),{color:C,width:6});break;}
    case 'wheel':{wheel(d,800,660,210);arc(d,800,660,260,.1,1.5,'初始转动方向',C);arc(d,800,660,330,2,1.1,'制动力矩方向',R);break;}
    case 'torquePulse':graph(d,{points:[[0,12],[.1,12]],xMax:.12,yMax:14,xLabel:'t / s',yLabel:'M / (N·m)',ticksX:[[.1,'0.10']],ticksY:[[12,'12']]});break;
    case 'wheelTorque':{wheel(d,800,660,195);arc(d,800,660,255,.1,1.55,'ω₀=+2 rad/s',C);arc(d,800,660,330,2.5,1.05,'M=−1 N·m',R);break;}
    case 'orbitRadius':{for(const[cx,r,t]of[[470,190,'初态 r₁=0.60 m'],[1140,100,'末态 r₂=0.30 m']]){d.circle(cx,655,r,{stroke:M,dash:'12 10'});dot(d,cx,655,'孔',M);d.line(cx,655,cx+r,655,{color:G});d.circle(cx+r,655,25,{fill:C,stroke:C});label(d,cx,935,t,W,39,'middle');}arc(d,470,655,240,.1,1.5,'',C);label(d,470,345,'ω₁=2.0 rad/s',C,40,'middle');break;}
    case 'turntable':{for(const[cx,spread,t]of[[450,true,'初态 r₁=1.5 m'],[1150,false,'末态 r₂=0.5 m']]){d.ellipse(cx,795,250,85,{fill:P.panel,stroke:C,width:5});d.line(cx,440,cx,900,{color:M,width:3,dash:'12 10'});person(d,cx,785);for(const s of[-1,1]){const x=cx+s*(spread?155:55);d.line(cx,655,x,655,{color:W,width:5});d.circle(x,655,22,{fill:G,stroke:G});}label(d,cx,965,t,W,40,'middle');}break;}
    case 'personJump':{wheel(d,980,610,210);arc(d,980,610,270,.1,1.2,'',C);label(d,930,365,'转台初始方向',C,40,'middle');const px=p.reverse?1350:410;person(d,px,820);const end=px+(p.reverse?-260:260);vector(d,px,910,end,910,p.reverse?'人的反向切向速度':'人的同向切向速度',G,(px+end)/2,970);d.line(px,820,980,820,{color:M,width:2,dash:'10 10'});dot(d,980,820,'',G);label(d,980,875,'跳入点',G,40,'middle');break;}
    case 'chargePair':{d.line(190,630,1450,630,{color:M});charge(d,400,630,p.left,p.signLeft??true);charge(d,1210,630,p.right,p.signRight??false);const pointX=p.pointX??810;if(p.point)dot(d,pointX,630,p.point,G);if(!p.distances)dimension(d,400,845,1210,845,p.distance??'已知间距');if(p.distances){dimension(d,400,425,pointX,425,p.distances[0]);dimension(d,pointX,425,1210,425,p.distances[1]);}break;}
    case 'chargeTriangle':{const apex=870-300*Math.sqrt(3);d.path(`M500 870 L1100 870 L800 ${apex} Z`,{stroke:M,width:4,dash:'12 10'});charge(d,500,870,'+1.0 μC');charge(d,1100,870,'+1.0 μC');dot(d,800,apex,'P');label(d,800,780,'等边三角形 a=0.30 m',M,40,'middle');break;}
    case 'sphere':{d.circle(800,625,210,{fill:P.panel,stroke:C,width:5});d.circle(800,625,115,{stroke:G,dash:'12 10'});d.circle(800,625,285,{stroke:M,dash:'12 10'});dot(d,800,625,'',M);label(d,780,700,'O',M,40,'end');d.line(800,625,800+105*Math.sqrt(3),520,{color:C,width:3});label(d,1000,490,'R',C);label(d,800,975,'球内、球外的同心球形高斯面',M,40,'middle');break;}
    case 'lineCharge':{d.line(800,315,800,915,{color:G,width:8});d.ellipse(800,415,230,65,{stroke:C,dash:'12 10'});d.ellipse(800,820,230,65,{stroke:C,dash:'12 10'});d.line(570,415,570,820,{color:C,width:4,dash:'12 10'});d.line(1030,415,1030,820,{color:C,width:4,dash:'12 10'});dimension(d,800,620,1030,620,'r');label(d,1130,615,'长度L',M);label(d,740,340,'λ',G);break;}
    case 'planeCharge':{d.path('M360 485 L1220 375 L1380 795 L520 905 Z',{fill:P.panel,stroke:C,width:5});d.ellipse(815,495,155,40,{stroke:G,dash:'10 8'});d.ellipse(815,805,155,40,{stroke:G,dash:'10 8'});d.line(660,495,660,805,{color:G,width:4,dash:'10 8'});d.line(970,495,970,805,{color:G,width:4,dash:'10 8'});label(d,1150,750,'σ',C,50);label(d,815,345,'底面A',G,40,'middle');label(d,815,940,'底面A',G,40,'middle');break;}
    case 'electronVoltage':{d.rect(340,355,45,520,{fill:P.panel,stroke:C});d.rect(1215,355,45,520,{fill:P.panel,stroke:R});label(d,360,955,'0 V',C,42,'middle');label(d,1235,955,'200 V',R,42,'middle');charge(d,570,665,'电子初态：静止',false);break;}
    case 'potentialGraph':graph(d,{points:Array.from({length:71},(_,i)=>{const x=i*2.1/70;return[x,10-2*x*x];}),xMax:2.2,yMax:11,xLabel:'x / m',yLabel:'V / V',ticksX:[[1,'1']],ticksY:[[10,'10']]});break;
    case 'particleB':{crossField(d,350,350,1000,570,[[550,590,680,790],[740,535,1160,680]]);charge(d,620,650,'质子');vector(d,700,650,1070,650,'v=3.0×10⁶ m/s',C,940,585);label(d,800,960,'匀强磁场B=0.20 T（纸内）',M,41,'middle');break;}
    case 'particleAngle':{vector(d,400,770,1340,770,'B=0.020 T',M,1100,870);charge(d,400,770,'电子',false);vector(d,455,770-55*Math.sqrt(3),670,770-270*Math.sqrt(3),'v=5.0×10⁶ m/s',C,970,420);d.path('M615 770 A215 215 0 0 0 507.5 583.8',{stroke:G,width:4});label(d,620,645,'60°',G,43);break;}
    case 'deduceB':{charge(d,620,720,'正电荷');vector(d,690,720,1190,720,'给定v向右',C,990,660);vector(d,620,650,620,340,'给定F向上',G,810,430);label(d,1030,900,'磁场方向待判',M,43,'middle');break;}
    case 'wires':{for(const[x,t]of[[550,'I₁=5.0 A'],[1070,'I₂=3.0 A']]){d.line(x,350,x,880,{color:C,width:12});vector(d,x-55,765,x-55,460,t,C,x-190,630);}dimension(d,550,945,1070,945,'d=0.10 m');break;}
    case 'loop':{d.circle(800,650,250,{stroke:C,width:7});dot(d,800,650,'O',M);dimension(d,800,650,1050,650,p.symbolic?'半径r':'R=0.10 m');if(p.direction)arc(d,800,650,250,.2,1.6,'给定电流逆时针',C);label(d,800,965,'圆心磁场待求',M,42,'middle');break;}
    case 'coilReversal':{for(const[cx,t,dir]of[[470,'给定逆时针电流',1],[1150,'电流反转后',-1]]){d.circle(cx,645,190,{stroke:C,width:7});dot(d,cx,645,'O',M);arc(d,cx,645,190,.2,.2+dir*1.4,'',C);label(d,cx,930,t,W,42,'middle');}break;}
    case 'solenoid':{d.rect(230,475,1130,295,{fill:'none',stroke:M,width:3});for(let x=270;x<1360;x+=58)d.ellipse(x,623,25,155,{stroke:C,width:4});d.line(230,623,1390,623,{color:M,width:2,dash:'10 10'});label(d,800,875,'长螺线管装置示意',M,42,'middle');break;}
    case 'cylinderCurrent':{d.circle(800,645,240,{fill:P.panel,stroke:C,width:6});d.circle(800,645,120,{stroke:G,width:4,dash:'12 10'});dot(d,800,645,'',M);label(d,800,710,'轴线',M,40,'middle');d.line(800,645,1040,645,{color:M,width:3});d.line(1040,645,1120,755,{color:M,width:3});label(d,1250,795,'R=2.0 cm',M,40,'middle');d.line(800,645,800,525,{color:G,width:3});d.line(800,525,1140,470,{color:G,width:3});label(d,1250,475,'r=1.0 cm',G,40,'middle');label(d,800,955,'均匀载流圆柱横截面',M,40,'middle');break;}
    case 'toroid':{d.ellipse(800,645,390,255,{fill:P.panel,stroke:C,width:5});d.ellipse(800,645,180,118,{fill:P.bg,stroke:C,width:5});for(let i=0;i<24;i++){const a=i*Math.PI/12;d.line(800+180*Math.cos(a),645+118*Math.sin(a),800+390*Math.cos(a),645+255*Math.sin(a),{color:C,width:3});}d.ellipse(800,645,290,186,{stroke:G,width:4,dash:'12 10'});label(d,800,635,'中央孔',M,42,'middle');label(d,1150,915,'N匝，电流I',W,40,'middle');break;}
    case 'movingRod':{crossField(d,380,360,930,490,[[1130,665,1430,735]]);d.line(340,470,1170,470,{color:C,width:6});d.line(340,820,1170,820,{color:C,width:6});d.line(340,470,340,820,{color:C,width:5});d.rect(320,565,40,155,{fill:P.bg,stroke:G,width:5});d.line(990,440,990,850,{color:G,width:10});vector(d,1060,910,1390,910,'v=4.0 m/s',C,1260,870);label(d,310,710,'2.0 Ω',G,39,'end');verticalDimension(d,1110,470,820);label(d,1160,720,'l=0.50 m',M,40);break;}
    case 'rotatingRod':{crossField(d,330,310,1020,600,[[565,760,700,830],[1020,485,1110,560]]);dot(d,720,750,'',W);label(d,665,820,'轴O',W,40,'end');d.line(720,750,1090,420,{color:G,width:12});label(d,1050,540,'L',G,45);arc(d,720,750,200,.1,1.35,'给定ω',C);label(d,800,965,'匀强磁场垂直棒的转动平面',M,40,'middle');break;}
    case 'rotatingCoil':{for(const y of[460,610,760])vector(d,210,y,1410,y,'',M);d.ellipse(800,610,55,230,{stroke:C,width:7});vector(d,800,610,1160,610,'',G);label(d,1120,860,'n₀与B同向',G,40,'middle');arc(d,800,610,300,-.3,.7,'给定角速度ω',C);label(d,1390,415,'匀强B',M,42,'end');break;}
    case 'currentGraph':graph(d,{points:[[0,5],[.02,1]],xMax:.023,yMax:6,xLabel:'t / s',yLabel:'I / A',ticksX:[[.02,'0.020']],ticksY:[[5,'5.0'],[1,'1.0']]});break;
    case 'inductor':{coil(d,330,1270,650);d.line(180,650,330,650,{color:C,width:5});d.line(1270,650,1430,650,{color:C,width:5});vector(d,500,450,1050,450,'给定电流I',C);label(d,800,840,'线性电感L保持不变',M,43,'middle');break;}
    case 'currentDouble':{for(const[y,t]of[[480,'原电流I'],[790,'电流2I']]){coil(d,450,1150,y);vector(d,200,y,370,y,t,C,270,y-55);}label(d,800,965,'同一线性电感，比较两种状态',M,40,'middle');break;}
    case 'oscillator':{d.line(190,330,190,850,{color:M,width:9});d.line(190,850,1430,850,{color:M,width:4});spring(d,190,800,670);block(d,800,600,'0.50 kg',220,250);vector(d,450,925,1350,925,'+x',M,1370,915);const equilibrium=p.fromEquilibrium?910:730;if(p.fromEquilibrium){d.line(equilibrium,500,equilibrium,590,{color:M,width:3,dash:'10 10'});d.line(equilibrium,860,equilibrium,890,{color:M,width:3,dash:'10 10'});}else d.line(equilibrium,500,equilibrium,890,{color:M,width:3,dash:'10 10'});label(d,equilibrium,480,'平衡位置',M,40,'middle');if(p.fromEquilibrium)vector(d,1070,620,1380,620,'v₀=+0.60 m/s',C,1210,530);else label(d,1140,600,'v₀=0',C,44);break;}
    case 'phasors':{const cx=800,cy=700;dot(d,cx,cy,'O',M);vector(d,cx,cy,cx+300,cy,'x₁相量：3 cm',C,cx+235,cy+95);if(p.antiphase)vector(d,cx,cy,cx-400,cy,'x₂相量：4 cm',G,cx-280,cy-75);else vector(d,cx,cy,cx,cy-400,'x₂相量：4 cm',G,cx+270,cy-310);label(d,800,970,p.antiphase?'给定相位差π':'给定相位差π/2',M,42,'middle');break;}
    case 'waveSource':{const sx=p.negative?1270:330;d.line(p.negative?170:330,650,p.negative?1270:1440,650,{color:M,width:4});d.circle(sx,420,24,{fill:G,stroke:G});d.line(sx,400,sx,840,{color:M,width:3,dash:'12 10'});label(d,p.negative?1350:270,900,'x=0',G,42,'middle');vector(d,p.negative?1100:580,440,p.negative?370:1270,440,p.negative?'给定传播方向−x':'给定传播方向+x',C,p.negative?700:970,375);label(d,800,750,'介质中的波形待建立',M,42,'middle');break;}
    case 'stringWave':{d.line(230,700,1430,700,{color:M,width:3});d.polyline(Array.from({length:101},(_,i)=>[230+i*12,700-105*Math.sin(i*2*Math.PI/35)]),{stroke:C,width:5});vector(d,950,410,1340,410,'给定波速u',G);label(d,800,940,'均匀弦，给定振幅与频率',M,42,'middle');break;}
    case 'powerChange':{for(const[y,t,amp]of[[480,'原振幅A',75],[785,'振幅2A',150]]){d.line(220,y,1410,y,{color:M,width:3});d.line(310,y-amp,310,y,{color:G,width:4});verticalDimension(d,370,y-amp,y);label(d,500,y-amp-25,t,G,42);d.circle(310,y-amp,16,{fill:C,stroke:C});}label(d,1120,425,'频率f',W,44);label(d,1120,665,'频率f/2',W,44);break;}
    case 'fixedString':{d.line(280,340,280,840,{color:M,width:10});d.line(1300,340,1300,840,{color:M,width:10});d.line(280,645,1300,645,{color:C,width:7});dimension(d,280,855,1300,855,'L=0.80 m');label(d,800,490,'两端固定，驻波形态待判断',M,42,'middle');break;}
    case 'mixedString':{d.line(280,340,280,860,{color:M,width:10});d.line(280,645,1280,645,{color:C,width:7});d.line(1300,380,1300,850,{color:M,width:4});d.circle(1300,645,25,{fill:P.bg,stroke:C,width:5});dimension(d,280,875,1300,875,'L=0.80 m');label(d,420,490,'固定端',M,42);label(d,1320,350,'自由端',M,42,'end');break;}
    case 'interferometer':{dot(d,230,650,'',G);label(d,230,585,'同一光源',G,40,'end');d.polyline([[230,650],[400,500],[1150,500],[1400,650]],{stroke:C,width:5});d.polyline([[230,650],[400,800],[1150,800],[1400,650]],{stroke:G,width:5});d.line(1400,650,1440,650,{color:M,width:5});d.rect(750,440,80,120,{fill:P.panel,stroke:R,width:4});if(p.both)d.rect(750,740,80,120,{fill:P.panel,stroke:R,width:4});d.line(1440,360,1440,930,{color:M,width:9});label(d,860,380,'玻璃片',R,42);label(d,550,420,'光路1',C,40);label(d,550,920,'光路2',G,40);label(d,1450,990,'屏',M,40,'end');break;}
    case 'doubleSlit':{d.line(450,320,450,585,{color:M,width:8});d.line(450,625,450,735,{color:M,width:8});d.line(450,775,450,935,{color:M,width:8});dot(d,450,605,'S₁',C);dot(d,450,755,'S₂',C);d.line(1320,320,1320,935,{color:M,width:8});d.line(450,680,1320,680,{color:M,width:3,dash:'10 10'});label(d,1350,665,'O',M,40);dimension(d,450,970,1320,970,'屏距D');label(d,300,710,'缝距d',M,42,'end');if(p.liquid)label(d,880,405,'液体n=1.50',C,43,'middle');break;}
    case 'wedge':{d.path('M260 785 L1340 785 L1340 590 Z',{fill:P.panel,stroke:C,width:5});d.line(260,818,1340,818,{color:M,width:5});d.line(1180,625,1180,785,{color:G,width:3,dash:'10 10'});label(d,1220,720,'e',G,43);d.path('M535 785 A275 275 0 0 0 532 736',{stroke:G,width:4});label(d,600,690,'θ',G,44);vector(d,800,355,800,540,'垂直入射',M,1010,450);label(d,840,920,p.liquid?'液体膜n=1.50':'空气膜',C,43,'middle');break;}
    case 'slit':{d.line(620,330,620,620,{color:M,width:8});d.line(620,710,620,970,{color:M,width:8});for(const y of[510,665,820])vector(d,200,y,570,y,'',p.redBlue?(y===510?R:C):C);d.line(1340,330,1340,970,{color:M,width:8});label(d,1340,295,'屏',M,43,'middle');label(d,670,685,'a',G,43);dimension(d,620,1000,1340,1000,'屏距D');if(p.redBlue){label(d,180,440,'红光650 nm',R,40);label(d,180,910,'蓝光450 nm',C,40);}else label(d,190,410,'单色光垂直入射',C,41);break;}
    case 'grating':{for(let y=365;y<925;y+=38)d.line(730,y,730,y+21,{color:C,width:7});for(const y of[455,625,795])vector(d,240,y,660,y,'',G);d.line(1360,330,1360,925,{color:M,width:8});label(d,730,1030,'光栅',C,42,'middle');label(d,1355,995,'观察屏',M,42,'end');label(d,1180,620,p.resolution?'相邻谱线间隔待求':'谱线角度待求',M,40,'middle');break;}
    case 'polarizers':{const positions=p.three?[490,860,1230]:[600,1190];vector(d,170,660,1450,660,'',M);for(let i=0;i<6;i++){const a=i*Math.PI/6;d.line(245+75*Math.cos(a),660+75*Math.sin(a),245-75*Math.cos(a),660-75*Math.sin(a),{color:G,width:3});}label(d,245,880,'自然光I₀',G,40,'middle');positions.forEach((x,i)=>{const angle=(p.three?i*30:i*60)*Math.PI/180;d.ellipse(x,660,100,215,{fill:P.panel,stroke:C,width:5});d.line(x-140*Math.sin(angle),660+140*Math.cos(angle),x+140*Math.sin(angle),660-140*Math.cos(angle),{color:i?R:C,width:6});label(d,x,365,p.three?`${i*30}°`:`${i*60}°`,i?R:C,43,'middle');});break;}
    case 'gas':gasBox(d,440,385,720,480,p.diatomic);break;
    case 'twoGases':{gasBox(d,120,415,620,425,p.diatomics?.[0]??p.nitrogen);gasBox(d,860,415,620,425,p.diatomics?.[1]??p.nitrogen);label(d,430,940,p.left,W,41,'middle');label(d,1170,940,p.right,W,41,'middle');break;}
    case 'heatingGas':{gasBox(d,150,440,570,390,true);gasBox(d,875,440,570,390,true);label(d,435,930,'初态300 K',W,43,'middle');label(d,1160,930,'末态450 K',W,43,'middle');break;}
    case 'piston':cylinder(d);label(d,800,970,p.cooling?'恒压降温，热量与功待求':'恒压升温，热量与功待求',M,41,'middle');break;
    case 'isothermal':{cylinder(d,220,450,460,410,186);cylinder(d,920,410,460,450,26);label(d,450,970,'初态V₁',W,43,'middle');label(d,1150,970,'末态V₂=2V₁',W,43,'middle');break;}
    case 'freeExpansion':{gasBox(d,175,440,570,390);d.rect(745,440,570,390,{fill:'none',stroke:C,width:5});d.line(745,440,745,830,{color:G,width:7,dash:'14 10'});label(d,1040,650,'真空',M,48,'middle');label(d,800,930,'刚性绝热容器，移去隔板',M,42,'middle');break;}
    case 'engine':{d.rect(450,330,700,115,{fill:P.panel,stroke:R,rx:12});d.rect(640,575,320,150,{fill:P.panel,stroke:C,rx:12});d.rect(450,855,700,115,{fill:P.panel,stroke:C,rx:12});label(d,800,405,p.hot,R,44,'middle');label(d,800,670,'热机',C,46,'middle');label(d,800,930,p.cold,C,44,'middle');vector(d,800,450,800,565,p.absorbed,G,1090,520);if(p.rejected)vector(d,800,735,800,845,p.rejected,C,1090,800);else d.line(800,735,800,845,{color:C,width:4});d.line(970,650,1390,650,{color:G,width:4});label(d,1230,605,'净功待求',G,42,'middle');break;}
    default:throw new Error(`No physical scene for ${kind}`);
  }
}

// Only givens are permitted here. Never copy an answer, derived quantity, or a
// solution-caption automatically. Unicode powers/subscripts are intentional
// native labels, not uncompiled TeX source.
const c1={
 '1/12':['points',['初位置A(2, −1) m，末位置B(−1, 3) m']],
 '1/14':['endpoints',['t=0：x=−10 m；t=5 s：x=40 m']],
 '1/18':['walk',['先向东30 m，再向西10 m；全程40 s']],
 '1/20':['coordinates',['同一运动，比较原坐标系与平移后的坐标系']],
 '2/12':['velocityGraph',['前2 s速度从0线性增加至4 m/s，其后保持3 s']],
 '2/14':['braking',['初速度20 m/s，制动加速度−4.0 m/s²']],
 '2/18':['throw',['竖直上抛，忽略空气阻力；取向上为正']],
 '2/20':['positionFunction',['给定位置函数x(t)=2+3t−t²（SI）']],
 '3/12':['blocks',['光滑水平面，轻绳不可伸长；F作用于前方物块']],
 '3/14':['bend',['平弯道仅靠静摩擦；g=9.8 m/s²']],
 '3/18':['incline',['m=2.0 kg，μₖ=0.20；g=9.8 m/s²']],
 '3/20':['elevator',['人的质量60 kg，电梯向上加速；g=9.8 m/s²']],
 '4/12':['forceGraph',['给定三角形力脉冲；球质量0.15 kg']],
 '4/14':['collision',['两小车碰撞后粘连，忽略水平外力']],
 '4/18':['recoil',['学生60 kg，小车120 kg；初态静止']],
 '4/20':['bullet',['子弹质量m、初速v，木块质量M且初态静止']],
 '5/14':['incline',['物块2.0 kg由静止沿5.0 m斜面下滑','摩擦力恒为4.0 N；g=9.8 m/s²']],
 '5/18':['spring',['k=200 N/m，压缩量0.10 m，水平面光滑']],
 '5/20':['spring',['k=200 N/m，压缩量0.10 m'],{friction:true}],
 '6/12':['rod',['均匀细杆质量M、长度L；中心轴惯量ML²/12']],
 '6/14':['disc',['均匀圆盘M=4.0 kg、R=0.50 m','初静止，恒力矩2.0 N·m作用3.0 s']],
 '6/18':['pulley',['R=0.20 m，I=0.10 kg·m²，绳不滑','m₁=3 kg，m₂=2 kg；g=9.8 m/s²']],
 '6/20':['pulley',['保留上题质量、半径；忽略滑轮惯量'],{massless:true}],
 '7/12':['torqueGraph',['初角动量2 kg·m²/s，给定外力矩随时间变化']],
 '7/14':['wheel',['I=2.0 kg·m²，ω₀=6.0 rad/s','制动力矩大小3.0 N·m，作用2.0 s']],
 '7/18':['torquePulse',['转盘I=0.80 kg·m²，初态静止']],
 '7/20':['wheelTorque',['I=1 kg·m²；负力矩作用3 s']],
 '8/12':['orbitRadius',['小球视为质点，忽略关于孔的外力矩']],
 '8/14':['turntable',['固定部分I₀=4.0 kg·m²，初角速度1.0 rad/s','两手各持1.0 kg物体']],
 '8/18':['personJump',['转台I=4.0 kg·m²，ω₀=2.0 rad/s','人60 kg，切向速度1.0 m/s，r=1.0 m']],
 '8/20':['personJump',['保留上题参数，人以同样大小的反向速度跳入'],{reverse:true}],
 '9/14':['chargePair',['k=9.0×10⁹ N·m²/C²'],{left:'+2.0 μC',right:'−2.0 μC',point:'O',distances:['0.10 m','0.10 m']}],
 '9/18':['chargeTriangle',['底边两端各有+1.0 μC，求顶点P处场强']],
 '9/20':['chargePair',['两个同号点电荷相距d；零场点位置待求'],{left:'q',right:'4q',signRight:true,distance:'d'}],
 '10/14':['sphere',['均匀带电实心球，半径R，体电荷密度ρ']],
 '10/18':['lineCharge',['无限长线电荷，线电荷密度λ']],
 '10/20':['planeCharge',['无限大均匀带电平面，面电荷密度σ']],
 '11/14':['chargePair',['P位于两电荷之间，三点共线；k=9.0×10⁹'],{left:'+2.0 μC',right:'−1.0 μC',point:'P',pointX:940,distances:['0.20 m','0.10 m']}],
 '11/18':['electronVoltage',['电子由静止通过200 V电势差，忽略相对论效应']],
 '11/20':['potentialGraph',['给定V(x)=10−2x²（SI），考察x=1 m处']],
 '12/14':['particleB',['mₚ=1.67×10⁻²⁷ kg，e=1.60×10⁻¹⁹ C','速度垂直磁场，轨道与周期待求']],
 '12/18':['particleAngle',['mₑ=9.11×10⁻³¹ kg，e=1.60×10⁻¹⁹ C']],
 '12/20':['deduceB',['正电荷的速度与磁力方向已给出','磁场仅可能垂直纸面，暂不显示电子受力']],
 '13/14':['wires',['两长直导线电流同向，考察导线2的0.50 m长度']],
 '13/18':['loop',['单匝圆线圈，电流大小2.0 A']],
 '13/20':['coilReversal',['从正面观察给定电流方向；不显示B与磁矩方向']],
 '14/14':['solenoid',['空气芯长螺线管n=1000 m⁻¹，I=0.50 A','忽略边缘效应']],
 '14/18':['cylinderCurrent',['长直圆柱均匀载流I=4.0 A，忽略外部回流']],
 '14/20':['toroid',['理想空气芯环形线圈，取平均半径r处同心环路']],
 '15/14':['movingRod',['导体棒、速度和磁场两两垂直；B=0.80 T']],
 '15/18':['rotatingRod',['导体棒长L，绕端点以角速度ω转动']],
 '15/20':['rotatingCoil',['N匝线圈，面积S；初始法线与B同向']],
 '16/14':['currentGraph',['L=0.40 H，电流变化率视为恒定']],
 '16/18':['solenoid',['空气芯长螺线管ℓ=0.50 m，S=2.0×10⁻³ m²','n=1000 m⁻¹，I=2.0 A']],
 '16/20':['currentDouble',['线性电感L不变，电流由I加倍为2I']],
};
const c2={
 '1/15':['oscillator',['m=0.50 kg，k=200 N/m','t=0：x₀=+3.0 cm，v₀=0']],
 '1/20':['oscillator',['m=0.50 kg，k=200 N/m','t=0：x₀=0，v₀=+0.60 m/s'],{fromEquilibrium:true}],
 '2/15':['phasors',['x₁=3cos(10t) cm，x₂=4cos(10t+π/2) cm']],
 '2/20':['phasors',['x₁=3cos(10t) cm，x₂=4cos(10t+π) cm'],{antiphase:true}],
 '3/15':['waveSource',['A=2.0 cm，T=0.50 s，u=4.0 m/s','x=0处t=0位于正向最大位移']],
 '3/20':['waveSource',['A=2.0 cm，T=0.50 s，u=4.0 m/s','波源初态仍为正向最大位移'],{negative:true}],
 '4/15':['stringWave',['μ=0.010 kg/m，u=20 m/s','A=5.0 mm，f=10 Hz']],
 '4/20':['powerChange',['同一介质，波速不变；比较平均传输功率']],
 '5/15':['fixedString',['弦长0.80 m，波速64 m/s','求基频、第三谐波频率和相邻节点间距']],
 '5/20':['mixedString',['长度0.80 m，波速64 m/s']],
 '6/15':['interferometer',['两束光原先等光程，单路垂直插入玻璃片','d=0.10 mm，n=1.50，λ₀=500 nm']],
 '6/20':['interferometer',['两束光原先等光程，两路插入相同n与d的玻璃片'],{both:true}],
 '7/15':['doubleSlit',['d=0.25 mm，D=1.5 m，λ=600 nm']],
 '7/20':['doubleSlit',['几何尺寸不变，原条纹间距3.6 mm'],{liquid:true}],
 '8/15':['wedge',['λ₀=600 nm，θ=1.0×10⁻³ rad，垂直入射']],
 '8/20':['wedge',['λ₀=600 nm，θ=1.0×10⁻³ rad'],{liquid:true}],
 '9/15':['slit',['a=0.20 mm，D=2.0 m，λ=500 nm']],
 '9/20':['slit',['同一狭缝，屏距相同；比较两种单色光'],{redBlue:true}],
 '10/15':['grating',['每毫米500条刻线，λ=600 nm，垂直入射']],
 '10/20':['grating',['一级光谱，有效缝数N=2000，中心波长600 nm'],{resolution:true}],
 '11/15':['polarizers',['理想偏振片，检偏器轴与起偏器轴相差60°']],
 '11/20':['polarizers',['自然光入射，首片与末片相差60°','中间片与两者各差30°'],{three:true}],
 '12/15':['gas',['氮气T=300 K，M=0.028 kg/mol'],{diatomic:true}],
 '12/20':['twoGases',['氮气M=28 g/mol，氧气M=32 g/mol'],{left:'氮气300 K',right:'氧气600 K',nitrogen:true}],
 '13/15':['heatingGas',['2.0 mol双原子理想气体，忽略振动自由度']],
 '13/20':['twoGases',['氦气M=4 g/mol，氮气M=28 g/mol，温度相同'],{left:'氦气，同温度T',right:'氮气，同温度T',diatomics:[false,true]}],
 '14/15':['piston',['1.0 mol单原子理想气体','恒压下从300 K升至450 K']],
 '14/20':['piston',['1.0 mol单原子理想气体，恒压降温100 K'],{cooling:true}],
 '15/15':['isothermal',['1.0 mol理想气体，T=300 K','可逆等温膨胀，V₂=2V₁']],
 '15/20':['freeExpansion',['理想气体在绝热刚性容器中向真空膨胀']],
 '16/15':['engine',['每循环的吸热与放热已给出'],{hot:'热源600 K',cold:'冷源360 K',absorbed:'吸热1200 J',rejected:'放热720 J'}],
 '16/20':['engine',['两热源温度固定，求卡诺上限及最大净功'],{hot:'热源500 K',cold:'冷源300 K',absorbed:'吸热2.0 kJ'}],
};

const reference=await readJson('visuals_original_diagrams_20261003.json');
const originalVisuals=reference.visuals??reference.items;
if(!Array.isArray(originalVisuals)||originalVisuals.length!==384)throw new Error('Expected the 384 original scientific figures');
const referenceByKey=new Map(originalVisuals.map(v=>[`${v.course}|${v.lessonNo}|${v.slide}`,v]));
const originalHashes=await Promise.all(originalVisuals.map(async v=>[v.assetFile,digest(await fs.readFile(path.join(root,v.assetFile)))]));
const courses=await Promise.all([readJson('course1_full_question_answers.json'),readJson('course2_full_question_answers.json')]);
const items=[],audit=[];
for(const course of courses){
 const configs=course.course==='大学物理1'?c1:c2,courseDir=course.course==='大学物理1'?'course1':'course2';
 const mainBase=course.course==='大学物理1'?14:15;
 for(const lesson of course.lessons){
  const seen=new Set();
  for(let i=0;i<lesson.slides.length;i++){
   const source=lesson.slides[i],base=Number(source.baseSlide??i+1),key=`${course.course}|${lesson.no}|${base}`;
   const original=referenceByKey.get(key);
   if(!original||(!source.answer&&base!==mainBase)||seen.has(base))continue;
   seen.add(base);
   const config=configs[`${lesson.no}/${base}`];
   if(!config)throw new Error(`Missing reviewed question configuration: ${key}`);
   const[kind,givens,params={}]=config;
   const diagram=new Diagram(source.title);
   givens.forEach((text,index)=>label(diagram,800,205+index*62,text,W,42,'middle'));
   scene(diagram,kind,params);
   if(!['engine','rod','phasors','slit','doubleSlit','grating','wheel','wheelTorque','wires','rotatingRod','chargeTriangle','sphere'].includes(kind))note(diagram,'图中仅示装置和已知条件，所求物理量留待分析');
   const svg=diagram.finish().replace('role="img"','role="img" data-question-scene="true"');
   if(/<image\b|<foreignObject\b|data:image|https?:\/\//.test(svg.replace('http://www.w3.org/2000/svg','')))throw new Error(`Question figure must remain native SVG: ${key}`);
   if(/\b(?:NaN|Infinity|undefined)\b|参考答案|解答|\^|\\(?:frac|sqrt|vec)/.test(svg))throw new Error(`Invalid figure or uncompiled solution text: ${key}`);
   const file=path.join(outputRoot,courseDir,String(lesson.no).padStart(2,'0'),`slide-${String(base).padStart(2,'0')}.svg`);
   await fs.mkdir(path.dirname(file),{recursive:true});
   await fs.writeFile(file,svg,'utf8');
   items.push({course:course.course,lessonNo:lesson.no,slide:base,assetFile:path.relative(root,file).replaceAll('\\','/'),width:1600,height:1100,sha256:digest(svg),alt:`${source.title}的无答案物理情景图`,caption:`${source.title}：图示装置与已知条件。`,credit:'原创 SVG 物理教学示意图',sourcePdf:original.sourcePdf,sourcePage:original.sourcePage,cropHint:'original-vector-question-scene'});
   audit.push({course:course.course,lessonNo:lesson.no,baseSlide:base,kind,givens,answerRetained:false,resultVectorsRetained:false,sourceAsset:original.assetFile});
  }
 }
}
if(items.length!==87||items.filter(v=>v.course==='大学物理1').length!==55||items.filter(v=>v.course==='大学物理2').length!==32)throw new Error(`Wrong question scene count: ${items.length}`);
for(const[file,hash]of originalHashes)if(digest(await fs.readFile(path.join(root,file)))!==hash)throw new Error(`Original scientific figure changed: ${file}`);
await fs.mkdir(path.dirname(manifestPath),{recursive:true});
await fs.writeFile(manifestPath,JSON.stringify({schemaVersion:1,visualCount:items.length,courseCounts:{'大学物理1':55,'大学物理2':32},originalAssetsUnchanged:384,items},null,2)+'\n','utf8');
await fs.writeFile(path.join(root,'tmp/lesson_data/question_scene_semantic_audit.json'),JSON.stringify({strategy:'Separate native apparatus/input-only scenes; no solved vector, final trajectory, comparative result curve, equation or quantity.',items:audit},null,2)+'\n','utf8');
console.log(JSON.stringify({manifest:manifestPath,questionScenes:items.length,originalAssetsUnchanged:384,courseCounts:{'大学物理1':55,'大学物理2':32}}));

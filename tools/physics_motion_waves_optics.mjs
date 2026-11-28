// Quantitative wave/optics models. All geometry represents a stated physical
// coordinate, field, aperture or data curve; no generated artwork is required.
import {C,text,line,arrow,circle,rect,path,curve,sinc,f3} from './physics_motion_common.mjs';

const PI=Math.PI,TAU=2*PI,deg=x=>x*180/PI;
const sq=x=>x*x;
const src3=slug=>'https://openstax.org/books/university-physics-volume-3/pages/'+slug;
const src1=slug=>'https://openstax.org/books/university-physics-volume-1/pages/'+slug;
const commonCue='本页共60秒。0–10秒先预测，10–18秒播放8秒动画，18–50秒按两道任务解释图景与数值，50–60秒说明模型前提。放在原最后作业页之前，沿用既定扣时，不插在题目与答案之间。参数扫描按字幕说明扫描量，不当作同一装置的真实时间记录。';
function spec(o){return {caption:'公式驱动模型，非实验实拍；图示尺度与色彩不作为仪器读数',cue:commonCue,...o};}
function plot({x,y,w,h,xmin,xmax,ymin,ymax,xlabel,ylabel,xticks=[],yticks=[]}){
 const X=v=>x+(v-xmin)/(xmax-xmin)*w,Y=v=>y-(v-ymin)/(ymax-ymin)*h;
 let body=arrow(x,y,w,0,C.muted,3)+arrow(x,y,0,-h,C.muted,3);
 body+=text(x+w,y+79,xlabel,28,C.muted,'end')+text(x,y-h-22,ylabel,28,C.muted);
 for(const v of xticks)body+=line(X(v),y,X(v),y+7,C.muted,2)+text(X(v),y+31,String(v),28,C.muted,'middle');
 for(const v of yticks)body+=line(x-6,Y(v),x,Y(v),C.muted,2)+text(x-13,Y(v)+9,String(v),28,C.muted,'end');
 return {body,X,Y,draw:(f,color=C.cyan,width=4,n=300)=>curve(v=>[X(v),Y(f(v))],xmin,xmax,n,color,width)};
}
function stripe(x,y,w,h,fn,min,max,normal=1){
 let s='';const n=150;
 for(let i=0;i<n;i++){const q=min+(max-min)*(i+.5)/n,v=Math.max(0,Math.min(1,fn(q)/normal)),g=Math.round(10+235*Math.sqrt(v));s+=`<rect x="${x}" y="${y+h*i/n}" width="${w}" height="${h/n+1}" fill="rgb(${g},${g},${g})"/>`;}
 return s+rect(x,y,w,h,C.muted);
}
function waveLine(x,y,w,a,cycles,phase,color=C.cyan){return curve(q=>[x+w*q,y-a*Math.sin(TAU*cycles*q-phase)],0,1,220,color,4);}
function diskAxis(x,y,r,theta,color=C.cyan){return circle(x,y,r,C.muted,'none')+line(x-r*Math.sin(theta),y+r*Math.cos(theta),x+r*Math.sin(theta),y-r*Math.cos(theta),color,7);}
function slitWall(x,y,height,holes){let s=rect(x,y,18,height,C.muted,C.muted);for(const [cy,a] of holes)s+=`<rect x="${x-3}" y="${cy-a/2}" width="24" height="${a}" fill="${C.bg}"/>`;return s;}

export const models={
 phase_superposition:spec({
  title:'相位差与合振幅',videoTitle:'相位差扫描与矢量合成',subtitle:'同方向、同频率；扫描相位差δ，A₁=1，A₂=0.65',
  observation_tasks:['追踪第二分相量转动时合相量的长度和指向。','将相量和与同一相位坐标上的合振动曲线对应。'],
  speech:'先预测：两个同频同向振动只改变相位差，合振幅会怎样变化？现在播放八秒参数扫描。青色分相量保持不变，黄色分相量转动，橙色合相量始终等于两者的矢量和。请把它的长度与右侧合振动曲线的振幅对应起来，再比较同相和反相两个端点。两分振幅并不相等，所以反相时也不完全抵消。图中的扫描量是相位差，不能将它当成一段相位差恒定的自由振动录像。',
  boundary:'线性叠加、同频同向。δ为逐次设定的参数，横轴τ为共同相位坐标。相量不是物体真实轨道。',sources:[src1('16-5-interference-of-waves')],
  render({u}){const d=PI*u,a=1,b=.65,rx=a+b*Math.cos(d),ry=b*Math.sin(d),R=Math.hypot(rx,ry),psi=Math.atan2(ry,rx),O=[340,500],S=210;
   let body=text(130,215,`δ = ${f3(d/PI)} π`,34,C.gold)+text(130,265,`合振幅 A = ${f3(R)}`,32,C.orange);
   body+=arrow(O[0],O[1],S*a,0,C.cyan,6)+arrow(O[0],O[1],S*b*Math.cos(d),-S*b*Math.sin(d),C.gold,6);
   body+=line(O[0]+S*a,O[1],O[0]+S*rx,O[1]-S*ry,C.muted,3,'8 8')+line(O[0]+S*b*Math.cos(d),O[1]-S*b*Math.sin(d),O[0]+S*rx,O[1]-S*ry,C.muted,3,'8 8');
   body+=arrow(O[0],O[1],S*rx,-S*ry,C.orange,7)+text(290,540,'O',30)+text(555,540,'A₁',30,C.cyan)+text(O[0]+S*b*Math.cos(d)-25,O[1]-S*b*Math.sin(d)-25,'A₂',30,C.gold)+text(130,690,'合相量始终由两分相量首尾相接得到',28,C.muted);
   const p=plot({x:890,y:650,w:560,h:360,xmin:0,xmax:TAU,ymin:-1.8,ymax:1.8,xlabel:'相位 τ / rad',ylabel:'位移 / 相对单位',xticks:[0,3.14,6.28],yticks:[-1,0,1]});
   body+=p.body+p.draw(q=>a*Math.cos(q),C.cyan,3)+p.draw(q=>b*Math.cos(q+d),C.gold,3)+p.draw(q=>a*Math.cos(q)+b*Math.cos(q+d),C.orange,6)+text(900,225,'青/金：分振动　橙：合振动',28,C.muted);
   return {body,data:{delta:d,A1:a,A2:b,resultantAmplitude:R,resultantPhase:psi,resultant:[rx,ry],invariants:{amplitudeLawResidual:R*R-a*a-b*b-2*a*b*Math.cos(d),waveformResidual:a*Math.cos(.4)+b*Math.cos(.4+d)-R*Math.cos(.4+psi)}}};}
 }),
 wave_direction:spec({
  title:'波形传播与质点振动',videoTitle:'行波向右传播，质点上下振动',subtitle:'y=0.20 sin(πx−0.85πt) m；波速0.85 m/s，标记质点x=3.00 m',
  observation_tasks:['跟踪黄色质点，区分其竖直运动和波形的水平传播。','把固定位置的运动与右侧位移—时间曲线对应。'],
  speech:'先预测：波形向右传播时，弦上的一个质点会不会跟着一直向右走？现在播放八秒行波模型。请盯住黄色标记，它的水平坐标始终是三米，只在平衡位置上下振动。再看向右推进的波峰，同一相位的位置在改变。右侧曲线记录固定质点的位移随时间变化。请分别说出波速和质点速度描述的对象。这里展示理想均匀弦的小振幅横波，画面截取有限区间，质点不会随波峰流到区间右端。',
  boundary:'无限均匀理想弦的一段，小振幅横波，忽略阻尼。演示的空间和时间尺度由所给方程定义，波形不是介质流动。',sources:[src1('16-1-traveling-waves'),src1('16-2-mathematics-of-waves')],
  render({t}){const A=.2,k=PI,w=.85*PI,c=.85,x0=3,y=A*Math.sin(k*x0-w*t),vy=-A*w*Math.cos(k*x0-w*t),X=x=>140+88*x,Y=v=>440-500*v;
   let body=arrow(170,230,420,0,C.cyan,6)+text(170,205,'波形传播：c = +0.85 m/s',32,C.cyan)+line(140,440,844,440,C.muted,3);
   body+=curve(x=>[X(x),Y(A*Math.sin(k*x-w*t))],0,8,300,C.cyan,5);
   for(let i=0;i<=32;i++){const x=i/4;body+=circle(X(x),Y(A*Math.sin(k*x-w*t)),5,C.fg);}
   body+=line(X(x0),300,X(x0),580,C.gold,2,'7 8')+circle(X(x0),Y(y),12,C.gold)+arrow(X(x0)+28,Y(y),0,-150*vy,C.orange,5);
   body+=text(140,650,`黄色质点：y = ${f3(y)} m`,31,C.gold)+text(140,700,`竖直速度 vᵧ = ${f3(vy)} m/s`,30,C.orange)+text(844,600,'x / m',28,C.muted,'end');
   const p=plot({x:1000,y:650,w:450,h:340,xmin:0,xmax:8,ymin:-.25,ymax:.25,xlabel:'时间 t / s',ylabel:'x=3 m处位移 / m',xticks:[0,4,8],yticks:[-.2,0,.2]});
   body+=p.body+p.draw(q=>A*Math.sin(k*x0-w*q),C.gold)+circle(p.X(t),p.Y(y),10,C.orange);
   return {body,data:{time:t,materialX:x0,displacement:y,particleVelocity:vy,waveSpeed:c,invariants:{waveEquationResidual:-w*w*y+c*c*k*k*y,dispersionResidual:w-c*k}}};}
 }),
 traveling_wave_energy:spec({
  title:'行波的局部能量',videoTitle:'弦质点运动与局部能量密度',subtitle:'μ=1 kg/m，F=0.7225 N；y=0.20 sin(πx−0.85πt) m',
  observation_tasks:['比较黄色质点经过波峰和平衡位置时的竖直速度。','同步比较动能密度、势能密度和总能量密度曲线。'],
  speech:'先预测：看到波峰位移最大，能否直接说那里瞬时能量也最大？现在播放八秒弦波模型。黄色标记固定在同一个水平位置，请观察它经过波峰和平衡位置时的速度。下方曲线由位移对时间和空间的导数计算，分别给出局部动能与势能密度，两条曲线重合，总能量是它们之和。请用速度和弦段斜率解释这一结果，不能只凭位移大小判断。模型采用小振幅均匀弦，图中能量单位是焦每米，并非整条弦的总能量。',
  boundary:'均匀理想弦、小振幅近似；uK=μyₜ²/2，uP=Fyₓ²/2。势能密度公式不适用于任意大形变弦。',sources:[src1('16-4-energy-and-power-of-a-wave')],
  render({t}){const A=.2,k=PI,w=.85*PI,mu=1,F=.7225,x0=3,q=k*x0-w*t,y=A*Math.sin(q),vt=-A*w*Math.cos(q),slope=A*k*Math.cos(q),eK=.5*mu*vt*vt,eP=.5*F*slope*slope,Emax=mu*A*A*w*w,X=x=>140+88*x,Y=v=>375-420*v;
   let body=line(140,375,844,375,C.muted,3)+curve(x=>[X(x),Y(A*Math.sin(k*x-w*t))],0,8,300,C.cyan,5)+circle(X(x0),Y(y),12,C.gold)+arrow(X(x0)+30,Y(y),0,-110*vt,C.orange,5);
   body+=text(140,230,'黄色质点水平坐标固定 x=3 m',31,C.gold)+text(960,230,`y = ${f3(y)} m`,31)+text(960,280,`vᵧ = ${f3(vt)} m/s`,31,C.orange)+text(960,330,`局部斜率 ∂y/∂x = ${f3(slope)}`,29);
   const p=plot({x:140,y:710,w:700,h:190,xmin:0,xmax:8,ymin:0,ymax:.45,xlabel:'位置 x / m',ylabel:'能量密度 / (J/m)',xticks:[0,4,8],yticks:[0,.2,.4]});
   body+=p.body+p.draw(x=>.5*Emax*sq(Math.cos(k*x-w*t)),C.gold,6)+p.draw(x=>.5*Emax*sq(Math.cos(k*x-w*t)),C.orange,2)+p.draw(x=>Emax*sq(Math.cos(k*x-w*t)),C.cyan,5)+line(p.X(x0),p.Y(0),p.X(x0),p.Y(.43),C.muted,2,'7 7');
   body+=text(965,470,`动能密度 uK = ${f3(eK)}`,30,C.gold)+text(965,525,`势能密度 uP = ${f3(eP)}`,30,C.orange)+text(965,580,`总密度 u = ${f3(eK+eP)}`,30,C.cyan)+text(965,680,'下方金、橙两曲线数值相同',28,C.muted);
   return {body,data:{time:t,y,particleVelocity:vt,slope,kineticDensity:eK,potentialDensity:eP,totalDensity:eK+eP,invariants:{equalDensitiesResidual:eK-eP,energyDensityResidual:eK+eP-Emax*sq(Math.cos(q)),waveSpeedResidual:Math.sqrt(F/mu)-w/k}}};}
 }),
 standing_wave_nodes:spec({
  title:'驻波的波节与波腹',videoTitle:'驻波质点振动与固定波节',subtitle:'两端固定的理想弦，L=6 m，n=3；y=0.40 sin(πx/2) cos(0.4πt) m',
  observation_tasks:['跟踪标出的波节，检查它们在整段动画中是否移动。','比较相邻波腹的振动相位，并观察全弦经过平衡位置的时刻。'],
  speech:'先预测：驻波的一幅图里恰好位移为零的位置，是否都能叫波节？现在播放八秒驻波模型。白色标记位于固定波节，黄色标记位于一个波腹。请持续观察，而不要只看某一帧。全弦经过平衡位置时，许多质点位移都为零，但只有那些始终不动的位置是波节。相邻两个波腹的振动方向相反。请把这个现象与空间振幅因子、共同时间因子对应起来。模型中的波形不整体向右平移，介质质点仍各自在固定位置附近振动。',
  boundary:'均匀理想弦、两端固定、小振幅、无阻尼的单一正常模。仅瞬时位移为零不足以判定波节。',sources:[src1('16-6-standing-waves-and-resonance')],
  render({t}){const k=PI/2,w=.4*PI,A=.4,y=x=>A*Math.sin(k*x)*Math.cos(w*t),v=x=>-A*w*Math.sin(k*x)*Math.sin(w*t),X=x=>150+215*x,Y=q=>430-280*q;
   let body=line(150,430,1440,430,C.muted,3)+curve(x=>[X(x),Y(y(x))],0,6,320,C.cyan,6);
   const nodes=[0,2,4,6];for(const x of nodes)body+=circle(X(x),430,10,C.white)+text(X(x),620,`${x} m`,29,C.white,'middle');
   for(const x of [1,3,5])body+=circle(X(x),Y(y(x)),9,C.gold)+arrow(X(x)+25,Y(y(x)),0,-120*v(x),C.orange,5);
   body+=text(150,215,'白点：固定波节',31,C.white)+text(800,215,'金点：相邻波腹反相振动',31,C.gold)+text(150,700,`波腹 x=1 m：y=${f3(y(1))} m，vᵧ=${f3(v(1))} m/s`,31,C.gold)+text(150,750,'空间节点不移动，瞬时零位移位置不等于全部波节',29,C.muted);
   return {body,data:{time:t,nodes,nodeDisplacements:nodes.map(y),antinodeDisplacements:[1,3,5].map(y),antinodeVelocities:[1,3,5].map(v),invariants:{nodeDisplacementResidual:Math.max(...nodes.map(x=>Math.abs(y(x)))),adjacentAntinodeResidual:y(1)+y(3),waveEquationResidual:-w*w*y(1)+.64*k*k*y(1)}}};}
 }),
 optical_coherence:spec({
  title:'相位差与条纹平均',videoTitle:'相位漂移与干涉条纹平均',subtitle:'参数扫描：等强光束的相位差δ；另计算均匀相位集合的强度平均',
  observation_tasks:['观察相位差改变时瞬时条纹怎样移动。','比较固定相位差条纹与均匀相位平均曲线，说明稳定条纹的条件。'],
  speech:'先预测：两束光颜色相同，是否足以得到长期稳定的干涉条纹？现在播放八秒相位扫描。左侧两束光的相位差逐次改变，观察屏上的瞬时条纹随之移动。右侧同时给出固定相位差曲线和均匀相位集合的平均强度。请比较两者的起伏，说明稳定条纹还需要怎样的相位关系。这里的平均由明确的相位样本计算，不能把它说成八秒钟实拍的光学记录，也不能把某一帧存在条纹误读为长期相干。',
  boundary:'等强、同偏振标量光场。δ是控制参数；平均取32个均匀相位，不是对实际噪声光源的精确时间模拟。',sources:[src3('3-1-youngs-double-slit-interference')],
  render({u}){const d=TAU*u,N=32,phases=Array.from({length:N},(_,j)=>TAU*j/N),z=phases.reduce((s,a)=>[s[0]+Math.cos(a)/N,s[1]+Math.sin(a)/N],[0,0]),I=q=>2+2*Math.cos(2*q+d),avg=q=>phases.reduce((s,a)=>s+(2+2*Math.cos(2*q+a))/N,0);
   let body=text(130,220,`相位差 δ=${f3(d/PI)} π`,32,C.gold)+text(130,275,'两路相干场的相位关系示意',29,C.muted);
   body+=waveLine(130,360,490,38,3,0,C.cyan)+waveLine(130,505,490,38,3,-d,C.gold)+text(130,320,'E₁',30,C.cyan)+text(130,465,'E₂',30,C.gold)+arrow(635,430,80,0,C.muted,4)+stripe(740,280,70,380,I,-PI,PI,4)+text(700,710,'瞬时条纹',30);
   const p=plot({x:950,y:670,w:500,h:350,xmin:-PI,xmax:PI,ymin:0,ymax:4.3,xlabel:'屏上相位坐标 η',ylabel:'I / 单束强度',xticks:[-3.14,0,3.14],yticks:[0,2,4]});
   body+=p.body+p.draw(q=>2+2*Math.cos(2*q),C.cyan,3)+p.draw(I,C.gold,5)+p.draw(avg,C.white,4)+text(950,210,'青：固定相位　金：当前相位',28,C.muted)+text(950,255,'白：32个均匀相位的平均',28,C.white);
   return {body,data:{delta:d,phaseSampleCount:N,complexDegreeOfCoherence:z,instantaneousIntensityAtCenter:I(0),phaseAverageIntensityAtCenter:avg(0),invariants:{phaseAverageResidual:avg(.37)-2,zeroCoherenceResidual:Math.hypot(...z)}}};}
 }),
 double_slit_block:spec({
  title:'遮住一缝后的光强分布',videoTitle:'一条缝逐渐衰减后的衍射图样',subtitle:'参数扫描：一缝振幅透射率b由1降至0；两缝均有有限宽度a',
  observation_tasks:['跟踪一条缝的透射率变化，比较屏上条纹的对比度。','在b=0时观察单缝衍射包络，并核对中央强度的变化。'],
  speech:'先预测：完全遮住一条缝以后，观察屏会不会只剩没有结构的亮斑？现在播放八秒扫描。两条缝宽度不变，其中一缝的振幅透射率逐步降到零。请同时看条纹对比度和中央强度。计算保留了每条有限宽度狭缝的衍射包络，所以最后留下单缝图样。右图以一条未衰减狭缝的中央强度为统一单位，没有把每帧峰值重新归一化。请区分两缝相干叠加与单缝本身的衍射，并说清模型中实际改变的参数。',
  boundary:'单色、相干、同偏振、远场标量模型，a/d=0.2。扫描的是整条缝的均匀振幅透射率，不等同于遮光片横向切掉部分缝宽。',sources:[src3('4-3-double-slit-diffraction'),src3('4-2-intensity-in-single-slit-diffraction')],
  render({u}){const b=1-u,I=q=>sq(sinc(.2*PI*q))*(1+b*b+2*b*Math.cos(TAU*q));
   let body=text(130,220,`振幅透射率 b=${f3(b)}`,32,C.gold)+slitWall(390,285,370,[[395,45],[535,45]])+circle(145,465,14,C.white)+line(160,465,390,395,C.cyan,3)+line(160,465,390,535,C.cyan,3)+line(410,395,740,465,C.cyan,3)+`<g opacity="${b}">`+line(410,535,740,465,C.gold,3)+'</g>';
   body+=`<rect x="378" y="510" width="44" height="50" fill="${C.bg}" opacity="${1-b}" stroke="${C.gold}" stroke-width="4"/>`+text(130,710,'第二缝均匀衰减，b=0时完全遮住',28,C.muted)+stripe(750,285,62,370,I,-6,6,4);
   const p=plot({x:960,y:690,w:500,h:370,xmin:-6,xmax:6,ymin:0,ymax:4.1,xlabel:'q=d sinθ / λ',ylabel:'I / 单缝中央强度',xticks:[-6,0,6],yticks:[0,1,4]});
   body+=p.body+p.draw(I,C.cyan,5,600)+p.draw(q=>sq(sinc(.2*PI*q))*(1+b)*(1+b),C.muted,2,400)+text(960,210,`中央强度=${f3(I(0))}`,32,C.cyan)+text(960,260,'灰线：有限缝宽的包络上界',28,C.muted);
   return {body,data:{amplitudeTransmission:b,centralIntensity:I(0),slitWidthOverSpacing:.2,visibility:2*b/(1+b*b),invariants:{centralInterferenceResidual:I(0)-sq(1+b),singleSlitLimitResidual:u===1?I(.37)-sq(sinc(.2*PI*.37)):0}}};}
 }),
 newton_rings:spec({
  title:'空气隙变化与牛顿环',videoTitle:'抬升透镜时反射牛顿环的变化',subtitle:'参数扫描：中心空气隙d₀/λ由0到0.5；一束反射发生π相变',
  observation_tasks:['跟踪中心明暗与环纹位置随中心空气隙变化的关系。','把反射光强径向曲线与对应半径处的环纹对应。'],
  speech:'先预测：平凸透镜与平板之间的中心空气隙增大时，反射牛顿环会怎样变化？现在播放八秒参数扫描。请持续看中心亮度和一条环纹的位置，再与右侧径向强度曲线比较。模型把空气膜厚度写成中心间隙加上随半径平方增加的一项，两束反射光还包含一次半波相变。接触时的暗中心由这些条件共同决定，不能直接推广到任意膜层和透射观察。剖面厚度经过夸大，环纹和曲线都来自同一薄膜干涉公式，并非真实相机读数。',
  boundary:'单色、近垂直入射、玻璃—空气—玻璃，近轴薄膜、等振幅两束反射近似，忽略多重反射与吸收。抬升透镜而非弹性压缩透镜。',sources:[src3('3-4-interference-in-thin-films')],
  render({u}){const g=.5*u,lambda=550e-9,R=1,rmax=Math.sqrt(6*R*lambda),I=r=>sq(Math.sin(2*PI*(g+r*r/(2*R*lambda))));let body='';
   for(let r=235;r>=1;r--){const v=I(r/235*rmax),c=Math.round(12+235*Math.sqrt(v));body+=`<circle cx="390" cy="465" r="${r}" fill="rgb(${c},${c},${c})"/>`;}
   body+=text(130,210,`d₀/λ = ${f3(g)}`,32,C.gold)+text(130,748,'单色反射环纹：径向强度由右图给出',28,C.muted);
   body+=line(900,350,1440,350,C.muted,4)+curve(x=>[x,350-70*g-35*sq((x-1170)/220)],950,1390,140,C.cyan,5)+text(900,210,'空气隙剖面（厚度夸大）',28,C.muted)+arrow(1170,350-70*g,0,70*g,C.gold,3)+text(1200,385,'d₀',28,C.gold);
   const p=plot({x:900,y:690,w:550,h:260,xmin:0,xmax:rmax*1000,ymin:0,ymax:1.08,xlabel:'半径 r / mm',ylabel:'归一化反射光强',xticks:[0,1,1.8],yticks:[0,1]});body+=p.body+p.draw(mm=>I(mm/1000),C.gold,5,400);
   return {body,data:{centerGapOverLambda:g,lambdaMeters:lambda,lensCurvatureMeters:R,centerIntensity:I(0),invariants:{centerPhaseResidual:I(0)-sq(Math.sin(TAU*g)),contactCenterResidual:u===0?I(0):0}}};}
 }),
 single_slit_width:spec({
  title:'缝宽与单缝衍射',videoTitle:'狭缝变窄时的宽度与光强',subtitle:'参数扫描：a/λ由12降至6；入射照度与观察条件不变',
  observation_tasks:['观察缝宽减半时第一对暗纹和中央明纹的角宽。','在统一强度标尺下比较中央峰值，区分宽度与亮度。'],
  speech:'先预测：狭缝变窄，中央明纹会怎样变化，亮度又会怎样变化？现在播放八秒缝宽扫描。入射照度与观察条件不变，只把缝宽从十二个波长减为六个波长。请追踪第一对暗纹的位置，并比较同一强度标尺下的中央峰值。曲线包含衍射因子，也保留了透光宽度改变带来的振幅尺度，因此没有把每帧最高点都改成一。请把明纹变宽与透射能量减少分开解释。这里采用远场单缝模型，几何开口只用于说明缝宽参数。',
  boundary:'单色均匀照明、夫琅禾费标量衍射，缝高和入射照度固定。a改变时中央强度按a²变化；不把逐帧归一化曲线用于亮度比较。',sources:[src3('4-2-intensity-in-single-slit-diffraction')],
  render({u}){const a=12-6*u,I=theta=>sq(a/12)*sq(sinc(PI*a*Math.sin(theta*PI/180))),th=deg(Math.asin(1/a));
   let body=text(130,210,`a/λ = ${f3(a)}`,32,C.gold)+slitWall(400,270,400,[[470,a*12]])+text(330,735,'狭缝宽度 a',30,C.gold);
   for(const x of [140,205,270,335])body+=line(x,330,x,610,C.cyan,3);
   body+=line(420,470,740,330,C.muted,3)+line(420,470,740,610,C.muted,3)+stripe(750,270,65,400,I,-20,20,1);
   const p=plot({x:960,y:690,w:500,h:350,xmin:-20,xmax:20,ymin:0,ymax:1.08,xlabel:'观察角 θ / 度',ylabel:'I / 初始中央强度',xticks:[-20,0,20],yticks:[0,.5,1]});
   body+=p.body+p.draw(I,C.cyan,5,600)+line(p.X(-th),p.Y(0),p.X(-th),p.Y(.9),C.gold,2,'6 8')+line(p.X(th),p.Y(0),p.X(th),p.Y(.9),C.gold,2,'6 8');
   body+=text(960,210,`中央角宽 = ${f3(2*th)}°`,31,C.gold)+text(960,260,`中央强度比 = ${f3(I(0))}`,31,C.cyan);
   return {body,data:{slitWidthOverLambda:a,firstMinimumAngleDegrees:th,centralAngularWidthDegrees:2*th,centralIntensityRelativeToInitial:I(0),invariants:{firstMinimumResidual:I(th),centralScalingResidual:I(0)-sq(a/12)}}};}
 }),
 grating_count:spec({
  title:'有效缝数与光栅主极大',videoTitle:'固定光栅常量时增加有效缝数',subtitle:'参数扫描：N=2到20；图中强度除以N²，真实峰值另列',
  observation_tasks:['在光栅常量不变时，比较主极大的位置与宽度。','结合另列的N²峰值，解释归一化曲线不能直接比较绝对亮度。'],
  speech:'先预测：保持缝距和单缝宽度不变，只增加有效缝数，主极大方向、宽度和峰值分别怎样变化？现在播放八秒缝数扫描。左侧开口数量增加，间距保持不变。右侧用有限缝宽包络乘上各缝相量和计算强度。为了看清峰宽，曲线除以当前缝数的平方，所以中央峰始终为一。请同时看旁边列出的真实中央峰值，它以单缝中央强度为单位。不要把归一化造成的等高误认为亮度没有变化，也不要认为总能量按缝数平方增加。',
  boundary:'单色、等幅同相照明、等间距有限宽狭缝，a/d=0.1。N为离散扫描参数。I/(N²I₁)仅比较峰形，总透射能量在同样照明下随有效开口数增加。',sources:[src3('4-4-diffraction-gratings'),src3('4-3-double-slit-diffraction')],
  render({u}){const N=2+Math.min(18,Math.floor(18*u+1e-9)),sum=q=>{let re=0,im=0;for(let j=0;j<N;j++){re+=Math.cos(TAU*j*q);im+=Math.sin(TAU*j*q);}return re*re+im*im;},I=q=>sq(sinc(.1*PI*q))*sum(q)/(N*N);
   let body=text(130,215,`有效缝数 N=${N}`,34,C.gold)+text(130,270,`真实中央峰值 Imax/I₁ = ${N*N}`,30,C.cyan)+rect(410,315,20,310,C.muted,C.muted);
   for(let j=0;j<N;j++){const y=470+(j-(N-1)/2)*12;body+=`<rect x="405" y="${y-2}" width="30" height="4" fill="${C.bg}"/>`+line(435,y,750,470,C.cyan,1.7);}
   for(const x of [155,220,285,350])body+=line(x,330,x,610,C.cyan,3);
   body+=text(130,720,'缝距 d 固定，增加被照亮的开口',29,C.muted)+stripe(760,315,55,310,I,-2.2,2.2,1);
   const p=plot({x:950,y:690,w:510,h:350,xmin:-2.2,xmax:2.2,ymin:0,ymax:1.08,xlabel:'q=d sinθ / λ',ylabel:'I / (N² I₁)',xticks:[-2,0,2],yticks:[0,1]});body+=p.body+p.draw(I,C.gold,5,1300)+text(950,215,'固定缝距，各缝同相条件为整数q',28,C.muted)+text(950,260,`中央首暗纹：|q|=1/N=${f3(1/N)}`,28,C.gold);
   return {body,data:{effectiveSlitCount:N,centralAbsolutePeakOverSingleSlit:N*N,normalizedCentralPeak:I(0),centralFirstZeroQ:1/N,invariants:{peakNormalizationResidual:I(0)-1,firstZeroResidual:I(1/N),principalDirectionResidual:Math.sin(PI)}}};}
 }),
 polarization_third:spec({
  title:'第三片偏振片的作用',videoTitle:'转动中间偏振片时的透射强度',subtitle:'自然光入射，首末透光轴正交；中间轴θ从0°转到90°',
  observation_tasks:['沿光路顺序判断各片之后的偏振方向与强度。','追踪最终强度随中间片角度的变化，核对45°附近的值。'],
  speech:'先预测：两片正交偏振片之间插入第三片，并转动它，是否可能透光？现在播放八秒角度扫描。图中圆面是各片透光轴的正视示意，按光路先后排列。自然光通过第一片后强度减半，后续每一片都根据当前入射偏振方向使用马吕斯定律。请逐段记录强度，再看下方最终透射率曲线。中间轴在四十五度时，两次投影都要计算。这里采用理想无吸收损耗以外的偏振片模型，不能把图上颜色当作实际光强计读数。',
  boundary:'理想线偏振片、自然光入射、各片只保留轴向电场。三圆为透光轴正视图，传播方向垂直片面。忽略反射、有限消光比等非理想效应。',sources:[src3('1-7-polarization')],
  render({u}){const th=PI/2*u,I1=.5,I2=I1*sq(Math.cos(th)),I3=I2*sq(Math.sin(th)),coords=[300,760,1220];let body='';
   for(let i=0;i<3;i++)body+=diskAxis(coords[i],370,100,[0,th,PI/2][i],i===1?C.gold:C.cyan)+text(coords[i],530,['第一片 0°',`中间片 ${f3(deg(th))}°`,'末片 90°'][i],30,i===1?C.gold:C.cyan,'middle');
   body+=text(130,210,'各片透光轴的正视示意，按光路顺序排列',30,C.muted)+arrow(440,575,160,0,C.muted,4)+arrow(900,575,160,0,C.muted,4)+text(130,625,'I₁/I₀=0.500',29)+text(600,625,`I₂/I₀=${f3(I2)}`,29,C.gold)+text(1120,625,`I₃/I₀=${f3(I3)}`,29,C.cyan);
   const p=plot({x:200,y:710,w:900,h:70,xmin:0,xmax:90,ymin:0,ymax:.14,xlabel:'中间片角度 θ / 度',ylabel:'',xticks:[0,45,90],yticks:[0,.125]});body+=p.body+p.draw(q=>.125*sq(Math.sin(2*q*PI/180)),C.gold,5)+circle(p.X(deg(th)),p.Y(I3),10,C.cyan)+text(1190,665,'最终透射率 I₃/I₀',28,C.muted)+text(1190,710,'最大透射率',28,C.muted)+text(1190,750,'1/8 = 0.125',30,C.gold);
   return {body,data:{middleAxisRadians:th,intensities:[1,I1,I2,I3],invariants:{malusChainResidual:I3-.5*sq(Math.cos(th))*sq(Math.sin(th)),finalFormulaResidual:I3-.125*sq(Math.sin(2*th)),withinPhysicalRange:I3>=-1e-12&&I3<=.125+1e-12}}};}
 }),
 photoelectric:spec({
  title:'光电效应的阈频与动能',videoTitle:'改变光频率时的光电子最大动能',subtitle:'参数扫描：ν/ν₀从0.60到2.40；设定逸出功Φ=2.00 eV',
  observation_tasks:['记录跨过阈频前后是否出现光电子。','将发射电子的最大初动能与入射光子能量、逸出功相核对。'],
  speech:'先预测：同一金属受到越来越高频率的光照射时，光电子何时开始出现？现在播放八秒频率扫描。逸出功固定为二电子伏特，阈频由逸出功除以普朗克常量确定。阈频以下不发射，超过阈频后，最大初动能等于光子能量减去逸出功。请把电子箭头与右侧直线上的当前点对应，并区分电子运动方向和约定电流方向。图中只展示最大初动能，电子点不代表真实显微影像，收集电路的加速过程也没有纳入这个模型。',
  boundary:'固定金属表面与逸出功，单光子光电效应。Kmax为出射瞬间最大初动能。金属晶格可吸收动量，不能当作自由电子完整吸收一个光子的模型。无发射时遏止电压不定义。',sources:[src3('6-2-photoelectric-effect')],
  render({u,phase}){const ratio=.6+1.8*u,phi=2,energy=phi*ratio,emits=ratio>=1,K=emits?energy-phi:null,stop=K;
   let body=text(130,215,`ν/ν₀=${f3(ratio)}，hν=${f3(energy)} eV`,31,C.gold)+rect(300,340,26,280,C.cyan,C.cyan)+text(225,675,'金属表面',30,C.cyan)+rect(760,340,18,280,C.muted,C.muted)+text(700,675,'收集极',30,C.muted);
   body+=waveLine(130,280,170,20,2.6*ratio,phase,C.gold)+arrow(240,295,75,80,C.gold,4)+text(130,735,'金色：入射光　青色：光电子运动',28,C.muted);
   if(emits&&K>1e-9){const travel=(phase/TAU*3)%1;body+=arrow(355,470,270*Math.sqrt(K/2.8),0,C.cyan,5)+circle(350+360*travel,470,10,C.cyan)+text(470,425,'e⁻',34,C.cyan);}else body+=text(390,470,'未发射光电子',31,C.orange);
   const p=plot({x:980,y:680,w:470,h:340,xmin:.6,xmax:2.4,ymin:0,ymax:3.1,xlabel:'频率比 ν/ν₀',ylabel:'Kmax / eV',xticks:[.6,1,2.4],yticks:[0,1,2,3]});body+=p.body+curve(q=>[p.X(q),p.Y(phi*(q-1))],1,2.4,180,C.muted,3)+(emits?circle(p.X(ratio),p.Y(K),11,C.cyan):line(p.X(ratio),p.Y(0)-10,p.X(ratio),p.Y(0)+10,C.orange,5))+line(p.X(1),p.Y(0),p.X(1),p.Y(3),C.gold,2,'7 8')+text(980,215,emits?`最大初动能=${f3(K)} eV`:'未发射：Kmax无定义',30,C.cyan)+text(980,265,emits?`遏止电压大小=${f3(stop)} V`:'无发射：遏止电压不定义',28,C.muted);
   return {body,data:{frequencyOverThreshold:ratio,workFunctionEV:phi,photonEnergyEV:energy,emits,maximumKineticEV:K,stoppingPotentialMagnitudeV:stop,invariants:{photoelectricEnergyResidual:emits?energy-phi-K:0,noSubthresholdEmission:ratio>=1||!emits,stoppingRelationResidual:emits?stop-K:0}}};}
 }),
 compton_scattering:spec({
  title:'康普顿散射的能量与动量',videoTitle:'散射角变化时的光子与反冲电子',subtitle:'参数扫描：入射光子E₀=0.80 mₑc²；靶电子初始静止',
  observation_tasks:['以入射延长线为基准跟踪光子散射角，区分电子反冲方向。','同时核对散射光子能量、电子动能与二维动量守恒。'],
  speech:'先预测：入射光子能量不变时，散射角增大，散射光子和反冲电子的能量怎样分配？现在播放八秒角度扫描。金色箭头表示散射光子，青色箭头表示电子反冲，角度始终以入射延长线为基准。右侧数值按相对论能量和二维动量守恒同步计算。请检查光子损失的能量是否等于电子增加的动能，再比较两方向动量分量。箭头表示动量方向与相对大小，不是可见的光子轨迹，也不能把电子反冲角代入光子的散射角公式。',
  boundary:'自由、初始静止电子的单次康普顿散射，忽略束缚能。光子E=pc，电子采用相对论能量—动量关系。此为散射角参数扫描，不是同一粒子连续拐弯的轨迹。',sources:[src3('6-3-the-compton-effect')],
  render({u}){const theta=(20+115*u)*PI/180,e0=.8,e=e0/(1+e0*(1-Math.cos(theta))),K=e0-e,px=e0-e*Math.cos(theta),py=-e*Math.sin(theta),pe=Math.hypot(px,py),gamma=Math.sqrt(1+pe*pe),S=340,O=[470,450],lambda0=1/e0,lambda=1/e;
   let body=arrow(O[0]-S*e0,O[1],S*e0,0,C.white,6)+line(470,450,820,450,C.muted,2,'9 9')+circle(...O,10,C.fg)+arrow(...O,S*e*Math.cos(theta),-S*e*Math.sin(theta),C.gold,7)+arrow(...O,S*px,-S*py,C.cyan,7);
   const arcR=95;body+=curve(a=>[O[0]+arcR*Math.cos(a),O[1]-arcR*Math.sin(a)],0,theta,60,C.orange,3)+text(610,330,`θ=${f3(deg(theta))}°`,31,C.orange)+text(130,400,'入射光子',30,C.white)+text(160,220,'金：散射光子　青：反冲电子',29,C.muted);
   body+=text(130,650,`电子反冲角 |φ|=${f3(deg(Math.atan2(-py,px)))}°`,30,C.cyan)+text(130,710,'箭头长度按动量绘制，非粒子轨迹',29,C.muted);
   body+=text(930,220,`散射光子 E′/(mₑc²)=${f3(e)}`,31,C.gold)+text(930,275,`电子动能 K/(mₑc²)=${f3(K)}`,31,C.cyan)+text(930,330,`电子总能量 γmₑc²，γ=${f3(gamma)}`,29,C.muted);
   const p=plot({x:950,y:690,w:500,h:275,xmin:0,xmax:180,ymin:0,ymax:1.05,xlabel:'光子散射角 θ / 度',ylabel:'散射光子能量 E′/E₀',xticks:[0,90,180],yticks:[0,.5,1]});body+=p.body+p.draw(d=>1/(1+e0*(1-Math.cos(d*PI/180))),C.gold,5)+circle(p.X(deg(theta)),p.Y(e/e0),10,C.cyan);
   return {body,data:{photonScatterAngleRadians:theta,incidentPhotonEnergyMC2:e0,scatteredPhotonEnergyMC2:e,electronKineticMC2:K,electronGamma:gamma,electronMomentumMC:[px,py],scatteredPhotonMomentumMC:[e*Math.cos(theta),e*Math.sin(theta)],lambdaOverComptonWavelength:lambda,invariants:{energyResidual:e0+1-e-gamma,pxResidual:e0-e*Math.cos(theta)-px,pyResidual:-e*Math.sin(theta)-py,electronMassShellResidual:sq(1+K)-1-pe*pe,comptonShiftResidual:lambda-lambda0-(1-Math.cos(theta))}}};}
 })
};

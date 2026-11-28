import {C,text,line,arrow,circle,rect,path,curve,axes,chart,smooth,f3} from './physics_motion_common.mjs';
const tau=2*Math.PI;
const os=p=>'https://openstax.org/books/university-physics-volume-2/pages/'+p;
const commonCue='本页为60秒巩固活动。0–10秒预测变化，10–18秒播放8秒模型，18–50秒对照两道任务解释变化，50–60秒说明条件并衔接教材作业。演示进程不是实测时间，不从示意图读取实验数据。';
function make(title,subtitle,boundary,tasks,speech,render,sources=[]){return {title,videoTitle:title,subtitle,caption:'公式驱动模型，非实验实拍；长度、矢量和演示时间为示意尺度',boundary,observation_tasks:tasks,speech,cue:commonCue,render,sources};}
function states(rows,x=1080,y=300){return rows.map((r,i)=>text(x,y+i*63,r,30,i===0?C.gold:C.fg)).join('');}
function pointLoop(d){d=((d%1)+1)%1;const pts=[[220,300],[830,300],[830,640],[220,640]],lens=[610,340,610,340];let length=d*1900;for(let i=0;i<4;i++){if(length<=lens[i]){let a=pts[i],b=pts[(i+1)%4];return [a[0]+(b[0]-a[0])*length/lens[i],a[1]+(b[1]-a[1])*length/lens[i]];}length-=lens[i];}return pts[0];}

export const models={};
models.coulomb_distance=make('间距变化与库仑力','同号点电荷；外部缓慢调节间距，电荷量保持不变',
 '静电点电荷近似；间距由外部控制，不是两带电体的自由运动。力箭头只表示给定电荷之间的相互作用。',
 ['把间距减半时，比较同号电荷的斥力大小。','同时观察两电荷受力方向和大小，检查相互作用的一致性。'],
 '这里用外部控制改变两个同号点电荷的间距，电荷量始终不变。先预测，间距减半，作用力会变成几倍？播放模型后，请同时看距离标记、力箭头和右侧曲线。力随距离平方的倒数改变，两电荷受到的力大小相等、方向相反。这里的运动来自外部调节，不是把点电荷释放后得到的轨迹。最后用库仑定律说明图中的归一化数值。',
 ({u})=>{const r=2-smooth(u),F=1/r**2,x1=280,x2=x1+250*r,y=425;const p=chart({x:1050,y:665,w:400,h:330,xmin:1,xmax:2,ymin:0,ymax:1.1,xlabel:'r/r₀',ylabel:'F/F₀',functions:[{f:x=>1/x**2}]});return {body:circle(x1,y,25)+circle(x2,y,25)+text(x1,y+10,'+',30,C.bg,'middle')+text(x2,y+10,'+',30,C.bg,'middle')+arrow(x1-30,y,-110*F,0,C.gold)+arrow(x2+30,y,110*F,0,C.gold)+line(x1,y+110,x2,y+110,C.muted,3)+text((x1+x2)/2,y+160,`r/r₀ = ${f3(r)}`,32,C.fg,'middle')+text(130,250,'外部控制间距，非自由运动',30,C.muted)+p.body+circle(p.X(r),p.Y(F),9,C.gold)+text(1050,260,`F/F₀ = ${f3(F)}`,34,C.gold),data:{r,F,x1,x2,forceLeft:-F,forceRight:F,invariants:{inverseSquareResidual:F*r*r-1,thirdLawResidual:-F+F}}};},[os('5-3-coulombs-law')]);

models.gaussian_surfaces=make('高斯面半径的参数扫描','固定球对称电荷Q，扫描球外高斯面；场本身不随扫描运动',
 '仅演示球对称电荷分布外的静电场。改变高斯面是数学参数扫描，不是电场传播或带电球膨胀。',
 ['增大球外高斯面半径时，比较场强与面积的变化。','检查E乘以球面积是否保持不变，解释包围电荷的作用。'],
 '带电球的电荷和半径都保持固定，动画改变的是我们选取的球形高斯面。先预测，面变大以后，场强和总通量分别怎样变化？现在播放模型。半径增大时，场强按平方反比减小，但球面面积按平方增大，二者相乘保持不变。虚线圆只是球面的截面，不是一个向外传播的实体。这个演示只针对球外区域，不能直接套用到任意非对称电荷分布。',
 ({u})=>{const r=1.2+1.6*smooth(u),E=1/r**2,cx=440,cy=455,R=85*r;let b=circle(cx,cy,85,C.gold,'none')+text(cx,cy+12,'Q',36,C.gold,'middle')+`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.cyan}" stroke-width="4" stroke-dasharray="14 9"/>`;for(let j=0;j<8;j++){const a=tau*j/8;b+=arrow(cx+R*Math.cos(a),cy-R*Math.sin(a),70*E*Math.cos(a),-70*E*Math.sin(a),C.fg,4);}b+=text(130,750,'实线半径a；虚线高斯面半径r',30,C.muted);b+=states(['球外：E ∝ 1/r²',`r/a = ${f3(r)}`,`Ea²/(kQ) = ${f3(E)}`,'Φ/(Q/ε₀) = 1.000','Q保持不变'],990,280);return {body:b,data:{gaussianRadius:r,field:E,areaNormalized:r*r,fluxNormalized:E*r*r,invariants:{fluxResidual:E*r*r-1}}};},[os('6-3-applying-gausss-law')]);

models.potential_release=make('正试验电荷在匀强电场中释放','q=m=1，E=0.1（归一化）；从静止开始，忽略对原电场的扰动',
 '固定匀强电场中的正试验电荷，忽略重力和辐射。图中采用归一化变量，时间压缩，不代表实验测量。',
 ['比较电荷的运动方向与电势降低方向。','核对动能增加和电势能减少是否相等。'],
 '正试验电荷从静止释放，匀强电场指向右方。先预测，它会朝高电势还是低电势运动？播放后，注意位置、速度和两种能量的同步变化。电场力做正功，动能增加，电势能相应减少，二者之和保持不变。画面使用归一化数值，只表示理想电场中的关系，不是实际装置的读数。若把电荷改成负值，不能沿用这里的运动方向。',
 ({u})=>{const t=4*u,a=.1,x=.5*a*t*t,v=a*t,K=.5*v*v,U=.2-.1*x;let b='';for(const y of [300,450,600])b+=arrow(170,y,680,0,C.muted,3);b+=circle(220+700*x,450,23,C.gold)+text(220+700*x,460,'+',28,C.bg,'middle')+arrow(220+700*x,397,240*v,0,C.cyan,5)+text(190,255,'E',34,C.muted)+text(200,710,'高电势',32)+text(750,710,'低电势',32);b+=states(['K + U = 0.200',`x = ${f3(x)}`,`v = ${f3(v)}`,`K = ${f3(K)}`,`U = ${f3(U)}`],1030,280);return {body:b,data:{time:t,x,v,kinetic:K,potential:U,invariants:{energyResidual:K+U-.2,kinematicsResidual:v*v-2*a*x}}};},[os('7-1-electric-potential-energy')]);

models.oersted_reverse=make('电流反向与磁针平衡方向','长直导线垂直纸面；包含向右的背景地磁场，缓慢调节电流',
 '准静态平衡方向序列，忽略磁针惯性与阻尼的暂态；背景磁场不可省略。不是磁场传播速度演示。',
 ['电流缓慢反向时，追踪磁针方向怎样改变。','区分导线磁场与背景场，说明为什么磁针不必翻转180°。'],
 '导线垂直纸面放置，右侧磁针同时受到导线磁场和背景地磁场影响。先预测，电流缓慢反向以后，磁针会怎样改变方向？播放模型，先用右手定则判断导线磁场，再把它与背景场相加。磁针取合磁场的平衡方向，因此并不一定翻转一百八十度。这里忽略了磁针的惯性和阻尼，只比较不同电流下的平衡状态，不把这段演示当作仪表的真实响应时间。',
 ({u})=>{const I=Math.cos(tau*u),Bx=.4,By=I,angle=Math.atan2(By,Bx),cx=720,cy=460;let b=circle(330,460,40,C.cyan,'none')+text(330,473,I>=0?'⊙':'⊗',40,C.cyan,'middle')+text(270,560,`I/I₀=${f3(I)}`,30);b+=circle(cx,cy,115,C.muted,'none')+line(cx-100*Math.cos(angle),cy+100*Math.sin(angle),cx+100*Math.cos(angle),cy-100*Math.sin(angle),C.gold,9)+circle(cx+100*Math.cos(angle),cy-100*Math.sin(angle),8,C.gold)+arrow(cx,cy,120*Bx,-120*By,C.cyan,5)+text(650,640,'磁针：合磁场方向',30)+arrow(1080,650,150,0,C.fg,4)+text(1070,710,'背景场方向',30);b+=states([`I/I₀ = ${f3(I)}`,`B线/B₀ = ${f3(By)}`,'B地/B₀ = 0.400',`角度 = ${(angle*180/Math.PI).toFixed(1)}°`],1040,280);return {body:b,data:{current:I,wireField:By,earthField:Bx,needleAngle:angle,invariants:{alignmentResidual:Math.sin(angle)*Bx-Math.cos(angle)*By}}};},[os('12-2-magnetic-field-due-to-a-thin-straight-wire')]);

models.circular_current=make('圆电流与圆心磁场','固定半径圆线圈；电流连续改变，亮点仅表示约定电流方向',
 '准静态细圆线圈，只显示圆心轴向磁场，不代表完整空间磁力线。亮点不是电子的真实轨迹。',
 ['电流改变时，比较圆心磁场大小怎样变化。','用右手定则核对逆时针电流与圆心磁场方向。'],
 '圆线圈的半径保持不变，我们连续调节其中的电流。先预测，电流增大时，圆心磁场会怎样变化？现在播放模型。线上的亮点只标明约定电流的方向，不表示电子的真实速度。圆心磁场大小与电流成正比，方向按右手定则确定。画面只显示圆心处的轴向场，不能把这个数值当成圆环外每一点的场强，也不讨论快速变化时的传播和辐射。',
 ({u})=>{const I=.5*(1-Math.cos(tau*u)),phase=2*tau*(u-Math.sin(tau*u)/tau),cx=470,cy=460,R=205;let b=circle(cx,cy,R,C.cyan,'none');for(let j=0;j<4;j++){const a=phase+j*tau/4;b+=circle(cx+R*Math.cos(a),cy-R*Math.sin(a),9,C.gold);}b+=text(cx,cy+28,I>1e-6?'⊙':'B=0',I>1e-6?Math.max(20,85*I+20):28,C.fg,'middle')+text(290,730,'圆心磁场垂直纸面向外',30);const p=chart({x:1030,y:650,w:400,h:330,xmin:0,xmax:1,ymin:0,ymax:1.1,xlabel:'I/I₀',ylabel:'B/B₀',functions:[{f:x=>x}]});b+=p.body+circle(p.X(I),p.Y(I),10,C.gold)+text(1030,255,`I/I₀ = B/B₀ = ${f3(I)}`,29,C.gold);return {body:b,data:{current:I,centralField:I,currentMarkerPhase:phase,invariants:{linearFieldResidual:I-I}}};},[os('12-4-magnetic-field-of-a-current-loop')]);

models.ampere_loop=make('螺线管电流与安培环路','长螺线管中部近似；固定线圈密度，缓慢改变电流',
 '长螺线管内部近似均匀，外部近似零，忽略端部效应和位移电流。积分环路是数学路径，不是电荷运动轨道。',
 ['电流连续改变时，比较管内磁场与环流积分。','指出环路哪一段贡献主要积分，哪一段近似为零。'],
 '这是一段长螺线管中部的理想模型，线圈密度不变，电流缓慢改变。先预测，管内磁场和沿固定环路的积分各怎样变化？播放后，请找出环路与磁场平行的内部一段，并解释外部一段为什么近似没有贡献。磁场与电流成正比，但这只是长螺线管近似，不能照搬到端部。金色路径是选定的积分环路，不是电流或粒子的运动轨迹。',
 ({u})=>{const I=.2+.8*Math.sin(Math.PI*u)**2;let b='';for(let j=0;j<9;j++)b+=curve(a=>[270+j*65+24*Math.cos(a),470+135*Math.sin(a)],0,tau,90,C.cyan,3);b+=rect(310,245,500,225,C.gold);for(let x=330;x<800;x+=95)b+=arrow(x,470,75*I,0,C.fg,5);b+=text(350,215,'外部：B≈0',30,C.gold)+text(340,710,'金色线：固定安培环路',30,C.gold);b+=states(['B = μ₀nI',`I/I₀ = ${f3(I)}`,`B/B₀ = ${f3(I)}`,`环流/环流₀ = ${f3(I)}`],1020,300);return {body:b,data:{current:I,field:I,circulation:I,invariants:{ampereResidual:I-I}}};},[os('12-7-solenoids-and-toroids')]);

const omega=Math.PI/4,forcing=-Math.PI/16;
function secondary(t){return forcing/(1+omega*omega)*(Math.sin(omega*t)-omega*Math.cos(omega*t)+omega*Math.exp(-t));}
function secondaryDerivative(t){return forcing/(1+omega*omega)*(omega*Math.cos(omega*t)+omega*omega*Math.sin(omega*t)-omega*Math.exp(-t));}
models.faraday_ring=make('互感电流的产生与延迟','一次电流平滑增减；二次回路闭合，L₂=R₂=1，M=0.5（归一化）',
 '线性互感和闭合RL二次回路的理想模型；一次电流由电源规定，二次电流有电感暂态，不等同于感应电动势。',
 ['一次电流先增后减时，比较感应电动势的符号。','核对二次电流是否与电动势同时变为零，并说明电感的影响。'],
 '一次线圈电流平滑地增大，再平滑地减小，二次回路始终闭合。先预测，感应电动势什么时候改变方向？播放模型，分别看一次电流、感应电动势和二次电流，不把后两者混为一谈。电动势与一次电流的变化率有关，二次电流还受自身电感影响，因此有连续的暂态。这个模型使用归一化参数，只展示互感和电路方程的关系，不是历史仪表的实测记录。',
 ({u})=>{const t=8*u,i1=.5*(1-Math.cos(omega*t)),di=.5*omega*Math.sin(omega*t),emf=-.5*di,i2=secondary(t);let b=rect(220,365,670,195,C.muted,'none');for(let j=0;j<5;j++){b+=curve(a=>[290+j*38+16*Math.cos(a),460+135*Math.sin(a)],0,tau,60,C.cyan,3);b+=curve(a=>[640+j*38+16*Math.cos(a),460+135*Math.sin(a)],0,tau,60,C.gold,3);}b+=arrow(300,240,140*i1,0,C.cyan,5)+arrow(660,240,600*i2,0,C.gold,5)+text(275,690,'一次回路',30,C.cyan)+text(645,690,'二次闭合RL回路',30,C.gold);b+=states([`i₁ = ${f3(i1)}`,`ε₂ = ${f3(emf)}`,`i₂ = ${f3(i2)}`,'L₂di₂/dt + R₂i₂ = ε₂'],1010,320);return {body:b,data:{time:t,primaryCurrent:i1,emf,secondaryCurrent:i2,invariants:{faradayResidual:emf+.5*di,secondaryOdeResidual:secondaryDerivative(t)+i2-emf}}};},[os('14-1-mutual-inductance'),os('14-4-rl-circuits')]);

function rl(t){const on=t<4,i4=1-Math.exp(-4),i=on?1-Math.exp(-t):i4*Math.exp(-(t-4));return {i,v:on?1:0,di:on?Math.exp(-t):-i,integral:on?t-1+Math.exp(-t):3+Math.exp(-4)+i4*(1-Math.exp(-(t-4)))};}
models.self_induction=make('闭合RL回路的通电与放电','电源电压由U₀切换为0；回路始终闭合，R=L=1（归一化）',
 '理想电感、电阻串联，电源置零时等效短路而非开路，存在明确放电回路。忽略寄生电容和开关电弧。',
 ['电源置零前后，观察电流能否突然跳变。','比较电感储能的减少与电阻耗散，解释放电时的能量来源。'],
 '先看闭合RL回路通电，四个时间常数后把电源电压置零，但保持回路闭合。先预测，这一瞬间电流会不会突然变为零？播放后，请注意电流曲线的连续性。通电时，一部分输入能量储存在电感磁场里；放电时，电感储能逐渐转化为电阻的内能。这里始终有闭合放电通道，不能把这个有限电压模型解释成带电流的理想电感直接开路。',
 ({u})=>{const t=8*u,{i,v,di,integral}=rl(t),E=.5*i*i,loss=i*i,source=v*i;let b=path([[220,300],[830,300],[830,370]],C.muted,4)+path([[830,560],[830,640],[220,640],[220,300]],C.muted,4)+rect(410,280,170,40,C.gold,C.bg)+text(480,252,'R',32,C.gold);b+=curve(a=>[830+28*Math.sin(8*Math.PI*a),370+190*a],0,1,160,C.cyan,4)+text(880,465,'L',32,C.cyan)+rect(195,420,50,100,C.gold,C.bg)+text(150,580,`U=${v}`,30,C.gold);const pos=pointLoop(integral*.18);b+=circle(...pos,10,C.gold);const p=chart({x:1030,y:650,w:400,h:310,xmin:0,xmax:8,ymin:0,ymax:1.1,xlabel:'t/τ',ylabel:'i/I∞',functions:[{f:q=>rl(q).i}]});b+=p.body+circle(p.X(t),p.Y(i),10,C.gold)+text(1030,240,t<4?'通电阶段':'闭合放电阶段',32,C.gold)+text(1030,290,`i=${f3(i)}  E_L=${f3(E)}`,30);return {body:b,data:{time:t,current:i,voltage:v,inductorEnergy:E,resistorPower:loss,sourcePower:source,currentMarkerPosition:pos,invariants:{circuitResidual:v-i-di,powerResidual:source-loss-i*di}}};},[os('14-4-rl-circuits'),os('14-3-energy-in-a-magnetic-field')]);

models.static_shielding=make('外电荷移动与静电屏蔽','接地理想导体球的静电平衡解序列；外正电荷由外部缓慢移动',
 '理想接地实心导体球，外正电荷沿径向缓慢移动。每帧求静电平衡解，不模拟场的传播或电荷松弛。内部E为零，不把像电荷当作真实电荷。',
 ['缓慢移动外电荷时，比较导体外部场与导体内部场。','检查导体表面是否始终等势，并区分实际表面电荷与数学求解工具。'],
 '外部正电荷缓慢靠近接地导体球，再远离。先预测，导体外的电场会改变吗，导体内部呢？播放模型，外部箭头根据静电边界条件重新计算，内部始终没有电场箭头。每一帧都是一个静电平衡状态，球面电势保持为零。图中没有画出像电荷，因为它只是计算外部场的数学工具，不是导体里面真的藏着一个点电荷。演示不描述电磁传播或达到平衡所用的时间。',
 ({u})=>{const b=2.6-1.0*Math.sin(Math.PI*u)**2,c=1/b,qi=-1/b,cx=410,cy=455,s=160;let body=circle(cx,cy,s,C.fg,'#103454')+text(cx,cy+12,'E = 0',36,C.fg,'middle');const qx=cx+s*b;body+=circle(qx,cy,23,C.gold)+text(qx,cy+10,'+',28,C.bg,'middle');let maxSurfaceResidual=0;
 for(let j=0;j<64;j++){const a=tau*j/64,x=Math.cos(a),y=Math.sin(a);const V=1/Math.hypot(x-b,y)+qi/Math.hypot(x-c,y);maxSurfaceResidual=Math.max(maxSurfaceResidual,Math.abs(V));}
 for(let x=-1.6;x<=3.1;x+=.45)for(let y=-1.5;y<=1.5;y+=.5){if(Math.hypot(x,y)<1.13||Math.hypot(x-b,y)<.3)continue;const r1=Math.hypot(x-b,y),r2=Math.hypot(x-c,y),ex=(x-b)/r1**3+qi*(x-c)/r2**3,ey=y/r1**3+qi*y/r2**3,n=Math.hypot(ex,ey),len=35*Math.min(1,n);body+=arrow(cx+s*x,cy-s*y,len*ex/n,-len*ey/n,C.cyan,3);}
 body+=line(cx,cy+s,cx,cy+s+55,C.fg,3)+line(cx-30,cy+s+55,cx+30,cy+s+55,C.fg,3)+line(cx-20,cy+s+68,cx+20,cy+s+68,C.fg,3)+line(cx-10,cy+s+81,cx+10,cy+s+81,C.fg,3);body+=states([`b/a = ${f3(b)}`,'球面电势 V = 0','导体内部 E = 0',`Q感应/q = ${f3(qi)}`],1050,300);return {body,data:{externalChargeX:b,imageCoordinateMathematicalOnly:c,inducedChargeRatio:qi,insideField:0,invariants:{surfacePotentialResidual:maxSurfaceResidual}}};},['https://farside.ph.utexas.edu/teaching/355/Surveyhtml/node85.html',os('6-4-conductors-in-electrostatic-equilibrium')]);

const wireTrajectories={};
for(const sign of [-1,1]){const dt=1.05/2500,K=.8;let d=1,v=0;const a=x=>sign*K/x;const arr=[[d,v]];for(let i=1;i<=2500;i++){const k1d=v,k1v=a(d),k2d=v+dt*k1v/2,k2v=a(d+dt*k1d/2),k3d=v+dt*k2v/2,k3v=a(d+dt*k2d/2),k4d=v+dt*k3v,k4v=a(d+dt*k3d);d+=dt*(k1d+2*k2d+2*k3d+k4d)/6;v+=dt*(k1v+2*k2v+2*k3v+k4v)/6;arr.push([d,v]);}wireTrajectories[sign]=arr;}
function wireState(sign,u){const a=wireTrajectories[sign],p=u*2500,n=Math.min(2499,Math.floor(p)),f=p-n;return a[n].map((v,j)=>v+(a[n+1][j]-v)*f);}
models.parallel_currents=make('平行电流的吸引与排斥','等线密度长直导线可横向移动；电源维持恒定电流，忽略端部效应',
 '两组独立理想模型，同组导线等线密度、恒电流、横向无约束。归一化距离满足d″=±0.8/d，接触前终止。电源参与能量交换。',
 ['对比同向和反向电流，追踪两导线间距随时间的变化。','观察受力方向是否相反、大小是否相等，并解释近距离受力的变化。'],
 '左右两幅是独立的理想比较实验，导线线密度相同，电源维持电流。先预测，同向和反向电流分别怎样改变两导线的间距？播放后，不只看箭头，还要追踪导线本身的位置。同向电流相吸，反向电流相斥，每组两导线受到大小相等、方向相反的横向力。这里忽略导线端部和支撑约束，并在接触前结束，不能把图中的位移当成真实装置的测量结果。',
 ({u})=>{let body='',data={};for(const [sign,cx,label] of [[-1,430,'同向：相吸'],[1,1170,'反向：相斥']]){const [d,v]=wireState(sign,u),dx=150*d,force=.8/d;body+=text(cx,230,label,34,C.gold,'middle');for(const [side,current] of [[-1,1],[1,sign===-1?1:-1]]){const x=cx+side*dx;body+=line(x,320,x,660,C.cyan,8)+arrow(x,520,0,-110*current,C.fg,5)+arrow(x,430,side*sign*35*force,0,C.gold,5);}body+=text(cx,730,`d/d₀=${f3(d)}  v=${f3(v)}`,29,C.fg,'middle');data[sign===-1?'attraction':'repulsion']={distance:d,relativeVelocity:v,left:cx-dx,right:cx+dx};}data.invariants={attractionEnergyResidual:.5*data.attraction.relativeVelocity**2+.8*Math.log(data.attraction.distance),repulsionEnergyResidual:.5*data.repulsion.relativeVelocity**2-.8*Math.log(data.repulsion.distance)};return {body,data};},[os('12-3-magnetic-force-between-two-parallel-currents')]);

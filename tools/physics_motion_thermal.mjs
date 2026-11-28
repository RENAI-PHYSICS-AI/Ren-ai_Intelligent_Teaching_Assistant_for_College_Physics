// Quantitative thermal models. Dots are explicitly illustrative projections;
// thermodynamic state variables are not inferred from a decorative animation.
import {C,text,line,arrow,circle,rect,path,curve,clamp,f3} from './physics_motion_common.mjs';

const dot=(x,y,r=8,col=C.cyan)=>circle(x,y,r,col);
const T=(x,y,s,size=30,col=C.fg,anchor='start')=>text(x,y,s,size,col,anchor);
const fill='#103454';
function fold(q,length){const z=((q%(2*length))+2*length)%(2*length);return z<=length?z:2*length-z;}
function samples(n,seed){
 let state=seed>>>0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296;};
 const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const result=Array.from({length:n},()=>({x:rand(),y:rand(),vx:normal(),vy:normal(),vz:normal(),angle:2*Math.PI*rand(),omega:normal()}));
 for(const key of ['vx','vy','vz','omega']){
  const mean=result.reduce((s,p)=>s+p[key],0)/n;
  const std=Math.sqrt(result.reduce((s,p)=>s+(p[key]-mean)**2,0)/n);
  for(const p of result)p[key]=(p[key]-mean)/std;
 }
 return result;
}
const sampleGas=samples(24,2026101801),sampleScan=samples(14,2026101802);
const sampleMono=samples(15,2026101803),sampleDi=samples(10,2026101804);

function chamber({x,y,w,h,particles,time,velocityScale=1,color=C.cyan,radius=8,bond=false}){
 const padding=bond?31:14;
 const points=[];let body=rect(x,y,w,h,C.muted,fill),bondResidual=0;
 for(const p of particles){
  const px=x+padding+fold(p.x*(w-2*padding)+p.vx*time*velocityScale,w-2*padding);
  const py=y+padding+fold(p.y*(h-2*padding)+p.vy*time*velocityScale,h-2*padding);
  if(bond){
   const angle=p.angle+p.omega*time*.8;
   const dx=18*Math.cos(angle),dy=18*Math.sin(angle);
   body+=line(px-dx,py-dy,px+dx,py+dy,color,5)+dot(px-dx,py-dy,7,color)+dot(px+dx,py+dy,7,color);
   bondResidual=Math.max(bondResidual,Math.abs(Math.hypot(2*dx,2*dy)-36));
  }else body+=dot(px,py,radius,color);
  points.push({x:px,y:py});
 }
 const boundaryResidual=Math.max(0,...points.flatMap(p=>[x+padding-p.x,p.x-(x+w-padding),y+padding-p.y,p.y-(y+h-padding)]));
 return {body,points,boundaryResidual,bondResidual};
}

const cue='播放前提出两项观察任务；播放 8 秒；播放后结合状态量与守恒关系讨论。';

function maxwell(v,temp){return Math.sqrt(2/Math.PI)*v*v/(temp**1.5)*Math.exp(-v*v/(2*temp));}

const gamma=5/3,cv=1/(gamma-1),th=1.5,tc=1,va=1,vb=2;
const factor=(th/tc)**(1/(gamma-1)),vc=vb*factor,vd=va*factor;
const qhCycle=th*Math.log(vb/va),qcCycle=tc*Math.log(vb/va),aCycle=qhCycle-qcCycle;
function engineState(u){
 const z=clamp(u)*4,leg=Math.min(3,Math.floor(z)),s=Math.min(1,z-leg);
 let v,temp,a,qh=0,qcout=0;
 if(leg===0){v=va*(vb/va)**s;temp=th;a=th*Math.log(v/va);qh=a;}
 if(leg===1){v=vb*(vc/vb)**s;temp=th*(vb/v)**(gamma-1);a=qhCycle+cv*(th-temp);qh=qhCycle;}
 if(leg===2){v=vc*(vd/vc)**s;temp=tc;qcout=-tc*Math.log(v/vc);a=qhCycle+cv*(th-tc)-qcout;qh=qhCycle;}
 if(leg===3){v=vd*(va/vd)**s;temp=tc*(vd/v)**(gamma-1);a=qhCycle+cv*(th-tc)-qcCycle+cv*(tc-temp);qh=qhCycle;qcout=qcCycle;}
 return {v,temp,p:temp/v,a,qh,qcout,leg};
}
function thermalCycleDrawing({u,t,reverse=false}){
 const state=engineState(reverse?1-clamp(u):u);
 const a=reverse?state.a-aCycle:state.a;
 const qh=reverse?state.qh-qhCycle:state.qh;
 const qcout=reverse?state.qcout-qcCycle:state.qcout;
 const deltaU=cv*(state.temp-th),energyResidual=(qh-qcout)-a-deltaU;
 const X=v=>150+v/4.3*600,Y=p=>630-p/1.8*390;
 let body=arrow(150,630,630,0,C.muted,3)+arrow(150,630,0,-390,C.muted,3);
 body+=T(460,710,'归一化体积 V / V₀',28,C.muted,'middle')+T(150,218,'p / p₀',28,C.muted);
 for(let tick=1;tick<=4;tick++)body+=line(X(tick),630,X(tick),640,C.muted,3)+T(X(tick),674,String(tick),28,C.muted,'middle');
 for(const tick of [.5,1,1.5])body+=line(140,Y(tick),150,Y(tick),C.muted,3)+T(130,Y(tick)+9,tick.toFixed(1),28,C.muted,'end');
 const colors=[C.orange,C.gold,C.cyan,C.fg];
 for(let k=0;k<4;k++)body+=curve(s=>{const z=engineState((k+s)/4);return [X(z.v),Y(z.p)];},0,1,80,colors[k],4);
 body+=dot(X(state.v),Y(state.p),11,C.white);
 const leg=reverse?3-state.leg:state.leg;
 const names=reverse?['绝热膨胀','冷端等温吸热','绝热压缩','热端等温放热']:['热端等温吸热','绝热膨胀','冷端等温放热','绝热压缩'];
 body+=T(340,212,`第 ${leg+1} 段：${names[leg]}`,30,colors[state.leg]);
 // The flow arrows are explicitly cycle-integrated net exchanges, not an
 // assertion that both reservoirs exchange heat on every instantaneous leg.
 body+=rect(890,205,445,65,C.orange,fill)+T(1112,249,'高温热源  Tₕ = 1.5',30,C.orange,'middle');
 body+=rect(890,650,445,65,C.cyan,fill)+T(1112,694,'低温热源  T𝒸 = 1.0',30,C.cyan,'middle');
 const px=930+80*state.v;
 body+=path([[1285,410],[925,410],[925,585],[1285,585]],C.muted,5);
 body+=rect(930,416,px-930,164,C.cyan,fill)+rect(px,405,15,184,C.white,C.white)+line(px+15,497,px+75,497,C.white,9);
 const tracer=chamber({x:940,y:428,w:px-950,h:138,particles:sampleScan.slice(0,7),time:t,velocityScale:20});
 // Retain only dots from the illustrative chamber, not a second boundary.
 body+=tracer.body.slice(tracer.body.indexOf('/>')+2);
 const amount1=reverse?qhCycle:qhCycle,amount2=qcCycle;
 const flowPhase=(u*9)%1;
 if(reverse){
  body+=arrow(1100,395,0,-95,C.orange,5)+arrow(1100,645,0,-45,C.cyan,5)+arrow(1480,500,-155,0,C.gold,5);
  body+=dot(1100,395-95*flowPhase,6,C.orange)+dot(1100,645-45*flowPhase,6,C.cyan)+dot(1480-155*flowPhase,500,6,C.gold);
 }else{
  body+=arrow(1100,290,0,95,C.orange,5)+arrow(1100,600,0,45,C.cyan,5)+arrow(1325,500,155,0,C.gold,5);
  body+=dot(1100,290+95*flowPhase,6,C.orange)+dot(1100,600+45*flowPhase,6,C.cyan)+dot(1325+155*flowPhase,500,6,C.gold);
 }
 body+=T(1160,330,`Qₕ = ${f3(amount1)}`,28,C.orange)+T(1160,635,`Q𝒸 = ${f3(amount2)}`,28,C.cyan);
 body+=T(1405,455,reverse?'净输入功':'净输出功',28,C.gold,'middle')+T(1405,548,f3(aCycle),28,C.gold,'middle');
 body+=T(890,750,'右侧箭头：每循环净交换量，不是瞬时热流',28,C.muted);
 body+=T(160,750,`ΔU = ${f3(deltaU)}；Q净 − A = ${f3((qh-qcout)-a)}`,28);
 return {body,state,data:{volume:state.v,temperature:state.temp,pressure:state.p,internalEnergy:cv*state.temp,
   cumulativeHeatFromHot:qh,cumulativeHeatToCold:qcout,cumulativeGasWork:a,deltaInternalEnergy:deltaU,
   cycleHeatHot:qhCycle,cycleHeatCold:qcCycle,cycleNetWork:aCycle,legIndex:leg,
   invariants:{energyBalanceResidual:energyResidual,idealGasResidual:state.p*state.v-state.temp,
    cycleEnergyResidual:qhCycle-qcCycle-aCycle,cycleVolumeClosureResidual:engineState(1).v-va,
    cycleTemperatureClosureResidual:engineState(1).temp-th}},footer:`状态：V = ${f3(state.v)}，T = ${f3(state.temp)}，p = ${f3(state.p)}；演示进程 ${(100*u).toFixed(1)}%`};
}

export const models={
 gas_temperature_mass:{
  title:'同温气体：轻重分子的运动',videoTitle:'同温气体：质量不同，典型速度不同',
  subtitle:'两种气体温度相同；质量比 1∶16；圆点为三维平动的二维投影示意',
  caption:'公式驱动模型，非实验实拍；不模拟粒子间碰撞，也不从二维轨迹反推三维温度',
  boundary:'固定温度与体积；无粒间碰撞的投影示意；速度样本三维二阶矩归一化；墙面反射只控制画面边界。',
  observation_tasks:['跟踪左右各一个粒子，比较其跨越容器的快慢。','比较典型速率与平均平动动能，二者是否都随质量增大？'],
  speech:'请先看两个容器，左边代表氢气，右边代表氧气，两边温度相同。播放八秒时，跟踪各一个粒子，比较它们跨越容器所需的时间，而不要只数碰撞次数。播放八秒。可以看到，轻分子的典型运动更快，但这不表示它的平均平动动能更大。同温条件下，两种分子的平均平动动能相同，均方根速率与分子质量的平方根成反比。这里的圆点只是三维运动的二维投影，不是对真实分子碰撞的逐次模拟。',cue,
  render({t,u}){
   const light=chamber({x:120,y:285,w:575,h:330,particles:sampleGas,time:t,velocityScale:70});
   const heavy=chamber({x:850,y:285,w:575,h:330,particles:sampleGas,time:t,velocityScale:17.5,color:C.gold});
   const z2=sampleGas.reduce((s,p)=>s+p.vx*p.vx+p.vy*p.vy+p.vz*p.vz,0)/sampleGas.length;
   const vLight=Math.sqrt(z2),vHeavy=vLight/4,energyLight=.5*z2,energyHeavy=.5*16*z2/16;
   const body=light.body+heavy.body+T(407,225,'氢气 H₂：m / m₀ = 1',32,C.cyan,'middle')+T(1137,225,'氧气 O₂：m / m₀ = 16',32,C.gold,'middle')
     +T(407,665,`v均方根 / v₀ = ${f3(vLight)}`,30,C.cyan,'middle')+T(1137,665,`v均方根 / v₀ = ${f3(vHeavy)}`,30,C.gold,'middle')
     +T(800,730,'同温：平均平动动能相同；轻分子的典型速率为重分子的 4 倍',30,C.fg,'middle');
   return {body,data:{massRatio:16,temperatureRatio:1,lightRmsSpeed:vLight,heavyRmsSpeed:vHeavy,
    lightMeanKineticEnergy:energyLight,heavyMeanKineticEnergy:energyHeavy,illustrativeProjection:true,
    trackedLightParticleX:light.points[0].x,trackedLightParticleY:light.points[0].y,
    trackedHeavyParticleX:heavy.points[0].x,trackedHeavyParticleY:heavy.points[0].y,
    invariants:{sameMeanEnergyResidual:energyLight-energyHeavy,rmsSpeedRatioResidual:vLight/vHeavy-4,
      equilibriumSampleSecondMomentResidual:z2-3,boundaryResidual:Math.max(light.boundaryResidual,heavy.boundaryResidual)}},footer:`T/T₀ = 1；每个分子的平均平动动能 = 3kBT/2；演示进程 ${(100*u).toFixed(1)}%`};
  }
 },
 speed_distribution:{
  title:'麦克斯韦速率分布',videoTitle:'速率分布：扫描不同平衡温度',
  subtitle:'同一种理想气体；T/T₀ 从 0.6 扫描到 1.8；这不是孤立气体自行升温的过程',
  caption:'曲线为三维麦克斯韦速率概率密度；右侧粒子仅为二维运动示意；非实验实拍',
  boundary:'每一帧代表一个指定温度的平衡态参数；不是微观碰撞仿真或真实加热轨迹；同一分子质量。',
  observation_tasks:['温度增大时，峰的位置和高度分别怎样变化？','比较最概然速率、平均速率和均方根速率的次序。'],
  speech:'这里不是给一个孤立容器偷偷加热，而是在比较同一种气体的不同平衡温度。请先预测：温度增大以后，曲线的峰会向哪边移动，峰高又会怎样变化？播放八秒。注意曲线整体向高速区域展开，但面积始终代表全部分子的概率，不能把峰高理解为总分子数。最概然速率、平均速率和均方根速率都随温度的平方根增加，却不是同一个量。右侧运动圆点只是帮助理解快慢，不用来反推这条解析分布。',cue,
  render({t,u}){
   const temp=.6+1.2*u,vp=Math.sqrt(2*temp),mean=Math.sqrt(8*temp/Math.PI),rms=Math.sqrt(3*temp);
   const X=v=>150+v/6*780,Y=f=>650-f*410;
   let body=arrow(150,650,800,0,C.muted,3)+arrow(150,650,0,-400,C.muted,3)
    +T(90,225,'概率密度',30,C.muted)+T(540,728,'v / √(kBT₀/m)',30,C.muted,'middle')
    +curve(v=>[X(v),Y(maxwell(v,1))],0,6,240,C.muted,3)
    +curve(v=>[X(v),Y(maxwell(v,temp))],0,6,240,C.cyan,6);
   for(let k=0;k<=6;k++)body+=line(X(k),650,X(k),660,C.muted,3)+T(X(k),695,String(k),28,C.muted,'middle');
   body+=line(X(vp),650,X(vp),Y(maxwell(vp,temp)),C.gold,3,'8 8')+dot(X(vp),Y(maxwell(vp,temp)),8,C.gold);
   body+=T(1040,225,'当前平衡态参数',32,C.gold)+T(1040,295,`T/T₀ = ${f3(temp)}`,32)
    +T(1040,355,`最概然速率：${f3(vp)}`,30,C.gold)+T(1040,410,`平均速率：${f3(mean)}`,30)
    +T(1040,465,`均方根速率：${f3(rms)}`,30,C.cyan);
   const integral=(2/(3*.15))*(temp**1.5-.6**1.5);
   const gas=chamber({x:1040,y:505,w:400,h:160,particles:sampleScan,time:integral,velocityScale:35});
   body+=gas.body+T(1040,720,'灰线：T/T₀ = 1',28,C.muted);
   return {body,data:{temperatureRatio:temp,mostProbableSpeed:vp,meanSpeed:mean,rmsSpeed:rms,
    parameterScanNotThermodynamicTrajectory:true,invariants:{mostProbableSpeedResidual:vp*vp-2*temp,
     meanSpeedResidual:mean*mean-8*temp/Math.PI,rmsSpeedResidual:rms*rms-3*temp,
     speedOrdering:vp<mean&&mean<rms,boundaryResidual:gas.boundaryResidual}},footer:`∫₀∞ f(v)dv = 1；相同分子质量；演示进程 ${(100*u).toFixed(1)}%`};
  }
 },
 joule_stirring:{
  title:'焦耳桨轮与功热转换',videoTitle:'焦耳桨轮：机械功转化为内能',
  subtitle:'重物准稳速下降；忽略散热；初末机械动能相同；总热容含液体与容器',
  caption:'宏观能量模型，非实验实拍；叶片与液体流动为装置示意，不是流体数值模拟',
  boundary:'M=2kg，g=9.8m/s²，下降1m，总热容100J/K；初末机械动能相同；无环境热损失；温升从能量平衡计算。',
  observation_tasks:['比较重物下降、传动轴转动与温升的同步关系。','核对重力势能减少量是否等于体系内能增加量。'],
  speech:'请把研究对象选为液体和量热器，先问重物减少的重力势能去了哪里。这个模型取准稳速下降，忽略向环境散热，并比较机械动能相同的初末状态。播放八秒。重物下降时，绳通过传动机构带动桨叶，液体和容器的内能逐渐增加，温度随之上升。右侧把重力做功和内能增加量并排显示，可以逐时核对两者。温升必须使用整个体系的总热容，而不能只算液体。水中圆点仅示意搅动，不承担温度测量或流体模拟的作用。',cue,
  render({u,t}){
   const h=clamp(u),mass=2,g=9.8,heatCapacity=100,work=mass*g*h,deltaT=work/heatCapacity,theta=h/.04;
   let body=rect(180,365,600,325,C.muted,'none')+rect(185,445,590,240,C.cyan,fill)
    +line(450,245,450,620,C.white,7)+`<ellipse cx="450" cy="245" rx="65" ry="20" fill="${fill}" stroke="${C.white}" stroke-width="4"/>`
    +dot(450+55*Math.cos(theta),245+15*Math.sin(theta),6,C.gold)
    +circle(925,245,20,C.muted,fill)+path([[450,225],[925,225],[939,231],[945,245],[945,300+260*h]],C.white,4)
    +rect(908,300+260*h,74,75,C.gold,fill)+T(1005,347+260*h,'M',32,C.gold);
   const dx=140*Math.cos(theta),dy=22*Math.sin(theta);
   body+=line(450-dx,570-dy,450+dx,570+dy,C.white,9)+dot(450,570,11,C.white)
    +`<ellipse cx="${450-dx}" cy="${570-dy}" rx="26" ry="10" fill="${C.cyan}"/><ellipse cx="${450+dx}" cy="${570+dy}" rx="26" ry="10" fill="${C.cyan}"/>`;
   for(let k=0;k<10;k++){const a=theta*.6+k*2*Math.PI/10;body+=dot(450+(110+12*k)*Math.cos(a),560+(35+3*k)*Math.sin(a),5,C.cyan);}
   body+=T(180,295,'绝热量热器与桨叶',32,C.cyan)+T(1080,240,'能量与温度',32,C.gold)
    +T(1080,310,'M = 2 kg',30)+T(1080,370,`h = ${f3(h)} m`,30)
    +T(1080,430,`Mgh = ${f3(work)} J`,30,C.gold)+T(1080,490,`ΔU = ${f3(work)} J`,30,C.cyan)
    +T(1080,550,`T = ${(20+deltaT).toFixed(3)} °C`,30)+T(1080,620,'C总 = 100 J/K',30)
    +T(180,750,'初末机械动能相同：Mgh = ΔU = C总 ΔT',30);
   return {body,data:{heightDroppedMetres:h,pulleyAngleRadians:theta,gravityWorkJoules:work,
    internalEnergyIncreaseJoules:heatCapacity*deltaT,temperatureRiseKelvin:deltaT,temperatureCelsius:20+deltaT,
    invariants:{energyBalanceResidual:work-heatCapacity*deltaT,ropeDisplacementResidual:.04*theta-h}},footer:`重物下降 0 → 1 m；温升 0 → 0.196 K；演示进程 ${(100*u).toFixed(1)}%`};
  }
 },
 reverse_cycle:{
  title:'逆循环与制冷',videoTitle:'逆卡诺循环：输入净功，从冷端取热',
  subtitle:'四段路径走完一周；nR = 1，γ = 5/3；温度、压强和体积均归一化',
  caption:'公式驱动模型，非实验实拍；圆点示意工质；右侧能流箭头代表每循环净交换量',
  boundary:'理想气体可逆卡诺制冷循环；两个恒温热源Th=1.5、Tc=1；两段等温、两段准静态绝热；净输入功为正。',
  observation_tasks:['沿白点跟踪一整周，辨认两段等温与两段绝热。','核对冷端吸热加净输入功，是否等于向热端放热。'],
  speech:'这一次让循环沿逆方向进行，请先辨认冷端、热端和外界功源，不要把制冷理解成自发把热送往高温处。播放八秒。白点沿四段路径走完一周，右侧活塞同步改变体积，温度和压强按各段方程变化。循环结束时工质回到原状态，内能变化为零，但它从冷端吸收了热量，同时需要外界输入净功，两者之和排向热端。右侧箭头标的是每循环净交换量，不表示任一瞬间都在与两个热源同时换热。',cue,
  render({u,t}){const result=thermalCycleDrawing({u,t,reverse:true});result.body+=T(890,185,`制冷系数 COP = ${f3(tc/(th-tc))}`,28,C.gold);result.data.coefficientOfPerformance=tc/(th-tc);result.data.invariants.refrigeratorEnergyResidual=qhCycle-qcCycle-aCycle;return result;}
 },
 equipartition:{
  title:'能量均分与自由度',videoTitle:'同温条件：平动与刚性转动',
  subtitle:'左：单原子分子；右：刚性双原子分子；画面只示意平动和固定键长的转动',
  caption:'能量按三维经典自由度统计；二维示意轨迹不用于反推动能；振动自由度冻结；非实拍',
  boundary:'经典平衡态；单原子f=3，线性刚性双原子f=5；双原子振动冻结，键长不变；轨迹仅示意，不宣称三维分子动力学。',
  observation_tasks:['比较单原子与双原子分子的可见运动类型。','确认双原子键长始终不变，再比较每分子的平均能量。'],
  speech:'请先观察两种运动的区别：左侧单原子分子只表现平动，右侧双原子分子除了平动，还可以刚性转动。播放八秒。注意右侧两个原子之间的距离没有伸缩，所以这里没有激发分子振动。能量统计采用三维经典模型，单原子有三个平动自由度，线性刚性双原子另有两个转动自由度。同温时每个二次项平均分到相同能量，但每个分子的总平均能量并不相同。二维轨迹只是运动类型的示意，不能据此直接计算三维温度。',cue,
  render({t,u}){
   const mono=chamber({x:120,y:285,w:575,h:330,particles:sampleMono,time:t,velocityScale:52});
   const di=chamber({x:850,y:285,w:575,h:330,particles:sampleDi,time:t,velocityScale:52/Math.sqrt(2),color:C.gold,bond:true});
   const body=mono.body+di.body+T(407,225,'单原子：3 个平动自由度',32,C.cyan,'middle')
    +T(1137,225,'双原子：3 个平动 + 2 个转动',30,C.gold,'middle')
    +T(407,670,'平均能量 / kBT = 1.500',30,C.cyan,'middle')+T(1137,670,'平均能量 / kBT = 2.500',30,C.gold,'middle')
    +T(800,735,'每个二次项平均能量为 kBT/2；右侧键长恒定，不存在伸缩振动',30,C.fg,'middle');
   return {body,data:{temperatureRatio:1,monatomicDegreesOfFreedom:3,diatomicDegreesOfFreedom:5,
    monatomicMeanEnergyOverKT:1.5,diatomicMeanEnergyOverKT:2.5,renderedBondLength:36,
    motionIsIllustrativeProjection:true,
    trackedMonatomicX:mono.points[0].x,trackedMonatomicY:mono.points[0].y,
    trackedDiatomicX:di.points[0].x,trackedDiatomicY:di.points[0].y,
    trackedBondAngle:sampleDi[0].angle+sampleDi[0].omega*t*.8,
    invariants:{bondLengthResidual:di.bondResidual,
      boundaryResidual:Math.max(mono.boundaryResidual,di.boundaryResidual),
      monatomicEquipartitionResidual:1.5-3/2,diatomicEquipartitionResidual:2.5-5/2}},footer:`刚性双原子：振动未激发；不把平面轨迹当作三维能量测量；演示进程 ${(100*u).toFixed(1)}%`};
  }
 },
 carnot_efficiency:{
  title:'卡诺效率上限',videoTitle:'卡诺循环：能量收支与效率上限',
  subtitle:'同一对恒温热源 Th = 1.5、Tc = 1；白点与活塞走完一个可逆循环',
  caption:'公式驱动模型，非实验实拍；右侧箭头为每循环净交换量；不可逆示例只比较收支',
  boundary:'理想气体可逆卡诺循环；任何与同一对热源工作的热机η≤1−Tc/Th；不可逆例未虚构其具体p-V路径。',
  observation_tasks:['核对每循环吸热、放热与净输出功的差额。','比较卡诺上限与具有正熵产生的热机示例效率。'],
  speech:'请先明确，卡诺效率是同一对热源之间的可逆上限，不是随便换一种工质就能超过的数值。播放八秒。白点沿两段等温和两段绝热路径走完一周，活塞同步膨胀和压缩，最后回到原状态。此时内能净变化为零，吸热减去放热就是净输出功。这里两个热源的温度固定，因此卡诺效率固定为三分之一。下方还给出存在正熵产生的收支示例，它的效率更低，但没有为这个示例捏造一条未经说明的循环路径。',cue,
  render({u,t}){
   const result=thermalCycleDrawing({u,t});
   const eta=1-tc/th,entropy=.1*qhCycle/tc,etaExample=eta-tc*entropy/qhCycle;
   result.body+=T(890,185,`η卡诺 = ${f3(eta)}；η示例 = ${f3(etaExample)}`,28,C.gold);
   result.data.carnotEfficiency=eta;result.data.exampleIrreversibleEfficiency=etaExample;result.data.exampleEntropyGeneration=entropy;
   result.data.invariants.carnotEfficiencyResidual=aCycle/qhCycle-eta;
   result.data.invariants.exampleEntropyBalanceResidual=etaExample-(1-tc/th-tc*entropy/qhCycle);
   result.data.invariants.exampleBelowCarnot=etaExample<eta;
   return result;
  }
 }
};

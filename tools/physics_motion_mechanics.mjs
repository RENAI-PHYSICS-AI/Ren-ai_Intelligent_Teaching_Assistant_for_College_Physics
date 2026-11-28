// Quantitative classical-mechanics models, rendered from state equations.
import {C,text,line,arrow,circle,rect,path,curve,chart,smooth,f3} from './physics_motion_common.mjs';

const g=9.8,pi=Math.PI;
const rows=(x,y,items,dy=49)=>items.map((s,i)=>text(x,y+i*dy,s,29)).join('');
const out=(body,data,footer='')=>({body:body.replaceAll('font-size="26"','font-size="28"'),data,footer});
const angleArc=(x,y,r,a,b,color=C.gold)=>curve(q=>[x+r*Math.cos(q),y-r*Math.sin(q)],a,b,80,color,3);
function blockOnRamp({footX=260,footY=710,length=7,theta=pi/6,scale=95,s,w=82,h=56}){
 const ex=Math.cos(theta),ey=-Math.sin(theta),nx=-Math.sin(theta),ny=-Math.cos(theta);
 const top=[footX+length*scale*ex,footY+length*scale*ey];
 const p=[top[0]-s*scale*ex,top[1]-s*scale*ey];
 const q=[p[0]+nx*h/2,p[1]+ny*h/2];
 const bl=[p[0]-w/2*ex,p[1]-w/2*ey],br=[p[0]+w/2*ex,p[1]+w/2*ey];
 const pts=[bl,br,[br[0]+nx*h,br[1]+ny*h],[bl[0]+nx*h,bl[1]+ny*h]];
 const body=path([[footX,footY],top,[top[0],footY]],C.muted,4,true,'#0d2c41')+path(pts,C.cyan,4,true,'#124557');
 const contactResidual=(bl[0]-footX)*nx+(bl[1]-footY)*ny;
 return {body,p,q,top,ex,ey,nx,ny,contactResidual};
}
function rod(x,y,L,theta,color=C.cyan){return line(x,y,x+L*Math.cos(theta),y-L*Math.sin(theta),color,13);}
function coil(x1,x2,y,n=10){
 const a=x1+20,b=x2-20,points=[[x1,y],[a,y]];
 for(let i=1;i<n*4;i++)points.push([a+(b-a)*i/(n*4),y+16*Math.sin(i*pi/2)]);
 points.push([b,y],[x2,y]);return path(points,C.cyan,4);
}
const commonCue='本页60秒。0–10秒先预测；10–18秒播放8秒模型动画；18–50秒结合状态量解释图景，必要时暂停；50–60秒复述模型条件。动画不是实验实拍，不把屏幕像素直接当米制测量。';
const meta=(title,subtitle,caption,boundary,observation_tasks,speech)=>({title,videoTitle:title,subtitle,caption,boundary,observation_tasks,speech,cue:commonCue});

export const models={
 displacement_paths:{
  ...meta('半圆弧与直径的运动路径','两条路径共用起点A和终点B，R=2 m','参数进度仅用于展示路径，不表示两人运动时间相同',
   '理想几何轨迹；两路同时显示是归一化进度比较，不增加同速或同到达时间的题设。',
   ['逐帧区分已经走过的路径长度与从A指向当前位置的位移。','到达共同终点后，比较两条路径的总路程和最终位移。'],
   '先想一想，从同一个起点到同一个终点，路程和位移是否都必须相同。现在观看八秒动画，青色点沿半圆弧移动，金色点沿直径移动。请分别追踪已经走过的轨迹和从起点指向当前位置的箭头。画面中的进度只是为了并排比较路径，不表示两人用时相同，也没有给定相同速度。到达终点后，结合右侧数值说明路程为什么不同，而最终位移由哪些位置决定。最后用一句话区分路径长度和位置变化。'),
  render({u}){
   const R=2,scale=145,cx=530,cy=650,a=pi*(1-u),p=[cx+R*scale*Math.cos(a),cy-R*scale*Math.sin(a)],q=[cx-R*scale+2*R*scale*u,cy];
   const A=[cx-R*scale,cy],B=[cx+R*scale,cy];
   let b=curve(z=>[cx+R*scale*Math.cos(z),cy-R*scale*Math.sin(z)],0,pi,160,C.muted,3)+line(...A,...B,C.muted,3);
   b+=curve(z=>[cx+R*scale*Math.cos(z),cy-R*scale*Math.sin(z)],a,pi,120,C.cyan,6)+line(...A,...q,C.gold,6);
   b+=arrow(A[0],A[1],p[0]-A[0],p[1]-A[1],C.orange,3)+circle(...p,12,C.cyan)+circle(...q,10,C.gold);
   b+=text(A[0]-35,cy+75,'A',31)+text(B[0]+55,cy+85,'B',31)+text(p[0]-27,p[1]-27,'甲',30,C.cyan)+text(q[0]+18,q[1]+35,'乙',30,C.gold);
   b+=rows(1010,240,[`路径进度 ${Math.round(100*u)}%`,`甲：s=${f3(pi*R*u)} m`,`乙：s=${f3(2*R*u)} m`,`终点位移：2R=${2*R} m`]);
   b+=text(1000,535,'青：半圆弧',31,C.cyan)+text(1000,590,'金：直径',31,C.gold);
   return out(b,{progress:u,arcPosition:[R*Math.cos(a),R*Math.sin(a)],linePosition:[-R+2*R*u,0],arcDistance:pi*R*u,lineDistance:2*R*u,
    invariants:{arcRadiusResidual:Math.hypot(p[0]-cx,p[1]-cy)/scale-R,lineOnDiameterResidual:q[1]-cy}},`共同终点：甲路程2π m，乙路程4 m；均从A到B`);
  }
 },
 velocity_acceleration:{
  ...meta('速度与加速度的方向','一维匀变速：v₀=4 m/s，a=−1 m/s²，模型时间0–8 s','固定+x向右；反向瞬间v=0，加速度仍不为零',
   '质点的一维匀变速模型；位置、速度与加速度由同一时间变量计算，箭头采用各自标度。',
   ['观察速度箭头缩短、为零、反向后伸长的过程。','用v与a同向或反向解释速率变化，不仅看正负号。'],
   '先判断，向左的加速度是否一定意味着物体向左运动。接着观看八秒动画。物体起初向右，速度箭头逐渐缩短；到达转向点时，速度暂时为零，但加速度仍向左。随后物体向左运动，速度箭头逐渐变长。请对照右侧速度随时间的直线，指出前后两个阶段中速度和加速度的方向关系。这里坐标正方向始终向右，不能在转向后重新选方向来回避符号。最后说明，判断速率变化要比较两个矢量，不能只看加速度的正负。'),
  render({u}){
   const tau=8*u,v=4-tau,a=-1,x=4*tau-.5*tau*tau,X=280+70*x,y=370;
   let b=arrow(190,405,740,0,C.muted,3)+rect(X-38,y-35,76,70,C.cyan,'#124557');
   b+=text(900,450,'+x',29,C.muted)+arrow(X,y-85,42*v,0,C.cyan)+text(X-10,y-112,'v',31,C.cyan);
   b+=arrow(X,y+100,95*a,0,C.orange)+text(X+15,y+111,'a',31,C.orange);
   b+=text(245,218,`t=${f3(tau)} s   x=${f3(x)} m`,31);
   const ch=chart({x:1050,y:650,w:390,h:350,xmin:0,xmax:8,ymin:-4.5,ymax:4.5,xlabel:'t/s',ylabel:'v/(m/s)',functions:[{f:t=>4-t,color:C.cyan}]});
   b+=ch.body+line(ch.X(0),ch.Y(0),ch.X(8),ch.Y(0),C.muted,2,'8 7')+circle(ch.X(tau),ch.Y(v),10,C.gold);
   b+=text(1010,215,`v=${f3(v)} m/s`,30)+text(1010,265,'a=−1 m/s²',30,C.orange);
   return out(b,{time:tau,x,v,a,speed:Math.abs(v),invariants:{positionEquationResidual:x-(4*tau+.5*a*tau*tau),velocityEquationResidual:v-(4+a*tau),speedPositionResidual:v*v-16-2*a*x}},v*a<0?'速度与加速度反向：速率减小':v===0?'转向瞬间：v=0，a仍向左':'速度与加速度同向：速率增大');
  }
 },
 rough_incline:{
  ...meta('粗糙斜面上的物块下滑','θ=30°，μₖ=0.20，g=9.8 m/s²；物块由静止释放','接触处不穿透；摩擦沿斜面向上，速度沿斜面向下',
   '固定斜面、滑动摩擦模型，tanθ>μₖ保证从静止下滑；不包含翻滚、空气阻力或碰撞。',
   ['观察底边与斜面的平行接触及速度方向。','核对真实外力的来源，区分重力、支持力、摩擦力与合力分量。'],
   '先预测，粗糙斜面上的物块释放后，支持力和摩擦力各朝哪个方向。现在观看八秒模型动画，注意物块始终与斜面接触，底边平行于斜面，没有嵌入或离开支承面。画面中的重力竖直向下，支持力垂直斜面，滑动摩擦力沿斜面向上。右侧数值来自同一组运动方程和受力条件，不是根据画面估计出来的。请解释为什么物块仍能向下加速，并说明所谓下滑力只是重力分量，不能在真实外力之外再添加一次。'),
  render({u}){
   const theta=pi/6,mu=.2,m=1,a=g*(Math.sin(theta)-mu*Math.cos(theta)),tau=1.8*u,ds=.5*a*tau*tau,s=.5+ds,v=a*tau,N=m*g*Math.cos(theta),f=mu*N;
   const r=blockOnRamp({s,length:7,scale:95});let b=r.body;const [x,y]=r.q;
   b+=arrow(x,y,0,125,C.orange)+text(x+20,y+136,'mg',30,C.orange);
   b+=arrow(x,y,r.nx*105,r.ny*105,C.cyan)+text(x+r.nx*125-25,y+r.ny*125,'N',30,C.cyan);
   b+=arrow(x,y,r.ex*92,r.ey*92,C.gold)+text(x+r.ex*112,y+r.ey*112-12,'fₖ',30,C.gold);
   const vx=r.p[0]+r.nx*120-r.ex*82,vy=r.p[1]+r.ny*120-r.ey*82,vl=Math.min(110,v*20);
   b+=arrow(vx,vy,-r.ex*vl,-r.ey*vl,C.fg)+text(vx-r.ex*vl-35,vy-r.ey*vl+35,v===0?'v=0':'v',30);
   b+=rows(1040,245,[`t=${f3(tau)} s`,`s=${f3(ds)} m`,`v=${f3(v)} m/s`,`a=${f3(a)} m/s²`,`N=${f3(N)} N`,`fₖ=${f3(f)} N`]);
   return out(b,{time:tau,s:ds,v,a,N,friction:f,blockContact:r.p,invariants:{contactSurfaceResidual:r.contactResidual,normalForceResidual:N-m*g*Math.cos(theta),tangentialForceResidual:m*g*Math.sin(theta)-f-m*a,energyResidual:.5*m*v*v-m*g*ds*Math.sin(theta)+f*ds}},'沿斜面：mg sinθ−fₖ=ma；垂直斜面：N−mg cosθ=0');
  }
 },
 collision_classes:{
  ...meta('三类一维碰撞的对比','m₁=m₂=1 kg；碰前u₁=1.0 m/s，u₂=−0.6 m/s','三行共用固定参考系，碰撞时刻按两物体首次接触确定',
   '理想瞬时碰撞，忽略外冲量；e分别为1、0.5、0，耗散能量不等于消失的总能量。',
   ['观察碰前接近与碰后分离或粘连，检查物体没有相互穿透。','比较动量和动能，指出只有哪一种碰撞还保持总动能。'],
   '先预测，两个物体碰撞后弹开或者粘在一起，总动量和总动能是否都能保持。现在观看八秒动画，三行具有相同的碰前质量和速度，只改变恢复系数。请先追踪两个物体的真实接触时刻，再看碰后速度箭头。右侧同时显示总动量与动能，便于核对碰撞前后的账本。忽略外冲量时三行的总动量都保持，但只有完全弹性的一行保持总动能。其余减少的机械能转入形变和内能等渠道，不能说总能量凭空消失。'),
  render({u}){
   const tau=6*u,tc=3,R=31,scale=110,u1=1,u2=-.6,p0=.4,K0=.68;let b='',states=[];
   for(const [j,e] of [1,.5,0].entries()){
    const y=295+j*185,v1=(u1+u2-e*(u1-u2))/2,v2=(u1+u2+e*(u1-u2))/2,after=tau>=tc;
    const x1=590-R+scale*(after?v1*(tau-tc):u1*(tau-tc)),x2=590+R+scale*(after?v2*(tau-tc):u2*(tau-tc));
    const a=after?v1:u1,c=after?v2:u2,K=.5*(a*a+c*c),loss=K0-K;
    b+=line(150,y+R,1035,y+R,C.muted,3)+circle(x1,y,R,C.cyan,'#16495a')+circle(x2,y,R,C.gold,'#605a2b');
    b+=arrow(x1,y-68,75*a,0,C.cyan,4)+arrow(x2,y-68,75*c,0,C.gold,4);
    b+=text(1100,y-30,`e=${e}`,29)+text(1100,y+12,`p=${f3(a+c)} kg·m/s`,28)+text(1100,y+54,`K=${f3(K)} J`,28);
    b+=text(150,y-105,['完全弹性','部分非弹性','完全非弹性'][j],30);
    states.push({e,x1,x2,v1:a,v2:c,momentum:a+c,kineticEnergy:K,dissipatedEnergy:loss,penetration:Math.max(0,2*R-(x2-x1)),
      momentumResidual:a+c-p0,restitutionResidual:after?(c-a)-e*(u1-u2):0,energyResidual:K+loss-K0});
   }
   return out(b,{time:tau,states,invariants:Object.fromEntries(states.flatMap((s,i)=>[[`momentumResidual${i}`,s.momentumResidual],[`restitutionResidual${i}`,s.restitutionResidual],[`energyResidual${i}`,s.energyResidual],[`penetration${i}`,s.penetration]]))},`模型时间t=${f3(tau)} s；接触时刻t=3 s`);
  }
 },
 incline_energy:{
  ...meta('粗糙斜面下滑的能量转换','m=2.0 kg，路程5.0 m，θ=30°，摩擦力4.0 N，g=9.8 m/s²','同一模型连续记录K、U与耗散；屏幕尺寸不作为测量标尺',
   '固定斜面、恒定滑动摩擦；物块由静止下滑5 m，终态动能29 J，对应原例题条件。',
   ['追踪重力势能减少时动能与耗散能量怎样增加。','核对K+U+耗散始终相同，并与无摩擦情形区分。'],
   '先回忆刚才的斜面例题，减少的重力势能是否全部变成动能。现在观看八秒动画，物块按题给的质量、角度和恒摩擦力从静止下滑五米。右侧三部分能量同步变化，重力势能减少，动能增加，同时摩擦造成的耗散也增加。请注意三部分的总和始终保持，而机械能本身逐渐减少。这些数值由同一运动方程和能量关系计算，不是从像素位置倒推。最后核对末动能二十九焦耳，并说明没有摩擦时为什么末速率会更大。'),
  render({u}){
   const m=2,F=4,theta=pi/6,a=g*.5-F/m,ds=5*u*u,tau=Math.sqrt(10/a)*u,v=a*tau,K=.5*m*v*v,D=F*ds,U=49-m*g*ds*.5;
   const r=blockOnRamp({s:.5+ds,length:6,scale:105,footX:250,footY:710});let b=r.body;
   const vl=Math.min(100,20*v);
   b+=arrow(r.q[0]+r.nx*100,r.q[1]+r.ny*100,-r.ex*vl,-r.ey*vl,C.cyan)+text(180,260,`s=${f3(ds)} m   v=${f3(v)} m/s`,30);
   const energies=[U,K,D],colors=[C.cyan,C.gold,C.orange];let top=700;
   for(let i=0;i<3;i++){const h=energies[i]/49*370;if(h>.01)b+=rect(1100,top-h,110,h,colors[i],colors[i]);top-=h;}
   b+=rows(1280,410,[`U=${f3(U)} J`,`K=${f3(K)} J`,`耗散=${f3(D)} J`,`合计49 J`],56);
   b+=text(1050,270,'能量账本',33)+line(1050,705,1450,705,C.muted,3);
   return out(b,{time:tau,s:ds,v,K,U,dissipated:D,invariants:{energyResidual:K+U+D-49,dynamicsResidual:v*v-2*a*ds,contactSurfaceResidual:r.contactResidual}},'势能零点选在本题终点：mgΔh=49 J，摩擦耗散20 J，末动能29 J');
  }
 },
 axis_inertia:{
  ...meta('同一细杆换轴后的转动','水平面内转动；M=1 kg，L=2 m，两杆受相同恒力矩0.18 N·m','两轴均垂直杆，重力不对竖直转轴产生驱动力矩',
   '均匀细杆、理想固定轴、同一初始角速度零和相同恒定合外力矩；比较的是轴位置，不改变杆本身。',
   ['观察同一时间内中心轴与端点轴两杆转过的角度。','用I与α的关系解释换轴后的变化，并核对平行轴关系。'],
   '先预测，同一根均匀细杆绕中心和绕端点转动时，施加相同合外力矩，角加速度是否相同。现在观看八秒水平转动模型，两根杆的质量和长度完全相同，初始都静止，转轴垂直于画面。请同时观察转角和右侧角速度，注意这里只改变转轴位置，没有改变外加力矩。中心轴的转动惯量较小，因此角加速度更大。最后结合两种转动惯量的数值核对平行轴关系，并说明不能仅凭某一帧的转角判断杆的质量发生了变化。'),
  render({u}){
   const tau=5*u,M=.18,Jc=1/3,Je=4/3,ac=M/Jc,ae=M/Je,tc=.5*ac*tau*tau,te=.5*ae*tau*tau,wc=ac*tau,we=ae*tau;
   let b=text(270,220,'中心轴',34)+text(1010,220,'端点轴',34);
   for(const c of [{x:420,J:Jc,a:ac,theta:tc,w:wc,end:false},{x:1100,J:Je,a:ae,theta:te,w:we,end:true}]){
    const y=485,L=250,dx=Math.cos(c.theta),dy=-Math.sin(c.theta),sx=c.end?c.x:c.x-L/2*dx,sy=c.end?y:y-L/2*dy;
    b+=line(sx,sy,sx+L*dx,sy+L*dy,C.cyan,15)+circle(c.x,y,10,C.gold)+angleArc(c.x,y,62,0,1.4,C.gold);
    b+=text(c.x-150,650,`I=${f3(c.J)} kg·m²`,29)+text(c.x-150,695,`α=${f3(c.a)} rad/s²`,29)+text(c.x-150,740,`ω=${f3(c.w)} rad/s`,29);
   }
   return out(b,{time:tau,center:{I:Jc,alpha:ac,theta:tc,omega:wc},end:{I:Je,alpha:ae,theta:te,omega:we},invariants:{centerTorqueResidual:Jc*ac-M,endTorqueResidual:Je*ae-M,parallelAxisResidual:Je-Jc-1,centerWorkResidual:.5*Jc*wc*wc-M*tc,endWorkResidual:.5*Je*we*we-M*te}},`模型时间t=${f3(tau)} s；中心轴的角加速度为端点轴的4倍`);
  }
 },
 torque_leverarm:{
  ...meta('作用点和方向决定力矩','同样F=2 N，门的I=2 kg·m²；推力随门转动保持给定夹角δ','每种情况中r与δ恒定，作用线随门转动；力臂为r sinδ',
   '水平面内理想固定轴；施力方向跟随门保持δ，不是假设实验室固定方向的力仍产生恒力矩。',
   ['比较相同推力下，改变作用距离和夹角后的转动快慢。','指出力臂是轴到力作用线的垂直距离，而不是总等于r。'],
   '先预测，同样大小的推力，作用在不同位置或者采用不同方向，门的转动是否一样。现在观看八秒模型。三种情况的门相同，推力大小也相同，分别改变作用点到轴的距离和推力与门的夹角。这里施力方向始终随门转动以保持给定夹角，因此各自的力矩恒定。请比较转角，再用右侧的力臂和力矩数值解释差别。最后画出轴到力作用线的垂线，说明为什么一般情况下不能直接把作用点到轴的距离当成力臂。'),
  render({u}){
   const tau=1.6*u,F=2,I=2,cases=[{r:.35,d:pi/2,x:190},{r:.8,d:pi/2,x:680},{r:.8,d:pi/6,x:1160}];let b='',states=[];
   for(const c of cases){const M=c.r*F*Math.sin(c.d),alpha=M/I,theta=.5*alpha*tau*tau,w=alpha*tau,y=600,L=200,px=c.x+L*c.r*Math.cos(theta),py=y-L*c.r*Math.sin(theta),beta=theta+c.d;
    b+=rod(c.x,y,L,theta)+circle(c.x,y,10,C.orange)+circle(px,py,6,C.gold);
    b+=arrow(px,py,95*Math.cos(beta),-95*Math.sin(beta),C.gold)+text(px+95*Math.cos(beta)+12,py-95*Math.sin(beta)-12,'F',30,C.gold);
    b+=rows(c.x-80,235,[`r=${c.r} m`,`δ=${Math.round(c.d*180/pi)}°`,`M=${f3(M)} N·m`]);
    b+=text(c.x-90,710,`力臂=${f3(c.r*Math.sin(c.d))} m`,28);
    states.push({r:c.r,delta:c.d,torque:M,alpha,theta,omega:w,torqueResidual:I*alpha-M,workResidual:.5*I*w*w-M*theta});
   }
   return out(b,{time:tau,states,invariants:Object.fromEntries(states.flatMap((s,i)=>[[`torqueResidual${i}`,s.torqueResidual],[`workResidual${i}`,s.workResidual]]))},`t=${f3(tau)} s；M=rF sinδ，夹角和作用距离都影响转动`);
  }
 },
 arm_extension:{
  ...meta('主动伸臂时的转速与动能','对称两质量块径向外移；I=I₀+2mr²，外力矩为零','I增大时ω减小；内力做功允许转动动能变化',
   '水平旋转的理想对称双质量块模型，I₀=1 kg·m²、每块m=0.5 kg；对应伸臂的角动量分析，不强令动能守恒。',
   ['同时追踪半径、角速度与角动量，核对外力矩条件。','比较伸臂前后转动动能，说明变化需要内部做功。'],
   '先预测，旋转的人主动向外伸臂时，角速度和转动动能会怎样改变。现在观看八秒模型，两端的质量块对称外移，表示手中重物到转轴的距离增加。外力矩取零，因此半径变化时角动量保持，而角速度随着转动惯量增大而减小。请对照右侧数值，注意动能并没有被强行保持为常数。主动伸臂涉及内部做功和能量转化，不能把角动量守恒误写成动能也守恒。最后说明图中对称条件和理想转轴各自起什么作用。'),
  render({u}){
   const r=.45+.55*smooth(u),I=1+r*r,L=2*(1+.45*.45),omega=L/I,K=.5*I*omega*omega,K0=L,rdot=.55*6*u*(1-u)/8,Krad=.5*rdot*rdot,Wint=K+Krad-K0;
   const n=160,h=u/n;let integral=0;for(let j=0;j<=n;j++){const z=j*h,rr=.45+.55*smooth(z),f=L/(1+rr*rr);integral+=(j===0||j===n?1:j%2?4:2)*f;}const theta=8*h*integral/3;
   const cx=450,cy=465,rr=210*r,dx=rr*Math.cos(theta),dy=-rr*Math.sin(theta);let b=circle(cx,cy,56,C.muted,'#103348')+line(cx-dx,cy-dy,cx+dx,cy+dy,C.cyan,9)+circle(cx-dx,cy-dy,22,C.gold,'#6b5c2d')+circle(cx+dx,cy+dy,22,C.gold,'#6b5c2d')+circle(cx,cy,9,C.orange);
   b+=rows(1020,205,[`r=${f3(r)} m`,`I=${f3(I)} kg·m²`,`ω=${f3(omega)} rad/s`,`L=${f3(I*omega)} kg·m²/s`,`K转=${f3(K)} J`,`K径=${f3(Krad)} J`,`内功=${f3(Wint)} J`]);
   b+=text(250,715,'半径连续增大，转速连续减小',31);
   return out(b,{r,radialVelocity:rdot,I,omega,theta,angularMomentum:I*omega,rotationalKineticEnergy:K,radialKineticEnergy:Krad,internalWork:Wint,invariants:{angularMomentumResidual:I*omega-L,rotationalEnergyResidual:K-L*L/(2*I),energyWithInternalWorkResidual:K+Krad-K0-Wint}},'角动量守恒；转动动能和径向动能分别记录，主动伸臂涉及内部做功');
  }
 },
 circle_acceleration:{
  ...meta('变速圆周运动的两个加速度分量','R=20 m，v=2t，θ=t²/20；速度沿切线方向','aₜ=2 m/s²，aₙ=v²/R，合加速度为两分量的矢量和',
   '固定半径、切向匀加速；保持原例题R=20 m和v=2t条件。速度箭头平移到外侧，长度采用独立标度。',
   ['观察切向和法向分量随质点移动怎样改变方向。','在t=3 s附近暂停，核对v=6 m/s及aₙ=1.8 m/s²。'],
   '先预测，沿圆周运动且速率增加时，加速度是否只指向圆心。现在观看八秒模型，半径保持二十米，速率按二倍时间增加。青色法向分量始终指向圆心，它随速率的平方增大；金色切向分量始终沿切线，大小保持二米每二次方秒。橙色箭头表示这两个分量的矢量和。请在模型时间三秒附近暂停，核对速度六米每秒和法向加速度一点八米每二次方秒。最后区分改变速度方向和改变速率所需的分量，不把合加速度误认成额外的力。'),
  render({u}){
   const tau=6*u,R=20,v=2*tau,at=2,an=v*v/R,theta=tau*tau/R,cx=455,cy=485,r=210,dx=Math.cos(theta),dy=-Math.sin(theta),tx=-Math.sin(theta),ty=-Math.cos(theta),px=cx+r*dx,py=cy+r*dy;
   let b=circle(cx,cy,r,C.muted,'none')+line(cx,cy,px,py,C.muted,2,'8 7')+circle(cx,cy,7,C.muted)+circle(px,py,12,C.fg);
   b+=arrow(px,py,-24*an*dx,-24*an*dy,C.cyan)+arrow(px,py,24*at*tx,24*at*ty,C.gold)+arrow(px,py,24*(at*tx-an*dx),24*(at*ty-an*dy),C.orange,3);
   b+=text(px-24*an*dx+14,py-24*an*dy+34,'aₙ',30,C.cyan)+text(px+24*at*tx-38,py+24*at*ty-12,'aₜ',30,C.gold);
   b+=arrow(px+42*dx,py+42*dy,8*v*tx,8*v*ty,C.fg,4)+text(px+45*dx+8*v*tx+14,py+45*dy+8*v*ty-10,'v',30);
   b+=rows(1020,240,[`t=${f3(tau)} s`,`v=${f3(v)} m/s`,`aₜ=${f3(at)} m/s²`,`aₙ=${f3(an)} m/s²`,`|a|=${f3(Math.hypot(at,an))} m/s²`])+text(1020,550,'橙色：合加速度a',29,C.orange);
   return out(b,{time:tau,R,v,theta,tangentialAcceleration:at,normalAcceleration:an,ax:at*tx-an*dx,ay:-(at*ty-an*dy),invariants:{normalAccelerationResidual:an-v*v/R,tangentialAccelerationResidual:at-2,circleRadiusResidual:Math.hypot(px-cx,py-cy)/r*R-R}},'速度箭头在圆外平移显示；三个加速度箭头采用相同标度');
  }
 },
 pulley_inertia:{
  ...meta('有转动惯量滑轮的两侧张力','m₁=2 kg，m₂=3 kg，R=0.20 m，I=0.50 kg·m²','绳不可伸长且不打滑；较重的m₂下降，m₁上升',
   '理想轻绳与无摩擦固定轴，有质量滑轮；m₂>m₁，不同时假设两侧张力相等。',
   ['观察两物块等量反向位移以及滑轮转角的同步关系。','核对两侧张力之差怎样提供滑轮所需的合力矩。'],
   '先预测，滑轮有转动惯量且正在加速时，两侧绳子的张力是否还相等。现在观看八秒模型，较重的右侧物块下降，左侧物块等量上升，绳子始终连接在物块上，也没有相对轮缘滑动。轮上的标记帮助我们比较线位移和转角。请对照右侧数值核对线加速度等于角加速度乘半径，并比较两侧张力。它们的差提供滑轮加速所需的力矩。最后说明，忽略滑轮惯量会改变加速度，不能把有惯量滑轮仍当成只改变力方向的理想轻滑轮。'),
  render({u}){
   const m1=2,m2=3,R=.2,I=.5,a=(m2-m1)*g/(m1+m2+I/(R*R)),tau=.9*u,s=.5*a*tau*tau,v=a*tau,alpha=a/R,omega=v/R,theta=s/R,T1=m1*(g+a),T2=m2*(g-a),cx=540,cy=300,r=110,y1=620-550*s,y2=440+550*s;
   let b=line(cx,180,cx,cy,C.muted,7)+circle(cx,cy,r,C.muted,'#103348');
   b+=curve(z=>[cx+r*Math.cos(z),cy-r*Math.sin(z)],0,pi,100,C.fg,5)+line(cx-r,cy,cx-r,y1-40,C.fg,4)+line(cx+r,cy,cx+r,y2-40,C.fg,4);
   for(let j=0;j<4;j++){const z=theta+j*pi/2;b+=line(cx,cy,cx+r*.86*Math.cos(z),cy+r*.86*Math.sin(z),C.cyan,5);}
   b+=circle(cx,cy,9,C.gold);
   for(const [x,y,m,T,label] of [[cx-r,y1,m1,T1,'m₁'],[cx+r,y2,m2,T2,'m₂']]){
    b+=rect(x-40,y-40,80,80,C.cyan,'#124557')+text(x+55,y+10,label,29)+arrow(x,y,0,-3*T,C.gold)+arrow(x,y,0,3*m*g,C.orange);
    b+=text(label==='m₁'?x-78:x+24,y-3*T-12,label==='m₁'?'T₁':'T₂',29,C.gold);
   }
   b+=rows(1010,225,[`a=${f3(a)} m/s²`,`α=${f3(alpha)} rad/s²`,`T₁=${f3(T1)} N`,`T₂=${f3(T2)} N`,`s=${f3(s)} m`,`θ=${f3(theta)} rad`]);
   const energy=.5*(m1+m2)*v*v+.5*I*omega*omega;
   return out(b,{time:tau,s,v,a,alpha,omega,theta,T1,T2,leftY:y1,rightY:y2,invariants:{ropeLengthResidual:y1+y2-1060,noSlipResidual:s-R*theta,leftDynamicsResidual:T1-m1*g-m1*a,rightDynamicsResidual:m2*g-T2-m2*a,torqueResidual:(T2-T1)*R-I*alpha,energyResidual:energy-(m2-m1)*g*s}},'T₂>T₁；(T₂−T₁)R=Iα，线位移s=Rθ');
  }
 },
 spring_phase:{
  ...meta('同一初始位移的两种运动方向','x=A cos(ωt+φ)，A=0.10 m，ω=π rad/s，x₀=A/2','φ=−π/3时初速度向+x；φ=+π/3时初速度向−x',
   '理想无阻尼弹簧振子，两个模型只有初相符号不同；模型时间一个周期2 s以8 s慢放。',
   ['从时钟零点比较两模型相同的位置和相反的速度方向。','用x₀及v₀同时筛选初相，不仅依赖余弦的取值。'],
   '先预测，如果只知道振子初始位移是振幅的一半，余弦形式的初相能否唯一确定。现在观看八秒慢放模型，两行在时钟零点具有相同位移，但初速度方向相反。请先看物块向哪边运动，再看速度箭头和相位的符号。上行采用负三分之π的初相，初速度向正方向；下行采用正三分之π，初速度向负方向。弹簧两端始终连接，轨道和固定端不动。最后用位移与速度的两个初始条件一起判断，说明为什么只看一个位置会保留两个候选解。'),
  render({u}){
   const tau=2*u,A=.1,w=pi;let b='',states=[];
   for(const [j,phi] of [-pi/3,pi/3].entries()){
    const y=340+j*300,x=A*Math.cos(w*tau+phi),v=-A*w*Math.sin(w*tau+phi),px=640+160*x/A,wall=160,left=px-40;
    b+=line(wall,y-70,wall,y+70,C.muted,7);for(let k=0;k<5;k++)b+=line(wall-17,y-65+k*28,wall,y-50+k*28,C.muted,3);
    b+=coil(wall,left,y,10)+rect(left,y-35,80,70,C.cyan,'#124557')+line(130,y+35,930,y+35,C.muted,3);
    b+=arrow(px,y-75,420*v,0,j?C.orange:C.gold,4)+text(px-12,y-105,'v',30,j?C.orange:C.gold);
    b+=text(1030,y-65,`φ=${j?'+':'−'}π/3`,31)+text(1030,y-10,`x=${f3(x)} m`,29)+text(1030,y+40,`v=${f3(v)} m/s`,29);
    for(const [xx,label] of [[480,'−A'],[640,'0'],[800,'+A']])b+=line(xx,y+36,xx,y+49,C.muted,2)+text(xx,y+85,label,28,C.muted,'middle');
    const E=.5*(v*v+w*w*x*x),E0=.5*w*w*A*A;
    states.push({phi,x,v,springLeft:wall,springRight:left,energy:E,energyResidual:E-E0,initialPositionResidual:A*Math.cos(phi)-A/2});
   }
   return out(b,{time:tau,A,omega:w,states,invariants:{energyResidual0:states[0].energyResidual,energyResidual1:states[1].energyResidual,initialPositionResidual0:states[0].initialPositionResidual,initialPositionResidual1:states[1].initialPositionResidual,positiveInitialVelocity:-A*w*Math.sin(-pi/3)>0}},`模型时间t=${f3(tau)} s；一个周期2 s，慢放为8 s`);
  }
 }
};

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
const work=path.resolve('tmp/physics_ab_20261014');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const lf=s=>s.replace(/\r\n?/g,'\n');
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g,e=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '})[e]);
const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
const sources=[];
for(const a of manifest.artifacts){
 const folder=a.folder??path.dirname(a.markdown).split(/[\\/]/).at(-1);
 const dir=path.join(root,a.course,folder);
 const md=lf(await fs.readFile(path.join(dir,'lesson.md'),'utf8'));
 const transcript=lf(await fs.readFile(path.join(dir,'逐字稿.md'),'utf8'));
 const notes=[...transcript.matchAll(/^## 课件第(\d+)页 ([^\n]+)\n([\s\S]*?)(?=^## 课件第|$(?![\s\S]))/gm)];
 const pieces=[...md.matchAll(/<!-- slide:\s*(\d+);\s*type:\s*([a-z]+)\s*-->([\s\S]*?)(?=<!-- slide:|$(?![\s\S]))/g)];
 if(pieces.length!==notes.length)throw Error(`Page mismatch ${a.course}:${a.lessonNo}`);
 const slides=pieces.map((m,i)=>{
  let body=m[3].replace(/\n---\s*$/,'').trim();
  const title=/^#{1,2} (.+)$/m.exec(body)?.[1];
  const role=/<!-- page-role: (.*?) -->/.exec(body)?.[1]??'';
  const image=/!\[([^\]]*)\]\(([^)]+)\)/.exec(body);
  const caption=image?(/^\s*\*([^\n]+)\*\s*$/m.exec(body.slice(image.index+image[0].length))?.[1]??''):'';
  const note=notes[i][3];
  const timing=/\/ (\d+)分钟/.exec(note);
  const speech=/^### 讲述\n([\s\S]*?)(?=^### |$(?![\s\S]))/m.exec(note)?.[1].trim();
  const cue=/^### 教师操作\n([\s\S]*?)(?=^### |$(?![\s\S]))/m.exec(note)?.[1].trim();
  body=body.replace(/<!--[\s\S]*?-->/g,'').replace(/^#{1,2} .+\n?/m,'').replace(/!\[[^\]]*\]\([^)]+\)/,'');
  if(caption)body=body.replace(`*${caption}*`,'');
  body=body.replace(/\n---\s*$/,'').trim();
  return{sourceCourse:a.course,sourceLesson:a.lessonNo,sourcePage:i+1,title,type:m[2]==='content'?'concept':m[2],role,body,speech,cue,minutes:Number(timing?.[1]),...(image?{visual:{source:path.resolve(dir,image[2]),layout:'split-right',alt:decode(image[1]),caption:decode(caption)}}:{})};
 });
 sources.push({course:a.course,lessonNo:a.lessonNo,title:a.title,folder,dir,slides});
}
await fs.mkdir(work,{recursive:true});
const flywheelSource=path.join(root,'大学物理1','07_定轴转动的角动量定理','assets','slide-14-question.svg');
let flywheel=await fs.readFile(flywheelSource,'utf8');
flywheel=flywheel.replace(/<text\b[^>]*>[\s\S]*?<\/text>/g,block=>/I=2\.0|制动力矩大小3\.0/.test(block)?'':block);
await fs.mkdir(path.join(work,'figures'),{recursive:true});
await fs.writeFile(path.join(work,'figures','flywheel-generic.svg'),flywheel);
await fs.writeFile(path.join(work,'source_catalog.json'),JSON.stringify({lessons:sources},null,2)+'\n');
await fs.writeFile(path.join(work,'source_outline.txt'),sources.map(l=>`${l.course}:${l.lessonNo} ${l.title}\n`+l.slides.map(s=>`${s.sourcePage}. ${s.title} [${s.role}] ${s.minutes}min ${s.visual?'图':''}`).join('\n')).join('\n\n'));
async function snapshot(dir,prefix=''){
 const out=[];
 for(const d of await fs.readdir(dir,{withFileTypes:true})){
  const rel=path.join(prefix,d.name),p=path.join(dir,d.name);
  if(d.isDirectory())out.push(...await snapshot(p,rel));
  else if(d.isFile()){const b=await fs.readFile(p);out.push({path:rel.replaceAll('\\','/'),bytes:b.length,sha256:sha(b)});}
  else throw Error(`Unsupported source ${p}`);
 }
 return out;
}
if(!process.argv.includes('--compose')){
 const existing=await snapshot(root);
 await fs.writeFile(path.join(work,'original_snapshot.json'),JSON.stringify({root,files:existing},null,2));
 console.log(JSON.stringify({courses:2,lessons:sources.length,pages:sources.reduce((n,l)=>n+l.slides.length,0),snapshotFiles:existing.length}));
 process.exit(0);
}
const src=(c,n)=>structuredClone(sources.find(l=>l.course===`大学物理${c}`&&l.lessonNo===n).slides);
const take=(c,n,nums)=>src(c,n).filter(p=>nums.includes(p.sourcePage));
const conf=[
 ['A',1,3,'绪论与质点运动描述基础','绪论；第一章；1.1 质点运动的描述之一',1,1],
 ['A',2,3,'位移、速度与加速度','1.1 质点运动的描述之一',1,2],
 ['A',3,4,'曲线运动与自然坐标','1.2 质点运动的描述之二',1,3],
 ['A',4,4,'牛顿运动定律与受力分析','第二章；2.1 牛顿运动定律',1,3],
 ['A',5,5,'动量定理与动量守恒','2.2 动量定理与动量守恒定律',1,4],
 ['A',6,5,'功、动能与机械能守恒','2.3 功与动能定理；2.4 功能原理与机械能守恒',1,5],
 ['A',7,6,'刚体角运动与力矩','第三章；3.1 刚体定轴转动的动能定理与转动定律（1）',1,6],
 ['A',8,6,'转动惯量与转动动能定理','3.1 刚体定轴转动的动能定理与转动定律（1）',1,6],
 ['A',9,7,'转动定律及其应用','3.1 刚体定轴转动的动能定理与转动定律（2）',1,6],
 ['A',10,7,'角动量定理与角动量守恒','3.2 刚体定轴转动的角动量定理与角动量守恒',1,7],
 ['A',11,8,'静电场与电场强度','第六章；6.1 电场强度',1,9],
 ['A',12,8,'高斯定理及其应用','6.2 高斯定理',1,10],
 ['A',13,9,'电势与电势能','6.3 电势',1,11],
 ['A',14,9,'静电场中的导体和电介质','6.4 静电场中的导体和电介质',null,null],
 ['A',15,10,'磁感应强度与磁通量','第七章；7.1 磁感应强度与磁场的高斯定理',1,12],
 ['A',16,10,'毕奥–萨伐尔定律与磁场计算','7.3 毕奥–萨伐尔定律',1,13],
 ['A',17,11,'安培力与载流导线受力','7.2 安培定律',1,13],
 ['A',18,11,'安培环路定理','7.4 安培环路定理',1,14],
 ['A',19,12,'电磁感应与动生电动势','第八章；8.1 电磁感应基本定律；8.2 动生电动势与感生电动势',1,15],
 ['A',20,12,'感生电场、自感与磁场能量','8.2 动生电动势与感生电动势；8.3 自感与磁场能量',1,16],
 ['B',1,4,'简谐振动的规律与动力学','第九章；9.1 简谐振动的规律',2,1],
 ['B',2,4,'简谐振动的相位与描述','9.2 简谐振动的描述',2,1],
 ['B',3,5,'简谐振动的合成','9.3 简谐振动的合成',2,2],
 ['B',4,5,'波动概念与平面简谐波','第十章；10.1 波动的基本概念；10.2 平面简谐波的波函数',2,3],
 ['B',5,6,'波的能量与波函数应用','10.3 波的能量',2,4],
 ['B',6,6,'波的叠加与驻波','10.4 波的叠加',2,5],
 ['B',7,7,'光的相干与光程','第十一章；11.1 相干光与光程',2,6],
 ['B',8,7,'分波面干涉与双缝','11.2 分波面干涉',2,7],
 ['B',9,8,'分振幅干涉与薄膜','11.3 分振幅干涉',2,8],
 ['B',10,8,'光的衍射与单缝','11.4 光的衍射',2,9],
 ['B',11,9,'光栅衍射与光谱','11.5 光栅衍射',2,10],
 ['B',12,9,'光的偏振','11.6 光的偏振',2,11],
 ['B',13,10,'气体动理论与压强温度','第四章；4.1 宏观与微观、统计规律；4.2 气体的压强和温度',2,12],
 ['B',14,10,'能量均分与理想气体内能','4.3 能量均分定理、理想气体的内能',2,13],
 ['B',15,11,'麦克斯韦速率分布','4.4 麦克斯韦分布律',2,13],
 ['B',16,11,'热力学第一定律及其应用','第五章；5.1 热力学第一定律及其应用',2,14],
 ['B',17,12,'循环过程、热机与制冷机','5.2 循环过程、卡诺循环',2,16],
 ['B',18,12,'卡诺循环与效率极限','5.2 循环过程、卡诺循环',2,16],
 ['B',19,13,'黑体辐射与光电效应','第十二章；12.1 量子论的出现',null,null],
 ['B',20,13,'康普顿效应与玻尔氢原子','12.1 量子论的出现',null,null],
];
// Page selections and additional content are supplied below after inspecting the source outline.
const selections=JSON.parse(await fs.readFile(path.join(work,'selections.json'),'utf8'));
const scopes={
 '大学物理A:3':{points:['切向分量改变速率，法向分量改变方向','角位移、角速度与角加速度','同一运动在匀速平移参考系中的描述'],homework:'必做1-9，选做1-10，教材印刷第26页。先画运动图，再标切向和法向分量。'},
 '大学物理A:4':{points:['惯性系中的牛顿运动定律','研究对象与真实外力','接触约束、摩擦与分量方程'],homework:'必做2-1、2-5（1）（2），教材印刷第48–49页。每个力注明施力对象，先判摩擦类型再列式。'},
 '大学物理A:7':{points:['定轴转动的角运动学量','线量与角量的联系','力矩的方向、力臂与叠加'],homework:'预习并列出3-2飞轮制动的已知量和运动学方程，教材印刷第86页。完成角速度图，后续课用转动定律复核。'},
 '大学物理A:8':{points:['质量分布与转动惯量','平行轴定理的轴条件','力矩的功与转动动能定理'],homework:'必做3-4，教材印刷第86页。注明转轴并比较转动惯量、角速度和转动动能。'},
 '大学物理A:9':{points:['恒定转轴的转动定律','绳与滑轮的无滑动约束','动力学与功—能方法相互核验'],homework:'必做3-2、3-6，选做3-7，教材印刷第86页。分别画重物受力图和滑轮力矩图。'},
 '大学物理A:10':{points:['关于同一转轴的角动量','外力矩的角冲量与角动量变化','零外力矩与角动量守恒条件'],homework:'必做3-10、3-9，选做3-12，教材印刷第90–91页。标明系统与轴，分别判断角动量和机械能。'},
 '大学物理A:16':{points:['电流元产生的磁场微元','有限直导线与圆弧磁场','方向判断与磁场叠加'],homework:'必做7-11（1），教材印刷第194页。将半圆导线与连接段分别计算，再按方向叠加。'},
 '大学物理A:17':{points:['外磁场对载流导线的安培力','平行电流之间的相互作用','线圈的磁矩与磁力矩'],homework:'必做7-6，教材印刷第188页。选做7-13，印刷第194页。检查匀强与非匀强磁场的区别。'},
 '大学物理B:1':{points:['线性回复力与简谐振动','固有角频率、周期与系统参数','弹簧振子与小角单摆'],homework:'必做9-3，教材印刷第238页。列回复力并确定平衡位置，用模型条件解释周期。'},
 '大学物理B:2':{points:['振幅、初相位与时间相位','位移、速度和加速度的相位关系','初始条件与旋转矢量'],homework:'必做9-9（1）（3）（5）、9-11（1）（2），教材印刷第245–246页。选做9-14，第246页。'},
 '大学物理B:14':{points:['有效自由度与能量均分','分子平均能量与气体内能','有效自由度的模型与温区'],homework:'必做4-8，教材印刷第104页。注明有效自由度，分别计算平动能、转动能和内能。'},
 '大学物理B:15':{points:['速率分布函数与概率面积','三种特征速率的区别','温度与分子质量对曲线的影响'],homework:'必做4-14，选做4-15，教材印刷第110页。标出坐标与面积的含义，再计算特征速率。'},
 '大学物理B:16':{points:['热力学第一定律的符号','等体、等压、等温与绝热过程','路径相关的功和热量'],homework:'必做5-1、5-5、5-6，选做5-7，教材印刷第121页。各过程画p–V图并列能量账本。'},
 '大学物理B:17':{points:['循环净功与p–V图的方向','热机吸热、放热与效率','制冷机的搬热与输入功'],homework:'必做5-10，选做5-11，教材印刷第125页。逐段判断吸热与放热，明确净功和总吸热。'},
 '大学物理B:18':{points:['卡诺循环的两个等温与两个绝热过程','热源温度与效率上限','可逆条件与真实热机的限制'],homework:'必做5-14，教材印刷第126页。温度先换成K，说明所用效率为何是极限值。'}
};
function normalizePairs(slides,key){
 const out=[],used=new Set();
 for(let i=0;i<slides.length;i++){
  if(used.has(i))continue;
  const s=slides[i];
  if(s.role==='题目与参考答案')throw Error(`Orphan answer ${key} ${s.title}`);
  if(s.role!=='题目'){out.push(s);continue;}
  s.body=s.body.replace(/^###\s*题目\s*\n/,'').trim();
  let j=i+1;while(j<slides.length&&slides[j].role!=='题目'&&slides[j].role!=='题目与参考答案')j++;
  if(slides[j]?.role!=='题目与参考答案')throw Error(`Unpaired ${key} ${s.title}`);
  const a=slides[j];
  let full=a.body.replace(/^###\s*题目\s*\n/,'').trim();
  const escape=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const prefix=new RegExp('^'+s.body.split(/\s+/).map(escape).join('\\s*'));
  if(!prefix.test(full))throw Error(`Answer question prefix mismatch ${key} ${a.title}`);
  let solution=full.replace(prefix,'').replace(/^###\s*(?:参考答案|解题过程)\s*$/gm,'').trim();
  if(!solution)throw Error(`No answer text ${key} ${a.title}`);
  a.title=s.title;
  a.body=`### 题目\n\n${s.body}\n\n### 参考答案\n\n${solution}`;
  out.push(s,a);used.add(j);
 }
 return out;
}
const supplements=[];
for(const f of ['new_content.json','split_additions_a.json','split_additions_b.json','magnet_additions.json']){
 try{supplements.push(...JSON.parse(await fs.readFile(path.join(work,f),'utf8')).lessons);}catch(e){if(e.code!=='ENOENT')throw e;}
}
const lessons=[];
for(const [letter,no,week,title,chapter,c,n] of conf){
 const course=`大学物理${letter}`,key=`${course}:${no}`;
 const extra=supplements.find(l=>l.course===course&&(l.lessonNo??l.lesson_no??l.no)===no);
 let slides=[];
 if(c){
  const selection=selections[key];
  slides=selection?selection.flatMap(z=>take(z[0],z[1],z[2])):src(c,n);
  slides=slides.filter(p=>p.type!=='cover');
  // Rebalanced classes receive their own objective/summary/homework instead of mixed-source closure.
  if(selection)slides=slides.filter(p=>!/^目标|小结与教材作业|三分钟知识图谱/.test(p.title));
 }
 if(extra){
  if(!c)slides=extra.slides;
  else slides.push(...extra.slides);
 }
 if(!slides.length)throw Error(`Missing lesson ${key}`);
 for(const s of slides){
  if(s.role==='讲解')s.role='';
  if(typeof s.visual==='string')s.visual={source:s.visual,layout:'split-right',alt:'物理情景示意',caption:'示意图用于辨认方向和几何关系。'};
  // Convert compact display-math notation to the canonical multiline format.
  s.body=s.body.replace(/\$\$\s*([^\n]*?\S[^\n]*?)\s*\$\$/g,(_,eq)=>`$$\n${eq.trim()}\n$$`);
 }
 if(selections[key]){
  const scope=scopes[key];
  const points=scope.points.map(t=>'- '+t).join('\n\n');
  slides.unshift({title:'本课问题与学习目标',type:'concept',role:'',body:points,speech:`本次课围绕${scope.points.join('、')}展开。请先把相关量的定义和方向写在图旁，每遇到一个公式都说明研究对象和成立条件。学习时不只核对数值，还要比较图景、单位与极限情形。前半段我们建立描述和基本关系，后半段通过独立练习与变式检验。先用一分钟回顾上一课与今天最相关的一条定义，再带着疑问进入新的推导。`,cue:'用一分钟回顾已有定义，再说明本课的重点和独立练习安排。',minutes:3});
  slides=slides.filter(p=>!/本课小结与教材作业/.test(p.title));
  slides.push({title:'本课小结',type:'summary',role:'',body:points,speech:`请用自己的话梳理${scope.points.join('、')}之间的联系。选择今天的一道例题，不看参考答案重新画出物理情景，写出已知量和所求量，再说明第一条方程从哪里来。和同桌核对时，重点检查研究对象是否一致，方向是否有依据，结论的单位和数量级是否合理。有疑问的地方请在笔记旁作标记，课后回到教材对应定义和推导核查。`,cue:'学生独立复述1分钟，邻座互查图与条件，教师收束关键关系。',minutes:3});
  slides.push({title:'小结与教材作业',type:'summary',role:'',body:`- 教材：祝之光《物理学》（第五版）\n\n- 复习${chapter}\n\n- ${scope.homework}`,speech:`课后复习本次课的教材内容。${scope.homework}这些页码都是教材印刷页码。请保留完整的图和推理，不只抄写最终答案。先做必做题，用定义检查单位和方向，有余力再完成选做题。对照课堂例题时，说明题目条件改变后哪些关系仍成立、哪些公式需要重新判断。`,cue:'说明教材原题号、子问与印刷页码，学生记录作业。',minutes:2});
 }
 slides=normalizePairs(slides,key);
 const cover={title:`${course} 第${String(no).padStart(2,'0')}次课`,type:'cover',role:'',body:`### ${title}\n\n- 第${week}周\n\n- ${chapter}\n\n- 2学时，90分钟`,speech:`同学们好，今天学习${title}。这次课对应教材${chapter.replace(/；/g,'，')}。请先把相关物理量的定义和研究对象写清，再通过图景和例题检验理解。课堂中的题目先独立完成，随后我们在保留原题的答案页逐步核对。`,cue:'展示课名和章节，学生准备教材与作图用纸。',minutes:2};
 if(slides[0]?.type==='cover')slides.shift();
 slides.unshift(cover);
 for(const p of slides){
  if(!p.speech||!p.cue)throw Error(`Missing speech ${key} ${p.title}`);
  p.speech=p.speech.replace(/大学物理[12]/g,course);
  if(p.title==='小结与教材作业')p.speech=p.speech.replace(/下次课[\s\S]*$/,'课后请用图和物理条件检查结论。');
  p.body=p.body.replace(/大学物理[12]/g,course);
  p.minutes=Number(p.minutes)||3;
  if(key==='大学物理A:16'&&p.title==='有限直导线的一般结果')p.body+='\n\n- 此角度求和形式要求垂足在线段内部，端点角取非负值。';
  if(key==='大学物理A:16'&&p.title==='同轴圆线圈的磁场叠加'){
   p.body+='\n\n- 各匝近似共面，线圈轴向厚度远小于R。';
   p.speech+='这里还要求各匝近似共面，或线圈轴向厚度远小于半径，单有同轴条件并不足够。';
  }
  if(key==='大学物理A:16'&&p.title==='独立练习：圆弧与径向连接线'){
   p.body=p.body.replace('两端用沿径向的直导线连接','从圆弧两端沿径向向外引出直导线，忽略其余回路的磁场');
  }
  if(key==='大学物理A:17'&&p.title==='即时练习｜线圈转向'){
   p.body=p.body.replace('圆心B指向哪里？','线圈自身在圆心产生的B自指向哪里？').replace('把电流方向反转后磁矩与力矩怎样？','保持给定外磁场B外不变，电流反转后磁矩与力矩怎样？');
  }
  p.body=p.body.replace('场强随r减小，电势差仍为有限值','场强随r增大而减小，电势差仍为有限值');
  if(p.title==='转速与角速度的单位')p.body=p.body.replace('\\quad(n\\text{以r/min计})','')+'\n\n- 转速n用r/min，角速度ω用rad/s。';
  if(key==='大学物理B:14'&&p.title==='理想气体的内能与热容'){
   p.title='理想气体的内能';
   p.body='- 内能由分子数、有效自由度和温度决定\n\n- 理想气体忽略分子间相互作用势能\n\n- 自由度取值有分子模型和温度范围限制\n\n$$\nU=\\frac{i}{2}\\nu RT=\\frac{i}{2}NkT\n$$';
   p.speech='理想气体的内能来自大量分子的微观能量。把单分子的平均能量乘以分子数，就得到整份气体的内能。在有效自由度固定时，内能由物质的量和温度共同决定。这里忽略分子间相互作用势能，所以同一份理想气体在相同温度下，不会因为体积改变而改变内能。请注意温区条件：若温度变化使原来不参与的自由度被激发，就要重新判断系数，不能把一个固定自由度值无限外推。';
   p.cue='只讨论均分定理与内能，不提前展开热容和第一定律。';
  }
 }
 // Apportion exactly 90 minutes with extra time reserved for independent problem solving.
 const raw=slides.map(p=>p.minutes),sum=raw.reduce((a,b)=>a+b,0);
 const target=raw.map((m,i)=>i===0?2:Math.max(1,m*(88/(sum-raw[0]))));
 const durations=target.map(Math.floor);let remaining=90-durations.reduce((a,b)=>a+b,0);
 const order=target.map((v,i)=>({i,r:v-Math.floor(v)})).sort((a,b)=>b.r-a.r);
 for(let i=0;i<remaining;i++)durations[order[i%order.length].i]++;
 slides.forEach((p,i)=>{p.minutes=durations[i];});
 // Original, uniformly styled independent diagrams for newly added calendar sections.
 const newVisual=(name,caption)=>({source:path.join(work,'figures',name+'.png'),layout:'split-right',alt:caption,caption});
 if(key==='大学物理A:14')for(const p of slides){
  if(/同心导体球壳|腔内带电体/.test(p.title))p.visual=newVisual('spheres','A与B为同心且相互绝缘的导体，+q表示A的总电荷。');
  else if(/同轴/.test(p.title))p.visual=newVisual('coax','介质位于两导体之间，a和b均从共同轴心量起。');
  else if(/位移极化|取向极化|束缚电荷|极化对|电位移矢量|介质中的高斯/.test(p.title))p.visual=newVisual('polarization','电场中的分子极化示意，图中外场与束缚电荷用于说明机制。');
  else if(/静电平衡条件|等势体|净电荷|表面外侧/.test(p.title))p.visual=structuredClone(sources.find(l=>l.course==='大学物理1'&&l.lessonNo===10).slides[12].visual);
  else if(/空腔对/.test(p.title))p.visual=structuredClone(sources.find(l=>l.course==='大学物理1'&&l.lessonNo===10).slides[24].visual);
 }
 if(key==='大学物理B:19')for(const p of slides){
  if(/黑体与空腔/.test(p.title))p.visual=newVisual('blackbody','空腔小孔的多次吸收概念示意，几何不按比例。');
  else if(/实验曲线|总辐射量|温度加倍|经典理论的短波/.test(p.title))p.visual=newVisual('spectrum','较高温度的谱峰向短波移动，曲线为定性示意。');
  else if(/光电效应|光电实验|遏止电压|阈频|单色光照射/.test(p.title))p.visual=newVisual('photoelectric','K为受光阴极，A为收集阳极，外电路提供可调电压。');
 }
 if(key==='大学物理B:20')for(const p of slides){
  if(/光子的动量|康普顿散射实验|散射光|守恒关系|偏移公式|散射角与/.test(p.title))p.visual=newVisual('compton','示意散射方向和夹角记号，实际角度按题设判断。');
  else if(/能级|巴耳末|谱线数|激发能与电离能/.test(p.title))p.visual=newVisual('energy_levels','能级由低到高排列，未标出所求跃迁路径。');
  else if(/定态|跃迁与光子|轨道|允许轨道/.test(p.title))p.visual=newVisual('bohr','玻尔历史模型示意，两处电子标记表示同一电子跃迁前后的位置。');
 }
 if(key==='大学物理A:7')for(const p of slides){
  if(!p.visual&&/飞轮匀减速/.test(p.title))p.visual={source:path.join(work,'figures','flywheel-generic.svg'),layout:'split-right',alt:'飞轮与制动力矩',caption:'飞轮绕固定轴转动，制动力矩与初始转向相反。'};
  else if(!p.visual&&/转速|角位移|角运动学/.test(p.title))p.visual=structuredClone(sources.find(l=>l.course==='大学物理1'&&l.lessonNo===6).slides[2].visual);
  else if(!p.visual&&/多个力矩|绕指定轴|合力为零/.test(p.title))p.visual=structuredClone(sources.find(l=>l.course==='大学物理1'&&l.lessonNo===6).slides[4].visual);
 }
 if(key==='大学物理B:14')for(const p of slides){
  if(!p.visual&&p.role!=='题目与参考答案'&&/自由度|平均能量|同摩尔|整体平移|整体动能/.test(p.title))p.visual=structuredClone(sources.find(l=>l.course==='大学物理2'&&l.lessonNo===13).slides[5].visual);
 }
 for(const p of slides)if(p.visual?.source?.includes(path.join(work,'figures'))&&p.visual.source.endsWith('.png'))p.cue+='\n配图为AI生成的教学概念示意，数值计算以题设和正文为准，不用图像尺寸读数。';
 lessons.push({course,lessonNo:no,week,chapter,title,slides});
}
await fs.writeFile(path.join(work,'ab_content.json'),JSON.stringify({version:1,calendarPolicy:{ignoreAcademicYear:true,BWeek3BlankHoursAssignedToWeek13:4,userConfirmed:true},lessons},null,2)+'\n');
console.log(JSON.stringify({lessons:lessons.length,pages:lessons.reduce((n,l)=>n+l.slides.length,0),courses:lessons.map(l=>`${l.course}:${l.lessonNo} ${l.slides.length}页`)}));

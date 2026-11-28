import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve('tmp/physics_ab_20261014'),file=path.join(work,'ab_content.json');
const data=JSON.parse(await fs.readFile(file,'utf8'));
const assets=JSON.parse(await fs.readFile(path.join(work,'asset_refinements.json'),'utf8'));
const cat=JSON.parse(await fs.readFile(path.join(work,'source_catalog.json'),'utf8')).lessons;
const corrections=[];
const add=(s,text)=>{if(!s.body.includes(text))s.body+='\n\n- '+text;};
const visual=(name,caption)=>({source:path.join(work,'figures',name+'.png'),layout:'split-right',alt:caption,caption});
for(const l of data.lessons)for(const s of l.slides){
 const before=JSON.stringify(s),key=`${l.course}:${l.lessonNo}`;
 s.body=s.body.split(/(\$\$[\s\S]*?\$\$)/g).map((b,i)=>i%2?b:b.replace(/(?<![A-Za-z0-9_])([A-Za-z])_([A-Za-z0-9]+)(?![A-Za-z0-9])/g,'$1<sub>$2</sub>').replace(/(?<!\\)\\[ \t]*(?=\n|$)/g,'')).join('');
 if(key==='大学物理A:3'&&s.title==='圆周运动的角位置'){
  s.body=s.body.replace('同向沿圆周运动时，弧长s=RΔθ','单向沿圆周运动时，弧长s=R|Δθ|');
  if(!s.speech.includes('绝对值'))s.speech+='弧长取非负值，单向运动时等于半径乘角位移的绝对值。';
 }
 if(key==='大学物理A:4'&&s.title==='判断题：摩擦力能否帮助物体加速'){
  const source=cat.find(c=>c.course==='大学物理1'&&c.lessonNo===5);
  s.visual={source:path.join(source.dir,'assets','scene-friction-scenes.png'),layout:'split-right',alt:'观察上半幅传送带与物块',caption:'只观察上半幅：物块置于向右加速的传送带上。'};
 }
 if(key==='大学物理A:5'){
  s.body=s.body.replace(/(?<![A-Za-z])I(?![A-Za-z])/g,'J');
  s.speech=s.speech.replace(/冲量I/g,'冲量J');
 }
 if(key==='大学物理A:7'&&s.title==='合力为零与合力矩为零')delete s.visual;
 if(key==='大学物理A:8'&&s.title==='功—能法交叉核验'){
  s.title='功—能法的结果核验';
  s.body='- 固定轴和转动惯量保持不变\n\n- 动力学积分与功—能方法应得到相同结果\n\n- 驱动力矩做正功，阻力矩做负功\n\n$$\nW=\\Delta K_r=\\frac12 I(\\omega_2^2-\\omega_1^2)\n$$';
  s.speech='转动动能定理可以检验前面的动力学结果。请先写清转轴，再比较两个状态的角速度，不能把一个角速度对应的动能当作动能变化。转轴固定、转动惯量不变时，力矩的总功等于末初转动动能之差。若用转动定律先求角加速度，再积分得到角速度和角位移，把这些量代回功的表达式，应与动能差一致。检验时同时看正负号：加速过程的净功通常为正，制动过程的净功为负。数值不一致时，优先检查力矩符号、转过的角度是否用了弧度，以及转动惯量对应的转轴。';
  s.cue='以本课已求出的转动惯量为例，板书一般核验关系，不引入未给条件的36 J数值。';
 }
 if(key==='大学物理A:11'&&s.title==='中点例题的分场计算'){
  s.visual=structuredClone(l.slides.find(p=>p.role==='题目'&&p.title==='例题｜异号电荷中点场强').visual);
 }
 if(key==='大学物理A:14'){
  if(s.title==='净电荷在导体表面')delete s.visual;
  if(s.title==='取向极化')s.visual=visual('orientation','左侧无外场时取向杂乱，右侧外场使取向产生统计偏向。');
  if(/极化对总电场|课堂判断：介质中的电场/.test(s.title)&&s.role!=='题目与参考答案')s.visual=visual('dielectric_full','介质完全填满两极板间隙，区分自由电荷与表面束缚电荷。');
 }
 if(key==='大学物理A:16'){
  if(s.title==='拓展例题｜圆线圈中心磁场'){
   s.body=s.body.replace('求圆心磁场\n','求圆心磁场大小\n');
   if(s.role==='题目与参考答案')add(s,'方向示例：若从正面看电流逆时针，则B指向观察者。');
  }
  if(s.title==='圆弧中心的磁场'){
   s.body=s.body.replace('每个电流元距圆心均为R','各电流元到圆心的距离均为R');
   delete s.visual;
  }
 }
 if(key==='大学物理A:17'){
  if(s.title==='独立练习：线圈转到平衡位置')delete s.visual;
  if(s.title==='闭合线圈的合力与力矩')s.visual=structuredClone(cat.find(c=>c.course==='大学物理1'&&c.lessonNo===13).slides[25].visual);
 }
 if(key==='大学物理A:18'&&s.title==='对称性是把积分变代数的条件'){
  s.body=s.body.replace('环路上B大小应可视为常量','各有效积分段上B大小为常量，矩形环路须分段计算');
  const explanation='注意这里是各有效积分段上分别保持常量，并非整个矩形环路具有同一个磁感应强度。';
  s.speech=s.speech.replaceAll(explanation,'')+explanation;
 }
 if(key==='大学物理A:19'&&s.role==='题目与参考答案'&&s.title===l.slides[22].title){
  s.visual=structuredClone(l.slides[22].visual);
 }
 if(key==='大学物理B:7'){
  if(s.title==='稳定干涉与条纹可见度')add(s,'以下强度式取两束光振动方向相同。');
  if(s.title==='光程差与干涉结果')add(s,'明暗条件取初相相同且无额外反射相变，有相变时须另计。');
 }
 if(key==='大学物理B:14'){
  if(s.title==='从单分子平均能量到内能'){
   s.body=s.body.replace(',\\quad C_{V,m}=\\frac{i}{2}R','');
   s.speech='先用均分定理求单个分子的平均总能量，再乘全部分子数，就得到整份气体的总内能。分子数乘玻尔兹曼常量等于物质的量乘气体常量，于是微观求和转换为摩尔形式。请比较一摩尔与两摩尔同种气体，温度相同并不意味着总内能相同。固定有效自由度与物质的量以后，温度变化带来的内能变化只取决于温差。请区分单分子的平均能量、整份气体的总内能和宏观整体运动的动能，前两者的联系是统计求和，第三项不计入内能。';
   s.cue='板书从单分子求和到总内能，热容的推导留到热力学第一定律部分。';
  }
  if(s.title==='刚性非线性三原子分子的自由度')delete s.visual;
 }
 if(key==='大学物理B:10'&&s.title==='单缝衍射计算方法')add(s,'有透镜时屏位于后焦平面，式中D=f；无透镜的远场近似中D为屏距。');
 if(key==='大学物理B:19'){
  const figures={'经典理论的短波困难':['ultraviolet_catastrophe','同一温度下，经典长波公式外推到短波端会发散。'],'遏止电压与最大初动能':['photoelectric_iv','固定频率时，光强改变饱和电流而不改变遏止电压。'],'光电实验的图像辨析':['stopping_voltage','同一金属的遏止电压由频率决定，单光子弱场条件下不随光强改变。']};
  if(figures[s.title]){const [name,caption]=figures[s.title];s.visual={source:path.join(work,'figures',name+'.svg'),layout:'split-right',alt:caption,caption};}
 }
 if(key==='大学物理B:20'){
  s.body=s.body.replaceAll('\\varphi','\\theta').replaceAll('φ','θ');
  s.speech=s.speech.replaceAll('φ','θ');
  s.body=s.body.replace('入射电子近似静止且束缚可忽略','散射前电子近似静止且束缚可忽略');
  if(s.title==='微例题：90°康普顿散射')s.visual={source:path.join(work,'figures','compton90.svg'),layout:'split-right',alt:'90度康普顿散射几何',caption:'入射光子、90°散射光子与反冲电子的方向示意，不按比例。'};
  s.title=s.title.replace('综合辨析：两种光子相互作用','综合辨析：光子与物质的能量交换');
 }
 if(key==='大学物理B:17'){
  s.title=s.title.replace('循环过程与卡诺循环的整体图景','循环热机与能量流向');
  s.body=s.body.replace('循环过程与卡诺循环的整体图景','循环热机与能量流向').replace('本课落点：运用卡诺效率判断理论上限','本课落点：计算一般热机效率与制冷系数');
  if(s.title==='循环题的求解顺序')s.body=s.body.replace('最后求效率并与卡诺上限比较','最后求一般热机效率，理论上限留待下次课').replace('0\\le\\eta\\le\\eta_C<1\\quad(T_2>0)','0\\le\\eta<1');
  if(s.title==='制冷系数衡量搬热能力'){
   s.body=s.body.replace('制冷机消耗功A从冷源吸热Q₂','制冷机消耗输入功A<sub>in</sub>，从冷源吸热Q₂').replace('\\frac{Q_2}{A}','\\frac{Q_2}{A_{\\rm in}}');
   add(s,'输入功的大小A<sub>in</sub>=−A<sub>net</sub>>0，与气体对外做功的符号约定一致。');
   s.visual={source:path.join(work,'figures','refrigerator.svg'),layout:'split-right',alt:'制冷机能流方向',caption:'输入功的大小取正，气体一周对外净功为负。'};
  }
  if(s.title==='p-V图上的功与循环方向')s.visual.caption='约定A为气体对外做功，方向决定有向面积的正负。';
  if(s.title==='练习：矩形循环的能量账本')s.visual={source:path.join(work,'figures','rectangle_cycle.svg'),layout:'split-right',alt:'顺时针矩形循环',caption:'两条等压线和两条等容线构成顺时针循环，图中不标所求结果。'};
 }
 if(key==='大学物理B:18'){
  s.body=s.body.replace('温差增大时，相同输入功所能搬走的热量减少','冷源温度不变而温差增大时，相同输入功所能搬走的热量减少');
  s.speech=s.speech.replace('搬运跨越的温差越大，通常越需要付出功的代价，理想系数也会降低','固定冷源温度而提高热源温度时，搬运跨越的温差越大，理想系数越低');
  if(s.visual?.source.includes('slide-14.svg'))s.visual={source:path.join(work,'figures','refrigerator.svg'),layout:'split-right',alt:'制冷机能流方向',caption:'输入功的大小A<sub>in</sub>取正，与气体对外做功的符号区分。'};
 }
 const derived=assets.find(a=>a.course===l.course&&a.lessonNo===l.lessonNo&&a.title===s.title&&a.role===s.role&&s.visual?.source&&path.resolve(a.source)===path.resolve(s.visual.source));
 if(derived)s.visual={...s.visual,source:derived.output};
 if(JSON.stringify(s)!==before)corrections.push({course:l.course,lessonNo:l.lessonNo,title:s.title,role:s.role});
}
await fs.writeFile(file,JSON.stringify(data,null,2)+'\n');
await fs.writeFile(path.join(work,'content_refinement_audit.json'),JSON.stringify({inputSha256:crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex'),corrections},null,2)+'\n');
console.log(JSON.stringify({refinedPages:corrections.length,lessons:[...new Set(corrections.map(c=>c.course+':'+c.lessonNo))]}));

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const sourcePath = path.join(ROOT, 'tmp', 'lesson_data', 'visuals_course1.json');
const outputPath = path.join(ROOT, 'tmp', 'lesson_data', 'visuals_course1_expanded.json');

const PDFs = {
  motion: '教学素材/课程PPT/湖南大学/大物1-混合教学PPT+教案（2022春）/质点运动学/大物1-运动学-混合教学.pdf',
  newton: '教学素材/课程PPT/湖南大学/大物1-混合教学PPT+教案（2022春）/牛顿运动定律/大物1-牛顿运动定律(新)-混合教学.pdf',
  momentum: '教学素材/课程PPT/湖南大学/大物1-混合教学PPT+教案（2022春）/动量角动量+动能机械能/大物1-动量和角动量(2021)-混合教学.pdf',
  energy: '教学素材/课程PPT/湖南大学/大物1-混合教学PPT+教案（2022春）/动量角动量+动能机械能/大物1-功和能(2021)-混合教学.pdf',
  rigid: '教学素材/课程PPT/湖南大学/大物1-混合教学PPT+教案（2022春）/刚体转动/大物1-刚体-混合教学).pdf',
  electrostatic: '教学素材/课程PPT/湖南大学/混合教学-合集/混合教学-PPT/大物2-真空中静电场（1+1+1合并）.pdf',
  magnetic: '教学素材/课程PPT/湖南大学/混合教学-合集/混合教学-PPT/大物2-稳恒磁场（1+1+1合并）.pdf',
  induction: '教学素材/课程PPT/湖南大学/混合教学-合集/混合教学-PPT/大物2-电磁场（1+1+1合并）.pdf',
};

const v = (lessonNo, slide, sourcePdf, sourcePage, alt, caption, cropHint = 'center', cropBox) => ({
  course: '大学物理1', lessonNo, slide, sourcePdf, sourcePage, alt, caption,
  credit: '湖南大学混合教学课件', cropHint, ...(cropBox ? { cropBox } : {}),
});

const additions = [
  v(1, 10, PDFs.motion, 12, '三维坐标系中初末位置矢量、轨迹和位移矢量关系图', '位移由初末位置决定，和实际轨迹长度不同。', 'right', [0.43, 0.12, 0.98, 0.88]),
  v(1, 18, PDFs.motion, 11, '三个坐标分量随时间变化并组成位置矢量的运动方程图', '给出位置随时间的函数，就建立了运动的完整描述。'),
  v(1, 21, PDFs.motion, 4, '力学研究对象及运动学、动力学、静力学分支示意页', '运动描述是力学建模的起点，后续规律都以清晰的研究对象为基础。'),

  v(2, 10, PDFs.motion, 15, '平均速度与瞬时速度定义以及曲线切线方向示意图', '时间间隔趋近于零时，平均速度趋近瞬时速度。'),
  v(2, 18, PDFs.motion, 21, '由二维位置函数求轨迹、速度和加速度的分步例题', '位置函数通过求导连接速度和加速度。'),
  v(2, 21, PDFs.motion, 24, '抛物线运动方程及指定时刻位移、速度、加速度计算图', '运动方程可同时给出轨迹形状和瞬时运动状态。'),

  v(3, 10, PDFs.newton, 7, '牛顿定律解题流程：隔离体、受力分析、正交分解和列方程', '规范流程能把复杂情境转化为可检验的分量方程。'),
  v(3, 14, PDFs.newton, 9, '摆球圆弧运动的切向、法向受力与坐标分解图', '曲线运动中应沿切向和法向分别列牛顿第二定律。'),
  v(3, 18, PDFs.newton, 20, '斜面上物块在地面系与斜面系中的受力和加速度分解图', '同一斜面问题在惯性系与非惯性系中可采用不同建模路径，但必须保持受力和参考系一致。'),

  v(4, 10, PDFs.momentum, 7, '质点系统动量守恒条件和总动量关系式', '系统合外力冲量为零时，总动量保持不变。'),
  v(4, 18, PDFs.momentum, 25, '爆炸碎片运动与质心位置关系的示意例题', '内力可以改变各部分运动，却不改变无外力系统的质心运动。'),
  v(4, 21, PDFs.momentum, 20, '扳手抛掷过程与质心轨迹连续照片及坐标示意图', '复杂系统的质心运动反映整体动量的演化。'),

  v(5, 10, PDFs.energy, 2, '恒力功与变力功的路径积分几何图', '功把力在位移方向的分量沿过程累积起来。'),
  v(5, 18, PDFs.energy, 18, '系统外力与非保守内力做功等于机械能增量的功能原理', '有摩擦时，机械能变化由非保守功统一描述。'),
  v(5, 21, PDFs.energy, 10, '不同质量车辆碰撞情境与安全判断示意图', '动能随质量成正比、随速度平方增长，说明高速制动与碰撞的风险。'),

  v(6, 10, PDFs.rigid, 10, '由质点角动量推得刚体定轴转动定律M等于I乘角加速度', '转动惯量连接合力矩与角加速度。'),
  v(6, 18, PDFs.rigid, 15, '均匀细杆绕中心轴与端点轴的转动惯量推导图', '平行轴定理把质心轴结果迁移到新的平行转轴。'),
  v(6, 21, PDFs.rigid, 26, '力矩做功的微元几何关系示意图', '力矩沿角位移累积所做的功改变转动动能。'),

  v(7, 10, PDFs.momentum, 29, '质点角动量变化率与合外力矩的矢量推导', '合外力矩决定角动量变化率。'),
  v(7, 18, PDFs.momentum, 30, '角冲量等于角动量增量的积分关系图', '力矩随时间的累积就是角冲量。'),
  v(7, 21, PDFs.rigid, 32, '定轴刚体角动量定理与角冲量公式汇总', '对固定转轴，角冲量可直接连接初末角速度。'),

  v(8, 10, PDFs.momentum, 34, '滑轮两侧悬挂不同质量时角动量守恒判断题与装置图', '选定系统后，需检查外力矩是否可以忽略。'),
  v(8, 18, PDFs.rigid, 36, '小球与细棒弹性碰撞中的动量和角动量方程图', '转动碰撞常需把线动量、角动量和能量条件组合使用。'),
  v(8, 21, PDFs.rigid, 43, '陀螺仪结构模型与实验装置照片', '高速转子的角动量方向具有稳定性，是姿态测量与控制的重要基础。'),

  v(9, 10, PDFs.electrostatic, 6, '扭秤装置、点电荷受力方向和库仑定律矢量表达图', '库仑定律给出两个点电荷间作用力的大小与方向。'),
  v(9, 18, PDFs.electrostatic, 10, '正负试探电荷受力方向与电场叠加原理示意图', '电场由场源决定，多个场源的场强按矢量叠加。'),
  v(9, 21, PDFs.electrostatic, 13, '电偶极子轴线上场强分解和远场近似图', '电偶极子展示了对称性与远场近似如何简化电场计算。'),

  v(10, 10, PDFs.electrostatic, 26, '任意闭合曲面穿入穿出电力线与高斯定理公式图', '闭合面净电通量只由面内净电荷决定。'),
  v(10, 18, PDFs.electrostatic, 30, '非均匀体电荷密度球体的高斯面与场强分区图', '球内包围电荷必须随高斯面半径重新积分。'),
  v(10, 21, PDFs.electrostatic, 35, '无限大均匀带电平面薄柱高斯面与两侧场分布图', '平面对称性使两个底面的通量贡献相等。'),

  v(11, 10, PDFs.electrostatic, 38, '点电荷场中两条不同路径与电场做功示意图', '静电力做功与路径无关，因此可以定义电势。'),
  v(11, 18, PDFs.electrostatic, 41, '电势能、电势差、零电势点与单位关系汇总图', '电势是单位正电荷的电势能，电势差由电场做功定义。'),
  v(11, 21, PDFs.electrostatic, 55, '等势面、电势梯度与电场方向几何关系图', '电场垂直等势面并指向电势下降最快的方向。'),

  v(12, 10, PDFs.magnetic, 14, '磁感应线、磁通量面元和磁场高斯定理示意图', '磁力线闭合，任意闭合面的净磁通量为零。'),
  v(12, 18, PDFs.magnetic, 88, '洛伦兹力方向、叉乘关系与带电粒子实验照片组合图', '洛伦兹力始终垂直速度，只改变运动方向。'),
  v(12, 21, PDFs.magnetic, 89, '带电粒子斜入射磁场形成螺旋轨迹的分解图', '平行分量决定螺距，垂直分量决定回旋半径。'),

  v(13, 10, PDFs.magnetic, 27, '运动电荷等效为电流元并产生磁场的微观推导图', '毕奥—萨伐尔定律可由许多运动电荷的磁场叠加理解。'),
  v(13, 18, PDFs.magnetic, 30, '圆形电流轴线上电流元与场点几何关系图', '圆电流的对称性使横向磁场分量抵消、轴向分量相加。'),
  v(13, 21, PDFs.magnetic, 81, '载流线圈磁矩、安培力偶与磁力矩方向示意图', '外磁场对载流线圈施加磁力矩，使磁矩趋向与磁场同向。'),

  v(14, 10, PDFs.magnetic, 47, '安培环路定理标题页及静电场环流与磁场环流对比', '稳恒磁场的闭合环流由环路包围电流决定。'),
  v(14, 18, PDFs.magnetic, 57, '长螺线管矩形安培环路及管内均匀磁场图', '恰当环路使只有管内长边对磁场环流有贡献。'),
  v(14, 21, PDFs.magnetic, 59, '环形线圈实物、安培环路及管内磁场公式图', '环形对称使磁场沿同心圆方向，并随半径变化。'),

  v(15, 10, PDFs.induction, 6, '磁铁进出线圈、检流计偏转和楞次定律实验图', '感应电流的磁场总是反抗磁通量的变化。'),
  v(15, 18, PDFs.induction, 16, '导体棒切割磁感线产生动生电动势的受力与回路图', '导体中电荷受到qv×B作用而分离，形成两端电势差。'),
  v(15, 21, PDFs.induction, 24, '旋转线圈发电机结构、磁通变化和正弦电动势关系图', '周期改变磁通量可产生随时间变化的感应电动势。'),

  v(16, 10, PDFs.induction, 45, '长螺线管自感系数由匝密度、体积和介质决定的推导图', '线性线圈的磁通链与电流成正比，比例系数就是自感。'),
  v(16, 18, PDFs.induction, 51, '自感电动势做功与线圈磁场能量关系图', '建立电流时电源做功储存在磁场中。'),
  v(16, 21, PDFs.induction, 52, '磁场能量密度B平方除以二倍磁导率的公式图', '磁场能量分布在有磁场的空间，而非只存在于导线内部。'),
];

const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
const slideRemap = new Map([[3, 3], [5, 6], [7, 14]]);
const retained = source.visuals.map((item) => {
  const target = slideRemap.get(Number(item.slide));
  if (!target) throw new Error(`unexpected existing slide ${item.lessonNo}/${item.slide}`);
  return { ...item, slide: target };
});
// 视觉条目整体移动到与扩展后语义最贴合的页，source/caption/alt/crop始终作为一体保留。
const targetOverrides = new Map([
  ['3:15', 21],
  ['4:14', 18], ['4:25', 14],
  ['6:18', 18], ['6:15', 6],
  ['7:37', 18], ['7:30', 14],
  ['9:59', 21], ['9:13', 14],
  ['10:34', 18], ['10:30', 14],
  ['12:94', 21], ['12:89', 14],
  ['14:55', 18], ['14:60', 21], ['14:57', 14], ['14:59', 6],
  ['15:13', 14], ['15:27', 21], ['15:6', 6], ['15:16', 10], ['15:24', 18],
]);
const visuals = [...retained, ...additions]
  .map((item) => ({ ...item, slide: targetOverrides.get(`${item.lessonNo}:${item.sourcePage}`) ?? item.slide }))
  .sort((a, b) => a.lessonNo - b.lessonNo || a.slide - b.slide);

const requiredSlides = '3,6,10,14,18,21';
const sourceKeys = new Set();
for (let lessonNo = 1; lessonNo <= 16; lessonNo += 1) {
  const lessonVisuals = visuals.filter((item) => item.lessonNo === lessonNo);
  const slides = lessonVisuals.map((item) => item.slide).join(',');
  if (lessonVisuals.length !== 6 || slides !== requiredSlides) {
    throw new Error(`lesson ${lessonNo}: expected visual slides ${requiredSlides}, got ${slides}`);
  }
}
for (const item of visuals) {
  const key = `${item.sourcePdf}#${item.sourcePage}`;
  if (sourceKeys.has(key)) throw new Error(`duplicate source page ${key}`);
  sourceKeys.add(key);
  const sourcePdf = path.join(ROOT, item.sourcePdf);
  if (!fs.existsSync(sourcePdf)) throw new Error(`missing source PDF ${sourcePdf}`);
}
if (visuals.length !== 96) throw new Error(`expected 96 visuals, got ${visuals.length}`);

fs.writeFileSync(outputPath, `${JSON.stringify({ visuals }, null, 2)}\n`, 'utf8');
console.log(`wrote ${outputPath} (${visuals.length} visuals, ${sourceKeys.size} unique source pages)`);

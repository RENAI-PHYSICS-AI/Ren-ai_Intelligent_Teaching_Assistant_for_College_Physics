import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const inputPath = path.join(root, 'tmp', 'lesson_data', 'visuals_course2.json');
const outputPath = path.join(root, 'tmp', 'lesson_data', 'visuals_course2_expanded.json');
const original = JSON.parse(fs.readFileSync(inputPath, 'utf8')).visuals;
const targetSlides = [3, 6, 10, 14, 18, 21];

const additions = {
  1: [
    [5, '旋转矢量在坐标轴上的投影示意图', '用旋转矢量统一表示振幅、相位和瞬时位移。'],
    [13, '由初始位移和初始速度确定振幅与初相位的公式', '把初始条件转化为振幅和初相位，并强调象限判断。'],
    [16, '单摆、复摆与弹簧振子动力学模型对比', '比较常见简谐振子的回复力与固有角频率。']
  ],
  2: [
    [26, '同向同频振动同相与反相时的合振幅极值', '通过相量图比较完全加强和完全减弱。'],
    [31, '频率接近的两个振动形成拍的波形与相量图', '展示快振动和慢包络共同形成拍现象。'],
    [45, '互相垂直不同频振动的李萨如轨迹示意图', '由轨迹闭合形状识别频率比和运动方向。']
  ],
  3: [
    [7, '绳上各质点在四分之一周期时刻的运动位置序列', '跟踪介质质点的振动与波形的整体传播。'],
    [11, '波长、频率和波速等波的特征量说明图', '从空间周期和时间周期理解u=λf。'],
    [25, '平面简谐波在不同时刻的波形平移图', '通过固定位置和固定时刻两种截面理解波函数。']
  ],
  4: [
    [34, '行波质元机械能随时间变化及能量交换说明', '说明行波中质元能量不是常量，能量会随波传递。'],
    [35, '行波瞬时能量密度与平均能量密度曲线', '比较瞬时能量密度和一个周期的平均值。'],
    [38, '平面波与球面波在不同截面上的能量分布', '用几何扩散解释球面波强度随距离平方衰减。']
  ],
  5: [
    [49, '水波槽中两相干波源形成稳定干涉的照片', '从真实水波图样辨认加强区和减弱区。'],
    [53, '两相干波合振幅与光强随相位差变化关系', '把空间相位差转化为稳定强弱分布。'],
    [60, '驻波中波节、波腹及相邻质点相位关系图', '识别固定波节以及波节两侧振动反相的特点。']
  ],
  6: [
    [7, '稳定光干涉所需的频率、振动方向和相位条件', '归纳产生清晰稳定条纹的相干条件。'],
    [8, '分波面法与分振幅法获得相干光的原理图', '比较两种从同一光源获得相干光的方法。'],
    [20, '介质中光程、光程差与几何路程关系图', '用光程统一计算不同介质中的相位积累。']
  ],
  7: [
    [11, '杨氏双缝明暗条纹位置的几何推导图', '由屏上坐标和光程差推导明暗条纹位置。'],
    [12, '双缝条纹等间距特点与光强分布曲线', '读出条纹间距并比较明暗极值。'],
    [15, '白光双缝干涉中不同颜色条纹的重叠规律', '解释中央白纹与高级彩色条纹的形成。']
  ],
  8: [
    [30, '空气劈尖实验装置、光路与等厚条纹示意图', '把膜厚的线性变化与等间距直条纹对应起来。'],
    [38, '牛顿环几何关系与反射明暗环半径公式', '从球面几何推导环半径平方与级次成正比。'],
    [52, '迈克耳孙干涉仪分束、反射与重合光路结构图', '展示两臂光程差如何转换为干涉条纹。']
  ],
  9: [
    [5, '夫琅禾费单缝衍射的透镜与观察屏实验光路', '说明透镜把同方向衍射光会聚到屏上一点。'],
    [7, '单缝暗纹条件与中央明纹几何关系汇总图', '从第一级暗纹界定中央明纹的角宽度。'],
    [9, '单缝衍射光强分布曲线与真实条纹对照', '比较中央主极大和逐渐减弱的次级明纹。']
  ],
  10: [
    [34, '多缝光栅夫琅禾费衍射装置与光路图', '标出光栅常量、衍射角和透镜焦平面。'],
    [36, '相邻缝光程差与光栅主极大方程示意图', '由相邻缝同相条件建立光栅方程。'],
    [48, '两条相近谱线的光栅分辨本领示意图', '用瑞利判据说明级次和有效缝数对分辨率的影响。']
  ],
  11: [
    [4, '起偏器和检偏器透光轴夹角及明暗变化图', '用旋转检偏器识别线偏振光。'],
    [5, '马吕斯定律的电场投影与强度推导图', '从振幅投影推导透射强度的余弦平方关系。'],
    [10, '玻璃片堆在布儒斯特角入射下产生偏振光', '展示多次反射和折射对偏振态的选择作用。']
  ],
  12: [
    [5, '大量气体分子的统计假设与各向同性关系', '从单分子随机运动过渡到稳定宏观平均量。'],
    [7, '单个分子碰撞器壁并传递法向冲量的几何图', '用碰撞冲量建立压强的微观模型。'],
    [11, '温度、摩尔质量与方均根速率关系式', '比较温度和分子质量对特征速率的影响。']
  ],
  13: [
    [15, '每个二次型自由度平均分配kT/2能量的示意', '把自由度数与分子平均能量联系起来。'],
    [17, '理想气体内能与自由度、物质的量和温度关系', '从单分子平均能量得到气体总内能。'],
    [36, '最概然速率、平均速率与方均根速率公式比较', '辨析三种统计速率的大小与适用场景。']
  ],
  14: [
    [5, '焦耳实验与内能是状态函数的示意图', '说明内能变化只由始末状态决定。'],
    [9, '理想气体等体过程的p—V图与能量关系', '等体过程不做体积功，热量全部改变内能。'],
    [12, '理想气体等压过程的p—V图与热量分配', '把等压吸热分成内能增加和膨胀做功。']
  ],
  15: [
    [16, '理想气体可逆绝热过程的过程方程汇总', '展示pV的γ次方和TV的γ−1次方保持不变。'],
    [18, '同一初态出发的等温线与绝热线斜率比较', '说明绝热线更陡以及膨胀降温。'],
    [27, '多方过程方程与等压、等温、绝热等特例曲线', '用统一指数识别多种准静态过程。']
  ],
  16: [
    [40, '制冷机的热量流向、输入功与制冷系数示意', '把逆循环的能量账本与热机区分开。'],
    [42, '空气标准斯特林循环的四段p—V过程图', '展示循环由等温和等体过程组合而成。'],
    [62, '卡诺循环两段等温和两段绝热过程及效率推导', '由可逆卡诺循环得到只与热源温度有关的效率。']
  ]
};

const expanded = [];
for (let lessonNo = 1; lessonNo <= 16; lessonNo += 1) {
  const old = original.filter(v => v.lessonNo === lessonNo).sort((a, b) => a.slide - b.slide);
  if (old.length !== 3) throw new Error(`Lesson ${lessonNo}: expected 3 original visuals`);
  const sourcePdf = old[0].sourcePdf;
  const credit = old[0].credit;
  const added = additions[lessonNo];
  if (!added || added.length !== 3) throw new Error(`Lesson ${lessonNo}: additions missing`);

  const six = [
    { ...old[0] },
    { course: '大学物理2', lessonNo, sourcePdf, sourcePage: added[0][0], alt: added[0][1], caption: added[0][2], credit, cropHint: 'full' },
    { ...old[1] },
    { course: '大学物理2', lessonNo, sourcePdf, sourcePage: added[1][0], alt: added[1][1], caption: added[1][2], credit, cropHint: 'full' },
    { ...old[2] },
    { course: '大学物理2', lessonNo, sourcePdf, sourcePage: added[2][0], alt: added[2][1], caption: added[2][2], credit, cropHint: 'full' }
  ];
  six.forEach((visual, index) => expanded.push({ ...visual, slide: targetSlides[index] }));
}

const sourceKeys = expanded.map(v => `${v.sourcePdf}#${v.sourcePage}`);
if (expanded.length !== 96) throw new Error(`Visual count ${expanded.length}`);
if (new Set(sourceKeys).size !== 96) {
  const duplicates = sourceKeys.filter((key, i) => sourceKeys.indexOf(key) !== i);
  throw new Error(`Duplicate source pages: ${[...new Set(duplicates)].join(', ')}`);
}
for (let lessonNo = 1; lessonNo <= 16; lessonNo += 1) {
  const slides = expanded.filter(v => v.lessonNo === lessonNo).map(v => v.slide);
  if (JSON.stringify(slides) !== JSON.stringify(targetSlides)) throw new Error(`Lesson ${lessonNo}: bad target slides`);
  for (const visual of expanded.filter(v => v.lessonNo === lessonNo)) {
    const absolutePdf = path.join(root, visual.sourcePdf);
    if (!fs.existsSync(absolutePdf)) throw new Error(`Missing source PDF ${visual.sourcePdf}`);
  }
}

fs.writeFileSync(outputPath, JSON.stringify({ visuals: expanded }, null, 2) + '\n', 'utf8');
console.log(`Wrote ${outputPath}`);
console.log(`Visuals: ${expanded.length}; unique source pages: ${new Set(sourceKeys).size}; target slides: ${targetSlides.join('/')}`);

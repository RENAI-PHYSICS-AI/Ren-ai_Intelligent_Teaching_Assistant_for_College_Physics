import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(workspace, 'tmp/lesson_data/course2_textbook_homework.json');
const output = path.join(workspace, 'tmp/lesson_data/course2_full_question_answers.json');
const original = JSON.parse(await fs.readFile(source, 'utf8'));
const course = structuredClone(original);
const correctedPages = [];

assert.equal(course.lessons.length, 16, 'Expected all 16 University Physics 2 lessons');

function updatePage(lessonNumber, pageNumber, changes) {
  const lesson = course.lessons.find(item => item.no === lessonNumber);
  const slide = lesson?.slides[pageNumber - 1];
  assert.ok(slide?.answer, `Lesson ${lessonNumber}, page ${pageNumber} must have an answer`);
  if (changes.bullets) {
    assert.ok(changes.bullets.length <= 4, 'Question text must have at most four bullets');
  }
  Object.assign(slide, changes);
  correctedPages.push({ lesson: lessonNumber, page: pageNumber });
}

updatePage(2, 7, {
  bullets: ['两个同方向同频振动的振幅都为A', '相位差Δφ=π/3', '求合振幅并判断是否达到最大'],
});
updatePage(2, 13, {
  bullets: ['两个同方向同频振动的振幅为A₁、A₂，Δφ=0时合振幅是多少？', 'Δφ=π/2时合振幅是多少？', 'Δφ=π时合振幅是多少？'],
});
updatePage(4, 7, {
  bullets: ['理想弦上行波 y=Acos(ωt−kx)', '分别判断波峰处的质点瞬时速度与波形斜率', '波峰处瞬时波动能量密度是否最大？说明理由'],
  answer: '波峰处质点瞬时速度与波形斜率均为零。理想弦上行波的局部动能与势能密度都与sin²相位成正比，因此波峰处瞬时波动能量密度为零，并非最大。',
});
updatePage(4, 9, {
  bullets: ['同一根弦，张力和波速不变，频率变为2倍', '振幅变为原来的1/2', '比较平均功率'],
});
updatePage(4, 13, {
  bullets: [
    '理想无色散弦上行波中，波速u与质点速度v_y有何区别？',
    '分别写出波速、质点速度及传输功率的单位',
    '波的能量沿什么方向输运，与哪一种速度对应？',
  ],
  answer: '波速u描述波形传播，质点速度v_y=∂y/∂t描述质点振动，两者单位均为m/s。传输功率单位为W，强度单位为W/m²。理想无色散行波的能量沿传播方向以波速u输运。',
});
updatePage(5, 7, {
  bullets: ['理想驻波 y=2Asin(kx)cosωt', '处在波节的介质质点是否运动？', '请根据振幅因子与位移随时间的变化说明理由'],
});
updatePage(5, 9, {
  bullets: ['驻波 y=2Asin(kx)cosωt，k=2π/λ', '写出波节位置及相邻波节距离', '写出波腹位置及相邻波腹距离'],
  answer: '波节位置x=nλ/2，波腹位置x=(2n+1)λ/4，n为整数。相邻波节或相邻波腹的距离均为λ/2。',
});
updatePage(5, 20, {
  bullets: ['理想弦一端固定、一端自由，弦长L=0.80 m', '波速仍为64 m/s', '求基频与下一允许频率'],
});
updatePage(6, 20, {
  bullets: ['两束光原先等光程', '两路均垂直通过相同n、相同d的玻璃片，替代同厚度空气', '判断光程差和条纹是否改变'],
});
updatePage(7, 20, {
  bullets: ['装置整体浸入折射率n=1.50的液体，几何尺寸不变', '原条纹间距3.6 mm，光源频率不变', '求浸入液体后的条纹间距'],
});
updatePage(9, 13, {
  bullets: ['双缝干涉与单缝衍射的共同物理基础是什么？', '比较两个模型中参与叠加的次波源分布', '次波源分布的差别如何影响条纹结构？'],
});
updatePage(10, 22, {
  bullets: [
    '易错：把线密度直接代入光栅方程',
    '易错：最大级次取四舍五入值',
    '检测：同一光栅的同一非零级谱线均存在时，红光与蓝光谁离中心更远？',
    'A.红光  B.蓝光  C.相同  D.不确定',
  ],
  answer: 'A。同一非零级次下，红光波长较长，|sinθ|较大，谱线离中心更远。',
});
updatePage(11, 20, {
  bullets: ['自然光强为I₀，两片理想偏振片透光轴相差60°', '中间加入一片理想偏振片，其轴与首末两片各差30°', '比较有无中间片的透射强度'],
});
updatePage(13, 7, {
  bullets: ['气体处于平衡态且温度确定', '温度确定是否意味着每个分子的速率都相同？', '平均速率是否代表每个分子的瞬时速率？'],
});
updatePage(13, 20, {
  bullets: ['氦气M=4 g/mol', '氮气M=28 g/mol', '同温度下，比较两者方均根速率'],
});
updatePage(14, 7, {
  bullets: ['理想气体吸收热量，同时对外做功', '吸热是否一定导致内能增加、温度升高？', '请结合一个具体过程说明理由'],
});
updatePage(14, 20, {
  bullets: ['1.0 mol单原子理想气体，恒压过程', '温度降低100 K', '求ΔU、A、Q的符号与数值'],
});
updatePage(15, 7, {
  title: '同伴讨论：绝热膨胀的内能与温度变化',
  bullets: ['理想气体绝热膨胀，Q=0', '膨胀时系统对外做功A>0', '由第一定律判断ΔU的符号与温度变化'],
});
updatePage(15, 9, {
  bullets: ['单原子理想气体γ=5/3，作可逆绝热膨胀', '体积变为原来的2倍', '求T₂/T₁'],
  answer: 'T₂/T₁=(V₁/V₂)^{γ−1}=2^{−2/3}≈0.630。',
});
updatePage(15, 13, {
  bullets: ['一定量理想气体等温过程使用哪条状态关系？', '可逆绝热过程使用哪条关系，γ视为常数？', '绝热过程是否必然可逆？'],
  answer: '一定量理想气体等温过程用pV=常量。可逆绝热过程在γ恒定时用pV^γ=常量。绝热过程不一定可逆。',
});
updatePage(16, 7, {
  bullets: ['把可逆热机循环方向反过来', '判断净功由外界输入还是向外输出？', '热量从哪一端搬运到哪一端，可用作什么装置？'],
  answer: '逆循环需外界输入功，把热量从低温端搬运到高温端，可构成制冷机或热泵。',
});
updatePage(16, 13, {
  bullets: ['热源温度T₁固定时，怎样提高卡诺效率上限？', '冷源温度为0 ℃时，公式中应代入多少K？', '效率达到100%需要什么极端条件，实际能否实现？'],
  answer: '保持热源温度T₁不变时，降低冷源温度T₂可提高上限。0 ℃应代入273.15 K。η=100%要求T₂=0 K，实际不可达。',
});

let referenceAnswerCount = 0;
let questionPageCount = 0;
for (const lesson of course.lessons) {
  assert.equal(lesson.slides.length, 24, `Lesson ${lesson.no} must retain 24 base pages`);
  assert.equal(lesson.slides[16].title, '例题解答', `Lesson ${lesson.no} example answer must be base page 17`);
  assert.ok(lesson.slides[14].bullets.length >= 3, `Lesson ${lesson.no} example question must retain its conditions and task`);
  delete lesson.answerOnlyFor;
  lesson.questionOnlyBefore = lesson.slides.flatMap((slide, index) => {
    if (!slide.answer?.trim()) return [];
    referenceAnswerCount += 1;
    return slide.title === '例题解答' ? [] : [index + 1];
  });
  lesson.questionBlocksFor = { '17': structuredClone(lesson.slides[14].bullets) };
  lesson.slides[14].questionScene = true;
  questionPageCount += lesson.questionOnlyBefore.length;

  const sourceLesson = original.lessons.find(item => item.no === lesson.no);
  assert.deepEqual(lesson.homework, sourceLesson.homework, `Lesson ${lesson.no} textbook homework must be unchanged`);
  lesson.slides.forEach((slide, index) => {
    const sourceSlide = sourceLesson.slides[index];
    assert.equal(slide.speaker, sourceSlide.speaker, `Lesson ${lesson.no}, page ${index + 1} timing/notes must be unchanged`);
    assert.equal(slide.equation, sourceSlide.equation, `Lesson ${lesson.no}, page ${index + 1} answer equation must be retained`);
    if (index !== 14 && !correctedPages.some(item => item.lesson === lesson.no && item.page === index + 1)) {
      assert.deepEqual(slide, sourceSlide, `Unexpected change outside reference-answer pages: lesson ${lesson.no}, page ${index + 1}`);
    }
  });
}

assert.equal(referenceAnswerCount, 96);
assert.equal(questionPageCount, 80);
assert.deepEqual(course.textbookHomework, original.textbookHomework, 'Textbook homework metadata must be unchanged');
await fs.writeFile(output, `${JSON.stringify(course, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ output, lessons: 16, referenceAnswerCount, questionPageCount, exampleQuestionBlocks: 16, questionScenes: 16, correctedPages }));

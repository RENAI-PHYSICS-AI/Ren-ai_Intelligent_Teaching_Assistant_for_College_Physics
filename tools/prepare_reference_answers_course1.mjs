import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep the authored 24-page lessons intact. The renderer expands the declared
// question pages and divides their existing teaching time between question/answer.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(repoRoot, 'tmp/lesson_data/course1_question_pages_01_02_full_answer.json');
const output = path.join(repoRoot, 'tmp/lesson_data/course1_full_question_answers.json');
const original = JSON.parse((await fs.readFile(source, 'utf8')).replace(/^\uFEFF/, ''));
const course = structuredClone(original);
const changes = [];

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

requireCondition(course.course === '大学物理1', 'Source must be 大学物理1');
requireCondition(course.lessons?.length === 16, 'Expected all 16 authored lessons');

function slideAt(lessonNo, page) {
  const lesson = course.lessons.find(item => item.no === lessonNo);
  requireCondition(lesson, `Missing lesson ${lessonNo}`);
  const slide = lesson.slides?.[page - 1];
  requireCondition(slide, `Missing lesson ${lessonNo}, base page ${page}`);
  return slide;
}

function revise(lessonNo, page, field, value, reason) {
  const slide = slideAt(lessonNo, page);
  requireCondition(['title', 'bullets', 'answer'].includes(field), 'Only exercise wording may be revised');
  if (field === 'bullets') {
    requireCondition(Array.isArray(value) && value.length <= 4
      && value.every(item => typeof item === 'string' && item.trim()), 'Invalid bullet list');
  } else {
    requireCondition(typeof value === 'string' && value.trim(), 'Invalid reference answer');
  }
  changes.push({ lesson: lessonNo, page, field, reason });
  slide[field] = value;
}

requireCondition(slideAt(2, 16).bullets.includes('位移为正，说明仍向前运动'),
  'Unexpected braking-answer wording');
revise(2, 16, 'bullets', [
  '停车时v=0',
  '由速度公式得t=5.0 s',
  '位移为正仅说明停车位置在初始位置前方；此刻速度为零，汽车已停止',
], 'Distinguish displacement/position from instantaneous velocity');

revise(2, 18, 'bullets', [
  '小球以19.6 m/s竖直上抛',
  '忽略空气阻力，取g=9.8 m/s²、向上为正',
  '求到最高点的时间和上升高度',
], 'State the gravity value needed for the numerical answer');
revise(2, 20, 'bullets', [
  'x(t)=2+3t-t²（SI），求t=1 s时v和a',
  '何时速度为零？',
  '该时刻位置是多少？',
], 'State the units convention of the position function');

revise(3, 13, 'bullets', [
  '物体做匀速圆周运动，合力是否为零？',
  '合力沿什么方向？',
  '轨道半径不变，若速率加倍，所需法向合力变为几倍？',
], 'Keep the radius fixed for the force-scaling comparison');

revise(4, 9, 'bullets', [
  '忽略碰撞期间系统所受外冲量，比较三类碰撞',
  '完全弹性、一般非弹性、完全非弹性碰撞中，哪些量守恒？',
  '完全非弹性碰撞的碰后运动与动能损失有什么特点？',
], 'Replace collision-classification answers with actual questions');
revise(4, 9, 'answer',
  '三类碰撞总动量均守恒。完全弹性碰撞动能守恒，一般非弹性碰撞动能减少。完全非弹性碰后共同运动，在相同初始条件下动能损失最大。',
  'Answer the rewritten classification questions with the external-impulse condition');

revise(4, 12, 'bullets', [
  '同向力由0线性增至600 N，再线性降至0',
  '总持续时间0.020 s',
  '求冲量与0.15 kg球的速度改变量',
], 'Make both legs of the triangular force-time graph explicit');

revise(4, 20, 'bullets', [
  '质量m的子弹以速度v射入初静止、质量M的木块',
  '子弹嵌入木块，碰撞时间很短，忽略系统所受外冲量',
  '写共同速度并判断动能是否守恒',
], 'State initial rest and the momentum-conservation condition');

revise(5, 9, 'bullets', [
  '箱子不打滑地随水平传送带同向加速，静摩擦力是否做功？',
  '纯滚动轮与静止地面的接触点瞬时速度为零，静摩擦瞬时功率是多少？',
  '能否只凭“静摩擦”判断功的正负？',
], 'Replace work conclusions with actual questions');
revise(5, 9, 'answer',
  '传送带使箱子同向加速时，静摩擦力做正功。纯滚动接触点的瞬时功率为零。功须结合力的作用点位移判断，静摩擦力可以做正功、负功或零功。',
  'Provide explicit answers for both physical situations');

revise(6, 9, 'bullets', [
  '同一均匀细杆绕垂直杆的中心轴与端点轴转动',
  '哪个转动惯量更大？',
  '能否只凭总质量判断I？',
], 'Specify parallel axes perpendicular to the rod');
revise(6, 13, 'bullets', [
  '同一刚体上各点ω是否相同？',
  '离轴越远的点线速度怎样？',
  '若ω恒定，离轴点是否仍有加速度？',
], 'Exclude stationary points on the rotation axis from the acceleration question');

revise(7, 9, 'bullets', [
  '力的大小相同，力臂或方向不同，对角动量的作用是否相同？',
  '力的作用线通过参考点时，对该点力矩是多少？',
  '角动量变化率由哪一个物理量决定？',
], 'Replace torque conclusions with actual questions');
revise(7, 9, 'answer',
  '不一定相同。角动量变化率由合外力矩决定，力矩还取决于力臂与方向。力的作用线通过参考点时，对该点力矩为零。',
  'Answer every rewritten torque question');

revise(8, 9, 'bullets', [
  '忽略对转轴的外力矩，运动员主动伸臂时I如何变化？',
  'ω如何变化？',
  'K如何变化，能量去了哪里？',
], 'State the angular-momentum conservation condition');

revise(8, 18, 'bullets', [
  '转台I=4.0 kg·m²，初以2.0 rad/s转动',
  '60 kg人以相对地面1.0 m/s从半径1.0 m边缘切向同向跳上',
  '将人视为边缘质点，忽略对转轴的外力矩',
  '人与转台粘在一起，求共同角速度',
], 'Specify the velocity frame, rotation direction, particle model and external torque');

revise(9, 18, 'bullets', [
  '等边三角形边长0.30 m，底边两端各有+1.0 μC',
  '求顶点处电场强度',
  '如何利用对称性判断合场方向？',
], 'Move the horizontal-cancellation solution out of the question');
revise(9, 18, 'answer',
  '两分场的水平分量相消，合场沿三角形高向上，大小E=√3kq/a²≈1.73×10⁵ N/C。',
  'Preserve the symmetry explanation in the answer');

revise(10, 9, 'bullets', [
  '点电荷或球对称电荷分布应选什么高斯面？',
  '无限长均匀线电荷应选什么高斯面？',
  '无限大均匀平面电荷应选什么高斯面？',
], 'Make each listed charge distribution an explicit question');

revise(10, 18, 'answer',
  '场强大小|E|=|λ|/(2πε₀r)。λ>0时沿径向向外，λ<0时沿径向向内。',
  'Separate electric-field magnitude from the sign of the charge density');
revise(10, 20, 'answer',
  '净通量为σA/ε₀，其绝对值为2|E|A。故|E|=|σ|/(2ε₀)，σ>0时向外，σ<0时向内。',
  'Correct the flux sign for a negatively charged plane');
revise(10, 22, 'bullets', [
  '易错：把场源总电荷都当成高斯面内净电荷',
  '闭合面内无净电荷，面上场强一定为零吗？',
  '高斯面最初仅包围一点电荷q，q移出后净通量怎样变？',
], 'Specify the enclosed charge before and after it crosses the surface');

revise(11, 9, 'bullets', [
  '仅受静电力且从场强非零处静止释放',
  '正、负电荷的初始加速方向分别指向高电势还是低电势？',
  '两者的电势能变化趋势怎样？',
], 'Ask the initial-direction question instead of displaying its answer');
revise(11, 9, 'answer',
  '正电荷初始加速指向低电势，负电荷指向高电势，二者电势能均降低。带初速度时，运动不一定使电势单调趋向相应方向。',
  'Preserve the initial-rest qualification and answer all questions');
revise(11, 14, 'title', '例题｜两点电荷的电势与场强',
  'Remove the potential/field answer from the standalone question title');

revise(12, 20, 'bullets', [
  '磁场垂直纸面，正电荷速度向右、磁力向上',
  '磁场应指向纸内还是纸外？',
  '若换成电子，保持同样v与B，受力怎样？',
], 'Restrict the field to the paper normal so its direction is determined');

revise(14, 9, 'bullets', [
  '长直电流应选什么形状、什么中心的安培环路？',
  '长螺线管应怎样选环路，使积分易于计算？',
  '环形螺线管应选哪种环路，选择依据是什么？',
], 'Remove the three loop-selection answers from the question');
revise(14, 9, 'answer',
  '长直电流选以电流为中心的圆，长螺线管选跨越内外的矩形，环形螺线管选同心圆。利用磁场的对称性及B与dl的夹角简化积分。',
  'Place the loop choices and their justification in the reference answer');

revise(15, 13, 'bullets', [
  '有磁场但磁通不变，是否有感应电动势或电流？',
  '有感应电动势但回路断开，是否有持续电流？',
  '闭合导电回路的磁通变化时，是否有感应电流？',
], 'Turn the listed induction situations into actual questions');

revise(15, 20, 'bullets', [
  'N匝线圈面积S，在匀强磁场B中以ω匀速转动',
  '转轴位于线圈平面内且垂直B',
  't=0时线圈法线与B同向',
  '写磁通链并求感应电动势峰值',
], 'Specify the rotation axis required for the sinusoidal flux');
revise(15, 22, 'bullets', [
  '易错：把楞次定律说成感应场总反向',
  '线圈在均匀磁场中平移，磁通不变时有电动势吗？',
  '保持其他条件不变，导体棒速度加倍，电动势怎样变？',
], 'Keep the rod geometry and field unchanged in the speed comparison');

revise(16, 9, 'bullets', [
  '静止线圈所围磁通因B随时间变化而改变',
  '导体棒在恒定B中运动，v×B非零且沿棒方向',
  '线圈运动且B随时间变化时，两种电动势是否一定均非零？',
], 'Make the first two induction mechanisms nonzero and question the third');
revise(16, 9, 'answer',
  '前两种依次为感生和动生。第三种可能两者并存，须分别判断∮E·dl和∮(v×B)·dl是否非零。',
  'Motion and a changing field do not guarantee two nonzero loop contributions');
revise(16, 13, 'bullets', [
  '线性电感L恒定，电流增大时自感电动势方向如何？',
  '电流正在减小时呢？',
  '电流恒定时多大？',
], 'State the constant-inductance condition for all three cases');
revise(16, 22, 'bullets', [
  '易错：说自感电动势总与电流方向相反',
  '线性电感L恒定，电流稳定不变时自感电动势多大？',
  '电流加倍时，线圈储能变为几倍？',
], 'Retain constant linear inductance for the emf and energy comparison');

const summary = [];
for (const lesson of course.lessons) {
  const originalLesson = original.lessons.find(item => item.no === lesson.no);
  requireCondition(lesson.slides.length === 24 && lesson.slideCount === 24,
    `Lesson ${lesson.no}: the base page count changed`);
  const totalMinutes = lesson.slides.reduce((sum, slide, index) => {
    requireCondition(slide.speaker === originalLesson.slides[index].speaker,
      `Lesson ${lesson.no}, page ${index + 1}: original teaching note changed`);
    const minuteMatch = slide.speaker.match(/建议用时(\d+)分钟/);
    requireCondition(minuteMatch, `Lesson ${lesson.no}, page ${index + 1}: missing minutes`);
    requireCondition(slide.equation === originalLesson.slides[index].equation,
      `Lesson ${lesson.no}, page ${index + 1}: solution equation changed`);
    requireCondition(slide.bullets.length <= 4, `Lesson ${lesson.no}: too many bullets`);
    return sum + Number(minuteMatch[1]);
  }, 0);
  requireCondition(totalMinutes === 90 && lesson.sessionMinutes === 90,
    `Lesson ${lesson.no}: teaching duration changed`);
  requireCondition(JSON.stringify(lesson.homework) === JSON.stringify(originalLesson.homework),
    `Lesson ${lesson.no}: lesson homework changed`);
  requireCondition(JSON.stringify(lesson.slides[23]) === JSON.stringify(originalLesson.slides[23]),
    `Lesson ${lesson.no}: textbook homework page changed`);

  const mainQuestion = lesson.slides[13];
  const mainAnswer = lesson.slides[15];
  requireCondition(mainQuestion.type === 'example' && !mainQuestion.answer
    && mainAnswer.title === '例题解答' && mainAnswer.answer,
    `Lesson ${lesson.no}: main-example structure mismatch`);
  // The existing p14 remains the standalone main-example question. The renderer
  // supplies its no-solution diagram; p16 repeats these exact question blocks.
  mainQuestion.questionScene = true;
  lesson.questionBlocksFor = { '16': [...mainQuestion.bullets] };
  delete lesson.answerOnlyFor;
  lesson.questionOnlyBefore = lesson.slides.flatMap((slide, index) =>
    slide.answer && slide.title !== '例题解答' ? [index + 1] : []);
  requireCondition(!lesson.questionOnlyBefore.includes(16), 'Do not duplicate the main-example question');
  const answerPages = lesson.slides.flatMap((slide, index) => slide.answer ? [index + 1] : []);
  requireCondition(answerPages.every(page => page === 16 || lesson.questionOnlyBefore.includes(page)),
    `Lesson ${lesson.no}: an answer is missing its question-page directive`);
  for (const slide of lesson.slides) {
    requireCondition(!/[（(]解答[）)]/.test(slide.title),
      `Lesson ${lesson.no}: unwanted answer-title suffix`);
  }
  summary.push({
    lesson: lesson.no,
    answerPages,
    questionOnlyBefore: lesson.questionOnlyBefore,
    mainQuestionPage: 14,
    fullQuestionOnAnswerPage: 16,
    basePages: 24,
    expandedPages: 24 + lesson.questionOnlyBefore.length,
    minutes: totalMinutes,
  });
}
requireCondition(JSON.stringify(course.textbookHomework) === JSON.stringify(original.textbookHomework),
  'Textbook homework manifest changed');
await fs.writeFile(output, JSON.stringify(course, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({
  source, output,
  lessons: summary,
  totalAnswerPages: summary.reduce((sum, lesson) => sum + lesson.answerPages.length, 0),
  totalInsertedQuestionPages: summary.reduce((sum, lesson) => sum + lesson.questionOnlyBefore.length, 0),
  totalExpandedPages: summary.reduce((sum, lesson) => sum + lesson.expandedPages, 0),
  wordingCorrections: changes,
}, null, 2));

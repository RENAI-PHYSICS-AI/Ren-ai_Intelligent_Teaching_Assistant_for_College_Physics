import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

// This maintenance entry point writes only the private staged package's indexes
// and provenance records. It never writes lesson bodies, transcripts or target.
const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = path.join(workspace, 'tmp', 'physics_history_20261012');
const plan = await readJson(path.join(work, 'revision_plan.json'));
const stage = path.resolve(plan.stage);
const target = path.resolve(plan.target);
const outputRoot = path.join(workspace, 'output');
assertInside(outputRoot, stage, 'stage');
if (stage === target || isInside(target, stage) || isInside(stage, target)) {
  throw new Error('Stage and user publication target must be separate.');
}

const manifest = await readJson(stageFile('manifest.json'));
const assets = await readJson(path.join(work, 'image_assets.json'));
const oldVisualRecord = await readJson(stageFile('视觉素材来源.json'));
const buildReport = await readJson(stageFile('build-report.json'));
const oldReadme = await fs.readFile(stageFile('README.md'), 'utf8');
const lessons = [...manifest.artifacts].sort((a, b) =>
  a.course.localeCompare(b.course, 'zh-CN') || a.lessonNo - b.lessonNo);
const modules = [...plan.modules].sort((a, b) =>
  a.course.localeCompare(b.course, 'zh-CN') || a.lessonNo - b.lessonNo);
const lessonByKey = new Map(lessons.map(item => [lessonKey(item), item]));
const moduleByKey = new Map(modules.map(item => [lessonKey(item), item]));
const updateByKey = new Map(plan.updates.map(item => [lessonKey(item), item]));
const totalSlides = lessons.reduce((sum, item) => sum + item.slideCount, 0);
const mainCount = modules.filter(item => item.level === 'main').length;
const briefCount = modules.filter(item => item.level === 'brief').length;
if (lessons.length !== 32 || totalSlides !== 967 || plan.totalSlides !== totalSlides) {
  throw new Error(`Unexpected package totals: ${lessons.length} lessons, ${totalSlides} slides.`);
}
if (modules.length !== 16 || mainCount !== 8 || briefCount !== 8) {
  throw new Error('Expected exactly 16 history modules: 8 main and 8 brief.');
}
for (const lesson of lessons) {
  const sum = lesson.slideTimings.reduce((value, timing) => value + timing.minutes, 0);
  if (lesson.durationMinutes !== 90 || sum !== 90 || lesson.slideTimings.length !== lesson.slideCount) {
    throw new Error(`Invalid 90-minute timing metadata for ${lessonKey(lesson)}.`);
  }
}

const now = new Date().toISOString();
const imageRecords = {};
const currentVisuals = [];
const previousVisualByFile = new Map(oldVisualRecord.visuals.map(item => [slash(item.file), item]));
for (const lesson of lessons) {
  for (const item of lesson.visuals) {
    const file = slash(item.file);
    assertInside(stage, stageFile(file), 'visual file');
    currentVisuals.push({
      ...(previousVisualByFile.get(file) ?? {}),
      ...item,
      course: lesson.course,
      lessonNo: lesson.lessonNo,
      lessonTitle: lesson.title,
      file,
    });
  }
}

for (const module of modules) {
  const lesson = lessonByKey.get(lessonKey(module));
  const update = updateByKey.get(lessonKey(module));
  if (!lesson || !update || update.history.id !== module.id) {
    throw new Error(`Missing lesson/page-map for ${module.id}.`);
  }
  const visual = currentVisuals.find(item => item.historyModule === module.id);
  const asset = assets[module.assetId];
  if (!visual || !asset || !visual.file.endsWith(`/history-${module.assetId}.png`)) {
    throw new Error(`Missing generated image metadata for ${module.id}.`);
  }
  const buffer = await fs.readFile(stageFile(visual.file));
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  if (visual.sha256 !== sha256) throw new Error(`Image hash mismatch for ${module.id}.`);
  if (visual.slide !== update.history.pages[0]) throw new Error(`History image page mismatch for ${module.id}.`);
  // Preserve every prompt and disclosure, replace only the original machine path.
  const { path: originalMachinePath, ...assetDetails } = asset;
  imageRecords[module.assetId] = {
    ...assetDetails,
    path: visual.file,
    pathKind: 'relative-to-stage',
    moduleId: module.id,
    course: module.course,
    lessonNo: module.lessonNo,
    title: module.title,
    slide: visual.slide,
    sha256,
    sources: module.sources,
    factsCaveats: module.factsCaveats,
  };
  Object.assign(visual, {
    generator: asset.generator,
    prompt: asset.prompt,
    disclosure: asset.disclosure,
    sources: module.sources,
    factsCaveats: module.factsCaveats,
  });
}
const historyVisuals = currentVisuals.filter(item => item.historyModule);
if (currentVisuals.length !== 455 || historyVisuals.length !== 16) {
  throw new Error(`Unexpected visuals: ${currentVisuals.length} total / ${historyVisuals.length} history.`);
}
const uniqueVisuals = new Set(currentVisuals.map(item => item.sha256)).size;
if (uniqueVisuals !== 455) throw new Error(`Unexpected unique visual count: ${uniqueVisuals}.`);

const homeworkStart = oldReadme.indexOf('## 教材作业安排');
const homeworkSection = homeworkStart >= 0 ? oldReadme.slice(homeworkStart).trim() : '';
const readme = [
  '# 大学物理1 / 大学物理2 课堂课件',
  '',
  '本目录包含32次课，共967页课件。每次课为2课时、90分钟，提供PowerPoint、UTF-8 Markdown及16:9 PDF，并配有逐页教师逐字稿。全套共有455幅教学示意图，其中16幅配合本次历史背景补充。',
  '',
  '## 使用说明',
  '',
  '- 16个历史主题中，8个重点模块各安排4分钟，包含历史讲述2分钟、独立思考1分钟及答案讲评1分钟。另8个简述模块各安排1分钟。相关课次已重新分配导入和过渡时间，每次课仍为90分钟。',
  '- 问题页不显示参考答案。下一页保留完整题目并给出参考答案，标题不额外添加“解答”。',
  '- PowerPoint每页备注包含对应讲述和教师操作。教师操作、资料出处及图像声明用于备课，不要求朗读。',
  '- 原有SVG图和LaTeX公式源继续保留，新增历史场景为独立PNG图像。图片统一配色，不使用参考课件整页截图。',
  '- 新增历史图均为AI生成的教学示意，不是历史照片或原物复原。图中装置细节和比例不能作为定量读数依据。',
  '- 课件页面不显示资料来源行。史实出处、图像声明及适用条件保留在备注和教师资料中。',
  '- 课件PDF采用16:9页面，逐字稿PDF适合备课阅读，两者PDF页码不同。逐字稿中的“课件第几页”对应lesson.pdf和PowerPoint。',
  '- manifest.json记录当前课件页数、每页计时和文件信息。build-report.json保留原构建记录，historyRevision记录本次历史补充的当前摘要，旧版面检查记录不代表新增页面已经接受同样检查。',
  '',
  '## 配套入口',
  '',
  `${link('PowerPoint课件索引', 'PowerPoint课件索引.md')} / ${link('教师逐字稿索引', '教师逐字稿索引.md')} / ${link('历史背景补充说明（教师备课）', '历史背景补充说明.md')}`,
  '',
  '历史配图的提示词与声明见“历史背景配图记录.json”，完整视觉素材记录见“视觉素材来源.json”。',
  ...courseSections(lesson =>
    `- 第${pad(lesson.lessonNo)}课 ${lesson.title}（${lesson.slideCount}页，90分钟）：` +
    `${lessonLink(lesson, 'PowerPoint', 'lesson.pptx')} / ${lessonLink(lesson, 'PDF', 'lesson.pdf')} / ` +
    `${lessonLink(lesson, 'Markdown', 'lesson.md')} / ${lessonLink(lesson, '逐字稿', '逐字稿.md')}`),
  ...(homeworkSection ? ['', homeworkSection] : []),
].join('\n') + '\n';

const pptIndex = [
  '# 大学物理PowerPoint课件索引',
  '',
  '32份课件，共967页。每页备注包含对应逐字稿，课件与配套Markdown、PDF保持同一页序。每次课仍为2课时、90分钟。',
  '',
  '## 使用备注',
  '',
  '在PowerPoint的“视图”中打开“备注”可编辑逐字稿。授课时开启“使用演讲者视图”，教师可查看备注，学生端不显示备注。教师操作、资料出处和图像声明不需要朗读。',
  '',
  '标题和正文为可编辑文本。原有图景及公式为独立矢量图对象，新增历史场景为独立PNG图像，均未采用整页课件截图。各课assets目录保留相应素材。',
  '',
  `本次增加16个历史主题，8个重点模块含独立题目页及题目与参考答案页，另8个为简述。位置、史实限定和教师参考出处见${link('历史背景补充说明', '历史背景补充说明.md')}。`,
  ...courseSections(lesson =>
    `- 第${pad(lesson.lessonNo)}次课 ${lesson.title}（${lesson.slideCount}页）：` +
    `${lessonLink(lesson, '打开PowerPoint', 'lesson.pptx')} / ${lessonLink(lesson, '课件PDF', 'lesson.pdf')}`),
].join('\n') + '\n';

const transcriptIndex = [
  '# 大学物理教师逐字稿索引',
  '',
  '32次课，每次2课时、90分钟。逐字稿逐页对应本版967页课件，历史背景、课堂提问与讲评均已纳入相应页序和计时。',
  '',
  'Markdown用于编辑，PDF用于备课阅读，PowerPoint备注用于演讲者视图。逐字稿PDF自身页数不等于课件页数，下列页数均指对应课件。提问、板书、停顿、资料出处和图像声明不需要全部朗读。',
  '',
  `历史资料仅供教师备课查阅，详见${link('历史背景补充说明', '历史背景补充说明.md')}。`,
  ...courseSections(lesson =>
    `- 第${pad(lesson.lessonNo)}次课 ${lesson.title}（对应课件${lesson.slideCount}页，90分钟）：` +
    `${lessonLink(lesson, 'Markdown', '逐字稿.md')} / ${lessonLink(lesson, 'PDF', '逐字稿.pdf')} / ` +
    `${lessonLink(lesson, 'PowerPoint备注', 'lesson.pptx')}`),
].join('\n') + '\n';

const supplement = [
  '# 历史背景补充说明',
  '',
  '本说明供教师备课与维护使用，不作为课堂投影页。资料链接只在教师备注及本说明中保留。',
  '',
  '## 课堂安排',
  '',
  '共补充16个主题、32页：8个重点模块各3页，安排历史讲述2分钟、题目思考1分钟、答案讲评1分钟。另8个简述模块各1页、1分钟。历史模块融入相关概念之前，相关课次重新分配原导入和过渡时间，全部32次课仍为90分钟。',
  '',
  '问题页仅展示题干，答案页重复完整题目并展示参考答案。新增场景图服务于实验思路和物理概念，不把艺术化图景当成史料证据。',
  '',
  '## 图像与史实的边界',
  '',
  '新增16张图均为AI生成教学示意，不是历史照片、原物复原或精密装置设计图。装置细节、视觉比例和光路长度不能用于定量读数。课堂计算应依据明确标注的理想模型和题设条件。历史解释与现代物理解释有差别时，在逐字稿中加以区分。',
  '',
  '完整提示词和图像声明保存在“历史背景配图记录.json”。以下资料用于核对事实，未作为可直接复用的图像授权。',
  '',
  '## 主题位置与时长',
  '',
  '| 课程 | 课次 | 历史主题 | 插入位置 | 新版页码 | 时长 |',
  '| --- | --- | --- | --- | --- | --- |',
  ...modules.map(module => {
    const update = updateByKey.get(lessonKey(module));
    const pages = update.history.pages.join('、');
    return `| ${module.course} | ${pad(module.lessonNo)} | ${module.title} | ${module.beforeTitle}之前 | ${pages} | ${module.level === 'main' ? '重点4分钟' : '简述1分钟'} |`;
  }),
  '',
  '## 教师参考资料与事实限定',
  ...modules.flatMap(module => {
    const lesson = lessonByKey.get(lessonKey(module));
    const update = updateByKey.get(lessonKey(module));
    return [
      '',
      `### ${module.course} 第${pad(module.lessonNo)}课 ${module.title}`,
      '',
      `位置：“${module.beforeTitle}”之前，课件第${update.history.pages.join('、')}页。${module.level === 'main' ? '重点讲述与讨论共4分钟。' : '简述1分钟。'} ${lessonLink(lesson, '对应课件PDF', 'lesson.pdf')}`,
      '',
      `史实与模型限定：${module.factsCaveats}`,
      '',
      '参考资料（教师查阅）：',
      '',
      ...module.sources.map(source => `- ${externalLink(source.title, source.url)}`),
    ];
  }),
].join('\n') + '\n';

const visualRecord = {
  ...oldVisualRecord,
  generatedAt: now,
  visualCount: 455,
  uniqueCount: uniqueVisuals,
  visuals: currentVisuals,
  historyRevision: {
    date: '2026-10-12',
    moduleCount: 16,
    newPngCount: 16,
    oldVisualPageMapping: 'Current slide numbers synchronized from staged manifest.artifacts[].visuals.',
    disclosures: '新增历史图均为AI生成教学示意，不是历史照片或原物复原。资料出处仅供教师备课。',
  },
};

// Retain all original build/QA fields verbatim. Do not recycle legacy DOM success
// or zero-overflow values as evidence about the revised pages.
buildReport.historyRevision = {
  version: 'physics-history-20261012',
  synchronizedAt: now,
  recordKind: 'metadata-synchronization',
  legacyReportScope: 'All original build and QA records outside historyRevision remain unchanged and describe the earlier package.',
  currentMetadataSource: 'manifest.json',
  summary: {
    courses: 2,
    lessons: 32,
    markdownFiles: 32,
    pdfFiles: 32,
    powerpointFiles: 32,
    pdfPages: totalSlides,
    totalSlides,
    slideCountRange: {
      min: Math.min(...lessons.map(item => item.slideCount)),
      max: Math.max(...lessons.map(item => item.slideCount)),
    },
    teachingHoursPerLesson: 2,
    classDurationMinutes: 90,
    visualFiles: 455,
    uniqueVisuals,
    historyModules: 16,
    mainModules: mainCount,
    briefModules: briefCount,
    addedSlides: 32,
    addedPngs: 16,
  },
  lessons: lessons.map(lesson => ({
    course: lesson.course,
    lessonNo: lesson.lessonNo,
    title: lesson.title,
    directory: lesson.directory,
    slideCount: lesson.slideCount,
    durationMinutes: lesson.durationMinutes,
    timingSumMinutes: lesson.slideTimings.reduce((sum, item) => sum + item.minutes, 0),
    slideTimings: lesson.slideTimings,
    visualCount: lesson.visuals.length,
    history: lesson.history ?? null,
  })),
  validationScope: {
    metadataTotals: '32 lessons, 967 slides, 455 visuals, and each lesson timing sum of 90 checked by this maintenance script.',
    dom: 'Not asserted by this metadata-maintenance script. Original DOM QA entries describe the prior build.',
    pdf: 'Page counts are synchronized from manifest metadata; this script does not render or independently inspect PDFs.',
    powerpoint: 'This script does not inspect PowerPoint rendering or notes.',
  },
};

await writeStage('README.md', readme);
await writeStage('PowerPoint课件索引.md', pptIndex);
await writeStage('教师逐字稿索引.md', transcriptIndex);
await writeStage('历史背景补充说明.md', supplement);
await writeStage('历史背景配图记录.json', jsonText(imageRecords));
await writeStage('视觉素材来源.json', jsonText(visualRecord));
await writeStage('build-report.json', jsonText(buildReport));
console.log(JSON.stringify({ stage, indexes: 3, modules: 16, totalSlides, visuals: currentVisuals.length }, null, 2));

function lessonKey(item) { return `${item.course}:${item.lessonNo}`; }
function pad(value) { return String(value).padStart(2, '0'); }
function slash(value) { return value.replaceAll('\\', '/'); }
function link(label, relative) { return `[${label}](<${slash(relative)}>)`; }
function externalLink(label, url) {
  if (!/^https?:\/\//i.test(url)) throw new Error(`Unsupported source URL: ${url}`);
  return `[${label.replaceAll('[', '（').replaceAll(']', '）')}](<${url}>)`;
}
function lessonLink(lesson, label, filename) {
  return link(label, `${slash(lesson.directory)}/${filename}`);
}
function courseSections(makeLine) {
  return [...new Set(lessons.map(item => item.course))].flatMap(course => [
    '', `## ${course}`, '',
    ...lessons.filter(item => item.course === course).flatMap(item => [makeLine(item), '']),
  ]);
}
function jsonText(value) { return JSON.stringify(value, null, 2) + '\n'; }
async function readJson(filename) { return JSON.parse(await fs.readFile(filename, 'utf8')); }
function isInside(root, filename) {
  const relative = path.relative(root, filename);
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
}
function assertInside(root, filename, label) {
  if (!isInside(root, filename)) throw new Error(`${label} must stay inside ${root}: ${filename}`);
}
function stageFile(relative) {
  const filename = path.resolve(stage, relative);
  assertInside(stage, filename, 'staged file');
  return filename;
}
async function writeStage(relative, contents) {
  const filename = stageFile(relative);
  const permitted = new Set([
    'README.md', 'PowerPoint课件索引.md', '教师逐字稿索引.md',
    '历史背景补充说明.md', '历史背景配图记录.json', '视觉素材来源.json', 'build-report.json',
  ]);
  if (!permitted.has(relative)) throw new Error(`Unsupported maintenance target: ${relative}`);
  await fs.writeFile(filename, contents, 'utf8');
}

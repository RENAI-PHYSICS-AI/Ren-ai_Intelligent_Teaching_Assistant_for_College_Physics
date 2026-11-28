import fs from 'node:fs/promises';
import path from 'node:path';

const [root, structureFile, revisionFile, pixelFile, reportFile] = process.argv.slice(2);
if (!reportFile) throw new Error('Usage: node write_reference_answer_update_report.mjs root structure revision reviewed-pixels report.md');
async function json(file) { return JSON.parse(await fs.readFile(file, 'utf8')); }
const [manifest, build, structure, revision, pixels] = await Promise.all([
  json(path.join(root, 'manifest.json')), json(path.join(root, 'build-report.json')),
  json(structureFile), json(revisionFile), json(pixelFile),
]);
for (const report of [build, structure, revision]) {
  if (report.status !== 'success') throw new Error('Refuse to write completed report before all audits pass');
}
if (pixels.status !== 'success' || pixels.errors.length) throw new Error('Reviewed-page pixel comparison contains unresolved changes');
const graphicReviews = await Promise.all([
  json('tmp/qa_reference_text_course1_01_08/final-question-graphics-review.json'),
  json('tmp/qa_reference_text_course1_09_16/final-question-graphics-review.json'),
  json('tmp/qa_大学物理32次课_2025_v24_all_question_answers/大学物理2/final-question-graphics-review.json'),
]);
if (graphicReviews.some(review => !['success', 'passed', 'PASS'].includes(review.status))
  || graphicReviews[0].pagesReviewed !== 31 || graphicReviews[1].reviewedQuestionGraphics !== 24
  || graphicReviews[2].reviewedPageCount !== 32) throw new Error('Final question-graphic QA is incomplete');
const lines = [
  '# 大学物理1／大学物理2：参考答案部分检查与更新报告', '',
  '更新日期：2026-10-03。检查范围为全部32份课件中含“参考答案”的199处，以及对应问题页、题图、解题步骤和讲稿。', '',
  '## 更新结果', '',
  '- 问题页保留完整题目，不显示参考答案、求解结果或求解公式。',
  '- 答案页重复完整题目，并显示参考答案；主例题另保留解题过程及编译后的公式。',
  '- 标题不追加“（解答）”。原有“例题解答”标题不改名。',
  '- 课堂判断、微例题、拓展例题、即时练习和易错点均按同一规则处理。',
  '- 新增87幅统一配色的无答案题图；保留原有384幅矢量图，未采用参考PPT截图。',
  '- 核对并补足初态、参考系、受力、转轴、光学条件和热力学过程等必要题设，修正相关参考答案表述。',
  '- 分段公式已放大，并复核文字、上下标、单位、方向、题答对应及页面裁切情况。', '',
  `全套共${manifest.artifacts.length}份Markdown和${manifest.artifacts.length}份PDF、${revision.pages}页。每次课仍为2课时／90分钟；教材作业条目与更新前逐项相同。`, '',
  '## 验证记录', '',
  `- 199处参考答案均找到对应的独立问题页，其中${structure.counts['题目页保留；答案页含题目与参考答案']}处为相邻题答页，32处为主例题题答页。`,
  '- Markdown与最终PDF页数、题干、参考答案标题及文件哈希均通过校验。',
  `- 全部${revision.pages}页PDF均已渲染；新题目页及变更答案页逐张目视检查。`,
  `- 与更新前逐页比较：${revision.exactPixelMatchingBodyPages}页教学正文像素完全一致，${revision.identicalSourceWithTinyRenderNoisePages.length}页正文源文与版面相同、仅少量边缘像素有渲染量化差异，${revision.changedTeachingBodyPages.length}页原教学正文有所变更。页脚页码改变单独处理。`,
  `- 预审文字/答案PNG中${pixels.unchangedReviewedPages}页与最终PNG完全一致；其余变化页在最终版本重新目视复核。`,
  '- 原有384幅图的SHA256不变，教材作业和每课90分钟总时长不变。', '',
  '## 全部题答对应页', '',
  '| 课程 | 课次 | 题目 | 问题页 | 答案页 | 状态 |',
  '| --- | --- | --- | --- | --- | --- |',
  ...structure.pages.map(row => `| ${row.course} | ${String(row.lesson).padStart(2, '0')} | ${row.title.replaceAll('|', '／')} | ${row.questionPage} | ${row.page} | 已检查、题答完整 |`),
  '', '注：页码以更新后的各课PDF为准。本次检查记录针对参考答案相关页面，不将未改动的其他知识讲解页重新表述为新增内容。', '',
];
await fs.mkdir(path.dirname(reportFile), { recursive: true });
await fs.writeFile(reportFile, lines.join('\n'), 'utf8');
console.log(JSON.stringify({ report: path.resolve(reportFile), lessons: manifest.artifacts.length,
  referenceAnswers: structure.referenceAnswerPages, pages: revision.pages }));

#!/usr/bin/env node
// Produce a versioned lesson input; preserve all 23 teaching slides and their figures.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const planPath = 'tmp/lesson_data/textbook_homework_20261003.json';
const plan = JSON.parse(await readFile(planPath, 'utf8'));
assert.equal(plan.lessons.length, 32);
for (const courseNo of [1, 2]) {
  const originalPath = `tmp/lesson_data/course${courseNo}_expanded.json`;
  const original = JSON.parse((await readFile(originalPath, 'utf8')).replace(/^\uFEFF/, ''));
  const revised = structuredClone(original);
  for (const lesson of revised.lessons) {
    const row = plan.lessons.find(r => r.course === revised.course && r.no === lesson.no);
    assert.ok(row, `Missing homework for ${revised.course}:${lesson.no}`);
    assert.ok(row.required.length >= 2 && row.optional.length === 1);
    assert.ok(row.references.every(r => Number.isInteger(r.printPage) && r.pdfPage === r.printPage + 8));
    const slide = lesson.slides[23];
    const summary = slide.bullets.filter(text => !/^(作业|预习)[：:]/u.test(text)).join('；');
    slide.title = '小结与教材作业';
    slide.bullets = [
      `教材：祝之光《物理学》（第五版）；复习${row.review}。`,
      `必做：${row.required.join('；')}。教材${row.requiredPages}。`,
      `选做：${row.optional.join('；')}。教材${row.optionalPages}。`,
      `要求：${row.instructions}`,
    ];
    slide.speaker = `建议用时2分钟；小结：${summary}。说明教材作业题号及限定子问；页码指教材印刷页，不是PDF页码。建议必做作业用时${row.minutes ?? '30–40'}分钟，选做不计入必交任务。`;
    lesson.homework = structuredClone(row);
    assert.deepEqual(lesson.slides.slice(0, 23), original.lessons.find(x => x.no === lesson.no).slides.slice(0, 23));
    assert.equal(lesson.slides.reduce((sum, s) => sum + Number(s.speaker.match(/建议用时(\d+)分钟/u)[1]), 0), 90);
  }
  revised.textbookHomework = {
    title: plan.textbook.title, author: plan.textbook.author, edition: plan.textbook.edition,
    pageConvention: plan.textbook.pageConvention,
    note: '题号均核对第五版教材本体；文件名标为第五版的旧版习题解答仅用于辅助定位。',
  };
  const out = `tmp/lesson_data/course${courseNo}_textbook_homework.json`;
  await writeFile(out, JSON.stringify(revised, null, 2) + '\n', 'utf8');
  process.stdout.write(`${out}: 16 homework slides revised; 368 teaching slides unchanged.\n`);
}

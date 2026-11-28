import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(workspace, 'output/pdf/大学物理32次课_2025_v24_dom_validation/大学物理2');
const qaRoot = path.join(workspace, 'tmp/qa_reference_text_course2');
const renderer = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe';
const modifiedAnswerPages = {
  2: [8, 16], 4: [8, 11, 16], 5: [8, 11, 24], 6: [24], 7: [24],
  9: [16], 10: [27], 11: [24], 13: [8, 24], 14: [8, 24],
  15: [8, 11, 16], 16: [8, 16],
};
const folders = (await fs.readdir(sourceRoot, { withFileTypes: true }))
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
assert.equal(folders.length, 16);
const tasks = [];
for (const folder of folders) {
  const lessonNumber = Number(folder.slice(0, 2));
  const lessonRoot = path.join(sourceRoot, folder);
  const markdown = await fs.readFile(path.join(lessonRoot, 'lesson.md'), 'utf8');
  const markers = [...markdown.matchAll(/<!-- slide: (\d+); type: [^>]+-->/g)];
  assert.equal(markers.length, 29, `${folder}: expected 29 final pages`);
  const blocks = new Map(markers.map((marker, index) => [
    Number(marker[1]), markdown.slice(marker.index, markers[index + 1]?.index ?? markdown.length),
  ]));
  for (const page of [7, 10, 15, 26]) {
    assert.ok(!blocks.get(page).includes('### 参考答案'), `${folder} p${page}: question page contains an answer`);
    assert.ok(!blocks.get(page).includes('!['), `${folder} p${page}: expected a text-only question page`);
  }
  const mainAnswer = blocks.get(20);
  assert.ok(mainAnswer.includes('### 题目') && mainAnswer.includes('### 参考答案'), `${folder} p20: expected full question and answer`);
  const pages = [...new Set([7, 10, 15, 20, 26, ...(modifiedAnswerPages[lessonNumber] ?? [])])].sort((a, b) => a - b);
  const outDir = path.join(qaRoot, folder);
  await fs.mkdir(outDir, { recursive: true });
  for (const page of pages) tasks.push({ folder, lessonNumber, page, pdf: path.join(lessonRoot, 'lesson.pdf'), prefix: path.join(outDir, `p${String(page).padStart(2, '0')}`) });
}
assert.equal(tasks.length, 102);

async function render(task) {
  await new Promise((resolve, reject) => {
    const child = spawn(renderer, ['-f', String(task.page), '-l', String(task.page), '-scale-to', '1280', '-png', '-singlefile', task.pdf, task.prefix], { windowsHide: true });
    let errors = '';
    child.stderr.on('data', chunk => { errors += chunk; });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(`${task.folder} p${task.page}: ${errors}`)));
  });
  const png = await fs.stat(`${task.prefix}.png`);
  assert.ok(png.size > 1000, `${task.folder} p${task.page}: empty PNG`);
}
let nextTask = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (nextTask < tasks.length) await render(tasks[nextTask++]);
}));
console.log(JSON.stringify({ sourceRoot, qaRoot, pagesRendered: tasks.length, lessons: folders.map(folder => ({ folder, pages: tasks.filter(task => task.folder === folder).map(task => task.page) })) }));

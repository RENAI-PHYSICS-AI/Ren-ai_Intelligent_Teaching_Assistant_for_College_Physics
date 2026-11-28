import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const [finalRoot, finalQa, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: node verify_reviewed_reference_pngs.mjs final-root final-qa output.json');
const manifest = JSON.parse(await fs.readFile(path.join(finalRoot, 'manifest.json'), 'utf8'));
const sources = [
  ['大学物理1', 'tmp/qa_reference_text_course1_01_08'],
  ['大学物理1', 'tmp/qa_reference_text_course1_09_16'],
  ['大学物理2', 'tmp/qa_reference_text_course2'],
];
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
async function pngFiles(directory) {
  const found = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await pngFiles(file));
    else if (/^p\d+\.png$/u.test(entry.name)) found.push(file);
  }
  return found;
}
const unchanged = [], changed = [], errors = [];
for (const [course, directory] of sources) {
  for (const reviewed of await pngFiles(directory)) {
    const lessonDirectory = path.basename(path.dirname(reviewed));
    const artifact = manifest.artifacts.find(a => a.course === course && path.basename(a.directory) === lessonDirectory);
    if (!artifact) { errors.push(`Unmapped reviewed page: ${reviewed}`); continue; }
    const page = Number(path.basename(reviewed).match(/\d+/u)[0]);
    const final = path.join(finalQa, artifact.directory, path.basename(reviewed));
    try {
      const [before, after] = await Promise.all([fs.readFile(reviewed), fs.readFile(final)]);
      const item = { course, lesson: artifact.lessonNo, page, reviewed: path.resolve(reviewed), final: path.resolve(final) };
      (sha(before) === sha(after) ? unchanged : changed).push(item);
    } catch (error) { errors.push(`${final}: ${error.message}`); }
  }
}
const finalRecheck = JSON.parse(await fs.readFile('tmp/qa_reference_text_course1_09_16/final-question-graphics-review.json', 'utf8'));
for (const item of changed) {
  const checked = finalRecheck.pages.find(row => item.course === '大学物理1'
    && row.lesson === item.lesson && row.page === item.page && row.status === 'passed');
  item.reinspectionVerified = Boolean(checked && checked.pngSha256.toLowerCase()
    === sha(await fs.readFile(item.final)));
}
const report = { status: errors.length ? 'failed' : changed.some(item => !item.reinspectionVerified) ? 'requires_reinspection' : 'success',
  unchangedReviewedPages: unchanged.length, changedReviewedPages: changed, errors };
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;

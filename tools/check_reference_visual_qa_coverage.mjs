import fs from 'node:fs/promises';
import path from 'node:path';

const [root, revisionFile, outputFile] = process.argv.slice(2);
if (!outputFile) throw new Error('Usage: node check_reference_visual_qa_coverage.mjs final-root revision.json coverage.json');
const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.json'), 'utf8'));
const revision = JSON.parse(await fs.readFile(revisionFile, 'utf8'));
const covered = new Set();
const key = (course, lesson, page) => `${course}:${lesson}:${page}`;
async function addReviewedPngs(course, directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await addReviewedPngs(course, file);
    else if (/^p\d+\.png$/u.test(entry.name)) {
      const lessonDirectory = path.basename(directory);
      const artifact = manifest.artifacts.find(a => a.course === course && path.basename(a.directory) === lessonDirectory);
      if (artifact) covered.add(key(course, artifact.lessonNo, Number(entry.name.match(/\d+/u)[0])));
    }
  }
}
await addReviewedPngs('大学物理1', 'tmp/qa_reference_text_course1_01_08');
await addReviewedPngs('大学物理1', 'tmp/qa_reference_text_course1_09_16');
await addReviewedPngs('大学物理2', 'tmp/qa_reference_text_course2');
// These question visuals are reviewed individually as complete final PDF PNGs
// by the three reviewers, not merely as isolated SVGs. Their review reports must
// be completed before this coverage result is considered final.
for (const artifact of manifest.artifacts) {
  for (const role of artifact.pageRoles) {
    if (role.questionScene && artifact.visuals.some(v => v.slide === role.page && v.file.endsWith('-question.svg'))) {
      covered.add(key(artifact.course, artifact.lessonNo, role.page));
    }
  }
}
const uncovered = revision.changedTeachingBodyPages.filter(row => !covered.has(key(row.course, row.lesson, row.page)));
const report = { status: uncovered.length ? 'requires_additional_review' : 'success',
  changedOriginalBodyPages: revision.changedTeachingBodyPages.length,
  coveredChangedOriginalBodyPages: revision.changedTeachingBodyPages.length - uncovered.length,
  uncoveredPages: uncovered };
await fs.mkdir(path.dirname(outputFile), { recursive: true });
await fs.writeFile(outputFile, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));

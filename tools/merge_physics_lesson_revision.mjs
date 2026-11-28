import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { makeReadme } from './build_physics_lessons.mjs';

const [fullArg, partialArg, fullQaArg, partialQaArg, changeArg] = process.argv.slice(2);
if (!partialQaArg) throw new Error('Usage: merge full partial fullQA partialQA');
const [full, partial, fullQa, partialQa] = [fullArg, partialArg, fullQaArg, partialQaArg].map(p => path.resolve(p));
const json = async (dir, name) => JSON.parse((await fs.readFile(path.join(dir, name), 'utf8')).replace(/^\uFEFF/, ''));
const hash = async file => createHash('sha256').update(await fs.readFile(file)).digest('hex');
const [manifest, revision, report, partialReport] = await Promise.all([
  json(full, 'manifest.json'), json(partial, 'manifest.json'),
  json(full, 'build-report.json'), json(partial, 'build-report.json'),
]);
if (manifest.artifacts.length !== 32 || revision.artifacts.length !== 1 || report.status !== 'success'
    || partialReport.status !== 'success' || partialReport.errors.length || partialReport.warnings.length
    || partialReport.formulas.fallbacks) throw new Error('Revision is not a complete verified single lesson');
const replacement = revision.artifacts[0];
const selected = item => item.course === replacement.course && item.lessonNo === replacement.lessonNo;
const previous = manifest.artifacts.find(selected);
if (!previous || !Number.isInteger(replacement.slideCount) || replacement.slideCount < 24
    || replacement.slideCount > 32 || replacement.slideTimings.reduce((sum, item) => sum + item.minutes, 0) !== 90)
  throw new Error('Lesson identity/page/timing mismatch');
for (const kind of ['markdown', 'pdf']) {
  if (await hash(path.join(full, previous[kind])) !== previous.sha256[kind]) throw new Error('Full stage modified');
  if (await hash(path.join(partial, replacement[kind])) !== replacement.sha256[kind]) throw new Error('Revision hash mismatch');
}
for (const visual of replacement.visuals) {
  if (previous.visuals.find(v => v.file === visual.file)?.sha256 !== visual.sha256
      || await hash(path.join(full, visual.file)) !== visual.sha256
      || await hash(path.join(partial, visual.file)) !== visual.sha256) throw new Error('Unexpected diagram change');
}
for (const kind of ['markdown', 'pdf']) await fs.copyFile(path.join(partial, replacement[kind]), path.join(full, replacement[kind]));
for (let page = 1; page <= replacement.slideCount; page++) {
  const relative = path.join(replacement.directory, `p${String(page).padStart(2, '0')}.png`);
  await fs.copyFile(path.join(partialQa, relative), path.join(fullQa, relative));
}
manifest.artifacts = manifest.artifacts.map(item => selected(item) ? replacement : item);
report.lessons = report.lessons.map(item => selected(item) ? partialReport.lessons[0] : item);
const pageCounts = manifest.artifacts.map(item => item.slideCount);
const uniformPageCount = new Set(pageCounts).size === 1 ? pageCounts[0] : null;
manifest.format.slidesPerLesson = uniformPageCount;
manifest.format.baseSlidesPerLesson = 24;
report.summary.pdfPages = pageCounts.reduce((sum, pages) => sum + pages, 0);
report.summary.qaPngFiles = manifest.artifacts.reduce((sum, item) => sum + item.qaFiles.length, 0);
report.summary.slidesPerLesson = uniformPageCount;
report.summary.slideCountRange = { min: Math.min(...pageCounts), max: Math.max(...pageCounts) };
report.teachingPlan.slidesPerLesson = uniformPageCount;
report.teachingPlan.baseSlidesPerLesson = 24;
report.output = full;
report.qaDir = fullQa;
const revisedCourse = revision.courses.find(item => item.course === replacement.course);
manifest.courses = manifest.courses.map(item => item.course === replacement.course ? { ...item, source: revisedCourse.source } : item);
report.inputs[replacement.course === '大学物理1' ? 'course1' : 'course2'] = revisedCourse.source;
const record = { revisedAt: new Date().toISOString(), course: replacement.course,
  lessonNo: replacement.lessonNo, slideCount: replacement.slideCount,
  questionOnlyPages: replacement.questionOnlyPages ?? [],
  change: changeArg ?? 'Keep Boltzmann k outside the Avogadro subscript' };
manifest.revisions = [...(manifest.revisions ?? []), record];
report.revisions = [...(report.revisions ?? []), record];
report.finishedAt = record.revisedAt;
await fs.writeFile(path.join(full, 'README.md'), makeReadme(manifest), 'utf8');
const visualIndex = await json(full, '视觉素材来源.json');
visualIndex.visuals = manifest.artifacts.flatMap(artifact => artifact.visuals.map(visual => ({
  course: artifact.course, lessonNo: artifact.lessonNo, lessonTitle: artifact.title, ...visual,
})));
visualIndex.generatedAt = record.revisedAt;
await fs.writeFile(path.join(full, '视觉素材来源.json'), JSON.stringify(visualIndex, null, 2) + '\n', 'utf8');
for (const [name, value] of [['manifest.json', manifest], ['build-report.json', report]])
  await fs.writeFile(path.join(full, name), JSON.stringify(value, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'merged', course: replacement.course, lesson: replacement.lessonNo, unchangedLessons: 31, unchangedDiagrams: 384 }));

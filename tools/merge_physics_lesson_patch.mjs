import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Merge one independently built and validated staging lesson, not user files.
const args = process.argv.slice(2);
const arg = name => path.resolve(args[args.indexOf(name) + 1]);
const root = arg('--root'), patch = arg('--patch');
const qa = arg('--qa'), patchQa = arg('--patch-qa');
const read = async name => JSON.parse((await fs.readFile(name, 'utf8')).replace(/^\uFEFF/u, ''));
const write = async (name, value) => fs.writeFile(name, JSON.stringify(value, null, 2) + '\n', 'utf8');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const contained = (base, relative) => {
  const full = path.resolve(base, relative);
  if (!full.startsWith(base + path.sep)) throw new Error(`Unsafe staging path: ${relative}`);
  return full;
};
for (const dir of [root, patch]) {
  if (!dir.includes(`${path.sep}output${path.sep}pdf${path.sep}`)) throw new Error('Only staging outputs may be merged.');
}
const manifest = await read(path.join(root, 'manifest.json'));
const report = await read(path.join(root, 'build-report.json'));
const patchManifest = await read(path.join(patch, 'manifest.json'));
const patchReport = await read(path.join(patch, 'build-report.json'));
if (manifest.artifacts.length !== 32 || report.status !== 'success'
  || patchManifest.artifacts.length !== 1 || patchReport.status !== 'success') {
  throw new Error('Both complete builds must be successful.');
}
const revised = patchManifest.artifacts[0];
if (revised.course !== '大学物理2' || revised.lessonNo !== 10) throw new Error('Wrong patch lesson.');
const index = manifest.artifacts.findIndex(item => item.course === revised.course && item.lessonNo === revised.lessonNo);
const prior = manifest.artifacts[index];
for (const field of ['title', 'directory', 'week', 'chapter', 'teachingHours', 'durationMinutes',
  'slideCount', 'pageRoles', 'homework', 'slideTimings', 'questionScenePages', 'questionOnlyPages']) {
  if (JSON.stringify(prior[field]) !== JSON.stringify(revised[field])) throw new Error(`Patch changed ${field}.`);
}
for (const visual of revised.visuals) {
  const before = prior.visuals.find(item => item.slide === visual.slide);
  if (!before || visual.file !== before.file || visual.caption !== before.caption
    || visual.sourceSha256 !== before.sourceSha256) throw new Error('Patch changed figure evidence or mapping.');
  if (visual.slide !== 5 && visual.sha256 !== before.sha256) throw new Error('Unexpected non-p5 SVG change.');
}
const savedEvidence = { beforeManifestSha256: sha(await fs.readFile(path.join(root, 'manifest.json'))),
  patchManifestSha256: sha(await fs.readFile(path.join(patch, 'manifest.json'))),
  reason: 'Only C2 lesson 10 page 5 wavelength legend coordinates adjusted to prevent overlap.',
  unchangedTeachingPlan: true };
for (const kind of ['markdown', 'pdf']) {
  if (sha(await fs.readFile(contained(patch, revised[kind]))) !== revised.sha256[kind]) throw new Error('Patch artifact SHA mismatch.');
}
await fs.cp(contained(patch, revised.directory), contained(root, revised.directory), { recursive: true, force: true });
await fs.cp(contained(patchQa, revised.directory), contained(qa, revised.directory), { recursive: true, force: true });
manifest.artifacts[index] = revised;
const lessonIndex = report.lessons.findIndex(item => item.course === revised.course && item.lessonNo === revised.lessonNo);
report.lessons[lessonIndex] = patchReport.lessons[0];
report.lessonPatch = { ...savedEvidence, appliedAt: new Date().toISOString() };
const sourceIndex = await read(path.join(root, '视觉素材来源.json'));
sourceIndex.visuals = manifest.artifacts.flatMap(item => item.visuals.map(visual => ({
  course: item.course, lessonNo: item.lessonNo, lessonTitle: item.title, ...visual })));
sourceIndex.visualCount = sourceIndex.visuals.length;
sourceIndex.uniqueCount = new Set(sourceIndex.visuals.map(item => item.sha256)).size;
if (sourceIndex.visualCount !== 439 || sourceIndex.uniqueCount !== 439) throw new Error('Figure counts changed.');
await write(path.join(root, 'manifest.json'), manifest);
await write(path.join(root, '视觉素材来源.json'), sourceIndex);
await write(path.join(root, 'build-report.json'), report);
await write(path.join(qa, 'lesson_patch_merge.json'), { status: 'success', ...savedEvidence,
  finalManifestSha256: sha(await fs.readFile(path.join(root, 'manifest.json'))) });
console.log(JSON.stringify({ status: 'success', lessons: manifest.artifacts.length,
  pages: manifest.artifacts.reduce((sum, item) => sum + item.slideCount, 0), revisedLesson: revised.title }));

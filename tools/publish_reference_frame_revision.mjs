import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(root, 'output/pdf/大学物理32次课_2025_v16_original_diagrams');
const partial = path.join(root, 'output/pdf/大学物理第01课_2025_v17_reference_frame');
const full = path.join(root, 'output/pdf/大学物理32次课_2025_v17_reference_frame');
const target = path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
const json = async file => JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
const hash = async file => createHash('sha256').update(await fs.readFile(file)).digest('hex');
const saveJson = async (dir, name, data) => fs.writeFile(path.join(dir, name), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
const isLesson = item => item.course === '大学物理1' && item.lessonNo === 1;
const oldManifest = await json(path.join(base, 'manifest.json'));
const partialManifest = await json(path.join(partial, 'manifest.json'));
const oldArtifact = oldManifest.artifacts.find(isLesson);
const replacement = partialManifest.artifacts.find(isLesson);
if (partialManifest.artifacts.length !== 1 || !replacement || replacement.slideCount !== 24) throw new Error('Single-lesson revision is incomplete');
const changed = [replacement.markdown, replacement.pdf, replacement.visuals.find(v => v.slide === 6).file,
  'manifest.json', 'build-report.json', '视觉素材来源.json'];
for (const kind of ['markdown', 'pdf']) {
  if (await hash(path.join(partial, replacement[kind])) !== replacement.sha256[kind]) throw new Error(`Revision ${kind} hash mismatch`);
}
for (const visual of replacement.visuals) {
  if (await hash(path.join(partial, visual.file)) !== visual.sha256) throw new Error(`Revision SVG hash mismatch: ${visual.slide}`);
  if (visual.slide !== 6 && visual.sha256 !== oldArtifact.visuals.find(v => v.slide === visual.slide).sha256) throw new Error(`Unrelated figure changed: ${visual.slide}`);
}

async function files(dir, prefix = '') {
  const result = [];
  for (const item of await fs.readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const name = path.join(prefix, item.name);
    if (item.isDirectory()) result.push(...await files(dir, name));
    else if (item.isFile()) result.push(name);
    else throw new Error(`Unexpected symlink or special file: ${name}`);
  }
  return result;
}

if (!process.argv.includes('--publish')) {
  const report = await json(path.join(partial, 'build-report.json'));
  if (report.status !== 'success' || report.errors.length || report.warnings.length || report.formulas.fallbacks) throw new Error('Revision QA failed');
  const existing = await fs.readdir(full).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (existing?.length) throw new Error('Full revision output already contains files; preserve it');
  if (existing === null) await fs.mkdir(full);
  for (const name of await fs.readdir(base)) {
    await fs.cp(path.join(base, name), path.join(full, name), { recursive: true, force: false, errorOnExist: true });
  }
  for (const name of changed.slice(0, 3)) await fs.copyFile(path.join(partial, name), path.join(full, name));
  const now = new Date().toISOString();
  const revision = { revisedAt: now, course: replacement.course, lessonNo: 1, slide: 6,
    changes: ['Compiled TeX vector labels', 'Carriage cutaway and passenger layout', 'Position vectors share endpoint A'] };
  oldManifest.generatedAt = now;
  oldManifest.artifacts = oldManifest.artifacts.map(item => isLesson(item) ? replacement : item);
  oldManifest.revisions = [...(oldManifest.revisions ?? []), revision];
  await saveJson(full, 'manifest.json', oldManifest);
  const fullReport = await json(path.join(base, 'build-report.json'));
  fullReport.output = full;
  fullReport.finishedAt = now;
  fullReport.lessons = fullReport.lessons.map(item => isLesson(item) ? report.lessons[0] : item);
  fullReport.revisions = [...(fullReport.revisions ?? []), revision];
  await saveJson(full, 'build-report.json', fullReport);
  const sourceIndex = await json(path.join(base, '视觉素材来源.json'));
  const revisedIndex = await json(path.join(partial, '视觉素材来源.json'));
  sourceIndex.generatedAt = now;
  sourceIndex.visuals = sourceIndex.visuals.map(item => isLesson(item)
    ? revisedIndex.visuals.find(v => v.slide === item.slide) : item);
  await saveJson(full, '视觉素材来源.json', sourceIndex);
  const differences = [];
  for (const name of await files(base)) if (await hash(path.join(base, name)) !== await hash(path.join(full, name))) differences.push(name);
  if (differences.length !== changed.length || differences.some(name => !changed.includes(name.replaceAll('\\', '/')))) throw new Error(`Unexpected full-output changes: ${differences}`);
  console.log(JSON.stringify({ status: 'prepared', changedFiles: differences.length, unchangedLessons: 31, full }, null, 2));
} else {
  // Check every current destination file before overwriting the six scoped files.
  const baseFiles = await files(base);
  const targetFiles = await files(target);
  if (targetFiles.length !== baseFiles.length || targetFiles.some(name => !baseFiles.includes(name))) throw new Error('Destination contains unexpected files; preserved without publishing');
  for (const name of baseFiles) {
    const current = await hash(path.join(target, name));
    if (current !== await hash(path.join(base, name)) && current !== await hash(path.join(full, name))) throw new Error(`User edit preserved: ${name}`);
  }
  for (const name of changed) {
    const destination = path.resolve(target, name);
    if (!destination.startsWith(target + path.sep)) throw new Error('Unsafe destination');
    await fs.copyFile(path.join(full, name), destination);
  }
  for (const name of baseFiles) if (await hash(path.join(target, name)) !== await hash(path.join(full, name))) throw new Error(`Published file mismatch: ${name}`);
  console.log(JSON.stringify({ status: 'published', verifiedFiles: baseFiles.length, changedFiles: changed.length, unchangedLessons: 31, target }, null, 2));
}

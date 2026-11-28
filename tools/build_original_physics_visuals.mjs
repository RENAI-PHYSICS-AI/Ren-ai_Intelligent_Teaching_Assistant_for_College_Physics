import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
import { DiagramMathRenderer } from './physics_diagrams/render_math_labels.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'assets', 'physics_original_diagrams_20261003');
const domainsIndex = process.argv.indexOf('--domains');
const domains = domainsIndex < 0 ? null : new Set(process.argv[domainsIndex + 1].split(','));
if (domains && [...domains].some(name => !['mechanics', 'electromagnetism', 'waves_thermo'].includes(name))) throw new Error('Invalid diagram domain');
const partial = process.argv.includes('--partial') || domains !== null;
const metadataPath = path.join(root, 'tmp', 'lesson_data', partial ? 'visuals_original_diagrams_20261003_partial.json' : 'visuals_original_diagrams_20261003.json');
const readJson = async name => JSON.parse((await fs.readFile(path.join(root, 'tmp', 'lesson_data', name), 'utf8')).replace(/^\uFEFF/, ''));
const [course1, course2, reference] = await Promise.all([
  readJson('course1_expanded.json'), readJson('course2_expanded.json'),
  readJson('visuals_extracted_90min_v21_rich_final.json'),
]);
const diagrams = [];
for (const [name, course] of [['mechanics',course1],['electromagnetism',course1],['waves_thermo',course2]]) {
  if (domains && !domains.has(name)) continue;
  const modulePath = path.join(root, 'tools', 'physics_diagrams', `${name}.mjs`);
  try { await fs.access(modulePath); } catch (error) { if(partial && error.code === 'ENOENT') continue; throw error; }
  const { generate } = await import(pathToFileURL(modulePath).href);
  const { MATH_LABELS } = await import(pathToFileURL(path.join(root, 'tools/physics_diagrams', `math_${name}.mjs`)).href);
  diagrams.push(...generate(course, reference.visuals).map(diagram => ({ ...diagram, mathLabels: MATH_LABELS })));
}
if (!diagrams.length || (!partial && diagrams.length !== 384)) throw new Error(`Expected 384 diagrams, got ${diagrams.length}`);
const math = new DiagramMathRenderer();
await math.prepare(diagrams);
for (const diagram of diagrams) diagram.svg = math.render(diagram);
const allowedSlides = new Set([3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 21, 23]);
const references = new Map(reference.visuals.map(v => [`${v.course}|${v.lessonNo}|${v.slide}`, v]));
const seen = new Set();
const hashes = new Set();
const visuals = [];
for (const diagram of diagrams) {
  const key = `${diagram.course}|${diagram.lessonNo}|${diagram.slide}`;
  if (seen.has(key)) throw new Error(`Duplicate target ${key}`);
  seen.add(key);
  if (!allowedSlides.has(diagram.slide)) throw new Error(`Invalid slide ${key}`);
  const original = references.get(key);
  if (!original) throw new Error(`No corresponding reference ${key}`);
  if (!/^<svg\b/.test(diagram.svg) || !diagram.svg.includes('viewBox="0 0 1600 1100"')) throw new Error(`Invalid SVG ${key}`);
  if (/<image\b|<foreignObject\b|data:image|https?:\/\//.test(diagram.svg.replace('http://www.w3.org/2000/svg', ''))) throw new Error(`Embedded screenshot or external content ${key}`);
  if (/\b(?:NaN|Infinity|undefined)\b/.test(diagram.svg)) throw new Error(`Invalid geometry ${key}`);
  const sha256 = createHash('sha256').update(diagram.svg).digest('hex');
  if (hashes.has(sha256)) throw new Error(`Duplicate figure content ${key}`);
  hashes.add(sha256);
  const courseDir = diagram.course === '大学物理1' ? 'course1' : 'course2';
  const file = path.join(output, courseDir, String(diagram.lessonNo).padStart(2, '0'), `slide-${String(diagram.slide).padStart(2, '0')}.svg`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, diagram.svg, 'utf8');
  visuals.push({
    course: diagram.course, lessonNo: diagram.lessonNo, slide: diagram.slide,
    sourcePdf: original.sourcePdf, sourcePage: original.sourcePage,
    alt: diagram.alt, caption: diagram.caption,
    credit: '原创 SVG 物理教学示意图', cropHint: 'original-vector-diagram',
    assetFile: path.relative(root, file).replaceAll('\\', '/'), width: 1600, height: 1100,
    sha256, sceneType: diagram.sceneType,
  });
}
visuals.sort((a, b) => a.course.localeCompare(b.course, 'zh-CN') || a.lessonNo - b.lessonNo || a.slide - b.slide);
const counts = {};
for (const v of visuals) counts[v.course] = (counts[v.course] ?? 0) + 1;
if (!partial && (counts['大学物理1'] !== 192 || counts['大学物理2'] !== 192)) throw new Error('Wrong per-course counts');
await fs.mkdir(path.dirname(metadataPath), { recursive: true });
await fs.writeFile(metadataPath, `${JSON.stringify({schemaVersion: 1, visualCount: visuals.length, courseCounts: counts, design: {kind: 'original-editable-scientific-diagrams', palette: ['#0a1f38', '#103454', '#20c9d8', '#f4c95d', '#f7fbff', '#b8c9d9'], screenshots: 0}, mathLabels: math.stats(), visuals}, null, 2)}\n`, 'utf8');
console.log(`Generated ${visuals.length} original diagrams (${hashes.size} unique).`);
console.log(JSON.stringify(math.stats()));
console.log(metadataPath);

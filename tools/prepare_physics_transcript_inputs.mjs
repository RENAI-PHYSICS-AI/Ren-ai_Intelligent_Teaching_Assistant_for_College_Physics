import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.argv[2];
const out = process.argv[3];
if (!root || !out) throw new Error('Usage: node script.mjs source-root output-directory');
const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.json'), 'utf8'));
await fs.mkdir(out, {recursive: true});
const groups = {'c1_01_08': [], 'c1_09_16': [], 'c2_01_08': [], 'c2_09_16': []};
for (const artifact of manifest.artifacts) {
  const folder = `${String(artifact.lessonNo).padStart(2, '0')}_${artifact.title}`;
  const sourcePath = path.join(root, artifact.course, folder, 'lesson.md');
  const source = await fs.readFile(sourcePath, 'utf8');
  const chunks = source.split(/<!-- slide: /).slice(1);
  const pages = chunks.map(chunk => {
    const page = Number(chunk.match(/^([0-9]+)/)[1]);
    const title = chunk.match(/^#{1,2} ([^\r\n]+)/m)[1];
    const speaker = chunk.match(/<!-- speaker: ([\s\S]*?) -->/)?.[1] ?? '';
    const minutes = Number(speaker.match(/建议用时([0-9]+)分钟/)?.[1]);
    const role = artifact.pageRoles.find(r => r.page === page);
    return {page, title, role: role.label, minutes, speaker, markdown: chunk.slice(chunk.indexOf('-->') + 3).replace(/\n---\s*$/, '').trim()};
  });
  if (pages.length !== artifact.pageRoles.length) throw new Error('Page mismatch');
  const duration = pages.reduce((sum, p) => sum + p.minutes, 0);
  if (duration !== 90) throw new Error(`${artifact.course}:${artifact.lessonNo} duration ${duration}`);
  const lesson = {course: artifact.course, lessonNo: artifact.lessonNo, title: artifact.title, chapter: artifact.chapter, folder, sourcePath, sourceSha256: crypto.createHash('sha256').update(source).digest('hex'), pages};
  const group = `c${artifact.course.endsWith('1') ? 1 : 2}_${artifact.lessonNo <= 8 ? '01_08' : '09_16'}`;
  groups[group].push(lesson);
}
for (const [group, lessons] of Object.entries(groups)) {
  await fs.writeFile(path.join(out, `${group}_inputs.json`), JSON.stringify({sourceRoot: root, lessons}, null, 2) + '\n');
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(groups).map(([g,l]) => [g,{lessons: l.length, pages: l.reduce((s,x)=>s+x.pages.length,0)}]))));

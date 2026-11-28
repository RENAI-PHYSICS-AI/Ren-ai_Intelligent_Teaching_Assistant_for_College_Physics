import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const run = promisify(execFile);
const [newArg, oldArg, outputArg, course, fromArg = '1', toArg = '16'] = process.argv.slice(2);
if (!course) throw new Error('Usage: new-root old-root output course from to');
const newRoot = path.resolve(newArg), oldRoot = path.resolve(oldArg), out = path.resolve(outputArg);
const poppler = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/Library/bin/pdftoppm.exe';
const readJson = async file => JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
const previous = await readJson(path.join(oldRoot, 'manifest.json'));
const current = await readJson(path.join(newRoot, 'manifest.json'));
const bodies = source => new Map([...source.matchAll(/<!-- slide: (\d+); type: \w+ -->([\s\S]*?)(?=<!-- slide: \d+; type:|$)/g)]
  .map(match => [Number(match[1]), match[2].replace(/<!-- speaker:[\s\S]*?-->/g, '').replace(/\s*---\s*$/, '').trim()]));
const selected = [];
for (const artifact of current.artifacts.filter(a => a.course === course && a.lessonNo >= Number(fromArg) && a.lessonNo <= Number(toArg))) {
  const old = previous.artifacts.find(a => a.course === artifact.course && a.lessonNo === artifact.lessonNo);
  const oldBodies = bodies(await fs.readFile(path.join(oldRoot, old.markdown), 'utf8'));
  const newBodies = bodies(await fs.readFile(path.join(newRoot, artifact.markdown), 'utf8'));
  const visualPages = new Set(artifact.visuals.map(v => v.slide));
  const folder = path.join(out, artifact.directory);
  await fs.mkdir(folder, {recursive: true});
  for (const role of artifact.pageRoles) {
    const oldPage = role.sourceSlide + (old.questionOnlyPages?.length && role.sourceSlide >= 9 ? 1 : 0);
    const changedAnswer = role.hasAnswer && newBodies.get(role.page) !== oldBodies.get(oldPage);
    // Question-scene graphics are currently being polished independently. Review
    // those only after the final figure version is locked; all other changes can
    // be visually verified in parallel and checked byte-for-byte afterwards.
    if (!(role.questionOnly && !visualPages.has(role.page)) && !changedAnswer) continue;
    const prefix = path.join(folder, `p${String(role.page).padStart(2, '0')}`);
    await run(poppler, ['-png','-r','96','-f',String(role.page),'-l',String(role.page),'-singlefile',path.join(newRoot,artifact.pdf),prefix], {maxBuffer: 1_000_000});
    selected.push({course: artifact.course, lesson: artifact.lessonNo, page: role.page,
      sourceSlide: role.sourceSlide, questionOnly: role.questionOnly, hasAnswer: role.hasAnswer,
      png: `${prefix}.png`});
  }
}
await fs.writeFile(path.join(out, 'selection.json'), JSON.stringify(selected, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({pages: selected.length, output: out, course, from: Number(fromArg), to: Number(toArg)}));

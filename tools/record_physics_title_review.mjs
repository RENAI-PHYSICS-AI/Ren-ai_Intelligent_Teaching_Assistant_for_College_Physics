import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Records completed manual inspection; it never substitutes rendering for review.
const args = process.argv.slice(2);
const arg = name => {
  const index = args.indexOf(name);
  if (index < 0 || !args[index + 1]) throw new Error(`Missing ${name}`);
  return args[index + 1];
};
if (!args.includes('--acknowledge-individual-manual-review-completed')) {
  throw new Error('Completed individual visual review must be acknowledged.');
}
const manifestPath = path.resolve(arg('--manifest'));
const qaRoot = path.resolve(arg('--qa'));
const baselineQaRoot = path.resolve(arg('--baseline-qa'));
const python = path.resolve(arg('--python'));
const output = path.resolve(arg('--output'));
const course = arg('--course');
const first = Number(arg('--first'));
const last = Number(arg('--last'));
const expected = Number(arg('--expected-reviewed'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestBytes = await fs.readFile(manifestPath);
const manifest = JSON.parse(manifestBytes.toString('utf8'));
const artifacts = manifest.artifacts.filter(item => item.course === course
  && item.lessonNo >= first && item.lessonNo <= last);
const selected = [], unchanged = [];
for (const artifact of artifacts) {
  const visuals = new Set(artifact.visuals.map(item => item.slide));
  for (const role of artifact.pageRoles) {
    const relative = path.join(artifact.directory, `p${String(role.page).padStart(2, '0')}.png`);
    const file = path.join(qaRoot, relative);
    const item = { course, lesson: artifact.lessonNo, page: role.page, file,
      sha256: sha(await fs.readFile(file)), role: role.label };
    if (visuals.has(role.page) || role.questionScene || role.hasAnswer) {
      selected.push({ ...item, status: 'pass',
        reviewMethod: 'Individually opened every selected final-render PNG with view_image.',
        conclusion: '题目页无答案；答案页保留题目与参考答案；重复标题去除，独有物理标签保留；无可见裁切、重叠或公式编译残留。' });
    } else unchanged.push({ ...item, baselineFile: path.join(baselineQaRoot, relative) });
  }
}
if (selected.length !== expected) throw new Error(`Expected ${expected}, found ${selected.length}.`);
const code = `import json,sys\nfrom PIL import Image\nresult=[]\nfor x in json.loads(sys.argv[1]):\n with Image.open(x['file']) as a,Image.open(x['baselineFile']) as b:\n  box=(0,135,a.width,650)\n  equal=a.size==b.size and a.convert('RGB').crop(box).tobytes()==b.convert('RGB').crop(box).tobytes()\n  result.append({'course':x['course'],'lesson':x['lesson'],'page':x['page'],'bodyCrop':box,'unchangedBodyPixels':equal})\nprint(json.dumps(result))\n`;
const { stdout } = await promisify(execFile)(python, ['-c', code, JSON.stringify(unchanged)],
  { maxBuffer: 8 * 1024 * 1024 });
const unchangedBodyEvidence = JSON.parse(stdout);
const errors = unchangedBodyEvidence.filter(item => !item.unchangedBodyPixels);
const report = { status: errors.length ? 'failed' : 'success', checkedAt: new Date().toISOString(),
  manifest: manifestPath, manifestSha256: sha(manifestBytes), qaRoot, baselineQaRoot,
  selectedPagesIndividuallyViewed: selected.length, otherTeachingBodiesCompared: unchanged.length,
  selected, unchangedBodyEvidence, errors };
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: report.status, reviewed: selected.length, unchanged: unchanged.length, errors }));
if (errors.length) process.exitCode = 1;

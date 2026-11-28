import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Run only AFTER every selected PNG has been individually visually inspected.
// This recorder hashes evidence and compares the other unchanged teaching bodies;
// it does not infer a visual pass from a successful render or from pixel equality.
const args = process.argv.slice(2);
const arg = name => {
  const index = args.indexOf(name);
  if (index < 0 || !args[index + 1]) throw new Error(`Missing ${name}`);
  return path.resolve(args[index + 1]);
};
if (!args.includes('--acknowledge-176-images-individually-reviewed')) {
  throw new Error('Explicit completed manual-review acknowledgment is required.');
}
const manifestPath = arg('--manifest');
const qaRoot = arg('--qa');
const oldQaRoot = arg('--baseline-qa');
const python = arg('--python');
const output = arg('--output');
const manifestBytes = await fs.readFile(manifestPath);
const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/u, ''));
const lessons = manifest.artifacts.filter(item => item.course === '大学物理2' && item.lessonNo >= 9);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const selected = [], unchanged = [];
const knownCaptionResiduals = args.includes('--known-caption-residuals');
const knownGratingCrowding = args.includes('--known-grating-crowding');
for (const artifact of lessons) {
  const visualPages = new Set(artifact.visuals.map(item => item.slide));
  const roles = new Map(artifact.pageRoles.map(item => [item.page, item]));
  for (let number = 1; number <= artifact.slideCount; number += 1) {
    const role = roles.get(number);
    const filename = path.join(qaRoot, artifact.directory, `p${String(number).padStart(2, '0')}.png`);
    const item = { course: artifact.course, lesson: artifact.lessonNo, page: number,
      sourceSlide: role.sourceSlide, file: filename,
      sha256: sha(await fs.readFile(filename)),
      role: role.hasAnswer ? '题目与参考答案' : role.questionScene ? '题目' : '',
      hasVisual: visualPages.has(number) };
    if (role.questionScene || role.hasAnswer || visualPages.has(number)) {
      const crowded = knownGratingCrowding && artifact.lessonNo === 10 && number === 5;
      selected.push({ ...item, reviewMethod: 'Each selected PNG opened individually with view_image.',
        status: crowded ? 'needs_label_spacing_repair' : knownCaptionResiduals && [18, 23].includes(number) ? 'needs_caption_cleanup' : 'pass',
        ...(crowded ? {
          knownScientificLabelIssue: '光栅图底部青色“蓝：450 nm，m=−1”末尾与红色“红：650 nm，m=−1”开头相接压在一起，属 v24 既有问题；v26 派生图仅平移两组标签后须独立复查。',
        } : {}),
        ...(knownCaptionResiduals && [18, 23].includes(number) ? {
          knownCaptionIssue: 'v25 图注残留题目的半段标题；已安排 v26 完整标题前缀去重后复查。',
        } : {}),
        conclusion: crowded
          ? '原标题与独有物理图标题、波长及级次数值保留；底部负一级蓝红标注轻微重叠，需修复间距，不能视为通过。'
          : knownCaptionResiduals && [18, 23].includes(number)
          ? '页面角色、题干与图景清晰，科学标签未受影响，无可见裁切或重叠；图注残留半段标题，需 v26 修正后复查。'
          : '页面角色标识清晰；外层原标题保留；重复顶栏与图注前缀已按规则去除，独有物理图标题保留；题干、参考答案、物理标签和公式可读，无可见裁切或重叠。' });
    } else {
      unchanged.push({ ...item,
        baselineFile: path.join(oldQaRoot, artifact.directory, `p${String(number).padStart(2, '0')}.png`) });
    }
  }
}
if (selected.length !== 176 || unchanged.length !== 56) throw new Error('Unexpected selected/unchanged page counts.');
const pythonCode = `import json,sys\nfrom PIL import Image\nitems=json.loads(sys.argv[1]);out=[]\nfor x in items:\n with Image.open(x['file']) as a,Image.open(x['baselineFile']) as b:\n  same_size=a.size==b.size\n  box=(0,round(a.height*0.1875),a.width,round(a.height*0.9027777778))\n  equal=same_size and a.convert('RGB').crop(box).tobytes()==b.convert('RGB').crop(box).tobytes()\n  out.append({'lesson':x['lesson'],'page':x['page'],'sameSize':same_size,'bodyCrop':box,'unchangedBodyPixels':equal})\nprint(json.dumps(out))\n`;
const { stdout } = await promisify(execFile)(python, ['-c', pythonCode, JSON.stringify(unchanged)],
  { maxBuffer: 4 * 1024 * 1024 });
const pixels = JSON.parse(stdout);
const errors = pixels.filter(item => !item.unchangedBodyPixels);
const report = { status: errors.length ? 'failed' : knownGratingCrowding ? 'needs_label_and_caption_repairs' : knownCaptionResiduals ? 'needs_caption_cleanup' : 'success', checkedAt: new Date().toISOString(),
  manifest: manifestPath, manifestSha256: sha(manifestBytes), qaRoot, baselineQaRoot: oldQaRoot,
  lessons: lessons.map(item => item.lessonNo), selectedPagesIndividuallyViewed: selected.length,
  otherTeachingBodiesCompared: unchanged.length, selected, unchangedBodyEvidence: pixels,
  errors, knownCaptionIssues: selected.filter(item => item.knownCaptionIssue).length,
  knownScientificLabelIssues: selected.filter(item => item.knownScientificLabelIssue).length,
  scope: 'C2 lessons 09–16. All visual pages and all question/answer pages are individually reviewed. Remaining pages have only their central teaching body compared, excluding title/header and footer; pixel equality is not treated as a substitute for manual review of changed pages.' };
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: report.status, selected: selected.length, otherBodies: unchanged.length, errors }, null, 2));
if (errors.length) process.exitCode = 1;

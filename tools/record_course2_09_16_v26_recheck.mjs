import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Evidence recorder only: this never changes the slides, figures or PDFs.
// The acknowledgment is valid only after all seventeen final PNGs are opened
// individually, in addition to the earlier 176-page manual v25 review.
const args = process.argv.slice(2);
const argument = name => {
  const index = args.indexOf(name);
  if (index < 0 || !args[index + 1]) throw new Error(`Missing ${name}`);
  return path.resolve(args[index + 1]);
};
if (!args.includes('--acknowledge-17-final-images-individually-reviewed')) {
  throw new Error('Completed seventeen-image final manual review must be acknowledged.');
}
const manifestPath = argument('--manifest');
const qaRoot = argument('--qa');
const oldQaRoot = argument('--baseline-qa');
const oldReviewPath = argument('--baseline-review');
const output = argument('--output');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestBytes = await fs.readFile(manifestPath);
const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/u, ''));
const oldReviewBytes = await fs.readFile(oldReviewPath);
const oldReview = JSON.parse(oldReviewBytes.toString('utf8').replace(/^\uFEFF/u, ''));
if (oldReview.selectedPagesIndividuallyViewed !== 176 || oldReview.errors.length) {
  throw new Error('Baseline manual-review evidence is incomplete.');
}
const selectedOld = new Map(oldReview.selected.map(item => [`${item.lesson}|${item.page}`, item]));
const finalRechecked = [], transferred = [], errors = [];
for (const artifact of manifest.artifacts.filter(item => item.course === '大学物理2' && item.lessonNo >= 9)) {
  for (const role of artifact.pageRoles) {
    const filename = `p${String(role.page).padStart(2, '0')}.png`;
    const file = path.join(qaRoot, artifact.directory, filename);
    const baselineFile = path.join(oldQaRoot, artifact.directory, filename);
    const bytes = await fs.readFile(file);
    const baseBytes = await fs.readFile(baselineFile);
    const item = { course: artifact.course, lesson: artifact.lessonNo, page: role.page,
      file, baselineFile, sha256: sha(bytes), baselineSha256: sha(baseBytes),
      roleLabel: role.label, sourceSlide: role.sourceSlide };
    if ([18, 23].includes(role.page) || artifact.lessonNo === 10 && role.page === 5) {
      const isGrating = role.page === 5;
      const visual = artifact.visuals.find(value => value.slide === role.page);
      if (!isGrating && visual.caption !== '图示装置与已知条件。') {
        errors.push(`C2 L${artifact.lessonNo} p${role.page}: caption still duplicates title.`);
      }
      finalRechecked.push({ ...item, status: 'pass',
        reviewMethod: 'Final PNG individually opened with view_image after v26 merge.',
        caption: visual.caption, assetSha256: visual.sha256,
        resolvedIssue: isGrating ? 'C2 L10 p5 bottom blue/red negative-first-order label crowding.'
          : 'v25 half-title caption residual.',
        conclusion: isGrating
          ? '两组底部蓝红标注已分开；完整波长、级次、公式、光线路径和独立科学图标题保留，文字清晰，无可见重叠或裁切。'
          : '图注仅为“图示装置与已知条件。”；页面原标题、青色题目标识、题干和已知条件图均保留，无半段标题残留、提前结果、可见重叠或裁切。' });
    } else {
      const previous = selectedOld.get(`${artifact.lessonNo}|${role.page}`);
      if (previous && previous.status !== 'pass') errors.push(`Unresolved inherited manual review: ${artifact.lessonNo}|${role.page}`);
      transferred.push({ ...item, previouslyIndividuallyViewed: !!previous,
        inheritedReview: previous ? previous.conclusion
          : 'Nonselected teaching-body page; central body was pixel-compared with v24, not marked as a new individual visual review.' });
    }
  }
}
if (finalRechecked.length !== 17 || transferred.length !== 215) throw new Error('Unexpected final recheck/transfer page counts.');
const unchangedHashEvidence = transferred.map(item => ({ lesson: item.lesson, page: item.page,
  entirePngByteIdentical: item.sha256 === item.baselineSha256 }));
const report = { status: errors.length ? 'failed' : 'success', checkedAt: new Date().toISOString(),
  manifest: manifestPath, manifestSha256: sha(manifestBytes), baselineReview: oldReviewPath,
  baselineReviewSha256: sha(oldReviewBytes), qaRoot, baselineQaRoot: oldQaRoot,
  lessons: [9, 10, 11, 12, 13, 14, 15, 16],
  baselinePagesIndividuallyViewed: 176, finalPagesIndividuallyRechecked: 17,
  otherFinalPageSha256Recorded: 215,
  unchangedPreviouslyIndividuallyReviewedPages: transferred.filter(item => item.previouslyIndividuallyViewed).length,
  resolvedCaptionIssues: 16, resolvedScientificLabelIssues: 1,
  finalSelectedManualCoverage: 176,
  selected: finalRechecked, transferred, unchangedHashEvidence, errors,
  scope: 'C2 L09–16: earlier 176 individual v25 inspections plus seventeen final v26 individual rechecks. Other pages only have final/baseline PNG SHA256 evidence recorded here. Parent performs full 935-page pixel inheritance. This does not imply new individual visual review of the 56 nonselected pages.' };
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: report.status, manualRechecked: finalRechecked.length,
  otherPagesByteIdentical: unchangedHashEvidence.filter(item => item.entirePngByteIdentical).length,
  finalSelectedManualCoverage: report.finalSelectedManualCoverage, errors }, null, 2));
if (errors.length) process.exitCode = 1;

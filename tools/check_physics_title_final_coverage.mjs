#!/usr/bin/env node
// Read-only validation of slide artifacts; the only generated file is the QA report.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const workspace = process.cwd();
const config = {
  stage: 'output/pdf/大学物理32次课_2025_v26_title_roles_complete',
  baselineStage: 'output/pdf/大学物理32次课_2025_v25_title_roles',
  qa: 'tmp/qa_大学物理32次课_2025_v26_title_roles_complete',
  baselineQa: 'tmp/qa_大学物理32次课_2025_v25_title_roles',
  priorQa: 'tmp/qa_大学物理32次课_2025_v24_all_question_answers',
};
const baselineSpecs = [
  { file: `${config.baselineQa}/course1_01_08_review.json`, course: '大学物理1', from: 1, to: 8, selected: 175, body: 64 },
  { file: `${config.baselineQa}/course1_09_16_review.json`, course: '大学物理1', from: 9, to: 16, selected: 168, body: 64 },
  { file: `${config.baselineQa}/course2_01_08_review.json`, course: '大学物理2', from: 1, to: 8, selected: 176, body: 56 },
  { file: 'tmp/lesson_data/course2_09_16_review_v25.json', course: '大学物理2', from: 9, to: 16, selected: 176, body: 56 },
];
const finalSpecs = [
  { file: `${config.qa}/course2_01_08_caption_review.json`, course: '大学物理2', from: 1, to: 8, selected: 16 },
  { file: 'tmp/lesson_data/course2_09_16_review_v26.json', course: '大学物理2', from: 9, to: 16, selected: 17 },
];
let reportPath = `${config.qa}/final_visual_coverage.json`;
for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === '--report' && process.argv[i + 1]) reportPath = process.argv[++i];
  else if (arg === '--help') {
    console.log('Usage: node tools/check_physics_title_final_coverage.mjs [--report path]\nChecks all 935 final PNGs against authenticated visual-review evidence.');
    process.exit(0);
  } else throw new Error(`Unknown/incomplete argument: ${arg}`);
}

const errors = [];
const documents = [];
const digestCache = new Map();
const fullPath = value => path.resolve(workspace, value);
const portable = value => fullPath(value).replaceAll('\\', '/');
const key = (course, lesson, page) => `${course}|${Number(lesson)}|${Number(page)}`;
const fail = (code, details) => errors.push({ code, ...details });
function sha256(file) {
  const resolved = fullPath(file);
  if (!digestCache.has(resolved)) digestCache.set(resolved, crypto.createHash('sha256').update(fs.readFileSync(resolved)).digest('hex'));
  return digestCache.get(resolved);
}
function readJson(file, kind) {
  try {
    const raw = fs.readFileSync(fullPath(file), 'utf8').replace(/^\uFEFF/, '');
    if (raw.includes('\uFFFD')) fail('invalid_utf8_replacement_character', { file });
    const value = JSON.parse(raw);
    const document = { file: portable(file), sha256: sha256(file), kind, status: value.status ?? null };
    documents.push(document);
    return { value, document };
  } catch (error) {
    fail('unreadable_json_evidence', { file, message: error.message });
    return { value: null, document: { file: portable(file), sha256: null, kind } };
  }
}
function checkedHash(file, expected, context) {
  try {
    const actual = sha256(file);
    if (expected != null && (!/^[a-f0-9]{64}$/i.test(expected) || actual !== expected.toLowerCase())) {
      fail('recorded_sha256_mismatch', { ...context, file: portable(file), expected, actual });
    }
    return actual;
  } catch (error) {
    fail('unreadable_png', { ...context, file: portable(file), message: error.message });
    return null;
  }
}
const isPass = status => /^(pass|success)$/i.test(String(status));
const expectedChanges = new Set();
for (let lesson = 1; lesson <= 16; lesson++) {
  expectedChanges.add(key('大学物理2', lesson, 18));
  expectedChanges.add(key('大学物理2', lesson, 23));
}
expectedChanges.add(key('大学物理2', 10, 5));

const { value: manifest, document: manifestDoc } = readJson(`${config.stage}/manifest.json`, 'final_manifest');
const { value: baselineManifest, document: baselineManifestDoc } = readJson(`${config.baselineStage}/manifest.json`, 'baseline_manifest');
const pages = new Map();
const baselineArtifactMap = new Map((baselineManifest?.artifacts ?? []).map(a => [key(a.course, a.lessonNo, 0), a]));
for (const artifact of manifest?.artifacts ?? []) {
  const baselineArtifact = baselineArtifactMap.get(key(artifact.course, artifact.lessonNo, 0));
  if (!baselineArtifact || artifact.directory !== baselineArtifact.directory || artifact.slideCount !== baselineArtifact.slideCount || JSON.stringify(artifact.pageRoles) !== JSON.stringify(baselineArtifact.pageRoles)) {
    fail('manifest_page_mapping_changed', { course: artifact.course, lesson: artifact.lessonNo });
  }
  if (artifact.qaFiles?.length !== artifact.slideCount || artifact.pageRoles?.length !== artifact.slideCount) {
    fail('manifest_incomplete_page_list', { course: artifact.course, lesson: artifact.lessonNo });
  }
  for (let page = 1; page <= artifact.slideCount; page++) {
    const relativeFile = `${artifact.directory}/p${String(page).padStart(2, '0')}.png`;
    const identity = key(artifact.course, artifact.lessonNo, page);
    if (pages.has(identity)) fail('duplicate_manifest_page', { identity });
    const role = artifact.pageRoles.find(p => p.page === page);
    if (!artifact.qaFiles.includes(relativeFile)) fail('manifest_qa_file_mismatch', { identity, relativeFile });
    pages.set(identity, {
      identity, course: artifact.course, lesson: artifact.lessonNo, page,
      relativeFile, role: role?.label ?? '', question: Boolean(role?.questionScene), answer: Boolean(role?.hasAnswer),
      finalFile: path.join(config.qa, relativeFile), baselineFile: path.join(config.baselineQa, relativeFile), priorFile: path.join(config.priorQa, relativeFile),
    });
  }
  for (const qaRoot of [config.qa, config.baselineQa]) {
    try {
      const actualNames = fs.readdirSync(fullPath(path.join(qaRoot, artifact.directory))).filter(name => /^p\d+\.png$/i.test(name));
      const expectedNames = new Set(artifact.qaFiles.map(file => path.basename(file)));
      if (actualNames.length !== artifact.slideCount || actualNames.some(name => !expectedNames.has(name))) {
        fail('qa_directory_page_set_mismatch', { qaRoot, course: artifact.course, lesson: artifact.lessonNo, actualCount: actualNames.length, expectedCount: artifact.slideCount });
      }
    } catch (error) {
      fail('unreadable_qa_directory', { qaRoot, course: artifact.course, lesson: artifact.lessonNo, message: error.message });
    }
  }
}
if (manifest?.artifacts.length !== 32 || pages.size !== 935) fail('unexpected_total', { artifacts: manifest?.artifacts.length, pages: pages.size });

const baselineEvidence = new Map();
const finalEvidence = new Map();
let selectedCount = 0;
let bodyCount = 0;
let priorCompletePngEqualCount = 0;
let baselineKnownIssueCount = 0;

function identityFor(row, report, spec) {
  const course = row.course ?? report.course ?? spec.course;
  if (course !== spec.course || !Number.isInteger(Number(row.lesson)) || Number(row.lesson) < spec.from || Number(row.lesson) > spec.to || !Number.isInteger(Number(row.page))) {
    fail('review_row_outside_assigned_scope', { report: spec.file, course, lesson: row.lesson, page: row.page });
  }
  return key(course, row.lesson, row.page);
}
function addBaseline(row, report, spec, document, kind) {
  const identity = identityFor(row, report, spec);
  const page = pages.get(identity);
  if (!page) { fail('evidence_page_not_in_manifest', { identity, report: spec.file }); return; }
  if (baselineEvidence.has(identity)) { fail('duplicate_baseline_evidence', { identity, report: spec.file }); return; }
  const actual = checkedHash(page.baselineFile, row.sha256, { identity, report: spec.file });
  const reportedFile = row.file ?? row.png;
  if (reportedFile && checkedHash(reportedFile, row.sha256, { identity, report: spec.file }) !== actual) fail('evidence_file_not_matching_manifest_png', { identity, report: spec.file });
  let priorHash = null;
  if (kind === 'individual_visual_review') {
    selectedCount++;
    if (!/^[a-f0-9]{64}$/i.test(row.sha256 ?? '')) fail('individual_review_missing_sha256', { identity, report: spec.file });
    if (!isPass(row.status)) {
      baselineKnownIssueCount++;
      if (!expectedChanges.has(identity) || !/^needs_(caption_cleanup|label_spacing_repair)$/i.test(String(row.status))) {
        fail('unresolved_or_unexpected_baseline_review_status', { identity, report: spec.file, status: row.status });
      }
    }
    if (row.viewedIndividually === false) fail('individual_review_explicitly_not_viewed', { identity, report: spec.file });
  } else {
    bodyCount++;
    if (!(row.unchangedBodyPixels === true || row.byteIdentical === true || row.equal === true)) fail('unchanged_body_evidence_not_passed', { identity, report: spec.file });
    priorHash = checkedHash(page.priorFile, row.baselineSha256, { identity, report: spec.file });
    if (priorHash !== actual) fail('v24_to_v25_unselected_complete_png_changed', { identity, report: spec.file, priorHash, baselineHash: actual });
    else priorCompletePngEqualCount++;
  }
  baselineEvidence.set(identity, {
    kind, report: document.file, reportSha256: document.sha256, status: row.status ?? (row.unchangedBodyPixels ? 'pass' : null),
    sha256: actual, priorSha256: priorHash,
    originalBodyEvidence: kind === 'prior_visual_review_unchanged_body' ? {
      unchangedBodyPixels: row.unchangedBodyPixels ?? null, byteIdentical: row.byteIdentical ?? null, equal: row.equal ?? null,
      bodyCrop: row.bodyCrop ?? report.unchangedBody?.crop ?? null,
    } : undefined,
  });
}

for (const spec of baselineSpecs) {
  const { value: report, document } = readJson(spec.file, 'baseline_visual_review');
  if (!report) continue;
  const selected = report.selected ?? [];
  const body = report.unchangedBodyEvidence ?? report.unchangedBody?.pages ?? [];
  if (selected.length !== spec.selected || body.length !== spec.body) fail('baseline_report_count_mismatch', { report: spec.file, selected: selected.length, body: body.length, expectedSelected: spec.selected, expectedBody: spec.body });
  for (const row of selected) addBaseline(row, report, spec, document, 'individual_visual_review');
  for (const row of body) addBaseline(row, report, spec, document, 'prior_visual_review_unchanged_body');
}

for (const spec of finalSpecs) {
  const { value: report, document } = readJson(spec.file, 'final_changed_page_visual_review');
  if (!report) continue;
  if (!isPass(report.status)) fail('final_report_not_passed', { report: spec.file, status: report.status });
  const selected = report.selected ?? report.pages ?? [];
  if (selected.length !== spec.selected) fail('final_report_count_mismatch', { report: spec.file, selected: selected.length, expectedSelected: spec.selected });
  for (const row of selected) {
    const identity = identityFor(row, report, spec);
    const page = pages.get(identity);
    if (!page || !expectedChanges.has(identity)) { fail('unexpected_final_recheck_page', { identity, report: spec.file }); continue; }
    if (finalEvidence.has(identity)) fail('duplicate_final_visual_recheck', { identity, report: spec.file });
    if (!isPass(row.status) || row.viewedIndividually === false) fail('final_page_not_visually_passed', { identity, report: spec.file, status: row.status });
    if (!/^[a-f0-9]{64}$/i.test(row.sha256 ?? '')) fail('final_review_missing_sha256', { identity, report: spec.file });
    const actual = checkedHash(page.finalFile, row.sha256, { identity, report: spec.file });
    const reportedFile = row.file ?? row.png;
    if (!reportedFile || checkedHash(reportedFile, row.sha256, { identity, report: spec.file }) !== actual) fail('final_review_file_not_matching_manifest_png', { identity, report: spec.file });
    if (row.baselineSha256 && checkedHash(page.baselineFile, row.baselineSha256, { identity, report: spec.file }) !== baselineEvidence.get(identity)?.sha256) fail('final_review_baseline_mismatch', { identity, report: spec.file });
    finalEvidence.set(identity, { report: document.file, reportSha256: document.sha256, sha256: actual, status: 'pass', originalReviewMethod: row.reviewMethod ?? report.scope ?? null });
  }
}

const coverage = [];
const actualChanges = [];
let inheritedCount = 0;
let finalRecheckedCount = 0;
for (const [identity, page] of pages) {
  const baseline = baselineEvidence.get(identity);
  const finalReview = finalEvidence.get(identity);
  const baselineHash = checkedHash(page.baselineFile, baseline?.sha256, { identity });
  const finalHash = checkedHash(page.finalFile, null, { identity });
  const changed = baselineHash !== finalHash;
  if (!baseline) fail('missing_baseline_visual_evidence', { identity });
  if (changed) actualChanges.push({ course: page.course, lesson: page.lesson, page: page.page, baselineSha256: baselineHash, sha256: finalHash });
  if (changed !== expectedChanges.has(identity)) fail('unexpected_final_png_change_set', { identity, changed, expectedChanged: expectedChanges.has(identity) });
  let method;
  let status = 'pass';
  if (changed) {
    method = 'final_individual_visual_recheck';
    if (!finalReview || finalReview.sha256 !== finalHash) { fail('changed_page_missing_matching_final_visual_review', { identity }); status = 'fail'; }
    else finalRecheckedCount++;
  } else {
    method = baseline?.kind === 'individual_visual_review' ? 'inherited_individual_visual_review_exact_complete_png_sha256' : 'inherited_v24_visual_evidence_via_v25_exact_complete_png_sha256';
    if (!baseline || (baseline.kind === 'individual_visual_review' && !isPass(baseline.status)) || baselineHash !== finalHash) status = 'fail';
    else inheritedCount++;
    if (finalReview) fail('unexpected_recheck_for_unchanged_page', { identity });
  }
  coverage.push({
    course: page.course, lesson: page.lesson, page: page.page, role: page.role, question: page.question, answer: page.answer,
    file: portable(page.finalFile), sha256: finalHash, baselineFile: portable(page.baselineFile), baselineSha256: baselineHash,
    changedFromV25: changed, method, status,
    baselineEvidence: baseline ?? null, finalVisualEvidence: finalReview ?? null,
    priorFile: baseline?.kind === 'prior_visual_review_unchanged_body' ? portable(page.priorFile) : undefined,
  });
}

const statistics = {
  artifacts: manifest?.artifacts.length ?? 0,
  finalPages: pages.size,
  questionPages: coverage.filter(p => p.question).length,
  answerPages: coverage.filter(p => p.answer).length,
  v25IndividuallyViewed: selectedCount,
  v25PreviouslyUnchangedBodyPages: bodyCount,
  v24ToV25UnselectedCompletePngEqual: priorCompletePngEqualCount,
  v25KnownIssuesRequiringFinalRecheck: baselineKnownIssueCount,
  finalChangedPages: actualChanges.length,
  finalIndividuallyRechecked: finalRecheckedCount,
  inheritedCompletePngIdentical: inheritedCount,
  coveredPages: coverage.filter(p => p.status === 'pass').length,
  errorCount: errors.length,
};
const expectedCounts = {
  artifacts: 32, finalPages: 935, questionPages: 199, answerPages: 199,
  v25IndividuallyViewed: 695, v25PreviouslyUnchangedBodyPages: 240, v24ToV25UnselectedCompletePngEqual: 240,
  v25KnownIssuesRequiringFinalRecheck: 33, finalChangedPages: 33,
  finalIndividuallyRechecked: 33, inheritedCompletePngIdentical: 902, coveredPages: 935,
};
for (const [name, expected] of Object.entries(expectedCounts)) if (statistics[name] !== expected) fail('coverage_statistics_mismatch', { name, expected, actual: statistics[name] });
statistics.errorCount = errors.length;
const report = {
  schemaVersion: 1, status: errors.length ? 'fail' : 'success', checkedAt: new Date().toISOString(),
  tool: 'tools/check_physics_title_final_coverage.mjs',
  manifest: manifestDoc, baselineManifest: baselineManifestDoc,
  scope: 'Complete 935-page final visual-evidence coverage; hash-equal pages inherit existing visual evidence, never render-success-only evidence. Every changed PNG requires a matching new individually viewed PASS record.',
  statistics, expectedCounts, evidenceReports: documents.filter(d => d.kind.includes('visual_review')),
  actualChangedPages: actualChanges, errors, pages: coverage,
};
fs.mkdirSync(path.dirname(fullPath(reportPath)), { recursive: true });
fs.writeFileSync(fullPath(reportPath), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ status: report.status, report: portable(reportPath), reportSha256: sha256(reportPath), statistics, errors }, null, 2));
if (errors.length) process.exitCode = 1;

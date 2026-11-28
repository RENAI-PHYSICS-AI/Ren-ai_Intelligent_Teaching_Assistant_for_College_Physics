import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {constants} from 'node:fs';

// Publication never rebuilds a deck. All gates bind to the exact final bytes.
const TARGET = 'D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const INDEX = 'PowerPoint课件索引.md';
const COUNT = 32;
const SLIDES = 935;
const [mode, ...args] = process.argv.slice(2);
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const portable = value => value.replaceAll('\\', '/');
const key = value => `${value.course}:${value.lessonNo}`;
const json = async file => JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/u, ''));
const hash = async file => sha(await fs.readFile(file));
const absolute = value => path.resolve(value);
const samePath = (a, b) => absolute(a).toLowerCase() === absolute(b).toLowerCase();

function inside(root, file) {
  const relative = path.relative(absolute(root), absolute(file));
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative);
}
function scoped(root, relative, label) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative)) throw new Error(`${label}: invalid relative path`);
  const file = path.resolve(root, relative);
  if (!inside(root, file)) throw new Error(`${label}: path escapes root`);
  return file;
}
function targetRoot(value) {
  if (!value || !samePath(value, TARGET)) throw new Error('Target must be the explicitly requested new directory');
  return absolute(value);
}
async function exists(file) {
  try { await fs.lstat(file); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
async function inventory(root) {
  const files = [];
  async function walk(dir) {
    for (const item of await fs.readdir(dir, {withFileTypes: true})) {
      if (item.isDirectory() && item.name === 'node_modules') continue;
      const file = path.join(dir, item.name);
      if (item.isSymbolicLink()) throw new Error(`Symbolic link requires explicit review: ${file}`);
      if (item.isDirectory()) await walk(file);
      else if (item.isFile()) files.push({relative: portable(path.relative(root, file)), sha256: await hash(file)});
      else throw new Error(`Unrecognized target entry: ${file}`);
    }
  }
  await walk(root);
  return files.sort((a, b) => a.relative < b.relative ? -1 : a.relative > b.relative ? 1 : 0);
}
function requireEmptyErrors(value, label) {
  if (!Array.isArray(value?.errors) || value.errors.length) throw new Error(`${label}: missing or nonempty errors`);
}
function mapUnique(values, label) {
  if (!Array.isArray(values)) throw new Error(`${label}: missing array`);
  const found = new Map();
  for (const value of values) {
    const id = key(value);
    if (found.has(id)) throw new Error(`${label}: duplicate lesson ${id}`);
    found.set(id, value);
  }
  return found;
}
function requireValidator(value, label) {
  if (value?.exitCode !== 0 || value.finding_count !== 0 || !Array.isArray(value.findings) || value.findings.length)
    throw new Error(`${label}: finalizer validator did not pass`);
}
async function validateReceipt(file, expectedHash) {
  const receipt = await json(file);
  if (receipt.schemaVersion !== 'presentation-finalization.v1' || receipt.finalSha256 !== expectedHash)
    throw new Error(`Finalizer receipt is stale: ${file}`);
  requireValidator(receipt.packageIntegrity, 'packageIntegrity');
  requireValidator(receipt.presentationLayout, 'presentationLayout');
  if (receipt.firstPartyImport?.performed !== true || receipt.firstPartyImport.passed !== true
      || receipt.firstPartyImport.sha256 !== expectedHash) throw new Error('First-party import was not validated');
  if (receipt.fontSelection?.performed !== true || receipt.fontSelection.passed !== true)
    throw new Error('Declared typography was not validated');
  if (receipt.nativeTableArithmetic?.passed !== true || receipt.nativeChartTitles?.passed !== true
      || receipt.nativeChartValidation?.passed !== true) throw new Error('Native evidence validation did not pass');
}

async function validateFallbackReport(file, artifact) {
  const report = await json(file);
  const expected = artifact.figureObjects + artifact.equationObjects;
  if (!Number.isInteger(artifact.figureObjects) || artifact.figureObjects < 0
      || !Number.isInteger(artifact.equationObjects) || artifact.equationObjects < 0)
    throw new Error(`SVG content object counts missing: ${key(artifact)}`);
  if (report.outputSha256 !== artifact.pptxSha256 || report.allPngVerified !== true
      || report.nonFallbackPartsByteIdentical !== true || report.sourceUnchanged !== true
      || report.fallbackCount !== expected || !Array.isArray(report.pngChecks)
      || report.pngChecks.length !== expected)
    throw new Error(`Stale or incomplete real PNG fallback evidence: ${key(artifact)}`);
  const parts = new Set();
  for (const image of report.pngChecks) {
    if (!Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width <= 1 || image.height <= 1
        || typeof image.pngPart !== 'string' || !image.pngPart.endsWith('.png') || parts.has(image.pngPart)
        || !/^[a-f0-9]{64}$/u.test(image.sha256))
      throw new Error(`Invalid PNG fallback dimensions or identity: ${key(artifact)}`);
    parts.add(image.pngPart);
  }
}

async function validate(stageRoot, target, baselineFile, qaRoot, reviewDir, notesAuditFile, contentAuditFile) {
  const baseline = await json(baselineFile);
  if (baseline.schemaVersion !== 'physics-pptx-target-baseline.v1' || !samePath(target, baseline.targetRoot))
    throw new Error('Baseline target changed or unsupported baseline');
  const before = await inventory(target);
  if (JSON.stringify(before) !== JSON.stringify(baseline.files)) throw new Error('Existing target files changed while authoring');
  const sourceManifest = await json(path.join(target, 'manifest.json'));
  const sources = mapUnique(sourceManifest.artifacts, 'source manifest');
  const manifestPath = path.join(stageRoot, 'pptx_manifest.json');
  const manifest = await json(manifestPath);
  const artifacts = mapUnique(manifest.artifacts, 'PPTX manifest');
  if (artifacts.size !== COUNT || sources.size !== COUNT
      || manifest.artifacts.reduce((sum, a) => sum + a.slideCount, 0) !== SLIDES)
    throw new Error('Stage manifest must cover exactly 32 lessons / 935 slides');
  for (const course of ['大学物理1', '大学物理2'])
    for (let lessonNo = 1; lessonNo <= 16; lessonNo++)
      if (!artifacts.has(`${course}:${lessonNo}`)) throw new Error(`Missing ${course}:${lessonNo}`);

  const notes = await json(notesAuditFile ?? path.join(stageRoot, 'notes_audit.json'));
  requireEmptyErrors(notes, 'notes audit');
  const notesMap = mapUnique(notes.artifacts, 'notes audit');
  if (notes.expectedLessons !== COUNT || notes.expectedPages !== SLIDES || notes.checkedPages !== SLIDES || notesMap.size !== COUNT)
    throw new Error('Notes audit must cover exactly 32 lessons / 935 slides / 935 notes');
  const content = await json(contentAuditFile ?? path.join(stageRoot, 'content_audit.json'));
  requireEmptyErrors(content, 'native content audit');
  const contentMap = mapUnique(content.artifacts, 'native content audit');
  if (content.totalLessons !== COUNT || content.totalSlides !== SLIDES || content.totalNotes !== SLIDES || contentMap.size !== COUNT)
    throw new Error('Native content audit must cover exactly 32 lessons / 935 slides / 935 notes');
  const audit = await json(path.join(qaRoot, 'render_audit.json'));
  requireEmptyErrors(audit, 'render audit');
  const renderMap = mapUnique(audit.artifacts, 'render audit');
  if (renderMap.size !== COUNT) throw new Error('Render audit missing lessons');
  const reviews = [];
  for (const name of await fs.readdir(reviewDir))
    if (/^visual_.*\.json$/u.test(name)) reviews.push(await json(path.join(reviewDir, name)));
  const reviewed = new Map();
  for (const review of reviews) {
    requireEmptyErrors(review, 'visual review');
    if (review.confirmation !== 'all-slides-opened-and-reviewed') throw new Error('Unconfirmed visual review');
    for (const lesson of review.coverage ?? []) {
      if (reviewed.has(key(lesson))) throw new Error(`Duplicate visual coverage: ${key(lesson)}`);
      reviewed.set(key(lesson), lesson);
    }
  }
  if (reviewed.size !== COUNT) throw new Error('Manual visual QA must cover every lesson');

  const outputs = [];
  for (const artifact of manifest.artifacts) {
    const id = key(artifact), source = sources.get(id);
    if (!source || artifact.slideCount !== source.slideCount || artifact.directory !== source.directory
        || portable(artifact.pptx) !== `${source.directory}/lesson.pptx`) throw new Error(`Source mapping changed: ${id}`);
    const pptx = scoped(stageRoot, artifact.pptx, `${id} PPTX`);
    if (!/^[a-f0-9]{64}$/u.test(artifact.pptxSha256) || await hash(pptx) !== artifact.pptxSha256)
      throw new Error(`PPTX staging bytes changed: ${id}`);
    const validationReport = path.isAbsolute(artifact.validationReport)
      ? artifact.validationReport : scoped(stageRoot, artifact.validationReport, `${id} validation report`);
    await validateReceipt(validationReport, artifact.pptxSha256);
    if (typeof artifact.fallbackReport !== 'string' || !artifact.fallbackReport)
      throw new Error(`Real PNG fallback report missing: ${id}`);
    const fallbackReport = path.isAbsolute(artifact.fallbackReport)
      ? artifact.fallbackReport : scoped(stageRoot, artifact.fallbackReport, `${id} fallback report`);
    await validateFallbackReport(fallbackReport, artifact);
    const note = notesMap.get(id), nativeContent = contentMap.get(id), render = renderMap.get(id), visual = reviewed.get(id);
    if (!note || note.pptxSha256 !== artifact.pptxSha256 || note.expectedPages !== artifact.slideCount
        || note.checkedPages !== artifact.slideCount || !Array.isArray(note.pages) || note.pages.length !== artifact.slideCount)
      throw new Error(`Stale or incomplete notes audit: ${id}`);
    requireEmptyErrors(note, `notes audit ${id}`);
    for (const [label, record] of [['native content audit', nativeContent], ['render audit', render], ['visual review', visual]]) {
      if (!record || record.pptxSha256 !== artifact.pptxSha256 || record.slideCount !== artifact.slideCount)
        throw new Error(`Stale or incomplete ${label}: ${id}`);
      requireEmptyErrors(record, `${label} ${id}`);
    }
    if (nativeContent.notesCount !== artifact.slideCount || !Array.isArray(nativeContent.pageChecks)
        || nativeContent.pageChecks.length !== artifact.slideCount) throw new Error(`Native content page coverage missing: ${id}`);
    if (!Array.isArray(render.pngs) || !Array.isArray(visual.pngs)
        || render.pngs.length !== artifact.slideCount || visual.pngs.length !== artifact.slideCount)
      throw new Error(`Visual page coverage missing: ${id}`);
    for (let index = 0; index < artifact.slideCount; index++) {
      const page = index + 1, generated = render.pngs[index], checked = visual.pngs[index];
      if (note.pages[index].page !== page || !/^[a-f0-9]{64}$/u.test(note.pages[index].notesSha256)
          || nativeContent.pageChecks[index].page !== page || nativeContent.pageChecks[index].notesMatch !== true
          || generated.page !== page || checked.page !== page
          || generated.sha256 !== checked.sha256 || await hash(generated.path) !== generated.sha256)
        throw new Error(`Stale page-level evidence: ${id}:${page}`);
    }
    outputs.push({relative: portable(artifact.pptx), sha256: artifact.pptxSha256});
  }
  if (manifest.index?.file !== INDEX || !/^[a-f0-9]{64}$/u.test(manifest.index.sha256)) throw new Error('Index missing from manifest');
  const indexPath = scoped(stageRoot, INDEX, 'Index');
  if (await hash(indexPath) !== manifest.index.sha256) throw new Error('Index staging bytes changed');
  const indexText = await fs.readFile(indexPath, 'utf8');
  for (const output of outputs)
    if (!indexText.includes(output.relative)) throw new Error(`Index lacks ${output.relative}`);
  outputs.push({relative: INDEX, sha256: manifest.index.sha256});
  if (outputs.length !== 33 || new Set(outputs.map(o => o.relative.toLowerCase())).size !== 33)
    throw new Error('Exactly 33 distinct additions are required');
  for (const output of outputs)
    if (await exists(scoped(target, output.relative, 'Destination'))) throw new Error(`Output conflict: ${output.relative}`);
  return {baseline, outputs, manifestSha256: await hash(manifestPath), originalFileCount: before.length};
}

if (mode === 'snapshot') {
  const [targetArg, baselineArg] = args;
  const target = targetRoot(targetArg);
  if (!baselineArg) throw new Error('snapshot TARGET BASELINE');
  const baselineFile = absolute(baselineArg);
  if (inside(target, baselineFile) || samePath(target, baselineFile)) throw new Error('Baseline must stay outside target');
  if (await exists(baselineFile)) throw new Error('Existing baseline will not be overwritten');
  const files = await inventory(target);
  if (files.some(f => /(?:^|\/)lesson\.pptx$/iu.test(f.relative) || f.relative.toLowerCase() === INDEX.toLowerCase()))
    throw new Error('Existing PowerPoint publication requires conflict review');
  await fs.mkdir(path.dirname(baselineFile), {recursive: true});
  await fs.writeFile(baselineFile, JSON.stringify({schemaVersion: 'physics-pptx-target-baseline.v1',
    targetRoot: target, createdAt: new Date().toISOString(), excludedDirectories: ['node_modules'], files}, null, 2) + '\n', {flag: 'wx'});
  console.log(JSON.stringify({baselineFile, baselineFiles: files.length, targetRoot: target}));
} else if (mode === 'check' || mode === 'publish') {
  const [stageArg, targetArg, baselineArg, qaArg, reviewsArg, notesArg, contentArg] = args;
  if (![stageArg, targetArg, baselineArg, qaArg, reviewsArg].every(Boolean))
    throw new Error('check|publish STAGE TARGET BASELINE QA REVIEWS [NOTES_AUDIT] [CONTENT_AUDIT]');
  const stage = absolute(stageArg), target = targetRoot(targetArg), baselineFile = absolute(baselineArg);
  if (samePath(stage, target) || inside(target, stage)) throw new Error('Stage must be separate from target');
  const verified = await validate(stage, target, baselineFile, absolute(qaArg), absolute(reviewsArg),
    notesArg && absolute(notesArg), contentArg && absolute(contentArg));
  if (mode === 'check') {
    console.log(JSON.stringify({status: 'ready', additions: 33, slides: SLIDES, originalsUnchanged: verified.originalFileCount}));
  } else {
    // COPYFILE_EXCL also closes the race after the prior conflict check. A partial
    // failed publication is preserved for inspection, never deleted or retried over.
    const copied = [];
    try {
      for (const output of verified.outputs) {
        const source = scoped(stage, output.relative, 'Stage output');
        if (await hash(source) !== output.sha256) throw new Error(`Stage changed during publication: ${output.relative}`);
        const destination = scoped(target, output.relative, 'Destination');
        await fs.copyFile(source, destination, constants.COPYFILE_EXCL);
        copied.push(output.relative);
        if (await hash(destination) !== output.sha256) throw new Error(`Published hash mismatch: ${output.relative}`);
      }
      const after = await inventory(target);
      if (after.length !== verified.baseline.files.length + 33) throw new Error('Unexpected post-publication file count');
      for (const original of verified.baseline.files)
        if (await hash(scoped(target, original.relative, 'Original')) !== original.sha256) throw new Error(`Original changed: ${original.relative}`);
      const receipt = {schemaVersion: 'physics-pptx-publication.v1', targetRoot: target, publishedAt: new Date().toISOString(),
        manifestSha256: verified.manifestSha256, addedFiles: 33, pptxCount: COUNT, slideCount: SLIDES,
        unchangedOriginalFiles: verified.originalFileCount, outputs: verified.outputs, errors: []};
      const receiptFile = path.join(absolute(reviewsArg), 'pptx_publish_receipt.json');
      await fs.writeFile(receiptFile, JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx'});
      console.log(JSON.stringify({status: 'published', addedFiles: 33, pptxCount: COUNT, slideCount: SLIDES,
        originalsUnchanged: verified.originalFileCount, receiptFile}));
    } catch (error) {
      error.message += `; ${copied.length} new files copied before failure. They were retained: ${copied.join(', ')}`;
      throw error;
    }
  }
} else throw new Error('Use snapshot TARGET BASELINE, or check|publish STAGE TARGET BASELINE QA REVIEWS [NOTES_AUDIT] [CONTENT_AUDIT]');

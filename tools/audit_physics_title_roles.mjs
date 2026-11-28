import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Independent read-only comparison of the v24 evidence and final presentation.
// Only the requested audit report is written. No sources, assets, MD or PDFs edit.
const execFileAsync = promisify(execFile);
const argv = process.argv.slice(2);
const argument = key => {
  const index = argv.indexOf(key);
  if (index < 0 || !argv[index + 1]) throw new Error(`Missing ${key}`);
  return path.resolve(argv[index + 1]);
};
const baseline = argument('--baseline');
const root = argument('--root');
const python = argument('--python');
const output = argument('--output');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const load = async filename => JSON.parse((await fs.readFile(filename, 'utf8')).replace(/^\uFEFF/u, ''));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const decode = value => value.replaceAll('&lt;', '<').replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');
const pagesFrom = markdown => [...markdown.matchAll(/<!-- slide: (\d+); type: (\w+) -->([\s\S]*?)(?=<!-- slide: \d+; type:|$)/gu)]
  .map(match => ({ page: Number(match[1]), type: match[2], body: match[3],
    title: match[3].match(/^#{1,2} (.+)$/mu)?.[1] ?? '',
    roleLabel: match[3].match(/<!-- page-role: (.*?) -->/u)?.[1] ?? '' }));
const HEADER = /<text\b(?=[^>]*\bx="72")(?=[^>]*\by="87")(?=[^>]*\bfont-weight="700")[^>]*>[\s\S]*?<\/text>\s*/gu;
const RULE = /<line\b(?=[^>]*\bx1="72")(?=[^>]*\by1="126")(?=[^>]*\bx2="1528")(?=[^>]*\by2="126")[^>]*\/?>\s*/gu;
const titleFromSvg = svg => svg.match(/<svg\b[^>]*>\s*<title>([\s\S]*?)<\/title>/u)?.[1] ?? '';
const expectedSvg = (svg, encodedOuterTitle) => {
  const headers = [...svg.matchAll(HEADER)], rules = [...svg.matchAll(RULE)];
  if (headers.length !== 1 || rules.length !== 1) throw new Error('Baseline common heading structure changed.');
  const text = headers[0][0].replace(/<[^>]+>/gu, '').trim();
  const exactDuplicate = text === encodedOuterTitle;
  return { text, exactDuplicate,
    svg: exactDuplicate ? svg.replace(HEADER, '').replace(RULE, '') : svg };
};
const expectedCaption = (caption, pageTitle) => {
  const title = decode(pageTitle);
  for (const separator of ['：', ':']) {
    const prefix = title + separator;
    if (caption.startsWith(prefix)) return caption.slice(prefix.length).trimStart();
  }
  return caption.replace(/^.*?[：:]\s*/u, '');
};
const GRATING_COORDINATE_REPLACEMENTS = [
  ['<text x="526.75" y="965"', '<text x="426.75" y="965"'],
  ['<tspan x="526.75" dy="0">蓝：</tspan>', '<tspan x="426.75" dy="0">蓝：</tspan>'],
  ['<svg x="619.91" y="937.3009895"', '<svg x="519.91" y="937.3009895"'],
  ['<text x="956.75" y="965"', '<text x="1036.75" y="965"'],
  ['<tspan x="956.75" dy="0">红：</tspan>', '<tspan x="1036.75" dy="0">红：</tspan>'],
  ['<svg x="1049.91" y="937.3009895"', '<svg x="1129.91" y="937.3009895"'],
];
const expectedLabelShift = (svg, course, lesson, baseSlide, filename) => {
  if (course !== '大学物理2' || lesson !== 10 || baseSlide !== 5 || filename !== 'slide-05.svg') {
    return { svg, applied: false, changes: [] };
  }
  for (const [before, after] of GRATING_COORDINATE_REPLACEMENTS) {
    if (svg.split(before).length !== 2) throw new Error('Grating baseline coordinate must occur exactly once.');
    svg = svg.replace(before, after);
  }
  return { svg, applied: true, changes: GRATING_COORDINATE_REPLACEMENTS.map(([before, after]) => ({ before, after })) };
};
const evidenceBody = body => body.replace(/<!-- page-role: .*? -->\s*/gu, '')
  .replace(/^!\[[^\n]*\]\([^\n]*\)\s*\n\s*\*[^\n]*\*\s*/gmu, '').trim();
const roleLabel = role => role.hasAnswer ? '题目与参考答案'
  : role.questionOnly || role.questionScene ? '题目' : '';
const withoutLabel = role => Object.fromEntries(Object.entries(role).filter(([name]) => name !== 'label'));
const errors = [];
const check = (condition, message) => { if (!condition) errors.push(message); };
const build = await load(path.join(root, 'build-report.json'));
if (build.status !== 'success') throw new Error('Final build-report is not success; incomplete build is not audited.');
const oldManifestBytes = await fs.readFile(path.join(baseline, 'manifest.json'));
const newManifestBytes = await fs.readFile(path.join(root, 'manifest.json'));
const oldManifest = JSON.parse(oldManifestBytes.toString('utf8'));
const newManifest = JSON.parse(newManifestBytes.toString('utf8'));
const oldArtifacts = new Map(oldManifest.artifacts.map(item => [`${item.course}|${item.lessonNo}`, item]));
const assets = [], pageEvidence = [], similarTitles = [];
let removedActive = 0, preservedActive = 0, changedCaptions = 0, countPages = 0;

for (const artifact of newManifest.artifacts) {
  const key = `${artifact.course}|${artifact.lessonNo}`;
  const old = oldArtifacts.get(key);
  check(!!old, `${key}: baseline lesson missing`);
  if (!old) continue;
  for (const field of ['title', 'week', 'chapter', 'teachingHours', 'durationMinutes', 'slideCount',
    'questionOnlyPages', 'questionScenePages', 'answerOnlyPages', 'homework', 'slideTimings']) {
    check(same(artifact[field], old[field]), `${key}: ${field} changed`);
  }
  check(artifact.teachingHours === 2 && artifact.durationMinutes === 90
    && artifact.slideTimings.reduce((sum, item) => sum + item.minutes, 0) === 90,
  `${key}: teaching duration incorrect`);
  check(same(artifact.pageRoles.map(withoutLabel), old.pageRoles.map(withoutLabel)), `${key}: page roles changed beyond label`);
  const oldMd = await fs.readFile(path.join(baseline, old.markdown));
  const newMd = await fs.readFile(path.join(root, artifact.markdown));
  check(digest(newMd) === artifact.sha256.markdown, `${key}: current Markdown SHA256 differs`);
  const oldPages = pagesFrom(oldMd.toString('utf8')), newPages = pagesFrom(newMd.toString('utf8'));
  const oldPageMap = new Map(oldPages.map(page => [page.page, page]));
  const baseTitles = new Map();
  for (const role of old.pageRoles) baseTitles.set(role.sourceSlide, oldPageMap.get(role.page)?.title);
  check(oldPages.length === newPages.length && newPages.length === artifact.slideCount, `${key}: MD page count differs`);
  for (const page of newPages) {
    countPages += 1;
    const oldPage = oldPageMap.get(page.page);
    const role = artifact.pageRoles.find(item => item.page === page.page);
    const expectedRole = roleLabel(role);
    const unchanged = oldPage && page.title === oldPage.title && page.type === oldPage.type
      && evidenceBody(page.body) === evidenceBody(oldPage.body);
    check(unchanged, `${key}/${page.page}: teaching evidence changed`);
    check(page.roleLabel === expectedRole && role.label === expectedRole, `${key}/${page.page}: role label differs`);
    check(!/[（(]\s*解答\s*[）)]/u.test(page.title), `${key}/${page.page}: title gained answer suffix`);
    pageEvidence.push({ course: artifact.course, lesson: artifact.lessonNo, page: page.page,
      sourceSlide: role.sourceSlide, label: expectedRole, teachingTextUnchanged: !!unchanged });
  }
  const oldVisualMap = new Map(old.visuals.map(item => [item.slide, item]));
  const activeFiles = new Map(artifact.visuals.map(item => [path.basename(item.file), item]));
  const oldAssetsDir = path.join(baseline, old.directory, 'assets');
  const newAssetsDir = path.join(root, artifact.directory, 'assets');
  const oldFiles = (await fs.readdir(oldAssetsDir)).filter(name => name.endsWith('.svg')).sort();
  const newFiles = (await fs.readdir(newAssetsDir)).filter(name => name.endsWith('.svg')).sort();
  check(same(oldFiles, newFiles), `${key}: SVG inventory changed`);
  for (const filename of oldFiles) {
    const base = Number(filename.match(/^slide-(\d+)/u)?.[1]);
    const oldBytes = await fs.readFile(path.join(oldAssetsDir, filename));
    const newBytes = await fs.readFile(path.join(newAssetsDir, filename));
    const source = oldBytes.toString('utf8'), derived = newBytes.toString('utf8');
    const expected = expectedSvg(source, baseTitles.get(base));
    const shift = expectedLabelShift(expected.svg, artifact.course, artifact.lessonNo, base, filename);
    const exact = shift.svg === derived;
    check(exact, `${key}/${filename}: SVG changed beyond exact duplicate heading/rule and the single permitted six-coordinate grating label repair`);
    check(titleFromSvg(source) === titleFromSvg(derived), `${key}/${filename}: accessible SVG title changed`);
    const active = activeFiles.get(filename);
    if (active) {
      const prior = oldVisualMap.get(active.slide);
      check(prior?.file.endsWith(filename), `${key}/${filename}: visual page mapping changed`);
      check(active.sourceSha256 === digest(oldBytes), `${key}/${filename}: source SHA256 differs`);
      check(active.sha256 === digest(newBytes), `${key}/${filename}: derived SHA256 differs`);
      check(active.removedDuplicateHeading === expected.exactDuplicate,
        `${key}/${filename}: removedDuplicateHeading flag differs`);
      const pageTitle = oldPageMap.get(active.slide)?.title;
      check(active.caption === expectedCaption(prior.caption, pageTitle), `${key}/${filename}: caption body changed`);
      if (artifact.course === '大学物理2' && [18, 23].includes(active.slide)) {
        check(active.caption === '图示装置与已知条件。', `${key}/${filename}: incomplete problem-title prefix removal`);
      }
      for (const field of ['alt', 'credit', 'sourcePdf', 'sourcePage', 'cropHint', 'width', 'height', 'layout']) {
        check(same(active[field], prior[field]), `${key}/${filename}: ${field} changed`);
      }
      changedCaptions += Number(active.caption !== prior.caption);
      if (expected.exactDuplicate) removedActive += 1;
      else preservedActive += 1;
    }
    const outer = decode(baseTitles.get(base));
    const header = decode(expected.text);
    if (!expected.exactDuplicate && (header.includes(outer) || outer.includes(header))) {
      similarTitles.push({ course: artifact.course, lesson: artifact.lessonNo, file: filename,
        outerTitle: outer, figureTitle: header, retained: true });
    }
    assets.push({ course: artifact.course, lesson: artifact.lessonNo, file: filename,
      baseSlide: base, active: !!active, removedDuplicateHeading: expected.exactDuplicate,
      permittedLabelShift: shift.applied, coordinateChanges: shift.changes,
      exactPermittedByteDifference: exact, sourceSha256: digest(oldBytes), derivedSha256: digest(newBytes) });
  }
}

const pdfCode = `import json,sys,unicodedata\nfrom pathlib import Path\nfrom pypdf import PdfReader\nr=Path(sys.argv[1]);m=json.loads((r/'manifest.json').read_text(encoding='utf-8-sig'));errors=[];pages=0;answers=0;questions=0\nfor a in m['artifacts']:\n p=PdfReader(r/a['pdf']);roles={x['page']:x for x in a['pageRoles']}\n if len(p.pages)!=a['slideCount']:errors.append(str((a['course'],a['lessonNo'],'page count')))\n for i,page in enumerate(p.pages,1):\n  pages+=1;t=unicodedata.normalize('NFKC',page.extract_text() or '');role=roles[i];label=role.get('label','')\n  if role['hasAnswer']:\n   answers+=1\n   if '参考答案' not in t:errors.append(str((a['course'],a['lessonNo'],i,'missing answer marker')))\n  elif role['questionScene']:\n   questions+=1\n   if '参考答案' in t:errors.append(str((a['course'],a['lessonNo'],i,'question has answer marker')))\n  if label and label not in ''.join(t.split()):errors.append(str((a['course'],a['lessonNo'],i,'missing role label')))\nprint(json.dumps({'pages':pages,'answerPages':answers,'questionPages':questions,'errors':errors},ensure_ascii=False))\n`;
const pythonResult = await execFileAsync(python, ['-c', pdfCode, root], { maxBuffer: 16 * 1024 * 1024 });
const pdfAudit = JSON.parse(pythonResult.stdout.trim());
errors.push(...pdfAudit.errors);
check(assets.length === 471, `Expected 471 SVGs, found ${assets.length}`);
check(countPages === 935 && pdfAudit.pages === 935, 'Expected 935 MD/PDF pages');
check(pdfAudit.answerPages === 199 && pdfAudit.questionPages === 199, 'Expected 199 question and answer roles');
check(removedActive === 175 && preservedActive === 264, 'Unexpected embedded heading removal/retention counts');
check(changedCaptions === 174, `Expected 174 caption prefix changes, found ${changedCaptions}`);
check(assets.filter(item => item.permittedLabelShift).length === 1, 'Expected exactly one six-coordinate label spacing repair.');
const report = {
  status: errors.length ? 'failed' : 'success', checkedAt: new Date().toISOString(), root, baseline,
  baselineManifestSha256: digest(oldManifestBytes), finalManifestSha256: digest(newManifestBytes),
  lessons: newManifest.artifacts.length, pages: countPages, assetCount: assets.length,
  removedHeadingsAllAssets: assets.filter(item => item.removedDuplicateHeading).length,
  retainedIndependentHeadingsAllAssets: assets.filter(item => !item.removedDuplicateHeading).length,
  embeddedRemovedHeadings: removedActive, embeddedIndependentHeadingsRetained: preservedActive,
  permittedLabelRepairAssets: assets.filter(item => item.permittedLabelShift).length,
  permittedLabelRepairCoordinates: GRATING_COORDINATE_REPLACEMENTS.length,
  captionPrefixesRemoved: changedCaptions, pdfAudit, errors, similarTitles, assets, pageEvidence,
  invariant: 'Each SVG equals baseline bytes minus only the one precisely matching common header and rule (with adjacent whitespace), except C2 L10 slide-05.svg which additionally has exactly six permitted horizontal label-coordinate changes (blue minus100px, red plus80px). All scientific label text, glyph paths, ray paths and accessible root titles remain byte-identical. MD evidence except explicit role comment and figcaption prefix remains unchanged.',
};
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: report.status, lessons: report.lessons, pages: countPages,
  assets: assets.length, removedHeadings: report.removedHeadingsAllAssets, embeddedRemovedHeadings: removedActive,
  independentHeadingsRetained: preservedActive, captionPrefixesRemoved: changedCaptions, pdfAudit, errors }, null, 2));
if (errors.length) process.exitCode = 1;

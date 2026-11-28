import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Read-only supplement to the structure and PNG comparison audits. Only this
// audit's JSON report is written; course sources, decks and SVGs are never edited.
const argv = process.argv.slice(2);
const value = name => {
  const index = argv.indexOf(name);
  if (index < 0 || !argv[index + 1]) throw new Error(`Missing ${name}`);
  return path.resolve(argv[index + 1]);
};
const root = value('--root');
const baseline = value('--baseline');
const output = value('--output');
const sourcePaths = [value('--source1'), value('--source2')];
const questionManifestPath = value('--question-manifest');
const semanticPath = value('--semantic-audit');
const expectedManifestSha = '7c747d1fc2d355988296f6005e454ae3717f6bd5f7e830080726a293b2b4bd66';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = async filename => JSON.parse((await fs.readFile(filename, 'utf8')).replace(/^\uFEFF/u, ''));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const markdownText = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replace(/\bN_A(?=k\b)/gu, 'N<sub>A</sub>')
  .replace(/([A-Za-z\u0370-\u03ff][\u0300-\u036f]*)([⁰¹²³⁴⁵⁶⁷⁸⁹]*)_(?:\{([A-Za-z0-9+−\-,\u0370-\u03ff\u2113]+)\}|([A-Za-z0-9\u0370-\u03ff\u2113]+))/gu,
    (_match, base, power, braced, simple) => `${base}<sub>${braced ?? simple}</sub>${power}`)
  .replace(/\^(?:\{([^{}\n]+)\}|([A-Za-z0-9\u0370-\u03ff]+))/gu,
    (_match, braced, simple) => `<sup>${braced ?? simple}</sup>`)
  .replace(/\r?\n+/gu, '  \n');
const decode = value => value.replace(/<[^>]+>/gu, '')
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
  .replaceAll('&apos;', "'").replaceAll('&amp;', '&');
const compact = value => decode(value).normalize('NFKC').replace(/\s+/gu, '');
const pagesFrom = markdown => [...markdown.matchAll(/<!-- slide: (\d+); type: (\w+) -->([\s\S]*?)(?=<!-- slide: \d+; type:|$)/gu)]
  .map(match => ({ page: Number(match[1]), type: match[2], body: match[3],
    title: match[3].match(/^#{1,2} (.+)$/mu)?.[1] ?? '',
    speaker: match[3].match(/<!-- speaker: ([\s\S]*?) -->/u)?.[1] ?? '' }));
const bulletsFrom = body => [...body.matchAll(/^- (.+)$/gmu)].map(match => match[1]);
const answerFrom = body => {
  const tail = body.split('### 参考答案')[1];
  if (!tail) return null;
  const match = tail.match(/^\s*((?:>[^\n]*(?:\n|$))+)/u);
  return match ? match[1].trimEnd().split('\n').map(line => line.replace(/^> ?/u, '')).join('\n') : null;
};
const formulasFrom = body => [...body.matchAll(/\$\$\s*\n([\s\S]*?)\n\$\$/gu)].map(match => match[1]);
const suggestedMinutes = slide => Number(slide.speaker.match(/建议用时\s*(\d+)\s*分钟/u)?.[1]);
const numericUnits = value => [...decode(value).normalize('NFKC').matchAll(
  /(?<![\d.])[+−-]?\d+(?:\.\d+)?\s*(?:μC|nF|rad\/s|kg·m2|kg|m\/s2|m\/s|N·m|N·s|eV|Pa|Hz|cm|mm|m|s|N|J|K|V|A|T|W|C|F|H|%|°C)(?![A-Za-z0-9])/gu,
)].map(match => compact(match[0]));

const errors = [];
const numericCandidates = [];
const check = (condition, message) => { if (!condition) errors.push(message); };
const build = await readJson(path.join(root, 'build-report.json'));
if (build.status !== 'success') throw new Error('Final build-report is not success; audit not executed against an incomplete build.');
const manifestBytes = await fs.readFile(path.join(root, 'manifest.json'));
const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/u, ''));
const old = await readJson(path.join(baseline, 'manifest.json'));
const sources = await Promise.all(sourcePaths.map(readJson));
const courses = new Map(sources.map(course => [course.course, course]));
const oldArtifacts = new Map(old.artifacts.map(item => [`${item.course}|${item.lessonNo}`, item]));
const questionBytes = await fs.readFile(questionManifestPath);
const questionManifestSha = digest(questionBytes);
check(questionManifestSha === expectedManifestSha, 'Frozen question-scene manifest SHA256 differs from manually reviewed version.');
const questionManifest = JSON.parse(questionBytes.toString('utf8').replace(/^\uFEFF/u, ''));
const questionAssets = new Map(questionManifest.items.map(item => [`${item.course}|${item.lessonNo}|${item.slide}`, item]));
const semantics = await readJson(semanticPath);
const semanticMap = new Map(semantics.items.map(item => [`${item.course}|${item.lessonNo}|${item.baseSlide}`, item]));
const workspace = path.resolve(path.dirname(questionManifestPath), '../..');
const evidence = [];
const diagrams = [];
let pages = 0, answerPages = 0, questionPages = 0, insertedQuestionPages = 0;

for (const artifact of manifest.artifacts) {
  const key = `${artifact.course}|${artifact.lessonNo}`;
  const lesson = courses.get(artifact.course)?.lessons.find(item => item.no === artifact.lessonNo);
  const previous = oldArtifacts.get(key);
  check(!!lesson && !!previous, `${key}: source/baseline missing`);
  if (!lesson || !previous) continue;
  const markdownBytes = await fs.readFile(path.join(root, artifact.markdown));
  check(digest(markdownBytes) === artifact.sha256.markdown, `${key}: markdown SHA256 differs`);
  const deckPages = pagesFrom(markdownBytes.toString('utf8'));
  const roleMap = new Map(artifact.pageRoles.map(role => [role.page, role]));
  const visualMap = new Map(artifact.visuals.map(visual => [visual.slide, visual]));
  check(deckPages.length === artifact.slideCount, `${key}: parsed page count differs`);
  check(artifact.teachingHours === previous.teachingHours && artifact.teachingHours === 2,
    `${key}: teaching hours changed`);
  check(artifact.durationMinutes === previous.durationMinutes && artifact.durationMinutes === 90,
    `${key}: duration changed`);
  check(same(artifact.homework, lesson.homework) && same(artifact.homework, previous.homework),
    `${key}: textbook homework metadata changed`);
  const minuteTotals = new Map();
  for (const timing of artifact.slideTimings) {
    const base = roleMap.get(timing.slide)?.sourceSlide;
    minuteTotals.set(base, (minuteTotals.get(base) ?? 0) + timing.minutes);
  }
  for (const [index, slide] of lesson.slides.entries()) {
    check(minuteTotals.get(index + 1) === suggestedMinutes(slide), `${key}/${index + 1}: source timing changed`);
  }
  for (const page of deckPages) {
    pages += 1;
    const role = roleMap.get(page.page);
    if (!role) { errors.push(`${key}/${page.page}: missing role`); continue; }
    const source = lesson.slides[role.sourceSlide - 1];
    const label = `${key}/${page.page}`;
    check(page.title === markdownText(source.title), `${label}: title differs from current source`);
    check(!/[（(]\s*解答\s*[）)]/u.test(page.title), `${label}: unwanted answer-title suffix`);
    if (role.questionScene) {
      questionPages += 1;
      insertedQuestionPages += Number(role.questionOnly);
      check(!role.hasAnswer && answerFrom(page.body) === null, `${label}: question contains reference answer`);
      check(formulasFrom(page.body).length === 0, `${label}: question contains a display equation`);
      check(!/### (?:参考答案|解题过程)/u.test(page.body), `${label}: question contains answer/process heading`);
      check(same(bulletsFrom(page.body), source.bullets.map(markdownText)), `${label}: question text differs from source`);
      const minutes = artifact.slideTimings.find(item => item.slide === page.page)?.minutes;
      const expectedSpeaker = role.questionOnly
        ? `建议用时${minutes}分钟；先独立判断，再与同伴说明判断依据。`
        : `建议用时${minutes}分钟；阅读题干与图示条件，独立建模；此页不展示解题结论。`;
      check(page.speaker === expectedSpeaker, `${label}: question speaker notes differ from non-answer template`);
      const visual = visualMap.get(page.page);
      if (visual) {
        const assetKey = `${key}|${role.sourceSlide}`;
        const asset = questionAssets.get(assetKey);
        const semantic = semanticMap.get(assetKey);
        check(!!asset && !!semantic, `${label}: question asset audit mapping missing`);
        if (asset && semantic) {
          const originalBytes = await fs.readFile(path.join(workspace, asset.assetFile));
          const finalBytes = await fs.readFile(path.join(root, visual.file));
          check(digest(originalBytes) === asset.sha256 && digest(finalBytes) === asset.sha256,
            `${label}: question SVG differs from frozen audited asset`);
          check(visual.sha256 === asset.sha256, `${label}: published visual SHA256 differs`);
          check(semantic.answerRetained === false && semantic.resultVectorsRetained === false,
            `${label}: semantic audit retained answer/result vectors`);
          const svg = finalBytes.toString('utf8');
          const labels = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gu)].map(match => decode(match[1]));
          check(!/(?:参考答案|解答|最终结果|计算结果)/u.test(labels.join('\n')), `${label}: SVG has answer label`);
          check(!/<(?:image|foreignObject)\b/u.test(svg), `${label}: question SVG contains bitmap/foreignObject`);
          // Numerical candidates are heuristic evidence, not automatic errors:
          // input graph ticks can coincide with values in an answer. The fixed
          // SHA links every diagram to the completed 87-image manual review.
          const answerSource = source.answer ? source
            : lesson.slides[artifact.course === '大学物理1' ? 15 : 16];
          const givens = compact(source.bullets.join('\n') + '\n' + semantic.givens.join('\n'));
          const results = [...new Set(numericUnits(answerSource.answer))];
          const labelText = labels.map(compact).join('\n');
          for (const result of results) {
            if (!givens.includes(result) && labelText.includes(result)) {
              numericCandidates.push({ course: artifact.course, lesson: artifact.lessonNo,
                page: page.page, sourceSlide: role.sourceSlide, token: result, labels,
                interpretation: 'Needs review: possible answer quantity, or legitimate axis tick/input label.' });
            }
          }
          diagrams.push({ course: artifact.course, lesson: artifact.lessonNo, page: page.page,
            sourceSlide: role.sourceSlide, kind: semantic.kind, sha256: asset.sha256,
            frozenManualReviewMatched: true, visibleLabels: labels });
        }
      }
    }
    if (role.hasAnswer) {
      answerPages += 1;
      check(!!source.answer, `${label}: hasAnswer role has no source answer`);
      check(answerFrom(page.body) === markdownText(source.answer), `${label}: reference answer differs from raw source`);
      check(same(formulasFrom(page.body), source.equation ? [source.equation] : []), `${label}: answer equation differs from raw source`);
      const mainQuestions = lesson.questionBlocksFor?.[String(role.sourceSlide)];
      const questionText = mainQuestions
        ? page.body.split('### 题目')[1]?.split('### 解题过程')[0] ?? ''
        : page.body.split('### 参考答案')[0];
      const expectedQuestions = (mainQuestions ?? source.bullets).map(markdownText);
      check(same(bulletsFrom(questionText), expectedQuestions), `${label}: answer page does not retain complete source question`);
      const questionPage = mainQuestions
        ? deckPages.find(item => roleMap.get(item.page)?.questionScene && !roleMap.get(item.page)?.questionOnly
          && same(bulletsFrom(item.body), expectedQuestions))
        : deckPages.find(item => item.page === page.page - 1 && roleMap.get(item.page)?.questionOnly
          && roleMap.get(item.page)?.sourceSlide === role.sourceSlide);
      check(!!questionPage, `${label}: exact matching question page missing`);
      evidence.push({ course: artifact.course, lesson: artifact.lessonNo, answerPage: page.page,
        sourceSlide: role.sourceSlide, questionPage: questionPage?.page ?? null,
        completeSourceQuestionRetained: same(bulletsFrom(questionText), expectedQuestions),
        sourceAnswerExact: answerFrom(page.body) === markdownText(source.answer),
        sourceEquationExact: same(formulasFrom(page.body), source.equation ? [source.equation] : []) });
    }
  }
}
check(pages === 935, `Expected 935 total pages; found ${pages}`);
check(questionPages === 199, `Expected 199 question pages; found ${questionPages}`);
check(answerPages === 199, `Expected 199 reference-answer pages; found ${answerPages}`);
check(insertedQuestionPages === 167, `Expected 167 inserted question pages; found ${insertedQuestionPages}`);
check(diagrams.length === 87, `Expected 87 independent question SVGs; found ${diagrams.length}`);
check(digest(await fs.readFile(questionManifestPath)) === expectedManifestSha, 'Question manifest changed during audit.');
const report = {
  status: errors.length ? 'failed' : 'success', checkedAt: new Date().toISOString(), root, baseline,
  pages, questionPages, referenceAnswerPages: answerPages, insertedQuestionPages,
  questionDiagrams: diagrams.length, questionSpeakerNotesChecked: questionPages,
  questionManifestSha256: questionManifestSha, finalArtifactManifestSha256: digest(manifestBytes),
  rawSources: await Promise.all(sourcePaths.map(async file => ({ file, sha256: digest(await fs.readFile(file)) }))),
  preserved: { teachingHoursPerLesson: 2, durationMinutesPerLesson: 90, sourceSlideMinuteTotals: true, textbookHomework: true },
  svgVerification: 'Frozen SHA256 ties all 87 SVGs to completed per-image semantic/visual review. Label and numeric checks are supplements, not a replacement for manual review.',
  errors, numericCandidates, pagesEvidence: evidence, diagrams,
};
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: report.status, pages, questionPages, answerPages, diagrams: diagrams.length,
  questionManifestSha256: questionManifestSha, numericCandidates: numericCandidates.length, errors }, null, 2));
if (errors.length) process.exitCode = 1;

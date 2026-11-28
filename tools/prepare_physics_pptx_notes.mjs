import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

// Read the published teacher transcripts. This does not modify their content
// or generate slides. The output is the exact, independent notes expectation.
const options = {
  manifest: 'output/pdf/大学物理32次课_逐字稿_20261003/transcript_manifest.json',
  receipt: 'tmp/transcripts_20261003/publish_receipt.json',
  authorship: 'tmp/transcripts_20261003',
  output: 'tmp/physics_pptx_20261003/notes_inputs.json',
  'pptx-name': 'lesson.pptx',
};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i].replace(/^--/, '');
  if (!(key in options) && key !== 'target-root') throw new Error(`Unknown option: ${key}`);
  if (!process.argv[i + 1]) throw new Error(`Missing value for ${key}`);
  options[key] = process.argv[i + 1];
}
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const lf = value => value.replace(/\r\n?/g, '\n');
const normalizeDashes = value => value.replace(/[\u2010-\u2015]/g, '-');
const superscripts = new Map([...'-+0123456789=()ni'].map((c, i) => [c, [...'⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹⁼⁽⁾ⁿⁱ'][i]]));
function readable(value) {
  let text = lf(value).replace(/<!--[\s\S]*?-->/g, '');
  text = text.replace(/<sub>(.*?)<\/sub>/gs, (_, inner) => '_' + inner)
    .replace(/<sup>(.*?)<\/sup>/gs, (_, inner) => [...inner].every(c => superscripts.has(c))
      ? [...inner].map(c => superscripts.get(c)).join('') : '^(' + inner + ')');
  text = text.replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g, entity => ({
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ',
  })[entity]).replace(/&#(x[\da-f]+|\d+);/gi, (_, number) => String.fromCodePoint(
    number[0].toLowerCase() === 'x' ? parseInt(number.slice(1), 16) : Number(number)));
  text = normalizeDashes(text).trim();
  if (/<\/?(?:sub|sup)\b|<!--|^#{1,6}\s/m.test(text)) throw new Error('Unconverted Markdown/HTML notes markup');
  if (/\uFFFD|[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/u.test(text)
      || !text.isWellFormed()) throw new Error('Invalid Unicode/XML notes character');
  return text;
}
const manifestBytes = await fs.readFile(options.manifest);
const manifest = JSON.parse(manifestBytes);
const receipt = JSON.parse(await fs.readFile(options.receipt, 'utf8'));
const targetRoot = path.resolve(options['target-root'] ?? receipt.targetRoot);
const authored = new Map();
for (const group of ['c1_01_08', 'c1_09_16', 'c2_01_08', 'c2_09_16']) {
  const file = path.join(options.authorship, `${group}_narration.json`);
  for (const lesson of JSON.parse(await fs.readFile(file, 'utf8')).lessons) {
    const key = `${lesson.course}:${lesson.lessonNo}`;
    if (authored.has(key)) throw new Error(`Duplicate authored lesson ${key}`);
    authored.set(key, lesson);
  }
}
if (manifest.artifacts.length !== 32 || authored.size !== 32) throw new Error('Expected 32 lessons');
const lessons = [];
for (const artifact of manifest.artifacts) {
  const key = `${artifact.course}:${artifact.lessonNo}`;
  const author = authored.get(key);
  if (!author || author.pages.length !== artifact.sourcePages) throw new Error(`Authorship coverage: ${key}`);
  const sourceMarkdown = path.join(targetRoot, artifact.course, artifact.folder, '逐字稿.md');
  const bytes = await fs.readFile(sourceMarkdown);
  if (sha(bytes) !== artifact.markdownSha256) throw new Error(`Published transcript changed: ${key}`);
  const text = lf(bytes.toString('utf8'));
  if (!text.isWellFormed() || text.includes('\uFFFD')) throw new Error(`Transcript Unicode: ${key}`);
  const sourceLessonMarkdown = path.join(targetRoot, artifact.course, artifact.folder, 'lesson.md');
  if (sha(await fs.readFile(sourceLessonMarkdown)) !== artifact.sourceSha256) throw new Error(`Slide Markdown changed: ${key}`);
  const sections = [...text.matchAll(/^## 课件第(\d+)页 ([^\n]+)\n([\s\S]*?)(?=^## 课件第|$(?![\s\S]))/gm)];
  if (sections.length !== artifact.sourcePages) throw new Error(`Section count: ${key}`);
  let elapsed = 0;
  const pages = [];
  for (let index = 0; index < sections.length; index++) {
    const section = sections[index];
    const expected = artifact.pages[index];
    const authoredPage = author.pages[index];
    const page = Number(section[1]);
    const sourceTitle = section[2];
    const body = section[3];
    const timing = /^\s*(\d{2}:\d{2}-\d{2}:\d{2}) \/ (\d+)分钟(?: \/ ([^\n]+))?/m.exec(body);
    const role = /<!-- page-role: (.*?) -->/.exec(body)?.[1];
    if (page !== index + 1 || page !== expected.sourcePage || page !== authoredPage.page
      || sourceTitle !== normalizeDashes(expected.sourceTitle) || !timing || !role) throw new Error(`Section identity: ${key}:${page}`);
    const minutes = Number(timing[2]);
    const time = `${String(elapsed).padStart(2, '0')}:00-${String(elapsed + minutes).padStart(2, '0')}:00`;
    if (timing[1] !== expected.time || timing[1] !== time || minutes !== expected.minutes
      || role !== (expected.role || '讲解') || (timing[3] || '讲解') !== role) throw new Error(`Section timing/role: ${key}:${page}`);
    const blocks = new Map();
    for (const match of body.matchAll(/^### ([^\n]+)\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm)) {
      if (blocks.has(match[1])) throw new Error(`Duplicate subsection: ${key}:${page}:${match[1]}`);
      blocks.set(match[1], readable(match[2]));
    }
    const speech = blocks.get('讲述');
    const cue = blocks.get('教师操作');
    const question = blocks.get('课件题目') || '';
    if (!speech || !cue || blocks.size !== (question ? 3 : 2)) throw new Error(`Incomplete note blocks: ${key}:${page}`);
    if ((role === '讲解') !== !question) throw new Error(`Question/role mismatch: ${key}:${page}`);
    if (speech !== readable(authoredPage.narration.join('\n\n')) || cue !== readable(authoredPage.cue)) throw new Error(`Published/authored text mismatch: ${key}:${page}`);
    const title = readable(sourceTitle);
    const noteText = [
      `课件第${String(page).padStart(2, '0')}页 ${title}`,
      `时间：${time} / ${minutes}分钟`,
      `页面类型：${role}`,
      '',
      ...(question ? ['课件题目', question, ''] : []),
      '讲述', speech, '', '教师操作（不朗读）', cue,
    ].join('\n');
    const pairedQuestionPage = role === '题目与参考答案'
      ? [...pages].reverse().find(previous => previous.role === '题目' && previous.question === question)?.page
      : null;
    if (role === '题目与参考答案' && !pairedQuestionPage) throw new Error(`Unpaired answer question: ${key}:${page}`);
    pages.push({page, title, role, time, minutes, question, speech, cue, noteText,
      pairedQuestionPage, notesSha256: sha(noteText), speechSha256: sha(speech),
      questionSha256: question ? sha(question) : null, cueSha256: sha(cue)});
    elapsed += minutes;
  }
  if (elapsed !== 90) throw new Error(`Lesson duration ${key}`);
  const questionPages = pages.filter(page => page.role === '题目');
  const answerPages = pages.filter(page => page.role === '题目与参考答案');
  if (questionPages.length !== answerPages.length
    || questionPages.some(page => answerPages.filter(answer => answer.pairedQuestionPage === page.page).length !== 1)) throw new Error(`Question/answer pairing ${key}`);
  lessons.push({course: artifact.course, lessonNo: artifact.lessonNo, title: artifact.title,
    folder: artifact.folder, sourcePageCount: pages.length, sourceMarkdown,
    sourceMarkdownSha256: sha(bytes), sourceLessonMarkdown,
    sourceLessonMarkdownSha256: artifact.sourceSha256,
    pptxRelative: path.join(artifact.course, artifact.folder, options['pptx-name']), pages});
}
const pageCount = lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0);
const expectedPageCount = manifest.artifacts.reduce((sum, artifact) => sum + artifact.sourcePages, 0);
if (pageCount !== expectedPageCount) throw new Error(`Expected ${expectedPageCount} notes, found ${pageCount}`);
const output = {version: 1, generatedAt: new Date().toISOString(), targetRoot,
  transcriptManifest: path.resolve(options.manifest), transcriptManifestSha256: sha(manifestBytes),
  normalization: 'CRLF to LF; remove HTML comments; subscript to _suffix; supported superscripts to Unicode; U+2010-U+2015 to ASCII hyphen; trim section boundaries only',
  lessonCount: lessons.length, sourcePageCount: pageCount,
  questionPageCount: lessons.reduce((sum, lesson) => sum + lesson.pages.filter(page => page.role === '题目').length, 0),
  answerPageCount: lessons.reduce((sum, lesson) => sum + lesson.pages.filter(page => page.role === '题目与参考答案').length, 0), lessons};
await fs.mkdir(path.dirname(options.output), {recursive: true});
await fs.writeFile(options.output, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({output: path.resolve(options.output), lessons: lessons.length,
  pages: pageCount, questionPages: output.questionPageCount, answerPages: output.answerPageCount}));

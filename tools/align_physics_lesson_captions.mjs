// Local-only subtitle timing candidates for already synthesized teaching narration.
// Energy valleys locate possible pauses, NOT recognized words. Nothing here runs
// ASR, changes audio, changes the supplied spoken text, or verifies pronunciation.
// Usage: node tools/align_physics_lesson_captions.mjs [module_work_directory]
//        node tools/align_physics_lesson_captions.mjs --self-test
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const METHOD = 'caption-punctuation + weighted-character speech-activity projection + RMS-pause candidate dynamic programming; no ASR or listening verification';
const LINE_LIMIT = 36;
const CUE_TARGET = 30;
const CUE_LIMIT = 48;
const FRAME_SECONDS = .01;
const MIN_PAUSE_SECONDS = .06;
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const chars = s => [...s];
const comparable = s => String(s).replace(/\s/g, '');
const strong = c => /[。！？!?；;]/u.test(c);
const soft = c => /[，,、：:]/u.test(c);
const closing = c => /[。！？!?；;，,、：:”’」』）》】\])]/u.test(c || '');
const opening = c => /[“‘「『（《【\[(]/u.test(c || '');
const latin = c => /[A-Za-z0-9]/u.test(c || '');

function assert(condition, message) {
  if (!condition) throw Error(message);
}

export function readPcmWav(bytes) {
  assert(bytes.length >= 44 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE', 'Expected RIFF WAV');
  assert(bytes.readUInt32LE(4) + 8 <= bytes.length, 'Truncated WAV container');
  let fmt;
  const dataChunks = [];
  for (let p = 12; p + 8 <= bytes.length;) {
    const id = bytes.toString('ascii', p, p + 4), n = bytes.readUInt32LE(p + 4);
    assert(p + 8 + n <= bytes.length, 'Truncated WAV chunk');
    if (id === 'fmt ') {
      assert(n >= 16, 'Truncated WAV format');
      fmt = {format: bytes.readUInt16LE(p + 8), channels: bytes.readUInt16LE(p + 10), sampleRate: bytes.readUInt32LE(p + 12), byteRate: bytes.readUInt32LE(p + 16), blockAlign: bytes.readUInt16LE(p + 20), bits: bytes.readUInt16LE(p + 22)};
    }
    if (id === 'data') dataChunks.push(bytes.subarray(p + 8, p + 8 + n));
    p += 8 + n + (n & 1);
  }
  assert(fmt?.format === 1 && fmt.bits === 16 && fmt.channels >= 1 && fmt.channels <= 8 && fmt.sampleRate > 0, 'Only integer PCM16 WAV is supported');
  assert(fmt.blockAlign === fmt.channels * 2 && fmt.byteRate === fmt.sampleRate * fmt.blockAlign, 'Inconsistent WAV sample geometry');
  const data = Buffer.concat(dataChunks);
  assert(data.length > 0 && data.length % fmt.blockAlign === 0, 'Empty or incomplete WAV audio');
  return {...fmt, data, samples: data.length / fmt.blockAlign, duration: data.length / fmt.byteRate};
}

function canBreakAt(a, i) {
  return i > 0 && i < a.length && !closing(a[i]) && !opening(a[i - 1]) && !(latin(a[i - 1]) && latin(a[i]));
}

function chooseSplit(a, target, low, high) {
  let best, bestCost = Infinity;
  for (let i = low; i <= high; i++) {
    if (!canBreakAt(a, i)) continue;
    const punctuationBonus = strong(a[i - 1]) ? -18 : soft(a[i - 1]) ? -12 : a[i - 1] === ' ' ? -5 : 0;
    const cost = Math.abs(i - target) + punctuationBonus;
    if (cost < bestCost) {best = i; bestCost = cost;}
  }
  // An exceptionally long unbroken Latin token can require a hard wrap. Keep
  // every character and mark that formatting choice, rather than deleting text.
  return best ?? clamp(Math.round(target), low, high);
}

function splitLongCue(s) {
  const remaining = chars(s), out = [];
  while (remaining.length > CUE_LIMIT) {
    const i = chooseSplit(remaining, CUE_TARGET, 16, Math.min(CUE_LIMIT, remaining.length - 12));
    out.push(remaining.splice(0, i).join(''));
  }
  if (remaining.length) out.push(remaining.join(''));
  return out;
}

function wrapTwoLines(text) {
  const a = chars(text);
  if (a.length <= LINE_LIMIT) return {text, hardWrap: false};
  assert(a.length <= LINE_LIMIT * 2, 'Subtitle exceeds two-line capacity');
  const split = chooseSplit(a, a.length / 2, Math.max(1, a.length - LINE_LIMIT), Math.min(LINE_LIMIT, a.length - 1));
  const formatted = a.slice(0, split).join('').trimEnd() + '\n' + a.slice(split).join('').trimStart();
  return {text: formatted, hardWrap: !canBreakAt(a, split)};
}

export function chunkCaptions(input) {
  assert(typeof input === 'string' && input.trim(), 'Caption text is empty');
  const normalized = input.replace(/\s+/g, ' ').trim();
  assert(!normalized.includes('-->'), 'Caption text cannot contain the SRT time separator');
  const a = chars(normalized), sentences = [];
  let from = 0;
  for (let i = 0; i < a.length; i++) {
    if (!strong(a[i])) continue;
    let to = i + 1;
    while (to < a.length && /[”’」』）》】\])]/u.test(a[to])) to++;
    sentences.push(a.slice(from, to).join('')); from = to; i = to - 1;
  }
  if (from < a.length) sentences.push(a.slice(from).join(''));
  const chunks = [];
  for (let i = 0; i < sentences.length; i++) {
    let sentence = sentences[i];
    // Avoid a flash of just a greeting or a very short fragment when the next
    // sentence fits. Strong punctuation remains part of the displayed text.
    while (chars(sentence).length < 12 && i + 1 < sentences.length && chars(sentence + sentences[i + 1]).length <= CUE_LIMIT) sentence += sentences[++i];
    chunks.push(...splitLongCue(sentence));
  }
  const cues = chunks.map(t => ({sourceText: t, ...wrapTwoLines(t)}));
  assert(comparable(cues.map(c => c.text).join('')) === comparable(input), 'Caption chunking lost or altered text');
  for (const cue of cues) assert(cue.text.split('\n').length <= 2 && cue.text.split('\n').every(s => chars(s).length <= LINE_LIMIT), 'Subtitle line capacity exceeded');
  return cues;
}

function percentile(sorted, fraction) {
  return sorted[Math.round((sorted.length - 1) * fraction)];
}

function analyzeEnergy(wav) {
  const samplesPerFrame = Math.max(1, Math.round(wav.sampleRate * FRAME_SECONDS));
  const frames = [];
  for (let from = 0; from < wav.samples; from += samplesPerFrame) {
    const to = Math.min(wav.samples, from + samplesPerFrame);
    let sum = 0;
    // Per-channel power is averaged; anti-phase stereo will not be mistaken for
    // silence. The production client supplies mono 24 kHz PCM16.
    for (let i = from; i < to; i++) for (let c = 0; c < wav.channels; c++) {
      const x = wav.data.readInt16LE(i * wav.blockAlign + c * 2) / 32768;
      sum += x * x;
    }
    frames.push({start: from / wav.sampleRate, end: to / wav.sampleRate, db: 10 * Math.log10(Math.max(1e-24, sum / ((to - from) * wav.channels)))});
  }
  const sorted = frames.map(f => f.db).sort((a, b) => a - b);
  const speechP75 = percentile(sorted, .75);
  assert(speechP75 > -70, 'Audio energy is too low to align candidates safely');
  // A relative 20 dB reduction with a conservative floor/cap, not a calibrated
  // noise measurement or VAD model. These constants are recorded in the output.
  const thresholdDbfs = clamp(speechP75 - 20, -55, -30);
  const pauses = [];
  let gapStart;
  for (let i = 0; i <= frames.length; i++) {
    const low = i < frames.length && frames[i].db <= thresholdDbfs;
    if (low && gapStart === undefined) gapStart = frames[i].start;
    if (!low && gapStart !== undefined) {
      const end = i < frames.length ? frames[i].start : wav.duration;
      if (end - gapStart >= MIN_PAUSE_SECONDS - .000001) pauses.push({start: gapStart, end, center: (gapStart + end) / 2, duration: end - gapStart});
      gapStart = undefined;
    }
  }
  let totalActivity = 0;
  for (const frame of frames) {
    frame.activityStart = totalActivity;
    frame.weight = frame.db > thresholdDbfs ? 1 : .08;
    totalActivity += (frame.end - frame.start) * frame.weight;
    frame.activityEnd = totalActivity;
  }
  function timeAtFraction(fraction) {
    const target = fraction * totalActivity;
    const frame = frames.find(f => f.activityEnd >= target) ?? frames.at(-1);
    return frame.start + (target - frame.activityStart) / frame.weight;
  }
  return {thresholdDbfs, speechP75Dbfs: speechP75, frameSeconds: samplesPerFrame / wav.sampleRate, minPauseSeconds: MIN_PAUSE_SECONDS, silentActivityWeight: .08, pauses, timeAtFraction};
}

function characterWeight(text) {
  let sum = 0;
  for (const c of chars(text)) {
    if (/\s/u.test(c)) continue;
    if (strong(c)) sum += .28;
    else if (soft(c)) sum += .16;
    else if (/[A-Za-z]/u.test(c)) sum += .5;
    else if (/[0-9]/u.test(c)) sum += .8;
    else if (/[“”‘’「」『』（）()《》【】\[\]]/u.test(c)) sum += .1;
    else sum += 1;
  }
  return Math.max(.25, sum);
}

function proposeBoundaries(chunks, duration, energy) {
  const n = chunks.length;
  if (n === 1) return [];
  const weights = chunks.map(c => characterWeight(c.sourceText));
  const total = weights.reduce((a, b) => a + b, 0);
  const minDuration = Math.min(.7, duration / n * .55);
  const snapWindow = clamp(duration * .065, .9, 2.4);
  const layers = [];
  let accumulated = 0;
  for (let i = 1; i < n; i++) {
    accumulated += weights[i - 1];
    const minimum = i * minDuration, maximum = duration - (n - i) * minDuration;
    const predicted = clamp(energy.timeAtFraction(accumulated / total), minimum, maximum);
    const options = [];
    for (const p of energy.pauses) {
      if (p.center < minimum || p.center > maximum || Math.abs(p.center - predicted) > snapWindow) continue;
      const error = Math.abs(p.center - predicted);
      options.push({time: p.center, predictedTime: predicted, method: 'RMS-pause-candidate', pauseStart: p.start, pauseEnd: p.end, pauseDuration: p.duration,
        positionCost: (error / .8) ** 2 + .15 - Math.min(.25, p.duration / 2), confidence: clamp(.7 - .15 * error - .2 * Math.max(0, .12 - p.duration), .35, .72)});
    }
    options.push({time: predicted, predictedTime: predicted, method: 'weighted-character-activity-fallback', positionCost: 1.5, confidence: .32});
    options.push({time: duration * i / n, predictedTime: predicted, method: 'uniform-constrained-fallback', positionCost: 2.5 + ((duration * i / n - predicted) / 1.5) ** 2, confidence: .2});
    options.sort((a, b) => a.time - b.time);
    for (const option of options) {
      option.cost = Infinity; option.previousIndex = -1;
      const prior = layers.at(-1);
      if (!prior) {
        if (option.time >= minDuration) option.cost = option.positionCost;
      } else for (let j = 0; j < prior.length; j++) {
        const previous = prior[j];
        if (!Number.isFinite(previous.cost) || option.time - previous.time < minDuration - 1e-9) continue;
        const expected = duration * weights[i - 1] / total;
        const durationCost = .05 * ((option.time - previous.time - expected) / Math.max(1, expected)) ** 2;
        const cost = previous.cost + option.positionCost + durationCost;
        if (cost < option.cost) {option.cost = cost; option.previousIndex = j;}
      }
    }
    layers.push(options);
  }
  let bestIndex = -1, bestCost = Infinity;
  for (let i = 0; i < layers.at(-1).length; i++) {
    const option = layers.at(-1)[i];
    if (duration - option.time >= minDuration - 1e-9 && option.cost < bestCost) {bestIndex = i; bestCost = option.cost;}
  }
  assert(bestIndex >= 0, 'No non-overlapping candidate subtitle timing path');
  const chosen = [];
  for (let i = layers.length - 1; i >= 0; i--) {
    const option = layers[i][bestIndex];
    const {cost, positionCost, previousIndex, ...publicOption} = option;
    chosen.unshift(publicOption); bestIndex = previousIndex;
  }
  return chosen;
}

export function alignSegment(segment, wav) {
  assert(Number.isFinite(segment.start) && Number.isFinite(segment.end) && segment.start >= 0 && segment.end > segment.start, 'Invalid segment bounds');
  assert(Math.abs(segment.end - segment.start - wav.duration) <= Math.max(1e-6, 2 / wav.sampleRate), `Timeline/audio duration mismatch: ${segment.id}`);
  const inputText = segment.captionText ?? segment.spokenText;
  const chunks = chunkCaptions(inputText);
  const energy = analyzeEnergy(wav);
  const boundaries = proposeBoundaries(chunks, wav.duration, energy);
  const fixed = time => ({time, method: 'exact-audio-segment-boundary', confidence: 1});
  const boundariesWithEnds = [fixed(0), ...boundaries, fixed(wav.duration)];
  const cues = chunks.map((chunk, i) => {
    const start = i === 0 ? segment.start : segment.start + boundariesWithEnds[i].time;
    const end = i === chunks.length - 1 ? segment.end : segment.start + boundariesWithEnds[i + 1].time;
    // An exact segment endpoint says nothing about the words spoken in a cue.
    const confidence = Math.min(.72, boundariesWithEnds[i].confidence, boundariesWithEnds[i + 1].confidence);
    return {start, end, text: chunk.text, segmentId: segment.id, page: segment.page,
      confidence: Number(confidence.toFixed(3)), confidenceLabel: confidence >= .5 ? 'medium-candidate' : 'low-candidate',
      alignmentVerified: false, hardWrap: chunk.hardWrap,
      startBoundaryMethod: boundariesWithEnds[i].method, endBoundaryMethod: boundariesWithEnds[i + 1].method};
  });
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    assert(c.start >= segment.start && c.end <= segment.end && c.end > c.start, `Subtitle crosses its segment: ${segment.id}`);
    if (i) assert(c.start >= cues[i - 1].end, `Overlapping subtitles: ${segment.id}`);
  }
  assert(comparable(cues.map(c => c.text).join('')) === comparable(inputText), 'Aligned captions differ from supplied caption text');
  const {timeAtFraction, ...energyReport} = energy;
  return {cues, analysis: {id: segment.id, page: segment.page, start: segment.start, end: segment.end,
    sourceCaptionText: inputText, sourceSpokenText: segment.spokenText, audioDuration: wav.duration,
    cueCount: cues.length, ...energyReport, chosenBoundaries: boundaries,
    confidenceMeaning: 'Heuristic candidate ranking only, not a probability of correct word alignment.'}};
}

export function srtTime(milliseconds) {
  assert(Number.isInteger(milliseconds) && milliseconds >= 0, 'SRT timestamp requires nonnegative integer milliseconds');
  const h = Math.floor(milliseconds / 3600000), m = Math.floor(milliseconds / 60000) % 60, s = Math.floor(milliseconds / 1000) % 60, ms = milliseconds % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function toSrt(cues, segments) {
  const segmentById = new Map(segments.map(s => [s.id, s]));
  let previousEnd = 0;
  return cues.map((c, i) => {
    const s = segmentById.get(c.segmentId);
    // Inward endpoint quantization makes SRT's millisecond resolution incapable
    // of reaching into an adjacent source segment, even by a rounded fraction.
    const start = Math.max(previousEnd, Math.ceil(s.start * 1000 - 1e-7), Math.round(c.start * 1000));
    const end = Math.min(Math.floor(s.end * 1000 + 1e-7), Math.round(c.end * 1000));
    assert(end > start, 'Cue too short for millisecond SRT quantization'); previousEnd = end;
    return `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${c.text}\n`;
  }).join('\n');
}

async function main() {
  const work = path.resolve(process.argv[2] || 'tmp/physics_teacher_voice_20261023/module01');
  const timelinePath = path.join(work, 'timeline.json');
  const timelineBytes = await fs.readFile(timelinePath);
  const timeline = JSON.parse(timelineBytes);
  assert(Array.isArray(timeline.segments) && timeline.segments.length, 'Timeline has no completed segments');
  const ids = new Set(), cues = [], analyses = [];
  const sourceIntegrity = [];
  let previousEnd = 0;
  for (const segment of timeline.segments) {
    assert(typeof segment.id === 'string' && /^[A-Za-z0-9_-]+$/u.test(segment.id) && !ids.has(segment.id), 'Invalid or duplicate segment ID');
    assert(Number.isInteger(segment.page) && segment.page > 0 && typeof segment.spokenText === 'string' && segment.spokenText.trim(), 'Segment has no page or spoken text');
    assert(segment.start >= previousEnd - 1e-9, 'Source audio segments overlap or are unordered');
    ids.add(segment.id); previousEnd = segment.end;
    // Ignore arbitrary audioPath values in JSON: this tool only reads the exact
    // local, already-completed segment files belonging to this module.
    const audioPath = path.join(work, 'audio', `${segment.id}.wav`);
    const bytes = await fs.readFile(audioPath), sha256 = hash(bytes);
    const aligned = alignSegment(segment, readPcmWav(bytes));
    cues.push(...aligned.cues); analyses.push({...aligned.analysis, audioPath, audioSha256: sha256});
    sourceIntegrity.push({path: audioPath, sha256});
  }
  for (let i = 1; i < cues.length; i++) assert(cues[i].start >= cues[i - 1].end, 'Cross-segment subtitle overlap');
  const output = {cues, alignmentVerified: false, method: METHOD,
    exactSegmentBoundaries: true, wordOrSentenceRecognitionPerformed: false, listeningVerificationPerformed: false,
    audioModified: false, spokenTextModified: false, remoteServiceCalled: false,
    sourceTimelinePath: timelinePath, sourceTimelineSha256: hash(timelineBytes),
    totalDurationSeconds: timeline.durationSeconds ?? previousEnd,
    limits: {maxLinesPerCue: 2, maxCodepointsPerLine: LINE_LIMIT, targetCodepointsPerCue: CUE_TARGET, maxCodepointsPerCueBeforeWrapping: CUE_LIMIT},
    limitations: 'Sentence placement is a candidate derived from known script lengths and possible energy pauses, not forced alignment. Exact segment timing and complete subtitle text are checked. Listening/ASR review is still required to confirm pronunciation, omissions, and sentence synchronization.',
    segments: analyses};
  const srt = toSrt(cues, timeline.segments);
  // Verify all inputs again before emitting derived outputs. The audio is never
  // opened for writing and the narration text is not changed or re-synthesized.
  assert(hash(await fs.readFile(timelinePath)) === output.sourceTimelineSha256, 'Timeline changed during alignment');
  for (const source of sourceIntegrity) assert(hash(await fs.readFile(source.path)) === source.sha256, `Audio changed during alignment: ${source.path}`);
  await fs.writeFile(path.join(work, 'captions.json'), JSON.stringify(output, null, 2) + '\n');
  await fs.writeFile(path.join(work, '字幕.srt'), srt);
  console.log(JSON.stringify({status: 'candidate_subtitles_created', work, segments: analyses.length, cues: cues.length, alignmentVerified: false, audioModified: false, outputs: [path.join(work, 'captions.json'), path.join(work, '字幕.srt')]}));
}

function selfTest() {
  const texts = ['同学们好，欢迎学习大学物理。今天先从运动的描述开始。', '甲'.repeat(180) + '。', '请比较vmax和v_min，检查每一个标记；保留原始文字，不增删任何一个符号。', '短句！“完整的引语？”最后一句。', 'ASCII' + 'a'.repeat(80) + ' long token。'];
  for (const text of texts) {
    const chunks = chunkCaptions(text);
    assert(comparable(chunks.map(c => c.text).join('')) === comparable(text), 'Self-test text mismatch');
    assert(chunks.every(c => c.text.split('\n').length <= 2 && c.text.split('\n').every(line => chars(line).length <= 36)), 'Self-test wrap mismatch');
  }
  const sampleRate = 24000, duration = 12, data = Buffer.alloc(sampleRate * duration * 2);
  for (let i = 0; i < sampleRate * duration; i++) {
    const t = i / sampleRate;
    if (t >= .2 && t < 11.8 && ![[3, 3.25], [6, 6.3], [9, 9.18]].some(([a, b]) => t >= a && t < b)) data.writeInt16LE(Math.round(10000 * Math.sin(2 * Math.PI * 150 * t)), i * 2);
  }
  const header = Buffer.alloc(44); header.write('RIFF'); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8); header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  const segment = {id: 'test-01', page: 1, start: 4.12345, end: 4.12345 + duration, spokenText: '我们先来观察物体的运动。然后选择一个合适的物理模型。请说明自己作出判断的理由。最后用实验结果检验模型。'};
  const result = alignSegment(segment, readPcmWav(Buffer.concat([header, data])));
  assert(result.cues[0].start === segment.start && result.cues.at(-1).end === segment.end, 'Self-test exact segment bounds');
  assert(result.cues.every(c => !c.alignmentVerified), 'Self-test verification flag');
  const srt = toSrt(result.cues, [segment]);
  assert(srt.includes('00:00:04,124 -->'), 'Self-test inward SRT start');
  assert(srt.includes('00:00:16,123'), 'Self-test inward SRT end');
  console.log(JSON.stringify({status: 'self_test_passed', tests: ['text-preservation', 'punctuation-splitting', 'two-line-36-codepoint-cap', 'long-unbroken-token', 'PCM16-parser', 'pause-candidate-ordering', 'exact-segment-endpoints', 'inward-SRT-quantization'], syntheticCues: result.cues.length, remoteServiceCalled: false, outputFilesWritten: false}));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv.includes('--self-test')) selfTest();
    else await main();
  } catch (error) {
    console.error(String(error.stack || error)); process.exitCode = 1;
  }
}

// Local-only course-page + approved narration assembly. Does not synthesize speech.
// The source slide fills 1280x720 without cropping. Captions use an EXTRA 80 px.
// Usage: node tools/mux_physics_lesson_video.mjs [work-directory] [--preflight-only]
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

const require = createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__lesson_mux__.cjs');
const {chromium} = require('playwright');
const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('node tools/mux_physics_lesson_video.mjs [work-directory] [--preflight-only]\nInputs: narration.wav, timeline.json, captions.json, slides/page-NNN.png\nOutputs: lesson-opening.mp4, video_report.json, decoded_review/*.png\nExisting output/report files are never overwritten. Encoding runs in real time.');
  process.exit(0);
}
if (args.some(s => s.startsWith('--') && s !== '--preflight-only')) throw Error('Unknown command-line option');
const positional = args.filter(s => !s.startsWith('--'));
if (positional.length > 1) throw Error('Pass at most one work directory');
const work = path.resolve(positional[0] || 'tmp/physics_teacher_voice_20261023/module01');
const preflightOnly = args.includes('--preflight-only');
const audioPath = path.join(work, 'narration.wav');
const timelinePath = path.join(work, 'timeline.json');
const captionsPath = path.join(work, 'captions.json');
const outputPath = path.join(work, 'lesson-opening.mp4');
const reportPath = path.join(work, preflightOnly ? 'video_preflight_report.json' : 'video_report.json');
const reviewDir = path.join(work, 'decoded_review');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const width = 1280, height = 800, slideHeight = 720, fps = 24;
const leadSeconds = .06, tailSeconds = .3;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const report = {
  startedAt: new Date().toISOString(), status: 'preflight', work, preflightOnly,
  input: {audio: audioPath, timeline: timelinePath, captions: captionsPath}, output: outputPath,
  expected: {width, height, slideRectangle: [0, 0, width, slideHeight], captionRectangle: [0, slideHeight, width, height - slideHeight], fps, audioSchedulingLeadSeconds: leadSeconds, frozenTailSeconds: tailSeconds},
  localLoopbackOnly: true, remoteUploadPerformed: false, remoteTtsCalled: false,
  sourceAudioModified: false, sourceSlidesModified: false,
  perceptualAudioAssessmentPerformed: false, pronunciationVerified: false,
};
let server, browser, encodedHandle, partialPath;
const serverErrors = [], unexpectedRequests = [], servedSlides = new Set();

async function absent(file) {
  try {await fs.access(file);} catch (e) {if (e.code === 'ENOENT') return; throw e;}
  throw Error(`Refusing to overwrite an existing output: ${file}`);
}
function number(v, label) {
  if (!Number.isFinite(v)) throw Error(`${label} must be a finite number`);
  return v;
}
function inspectWav(b) {
  if (b.length < 44 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw Error('Narration must be RIFF WAV');
  let fmt, data;
  for (let p = 12; p + 8 <= b.length;) {
    const kind = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4);
    if (p + 8 + n > b.length) throw Error('Truncated narration WAV');
    if (kind === 'fmt ') {
      if (n < 16) throw Error('Truncated WAV fmt chunk');
      fmt = {format: b.readUInt16LE(p + 8), channels: b.readUInt16LE(p + 10), sampleRate: b.readUInt32LE(p + 12), byteRate: b.readUInt32LE(p + 16), bits: b.readUInt16LE(p + 22)};
    }
    if (kind === 'data') data = n;
    p += 8 + n + (n & 1);
  }
  if (!fmt || !data || ![1, 3].includes(fmt.format) || fmt.byteRate <= 0) throw Error('Unsupported/empty narration WAV');
  if (fmt.channels < 1 || fmt.channels > 2) throw Error('Expected mono or stereo narration');
  return {...fmt, durationSeconds: data / fmt.byteRate};
}
function pngSize(b) {
  if (b.length < 24 || b.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw Error('Invalid slide PNG');
  return {width: b.readUInt32BE(16), height: b.readUInt32BE(20)};
}
function boxes(b, from = 0, to = b.length) {
  const out = [];
  for (let p = from; p + 8 <= to;) {
    let size = b.readUInt32BE(p), header = 8;
    const type = b.toString('ascii', p + 4, p + 8);
    if (size === 1) {
      if (p + 16 > to) throw Error('Truncated extended MP4 box');
      size = Number(b.readBigUInt64BE(p + 8)); header = 16;
    } else if (size === 0) size = to - p;
    if (!Number.isSafeInteger(size) || size < header || p + size > to) throw Error(`Invalid MP4 ${type} box`);
    out.push({type, start: p, payload: p + header, end: p + size, size});
    p += size;
  }
  return out;
}
function inspectMp4(b) {
  const top = boxes(b), moov = top.find(x => x.type === 'moov');
  if (!top.some(x => x.type === 'ftyp') || !moov || !top.some(x => x.type === 'mdat')) throw Error('Missing required MP4 boxes');
  const child = (box, type) => box && boxes(b, box.payload, box.end).find(x => x.type === type);
  const tracks = boxes(b, moov.payload, moov.end).filter(x => x.type === 'trak').map(trak => {
    const mdia = child(trak, 'mdia'), hdlr = child(mdia, 'hdlr'), mdhd = child(mdia, 'mdhd'), tkhd = child(trak, 'tkhd');
    const stsd = child(child(child(mdia, 'minf'), 'stbl'), 'stsd');
    const codecs = stsd ? boxes(b, stsd.payload + 8, stsd.end).map(x => x.type) : [];
    let durationSeconds = null;
    if (mdhd) {
      const v1 = b[mdhd.payload] === 1;
      const timescale = b.readUInt32BE(mdhd.payload + (v1 ? 20 : 12));
      const units = v1 ? Number(b.readBigUInt64BE(mdhd.payload + 24)) : b.readUInt32BE(mdhd.payload + 16);
      if (timescale) durationSeconds = units / timescale;
    }
    return {handler: hdlr ? b.toString('ascii', hdlr.payload + 8, hdlr.payload + 12) : null, codecs, declaredMdhdDurationSeconds: durationSeconds,
      width: tkhd ? b.readUInt32BE(tkhd.end - 8) / 65536 : null,
      height: tkhd ? b.readUInt32BE(tkhd.end - 4) / 65536 : null};
  });
  return {topLevelBoxes: top.map(x => ({type: x.type, size: x.size})), tracks,
    fragmented: top.some(x => x.type === 'moof'), durationMethod: 'Actual total duration is measured by browser decode; a fragmented MP4 mdhd header need not describe the whole recording.',
    h264VideoTrack: tracks.some(x => x.handler === 'vide' && x.codecs.some(c => ['avc1', 'avc3'].includes(c))),
    aacAudioTrack: tracks.some(x => x.handler === 'soun' && x.codecs.includes('mp4a'))};
}

// Only explicitly mapped files are exposed, on IPv4 loopback, with range support.
async function serveFile(req, res, file, mime) {
  const {size} = await fs.stat(file);
  let start = 0, end = size - 1;
  if (req.headers.range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (!m || (!m[1] && !m[2])) {res.writeHead(416, {'Content-Range': `bytes */${size}`}); return res.end();}
    if (!m[1]) start = Math.max(0, size - Number(m[2]));
    else {start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2]));}
    if (!Number.isSafeInteger(start) || start >= size || end < start) {res.writeHead(416, {'Content-Range': `bytes */${size}`}); return res.end();}
  }
  const headers = {'Content-Type': mime, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store'};
  if (req.headers.range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  res.writeHead(req.headers.range ? 206 : 200, headers);
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file, {start, end});
  stream.on('error', e => res.destroy(e)); res.on('close', () => stream.destroy()); stream.pipe(res);
}

try {
  await absent(reportPath);
  if (!preflightOnly) await absent(outputPath);
  await fs.access(edge);
  const [audioBytes, timelineBytes, captionBytes] = await Promise.all([fs.readFile(audioPath), fs.readFile(timelinePath), fs.readFile(captionsPath)]);
  const timeline = JSON.parse(timelineBytes), captions = JSON.parse(captionBytes);
  const duration = number(timeline.durationSeconds, 'timeline.durationSeconds');
  if (duration < .5 || duration > 7200) throw Error('Unexpected module duration (allowed 0.5–7200 s)');
  if (!Array.isArray(timeline.segments) || !timeline.segments.length) throw Error('Timeline has no narration segments');
  const ids = new Set(); let previousEnd = 0;
  for (const [i, s] of timeline.segments.entries()) {
    if (typeof s.id !== 'string' || ids.has(s.id) || !s.id.length || !Number.isInteger(s.page) || s.page < 1 || s.page > 999) throw Error(`Invalid segment identity/page at ${i}`);
    ids.add(s.id); number(s.start, `segment ${s.id}.start`); number(s.end, `segment ${s.id}.end`);
    if (s.start < previousEnd - 1e-5 || s.end <= s.start || s.end > duration + .01) throw Error(`Overlapping/invalid segment boundary: ${s.id}`);
    if (typeof s.spokenText !== 'string' || !s.spokenText.trim()) throw Error(`Empty spokenText: ${s.id}`);
    previousEnd = s.end;
  }
  if (Math.abs(timeline.segments[0].start) > .01 || Math.abs(previousEnd - duration) > .01) throw Error('Timeline must span the narration duration');
  if (!Array.isArray(captions.cues) || !captions.cues.length) throw Error('Captions have no cues');
  let previousCueEnd = 0;
  for (const [i, c] of captions.cues.entries()) {
    number(c.start, `caption ${i}.start`); number(c.end, `caption ${i}.end`);
    if (c.start < previousCueEnd - 1e-5 || c.start < 0 || c.end <= c.start || c.end > duration + .01 || typeof c.text !== 'string' || !c.text.trim()) throw Error(`Overlapping/invalid caption cue ${i}`);
    previousCueEnd = c.end;
  }
  report.sourceAudioSha256 = sha(audioBytes); report.sourceTimelineSha256 = sha(timelineBytes); report.sourceCaptionsSha256 = sha(captionBytes);
  report.audio = inspectWav(audioBytes); report.expected.activeDurationSeconds = duration;
  if (Math.abs(report.audio.durationSeconds - duration) > .03) throw Error('WAV duration differs from the exact segment timeline');
  if (timeline.combinedAudioSha256 && timeline.combinedAudioSha256 !== report.sourceAudioSha256) throw Error('Narration hash differs from its synthesis timeline');
  report.captionAlignmentVerified = captions.alignmentVerified === true;
  report.withinSegmentWordAlignmentVerified = timeline.withinSegmentWordAlignmentVerified === true;
  report.segmentCount = timeline.segments.length; report.captionCount = captions.cues.length;
  const pageNumbers = [...new Set(timeline.segments.map(s => s.page))].sort((a, b) => a - b);
  const slides = new Map();
  for (const n of pageNumbers) {
    const file = path.join(work, 'slides', `page-${String(n).padStart(3, '0')}.png`), bytes = await fs.readFile(file), size = pngSize(bytes);
    if (size.width !== 1920 || size.height !== 1080) throw Error(`Expected a complete 1920x1080 source page: ${file}`);
    slides.set(n, {page: n, file, sha256: sha(bytes), ...size});
  }
  report.sourceSlides = [...slides.values()];
  const token = crypto.randomBytes(16).toString('hex'), prefix = '/' + token;
  server = http.createServer(async (req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) {res.writeHead(405); return res.end();}
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === prefix + '/') {
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'none'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"});
        return res.end(`<!doctype html><meta charset="utf-8"><title>Local course video assembly</title><style>body{margin:0;background:#071c2b}canvas{display:block}</style><canvas width="${width}" height="${height}"></canvas>`);
      }
      const m = new RegExp(`^${prefix}/slide-(\\d+)\\.png$`).exec(u.pathname);
      if (m && slides.has(Number(m[1]))) {
        const s = slides.get(Number(m[1])), bytes = await fs.readFile(s.file);
        if (sha(bytes) !== s.sha256) throw Error(`Source page ${s.page} changed during assembly`);
        servedSlides.add(s.page);
        res.writeHead(200, {'Content-Type': 'image/png', 'Content-Length': bytes.length, 'Cache-Control': 'no-store'});
        return res.end(req.method === 'HEAD' ? undefined : bytes);
      }
      if (u.pathname === prefix + '/audio.wav') return await serveFile(req, res, audioPath, 'audio/wav');
      if (u.pathname === prefix + '/video.mp4' && !preflightOnly) return await serveFile(req, res, outputPath, 'video/mp4');
      res.writeHead(404); res.end();
    } catch (e) {
      serverErrors.push(String(e.stack || e)); if (!res.headersSent) res.writeHead(500); res.end('Local source verification failed');
    }
  });
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const origin = `http://127.0.0.1:${server.address().port}`, baseUrl = origin + prefix;
  browser = await chromium.launch({executablePath: edge, headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']});
  report.browserVersion = browser.version();
  const context = await browser.newContext({viewport: {width, height}});
  await context.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === origin) return route.continue();
    unexpectedRequests.push(u.href); return route.abort();
  });
  const page = await context.newPage(); await page.goto(baseUrl + '/');
  // Installing this renderer once also lets validation render exact expected pages.
  report.layout = await page.evaluate(async ({baseUrl, timeline, cues, pageNumbers}) => {
    const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d', {alpha: false});
    const images = new Map();
    for (const n of pageNumbers) {
      const r = await fetch(`${baseUrl}/slide-${n}.png`, {cache: 'no-store'});
      if (!r.ok) throw Error(`Cannot preload source page ${n}`);
      images.set(n, await createImageBitmap(await r.blob()));
    }
    const font = '26px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    await document.fonts.load(font, '大学物理字幕'); await document.fonts.ready;
    const captionArea = {x: 180, y: 720, width: 1084, height: 80};
    const segments = new Intl.Segmenter('zh', {granularity: 'grapheme'});
    function wrap(text) {
      ctx.font = font;
      const out = [];
      for (const paragraph of text.replace(/\r/g, '').split('\n')) {
        let line = '';
        for (const {segment} of segments.segment(paragraph.trim())) {
          if (ctx.measureText(line + segment).width > captionArea.width) {
            if (!line) throw Error('An indivisible caption glyph exceeds the available width');
            out.push(line.trimEnd()); line = segment.trimStart();
          } else line += segment;
        }
        if (line.trim()) out.push(line.trim());
      }
      if (!out.length || out.length > 2) throw Error(`Caption needs ${out.length} lines; shorten the cue instead of shrinking its 26 px type: ${text}`);
      return out;
    }
    const cueLayouts = cues.map((c, i) => {
      const lines = wrap(c.text), baselines = lines.length === 1 ? [765] : [748, 780];
      const bounds = lines.map((s, j) => {
        const m = ctx.measureText(s), x = captionArea.x + captionArea.width / 2;
        return {text: s, x, baseline: baselines[j], left: x - m.width / 2, right: x + m.width / 2,
          top: baselines[j] - m.actualBoundingBoxAscent, bottom: baselines[j] + m.actualBoundingBoxDescent};
      });
      if (bounds.some(b => b.left < captionArea.x - .1 || b.right > 1264.1 || b.top < 724 || b.bottom > 794)) throw Error(`Caption ${i} exceeds its dedicated strip`);
      return {cue: i, start: c.start, end: c.end, lines, bounds};
    });
    function pageAt(t) {
      // The previous page remains during the 0.3 s inter-segment silence.
      let current = timeline.segments[0];
      for (const s of timeline.segments) {if (s.start <= t) current = s; else break;}
      return current;
    }
    function cueAt(t) {return cueLayouts.find(c => t >= c.start && t < c.end);}
    function draw(t) {
      const s = pageAt(t), c = cueAt(t);
      ctx.fillStyle = '#071c2b'; ctx.fillRect(0, 0, 1280, 800);
      ctx.drawImage(images.get(s.page), 0, 0, 1280, 720);
      // All disclosure/caption pixels stay below the original slide and footer.
      ctx.fillStyle = '#84aab5'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = '16px "Microsoft YaHei", sans-serif'; ctx.fillText('AI合成配音', 16, 784);
      if (c) {
        ctx.font = font; ctx.fillStyle = '#f4fafc'; ctx.textAlign = 'center';
        for (const b of c.bounds) ctx.fillText(b.text, b.x, b.baseline);
      }
      return {page: s.page, segmentId: s.id, cue: c?.cue ?? null};
    }
    window.lessonRenderer = {draw, pageAt, cueLayouts}; draw(0);
    const firstCueOfEachPage = pageNumbers.map(p => {
      const s = timeline.segments.find(s => s.page === p);
      const c = cueLayouts.find(c => c.end > s.start && c.start < s.end);
      const time = c ? Math.min(s.end - .01, (Math.max(c.start, s.start) + Math.min(c.end, s.end)) / 2) : (s.start + s.end) / 2;
      return {page: p, activeTime: time};
    });
    return {slideRectangle: [0, 0, 1280, 720], sourceSlideAspectRatioPreserved: true, sourceSlideCropped: false,
      captionArea, captionFontPx: 26, maximumLines: 2, cueLayouts,
      aiDisclosure: {text: 'AI合成配音', fontPx: 16, x: 16, baseline: 784, reservedWidth: 164},
      firstCueOfEachPage, noCaptionOrDisclosurePixelsInOriginalSlide: true,
      fontLoaded: document.fonts.check(font, '大学物理字幕')};
  }, {baseUrl, timeline, cues: captions.cues, pageNumbers});
  console.log(JSON.stringify({phase: 'preflight_passed', work, durationSeconds: duration, pages: pageNumbers.length, captionCues: captions.cues.length, dimensions: [width, height], preflightOnly}));

  if (preflightOnly) {
    report.passed = true; report.status = 'preflight_passed_not_encoded';
  } else {
    partialPath = outputPath + '.partial-' + crypto.randomBytes(8).toString('hex');
    encodedHandle = await fs.open(partialPath, 'wx');
    let receivedBytes = 0, receivedChunks = 0, chunkQueue = Promise.resolve(), chunkFailure;
    await page.exposeFunction('saveLessonChunk', b64 => {
      const bytes = Buffer.from(b64, 'base64');
      chunkQueue = chunkQueue.then(async () => {
        let offset = 0;
        while (offset < bytes.length) {
          const {bytesWritten} = await encodedHandle.write(bytes, offset, bytes.length - offset);
          if (!bytesWritten) throw Error('Could not append encoded video');
          offset += bytesWritten;
        }
        receivedBytes += bytes.length; receivedChunks++;
      }).catch(e => {chunkFailure = e; throw e;});
      return chunkQueue;
    });
    await page.exposeFunction('lessonProgress', p => console.log(JSON.stringify({phase: 'encoding', ...p})));
    const encodeStarted = Date.now();
    const encoding = await page.evaluate(async ({baseUrl, duration, fps, leadSeconds, tailSeconds}) => {
      const canvas = document.querySelector('canvas');
      let ac, stream, source, recorder, raf, pendingSaves = Promise.resolve(), saveFailure;
      try {
        const r = await fetch(baseUrl + '/audio.wav', {cache: 'no-store'});
        if (!r.ok) throw Error('Could not load narration');
        ac = new AudioContext({sampleRate: 48000});
        const decoded = await ac.decodeAudioData(await r.arrayBuffer());
        const destination = ac.createMediaStreamDestination();
        source = ac.createBufferSource(); source.buffer = decoded; source.connect(destination);
        stream = canvas.captureStream(fps); stream.addTrack(destination.stream.getAudioTracks()[0]);
        const requestedMime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'].find(x => MediaRecorder.isTypeSupported(x));
        if (!requestedMime) throw Error('This local Edge build lacks H.264/AAC MediaRecorder support');
        recorder = new MediaRecorder(stream, {mimeType: requestedMime, videoBitsPerSecond: 4500000, audioBitsPerSecond: 128000});
        let chunks = 0, bytes = 0, recorderFailure, sourceEnded = false;
        source.onended = () => {sourceEnded = true;};
        const stopped = new Promise((resolve, reject) => {
          recorder.ondataavailable = e => {
            if (!e.data.size) return;
            chunks++; bytes += e.data.size;
            pendingSaves = pendingSaves.then(async () => {
              const a = new Uint8Array(await e.data.arrayBuffer());
              let binary = ''; for (let i = 0; i < a.length; i += 8192) binary += String.fromCharCode(...a.subarray(i, i + 8192));
              await window.saveLessonChunk(btoa(binary));
            }).catch(e => {saveFailure = String(e); throw e;});
          };
          recorder.onstop = resolve;
          recorder.onerror = e => {recorderFailure = e.error?.message || 'MediaRecorder failed'; reject(Error(recorderFailure));};
        });
        await ac.resume(); const startAt = ac.currentTime + leadSeconds;
        const changes = []; let previousState, previousRaf, maxRafGapMs = 0, rafCount = 0, nextProgress = 0;
        recorder.start(1000); source.start(startAt);
        await new Promise((resolve, reject) => {
          const wallStarted = performance.now();
          function tick(now) {
            try {
              if (recorderFailure || saveFailure) throw Error(recorderFailure || saveFailure);
              if (now - wallStarted > (duration + tailSeconds + 30) * 1000) throw Error('Audio clock stopped advancing');
              if (previousRaf !== undefined) maxRafGapMs = Math.max(maxRafGapMs, now - previousRaf);
              previousRaf = now; rafCount++;
              const t = ac.currentTime - startAt;
              const state = window.lessonRenderer.draw(Math.max(0, Math.min(duration - .00001, t)));
              const key = `${state.page}:${state.segmentId}:${state.cue}`;
              if (key !== previousState) {changes.push({activeTime: t, ...state}); previousState = key;}
              if (t >= nextProgress) {window.lessonProgress({activeSeconds: +t.toFixed(2), durationSeconds: duration, page: state.page}).catch(() => {}); nextProgress += 15;}
              if (t >= duration + tailSeconds) {recorder.stop(); return resolve();}
              raf = requestAnimationFrame(tick);
            } catch (e) {if (recorder.state !== 'inactive') recorder.stop(); reject(e);}
          }
          raf = requestAnimationFrame(tick);
        });
        await stopped; await pendingSaves;
        if (saveFailure) throw Error(saveFailure);
        return {requestedMime, actualMime: recorder.mimeType, audioDecodedDurationSeconds: decoded.duration,
          audioSchedulingLeadSeconds: leadSeconds, audioContextSampleRate: ac.sampleRate, sourceEnded, chunks, bytes,
          rafCount, maxRafGapMs, pageAndCaptionPresentation: changes, frozenTailSeconds: tailSeconds,
          recordingMode: 'Real-time Canvas captureStream + WebAudio MediaStreamDestination; narration media clock drives page/caption changes'};
      } finally {
        if (raf) cancelAnimationFrame(raf);
        if (recorder && recorder.state !== 'inactive') recorder.stop();
        try {source?.stop();} catch {}
        for (const track of stream?.getTracks() || []) track.stop();
        if (ac && ac.state !== 'closed') await ac.close();
      }
    }, {baseUrl, duration, fps, leadSeconds, tailSeconds});
    await chunkQueue; if (chunkFailure) throw chunkFailure;
    await encodedHandle.sync(); await encodedHandle.close(); encodedHandle = undefined;
    if (encoding.bytes !== receivedBytes || encoding.chunks !== receivedChunks) throw Error('Encoded chunk transport was incomplete');
    report.encoding = encoding; report.encodingWallSeconds = (Date.now() - encodeStarted) / 1000;
    const videoBytes = await fs.readFile(partialPath); report.container = inspectMp4(videoBytes);
    if (!report.container.h264VideoTrack || !report.container.aacAudioTrack) throw Error('Output does not have both H.264 video and AAC audio tracks');
    // link() fails if a simultaneous job created the final name; rename() would overwrite.
    await fs.link(partialPath, outputPath); await fs.unlink(partialPath); partialPath = undefined;
    report.outputSha256 = sha(videoBytes); report.outputBytes = videoBytes.length;
    console.log(JSON.stringify({phase: 'decode_validation', bytes: videoBytes.length, pages: pageNumbers.length}));
    const targets = report.layout.firstCueOfEachPage.map(x => ({...x, kind: 'page_sample'}));
    for (const [i, s] of timeline.segments.entries()) {
      if (i > 0 && s.page !== timeline.segments[i - 1].page) targets.push({page: s.page, activeTime: s.start + Math.min(.2, (s.end - s.start) / 4), kind: 'after_page_change'});
    }
    const decoded = await page.evaluate(async ({baseUrl, targets, leadSeconds, duration}) => {
      const video = document.createElement('video'); video.muted = true; video.preload = 'auto'; video.playsInline = true;
      const event = (name, action) => new Promise((resolve, reject) => {
        const timer = setTimeout(() => {cleanup(); reject(Error(`Video ${name} timed out`));}, 20000);
        const good = () => {cleanup(); resolve();}, bad = () => {cleanup(); reject(Error(`MP4 decode error ${video.error?.code}`));};
        function cleanup() {clearTimeout(timer); video.removeEventListener(name, good); video.removeEventListener('error', bad);}
        video.addEventListener(name, good, {once: true}); video.addEventListener('error', bad, {once: true}); action();
      });
      await event('loadeddata', () => {video.src = baseUrl + '/video.mp4'; video.load();});
      const metadata = {durationSeconds: video.duration, width: video.videoWidth, height: video.videoHeight};
      if (video.videoWidth !== 1280 || video.videoHeight !== 800) throw Error('Decoded MP4 has the wrong dimensions');
      const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 800;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      const expected = document.querySelector('canvas').getContext('2d', {willReadFrequently: true});
      const samples = [];
      function difference(a, b, stride, fromY, toY) {
        let sum = 0, count = 0;
        for (let y = fromY; y < toY; y += stride) for (let x = 0; x < 1280; x += stride) {
          const i = (y * 1280 + x) * 4;
          for (let c = 0; c < 3; c++) {sum += Math.abs(a[i + c] - b[i + c]); count++;}
        }
        return sum / count;
      }
      for (const target of targets) {
        const t = Math.min(target.activeTime + leadSeconds, video.duration - .06);
        await event('seeked', () => {video.currentTime = t;});
        ctx.drawImage(video, 0, 0); window.lessonRenderer.draw(target.activeTime);
        const actual = ctx.getImageData(0, 0, 1280, 800).data, reference = expected.getImageData(0, 0, 1280, 800).data;
        samples.push({...target, requestedVideoTime: t, seekTime: video.currentTime,
          slideMeanAbsoluteError: difference(actual, reference, 4, 0, 720),
          originalFooterMeanAbsoluteError: difference(actual, reference, 2, 660, 720),
          captionStripMeanAbsoluteError: difference(actual, reference, 2, 720, 800), pngDataUrl: canvas.toDataURL('image/png')});
      }
      await event('seeked', () => {video.currentTime = Math.max(.05, Math.min(video.duration - .08, duration + leadSeconds + .1));});
      ctx.drawImage(video, 0, 0);
      const tailPng = canvas.toDataURL('image/png');
      video.removeAttribute('src'); video.load();
      return {metadata, samples, tailPng};
    }, {baseUrl, targets, leadSeconds, duration});
    await fs.mkdir(reviewDir, {recursive: true});
    for (const [i, s] of decoded.samples.entries()) {
      const file = path.join(reviewDir, `${String(i + 1).padStart(2, '0')}_page-${String(s.page).padStart(3, '0')}_${s.kind}_${s.activeTime.toFixed(2)}s.png`);
      await fs.writeFile(file, Buffer.from(s.pngDataUrl.split(',')[1], 'base64'), {flag: 'wx'});
      delete s.pngDataUrl; s.file = file;
    }
    const tailFile = path.join(reviewDir, 'tail.png'); await fs.writeFile(tailFile, Buffer.from(decoded.tailPng.split(',')[1], 'base64'), {flag: 'wx'});
    delete decoded.tailPng; decoded.tailFile = tailFile; report.decodeVerification = decoded;
    report.audioTrackVerification = await page.evaluate(async ({baseUrl, duration}) => {
      const decoder = new OfflineAudioContext(2, 1, 48000);
      const [wav, mp4] = await Promise.all(['/audio.wav', '/video.mp4'].map(async suffix => {
        const r = await fetch(baseUrl + suffix, {cache: 'no-store'}); if (!r.ok) throw Error(`Cannot decode ${suffix}`);
        return decoder.decodeAudioData(await r.arrayBuffer());
      }));
      const mono = b => {
        const out = new Float32Array(b.length);
        for (let c = 0; c < b.numberOfChannels; c++) {const a = b.getChannelData(c); for (let i = 0; i < a.length; i++) out[i] += a[i] / b.numberOfChannels;}
        return out;
      };
      const a = mono(wav), b = mono(mp4), sr = wav.sampleRate;
      // Multiple windows check for dropped/repeated speech or clock drift far from the start.
      const anchors = [...new Set([.4, duration * .25, duration * .5, duration * .75, Math.max(.4, duration - 7)].map(x => Math.min(Math.max(.1, x), Math.max(.1, duration - 1))))];
      const windows = anchors.map(at => ({start: Math.floor(at * sr), end: Math.min(a.length, Math.floor((at + 6) * sr))}));
      const corr = (w, lag) => {
        let aa = 0, bb = 0, ab = 0;
        for (let i = w.start; i < w.end; i += 16) {const j = i + lag; if (j < 0 || j >= b.length) continue; aa += a[i] * a[i]; bb += b[j] * b[j]; ab += a[i] * b[j];}
        return ab / Math.sqrt(aa * bb || 1e-30);
      };
      const matches = windows.map(w => {
        let best = -1, bestLag = 0;
        for (let lag = Math.round(-.05 * sr); lag <= Math.round(.4 * sr); lag += 48) {const c = corr(w, lag); if (c > best) {best = c; bestLag = lag;}}
        const coarse = bestLag;
        for (let lag = coarse - 48; lag <= coarse + 48; lag++) {const c = corr(w, lag); if (c > best) {best = c; bestLag = lag;}}
        return {referenceStartSeconds: w.start / sr, referenceEndSeconds: w.end / sr, correlation: best, audioLeadSeconds: bestLag / sr};
      });
      let sum = 0, peak = 0; for (const x of b) {sum += x * x; peak = Math.max(peak, Math.abs(x));}
      return {decodedDurationSeconds: mp4.duration, sampleRate: mp4.sampleRate, channels: mp4.numberOfChannels,
        rmsDbfs: 20 * Math.log10(Math.sqrt(sum / b.length) || 1e-12), peakDbfs: 20 * Math.log10(peak || 1e-12),
        windows: matches, minimumCorrelation: Math.min(...matches.map(x => x.correlation)),
        maximumLeadDriftSeconds: Math.max(...matches.map(x => x.audioLeadSeconds)) - Math.min(...matches.map(x => x.audioLeadSeconds)),
        method: 'Local decoding and normalized AAC/source waveform cross-correlation at several positions; no ASR/listening claim.'};
    }, {baseUrl, duration});
    const originalAudioUnchanged = sha(await fs.readFile(audioPath)) === report.sourceAudioSha256;
    const originalTimelineUnchanged = sha(await fs.readFile(timelinePath)) === report.sourceTimelineSha256;
    const originalCaptionsUnchanged = sha(await fs.readFile(captionsPath)) === report.sourceCaptionsSha256;
    const originalSlidesUnchanged = (await Promise.all([...slides.values()].map(async s => sha(await fs.readFile(s.file)) === s.sha256))).every(Boolean);
    const presentation = report.encoding.pageAndCaptionPresentation;
    const pageTransitions = timeline.segments.filter((s, i, all) => i === 0 || s.page !== all[i - 1].page).map(s => {
      // The first page is intentionally present in the 60 ms audio pre-roll.
      // Do not mistake its first later caption change for its page onset.
      const actual = presentation.find(x => x.page === s.page && x.segmentId === s.id && x.activeTime >= s.start - (s.start === 0 ? leadSeconds + .025 : .05));
      const effective = actual ? (s.start === 0 && actual.activeTime < 0 ? 0 : actual.activeTime) : null;
      return {page: s.page, segmentId: s.id, planned: s.start, actual: effective, recordedActiveTime:actual?.activeTime??null, differenceSeconds: effective === null ? null : effective - s.start};
    });
    report.pageTransitions = pageTransitions;
    report.checks = {
      h264AndAacTracks: report.container.h264VideoTrack && report.container.aacAudioTrack,
      dimensions: decoded.metadata.width === width && decoded.metadata.height === height,
      duration: Number.isFinite(decoded.metadata.durationSeconds) && Math.abs(decoded.metadata.durationSeconds - (duration + leadSeconds + tailSeconds)) < .8,
      allPagesSeekDecoded: new Set(decoded.samples.map(x => x.page)).size === slides.size,
      originalPageAndFooterPreserved: decoded.samples.every(x => x.slideMeanAbsoluteError < 8 && x.originalFooterMeanAbsoluteError < 10),
      captionStripMatchesRenderer: decoded.samples.every(x => x.captionStripMeanAbsoluteError < 12),
      captionsFitSeparate80pxStrip: report.layout.cueLayouts.every(x => x.lines.length <= 2 && x.bounds.every(b => b.top >= 724 && b.bottom <= 794)),
      sourceIntegrity: originalAudioUnchanged && originalTimelineUnchanged && originalCaptionsUnchanged && originalSlidesUnchanged && servedSlides.size === slides.size && !serverErrors.length,
      localOnly: !unexpectedRequests.length,
      pageTransitionTiming: pageTransitions.every(x => x.actual !== null && Math.abs(x.differenceSeconds) < .15),
      narrationEnded: encoding.sourceEnded,
      approvedAudioTrack: report.audioTrackVerification.minimumCorrelation > .8 && report.audioTrackVerification.maximumLeadDriftSeconds < .03 && report.audioTrackVerification.decodedDurationSeconds >= duration - .1,
    };
    report.passed = Object.values(report.checks).every(Boolean);
    report.status = report.passed ? 'automated_checks_passed_pending_visual_and_listening_review' : 'automated_check_failed';
  }
  report.localServerErrors = serverErrors; report.unexpectedNetworkRequests = unexpectedRequests;
  report.limitations = 'Real-time recording: requested 24 fps does not establish the exact encoded frame count. Full original slide images are static except for page changes. Captions follow supplied cue timing; semantic word alignment remains unverified unless separately checked. AAC waveform comparison does not verify pronunciation, voice identity, or listening quality. Decoded page samples and subtitle layout still require visual review. Classroom activities/waits are not expanded to 90 minutes.';
  report.finishedAt = new Date().toISOString();
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
  console.log(JSON.stringify({status: report.status, passed: report.passed, output: preflightOnly ? undefined : outputPath, report: reportPath, checks: report.checks}));
  if (!report.passed) process.exitCode = 2;
} catch (e) {
  report.status = 'failed'; report.error = String(e.stack || e); report.localServerErrors = serverErrors; report.unexpectedNetworkRequests = unexpectedRequests;
  report.finishedAt = new Date().toISOString(); if (partialPath) report.partialOutputRetainedForDiagnosis = partialPath;
  try {await fs.writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});} catch {}
  console.error(report.error); process.exitCode = 1;
} finally {
  try {await encodedHandle?.close();} catch {}
  if (browser) await browser.close();
  if (server) await new Promise(resolve => {server.close(resolve); server.closeAllConnections();});
}

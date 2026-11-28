// Recoverable, faster-than-real-time local lecture-video assembly.
// No TTS, cloud service, or source-courseware edits. All overlays live in an
// EXTRA 80 px strip; an explicit media rectangle replaces only its poster.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';

const VERSION = 'full-lesson-ffmpeg-v1';
const require = createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__full_mux__.cjs');
const {chromium} = require('playwright');
const sharp = require('sharp');
const argv = process.argv.slice(2);
if (argv.includes('--help')) {
  console.log('node tools/mux_physics_full_lesson_video.mjs <work> [--preflight-only] [--verify-only]\nInputs: script.json, narration.wav, timeline.json, captions.json, slides/page-NNN.png, optional media_manifest.json\nOutputs: lesson-full.mp4, full_video_report.json, decoded_review_full/, encode_full/ (recoverable private page clips)\nOptional PHYSICS_FFMPEG and PHYSICS_FFPROBE environment variables select explicit binaries. Existing nonmatching media is never overwritten.');
  process.exit(0);
}
if (argv.some(x => x.startsWith('--') && !['--preflight-only', '--verify-only'].includes(x))) throw Error('Unknown option');
const dirs = argv.filter(x => !x.startsWith('--'));
if (dirs.length !== 1) throw Error('Pass exactly one work directory');
const work = path.resolve(dirs[0]), cache = path.join(work, 'encode_full');
const reviewDir = path.join(work, 'decoded_review_full');
const output = path.join(work, 'lesson-full.mp4');
const preflight = argv.includes('--preflight-only'), verifyOnly = argv.includes('--verify-only');
const reportPath = path.join(work, preflight ? 'full_video_preflight_report.json' : 'full_video_report.json');
const defaultBin = path.resolve('tmp/physics_full_video_encoder_20261023/bin/ffmpeg-9.0.2-essentials_build/bin');
const ffmpeg = process.env.PHYSICS_FFMPEG || path.join(defaultBin, 'ffmpeg.exe');
const ffprobe = process.env.PHYSICS_FFPROBE || path.join(defaultBin, 'ffprobe.exe');
const W = 1280, H = 800, SH = 720, FPS = 24, tailSeconds = .3;
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const exists = async file => {try {await fs.access(file); return true;} catch (e) {if (e.code === 'ENOENT') return false; throw e;}};
const safeJson = async (file, obj) => {
  const tmp = file + '.writing-' + crypto.randomBytes(6).toString('hex');
  await fs.writeFile(tmp, JSON.stringify(obj, null, 2) + '\n', {flag: 'wx'});
  await fs.rename(tmp, file);
};
function run(exe, args, {maxBytes = 20 * 1024 * 1024, label = path.basename(exe), progress = false} = {}) {
  return new Promise((resolve, reject) => {
    const cp = spawn(exe, args, {windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']});
    const out = [], err = []; let outSize = 0, errSize = 0, last = Date.now();
    cp.stdout.on('data', b => {
      outSize += b.length;
      if (outSize > maxBytes) {cp.kill(); return reject(Error(`${label}: stdout limit exceeded`));}
      out.push(b);
      if (progress && Date.now() - last > 15000) {console.log(JSON.stringify({phase: label, progress: String(b).trim().slice(-180)})); last = Date.now();}
    });
    cp.stderr.on('data', b => {err.push(b); errSize += b.length; if (errSize > 200000) {err.shift(); errSize -= 200000;}});
    cp.once('error', reject);
    cp.once('close', code => code === 0 ? resolve(Buffer.concat(out)) : reject(Error(`${label} failed (${code}): ${Buffer.concat(err).toString().slice(-12000)}`)));
  });
}
async function probe(file, count = false) {
  return JSON.parse(await run(ffprobe, ['-v', 'error', ...(count ? ['-count_frames'] : []), '-show_streams', '-show_format', '-of', 'json', file]));
}
function wavInfo(b) {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw Error('Expected RIFF WAV');
  let fmt, data;
  for (let p = 12; p + 8 <= b.length;) {
    const n = b.readUInt32LE(p + 4), kind = b.toString('ascii', p, p + 4);
    if (p + 8 + n > b.length) throw Error('Truncated WAV');
    if (kind === 'fmt ') fmt = {format: b.readUInt16LE(p + 8), channels: b.readUInt16LE(p + 10), sampleRate: b.readUInt32LE(p + 12), byteRate: b.readUInt32LE(p + 16), bits: b.readUInt16LE(p + 22)};
    if (kind === 'data') data = {offset: p + 8, bytes: n};
    p += 8 + n + (n & 1);
  }
  if (!fmt || !data || fmt.format !== 1 || fmt.channels !== 1 || fmt.bits !== 16) throw Error('Expected mono PCM16 narration WAV');
  return {...fmt, ...data, duration: data.bytes / fmt.byteRate};
}
function validateTimeline(t, cues, scope) {
  if (!Number.isFinite(t.durationSeconds) || t.durationSeconds < 1 || t.durationSeconds > 7200 || !t.segments?.length) throw Error('Invalid timeline');
  let last = 0, lastPage = 0; const ids = new Set();
  for (const s of t.segments) {
    if (!s.id || ids.has(s.id) || !Number.isInteger(s.page) || s.page < lastPage || !Number.isFinite(s.start) || !Number.isFinite(s.end) || s.start < last - 1e-5 || s.end <= s.start || s.end > t.durationSeconds + .01) throw Error(`Invalid timeline segment ${s.id}`);
    ids.add(s.id); last = s.end; lastPage = s.page;
  }
  if (Math.abs(t.segments[0].start) > .01 || Math.abs(last - t.durationSeconds) > .01) throw Error('Timeline does not span narration');
  const pages = [...new Set(t.segments.map(s => s.page))];
  if (scope && JSON.stringify(scope) !== JSON.stringify(pages)) throw Error('scopePages and actual timeline page order differ');
  if (!cues?.length) throw Error('No captions');
  last = 0;
  for (const c of cues) {
    if (!Number.isFinite(c.start) || !Number.isFinite(c.end) || c.start < last - 1e-5 || c.end <= c.start || c.end > t.durationSeconds + .01 || !c.text?.trim()) throw Error('Invalid/overlapping captions');
    const s = t.segments.find(s => s.id === c.segmentId);
    if (!s || c.page !== s.page || c.start < s.start - .01 || c.end > s.end + .01) throw Error('Caption crossed its source segment/page');
    last = c.end;
  }
  return pages;
}
function concatQuote(s) {return "'" + s.replaceAll('\\', '/').replaceAll("'", "'\\''") + "'";}
function mae(a, b, {rect, exclude} = {}) {
  const r = rect || {x: 0, y: 0, width: W, height: SH}; let sum = 0, n = 0;
  for (let y = Math.ceil(r.y); y < r.y + r.height; y += 3) for (let x = Math.ceil(r.x); x < r.x + r.width; x += 3) {
    if (exclude && x >= exclude.x - 2 && x < exclude.x + exclude.width + 2 && y >= exclude.y - 2 && y < exclude.y + exclude.height + 2) continue;
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) {sum += Math.abs(a[i + c] - b[i + c]); n++;}
  }
  return sum / Math.max(1, n);
}
async function decodeFrame(file, time) {
  return await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-ss', String(time), '-i', file, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'], {maxBytes: 8e6});
}
async function rawRgb(b) {return await sharp(b).removeAlpha().raw().toBuffer();}

const report = {version: VERSION, startedAt: new Date().toISOString(), work, output, remoteTtsCalled: false, remoteUploadPerformed: false, originalCoursewareModified: false, pronunciationVerified: false, semanticWordAlignmentVerified: false};
let browser;
try {
  await Promise.all([fs.access(ffmpeg), fs.access(ffprobe)]);
  const version = String(await run(ffmpeg, ['-version'])).split(/\r?\n/)[0];
  report.encoder = {path: ffmpeg, version, sha256: hash(await fs.readFile(ffmpeg)), officialDownloadPage: 'https://ffmpeg.org/download.html', buildSource: 'https://www.gyan.dev/ffmpeg/builds/'};
  const [specBytes, timelineBytes, captionBytes, narrationBytes] = await Promise.all(['script.json', 'timeline.json', 'captions.json', 'narration.wav'].map(n => fs.readFile(path.join(work, n))));
  const spec = JSON.parse(specBytes), timeline = JSON.parse(timelineBytes), captions = JSON.parse(captionBytes);
  const pages = validateTimeline(timeline, captions.cues, spec.scopePages), audio = wavInfo(narrationBytes);
  if (Math.abs(audio.duration - timeline.durationSeconds) > .03 || (timeline.combinedAudioSha256 && timeline.combinedAudioSha256 !== hash(narrationBytes))) throw Error('Narration hash/duration differs from timeline');
  const manifestPath = path.join(work, 'media_manifest.json');
  const manifestBytes = await exists(manifestPath) ? await fs.readFile(manifestPath) : Buffer.from('{"media":[]}');
  const manifest = JSON.parse(manifestBytes), media = new Map();
  if (manifest.coordinateSpace && (manifest.coordinateSpace.width !== W || manifest.coordinateSpace.height !== SH)) throw Error('media_manifest coordinateSpace must be 1280×720');
  for (const m of manifest.media || []) {
    const r = m.rect;
    if (!pages.includes(m.page) || media.has(m.page) || !path.isAbsolute(m.file) || !r || [r.x, r.y, r.width, r.height].some(x => !Number.isFinite(x)) || r.x < 0 || r.y < 0 || r.width < 10 || r.height < 10 || r.x + r.width > W || r.y + r.height > SH || m.muted === false) throw Error('Invalid/duplicate media rectangle or file');
    const bytes = await fs.readFile(m.file), p = await probe(m.file);
    if (m.sourceSha256 && m.sourceSha256 !== hash(bytes)) throw Error('Media hash changed');
    if (!p.streams.some(s => s.codec_type === 'video') || Number(p.format.duration) < .5) throw Error('Invalid media movie');
    const rect = {x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height)};
    const sourceSamples = [];
    for (const t of [.1, .37, .71]) sourceSamples.push(await sharp(await decodeFrame(m.file, Number(p.format.duration) * t)).resize(160, 90).removeAlpha().raw().toBuffer());
    const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    const sourceMotionMae = Math.max(difference(sourceSamples[0], sourceSamples[1]), difference(sourceSamples[0], sourceSamples[2]));
    if (sourceMotionMae < .05) throw Error('Media appears static at three sampled phases');
    media.set(m.page, {...m, rect, sha256: hash(bytes), duration: Number(p.format.duration), sourceMotionMae});
  }
  const slides = [];
  for (const n of pages) {
    const file = path.join(work, 'slides', `page-${String(n).padStart(3, '0')}.png`), bytes = await fs.readFile(file), meta = await sharp(bytes).metadata();
    if (meta.width !== 1920 || meta.height !== 1080) throw Error(`Source page ${n} is not full 1920×1080`);
    slides.push({page: n, file, sha256: hash(bytes)});
  }
  const totalFrames = Math.ceil((timeline.durationSeconds + tailSeconds) * FPS);
  const intervals = pages.map((n, i) => {
    const start = timeline.segments.find(s => s.page === n).start;
    const end = i + 1 < pages.length ? timeline.segments.find(s => s.page === pages[i + 1]).start : totalFrames / FPS;
    return {page: n, start, end, firstFrame: Math.ceil(start * FPS - 1e-7), endFrame: i + 1 < pages.length ? Math.ceil(end * FPS - 1e-7) : totalFrames};
  });
  report.sourceHashes = {script: hash(specBytes), timeline: hash(timelineBytes), captions: hash(captionBytes), narration: hash(narrationBytes), manifest: hash(manifestBytes)};
  report.sourceSlides = slides; report.sourceMedia = [...media.values()];
  report.scopePages = pages; report.expected = {width: W, height: H, fps: FPS, narrationDuration: timeline.durationSeconds, duration: totalFrames / FPS, totalFrames, tailSeconds, slideRectangle: [0, 0, W, SH], captionRectangle: [0, SH, W, H - SH]};
  const fingerprint = hash(Buffer.from(JSON.stringify({version: VERSION, encoder: report.encoder.sha256, sources: report.sourceHashes, slides, media: [...media.values()], intervals})));
  await fs.mkdir(cache, {recursive: true});
  const statePath = path.join(cache, 'state.json');
  let state = await exists(statePath) ? await readJson(statePath) : {fingerprint, createdAt: new Date().toISOString(), pages: {}};
  if (state.fingerprint !== fingerprint) throw Error('Input changed after partial encoding; use a fresh private work directory, do not silently replace cached media');
  await safeJson(statePath, state);
  browser = await chromium.launch({executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--disable-background-networking', '--no-first-run']});
  const page = await browser.newPage({viewport: {width: W, height: H}});
  const networkRequests = [];
  await page.route('**/*', r => {if (!r.request().url().startsWith('data:')) networkRequests.push(r.request().url()); return r.abort();});
  await page.setContent('<meta charset="utf-8"><canvas width="1280" height="800"></canvas>');
  report.layout = await page.evaluate(async cues => {
    const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d', {alpha: false});
    const font = '26px "Microsoft YaHei", sans-serif';
    await document.fonts.load(font, '大学物理字幕'); await document.fonts.ready;
    ctx.font = font;
    const layouts = cues.map((c, i) => {
      const lines = [];
      for (const paragraph of c.text.replaceAll('\r', '').split('\n')) {
        let line = '';
        for (const ch of paragraph.trim()) {
          if (ctx.measureText(line + ch).width > 1084) {lines.push(line); line = ch;} else line += ch;
        }
        if (line) lines.push(line);
      }
      if (!lines.length || lines.length > 2) throw Error(`Caption ${i} does not fit at 26 px`);
      const baselines = lines.length === 1 ? [765] : [748, 780];
      const bounds = lines.map((text, j) => {
        const m = ctx.measureText(text);
        return {text, x: 722, baseline: baselines[j], left: 722 - m.width / 2, right: 722 + m.width / 2, top: baselines[j] - m.actualBoundingBoxAscent, bottom: baselines[j] + m.actualBoundingBoxDescent};
      });
      if (bounds.some(b => b.left < 180 || b.right > 1264 || b.top < 724 || b.bottom > 794)) throw Error(`Caption ${i} escaped the reserved strip`);
      return {cue: i, start: c.start, end: c.end, lines, bounds};
    });
    window.renderer = {canvas, ctx, layouts, font};
    return {captionFontPx: 26, maximumLines: 2, captionArea: {x: 180, y: 720, width: 1084, height: 80}, cueLayouts: layouts, noCaptionPixelsInSourceSlide: true, sourceSlideCropped: false, fontLoaded: document.fonts.check(font, '大学物理字幕')};
  }, captions.cues);
  if (networkRequests.length) throw Error('Unexpected browser network request');
  console.log(JSON.stringify({phase: 'preflight_passed', pages: pages.length, duration: timeline.durationSeconds, media: media.size, fingerprint}));
  if (preflight) {
    report.passed = true; report.status = 'preflight_passed_not_encoded';
    await safeJson(reportPath, report); process.exitCode = 0;
  } else {
    const outputExists = await exists(output);
    if (outputExists && (!state.outputSha256 || hash(await fs.readFile(output)) !== state.outputSha256)) throw Error('An existing final video has no matching encoding receipt; refusing overwrite');
    if (verifyOnly && !outputExists) throw Error('No final video to verify');
    const encodeStarted = Date.now();
    for (const interval of intervals) {
      const n = interval.page, pdir = path.join(cache, `page-${String(n).padStart(3, '0')}`), clip = path.join(pdir, 'page.mp4');
      const prior = state.pages[n];
      if (prior?.complete) {
        if (hash(await fs.readFile(clip)) !== prior.sha256) throw Error(`Cached page ${n} video changed`);
        continue;
      }
      if (outputExists || verifyOnly) throw Error(`Final video exists without completed page ${n} cache`);
      await fs.mkdir(pdir, {recursive: true});
      const slide = slides.find(s => s.page === n), sourceDataUrl = 'data:image/png;base64,' + (await fs.readFile(slide.file)).toString('base64');
      await page.evaluate(async src => {
        const img = new Image(); img.src = src; await img.decode(); window.renderer.image = img;
      }, sourceDataUrl);
      const boundaries = new Set([interval.firstFrame, interval.endFrame]);
      for (const c of captions.cues) if (c.page === n) {
        for (const f of [Math.ceil(c.start * FPS - 1e-7), Math.ceil(c.end * FPS - 1e-7)]) if (f > interval.firstFrame && f < interval.endFrame) boundaries.add(f);
      }
      const marks = [...boundaries].sort((a, b) => a - b), frames = [], rendered = new Map();
      for (let i = 0; i < marks.length - 1; i++) {
        const from = marks[i], to = marks[i + 1], at = from / FPS + 1e-7;
        const cue = captions.cues.findIndex(c => c.page === n && c.start <= at && c.end > at);
        let image = rendered.get(cue);
        if (!image) {
          image = path.join(pdir, cue < 0 ? 'caption-none.png' : `caption-${String(cue).padStart(4, '0')}.png`);
          const data = await page.evaluate(cue => {
            const {canvas, ctx, image, layouts, font} = window.renderer;
            ctx.fillStyle = '#071c2b'; ctx.fillRect(0, 0, 1280, 800); ctx.drawImage(image, 0, 0, 1280, 720);
            ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillStyle = '#84aab5'; ctx.font = '16px "Microsoft YaHei", sans-serif'; ctx.fillText('AI合成配音', 16, 784);
            if (cue >= 0) {ctx.fillStyle = '#f4fafc'; ctx.textAlign = 'center'; ctx.font = font; for (const b of layouts[cue].bounds) ctx.fillText(b.text, b.x, b.baseline);}
            return canvas.toDataURL('image/png').split(',')[1];
          }, cue);
          const bytes = Buffer.from(data, 'base64');
          if (await exists(image)) {if (hash(await fs.readFile(image)) !== hash(bytes)) throw Error('Caption-render cache differs');} else await fs.writeFile(image, bytes, {flag: 'wx'});
          rendered.set(cue, image);
        }
        frames.push({fromFrame: from, endFrame: to, cue, image});
      }
      let list = 'ffconcat version 1.0\n';
      for (const f of frames) list += `file ${concatQuote(f.image)}\noption framerate ${FPS}\nduration ${((f.endFrame - f.fromFrame) / FPS).toFixed(9)}\n`;
      list += `file ${concatQuote(frames.at(-1).image)}\noption framerate ${FPS}\n`;
      const listFile = path.join(pdir, 'frames.ffconcat'); await fs.writeFile(listFile, list);
      const partial = path.join(pdir, 'page.encoding.mp4');
      if (await exists(clip)) throw Error(`Unreceipted page clip ${n}; retain for diagnosis and use a fresh work directory`);
      const m = media.get(n);
      let args = ['-hide_banner', '-loglevel', 'warning', '-nostdin', '-y', '-threads', '2', '-filter_complex_threads', '1', '-f', 'concat', '-safe', '0', '-i', listFile];
      if (m) {
        const r = m.rect;
        args.push(...(m.loop === false ? [] : ['-stream_loop', '-1']), '-i', m.file,
          '-filter_complex', `[0:v]fps=${FPS},setpts=PTS-STARTPTS[base];[1:v]fps=${FPS},scale=${r.width}:${r.height}:force_original_aspect_ratio=decrease,pad=${r.width}:${r.height}:(ow-iw)/2:(oh-ih)/2:color=0x071c2b,setsar=1,setpts=PTS-STARTPTS[movie];[base][movie]overlay=${r.x}:${r.y}:eof_action=repeat:shortest=0,format=yuv420p[v]`, '-map', '[v]');
      } else args.push('-vf', `fps=${FPS},setsar=1,format=yuv420p`);
      args.push('-an', '-frames:v', String(interval.endFrame - interval.firstFrame), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-threads', '4', '-profile:v', 'high', '-level:v', '4.0', '-g', '96', '-keyint_min', '24', '-pix_fmt', 'yuv420p', '-video_track_timescale', '12288', '-fps_mode', 'cfr', '-movflags', '+faststart', '-progress', 'pipe:1', partial);
      await run(ffmpeg, args, {label: `encode_page_${n}`, progress: true});
      const meta = await probe(partial, true), v = meta.streams.find(s => s.codec_type === 'video');
      if (!v || v.codec_name !== 'h264' || v.width !== W || v.height !== H || Number(v.nb_read_frames) !== interval.endFrame - interval.firstFrame) throw Error(`Page ${n} encoded incorrectly`);
      await fs.link(partial, clip); await fs.unlink(partial);
      state.pages[n] = {complete: true, file: clip, sha256: hash(await fs.readFile(clip)), frameCount: Number(v.nb_read_frames), interval, frames, media: m || null};
      await safeJson(statePath, state);
      console.log(JSON.stringify({phase: 'page_complete', page: n, seconds: (interval.endFrame - interval.firstFrame) / FPS, mediaPlayed: !!m}));
    }
    await browser.close(); browser = undefined;
    if (!outputExists) {
      const listFile = path.join(cache, 'pages.ffconcat');
      await fs.writeFile(listFile, 'ffconcat version 1.0\n' + intervals.map(p => `file ${concatQuote(state.pages[p.page].file)}\n`).join(''));
      const partial = path.join(cache, 'lesson-full.encoding.mp4');
      await run(ffmpeg, ['-hide_banner', '-loglevel', 'warning', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-i', path.join(work, 'narration.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '1', '-af', 'apad', '-t', String(totalFrames / FPS), '-movflags', '+faststart', partial]);
      state.outputSha256 = hash(await fs.readFile(partial)); state.outputBytes = (await fs.stat(partial)).size;
      await safeJson(statePath, state);
      await fs.link(partial, output); await fs.unlink(partial);
    }
    report.encodingWallSeconds = (Date.now() - encodeStarted) / 1000;
    report.outputSha256 = hash(await fs.readFile(output)); report.outputBytes = (await fs.stat(output)).size;
    const metadata = await probe(output, true), video = metadata.streams.find(s => s.codec_type === 'video'), sound = metadata.streams.find(s => s.codec_type === 'audio');
    report.container = {duration: Number(metadata.format.duration), video, audio: sound};
    await fs.mkdir(reviewDir, {recursive: true});
    report.decodeVerification = [];
    for (const interval of intervals) {
      const record = state.pages[interval.page], samples = [record.frames[Math.min(1, record.frames.length - 1)], record.frames.at(-1)];
      for (const [sampleNo, f] of samples.entries()) {
        const at = Math.min((f.fromFrame + Math.max(0, Math.floor((f.endFrame - f.fromFrame) / 2))) / FPS, totalFrames / FPS - 1 / FPS);
        const png = await decodeFrame(output, at), actual = await rawRgb(png), expected = await rawRgb(await fs.readFile(f.image)), m = media.get(interval.page);
        const file = path.join(reviewDir, `page-${String(interval.page).padStart(3, '0')}-${sampleNo + 1}.png`);
        await fs.writeFile(file, png);
        report.decodeVerification.push({page: interval.page, at, file, cue: f.cue, originalPageMae: mae(actual, expected, {exclude: m?.rect}), footerMae: mae(actual, expected, {rect: {x: 0, y: 660, width: W, height: 60}, exclude: m?.rect}), captionMae: mae(actual, expected, {rect: {x: 0, y: 720, width: W, height: 80}})});
      }
    }
    report.mediaVerification = [];
    for (const m of media.values()) {
      const interval = intervals.find(p => p.page === m.page), length = (interval.endFrame - interval.firstFrame) / FPS;
      const times = [.1, .37, .71].map(x => interval.firstFrame / FPS + Math.min(length - 1 / FPS, m.duration * x));
      const samples = [];
      for (const t of times) samples.push(await rawRgb(await decodeFrame(output, t)));
      const differences = [mae(samples[0], samples[1], {rect: m.rect}), mae(samples[0], samples[2], {rect: m.rect})];
      report.mediaVerification.push({page: m.page, rect: m.rect, sampleTimes: times, outputMotionMae: Math.max(...differences), sourceMotionMae: m.sourceMotionMae, sourceSha256: m.sha256, actualFramesNotPosterOnly: Math.max(...differences) > .05});
    }
    const anchors = [...new Set([.4, timeline.durationSeconds * .25, timeline.durationSeconds * .5, timeline.durationSeconds * .75, Math.max(.4, timeline.durationSeconds - 7)].map(x => Math.max(.1, Math.min(x, timeline.durationSeconds - 1))))];
    const matches = [];
    for (const at of anchors) {
      const from = Math.max(0, at - .15), length = Math.min(6.3, audio.duration - from);
      const pcm = await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-ss', String(from), '-i', output, '-t', String(length + .15), '-map', '0:a:0', '-ar', String(audio.sampleRate), '-ac', '1', '-f', 's16le', 'pipe:1']);
      const start = Math.round(from * audio.sampleRate), end = Math.min(audio.bytes / 2, start + Math.floor(length * audio.sampleRate));
      const correlation = lag => {
        let aa = 0, bb = 0, ab = 0;
        for (let i = 0; i < end - start; i += 8) {
          const j = i + lag; if (j < 0 || 2 * j + 2 > pcm.length) continue;
          const a = narrationBytes.readInt16LE(audio.offset + (start + i) * 2), b = pcm.readInt16LE(j * 2);
          aa += a * a; bb += b * b; ab += a * b;
        }
        return ab / Math.sqrt(aa * bb || 1e-30);
      };
      let best = -1, lagBest = 0;
      for (let lag = -1200; lag <= 1200; lag += 24) {const c = correlation(lag); if (c > best) {best = c; lagBest = lag;}}
      const coarse = lagBest;
      for (let lag = coarse - 24; lag <= coarse + 24; lag++) {const c = correlation(lag); if (c > best) {best = c; lagBest = lag;}}
      matches.push({start: from, end: end / audio.sampleRate, correlation: best, offsetSeconds: lagBest / audio.sampleRate});
    }
    report.audioTrackVerification = {windows: matches, minimumCorrelation: Math.min(...matches.map(x => x.correlation)), maximumOffsetDriftSeconds: Math.max(...matches.map(x => x.offsetSeconds)) - Math.min(...matches.map(x => x.offsetSeconds)), method: 'Decoded AAC/source PCM normalized waveform correlation, not ASR or a listening assessment'};
    const sourcesUnchanged = (await Promise.all(slides.map(async s => hash(await fs.readFile(s.file)) === s.sha256))).every(Boolean)
      && hash(await fs.readFile(path.join(work, 'narration.wav'))) === report.sourceHashes.narration
      && hash(await fs.readFile(path.join(work, 'timeline.json'))) === report.sourceHashes.timeline
      && hash(await fs.readFile(path.join(work, 'captions.json'))) === report.sourceHashes.captions
      && (await Promise.all([...media.values()].map(async m => hash(await fs.readFile(m.file)) === m.sha256))).every(Boolean);
    report.pageTransitions = intervals.map(p => ({page: p.page, planned: p.start, actual: p.firstFrame / FPS, differenceSeconds: p.firstFrame / FPS - p.start}));
    report.checks = {
      h264AndAacTracks: video?.codec_name === 'h264' && sound?.codec_name === 'aac',
      dimensionsAndFps: video?.width === W && video?.height === H && video?.avg_frame_rate === '24/1',
      exactFrameCount: Number(video?.nb_read_frames) === totalFrames,
      duration: Math.abs(Number(metadata.format.duration) - totalFrames / FPS) < .1,
      everyPageDecoded: new Set(report.decodeVerification.map(s => s.page)).size === pages.length,
      sourcePageAndFooterPreserved: report.decodeVerification.every(s => s.originalPageMae < 8 && s.footerMae < 10),
      captionsFitAndMatch: report.decodeVerification.every(s => s.captionMae < 12) && report.layout.cueLayouts.every(c => c.lines.length <= 2),
      allEmbeddedMoviesActuallyDynamic: report.mediaVerification.every(m => m.actualFramesNotPosterOnly),
      sourceIntegrity: sourcesUnchanged,
      pageTransitionsWithinOneFrame: report.pageTransitions.every(p => Math.abs(p.differenceSeconds) < 1 / FPS + 1e-5),
      approvedNarrationTrack: report.audioTrackVerification.minimumCorrelation > .8 && report.audioTrackVerification.maximumOffsetDriftSeconds < .03,
    };
    report.passed = Object.values(report.checks).every(Boolean);
    report.status = report.passed ? 'automated_checks_passed_pending_visual_review' : 'automated_check_failed';
    report.limitations = 'Covers supplied scopePages exactly; only the publisher may declare a full lesson after checking all source pages. Original slide images remain static except explicit physical-movie rectangles. Caption word alignment and pronunciation are not ASR/listening-verified. Classroom waits are not padded to 90 minutes.';
    report.finishedAt = new Date().toISOString(); await safeJson(reportPath, report);
    console.log(JSON.stringify({status: report.status, passed: report.passed, output, report: reportPath, checks: report.checks}));
    if (!report.passed) process.exitCode = 2;
  }
} catch (e) {
  report.passed = false; report.status = 'failed'; report.error = String(e.stack || e); report.finishedAt = new Date().toISOString();
  try {await safeJson(reportPath, report);} catch {}
  console.error(report.error); process.exitCode = 1;
} finally {if (browser) await browser.close();}

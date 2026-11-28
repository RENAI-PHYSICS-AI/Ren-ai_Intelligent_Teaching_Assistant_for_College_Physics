// Local-only real-time H.264/AAC assembly of the approved teaching pilot.
// No remote requests, installations, original-audio changes, or courseware edits.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

const require = createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__voice_mux__.cjs');
const {chromium} = require('playwright');
const work = path.resolve(process.argv[2] || 'tmp/physics_teacher_voice_20261022/video_pilot');
const audioPath = 'D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new/配音试听/本人音色试听_简谐运动_20261022.wav';
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const outputPath = path.join(work, '本人音色教学示范_简谐振动.mp4');
const reportPath = path.join(work, 'mux_report.json');
const manifestPath = path.join(work, 'render_manifest.json');
const fps = 24, duration = 32, count = 768, tail = .35;
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const framePath = n => path.join(work, 'frames', `frame_${String(n + 1).padStart(5, '0')}.png`);
const report = {startedAt: new Date().toISOString(), status: 'preflight', work,
  approvedAudio: audioPath, outputPath, expected: {width: 1280, height: 720, fps, sourceFrameCount: count, activeDurationSeconds: duration, frozenTailSeconds: tail},
  remoteUploadPerformed: false, sourceAudioModified: false,
  perceptualAudioAssessmentPerformed: false, captionAlignmentVerified: false};
let server, browser;
const servedFrames = new Set(), serverErrors = [];

function inspectWav(b) {
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw Error('Approved input is not RIFF WAV');
  let fmt, bytes;
  for (let p = 12; p + 8 <= b.length;) {
    const kind = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4);
    if (p + 8 + n > b.length) throw Error('Truncated approved WAV');
    if (kind === 'fmt ') fmt = {format: b.readUInt16LE(p + 8), channels: b.readUInt16LE(p + 10), sampleRate: b.readUInt32LE(p + 12), byteRate: b.readUInt32LE(p + 16), bits: b.readUInt16LE(p + 22)};
    if (kind === 'data') bytes = n;
    p += 8 + n + (n & 1);
  }
  if (!fmt || !bytes || ![1, 3].includes(fmt.format) || !fmt.byteRate) throw Error('Unsupported WAV format');
  return {...fmt, durationSeconds: bytes / fmt.byteRate};
}

async function absent(p) {
  try {await fs.access(p);} catch (e) {if (e.code === 'ENOENT') return; throw e;}
  throw Error(`Refusing to overwrite an existing pilot output: ${p}`);
}

// Byte-range support is necessary for reliable browser MP4 seek validation.
async function serveFile(req, res, file, contentType) {
  const stat = await fs.stat(file), size = stat.size;
  let start = 0, end = size - 1;
  if (req.headers.range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (!m || (!m[1] && !m[2])) {res.writeHead(416, {'Content-Range': `bytes */${size}`}); return res.end();}
    if (!m[1]) start = Math.max(0, size - Number(m[2]));
    else {start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2]));}
    if (!Number.isSafeInteger(start) || start >= size || end < start) {res.writeHead(416, {'Content-Range': `bytes */${size}`}); return res.end();}
  }
  const headers = {'Content-Type': contentType, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store'};
  if (req.headers.range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  res.writeHead(req.headers.range ? 206 : 200, headers);
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file, {start, end});
  stream.on('error', e => res.destroy(e));
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

try {
  await absent(outputPath); await absent(reportPath); await fs.access(edge);
  const manifestBytes = await fs.readFile(manifestPath), manifest = JSON.parse(manifestBytes);
  report.renderManifestSha256 = hash(manifestBytes);
  if (manifest.fps !== fps || manifest.duration !== duration || manifest.frameCount !== count || manifest.dimensions?.join('x') !== '1280x720' || manifest.states?.length !== count) throw Error('Unexpected render manifest');
  const audioBytes = await fs.readFile(audioPath);
  report.audioSha256 = hash(audioBytes); report.audio = inspectWav(audioBytes);
  if (Math.abs(report.audio.durationSeconds - duration) > .1) throw Error('Approved WAV no longer matches the 32-second pilot');
  for (let i = 0; i < count; i++) {
    if (manifest.states[i].frame !== i || !/^[a-f0-9]{64}$/.test(manifest.states[i].imageSha256)) throw Error('Invalid manifest frame identity');
    const f = await fs.open(framePath(i));
    try {
      const b = Buffer.alloc(24), {bytesRead} = await f.read(b, 0, 24, 0);
      if (bytesRead !== 24 || b.toString('hex', 0, 8) !== '89504e470d0a1a0a' || b.readUInt32BE(16) !== 1280 || b.readUInt32BE(20) !== 720) throw Error(`Invalid PNG size at frame ${i + 1}`);
    } finally {await f.close();}
  }
  const token = crypto.randomBytes(16).toString('hex');
  const prefix = '/' + token;
  server = http.createServer(async (req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) {res.writeHead(405); return res.end();}
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === prefix + '/') {
        res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'none'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"});
        return res.end('<!doctype html><meta charset="utf-8"><title>Local teaching pilot encoder</title><canvas width="1280" height="720"></canvas>');
      }
      const frame = new RegExp(`^${prefix}/frames/frame_(\\d{5})\\.png$`).exec(u.pathname);
      if (frame) {
        const i = Number(frame[1]) - 1;
        if (i < 0 || i >= count) {res.writeHead(404); return res.end();}
        const b = await fs.readFile(framePath(i));
        if (hash(b) !== manifest.states[i].imageSha256) throw Error(`Source frame ${i + 1} changed after rendering`);
        servedFrames.add(i);
        res.writeHead(200, {'Content-Type': 'image/png', 'Content-Length': b.length, 'Cache-Control': 'no-store'});
        return res.end(req.method === 'HEAD' ? undefined : b);
      }
      if (u.pathname === prefix + '/audio.wav') return await serveFile(req, res, audioPath, 'audio/wav');
      if (u.pathname === prefix + '/video.mp4') return await serveFile(req, res, outputPath, 'video/mp4');
      res.writeHead(404); res.end();
    } catch (e) {
      serverErrors.push(String(e.stack || e));
      if (!res.headersSent) res.writeHead(500);
      res.end('Local source verification failed');
    }
  });
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const origin = `http://127.0.0.1:${server.address().port}`, baseUrl = origin + prefix;
  browser = await chromium.launch({executablePath: edge, headless: true,
    args: ['--no-first-run', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']});
  report.browserVersion = browser.version();
  const context = await browser.newContext({viewport: {width: 1280, height: 720}});
  const unexpectedRequests = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    unexpectedRequests.push(url.href); return route.abort();
  });
  const page = await context.newPage();
  await page.goto(baseUrl + '/');
  console.log(JSON.stringify({phase: 'encoding', durationSeconds: duration + tail, output: outputPath, localLoopbackOnly: true}));
  const started = Date.now();
  const encoded = await page.evaluate(async ({baseUrl, fps, duration, count, tail}) => {
    const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d', {alpha: false});
    const cache = new Map(), inFlight = new Map(), frameErrors = [], lookAhead = 24;
    let target = 0, disposed = false, cachePeak = 0, maxInFlight = 0;
    function trim() {
      for (const [i, bitmap] of cache) if (i < target - 2) {bitmap.close(); cache.delete(i);}
    }
    function pump() {
      if (disposed) return;
      trim();
      for (let i = target; i < Math.min(count, target + lookAhead); i++) {
        if (inFlight.size >= 6) break;
        if (cache.has(i) || inFlight.has(i)) continue;
        const p = (async () => {
          const r = await fetch(`${baseUrl}/frames/frame_${String(i + 1).padStart(5, '0')}.png`, {cache: 'no-store'});
          if (!r.ok) throw Error(`Frame ${i + 1}: HTTP ${r.status}`);
          const bitmap = await createImageBitmap(await r.blob());
          if (disposed || i < target - 2) bitmap.close(); else cache.set(i, bitmap);
          cachePeak = Math.max(cachePeak, cache.size);
        })().catch(e => frameErrors.push(String(e))).finally(() => {inFlight.delete(i); if (!frameErrors.length) pump();});
        inFlight.set(i, p); maxInFlight = Math.max(maxInFlight, inFlight.size);
      }
    }
    let ac, stream, recorder, source, raf;
    try {
      pump();
      const waitStarted = performance.now();
      while (cache.size < lookAhead) {
        if (frameErrors.length) throw Error(frameErrors[0]);
        if (performance.now() - waitStarted > 20000) throw Error('Initial frame preloading timed out');
        await new Promise(r => setTimeout(r, 10));
      }
      ctx.drawImage(cache.get(0), 0, 0);
      const audioResponse = await fetch(baseUrl + '/audio.wav', {cache: 'no-store'});
      if (!audioResponse.ok) throw Error('Approved WAV could not be loaded');
      ac = new AudioContext({sampleRate: 48000});
      const decoded = await ac.decodeAudioData(await audioResponse.arrayBuffer());
      const destination = ac.createMediaStreamDestination();
      source = ac.createBufferSource(); source.buffer = decoded; source.connect(destination);
      stream = canvas.captureStream(fps);
      stream.addTrack(destination.stream.getAudioTracks()[0]);
      const requestedMime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t));
      if (!requestedMime) throw Error('No native H.264/AAC MP4 recorder support');
      recorder = new MediaRecorder(stream, {mimeType: requestedMime, videoBitsPerSecond: 4500000, audioBitsPerSecond: 128000});
      const chunks = [];
      let recorderFailure;
      const stopped = new Promise((resolve, reject) => {
        recorder.ondataavailable = e => {if (e.data.size) chunks.push(e.data);};
        recorder.onstop = resolve;
        recorder.onerror = e => {recorderFailure = e.error?.message || 'MediaRecorder error'; reject(Error(recorderFailure));};
      });
      // The media clock, not a wall-clock frame interval, drives image selection.
      await ac.resume();
      const leadSeconds = .06, startAt = ac.currentTime + leadSeconds;
      const displayed = new Set(), timelineTargets = new Set(), fallbackTargets = new Set();
      let previousTarget = -1, previousDrawn = -1, previousRaf, maxRafGapMs = 0, rafCount = 0;
      const presentation = [];
      recorder.start(500); source.start(startAt);
      await new Promise((resolve, reject) => {
        const wallStarted = performance.now();
        function tick(now) {
          try {
            if (recorderFailure) throw Error(recorderFailure);
            if (frameErrors.length) throw Error(frameErrors[0]);
            if (now - wallStarted > (duration + tail + 15) * 1000) throw Error('Audio clock did not advance normally');
            if (previousRaf !== undefined) maxRafGapMs = Math.max(maxRafGapMs, now - previousRaf);
            previousRaf = now; rafCount++;
            const t = ac.currentTime - startAt;
            target = Math.max(0, Math.min(count - 1, Math.floor(t * fps)));
            pump();
            if (target !== previousTarget) {
              let drawn = target;
              if (!cache.has(drawn)) {
                drawn = [...cache.keys()].filter(i => i <= target).sort((a, b) => b - a)[0];
                if (drawn === undefined) drawn = previousDrawn;
                fallbackTargets.add(target);
              }
              if (cache.has(drawn)) {ctx.drawImage(cache.get(drawn), 0, 0); previousDrawn = drawn;}
              if (t >= 0 && t < duration) {
                timelineTargets.add(target); displayed.add(previousDrawn);
                presentation.push({time: t, requestedSourceFrame: target, drawnSourceFrame: previousDrawn});
              }
              previousTarget = target;
            }
            if (t >= duration + tail) {recorder.stop(); return resolve();}
            raf = requestAnimationFrame(tick);
          } catch (e) {if (recorder.state !== 'inactive') recorder.stop(); reject(e);}
        }
        raf = requestAnimationFrame(tick);
      });
      await stopped;
      const blob = new Blob(chunks, {type: recorder.mimeType}), bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = ''; for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return {videoBase64: btoa(binary), requestedMime, actualMime: recorder.mimeType, bytes: blob.size,
        audioDecodedDurationSeconds: decoded.duration, audioSchedulingLeadSeconds: leadSeconds,
        audioContextSampleRate: ac.sampleRate, maxCachedDecodedFrames: cachePeak, maxConcurrentFrameLoads: maxInFlight,
        approximatePeakDecodedFrameBytes: cachePeak * canvas.width * canvas.height * 4,
        rafCount, maxRafGapMs, sourceFramesDrawn: displayed.size, timelineTargetsVisited: timelineTargets.size,
        droppedSourceFramesEstimate: count - displayed.size, fallbackTargetFrames: [...fallbackTargets],
        presentation, frozenTailSeconds: tail, recordingMode: 'real-time Canvas captureStream plus WebAudio MediaStreamDestination'};
    } finally {
      disposed = true; if (raf) cancelAnimationFrame(raf);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      try {source?.stop();} catch {}
      for (const t of stream?.getTracks() || []) t.stop();
      if (ac && ac.state !== 'closed') await ac.close();
      await Promise.allSettled([...inFlight.values()]);
      for (const bitmap of cache.values()) bitmap.close();
    }
  }, {baseUrl, fps, duration, count, tail});
  const {videoBase64, ...encoding} = encoded, videoBytes = Buffer.from(videoBase64, 'base64');
  if (videoBytes.length !== encoding.bytes || !videoBytes.includes(Buffer.from('ftyp')) || !videoBytes.includes(Buffer.from('moov')) || !videoBytes.includes(Buffer.from('avc1')) || !videoBytes.includes(Buffer.from('mp4a'))) throw Error('Recorder did not produce the expected H.264/AAC MP4 structure');
  await fs.writeFile(outputPath, videoBytes, {flag: 'wx'});
  report.encoding = encoding; report.encodingWallSeconds = (Date.now() - started) / 1000;
  report.outputSha256 = hash(videoBytes); report.outputBytes = videoBytes.length;
  console.log(JSON.stringify({phase: 'decode_validation', actualMime: encoding.actualMime, bytes: videoBytes.length, droppedSourceFramesEstimate: encoding.droppedSourceFramesEstimate}));
  const verified = await page.evaluate(async ({baseUrl, times}) => {
    const video = document.createElement('video'); video.muted = true; video.preload = 'auto'; video.playsInline = true;
    const event = (name, action) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => {cleanup(); reject(Error(`Video ${name} timed out`));}, 15000);
      const good = () => {cleanup(); resolve();}, bad = () => {cleanup(); reject(Error(`Video decode error ${video.error?.code}`));};
      function cleanup() {clearTimeout(timer); video.removeEventListener(name, good); video.removeEventListener('error', bad);}
      video.addEventListener(name, good, {once: true}); video.addEventListener('error', bad, {once: true}); action();
    });
    await event('loadeddata', () => {video.src = baseUrl + '/video.mp4'; video.load();});
    const metadata = {durationSeconds: video.duration, width: video.videoWidth, height: video.videoHeight};
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    const crop = document.createElement('canvas'); crop.width = 256; crop.height = 64;
    const cx = crop.getContext('2d', {willReadFrequently: true});
    const samples = []; let first, maxDiff = 0;
    const sha = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
    for (const time of times) {
      await event('seeked', () => {video.currentTime = Math.min(time, video.duration - .06);});
      ctx.drawImage(video, 0, 0); cx.drawImage(video, 90, 375, 820, 160, 0, 0, 256, 64);
      const pixels = cx.getImageData(0, 0, 256, 64).data;
      if (!first) first = new Uint8Array(pixels);
      let sum = 0; for (let i = 0; i < pixels.length; i += 4) for (let k = 0; k < 3; k++) sum += Math.abs(pixels[i + k] - first[i + k]);
      const diff = sum / (256 * 64 * 3); maxDiff = Math.max(maxDiff, diff);
      samples.push({requestedTime: time, seekTime: video.currentTime, physicalRegionSha256: await sha(pixels), physicalRegionMeanAbsoluteDifferenceFromFirst: diff, pngDataUrl: canvas.toDataURL('image/png')});
    }
    video.removeAttribute('src'); video.load();
    return {metadata, samples, physicalRegion: {sourceRectangle: [90, 375, 820, 160], downsampleDimensions: [256, 64], uniqueSampleCount: new Set(samples.map(x => x.physicalRegionSha256)).size, maxMeanAbsoluteDifferenceFromFirst: maxDiff}};
  }, {baseUrl, times: [.25, 3, 6.5, 13, 22, 31.5, 32.15]});
  const review = path.join(work, 'decoded_review'); await fs.mkdir(review, {recursive: true});
  for (let i = 0; i < verified.samples.length; i++) {
    const s = verified.samples[i], file = path.join(review, `sample_${String(i + 1).padStart(2, '0')}_${s.requestedTime.toFixed(2)}s.png`);
    await fs.writeFile(file, Buffer.from(s.pngDataUrl.split(',')[1], 'base64'), {flag: 'wx'});
    delete s.pngDataUrl; s.file = file;
  }
  report.decodeVerification = verified;
  // Decode the actual MP4 audio track and compare it with the approved source.
  // Correlation tolerates AAC compression and the measured scheduling lead.
  report.audioTrackVerification = await page.evaluate(async ({wavBase64, mp4Base64}) => {
    const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const decoder = new OfflineAudioContext(2, 1, 48000);
    const reference = await decoder.decodeAudioData(bytes(wavBase64));
    const actual = await decoder.decodeAudioData(bytes(mp4Base64));
    const mono = b => {
      const a = new Float32Array(b.length);
      for(let c=0;c<b.numberOfChannels;c++) {
        const ch=b.getChannelData(c); for(let i=0;i<a.length;i++)a[i]+=ch[i]/b.numberOfChannels;
      }
      return a;
    };
    const a=mono(reference),b=mono(actual),sr=reference.sampleRate;
    const start=Math.floor(.5*sr),end=Math.min(a.length,Math.floor(10*sr));
    function correlation(lag) {
      let aa=0,bb=0,ab=0;
      for(let i=start;i<end;i+=16) {
        const j=i+lag;if(j<0||j>=b.length)continue;
        aa+=a[i]*a[i];bb+=b[j]*b[j];ab+=a[i]*b[j];
      }
      return ab/Math.sqrt(aa*bb||1e-30);
    }
    let best=-1,bestLag=0;
    for(let lag=-Math.round(.05*sr);lag<=Math.round(.35*sr);lag+=48) {
      const c=correlation(lag);if(c>best){best=c;bestLag=lag;}
    }
    const coarse=bestLag;
    for(let lag=coarse-48;lag<=coarse+48;lag++) {
      const c=correlation(lag);if(c>best){best=c;bestLag=lag;}
    }
    let sum=0,peak=0;for(const x of b){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
    return {decodedDurationSeconds:actual.duration,sampleRate:actual.sampleRate,channels:actual.numberOfChannels,
      rmsDbfs:20*Math.log10(Math.sqrt(sum/b.length)||1e-12),peakDbfs:20*Math.log10(peak||1e-12),
      referenceCorrelation:best,estimatedAudioLeadSeconds:bestLag/sr,
      method:'Local MP4 audio decoding and normalized waveform cross-correlation; no ASR or listening claim.'};
  },{wavBase64:audioBytes.toString('base64'),mp4Base64:videoBytes.toString('base64')});
  report.sourceFramesServedAndHashVerified = servedFrames.size;
  report.unexpectedNetworkRequests = unexpectedRequests;
  report.localServerErrors = serverErrors;
  report.audioUnchanged = hash(await fs.readFile(audioPath)) === report.audioSha256;
  report.renderManifestUnchanged = hash(await fs.readFile(manifestPath)) === report.renderManifestSha256;
  report.checks = {
    dimensions: verified.metadata.width === 1280 && verified.metadata.height === 720,
    duration: Number.isFinite(verified.metadata.durationSeconds) && Math.abs(verified.metadata.durationSeconds - (duration + tail + encoding.audioSchedulingLeadSeconds)) < .75,
    nonStaticPhysicalRegion: verified.physicalRegion.uniqueSampleCount >= 3 && verified.physicalRegion.maxMeanAbsoluteDifferenceFromFirst > .5,
    sourceIntegrity: report.audioUnchanged && report.renderManifestUnchanged && servedFrames.size === count && !serverErrors.length,
    localOnly: !unexpectedRequests.length,
    frameScheduling: encoding.droppedSourceFramesEstimate <= Math.ceil(count * .02) && encoding.fallbackTargetFrames.length <= 3,
    approvedAudioTrack: report.audioTrackVerification.referenceCorrelation>.8 && report.audioTrackVerification.decodedDurationSeconds>=duration-.2,
  };
  report.passed = Object.values(report.checks).every(Boolean);
  report.status = report.passed ? 'automated_checks_passed_pending_visual_and_listening_review' : 'automated_check_failed';
  report.limitations = 'Real-time recorder: requested 24 fps is not proof of an exact encoded frame count. Dropped-frame estimates concern selected source images, not container sample counts. Physical-region changes and seek decoding are checked; listening, pronunciation, semantic subtitle alignment, and visual layout still require review.';
  report.finishedAt = new Date().toISOString();
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
  console.log(JSON.stringify({status: report.status, passed: report.passed, output: outputPath, report: reportPath, metadata: verified.metadata, checks: report.checks}));
  if (!report.passed) process.exitCode = 2;
} catch (e) {
  report.status = 'failed'; report.error = String(e.stack || e); report.localServerErrors = serverErrors; report.finishedAt = new Date().toISOString();
  try {await fs.writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});} catch {}
  console.error(report.error); process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => {server.close(resolve); server.closeAllConnections();});
}

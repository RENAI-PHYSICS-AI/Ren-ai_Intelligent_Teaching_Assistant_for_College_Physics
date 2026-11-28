// One local-network voice-clone trial. Never installs models or calls cloud APIs.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const base = new URL('http://192.168.1.237:8001');
const root = path.resolve('tmp/physics_teacher_voice_20261022');
const reference = path.join(root, 'reference_candidate_mono_24k.wav');
const trialId = new Date().toISOString().replace(/[:.]/g, '-');
const work = path.join(root, 'trials', trialId);
const text = '同学们好，今天我们用弹簧振子来认识简谐运动。这里忽略阻力，并假设弹簧遵守胡克定律。请观察物块相对于平衡位置的运动。物块经过平衡位置时，回复力为零，但速率达到最大。到达最左端或最右端时，速度瞬间为零，回复力的大小却达到最大。某一时刻速度为零，并不意味着加速度也为零。解题时，我们先选定正方向，再明确振幅、周期和初始状态，最后建立运动方程。';
await fs.mkdir(work, {recursive: true});
const receiptPath = path.join(work, 'receipt.json');
const receipt = {trialId, startedAt: new Date().toISOString(), endpoint: base.origin,
  reference, referenceTranscriptVerified: false, mode: 'x_vector_only', text,
  language: 'Chinese', cloudServiceCalled: false, gpuDeviceVerified: false,
  status: 'preflight', work};
async function persist() { await fs.writeFile(receiptPath, JSON.stringify(receipt, null, 2) + '\n'); }
async function request(suffix, options = {}, timeout = 20000) {
  const url = new URL(suffix, base);
  if (url.origin !== base.origin) throw new Error('Refusing non-local-service URL');
  const response = await fetch(url, {...options, redirect: 'error', signal: AbortSignal.timeout(timeout)});
  if (!response.ok) throw new Error(`${url.pathname}: HTTP ${response.status}: ${(await response.text()).slice(0, 1500)}`);
  return response;
}
function inspectPcmWav(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') throw new Error('Output is not a WAV');
  let fmt, data;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const id = bytes.toString('ascii', offset, offset + 4), length = bytes.readUInt32LE(offset + 4);
    if (offset + 8 + length > bytes.length) throw new Error('Truncated WAV');
    if (id === 'fmt ') fmt = {format: bytes.readUInt16LE(offset + 8), channels: bytes.readUInt16LE(offset + 10), sampleRate: bytes.readUInt32LE(offset + 12), byteRate: bytes.readUInt32LE(offset + 16), bits: bytes.readUInt16LE(offset + 22)};
    if (id === 'data') data = bytes.subarray(offset + 8, offset + 8 + length);
    offset += 8 + length + (length % 2);
  }
  if (!fmt || !data || fmt.format !== 1 || fmt.bits !== 16) throw new Error('Unexpected WAV encoding; inspect before publication');
  let sum = 0, peak = 0, nearClipped = 0;
  for (let i = 0; i + 1 < data.length; i += 2) {
    const x = data.readInt16LE(i) / 32768;
    sum += x*x; peak = Math.max(peak, Math.abs(x)); if (Math.abs(x) >= .999) nearClipped++;
  }
  const durationSeconds = data.length / fmt.byteRate;
  if (durationSeconds < 2 || peak < .0001) throw new Error('Empty or silent trial output');
  return {...fmt, durationSeconds, peakDbfs: 20*Math.log10(peak), rmsDbfs: 20*Math.log10(Math.sqrt(sum/(data.length/2))), nearFullScaleSamples: nearClipped, perceptuallyReviewed: false, transcriptVerified: false};
}

try {
  const html = await (await request('/')).text();
  const match = html.match(/window\.gradio_config = (.*?);<\/script>/s);
  if (!match) throw new Error('No Gradio configuration found');
  const config = JSON.parse(match[1]);
  const header = config.components.find(x => x.type === 'markdown')?.props.value || '';
  if (!header.includes('Qwen3-TTS-12Hz-1.7B-Base') || !header.includes('`base`')) throw new Error('Unexpected model; refusing clone');
  const info = await (await request('/gradio_api/info')).json();
  const endpoint = info.named_endpoints['/run_voice_clone'];
  const expected = ['ref_aud', 'ref_txt', 'use_xvec', 'text', 'lang_disp'];
  if (JSON.stringify(endpoint?.parameters.map(x => x.parameter_name)) !== JSON.stringify(expected)) throw new Error('Voice API signature changed');
  receipt.modelHeader = header;
  receipt.gradioVersion = config.version;
  receipt.queueBefore = await (await request('/gradio_api/queue/status')).json();
  if (receipt.queueBefore.queue_size > 0) throw new Error('Other work is queued; no trial submitted');
  const referenceBytes = await fs.readFile(reference);
  receipt.referenceSha256 = crypto.createHash('sha256').update(referenceBytes).digest('hex');
  await fs.writeFile(path.join(work, '试听文本.txt'), text + '\n', {flag: 'wx'});
  receipt.status = 'uploading_reference_to_user_lan_service'; await persist();
  const form = new FormData();
  form.append('files', new Blob([referenceBytes], {type: 'audio/wav'}), 'teacher_reference_candidate.wav');
  const uploaded = await (await request('/gradio_api/upload', {method: 'POST', body: form}, 30000)).json();
  if (!Array.isArray(uploaded) || typeof uploaded[0] !== 'string') throw new Error('Unexpected upload result');
  receipt.uploadedPath = uploaded[0];
  receipt.status = 'reference_uploaded'; await persist();
  const data = [{path: uploaded[0], orig_name: 'teacher_reference_candidate.wav', mime_type: 'audio/wav', meta: {_type: 'gradio.FileData'}}, '', true, text, 'Chinese'];
  // Submit exactly once. A timeout is never retried automatically.
  const started = Date.now();
  const queued = await (await request('/gradio_api/call/run_voice_clone', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({data})})).json();
  if (typeof queued.event_id !== 'string') throw new Error('No generation event ID');
  receipt.eventId = queued.event_id; receipt.status = 'generation_submitted'; await persist();
  console.log(JSON.stringify({status: receipt.status, eventId: receipt.eventId, work, textCharacters: text.length}));
  const stream = await request(`/gradio_api/call/run_voice_clone/${queued.event_id}`, {}, 600000);
  const decoder = new TextDecoder(); let pending = '', complete;
  for await (const chunk of stream.body) {
    const decoded = decoder.decode(chunk, {stream: true});
    await fs.appendFile(path.join(work, 'events.sse'), decoded);
    pending += decoded.replace(/\r\n/g, '\n');
    let split;
    while ((split = pending.indexOf('\n\n')) >= 0) {
      const block = pending.slice(0, split); pending = pending.slice(split + 2);
      const event = block.split('\n').find(x => x.startsWith('event:'))?.slice(6).trim();
      const payload = block.split('\n').filter(x => x.startsWith('data:')).map(x => x.slice(5).trimStart()).join('\n');
      if (event === 'error') throw new Error(`Generation error: ${payload}`);
      if (event === 'complete') {complete = JSON.parse(payload); break;}
      if (event && event !== 'heartbeat') console.log(JSON.stringify({event, payload: payload.slice(0, 500)}));
    }
    if (complete) break;
  }
  if (!complete) throw new Error('Generation stream ended without a result; do not resubmit blindly');
  receipt.result = complete; receipt.generationWallSeconds = (Date.now()-started)/1000;
  const output = complete[0];
  if (!output?.path && !output?.url) throw new Error(`No output audio: ${JSON.stringify(complete)}`);
  const url = output.url ? new URL(output.url, base) : new URL(`/gradio_api/file=${encodeURIComponent(output.path)}`, base);
  const bytes = Buffer.from(await (await request(url.href, {}, 30000)).arrayBuffer());
  receipt.audioInspection = inspectPcmWav(bytes);
  const localAudio = path.join(work, '本人音色试听_简谐运动.wav');
  await fs.writeFile(localAudio, bytes, {flag: 'wx'});
  receipt.output = localAudio;
  receipt.outputSha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  receipt.status = 'generated_and_structurally_validated'; receipt.completedAt = new Date().toISOString();
  await persist();
  console.log(JSON.stringify(receipt, null, 2));
} catch (error) {
  receipt.status = 'failed_or_needs_review'; receipt.error = String(error?.stack || error); await persist();
  console.error(JSON.stringify({status: receipt.status, error: receipt.error, receiptPath})); process.exitCode = 1;
}

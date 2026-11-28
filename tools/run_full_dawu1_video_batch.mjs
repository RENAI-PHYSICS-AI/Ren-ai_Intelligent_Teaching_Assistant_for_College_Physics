// Sequential LOCAL-only video worker. It never invokes a speech service and
// never manufactures visual-review records or publishes courseware.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {resolveDawu1LessonWork} from './dawu1_production_revision.mjs';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('node tools/run_full_dawu1_video_batch.mjs [--from=1] [--root=WORK_ROOT] [--check-once]\nDefault root: tmp/physics_teacher_voice_full_dawu1_20261023/short_segments (safe, short-segment regeneration; NOT the superseded long-segment audio root)\nWaits in numeric lesson order until local voice_state.status=audio_complete and timeline/captions/WAV exist. Polls at 30-second intervals, logging state changes only. Stops safely if the audio batch needs attention.\nOutputs video_batch_state.json and per-lesson video_batch.log INSIDE the selected root. Uses a PID/token lock.\n--check-once performs READ-ONLY readiness inspection; no locks, state writes, encoding, TTS, or publishing.\nSuccessful encodes remain pending human/model visual review; this worker does not publish.');
  process.exit(0);
}
if (args.some(a => !/^--from=(?:[1-9]|1[0-6])$/.test(a) && !/^--root=.+$/.test(a) && a !== '--check-once')) throw Error('Unknown/invalid argument');
if (args.filter(a => a.startsWith('--from=')).length > 1) throw Error('Pass --from only once');
if (args.filter(a => a.startsWith('--root=')).length > 1) throw Error('Pass --root only once');
const from = Number(args.find(a => a.startsWith('--from='))?.slice(7) || 1);
const checkOnce = args.includes('--check-once');
const rootArgument = args.find(a => a.startsWith('--root='))?.slice(7);
if (rootArgument && (rootArgument !== rootArgument.trim() || /[\u0000-\u001f]/.test(rootArgument))) throw Error('Invalid work root');
const root = path.resolve(rootArgument || 'tmp/physics_teacher_voice_full_dawu1_20261023/short_segments');
const stateFile = path.join(root, 'video_batch_state.json');
const lockFile = path.join(root, 'video_batch.lock.json');
const audioBatchFile = path.join(root, 'audio_batch_state.json');
const encoderScript = path.resolve('tools/mux_physics_full_lesson_video.mjs');
const token = crypto.randomBytes(16).toString('hex');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const lessonWork = n => resolveDawu1LessonWork(root, n);
const stamp = () => new Date().toISOString();

async function maybeJson(file, {transient = false} = {}) {
  try {return {value: JSON.parse(await fs.readFile(file, 'utf8'))};}
  catch (e) {
    if (e.code === 'ENOENT') return {missing: true};
    // The audio worker currently updates JSON using writeFile. A read during
    // its short truncate/write window must not become a spurious hard failure.
    if (transient && e instanceof SyntaxError) return {writing: true};
    throw e;
  }
}
async function exists(file) {
  try {await fs.access(file); return true;}
  catch (e) {if (e.code === 'ENOENT') return false; throw e;}
}
function alive(pid) {
  if (!Number.isInteger(pid) || pid < 1) throw Error('Invalid PID in a saved lock/state');
  try {process.kill(pid, 0); return true;}
  catch (e) {if (e.code === 'ESRCH') return false; throw e;}
}
async function audioBatch() {
  const r = await maybeJson(audioBatchFile, {transient: true});
  if (r.value?.status === 'needs_attention') {
    throw Error(`Audio batch needs attention. No further video jobs will start. ${String(r.value.error || '').slice(0, 2500)}`);
  }
  return r;
}
async function readiness(n) {
  const work = lessonWork(n);
  const voice = await maybeJson(path.join(work, 'voice_state.json'), {transient: true});
  if (!voice.value) return {ready: false, reason: voice.writing ? 'voice_state_being_written' : 'voice_state_missing'};
  if (voice.value.status !== 'audio_complete') return {ready: false, reason: 'audio_not_complete', voiceStatus: voice.value.status || 'unknown'};
  const missing = [];
  for (const name of ['script.json', 'narration.wav', 'timeline.json', 'captions.json']) if (!await exists(path.join(work, name))) missing.push(name);
  if (missing.length) return {ready: false, reason: 'waiting_for_local_inputs', missing};
  const timeline = await maybeJson(path.join(work, 'timeline.json'), {transient: true});
  const captions = await maybeJson(path.join(work, 'captions.json'), {transient: true});
  if (!timeline.value || !captions.value) return {ready: false, reason: 'timeline_or_captions_being_written'};
  const spec = (await maybeJson(path.join(work, 'script.json'))).value;
  if (spec?.lessonNo !== n || spec.fullLesson !== true || !spec.scopePages?.length || !spec.segments?.length) throw Error(`Lesson ${n} is not a prepared full-lesson script`);
  if (!timeline.value.segments?.length || !captions.value.cues?.length) throw Error(`Lesson ${n} has empty timeline/captions despite completed audio`);
  return {ready: true, durationSeconds: timeline.value.durationSeconds, pages: spec.scopePages.length, segments: timeline.value.segments.length};
}

if (checkOnce) {
  const a = await audioBatch();
  const lessons = [];
  for (let n = from; n <= 16; n++) lessons.push({lesson: n, ...await readiness(n)});
  console.log(JSON.stringify({readOnly: true, root, from, to: 16, audioBatchStatus: a.value?.status || (a.writing ? 'being_written' : 'missing'), audioBatchCurrentLesson: a.value?.currentLesson ?? null, lessons, remoteTtsCalled: false, encodingStarted: false, publicationPerformed: false}, null, 2));
  process.exit(0);
}

let state, ownLock = false, stopRequested = false, wakeSleep;
let activeChild = null;
const requestStop = () => {stopRequested = true; if (wakeSleep) wakeSleep();};
process.on('SIGINT', requestStop); process.on('SIGTERM', requestStop);
const sleep = () => new Promise(resolve => {
  const timer = setTimeout(done, 30000);
  function done() {clearTimeout(timer); wakeSleep = undefined; resolve();}
  wakeSleep = done;
});
async function save() {
  state.updatedAt = stamp();
  const temporary = stateFile + '.writing-' + token;
  await fs.writeFile(temporary, JSON.stringify(state, null, 2) + '\n');
  await fs.rename(temporary, stateFile);
}
async function summary() {
  const encoded = [], published = [];
  for (let n = 1; n <= 16; n++) {
    const r = await maybeJson(path.join(lessonWork(n), 'full_video_report.json'));
    if (r.value?.passed && await exists(path.join(lessonWork(n), 'lesson-full.mp4'))) encoded.push(n);
    const p = await maybeJson(path.join(lessonWork(n), 'full_publication_receipt.json'));
    if (p.value?.fullLessonVideoComplete === true) published.push(n);
  }
  return {observedEncodedLessons: encoded, observedPublicationReceipts: published, totalLessons: 16, note: 'Observed reports are not a substitute for the publisher source/hash/visual checks.'};
}
async function runEncoder(n, work, verifyOnly) {
  const logFile = path.join(work, 'video_batch.log'), log = await fs.open(logFile, 'a');
  const child = spawn(process.execPath, [encoderScript, work, ...(verifyOnly ? ['--verify-only'] : [])], {cwd: process.cwd(), windowsHide: true, stdio: ['ignore', log.fd, log.fd]});
  activeChild = child;
  const result = new Promise((resolve, reject) => {child.once('error', reject); child.once('close', code => resolve(code));});
  // The state checkpoint can take a filesystem turn; mark an immediate spawn
  // failure handled now, then propagate it normally at the await below.
  result.catch(() => {});
  state.activeEncoderPid = child.pid; state.activeEncoderLesson = n;
  state.lessons[n].encoderPid = child.pid; state.lessons[n].logFile = logFile;
  await save();
  try {return await result;}
  finally {activeChild = null; delete state.activeEncoderPid; delete state.activeEncoderLesson; delete state.lessons[n].encoderPid; await log.close(); await save();}
}

try {
  await fs.mkdir(root, {recursive: true});
  state = (await maybeJson(stateFile)).value || {schemaVersion: 1, course: '大学物理1', lessonCount: 16, createdAt: stamp(), lessons: {}, remoteTtsCalled: false, publicationPerformed: false};
  // If the former worker died while its encoder child continued, do not launch
  // another encoder against that same page cache or final filename.
  if (state.activeEncoderPid && alive(state.activeEncoderPid)) throw Error(`Previous encoder PID ${state.activeEncoderPid} is still alive for lesson ${state.activeEncoderLesson}; wait for it instead of starting a duplicate`);
  const previousLock = (await maybeJson(lockFile)).value;
  if (previousLock) {
    if (alive(previousLock.pid)) throw Error(`Video batch already running with PID ${previousLock.pid}`);
    await fs.rename(lockFile, path.join(root, `video_batch.dead-lock.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.json`));
  }
  await fs.writeFile(lockFile, JSON.stringify({pid: process.pid, token, startedAt: stamp(), from, to: 16}), {flag: 'wx'});
  ownLock = true;
  state.pid = process.pid; state.status = 'running'; state.from = from; state.to = 16; state.runStartedAt = stamp(); state.encoderScript = encoderScript;
  delete state.error; delete state.activeEncoderPid; delete state.activeEncoderLesson;
  await save();
  console.log(JSON.stringify({phase: 'video_worker_started', pid: process.pid, root, from, to: 16, pollSeconds: 30, remoteTtsCalled: false, publicationPerformed: false}));
  for (let n = from; n <= 16; n++) {
    if (stopRequested) break;
    const work = lessonWork(n), entry = state.lessons[n] ||= {};
    state.currentLesson = n;
    let lastWaitingSignature;
    for (;;) {
      const a = await audioBatch();
      if (stopRequested) break;
      const ready = await readiness(n);
      if (ready.ready) {entry.ready = ready; break;}
      const waiting = {...ready, audioBatchStatus: a.value?.status || (a.writing ? 'being_written' : 'missing'), audioBatchCurrentLesson: a.value?.currentLesson ?? null};
      const signature = JSON.stringify(waiting);
      if (signature !== lastWaitingSignature) {
        state.status = 'waiting_for_audio'; entry.status = 'waiting_for_audio'; entry.waiting = waiting;
        await save(); lastWaitingSignature = signature;
        console.log(JSON.stringify({phase: 'waiting_for_audio', lesson: n, ...waiting}));
      }
      await sleep();
    }
    if (stopRequested) break;
    await audioBatch();
    const reportFile = path.join(work, 'full_video_report.json'), videoFile = path.join(work, 'lesson-full.mp4');
    const priorReport = (await maybeJson(reportFile)).value;
    const videoExists = await exists(videoFile);
    // The encoder's own resume/verification logic owns conflict checks. Never
    // replace a final video merely because an older report failed.
    const verifyingExisting = videoExists;
    entry.status = verifyingExisting ? 'verifying_existing_video' : 'encoding';
    entry.startedAt ||= stamp(); entry.attemptStartedAt = stamp(); delete entry.waiting;
    state.status = 'encoding'; await save();
    console.log(JSON.stringify({phase: entry.status, lesson: n, work, durationSeconds: entry.ready.durationSeconds, existingReportPassed: priorReport?.passed === true}));
    const code = await runEncoder(n, work, verifyingExisting);
    if (code !== 0) throw Error(`Lesson ${n} encoder needs attention (exit ${code}); see ${path.join(work, 'video_batch.log')}`);
    const r = (await maybeJson(reportFile)).value;
    if (!r?.passed || !Object.values(r.checks || {}).length || !Object.values(r.checks).every(Boolean)) throw Error(`Lesson ${n} did not produce a passing full_video_report`);
    const outputSha256 = sha(await fs.readFile(videoFile));
    if (outputSha256 !== r.outputSha256) throw Error(`Lesson ${n} final video hash differs from its verification report`);
    const visual = (await maybeJson(path.join(work, 'visual_review_full.json'))).value;
    Object.assign(entry, {status: 'encoded_pending_visual_review', completedAt: stamp(), report: reportFile, output: videoFile, outputSha256, outputBytes: r.outputBytes, durationSeconds: r.container.duration, scopePages: r.scopePages, visualReviewRecordPresent: !!visual, visualReviewPassed: visual?.passed === true, publishedByThisWorker: false});
    await save();
    console.log(JSON.stringify({phase: 'lesson_video_encoded', lesson: n, durationSeconds: entry.durationSeconds, outputBytes: entry.outputBytes, pendingVisualReview: !entry.visualReviewPassed, publicationPerformed: false}));
    // Do not start a later lesson after an audio failure discovered while the
    // current, already-approved local video was being encoded.
    await audioBatch();
  }
  state.status = stopRequested ? 'stopped_after_current_job' : 'requested_range_encoded_pending_visual_review';
  state.finishedAt = stamp(); state.summary = await summary(); await save();
  console.log(JSON.stringify({phase: state.status, from, to: 16, summary: state.summary, publicationPerformed: false}));
} catch (e) {
  // A second launch that does not own the lock must not clobber the live
  // worker's state or remove its PID file.
  if (ownLock) {
    state.status = 'needs_attention'; state.error = String(e.stack || e); state.failedAt = stamp();
    if (state.currentLesson && state.lessons[state.currentLesson]) state.lessons[state.currentLesson].status = 'needs_attention';
    try {await save();} catch {}
  }
  console.error(String(e.stack || e)); process.exitCode = 1;
} finally {
  if (ownLock && !activeChild) {
    const lock = (await maybeJson(lockFile)).value;
    if (lock?.pid === process.pid && lock?.token === token) await fs.unlink(lockFile);
  }
}

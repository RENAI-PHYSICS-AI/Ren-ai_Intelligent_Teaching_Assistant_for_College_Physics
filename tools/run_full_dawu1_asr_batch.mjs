// Local-only, sequential ASR screening. No TTS, downloads, regeneration,
// publication, or automatic CER-based verdicts about the synthesized voice.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {resolveDawu1LessonWork} from './dawu1_production_revision.mjs';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('node tools/run_full_dawu1_asr_batch.mjs [--from=1] [--root=WORK_ROOT] [--check-once]\nDefault root: tmp/physics_teacher_voice_full_dawu1_20261023/short_segments\nSequentially waits for voice_state.status=audio_complete, then runs the bundled Python local ASR helper with --all-completed --threads 4. Polls at 30-second intervals and logs state changes.\nOutputs asr_batch_state.json, per-lesson asr_batch.log, and work/local_asr/ reports. PID/token lock prevents duplicate batch workers. Audio-batch needs_attention stops this worker.\nHard gates: full frozen-spec coverage, no missing IDs, matching script hash, unchanged inputs, and valid complete report. ASR candidates/CER require review and NEVER trigger TTS, deletion, regeneration, publishing, or a pronunciation-approved verdict.\n--check-once performs READ-ONLY readiness inspection; no locks, state writes, ASR, model downloads, TTS, or publication.');
  process.exit(0);
}
if (args.some(a => !/^--from=(?:[1-9]|1[0-6])$/.test(a) && !/^--root=.+$/.test(a) && a !== '--check-once')) throw Error('Unknown/invalid argument');
for (const key of ['--from=', '--root=']) if (args.filter(a => a.startsWith(key)).length > 1) throw Error(`Pass ${key.slice(0, -1)} only once`);
const from = Number(args.find(a => a.startsWith('--from='))?.slice(7) || 1);
const rootArgument = args.find(a => a.startsWith('--root='))?.slice(7);
if (rootArgument && (rootArgument !== rootArgument.trim() || /[\u0000-\u001f]/.test(rootArgument))) throw Error('Invalid work root');
const root = path.resolve(rootArgument || 'tmp/physics_teacher_voice_full_dawu1_20261023/short_segments');
const checkOnce = args.includes('--check-once');
const stateFile = path.join(root, 'asr_batch_state.json');
const lockFile = path.join(root, 'asr_batch.lock.json');
const audioBatchFile = path.join(root, 'audio_batch_state.json');
const python = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const helper = path.resolve('tools/verify_full_lesson_local_asr.py');
const token = crypto.randomBytes(16).toString('hex');
const stamp = () => new Date().toISOString();
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const workOf = n => resolveDawu1LessonWork(root, n);

async function maybeJson(file, transient = false) {
  try {return {value: JSON.parse(await fs.readFile(file, 'utf8'))};}
  catch (e) {
    if (e.code === 'ENOENT') return {missing: true};
    // The running audio writer can briefly truncate/write its status file.
    if (transient && e instanceof SyntaxError) return {writing: true};
    throw e;
  }
}
async function exists(file) {
  try {await fs.access(file); return true;}
  catch (e) {if (e.code === 'ENOENT') return false; throw e;}
}
function alive(pid) {
  if (!Number.isInteger(pid) || pid < 1) throw Error('Invalid PID in saved lock/state');
  try {process.kill(pid, 0); return true;}
  catch (e) {if (e.code === 'ESRCH') return false; throw e;}
}
async function audioBatch() {
  const r = await maybeJson(audioBatchFile, true);
  if (r.value?.status === 'needs_attention') throw Error(`Audio batch needs attention. No further local ASR jobs will start. ${String(r.value.error || '').slice(0, 2500)}`);
  return r;
}
async function readiness(n) {
  const work = workOf(n), voice = await maybeJson(path.join(work, 'voice_state.json'), true);
  if (!voice.value) return {ready: false, reason: voice.writing ? 'voice_state_being_written' : 'voice_state_missing'};
  if (voice.value.status !== 'audio_complete') return {ready: false, reason: 'audio_not_complete', voiceStatus: voice.value.status || 'unknown'};
  const scriptFile = path.join(work, 'script.json');
  if (!await exists(scriptFile)) return {ready: false, reason: 'script_missing'};
  const bytes = await fs.readFile(scriptFile), spec = JSON.parse(bytes);
  if (spec.lessonNo !== n || spec.fullLesson !== true || !spec.segments?.length || !spec.scopePages?.length) throw Error(`Lesson ${n} is not a frozen full-lesson script`);
  const incomplete = [];
  for (const s of spec.segments) {
    if (!/^[A-Za-z0-9_-]+$/.test(s.id)) throw Error(`Unsafe segment ID in lesson ${n}`);
    if (voice.value.segments?.[s.id]?.status !== 'completed' || !await exists(path.join(work, 'audio', s.id + '.wav'))) incomplete.push(s.id);
  }
  if (incomplete.length) throw Error(`Lesson ${n} says audio_complete but has incomplete/missing source segments: ${incomplete.join(', ')}`);
  return {ready: true, expectedSegments: spec.segments.length, pages: spec.scopePages.length, specSha256: sha(bytes), existingAsrReport: await exists(path.join(work, 'local_asr', 'local_asr_report.json'))};
}
if (checkOnce) {
  const a = await audioBatch(), lessons = [];
  for (let n = from; n <= 16; n++) lessons.push({lesson: n, ...await readiness(n)});
  console.log(JSON.stringify({readOnly: true, root, from, to: 16, audioBatchStatus: a.value?.status || (a.writing ? 'being_written' : 'missing'), audioBatchCurrentLesson: a.value?.currentLesson ?? null, lessons, asrStarted: false, remoteTtsCalled: false, audioUploaded: false, publicationPerformed: false}, null, 2));
  process.exit(0);
}

let state, ownLock = false, stopRequested = false, wakeSleep, activeChild = null;
const requestStop = () => {stopRequested = true; if (wakeSleep) wakeSleep();};
process.on('SIGINT', requestStop); process.on('SIGTERM', requestStop);
const sleep = () => new Promise(resolve => {
  const timer = setTimeout(done, 30000);
  function done() {clearTimeout(timer); wakeSleep = undefined; resolve();}
  wakeSleep = done;
});
async function save() {
  state.updatedAt = stamp();
  const tmp = stateFile + '.writing-' + token;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2) + '\n');
  await fs.rename(tmp, stateFile);
}
async function runAsr(n, work) {
  const logFile = path.join(work, 'asr_batch.log'), log = await fs.open(logFile, 'a');
  const argv = [helper, '--work', work, '--all-completed', '--threads', '4'];
  // Never add --download-model here. Only already installed private model data
  // is allowed; the helper blocks all socket operations during inference.
  const child = spawn(python, argv, {cwd: process.cwd(), windowsHide: true, stdio: ['ignore', log.fd, log.fd], env: {...process.env, HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1', DO_NOT_TRACK: '1'}});
  activeChild = child;
  const result = new Promise((resolve, reject) => {child.once('error', reject); child.once('close', code => resolve(code));});
  result.catch(() => {});
  state.activeAsrPid = child.pid; state.activeAsrLesson = n;
  state.lessons[n].asrPid = child.pid; state.lessons[n].logFile = logFile;
  await save();
  try {return await result;}
  finally {activeChild = null; delete state.activeAsrPid; delete state.activeAsrLesson; delete state.lessons[n].asrPid; await log.close(); await save();}
}
async function verifyReport(n, work, expected) {
  const file = path.join(work, 'local_asr', 'local_asr_report.json'), r = (await maybeJson(file)).value;
  if (!r) throw Error(`Lesson ${n} local ASR report is missing after successful process exit`);
  const currentSpecSha = sha(await fs.readFile(path.join(work, 'script.json')));
  const spec = (await maybeJson(path.join(work, 'script.json'))).value;
  const segmentIds = spec.segments.map(s => s.id);
  const checks = {
    lessonIdentity: r.lesson === n,
    completeCoverage: r.complete_for_frozen_spec === true,
    noMissingIds: Array.isArray(r.missing_segment_ids) && r.missing_segment_ids.length === 0,
    specHashMatches: r.spec_sha256 === expected.specSha256 && r.spec_sha256 === currentSpecSha,
    inputIntegrity: r.source_audio_and_frozen_spec_unchanged === true,
    allSegmentsTested: r.tested_segments === segmentIds.length && r.expected_frozen_spec_segments === segmentIds.length && r.completed_wav_segments === segmentIds.length,
    segmentResultCoverage: Array.isArray(r.segment_results) && r.segment_results.length === segmentIds.length,
    chineseModel: r.supports_chinese_verified === true && r.is_multilingual === true,
    localOnly: r.audio_uploaded === false && r.remote_tts_calls === 0 && Array.isArray(r.blocked_network_attempts) && r.blocked_network_attempts.length === 0,
    validCandidateCount: Number.isInteger(r.candidate_count) && r.candidate_count >= 0 && r.candidate_count <= segmentIds.length,
  };
  if (!Object.values(checks).every(Boolean)) throw Error(`Lesson ${n} ASR completeness/integrity gate failed: ${JSON.stringify(checks)}`);
  const candidatesFile = path.join(work, 'local_asr', 'review_candidates.json'), candidates = (await maybeJson(candidatesFile)).value;
  if (!candidates || candidates.lesson !== n || candidates.candidate_count !== r.candidate_count || candidates.candidates?.length !== r.candidate_count) throw Error(`Lesson ${n} ASR candidate report is inconsistent`);
  return {report: file, reportSha256: sha(await fs.readFile(file)), checks, expectedSegments: segmentIds.length, testedSegments: r.tested_segments, candidateCount: r.candidate_count, candidatesFile, candidateSegmentIds: candidates.candidates.map(c => c.segment_id), weightedCerScreeningMetric: r.overall_character_weighted_cer, cachedSegments: r.cache_reused_segments, confirmedTtsDefectByThisWorker: false, pronunciationVerified: false, candidatesNeedIndependentReview: r.candidate_count > 0, note: 'Screening only. Neither CER nor candidate_count is an automatic TTS-error, regeneration, deletion, or publication decision.'};
}

try {
  await fs.access(python); await fs.access(helper); await fs.mkdir(root, {recursive: true});
  state = (await maybeJson(stateFile)).value || {schemaVersion: 1, course: '大学物理1', lessonCount: 16, createdAt: stamp(), lessons: {}, remoteTtsCalled: false, audioUploaded: false, regenerationPerformed: false, publicationPerformed: false};
  if (state.activeAsrPid && alive(state.activeAsrPid)) throw Error(`Previous ASR child PID ${state.activeAsrPid} is still alive for lesson ${state.activeAsrLesson}; do not duplicate it`);
  const oldLock = (await maybeJson(lockFile)).value;
  if (oldLock) {
    if (alive(oldLock.pid)) throw Error(`ASR batch already running with PID ${oldLock.pid}`);
    await fs.rename(lockFile, path.join(root, `asr_batch.dead-lock.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.json`));
  }
  await fs.writeFile(lockFile, JSON.stringify({pid: process.pid, token, startedAt: stamp(), from, to: 16, root}), {flag: 'wx'});
  ownLock = true;
  Object.assign(state, {pid: process.pid, status: 'running', from, to: 16, root, runStartedAt: stamp(), python, helper, threads: 4});
  delete state.error; delete state.activeAsrPid; delete state.activeAsrLesson;
  await save();
  console.log(JSON.stringify({phase: 'asr_worker_started', pid: process.pid, root, from, to: 16, pollSeconds: 30, localOnly: true, remoteTtsCalled: false, publicationPerformed: false}));
  for (let n = from; n <= 16; n++) {
    if (stopRequested) break;
    const work = workOf(n), entry = state.lessons[n] ||= {};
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
    state.status = 'screening'; entry.status = 'screening'; entry.startedAt ||= stamp(); entry.attemptStartedAt = stamp(); delete entry.waiting;
    await save();
    console.log(JSON.stringify({phase: 'local_asr_screening', lesson: n, expectedSegments: entry.ready.expectedSegments, existingReport: entry.ready.existingAsrReport}));
    const code = await runAsr(n, work);
    if (code !== 0) throw Error(`Lesson ${n} local ASR needs attention (exit ${code}); see ${path.join(work, 'asr_batch.log')}`);
    const verified = await verifyReport(n, work, entry.ready);
    Object.assign(entry, verified, {status: verified.candidateCount ? 'asr_complete_candidates_pending_review' : 'asr_complete_screening_only', completedAt: stamp()});
    await save();
    console.log(JSON.stringify({phase: 'lesson_asr_complete', lesson: n, testedSegments: entry.testedSegments, candidateCount: entry.candidateCount, pendingIndependentReview: entry.candidatesNeedIndependentReview, automaticTtsDefectVerdict: false, regenerationPerformed: false}));
    await audioBatch();
  }
  state.status = stopRequested ? 'stopped_after_current_job' : 'requested_range_asr_screening_complete_pending_candidate_review';
  state.finishedAt = stamp();
  state.summary = {completedLessons: Object.keys(state.lessons).filter(n => /^asr_complete_/.test(state.lessons[n].status)).map(Number).sort((a, b) => a - b), candidateCount: Object.values(state.lessons).reduce((sum, x) => sum + (x.candidateCount || 0), 0), confirmedTtsDefectsByThisWorker: 0, pronunciationVerified: false, publicationPerformed: false};
  await save();
  console.log(JSON.stringify({phase: state.status, summary: state.summary}));
} catch (e) {
  // A failed second launch cannot touch a live owner's checkpoints or lock.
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

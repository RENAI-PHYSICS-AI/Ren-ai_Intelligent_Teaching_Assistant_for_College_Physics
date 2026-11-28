// Pure LOCAL tests: no worker main(), child process, network, TTS, encoder, ASR,
// source mutation, publication or visual record. Files are synthetic private QA.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {PRODUCTION_ID,sha,readJson,hashFile,loadProductionPlan,validatePlanShape,validateNarrationBundle,validateStateBinding,savedOwnerIsAlive,assertExactPrivateFile,verifyAsrReport} from './full_physics_production_plan.mjs';
import {parseArguments,acquireOwnedLock} from './run_full_physics_course_batch.mjs';

const root=path.resolve('tmp/physics_teacher_voice_full_2ab_20261024');
const originalTools=['run_full_dawu1_audio_batch.mjs','run_full_dawu1_video_batch.mjs','run_full_dawu1_asr_batch.mjs','dawu1_production_revision.mjs','synthesize_physics_narration.mjs','align_physics_lesson_captions.mjs','mux_physics_full_lesson_video.mjs','publish_physics_full_lesson_video.mjs','update_full_dawu1_video_index.mjs','audit_full_dawu1_final_delivery.mjs'];
const before=Object.fromEntries(await Promise.all(originalTools.map(async n=>[n,await hashFile(path.join('tools',n))])));
const context=await loadProductionPlan(root),plan=context.plan,clone=o=>structuredClone(o),tests=[];
function pass(name,fn){fn();tests.push({name,passed:true});}
function rejects(name,fn){assert.throws(fn,undefined,name);tests.push({name,passed:true,negative:true});}
async function asyncRejects(name,fn){await assert.rejects(fn,undefined,name);tests.push({name,passed:true,negative:true});}
pass('real immutable 56-lesson plan loads without remote calls',()=>assert.equal(plan.lessons.length,56));
pass('explicit CLI, ordered all selection',()=>assert.deepEqual(parseArguments(['--phase=audio','--root='+root]),{phase:'audio',root,course:'all',checkOnce:false}));
for(const args of [[],['--phase=audio'],['--root='+root],['--phase=audio','--root='+root,'--root='+root],['--phase=audio','--root='+root,'--course=dawu1'],['--phase=audio','--root='+root,'--retry-missing-events'],['--phase=audio','--root='+root+' ']])rejects('CLI rejects '+JSON.stringify(args),()=>parseArguments(args));
const mutatePlan=(name,fn)=>rejects(name,()=>{const p=clone(plan);fn(p);validatePlanShape(p,root);});
mutatePlan('course 1 cannot enter plan',p=>p.courseOrder[0]='dawu1');
mutatePlan('20 lessons not silently truncated to 16',p=>p.courses[1].lessonCount=16);
mutatePlan('foreign public root rejected',p=>p.publicRoot=path.dirname(p.publicRoot));
mutatePlan('legacy long-segment allowance rejected',p=>p.maxUtteranceCharacters=135);
mutatePlan('cloud or foreign service rejected',p=>p.voiceProfile.serviceOrigin='https://example.com');
mutatePlan('different reference voice rejected',p=>p.voiceProfile.referenceSha256='0'.repeat(64));
mutatePlan('missing whole lesson rejected',p=>p.lessons.pop());
mutatePlan('reordered lessons rejected',p=>[p.lessons[0],p.lessons[1]]=[p.lessons[1],p.lessons[0]]);
mutatePlan('cross-course same-number work collision rejected',p=>p.lessons[16].workDirectory=p.lessons[0].workDirectory);
mutatePlan('page omission/reorder rejected',p=>p.lessons[0].scopePages=[1,3]);
mutatePlan('source path escaping this course rejected',p=>p.lessons[0].sourceDirectory=path.join(p.courses[1].sourceDirectory,'01_wrong'));
mutatePlan('source review from another course rejected',p=>p.lessons[0].reviewedNarrationFile=p.lessons[16].reviewedNarrationFile);
mutatePlan('missing fifth source baseline rejected',p=>delete p.lessons[0].sourceHashes['逐字稿.pdf']);

const l={...clone(plan.lessons[0]),scopePages:[1,2]};
const originals=[{page_number:1,title:'问题',role:'题目',narration_sha256:sha(Buffer.from('原题'))},{page_number:2,title:'问题',role:'题目与参考答案',narration_sha256:sha(Buffer.from('原答'))}];
const local={...context,inventory:{lessons:[{course:l.course,lesson_order:l.lessonNo,pages:originals}]}};
const source={schemaVersion:1,course:l.course,courseId:l.courseId,lessonNo:l.lessonNo,scopePages:l.scopePages,passed:true,allPagesActuallyRead:true,reviewer:'synthetic-local-test',sourceLessonMarkdownSha256:l.sourceHashes['lesson.md'].sha256,sourceTranscriptMarkdownSha256:l.sourceHashes['逐字稿.md'].sha256,pages:originals.map((p,i)=>({page:i+1,title:p.title,role:p.role,sourceNarrationSha256:p.narration_sha256,spokenText:i?'答案暂不预置。':'请独立判断。',changes:[],unresolvedErrors:[]}))};
const spec={course:l.course,courseId:l.courseId,lessonNo:l.lessonNo,fullLesson:true,scopePages:l.scopePages,moduleTitle:l.title,outputStem:'第01课_测试',sourceLessonPath:path.join(l.sourceDirectory,'lesson.md'),sourceTranscriptPath:path.join(l.sourceDirectory,'逐字稿.md'),segments:source.pages.map(p=>({id:'p0'+p.page+'-01',page:p.page,title:p.title,spokenText:p.spokenText,captionText:p.spokenText,sourceNarrationSha256:p.sourceNarrationSha256}))};
function bytes(o){return Buffer.from(JSON.stringify(o,null,2)+'\n');}
function bundle(s=spec,r=source,reviewOverride){const sb=bytes(s),rb=bytes(r),review=reviewOverride||{passed:true,course:l.course,courseId:l.courseId,lessonNo:l.lessonNo,scopePages:l.scopePages,segmentCount:s.segments.length,specSha256:sha(sb),sourceReviewSha256:sha(rb),allPagesReviewed:true,unresolvedErrors:[]};return [sb,bytes(review),rb];}
pass('exact reviewed question/answer pages pass structural gate',()=>assert.equal(validateNarrationBundle(local,l,...bundle()).spec.segments.length,2));
const mutateSpec=(name,fn)=>rejects(name,()=>{const s=clone(spec);fn(s);validateNarrationBundle(local,l,...bundle(s));});
mutateSpec('unsafe output name rejected',s=>s.outputStem='../old');
mutateSpec('whole module mistaken as full lesson rejected',s=>s.fullLesson=false);
mutateSpec('course/lesson identity collision rejected',s=>s.course='大学物理A');
mutateSpec('101 nonwhitespace characters rejected',s=>s.segments[0].spokenText='甲'.repeat(101));
mutateSpec('duplicate segment IDs rejected',s=>s.segments[1].id=s.segments[0].id);
mutateSpec('unsafe path-like segment ID rejected',s=>s.segments[0].id='../x');
mutateSpec('out-of-order question/answer rejected',s=>s.segments.reverse());
mutateSpec('changed reviewed speech rejected',s=>s.segments[1].spokenText='预置答案。');
mutateSpec('unreviewed divergent caption rejected',s=>s.segments[0].captionText='答案。');
mutateSpec('foreign segment source narrative hash rejected',s=>s.segments[0].sourceNarrationSha256='0'.repeat(64));
mutateSpec('omitted answer page rejected',s=>s.segments.pop());
const mutateReview=(name,fn)=>rejects(name,()=>{const r=clone(source);fn(r);validateNarrationBundle(local,l,...bundle(spec,r));});
mutateReview('mere existence without actual read attestation rejected',r=>r.allPagesActuallyRead=false);
mutateReview('unresolved content defect rejected',r=>r.pages[0].unresolvedErrors=['bad formula']);
mutateReview('explicit rejected page cannot be accepted',r=>r.pages[0].passed=false);
mutateReview('top-level source review errors rejected',r=>r.errors=['bad formula']);
mutateReview('top-level unresolved source review rejected',r=>r.unresolvedErrors=['bad formula']);
mutateReview('foreign source narration hash rejected',r=>r.pages[0].sourceNarrationSha256='0'.repeat(64));
mutateReview('question page mislabeled as answer rejected',r=>r.pages[0].role='题目与参考答案');
mutateReview('source review not bound to current transcript rejected',r=>r.sourceTranscriptMarkdownSha256='0'.repeat(64));
rejects('raw script SHA is not the canonical synth SHA',()=>{const b=bundle();const r=JSON.parse(b[1]);r.specSha256=sha(Buffer.from(JSON.stringify(spec)));validateNarrationBundle(local,l,b[0],bytes(r),b[2]);});
rejects('stale source-review hash rejected',()=>{const b=bundle();const r=JSON.parse(b[1]);r.sourceReviewSha256='0'.repeat(64);validateNarrationBundle(local,l,b[0],bytes(r),b[2]);});
const binding={schemaVersion:1,productionId:PRODUCTION_ID,root,phase:'audio',planSha256:context.planSha256};
pass('unchanged state plan binding passes',()=>validateStateBinding(binding,context,'audio'));
rejects('same root state may never rebind changed plan',()=>validateStateBinding({...binding,planSha256:'0'.repeat(64)},context,'audio'));
rejects('phase state collision rejected',()=>validateStateBinding(binding,context,'video'));
pass('dead owner plus live orphan child still blocks restart',()=>assert.deepEqual(savedOwnerIsAlive({pid:10,activeChildPid:20},p=>p===20),{alive:true,key:'activeChildPid',pid:20}));
pass('both confirmed dead permits archived recovery',()=>assert.deepEqual(savedOwnerIsAlive({pid:10,activeChildPid:20},()=>false),{alive:false}));
rejects('malformed child PID fails closed',()=>savedOwnerIsAlive({pid:10,activeChildPid:'20'},()=>false));

const testsParent=path.join(root,'pipeline_tests');await fs.mkdir(testsParent,{recursive:true});const temp=await fs.mkdtemp(path.join(testsParent,'local-'));
const lock=path.join(temp,'service.lock.json');
await fs.writeFile(lock,JSON.stringify({pid:10,activeChildPid:20}),{flag:'wx'});const lockHash=await hashFile(lock);
await asyncRejects('live other-course child cannot be displaced',()=>acquireOwnedLock(lock,{pid:30},p=>p===20));
pass('rejected duplicate does not mutate old lock',()=>assert.equal(lockHash,sha(Buffer.from(JSON.stringify({pid:10,activeChildPid:20})))));
assert.equal(await hashFile(lock),lockHash);
await acquireOwnedLock(lock,{pid:30,token:'test'},()=>false);
const lockFiles=await fs.readdir(temp);
pass('dead lock archived without deleting its evidence',()=>assert.equal(lockFiles.filter(n=>n.includes('.dead-')).length,1));

// Fully synthetic ASR bindings, not inference. Ordered result IDs and current
// audio bytes distinguish A lesson01 from B lesson01 even for reused ID names.
const work=path.join(temp,'fake-work'),asr=path.join(work,'local_asr'),audio=path.join(work,'audio');await fs.mkdir(asr,{recursive:true});await fs.mkdir(audio);
const testLesson={...l,workDirectory:work},testContext={...local,rootReal:await fs.realpath(root)};
await fs.writeFile(path.join(work,'script.json'),bytes(spec),{flag:'wx'});
const resultFiles=[];
for(const s of spec.segments){const audioFile=path.join(audio,s.id+'.wav');await fs.writeFile(audioFile,Buffer.from('synthetic-'+s.id),{flag:'wx'});const resultFile=path.join(asr,s.id+'.json');await fs.writeFile(resultFile,bytes({segment_id:s.id,page:s.page,expected_text:s.spokenText,audio_path:audioFile,audio_sha256:await hashFile(audioFile),audio_uploaded:false,network_blocked_during_inference:true}),{flag:'wx'});resultFiles.push(resultFile);}
const report={lesson:l.lessonNo,spec_path:path.join(work,'script.json'),complete_for_frozen_spec:true,missing_segment_ids:[],spec_sha256:sha(bytes(spec)),source_audio_and_frozen_spec_unchanged:true,tested_segments:2,completed_wav_segments:2,expected_frozen_spec_segments:2,segment_results:resultFiles,supports_chinese_verified:true,is_multilingual:true,audio_uploaded:false,remote_tts_calls:0,blocked_network_attempts:[],candidate_count:1};
const candidates={lesson:l.lessonNo,candidate_count:1,candidates:[{segment_id:spec.segments[0].id}]};
const reportFile=path.join(asr,'local_asr_report.json'),candidateFile=path.join(asr,'review_candidates.json');await fs.writeFile(reportFile,bytes(report),{flag:'wx'});await fs.writeFile(candidateFile,bytes(candidates),{flag:'wx'});
assert.equal((await verifyAsrReport(testContext,testLesson,spec)).testedSegments,2);tests.push({name:'complete ordered ASR exact text/WAV bindings pass without inference',passed:true});
const junction=path.join(temp,'test-alias');await fs.symlink(work,junction,'junction');
const aliasResult=path.join(junction,'local_asr',spec.segments[0].id+'.json');
assert.equal(await assertExactPrivateFile(testContext,aliasResult,resultFiles[0]),await fs.realpath(resultFiles[0]));tests.push({name:'in-root junction alias of exact same ASR result accepted by real identity',passed:true});
const realReport=clone(report);realReport.spec_path=await fs.realpath(report.spec_path);realReport.segment_results=await Promise.all(resultFiles.map(f=>fs.realpath(f)));
await fs.writeFile(reportFile,bytes(realReport));
for(const f of resultFiles){const d=await readJson(f);d.audio_path=await fs.realpath(d.audio_path);await fs.writeFile(f,bytes(d));}
assert.equal((await verifyAsrReport(testContext,testLesson,spec)).testedSegments,2);tests.push({name:'Python Path.resolve real tmp-junction report and WAV paths accepted',passed:true});
const outsideContext={...testContext,rootReal:await fs.realpath(path.join(temp,'fake-work','local_asr'))};
await asyncRejects('same-target alias outside authorized root rejected',()=>assertExactPrivateFile(outsideContext,path.join(audio,spec.segments[0].id+'.wav'),path.join(audio,spec.segments[0].id+'.wav')));
await fs.writeFile(reportFile,bytes(report));
for(const [name,mutator]of [
 ['ASR zero-candidate flag does not replace full coverage',r=>{r.complete_for_frozen_spec=false;r.candidate_count=0;}],
 ['ASR wrong raw spec rejected',r=>r.spec_sha256='0'.repeat(64)],
 ['ASR missing one result rejected',r=>r.segment_results.pop()],
 ['ASR reordered result IDs rejected',r=>r.segment_results.reverse()],
 ['ASR uploaded-audio flag rejected',r=>r.audio_uploaded=true],
 ['ASR network attempt rejected',r=>r.blocked_network_attempts=['blocked']],
 ['ASR foreign-course same ID path rejected',r=>r.segment_results[0]=path.join(temp,'other-course','p01-01.json')],
]){const r=clone(report);mutator(r);await fs.writeFile(reportFile,bytes(r));await asyncRejects(name,()=>verifyAsrReport(testContext,testLesson,spec));}
await fs.writeFile(reportFile,bytes(report));
await fs.writeFile(path.join(audio,spec.segments[0].id+'.wav'),Buffer.from('changed-after-ASR'));
await asyncRejects('ASR old result cannot approve newly changed WAV',()=>verifyAsrReport(testContext,testLesson,spec));
for(const n of originalTools)assert.equal(await hashFile(path.join('tools',n)),before[n],'Legacy file changed: '+n);
const output=path.join(temp,'test_report.json');
await fs.writeFile(output,JSON.stringify({schemaVersion:1,passed:true,tests,legacyToolsUnchanged:true,legacyHashes:before,guarantees:{workersStarted:0,childrenStarted:0,remoteCalls:0,ttsCalls:0,encodingCalls:0,asrCalls:0,publicWrites:0,actualVisualPassesCreated:0},syntheticFixtureDirectory:temp},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({passed:true,tests:tests.length,negative:tests.filter(x=>x.negative).length,report:output,workersStarted:0,remoteCalls:0,legacyToolsUnchanged:true},null,2));

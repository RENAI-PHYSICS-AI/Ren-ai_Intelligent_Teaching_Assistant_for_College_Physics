// Pure exact-hold and source-delta tests only. No actual plan/gate factory, I/O mutation, model or publisher.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {sha} from './full_physics_production_plan.mjs';
import {OLD_ROOT,LAYOUT_ROOT} from './prepare_physics_layout_revision.mjs';
import {enumerateOriginalHoldIssues as oldEnumerate} from './full_physics_layout_publication_gate.mjs';
import {ORIGINAL_LAYOUT_GATE_SHA256,A08_ORIGINAL_HOLD_SHA256,A08_ORIGINAL_HOLD_JSON_SHA256,A08_ORIGINAL_ISSUE_SHA256,A08_NAMED_WRAPPER,validateA08Lesson,validateNamedA08Wrapper,isExactA08OriginalCaptionHold,enumerateOriginalHoldIssues} from './full_physics_layout_publication_gate_a08_v2.mjs';
// Exact historical JSON data copied as a frozen pure fixture, not a new review/approval.
const RAW_HOLD={
  "schemaVersion": 1,
  "productionId": "physics-full-2ab-20261024",
  "planSha256": "990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b",
  "courseId": "dawua",
  "course": "大学物理A",
  "lessonNo": 8,
  "passed": false,
  "status": "hold_visual_source_diagram_and_caption_clipping",
  "reviewer": "root",
  "reviewedAt": "2026-10-24T15:25:00Z",
  "allPagesActuallyViewed": true,
  "scopePages": [
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    10,
    11,
    12,
    13,
    14,
    15,
    16,
    17,
    18,
    19,
    20,
    21,
    22,
    23,
    24,
    25,
    26,
    27
  ],
  "videoSha256": "8213ad4eca783946675ea1e60c709ee6d62633732cd05e41b365c956c07c0d21",
  "automatedReportSha256": "f93d05179e45200fafa52367f20e4c02265c03feba074d844b896ddd808adb1a",
  "allElevenAutomatedChecksPassed": true,
  "sourceHashesFileSha256": "fa75896976eedd6839cce2284e59b34b2a420f7562a7276f9f8d9aa68c45ec4f",
  "sourceFilesRehashedAndStillMatch": true,
  "unresolvedErrors": [
    {
      "page": 10,
      "title": "微例题｜细杆绕端点",
      "observation": "实际新视频p10答案图在图框底边裁掉完整原图的 I_O=I_C+Md²=ML²/3 公式和‘平行轴定理的中心轴必须通过质心’整行说明；不是仅背景空白减少。端点轴、中心轴与杆本身完整不代表整图完整。",
      "sourceAssetSha256": "6ed8786fce80883f57c4348275203d715bb02b33fac15962b1c95ef07860ecfa",
      "completeSourceReview": "static_answer_preflight_narration_20261024/dawua/lesson08/page-010-asset1-complete-source.png",
      "completeSourceReviewSha256": "f7d421d4f767dbddf11009b7a7f1083ef880c4941bd9208bf3a45ac7cdbe91ef",
      "actualDecodedFrame": "decoded_review_full/page-010-1.png",
      "actualDecodedFrameSha256": "fd5048fbda4ff6e31d405735fb2c8efe67f1f3b87fddf9af6756c468e14697d3",
      "completeSourceAssetActuallyViewed": true,
      "actualDecodedAnswerPageActuallyViewed": true
    }
  ],
  "otherActuallyViewedEvidence": {
    "contactSheets": [
      "review_sheets_full/pages-001-008.png",
      "review_sheets_full/pages-009-016.png",
      "review_sheets_full/pages-017-024.png",
      "review_sheets_full/pages-025-027.png"
    ],
    "enlargedPages": [
      6,
      10,
      15,
      18,
      22,
      27
    ],
    "historyObservation": "本课无历史人物页。",
    "mediaFramesIndex": "review_sheets_full/media_frames_index.json",
    "mediaFramesIndexSha256": "1bda408f4b617f724e2a9ed71fcb6be15fe7b2fcd3e6a7c8aebb1ca90cc72579",
    "mediaPage": 26,
    "mediaActualPhasesViewed": [
      969.9666666666666,
      972.1266666666667,
      974.8466666666666
    ],
    "mediaObservation": "实际解码三相位中两根杆转角、角速度均变化。中心轴I=0.333、alpha=0.540，端点轴I=1.333、alpha=0.135；同一相位omega约为4倍关系，模型不是静止截图。文字在独立区域，80px字幕底栏在原页脚下，未压正文/图景。",
    "questionAnswerObservation": "题目页保留，随后答案页包含原题和参考答案；已放大6/15/18/22，未见文字互压。27教材作业可读。"
  },
  "sourceOrPlanOrAudioChangedByReviewer": false,
  "publishedByReviewer": false,
  "pronunciationVerified": false,
  "captionSemanticAlignmentVerified": false,
  "limitations": "本记录为已实际看过整课真实解码页、选定放大页及全部媒体三相位后记录的视觉hold，不是通过。完整源图仅p10在本次另行实际放大对照；其他完整原图的静态预检仍以既有证据为准。不作逐句听审或逐词字幕语义认证，不改旧冻结计划/源/声音，不解除任何上游hold。"
};
const clone=structuredClone,encode=o=>Buffer.from(JSON.stringify(o));
function fixture(){const descriptor={path:path.join(OLD_ROOT,'dawua','lesson08','visual_review_hold.json'),sha256:A08_ORIGINAL_HOLD_SHA256};const lesson={courseId:'dawua',course:'大学物理A',lessonNo:8,scopePages:Array.from({length:27},(_,i)=>i+1),workDirectory:path.join(LAYOUT_ROOT,'dawua','lesson08')};const row={key:'dawua-08',courseId:'dawua',course:'大学物理A',lessonNo:8,targetPages:[10],initialUpstreamVisualHolds:[clone(descriptor)]};return {raw:clone(RAW_HOLD),descriptor,lesson,row};}
test('frozen complete JSON semantics and issue hash are actual unique projections, not just issue content',()=>{assert.equal(sha(encode(RAW_HOLD)),A08_ORIGINAL_HOLD_JSON_SHA256);assert.equal(sha(encode(RAW_HOLD.unresolvedErrors[0])),A08_ORIGINAL_ISSUE_SHA256);assert.equal(RAW_HOLD.status,'hold_visual_source_diagram_and_caption_clipping');});
test('old parser safely rejects the same untouched historical A08 hold',()=>{const f=fixture();assert.throws(()=>oldEnumerate(f.raw,f.descriptor,f.lesson,f.row),/unknown upstream hold shape/u);});
test('new compatibility accepts only this exact descriptor and entire JSON, never edits raw status or evidence',()=>{const f=fixture(),before=encode(f);assert.equal(isExactA08OriginalCaptionHold(f.raw,f.descriptor,f.lesson,f.row),true);assert.deepEqual(enumerateOriginalHoldIssues(f.raw,f.descriptor,f.lesson,f.row),[{issueIndex:0,page:10,originalIssueSha256:A08_ORIGINAL_ISSUE_SHA256}]);assert.deepEqual(encode(f),before);assert.equal(f.raw.passed,false);});
const negatives=[
 ['descriptor raw SHA',f=>f.descriptor.sha256='0'.repeat(64)],
 ['descriptor path',f=>f.descriptor.path=path.join(OLD_ROOT,'dawua','lesson08','other_visual_hold.json')],
 ['descriptor foreign root',f=>f.descriptor.path=path.join(LAYOUT_ROOT,'dawua','lesson08','visual_review_hold.json')],
 ['manifest missing descriptor',f=>f.row.initialUpstreamVisualHolds=[]],
 ['manifest wrong raw SHA',f=>f.row.initialUpstreamVisualHolds[0].sha256='0'.repeat(64)],
 ['manifest wrong path',f=>f.row.initialUpstreamVisualHolds[0].path=path.join(OLD_ROOT,'dawua','lesson09','visual_review_hold.json')],
 ['manifest malformed descriptor list',f=>f.row.initialUpstreamVisualHolds={}],
 ['wrong lesson',f=>f.lesson.lessonNo=f.raw.lessonNo=9],
 ['wrong course',f=>{f.lesson.courseId=f.raw.courseId='dawub';f.lesson.course=f.raw.course='大学物理B';}],
 ['wrong row key',f=>f.row.key='dawua-09'],
 ['wrong row course',f=>f.row.courseId='dawub'],
 ['wrong row Chinese name',f=>f.row.course='大学物理B'],
 ['wrong row number',f=>f.row.lessonNo=9],
 ['wrong target',f=>f.row.targetPages=[9]],
 ['expanded target',f=>f.row.targetPages=[10,11]],
 ['wrong whole scope',f=>f.raw.scopePages=f.lesson.scopePages=[10]],
 ['scope permutation',f=>{f.raw.scopePages.reverse();f.lesson.scopePages.reverse();}],
 ['unknown schema',f=>f.raw.schemaVersion=2],
 ['foreign production',f=>f.raw.productionId+='-other'],
 ['foreign old plan',f=>f.raw.planSha256='0'.repeat(64)],
 ['passed old hold',f=>f.raw.passed=true],
 ['status suffix',f=>f.raw.status+='-other'],
 ['missing issue',f=>f.raw.unresolvedErrors=[]],
 ['extra issue',f=>f.raw.unresolvedErrors.push(clone(f.raw.unresolvedErrors[0]))],
 ['issue page changed',f=>f.raw.unresolvedErrors[0].page=11],
 ['issue observation changed',f=>f.raw.unresolvedErrors[0].observation+=' changed'],
 ['issue source asset changed',f=>f.raw.unresolvedErrors[0].sourceAssetSha256='0'.repeat(64)],
 ['old MP4 changed',f=>f.raw.videoSha256='0'.repeat(64)],
 ['extra empty field outside issue',f=>f.raw.additionalUnknownField=[]],
 ['extra unknown errors',f=>f.raw.errors=['unreviewed']],
 ['extra empty errors not in exact old JSON',f=>f.raw.errors=[]],
 ['media index changed outside issue',f=>f.raw.otherActuallyViewedEvidence.mediaFramesIndexSha256='0'.repeat(64)],
 ['old limitation replaced',f=>f.raw.limitations='rewritten'],
 ['old caption semantic claim changed',f=>f.raw.captionSemanticAlignmentVerified=true],
];
for(const [label,mutate]of negatives)test('exact A08 compatibility refuses '+label,()=>{const f=fixture();mutate(f);assert.equal(isExactA08OriginalCaptionHold(f.raw,f.descriptor,f.lesson,f.row),false);assert.throws(()=>enumerateOriginalHoldIssues(f.raw,f.descriptor,f.lesson,f.row));});
test('a status rewrite to the ordinary old shape is not this exact compatibility',()=>{const f=fixture();f.raw.status='hold_visual_source_diagram_clipping';assert.equal(isExactA08OriginalCaptionHold(f.raw,f.descriptor,f.lesson,f.row),false);});
test('new gate actual lesson entry remains A08 only and all27 pages',()=>{assert.equal(validateA08Lesson(fixture().lesson),true);});
for(const [label,mutate]of [['A01',l=>l.lessonNo=1],['B08',l=>l.courseId='dawub'],['Chinese name',l=>l.course='大学物理B'],['one page omitted',l=>l.scopePages.pop()],['order changed',l=>l.scopePages.reverse()],['old work',l=>l.workDirectory=path.join(OLD_ROOT,'dawua','lesson08')],['different new work',l=>l.workDirectory=path.join(LAYOUT_ROOT,'dawua','lesson09')]])test('actual lesson restriction refuses '+label,()=>{const l=fixture().lesson;mutate(l);assert.throws(()=>validateA08Lesson(l));});
test('only exact unique named wrapper can authorize mutation',()=>assert.equal(validateNamedA08Wrapper(A08_NAMED_WRAPPER),true));
for(const file of [undefined,'','publish_full_physics_course_video.mjs',path.resolve('tools/full_physics_layout_publication_gate_a08_v2.mjs'),path.resolve('tools/publish_full_physics_course_video_copy.mjs'),A08_NAMED_WRAPPER+' '])test('mutation route refuses '+String(file),()=>assert.throws(()=>validateNamedA08Wrapper(file)));
test('machine reversal of approved A08 deltas and exact bridge wiring plus header equals old a040 raw bytes',async()=>{const old=await fs.readFile(new URL('./full_physics_layout_publication_gate.mjs',import.meta.url)),fresh=await fs.readFile(new URL('./full_physics_layout_publication_gate_a08_v2.mjs',import.meta.url),'utf8');assert.equal(sha(old),ORIGINAL_LAYOUT_GATE_SHA256);let s=fresh;const marker='// The fixed PDF-layout release gate.';assert.equal(s.indexOf(marker),262);s=s.slice(s.indexOf(marker));const start=s.indexOf('export const ORIGINAL_LAYOUT_GATE_SHA256='),end=s.indexOf('export function resolveVisualSamplePath');assert.ok(start>0&&end>start);s=s.slice(0,start)+s.slice(end);function once(a,b){assert.equal(s.split(a).length,2,'exact one delta '+a);s=s.replace(a,b);}once(' const originalA08CaptionHold=isExactA08OriginalCaptionHold(raw,descriptor,lesson,row);\n','');once("||originalA04CaptionHold||originalA08CaptionHold)","||originalA04CaptionHold)");once(' validateA08Lesson(lesson);\n','');once(' validateNamedA08Wrapper(process.argv[1]);validateA08Lesson(lesson);\n','');once(" check(opts.course==='dawua'&&opts.lesson===8,'A08 compatibility CLI accepts only dawua lesson8');\n",'');once("import {ASR_INHERITANCE_NAME,verifyA08AsrInheritance as verifyAsrInheritance} from './physics_a08_asr_junction_inheritance.mjs';","import {ASR_INHERITANCE_NAME,verifyAsrInheritance} from './physics_layout_asr_inheritance.mjs';");once(" await readExactFile(path.resolve('tools'),path.resolve('tools/physics_a08_asr_junction_inheritance.mjs'),'3080075cd89f42d8deb7a9c4265d0d268e0f587dc059184a996c88fe269bc9fc');\n",'');assert.ok(Buffer.from(s).equals(old),'every old guard/function/line must remain byte exact after reversal');assert.equal(sha(Buffer.from(s)),ORIGINAL_LAYOUT_GATE_SHA256);});
test('no standalone main invocation or dispatch modification; mutation identity check precedes every lock',async()=>{const s=await fs.readFile(new URL('./full_physics_layout_publication_gate_a08_v2.mjs',import.meta.url),'utf8');assert.doesNotMatch(s,/if\s*\(process\.argv\[1\]/u);assert.match(s,/async function withPublicationLock\(revision,lesson,operation\)\{\n validateNamedA08Wrapper\(process\.argv\[1\]\);validateA08Lesson\(lesson\);\n const loaded=/u);assert.match(s,/export async function verifyLayoutPublicationPreparation[^]*?\{\n validateA08Lesson\(lesson\);/u);});
test('bridge wiring is exactly one import alias and one entry hash guard relative to archived8d52',async()=>{const old=await fs.readFile(new URL('../tmp/physics_courseware_layout_revision_20261024/design/A08_GATE_AND_INDEX_BEFORE_JUNCTION_BRIDGE_INVENTORY_20261026_001/full_physics_layout_publication_gate_a08_v2.mjs',import.meta.url)),fresh=await fs.readFile(new URL('./full_physics_layout_publication_gate_a08_v2.mjs',import.meta.url),'utf8');assert.equal(sha(old),'8d52dfda212369760e6406f5bb1920c4a119fd62893093b9b1c77c09b70df34e');const alias="import {ASR_INHERITANCE_NAME,verifyA08AsrInheritance as verifyAsrInheritance} from './physics_a08_asr_junction_inheritance.mjs';",guard=" await readExactFile(path.resolve('tools'),path.resolve('tools/physics_a08_asr_junction_inheritance.mjs'),'3080075cd89f42d8deb7a9c4265d0d268e0f587dc059184a996c88fe269bc9fc');\n";assert.equal(fresh.split(alias).length,2);assert.equal(fresh.split(guard).length,2);assert.ok(Buffer.from(fresh.replace(alias,"import {ASR_INHERITANCE_NAME,verifyAsrInheritance} from './physics_layout_asr_inheritance.mjs';").replace(guard,'')).equals(old));const entry=fresh.indexOf('export async function verifyLayoutPublicationPreparation(');assert.ok(fresh.indexOf(guard,entry)>entry&&fresh.indexOf(guard,entry)<fresh.indexOf('const actual=await loadLayoutRevision(',entry));});
test('frozen A08 bridge retains original certificate filename; no factory is invoked',async()=>{const raw=await fs.readFile(new URL('./physics_a08_asr_junction_inheritance.mjs',import.meta.url));assert.equal(sha(raw),'3080075cd89f42d8deb7a9c4265d0d268e0f587dc059184a996c88fe269bc9fc');const bridge=await import('./physics_a08_asr_junction_inheritance.mjs'),original=await import('./physics_layout_asr_inheritance.mjs');assert.equal(bridge.ASR_INHERITANCE_NAME,original.ASR_INHERITANCE_NAME);assert.equal(typeof bridge.verifyA08AsrInheritance,'function');});


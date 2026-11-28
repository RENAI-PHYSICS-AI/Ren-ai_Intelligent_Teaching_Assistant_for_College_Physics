// UNUSED V2 fixed A13 merge. V1 remains frozen. Only namespace/native terminal sampling changes.
// Default only describes. Only a separately Root-approved --create-review may
// exclusively create the one Pi formal review. No inference, playback, source,
// hold, bridge, gate, publisher, index, subprocess or network operation exists.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,loadProductionPlan,validateNarrationBundle,verifyAsrReport} from './full_physics_production_plan.mjs';
import {validateAsrReviewShape,verifyIndependentAsrReview} from './full_physics_publication_gate.mjs';
import {readPcmWav} from './align_physics_lesson_captions.mjs';

const SELF=fileURLToPath(import.meta.url),TOOLS=path.dirname(SELF),WORKSPACE=path.dirname(TOOLS);
export const ROOT=path.join(WORKSPACE,'tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const ROOT_REAL=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const WORK=path.join(ROOT,'dawua/lesson13'),IND='asr_independent/dawua/lesson13',CLIPS=IND+'/listening_hold_clips';
export const OUTPUT=path.join(WORK,'asr_review_full.json');
const hash=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=x=>structuredClone(x),jb=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const need=(x,s)=>{if(!x)throw Error('Fixed A13 review merge: '+s);},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x),at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const rel=n=>'dawua/lesson13/'+n,p=n=>path.join(ROOT,n),ref=(n,h)=>({path:p(n),sha256:h});
export const PINS=Object.freeze({plan:'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',spec:'6b6795ab7d01a136b133a823d4c595cbe186b73c7949e6c69e8a0ae54cb514c1',voice:'ff120e2580429742b6dc64ae6bb6559f47ef05e3836d9c6bb9293806b701febf',narration:'ac27eef4f7be4cda164f1fabbebd08cac4adde2e443125824c45fe86766baa58',source:'6133f48d210171e2eaa6a948827d3a9845b990b99a5a4d00e6ca2f50fd587fc7',hold:'c98f7246c6160dde27ae23decd8495abe1311d1611fc8fded7bcaff110a7be5d',base:'fe29529ce36e74955f21ad031fa04cdeea3fe2ae6914e803e495f833c7e8b860',candidates:'5d3f5144025b16137db48289b292eaaae319a2b0babcc33bf742bb5f6775857b',coverage:'ea7424ae454d9b99e0e364ebf06b33e9202064fee764eb4763f1cfecba19f8c7',aggregate:'737a0cda2b0cffae9a958dbe49a99880a6b97cb5ed381f4f0fbb6783bda20f17',human:'f97e23b88d9553dd027452e959749dc3cc00d88452e5c21f3d54547b4836e9cc',request:'e274ae126a9165131914a29bf1eb7a4534a229e22397dcc25ec29b6ea53bc675',presented:'06251e6ae2318efd30c82b3bf855fa4cdc677b9af8c8264b5b41752963039f27',profile:'4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1',reference:'ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e'});
export const IDS=Object.freeze(('p01-01 p02-01 p02-02 p02-03 p03-01 p03-02 p03-03 p04-01 p04-02 p04-03 p05-01 p05-02 p05-03 p06-01 p06-02 p06-03 p07-01 p07-02 p07-03 p08-01 p08-02 p08-03 p09-01 p09-02 p09-03 p10-01 p10-02 p10-03 p11-01 p11-02 p11-03 p12-01 p12-02 p12-03 p13-01 p13-02 p13-03 p14-01 p14-02 p14-03 p15-01 p15-02 p16-01 p16-02 p16-03 p17-01 p17-02 p17-03 p18-01 p18-02 p18-03 p19-01 p19-02 p19-03 p20-01 p20-02 p20-03 p21-01 p21-02 p22-01 p22-02 p22-03 p23-01 p23-02 p23-03 p24-01 p24-02 p25-01 p25-02 p25-03 p26-01 p26-02 p26-03 p27-01 p27-02 p27-03 p28-01 p28-02 p28-03 p29-01 p29-02 p30-01 p30-02 p30-03').split(' '));
export const CANDIDATES=Object.freeze(['p04-01','p07-01','p10-01','p10-03','p17-03','p24-01','p27-01']);
// Exact original result / retained started raw pins, not a repeat-run selector.
export const SMALL=Object.freeze([
 ['p04-01','afb78a5c9c48203ac44ce748c3a856d174b63173607b6789e13c12d1caeebf36','c070f28680a7568d1102d40e643ce2ab5deb44191611b6cc5d437800de101b08'],
 ['p04-02','a955cfbe632f88a0db110d5b946ab106b2ef3a66b24041f5d2bb7c778902701c','2a931c49cb4bf3e067fdafc020d8e6300dd1b411b78a99a0184d34a9d344f72e'],
 ['p07-01','cd740f64034727a74096dbffc5286c31928e89688a575c27770cde758ce52566','cefbcc72ef4ec6b2ba5be6fd9b2ab35254c66c78b581b10416d9fec06d0e4b69'],
 ['p10-01','98c17a2cd0a3e242d0adf65cfb32db17e3752edc19f942a3f2eeb67f9c2b3532','ea333aaff9c84bb47a0c971de56a191e8adb640ee32e5eae883d3084213de97e'],
 ['p10-03','1aab5bebd69307f2beee39efe7dd92624a7c7ad528c10217de55ff6d35087edb','5e5ac1b4cc83c4e8fecdc1b54ade297aad7ad6e8774c0320cfa6349cdcf54d43'],
 ['p17-01','cc325a1cd44537033d503c0ca154ab7defe9e8a211156cca3516eb8e256b4d10','67c652ac1e0ac72828ccc798d91ad9b083ea71ecde6b9e6c8318c41840bc4d42'],
 ['p17-03','66eb578c220978cc6cb79c04d1b3359c757a0cb0deaf66c6cd1e82088bd5b6d7','0a332c6261bbebca40bc9ce06e87043e258fb87b5d1d453dbfa94b3c51ce41a0'],
 ['p19-02','766668d4aa90b1fa905144b6097210bef2edfc5e73865be10544851262b41cfc','05ba260635797413e5c17f3e5d88c7f757095a9682c247eb24e5ba92fb52f836'],
 ['p21-01','a9a09c55151fc678bb88d11cd6bba0f36fdba285fc84e447ab748746f90013a0','18a277009fab823698ff0ca14921ff41307631514c2a1ae4feb33e7564260795'],
 ['p21-02','1977dee23963459193fe41b1588ec780955efc44f1519308a2f9801da91e948e','46ebbb3221d5ffbf79b1a80f4021a2a7f7955dd20be4432a9593955ed27a0a3d'],
 ['p23-01','7d641d64aecdc26d9118f20ac600692f67fe640b1530105ce67f2cbab2707f47','3588010bad78d11dcbfce71ca72fc379bd7cce8416fcc061ba1616b9b3742f75'],
 ['p24-01','6a6d5197560aced3d84750df8d9212a81b090fdf6599848c96330dec44579e08','bed63e8d5a1f0ff2f0094086ca85d4c76f6117f01c07b5d25c3be7ad6e321518'],
 ['p27-01','a19356f6acbbd345510079d1bfaf4dabf834168d699b04562f81dcafa7797cb7','a12812aa327a7d20092445a0e9b4d241c51fffeb0138c743bbfa35b37cc8175a']
].map(Object.freeze));
export const QUESTION_ID='["request_user_input_async","call_bd559ab443294505945c3ebc2573d9ef",0]';
export const QUESTION='请确认大学物理A第13课刚展示的两段短录音：①“一点三五乘十的六次方牛顿每库仑”；②“八点三九乘十的六次方米每秒”，其中“六次方”是否均读对？若有误，请注明①或②及实际读法。其他课继续制作。';
export const ITEMS=Object.freeze([
 {id:'p19-02',page:19,phrase:'一点三五乘十的六次方牛顿每库仑',wav:'0325361c20b16a87d2236fcf5703f3ba2cc86cfa6fc6b71a28bf455ada9f4fec',clip:'p19-02_8.4-12.0.wav',clipSha:'1f1fff575bd6ed3d2df2d3130238d382d3cc47c31f16986c3ec93fd4b75d9aa7',frames:[201600,288000],pcm:'d15552c1986e2c104b8d83b6502485a5f43b211b45a48d648ddfb9b914353a10'},
 {id:'p21-02',page:21,phrase:'八点三九乘十的六次方米每秒',wav:'7bade5dc066bd6456c8e919548b8ee900ac593d1361b4df8125ec30a9b79f081',clip:'p21-02_0.0-4.1.wav',clipSha:'7004192387136f7ab65cbfde24bf257d700a39ca28c3a051356a88756d00867e',frames:[0,98400],pcm:'3908dc597ab3c6ed5076a9e600cf4bdb029c84e8b584b2e5a29e07a569f0dd72'}
].map(Object.freeze));
const META=Object.freeze({plan:['production_plan.json','plan'],spec:[rel('script.json'),'spec'],voice:[rel('voice_state.json'),'voice'],narration:[rel('narration_review.json'),'narration'],source:['reviewed_narration/dawua/lesson13.json','source'],hold:[rel('asr_review_hold.json'),'hold'],base:[rel('local_asr/local_asr_report.json'),'base'],candidates:[rel('local_asr/review_candidates.json'),'candidates'],coverage:[IND+'/source_and_asr_coverage_audit.json','coverage'],aggregate:[IND+'/independent_review-20261024T183226-fd49993d31.json','aggregate'],human:['manual_listening_requests/USER_CONFIRMATIONS_A13_A17_20261025_001.json','human'],request:[CLIPS+'/listening_request.json','request'],presented:[CLIPS+'/USER_QUESTION_PRESENTED_20261025_001.json','presented']});
const DEPENDENCIES=Object.freeze([['full_physics_production_plan.mjs','94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04'],['full_physics_publication_gate.mjs','1dea3b1c9721c40510dc8fd7dd78343bc15ef08291d8d4022b540088d29b0d9c'],['align_physics_lesson_captions.mjs','28996552cd7477b97c04ae144a02a9e67e40e7934f3596209370c3b2c45b5590']]);
const pages=()=>Array.from({length:30},(_,i)=>i+1),empty=(x,label)=>{for(const k of ['errors','unresolvedErrors'])if(Object.hasOwn(x,k))need(Array.isArray(x[k])&&x[k].length===0,label+'.'+k+' must be []');};
export function parseA13MergeArguments(args){need(Array.isArray(args)&&(!args.length||same(args,['--create-review'])),'only default UNUSED description or one --create-review is allowed');return {create:args.length===1};}
export function validateA13Digests(d){for(const [k,h]of Object.entries(PINS))need(d?.[k]===h,'fixed raw binding differs: '+k);return true;}
export function requireKnownA13Alias(given,relative){need(at(given,p(relative))||at(given,path.join(ROOT_REAL,relative)),'foreign evidence alias: '+relative);return p(relative);}
export function validateOriginalContiguousPcm(sourceBytes,clipBytes,frames,pcmSha){
 const a=readPcmWav(sourceBytes),b=readPcmWav(clipBytes);for(const w of [a,b])need(w.channels===1&&w.sampleRate===24000&&w.bits===16&&w.format===1,'original PCM must be mono24k16');
 need(Array.isArray(frames)&&frames.length===2&&frames.every(Number.isSafeInteger)&&frames[0]>=0&&frames[1]>frames[0]&&frames[1]<=a.samples,'original PCM frame interval differs');
 need(b.data.equals(a.data.subarray(frames[0]*2,frames[1]*2))&&hash(b.data)===pcmSha,'clip is not exact contiguous original PCM');return true;
}
export function validateA13MergeSemantics(input){
 const {spec,hold,human,request,presented,coverage,aggregate,candidates}=input;
 need(IDS.length===84&&new Set(IDS).size===84,'fixed84 constant corrupted');
 need(spec?.fullLesson===true&&spec.courseId==='dawua'&&spec.course==='大学物理A'&&spec.lessonNo===13&&same(spec.scopePages,pages())&&same(spec.segments?.map(s=>s.id),IDS),'fixed A13 thirty-page84 speech identity differs');
 need(hold?.kind==='actual_all_segment_asr_review_with_unresolved_exponent_readings'&&hold.status==='held_pending_two_specific_exponent_listening_confirmations'&&hold.passed===false&&hold.confirmedTtsDefect===false&&hold.pronunciationVerified===false&&hold.captionSemanticAlignmentVerified===false,'old hold shape/limits differ');
 need(hold.productionId===PRODUCTION_ID&&hold.productionPlanSha256===PINS.plan&&hold.courseId==='dawua'&&hold.course==='大学物理A'&&hold.lessonNo===13&&same(hold.scopePages,pages())&&hold.specSha256===PINS.spec&&hold.voiceStateSha256===PINS.voice&&hold.asrReportSha256===PINS.base&&hold.asrCandidatesSha256===PINS.candidates,'old hold identity/bindings differ');
 need(hold.reviewer==='/root/courses_2ab_inventory'&&hold.reviewedAt==='2026-10-24T18:35:18Z'&&hold.allSegmentsCoverageReviewed===true&&hold.allExpectedAndBaseTranscriptsActuallyRead===true&&hold.allSelectedSmallTranscriptsActuallyRead===true,'actual prior reader/time/full-text provenance missing');
 need(Array.isArray(hold.errors)&&!hold.errors.length&&same(hold.segmentIds,IDS)&&same(hold.candidateSegmentIds,CANDIDATES)&&same(hold.decisions?.map(d=>d.segmentId),CANDIDATES)&&same(hold.unresolvedErrors?.map(u=>u.segmentId),ITEMS.map(x=>x.id)),'exact84/seven/two original scope differs');
 need(hold.sourceReviewSha256===PINS.source&&hold.narrationReviewSha256===PINS.narration&&hold.approvedProfileSha256===PINS.profile&&hold.referenceSha256===PINS.reference,'prior source/narration/profile bindings differ');
 need(same(hold.smallRun?.selectedSegmentIds,SMALL.map(x=>x[0]))&&hold.smallRun.token==='fd49993d31e843a6bda6e845e0251537'&&hold.smallRun.exitCode===0&&hold.smallRun.fullSegmentInferenceOnly===true&&hold.smallRun.initialPromptUsed===false&&hold.smallRun.hotwordsUsed===false&&hold.smallRun.windowInferenceRun===false,'prior one fixed13small reading provenance differs');
 need(hold.coverageEvidence?.length===3,'prior coverage references differ');for(const [i,key]of ['base','coverage','aggregate'].entries()){const e=hold.coverageEvidence[i];need(e.sha256===PINS[key],'prior coverage raw SHA differs');requireKnownA13Alias(e.path,META[key][0]);}
 for(const d of hold.decisions)empty(d,'prior candidate');
 need(same(candidates?.candidates?.map(x=>x.segment_id),CANDIDATES)&&candidates.candidate_count===7,'seven actual candidates differ');
 need(coverage?.frozen_segment_count===84&&coverage.base_asr_reported_count===84&&same(coverage.segments?.map(x=>x.id),IDS)&&coverage.ordered_coverage_exact===true&&coverage.all_wav_voice_state_asr_hashes_match===true&&coverage.passed===true,'prior all84 coverage differs');
 for(const d of [...hold.decisions,...hold.unresolvedErrors]){const row=coverage.segments.find(x=>x.id===d.segmentId),small=SMALL.find(x=>x[0]===d.segmentId);need(d.evidence?.length===2&&hex(row.base_asr_result_sha256)&&d.evidence[0].sha256===row.base_asr_result_sha256&&d.evidence[1].sha256===small[1],'original decision/raw result refs differ');requireKnownA13Alias(d.evidence[0].path,rel('local_asr/'+d.segmentId+'.json'));requireKnownA13Alias(d.evidence[1].path,IND+'/'+d.segmentId+'.json');}
 need(aggregate?.rawSpecSha256===PINS.spec&&aggregate.productionPlanSha256===PINS.plan&&same(aggregate.requested_segment_ids,SMALL.map(x=>x[0]))&&aggregate.protected_inputs_unchanged===true&&same(aggregate.blocked_network_attempts,[])&&aggregate.audio_uploaded===false&&aggregate.remote_tts_calls===0,'fixed original13small run differs');
 need(human?.kind==='user_supplied_narrow_listening_confirmations_not_full_asr_pass'&&human.schemaVersion===1&&human.productionId===PRODUCTION_ID&&human.productionPlanSha256===PINS.plan&&human.wholeLessonListeningClaimed===false&&human.allSegmentPronunciationVerified===false,'raw human-record identity/limits differ');
 const matches=human.confirmations?.filter(x=>x.courseId==='dawua'&&x.lessonNo===13);need(matches?.length===1&&human.confirmations.indexOf(matches[0])===0,'exact one original A13 entry required, not A17');const h=matches[0];
 need(h.questionItemId===QUESTION_ID&&h.question===QUESTION&&h.verbatimUserAnswer==='两段均读对'&&h.rawScriptSha256===PINS.spec&&h.unchangedOriginalHoldSha256===PINS.hold&&h.request.sha256===PINS.request,'exact narrow human question/answer/raw binding differs');requireKnownA13Alias(h.request.path,META.request[0]);
 need(request?.kind==='two_fixed_original_pcm_clips_pending_direct_user_listening'&&request.courseId==='dawua'&&request.lessonNo===13&&request.rawSpecSha256===PINS.spec&&request.voiceStateSha256===PINS.voice&&request.originalHold.sha256===PINS.hold&&request.userAnswerReceived===false&&request.holdCleared===false,'immutable historical request changed');
 need(presented?.courseId==='dawua'&&presented.lessonNo===13&&presented.originalRequestSha256===PINS.request&&presented.asyncQuestionText===QUESTION&&presented.requestToolAccepted===true,'actual presentation binding differs');requireKnownA13Alias(presented.originalRequestPath,META.request[0]);
 need(same(h.confirmedItems?.map(x=>x.segmentId),ITEMS.map(x=>x.id))&&same(request.clips?.map(x=>x.segmentId),ITEMS.map(x=>x.id))&&same(presented.displayedClips?.map(x=>x.segmentId),ITEMS.map(x=>x.id)),'exact two confirmed/requested/presented IDs/order required');
 for(const [i,x]of ITEMS.entries()){const u=hold.unresolvedErrors[i],c=h.confirmedItems[i],m=request.clips[i],v=presented.displayedClips[i],s=spec.segments.find(s=>s.id===x.id);
  need(u.page===x.page&&u.expectedPhrase===x.phrase&&u.sourceAudioSha256===x.wav&&c.page===x.page&&c.questionFocus==='六次方'&&c.confirmedRequestedPhrase===x.phrase&&c.originalWavSha256===x.wav&&c.clipSha256===x.clipSha,'one original uncertainty/human confirmation differs');
  need(m.page===x.page&&m.expectedPhrase===x.phrase&&m.fullExpectedText===s.spokenText&&s.page===x.page&&s.spokenText.includes(x.phrase)&&m.sourceWav.sha256===x.wav&&m.clip.sha256===x.clipSha&&same(m.fixedRangeFrames,x.frames)&&m.pcmSha256===x.pcm&&m.originalFrameSliceSha256===x.pcm&&m.listeningConfirmed===false,'original request full text/raw PCM metadata differs');
  need(v.expectedPhrase===x.phrase&&v.sha256===x.clipSha,'displayed clip differs');requireKnownA13Alias(m.sourceWav.path,rel('audio/'+x.id+'.wav'));requireKnownA13Alias(m.clip.path,CLIPS+'/'+x.clip);requireKnownA13Alias(v.path,CLIPS+'/'+x.clip);
 }return h;
}
export function a13CoverageReferences(){return [...Object.values(META).map(([n,k])=>ref(n,PINS[k])),...SMALL.flatMap(([id,a,b])=>[ref(IND+'/'+id+'.json',a),ref(IND+'/'+id+'.started.json',b)]),...ITEMS.flatMap(x=>[ref(rel('audio/'+x.id+'.wav'),x.wav),ref(CLIPS+'/'+x.clip,x.clipSha)])];}
export function buildA13CandidateReview(input,reviewedAt){
 const h=validateA13MergeSemantics(input),hold=input.hold;need(typeof reviewedAt==='string'&&Number.isFinite(Date.parse(reviewedAt)),'valid actual merge time required');
 const review={schemaVersion:1,kind:'full_asr_text_evidence_merge_of_prior_actual_reading_and_two_exact_human_confirmations',productionId:PRODUCTION_ID,productionPlanSha256:PINS.plan,courseId:'dawua',course:'大学物理A',lessonNo:13,scopePages:pages(),passed:true,reviewer:'/root',reviewedAt,allSegmentsCoverageReviewed:true,specSha256:PINS.spec,voiceStateSha256:PINS.voice,sourceReviewSha256:PINS.source,narrationReviewSha256:PINS.narration,approvedProfileSha256:PINS.profile,referenceSha256:PINS.reference,asrReportSha256:PINS.base,asrCandidatesSha256:PINS.candidates,segmentIds:clone(IDS),candidateSegmentIds:clone(CANDIDATES),coverageEvidence:a13CoverageReferences(),decisions:clone(hold.decisions),supplementalObservations:clone(hold.supplementalObservations),priorHoldPreservedSha256:PINS.hold,
  priorReadingProvenance:{record:ref(META.hold[0],PINS.hold),reader:hold.reviewer,readAt:hold.reviewedAt,all84ExpectedAndBaseActuallyReadAtThatTime:true,all13SelectedSmallActuallyReadAtThatTime:true,originalSmallRun:clone(hold.smallRun),newFullTextReadingClaimed:false,newWholeLessonListeningClaimed:false},
  directListeningConfirmation:{...ref(META.human[0],PINS.human),courseId:'dawua',lessonNo:13,confirmationEntryIndex:0,questionItemId:QUESTION_ID,userAnswerVerbatim:h.verbatimUserAnswer,confirmedFocusOnly:'六次方',wholeLessonListeningClaimed:false},listeningClipManifest:ref(META.request[0],PINS.request),actualQuestionPresentation:ref(META.presented[0],PINS.presented),
  resolvedPriorUncertainties:ITEMS.map(x=>({segmentId:x.id,page:x.page,sourceAudioSha256:x.wav,confirmedPhrase:x.phrase,confirmedFocusOnly:'六次方',clipSha256:x.clipSha,fixedRangeFrames:clone(x.frames),pcmSha256:x.pcm,resolution:'原两模型的六次方转写歧义，现仅由同一原PCM短片的本条直接真人回答消除；不借正确物理答案、别课或相邻WAV，不扩展成全句/全课听审。'})),unresolvedErrors:[],errors:[],confirmedTtsDefect:false,pronunciationVerified:false,captionSemanticAlignmentVerified:false,
  note:'本记录是既有真实84段预期/base、7候选及固定13small全文人工文字审核的证据合并，不宣称Root重新全文阅读或听过整课。原reader/time和原hold字节明确保留；仅把exact A13 questionItem的两项六次方真人答复绑定至原WAV/无损clip，不扩展为单位/全部音节听审。ASR与字节覆盖不是听审、未逐句听审；原版式hold、源提交、新片视觉/媒体/字幕及发布门均另行必须满足。无新识别/配音/裁片/提问。'};
 validateAsrReviewShape(review,{context:{planSha256:PINS.plan},lesson:{courseId:'dawua',course:'大学物理A',lessonNo:13,scopePages:pages()},spec:input.spec,asr:{specSha256:PINS.spec,reportSha256:PINS.base,candidatesSha256:PINS.candidates,candidateSegmentIds:CANDIDATES}});return review;
}

// Bounded read ledger: fixed Pi files plus three fixed code dependencies/profile.
// This is never a general JSON-reference crawler or an original ASR worker.
export const A13_NATIVE_KEYS=Object.freeze(['dev','ino','nlink','size','mode','mtimeNs','ctimeNs']);
const NATIVE_CORE=Object.freeze(['dev','ino','nlink','mode']);
export function a13Native7(s){
 need(A13_NATIVE_KEYS.every(k=>typeof s?.[k]==='bigint'&&s[k]>=0n),'BigInt native7 required');
 return Object.fromEntries(A13_NATIVE_KEYS.map(k=>[k,String(s[k])]));
}
const core=s=>Object.fromEntries(NATIVE_CORE.map(k=>[k,s[k]]));
export function createA13MergeLedger({io=fs}={}){
 const files=new Map(),directories=new Map();
 async function directory(file,real){
  const a=await io.lstat(file,{bigint:true}),v={native7:a13Native7(a),real};
  need(a.isDirectory()&&!a.isSymbolicLink()&&await io.realpath(file)===real,'directory alias/type');
  const z=await io.lstat(file,{bigint:true});need(z.isDirectory()&&!z.isSymbolicLink()&&same(v.native7,a13Native7(z)),'directory changed during sample');
  if(directories.has(file))need(same(directories.get(file).identity,v),'directory native7 changed');else directories.set(file,{identity:v});
  return real;
 }
 async function native(file,real){
  const a=await io.lstat(file,{bigint:true});need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n&&await io.realpath(file)===real,'input not independent exact physical file');
  const z=await io.lstat(file,{bigint:true}),v={native7:a13Native7(z),real};
  need(z.isFile()&&!z.isSymbolicLink()&&z.nlink===1n&&same(a13Native7(a),v.native7)&&await io.realpath(file)===real,'input native7 changed during sample');
  const old=files.get(file);if(old)need(same(old.native7,v.native7)&&old.real===real,'input changed since first read');else files.set(file,v);
  return v;
 }
 async function read(file,expected,real){
  const a=await native(file,real),b=await io.readFile(file),z=await native(file,real),digest=hash(b);
  need(same(a,z)&&BigInt(b.length)===BigInt(z.native7.size)&&(!expected||digest===expected),'input SHA/native identity changed');
  const row=files.get(file);if(row.sha256)need(row.sha256===digest,'input changed since first read');else row.sha256=digest;return b;
 }
 async function pi(relative,expected){need(typeof relative==='string'&&!path.isAbsolute(relative)&&!relative.split(/[\\/]/u).includes('..'),'fixed relative input required');return read(p(relative),expected,path.join(ROOT_REAL,relative));}
 async function listing(file,real,excludeOutput=false){
  need(!excludeOutput||file===WORK,'only fixed future formal output may be excluded');await directory(file,real);
  const raw=await io.readdir(file);need(Array.isArray(raw)&&raw.every(n=>typeof n==='string'&&n.length>0&&n!=='.'&&n!=='..'&&!/[\\/:]/u.test(n)&&n.trim()===n)&&new Set(raw.map(n=>n.toLowerCase())).size===raw.length,'invalid/duplicate native directory name');
  const actual=raw.filter(n=>!(excludeOutput&&n==='asr_review_full.json')).sort();await directory(file,real);
  const row=directories.get(file);if(row.names)need(same(row.names,actual)&&row.excludeOutput===excludeOutput,'ASR directory names changed');else Object.assign(row,{names:actual,excludeOutput});return actual;
 }
 async function names(file,real,expected){need(Array.isArray(expected),'explicit expected names required');const actual=await listing(file,real);need(same(actual,expected.slice().sort()),'unknown/missing ASR evidence entry');return actual;}
 async function finish(){
  const dirs=async()=>{for(const [file,r]of [...directories]){await directory(file,r.identity.real);if(r.names){const raw=await io.readdir(file);need(same(raw.filter(n=>!(r.excludeOutput&&file===WORK&&n==='asr_review_full.json')).sort(),r.names),'late ASR directory entry');await directory(file,r.identity.real);}}};
  const inputs=async()=>{for(const [file,r]of [...files]){if(r.sha256)await read(file,r.sha256,r.real);else await native(file,r.real);}};
  // Finite stable sampling, not cross-file atomicity. No raw file reads follow
  // the last namespace/native closure. First observations remain authority.
  for(let round=0;round<2;round++){await dirs();await inputs();await dirs();}
  await inputs();await dirs();
  return {files:[...files].sort(([a],[b])=>a.localeCompare(b)),directories:[...directories].sort(([a],[b])=>a.localeCompare(b)).map(([file,r])=>[file,{identity:r.identity,...(r.names?{names:r.names,excludeOutput:r.excludeOutput}:{})}])};
 }
 return {pi,read,native,directory,names,listing,finish};
}
export const A13_NAMESPACE_LIMITS=Object.freeze({entries:12000,directories:1024,depth:24});
export async function scanA13WorkNamespace(ledger,{io=fs,limits=A13_NAMESPACE_LIMITS}={}){
 need(same(Object.keys(limits).sort(),['depth','directories','entries'])&&Object.entries(limits).every(([k,v])=>Number.isSafeInteger(v)&&v>0&&v<=A13_NAMESPACE_LIMITS[k]),'bounded fixed namespace limits required');
 const known=new Set(['after_a06_cap_asr.log','asr_review_hold.json','local_asr','local_asr/local_asr_report.json','local_asr/review_candidates.json',...IDS.map(id=>'local_asr/'+id+'.json')]);
 let entries=0,dirs=0;
 const walk=async(relative,depth)=>{
  need(depth<=limits.depth&&++dirs<=limits.directories,'namespace directory/depth budget exceeded');const file=path.join(WORK,relative),real=path.join(ROOT_REAL,'dawua/lesson13',relative);
  for(const name of await ledger.listing(file,real,relative==='')){
   need(++entries<=limits.entries,'namespace entry budget exceeded');const child=relative?relative+'/'+name:name,physical=path.join(file,name),expectedReal=path.join(real,name),st=await io.lstat(physical,{bigint:true});
   // Exact known ASR paths only; no basename or directory-wide exception.
   if(/asr|started|recognition|hold/iu.test(child))need(known.has(child),'unknown nested ASR/started/recognition/hold evidence');
   if(relative==='audio')need(IDS.some(id=>name===id+'.wav'||name===id+'.sse'),'unknown audio evidence entry');
   if(st.isDirectory()&&!st.isSymbolicLink()){need(relative!=='audio','audio child directory forbidden');await walk(child,depth+1);}
   else await ledger.native(physical,expectedReal);
  }
 };
 await walk('',0);return {entries,directories:dirs};
}
export function validateA13WitnessAcrossPhase(before,after,phase={}){
 need(before&&after&&same(before.files,after.files),'current evidence files raw/native7 changed across merge');
 need(Array.isArray(before.directories)&&Array.isArray(after.directories)&&same(before.directories.map(x=>x[0]),after.directories.map(x=>x[0])),'current directory set changed');
 for(const [i,[file,a]]of before.directories.entries()){
  const b=after.directories[i][1];
  if(file===WORK&&phase.outputCreated===true){
   need(phase.parentNative7&&same(core(a.identity.native7),core(b.identity.native7))&&same(b.identity.native7,phase.parentNative7)&&a.identity.real===b.identity.real&&same(a.names,b.names)&&a.excludeOutput===b.excludeOutput,'owned output parent phase differs');
  }else need(same(a,b),'current directory native7/names changed across merge');
 }return true;
}
const json=b=>JSON.parse(b.toString('utf8'));
export async function inspectA13MergeEvidence(reviewedAt){
 need(at(SELF,path.join(WORKSPACE,'tools/merge_physics_a13_confirmed_asr_review_v2.mjs')),'foreign tool path');const ledger=createA13MergeLedger(),input={},raw={};await ledger.directory(ROOT,ROOT_REAL);
 for(const [key,[n,pin]]of Object.entries(META)){raw[key]=await ledger.pi(n,PINS[pin]);input[key]=json(raw[key]);}
 const toolsReal=await fs.realpath(TOOLS);await ledger.directory(TOOLS,toolsReal);await ledger.read(SELF,undefined,path.join(toolsReal,path.basename(SELF)));for(const [n,h]of DEPENDENCIES)await ledger.read(path.join(TOOLS,n),h,path.join(toolsReal,n));
 const context=await loadProductionPlan(ROOT);need(context.planSha256===PINS.plan&&same(context.plan,input.plan)&&context.plan.voiceProfile.sha256===PINS.profile&&context.plan.voiceProfile.referenceSha256===PINS.reference,'fixed loaded plan/profile binding differs');
 const lesson=context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===13);need(lesson&&same(lesson.scopePages,pages()),'exact original A13 plan member required');
 await ledger.read(PROFILE_PATH,PINS.profile,await fs.realpath(PROFILE_PATH));await ledger.read(context.profile.referenceFile,REFERENCE_SHA,await fs.realpath(context.profile.referenceFile));
 validateNarrationBundle(context,lesson,raw.spec,raw.narration,raw.source);validateA13MergeSemantics(input);
 await scanA13WorkNamespace(ledger);
 await ledger.names(p(rel('local_asr')),path.join(ROOT_REAL,rel('local_asr')),[...IDS.map(id=>id+'.json'),'local_asr_report.json','review_candidates.json']);
 await ledger.names(p(IND),path.join(ROOT_REAL,IND),[...SMALL.flatMap(([id])=>[id+'.json',id+'.started.json']),'source_and_asr_coverage_audit.json','independent_review-20261024T183226-fd49993d31.json','make_A13_two_exact_pcm_clips.py','listening_hold_clips']);
 await ledger.names(p(CLIPS),path.join(ROOT_REAL,CLIPS),['listening_request.json','USER_QUESTION_PRESENTED_20261025_001.json',...ITEMS.map(x=>x.clip)]);
 await ledger.pi(rel('after_a06_cap_asr.log'));await ledger.pi(IND+'/make_A13_two_exact_pcm_clips.py');
 need(input.voice.status==='audio_complete'&&input.voice.specSha===hash(Buffer.from(JSON.stringify(input.spec)))&&same(Object.keys(input.voice.segments).sort(),IDS.slice().sort()),'fixed completed84 voice differs');
 const baseRows=new Map();for(const [i,s]of input.spec.segments.entries()){const row=input.coverage.segments[i],v=input.voice.segments[s.id];need(row.id===s.id&&row.page===s.page&&row.audio_sha256===v.sha256&&v.status==='completed','original84 WAV mapping differs');const b=json(await ledger.pi(rel('local_asr/'+s.id+'.json'),row.base_asr_result_sha256)),w=readPcmWav(await ledger.pi(rel('audio/'+s.id+'.wav'),v.sha256));need(b.segment_id===s.id&&b.page===s.page&&b.expected_text===s.spokenText&&b.audio_sha256===v.sha256&&w.channels===1&&w.sampleRate===24000&&w.bits===16&&w.duration>=1&&w.duration<40.7&&Math.abs(w.duration-v.inspection.duration)<.01,'current84 base/WAV/text/PCM mismatch');requireKnownA13Alias(v.audioPath,rel('audio/'+s.id+'.wav'));baseRows.set(s.id,b);}
 for(const [id,h,startedSha]of SMALL){const s=json(await ledger.pi(IND+'/'+id+'.json',h)),st=json(await ledger.pi(IND+'/'+id+'.started.json',startedSha));need(s.segment_id===id&&s.expected_text===input.spec.segments.find(s=>s.id===id).spokenText&&s.audio_sha256===input.voice.segments[id].sha256&&s.base_transcript===baseRows.get(id).transcript&&st.segment_id===id&&st.rawSpecSha256===PINS.spec&&st.token==='fd49993d31e843a6bda6e845e0251537','original13 result/paired retained started differs');}
 for(const x of ITEMS)validateOriginalContiguousPcm(await ledger.pi(rel('audio/'+x.id+'.wav'),x.wav),await ledger.pi(CLIPS+'/'+x.clip,x.clipSha),x.frames,x.pcm);
 const asr=await verifyAsrReport(context,lesson,input.spec);asr.specSha256=PINS.spec;need(asr.reportSha256===PINS.base&&asr.candidatesSha256===PINS.candidates&&same(asr.candidateSegmentIds,CANDIDATES)&&asr.testedSegments===84,'current actual complete base-ASR verifier differs');
 const digests=Object.fromEntries(Object.keys(META).map(k=>[k,hash(raw[k])]));Object.assign(digests,{profile:context.plan.voiceProfile.sha256,reference:context.plan.voiceProfile.referenceSha256});validateA13Digests(digests);
 const review=buildA13CandidateReview(input,reviewedAt),witness=await ledger.finish();return {review,context,lesson,spec:input.spec,asr,witness};
}

function independent(s){need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1n,'formal output must be independent regular nlink1');return a13Native7(s);}
export function validateA13CandidateShape(review){
 need(review?.kind==='full_asr_text_evidence_merge_of_prior_actual_reading_and_two_exact_human_confirmations'&&review.reviewer==='/root'&&review.voiceStateSha256===PINS.voice&&review.sourceReviewSha256===PINS.source&&review.narrationReviewSha256===PINS.narration&&review.approvedProfileSha256===PINS.profile&&review.referenceSha256===PINS.reference&&review.priorHoldPreservedSha256===PINS.hold,'candidate fixed original bindings differ');
 need(same(review.coverageEvidence,a13CoverageReferences())&&same(review.resolvedPriorUncertainties?.map(x=>x.segmentId),ITEMS.map(x=>x.id))&&review.confirmedTtsDefect===false,'candidate coverage/two-item boundary differs');
 const r=review.priorReadingProvenance,c=review.directListeningConfirmation;need(r&&same(r.record,ref(META.hold[0],PINS.hold))&&r.reader==='/root/courses_2ab_inventory'&&r.readAt==='2026-10-24T18:35:18Z'&&r.all84ExpectedAndBaseActuallyReadAtThatTime===true&&r.all13SelectedSmallActuallyReadAtThatTime===true&&r.newFullTextReadingClaimed===false&&r.newWholeLessonListeningClaimed===false,'candidate prior reading provenance differs');
 need(c?.path===p(META.human[0])&&c.sha256===PINS.human&&c.courseId==='dawua'&&c.lessonNo===13&&c.confirmationEntryIndex===0&&c.questionItemId===QUESTION_ID&&c.userAnswerVerbatim==='两段均读对'&&c.confirmedFocusOnly==='六次方'&&c.wholeLessonListeningClaimed===false,'candidate exact human scope differs');
 for(const [i,x]of ITEMS.entries()){const u=review.resolvedPriorUncertainties[i];need(u.page===x.page&&u.sourceAudioSha256===x.wav&&u.confirmedPhrase===x.phrase&&u.confirmedFocusOnly==='六次方'&&u.clipSha256===x.clipSha&&same(u.fixedRangeFrames,x.frames)&&u.pcmSha256===x.pcm&&typeof u.resolution==='string'&&u.resolution.length>0,'candidate one exact resolved item differs');}
 validateAsrReviewShape(review,{context:{planSha256:PINS.plan},lesson:{courseId:'dawua',course:'大学物理A',lessonNo:13,scopePages:pages()},spec:{segments:IDS.map(id=>({id}))},asr:{specSha256:PINS.spec,reportSha256:PINS.base,candidatesSha256:PINS.candidates,candidateSegmentIds:CANDIDATES}});return review;
}
export async function persistFixedA13Review(review,{io=fs,verifyCurrent,verifyFormal}={}){
 validateA13CandidateShape(review);need(typeof verifyCurrent==='function'&&typeof verifyFormal==='function','current and strict formal verifiers required');const raw=jb(review);await verifyCurrent({outputCreated:false});
 let parentIdentity;const parent=async({ownedCreation=false}={})=>{
  const a=await io.lstat(WORK,{bigint:true});need(a.isDirectory()&&!a.isSymbolicLink()&&await io.realpath(WORK)===path.join(ROOT_REAL,'dawua/lesson13'),'formal parent alias/type');
  const id=a13Native7(a),z=await io.lstat(WORK,{bigint:true});need(same(id,a13Native7(z)),'formal parent changed during sample');
  if(parentIdentity)need(same(ownedCreation?core(id):id,ownedCreation?core(parentIdentity):parentIdentity),'formal parent native7 identity changed');
  parentIdentity=id;return id;
 };await parent();
 try{await io.lstat(OUTPUT,{bigint:true});throw Error('Fixed A13 review merge: existing formal review is never adopted or overwritten');}catch(e){if(e.code!=='ENOENT')throw e;}
 const h=await io.open(OUTPUT,'wx');let owned;try{const before=independent(await h.stat({bigint:true}));need(before.size==='0','exclusive formal birth must be empty');await h.writeFile(raw);await h.sync();owned=independent(await h.stat({bigint:true}));need(same(core(before),core(owned))&&owned.size===String(raw.length),'formal handle changed');}finally{await h.close();}
 // Sole phase transition: successful exclusive output creation. Bind its parent
 // native7 once; every later parent sample and all namespace listings are exact.
 const parentNative7=await parent({ownedCreation:true}),phase={outputCreated:true,parentNative7};
 const saved=async()=>{await parent();const a=independent(await io.lstat(OUTPUT,{bigint:true})),b=await io.readFile(OUTPUT),z=independent(await io.lstat(OUTPUT,{bigint:true}));need(await io.realpath(OUTPUT)===path.join(ROOT_REAL,'dawua/lesson13/asr_review_full.json')&&same(a,owned)&&same(z,owned)&&b.equals(raw),'formal saved raw/native7 identity changed');await parent();};
 await saved();await verifyCurrent(phase);await verifyFormal();await saved();await verifyCurrent(phase);await saved();await verifyCurrent(phase);
 return {created:true,path:OUTPUT,sha256:hash(raw),bytes:raw.length,originalHoldModified:false,newInference:false,newListening:false,publicationApproved:false,finiteNonAtomicSampling:true};
}
export async function main(args=process.argv.slice(2)){
 const {create}=parseA13MergeArguments(args);if(!create)return {status:'UNUSED_A13_MERGER_V2_NOT_EXECUTED',courseId:'dawua',lessonNo:13,segments:84,candidates:7,confirmedFocus:'two exact 六次方 items only',output:OUTPUT,requiresSeparateRootApprovalBeforeCreate:true,formalReviewCreated:false,newInference:false,newListening:false};
 // Creation is only a future explicit Root action after reviewing frozen code.
 // Any partial/failed formal file is preserved; there is no retry/adoption/delete.
 try{await fs.lstat(OUTPUT);throw Error('Fixed A13 review merge: formal output already exists; preserve it');}catch(e){if(e.code!=='ENOENT')throw e;}
 const reviewedAt=new Date().toISOString(),ready=await inspectA13MergeEvidence(reviewedAt);
 const verifyCurrent=async(phase)=>{const again=await inspectA13MergeEvidence(reviewedAt);need(same(again.review,ready.review),'current review changed across merge');validateA13WitnessAcrossPhase(ready.witness,again.witness,phase);};
 return persistFixedA13Review(ready.review,{verifyCurrent,verifyFormal:async()=>{const actual=await verifyIndependentAsrReview(ready.context,ready.lesson,ready.spec,ready.asr);need(actual.sha256===hash(jb(ready.review))&&same(actual.review,ready.review),'strict formal review readback differs');}});
}
if(process.argv[1]&&at(path.resolve(process.argv[1]),SELF))main().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(String(e.stack||e));process.exitCode=1;});

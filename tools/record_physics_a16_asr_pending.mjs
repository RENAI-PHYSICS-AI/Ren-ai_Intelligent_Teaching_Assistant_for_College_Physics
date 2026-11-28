// Root's actual 59-pair / 14-small text review. Not listening or release approval.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha,hashFile,same} from './full_physics_production_plan.mjs';
const ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const WORK=path.join(ROOT,'dawua/lesson16'),DIAG=path.join(ROOT,'asr_independent/dawua/lesson16');
const OUT=path.join(ROOT,'manual_listening_requests/A16_magnetic_exponents_20261025');
const SELF=fileURLToPath(import.meta.url),RUN=path.join(DIAG,'independent_review-20261024T201618-3d08b04b12.json');
const need=(v,m)=>{if(!v)throw Error('A16 pending review: '+m);};
const ref=async p=>({path:p,sha256:await hashFile(p)});
const json=async p=>JSON.parse(await fs.readFile(p));
const write=async(p,b)=>{const h=await fs.open(p,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}};
const save=(p,o)=>write(p,Buffer.from(JSON.stringify(o,null,2)+'\n'));
function pcm(b){
  need(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE','WAV header');
  let fmt,data;for(let p=12;p+8<=b.length;){const id=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4);need(p+8+n<=b.length,'WAV chunk bounds');if(id==='fmt '){need(!fmt,'duplicate fmt');fmt=b.subarray(p+8,p+8+n);}if(id==='data'){need(!data,'duplicate data');data=b.subarray(p+8,p+8+n);}p+=8+n+(n%2);}
  need(fmt&&data&&fmt.readUInt16LE(0)===1&&fmt.readUInt16LE(2)===1&&fmt.readUInt32LE(4)===24000&&fmt.readUInt16LE(14)===16,'expected original mono24k16 PCM');return data;
}
function clipBytes(b,start,end){
  const p=pcm(b),a=Math.round(start*24000)*2,z=Math.round(end*24000)*2;need(a>=0&&z>a&&z<=p.length,'clip bounds');
  const d=p.subarray(a,z),h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+d.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(24000,24);h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(d.length,40);return Buffer.concat([h,d]);
}
async function main(){
  need(same(process.argv.slice(2),['--record-root-text-review']),'explicit actual-root-review invocation only');
  need(await hashFile(RUN)==='38c258d8abccd85ee28612ad057d573155bf175add2cfbfc30fdd9c71a48b048','fixed finished run changed');
  const run=await json(RUN),spec=await json(path.join(WORK,'script.json')),candidates=await json(path.join(WORK,'local_asr/review_candidates.json'));
  need(spec.segments.length===59&&same(candidates.candidates.map(x=>x.segment_id),['p09-01','p10-01'])&&run.segment_results.length===14&&run.protected_inputs_unchanged===true,'exact coverage/candidates/run');
  for(const [p,h]of Object.entries(run.protected_input_hashes))need(await hashFile(p)===h,'protected original changed');
  const evidence=[];for(const p of [RUN,path.join(DIAG,'source_and_asr_coverage_audit.json'),path.join(WORK,'script.json'),path.join(WORK,'voice_state.json'),path.join(WORK,'narration_review.json'),path.join(WORK,'local_asr/local_asr_report.json'),path.join(WORK,'local_asr/review_candidates.json'),...run.segment_results])evidence.push(await ref(p));
  const rows=[
    {id:'p10-01',page:10,window:[7.2,11.2],wavSha:'240e48615e0a64d6c2cfcbb0d230557aab39a52f95687c68a526ab774e04a9d6',expected:'磁导率仍取四倍派乘十的负七次方特斯拉米每安。',baseObserved:'辞到绿人取4倍派城市的夫妻次方特斯拉米美安',smallObserved:'磁道率仍取4倍派成10的夫妻四方特斯拉米美安'},
    {id:'p11-01',page:11,window:[8.4,12.4],wavSha:'9783d4d0d7c548ed568105cc5ba3d8a5bde610c08d84f80ec5cfed3dfbb3f709',expected:'约一点二六乘十的负五次方特斯拉。',baseObserved:'约1.26×10的负物资方特斯拉',smallObserved:'约1.26乘10的-4方特斯拉'},
  ];
  for(const r of rows){need(await hashFile(path.join(WORK,'audio',r.id+'.wav'))===r.wavSha,'original source WAV drift');r.audio=await ref(path.join(WORK,'audio',r.id+'.wav'));r.baseEvidence=await ref(path.join(WORK,'local_asr',r.id+'.json'));r.smallEvidence=await ref(path.join(DIAG,r.id+'.json'));}
  await fs.mkdir(OUT,{recursive:false});
  for(const r of rows){const b=clipBytes(await fs.readFile(r.audio.path),...r.window),p=path.join(OUT,'A16_'+r.id+'_fixed-original-PCM.wav');await write(p,b);need(pcm(await fs.readFile(p)).equals(pcm(b)),'saved diagnostic PCM changed');r.clip={...await ref(p),startSeconds:r.window[0],endSeconds:r.window[1],originalPcmSliceExact:true,asrRunOnClip:false};}
  const request={schemaVersion:1,kind:'prepared_listening_request_not_yet_presented',courseId:'dawua',lessonNo:16,rows,questionPresented:false,humanConfirmed:false,wholeLessonListeningPerformed:false,originalVoiceRegenerated:false,publicWrites:0};
  const requestPath=path.join(OUT,'listening_request.json');await save(requestPath,request);
  const hold={schemaVersion:1,kind:'all_segment_asr_text_review_with_unresolved_exponents',productionPlanSha256:'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',courseId:'dawua',course:'大学物理A',lessonNo:16,passed:false,reviewer:'/root',reviewedAt:new Date().toISOString(),allExpectedAndBaseTranscriptsActuallyRead:true,allSegmentsCoverageReviewed:true,segmentIds:spec.segments.map(x=>x.id),candidateSegmentIds:candidates.candidates.map(x=>x.segment_id),allSelectedSmallTranscriptsActuallyRead:true,smallSegmentIds:run.requested_segment_ids,smallRunExitCode:0,smallRunSessionId:68093,coverageEvidence:evidence,protectedInputHashesRecomputedAfterCompletion:Object.keys(run.protected_input_hashes).length,protectedInputHashDifferences:[],candidateDecisions:[
    {id:'p09-01',decision:'no_confirmed_tts_defect',basis:'Root实读完整原稿、base与唯一small。small尾句直接恢复含大血阿尔平方倒数，相比base的很大喜二平方到处，且同向严轴和可累加大小均在；原/圆、威源/微元、严轴/沿轴等属同音或近音字形差异。大写阿尔仍不冒称已精确听清；只作文本覆盖判定，不是逐音节发音认证。'},
    {id:'p10-01',decision:'tail_alignment_recovered_but_numeric_exponent_unresolved',basis:'small最后一句直接保留题目位置是原心、不是轴上任意点，恢复base走上误识。半径0.10米和电流2.0安有独立明文，单位不由公式倒推。但磁导率指数两识别均含夫妻等格式歧义，单列未决，不把正确常数当发音证据。'},
  ],supplementalObservations:[
    {ids:['p05-01','p05-02'],basis:'两独立全文均保留二倍派、两倍圆半径、圆心适用条件；大小写阿尔被转写为二，不虚称精确听审。'},
    {ids:['p09-02','p12-02'],basis:'small明确二倍派、四倍派与二倍派约去、阿尔平方约去一个阿尔，以及加倍而不是四倍，末句完整。'},
    {ids:['p17-01','p17-02','p18-01'],basis:'small全文有四倍派乘垂距、端点零/直角、不能机械除以二、整圆张角二倍派、半圆一半。原base及第二识别皆覆盖完整关系，未据物理答案补字。'},
    {ids:['p19-01','p20-01','p20-02'],basis:'两个原四分之一均由small直接给出；派除以二转写为派出一二，保留口语同音限制而不算缺失。四倍派、八倍圆弧半径、径向段零及特定圆心场点全文均实读。'},
    {ids:['p24-01'],basis:'small完整识别第七章第十一题第一小问与194页，base的194亿被独立纠正；必做/B座、半圆/半元为识别差异，未改教材页码或原稿。'},
  ],unresolvedErrors:rows.map(r=>({...r,kind:'unresolved_spoken_exponent_vs_asr_recognition',resolution:'not_yet_confirmed',confirmedTtsDefect:false})),listeningRequest:await ref(requestPath),anyConfirmedTtsDefect:false,pronunciationVerified:false,captionSemanticAlignmentVerified:false,perceptualListeningPerformed:false,wholeLessonListeningClaimed:false,newVisualReviewPerformed:false,publicationApproved:false,humanConfirmationWritten:false,remoteTtsCalls:0,audioUploaded:false,publicFileWrites:0,recorderTool:await ref(SELF),note:'实际读完全部59段冻结原稿和base全文、2候选及一次无提示small的14段全文。分数/单位/指数不凭已知常数推断，因两处指数未决保留hold，不写asr_review_full；仅准备两个固定原PCM诊断短片，未展示或询问、未重跑窗口识别、未重配音，其他课继续。'};
  for(const [p,h]of Object.entries(run.protected_input_hashes))need(await hashFile(p)===h,'protected original changed before hold');
  const dest=path.join(WORK,'asr_review_hold.json');await save(dest,hold);console.log(JSON.stringify({hold:await ref(dest),request:await ref(requestPath),clips:rows.map(r=>r.clip),protectedFiles:Object.keys(run.protected_input_hashes).length,publicationApproved:false}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(SELF))await main();

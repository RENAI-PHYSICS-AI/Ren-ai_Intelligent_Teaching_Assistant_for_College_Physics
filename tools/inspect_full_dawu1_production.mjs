// Fast, LOCAL read-only production snapshot. Does not submit or resume any job.
// Optional --report writes one NEW private diagnostic JSON, never media/state.
import fs from 'node:fs/promises';
import path from 'node:path';

const args=process.argv.slice(2);
if(args.includes('--help')){
 console.log('node tools/inspect_full_dawu1_production.mjs <root> [--all-audio] [--report=NEW_PRIVATE_JSON] [--json]\nDefault tail audit: most recent 10 newly generated completed segments (excluding reused cache). --all-audio inspects only short WAV tails for all completed segments. No network, worker control, source/spec/state/media edits, or full MP4/WAV reads. Optional report is exclusive-create inside root, so an existing file is never replaced. ETA uses actual fresh short-segment successes, not historical cached requests; it excludes encoding, visual review, interruptions and server contention.');
 process.exit(0);
}
if(args.some(a=>a.startsWith('--')&&!['--all-audio','--json'].includes(a)&&!a.startsWith('--report=')))throw Error('Unknown option');
const positional=args.filter(a=>!a.startsWith('--'));if(positional.length!==1)throw Error('Pass exactly one production root');
if(args.filter(a=>a.startsWith('--report=')).length>1)throw Error('Pass --report only once');
const root=path.resolve(positional[0]),allAudio=args.includes('--all-audio'),now=Date.now();
const warnings=[],records=[],pending=[],lessons=[];
const charCount=s=>Array.from(String(s||'')).filter(c=>!/^\s$/u.test(c)).length;
const secondsSince=s=>{const value=Date.parse(s);return Number.isFinite(value)?Math.max(0,(now-value)/1000):null;};
const exists=async p=>{try{await fs.access(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
async function readJson(p){
 for(let attempt=0;attempt<2;attempt++)try{return JSON.parse(await fs.readFile(p,'utf8'));}catch(e){if(e.code==='ENOENT')return null;if(e instanceof SyntaxError&&attempt===0)continue;warnings.push({file:p,error:e instanceof SyntaxError?'JSON may currently be written':String(e)});return null;}
}
function alive(pid){if(!Number.isInteger(pid)||pid<1)return null;try{process.kill(pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;if(e.code==='EPERM')return null;warnings.push({pid,error:String(e)});return null;}}
function quantile(values,p){if(!values.length)return null;const a=[...values].sort((a,b)=>a-b),index=(a.length-1)*p,lo=Math.floor(index),hi=Math.ceil(index);return a[lo]+(a[hi]-a[lo])*(index-lo);}
function stats(values){return {n:values.length,p10:quantile(values,.1),median:quantile(values,.5),p90:quantile(values,.9)};}
const rounded=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
const compactStats=v=>Object.fromEntries(Object.entries(v).map(([k,v])=>[k,rounded(v)]));
function clock(s){if(!Number.isFinite(s))return '数据不足';const minutes=Math.round(s/60);return `${Math.floor(minutes/60)}小时${String(minutes%60).padStart(2,'0')}分`;}
async function worker(name){
 const state=await readJson(path.join(root,name+'_batch_state.json')),lock=await readJson(path.join(root,name+'_batch.lock.json'));
 const pid=lock?.pid??state?.pid??null;
 return {pid,pidAlive:alive(pid),lockPresent:Boolean(lock),status:state?.status??'missing',currentLesson:state?.currentLesson??null,activeEncoderPid:state?.activeEncoderPid??null,activeEncoderPidAlive:state?.activeEncoderPid?alive(state.activeEncoderPid):null,lastUpdateAt:state?.updatedAt??null,secondsSinceUpdate:secondsSince(state?.updatedAt),error:state?.error??null,processIdentityRevalidated:false};
}
const audioWorker=await worker('audio'),videoWorker=await worker('video');
for(let n=1;n<=16;n++){
 const dir=path.join(root,`lesson${String(n).padStart(2,'0')}`),spec=await readJson(path.join(dir,'script.json'));
 if(!spec){lessons.push({lessonNo:n,phase:'缺少脚本',completed:0,total:0,warning:'Not prepared'});continue;}
 const voice=await readJson(path.join(dir,'voice_state.json')),states=voice?.segments||{};
 let completed=0,cached=0,duration=0,maxDuration=0,capCount=0,exact4088=0;const activeEvents=[];
 for(const s of spec.segments||[]){
  const e=states[s.id],characters=charCount(s.spokenText);
  if(e?.status==='completed'){
   completed++;if(e.reusedFrom)cached++;
   const seconds=e.inspection?.duration;
   if(Number.isFinite(seconds)&&seconds>0){duration+=seconds;maxDuration=Math.max(maxDuration,seconds);if(seconds>=40.7)capCount++;if(Math.abs(seconds-40.88)<1/24000)exact4088++;}
   else warnings.push({lessonNo:n,id:s.id,error:'Completed segment has no measured inspection duration'});
   const started=Date.parse(e.startedAt),ended=Date.parse(e.completedAt),wallSeconds=(ended-started)/1000;
   const cachedOrReused=Boolean(e.reusedFrom||e.reusedAt);
   const freshSuccess=!cachedOrReused&&Number.isFinite(wallSeconds)&&wallSeconds>0&&Number.isFinite(seconds)&&seconds>0;
   const cleanRequest=freshSuccess&&!e.lostEventHistory?.length&&!e.missingEventRecovered;
   records.push({lessonNo:n,id:s.id,page:s.page,file:path.join(dir,'audio',s.id+'.wav'),recordedSha256:e.sha256??null,characters,hanCharacters:(s.spokenText.match(/\p{Script=Han}/gu)||[]).length,durationSeconds:seconds??null,completedAt:e.completedAt??null,startedAt:e.startedAt??null,completedEpoch:ended||0,wallSeconds:freshSuccess?wallSeconds:null,wallPerAudioSecond:freshSuccess?wallSeconds/seconds:null,wallPerCharacter:freshSuccess?wallSeconds/characters:null,audioPerCharacter:Number.isFinite(seconds)?seconds/characters:null,reused:cachedOrReused,freshSuccess,cleanRequest,within135CharacterPlan:characters<=135,cappedAt4088:Math.abs(seconds-40.88)<1/24000});
  }else{
   pending.push({lessonNo:n,id:s.id,characters,status:e?.status??'not_submitted'});
   if(e?.status&&e.status!=='not_submitted')activeEvents.push({id:s.id,status:e.status,eventId:e.eventId??null,startedAt:e.startedAt??null,elapsedSeconds:secondsSince(e.startedAt),requestOutcomeUnknown:e.status==='submitting'&&!e.eventId});
  }
 }
 const report=await readJson(path.join(dir,'full_video_report.json')),visual=await readJson(path.join(dir,'visual_review_full.json')),receipt=await readJson(path.join(dir,'full_publication_receipt.json'));
 const videoPresent=await exists(path.join(dir,'lesson-full.mp4'));
 const receiptReportedPublished=receipt?.status==='published'&&receipt.fullLessonVideoComplete===true&&receipt.lessonNo===n;
 let phase=completed?'已有缓存/片段，等待继续配音':'等待配音';
 if(activeEvents.length||audioWorker.currentLesson===n&&audioWorker.pidAlive===true&&audioWorker.status==='running')phase='配音中';
 if(voice?.status==='audio_complete')phase='配音完成，待编码';
 if(videoWorker.currentLesson===n&&['encoding','verifying_existing_video'].includes(videoWorker.status))phase='编码中';
 if(report?.passed===false)phase='编码检查需处理';
 if(report?.passed===true&&videoPresent)phase=visual?.passed===true?'画面检查已记载，待发布':'已编码，待视觉检查';
 if(receiptReportedPublished)phase='已发布凭证（本次未重算公开哈希）';
 lessons.push({lessonNo:n,title:spec.moduleTitle,total:spec.segments?.length||0,completed,reusedCompleted:cached,newCompleted:completed-cached,measuredAudioSeconds:duration,maxDurationSeconds:maxDuration||null,suspectedCapAtOrAbove407Seconds:capCount,exact4088Seconds:exact4088,voiceStatus:voice?.status??'not_started',activeEvents,phase,encodedReportPassed:report?.passed===true,localVideoPresent:videoPresent,visualReviewRecordPassed:visual?.passed===true,receiptReportedPublished,publicHashesRevalidated:false,tailCheckedSegments:0,highEnergyTailWarnings:0});
}
// Inspect only the tail bytes: default 10 newest *fresh* successes, no expensive
// rehash of complete WAVs or MP4s. This is an energy warning, not a pass/fail.
async function inspectTail(record){
 const fh=await fs.open(record.file,'r');
 try{
  const header=Buffer.alloc(12);if((await fh.read(header,0,12,0)).bytesRead!==12||header.toString('ascii',0,4)!=='RIFF'||header.toString('ascii',8,12)!=='WAVE')throw Error('Invalid WAV header');
  const size=(await fh.stat()).size;let position=12,fmt,data;
  while(position+8<=size){const b=Buffer.alloc(8);await fh.read(b,0,8,position);const length=b.readUInt32LE(4),kind=b.toString('ascii',0,4);if(position+8+length>size)throw Error('Incomplete WAV chunk');
   if(kind==='fmt '){if(length<16)throw Error('Short WAV fmt');const f=Buffer.alloc(16);await fh.read(f,0,16,position+8);fmt={format:f.readUInt16LE(0),channels:f.readUInt16LE(2),sampleRate:f.readUInt32LE(4),bits:f.readUInt16LE(14),blockAlign:f.readUInt16LE(12)};}
   if(kind==='data')data={position:position+8,length};if(fmt&&data)break;position+=8+length+(length%2);
  }
  if(!fmt||!data||fmt.format!==1||fmt.channels!==1||fmt.bits!==16||fmt.blockAlign!==2)throw Error('Expected mono PCM16');
  const samples=data.length/2,count=Math.min(samples,Math.round(fmt.sampleRate*.3)),b=Buffer.alloc(count*2);await fh.read(b,0,b.length,data.position+data.length-b.length);
  const rms=seconds=>{const wanted=Math.min(count,Math.round(seconds*fmt.sampleRate));let sum=0;for(let i=count-wanted;i<count;i++){const x=b.readInt16LE(i*2)/32768;sum+=x*x;}return 20*Math.log10(Math.max(1e-12,Math.sqrt(sum/Math.max(1,wanted))));};
  const end01=rms(.1),actualDuration=samples/fmt.sampleRate;
  return {lessonNo:record.lessonNo,id:record.id,file:record.file,completedAt:record.completedAt,durationSeconds:actualDuration,recordedDurationMatches:Math.abs(actualDuration-record.durationSeconds)<1e-7,last01SecondRmsDbfs:end01,last03SecondRmsDbfs:rms(.3),highEnergyTailWarning:end01>-30,warningThresholdDbfs:-30,doesNotProveTruncation:true,fullFileSha256Revalidated:false};
 }finally{await fh.close();}
}
const selected=allAudio?records:[...records].filter(r=>!r.reused).sort((a,b)=>b.completedEpoch-a.completedEpoch).slice(0,10);
const tails=[];for(const r of selected)try{const tail=await inspectTail(r);tails.push(tail);const l=lessons.find(l=>l.lessonNo===r.lessonNo);l.tailCheckedSegments++;if(tail.highEnergyTailWarning)l.highEnergyTailWarnings++;if(!tail.recordedDurationMatches)warnings.push({lessonNo:r.lessonNo,id:r.id,error:'Tail WAV duration differs from saved measurement'});}catch(e){warnings.push({lessonNo:r.lessonNo,id:r.id,error:String(e)});}
const fresh=records.filter(r=>r.cleanRequest&&r.within135CharacterPlan&&r.durationSeconds<40.7),recent=fresh.slice().sort((a,b)=>a.completedEpoch-b.completedEpoch).slice(-50);
const successfulTiming={sampleSelection:'Fresh successful <=135-character, non-cap requests in this root; reused historical cache and recovered/multi-event requests excluded',allCurrentShortRequests:{wallSeconds:stats(fresh.map(r=>r.wallSeconds)),audioSeconds:stats(fresh.map(r=>r.durationSeconds)),realTimeFactor:stats(fresh.map(r=>r.wallPerAudioSecond)),wallSecondsPerCharacter:stats(fresh.map(r=>r.wallPerCharacter)),audioSecondsPerCharacter:stats(fresh.map(r=>r.audioPerCharacter))},recent50:{n:recent.length,wallSeconds:stats(recent.map(r=>r.wallSeconds)),realTimeFactor:stats(recent.map(r=>r.wallPerAudioSecond)),wallSecondsPerCharacter:stats(recent.map(r=>r.wallPerCharacter)),audioSecondsPerCharacter:stats(recent.map(r=>r.audioPerCharacter))}};
const remainingCharacters=pending.reduce((sum,r)=>sum+r.characters,0),etaStats=successfulTiming.recent50.wallSecondsPerCharacter;
const eta=recent.length>=3?{available:true,basedOnFreshRequests:recent.length,remainingSegments:pending.length,remainingCharacters,lowerSeconds:remainingCharacters*etaStats.p10,centralSeconds:remainingCharacters*etaStats.median,upperSeconds:remainingCharacters*etaStats.p90,method:'Remaining spoken nonwhitespace characters multiplied by empirical P10/median/P90 wall-seconds-per-character from the latest up to 50 fresh successful short requests. Any current in-flight segment is conservatively counted in full.',audioRemainingLowerSeconds:remainingCharacters*successfulTiming.recent50.audioSecondsPerCharacter.p10,audioRemainingMedianSeconds:remainingCharacters*successfulTiming.recent50.audioSecondsPerCharacter.median,audioRemainingUpperSeconds:remainingCharacters*successfulTiming.recent50.audioSecondsPerCharacter.p90,estimateNotPromise:true,confidenceInterval:false,assumesSequentialUninterruptedServiceAtSimilarSpeed:true,excludes:'Encoding, visual inspection, publication, retries/failures, planned pauses, server contention, future network/service/GPU changes',warning:recent.length<20?'Small empirical sample; range is provisional':'Empirical per-request percentile range, not a statistically guaranteed aggregate ETA'}:{available:false,reason:'Fewer than 3 fresh successful short requests with usable timestamps',remainingSegments:pending.length,remainingCharacters,estimateNotPromise:true};
const totalCompleted=lessons.reduce((sum,l)=>sum+l.completed,0),totalSegments=lessons.reduce((sum,l)=>sum+l.total,0);
const report={schemaVersion:1,createdAtUtc:new Date(now).toISOString(),root,readOnlyInspection:true,remoteCalls:0,existingMediaSpecStateModified:false,largeFilesFullyRead:0,workerCheckMethod:'Saved lock/state PID checked with signal 0 only; process command-line identity is not revalidated',workers:{audio:audioWorker,video:videoWorker},summary:{totalLessons:16,totalSegments,totalCompleted,remainingSegments:pending.length,completedFresh:records.filter(r=>!r.reused).length,completedReused:records.filter(r=>r.reused).length,totalMeasuredCompletedAudioSeconds:records.reduce((sum,r)=>sum+(Number.isFinite(r.durationSeconds)?r.durationSeconds:0),0),maximumMeasuredSegmentSeconds:Math.max(0,...records.map(r=>r.durationSeconds||0)),suspectedCapAtOrAbove407Seconds:records.filter(r=>r.durationSeconds>=40.7).length,exact4088Seconds:records.filter(r=>r.cappedAt4088).length,encodedReportsPassed:lessons.filter(l=>l.encodedReportPassed&&l.localVideoPresent).length,visualReviewRecordsPassed:lessons.filter(l=>l.visualReviewRecordPassed).length,publishedReceiptsObserved:lessons.filter(l=>l.receiptReportedPublished).length,publicOutputHashesNotRevalidated:true},tailInspection:{scope:allAudio?'All completed audio tails':'Most recent 10 fresh completed audio tails, excluding reused cache',selected:selected.length,checked:tails.length,highEnergyWarnings:tails.filter(t=>t.highEnergyTailWarning).length,highEnergyThresholdDbfs:-30,highEnergyIsWarningNotFailure:true,notASROrPerceptualListening:true,checks:tails},successfulTiming,remainingTtsWallClockEstimate:eta,lessons,warnings};
const reportArg=args.find(a=>a.startsWith('--report='));
if(reportArg){const destination=path.resolve(reportArg.slice(9)),relative=path.relative(root,destination);if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||path.extname(destination).toLowerCase()!=='.json')throw Error('Report must be a new private JSON inside the inspected root');await fs.writeFile(destination,JSON.stringify(report,null,2)+'\n',{flag:'wx'});report.newPrivateReport=destination;}
if(args.includes('--json'))console.log(JSON.stringify(report,null,2));
else console.log(JSON.stringify({readOnly:true,root,at:report.createdAtUtc,workers:report.workers,summary:{...report.summary,totalMeasuredCompletedAudio:clock(report.summary.totalMeasuredCompletedAudioSeconds)},freshShortRequestTiming:{sampleCount:fresh.length,requestWallSeconds:compactStats(successfulTiming.allCurrentShortRequests.wallSeconds),generatedAudioSeconds:compactStats(successfulTiming.allCurrentShortRequests.audioSeconds),realTimeFactor:compactStats(successfulTiming.allCurrentShortRequests.realTimeFactor)},remainingTtsEstimate:eta.available?{from:clock(eta.lowerSeconds),central:clock(eta.centralSeconds),to:clock(eta.upperSeconds),samples:eta.basedOnFreshRequests,estimateNotPromise:true,excludes:eta.excludes}:eta,tailAudit:{checked:tails.length,warnings:report.tailInspection.highEnergyWarnings,scope:report.tailInspection.scope,notFailure:true},lessons:lessons.map(l=>({lesson:l.lessonNo,done:`${l.completed}/${l.total}`,audioMinutes:rounded(l.measuredAudioSeconds/60),maxSeconds:l.maxDurationSeconds,suspectedCap:l.suspectedCapAtOrAbove407Seconds,tailWarnings:`${l.highEnergyTailWarnings}/${l.tailCheckedSegments}`,phase:l.phase,...(l.activeEvents?.length?{currentEvents:l.activeEvents}:{} )})),warningCount:warnings.length,...(report.newPrivateReport?{report:report.newPrivateReport}:{})},null,2));

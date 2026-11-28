// Publish a complete, verified lecture video without modifying source courseware.
// Visual review is a human/primary-agent decision bound to actual decoded PNGs.
import fs from 'node:fs/promises';
import {createReadStream, constants as fsConstants} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const COURSE_ROOT='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const CORE=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
const args=process.argv.slice(2);
if(args.includes('--help')){
 console.log('node tools/publish_physics_full_lesson_video.mjs <work-directory> [--dry-run]\nRequires fullLesson:true, all original pages, unchanged source_hashes.json, passed full_video_report.json and visual_review_full.json. Visual schema: {passed:true,reviewer:"...",videoSha256:"...",automatedReportSha256:"...",samples:[{page:1,path:"decoded_review_full/page-001-1.png",sha256:"..."},...]}. Every page must be reviewed, including via a contact sheet. --dry-run writes nothing. Existing different public files are never replaced.');
 process.exit(0);
}
if(args.some(x=>x.startsWith('--')&&x!=='--dry-run'))throw Error('Unknown option');
const positional=args.filter(x=>!x.startsWith('--'));if(positional.length!==1)throw Error('Pass exactly one work directory');
const dryRun=args.includes('--dry-run'),work=path.resolve(positional[0]);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const hashFile=async file=>{const h=crypto.createHash('sha256');for await(const b of createReadStream(file))h.update(b);return h.digest('hex');};
const json=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function within(root,file){const r=path.relative(path.resolve(root),path.resolve(file));return r!==''&&!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r);}
function stemSafe(s){return typeof s==='string'&&s&&s===s.trim()&&!s.includes('..')&&!/[<>:"/\\|?*\u0000-\u001f]/u.test(s)&&!/[. ]$/.test(s)&&!/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(s);}
function stamp(t){const seconds=Math.max(0,Math.floor(t));return (seconds>=3600?`${Math.floor(seconds/3600)}:`:'')+`${String(Math.floor(seconds/60)%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
const plain=s=>String(s).replace(/[\r\n|]/g,' ').trim();
async function checkSame(file,expected,label){if(await hashFile(file)!==expected)throw Error(`${label||'File'} changed since verification: ${file}`);}

const specPath=path.join(work,'script.json'),timelinePath=path.join(work,'timeline.json');
const reportPath=path.join(work,'full_video_report.json'),visualPath=path.join(work,'visual_review_full.json');
const spec=await json(specPath);
if(spec.fullLesson!==true)throw Error('fullLesson must be true; module output is not a full lesson');
if(typeof spec.course!=='string'||!spec.course.trim()||!Number.isInteger(spec.lessonNo)||spec.lessonNo<1)throw Error('Invalid course/lesson metadata');
if(typeof spec.moduleTitle!=='string'||!spec.moduleTitle.trim()||/[\r\n]/.test(spec.moduleTitle)||!stemSafe(spec.outputStem))throw Error('Invalid title or unsafe outputStem');
if(!path.isAbsolute(spec.sourceLessonPath)||!path.isAbsolute(spec.sourceTranscriptPath)||path.basename(spec.sourceLessonPath)!=='lesson.md'||path.basename(spec.sourceTranscriptPath)!=='逐字稿.md')throw Error('Expected absolute original lesson and transcript paths');
const lesson=path.dirname(path.resolve(spec.sourceLessonPath));
if(!within(COURSE_ROOT,lesson)||path.dirname(path.resolve(spec.sourceTranscriptPath))!==lesson)throw Error('Unexpected publication directory');
if(!path.basename(lesson).startsWith(String(spec.lessonNo).padStart(2,'0')+'_'))throw Error('Lesson number does not match original directory');
// Resolve junctions as well as lexical paths before any public output is created.
const realCourseRoot=await fs.realpath(COURSE_ROOT),realLesson=await fs.realpath(lesson);
if(!within(realCourseRoot,realLesson))throw Error('Resolved lesson is outside the intended public directory');
const target=path.join(lesson,'教学视频');
try{if(!within(realLesson,await fs.realpath(target)))throw Error('Resolved publication directory is outside this lesson');}catch(e){if(e.code!=='ENOENT')throw e;}
const baselinePath=path.join(work,'source_hashes.json'),baseline=await json(baselinePath),before={};
for(const name of CORE){
 const record=baseline[name],file=path.join(lesson,name);
 if(!record||!path.isAbsolute(record.path)||path.resolve(record.path)!==path.resolve(file)||!/^[0-9a-f]{64}$/i.test(record.sha256))throw Error(`Missing or mismatched baseline for ${name}`);
 await checkSame(file,record.sha256,'Original courseware');before[name]=record.sha256;
}
const markdown=await fs.readFile(spec.sourceLessonPath,'utf8');
const pageNumbers=[...markdown.matchAll(/<!--\s*slide:\s*(\d+)\s*;/g)].map(m=>Number(m[1]));
if(!pageNumbers.length||pageNumbers.some((p,i)=>p!==i+1))throw Error('Original Markdown page markers are not exactly 1..N');
if(!equal(spec.scopePages,pageNumbers))throw Error('scopePages must cover every original Markdown page in order');
const timeline=await json(timelinePath),report=await json(reportPath),visual=await json(visualPath);
if(report.passed!==true||visual.passed!==true||report.status==='preflight_passed_not_encoded')throw Error('Automated and actual visual review must pass before publication');
if(!Array.isArray(timeline.segments)||!timeline.segments.length||!Array.isArray(spec.segments)||timeline.segments.length!==spec.segments.length)throw Error('Full script/timeline segments differ');
let lastEnd=0,lastPage=0;const ids=new Set();
for(let i=0;i<timeline.segments.length;i++){
 const s=timeline.segments[i],expected=spec.segments[i];
 if(!s.id||ids.has(s.id)||!Number.isInteger(s.page)||s.page<lastPage||!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<lastEnd-1e-5||s.end<=s.start)throw Error(`Invalid or reordered timeline segment ${s.id}`);
 for(const key of ['id','page','title','spokenText','captionText'])if(s[key]!==expected[key])throw Error(`Script/timeline mismatch: ${s.id} ${key}`);
 ids.add(s.id);lastEnd=s.end;lastPage=s.page;
}
if(!Number.isFinite(timeline.durationSeconds)||timeline.durationSeconds<=0||Math.abs(lastEnd-timeline.durationSeconds)>.01||Math.abs(timeline.segments[0].start)>.01)throw Error('Timeline must span the full narration');
const actualPages=[...new Set(timeline.segments.map(s=>s.page))];
if(!equal(actualPages,pageNumbers)||!equal(report.scopePages,pageNumbers))throw Error('Timeline/report must cover all original pages exactly once in order');
if(timeline.course!==spec.course||timeline.lessonNo!==spec.lessonNo)throw Error('Timeline belongs to another course or lesson');
const videoPath=path.join(work,'lesson-full.mp4'),videoHash=await hashFile(videoPath);
if(report.outputSha256!==videoHash||path.resolve(report.output)!==videoPath)throw Error('Final video is not the verified lesson-full.mp4');
if(!report.checks||Object.values(report.checks).some(v=>v!==true)||!['h264AndAacTracks','dimensionsAndFps','exactFrameCount','duration','everyPageDecoded','sourcePageAndFooterPreserved','captionsFitAndMatch','allEmbeddedMoviesActuallyDynamic','sourceIntegrity','pageTransitionsWithinOneFrame','approvedNarrationTrack'].every(k=>report.checks[k]===true))throw Error('Full-video verification checks are incomplete');
for(const [key,name]of Object.entries({script:'script.json',timeline:'timeline.json',captions:'captions.json',narration:'narration.wav'})){
 if(!report.sourceHashes?.[key])throw Error(`No verified input hash for ${key}`);
 await checkSame(path.join(work,name),report.sourceHashes[key],'Verified video input');
}
if(timeline.combinedAudioSha256!==report.sourceHashes.narration)throw Error('Timeline narration hash differs from verified audio');
 if(!Number.isFinite(report.expected?.narrationDuration)||Math.abs(report.expected.narrationDuration-timeline.durationSeconds)>.03||!Number.isFinite(report.container?.duration))throw Error('Verified duration is missing or inconsistent');
const manifestFile=path.join(work,'media_manifest.json');let manifestHash;
try{manifestHash=await hashFile(manifestFile);}catch(e){if(e.code!=='ENOENT')throw e;manifestHash=hash(Buffer.from('{"media":[]}'));}
if(report.sourceHashes.manifest!==manifestHash)throw Error('Physical-movie manifest changed after verification');
for(const media of report.sourceMedia||[]){if(!path.isAbsolute(media.file))throw Error('Verified media path is not absolute');await checkSame(media.file,media.sha256,'Verified physical animation');}
if(!Array.isArray(report.sourceSlides)||!equal(report.sourceSlides.map(s=>s.page),pageNumbers))throw Error('Verified slide input coverage is incomplete');
for(const slide of report.sourceSlides){if(!within(work,slide.file))throw Error('Verified source slide is outside this work directory');await checkSame(slide.file,slide.sha256,'Source slide');}
// Bind the review to this exact MP4, report and decoded image bytes. It is never
// inferred automatically from an existing passed:true flag or a started job.
const reportHash=await hashFile(reportPath);
if(visual.videoSha256!==videoHash||visual.automatedReportSha256!==reportHash||typeof visual.reviewer!=='string'||!visual.reviewer.trim())throw Error('Visual review is not bound to this exact video and automated report');
if(!Array.isArray(visual.samples)||!visual.samples.length)throw Error('Visual review needs page-specific decoded image hashes');
const decoded=report.decodeVerification||[],reviewedPages=new Set();
for(const sample of visual.samples){
 if(!Number.isInteger(sample.page)||!pageNumbers.includes(sample.page)||typeof sample.path!=='string'||!sample.path||!/^[0-9a-f]{64}$/i.test(sample.sha256))throw Error('Invalid visual review sample');
 const file=path.resolve(work,sample.path);
 if(!within(path.join(work,'decoded_review_full'),file)||!decoded.some(d=>d.page===sample.page&&path.resolve(d.file)===file))throw Error('Visual sample is not a decoded frame listed in the automated report');
 await checkSame(file,sample.sha256,'Visually reviewed decoded frame');reviewedPages.add(sample.page);
}
if(pageNumbers.some(p=>!reviewedPages.has(p)))throw Error('Visual review must cover every original page, including pages reviewed through a contact sheet');

const stem=spec.outputStem,chapters=pageNumbers.map(page=>{const s=timeline.segments.find(s=>s.page===page);return {page,start:s.start,title:s.title};});
const table='| 课件页 | 视频起点 | 内容 |\n|---:|:---:|---|\n'+chapters.map(c=>`| ${c.page} | ${stamp(c.start)} | ${plain(c.title)} |`).join('\n')+'\n';
let md=`# ${spec.course} 第${String(spec.lessonNo).padStart(2,'0')}课：${spec.moduleTitle}\n\n`;
md+=`完整覆盖原课件第1至${pageNumbers.length}页，口播时长${stamp(timeline.durationSeconds)}。这是按课次制作的讲解视频，不是90分钟课堂实录；原课堂配时包含讨论、板书与学生练习。\n\n`;
md+='使用已确认的本人音色AI合成配音。字幕已显示在独立底栏，无需重复加载SRT。题目页与题目及参考答案页保持原次序；可以暂停视频独立作答，再继续核对。\n\n';
md+='已完成自动音视频与逐页画面检查；发音尚未逐句听审，字幕逐词语义对齐尚未核验。\n\n## 章节时间表\n\n'+table+'\n';
for(const s of timeline.segments)md+=`## ${stamp(s.start)}–${stamp(s.end)}　课件第${s.page}页：${plain(s.title)}\n\n${s.spokenText}\n\n`;
const chapterMd=`# ${spec.course} 第${String(spec.lessonNo).padStart(2,'0')}课：章节时间表\n\n${plain(spec.moduleTitle)}，覆盖原课件全部${pageNumbers.length}页。视频约${stamp(report.container.duration)}，章节时间取各页首次出现的口播起点。\n\n${table}\n使用本人音色AI合成配音；不是90分钟课堂实录。\n`;
const files=[
 {name:stem+'.mp4',source:videoPath,sha256:videoHash,bytes:(await fs.stat(videoPath)).size},
 {name:stem+'_配音.wav',source:path.join(work,'narration.wav')},
 {name:stem+'_字幕.srt',source:path.join(work,'字幕.srt')},
 {name:stem+'_口播稿.md',text:md},
 {name:stem+'_章节时间表.md',text:chapterMd}
];
for(const f of files){if(f.text!==undefined){f.buffer=Buffer.from(f.text,'utf8');f.sha256=hash(f.buffer);f.bytes=f.buffer.length;}else{f.sha256??=await hashFile(f.source);f.bytes??=(await fs.stat(f.source)).size;}}
// Independently bind the published SRT to the verified caption JSON, including
// inward endpoint quantization used by the caption-alignment stage.
const captions=await json(path.join(work,'captions.json'));
function srtTime(ms){return `${String(Math.floor(ms/3600000)).padStart(2,'0')}:${String(Math.floor(ms/60000)%60).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')},${String(ms%1000).padStart(3,'0')}`;}
let previousEnd=0;
const expectedSrt=captions.cues.map((c,i)=>{const s=timeline.segments.find(s=>s.id===c.segmentId);if(!s)throw Error('Caption belongs to another timeline');const start=Math.max(previousEnd,Math.ceil(s.start*1000-1e-7),Math.round(c.start*1000)),end=Math.min(Math.floor(s.end*1000+1e-7),Math.round(c.end*1000));if(end<=start)throw Error('Invalid SRT cue interval');previousEnd=end;return `${i+1}\n${srtTime(start)} --> ${srtTime(end)}\n${c.text}\n`;}).join('\n');
if(!expectedSrt||await fs.readFile(path.join(work,'字幕.srt'),'utf8')!==expectedSrt)throw Error('SRT sidecar differs from the verified caption text/timing');
const missing=[];
for(const f of files){const file=path.join(target,f.name);try{if(await hashFile(file)!==f.sha256)throw Error(`Refusing to replace a different existing public file: ${file}`);}catch(e){if(e.code!=='ENOENT')throw e;missing.push(f);}}
// Final source recheck before any public mkdir/copy. Re-runs are idempotent and
// can safely complete a partially copied set without deleting prior modules.
for(const name of CORE)await checkSame(path.join(lesson,name),before[name],'Original courseware');
if(!dryRun){
 await fs.mkdir(target,{recursive:true});
 for(const f of missing){
  const file=path.join(target,f.name),staged=path.join(target,'.'+f.name+'.publishing-'+crypto.randomBytes(8).toString('hex'));
  try{
   if(f.source)await fs.copyFile(f.source,staged,fsConstants.COPYFILE_EXCL);else await fs.writeFile(staged,f.buffer,{flag:'wx'});
   await checkSame(staged,f.sha256,'Staged publication output');
   // Same-directory hard-link commit is atomic and never replaces a filename.
   // A crash during copying leaves only a uniquely named staging file, not an
   // apparently complete public MP4. Re-runs leave prior staging files alone.
   try{await fs.link(staged,file);}catch(e){if(e.code!=='EEXIST')throw e;await checkSame(file,f.sha256,'Concurrently published output');}
  }finally{try{await fs.unlink(staged);}catch(e){if(e.code!=='ENOENT')throw e;}}
 }
 for(const f of files)await checkSame(path.join(target,f.name),f.sha256,'Published output');
}
for(const name of CORE)await checkSame(path.join(lesson,name),before[name],'Original courseware');
const receipt={schemaVersion:1,status:dryRun?'validated-not-published':'published',...(dryRun?{checkedAt:new Date().toISOString(),dryRun:true,wouldCreate:missing.map(f=>f.name)}:{publishedAt:new Date().toISOString()}),course:spec.course,lessonNo:spec.lessonNo,lessonTitle:spec.moduleTitle,outputStem:stem,scopePages:pageNumbers,fullLessonVideoComplete:!dryRun,allSourcePagesCovered:true,notNinetyMinuteClassroomRecording:true,narrationDurationSeconds:timeline.durationSeconds,durationSeconds:report.container.duration,target,chapters,files:files.map(f=>({path:path.join(target,f.name),sha256:f.sha256,bytes:f.bytes})),originalCoursewareUnchanged:true,sourceHashes:before,sourceBaselineSha256:await hashFile(baselinePath),scriptSha256:await hashFile(specPath),automatedReportSha256:reportHash,visualReviewSha256:await hashFile(visualPath),videoSha256:videoHash,visualReviewPages:[...reviewedPages].sort((a,b)=>a-b),pronunciationVerified:false,captionSemanticAlignmentVerified:false,voiceProfile:'user-approved local Qwen3-TTS Base x-vector-only'};
if(!dryRun)await fs.writeFile(path.join(work,'full_publication_receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt,null,2));

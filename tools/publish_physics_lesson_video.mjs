// Publish one verified video module beside its existing lesson, without edits
// to the original PPTX, PDF, Markdown courseware, or the approved voice reference.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const args=process.argv.slice(2);
if(args.includes('--help')){
 console.log('node tools/publish_physics_lesson_video.mjs [work-directory] [--dry-run]\nPublish a verified module without replacing different existing files. --dry-run performs read-only validation and conflict checks.');
 process.exit(0);
}
if(args.some(s=>s.startsWith('--')&&s!=='--dry-run'))throw Error('Unknown command-line option');
const positional=args.filter(s=>!s.startsWith('--'));
if(positional.length>1)throw Error('Pass at most one work directory');
const dryRun=args.includes('--dry-run');
const work=path.resolve(positional[0]||'tmp/physics_teacher_voice_20261023/module01');
const spec=JSON.parse(await fs.readFile(path.join(work,'script.json'),'utf8'));
const timeline=JSON.parse(await fs.readFile(path.join(work,'timeline.json'),'utf8'));
const report=JSON.parse(await fs.readFile(path.join(work,'video_report.json'),'utf8'));
const visual=JSON.parse(await fs.readFile(path.join(work,'visual_review.json'),'utf8'));
if(!report.passed||!visual.passed)throw Error('Do not publish without automated and visual checks');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const courseRoot='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const lesson=path.dirname(spec.sourceLessonPath),relative=path.relative(courseRoot,lesson);
if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('Unexpected publication directory');
const target=path.join(lesson,'教学视频');
const moduleNo=spec.moduleNo??1;
if(!Number.isInteger(moduleNo)||moduleNo<1)throw Error('moduleNo must be a positive integer');
if(typeof spec.moduleTitle!=='string'||!spec.moduleTitle.trim()||/[\r\n]/.test(spec.moduleTitle))throw Error('moduleTitle must be a non-empty single-line string');
const moduleTitle=spec.moduleTitle.trim();
// Existing module01 used the short part of its title and has no explicit metadata.
const shortTitle=moduleTitle.slice(moduleTitle.lastIndexOf('：')+1).trim();
if(!shortTitle)throw Error('moduleTitle must contain a module name');
const stem=spec.outputStem??`${String(moduleNo).padStart(2,'0')}_${shortTitle}`;
if(typeof stem!=='string'||!stem||stem!==stem.trim()||stem.includes('..')||/[<>:"/\\|?*\u0000-\u001f]/.test(stem)||/[. ]$/.test(stem)||/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(stem))throw Error('Unsafe outputStem: use a filename stem without directory separators, traversal, or reserved characters');
if(!Array.isArray(timeline.segments)||!timeline.segments.length)throw Error('Timeline must contain segments');
const timelinePages=[...new Set(timeline.segments.map(s=>s.page))];
if(timelinePages.some(p=>!Number.isInteger(p)||p<1))throw Error('Timeline pages must be positive integers');
const scopePages=spec.scopePages??timelinePages;
if(!Array.isArray(scopePages)||!scopePages.length||scopePages.some(p=>!Number.isInteger(p)||p<1)||new Set(scopePages).size!==scopePages.length)throw Error('scopePages must contain distinct positive integers');
if(scopePages.length!==timelinePages.length||scopePages.some((p,i)=>p!==timelinePages[i]))throw Error('scopePages must match the pages actually covered by timeline segments');
const contiguous=scopePages.every((p,i)=>i===0||p===scopePages[i-1]+1);
const scopeText=scopePages.length===1?`第${scopePages[0]}页`:contiguous?`第${scopePages[0]}至${scopePages.at(-1)}页`:`第${scopePages.join('、')}页`;
const legacyOpening=spec.moduleNo===undefined&&spec.outputStem===undefined&&spec.scopePages===undefined&&moduleNo===1;
const moduleLabel=legacyOpening?'开场模块':`第${String(moduleNo).padStart(2,'0')}模块`;
const sourceNames=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
const before=Object.fromEntries(await Promise.all(sourceNames.map(async n=>[n,sha(await fs.readFile(path.join(lesson,n)))])));
const stamp=t=>`${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;
let md=`# ${spec.course} 第${String(spec.lessonNo).padStart(2,'0')}课：${shortTitle}\n\n`;
md+=`对应原课件${scopeText}。配音时长约${stamp(timeline.durationSeconds)}，属于本课${moduleLabel}，不是完整90分钟课堂录像。\n\n`;
md+='使用已确认的本人音色AI合成配音。口播不包含教师操作或课堂等待。视频已显示字幕，无需再加载SRT，以免重复显示。\n\n';
for(const s of timeline.segments)md+=`## ${stamp(s.start)}–${stamp(s.end)}　课件第${s.page}页：${s.title}\n\n${s.spokenText}\n\n`;
const files=[
 {name:stem+'.mp4',bytes:await fs.readFile(path.join(work,'lesson-opening.mp4'))},
 {name:stem+'_配音.wav',bytes:await fs.readFile(path.join(work,'narration.wav'))},
 {name:stem+'_字幕.srt',bytes:await fs.readFile(path.join(work,'字幕.srt'))},
 {name:stem+'_口播稿.md',bytes:Buffer.from(md,'utf8')}
];
if(sha(files[0].bytes)!==report.outputSha256)throw Error('Video changed since verification');
// Check ALL destinations before creating any public output. In dry-run mode,
// no public directory, media, transcript, or private receipt is written.
const missing=[];
for(const f of files){
 const file=path.join(target,f.name);
 try{const b=await fs.readFile(file);if(sha(b)!==sha(f.bytes))throw Error(`Refusing to overwrite a different existing file: ${file}`);}
 catch(e){if(e.code!=='ENOENT')throw e;missing.push(f);}
}
if(!dryRun){
 await fs.mkdir(target,{recursive:true});
 for(const f of missing)await fs.writeFile(path.join(target,f.name),f.bytes,{flag:'wx'});
 for(const f of files)if(sha(await fs.readFile(path.join(target,f.name)))!==sha(f.bytes))throw Error('Publication hash mismatch');
}
for(const n of sourceNames)if(sha(await fs.readFile(path.join(lesson,n)))!==before[n])throw Error('An original courseware file changed');
const receipt={...(dryRun?{checkedAt:new Date().toISOString(),dryRun:true,status:'validated-not-published',wouldCreate:missing.map(f=>f.name)}:{publishedAt:new Date().toISOString()}),course:spec.course,lessonNo:spec.lessonNo,moduleNo,moduleTitle,outputStem:stem,scopePages,
 moduleComplete:true,fullLessonVideoComplete:false,durationSeconds:timeline.durationSeconds,target,
 files:files.map(f=>({path:path.join(target,f.name),sha256:sha(f.bytes),bytes:f.bytes.length})),
 originalCoursewareUnchanged:true,sourceHashes:before,pronunciationVerified:false,
 subtitleSemanticAlignmentVerified:false,voiceProfile:'user-approved local Qwen3-TTS Base x-vector-only'};
if(!dryRun)await fs.writeFile(path.join(work,'publication_receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt,null,2));

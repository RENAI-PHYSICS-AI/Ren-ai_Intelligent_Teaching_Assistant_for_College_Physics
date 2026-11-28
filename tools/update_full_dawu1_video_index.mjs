// Refresh an honest lesson-ordered index from verified publication receipts.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const args=process.argv.slice(2);
if(args.includes('--help')){console.log('node tools/update_full_dawu1_video_index.mjs [private-work-root] [--dry-run]\nChecks all 16 full_publication_receipt.json files and actual public hashes. A started/synthesized/unreviewed video is 制作中, never 已完成. --dry-run is read-only.');process.exit(0);}
if(args.some(a=>a.startsWith('--')&&a!=='--dry-run'))throw Error('Unknown option');
const positional=args.filter(a=>!a.startsWith('--'));if(positional.length>1)throw Error('At most one private work root');
const workRoot=path.resolve(positional[0]||'tmp/physics_teacher_voice_full_dawu1_20261023'),dryRun=args.includes('--dry-run');
const inv=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261023/course_inventory.json','utf8'));
const lessons=inv.lessons.filter(l=>l.course==='大学物理1').sort((a,b)=>a.lesson_order-b.lesson_order);
if(lessons.length!==16||lessons.some((l,i)=>l.lesson_order!==i+1))throw Error('Expected all 16 original College Physics 1 lessons');
const courseRoot=path.dirname(lessons[0].directory),output=path.join(courseRoot,'教学视频_课次索引.md');
const marker='<!-- generated-by: update_full_dawu1_video_index.mjs -->';
const hashFile=async file=>{const h=crypto.createHash('sha256');for await(const b of createReadStream(file))h.update(b);return h.digest('hex');};
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const clean=s=>String(s).replace(/[\r\n|]/g,' ').trim();
function stamp(s){const n=Math.floor(s);return (n>=3600?`${Math.floor(n/3600)}:`:'')+`${String(Math.floor(n/60)%60).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;}
function inside(root,file){const r=path.relative(path.resolve(root),path.resolve(file));return r&&!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r);}
const results=[];
for(const lesson of lessons){
 const n=lesson.lesson_order,baseDir=path.join(workRoot,`lesson${String(n).padStart(2,'0')}`),entry={lessonNo:n,title:lesson.title,status:'制作中',reason:'尚未完成配音、合成与检查'};
 let dir=baseDir;
 try{
  // A deliberate source-figure correction gets a fresh encode work directory.
  // Never mutate the frozen original video/report merely to satisfy its hashes.
  let revision;
  try{revision=await read(path.join(baseDir,'current_full_video_revision.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
  if(revision){
   if(revision.schemaVersion!==1||revision.lessonNo!==n||typeof revision.relativeWorkDirectory!=='string'||!revision.relativeWorkDirectory.startsWith('revisions/')||typeof revision.reason!=='string'||!revision.reason.trim()||!/^[a-f0-9]{64}$/.test(revision.receiptSha256||''))throw Error('视频修订记录无效');
   dir=path.resolve(baseDir,revision.relativeWorkDirectory);
   if(!inside(path.join(baseDir,'revisions'),dir)||!inside(await fs.realpath(path.join(baseDir,'revisions')),await fs.realpath(dir)))throw Error('视频修订目录越界');
   if(await hashFile(path.join(dir,'full_publication_receipt.json'))!==revision.receiptSha256)throw Error('视频修订凭证已变化');
   entry.revision=revision.reason;
  }
  const r=await read(path.join(dir,'full_publication_receipt.json'));
  if(r.status!=='published'||r.fullLessonVideoComplete!==true||r.originalCoursewareUnchanged!==true||r.course!=='大学物理1'||r.lessonNo!==n)throw Error('全课发布凭证尚未通过');
  if(path.resolve(r.target)!==path.resolve(lesson.directory,'教学视频')||!Array.isArray(r.files)||r.files.length!==5)throw Error('发布路径或文件清单不匹配');
  const expectedNames=[r.outputStem+'.mp4',r.outputStem+'_配音.wav',r.outputStem+'_字幕.srt',r.outputStem+'_口播稿.md',r.outputStem+'_章节时间表.md'].sort();
  if(JSON.stringify(r.files.map(f=>path.basename(f.path)).sort())!==JSON.stringify(expectedNames))throw Error('全课视频及四份配套文件不齐全');
  const expectedPages=Array.from({length:lesson.actual_markdown_slide_count},(_,i)=>i+1);
  if(JSON.stringify(r.scopePages)!==JSON.stringify(expectedPages)||r.allSourcePagesCovered!==true||JSON.stringify(r.visualReviewPages)!==JSON.stringify(expectedPages))throw Error('逐页覆盖或视觉检查不完整');
  for(const f of r.files){if(!inside(r.target,f.path)||await hashFile(f.path)!==f.sha256)throw Error('公开成品缺失或校验不一致');}
  for(const name of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'])if(!r.sourceHashes?.[name]||await hashFile(path.join(lesson.directory,name))!==r.sourceHashes[name])throw Error('原课件已变化，需要重新检查对应关系');
  const spec=await read(path.join(dir,'script.json'));
  if(await hashFile(path.join(dir,'script.json'))!==r.scriptSha256||spec.fullLesson!==true||spec.outputStem!==r.outputStem)throw Error('口播脚本与成品版本不一致');
  if(await hashFile(path.join(dir,'full_video_report.json'))!==r.automatedReportSha256||await hashFile(path.join(dir,'visual_review_full.json'))!==r.visualReviewSha256)throw Error('自动或视觉检查版本已变化');
  const automated=await read(path.join(dir,'full_video_report.json')),visual=await read(path.join(dir,'visual_review_full.json'));
  if(automated.passed!==true||visual.passed!==true||automated.outputSha256!==r.videoSha256||visual.videoSha256!==r.videoSha256||visual.automatedReportSha256!==r.automatedReportSha256)throw Error('自动或视觉检查未通过对应成片');
  const video=r.files.find(f=>path.basename(f.path)===r.outputStem+'.mp4'),chapters=r.files.find(f=>path.basename(f.path)===r.outputStem+'_章节时间表.md');
  if(!video||!chapters||video.sha256!==r.videoSha256||!Number.isFinite(r.durationSeconds)||r.durationSeconds<=0)throw Error('视频或章节时间表不完整');
  entry.status='已完成';entry.reason='全课成片已发布，自动及逐页画面检查通过';entry.durationSeconds=r.durationSeconds;entry.video=video.path;entry.chapters=chapters.path;entry.receipt=path.join(dir,'full_publication_receipt.json');
 }catch(e){
  if(e.code!=='ENOENT')entry.reason=String(e.message);
  else{
   // A progress checkpoint may refine the label, but can never mark completion.
   try{const state=await read(path.join(dir,'voice_state.json'));const spec=await read(path.join(dir,'script.json'));const done=Object.values(state.segments||{}).filter(s=>s.status==='completed').length;entry.reason=done===spec.segments.length?'配音已完成，待完整成片与检查':`配音${done}/${spec.segments.length}段；成片尚未通过全部检查`;}catch{}
  }
 }
 results.push(entry);
}
const completed=results.filter(r=>r.status==='已完成').length;
const local=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'medium',hour12:false}).format(new Date());
let md=`${marker}\n# 大学物理1：教学视频课次索引\n\n已完成${completed}/16课。更新时间：${local}（北京时间）。\n\n“已完成”表示全课视频已经实际发布，文件哈希与全部原课件页、自动检查、实际逐页视觉检查一致；仅已启动、配音完成或生成待审的视频仍标为“制作中”。\n\n视频使用已确认的本人音色AI合成配音。视频按课件页序讲解，不是90分钟课堂实录；原课堂配时包含讨论、板书和练习。发音尚未逐句听审，字幕逐词语义对齐尚未核验。\n\n| 课次 | 内容 | 状态 | 视频时长 | 文件与进度 |\n|---:|---|:---:|:---:|---|\n`;
for(const r of results){const links=r.status==='已完成'?`[播放视频](<${r.video.replaceAll('\\','/')}>) · [章节时间表](<${r.chapters.replaceAll('\\','/')}>)`:clean(r.reason);md+=`| ${String(r.lessonNo).padStart(2,'0')} | ${clean(r.title)} | ${r.status} | ${r.durationSeconds?stamp(r.durationSeconds):'—'} | ${links} |\n`;}
md+='\n原有开场/分模块视频保留在各课的“教学视频”目录；它们不计作完整课次成片。\n';
try{const previous=await fs.readFile(output,'utf8');if(!previous.startsWith(marker))throw Error('Refusing to replace a user-authored index without the generated-file marker');}catch(e){if(e.code!=='ENOENT')throw e;}
if(!dryRun){const temp=output+'.writing-'+crypto.randomBytes(6).toString('hex');await fs.writeFile(temp,md,{flag:'wx'});await fs.rename(temp,output);}
console.log(JSON.stringify({dryRun,output,completed,total:16,lessons:results},null,2));

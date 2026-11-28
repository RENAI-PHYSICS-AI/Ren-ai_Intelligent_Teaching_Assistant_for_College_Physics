// Honest 2/A/B indexes. Only actual receipt + independent ASR quality gate +
// strict read-only publisher reconstruction count complete. Default READ-ONLY.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {sha,hashFile,readJson,requireCondition,loadProductionPlan,assertPlanUnchanged} from './full_physics_production_plan.mjs';
import {QUALITY_NAME,verifyPublishedLesson} from './full_physics_publication_gate.mjs';
const SELF=fileURLToPath(import.meta.url),MARKER='<!-- generated-by: update_full_physics_course_video_index.mjs -->';
export function parseIndexArguments(args){
 if(args.includes('--help'))return {help:true};
 requireCondition(args.every(a=>/^--root=.+$/.test(a)||a==='--dry-run'||a==='--write'),'invalid index argument');
 requireCondition(args.filter(a=>a.startsWith('--root=')).length===1&&!(args.includes('--dry-run')&&args.includes('--write')),'one root and one index mode required');
 const root=args.find(a=>a.startsWith('--root='))?.slice(7);requireCondition(root&&root===root.trim()&&!/[\u0000-\u001f]/u.test(root),'safe explicit index root required');
 return {root:path.resolve(root),write:args.includes('--write')};
}
export function stamp(seconds){const n=Math.floor(seconds);return (n>=3600?`${Math.floor(n/3600)}:`:'')+`${String(Math.floor(n/60)%60).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;}
const clean=s=>String(s).replace(/[\r\n|]/g,' ').trim();
async function bytesMaybe(file){try{return await fs.readFile(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function fileExists(file){return (await bytesMaybeSmall(file))!==null;}
async function bytesMaybeSmall(file){try{return await fs.stat(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function progressReason(lesson){
 try{
  const spec=await readJson(path.join(lesson.workDirectory,'script.json')),state=await readJson(path.join(lesson.workDirectory,'voice_state.json'));
  const count=spec.segments.filter(s=>state.segments?.[s.id]?.status==='completed').length;
  return `${count===spec.segments.length?'配音已完成':`配音${count}/${spec.segments.length}段`}；完整成片、实际逐页画面与独立ASR审核/发布尚未全部通过`;
 }catch{return '尚未完成逐页口播审核、配音、完整视频检查与实际发布';}
}
export function makeCompletedEntry(lesson,verified){
 const r=verified.receipt,video=r.files.find(f=>path.basename(f.path)===r.outputStem+'.mp4'),chapters=r.files.find(f=>path.basename(f.path)===r.outputStem+'_章节时间表.md');
 requireCondition(video&&chapters,'published video/chapters missing');
 return {courseId:lesson.courseId,course:lesson.course,lessonNo:lesson.lessonNo,title:lesson.title,status:'已完成',reason:'实际五文件已发布；全页视频、真实视觉记录、完整本地ASR及独立候选审核均已绑定核验',pageCount:lesson.scopePages.length,durationSeconds:r.durationSeconds,video:video.path,chapters:chapters.path,receipt:verified.receiptPath,receiptSha256:verified.receiptSha256,qualityGate:verified.qualityPath,qualityGateSha256:verified.qualitySha256};
}
function courseMarkdown(course,rows,localTime){
 const completed=rows.filter(r=>r.status==='已完成').length;
 let md=`${MARKER}\n# ${course.course}：教学视频课次索引\n\n已完成${completed}/${course.lessonCount}课。更新时间：${localTime}（北京时间）。\n\n“已完成”仅指完整课视频与四份配套文件已经实际发布，原始课件、全部页面、逐页真实画面检查、完整本地ASR及独立候选审核和文件哈希均通过；仅启动、配音完成、待审成片仍为“制作中”。\n\n视频使用已确认的本人音色AI合成配音，按原课件页序讲解；不是90分钟课堂实录，课堂安排另包含讨论、板书与练习。本地ASR和字节覆盖审核不代表听审；配音尚未逐句听审，字幕逐词语义对齐尚未核验。\n\n| 课次 | 内容 | 状态 | 视频时长 | 文件与进度 |\n|---:|---|:---:|:---:|---|\n`;
 for(const r of rows){const links=r.status==='已完成'?`[播放视频](<${r.video.replaceAll('\\','/')}>) · [章节时间表](<${r.chapters.replaceAll('\\','/')}>)`:clean(r.reason);md+=`| ${String(r.lessonNo).padStart(2,'0')} | ${clean(r.title)} | ${r.status} | ${r.durationSeconds?stamp(r.durationSeconds):'—'} | ${links} |\n`;}
 return md+'\n原课件及已有开场/分模块视频保留；分模块视频不计作完整课次成片。\n';
}
export async function main(args=process.argv.slice(2)){
 const opts=parseIndexArguments(args);
 if(opts.help){console.log('node tools/update_full_physics_course_video_index.mjs --root=NEW_PRIVATE_ROOT [--dry-run|--write]\nDefault performs read-only actual receipt/quality/ASR/source/public hash checks and strict publisher --dry-run reconstruction for completed candidates. --write creates/updates one generated index in each course root plus the 2AB total index. Missing/stale receipts, ASR decisions or quality gates never count complete. No media, TTS, worker, ASR, real publication or review-pass creation. User-authored indexes are never overwritten.');return;}
 const context=await loadProductionPlan(opts.root),rows=[];
 for(const l of context.plan.lessons){
  let entry={courseId:l.courseId,course:l.course,lessonNo:l.lessonNo,title:l.title,status:'制作中',pageCount:l.scopePages.length};
  if(!await fileExists(path.join(l.workDirectory,'full_publication_receipt.json'))||!await fileExists(path.join(l.workDirectory,QUALITY_NAME)))entry.reason=await progressReason(l);
  else try{entry=makeCompletedEntry(l,await verifyPublishedLesson(context,l));}catch(e){entry.reason='成品重新核验未通过：'+String(e.message);entry.verificationFailed=true;}
  rows.push(entry);
 }
 await assertPlanUnchanged(context);
 const local=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'medium',hour12:false}).format(new Date()),outputs=[];
 const courses=context.plan.courses.map(c=>{const lessons=rows.filter(r=>r.courseId===c.id);const output=path.join(c.sourceDirectory,'教学视频_课次索引.md');outputs.push({path:output,text:courseMarkdown(c,lessons,local)});return {courseId:c.id,course:c.course,completed:lessons.filter(l=>l.status==='已完成').length,total:c.lessonCount,output};});
 const completed=rows.filter(r=>r.status==='已完成').length,total=rows.length,totalFile=path.join(context.plan.publicRoot,'大学物理2AB_教学视频总索引.md');
 let summary=`${MARKER}\n# 大学物理2、A、B：教学视频总索引\n\n已完成${completed}/${total}课。更新时间：${local}（北京时间）。\n\n| 课程 | 完整成片 | 课次索引 |\n|---|:---:|---|\n`;
 for(const c of courses)summary+=`| ${c.course} | ${c.completed}/${c.total} | [按课次查看](<${c.output.replaceAll('\\','/')}>) |\n`;
 summary+='\n只有实际发布、逐页真实视觉检查、完整本地ASR与独立候选审核、原课件及公开文件哈希均通过的课次才计完成。制作中和分模块短片不计完整成片。\n\n全部视频使用已确认的本人音色AI合成配音。ASR/字节覆盖非听审，配音尚未逐句听审；字幕逐词语义对齐尚未核验。视频不是90分钟课堂实录。\n';
 outputs.push({path:totalFile,text:summary});
 // Read-only checks also test index ownership, but never mkdir or save files.
 for(const o of outputs){o.previous=await bytesMaybe(o.path);requireCondition(!o.previous||o.previous.toString('utf8').startsWith(MARKER),'refusing to overwrite a user-authored/foreign index: '+o.path);}
 if(opts.write){
  const lock=path.join(context.root,'index_write.lock.json'),token=crypto.randomBytes(16).toString('hex');
  // Index writes are short and retriable. A pre-existing lock is preserved and
  // fails closed; no heartbeat can steal an unknown concurrent writer.
  await fs.writeFile(lock,JSON.stringify({pid:process.pid,token,productionPlanSha256:context.planSha256,createdAt:new Date().toISOString()},null,2)+'\n',{flag:'wx'});
  try{
   await assertPlanUnchanged(context);
   for(const o of outputs){const now=await bytesMaybe(o.path);requireCondition((now===null)===(o.previous===null)&&(!now||sha(now)===sha(o.previous)),'index changed during check; preserve concurrent edit');}
   for(const o of outputs){const staged=o.path+'.writing-'+token;await fs.writeFile(staged,o.text,{flag:'wx'});await fs.rename(staged,o.path);}
  }finally{const saved=await readJson(lock);if(saved.pid===process.pid&&saved.token===token)await fs.unlink(lock);}
 }
 console.log(JSON.stringify({dryRun:!opts.write,productionId:context.plan.productionId,planSha256:context.planSha256,completed,total,allComplete:completed===total,courses,totalIndex:totalFile,outputs:outputs.map(o=>o.path),verificationFailures:rows.filter(r=>r.verificationFailed).map(r=>({courseId:r.courseId,lessonNo:r.lessonNo,reason:r.reason})),lessons:rows,remoteCalls:0,actualPublicationPerformed:false,newVisualOrAsrPassesCreated:false},null,2));
}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

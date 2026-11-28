#!/usr/bin/env node
// Generic A/B authoring orchestration. Content is supplied independently.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
const workspace=path.resolve(process.cwd());
const argv=process.argv.slice(2), opt=k=>{const i=argv.indexOf(k);return i<0?null:argv[i+1];};
const input=path.resolve(opt('--input')??'tmp/physics_ab_20261014/ab_content.json');
const stage=path.resolve(opt('--stage')??'output/大学物理AB课件_20261014');
const work=path.resolve(opt('--work')??'tmp/physics_ab_20261014/build');
const phase=opt('--phase')??'prepare';
const only=new Set((opt('--only')??'').split(',').filter(Boolean));
const selected=l=>!only.size||only.has(`${l.course}:${l.lessonNo}`);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const portable=p=>p.replaceAll('\\','/');
const safeName=t=>String(t).replace(/[<>:"/\\|?*\x00-\x1f]/g,'').replace(/\s+/g,'_');
const clock=m=>`${String(Math.floor(m)).padStart(2,'0')}:${String(Math.round((m%1)*60)).padStart(2,'0')}`;
const speechOf=s=>Array.isArray(s.speech)?s.speech.join('\n\n'):String(s.speech??'');
const json=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(v,null,2)+'\n','utf8');};
const save=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,v,'utf8');};
async function run(exe,args){return new Promise((resolve,reject)=>{const c=spawn(exe,args,{cwd:workspace,windowsHide:true,stdio:['ignore','pipe','pipe']});let err='';c.stdout.on('data',x=>process.stdout.write(x));c.stderr.on('data',x=>{err+=x;process.stderr.write(x);});c.on('error',reject);c.on('close',code=>code===0?resolve():reject(Error(`${path.basename(args[0])} failed (${code}): ${err.slice(-4000)}`)));});}
const node=process.execPath;
const python='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
await fs.mkdir(work,{recursive:true}); await fs.mkdir(stage,{recursive:true});
const authored=JSON.parse(await fs.readFile(input,'utf8'));
if(!Array.isArray(authored.lessons)||!authored.lessons.length)throw Error('Missing lessons');
const keys=new Set();
for(const l of authored.lessons){
 if(!/^大学物理[AB]$/.test(l.course)||!Number.isInteger(l.lessonNo)||l.lessonNo<1||l.lessonNo>20)throw Error('Invalid course/lesson');
 const key=`${l.course}:${l.lessonNo}`;if(keys.has(key))throw Error(`Duplicate ${key}`);keys.add(key);
 l.folder=l.folder??`${String(l.lessonNo).padStart(2,'0')}_${safeName(l.title)}`;
 if(!l.slides?.length||l.slides.some(s=>!s.title||!String(s.body??'').trim()||!speechOf(s).trim()||!String(s.cue??'').trim()||!(s.minutes>0)))throw Error(`Missing page content ${key}`);
 if(Math.abs(l.slides.reduce((n,s)=>n+s.minutes,0)-90)>0.0001)throw Error(`Duration must be 90 minutes ${key}`);
 for(let i=0;i<l.slides.length;i++){
  const s=l.slides[i];s.type=s.type??'concept';s.role=s.role??'';
  if(/（解答）|\(解答\)/.test(s.title))throw Error(`Unwanted title suffix ${key}:${i+1}`);
  if(s.role==='题目'&&(/###\s*(参考答案|解题过程)/.test(s.body)||!l.slides[i+1]?.role.includes('参考答案')||l.slides[i+1].title!==s.title))throw Error(`Question/answer pair ${key}:${i+1}`);
 }
}
if(!argv.includes('--partial'))for(const c of ['大学物理A','大学物理B']){const count=authored.lessons.filter(l=>l.course===c).length;if(count!==20)throw Error(`${c} requires 20 lessons, got ${count}`);}

async function prepare(){
 const artifacts=[], noteLessons=[];
 for(const l of authored.lessons){
  const dir=path.join(l.course,l.folder), absolute=path.join(stage,dir);
  await fs.mkdir(path.join(absolute,'assets'),{recursive:true});
  const front=['---',`title: ${JSON.stringify(l.title)}`,`course: ${JSON.stringify(l.course)}`,`lesson_no: ${l.lessonNo}`,`week: ${JSON.stringify(l.week)}`,`chapter: ${JSON.stringify(l.chapter??'')}`,`slide_count: ${l.slides.length}`,'teaching_hours: 2','duration_minutes: 90','---',''];
  const md=[...front],transcript=[`# ${l.course} 第${String(l.lessonNo).padStart(2,'0')}次课 教师逐字稿`,'',l.title,'',`章节：${l.chapter??''}`,'','总时长90分钟，包含讲授、板书与学生活动。页码对应同文件夹的 lesson.pdf。',''];
  const visuals=[], pages=[];let elapsed=0;
  for(let i=0;i<l.slides.length;i++){
   const s=l.slides[i],n=i+1,speech=speechOf(s).trim(),cue=String(s.cue).trim(),role=s.role??'';
   md.push(`<!-- slide: ${n}; type: ${s.type} -->`,`<!-- page-role: ${role} -->`,`<!-- speaker: ${speech.replaceAll('-->','')} -->`,'',`${s.type==='cover'?'#':'##'} ${s.title}`,'',String(s.body).trim(),'');
   if(s.visual){
    const v=s.visual,source=path.resolve(v.source??v.path),bytes=await fs.readFile(source),ext=path.extname(source).toLowerCase();
    if(!['.svg','.png','.jpg','.jpeg'].includes(ext))throw Error(`Unsupported diagram ${source}`);
    const file=portable(path.join(dir,'assets',`page-${String(n).padStart(2,'0')}${ext}`));
    await fs.writeFile(path.join(stage,file),bytes);
    const visual={slide:n,file,sha256:sha(bytes),layout:v.layout??'split-right',alt:v.alt??s.title,caption:v.caption??''};
    visuals.push(visual);md.push(`![${visual.alt.replaceAll(']','')}](${portable(path.join('assets',path.basename(file)))})`,'');
    if(visual.caption.trim())md.push(`*${visual.caption}*`,'');
   }
   if(i<l.slides.length-1)md.push('---','');
   const end=elapsed+s.minutes,time=`${clock(elapsed)}-${clock(end)}`;
   const question=role?String(s.body).split(/^###\s*(?:参考答案|解题过程)/m)[0].replace(/^###\s*题目\s*\n/,'').trim():'';
   const noteText=[`课件第${String(n).padStart(2,'0')}页 ${s.title}`,`时间：${time} / ${s.minutes}分钟`,`页面类型：${role||'讲解'}`,'',...(question?['课件题目',question,'']:[]),'讲述',speech,'','教师操作（不朗读）',cue].join('\n');
   pages.push({page:n,title:s.title,role,time,minutes:s.minutes,question,speech,cue,noteText});
   transcript.push(`## 课件第${String(n).padStart(2,'0')}页 ${s.title}`,'',`${time} / ${s.minutes}分钟${role?' / '+role:''}`,'',`<!-- page-role: ${role||'讲解'} -->`,'',...(question?['### 课件题目','',question,'']:[]),'### 讲述','',speech,'','### 教师操作','',cue,'');
   elapsed=end;
  }
  const markdown=portable(path.join(dir,'lesson.md')),pdf=portable(path.join(dir,'lesson.pdf'));
  const mdText=md.join('\n'),transcriptText=transcript.join('\n');
  await save(path.join(stage,markdown),mdText);await save(path.join(absolute,'逐字稿.md'),transcriptText);
  artifacts.push({course:l.course,lessonNo:l.lessonNo,week:l.week,chapter:l.chapter??'',title:l.title,directory:portable(dir),markdown,pdf,slideCount:l.slides.length,slideTimings:l.slides.map(s=>s.minutes),visuals,markdownSha256:sha(mdText)});
  noteLessons.push({course:l.course,lessonNo:l.lessonNo,title:l.title,chapter:l.chapter??'',week:l.week,folder:l.folder,sourcePageCount:l.slides.length,sourceMarkdownSha256:sha(transcriptText),sourceLessonMarkdownSha256:sha(mdText),pages});
  console.log(JSON.stringify({phase:'prepared',course:l.course,lessonNo:l.lessonNo,slides:l.slides.length,visuals:visuals.length,minutes:elapsed}));
 }
 await json(path.join(stage,'manifest.json'),{version:1,generatedAt:new Date().toISOString(),courses:['大学物理A','大学物理B'],artifactCount:artifacts.length,totalSlides:artifacts.reduce((n,a)=>n+a.slideCount,0),artifacts});
 await json(path.join(stage,'build-report.json'),{version:1,inputSha256:sha(await fs.readFile(input)),lessons:artifacts.length,phase:'prepared'});
 await json(path.join(work,'notes_inputs.json'),{version:1,targetRoot:stage,sourcePageCount:artifacts.reduce((n,a)=>n+a.slideCount,0),lessons:noteLessons});
}
async function layout(){await run(node,['tools/prepare_physics_ab_layout.mjs','--source',stage,'--out',path.join(work,'source_layout'),...(only.size?['--only',[...only].join(',')]:[]),...(argv.includes('--resume')?['--resume']:[])]);await run(node,['tools/capture_physics_ab_linebreaks.mjs','--source-root',stage,'--layout-root',path.join(work,'source_layout'),...(only.size?['--only',[...only].join(',')]:[])]);}
async function transcripts(){await run(node,['tools/prepare_physics_ab_script_math.mjs',path.join(work,'notes_inputs.json')]);await run(python,['-X','utf8','tools/build_physics_ab_transcripts.py','--input',path.join(work,'notes_inputs.json'),'--stage',stage,...(only.size?['--only',[...only].join(',')]:[])]);}
async function pptx(){await run(node,['tools/build_physics_ab_pptx.mjs','--build-root',work,'--out',stage,...(only.size?['--only',[...only].join(',')]:[]),...(argv.includes('--resume')?['--resume']:[])]);}
async function render(){await run(node,['tools/render_physics_ab_pptx.mjs','--stage',stage,'--qa',path.join(work,'qa_pptx'),...(only.size?['--partial','--only',[...only].join(',')]:[]),...(argv.includes('--resume')?['--resume']:[])]);}
if(phase==='all'){await prepare();await layout();await transcripts();await pptx();await render();}
else if(phase==='prepare')await prepare();else if(phase==='layout')await layout();else if(phase==='transcripts')await transcripts();else if(phase==='pptx')await pptx();else if(phase==='render')await render();else throw Error(`Unknown phase ${phase}`);

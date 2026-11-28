import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

const root=process.cwd();
const work=path.join(root,'tmp/physics_history_20261012');
const target='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const stage=path.join(root,'output/大学物理课件_历史背景版_20261012');
const layouts=path.join(work,'source_layout');
const inputs=path.join(work,'transcripts');
const transcripts=path.join(work,'transcript_build');
const pptxBuild=path.join(root,'output/pptx/大学物理32次课_历史背景_20261012');
const runtimeModules='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const posix=p=>p.replaceAll('\\','/');
const key=a=>`${a.course}:${a.lessonNo}`;
const readJSON=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const saveJSON=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(v,null,2)+'\n','utf8');};
const han=s=>(s.match(/[\u3400-\u9fff]/gu)??[]).length;
async function snapshot(directory){
 const entries={};
 async function visit(dir){for(const item of await fs.readdir(dir,{withFileTypes:true})){
  const file=path.join(dir,item.name);if(item.isDirectory())await visit(file);
  else if(item.isFile())entries[posix(path.relative(directory,file))]=sha(await fs.readFile(file));
 }}
 await visit(directory);return entries;
}
function splitMD(text){
 const starts=[...text.matchAll(/<!-- slide: (\d+); type: ([a-z]+) -->/g)];
 return {front:text.slice(0,starts[0].index),pages:starts.map((m,i)=>({oldPage:Number(m[1]),type:m[2],raw:text.slice(m.index,starts[i+1]?.index??text.length).replace(/\s*---\s*$/u,'').trim(),title:text.slice(m.index,starts[i+1]?.index??text.length).match(/^#{1,2} (.+)$/m)[1]}))};
}
function cueFor(m,kind){
 const duration=m.level==='main'?'历史讲述2分钟，问题思考1分钟，答案讲评1分钟。':'历史背景讲述1分钟。';
 if(kind==='question')return '先独立作答约30秒，再交流理由。停留在本页，不提前显示下一页参考答案。';
 if(kind==='answer')return '保留题目供对照，先请学生说明理由，再逐句讲评参考答案。';
 return [duration,m.cue,'图像为AI生成的教学示意，不是历史照片或原物复原，装置细节和比例不用于定量读数。',m.factsCaveats,'史实资料（备课查阅，不朗读）：',...m.sources.map(s=>`${s.title}\n${s.url}`)].join('\n');
}
function newPages(m){
 const caption={galileo:'斜面运动与计时的教学示意',newton:'《原理》与天体运动的概念插画',coulomb:'扭秤结构的教学示意',oersted:'通电导线与磁针的教学示意',ampere:'同向平行电流相互作用的教学示意',faraday:'感应环双线圈的结构示意，外接回路略',field:'条形磁铁周围铁屑分布的教学示意',huygens:'摆钟计时的教学示意',young:'现代双缝教学装置，非历史原装置',poisson:'圆盘阴影中心亮斑的教学示意',fraunhofer:'光栅分光与光谱测量的教学示意',brewster:'反射光与检偏器的教学示意',brownian:'悬浮微粒轨迹与分子解释的教学示意',maxwell:'分子速率各异与统计分布的教学示意',joule:'落重驱动搅拌的简化教学示意',carnot:'热机能量传递的概念示意'}[m.assetId];
 if(!caption)throw new Error('Missing caption '+m.assetId);
 const pages=[{type:'content',title:m.title,minutes:m.level==='main'?2:1,role:'',historyId:m.id,kind:'history',speech:m.speech,cue:cueFor(m,'history'),body:[`## ${m.title}`,'',...m.bullets.flatMap(b=>[`- ${b}`,'']),`![${caption}](assets/history-${m.assetId}.png)`,'',`*${caption}*`].join('\n')}];
 if(m.level==='main'){
  const title=`历史情景讨论：${m.discussionTitle??m.title}`;
  const question=`- ${m.question}`;
  pages.push({type:'check',title,minutes:1,role:'题目',historyId:m.id,kind:'question',speech:m.questionSpeech,cue:cueFor(m,'question'),body:`## ${title}\n\n${question}`});
  pages.push({type:'check',title,minutes:1,role:'题目与参考答案',historyId:m.id,kind:'answer',speech:m.answerSpeech,cue:cueFor(m,'answer'),body:`## ${title}\n\n${question}\n\n### 参考答案\n\n> ${m.answer}`});
 }
 return pages;
}
async function prepare(){
 if(await fs.stat(stage).catch(()=>null))throw new Error('Stage already exists; keep it intact and use later phases');
 const baseline=await snapshot(target);await saveJSON(path.join(work,'target_baseline.json'),{target,files:baseline});
 await fs.cp(target,stage,{recursive:true,errorOnExist:true,force:false});
 const manifest=await readJSON(path.join(stage,'manifest.json'));
 const modules=[...(await readJSON(path.join(work,'course1_history.json'))).modules,...(await readJSON(path.join(work,'course2_history.json'))).modules];
 const assetIds=['galileo','newton','coulomb','oersted','ampere','faraday','field','huygens','young','poisson','fraunhofer','brewster','brownian','maxwell','joule','carnot'];
 if(modules.length!==16||modules.filter(m=>m.level==='main').length!==8)throw new Error('Expected 16 topics / 8 main stories');
 const assets=await readJSON(path.join(work,'image_assets.json'));
 const authorGroups={};const authorLookup=new Map();
 for(const group of ['c1_01_08','c1_09_16','c2_01_08','c2_09_16']){
  const authored=await readJSON(path.join(root,'tmp/transcripts_20261003',`${group}_narration.json`));
  authorGroups[group]=authored;for(const lesson of authored.lessons)authorLookup.set(key(lesson),lesson);
 }
 const notes=await readJSON(path.join(root,'tmp/physics_pptx_20261003/notes_inputs.json'));
 const baselineNotes=new Map(notes.lessons.map(l=>[key(l),l]));
 const updates=[];
 for(let mi=0;mi<modules.length;mi++){
  const m=modules[mi];m.assetId=assetIds[mi];
  const artifact=manifest.artifacts.find(a=>key(a)===key(m));if(!artifact)throw new Error('Missing lesson '+key(m));
  const input=await fs.readFile(path.join(stage,artifact.markdown),'utf8');
  const parsed=splitMD(input),oldNotes=baselineNotes.get(key(m)),authored=authorLookup.get(key(m));
  if(parsed.pages.length!==artifact.slideCount||oldNotes.pages.length!==parsed.pages.length)throw new Error('Baseline page count');
  const at=parsed.pages.findIndex(p=>p.title===m.beforeTitle);if(at<0)throw new Error(`No exact insertion title ${m.beforeTitle}`);
  const fresh=newPages(m),oldMinutes=new Map(artifact.slideTimings.map(t=>[t.slide,t.minutes]));
  let budget=fresh.reduce((n,p)=>n+p.minutes,0);const retimed=[];
  // Reallocate the introductory and conceptual transitions, preserving all exercises.
  const priorities=[2,1,at+1,...parsed.pages.filter(p=>p.type==='content').map(p=>p.oldPage)];
  for(const oldPage of [...new Set(priorities)]){
   if(!budget)break;const p=parsed.pages[oldPage-1],n=oldNotes.pages[oldPage-1],current=oldMinutes.get(oldPage);
   if(n.role!=='讲解'||current<=1||p.type==='summary'||p.type==='example')continue;
   if(current===2&&han(n.speech)>190)continue;
   oldMinutes.set(oldPage,current-1);budget--;retimed.push({oldPage,title:p.title,from:current,to:current-1});
  }
  if(budget)throw new Error('Unable to allocate history time '+key(m));
  const combined=[...parsed.pages.slice(0,at),...fresh,...parsed.pages.slice(at)];
  const oldToNew=new Map(),pageRoles=[],slideTimings=[],narration=[],pageMap=[];
  const oldRoles=new Map(artifact.pageRoles.map(r=>[r.page,r]));
  for(let i=0;i<combined.length;i++){
   const p=combined[i],page=i+1;
   if(p.oldPage){
    const minutes=oldMinutes.get(p.oldPage);oldToNew.set(p.oldPage,page);
    p.raw=p.raw.replace(/<!-- slide: \d+;/,`<!-- slide: ${page};`).replace(/建议用时\d+分钟/,`建议用时${minutes}分钟`);
    pageRoles.push({...oldRoles.get(p.oldPage),page});slideTimings.push({slide:page,minutes});
    narration.push({...authored.pages[p.oldPage-1],page});pageMap.push({page,oldPage:p.oldPage,title:p.title});
   }else{
    p.raw=[`<!-- slide: ${page}; type: ${p.type} -->`,...(p.role?[`<!-- page-role: ${p.role} -->`]:[]),`<!-- history-module: ${m.id}; kind: ${p.kind} -->`,'',p.body,'',`<!-- speaker: 建议用时${p.minutes}分钟；${p.kind==='history'?'结合图景讲述实验与概念的联系。':p.kind==='question'?'独立思考后交流，不显示答案。':'保留原题并讲评参考答案。'} -->`].join('\n');
    pageRoles.push({page,sourceSlide:null,questionOnly:p.kind==='question',questionScene:false,hasAnswer:p.kind==='answer',repeatedQuestion:p.kind==='answer',label:p.role});
    slideTimings.push({slide:page,minutes:p.minutes});narration.push({page,narration:[p.speech],cue:p.cue});
    pageMap.push({page,oldPage:null,title:p.title,historyId:m.id,kind:p.kind});
   }
  }
  if(slideTimings.reduce((n,t)=>n+t.minutes,0)!==90)throw new Error('90 minute invariant');
  const front=parsed.front.replace(/^slide_count: \d+$/m,`slide_count: ${combined.length}`).replace(/^visual_count: \d+$/m,`visual_count: ${artifact.visuals.length+1}`).replace(/^generated_at: .+$/m,`generated_at: "${new Date().toISOString()}"`);
  const markdown=front+combined.map(p=>p.raw).join('\n\n---\n\n')+'\n';
  await fs.writeFile(path.join(stage,artifact.markdown),markdown,'utf8');
  const imageFile=posix(path.join(artifact.directory,'assets',`history-${m.assetId}.png`));
  await fs.copyFile(assets[m.assetId].path,path.join(stage,imageFile));
  const imageBytes=await fs.readFile(path.join(stage,imageFile));
  const visuals=artifact.visuals.map(v=>({...v,slide:oldToNew.get(v.slide)}));
  const historyPage=pageMap.find(p=>p.kind==='history').page;
  visuals.push({slide:historyPage,file:imageFile,sha256:sha(imageBytes),sourceSha256:sha(imageBytes),bytes:imageBytes.length,width:1536,height:1024,alt:m.title+'的教学示意图',caption:fresh[0].body.match(/\*([^\n]+)\*$/)[1],credit:'AI生成教学示意，不是历史照片或原物复原',cropHint:'generated-educational-illustration',layout:'split-right',questionScene:false,historyModule:m.id});
  artifact.visuals=visuals.sort((a,b)=>a.slide-b.slide);artifact.visualCount=visuals.length;
  artifact.questionOnlyPages=pageRoles.filter(p=>p.questionOnly).map(p=>p.page);artifact.questionScenePages=pageRoles.filter(p=>p.questionScene).map(p=>p.page);
  artifact.pageRoles=pageRoles;artifact.slideTimings=slideTimings;artifact.slideCount=combined.length;
  artifact.sha256.markdown=sha(Buffer.from(markdown));artifact.bytes.markdown=Buffer.byteLength(markdown);
  artifact.history={id:m.id,title:m.title,level:m.level,pages:pageMap.filter(p=>p.historyId).map(p=>p.page),retimed};
  authored.pages=narration;
  updates.push({course:m.course,lessonNo:m.lessonNo,directory:artifact.directory,history:artifact.history,pageMap});
 }
 for(const [group,data] of Object.entries(authorGroups))await saveJSON(path.join(inputs,`${group}_narration.json`),data);
 manifest.generatedAt=new Date().toISOString();manifest.historyRevision={date:'2026-10-12',topics:16,mainStories:8,addedSlides:32,preservedBaseSlides:935};
 manifest.totalSlides=manifest.artifacts.reduce((n,a)=>n+a.slideCount,0);
 if(manifest.totalSlides!==967)throw new Error('Unexpected total '+manifest.totalSlides);
 await saveJSON(path.join(stage,'manifest.json'),manifest);
 await saveJSON(path.join(work,'revision_plan.json'),{stage,target,work,totalSlides:manifest.totalSlides,selected:updates.map(key).join(','),modules,updates});
 await saveJSON(path.join(work,'notes_context.json'),{targetRoot:stage});
 console.log(JSON.stringify({phase:'prepared',topics:modules.length,changedLessons:updates.length,totalSlides:manifest.totalSlides,stage}));
}
async function pdf(){
 const plan=await readJSON(path.join(work,'revision_plan.json')),manifest=await readJSON(path.join(stage,'manifest.json'));
 const require=createRequire(path.join(runtimeModules,'package.json')),{chromium}=require('playwright');
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
 const context=await browser.newContext({viewport:{width:1280,height:720},offline:true}),page=await context.newPage();await page.emulateMedia({media:'print'});
 try{for(const update of plan.updates){
  const a=manifest.artifacts.find(a=>key(a)===key(update)),dir=path.join(layouts,a.directory),layout=await readJSON(path.join(dir,'layout.json'));
  await page.setContent(await fs.readFile(path.join(dir,'source.html'),'utf8'),{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
  const bytes=await page.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,margin:{top:0,right:0,bottom:0,left:0}});
  const {PDFDocument}=require('pdf-lib'),doc=await PDFDocument.load(bytes);if(doc.getPageCount()!==a.slideCount)throw new Error('PDF page mismatch');
  for(const p of doc.getPages()){const s=p.getSize();if(Math.abs(s.width-960)>1||Math.abs(s.height-540)>1)throw new Error('PDF geometry');}
  await fs.writeFile(path.join(stage,a.pdf),bytes);a.sha256.pdf=sha(bytes);a.bytes.pdf=bytes.length;layout.sourcePdfSha256=sha(bytes);
  await saveJSON(path.join(dir,'layout.json'),layout);console.log(JSON.stringify({phase:'pdf',course:a.course,lessonNo:a.lessonNo,pages:a.slideCount}));
 }}finally{await browser.close();}
 await saveJSON(path.join(stage,'manifest.json'),manifest);
}
async function integrateTranscripts(){
 const plan=await readJSON(path.join(work,'revision_plan.json'));
 const old=await readJSON(path.join(root,'output/pdf/大学物理32次课_逐字稿_20261003/transcript_manifest.json'));
 const fresh=await readJSON(path.join(transcripts,'transcript_manifest.json'));
 const selected=new Set(plan.updates.map(key));
 const merged={...fresh,artifacts:[]};
 for(const current of fresh.artifacts){
  const original=old.artifacts.find(a=>key(a)===key(current)),take=selected.has(key(current))?current:original;
  if(selected.has(key(current)))for(const name of ['逐字稿.md','逐字稿.pdf'])await fs.copyFile(path.join(transcripts,current.course,current.folder,name),path.join(stage,current.course,current.folder,name));
  merged.artifacts.push({...take,markdown:path.join(stage,take.course,take.folder,'逐字稿.md'),pdf:path.join(stage,take.course,take.folder,'逐字稿.pdf')});
 }
 await saveJSON(path.join(work,'transcript_manifest.json'),merged);
 console.log(JSON.stringify({phase:'transcripts-integrated',changedLessons:selected.size}));
}
async function refreshNarration(){
 const plan=await readJSON(path.join(work,'revision_plan.json'));
 const modules=[...(await readJSON(path.join(work,'course1_history.json'))).modules,...(await readJSON(path.join(work,'course2_history.json'))).modules];
 const lookup=new Map(modules.map(m=>[m.id,m]));
 for(const m of plan.modules)Object.assign(m,lookup.get(m.id));
 const joule=plan.modules.find(m=>m.assetId==='joule');
 joule.cue+=' 图中略去换向传动细节，只读能量路径，不按插画解释传动构造。';
 for(const group of ['c1_01_08','c1_09_16','c2_01_08','c2_09_16']){
  const file=path.join(inputs,`${group}_narration.json`),data=await readJSON(file);
  for(const lesson of data.lessons){
   const update=plan.updates.find(u=>key(u)===key(lesson));if(!update)continue;
   for(const p of update.pageMap.filter(p=>p.historyId)){
    const m=plan.modules.find(m=>m.id===p.historyId),draft=lesson.pages[p.page-1];
    draft.narration=[p.kind==='history'?m.speech:p.kind==='question'?m.questionSpeech:m.answerSpeech];
    draft.cue=cueFor(m,p.kind);
   }
   if(lesson.course==='大学物理1'&&lesson.lessonNo===9)lesson.pages[1].cue=lesson.pages[1].cue.replace('保留到第7页','保留到试探电荷讨论页');
  }
  await saveJSON(file,data);
 }
 await saveJSON(path.join(work,'revision_plan.json'),plan);
 console.log(JSON.stringify({phase:'narration-refreshed',modules:modules.length}));
}
async function integratePptx(){
 const plan=await readJSON(path.join(work,'revision_plan.json')),manifest=await readJSON(path.join(pptxBuild,'pptx_manifest_partial.json'));
 if(manifest.artifacts.length!==16)throw new Error('Expected 16 new PPTX');
 for(const a of manifest.artifacts){const input=path.join(pptxBuild,a.pptx);if(sha(await fs.readFile(input))!==a.pptxSha256)throw new Error('PPTX changed');await fs.copyFile(input,path.join(stage,a.pptx));}
 const all=await readJSON(path.join(root,'output/pptx/大学物理32次课_含逐字稿_20261003_v2/pptx_manifest.json'));
 for(const a of manifest.artifacts){const i=all.artifacts.findIndex(v=>key(v)===key(a));all.artifacts[i]=a;}
 all.totalSlides=plan.totalSlides;all.artifactCount=32;await saveJSON(path.join(work,'pptx_manifest.json'),all);
 console.log(JSON.stringify({phase:'pptx-integrated',changedLessons:16,totalSlides:all.totalSlides}));
}
const phase=process.argv[2];
if(phase==='prepare')await prepare();else if(phase==='pdf')await pdf();else if(phase==='transcripts')await integrateTranscripts();else if(phase==='pptx')await integratePptx();else if(phase==='refresh-narration')await refreshNarration();else throw new Error('Use prepare, pdf, transcripts, pptx, or refresh-narration');

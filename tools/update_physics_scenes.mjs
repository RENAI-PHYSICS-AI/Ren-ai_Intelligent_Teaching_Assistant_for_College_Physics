import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

const root=process.cwd(),work=path.join(root,'tmp/physics_scene_20261012');
const target='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const stage=path.join(root,'output/大学物理课件_情景图修订_20261012');
const oldWork=path.join(root,'tmp/physics_history_20261012');
const pptxBuild=path.join(root,'output/pptx/大学物理32次课_情景图修订_20261012');
const runtimeModules='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const slash=p=>p.replaceAll('\\','/');
const key=a=>`${a.course}:${a.lessonNo}`;
const json=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const save=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(v,null,2)+'\n');};
async function snapshot(dir){const files={};async function visit(d){for(const e of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isSymbolicLink())throw new Error('Unexpected linked source');if(e.isDirectory())await visit(f);else if(e.isFile())files[slash(path.relative(dir,f))]=sha(await fs.readFile(f));}}await visit(dir);return files;}
async function prepare(){
 if(await fs.stat(stage).catch(()=>null))throw new Error('New stage already exists');
 const baseline=await snapshot(target);await save(path.join(work,'target_baseline.json'),{target,files:baseline});
 await fs.cp(target,stage,{recursive:true,errorOnExist:true,force:false});
 for(const group of ['c1_01_08','c1_09_16','c2_01_08','c2_09_16']){await fs.mkdir(path.join(work,'transcripts'),{recursive:true});await fs.copyFile(path.join(oldWork,'transcripts',`${group}_narration.json`),path.join(work,'transcripts',`${group}_narration.json`));}
 await save(path.join(work,'notes_context.json'),{targetRoot:stage});
 console.log(JSON.stringify({phase:'prepared',stage,baselineFiles:Object.keys(baseline).length}));
}
async function merge(){
 const m=await json(path.join(stage,'manifest.json')),updates=[];
 const audit1=await json(path.join(work,'audit_course1.json')),audit2=await json(path.join(work,'audit_course2.json'));
 const split=s=>{const starts=[...s.matchAll(/<!--\s*slide:\s*(\d+);\s*type:\s*([a-z]+)\s*-->/g)];return starts.map((x,i)=>({page:+x[1],raw:s.slice(x.index,starts[i+1]?.index??s.length),title:s.slice(x.index,starts[i+1]?.index??s.length).match(/^#{1,2} (.+)$/m)?.[1]}));};
 const question=s=>s.replace(/<!--[\s\S]*?-->/g,'').split(/^### (?:参考答案|解题过程)[ \t]*$/m)[0].split('\n').filter(l=>/^- /.test(l)).join('\n').trim();
 for(const course of [1,2]){
  const patch=await json(path.join(work,`patch_course${course}.json`));
  for(const a of patch.artifacts){const i=m.artifacts.findIndex(x=>key(x)===key(a));if(i<0)throw new Error('Missing artifact');m.artifacts[i]=a;}
  updates.push(...patch.updates);
 }
 for(const u of updates){
  const a=m.artifacts.find(x=>key(x)===key(u)),current=split(await fs.readFile(path.join(stage,a.markdown),'utf8')),old=split(await fs.readFile(path.join(target,a.markdown),'utf8'));
  u.titleChanges=[];u.questionChanges=[];
  for(let i=0;i<current.length;i++){
   if(current[i].title!==old[i].title){if(current[i].title!==old[i].title.replaceAll('同伴审图','看图讨论'))throw new Error('Unexpected title change');u.titleChanges.push({page:i+1,before:old[i].title,after:current[i].title});}
   if(question(current[i].raw)!==question(old[i].raw))u.questionChanges.push({page:i+1,before:question(old[i].raw),after:question(current[i].raw),reason:'补明图中物理情景的必要假设，题目与答案同步；发布前逐项审核'});
  }
  const recommended=u.course==='大学物理1'?audit1.questionCases.filter(c=>c.lessonNo===u.lessonNo&&c.status==='add_scene').map(c=>c.questionPage??c.page):audit2.candidates.filter(c=>c.lessonNo===u.lessonNo).map(c=>c.pages[0]);
  u.requiredSceneQuestionPages=[...new Set([...recommended,...a.visuals.filter(v=>a.pageRoles[v.slide-1]?.label==='题目').map(v=>v.slide)])].sort((a,b)=>a-b);
 }
 if(updates.length!==32||new Set(updates.map(key)).size!==32)throw new Error('Expected updates for all 32 lessons');
 m.generatedAt=new Date().toISOString();m.totalSlides=m.artifacts.reduce((n,a)=>n+a.slideCount,0);
 if(m.totalSlides!==967)throw new Error('Slide count changed');
 m.sceneRevision={date:'2026-10-12',updatedLessons:32,addedVisualPlacements:updates.reduce((n,u)=>n+u.pages.length,0),preservedSlides:967};
 await save(path.join(stage,'manifest.json'),m);
 await save(path.join(work,'revision_plan.json'),{stage,target,work,pptxBuild,totalSlides:967,selected:updates.map(key).join(','),updates});
 console.log(JSON.stringify({phase:'merged',...m.sceneRevision}));
}
async function pdf(){
 const plan=await json(path.join(work,'revision_plan.json')),m=await json(path.join(stage,'manifest.json'));
 const require=createRequire(path.join(runtimeModules,'package.json')),{chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
 const context=await browser.newContext({viewport:{width:1280,height:720},offline:true}),page=await context.newPage();await page.emulateMedia({media:'print'});
 try{for(const u of plan.updates){const a=m.artifacts.find(a=>key(a)===key(u)),dir=path.join(work,'source_layout',a.directory),layout=await json(path.join(dir,'layout.json'));
  await page.setContent(await fs.readFile(path.join(dir,'source.html'),'utf8'),{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
  const bytes=await page.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,margin:{top:0,right:0,bottom:0,left:0}}),doc=await PDFDocument.load(bytes);
  if(doc.getPageCount()!==a.slideCount)throw new Error('PDF page count');for(const p of doc.getPages()){const s=p.getSize();if(Math.abs(s.width-960)>1||Math.abs(s.height-540)>1)throw new Error('PDF geometry');}
  await fs.writeFile(path.join(stage,a.pdf),bytes);a.sha256.pdf=sha(bytes);a.bytes.pdf=bytes.length;layout.sourcePdfSha256=sha(bytes);await save(path.join(dir,'layout.json'),layout);
  console.log(JSON.stringify({phase:'pdf',course:a.course,lessonNo:a.lessonNo,pages:a.slideCount}));
 }}finally{await browser.close();}await save(path.join(stage,'manifest.json'),m);
}
async function transcripts(){
 const m=await json(path.join(stage,'manifest.json')),fresh=await json(path.join(work,'transcript_build/transcript_manifest.json'));
 for(const t of fresh.artifacts){const a=m.artifacts.find(a=>key(a)===key(t));for(const f of ['逐字稿.md','逐字稿.pdf'])await fs.copyFile(path.join(work,'transcript_build',t.course,t.folder,f),path.join(stage,a.directory,f));
  t.markdown=path.join(stage,a.directory,'逐字稿.md');t.pdf=path.join(stage,a.directory,'逐字稿.pdf');
  a.transcript={markdown:slash(path.join(a.directory,'逐字稿.md')),pdf:slash(path.join(a.directory,'逐字稿.pdf')),markdownSha256:t.markdownSha256,pdfSha256:t.pdfSha256,sourcePages:t.sourcePages,pdfPages:t.pdfPages,durationMinutes:t.durationMinutes};
 }await save(path.join(work,'transcript_manifest.json'),fresh);await save(path.join(stage,'manifest.json'),m);console.log(JSON.stringify({phase:'transcripts',lessons:32}));
}
async function pptx(){
 const m=await json(path.join(stage,'manifest.json')),fresh=await json(path.join(pptxBuild,'pptx_manifest.json'));
 if(fresh.artifacts.length!==32||fresh.totalSlides!==967)throw new Error('Incomplete PPT build');
 for(const p of fresh.artifacts){const a=m.artifacts.find(a=>key(a)===key(p)),bytes=await fs.readFile(path.join(pptxBuild,p.pptx));if(sha(bytes)!==p.pptxSha256)throw new Error('Final PPT changed');await fs.writeFile(path.join(stage,p.pptx),bytes);a.pptx=p.pptx;a.sha256.pptx=p.pptxSha256;a.bytes.pptx=bytes.length;}
 await save(path.join(work,'pptx_manifest.json'),fresh);await save(path.join(stage,'manifest.json'),m);console.log(JSON.stringify({phase:'pptx',lessons:32,slides:967}));
}
const phase=process.argv[2];if(phase==='prepare')await prepare();else if(phase==='merge')await merge();else if(phase==='pdf')await pdf();else if(phase==='transcripts')await transcripts();else if(phase==='pptx')await pptx();else throw new Error('Use prepare, merge, pdf, transcripts or pptx');

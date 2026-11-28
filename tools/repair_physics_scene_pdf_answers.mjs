import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const root=process.cwd(),work=path.join(root,'tmp/physics_scene_20261012');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const plan=await read(path.join(work,'revision_plan.json')),stage=plan.stage,m=await read(path.join(stage,'manifest.json'));
const only=process.argv.includes('--only')?process.argv[process.argv.indexOf('--only')+1]:null;
const apply=process.argv.includes('--apply');
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});await page.emulateMedia({media:'print'});
const artifacts=[];
try{for(const a of m.artifacts){
 if(only&&`${a.course}:${a.lessonNo}`!==only)continue;
 const dir=path.join(work,'source_layout',a.directory),layout=await read(path.join(dir,'layout.json'));
 const md=await fs.readFile(path.join(stage,a.markdown)),html=await fs.readFile(path.join(dir,'source.html'),'utf8');
 if(sha(md)!==layout.sourceMarkdownSha256||sha(html)!==layout.sourceHtmlSha256)throw new Error('Changed DOM/Markdown');
 const starts=[...md.toString('utf8').matchAll(/<!-- slide: (\d+); type: [a-z]+ -->/g)];
 const matches=starts.filter((s,i)=>/^### 题目\s*$/m.test(md.toString('utf8').slice(s.index,starts[i+1]?.index??md.length))&&/^### 解题过程\s*$/m.test(md.toString('utf8').slice(s.index,starts[i+1]?.index??md.length)));
 if(matches.length!==1)throw new Error('Expected one main worked answer');const n=Number(matches[0][1]);
 const before=await fs.readFile(path.join(stage,a.pdf));if(sha(before)!==a.sha256.pdf)throw new Error('Stale source PDF');
 await page.setContent(html,{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
 await page.addStyleTag({content:`.slide{display:none!important}.slide[data-slide="${n}"]{display:block!important;break-after:auto!important;page-break-after:auto!important}`});
 const frozenFrame=await page.evaluate(()=>{
  const figure=document.querySelector('.slide[style],.slide[data-slide]');
  const visible=[...document.querySelectorAll('.slide')].find(e=>getComputedStyle(e).display!=='none');
  const f=visible.querySelector('.answer-columns--with-visual .slide__visual'),frame=f.querySelector('.slide__visual-frame');
  const fh=f.getBoundingClientRect().height,bh=frame.getBoundingClientRect().height;
  f.style.setProperty('height',`${fh}px`,'important');f.style.setProperty('flex',`0 0 ${fh}px`,'important');
  frame.style.setProperty('height',`${bh}px`,'important');frame.style.setProperty('flex',`0 0 ${bh}px`,'important');
  return{figureHeight:fh,frameHeight:bh,figureAfter:f.getBoundingClientRect().height,frameAfter:frame.getBoundingClientRect().height};
 });
 if(Math.abs(frozenFrame.figureHeight-frozenFrame.figureAfter)>.1||Math.abs(frozenFrame.frameHeight-frozenFrame.frameAfter)>.1)throw new Error('Print freeze changed source DOM geometry');
 const single=await page.pdf({preferCSSPageSize:true,printBackground:true,margin:{top:0,right:0,bottom:0,left:0}});
 const one=await PDFDocument.load(single);if(one.getPageCount()!==1)throw new Error('Isolated answer is not one page');
 const old=await PDFDocument.load(before),doc=await PDFDocument.create();
 for(let i=0;i<old.getPageCount();i++){const [p]=await doc.copyPages(i===n-1?one:old,[i===n-1?0:i]);doc.addPage(p);}
 const after=await doc.save();if(doc.getPageCount()!==a.slideCount)throw new Error('Page count changed');
 const folder=path.join(work,'isolated_pdf_answers',a.directory);await fs.mkdir(folder,{recursive:true});
 const original=path.join(folder,'original-lesson.pdf'),isolated=path.join(folder,'isolated-answer.pdf'),corrected=path.join(folder,'corrected-lesson.pdf');
 if(apply&&await fs.stat(original).catch(()=>null))throw new Error('Original PDF backup already exists');
 await fs.writeFile(isolated,single);await fs.writeFile(corrected,after);
 if(apply){await fs.writeFile(original,before,{flag:'wx'});await fs.writeFile(path.join(stage,a.pdf),after);a.sha256.pdf=sha(after);a.bytes.pdf=after.length;}
 artifacts.push({course:a.course,lessonNo:a.lessonNo,directory:a.directory,replacedPages:[n],sourceMarkdownSha256:sha(md),sourceHtmlPath:path.join(dir,'source.html'),sourceHtmlSha256:sha(html),frozenFrame,originalPdfPath:original,originalPdfSha256:sha(before),currentPdfPath:path.join(stage,a.pdf),currentPdfSha256:sha(after),isolatedPdfPath:isolated,isolatedPdfSha256:sha(single),correctedPreviewPath:corrected});
 console.log(JSON.stringify({course:a.course,lessonNo:a.lessonNo,replacedPage:n,applied:apply}));
}}finally{await browser.close();}
if(apply){if(artifacts.length!==32)throw new Error('Publish repair must cover exactly 32 lessons');await fs.writeFile(path.join(stage,'manifest.json'),JSON.stringify(m,null,2)+'\n');}
await fs.writeFile(path.join(work,apply?'isolated_pdf_answer_repair.json':'isolated_pdf_answer_preview.json'),JSON.stringify({method:'Reprint only the worked-answer slide from identical saved source DOM in isolation; merge into existing slide PDF without editing other page content',applied:apply,artifacts},null,2)+'\n');

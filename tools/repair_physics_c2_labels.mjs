import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const root=process.cwd(),work=path.join(root,'tmp/physics_scene_20261012');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')),save=async(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const plan=await read(path.join(work,'revision_plan.json')),stage=plan.stage,m=await read(path.join(stage,'manifest.json'));
const a=m.artifacts.find(a=>a.course==='大学物理2'&&a.lessonNo===2),dir=path.join(work,'source_layout',a.directory);
const phase=process.argv[2],file=a.directory+'/assets/scene-equal-opposite.svg';
if(phase==='metadata'){
 const bytes=await fs.readFile(path.join(stage,file));if(!bytes.toString().includes('cos(ωt)')||bytes.toString().includes('10t'))throw new Error('Incorrect condition label');
 for(const v of a.visuals.filter(v=>v.file===file)){v.sha256=sha(bytes);v.bytes=bytes.length;}
 await save(path.join(stage,'manifest.json'),m);
 const p=await read(path.join(work,'patch_course2.json'));p.artifacts[p.artifacts.findIndex(x=>x.course===a.course&&x.lessonNo===2)]=a;await save(path.join(work,'patch_course2.json'),p);
}else if(phase==='pages'){
 const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json'),{chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
 const layout=await read(path.join(dir,'layout.json')),html=await fs.readFile(path.join(dir,'source.html'),'utf8'),before=await fs.readFile(path.join(stage,a.pdf));
 const original=await PDFDocument.load(before),base=await PDFDocument.create(),oldPages=await base.copyPages(original,original.getPageIndices());
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run']});
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});await page.emulateMedia({media:'print'});
 const replacements=new Map(),record=[];
 try{for(const n of [10,11,20]){
  await page.setContent(html,{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
  await page.addStyleTag({content:`.slide{display:none!important}.slide[data-slide="${n}"]{display:block!important;break-after:auto!important}`});
  let frozenFrame;
  if(n===20)frozenFrame=await page.evaluate(()=>{const f=[...document.querySelectorAll('.slide')].find(x=>getComputedStyle(x).display!=='none').querySelector('.slide__visual'),b=f.querySelector('.slide__visual-frame'),h=f.getBoundingClientRect().height,bh=b.getBoundingClientRect().height;f.style.setProperty('height',h+'px','important');f.style.setProperty('flex',`0 0 ${h}px`,'important');b.style.setProperty('height',bh+'px','important');b.style.setProperty('flex',`0 0 ${bh}px`,'important');return{figureHeight:h,frameHeight:bh,figureAfter:f.getBoundingClientRect().height,frameAfter:b.getBoundingClientRect().height};});
  const bytes=await page.pdf({preferCSSPageSize:true,printBackground:true,margin:{top:0,right:0,bottom:0,left:0}}),doc=await PDFDocument.load(bytes);if(doc.getPageCount()!==1)throw new Error('Not one page');
  const single=path.join(work,'isolated_pdf_answers',a.directory,`label-repair-page-${n}.pdf`);await fs.writeFile(single,bytes);
  replacements.set(n,{doc,bytes,single,frozenFrame});
  if(n!==20){await page.locator(`.slide[data-slide="${n}"]`).screenshot({path:path.join(dir,layout.pages[n-1].referenceFile),scale:'css',animations:'disabled'});const hidden=await page.addStyleTag({content:'.slide *{color:transparent!important;-webkit-text-fill-color:transparent!important}.slide img{visibility:hidden!important}.slide li::marker{color:transparent!important}'});await page.locator(`.slide[data-slide="${n}"]`).screenshot({path:path.join(dir,layout.pages[n-1].backgroundFile),scale:'css',animations:'disabled'});}
  record.push({page:n,pdf:single,sha256:sha(bytes)});
 }}finally{await browser.close();}
 for(let i=0;i<oldPages.length;i++){if(replacements.has(i+1)&&i!==19){const[p]=await base.copyPages(replacements.get(i+1).doc,[0]);base.addPage(p);}else base.addPage(oldPages[i]);}
 const baseBytes=await base.save(),final=await PDFDocument.create(),bp=await final.copyPages(base,base.getPageIndices()),[answer]=await final.copyPages(replacements.get(20).doc,[0]);
 for(let i=0;i<bp.length;i++)final.addPage(i===19?answer:bp[i]);const after=await final.save();
 const originalPath=path.join(work,'isolated_pdf_answers',a.directory,'original-lesson-v2.pdf');await fs.writeFile(originalPath,baseBytes,{flag:'wx'});
 const receiptPath=path.join(work,'isolated_pdf_answer_repair.json'),receipt=await read(receiptPath),old=receipt.artifacts.find(x=>x.course===a.course&&x.lessonNo===2);
 await save(path.join(work,'c2_02_previous_pdf_repair.json'),old);
 const next={...old,sourceHtmlSha256:sha(html),sourceHtmlPath:path.join(dir,'source.html'),originalPdfPath:originalPath,originalPdfSha256:sha(baseBytes),currentPdfSha256:sha(after),isolatedPdfPath:replacements.get(20).single,isolatedPdfSha256:sha(replacements.get(20).bytes),frozenFrame:replacements.get(20).frozenFrame};
 receipt.artifacts[receipt.artifacts.indexOf(old)]=next;
 await fs.writeFile(path.join(stage,a.pdf),after);a.sha256.pdf=sha(after);a.bytes.pdf=after.length;await save(path.join(stage,'manifest.json'),m);
 layout.sourcePdfSha256=sha(baseBytes);await save(path.join(dir,'layout.json'),layout);await save(receiptPath,receipt);
 await save(path.join(work,'c2_02_label_repair.json'),{pages:[10,11],asset:file,assetSha256:sha(await fs.readFile(path.join(stage,file))),beforePdfSha256:sha(before),originalSnapshotSha256:sha(baseBytes),finalPdfSha256:sha(after),sourceHtmlSha256:sha(html),printed:record,reason:'图中ωt与题干一致；去掉没有依据的10t。只改题目和答案配图标签，未改原题、公式、计时和讲稿。'});
}else if(phase==='merge-pptx'){
 const fresh=await read(path.join(root,'output/pptx/大学物理32次课_情景图修订_20261012_C2L2修正/pptx_manifest_partial.json')),baseDir=plan.pptxBuild,manifestPath=path.join(baseDir,'pptx_manifest.json'),manifest=await read(manifestPath),p=fresh.artifacts[0];
 const bytes=await fs.readFile(path.join(root,'output/pptx/大学物理32次课_情景图修订_20261012_C2L2修正',p.pptx));if(sha(bytes)!==p.pptxSha256)throw new Error('Changed finalized replacement');
 await fs.writeFile(path.join(baseDir,p.pptx),bytes);manifest.artifacts[manifest.artifacts.findIndex(x=>x.course===a.course&&x.lessonNo===2)]=p;await save(manifestPath,manifest);
 const auditPath=path.join(work,'qa_pptx/render_audit.json'),audit=await read(auditPath);await save(path.join(work,'qa_pptx/render_audit_before_label_repair.json'),audit);audit.artifacts=audit.artifacts.filter(x=>!(x.course===a.course&&x.lessonNo===2));await save(auditPath,audit);
}else throw new Error('metadata, pages or merge-pptx');

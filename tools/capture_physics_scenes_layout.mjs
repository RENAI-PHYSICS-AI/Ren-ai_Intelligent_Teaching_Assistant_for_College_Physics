import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_scene_20261012');
const plan=JSON.parse(await fs.readFile(path.join(work,'revision_plan.json'),'utf8'));
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json'),{chromium}=require('playwright');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});await page.emulateMedia({media:'print'});
const report={reason:'Only changed pages recaptured in isolation; unchanged page backgrounds preserved byte-for-byte from current verified source layout',artifacts:[]};
try{for(const u of plan.updates){
 const dir=path.join(work,'source_layout',u.directory),file=path.join(dir,'layout.json'),before=await fs.readFile(file),layout=JSON.parse(before),html=await fs.readFile(path.join(dir,'source.html'),'utf8');
 let oldDir=path.join(root,'tmp/physics_history_20261012/source_layout',u.directory);if(!(await fs.stat(path.join(oldDir,'layout.json')).catch(()=>null)))oldDir=path.join(root,'tmp/physics_pptx_20261003/source_layout',u.directory);
 const oldLayout=JSON.parse(await fs.readFile(path.join(oldDir,'layout.json'),'utf8'));
 if(oldLayout.pages.length!==layout.pages.length)throw new Error('Baseline slide mismatch');
 await page.setContent(html,{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
 const style=await page.addStyleTag({content:'.slide{display:none!important}.slide.capture-active{display:block!important}'}),records=[];
 for(const p of layout.pages){
  const old=oldLayout.pages[p.page-1],changed=u.pages.includes(p.page);
  if(changed){
   await page.evaluate(n=>{document.querySelector('.capture-active')?.classList.remove('capture-active');document.querySelector(`.slide[data-slide="${n}"]`).classList.add('capture-active');window.scrollTo(0,0);},p.page);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const slide=page.locator(`.slide[data-slide="${p.page}"]`),box=await slide.boundingBox();if(!box||box.width!==1280||box.height!==720)throw new Error('Capture geometry');
   await slide.screenshot({path:path.join(dir,p.referenceFile),animations:'disabled',scale:'css'});
   const hidden=await page.addStyleTag({content:'.slide *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.slide li::marker{color:transparent!important}.slide img{visibility:hidden!important}'});
   await slide.screenshot({path:path.join(dir,p.backgroundFile),animations:'disabled',scale:'css'});await hidden.evaluate(el=>el.remove());
  }else{await fs.copyFile(path.join(oldDir,old.referenceFile),path.join(dir,p.referenceFile));await fs.copyFile(path.join(oldDir,old.backgroundFile),path.join(dir,p.backgroundFile));}
  records.push({page:p.page,changed,referenceSha256:sha(await fs.readFile(path.join(dir,p.referenceFile))),backgroundSha256:sha(await fs.readFile(path.join(dir,p.backgroundFile)))});
 }
 await style.evaluate(el=>el.remove());if(sha(before)!==sha(await fs.readFile(file)))throw new Error('Layout changed during capture');report.artifacts.push({course:u.course,lessonNo:u.lessonNo,pages:records});console.log(JSON.stringify({course:u.course,lessonNo:u.lessonNo,changed:records.filter(p=>p.changed).length,reused:records.filter(p=>!p.changed).length}));
}}finally{await browser.close();}await fs.writeFile(path.join(work,'isolated_capture_audit.json'),JSON.stringify(report,null,2)+'\n');

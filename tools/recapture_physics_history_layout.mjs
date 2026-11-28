import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_history_20261012');
const plan=JSON.parse(await fs.readFile(path.join(work,'revision_plan.json'),'utf8'));
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-first-run','--disable-background-networking']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});
await page.emulateMedia({media:'print'});
const report={reason:'Isolated-slide capture avoids intermittent scrolled-element compositor clipping',artifacts:[]};
try{for(const update of plan.updates){
 const dir=path.join(work,'source_layout',update.directory),file=path.join(dir,'layout.json');
 const before=await fs.readFile(file),layout=JSON.parse(before),html=await fs.readFile(path.join(dir,'source.html'),'utf8');
 await page.setContent(html,{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
 const style=await page.addStyleTag({content:'.slide{display:none!important}.slide.capture-active{display:flex!important}'});
 const records=[];
 for(const item of layout.pages){
  await page.evaluate(number=>{document.querySelector('.capture-active')?.classList.remove('capture-active');document.querySelector(`.slide[data-slide="${number}"]`).classList.add('capture-active');window.scrollTo(0,0);},item.page);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const slide=page.locator(`.slide[data-slide="${item.page}"]`),box=await slide.boundingBox();
  if(!box||box.width!==1280||box.height!==720)throw new Error('Capture geometry changed');
  await slide.screenshot({path:path.join(dir,item.referenceFile),animations:'disabled',scale:'css'});
  const hidden=await page.addStyleTag({content:'.slide *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.slide li::marker{color:transparent!important}.slide img{visibility:hidden!important}'});
  await slide.screenshot({path:path.join(dir,item.backgroundFile),animations:'disabled',scale:'css'});
  await hidden.evaluate(el=>el.remove());
  records.push({page:item.page,referenceSha256:sha(await fs.readFile(path.join(dir,item.referenceFile))),backgroundSha256:sha(await fs.readFile(path.join(dir,item.backgroundFile)))});
 }
 await style.evaluate(el=>el.remove());
 if(sha(before)!==sha(await fs.readFile(file)))throw new Error('Layout changed during capture');
 report.artifacts.push({course:update.course,lessonNo:update.lessonNo,pages:records});
 console.log(JSON.stringify({course:update.course,lessonNo:update.lessonNo,recaptured:records.length}));
}}finally{await browser.close();}
await fs.writeFile(path.join(work,'isolated_capture_audit.json'),JSON.stringify(report,null,2)+'\n');

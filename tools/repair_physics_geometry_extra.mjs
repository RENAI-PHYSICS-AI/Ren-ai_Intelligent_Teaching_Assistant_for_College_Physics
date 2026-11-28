// Incrementally synchronize follow-up SVG/PNG repairs into the fitted source
// and only the affected PDF pages. The initial baseline provenance is immutable.
// Default: read-only preflight. --apply: prepare, back up, then commit.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {captionDisplayFix,isCaptionLesson,correctedCaptionBlock,correctedCaptionHtml} from './physics_caption_display_allowlist.mjs';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012'),oldWork=path.join(root,'tmp/physics_scene_20261012');
const args=process.argv.slice(2),apply=args.includes('--apply');
if(args.some(a=>a!=='--apply'))throw new Error('Only --apply is supported');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),text=j=>JSON.stringify(j,null,2)+'\n',key=a=>`${a.course}:${a.lessonNo}`;
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const plan=await read(path.join(work,'revision_plan.json')),baseline=await read(path.join(work,'target_baseline.json')),stage=path.resolve(plan.stage);
const manifestPath=path.join(stage,'manifest.json'),syncPath=path.join(work,'geometry_sync/sync_receipt.json');
const manifestBytes=await fs.readFile(manifestPath),syncBytes=await fs.readFile(syncPath),manifest=JSON.parse(manifestBytes),sync=JSON.parse(syncBytes);
if(path.resolve(sync.stage)!==stage)throw new Error('Wrong synchronization stage');
const inputs=new Map([[manifestPath,sha(manifestBytes)],[syncPath,sha(syncBytes)]]);
async function input(f){const b=await fs.readFile(f);inputs.set(f,sha(b));return b;}
const uri=(type,b)=>`data:${type};base64,${b.toString('base64')}`;
function dimensions(type,b){
 if(type==='image/png'){if(b.length<24||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.subarray(12,16).toString('ascii')!=='IHDR')throw new Error('Invalid PNG');return[b.readUInt32BE(16),b.readUInt32BE(20)];}
 const tag=b.toString('utf8').match(/<svg\b[^>]*>/)?.[0];if(!tag)throw new Error('Invalid SVG');return['width','height','viewBox'].map(k=>tag.match(new RegExp(`\\b${k}=["']([^"']+)["']`))?.[1]??null);
}
const sourceAssets=new Map(),finalChanges=new Map();
for(const a of manifest.artifacts)for(const v of a.visuals){
 if(sourceAssets.has(v.file))continue;
 const type=/\.svg$/i.test(v.file)?'image/svg+xml':/\.png$/i.test(v.file)?'image/png':null;if(!type)throw new Error('Unsupported referenced asset');
 const b=await input(path.join(stage,v.file)),asset={file:v.file,type,bytes:b,sha256:sha(b)};sourceAssets.set(v.file,asset);
 if(asset.sha256!==baseline.files[v.file])finalChanges.set(v.file,asset);
}
for(const prior of sync.changedAssets)if(!finalChanges.has(prior.file))throw new Error('A prior repair was reverted; handle exact baseline restoration separately: '+prior.file);
const prepared=[],oldAssetCopies=new Map();
for(const a of manifest.artifacts){
 const dir=path.join(work,'source_layout',a.directory),htmlPath=path.join(dir,'source.html'),layoutPath=path.join(dir,'layout.json');
 const beforeHtml=await input(htmlPath),beforeLayout=await input(layoutPath),layout=JSON.parse(beforeLayout);
 if(sha(beforeHtml)!==layout.sourceHtmlSha256)throw new Error('Fitted source HTML changed');
 let html=beforeHtml.toString('utf8');const affected=new Set(),changedFiles=new Set();let captionRepair=null;
 for(const v of a.visuals){
  const asset=sourceAssets.get(v.file),page=layout.pages[v.slide-1],images=page.images.filter(i=>i.kind==='diagram');
  if(images.length!==1)throw new Error('Expected exactly one diagram for a referenced visual');const image=images[0];
  const beforeURI=image.dataURI,beforeAsset=Buffer.from(beforeURI.split(',')[1],'base64');if(sha(beforeAsset)===asset.sha256)continue;
  if(!beforeURI.startsWith(`data:${asset.type};base64,`))throw new Error('Asset type changed');
  if(JSON.stringify(dimensions(asset.type,beforeAsset))!==JSON.stringify(dimensions(asset.type,asset.bytes)))throw new Error('Asset canvas changed: '+v.file);
  const previous=sync.changedAssets.find(x=>x.file===v.file);if(previous&&sha(beforeAsset)!==previous.afterSha256)throw new Error('Current image is not the last synchronized asset: '+v.file);
  if(!previous&&sha(beforeAsset)!==baseline.files[v.file])throw new Error('First repair does not start at the published asset: '+v.file);
  const section=new RegExp(`(<section\\b[^>]*\\bdata-slide="${v.slide}"[^>]*>)([\\s\\S]*?)(</section>)`),needle=`src="${beforeURI}"`,replacement=`src="${uri(asset.type,asset.bytes)}"`;
  let replaced=false;html=html.replace(section,(_,open,body,close)=>{if(body.split(needle).length-1!==1)throw new Error('Diagram URI is not unique inside its source page');replaced=true;return open+body.replace(needle,replacement)+close;});
  if(!replaced)throw new Error('Cannot identify source slide section');
  image.dataURI=uri(asset.type,asset.bytes);affected.add(v.slide);changedFiles.add(v.file);oldAssetCopies.set(v.file,{bytes:beforeAsset,sha256:sha(beforeAsset)});
 }
 if(isCaptionLesson(a)){
  const f=captionDisplayFix,page=layout.pages[f.page-1],index=page.textBlocks.findIndex(t=>t.id===f.blockId),block=page.textBlocks[index];
  if(block?.sourceText===f.beforeText){
   const next=correctedCaptionBlock(block);html=correctedCaptionHtml(html);page.textBlocks[index]=next;affected.add(f.page);
   captionRepair={...f,beforeBlockSha256:sha(JSON.stringify(block)),afterBlockSha256:sha(JSON.stringify(next)),sourceMarkdownSha256:a.sha256.markdown};
  }else if(block?.sourceText!==f.afterText||!sync.captionFixes?.some(r=>r.course===f.course&&r.lessonNo===f.lessonNo&&r.page===f.page&&r.blockId===f.blockId&&r.beforeText===f.beforeText&&r.afterText===f.afterText))throw new Error('Caption is neither the exact original nor the previously synchronized approved display repair');
 }
 if(!affected.size)continue;
 const beforePdf=await input(path.join(stage,a.pdf)),prior=sync.artifacts.find(r=>key(r)===key(a));
 if(prior){if(prior.afterHtmlSha256!==sha(beforeHtml)||prior.afterPdfSha256!==sha(beforePdf)||layout.sourcePdfSha256!==sha(beforePdf))throw new Error('Existing synchronization provenance mismatch: '+key(a));}
 else{
  const originalLayout=await input(path.join(oldWork,'source_layout',a.directory,'layout.json')),originalHtml=await input(path.join(oldWork,'source_layout',a.directory,'source.html'));
  if(sha(originalLayout)!==sha(beforeLayout)||sha(originalHtml)!==sha(beforeHtml)||sha(beforePdf)!==baseline.files[a.pdf])throw new Error('A newly affected lesson does not start at its original baseline');
 }
 layout.sourceHtmlSha256=sha(html);if(layout.lineBreakCapture)layout.lineBreakCapture.sourceHtmlSha256=sha(html);
 prepared.push({artifact:a,dir,htmlPath,layoutPath,beforeHtml,beforeLayout,beforePdf,html,layout,pages:[...affected].sort((a,b)=>a-b),files:[...changedFiles],prior,captionRepair});
}
if(!prepared.length)throw new Error('No new diagram bytes differ from the currently synchronized layouts');
console.log(JSON.stringify({phase:'preflight',apply,lessons:prepared.length,assets:oldAssetCopies.size,captions:prepared.filter(p=>p.captionRepair).length,pages:prepared.reduce((n,p)=>n+p.pages.length,0),selected:prepared.map(p=>key(p.artifact)).join(',')}));
if(!apply)process.exit(0);

const transaction=crypto.randomUUID(),backup=path.join(work,'incremental_backup',transaction);await fs.mkdir(backup,{recursive:true});
const backupRecords=[],backed=new Set();
async function backupFile(original,relative){
 if(backed.has(original))return;backed.add(original);const dest=path.join(backup,relative),b=await fs.readFile(original).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
 if(!b){backupRecords.push({originalPath:original,existed:false});return;}
 inputs.set(original,sha(b));await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,b,{flag:'wx'});backupRecords.push({originalPath:original,backupPath:dest,sha256:sha(b),existed:true});
}
await backupFile(syncPath,'sync_receipt.json');await backupFile(manifestPath,'manifest.json');
for(const [file,old]of oldAssetCopies){const dest=path.join(backup,'previous-synchronized-assets',file);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,old.bytes,{flag:'wx'});backupRecords.push({originalPath:path.join(stage,file),backupPath:dest,sha256:old.sha256,existed:true,source:'Decoded previous synchronized raw data URI. The staged asset had already received its follow-up correction.'});}
for(const p of prepared){
 const privateDir=path.join(work,'geometry_sync',p.artifact.directory),prefix=p.artifact.directory;
 for(const [name,f]of [['source.html',p.htmlPath],['layout.json',p.layoutPath],['lesson.pdf',path.join(stage,p.artifact.pdf)],['next-source.html',path.join(privateDir,'next-source.html')],['next-layout.json',path.join(privateDir,'next-layout.json')],['next-lesson.pdf',path.join(privateDir,'next-lesson.pdf')]])await backupFile(f,path.join(prefix,name));
 for(const n of p.pages){const num=String(n).padStart(2,'0');await backupFile(path.join(privateDir,`page-${num}.pdf`),path.join(prefix,`page-${num}.pdf`));await backupFile(path.join(privateDir,`page-${num}.png`),path.join(prefix,`page-${num}.png`));await backupFile(path.join(p.dir,p.layout.pages[n-1].referenceFile),path.join(prefix,`source-reference-${num}.png`));}
}
await fs.writeFile(path.join(backup,'backup-index.json'),text({transaction,reason:'Exact recoverable state before this incremental synchronization. Restore existed=true records; existed=false records identify only newly created private evidence. Prior assets are also retained as raw bytes decoded from the prior layout.',files:backupRecords}),{flag:'wx'});

const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});await page.emulateMedia({media:'print'});
const ready=async html=>{await page.setContent(html,{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});};
const geometry=()=>page.evaluate(()=>[...document.querySelectorAll('.slide')].map(s=>{const o=s.getBoundingClientRect();return[...s.querySelectorAll('h1,h3,p,li,.slide__title,.slide__page-role,figcaption>span,footer>span,.slide__duration-badge,img,.slide__visual,.slide__visual-frame')].filter(e=>!e.closest('.sr-only')).map(e=>{const r=e.getBoundingClientRect();return{tag:e.tagName,text:e.tagName==='IMG'?e.alt:e.textContent,box:[r.left-o.left,r.top-o.top,r.width,r.height]};});}));
try{for(const p of prepared){
 await ready(p.beforeHtml.toString('utf8'));const oldGeometry=await geometry();
 if(p.captionRepair){const rows=oldGeometry[captionDisplayFix.page-1].filter(r=>r.text===captionDisplayFix.beforeText);if(rows.length!==2||JSON.stringify(rows.map(r=>r.tag).sort())!==JSON.stringify(['FIGURE','SPAN']))throw new Error('Expected only the caption span and its containing figure to expose the approved text');p.captionRepair.domGeometry={before:structuredClone(rows)};for(const row of rows)row.text=captionDisplayFix.afterText;}
 await ready(p.html);const newGeometry=await geometry();if(JSON.stringify(oldGeometry)!==JSON.stringify(newGeometry))throw new Error('Incremental repair changed unapproved text or fitted DOM geometry: '+key(p.artifact));
 if(p.captionRepair)p.captionRepair.domGeometry.after=structuredClone(newGeometry[captionDisplayFix.page-1].filter(r=>r.text===captionDisplayFix.afterText));
 const original=await PDFDocument.load(p.beforePdf),pdf=await PDFDocument.create(),copied=await pdf.copyPages(original,original.getPageIndices()),replacements=new Map();
 p.nextPages=[];const preparedDir=path.join(backup,'prepared',p.artifact.directory);await fs.mkdir(preparedDir,{recursive:true});
 for(const n of p.pages){
  await ready(p.html);await page.addStyleTag({content:`.slide{display:none!important}.slide[data-slide="${n}"]{display:block!important;break-after:auto!important;page-break-after:auto!important}`});
  const frozen=await page.evaluate(n=>[...document.querySelector(`.slide[data-slide="${n}"]`).querySelectorAll('.slide__visual')].map(f=>{const b=f.querySelector('.slide__visual-frame'),h=f.getBoundingClientRect().height,bh=b.getBoundingClientRect().height;f.style.setProperty('height',h+'px','important');f.style.setProperty('flex',`0 0 ${h}px`,'important');b.style.setProperty('height',bh+'px','important');b.style.setProperty('flex',`0 0 ${bh}px`,'important');return{figureHeight:h,frameHeight:bh,figureAfter:f.getBoundingClientRect().height,frameAfter:b.getBoundingClientRect().height};}),n);
  if(frozen.some(f=>Math.abs(f.figureHeight-f.figureAfter)>.1||Math.abs(f.frameHeight-f.frameAfter)>.1))throw new Error('Height freeze changed source geometry');
  const single=await page.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,margin:{top:0,right:0,bottom:0,left:0}}),one=await PDFDocument.load(single);if(one.getPageCount()!==1)throw new Error('Isolated repair printed multiple pages');
  const size=one.getPage(0).getSize();if(Math.abs(size.width-960)>1||Math.abs(size.height-540)>1)throw new Error('PDF page dimensions changed');const[fresh]=await pdf.copyPages(one,[0]);replacements.set(n,fresh);
  const png=await page.locator(`.slide[data-slide="${n}"]`).screenshot({animations:'disabled',scale:'css'}),num=String(n).padStart(2,'0'),privateDir=path.join(work,'geometry_sync',p.artifact.directory);
  const receipt={page:n,pdfPath:path.join(privateDir,`page-${num}.pdf`),pdfSha256:sha(single),pngPath:path.join(privateDir,`page-${num}.png`),pngSha256:sha(png),frozen,referenceFile:p.layout.pages[n-1].referenceFile};
  p.nextPages.push({receipt,single,png});await fs.writeFile(path.join(preparedDir,`page-${num}.pdf`),single);await fs.writeFile(path.join(preparedDir,`page-${num}.png`),png);
 }
 for(let i=0;i<copied.length;i++)pdf.addPage(replacements.get(i+1)??copied[i]);if(pdf.getPageCount()!==p.artifact.slideCount)throw new Error('Merged page count changed');p.afterPdf=await pdf.save();p.layout.sourcePdfSha256=sha(p.afterPdf);
 await fs.writeFile(path.join(preparedDir,'next-source.html'),p.html);await fs.writeFile(path.join(preparedDir,'next-layout.json'),text(p.layout));await fs.writeFile(path.join(preparedDir,'next-lesson.pdf'),p.afterPdf);
 console.log(JSON.stringify({phase:'prepared-private',course:p.artifact.course,lessonNo:p.artifact.lessonNo,pages:p.pages}));
}}finally{await browser.close();}
for(const [f,digest]of inputs)if(sha(await fs.readFile(f))!==digest)throw new Error('Input changed during incremental preparation: '+f);

const finalUpdates=manifest.artifacts.filter(a=>a.visuals.some(v=>finalChanges.has(v.file))).map(a=>({course:a.course,lessonNo:a.lessonNo,directory:a.directory,pages:[...new Set(a.visuals.filter(v=>finalChanges.has(v.file)).map(v=>v.slide))].sort((a,b)=>a-b)}));
if(prepared.some(p=>p.captionRepair&&!finalUpdates.find(u=>key(u)===key(p.artifact))?.pages.includes(captionDisplayFix.page)))throw new Error('Approved caption repair must remain within an already planned diagram-repair page');
const writes=new Map();
for(const p of prepared){
 const privateDir=path.join(work,'geometry_sync',p.artifact.directory);await fs.mkdir(privateDir,{recursive:true});
 let r=p.prior;
 if(!r){r={course:p.artifact.course,lessonNo:p.artifact.lessonNo,directory:p.artifact.directory,pages:[],sourceMarkdownSha256:p.layout.sourceMarkdownSha256,beforeHtmlSha256:sha(p.beforeHtml),beforePdfSha256:sha(p.beforePdf),pageReceipts:[],baselineLayoutPath:path.join(privateDir,'before-layout.json'),baselinePdfPath:path.join(privateDir,'before-lesson.pdf')};sync.artifacts.push(r);writes.set(path.join(privateDir,'before-source.html'),p.beforeHtml);writes.set(r.baselineLayoutPath,p.beforeLayout);writes.set(r.baselinePdfPath,p.beforePdf);}
 r.afterHtmlSha256=sha(p.html);r.afterPdfSha256=sha(p.afterPdf);r.pages=finalUpdates.find(a=>key(a)===key(r)).pages;
 const receipts=new Map(r.pageReceipts.map(x=>[x.page,x]));for(const next of p.nextPages){receipts.set(next.receipt.page,next.receipt);writes.set(next.receipt.pdfPath,next.single);writes.set(next.receipt.pngPath,next.png);writes.set(path.join(p.dir,next.receipt.referenceFile),next.png);}r.pageReceipts=[...receipts.values()].sort((a,b)=>a.page-b.page);
 if(r.pages.some(n=>!receipts.has(n)))throw new Error('A final modified page lacks an actual isolated receipt');
 for(const [f,b]of [[p.htmlPath,p.html],[p.layoutPath,text(p.layout)],[path.join(stage,p.artifact.pdf),p.afterPdf],[path.join(privateDir,'next-source.html'),p.html],[path.join(privateDir,'next-layout.json'),text(p.layout)],[path.join(privateDir,'next-lesson.pdf'),p.afterPdf]])writes.set(f,b);
 p.artifact.sha256.pdf=sha(p.afterPdf);p.artifact.bytes.pdf=p.afterPdf.length;
 if(p.captionRepair){sync.captionFixes??=[];if(sync.captionFixes.length)throw new Error('Only the single approved caption repair is permitted');sync.captionFixes.push({...p.captionRepair,baselineLayoutPath:r.baselineLayoutPath,beforeHtmlSha256:r.beforeHtmlSha256,afterHtmlSha256:r.afterHtmlSha256,afterPdfSha256:r.afterPdfSha256,transaction});}
}
for(const r of sync.captionFixes??[]){const a=sync.artifacts.find(a=>a.course===r.course&&a.lessonNo===r.lessonNo);r.afterHtmlSha256=a.afterHtmlSha256;r.afterPdfSha256=a.afterPdfSha256;}
sync.changedAssets=[...finalChanges.values()].map(a=>({file:a.file,contentType:a.type,beforeSha256:baseline.files[a.file],afterSha256:a.sha256}));sync.updates=finalUpdates;
sync.incrementalRepairs??=[];sync.incrementalRepairs.push({transaction,backup,previousReceiptSha256:sha(syncBytes),assets:[...oldAssetCopies].map(([file,a])=>({file,beforeSha256:a.sha256,afterSha256:sourceAssets.get(file).sha256})),lessons:prepared.map(p=>({course:p.artifact.course,lessonNo:p.artifact.lessonNo,pages:p.pages,beforeHtmlSha256:sha(p.beforeHtml),afterHtmlSha256:sha(p.html),beforePdfSha256:sha(p.beforePdf),afterPdfSha256:sha(p.afterPdf)})),reason:'Follow-up boundary/label corrections; original target and oldWork baseline provenance remain unchanged.'});
for(const a of manifest.artifacts)for(const v of a.visuals){const asset=sourceAssets.get(v.file);v.sha256=asset.sha256;v.bytes=asset.bytes.length;}
writes.set(syncPath,text(sync));writes.set(manifestPath,text(manifest));
try{for(const [f,b]of writes)await fs.writeFile(f,b);}catch(error){await fs.writeFile(path.join(backup,'failure.json'),text({passed:false,error:error.message,backups:backupRecords}));throw error;}
const receipt={passed:true,transaction,backup,incrementalLessons:prepared.length,incrementalAssets:oldAssetCopies.size,incrementalPages:prepared.reduce((n,p)=>n+p.pages.length,0),finalChangedLessons:finalUpdates.length,finalChangedAssets:finalChanges.size,finalChangedPages:finalUpdates.reduce((n,u)=>n+u.pages.length,0)};
await fs.writeFile(path.join(backup,'incremental_receipt.json'),text(receipt));console.log(JSON.stringify({phase:'done',...receipt}));

// Preserve the previously fitted layout. Only referenced SVG bytes and their
// containing PDF pages may change. Run without --apply for a read-only preflight.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';

const root=process.cwd(),argv=process.argv.slice(2);
const value=key=>argv.includes(key)?argv[argv.indexOf(key)+1]:null;
const work=path.resolve(value('--work')??path.join(root,'tmp/physics_geometry_20261012'));
const apply=argv.includes('--apply');
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const slash=file=>file.replaceAll('\\','/');
const key=a=>`${a.course}:${a.lessonNo}`;
const stringify=value=>JSON.stringify(value,null,2)+'\n';
const plan=await read(path.join(work,'revision_plan.json'));
const stage=path.resolve(plan.stage),target=path.resolve(plan.target);
const baseline=await read(path.join(work,'target_baseline.json'));
if(path.resolve(baseline.target)!==target||stage===target)throw new Error('Invalid staging/baseline roots');
const manifestPath=path.join(stage,'manifest.json'),manifestBytes=await fs.readFile(manifestPath);
const manifest=JSON.parse(manifestBytes),oldManifest=await read(path.join(target,'manifest.json'));
if(sha(await fs.readFile(path.join(target,'manifest.json')))!==baseline.files['manifest.json'])throw new Error('Published manifest changed since baseline');
if(manifest.artifacts.length!==32||manifest.totalSlides!==967)throw new Error('Unexpected lesson/page coverage');

const changes=new Map(),allInputHashes=new Map();
async function input(file){const bytes=await fs.readFile(file);allInputHashes.set(path.resolve(file),sha(bytes));return bytes;}
for(const a of manifest.artifacts){
  const old=oldManifest.artifacts.find(x=>key(x)===key(a));
  if(!old||a.slideCount!==old.slideCount||JSON.stringify(a.slideTimings)!==JSON.stringify(old.slideTimings))throw new Error('Page order or duration changed');
  const markdown=await input(path.join(stage,a.markdown));
  if(sha(markdown)!==baseline.files[slash(a.markdown)]||sha(await input(path.join(target,a.markdown)))!==sha(markdown))throw new Error(`Markdown changed: ${a.markdown}`);
  if(JSON.stringify(a.pageRoles)!==JSON.stringify(old.pageRoles))throw new Error('Question/answer page roles changed');
  for(const v of a.visuals??[]){
    if(!/\.(?:svg|png)$/i.test(v.file))continue;
    if(changes.has(v.file))continue;
    const before=await input(path.join(target,v.file)),after=await input(path.join(stage,v.file));
    if(sha(before)!==baseline.files[slash(v.file)])throw new Error(`Published asset changed: ${v.file}`);
    if(sha(before)!==sha(after)){
      const png=/\.png$/i.test(v.file),contentType=png?'image/png':'image/svg+xml';
      const attrs=bytes=>{
        if(png){if(bytes.length<24||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.subarray(12,16).toString('ascii')!=='IHDR')throw new Error('Invalid PNG IHDR');return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];}
        const tag=bytes.toString('utf8').match(/<svg\b[^>]*>/)?.[0];if(!tag)throw new Error('Missing outer SVG');return ['width','height','viewBox'].map(k=>tag.match(new RegExp(`\\b${k}=["']([^"']+)["']`))?.[1]??null);
      };
      if(JSON.stringify(attrs(before))!==JSON.stringify(attrs(after)))throw new Error(`Asset canvas changed: ${v.file}`);
      changes.set(v.file,{file:v.file,contentType,before,after,beforeSha256:sha(before),afterSha256:sha(after),beforeURI:`data:${contentType};base64,${before.toString('base64')}`,afterURI:`data:${contentType};base64,${after.toString('base64')}`});
    }
  }
}
if(!changes.size)throw new Error('No changed referenced SVG/PNG assets');
const selected=manifest.artifacts.filter(a=>a.visuals.some(v=>changes.has(v.file)));
const actualUpdates=selected.map(a=>({course:a.course,lessonNo:a.lessonNo,directory:a.directory,pages:[...new Set(a.visuals.filter(v=>changes.has(v.file)).map(v=>v.slide))].sort((a,b)=>a-b)}));
if(plan.updates?.length){
  const planned=plan.updates.map(a=>({course:a.course,lessonNo:a.lessonNo,directory:a.directory,pages:[...a.pages].sort((a,b)=>a-b)})).sort((a,b)=>key(a).localeCompare(key(b)));
  const actual=[...actualUpdates].sort((a,b)=>key(a).localeCompare(key(b)));
  if(JSON.stringify(planned)!==JSON.stringify(actual))throw new Error('Revision plan pages differ from actual referenced SVG changes');
}

// No layout coordinate, native text, soft wrap or background is regenerated.
const prepared=[];
for(const a of selected){
  const dir=path.join(work,'source_layout',a.directory),htmlPath=path.join(dir,'source.html'),layoutPath=path.join(dir,'layout.json');
  const beforeHtml=await input(htmlPath),beforeLayout=await input(layoutPath),layout=JSON.parse(beforeLayout);
  if(layout.sourceHtmlSha256!==sha(beforeHtml)||layout.sourceMarkdownSha256!==baseline.files[slash(a.markdown)])throw new Error('Saved fitted DOM/Markdown provenance mismatch');
  const pdfBefore=await input(path.join(stage,a.pdf));
  if(sha(pdfBefore)!==baseline.files[slash(a.pdf)]||sha(pdfBefore)!==a.sha256.pdf)throw new Error(`Staged PDF changed: ${a.pdf}`);
  let html=beforeHtml.toString('utf8');
  const affected=new Set(),assetFiles=new Set();
  for(const v of a.visuals){
    const change=changes.get(v.file);if(!change)continue;
    const p=layout.pages[v.slide-1];if(!p||p.page!==v.slide)throw new Error('Saved layout pages are not sequential');
    const matches=p.images.filter(i=>i.kind==='diagram'&&i.dataURI===change.beforeURI);
    if(matches.length!==1)throw new Error(`Raw asset not uniquely matched in fitted layout ${key(a)} P${v.slide}`);
    matches[0].dataURI=change.afterURI;affected.add(v.slide);assetFiles.add(v.file);
  }
  for(const file of assetFiles){
    const change=changes.get(file),needle=`src="${change.beforeURI}"`,replacement=`src="${change.afterURI}"`;
    const actual=html.split(needle).length-1,expected=a.visuals.filter(v=>v.file===file).length;
    if(actual!==expected)throw new Error(`Raw asset URI occurrences ${actual}/${expected}: ${file}`);
    html=html.split(needle).join(replacement);
  }
  layout.sourceHtmlSha256=sha(html);
  // Only the image changed. Captured line text/offsets remain byte-identical.
  if(layout.lineBreakCapture)layout.lineBreakCapture.sourceHtmlSha256=layout.sourceHtmlSha256;
  for(const p of layout.pages)for(const block of p.textBlocks){
    if(!Array.isArray(block.sourceLines)||block.sourceLines.join('')!==block.sourceText)throw new Error('Missing or damaged preserved soft wraps');
  }
  prepared.push({artifact:a,dir,htmlPath,layoutPath,beforeHtml,beforeLayout,pdfBefore,html,layout,pages:[...affected].sort((a,b)=>a-b),assetFiles:[...assetFiles]});
}
console.log(JSON.stringify({phase:'preflight',apply,lessons:prepared.length,changedAssets:changes.size,changedPages:prepared.reduce((n,p)=>n+p.pages.length,0),selected:prepared.map(p=>key(p.artifact)).join(',')}));
if(!apply)process.exit(0);

const output=path.join(work,'geometry_sync');
if(await fs.stat(path.join(output,'sync_receipt.json')).catch(()=>null))throw new Error('Completed sync receipt already exists; do not apply twice');
for(const p of prepared)if(await fs.stat(path.join(output,p.artifact.directory,'before-layout.json')).catch(()=>null))throw new Error('An earlier private sync attempt exists. Inspect it before retrying.');
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright'),{PDFDocument}=require('pdf-lib');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});
await page.emulateMedia({media:'print'});
const ready=async html=>{await page.setContent(html,{waitUntil:'load'});await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});};
const geometry=()=>page.evaluate(()=>[...document.querySelectorAll('.slide')].map(slide=>{
  const origin=slide.getBoundingClientRect(),round=n=>Math.round(n*1000)/1000;
  const box=e=>{const r=e.getBoundingClientRect();return{x:round(r.left-origin.left),y:round(r.top-origin.top),width:round(r.width),height:round(r.height)};};
  const text=[...slide.querySelectorAll('h1,h3,p,li,.slide__title,.slide__page-role,figcaption>span,footer>span,.slide__duration-badge')].filter(n=>!n.closest('.sr-only')&&!(n.tagName==='LI'&&n.querySelector('p'))).map(n=>({text:n.textContent.trim(),rect:box(n)}));
  return{page:Number(slide.dataset.slide),rect:box(slide),text,images:[...slide.querySelectorAll('img')].map(n=>({alt:n.alt,rect:box(n),naturalWidth:n.naturalWidth,naturalHeight:n.naturalHeight})),figures:[...slide.querySelectorAll('.slide__visual,.slide__visual-frame')].map(box)};
}));
try{
  for(const p of prepared){
    const privateDir=path.join(output,p.artifact.directory);await fs.mkdir(privateDir,{recursive:true});
    await ready(p.beforeHtml.toString('utf8'));const oldGeometry=await geometry();
    await ready(p.html);const newGeometry=await geometry();
    if(JSON.stringify(oldGeometry)!==JSON.stringify(newGeometry))throw new Error(`Image replacement changed fitted DOM geometry: ${key(p.artifact)}`);
    const original=await PDFDocument.load(p.pdfBefore),pdf=await PDFDocument.create();
    if(original.getPageCount()!==p.artifact.slideCount)throw new Error('Baseline PDF page count mismatch');
    const copied=await pdf.copyPages(original,original.getPageIndices()),replacement=new Map();
    const pageReceipts=[];
    for(const n of p.pages){
      await ready(p.html);
      await page.addStyleTag({content:`.slide{display:none!important}.slide[data-slide="${n}"]{display:block!important;break-after:auto!important;page-break-after:auto!important}`});
      const frozen=await page.evaluate(n=>{
        const active=document.querySelector(`.slide[data-slide="${n}"]`),records=[];
        for(const f of active.querySelectorAll('.slide__visual')){
          const frame=f.querySelector('.slide__visual-frame'),h=f.getBoundingClientRect().height,fh=frame.getBoundingClientRect().height;
          f.style.setProperty('height',h+'px','important');f.style.setProperty('flex',`0 0 ${h}px`,'important');
          frame.style.setProperty('height',fh+'px','important');frame.style.setProperty('flex',`0 0 ${fh}px`,'important');
          records.push({figureHeight:h,frameHeight:fh,figureAfter:f.getBoundingClientRect().height,frameAfter:frame.getBoundingClientRect().height});
        }
        return records;
      },n);
      if(frozen.some(f=>Math.abs(f.figureHeight-f.figureAfter)>.1||Math.abs(f.frameHeight-f.frameAfter)>.1))throw new Error('Print height freeze changed figure geometry');
      const single=await page.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false,margin:{top:0,right:0,bottom:0,left:0}});
      const one=await PDFDocument.load(single);if(one.getPageCount()!==1)throw new Error('Isolated slide printed multiple pages');
      const size=one.getPage(0).getSize();if(Math.abs(size.width-960)>1||Math.abs(size.height-540)>1)throw new Error('Isolated PDF page dimensions changed');
      const [fresh]=await pdf.copyPages(one,[0]);replacement.set(n,fresh);
      const singlePath=path.join(privateDir,`page-${String(n).padStart(2,'0')}.pdf`),pngPath=path.join(privateDir,`page-${String(n).padStart(2,'0')}.png`);
      await fs.writeFile(singlePath,single);
      const png=await page.locator(`.slide[data-slide="${n}"]`).screenshot({path:pngPath,animations:'disabled',scale:'css'});
      pageReceipts.push({page:n,pdfPath:singlePath,pdfSha256:sha(single),pngPath,pngSha256:sha(png),frozen,referenceFile:p.layout.pages[n-1].referenceFile});
    }
    for(let i=0;i<copied.length;i++)pdf.addPage(replacement.get(i+1)??copied[i]);
    const final=await pdf.save();if(pdf.getPageCount()!==p.artifact.slideCount)throw new Error('Merged PDF page count changed');
    p.layout.sourcePdfSha256=sha(final);
    p.pdfAfter=final;p.pageReceipts=pageReceipts;
    await fs.writeFile(path.join(privateDir,'before-source.html'),p.beforeHtml,{flag:'wx'});
    await fs.writeFile(path.join(privateDir,'before-layout.json'),p.beforeLayout,{flag:'wx'});
    await fs.writeFile(path.join(privateDir,'before-lesson.pdf'),p.pdfBefore,{flag:'wx'});
    await fs.writeFile(path.join(privateDir,'next-source.html'),p.html);
    await fs.writeFile(path.join(privateDir,'next-layout.json'),stringify(p.layout));
    await fs.writeFile(path.join(privateDir,'next-lesson.pdf'),final);
    console.log(JSON.stringify({phase:'prepared-private',course:p.artifact.course,lessonNo:p.artifact.lessonNo,pages:p.pages,pdfSha256:sha(final)}));
  }
}finally{await browser.close();}

// Check every read input again before the first stage mutation.
allInputHashes.set(path.resolve(manifestPath),sha(manifestBytes));
for(const [file,digest] of allInputHashes)if(sha(await fs.readFile(file))!==digest)throw new Error(`Input changed while preparing geometry sync: ${file}`);
for(const p of prepared){
  await fs.writeFile(p.htmlPath,p.html);
  await fs.writeFile(p.layoutPath,stringify(p.layout));
  await fs.writeFile(path.join(stage,p.artifact.pdf),p.pdfAfter);
  for(const r of p.pageReceipts)await fs.copyFile(r.pngPath,path.join(p.dir,r.referenceFile));
  p.artifact.sha256.pdf=sha(p.pdfAfter);p.artifact.bytes.pdf=p.pdfAfter.length;
}
for(const a of manifest.artifacts)for(const v of a.visuals??[]){const c=changes.get(v.file);if(c){v.sha256=c.afterSha256;v.bytes=c.after.length;}}
await fs.writeFile(manifestPath,stringify(manifest));
const receipt={method:'Byte-replace only changed SVG/PNG data URIs in previously fitted DOM and layout; preserve all text, soft wraps, coordinates and backgrounds; isolate-print only affected PDF pages with fixed measured figure heights; copy every other PDF page from the published baseline.',stage,target,sourceLayoutsUnchangedExcept:['pages[].images[diagram].dataURI','sourceHtmlSha256','lineBreakCapture.sourceHtmlSha256','sourcePdfSha256'],changedAssets:[...changes.values()].map(({file,contentType,beforeSha256,afterSha256})=>({file,contentType,beforeSha256,afterSha256})),updates:actualUpdates,artifacts:prepared.map(p=>({course:p.artifact.course,lessonNo:p.artifact.lessonNo,directory:p.artifact.directory,pages:p.pages,sourceMarkdownSha256:p.layout.sourceMarkdownSha256,beforeHtmlSha256:sha(p.beforeHtml),afterHtmlSha256:sha(p.html),beforePdfSha256:sha(p.pdfBefore),afterPdfSha256:sha(p.pdfAfter),pageReceipts:p.pageReceipts,baselineLayoutPath:path.join(output,p.artifact.directory,'before-layout.json'),baselinePdfPath:path.join(output,p.artifact.directory,'before-lesson.pdf')}))};
await fs.writeFile(path.join(output,'sync_receipt.json'),stringify(receipt));
console.log(JSON.stringify({phase:'done',lessons:prepared.length,changedAssets:changes.size,changedPages:prepared.reduce((n,p)=>n+p.pages.length,0),receipt:path.join(output,'sync_receipt.json')}));

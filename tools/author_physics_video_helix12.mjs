// Private helix-phase authoring and QA. The complete Artifact Tool round-trip is
// a private donor only; the final package receives two media parts surgically.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1020.11348/skills/presentations/container_tools/artifact_tool_utils.mjs';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__helix12__.cjs');
const {chromium}=require('playwright'),sharp=require('sharp');
const W=await fs.realpath('tmp/physics_video_helix12_repair_20261023');
const skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1020.11348/skills/presentations';
const plan=JSON.parse(await fs.readFile(path.join(W,'geometry_plan.json'),'utf8'));
const baseline=JSON.parse(await fs.readFile(path.join(W,'baseline_manifest.json'),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const save=async(file,data)=>{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(data,null,2)+'\n');};
const writeBlob=async(file,blob)=>{await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,Buffer.from(await blob.arrayBuffer()));};
process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
for(const f of baseline.files)if(sha(await fs.readFile(f.source))!==f.sha256)throw Error('Public source changed: '+f.relative);
const phase=process.argv[2];
if(!['preview','author','finalize','review-sheets'].includes(phase))throw Error('Use preview, author, finalize or review-sheets');
const original=path.join(W,'baseline/lesson.pptx');
async function svgRenders(rows){
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
 try{
  const context=await browser.newContext({deviceScaleFactor:1,serviceWorkers:'block'});await context.route('**/*',r=>r.abort());
  const page=await context.newPage();await page.setViewportSize({width:1600,height:1100});
  for(const {input,output}of rows){
   const svg=await fs.readFile(input,'utf8');
   await fs.mkdir(path.dirname(output),{recursive:true});
   await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:1600px;height:1100px;background:transparent;overflow:hidden}body>svg{display:block;width:1600px!important;height:1100px!important}</style></head><body>${svg.replace(/^\s*<\?xml[^>]*\?>/u,'')}</body></html>`,{waitUntil:'load'});
   await page.evaluate(()=>document.fonts.ready);
   await page.locator('body > svg').screenshot({path:output,omitBackground:true,animations:'disabled'});
  }
 }finally{await browser.close();}
}
if(phase==='preview'){
 await svgRenders([{input:path.join(W,'baseline/assets/slide-08.svg'),output:path.join(W,'qa/asset-preview-before.png')},{input:path.join(W,'candidate/assets/slide-08.svg'),output:path.join(W,'qa/asset-preview-after.png')}]);
 console.log(JSON.stringify({phase:'private_asset_preview_only',after:path.join(W,'qa/asset-preview-after.png'),geometry:plan.geometryAudit}));
}else if(phase==='author'){
 const p=await PresentationFile.importPptx(await FileBlob.load(original));
 if(p.slides.items.length!==33)throw Error('Original slide count changed');
 const selected=await p.inspect({select:'$.slides[10]',include:['id','index','layout','elements.id','elements.kind','elements.position','elements.alt','elements.text','notes.text']});
 const layouts=await p.inspect({kind:'layout',maxChars:12000});
 await fs.mkdir(path.join(W,'author'),{recursive:true});
 await fs.writeFile(path.join(W,'author/inspection-before.ndjson'),selected.ndjson+'\n');
 await fs.writeFile(path.join(W,'author/layout-inspection.ndjson'),layouts.ndjson+'\n');
 await save(path.join(W,'author/template-structure.json'),{slideCount:p.slides.items.length,masters:p.masters.items.length,layouts:p.layouts.items.length,placeholderSummaries:p.layouts.items.map(l=>({id:l.id,name:l.name,placeholders:l.placeholders.summary()})),scope:'Only the resolved helix image is replaced; no shared master/layout, placeholder, frame, text, formula or note changes.'});
 await fs.mkdir(path.join(W,'qa/pptx-before'),{recursive:true});
 for(let i=0;i<33;i++)await writeBlob(path.join(W,'qa/pptx-before',`page-${String(i+1).padStart(3,'0')}.png`),await p.export({slide:p.slides.items[i],format:'png',scale:1}));
 await fs.writeFile(path.join(W,'author/page-11-before.layout.json'),await(await p.slides.items[10].export({format:'layout'})).text());
 const rec=selected.records.find(r=>r.index===10),s=plan.specs[0],near=(a,b)=>Math.abs(a-b)<.02;
 const matches=rec.elements.filter(e=>e.kind==='image'&&e.position&&Object.entries(s.framePx).every(([k,v])=>near(e.position[k],v)));
 if(matches.length!==1)throw Error('Could not resolve exact existing diagram: '+JSON.stringify(rec.elements));
 const image=p.resolve(matches[0].id),frame=image.frame,crop=image.crop;
 const props=Object.fromEntries(['geometry','borderRadius','rotation','flipHorizontal','flipVertical','lockAspectRatio'].filter(k=>image[k]!==undefined).map(k=>[k,image[k]]));
 const oldAlt=image.alt,oldFit=image.fit,oldPrompt=image.prompt,bytes=await fs.readFile(path.join(W,'office',s.asset));
 image.replace({blob:bytes,contentType:'image/svg+xml',alt:oldAlt??'速度分解与螺距',...(oldFit?{fit:oldFit}:{}),...(oldPrompt?{prompt:oldPrompt}:{})});
 image.frame=frame;image.crop=crop;for(const[k,v]of Object.entries(props))image[k]=v;
 await writeBlob(path.join(W,'author/page-11-authored.png'),await p.export({slide:p.slides.items[10],format:'png',scale:1}));
 await fs.writeFile(path.join(W,'author/page-11-after.layout.json'),await(await p.slides.items[10].export({format:'layout'})).text());
 const after=await p.inspect({select:'$.slides[10]',include:['id','index','layout','elements.id','elements.kind','elements.position','elements.alt','elements.text','notes.text']});
 await fs.writeFile(path.join(W,'author/inspection-after.ndjson'),after.ndjson+'\n');
 await(await PresentationFile.exportPptx(p)).save(path.join(W,'author/artifact-authored-private-donor.pptx'));
 await svgRenders([{input:path.join(W,'office',s.asset),output:path.join(W,'fallback',s.asset.replace('.svg','.png'))}]);
 await save(path.join(W,'author/authoring_receipt.json'),{passed:true,artifactToolUsed:true,edits:[{page:11,imageId:matches[0].id,framePreserved:true,cropPreserved:true,otherPropertiesPreserved:true,replacementSha256:sha(bytes)}],originalNotesAndVideosWillBePreservedBySurgicalGraft:true,wholeDeckRoundtripIsPrivateDonorOnly:true});
 console.log(JSON.stringify({phase:'artifact_tool_focused_donor_authored',page:11,imageId:matches[0].id,work:W}));
}else if(phase==='finalize'){
 const candidate=path.join(W,'candidate/lesson.pptx'),final=path.join(W,'final/lesson.pptx');
 await fs.mkdir(path.join(W,'final'),{recursive:true});await fs.mkdir(path.join(W,'qa'),{recursive:true});
 await finalizePresentation({workspaceDir:W,candidatePath:candidate,finalPath:final,pythonExecutable:'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),explicitTotalSlideCount:33,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:original,referenceSha256:sha(await fs.readFile(original))},verifyArtifactToolImport:true,receiptPath:path.join(W,'qa/finalizer.json')});
 if(sha(await fs.readFile(final))!==sha(await fs.readFile(candidate)))throw Error('Finalizer changed the preservation-first package');
 const p=await PresentationFile.importPptx(await FileBlob.load(final));if(p.slides.items.length!==33)throw Error('Final count differs');
 await fs.mkdir(path.join(W,'qa/pptx-after'),{recursive:true});const unchanged=[],changed=[];
 for(let i=0;i<33;i++){
  const name=`page-${String(i+1).padStart(3,'0')}.png`,png=Buffer.from(await(await p.export({slide:p.slides.items[i],format:'png',scale:1})).arrayBuffer());
  await fs.writeFile(path.join(W,'qa/pptx-after',name),png);
  const before=await fs.readFile(path.join(W,'qa/pptx-before',name));
  const[a,b]=await Promise.all([sharp(before).raw().toBuffer(),sharp(png).raw().toBuffer()]);
  if(i!==10){if(!a.equals(b))throw Error('Unrelated slide pixels changed: '+(i+1));unchanged.push(i+1);}
  else{if(a.equals(b))throw Error('Target slide did not change');changed.push({page:11,beforeSha256:sha(before),sha256:sha(png)});}
 }
 await save(path.join(W,'qa/pptx_render_preservation.json'),{passed:true,allFinalSlidesRendered:33,unchangedPagesPixelIdentical:unchanged,changedPages:[11],changedPageHashes:changed,wholeDeckReexportNotUsedForFinal:true});
 console.log(JSON.stringify({phase:'finalized_private_preservation_candidate',final,unchangedPages:unchanged.length}));
}else{
 const sheets=[];
 for(let start=1;start<=33;start+=8){
  const end=Math.min(start+7,33),tiles=[];
  for(let n=start;n<=end;n++)tiles.push({input:await sharp(await fs.readFile(path.join(W,'qa/pptx-after',`page-${String(n).padStart(3,'0')}.png`))).resize(640,360).png().toBuffer(),left:((n-start)%2)*640,top:Math.floor((n-start)/2)*360});
  const file=path.join(W,'qa',`pptx-contact-pages-${String(start).padStart(3,'0')}-${String(end).padStart(3,'0')}.png`);
  await sharp({create:{width:1280,height:Math.ceil((end-start+1)/2)*360,channels:3,background:'#071c2b'}}).composite(tiles).png().toFile(file);
  sheets.push({file,pages:Array.from({length:end-start+1},(_,i)=>start+i)});
 }
 await save(path.join(W,'qa/pptx_contact_sheet_index.json'),{sheets});console.log(JSON.stringify({phase:'private_contact_sheets_created',sheets}));
}

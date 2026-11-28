import fs from 'node:fs/promises';import path from 'node:path';import {createRequire} from 'node:module';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__spring__.cjs'),{chromium}=require('playwright');
const w=await fs.realpath('tmp/physics_spring_center_20261019'),b=JSON.parse(await fs.readFile(path.join(w,'baseline.json'),'utf8')),plan=JSON.parse(await fs.readFile(path.join(w,'geometry_plan.json'),'utf8'));
const p=await PresentationFile.importPptx(await FileBlob.load(path.join(w,'baseline',b.directory,'lesson.pptx')));
await fs.mkdir(path.join(w,'author'),{recursive:true});await fs.mkdir(path.join(w,'fallback'),{recursive:true});
for(const s of plan.specs){
 const img=p.resolve(s.page===30?'im/j2povyx0':'im/tozixg7e');const frame=img.frame,crop=img.crop,fit=img.fit;
 const svg=await fs.readFile(path.join(w,'office',s.asset));
 img.replace({blob:svg,contentType:'image/svg+xml',alt:img.alt??'弹簧在物块侧面竖直居中连接',fit});img.frame=frame;img.crop=crop;
 await fs.writeFile(path.join(w,'author',`slide-${s.page}.png`),Buffer.from(await(await p.export({slide:p.slides.items[s.page-1],format:'png',scale:1})).arrayBuffer()));
 await fs.writeFile(path.join(w,'author',`slide-${s.page}.layout.json`),await(await p.slides.items[s.page-1].export({format:'layout'})).text());
}
// Authoring export is kept private. Only the four approved media parts will be
// grafted into the original package so both videos and all original notes survive.
await(await PresentationFile.exportPptx(p)).save(path.join(w,'author','edited.pptx'));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-gpu']});
try{const context=await browser.newContext({deviceScaleFactor:1,serviceWorkers:'block'});await context.route('**/*',route=>route.abort());const page=await context.newPage();
 for(const s of plan.specs){const svg=await fs.readFile(path.join(w,'office',s.asset),'utf8');await page.setViewportSize({width:1600,height:1100});
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:1600px;height:1100px;background:transparent;overflow:hidden}body>svg{display:block;width:1600px!important;height:1100px!important}</style></head><body>${svg.replace(/^\s*<\?xml[^>]*\?>/u,'')}</body></html>`,{waitUntil:'load'});
  await page.evaluate(()=>document.fonts.ready);await page.locator('body > svg').screenshot({path:path.join(w,'fallback',s.asset.replace('.svg','.png')),omitBackground:true,animations:'disabled'});
 }
}finally{await browser.close();}
console.log('Authored two centered spring diagrams and exact-size PNG fallbacks.');

import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
const manifest=JSON.parse(await fs.readFile(path.join(root,'tmp/lesson_data/question_scene_manifest.json'),'utf8'));
const qaRoot=path.join(root,'tmp/qa_question_diagrams_20261003');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
const page=await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:1});
const reports=[];
try{
 for(const item of manifest.items){
  const svg=await fs.readFile(path.join(root,item.assetFile),'utf8');
  if(createHash('sha256').update(svg).digest('hex')!==item.sha256)throw new Error(`Hash changed: ${item.assetFile}`);
  await page.setContent(`<html><head><meta charset="utf-8"/></head><body style="margin:0;background:#0a1f38">${svg}</body></html>`);
  await page.evaluate(()=>document.fonts.ready);
  const inspection=await page.evaluate(()=>{
   const texts=[...document.querySelectorAll('svg text')].map(node=>{const b=node.getBoundingClientRect();return{text:node.textContent,x:b.x,y:b.y,w:b.width,h:b.height,fontSize:parseFloat(getComputedStyle(node).fontSize)};});
   const clipped=texts.filter(b=>b.x<-1||b.y<-1||b.x+b.w>1601||b.y+b.h>1101);
   const overlaps=[];
   for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){
    const a=texts[i],b=texts[j],w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
    if(w>12&&h>12)overlaps.push({a:a.text,b:b.text,width:w,height:h});
   }
   return{texts,clipped,overlaps,minFontSize:Math.min(...texts.map(t=>t.fontSize))};
  });
  const dir=path.join(qaRoot,item.course,String(item.lessonNo).padStart(2,'0'));
  await fs.mkdir(dir,{recursive:true});
  await page.screenshot({path:path.join(dir,`slide-${String(item.slide).padStart(2,'0')}.png`)});
  reports.push({course:item.course,lessonNo:item.lessonNo,slide:item.slide,sha256:item.sha256,...inspection});
 }
}finally{await browser.close();}
await fs.writeFile(path.join(qaRoot,'label-report.json'),JSON.stringify(reports,null,2)+'\n','utf8');
console.log(JSON.stringify({rendered:reports.length,clipped:reports.reduce((s,r)=>s+r.clipped.length,0),overlaps:reports.reduce((s,r)=>s+r.overlaps.length,0),smallFonts:reports.filter(r=>r.minFontSize<30).length}));
for(const r of reports.filter(r=>r.clipped.length||r.overlaps.length))console.log(`${r.course} L${r.lessonNo}/S${r.slide}: ${JSON.stringify({clipped:r.clipped,overlaps:r.overlaps})}`);

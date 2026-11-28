import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const { chromium } = require('playwright');
const metadataPath = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'tmp/lesson_data/visuals_original_diagrams_20261003.json';
const metadata = JSON.parse(await fs.readFile(path.resolve(root, metadataPath), 'utf8'));
const onlyIndex = process.argv.indexOf('--only');
const only = onlyIndex < 0 ? null : new Set(process.argv[onlyIndex + 1].split(','));
const key = visual => `${visual.course}:${visual.lessonNo}:${visual.slide}`;
const selected = only ? metadata.visuals.filter(visual => only.has(key(visual))) : metadata.visuals;
if (!selected.length) throw new Error('No selected figures');
const qaRoot = path.join(root, 'tmp/qa_original_diagrams_20261003');
await fs.mkdir(qaRoot, {recursive: true});
const browser = await chromium.launch({executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless: true,args:['--disable-background-networking','--no-first-run']});
const page = await browser.newPage({viewport:{width:1600,height:1100},deviceScaleFactor:1});
const reportPath = path.join(qaRoot, 'label-report.json');
const previous = only ? JSON.parse(await fs.readFile(reportPath, 'utf8')) : [];
const reportIndex = new Map(previous.map(item => [key(item), item]));
try {
  for (const visual of selected) {
    const svg = await fs.readFile(path.join(root, visual.assetFile), 'utf8');
    await page.setContent(`<html><head><meta charset="utf-8"/></head><body style="margin:0;background:#0a1f38">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    const inspection = await page.evaluate(() => {
      const texts = [...document.querySelectorAll('svg text, [data-math-label]')].map(node => {
        const box = node.getBoundingClientRect();
        return {text:node.dataset.mathLabel ?? node.textContent,x:box.x,y:box.y,w:box.width,h:box.height,fontSize:node.dataset.fontSize ? Number(node.dataset.fontSize) : parseFloat(getComputedStyle(node).fontSize)};
      });
      const clipped = texts.filter(b => b.x < -1 || b.y < -1 || b.x+b.w > 1601 || b.y+b.h > 1101);
      const overlaps = [];
      for (let i=0;i<texts.length;i++) for(let j=i+1;j<texts.length;j++) {
        const a=texts[i], b=texts[j];
        const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
        const h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
        if(w>12 && h>12) overlaps.push({a:a.text,b:b.text,width:w,height:h});
      }
      return {clipped, overlaps, textCount:texts.length, minFontSize:Math.min(...texts.map(t=>t.fontSize)), texts};
    });
    const dir=path.join(qaRoot,visual.course,String(visual.lessonNo).padStart(2,'0'));
    await fs.mkdir(dir,{recursive:true});
    await page.screenshot({path:path.join(dir,`slide-${String(visual.slide).padStart(2,'0')}.png`)});
    reportIndex.set(key(visual), {course:visual.course,lessonNo:visual.lessonNo,slide:visual.slide,sha256:visual.sha256,...inspection});
  }
} finally {await browser.close();}
const report = metadata.visuals.map(visual => reportIndex.get(key(visual))).filter(Boolean);
const unverified = metadata.visuals.filter(visual => reportIndex.get(key(visual))?.sha256 !== visual.sha256).length;
await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n','utf8');
console.log(JSON.stringify({diagrams:report.length,rendered:selected.length,unverified,clipped:report.reduce((n,r)=>n+r.clipped.length,0),overlaps:report.reduce((n,r)=>n+r.overlaps.length,0),smallFonts:report.filter(r=>r.minFontSize<30).length}));
for(const r of report.filter(r=>r.clipped.length || r.overlaps.length)) console.log(`${r.course} L${r.lessonNo}/S${r.slide}: ${JSON.stringify({clipped:r.clipped,overlaps:r.overlaps})}`);

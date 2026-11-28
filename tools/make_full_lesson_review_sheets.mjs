// Diagnostic contact sheets only; never modifies the lesson or video images.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__review__.cjs');
const sharp=require('sharp');
const work=path.resolve(process.argv[2]);
const report=JSON.parse(await fs.readFile(path.join(work,'full_video_report.json'),'utf8'));
if(!report.passed)throw Error('Automated checks must pass first');
const pages=[...new Set(report.decodeVerification.map(s=>s.page))];
const out=path.join(work,'review_sheets_full');await fs.mkdir(out,{recursive:true});
const files=[];
for(let offset=0;offset<pages.length;offset+=8){
 const subset=pages.slice(offset,offset+8),composite=[];
 for(let i=0;i<subset.length;i++){
  const sample=report.decodeVerification.find(s=>s.page===subset[i]);
  const tile=await sharp(sample.file).resize(640,400).png().toBuffer();
  composite.push({input:tile,left:(i%2)*640,top:Math.floor(i/2)*400});
 }
 const file=path.join(out,`pages-${String(subset[0]).padStart(3,'0')}-${String(subset.at(-1)).padStart(3,'0')}.png`);
 await sharp({create:{width:1280,height:Math.ceil(subset.length/2)*400,channels:3,background:'#071c2b'}}).composite(composite).png().toFile(file);
 files.push({file,pages:subset});
}
await fs.writeFile(path.join(out,'index.json'),JSON.stringify({files},null,2)+'\n');
console.log(JSON.stringify({files}));

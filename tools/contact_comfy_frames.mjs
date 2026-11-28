// QA contact sheets only: combines existing frames without modifying deliverables.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const [runtimeModules, frameDir, outDir, thumbnailWidth] = process.argv.slice(2);
const require = createRequire(path.join(runtimeModules, '__contact_sheets__.cjs'));
const sharp = require('sharp');
const files = (await fs.readdir(frameDir)).filter(n => n.endsWith('.png')).sort();
await fs.mkdir(outDir, {recursive:true});
const meta = await sharp(path.join(frameDir, files[0])).metadata();
const width = thumbnailWidth ? Number(thumbnailWidth) : meta.width;
const height = Math.round(meta.height * width / meta.width);
const cols = 3, rows = 4, gap = 4;
for (let start = 0; start < files.length; start += cols * rows) {
  const subset = files.slice(start, start + cols * rows);
  const composite = await Promise.all(subset.map(async (name, i) => ({
    input:await sharp(path.join(frameDir,name)).resize(width,height).png().toBuffer(),
    left:(i % cols) * (width+gap),top:Math.floor(i / cols) * (height+gap),
  })));
  const name = `frames-${String(start).padStart(3,'0')}-${String(start+subset.length-1).padStart(3,'0')}.png`;
  await sharp({create:{width:cols*(width+gap)-gap,height:rows*(height+gap)-gap,channels:3,background:'#101010'}})
    .composite(composite).png().toFile(path.join(outDir,name));
}
console.log(JSON.stringify({frames:files.length,width:meta.width,height:meta.height,contactSheets:Math.ceil(files.length/12)}));

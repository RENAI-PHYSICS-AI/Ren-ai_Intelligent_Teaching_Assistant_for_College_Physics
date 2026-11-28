import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const plan=JSON.parse(await fs.readFile(path.join(work,'revision_plan.json'),'utf8'));
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
const files=process.argv.slice(2).length?process.argv.slice(2):JSON.parse(await fs.readFile(path.join(work,'initial_asset_repairs.json'),'utf8')).records.map(x=>x.file);
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{const page=await browser.newPage({viewport:{width:1400,height:1000},offline:true});
 for(const file of files){const bytes=await fs.readFile(path.join(plan.stage,file)),svg=bytes.toString();
  const box=svg.match(/viewBox="([\d. -]+)"/),nums=box?.[1].split(/\s+/).map(Number),width=nums?.[2]??1400,height=nums?.[3]??1000;
  await page.setViewportSize({width:Math.ceil(width),height:Math.ceil(height)});
  await page.setContent(`<html><head><style>body{margin:0;background:#071f2d}img{width:100vw;height:100vh}</style></head><body><img src="data:image/svg+xml;base64,${bytes.toString('base64')}"></body></html>`);
  await page.evaluate(async()=>{await document.fonts.ready;await document.images[0].decode();});
  const out=path.join(work,'asset_previews',file.replace(/\.svg$/,'.png'));await fs.mkdir(path.dirname(out),{recursive:true});await page.screenshot({path:out});console.log(out);
 }
}finally{await browser.close();}

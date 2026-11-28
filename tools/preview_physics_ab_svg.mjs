import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const files=process.argv.slice(2),dir=path.resolve('tmp/physics_ab_20261014/figure_previews');await fs.mkdir(dir,{recursive:true});
try {const page=await browser.newPage();
for(const file of files){const svg=await fs.readFile(file);const nums=svg.toString().match(/viewBox="([\d. -]+)"/)[1].split(/\s+/).map(Number);await page.setViewportSize({width:nums[2],height:nums[3]});await page.setContent(`<style>body{margin:0}</style><img src="data:image/svg+xml;base64,${svg.toString('base64')}" width="${nums[2]}" height="${nums[3]}">`);await page.evaluate(async()=>{await document.fonts.ready;await document.images[0].decode();});const out=path.join(dir,path.basename(file,'.svg')+'.png');await page.screenshot({path:out});console.log(out);}
}finally{await browser.close();}

import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { rocketDiagram } from './physics_diagrams/rocket.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root,'tmp','original_rocket_preview');
await fs.mkdir(dir,{recursive:true});
const svg = rocketDiagram();
await fs.writeFile(path.join(dir,'rocket.svg'),svg,'utf8');
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--no-first-run']});
try {
  const page=await browser.newPage({viewport:{width:1600,height:1100}});
  await page.setContent(`<html><head><meta charset="utf-8"/></head><body style="margin:0">${svg}</body></html>`);
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:path.join(dir,'rocket.png')});
} finally {await browser.close();}
console.log(path.join(dir,'rocket.png'));

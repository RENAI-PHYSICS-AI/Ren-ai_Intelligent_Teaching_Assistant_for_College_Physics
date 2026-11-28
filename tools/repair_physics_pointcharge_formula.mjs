// Recompile the two stale field-equation pictures from the already-correct MD.
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {EquationRenderer} from './build_physics_lessons.mjs';
const root=process.cwd(),work=path.resolve('tmp/physics_overlap_pdf_20261018/formula-repair-r4');
const python='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium}=require('playwright');
await fs.mkdir(work,{recursive:true});
const source=String.raw`E=k\left(\frac{2.0\times10^{-6}}{0.20^2}+\frac{1.0\times10^{-6}}{0.10^2}\right)=1.35\times10^6\,\mathrm{N/C}`;
const renderer=new EquationRenderer(path.join(work,'cache'));
const init=await renderer.initialize();if(!init.available)throw new Error('TeX renderer unavailable');
const equation=await renderer.render(source);if(equation.status!=='svg')throw new Error(JSON.stringify(equation));
await fs.writeFile(path.join(work,'equation-source.svg'),equation.svg);
await fs.writeFile(path.join(work,'equation-source.tex'),source+'\n');
const run=(args)=>new Promise((resolve,reject)=>{const c=spawn(python,['-X','utf8','-B',...args],{cwd:root,windowsHide:true});let out='',err='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>err+=x);c.on('close',code=>code===0?resolve(out):reject(new Error(err+'\n'+out)));c.on('error',reject);});
console.log(await run(['tools/patch_physics_pointcharge_formula.py','pad']));
console.log(await run(['tools/normalize_physics_pptx_xml.py','svg',path.join(work,'equation-padded.svg'),path.join(work,'equation-office.svg')]));
const svg=await fs.readFile(path.join(work,'equation-office.svg'),'utf8');
const box=svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number),width=2048,height=Math.ceil(width*box[3]/box[2]);
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
 await p.setContent(`<html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:${width}px!important;height:${height}px!important}</style></head><body>${svg}</body></html>`);
 await p.locator('svg').screenshot({path:path.join(work,'equation-fallback.png'),omitBackground:true});
}finally{await browser.close();}
console.log(await run(['tools/patch_physics_pointcharge_formula.py','patch']));

import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const root=process.cwd(),work=path.join(root,'tmp/physics_scene_20261012');
const stage=path.join(root,'output/pptx/大学物理32次课_情景图修订_20261012');
const qa=path.join(work,'qa_pptx');
const read=async p=>{try{return JSON.parse(await fs.readFile(p,'utf8'));}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return null;throw e;}};
const key=x=>`${x.course}:${x.lessonNo}`;
const run=args=>new Promise((resolve,reject)=>{
 const child=spawn(process.execPath,args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
 child.stdout.on('data',b=>process.stdout.write(b));let err='';child.stderr.on('data',b=>err+=b);
 child.on('error',reject);child.on('close',code=>code===0?resolve():reject(new Error(err||`Render failed: ${code}`)));
});
const started=Date.now();
while(Date.now()-started<7200000){
 const complete=await read(path.join(stage,'pptx_manifest.json'));
 const manifest=complete??await read(path.join(stage,'pptx_manifest_progress.json'));
 const rendered=await read(path.join(qa,'render_audit.json'));
 const done=new Set((rendered?.artifacts??[]).map(key));
 const next=manifest?.artifacts?.find(a=>!done.has(key(a)));
 if(next){await run([path.join(root,'tmp/physics_pptx_20261003/render.mjs'),'--stage',stage,'--qa',qa,'--resume',...(complete?[]:['--progress']),'--only',key(next)]);continue;}
 if(complete&&done.size===32){console.log(JSON.stringify({phase:'render-complete',decks:32,slides:rendered.artifacts.reduce((n,a)=>n+a.pngs.length,0)}));process.exit(0);}
 await new Promise(resolve=>setTimeout(resolve,10000));
}
throw new Error('No complete build/render within two hours; no publication attempted.');

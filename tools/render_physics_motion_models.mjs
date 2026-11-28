import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {frameSvg} from './physics_motion_common.mjs';
const require=createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/__physics_motion__.cjs');
const sharp=require('sharp');
const args=process.argv.slice(2),arg=(k,d=null)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const modulePath=arg('--module');if(!modulePath)throw Error('--module required');
const {models}=await import(pathToFileURL(path.resolve(modulePath)).href);
const only=arg('--only')?.split(','),samples=args.includes('--samples');
const work=path.resolve('tmp/physics_motion_revision_20261018');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const fps=24,count=192;
function finite(value,p='data'){
 if(typeof value==='number'&&!Number.isFinite(value))throw Error(`Nonfinite ${p}`);
 if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))finite(v,p+'.'+k);
}
for(const [id,model] of Object.entries(models)){
 if(only&&!only.includes(id))continue;
 const out=path.join(work,samples?'sample_frames':'frames',id);await fs.mkdir(out,{recursive:true});
 const records=[],residuals={};
 for(let i=0;i<count;i++){
  if(samples&&![0,48,96,144,191].includes(i))continue;
  const t=i/fps,u=i/(count-1),result=model.render({t,u,phase:2*Math.PI*u,frame:i});
  finite(result.data);
  if(!result.body||/\b(?:NaN|Infinity)\b/.test(result.body))throw Error(`${id}: invalid SVG`);
  for(const [k,v] of Object.entries(result.data?.invariants||{})){
   if(typeof v==='boolean'&&!v)throw Error(`${id}:${i}:${k} failed`);
   if(typeof v==='number'){
    residuals[k]=Math.max(residuals[k]||0,Math.abs(v));
    if(Math.abs(v)>(model.residualTolerance||1e-5))throw Error(`${id}:${i}:${k}=${v}`);
   }
  }
  const svg=frameSvg(model,result),name=`frame_${String(i+1).padStart(5,'0')}`;
  const png=await sharp(Buffer.from(svg)).resize(1280,720).png().toBuffer();
  const file=path.join(out,name+'.png');await fs.writeFile(file,png);
  if([0,48,96,144,191].includes(i))await fs.writeFile(path.join(out,name+'.svg'),svg);
  records.push({frame:i+1,timeSeconds:t,file,sha256:hash(png),bodySha256:hash(result.body),data:result.data});
 }
 const metadata=Object.fromEntries(Object.entries(model).filter(([k,v])=>typeof v!=='function'));
 Object.assign(metadata,{topic_id:id,video_kind:'analytic_physics_parameter_or_process_model',fps,frame_count:count,
  duration_seconds:count/fps,output_dimensions:[1280,720],sourceModule:path.resolve(modulePath),
  sourceModuleSha256:hash(await fs.readFile(modulePath)),
  uniqueBodyCount:new Set(records.map(x=>x.bodySha256)).size,
  maxInvariantResiduals:residuals,frames:records});
 if(metadata.uniqueBodyCount<3)throw Error(`${id}: fewer than 3 physical-state drawings`);
 await fs.writeFile(path.join(out,'model.json'),JSON.stringify(metadata,null,2));
 console.log(JSON.stringify({topic:id,samples,frames:records.length,uniqueBodyCount:metadata.uniqueBodyCount,residuals}));
}

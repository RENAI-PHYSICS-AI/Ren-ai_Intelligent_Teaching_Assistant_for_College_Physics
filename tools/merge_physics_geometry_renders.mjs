import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),key=a=>`${a.course}:${a.lessonNo}`;
const plan=await read(path.join(work,'revision_plan.json')),manifest=await read(path.join(plan.pptxBuild,'pptx_manifest.json'));
const reports=[];
for(const p of [path.join(root,'tmp/physics_scene_20261012/qa_pptx/render_audit.json'),path.join(work,'qa_pptx_refined/render_audit.json'),path.join(work,'qa_pptx/render_audit.json')]){
 try{reports.push(await read(p));}catch(e){if(e.code!=='ENOENT')throw e;}
}
const records=[];
for(const a of manifest.artifacts){
 const file=path.join(plan.stage,a.pptx);if(sha(await fs.readFile(file))!==a.pptxSha256)throw new Error('Final stage PPTX mismatch');
 const r=reports.flatMap(r=>r.artifacts??[]).find(r=>key(r)===key(a)&&r.pptxSha256===a.pptxSha256);
 if(!r)continue;
 if(r.pngs.length!==a.slideCount||r.errors?.length)throw new Error('Invalid prior exact-byte rendering');
 for(const p of r.pngs)if(sha(await fs.readFile(p.path))!==p.sha256)throw new Error('Prior render PNG hash mismatch');
 records.push(r);
}
await fs.mkdir(path.join(work,'qa_pptx'),{recursive:true});
await fs.writeFile(path.join(work,'qa_pptx/render_audit.json'),JSON.stringify({renderer:'artifact-tool import of exact finalized PPTX bytes; native PowerPoint not tested',width:1280,height:720,artifacts:records,errors:[],exactByteRenderReuse:true},null,2)+'\n');
console.log(JSON.stringify({reused:records.length,toRender:manifest.artifacts.length-records.length}));

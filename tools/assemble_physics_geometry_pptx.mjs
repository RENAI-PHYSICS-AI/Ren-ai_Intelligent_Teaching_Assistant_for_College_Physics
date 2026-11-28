import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const initial=path.join(root,'output/pptx/大学物理32次课_几何标注修订_20261012');
const refined=initial+'_精调',latest=initial+'_终审',final=initial+'_最终';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),key=a=>`${a.course}:${a.lessonNo}`;
const save=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(v,null,2)+'\n');};
const plan=await read(path.join(work,'revision_plan.json')),manifest=await read(path.join(plan.stage,'manifest.json'));
const sources=[];
for(const dir of [initial,refined,latest]){try{const v=await read(path.join(dir,'pptx_manifest_partial.json'));sources.push({dir,artifacts:v.artifacts});}catch(e){if(e.code!=='ENOENT')throw e;}}
const currentRecord=u=>{const a=manifest.artifacts.find(a=>key(a)===key(u));for(const s of [...sources].reverse()){const p=s.artifacts.find(p=>key(p)===key(u));if(p?.sourcePdfSha256===a.sha256.pdf&&p.sourceMarkdownSha256===a.sha256.markdown)return {dir:s.dir,record:p};}return null;};
const needed=plan.updates.filter(u=>!currentRecord(u));
if(process.argv[2]==='plan'){
 const v={selected:needed.map(key).join(','),lessons:needed.length,initial,refined:latest,priorRefined:refined,final};await save(path.join(work,'pptx_refinement_plan.json'),v);console.log(JSON.stringify(v));
}else if(process.argv[2]==='assemble'){
 if(await fs.stat(final).catch(()=>null))throw new Error('Final assembly already exists');
 if(needed.length)throw new Error('Missing exact refinement build');
 const records=[];
 for(const u of plan.updates){const a=manifest.artifacts.find(a=>key(a)===key(u)),found=currentRecord(u),p=found?.record;
  if(!p||p.sourcePdfSha256!==a.sha256.pdf||p.sourceMarkdownSha256!==a.sha256.markdown)throw new Error('PPT provenance does not match current diagram PDF');
  const bytes=await fs.readFile(path.join(found.dir,p.pptx));if(sha(bytes)!==p.pptxSha256)throw new Error('Finalized PPT changed');
  const dest=path.join(final,p.pptx);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes,{flag:'wx'});records.push(p);
 }
 await save(path.join(final,'pptx_manifest_partial.json'),{artifacts:records});plan.pptxBuild=final;await save(path.join(work,'revision_plan.json'),plan);
 await save(path.join(work,'pptx_assembly_receipt.json'),{passed:true,sources:sources.map(s=>s.dir),final,artifacts:records.map(p=>({course:p.course,lessonNo:p.lessonNo,pptxSha256:p.pptxSha256,validationReport:p.validationReport}))});
 console.log(JSON.stringify({phase:'assembled',lessons:records.length,final}));
}else throw new Error('plan or assemble');

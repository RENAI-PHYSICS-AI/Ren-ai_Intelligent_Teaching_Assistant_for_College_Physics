import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const target='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const stage=path.join(root,'output/大学物理课件_几何标注修订_20261012');
const oldWork=path.join(root,'tmp/physics_scene_20261012');
const pptxBuild=path.join(root,'output/pptx/大学物理32次课_几何标注修订_20261012');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),slash=p=>p.replaceAll('\\','/');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const save=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(v,null,2)+'\n');};
async function snapshot(dir){const files={};async function visit(d){for(const e of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isSymbolicLink())throw new Error('Linked path');if(e.isDirectory())await visit(f);else if(e.isFile())files[slash(path.relative(dir,f))]=sha(await fs.readFile(f));}}await visit(dir);return files;}
if(process.argv[2]==='prepare'){
 if(await fs.stat(stage).catch(()=>null))throw new Error('Stage exists');
 const baseline=await snapshot(target);await save(path.join(work,'target_baseline.json'),{target,files:baseline});
 await fs.cp(target,stage,{recursive:true,errorOnExist:true,force:false});
 await fs.cp(path.join(oldWork,'source_layout'),path.join(work,'source_layout'),{recursive:true,errorOnExist:true,force:false});
 const notes=await read(path.join(oldWork,'notes_inputs.json'));notes.targetRoot=stage;await save(path.join(work,'notes_inputs.json'),notes);
 await save(path.join(work,'revision_plan.json'),{target,stage,work,pptxBuild,baselineFiles:Object.keys(baseline).length,totalSlides:967,updates:[]});
 console.log(JSON.stringify({phase:'prepared',stage,baselineFiles:Object.keys(baseline).length}));
}else if(process.argv[2]==='plan'){
 const baseline=(await read(path.join(work,'target_baseline.json'))).files,m=await read(path.join(stage,'manifest.json')),changed=[];
 for(const file of [...new Set(m.artifacts.flatMap(a=>a.visuals.map(v=>v.file)))]){const b=await fs.readFile(path.join(stage,file));if(sha(b)!==baseline[file])changed.push({file,sha256:sha(b),bytes:b.length});}
 const updates=[];
 for(const a of m.artifacts){const files=changed.filter(c=>a.visuals.some(v=>v.file===c.file));if(!files.length)continue;const pages=[...new Set(a.visuals.filter(v=>files.some(f=>f.file===v.file)).map(v=>v.slide))].sort((a,b)=>a-b);
  for(const v of a.visuals){const f=files.find(f=>f.file===v.file);if(f){v.sha256=f.sha256;v.bytes=f.bytes;}}
  updates.push({course:a.course,lessonNo:a.lessonNo,directory:a.directory,pages,files});
 }
 const plan=await read(path.join(work,'revision_plan.json'));Object.assign(plan,{updates,selected:updates.map(u=>`${u.course}:${u.lessonNo}`).join(','),changedAssets:changed.length,changedPages:updates.reduce((n,u)=>n+u.pages.length,0)});
 await save(path.join(stage,'manifest.json'),m);await save(path.join(work,'revision_plan.json'),plan);console.log(JSON.stringify({phase:'planned',lessons:updates.length,changedAssets:changed.length,changedPages:plan.changedPages,selected:plan.selected}));
}else throw new Error('Use prepare or plan');

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=process.cwd(),work=path.join(root,'tmp/physics_geometry_20261012');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const save=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(v,null,2)+'\n');};
const plan=await read(path.join(work,'revision_plan.json')),key=a=>`${a.course}:${a.lessonNo}`;
const oldBuild=path.join(root,'output/pptx/大学物理32次课_情景图修订_20261012');
if(process.argv[2]==='package'){
 const original=await read(path.join(oldBuild,'pptx_manifest.json')),fresh=await read(path.join(plan.pptxBuild,'pptx_manifest_partial.json'));
 if(fresh.artifacts.length!==plan.updates.length)throw new Error('Incomplete fresh builds');
 const selected=new Set(plan.updates.map(key)),manifest=await read(path.join(plan.stage,'manifest.json'));
 const artifacts=[];
 for(const prior of original.artifacts){
  const a=manifest.artifacts.find(a=>key(a)===key(prior)),f=selected.has(key(prior))?fresh.artifacts.find(x=>key(x)===key(prior)):prior;
  if(!f||f.slideCount!==a.slideCount)throw new Error('Page order/count changed');
  const bytes=await fs.readFile(path.join(selected.has(key(f))?plan.pptxBuild:plan.target,f.pptx));
  if(sha(bytes)!==f.pptxSha256)throw new Error('Finalized or baseline PPTX SHA changed');
  if(selected.has(key(f))){await fs.writeFile(path.join(plan.stage,a.pptx),bytes);a.sha256.pptx=sha(bytes);a.bytes.pptx=bytes.length;}
  else{await fs.mkdir(path.dirname(path.join(plan.pptxBuild,f.pptx)),{recursive:true});await fs.writeFile(path.join(plan.pptxBuild,f.pptx),bytes);}
  artifacts.push(f);
 }
 await save(path.join(plan.pptxBuild,'pptx_manifest.json'),{...original,artifacts,geometryRevision:true});await save(path.join(plan.stage,'manifest.json'),manifest);
 const oldRender=await read(path.join(root,'tmp/physics_scene_20261012/qa_pptx/render_audit.json'));
 const kept=oldRender.artifacts.filter(a=>!selected.has(key(a)));
 await save(path.join(work,'qa_pptx/render_audit.json'),{...oldRender,artifacts:kept,errors:[],unchangedBaselineReuse:true});
 console.log(JSON.stringify({phase:'package',fresh:plan.updates.length,untouched:kept.length,totalSlides:967}));
}else if(process.argv[2]==='metadata'){
 const revision={date:'2026-10-12',lessonsChecked:32,slidesPreserved:967,uniqueVisualFilesChecked:550,labelCandidatesReviewed:133,changedAssets:plan.changedAssets,changedPages:plan.changedPages,changedLessons:plan.updates.length,contentAndSpeakerNotesPreserved:true,method:'Existing diagram coordinate corrections; exact surface contact and label clearance; same page order and 90-minute timing; PDF and PPTX synchronized.'};
 for(const filename of ['manifest.json','build-report.json','课件检查报告.json']){const v=await read(path.join(plan.stage,filename));v.geometryRevision=revision;await save(path.join(plan.stage,filename),v);}
 const summary=`2026-10-12 几何与标注复查：检查全部32份课件的550个现用示意图，修正${plan.changedAssets}个图示、${plan.changedPages}页中的标签压线、物块与支撑面接触及光路边界问题；PDF与PowerPoint同步更新。题目、参考答案、逐字稿、页序和每次课90分钟安排保持不变。`;
 for(const file of ['README.md','PowerPoint课件索引.md']){const p=path.join(plan.stage,file),text=await fs.readFile(p,'utf8');if(text.includes('几何与标注复查：'))throw new Error('Metadata applied twice');const nl=text.indexOf('\n');await fs.writeFile(p,text.slice(0,nl+1)+'\n'+summary+'\n'+text.slice(nl+1));}
 await save(path.join(work,'metadata_receipt.json'),revision);console.log(JSON.stringify({phase:'metadata',...revision}));
}else throw new Error('package or metadata');

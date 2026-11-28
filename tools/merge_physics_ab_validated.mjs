import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const stage=path.resolve('output/大学物理AB课件_20261014'),work=path.resolve('tmp/physics_ab_20261014/build');
const roots=[stage,path.resolve('output/大学物理AB新建A_20261014_r2'),path.resolve('output/大学物理AB新建B_20261014_r2'),path.resolve('output/大学物理AB修订B_20261014_r3'),path.resolve('output/大学物理AB箭头修订_20261014_r5'),path.resolve('output/大学物理AB标注修订_20261014_r7')];
const map=new Map(),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const root of roots){const m=JSON.parse(await fs.readFile(path.join(root,'pptx_manifest_partial.json'),'utf8'));for(const a of m.artifacts)map.set(a.course+':'+a.lessonNo,{root,a});}
if(map.size!==40)throw Error(`Incomplete final set: ${map.size}`);
const artifacts=[];
for(const {root,a} of map.values()){
 const receipt=JSON.parse(await fs.readFile(a.validationReport,'utf8'));
 const source=path.join(root,a.pptx),bytes=await fs.readFile(source),layout=JSON.parse(await fs.readFile(path.join(work,'source_layout',a.directory,'layout.json'),'utf8'));
 if(hash(bytes)!==a.pptxSha256||receipt.finalSha256!==a.pptxSha256||!receipt.firstPartyImport.passed||a.sourcePdfSha256!==layout.sourcePdfSha256||a.sourceMarkdownSha256!==layout.sourceMarkdownSha256)throw Error(`Stale/unvalidated deck ${a.course}:${a.lessonNo}`);
 const target=path.join(stage,a.pptx);if(path.resolve(source)!==path.resolve(target)){await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(source,target);}
 if(hash(await fs.readFile(target))!==a.pptxSha256)throw Error('Copy hash mismatch');artifacts.push(a);
}
artifacts.sort((a,b)=>a.course.localeCompare(b.course)||a.lessonNo-b.lessonNo);
const m={version:1,artifactCount:40,totalSlides:artifacts.reduce((n,a)=>n+a.slideCount,0),artifacts};
for(const name of ['pptx_manifest.json','pptx_manifest_partial.json'])await fs.writeFile(path.join(stage,name),JSON.stringify(m,null,2)+'\n');
const renderRoots=['qa_pptx','qa_pptx_a_final','qa_pptx_b_final','qa_pptx_b_repair','qa_pptx_arrow_repair','qa_pptx_label_repair'];
const renders=new Map();
for(const dir of renderRoots){try{const r=JSON.parse(await fs.readFile(path.join(work,dir,'render_audit.json'),'utf8'));for(const a of r.artifacts){const final=artifacts.find(f=>f.course===a.course&&f.lessonNo===a.lessonNo);if(final?.pptxSha256===a.pptxSha256)renders.set(a.course+':'+a.lessonNo,a);}}catch(e){if(e.code!=='ENOENT')throw e;}}
await fs.writeFile(path.join(work,'final_render_audit.json'),JSON.stringify({renderer:'artifact-tool import of finalized PPTX',artifacts:[...renders.values()].sort((a,b)=>a.course.localeCompare(b.course)||a.lessonNo-b.lessonNo),complete:renders.size===40},null,2)+'\n');
console.log(JSON.stringify({decks:40,slides:m.totalSlides,renderedDecks:renders.size}));

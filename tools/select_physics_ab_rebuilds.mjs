import fs from 'node:fs/promises';
import path from 'node:path';
const stage=path.resolve('output/大学物理AB课件_20261014'),work=path.resolve('tmp/physics_ab_20261014/build');
const manifest=JSON.parse(await fs.readFile(path.join(stage,'manifest.json'),'utf8'));
const notes=JSON.parse(await fs.readFile(path.join(work,'notes_inputs.json'),'utf8'));
const prior=JSON.parse(await fs.readFile(path.join(stage,'pptx_manifest_partial.json'),'utf8'));
const layouts=[],ppts=[];
for(const a of manifest.artifacts){const l=JSON.parse(await fs.readFile(path.join(work,'source_layout',a.directory,'layout.json'),'utf8'));const key=a.course+':'+a.lessonNo;const changed=l.sourceMarkdownSha256!==a.markdownSha256||JSON.stringify(l.visualInputs)!==JSON.stringify(a.visuals.map(v=>({file:v.file,sha256:v.sha256})));if(changed)layouts.push(key);const p=prior.artifacts.find(p=>p.course===a.course&&p.lessonNo===a.lessonNo),n=notes.lessons.find(n=>n.course===a.course&&n.lessonNo===a.lessonNo);if(p&&(changed||p.sourcePdfSha256!==l.sourcePdfSha256||p.sourceMarkdownSha256!==a.markdownSha256||p.notesSourceSha256!==n.sourceMarkdownSha256))ppts.push(key);}
await fs.writeFile(path.join(work,'rebuild_keys.json'),JSON.stringify({layouts,ppts},null,2)+'\n');console.log(JSON.stringify({layouts,ppts}));

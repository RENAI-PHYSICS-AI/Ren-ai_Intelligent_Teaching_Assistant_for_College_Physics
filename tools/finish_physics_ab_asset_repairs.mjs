import fs from 'node:fs/promises';
import path from 'node:path';
const work=path.resolve('tmp/physics_ab_20261014'),file=path.join(work,'ab_content.json');
const d=JSON.parse(await fs.readFile(file,'utf8'));
const [g]=JSON.parse(await fs.readFile(path.join(work,'gauss_surface_refinement.json'),'utf8'));
d.lessons.find(l=>l.course===g.course&&l.lessonNo===g.lessonNo).slides.find(s=>s.title===g.title).visual.source=g.output;
const seen=new Set();
for(const l of d.lessons.filter(l=>l.course==='大学物理A'&&[8,9].includes(l.lessonNo)))for(const s of l.slides){const p=s.visual?.source;if(p&&path.basename(p).startsWith('clear_origin-')&&!seen.has(p)){let svg=await fs.readFile(p,'utf8');svg=svg.replaceAll('translate(25 -35)','translate(-35 -35)');await fs.writeFile(p,svg);seen.add(p);}}
await fs.writeFile(file,JSON.stringify(d,null,2)+'\n');console.log(JSON.stringify({gaussPageReplaced:true,originAssets:seen.size}));

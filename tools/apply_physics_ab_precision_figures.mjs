import fs from 'node:fs/promises';
import path from 'node:path';
const work=path.resolve('tmp/physics_ab_20261014');
const file=path.join(work,'ab_content.json'),d=JSON.parse(await fs.readFile(file,'utf8'));
const mappings=JSON.parse(await fs.readFile(path.join(work,'figures/ab-precision-figures-map.json'),'utf8')).mappings;
let changed=0;
for(const m of mappings){const lesson=d.lessons.find(l=>l.course===m.course&&l.lessonNo===m.lessonNo);for(const p of m.pages){const s=lesson.slides[p-1];if(s.title!==m.matchTitle)throw Error(`Page mapping changed ${m.course}:${m.lessonNo}:${p}`);s.visual={source:m.source,layout:m.layout,alt:m.alt,caption:m.caption};changed++;}}
const arc=d.lessons.find(l=>l.course==='大学物理A'&&l.lessonNo===16).slides.find(s=>s.title==='圆弧中心的磁场');
arc.visual={source:mappings[1].source,layout:'split-right',alt:'圆弧张角的四分之一圆特例',caption:'图以φ=π/2的特例说明张角；一般公式可用于任意张角φ。'};
await fs.writeFile(file,JSON.stringify(d,null,2)+'\n');
console.log(JSON.stringify({precisionFigurePages:changed+1}));

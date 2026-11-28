import fs from 'node:fs/promises';
const file='tmp/physics_ab_20261014/ab_content.json',d=JSON.parse(await fs.readFile(file,'utf8'));
const s=d.lessons.find(l=>l.course==='大学物理B'&&l.lessonNo===10).slides[20];
if(s.title!=='例题建模：已知、未知、路径'||!s.speech.includes('一点零米'))throw Error('Unexpected script context');
s.speech=s.speech.replace('一点零米','两点零米');
await fs.writeFile(file,JSON.stringify(d,null,2)+'\n');console.log('Corrected B10 page21 spoken screen distance to 2.0m');

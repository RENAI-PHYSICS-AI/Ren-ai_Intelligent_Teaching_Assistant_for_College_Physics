import fs from 'node:fs/promises';
const n=JSON.parse(await fs.readFile('tmp/physics_ab_20261014/build/notes_inputs.json','utf8'));
const known=/<\/?(?:sub|sup|strong|em|b|i|br|span)(?:\s[^>]*)?\/?>/gi;
const decode=t=>t.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&');
const keys=n.lessons.filter(l=>l.pages.some(p=>[p.question,p.speech,p.cue].some(t=>/<[^>]*>/.test(decode(t).replace(known,''))))).map(l=>l.course+':'+l.lessonNo);
if(!keys.includes('大学物理A:12'))keys.push('大学物理A:12');
await fs.writeFile('tmp/physics_ab_20261014/build/script_repair_keys.json',JSON.stringify({keys},null,2)+'\n');console.log(keys.join(','));

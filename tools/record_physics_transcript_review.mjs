import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const [qa, course, range, out, reviewer, confirmation] = process.argv.slice(2);
if (!qa || !course || !range || !out || !reviewer || confirmation !== 'all-contact-sheets-opened-and-reviewed') {
  throw new Error('Pass QA directory, course, range such as 1-4, output path, reviewer and explicit completed-review acknowledgment.');
}
const [from,to] = range.split('-').map(Number);
const audit = JSON.parse(await fs.readFile(path.join(qa,'render_audit.json'),'utf8'));
const selected = audit.artifacts.filter(x => x.course === course && x.lessonNo >= from && x.lessonNo <= to);
if (selected.length !== to-from+1 || selected.some(x => x.errors.length)) throw new Error('Incomplete or failed QA selection');
for (const lesson of selected) {
  for (const png of lesson.pngs) {
    const digest = crypto.createHash('sha256').update(await fs.readFile(png.path)).digest('hex');
    if (digest !== png.sha256) throw new Error('Rendered evidence changed');
  }
  if (lesson.contacts.length !== Math.ceil(lesson.pdfPages/4)) throw new Error('Contact-page coverage mismatch');
}
await fs.writeFile(out,JSON.stringify({reviewer,reviewedAt:new Date().toISOString(),confirmation,
  coverage:selected.map(x=>({course:x.course,lessonNo:x.lessonNo,pdfPages:x.pdfPages,
  pdfSha256:x.pdfSha256,pngs:x.pngs,contacts:x.contacts})),errors:[]},null,2)+'\n');
console.log(JSON.stringify({reviewer,lessons:selected.length,pdfPages:selected.reduce((s,x)=>s+x.pdfPages,0)}));

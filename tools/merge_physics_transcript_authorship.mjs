import fs from 'node:fs/promises';
const [first,second] = process.argv.slice(2);
if (!first || !second) throw new Error('Expected root first4 JSON and second4 JSON');
const a = JSON.parse(await fs.readFile(first,'utf8'));
const b = JSON.parse(await fs.readFile(second,'utf8'));
if (JSON.stringify(a.lessons.map(l=>l.lessonNo)) !== '[1,2,3,4]' ||
    JSON.stringify(b.lessons.map(l=>l.lessonNo)) !== '[5,6,7,8]') throw new Error('Unexpected lesson coverage');
if ([...a.lessons,...b.lessons].some(l=>l.course!=='大学物理1')) throw new Error('Unexpected course');
await fs.writeFile(first,JSON.stringify({lessons:[...a.lessons,...b.lessons]},null,2)+'\n');
console.log('Merged course1 lessons 01-08, preserving every authored page.');

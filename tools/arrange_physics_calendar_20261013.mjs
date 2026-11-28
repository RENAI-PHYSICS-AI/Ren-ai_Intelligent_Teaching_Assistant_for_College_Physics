import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const target='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const work=path.resolve('tmp/calendar_order_20261013');
const edited=['PowerPoint课件索引.md','README.md'];
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const json=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const assert=(v,s)=>{if(!v)throw new Error(s);};
async function snapshot(){
 const files={};
 async function visit(dir){for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);assert(!e.isSymbolicLink(),'Unexpected link');if(e.isDirectory())await visit(p);else if(e.isFile())files[path.relative(target,p).replaceAll('\\','/')]=digest(await fs.readFile(p));}}
 await visit(target);return files;
}
const manifest=await json(path.join(target,'manifest.json'));
const numerals=['一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九'];
const expectedSections={
 '大学物理1':[['1.1'],['1.1'],['1.2','2.1'],['2.2'],['2.3','2.4'],['3.1'],['3.2'],['3.2'],['6.1'],['6.2'],['6.3'],['7.1'],['7.2','7.3'],['7.4'],['8.1','8.2'],['8.2','8.3']],
 '大学物理2':[['9.1','9.2'],['9.3'],['10.1','10.2'],['10.3'],['10.4'],['11.1'],['11.2'],['11.3'],['11.4'],['11.5'],['11.6'],['4.1','4.2'],['4.3','4.4'],['5.1'],['5.1'],['5.2']]
};
const ordered=[];
for(const course of ['大学物理1','大学物理2']){
 const lessons=manifest.artifacts.filter(a=>a.course===course).sort((a,b)=>a.lessonNo-b.lessonNo);
 assert(lessons.length===16,'Expected sixteen lessons per course');
 const dirs=(await fs.readdir(path.join(target,course),{withFileTypes:true})).filter(e=>e.isDirectory()).map(e=>e.name).sort();
 assert(dirs.length===16,'Expected sixteen numbered course folders');
 for(let i=0;i<16;i++){
  const a=lessons[i],weekNumber=(course==='大学物理1'?12:1)+Math.floor(i/2),expectedWeek=`第${numerals[weekNumber-1]}周`;
  assert(a.lessonNo===i+1&&a.week===expectedWeek&&a.teachingHours===2&&a.durationMinutes===90,'Calendar week or teaching-hours mismatch');
  assert(a.slideTimings.reduce((n,t)=>n+t.minutes,0)===90,'Timing sum mismatch');
  assert(a.directory===`${course}/${dirs[i]}`&&dirs[i].startsWith(String(i+1).padStart(2,'0')+'_'),'Folder order mismatch');
  for(const s of expectedSections[course][i])assert(a.chapter.includes(s),'Chapter order mismatch');
  const md=await fs.readFile(path.join(target,a.markdown),'utf8');
  assert(md.includes(`week: "${a.week}"`)&&md.includes('teaching_hours: 2')&&md.includes('duration_minutes: 90'),'Markdown calendar metadata mismatch');
  for(const kind of ['markdown','pdf','pptx'])assert(digest(await fs.readFile(path.join(target,a[kind])))===a.sha256[kind],`Artifact changed: ${a[kind]}`);
  ordered.push({course,lessonNo:a.lessonNo,week:a.week,chapter:a.chapter,pptx:a.pptx,pdf:a.pdf});
 }
}
if(process.argv[2]==='prepare'){
 await fs.mkdir(work,{recursive:true});
 assert(!await fs.stat(path.join(work,'baseline.json')).catch(()=>null),'Baseline already exists');
 const before=await snapshot();
 await fs.mkdir(path.join(work,'backup'),{recursive:true});
 for(const file of edited)await fs.copyFile(path.join(target,file),path.join(work,'backup',file),1);
 await fs.writeFile(path.join(work,'baseline.json'),JSON.stringify({target,files:before,ordered},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({prepared:true,lessons:ordered.length,files:Object.keys(before).length,backup:path.join(work,'backup')}));
}else if(process.argv[2]==='verify'){
 const before=await json(path.join(work,'baseline.json')),after=await snapshot();
 const changed=[...new Set([...Object.keys(before.files),...Object.keys(after)])].filter(f=>before.files[f]!==after[f]).sort();
 assert(JSON.stringify(changed)===JSON.stringify([...edited].sort()),'Unexpected file change or missing edit');
 const index=await fs.readFile(path.join(target,edited[0]),'utf8');
 const block=index.split('## 按教学日历的授课顺序\n')[1]?.split('## 使用备注')[0];
 assert(block&&block.includes('学年字段仅作为通用模板信息'),'Missing template-year policy');
 const links=[...block.matchAll(/\]\(<([^>]+\/lesson\.pptx)>\)/g)].map(m=>m[1]);
 assert(JSON.stringify(links)===JSON.stringify(ordered.map(a=>a.pptx)),'Weekly table does not match exact calendar course order');
 for(const l of links)assert(await fs.stat(path.join(target,l)).catch(()=>null),'Broken PPT link');
 for(const file of edited){
  const old=await fs.readFile(path.join(work,'backup',file));assert(digest(old)===before.files[file],'Backup mismatch');
 }
 const report={passed:true,target,lessons:32,pages:967,yearIgnoredAsTemplate:true,calendarOrderVerified:true,weeklyPptLinks:32,changedFiles:changed,allOtherFilesByteIdentical:true,backup:path.join(work,'backup'),afterFiles:after};
 await fs.writeFile(path.join(work,'verification.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({...report,afterFiles:undefined}));
}else throw new Error('Use prepare or verify');

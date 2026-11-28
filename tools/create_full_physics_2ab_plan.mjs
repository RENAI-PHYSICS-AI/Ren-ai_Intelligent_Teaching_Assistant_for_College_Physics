// Freeze the explicitly requested three-course scope. No network/public writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const args=process.argv.slice(2);
if(args.length!==1)throw Error('Pass exactly one NEW private production root');
const root=path.resolve(args[0]);
if(path.basename(root)!=='physics_teacher_voice_full_2ab_20261024')throw Error('Unexpected production root');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const inventoryPath=path.join(root,'course_inventory.json'),inventoryBytes=await fs.readFile(inventoryPath),inventory=JSON.parse(inventoryBytes);
if(inventory.summary.errors.length||inventory.summary.warnings.length)throw Error('Inventory has unresolved errors/warnings');
const publicRoot='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
if(path.resolve(inventory.public_root)!==path.resolve(publicRoot))throw Error('Public root differs');
const profilePath=path.resolve('tmp/physics_teacher_voice_20261022/voice_profile_approved.json');
const profileBytes=await fs.readFile(profilePath),profile=JSON.parse(profileBytes);
if(!profile.approvedByUser||profile.serviceOrigin!=='http://192.168.1.237:8001'||profile.model!=='Qwen3-TTS-12Hz-1.7B-Base'||profile.mode!=='x_vector_only'||profile.use_xvec!==true||profile.referenceText!==''||profile.referenceSha256!=='ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e')throw Error('Approved voice profile differs');
if(hash(await fs.readFile(profile.referenceFile))!==profile.referenceSha256)throw Error('Reference audio changed');
const definitions=[['dawu2','大学物理2','大学物理1和2',16],['dawua','大学物理A','大学物理A和B',20],['dawub','大学物理B','大学物理A和B',20]];
const courses=[],lessons=[];
for(const[id,course,group,count]of definitions){
 const sourceDirectory=path.resolve(publicRoot,group,course),workDirectory=path.join(root,id);
 const rows=inventory.lessons.filter(x=>x.course===course).sort((a,b)=>a.lesson_order-b.lesson_order);
 if(rows.length!==count||rows.some((x,i)=>x.lesson_order!==i+1))throw Error('Course sequence differs: '+course);
 courses.push({id,course,lessonCount:count,sourceDirectory,workDirectory});
 for(const l of rows){
  const source=path.resolve(l.directory),relative=path.relative(sourceDirectory,source);
  if(!relative||relative.startsWith('..')||path.isAbsolute(relative)||path.dirname(relative)!=='.'||!path.basename(source).startsWith(String(l.lesson_order).padStart(2,'0')+'_'))throw Error('Lesson target scope differs');
  if(l.pages.length!==l.actual_markdown_slide_count||l.pages.some((p,i)=>p.page_number!==i+1))throw Error('Page coverage differs');
  const sourceHashes={};
  for(const name of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']){const file=path.join(source,name);sourceHashes[name]={path:file,sha256:hash(await fs.readFile(file))};}
  if(sourceHashes['lesson.md'].sha256!==l.source_sha256.lesson_markdown||sourceHashes['逐字稿.md'].sha256!==l.source_sha256.script_markdown)throw Error('Source changed since new inventory');
  lessons.push({globalOrder:lessons.length+1,courseId:id,course,lessonNo:l.lesson_order,title:l.title,sourceDirectory:source,workDirectory:path.join(workDirectory,`lesson${String(l.lesson_order).padStart(2,'0')}`),scopePages:l.pages.map(p=>p.page_number),sourceHashes,reviewedNarrationFile:path.join(root,'reviewed_narration',id,`lesson${String(l.lesson_order).padStart(2,'0')}.json`)});
 }
}
const plan={schemaVersion:1,productionId:'physics-full-2ab-20261024',createdAt:new Date().toISOString(),publicRoot,inventory:{path:inventoryPath,sha256:hash(inventoryBytes)},voiceProfile:{path:profilePath,sha256:hash(profileBytes),referenceFile:profile.referenceFile,referenceSha256:profile.referenceSha256,serviceOrigin:profile.serviceOrigin,model:profile.model,mode:profile.mode,use_xvec:profile.use_xvec},maxUtteranceCharacters:100,courseOrder:definitions.map(x=>x[0]),courses,lessons};
await fs.writeFile(path.join(root,'production_plan.json'),JSON.stringify(plan,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({root,courses:courses.map(c=>({id:c.id,course:c.course,lessons:c.lessonCount})),lessons:lessons.length,pages:lessons.reduce((n,l)=>n+l.scopePages.length,0),networkCalls:0,publicWrites:0}));

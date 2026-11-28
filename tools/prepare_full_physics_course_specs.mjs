// Consume a real page-by-page review; freeze exact short speech. No TTS/public writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const args=process.argv.slice(2);
if(args.length!==3)throw Error('Usage: node tools/prepare_full_physics_course_specs.mjs ROOT COURSE_ID LESSON_NO');
const root=path.resolve(args[0]),courseId=args[1],lessonNo=Number(args[2]);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const planBytes=await fs.readFile(path.join(root,'production_plan.json')),plan=JSON.parse(planBytes);
if(plan.productionId!=='physics-full-2ab-20261024'||plan.schemaVersion!==1||plan.maxUtteranceCharacters!==100||!['dawu2','dawua','dawub'].includes(courseId))throw Error('Unexpected production plan/course');
const fixed={dawu2:['大学物理2','大学物理1和2',16],dawua:['大学物理A','大学物理A和B',20],dawub:['大学物理B','大学物理A和B',20]}[courseId];
const fixedPublicRoot=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new');
if(path.resolve(plan.publicRoot)!==fixedPublicRoot||!Number.isInteger(lessonNo)||lessonNo<1||lessonNo>fixed[2])throw Error('Unexpected fixed public course scope');
const l=plan.lessons.find(x=>x.courseId===courseId&&x.lessonNo===lessonNo);
if(!l||path.resolve(l.workDirectory)!==path.join(root,courseId,`lesson${String(lessonNo).padStart(2,'0')}`))throw Error('Lesson outside exact work scope');
if(l.course!==fixed[0]||path.dirname(path.resolve(l.sourceDirectory))!==path.join(fixedPublicRoot,fixed[1],fixed[0])||!path.basename(l.sourceDirectory).startsWith(String(lessonNo).padStart(2,'0')+'_'))throw Error('Course/source path is not the fixed approved target');
const inventoryBytes=await fs.readFile(plan.inventory.path);
if(hash(inventoryBytes)!==plan.inventory.sha256)throw Error('Frozen inventory changed');
const inventory=JSON.parse(inventoryBytes),source=inventory.lessons.find(x=>x.course===l.course&&x.lesson_order===lessonNo);
if(!source||source.title!==l.title||path.resolve(source.directory)!==path.resolve(l.sourceDirectory)||!equal(source.pages.map(p=>p.page_number),l.scopePages))throw Error('Inventory identity/page coverage differs');
if(!equal(Object.keys(l.sourceHashes).sort(),['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'].sort()))throw Error('Exactly five source core hashes required');
for(const [name,record]of Object.entries(l.sourceHashes)){if(path.resolve(record.path)!==path.join(l.sourceDirectory,name)||hash(await fs.readFile(record.path))!==record.sha256)throw Error('Original courseware changed: '+name);}
const reviewBytes=await fs.readFile(l.reviewedNarrationFile),review=JSON.parse(reviewBytes);
if(review.schemaVersion!==1||review.course!==l.course||review.courseId!==courseId||review.lessonNo!==lessonNo||review.passed!==true||review.allPagesActuallyRead!==true||typeof review.reviewer!=='string'||!review.reviewer.trim()||!equal(review.scopePages,l.scopePages)||!equal(review.pages.map(p=>p.page),l.scopePages))throw Error('Genuine full-page review is missing/mismatched');
const emptyErrors=(obj,key)=>obj[key]===undefined||(Array.isArray(obj[key])&&obj[key].length===0);
if(!emptyErrors(review,'unresolvedErrors')||!emptyErrors(review,'errors')||review.pages.some(p=>p.passed===false||!emptyErrors(p,'errors')))throw Error('Unresolved/malformed narration review errors');
if(review.sourceLessonMarkdownSha256!==l.sourceHashes['lesson.md'].sha256||review.sourceTranscriptMarkdownSha256!==l.sourceHashes['逐字稿.md'].sha256)throw Error('Narration review belongs to different source bytes');
const nonwhite=s=>[...s.replace(/\s/gu,'')].length;
export function splitExact(text,maximum=100){
 let rest=text;const chunks=[];
 while(nonwhite(rest)>maximum){
  const chars=[...rest];let count=0,limit=0,last=-1;
  for(let i=0;i<chars.length;i++){if(!/\s/u.test(chars[i]))count++;if(count>maximum)break;limit=i+1;if(/[。！？；：，、,.!?;:]/u.test(chars[i])&&count>=30)last=i+1;}
  const cut=last>0?last:limit;if(cut<=0)throw Error('Cannot safely split speech');
  chunks.push(chars.slice(0,cut).join(''));rest=chars.slice(cut).join('');
 }
 if(rest)chunks.push(rest);
 if(chunks.join('')!==text||chunks.some(x=>!x.trim()||nonwhite(x)>maximum))throw Error('Exact segmentation failed');
 return chunks;
}
const segments=[],pages=[];
for(let i=0;i<review.pages.length;i++){
 const p=review.pages[i],raw=source.pages[i];
 if(p.title!==raw.title||p.role!==raw.role||p.sourceNarrationSha256!==raw.narration_sha256||!Array.isArray(p.changes)||!Array.isArray(p.unresolvedErrors)||p.unresolvedErrors.length||typeof p.spokenText!=='string'||!p.spokenText.trim())throw Error('Unreviewed/incorrect source page '+p.page);
 if(/\p{L}/u.test(p.spokenText.replace(/\p{Script=Han}/gu,''))||/[\p{N}\p{Sm}°_\\^<>]/u.test(p.spokenText)||/<!--|教师操作|不朗读|史实资料|让学生/.test(p.spokenText))throw Error('Unnormalized formula/editor speech on '+p.page);
 const chunks=splitExact(p.spokenText,100);
 const ids=chunks.map((spokenText,k)=>{const id=`p${String(p.page).padStart(2,'0')}-${String(k+1).padStart(2,'0')}`;segments.push({id,page:p.page,title:p.title,spokenText,captionText:spokenText,sourceNarrationSha256:p.sourceNarrationSha256});return id;});
 pages.push({page:p.page,title:p.title,role:p.role,sourceNarrationSha256:p.sourceNarrationSha256,spokenTextSha256:hash(Buffer.from(p.spokenText)),completeReviewedTextPreserved:true,segmentIds:ids,changes:p.changes,unresolvedErrors:[]});
}
const spec={course:l.course,courseId,lessonNo,moduleTitle:l.title,outputStem:`第${String(lessonNo).padStart(2,'0')}课_${l.title}`,sourceLessonPath:l.sourceHashes['lesson.md'].path,sourceTranscriptPath:l.sourceHashes['逐字稿.md'].path,scopePages:l.scopePages,fullLesson:true,scopeDescription:'全课逐页视频；保持原课次、页序与题答边界，不是90分钟课堂实录。',generationSafety:{maximumUtteranceCharacters:100,observedSuspiciousCeilingSeconds:40.88,keepAllReviewedText:true,noServerConfigurationChanged:true},segments};
const specBytes=Buffer.from(JSON.stringify(spec,null,2)+'\n');
const narrationReview={schemaVersion:1,passed:true,course:l.course,courseId,lessonNo,scopePages:l.scopePages,segmentCount:segments.length,specSha256:hash(specBytes),sourceReviewSha256:hash(reviewBytes),sourceReviewFile:l.reviewedNarrationFile,productionPlanSha256:hash(planBytes),reviewer:review.reviewer,allPagesReviewed:true,allPagesActuallyRead:true,questionAnswerPageBoundariesPreserved:true,maximumSegmentCharacters:Math.max(...segments.map(s=>nonwhite(s.spokenText))),unresolvedErrors:[],pages,privateOutputsOnly:true,remoteTtsCalls:0};
await fs.mkdir(l.workDirectory,{recursive:true});
for(const[name,bytes]of [['script.json',specBytes],['narration_review.json',Buffer.from(JSON.stringify(narrationReview,null,2)+'\n')]]){
 const target=path.join(l.workDirectory,name);
 try{await fs.writeFile(target,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST'||hash(await fs.readFile(target))!==hash(bytes))throw Error('Refusing immutable input rewrite: '+target);}
}
console.log(JSON.stringify({course:l.course,lessonNo,pages:pages.length,segments:segments.length,maximumCharacters:narrationReview.maximumSegmentCharacters,reviewer:review.reviewer,work:l.workDirectory,remoteTtsCalls:0,publicWrites:0}));

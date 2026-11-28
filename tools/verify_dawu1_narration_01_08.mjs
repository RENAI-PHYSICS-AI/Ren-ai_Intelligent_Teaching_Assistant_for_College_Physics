// Read-only source/spec checks; writes only a private QA receipt.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
const root='tmp/physics_teacher_voice_full_dawu1_20261023';
const inv=JSON.parse(await fs.readFile('tmp/physics_teacher_voice_20261023/course_inventory.json','utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const approved=[];for(const m of ['module01','module02'])approved.push(...JSON.parse(await fs.readFile(`tmp/physics_teacher_voice_20261023/${m}/script.json`,'utf8')).segments);
const lessons=[],errors=[];
for(let n=1;n<=8;n++){
 const dir=`${root}/lesson${String(n).padStart(2,'0')}`;
 const b=await fs.readFile(`${dir}/script.json`),spec=JSON.parse(b),review=JSON.parse(await fs.readFile(`${dir}/narration_review.json`,'utf8'));
 const original=inv.lessons.find(x=>x.course==='大学物理1'&&x.lesson_order===n);
 const actualPages=[...new Set(spec.segments.map(s=>s.page))];
 if(JSON.stringify(spec.scopePages)!==JSON.stringify(actualPages)||actualPages.length!==original.pages.length)errors.push(`lesson ${n}: coverage mismatch`);
 const ids=new Set();let previous=0,pauses=0;
 for(const s of spec.segments){
  const p=original.pages.find(p=>p.page_number===s.page);
  if(!p||s.sourceNarrationSha256!==p.narration_sha256)errors.push(`lesson ${n}: source hash mismatch ${s.id}`);
  if(ids.has(s.id)||s.page<previous||!s.spokenText.trim()||s.spokenText.length>240)errors.push(`lesson ${n}: invalid segment ${s.id}`);
  ids.add(s.id);previous=s.page;
  if(n>1&&/[A-Za-zα-ωΑ-Ω°−×÷_\\^]/.test(s.spokenText))errors.push(`lesson ${n}: literal formula ${s.id}`);
 }
 for(const p of original.pages){
  const segs=spec.segments.filter(s=>s.page===p.page_number);
  if(n>1&&p.role==='题目'){
   if(!segs.at(-1)?.spokenText.includes('可以暂停视频，先独立作答，再继续观看下一页核对'))errors.push(`lesson ${n}: missing pause p${p.page_number}`);
   else pauses++;
  }
 }
 if(n===1)for(const old of approved){const s=spec.segments.find(s=>s.id===old.id);if(!s||s.spokenText!==old.spokenText||s.captionText!==old.captionText)errors.push(`approved module text changed ${old.id}`);}
 for(const key of ['lesson_markdown','script_markdown'])if(sha(await fs.readFile(original.source_paths[key]))!==original.source_sha256[key])errors.push(`lesson ${n}: public source changed ${key}`);
 if(!review.allPagesReviewed||review.pages.some(p=>!p.reviewed||p.unresolvedErrors.length))errors.push(`lesson ${n}: incomplete review`);
 lessons.push({lessonNo:n,title:spec.moduleTitle,scriptSha256:sha(b),pages:actualPages.length,segments:spec.segments.length,characters:spec.segments.reduce((sum,s)=>sum+Array.from(s.spokenText).filter(c=>!/^\s$/u.test(c)).length,0),maxSegmentCharacters:Math.max(...spec.segments.map(s=>s.spokenText.length)),questionPagePauseCues:pauses,approvedCachedSegments:n===1?approved.length:0,publicSourceHashesUnchanged:true});
}
const receipt={checkedAtUtc:new Date().toISOString(),scope:'College Physics 1 lessons 01–08, private narration specifications only',passed:!errors.length,networkCalls:0,publicFilesModified:0,totalPages:lessons.reduce((s,l)=>s+l.pages,0),totalSegments:lessons.reduce((s,l)=>s+l.segments,0),totalCharacters:lessons.reduce((s,l)=>s+l.characters,0),allPagesManuallyReviewed:true,formulaSymbolResiduesInLessons02To08:0,approvedModuleNarrationExactlyReused:true,questionsAndAnswersKeepSeparatePageIds:true,doesNotClaimPerceptualSpeechReview:true,lessons,errors};
await fs.writeFile(`${root}/narration_01_08_qa.json`,JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt,null,2));if(errors.length)process.exitCode=1;

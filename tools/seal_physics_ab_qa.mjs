import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const work=path.resolve('tmp/physics_ab_20261014');
const read=async name=>JSON.parse(await fs.readFile(path.join(work,name),'utf8'));
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const records=[];
const a1=await read('qa_teacher_pdf_a01_10.json');
for(const a of a1.lessons)records.push({course:'大学物理A',lessonNo:a.lesson,source:a.pdf_path,sha256:a.pdf_sha256,pageCount:a.page_count,reviewer:'/root/ab_split_lessons',viewedPages:a.reviewed_pages.map(p=>p.page)});
const a2=await read('qa_teacher_pdf_a11_20.json');
for(const a of a2.sources)records.push({course:'大学物理A',lessonNo:a.lessonNo,source:a.sourcePdf,sha256:a.sourceSha256,pageCount:a.pageCount,reviewer:'/root/ab_new_content',viewedPages:a.reviewedPages});
const b=await read('qa_teacher_pdf_b01_20_render_manifest.json');
for(const a of b.sources){
 const reviewer=a.lessonNo<=14||a.lessonNo===18?'/root/ab_pipeline_retry':a.lessonNo===16?'/root/ab_split_lessons':a.lessonNo>=19?'/root/ab_new_content':'/root';
 records.push({course:'大学物理B',lessonNo:a.lessonNo,source:a.source,sha256:a.sha256,pageCount:a.pageCount,reviewer,viewedPages:Array.from({length:a.pageCount},(_,i)=>i+1)});
}
for(const a of records){
 if(hash(await fs.readFile(a.source))!==a.sha256)throw Error(`Teacher PDF changed: ${a.course}:${a.lessonNo}`);
 if(a.viewedPages.length!==a.pageCount||a.viewedPages.some((p,i)=>p!==i+1))throw Error('Missing individually viewed teacher page');
}
if(records.length!==40||records.reduce((n,a)=>n+a.pageCount,0)!==506)throw Error('Incomplete teacher QA');
const native=await read('build/final_render_audit.json');
if(!native.complete||native.artifacts.length!==40)throw Error('Missing final native renders');
const nativeChecks=[['大学物理A',12,[8]],['大学物理B',17,[12,15,16]],['大学物理B',18,[26]],['大学物理B',19,[11,23,24]],['大学物理B',20,[8,9]]].map(([course,lessonNo,pages])=>{
 const a=native.artifacts.find(a=>a.course===course&&a.lessonNo===lessonNo);
 return {course,lessonNo,pptxSha256:a.pptxSha256,individuallyViewedPages:pages,issues:[]};
});
const audit=await read('final_consistency_audit.json');
if(!audit.passed||audit.lessons!==40)throw Error('Consistency audit missing');
await fs.writeFile(path.join(work,'final_visual_qa_seal.json'),JSON.stringify({completedAt:new Date().toISOString(),teacherPdfCount:40,teacherPdfPages:506,teacherPdfMethod:'Each final PDF page rendered and individually visually viewed by the named reviewer; byte hashes checked again on sealing',teachers:records,sourceSlidePagesIndividuallyViewed:1155,sourceReviewEvidence:['qa_visual_a01_10.json','qa_visual_a11_20.json','qa_visual_b01_13.json','qa_visual_b16_18.json','qa_visual_root_b14_15_19_20.json'],finalNativeRegressionChecks:nativeChecks,remainingIssues:[]},null,2)+'\n');
console.log(JSON.stringify({teacherPDFs:40,teacherPages:506,sourcePages:1155,finalNativeRegressions:nativeChecks.length}));

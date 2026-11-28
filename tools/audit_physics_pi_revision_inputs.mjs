// Independent input audit of the prepared PI revision. This intentionally does
// NOT import the preparation transform or create voice/ASR/visual approvals.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadProductionPlan,hashFile,sha,inside,CORE_NAMES,PUBLIC_ROOT} from './full_physics_production_plan.mjs';
const oldRoot=path.resolve('tmp/physics_teacher_voice_full_2ab_20261024');
const newRoot=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const oldPlanSha='c8f76a814d1c360da57699b35f9bd20f248ef5ef55835cd3ab48bcd305c27599';
const newPlanSha='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const policy={from:'圆周率',to:'派',replacement:'literal-replaceAll'};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const gate=(c,m)=>{if(!c)throw Error('Independent PI input audit: '+m);};
const replace=s=>s.replaceAll('圆周率','派');
const chars=s=>[...s.replace(/\s/gu,'')].length;
const count=s=>s.split('圆周率').length-1;
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
function emptyErrors(o,label){for(const k of ['errors','unresolvedErrors'])gate(o[k]===undefined||(Array.isArray(o[k])&&o[k].length===0),label+'.'+k);gate(o.passed!==false,label+' explicitly rejected');}
async function readPrivate(root,file){const st=await fs.lstat(file),real=await fs.realpath(file);gate(st.isFile()&&!st.isSymbolicLink()&&inside(await fs.realpath(root),real),'private input regular/root identity '+file);return fs.readFile(file);}
async function checkedFolder(root,folder){const st=await fs.lstat(folder);gate(st.isDirectory()&&!st.isSymbolicLink()&&inside(await fs.realpath(root),await fs.realpath(folder)),'private folder identity '+folder);}

export async function auditPiInputs(){
 const startedAt=new Date().toISOString(),old=await loadProductionPlan(oldRoot),next=await loadProductionPlan(newRoot);
 gate(old.planSha256===oldPlanSha&&next.planSha256===newPlanSha,'pinned raw plans');
 const expectedPlan=structuredClone(old.plan);
 expectedPlan.inventory.path=path.join(newRoot,'course_inventory.json');
 for(const c of expectedPlan.courses)c.workDirectory=path.join(newRoot,c.id);
 for(const l of expectedPlan.lessons){const stem=`lesson${String(l.lessonNo).padStart(2,'0')}`;l.workDirectory=path.join(newRoot,l.courseId,stem);l.reviewedNarrationFile=path.join(newRoot,'reviewed_narration',l.courseId,stem+'.json');}
 expectedPlan.pronunciationRevision={schemaVersion:1,policy:structuredClone(policy),oldRoot,oldProductionPlanPath:path.join(oldRoot,'production_plan.json'),oldProductionPlanSha256:oldPlanSha,approval:'user-requested-pi-pronunciation'};
 gate(eq(expectedPlan,next.plan),'only approved private paths and exact policy may differ in new plan');
 const oldInventory=await readPrivate(oldRoot,old.plan.inventory.path),newInventory=await readPrivate(newRoot,next.plan.inventory.path);
 gate(oldInventory.equals(newInventory)&&sha(newInventory)===next.plan.inventory.sha256,'inventory exact byte copy');
 gate(eq(old.plan.voiceProfile,next.plan.voiceProfile)&&eq(old.profile,next.profile),'voice profile unchanged');
 const publicReal=await fs.realpath(PUBLIC_ROOT),rows=[],allInputHashes=[];
 let changedPageCount=0,changedSegmentCount=0,occurrences=0,totalSegments=0,totalPages=0,maximum=0;
 for(let index=0;index<56;index++){
  const a=old.plan.lessons[index],b=next.plan.lessons[index],key=`${a.courseId}-${String(a.lessonNo).padStart(2,'0')}`;
  gate(a.courseId===b.courseId&&a.lessonNo===b.lessonNo&&a.course===b.course&&a.title===b.title&&eq(a.scopePages,b.scopePages)&&eq(a.sourceHashes,b.sourceHashes),'lesson/source identity '+key);
  await checkedFolder(oldRoot,a.workDirectory);await checkedFolder(newRoot,b.workDirectory);
  const sourceReal=await fs.realpath(a.sourceDirectory);gate(inside(publicReal,sourceReal),'public source real scope '+key);
  const sourceHashes={};
  for(const name of CORE_NAMES){const rec=a.sourceHashes[name],st=await fs.lstat(rec.path),h=await hashFile(rec.path);gate(st.isFile()&&!st.isSymbolicLink()&&path.dirname(await fs.realpath(rec.path))===sourceReal&&h===rec.sha256,'current five-source byte identity '+key+'/'+name);sourceHashes[name]=h;}
  const markdown=await fs.readFile(a.sourceHashes['lesson.md'].path,'utf8');gate(eq([...markdown.matchAll(/<!--\s*slide:\s*(\d+)\s*;/g)].map(m=>Number(m[1])),a.scopePages),'actual source page scope '+key);
  const files={oldSpec:path.join(a.workDirectory,'script.json'),newSpec:path.join(b.workDirectory,'script.json'),oldSourceReview:a.reviewedNarrationFile,newSourceReview:b.reviewedNarrationFile,oldNarrationReview:path.join(a.workDirectory,'narration_review.json'),newNarrationReview:path.join(b.workDirectory,'narration_review.json'),delta:path.join(oldRoot,'pi_revision_reviews',a.courseId,`lesson${String(a.lessonNo).padStart(2,'0')}.json`)};
  const raw={},data={},hashes={};
  for(const [name,file]of Object.entries(files)){raw[name]=await readPrivate(name.startsWith('new')?newRoot:oldRoot,file);hashes[name]=sha(raw[name]);data[name]=JSON.parse(raw[name]);allInputHashes.push({path:file,sha256:hashes[name]});}
  const {oldSpec:s,newSpec:t,oldSourceReview:r,newSourceReview:u,oldNarrationReview:v,newNarrationReview:w,delta:d}=data;
  for(const [label,obj]of Object.entries(data)){emptyErrors(obj,key+'/'+label);if(label!=='delta')gate(obj.course===a.course&&obj.courseId===a.courseId&&obj.lessonNo===a.lessonNo&&eq(obj.scopePages,a.scopePages),'bundle course/lesson/pages '+key+'/'+label);}
  gate(s.fullLesson===true&&t.fullLesson===true&&s.moduleTitle===a.title&&s.sourceLessonPath===a.sourceHashes['lesson.md'].path&&s.sourceTranscriptPath===a.sourceHashes['逐字稿.md'].path,'script source metadata '+key);
  gate(r.passed===true&&u.passed===true&&r.allPagesActuallyRead===true&&u.allPagesActuallyRead===true&&nonempty(r.reviewer)&&r.sourceLessonMarkdownSha256===sourceHashes['lesson.md']&&r.sourceTranscriptMarkdownSha256===sourceHashes['逐字稿.md']&&r.pronunciationRevision===undefined,'inherited original actual-reading review '+key);
  for(const [nr,sr,specHash,srHash,planHash,srPath]of [[v,r,hashes.oldSpec,hashes.oldSourceReview,old.planSha256,a.reviewedNarrationFile],[w,u,hashes.newSpec,hashes.newSourceReview,next.planSha256,b.reviewedNarrationFile]]){
   gate(nr.passed===true&&nr.allPagesReviewed===true&&nr.allPagesActuallyRead===true&&nr.questionAnswerPageBoundariesPreserved===true&&nr.specSha256===specHash&&nr.sourceReviewSha256===srHash&&nr.productionPlanSha256===planHash&&nr.sourceReviewFile===srPath,'raw frozen review bindings '+key);
   gate(Array.isArray(nr.pages)&&eq(nr.pages.map(p=>p.page),a.scopePages)&&Array.isArray(sr.pages)&&eq(sr.pages.map(p=>p.page),a.scopePages),'review ordered coverage '+key);
  }
  gate(Array.isArray(s.segments)&&s.segments.length>0&&t.segments.length===s.segments.length&&v.segmentCount===s.segments.length&&w.segmentCount===t.segments.length,'segment coverage/count '+key);
  const expectedSpec=structuredClone(s),ids=new Set();let lastPage=0;
  for(let i=0;i<s.segments.length;i++){
   const x=s.segments[i],y=t.segments[i];
   gate(typeof x.id==='string'&&/^[A-Za-z0-9_-]+$/.test(x.id)&&!ids.has(x.id)&&a.scopePages.includes(x.page)&&x.page>=lastPage,'unique ordered segment identities '+key);ids.add(x.id);lastPage=x.page;
   gate(nonempty(x.spokenText)&&x.spokenText===x.captionText&&y.spokenText===replace(x.spokenText)&&y.captionText===replace(x.captionText)&&y.spokenText===y.captionText,'exact literal segment and caption replacement '+key+'/'+x.id);
   gate(chars(x.spokenText)<=100&&chars(y.spokenText)>0&&chars(y.spokenText)<=100&&!y.spokenText.includes('圆周率'),'character ceiling/old pronunciation residue '+key+'/'+x.id);
   gate(!/\p{L}/u.test(y.spokenText.replace(/\p{Script=Han}/gu,''))&&!/[\p{N}\p{Sm}°_\\^<>]/u.test(y.spokenText),'new fully normalized Chinese speech '+key+'/'+x.id);
   expectedSpec.segments[i].spokenText=replace(x.spokenText);expectedSpec.segments[i].captionText=replace(x.captionText);maximum=Math.max(maximum,chars(y.spokenText));
  }
  gate(eq(expectedSpec,t),'ID/page/title/source SHA/metadata and original boundaries preserved '+key);
  const changedPages=r.pages.filter(p=>count(p.spokenText)>0).map(p=>p.page),changedSegments=s.segments.filter(p=>count(p.spokenText)>0).map(p=>p.id),wordCount=s.segments.reduce((n,p)=>n+count(p.spokenText),0);
  gate(d.schemaVersion===1&&d.passed===true&&d.allChangedPagesActuallyRead===true&&nonempty(d.reviewer)&&nonempty(d.limitations)&&eq(d.policy,policy)&&d.course===a.course&&d.courseId===a.courseId&&d.lessonNo===a.lessonNo&&eq(d.scopePages,a.scopePages),'human delta approval identity '+key);
  gate(d.oldSpecSha256===hashes.oldSpec&&d.oldSourceReviewSha256===hashes.oldSourceReview&&d.oldNarrationReviewSha256===hashes.oldNarrationReview&&eq(d.changedPages,changedPages)&&eq(d.changedSegments,changedSegments)&&eq(d.pages.map(p=>p.page),a.scopePages),'complete exact delta raw-hash/list bindings '+key);
  const inventory=old.inventory.lessons.find(l=>l.course===a.course&&l.lesson_order===a.lessonNo);
  for(let i=0;i<a.scopePages.length;i++){
   const p=r.pages[i],q=u.pages[i],op=v.pages[i],np=w.pages[i],dp=d.pages[i],original=inventory.pages[i],parts=s.segments.filter(z=>z.page===p.page),newParts=t.segments.filter(z=>z.page===p.page),changed=count(p.spokenText)>0;
   for(const [name,obj]of [['oldPage',p],['newPage',q],['oldFrozenPage',op],['newFrozenPage',np],['deltaPage',dp]])emptyErrors(obj,key+'/'+name+'/'+p.page);
   gate(p.title===original.title&&p.role===original.role&&p.sourceNarrationSha256===original.narration_sha256&&nonempty(p.spokenText)&&Array.isArray(p.changes)&&Array.isArray(p.unresolvedErrors),'page bound to original inventory '+key+'/'+p.page);
   gate(parts.map(z=>z.spokenText).join('')===p.spokenText&&newParts.map(z=>z.spokenText).join('')===q.spokenText&&q.spokenText===replace(p.spokenText)&&parts.reduce((n,z)=>n+count(z.spokenText),0)===count(p.spokenText),'exact full-page joins/no cross-segment pi '+key+'/'+p.page);
   gate(parts.every(z=>z.title===p.title&&z.sourceNarrationSha256===p.sourceNarrationSha256)&&newParts.every(z=>z.title===q.title&&z.sourceNarrationSha256===q.sourceNarrationSha256),'segment title/source narration SHA '+key+'/'+p.page);
   for(const [rp,sp,ss]of [[op,p,parts],[np,q,newParts]])gate(rp.title===sp.title&&rp.role===sp.role&&rp.sourceNarrationSha256===sp.sourceNarrationSha256&&rp.spokenTextSha256===sha(Buffer.from(sp.spokenText))&&rp.completeReviewedTextPreserved===true&&eq(rp.segmentIds,ss.map(z=>z.id))&&eq(rp.changes,sp.changes),'per-page frozen review bindings '+key+'/'+p.page);
   gate(dp.oldSpokenTextSha256===sha(Buffer.from(p.spokenText))&&dp.newSpokenTextSha256===sha(Buffer.from(q.spokenText))&&dp.changed===changed&&dp.allDeltaTextActuallyRead===changed,'delta exact per-page new/old speech hash and actual delta reading '+key+'/'+p.page);
  }
  const provenance={schemaVersion:1,policy:structuredClone(policy),oldRoot,oldProductionPlanSha256:oldPlanSha,oldSpecSha256:hashes.oldSpec,oldSourceReviewSha256:hashes.oldSourceReview,oldNarrationReviewSha256:hashes.oldNarrationReview,deltaReviewFile:files.delta,deltaReviewSha256:hashes.delta,deltaReviewer:d.reviewer,changedPages,changedSegments,occurrences:wordCount,originalFullPageReadingPreserved:true,changedTextDeltaActuallyRead:true,newFullPageRereadClaimed:false,listeningClaimed:false,limitations:'保留旧版本逐页全文实际文本审读；本修订仅对已人工实读批准的圆周率到派的文字差异进行确定性替换，不声称重新全文审读、听审或画面通过。'};
  gate(eq(u.pronunciationRevision,provenance)&&eq(w.pronunciationRevision,provenance),'new review true provenance/no new hearing claim '+key);
  const expectedSource=structuredClone(r);for(const p of expectedSource.pages)p.spokenText=replace(p.spokenText);expectedSource.pronunciationRevision=provenance;gate(eq(expectedSource,u),'old source review other original fields preserved '+key);
  const expectedFrozen=structuredClone(v);expectedFrozen.specSha256=hashes.newSpec;expectedFrozen.sourceReviewSha256=hashes.newSourceReview;expectedFrozen.sourceReviewFile=b.reviewedNarrationFile;expectedFrozen.productionPlanSha256=next.planSha256;expectedFrozen.maximumSegmentCharacters=Math.max(...t.segments.map(z=>chars(z.spokenText)));for(const p of expectedFrozen.pages)p.spokenTextSha256=sha(Buffer.from(u.pages.find(q=>q.page===p.page).spokenText));expectedFrozen.pronunciationRevision=provenance;gate(eq(expectedFrozen,w),'frozen review only required rebinding differs '+key);
  gate(v.maximumSegmentCharacters===Math.max(...s.segments.map(z=>chars(z.spokenText)))&&w.maximumSegmentCharacters<=100,'max segment audit '+key);
  rows.push({courseId:a.courseId,lessonNo:a.lessonNo,pages:a.scopePages.length,segments:s.segments.length,changedPages,changedSegments,occurrences:wordCount,maximumSegmentCharacters:w.maximumSegmentCharacters,sourceHashes,rawInputSha256:hashes,deltaReviewer:d.reviewer,passed:true});
  changedPageCount+=changedPages.length;changedSegmentCount+=changedSegments.length;occurrences+=wordCount;totalSegments+=s.segments.length;totalPages+=a.scopePages.length;
 }
 gate(rows.length===56&&totalPages===1699&&totalSegments===4599&&changedPageCount===150&&changedSegmentCount===193&&occurrences===264&&maximum<=100,'expected independent whole-plan totals');
 gate(await hashFile(old.planFile)===oldPlanSha&&await hashFile(next.planFile)===newPlanSha,'plans did not change during audit');
 for(const f of allInputHashes)gate(await hashFile(f.path)===f.sha256,'input changed during audit '+f.path);
 const report={schemaVersion:1,passed:true,auditType:'independent-read-only-pi-input-audit',auditor:'courses_2ab_pipeline_audit',startedAt,finishedAt:new Date().toISOString(),oldRoot,newRoot,oldPlanSha256:oldPlanSha,newPlanSha256:newPlanSha,policy,totals:{lessons:56,pages:totalPages,segments:totalSegments,changedPages:changedPageCount,changedSegments:changedSegmentCount,replacementOccurrences:occurrences,maximumSegmentCharacters:maximum,currentCoreSourceFilesVerified:56*5},allCurrentFiveSourceHashesPassed:true,exactInventoryBytesPassed:true,exactPlanAllowedChangesPassed:true,allDeltaRawHashAndPerPageBindingsPassed:true,allOriginalSegmentBoundariesPreserved:true,allPageJoinsExact:true,oldPronunciationRemainingInNewSpeech:0,rows,limitations:'独立复核实际文件字节、确定性替换、原先全文文本审读及新增人工delta审读记录的绑定，不代替逐句听审、实际画面检查或ASR差异审读。旧稿本有派的大物1不在本次三门白名单内，未修改。',ownActions:{ttsCalls:0,workersStarted:0,audioArtifactsModified:0,publicWrites:0,sourceOrSpecOrReviewOrPlanModified:0,visualPassesCreated:0,asrPassesCreated:0,voicePassesCreated:0}};
 const out=path.join(newRoot,'audits');try{await fs.mkdir(out);}catch(e){if(e.code!=='EEXIST')throw e;}await checkedFolder(newRoot,out);
 const file=path.join(out,'pi_revision_input_audit_'+new Date().toISOString().replace(/[:.]/g,'-')+'_'+crypto.randomBytes(3).toString('hex')+'.json');
 const output=bytes(report);await fs.writeFile(file,output,{flag:'wx'});
 console.log(JSON.stringify({passed:true,file,sha256:sha(output),totals:report.totals,ttsCalls:0,publicWrites:0}));
 return {report,file};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){gate(process.argv.length===2,'no options; fixed roots only');await auditPiInputs();}

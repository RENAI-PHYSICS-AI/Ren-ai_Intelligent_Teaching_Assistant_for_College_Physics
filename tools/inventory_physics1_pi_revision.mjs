// Read-only original/public inventory; writes only a new immutable private record.
// Explicit effective Physics 1 production map. No 2AB guard is widened.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {createReadStream} from 'node:fs';
const oldRoot=path.resolve('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments');
const newRoot=path.resolve('tmp/physics_teacher_voice_full_dawu1_pi_20261024');
const sourceRoot=path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new/大学物理1和2/大学物理1');
const auditFile=path.join(oldRoot,'final_delivery_audits/audit-2026-10-23T15-36-05-470Z.json');
const expectedAuditSha='2bded1b2e50145d1fd1fdcadb0d0e5e513656263cfee169635f30168e233ab4c';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const hashFile=async file=>{const h=crypto.createHash('sha256');for await(const b of createReadStream(file))h.update(b);return h.digest('hex');};
const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
const require=(condition,message)=>{if(!condition)throw Error('Physics1 pi inventory: '+message);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const revisions={5:'spring_center_20261023',12:'helix_tangent_20261023',13:'cap_recovery_20261023',15:'rod_field_direction_20261023'};
require(await hashFile(auditFile)===expectedAuditSha,'previous independent audit hash differs');
const previous=await read(auditFile);
require(previous.allComplete===true&&previous.totalLessons===16&&previous.publicOutputFilesVerified===80&&path.resolve(previous.root)===oldRoot,'previous final audit identity differs');
const profileFile=path.resolve('tmp/physics_teacher_voice_20261022/voice_profile_approved.json'),profile=await read(profileFile);
require(profile.approvedByUser===true&&profile.mode==='x_vector_only'&&profile.serviceOrigin==='http://192.168.1.237:8001'&&profile.referenceSha256==='ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e'&&await hashFile(profile.referenceFile)===profile.referenceSha256,'approved reference differs');
const lessons=[];
for(let n=1;n<=16;n++){
 const base=path.join(oldRoot,`lesson${String(n).padStart(2,'0')}`),work=revisions[n]?path.join(base,'revisions',revisions[n]):base;
 const prior=previous.lessons.find(l=>l.lessonNo===n);
 require(prior?.status==='verified_published'&&path.resolve(prior.work)===work,'effective work differs from verified map: '+n);
 require((await fs.lstat(work)).isDirectory()&&!(await fs.lstat(work)).isSymbolicLink(),'effective work is not physical');
 const receiptFile=path.join(work,'full_publication_receipt.json'),receipt=await read(receiptFile),specFile=path.join(work,'script.json'),spec=await read(specFile),voiceFile=path.join(work,'voice_state.json'),voice=await read(voiceFile);
 require(receipt.course==='大学物理1'&&receipt.lessonNo===n&&receipt.status==='published'&&receipt.fullLessonVideoComplete===true&&receipt.originalCoursewareUnchanged===true,'invalid original publication: '+n);
 require(spec.course==='大学物理1'&&spec.lessonNo===n&&spec.fullLesson===true&&spec.outputStem===receipt.outputStem&&same(spec.scopePages,receipt.scopePages)&&await hashFile(specFile)===receipt.scriptSha256,'original spec differs: '+n);
 const source=path.dirname(path.resolve(spec.sourceLessonPath));
 require(path.dirname(source)===sourceRoot&&path.basename(source).startsWith(String(n).padStart(2,'0')+'_')&&path.resolve(receipt.target)===path.join(source,'教学视频'),'source/public path escaped Physics1 lesson');
 require(voice.status==='audio_complete'&&voice.specSha===hash(Buffer.from(JSON.stringify(spec)))&&same(voice.profile,profile),'original audio spec/profile differs');
 const sourceHashes={};for(const name of ['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf']){
  const file=path.join(source,name),digest=await hashFile(file);require(digest===receipt.sourceHashes[name],'original courseware drift: '+n+'/'+name);sourceHashes[name]={path:file,sha256:digest};
 }
 const expectedNames=[spec.outputStem+'.mp4',spec.outputStem+'_配音.wav',spec.outputStem+'_字幕.srt',spec.outputStem+'_口播稿.md',spec.outputStem+'_章节时间表.md'].sort();
 require(receipt.files?.length===5&&same(receipt.files.map(f=>path.basename(f.path)).sort(),expectedNames),'wrong five public files');
 for(const file of receipt.files){require(path.dirname(path.resolve(file.path))===path.resolve(receipt.target)&&await hashFile(file.path)===file.sha256&&(await fs.stat(file.path)).size===file.bytes,'published file drift: '+file.path);}
 const affected=[],ids=new Set();let matches=0,lastPage=0;
 for(const segment of spec.segments){
  require(!ids.has(segment.id)&&segment.page>=lastPage&&spec.scopePages.includes(segment.page),'original segment sequence/ID differs');ids.add(segment.id);lastPage=segment.page;
  const entry=voice.segments[segment.id],file=path.join(work,'audio',segment.id+'.wav');
  require(entry?.status==='completed'&&entry.sha256===await hashFile(file)&&entry.inspection.duration>=1&&entry.inspection.duration<40.7,'unusable original audio: '+n+'/'+segment.id);
  const count=(segment.spokenText.match(/圆周率/gu)||[]).length;matches+=count;
  if(count)affected.push({id:segment.id,page:segment.page,occurrences:count,oldSpokenText:segment.spokenText,newSpokenText:segment.spokenText.replaceAll('圆周率','派'),originalAudioSha256:entry.sha256});
 }
 const pageMatches=spec.scopePages.reduce((total,page)=>total+(spec.segments.filter(s=>s.page===page).map(s=>s.spokenText).join('').match(/圆周率/gu)||[]).length,0);
 require(matches===pageMatches,'word crosses old segment boundary: '+n);
 lessons.push({lessonNo:n,title:spec.moduleTitle,baseWork:base,effectiveWork:work,sourceDirectory:source,scopePages:spec.scopePages,sourceHashes,sourceSpec:{path:specFile,sha256:await hashFile(specFile)},sourceVoiceState:{path:voiceFile,sha256:await hashFile(voiceFile)},sourceReceipt:{path:receiptFile,sha256:await hashFile(receiptFile)},originalPublicFiles:receipt.files,segmentCount:spec.segments.length,occurrences:matches,affectedSegmentCount:affected.length,requiresRevision:affected.length>0,affectedSegments:affected});
}
const record={schemaVersion:1,purpose:'User-authorized Physics1 pi pronunciation revision scope, not a new publication or perceptual listening pass',oldRoot,newRoot,sourceRoot,policy:{from:'圆周率',to:'派',spokenName:'pi',changeOriginalCourseware:false},priorFinalAudit:{path:auditFile,sha256:expectedAuditSha},voiceProfile:{path:profileFile,sha256:await hashFile(profileFile),referenceSha256:profile.referenceSha256},totalLessons:16,totalPages:lessons.reduce((n,l)=>n+l.scopePages.length,0),totalSegments:lessons.reduce((n,l)=>n+l.segmentCount,0),affectedLessons:lessons.filter(l=>l.requiresRevision).map(l=>l.lessonNo),affectedSegments:lessons.reduce((n,l)=>n+l.affectedSegmentCount,0),occurrences:lessons.reduce((n,l)=>n+l.occurrences,0),publicFilesVerified:80,originalSourceFilesVerified:80,lessons,remoteCalls:0,publicWrites:0};
await fs.mkdir(newRoot,{recursive:true});const file=path.join(newRoot,'PI_SCOPE_INVENTORY.json'),bytes=Buffer.from(JSON.stringify(record,null,2)+'\n');
try{await fs.writeFile(file,bytes,{flag:'wx'});}catch(e){require(e.code==='EEXIST'&&await hashFile(file)===hash(bytes),'refuse immutable scope overwrite');}
console.log(JSON.stringify({file,sha256:hash(bytes),affectedLessons:record.affectedLessons,affectedSegments:record.affectedSegments,occurrences:record.occurrences,totalPages:record.totalPages,publicFilesVerified:80,originalSourceFilesVerified:80,remoteCalls:0,publicWrites:0}));

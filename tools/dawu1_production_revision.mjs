// Read-only work-directory resolver shared by all three production workers.
// Only the explicitly approved lesson13 recovery pointer is in scope. In
// particular, lesson05 publication/revision pointers are neither read nor changed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inside=(root,file)=>{const r=path.relative(root,file);return r!==''&&!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r);};
function required(condition,message){if(!condition)throw Error('Production revision rejected: '+message);}
function realFileWithin(work,file){
 const stat=fs.lstatSync(file);required(stat.isFile()&&!stat.isSymbolicLink(),'required input is not a regular file: '+file);
 const real=fs.realpathSync(file);required(inside(work,real),'required input escaped revision realpath: '+file);return fs.readFileSync(real);
}

export function inspectDawu1ProductionRevision(root,lessonNo){
 required(Number.isInteger(lessonNo)&&lessonNo>=1&&lessonNo<=16,'invalid lesson number');
 const base=path.resolve(root,`lesson${String(lessonNo).padStart(2,'0')}`);
 if(lessonNo!==13)return {baseWork:base,work:base,revisionApplied:false};
 const pointerFile=path.join(base,'current_production_revision.json');
 let pointerBytes;
 try{
  const st=fs.lstatSync(pointerFile);required(st.isFile()&&!st.isSymbolicLink(),'pointer is not a regular file');
  pointerBytes=fs.readFileSync(pointerFile);
 }catch(e){if(e.code==='ENOENT')return {baseWork:base,work:base,revisionApplied:false};throw e;}
 const pointer=JSON.parse(pointerBytes.toString('utf8'));
 required(pointer.schemaVersion===1&&pointer.course==='大学物理1'&&pointer.lessonNo===13,'pointer identity/schema differs');
 required(pointer.approvedForProduction===true&&pointer.approvedBy==='root','root approval has not been recorded');
 required(typeof pointer.relativeWorkDir==='string'&&/^revisions\/[a-z0-9][a-z0-9_-]*$/.test(pointer.relativeWorkDir),'use one explicit relative revisions/<name> child');
 required(/^[0-9a-f]{64}$/.test(pointer.specSha256||'')&&/^[0-9a-f]{64}$/.test(pointer.reviewSha256||''),'pointer needs raw spec/review SHA-256');
 const rootReal=fs.realpathSync(path.resolve(root)),baseReal=fs.realpathSync(base),work=path.resolve(base,pointer.relativeWorkDir),workReal=fs.realpathSync(work);
 required(inside(rootReal,baseReal)&&inside(baseReal,workReal),'revision realpath escaped the selected course/lesson');
 required(!fs.lstatSync(work).isSymbolicLink()&&fs.statSync(work).isDirectory(),'revision must be a physical directory, not a junction');
 const specBytes=realFileWithin(workReal,path.join(work,'script.json')),reviewBytes=realFileWithin(workReal,path.join(work,'narration_review.json'));
 required(sha(specBytes)===pointer.specSha256&&sha(reviewBytes)===pointer.reviewSha256,'frozen spec or review SHA differs');
 const spec=JSON.parse(specBytes),review=JSON.parse(reviewBytes),baseSpec=json(path.join(base,'script.json'));
 for(const key of ['course','lessonNo','moduleTitle','outputStem','sourceLessonPath','sourceTranscriptPath','scopePages','fullLesson'])required(same(spec[key],baseSpec[key]),'revision changed original lesson metadata: '+key);
 required(spec.course==='大学物理1'&&spec.lessonNo===13&&spec.fullLesson===true,'revision belongs to another course/lesson');
 required(Array.isArray(spec.scopePages)&&spec.scopePages.length>0&&spec.scopePages.every((p,i)=>p===i+1),'full original page sequence is required');
 required(Array.isArray(spec.segments)&&spec.segments.length>0,'missing narration segments');
 const ids=new Set();let last=0;
 for(const s of spec.segments){
  required(typeof s.id==='string'&&/^[A-Za-z0-9_-]+$/.test(s.id)&&!ids.has(s.id),'unsafe/duplicate segment ID');
  required(Number.isInteger(s.page)&&s.page>=last&&spec.scopePages.includes(s.page),'reordered/out-of-scope page');
  required(typeof s.spokenText==='string'&&s.spokenText.trim()&&typeof s.captionText==='string'&&s.captionText.trim(),'empty spoken/caption text');
  required([...s.spokenText.replace(/\s/g,'')].length<=135,'utterance exceeds frozen safety limit');
  ids.add(s.id);last=s.page;
 }
 required(same([...new Set(spec.segments.map(s=>s.page))],spec.scopePages),'revision is missing original pages');
 for(const page of spec.scopePages)for(const key of ['spokenText','captionText'])required(spec.segments.filter(s=>s.page===page).map(s=>s[key]).join('')===baseSpec.segments.filter(s=>s.page===page).map(s=>s[key]).join(''),'revision changed original per-page '+key);
 required(review.passed===true&&review.course===spec.course&&review.lessonNo===13&&same(review.scopePages,spec.scopePages),'structural review does not approve this exact lesson');
 required(review.specSha256===pointer.specSha256&&review.segmentCount===spec.segments.length,'review is not bound to current frozen script');
 required(Array.isArray(review.unresolvedErrors)&&review.unresolvedErrors.length===0&&(!review.errors||review.errors.length===0),'unresolved review errors');
 // Bind the initial checkpoint through the frozen review. The live checkpoint is
 // written by the synthesizer and can be briefly truncated between writes; it is
 // deliberately read only by each worker's existing transient-read guard.
 const initialStateBytes=realFileWithin(workReal,path.join(work,'recovery_baseline','initial_voice_state.json'));
 required(/^[0-9a-f]{64}$/.test(review.initialVoiceCheckpointSha256||'')&&sha(initialStateBytes)===review.initialVoiceCheckpointSha256,'immutable initial checkpoint SHA differs');
 const state=JSON.parse(initialStateBytes);
 const profile=json(path.resolve('tmp/physics_teacher_voice_20261022/voice_profile_approved.json'));
 required(profile.approvedByUser===true&&profile.mode==='x_vector_only'&&profile.serviceOrigin==='http://192.168.1.237:8001','approved local voice profile unavailable');
 required(same(state.profile,profile),'checkpoint switched approved voice profile');
 required(state.specSha===sha(Buffer.from(JSON.stringify(spec))),'voice checkpoint belongs to another frozen script');
 required(state.segments&&Object.keys(state.segments).every(id=>ids.has(id)),'voice checkpoint retained a foreign/replaced segment');
 return {baseWork:base,work,revisionApplied:true,pointerFile,pointerSha256:sha(pointerBytes),specSha256:pointer.specSha256,reviewSha256:pointer.reviewSha256,relativeWorkDir:pointer.relativeWorkDir};
}
export function resolveDawu1LessonWork(root,lessonNo){return inspectDawu1ProductionRevision(root,lessonNo).work;}

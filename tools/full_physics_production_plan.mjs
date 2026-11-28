// Shared, read-only validation for the NEW Physics 2/A/B production. No TTS,
// worker start, publication, source edits, or legacy Physics 1 pointer fallback.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const PRODUCTION_ID='physics-full-2ab-20261024';
export const PUBLIC_ROOT='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
export const PROFILE_PATH=path.resolve('tmp/physics_teacher_voice_20261022/voice_profile_approved.json');
export const REFERENCE_SHA='ed5fa401ef55dece1840b6b99a401fb04c25edf323138b966e012da8f0836e7e';
export const COURSES=[
 {id:'dawu2',course:'大学物理2',lessonCount:16,relativeDirectory:'大学物理1和2/大学物理2'},
 {id:'dawua',course:'大学物理A',lessonCount:20,relativeDirectory:'大学物理A和B/大学物理A'},
 {id:'dawub',course:'大学物理B',lessonCount:20,relativeDirectory:'大学物理A和B/大学物理B'},
];
export const CORE_NAMES=['lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf'];
export const REQUIRED_VIDEO_CHECKS=['h264AndAacTracks','dimensionsAndFps','exactFrameCount','duration','everyPageDecoded','sourcePageAndFooterPreserved','captionsFitAndMatch','allEmbeddedMoviesActuallyDynamic','sourceIntegrity','pageTransitionsWithinOneFrame','approvedNarrationTrack'];
export const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const requireCondition=(c,m)=>{if(!c)throw Error('Production gate: '+m);};
export const hashFile=async p=>{const h=crypto.createHash('sha256');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');};
export const readJson=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export function inside(base,p){const r=path.relative(path.resolve(base),path.resolve(p));return !!r&&r!=='..'&&!r.startsWith('..'+path.sep)&&!path.isAbsolute(r);}
const absolute=p=>typeof p==='string'&&p===p.trim()&&!/[\u0000-\u001f]/u.test(p)&&path.isAbsolute(p);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const validSha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const seq=pages=>Array.isArray(pages)&&pages.length>0&&pages.every((p,i)=>p===i+1);
const nonempty=s=>typeof s==='string'&&!!s.trim();
const safeStem=s=>nonempty(s)&&s===s.trim()&&!s.includes('..')&&!/[<>:"/\\|?*\u0000-\u001f]/u.test(s)&&!/[. ]$/.test(s)&&!/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(s);

export function validatePlanShape(plan,root){
 requireCondition(plan.schemaVersion===1&&plan.productionId===PRODUCTION_ID,'unexpected plan identity/schema');
 requireCondition(at(plan.publicRoot,PUBLIC_ROOT),'public root differs from the exact authorized directory');
 requireCondition(plan.maxUtteranceCharacters===100,'the new 100-character utterance ceiling is mandatory');
 requireCondition(same(plan.courseOrder,COURSES.map(c=>c.id)),'course order must be 2, A, B; Physics 1 is excluded');
 requireCondition(Array.isArray(plan.courses)&&plan.courses.length===3,'expected exactly three courses');
 requireCondition(plan.inventory&&at(plan.inventory.path,path.join(root,'course_inventory.json'))&&validSha(plan.inventory.sha256),'inventory path/hash invalid');
 const vp=plan.voiceProfile;
 requireCondition(vp&&at(vp.path,PROFILE_PATH)&&validSha(vp.sha256)&&absolute(vp.referenceFile)&&vp.referenceSha256===REFERENCE_SHA,'approved profile/reference binding invalid');
 requireCondition(vp.serviceOrigin==='http://192.168.1.237:8001'&&vp.model==='Qwen3-TTS-12Hz-1.7B-Base'&&vp.mode==='x_vector_only'&&vp.use_xvec===true,'approved LAN-only Base x-vector voice changed');
 for(let i=0;i<COURSES.length;i++){
  const c=plan.courses[i],e=COURSES[i];
  requireCondition(c.id===e.id&&c.course===e.course&&c.lessonCount===e.lessonCount,'course identity/count differs');
  requireCondition(at(c.sourceDirectory,path.join(PUBLIC_ROOT,e.relativeDirectory))&&at(c.workDirectory,path.join(root,e.id)),'course source/work directory differs');
 }
 requireCondition(Array.isArray(plan.lessons)&&plan.lessons.length===56,'expected exactly 56 lessons');
 let offset=0;
 for(const c of COURSES)for(let n=1;n<=c.lessonCount;n++){
  const l=plan.lessons[offset],stem=`lesson${String(n).padStart(2,'0')}`;
  requireCondition(l.globalOrder===offset+1&&l.courseId===c.id&&l.course===c.course&&l.lessonNo===n&&nonempty(l.title),'lesson order/identity/title differs');
  requireCondition(absolute(l.sourceDirectory)&&path.dirname(path.resolve(l.sourceDirectory))===path.resolve(PUBLIC_ROOT,c.relativeDirectory)&&path.basename(l.sourceDirectory).startsWith(String(n).padStart(2,'0')+'_'),'source lesson escaped exact course');
  requireCondition(at(l.workDirectory,path.join(root,c.id,stem))&&seq(l.scopePages),'lesson work/page sequence differs');
  requireCondition(at(l.reviewedNarrationFile,path.join(root,'reviewed_narration',c.id,stem+'.json')),'source review must use this exact course/lesson file');
  requireCondition(l.sourceHashes&&same(Object.keys(l.sourceHashes).sort(),CORE_NAMES.slice().sort()),'all and only five core source hashes required');
  for(const name of CORE_NAMES)requireCondition(at(l.sourceHashes[name]?.path,path.join(l.sourceDirectory,name))&&validSha(l.sourceHashes[name]?.sha256),'invalid exact source baseline: '+name);
  offset++;
 }
 return plan;
}

export async function loadProductionPlan(root){
 root=path.resolve(root);
 const rootReal=await fs.realpath(root),planFile=path.join(root,'production_plan.json');
 const stat=await fs.lstat(planFile);
 requireCondition(stat.isFile()&&!stat.isSymbolicLink()&&inside(rootReal,await fs.realpath(planFile)),'plan must be an in-root regular file');
 const bytes=await fs.readFile(planFile),plan=validatePlanShape(JSON.parse(bytes),root);
 requireCondition(await hashFile(plan.inventory.path)===plan.inventory.sha256,'inventory changed');
 const inventory=await readJson(plan.inventory.path);
 for(const l of plan.lessons){
  const rows=inventory.lessons?.filter(x=>x.course===l.course&&x.lesson_order===l.lessonNo);
  requireCondition(rows?.length===1,'missing/duplicate inventory identity');
  const r=rows[0];
  requireCondition(at(r.directory,l.sourceDirectory)&&r.title===l.title&&r.actual_markdown_slide_count===l.scopePages.length&&r.pages?.length===l.scopePages.length,'inventory lesson/page identity differs');
 }
 const profileBytes=await fs.readFile(plan.voiceProfile.path),profile=JSON.parse(profileBytes);
 requireCondition(sha(profileBytes)===plan.voiceProfile.sha256,'approved profile JSON changed');
 for(const key of ['referenceFile','referenceSha256','serviceOrigin','model','mode','use_xvec'])requireCondition(profile[key]===plan.voiceProfile[key],'approved profile differs: '+key);
 requireCondition(profile.approvedByUser===true&&profile.referenceText===''&&await hashFile(profile.referenceFile)===REFERENCE_SHA,'user-approved reference is unavailable or changed');
 return {root,rootReal,planFile,plan,planSha256:sha(bytes),inventory,profile};
}

export async function assertPlanUnchanged(context){requireCondition(await hashFile(context.planFile)===context.planSha256,'plan drift after worker start; use a separately reviewed production, never rebind live checkpoints');}
export function validateStateBinding(state,context,phase){
 requireCondition(state.schemaVersion===1&&state.productionId===PRODUCTION_ID&&state.planSha256===context.planSha256&&state.phase===phase&&at(state.root,context.root),'saved state/lock belongs to another plan, phase, or root');
}
export function savedOwnerIsAlive(record,isAlive){
 for(const key of ['pid','activeChildPid'])if(record?.[key]!==undefined&&record[key]!==null){
  requireCondition(Number.isInteger(record[key])&&record[key]>0,'invalid '+key+' in saved ownership record');
  if(isAlive(record[key]))return {alive:true,key,pid:record[key]};
 }
 return {alive:false};
}
async function privateFile(context,file){
 const st=await fs.lstat(file);requireCondition(st.isFile()&&!st.isSymbolicLink()&&inside(context.rootReal,await fs.realpath(file)),'private file escaped production root: '+file);
 return fs.readFile(file);
}
async function physicalWork(context,l){
 const s=await fs.lstat(l.workDirectory);requireCondition(s.isDirectory()&&!s.isSymbolicLink()&&inside(context.rootReal,await fs.realpath(l.workDirectory)),'work must be physical inside this production');
 for(const name of ['current_production_revision.json','current_full_video_revision.json']){
  try{await fs.lstat(path.join(l.workDirectory,name));throw Error('Unapproved production/publication revision pointer: '+name);}catch(e){if(e.code!=='ENOENT')throw e;}
 }
}

export function validateNarrationBundle(context,l,specBytes,reviewBytes,sourceReviewBytes){
 const spec=JSON.parse(specBytes),review=JSON.parse(reviewBytes),source=JSON.parse(sourceReviewBytes);
 for(const r of [spec,review,source])requireCondition(r.course===l.course&&r.courseId===l.courseId&&r.lessonNo===l.lessonNo&&same(r.scopePages,l.scopePages),'script/review course/lesson/page identity differs');
 requireCondition(spec.fullLesson===true&&spec.moduleTitle===l.title&&safeStem(spec.outputStem)&&at(spec.sourceLessonPath,path.join(l.sourceDirectory,'lesson.md'))&&at(spec.sourceTranscriptPath,path.join(l.sourceDirectory,'逐字稿.md')),'full-lesson script metadata differs');
 requireCondition(review.passed===true&&review.allPagesReviewed===true&&review.specSha256===sha(specBytes)&&review.sourceReviewSha256===sha(sourceReviewBytes)&&Array.isArray(review.unresolvedErrors)&&!review.unresolvedErrors.length&&(!review.errors||!review.errors.length),'frozen script review not passed or not hash-bound');
 requireCondition(source.schemaVersion===1&&source.passed===true&&source.allPagesActuallyRead===true&&nonempty(source.reviewer)&&source.sourceLessonMarkdownSha256===l.sourceHashes['lesson.md'].sha256&&source.sourceTranscriptMarkdownSha256===l.sourceHashes['逐字稿.md'].sha256,'actual source review missing or not source-bound');
 requireCondition(!source.errors?.length&&!source.unresolvedErrors?.length,'unresolved top-level actual source review');
 requireCondition(Array.isArray(source.pages)&&same(source.pages.map(p=>p.page),l.scopePages),'source review lacks ordered all-page coverage');
 const inventory=context.inventory.lessons.find(x=>x.course===l.course&&x.lesson_order===l.lessonNo);
 for(const [i,p]of source.pages.entries()){
  const original=inventory.pages[i];
  requireCondition(p.passed!==false&&p.title===original.title&&p.role===original.role&&p.sourceNarrationSha256===original.narration_sha256&&nonempty(p.spokenText)&&Array.isArray(p.changes)&&Array.isArray(p.unresolvedErrors)&&!p.unresolvedErrors.length,'page review not bound or unresolved: '+p.page);
 }
 requireCondition(Array.isArray(spec.segments)&&spec.segments.length>0&&review.segmentCount===spec.segments.length,'empty or unreviewed segment count');
 const ids=new Set();let previousPage=0;
 for(const s of spec.segments){
  requireCondition(typeof s.id==='string'&&/^[A-Za-z0-9_-]+$/.test(s.id)&&!ids.has(s.id),'unsafe/duplicate segment ID');
  requireCondition(l.scopePages.includes(s.page)&&s.page>=previousPage&&nonempty(s.spokenText)&&nonempty(s.captionText)&&nonempty(s.title),'out-of-order/incomplete narration segment');
  requireCondition(s.captionText===s.spokenText&&s.sourceNarrationSha256===source.pages[s.page-1].sourceNarrationSha256,'segment caption/source narrative binding differs');
  requireCondition([...s.spokenText.replace(/\s/g,'')].length<=context.plan.maxUtteranceCharacters,'utterance exceeds new frozen 100-character ceiling');
  ids.add(s.id);previousPage=s.page;
 }
 requireCondition(same([...new Set(spec.segments.map(s=>s.page))],l.scopePages),'segments omit original pages');
 for(const p of source.pages){
  const parts=spec.segments.filter(s=>s.page===p.page);
  requireCondition(parts.map(s=>s.spokenText).join('')===p.spokenText,'segmentation changed reviewed per-page speech');
  requireCondition(parts.every(s=>s.title===p.title),'segment title differs from reviewed page');
 }
 return {spec,review,source,specSha256:sha(specBytes),sourceReviewSha256:sha(sourceReviewBytes)};
}

export async function lessonNarrationReadiness(context,l){
 await assertPlanUnchanged(context);
 const names=[path.join(l.workDirectory,'script.json'),path.join(l.workDirectory,'narration_review.json'),l.reviewedNarrationFile];
 for(const file of names)try{await fs.access(file);}catch(e){if(e.code==='ENOENT')return {ready:false,reason:'waiting_for_frozen_script_and_actual_page_review',missing:file};throw e;}
 await physicalWork(context,l);
 const bundle=validateNarrationBundle(context,l,...await Promise.all(names.map(f=>privateFile(context,f))));
 const realPublic=await fs.realpath(PUBLIC_ROOT),realLesson=await fs.realpath(l.sourceDirectory);
 requireCondition(inside(realPublic,realLesson),'resolved original lesson escaped public root');
 for(const name of CORE_NAMES){requireCondition(path.dirname(await fs.realpath(l.sourceHashes[name].path))===realLesson,'resolved core source escaped exact original lesson');requireCondition(await hashFile(l.sourceHashes[name].path)===l.sourceHashes[name].sha256,'original courseware changed: '+name);}
 const markdown=await fs.readFile(l.sourceHashes['lesson.md'].path,'utf8');
 requireCondition(same([...markdown.matchAll(/<!--\s*slide:\s*(\d+)\s*;/g)].map(m=>Number(m[1])),l.scopePages),'actual Markdown pages differ');
 return {ready:true,...bundle};
}

export async function verifyCompleteVoice(context,l,spec){
 let voice;try{voice=await readJson(path.join(l.workDirectory,'voice_state.json'));}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return {ready:false,reason:e.code==='ENOENT'?'voice_state_missing':'voice_state_being_written'};throw e;}
 if(voice.status!=='audio_complete')return {ready:false,reason:'audio_not_complete',voiceStatus:voice.status};
 requireCondition(voice.specSha===sha(Buffer.from(JSON.stringify(spec)))&&same(voice.profile,context.profile),'voice checkpoint spec/profile binding differs');
 requireCondition(Object.keys(voice.segments||{}).every(id=>spec.segments.some(s=>s.id===id)),'voice state contains foreign segment');
 for(const s of spec.segments){
  const e=voice.segments[s.id],file=path.join(l.workDirectory,'audio',s.id+'.wav');
  requireCondition(e?.status==='completed'&&validSha(e.sha256)&&await hashFile(file)===e.sha256,'incomplete or changed WAV: '+s.id);
  requireCondition(Number.isFinite(e.inspection?.duration)&&e.inspection.duration>=1&&e.inspection.duration<40.7&&e.inspection.format===1&&e.inspection.channels===1&&e.inspection.sampleRate===24000&&e.inspection.bits===16,'unusable/capped WAV: '+s.id);
 }
 return {ready:true,voice};
}

export async function verifyVideoInputs(context,l,spec){
 for(const name of ['timeline.json','captions.json','narration.wav','source_hashes.json','media_manifest.json'])try{await fs.access(path.join(l.workDirectory,name));}catch(e){if(e.code==='ENOENT')return {ready:false,reason:'waiting_for_video_inputs',missing:name};throw e;}
 const timeline=await readJson(path.join(l.workDirectory,'timeline.json')),captions=await readJson(path.join(l.workDirectory,'captions.json')),baseline=await readJson(path.join(l.workDirectory,'source_hashes.json'));
 requireCondition(timeline.course===l.course&&timeline.lessonNo===l.lessonNo&&timeline.segments?.length===spec.segments.length&&captions.cues?.length>0,'timeline/caption identity or coverage differs');
 for(let i=0;i<spec.segments.length;i++)for(const key of ['id','page','title','spokenText','captionText'])requireCondition(spec.segments[i][key]===timeline.segments[i][key],'timeline differs from frozen script: '+key);
 requireCondition(await hashFile(path.join(l.workDirectory,'narration.wav'))===timeline.combinedAudioSha256,'combined narration changed');
 for(const name of CORE_NAMES)requireCondition(at(baseline[name]?.path,l.sourceHashes[name].path)&&baseline[name].sha256===l.sourceHashes[name].sha256,'video input source baseline differs: '+name);
 const slides=path.join(l.workDirectory,'slides'),st=await fs.lstat(slides);
 requireCondition(st.isDirectory()&&!st.isSymbolicLink()&&inside(context.rootReal,await fs.realpath(slides)),'slides must be physical, not a legacy junction');
 for(const p of l.scopePages){
  const file=path.join(slides,`page-${String(p).padStart(3,'0')}.png`),b=await privateFile(context,file);
  requireCondition(b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR'&&b.readUInt32BE(16)===1920&&b.readUInt32BE(20)===1080,'invalid full-size source PNG: '+p);
 }
 const manifest=await readJson(path.join(l.workDirectory,'media_manifest.json'));
 for(const m of manifest.media||[]){requireCondition(l.scopePages.includes(m.page)&&absolute(m.file)&&validSha(m.sourceSha256)&&await hashFile(m.file)===m.sourceSha256,'physical-media source changed');}
 return {ready:true,timeline,captions};
}

export async function assertExactPrivateFile(context,given,expected){
 requireCondition(absolute(given)&&path.basename(given)===path.basename(expected),'unexpected private file basename/path');
 const st=await fs.lstat(given),expectedStat=await fs.lstat(expected);
 requireCondition(st.isFile()&&!st.isSymbolicLink()&&expectedStat.isFile()&&!expectedStat.isSymbolicLink(),'private ASR input/result must be a regular file');
 const real=await fs.realpath(given),expectedReal=await fs.realpath(expected);
 requireCondition(real===expectedReal&&inside(context.rootReal,real),'private ASR file realpath escaped exact expected identity');
 return real;
}

export async function verifyAsrReport(context,l,spec){
 const dir=path.join(l.workDirectory,'local_asr'),file=path.join(dir,'local_asr_report.json'),r=await readJson(file),cfile=path.join(dir,'review_candidates.json'),c=await readJson(cfile),ids=spec.segments.map(s=>s.id);
 await physicalWork(context,l);
 for(const folder of [dir,path.join(l.workDirectory,'audio')]){const st=await fs.lstat(folder);requireCondition(st.isDirectory()&&!st.isSymbolicLink()&&path.dirname(await fs.realpath(folder))===await fs.realpath(l.workDirectory),'ASR result/audio directory is not this exact physical lesson child');}
 await assertExactPrivateFile(context,r.spec_path,path.join(l.workDirectory,'script.json'));
 requireCondition(r.lesson===l.lessonNo&&r.complete_for_frozen_spec===true&&Array.isArray(r.missing_segment_ids)&&!r.missing_segment_ids.length&&r.spec_sha256===await hashFile(path.join(l.workDirectory,'script.json'))&&r.source_audio_and_frozen_spec_unchanged===true,'ASR does not cover exact frozen lesson');
 requireCondition(r.tested_segments===ids.length&&r.completed_wav_segments===ids.length&&r.expected_frozen_spec_segments===ids.length&&Array.isArray(r.segment_results)&&r.segment_results.length===ids.length,'ASR segment count differs');
 requireCondition(r.supports_chinese_verified===true&&r.is_multilingual===true&&r.audio_uploaded===false&&r.remote_tts_calls===0&&Array.isArray(r.blocked_network_attempts)&&!r.blocked_network_attempts.length,'ASR is not complete offline Chinese screening');
 requireCondition(Number.isInteger(r.candidate_count)&&r.candidate_count>=0&&r.candidate_count<=ids.length&&c.lesson===l.lessonNo&&c.candidate_count===r.candidate_count&&c.candidates?.length===r.candidate_count,'ASR candidate report differs');
 const seen=[];
 for(let i=0;i<ids.length;i++){
  const resultFile=r.segment_results[i];
  await assertExactPrivateFile(context,resultFile,path.join(dir,ids[i]+'.json'));
  const d=JSON.parse(await privateFile(context,resultFile)),s=spec.segments[i];
  await assertExactPrivateFile(context,d.audio_path,path.join(l.workDirectory,'audio',s.id+'.wav'));
  requireCondition(d.segment_id===s.id&&d.page===s.page&&d.expected_text===s.spokenText&&d.audio_sha256===await hashFile(d.audio_path)&&d.audio_uploaded===false&&d.network_blocked_during_inference===true,'ASR result belongs to different speech/WAV');
  seen.push(d.segment_id);
 }
 requireCondition(same(seen,ids),'ASR ordered IDs differ');
 const candidates=c.candidates.map(x=>x.segment_id);
 requireCondition(new Set(candidates).size===candidates.length&&candidates.every(id=>ids.includes(id)),'foreign/duplicate ASR candidates');
 return {report:file,reportSha256:await hashFile(file),candidatesFile:cfile,candidatesSha256:await hashFile(cfile),testedSegments:ids.length,candidateCount:r.candidate_count,candidateSegmentIds:candidates,pronunciationVerified:false,candidatesNeedIndependentReview:r.candidate_count>0};
}

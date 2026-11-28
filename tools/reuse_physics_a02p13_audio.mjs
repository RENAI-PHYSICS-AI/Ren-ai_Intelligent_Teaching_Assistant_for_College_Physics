// A02/p13 additive amendment: local completed-WAV copying only. No TTS,
// subprocess, event recovery, network request, model load or publication.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,CORE_NAMES,sha,same,inside,validateNarrationBundle} from './full_physics_production_plan.mjs';
import {inspectCompletedAudio,migrateTimeline,migrateCaptions} from './reuse_physics_layout_audio.mjs';

export const PI_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const BASE_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const NEW_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
export const AMENDMENT_ID='physics-layout-a02-p013-20261025';
export const BASE_PLAN_SHA='5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09';
export const NEW_PLAN_SHA='7d57824def6495d0fc8fa4955519821b6b19801dd2b2528c3af6d20e3261f177';
export const MANIFEST_SHA='8c31fef5cb89560c6640abd9e9a47f6decb9adb8eeb219bd66dbc377fcccc0e5';
export const SELECTION_SHA='46d12cd6b1766982ba5c524111764198119840c227fcda3586c1af3ff471561d';
export const BASE_PDF_SHA='0fffdfc109f0a03bf263dfac5e0fb7873ab127c0e0e75861361559a37079e01d';
export const FUTURE_PDF_SHA='8b4ed404a658eb006874c17c9ebcccd30340d8817f759744f9a70428cd75f236';
export const BASE_AUDIO_RECEIPT_SHA='ffae18b03abf7a911b3fada73aeab484a2a5ff4420d2c66092f0e9a7156f8b88';
export const BASE_VOICE_SHA='ec2a319bfc0d085c837f4b27e288eea7fe396efdb22b2db38f8aa2f6d6120702';
export const RAW_SPEC_SHA='53ec8e45cf06b20f8281868db0bf1358d3ecc2f1e6e9d6515ba109e26be52cbd';
export const RECEIPT_NAME='audio_amendment_reuse_receipt.json';
export const OPERATION_NAME='audio_amendment_import_operation.json';
export const LOCK_NAME='.a02p13_audio_import.lock';
const SELF=fileURLToPath(import.meta.url);
export const DEPENDENCIES=Object.freeze({
 'prepare_physics_a02p13_amendment.mjs':'ec2f04b44a3a85d7015c80f9987d2f33f7669b68fcd4e9673b983d6b99c55791',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04',
 'align_physics_lesson_captions.mjs':'28996552cd7477b97c04ae144a02a9e67e40e7934f3596209370c3b2c45b5590',
});
export const jsonBytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const canonical=o=>sha(Buffer.from(JSON.stringify(o)));
const need=(v,m)=>{if(!v)throw Error('A02/p13 local audio import rejected: '+m);};
const hash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/u.test(h);
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const baseWork=path.join(BASE_ROOT,'dawua','lesson02'),newWork=path.join(NEW_ROOT,'dawua','lesson02');
const ref=(p,h,b)=>({path:p,sha256:h,...(b===undefined?{}:{bytes:b})});
const validTime=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
const relativeNames=['audio_amendment_source_voice_state.json','audio_amendment_source_timeline.json','audio_amendment_source_captions.json','narration.wav','timeline.json','captions.json','字幕.srt','voice_state.json'];

// Pure fixed-identity check; production first reloads the pinned real loader.
export function validateA02AudioContext(revision,baseline){
 const {baseRevision:b,newContext:n,baseLesson:o,lesson:l,manifest:m}=revision||{};
 need(at(b?.newContext?.root,BASE_ROOT)&&at(n?.root,NEW_ROOT)&&b.newContext.planSha256===BASE_PLAN_SHA&&n.planSha256===NEW_PLAN_SHA,'fixed roots/plan SHA differ');
 need(revision.manifestSha256===MANIFEST_SHA&&revision.selectionSha256===SELECTION_SHA,'fixed manifest/selection SHA differ');
 need(o?.courseId==='dawua'&&o.lessonNo===2&&l?.courseId==='dawua'&&l.lessonNo===2&&o.course==='大学物理A'&&l.course===o.course&&same(o.scopePages,Array.from({length:34},(_,i)=>i+1)),'only complete 34-page A02 eligible');
 need(same(b.newContext.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===2),[o])&&same(n.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===2),[l]),'not exact frozen plan members');
 need(at(o.workDirectory,baseWork)&&at(l.workDirectory,newWork),'work root differs');
 const expected=structuredClone(o);expected.workDirectory=l.workDirectory;expected.reviewedNarrationFile=l.reviewedNarrationFile;expected.sourceHashes['lesson.pdf'].sha256=FUTURE_PDF_SHA;
 need(same(expected,l)&&o.sourceHashes['lesson.pdf'].sha256===BASE_PDF_SHA,'lesson changed beyond work/review paths and PDF hash');
 need(at(o.reviewedNarrationFile,path.join(BASE_ROOT,'reviewed_narration/dawua/lesson02.json'))&&at(l.reviewedNarrationFile,path.join(NEW_ROOT,'reviewed_narration/dawua/lesson02.json')),'source-review path differs');
 need(n.plan.productionId===PRODUCTION_ID&&b.newContext.plan.productionId===PRODUCTION_ID&&same(n.profile,b.newContext.profile)&&same(n.plan.voiceProfile,b.newContext.plan.voiceProfile),'approved voice/profile differs');
 need(at(n.plan.voiceProfile.path,PROFILE_PATH)&&n.plan.voiceProfile.referenceSha256===REFERENCE_SHA&&n.plan.voiceProfile.sha256==='4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1','approved voice pin differs');
 const a=n.plan.layoutAmendment;
 need(a?.schemaVersion===1&&a.kind==='a02-p013-additive-pdf-layout-only'&&a.amendmentId===AMENDMENT_ID&&at(a.baseRoot,BASE_ROOT)&&a.basePlanSha256===BASE_PLAN_SHA&&a.scriptBytesUnchanged===true&&a.audioMode==='independent_identical_byte_import_only_no_tts_authorized'&&same(a.changedCoreNames,['lesson.pdf'])&&same(a.onlyInitializedLessons,['dawua-02']),'not the approved additive plan');
 need(m?.amendmentId===AMENDMENT_ID&&m.courseId==='dawua'&&m.lessonNo===2&&same(m.baselineSourceHashes,o.sourceHashes)&&same(m.futureSourceHashes,l.sourceHashes)&&same(m.deltaTargetPages,[13])&&same(m.carriedForwardTargets,[28])&&same(m.actualVisualResolutionTargets,[13,28]),'manifest baseline/future/scope differs');
 for(const k of CORE_NAMES)need(at(l.sourceHashes[k].path,o.sourceHashes[k].path),'source path changed');
 need(baseline?.ready===true&&baseline.currentStatus==='amended'&&baseline.materialOnly!==true&&hash(baseline.receiptSha256)&&baseline.receipt?.kind==='a02-p013-amendment-source-commit'&&baseline.receipt.committed===true&&baseline.receipt.actualCanonicalPdfSha256===FUTURE_PDF_SHA,'actual committed future PDF receipt required; init/material readiness is insufficient');
 return true;
}

// No caller-supplied loader/callback can grant production readiness.
export async function loadCommittedA02AudioContext(){
 for(const [name,h]of Object.entries(DEPENDENCIES)){need(hash(h),'dependency pin not frozen: '+name);need(sha(await fs.readFile(path.join(path.dirname(SELF),name)))===h,'frozen dependency drift: '+name);}
 const guard=await import('./prepare_physics_a02p13_amendment.mjs');
 const revision=await guard.loadA02Amendment(NEW_ROOT),baseline=await guard.verifyA02AmendmentBaseline(revision,{requireCommitted:true});
 validateA02AudioContext(revision,baseline);return {revision,baseline};
}

// Ledger accepts only fixed production aliases and the two approved voice files.
// Exact realpath mapping plus every physical parent disallows hidden junctions.
export async function createA02AudioLedger(revision){
 const contexts=[revision.baseRevision.oldContext,revision.baseRevision.newContext,revision.newContext];
 for(const c of contexts)need(at(c.rootReal,await fs.realpath(c.root)),'loaded root physical identity differs');
 const files=new Map();
 async function read(file,purpose,expected){
  need(typeof file==='string'&&path.isAbsolute(file)&&!/[\u0000-\u001f]/u.test(file),'invalid input path');
  const c=contexts.find(c=>inside(c.root,file)||inside(c.rootReal,file));
  const external=at(file,PROFILE_PATH)||at(file,revision.newContext.profile.referenceFile);
  need(c||external,'input escaped fixed roots/approved reference');
  const st=await fs.lstat(file),real=await fs.realpath(file);need(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'input must be independent regular file: '+file);
  if(c){const logical=inside(c.root,file)?c.root:c.rootReal;need(at(real,path.join(c.rootReal,path.relative(logical,file))),'input physical alias escaped');let p=c.rootReal;for(const k of path.relative(c.rootReal,real).split(path.sep).slice(0,-1)){p=path.join(p,k);const s=await fs.lstat(p);need(s.isDirectory()&&!s.isSymbolicLink(),'input parent junction');}}
  const data=await fs.readFile(file),h=sha(data);if(expected!==undefined)need(hash(expected)&&h===expected,'input SHA differs: '+file);
  const prior=files.get(file);if(prior)need(prior.sha256===h&&prior.realPath===real&&prior.bytes===data.length,'input changed during inspection');
  files.set(file,{path:file,realPath:real,sha256:h,bytes:data.length,purpose:prior?.purpose||purpose});return data;
 }
 async function finish(){for(const r of files.values()){const s=await fs.lstat(r.path);need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&at(await fs.realpath(r.path),r.realPath)&&sha(await fs.readFile(r.path))===r.sha256,'input changed after inspection: '+r.path);}return [...files.values()].sort((a,b)=>a.path.localeCompare(b.path));}
 return {read,finish};
}

export function validateA02RawAudio({oldSpec,newSpec,voice,profile,lesson}){
 need(oldSpec.equals(newSpec)&&sha(oldSpec)===RAW_SPEC_SHA,'raw A02 script drift');const spec=JSON.parse(oldSpec);
 need(spec.fullLesson===true&&spec.courseId==='dawua'&&spec.course==='大学物理A'&&spec.lessonNo===2&&same(spec.scopePages,lesson.scopePages)&&spec.segments?.length===92,'requires fixed complete A02 92 segments');
 need(voice?.status==='audio_complete'&&voice.specSha===canonical(spec)&&same(voice.profile,profile),'completed canonical voice/profile differs');
 need(new Set(spec.segments.map(s=>s.id)).size===92&&same(Object.keys(voice.segments||{}).sort(),spec.segments.map(s=>s.id).sort()),'foreign/missing/duplicate IDs');
 return spec;
}

export async function inspectA02AudioBundle(revision,baseline){
 validateA02AudioContext(revision,baseline);const ledger=await createA02AudioLedger(revision),read=ledger.read;
 const {baseRevision:b,newContext:n,baseLesson:o,lesson:l}=revision;
 for(const c of [b.oldContext,b.newContext,n]){await read(c.planFile,'frozen-plan',c.planSha256);await read(c.plan.inventory.path,'frozen-inventory',c.plan.inventory.sha256);}
 await read(PROFILE_PATH,'approved-profile',n.plan.voiceProfile.sha256);await read(n.profile.referenceFile,'approved-reference',REFERENCE_SHA);
 await read(path.join(NEW_ROOT,'amendment_manifest.json'),'amendment-manifest',MANIFEST_SHA);await read(path.join(NEW_ROOT,'release_selection.json'),'fixed-release-selection',SELECTION_SHA);
 await read(revision.manifest.sourceCommitReceiptFile,'actual-source-commit',baseline.receiptSha256);
 const oldSpec=await read(path.join(baseWork,'script.json'),'base-raw-script',RAW_SPEC_SHA),newSpec=await read(path.join(newWork,'script.json'),'new-identical-raw-script',RAW_SPEC_SHA);
 const oldReview=await read(path.join(baseWork,'narration_review.json'),'base-raw-narration-review'),oldSource=await read(o.reviewedNarrationFile,'base-raw-source-review');
 const newReview=await read(path.join(newWork,'narration_review.json'),'new-identical-narration-review',sha(oldReview)),newSource=await read(l.reviewedNarrationFile,'new-identical-source-review',sha(oldSource));
 need(oldReview.equals(newReview)&&oldSource.equals(newSource),'raw review bytes changed');
 validateNarrationBundle(b.newContext,o,oldSpec,oldReview,oldSource);validateNarrationBundle(n,l,newSpec,newReview,newSource);
 const voiceBytes=await read(path.join(baseWork,'voice_state.json'),'base-completed-imported-voice',BASE_VOICE_SHA),voice=JSON.parse(voiceBytes),spec=validateA02RawAudio({oldSpec,newSpec,voice,profile:n.profile,lesson:l});
 const oldReceiptBytes=await read(path.join(baseWork,'audio_reuse_receipt.json'),'base-exact-local-audio-import-receipt',BASE_AUDIO_RECEIPT_SHA),oldReceipt=JSON.parse(oldReceiptBytes);
 need(oldReceipt.schemaVersion===1&&oldReceipt.kind==='layout_audio_byte_exact_local_import'&&oldReceipt.productionId===PRODUCTION_ID&&oldReceipt.courseId==='dawua'&&oldReceipt.lessonNo===2&&at(oldReceipt.oldRoot,PI_ROOT)&&at(oldReceipt.newRoot,BASE_ROOT)&&oldReceipt.newPlanSha256===BASE_PLAN_SHA&&oldReceipt.oldPlanSha256===b.oldContext.planSha256&&oldReceipt.scriptSha256===RAW_SPEC_SHA&&oldReceipt.newVoiceStateSha256===sha(voiceBytes)&&oldReceipt.remoteTtsCalls===0&&oldReceipt.newRequestsSubmitted===0&&oldReceipt.noNewInference===true&&oldReceipt.noNewListening===true&&oldReceipt.combinedAudioAndSrtByteIdentical===true&&same(oldReceipt.segmentIds,spec.segments.map(s=>s.id)),'base local audio receipt differs');
 for(const r of [...oldReceipt.sourceInputs,...oldReceipt.outputs]){const data=await read(r.path,'base-import-original-evidence',r.sha256);if(r.bytes!==undefined)need(data.length===r.bytes,'base receipt byte size differs');}
 const rows=[];for(const s of spec.segments){const file=path.join(baseWork,'audio',s.id+'.wav'),entry=voice.segments[s.id];need(at(entry.audioPath,file),'base audio path differs');const buffer=await read(file,'source-completed-WAV',entry.sha256);rows.push({id:s.id,buffer,entry,...inspectCompletedAudio(buffer,s,entry)});}
 const timelineBytes=await read(path.join(baseWork,'timeline.json'),'source-timeline'),combinedBytes=await read(path.join(baseWork,'narration.wav'),'source-combined-WAV');
 const newTimelineBytes=jsonBytes(migrateTimeline(spec,JSON.parse(timelineBytes),rows,baseWork,newWork,combinedBytes));
 const captionBytes=await read(path.join(baseWork,'captions.json'),'source-captions'),srtBytes=await read(path.join(baseWork,'字幕.srt'),'source-exact-SRT');
 const newCaptionBytes=jsonBytes(migrateCaptions(JSON.parse(captionBytes),timelineBytes,newTimelineBytes,baseWork,newWork,voice,srtBytes));
 return {spec,oldSpec,newSpec,voice,voiceBytes,rows,timelineBytes,newTimelineBytes,captionBytes,newCaptionBytes,combinedBytes,srtBytes,oldReview,newReview,oldSource,newSource,baseAudioReceipt:ref(path.join(baseWork,'audio_reuse_receipt.json'),sha(oldReceiptBytes)),ledger,inputs:await ledger.finish()};
}

export function makeA02AudioOperation(revision,baseline,bundle,{createdAt,toolSha256}){
 validateA02AudioContext(revision,baseline);need(validTime(createdAt)&&hash(toolSha256),'operation timestamp/tool SHA invalid');
 return {schemaVersion:1,kind:'owned-a02-p013-local-audio-import-operation',amendmentId:AMENDMENT_ID,courseId:'dawua',lessonNo:2,createdAt,baseRoot:BASE_ROOT,newRoot:NEW_ROOT,basePlanSha256:BASE_PLAN_SHA,newPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,actualSourceCommitReceipt:ref(revision.manifest.sourceCommitReceiptFile,baseline.receiptSha256),rawScriptSha256:RAW_SPEC_SHA,sourceVoiceStateSha256:sha(bundle.voiceBytes),segmentIds:bundle.rows.map(r=>r.id),sourceInputs:structuredClone(bundle.inputs),baseAudioReceipt:structuredClone(bundle.baseAudioReceipt),tool:{path:SELF,sha256:toolSha256},outputRelativeNames:[...relativeNames,...bundle.rows.map(r=>'audio/'+r.id+'.wav'),RECEIPT_NAME],remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true};
}
export function validateA02AudioOperation(operation,revision,baseline,bundle,toolSha256){
 const expected=makeA02AudioOperation(revision,baseline,bundle,{createdAt:operation?.createdAt,toolSha256});need(same(operation,expected),'owned operation differs; no rebinding/reusing a foreign partial import');return operation;
}

export function buildA02AudioArtifacts(revision,baseline,bundle,operation){
 validateA02AudioOperation(operation,revision,baseline,bundle,operation?.tool?.sha256);
 const operationBytes=jsonBytes(operation),operationSha256=sha(operationBytes),receiptPath=path.join(newWork,RECEIPT_NAME),importedAt=operation.createdAt;
 const voice={specSha:canonical(bundle.spec),profile:structuredClone(revision.newContext.profile),createdAt:importedAt,status:'audio_complete',segments:{},cloudServiceCalled:false,completedAt:importedAt,totalDuration:JSON.parse(bundle.newTimelineBytes).durationSeconds,
  audioImport:{method:'a02-p013-independent-byte-identical-completed-audio-copy',amendmentId:AMENDMENT_ID,receiptPath,operation:ref(path.join(newWork,OPERATION_NAME),operationSha256),sourceProductionRoot:BASE_ROOT,sourceProductionPlanSha256:BASE_PLAN_SHA,sourceVoiceStateSha256:sha(bundle.voiceBytes),remoteTtsCalls:0,newRequestsSubmitted:0,noNewListening:true,noNewInference:true}};
 for(const r of bundle.rows)voice.segments[r.id]={status:'completed',audioPath:path.join(newWork,'audio',r.id+'.wav'),sha256:sha(r.buffer),inspection:structuredClone(r.inspection),charactersPerSecond:r.charactersPerSecond,transcriptVerified:false,completedAt:r.entry.completedAt,importedAt,reuse:{sourceWorkDirectory:baseWork,sourceSpecRawSha256:RAW_SPEC_SHA,sourceVoiceStateSha256:sha(bundle.voiceBytes),sourceEntrySha256:canonical(r.entry),oldCheckpointEntry:structuredClone(r.entry),newRequestSubmitted:false}};
 const artifacts=[['audio_amendment_source_voice_state.json',bundle.voiceBytes],['audio_amendment_source_timeline.json',bundle.timelineBytes],['audio_amendment_source_captions.json',bundle.captionBytes],...bundle.rows.map(r=>['audio/'+r.id+'.wav',r.buffer]),['narration.wav',bundle.combinedBytes],['timeline.json',bundle.newTimelineBytes],['captions.json',bundle.newCaptionBytes],['字幕.srt',bundle.srtBytes],['voice_state.json',jsonBytes(voice)]];
 const outputs=artifacts.map(([name,data])=>ref(path.join(newWork,name),sha(data),data.length));
 const wavMappings=bundle.rows.map(r=>({id:r.id,page:bundle.spec.segments.find(s=>s.id===r.id).page,sourcePath:path.join(baseWork,'audio',r.id+'.wav'),newPath:path.join(newWork,'audio',r.id+'.wav'),sha256:sha(r.buffer),pcmSha256:sha(r.wav.data),sampleFrames:r.wav.samples,bytes:r.buffer.length,durationSeconds:r.wav.duration}));
 const receipt={schemaVersion:1,kind:'a02_p013_audio_byte_exact_local_import',amendmentId:AMENDMENT_ID,productionId:PRODUCTION_ID,courseId:'dawua',lessonNo:2,createdAt:importedAt,baseRoot:BASE_ROOT,newRoot:NEW_ROOT,basePlanSha256:BASE_PLAN_SHA,newPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,actualSourceCommitReceipt:structuredClone(operation.actualSourceCommitReceipt),operation:ref(path.join(newWork,OPERATION_NAME),operationSha256),baseAudioReceipt:structuredClone(bundle.baseAudioReceipt),rawScriptSha256:RAW_SPEC_SHA,sourceVoiceStateSha256:sha(bundle.voiceBytes),newVoiceStateSha256:sha(jsonBytes(voice)),segmentIds:bundle.rows.map(r=>r.id),wavMappings,sourceInputs:structuredClone(bundle.inputs),outputs,pathOnlyMigrations:['timeline.combinedAudio','timeline.segments[].audioPath','captions.sourceTimelinePath','captions.sourceTimelineSha256','captions.segments[].audioPath'],combinedAudioAndSrtByteIdentical:true,allNewFilesIndependent:true,remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false};
 return {operationBytes,operationSha256,voice,receipt,receiptBytes:jsonBytes(receipt),artifacts};
}

// Narrow no-replace commit kernel. It never removes a foreign existing file or
// steals a lock. Only the exact journal-bound temporary inode may be unlinked.
export function ownedStagePath(file,operationSha256,data){need(hash(operationSha256)&&Buffer.isBuffer(data),'invalid stage owner');return path.join(path.dirname(file),'.'+path.basename(file)+'.a02p13-'+operationSha256+'-'+sha(data)+'.tmp');}
async function optionalStat(io,file){try{return await io.lstat(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function regular(s,links=1){return s?.isFile()&&!s.isSymbolicLink()&&s.nlink===links;}
const inode=(a,b)=>String(a.dev)===String(b.dev)&&String(a.ino)===String(b.ino);
export async function inspectOwnedArtifact(io,file,data,operationSha256){
 const stage=ownedStagePath(file,operationSha256,data),s=await optionalStat(io,file),t=await optionalStat(io,stage);
 if(t)need(regular(t,t.nlink)&&[1,2].includes(t.nlink)&&(await io.readFile(stage)).equals(data),'foreign/changed owned staging file');
 if(!s){if(t)need(t.nlink===1,'orphan stage unexpectedly linked');return {exists:false,stage,stageExists:!!t};}
 need(s.isFile()&&!s.isSymbolicLink()&&[1,2].includes(s.nlink)&&(await io.readFile(file)).equals(data),'existing destination is different/linked/foreign');
 if(s.nlink===2)need(t&&t.nlink===2&&inode(s,t),'two-link destination has no exact owned staging inode');
 else if(t)need(t.nlink===1&&!inode(s,t),'unexpected independent stage identity');
 return {exists:true,stage,stageExists:!!t,twoLink:s.nlink===2};
}
export async function writeOwnedArtifact(io,file,data,operationSha256){
 let state=await inspectOwnedArtifact(io,file,data,operationSha256);
 if(!state.exists&&!state.stageExists){const h=await io.open(state.stage,'wx');try{await h.writeFile(data);await h.sync();}finally{await h.close();}}
 state=await inspectOwnedArtifact(io,file,data,operationSha256);
 if(!state.exists){try{await io.link(state.stage,file);}catch(e){if(e.code!=='EEXIST')throw e;}state=await inspectOwnedArtifact(io,file,data,operationSha256);need(state.exists,'no-replace commit missing destination');}
 if(state.stageExists){const a=await io.lstat(state.stage),b=await io.lstat(file);need(regular(a,a.nlink)&&[1,2].includes(a.nlink)&&(await io.readFile(state.stage)).equals(data)&&((a.nlink===2&&b.nlink===2&&inode(a,b))||(a.nlink===1&&b.nlink===1&&!inode(a,b))),'stage ownership changed; retaining evidence');await io.unlink(state.stage);}
 const final=await io.lstat(file);need(regular(final)&&(await io.readFile(file)).equals(data),'committed independent output readback failed');
}

async function assertDestination(revision){
 const real=await fs.realpath(NEW_ROOT);need(at(real,revision.newContext.rootReal),'new root physical identity changed');
 let p=real;for(const name of ['dawua','lesson02']){p=path.join(p,name);const s=await fs.lstat(p);need(s.isDirectory()&&!s.isSymbolicLink(),'new work parent junction');}
 need(at(await fs.realpath(newWork),p)&&!at(real,await fs.realpath(BASE_ROOT))&&!at(real,await fs.realpath(PI_ROOT)),'destination alias of source');
 return p;
}
async function inspectOutputNamespace(artifacts,operationSha256){
 const expectedAudio=new Set(artifacts.filter(([n])=>n.startsWith('audio/')).map(([n])=>n.slice(6)));
 let audio=await optionalStat(fs,path.join(newWork,'audio'));
 if(audio){need(audio.isDirectory()&&!audio.isSymbolicLink(),'audio directory alias');for(const name of await fs.readdir(path.join(newWork,'audio'))){if(expectedAudio.has(name))continue;const pair=artifacts.find(([n,d])=>n.startsWith('audio/')&&path.basename(ownedStagePath(path.join(newWork,n),operationSha256,d))===name);need(pair,'foreign/event/unknown staging audio file: '+name);}}
 for(const name of await fs.readdir(newWork))if(/\.a02p13-.*\.tmp$/u.test(name))need(artifacts.some(([n,d])=>!n.includes('/')&&path.basename(ownedStagePath(path.join(newWork,n),operationSha256,d))===name),'unknown owned-stage file: '+name);
}

export async function verifyImportedA02Audio(){
 const {revision,baseline}=await loadCommittedA02AudioContext(),bundle=await inspectA02AudioBundle(revision,baseline);await assertDestination(revision);
 const ledger=await createA02AudioLedger(revision),operationBytes=await ledger.read(path.join(newWork,OPERATION_NAME),'completed-import-operation'),operation=JSON.parse(operationBytes);
 validateA02AudioOperation(operation,revision,baseline,bundle,sha(await fs.readFile(SELF)));const built=buildA02AudioArtifacts(revision,baseline,bundle,operation);need(operationBytes.equals(built.operationBytes),'operation raw bytes differ');
 const receiptPath=path.join(newWork,RECEIPT_NAME),receiptBytes=await ledger.read(receiptPath,'completed-local-import-receipt',sha(built.receiptBytes));need(receiptBytes.equals(built.receiptBytes),'actual receipt differs');
 for(const [name,data]of built.artifacts){const file=path.join(newWork,name);need((await ledger.read(file,'actual-imported-output',sha(data))).equals(data),'actual local output differs');if(name.startsWith('audio/'))need(!at(await fs.realpath(file),await fs.realpath(path.join(baseWork,name))),'imported WAV aliases source');}
 await inspectOutputNamespace([...built.artifacts,[RECEIPT_NAME,built.receiptBytes]],built.operationSha256);await bundle.ledger.finish();await ledger.finish();
 const fresh=await loadCommittedA02AudioContext();need(fresh.baseline.receiptSha256===baseline.receiptSha256,'source commit changed');
 return {revision,baseline,bundle,operation,built,receipt:built.receipt,receiptPath,receiptSha256:sha(receiptBytes),outputEvidence:await ledger.finish()};
}

export function parseA02AudioArguments(args){need(args.length<=1&&args.every(x=>['--dry-run','--import','--resume-import'].includes(x)),'only one --dry-run/--import/--resume-import supported; no course/root override');return {mode:args[0]||'--dry-run'};}
export async function importA02Audio({mode='--dry-run'}={}){
 need(['--dry-run','--import','--resume-import'].includes(mode),'unknown mode');
 const {revision,baseline}=await loadCommittedA02AudioContext(),bundle=await inspectA02AudioBundle(revision,baseline);await assertDestination(revision);
 if(mode==='--dry-run')return {status:'validated-not-imported',courseId:'dawua',lessonNo:2,segments:92,sourceCommitReceiptSha256:baseline.receiptSha256,noWrites:true,noNetworkCalls:true,noNewInference:true,noNewListening:true};
 const lockPath=path.join(newWork,LOCK_NAME),operationPath=path.join(newWork,OPERATION_NAME),toolSha256=sha(await fs.readFile(SELF));
 let operation,operationBytes;const previous=await optionalStat(fs,operationPath);
 if(previous){need(mode==='--resume-import'&&regular(previous),'existing operation requires explicit narrow resume');operationBytes=await fs.readFile(operationPath);operation=JSON.parse(operationBytes);validateA02AudioOperation(operation,revision,baseline,bundle,toolSha256);need(operationBytes.equals(jsonBytes(operation)),'operation is not exact owned canonical bytes');}
 else{need(mode==='--import','resume requires existing exact owned journal');for(const name of [...relativeNames,RECEIPT_NAME,'audio'])need(!(await optionalStat(fs,path.join(newWork,name))),'fresh import found unowned existing audio artifact');operation=makeA02AudioOperation(revision,baseline,bundle,{createdAt:new Date().toISOString(),toolSha256});operationBytes=jsonBytes(operation);}
 const built=buildA02AudioArtifacts(revision,baseline,bundle,operation),lockBytes=jsonBytes({schemaVersion:1,kind:'exclusive-a02p13-local-audio-import-lock',pid:process.pid,token:crypto.randomUUID(),operationSha256:sha(operationBytes),newPlanSha256:NEW_PLAN_SHA,createdAt:new Date().toISOString()});
 const lock=await fs.open(lockPath,'wx');let lockClosed=false;
 try{
  await lock.writeFile(lockBytes);await lock.sync();await lock.close();lockClosed=true;
  if(!previous){const h=await fs.open(operationPath,'wx');try{await h.writeFile(operationBytes);await h.sync();}finally{await h.close();}}
  need(regular(await fs.lstat(operationPath))&&(await fs.readFile(operationPath)).equals(operationBytes),'operation ownership changed');
  const artifacts=[...built.artifacts,[RECEIPT_NAME,built.receiptBytes]];await inspectOutputNamespace(artifacts,built.operationSha256);
  for(const [name,data]of artifacts)await inspectOwnedArtifact(fs,path.join(newWork,name),data,built.operationSha256);
  try{await fs.mkdir(path.join(newWork,'audio'));}catch(e){if(e.code!=='EEXIST')throw e;}await inspectOutputNamespace(artifacts,built.operationSha256);
  // The complete checkpoint is deliberately last. A failed copy leaves only
  // exact journal-owned outputs, never a new pending remote event/request.
  for(const [name,data]of artifacts.filter(([n])=>n!=='voice_state.json'))await writeOwnedArtifact(fs,path.join(newWork,name),data,built.operationSha256);
  await bundle.ledger.finish();const again=await loadCommittedA02AudioContext();need(again.baseline.receiptSha256===baseline.receiptSha256,'committed source drifted');await assertDestination(again.revision);
  await writeOwnedArtifact(fs,path.join(newWork,'voice_state.json'),built.artifacts.find(([n])=>n==='voice_state.json')[1],built.operationSha256);
  const verified=await verifyImportedA02Audio();return {status:'local-byte-identical-audio-imported',courseId:'dawua',lessonNo:2,segments:92,receiptPath:verified.receiptPath,receiptSha256:verified.receiptSha256,noNetworkCalls:true,noNewInference:true,noNewListening:true};
 }finally{if(!lockClosed)await lock.close();const s=await fs.lstat(lockPath);need(regular(s)&&(await fs.readFile(lockPath)).equals(lockBytes),'lock ownership changed; refusing removal');await fs.unlink(lockPath);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)try{console.log(JSON.stringify(await importA02Audio(parseA02AudioArguments(process.argv.slice(2)))));}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

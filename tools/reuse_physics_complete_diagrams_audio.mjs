// Fixed complete-diagrams A01/A02/A04: independent, byte-identical local audio.
// No TTS/model/HTTP/ASR/event recovery/publication imports or calls. The only
// production entry first proves ALL THREE current PDF commits, then reopens the
// historical archive (not the invalidated old live current-PDF factories).
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_ID,PROFILE_PATH,REFERENCE_SHA,PUBLIC_ROOT,CORE_NAMES,sha,same,inside,validateNarrationBundle} from './full_physics_production_plan.mjs';
import {inspectCompletedAudio,migrateTimeline,migrateCaptions} from './reuse_physics_layout_audio.mjs';
import {HISTORY,PI_ROOT,LAYOUT_ROOT,A02_ROOT,MATERIAL_ROOT,validateArchiveInspectionShape,validateCompleteDiagramsHistoricalSelection,validateHistoricalAsrNamespaces,createHistoricalArchiveLedger,inspectCompleteDiagramsHistoricalProvenance} from './physics_complete_diagrams_archive_provenance_v2.mjs';

export const NEW_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_complete_diagrams_20261025');
export const REVISION_ID='physics-layout-complete-diagrams-20261025';
export const NEW_PLAN_SHA='8ab4fb59d9a34b3df690666b161e0af04d99e94a3210ead9f138e490847c2f61';
export const MANIFEST_SHA='c81edb86bec3408db24b333c2f524adef4681424cc2d921726cf2dcf1bc8d4a8';
export const SELECTION_SHA='1e52a89bff84b39fde4234060f52149d2663e1b92b91bb79c9d39d7a213cf385';
export const OPERATION_NAME='audio_complete_diagrams_operation.json';
export const RECEIPT_NAME='audio_complete_diagrams_reuse_receipt.json';
export const HISTORY_NAME='historical_sound_asr_archive_inspection.json';
export const LOCK_NAME='.complete_diagrams_audio_import.lock';
export const DEPENDENCIES=Object.freeze({
 'prepare_physics_complete_diagrams_revision_v2.mjs':'ef20d9cb6b851b3d0a50870653d1be569f82a7236d2d0a1979242903870f30fc',
 'physics_complete_diagrams_archive_provenance_v2.mjs':'e807268838e184c8b4eb79b9cb9dc80c2efe04fdefb9478e41a2ea90d4622ae6',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_production_plan.mjs':'94b61bd640ff1a64ed6649f555757ad9cceb88b19614d7e4eab95ebc6e794e04',
 'align_physics_lesson_captions.mjs':'28996552cd7477b97c04ae144a02a9e67e40e7934f3596209370c3b2c45b5590',
});
export const FUTURE_PDFS=Object.freeze({1:'48f8b7d1271bd3256917acf352a778c1f6f8a31cc2e38e442a3a759851b499c9',2:'3a7246fd9ef3e29ff1d54ac06e4f6ba8bcf778d697d345f9522814db7a86ac44',4:'7c91c815c5a33467616c946eff38883e5ce25e104497ee424526bc6ed0419926'});
const SELF=fileURLToPath(import.meta.url),J=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),canonical=o=>sha(Buffer.from(JSON.stringify(o)));
const need=(v,m)=>{if(!v)throw Error('Complete-diagrams local audio rejected: '+m);};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
const absolute=x=>typeof x==='string'&&path.isAbsolute(x)&&x===x.trim()&&!/[\u0000-\u001f]/u.test(x);
const at=(a,b)=>absolute(a)&&path.resolve(a)===path.resolve(b);
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const ref=(p,b)=>({path:p,sha256:sha(b),bytes:b.length});
const work=n=>path.join(NEW_ROOT,'dawua','lesson'+String(n).padStart(2,'0'));
const select=n=>{need(Number.isInteger(n)&&Object.hasOwn(HISTORY,n),'only exact integer A01/A02/A04; no fallback/root override');return HISTORY[n];};
const fixedNames=[HISTORY_NAME,'audio_complete_diagrams_source_voice_state.json','audio_complete_diagrams_source_timeline.json','audio_complete_diagrams_source_captions.json','narration.wav','timeline.json','captions.json','字幕.srt','voice_state.json'];

// Pure shape checks cannot grant real readiness: the sole disk loader below
// actually calls the frozen owned-journal/inode verifier for all three rows.
export function validateCompleteAudioContext(revision,baselines,n){
 const h=select(n),c=revision?.newContext,r=revision?.rows?.find(r=>r.lessonNo===n),l=c?.plan?.lessons?.find(l=>l.courseId==='dawua'&&l.lessonNo===n);
 need(at(c?.root,NEW_ROOT)&&c.planSha256===NEW_PLAN_SHA&&revision.manifestSha256===MANIFEST_SHA&&revision.selectionSha256===SELECTION_SHA,'fixed initialized plan/manifest/selection differs');
 need(c.plan.productionId===PRODUCTION_ID&&same(revision.rows?.map(r=>r.key),['dawua-01','dawua-02','dawua-04']),'exact three manifest rows required');
 const p=c.plan.completeDiagramsRevision;need(p?.kind==='complete-original-diagrams-three-pdf-layout-only'&&p.revisionId===REVISION_ID&&p.scriptBytesUnchanged===true&&p.audioMode==='independent_identical_byte_import_only_no_tts_authorized'&&same(p.changedCoreNames,['lesson.pdf'])&&same(p.onlyInitializedLessons,['dawua-01','dawua-02','dawua-04']),'not the fixed audio-preserving revision');
 need(at(c.plan.voiceProfile?.path,PROFILE_PATH)&&c.plan.voiceProfile.sha256==='4be9b51687f98fdfc9873eeb117ce27f724e5dc26acaca660a2b022e95a024d1'&&c.plan.voiceProfile.referenceSha256===REFERENCE_SHA,'approved voice pins differ');
 need(r?.courseId==='dawua'&&r.course==='大学物理A'&&r.key==='dawua-'+String(n).padStart(2,'0')&&l?.course===r.course&&same(r.scopePages,Array.from({length:h.pages},(_,i)=>i+1))&&same(l.scopePages,r.scopePages)&&at(l.workDirectory,work(n)),'fixed lesson/work/all-page scope differs');
 need(at(r.baseSelected?.root,h.root)&&r.baseSelected.planSha256===h.planSha256&&at(r.baseSelected.workDirectory,path.join(h.root,'dawua','lesson'+String(n).padStart(2,'0'))),'historical selected branch differs');
 need(same(r.futureSourceHashes,l.sourceHashes)&&r.baselineSourceHashes?.['lesson.pdf']?.sha256===h.pdfSha256&&r.futureSourceHashes?.['lesson.pdf']?.sha256===FUTURE_PDFS[n]&&r.candidate?.pdf?.sha256===FUTURE_PDFS[n],'baseline/future PDF differs');
 need(same(Object.keys(r.futureSourceHashes).sort(),CORE_NAMES.slice().sort()),'all five source bindings required');for(const k of CORE_NAMES){need(at(r.baselineSourceHashes[k]?.path,r.futureSourceHashes[k]?.path),'canonical source path differs');if(k!=='lesson.pdf')need(same(r.baselineSourceHashes[k],r.futureSourceHashes[k]),'non-PDF source changed');}
 need(at(r.rawText?.copied?.spec?.path,path.join(work(n),'script.json'))&&at(r.rawText?.copied?.narrationReview?.path,path.join(work(n),'narration_review.json'))&&at(r.rawText?.copied?.sourceReview?.path,l.reviewedNarrationFile),'new raw text paths differ');
 need(Array.isArray(baselines)&&same(baselines.map(b=>b.key),['dawua-01','dawua-02','dawua-04']),'all three actual source commits required');
 for(const b of baselines){const no=Number(b.key.slice(-2)),row=revision.rows.find(r=>r.key===b.key);need(b.ready===true&&b.currentStatus==='amended'&&b.materialOnly!==true&&hash(b.receiptSha256)&&b.receipt?.kind==='complete_diagrams_source_commit'&&b.receipt.committed===true&&b.receipt.actualCanonicalPdfSha256===FUTURE_PDFS[no]&&b.receipt.manifestSha256===MANIFEST_SHA&&b.receipt.newProductionPlanSha256===NEW_PLAN_SHA&&at(row.sourceCommitReceiptFile,path.join(work(no),'source_commit_receipt.json')),'each actual future-PDF owned commit must be ready, not metadata/candidate SHA');}
 return {row:r,lesson:l};
}
async function dependencyPins(){for(const[name,h]of Object.entries(DEPENDENCIES))need(sha(await fs.readFile(path.join(path.dirname(SELF),name)))===h,'frozen dependency drift: '+name);}
export async function loadCommittedCompleteAudioContext(n){
 select(n);await dependencyPins();const g=await import('./prepare_physics_complete_diagrams_revision_v2.mjs'),revision=await g.loadCompleteDiagramsRevision(NEW_ROOT),baselines=[];
 for(const r of revision.rows)baselines.push({key:r.key,...await g.verifyCompleteDiagramsBaseline(revision,r,{requireCommitted:true})});
 const {row,lesson}=validateCompleteAudioContext(revision,baselines,n);return {revision,baselines,row,lesson};
}

// Pure audio kernel. Its expected hashes/count are supplied only from the exact
// pinned row + independently verified history by the production inspector.
export function buildCompleteAudioBundle({oldSpec,newSpec,voiceBytes,profile,scopePages,lessonNo,expectedSegments,expectedSpecSha256,expectedVoiceSha256,oldWork,newWork,wavs,timelineBytes,captionBytes,combinedBytes,srtBytes}){
 need(Buffer.isBuffer(oldSpec)&&oldSpec.equals(newSpec)&&hash(expectedSpecSha256)&&sha(oldSpec)===expectedSpecSha256,'raw script bytes differ');
 need(Buffer.isBuffer(voiceBytes)&&sha(voiceBytes)===expectedVoiceSha256,'historical voice raw bytes differ');const spec=JSON.parse(oldSpec),voice=JSON.parse(voiceBytes);
 need(spec.fullLesson===true&&spec.courseId==='dawua'&&spec.course==='大学物理A'&&spec.lessonNo===lessonNo&&same(spec.scopePages,scopePages)&&spec.segments?.length===expectedSegments,'entire exact lesson required');
 need(voice.status==='audio_complete'&&voice.specSha===canonical(spec)&&same(voice.profile,profile),'entire completed historical voice/profile required');
 need(new Set(spec.segments.map(s=>s.id)).size===expectedSegments&&same(Object.keys(voice.segments||{}).sort(),spec.segments.map(s=>s.id).sort())&&same(wavs.map(w=>w.id),spec.segments.map(s=>s.id)),'missing/foreign/reordered WAV IDs');
 const rows=spec.segments.map((s,i)=>{const entry=voice.segments[s.id];need(at(entry.audioPath,path.join(oldWork,'audio',s.id+'.wav')),'source entry WAV path differs');return {id:s.id,buffer:wavs[i].buffer,entry,...inspectCompletedAudio(wavs[i].buffer,s,entry)};});
 const newTimelineBytes=J(migrateTimeline(spec,JSON.parse(timelineBytes),rows,oldWork,newWork,combinedBytes));
 const newCaptionBytes=J(migrateCaptions(JSON.parse(captionBytes),timelineBytes,newTimelineBytes,oldWork,newWork,voice,srtBytes));
 return {spec,oldSpec,newSpec,voice,voiceBytes,rows,timelineBytes,captionBytes,newTimelineBytes,newCaptionBytes,combinedBytes,srtBytes};
}
function historyFile(history,file,h){const rows=history.inputs?.files?.filter(r=>at(r.path,file));need(rows?.length===1&&rows[0].sha256===h,'source absent from actual historical read ledger');return rows[0];}
export function validateCompleteWavHistory(bundle,history,oldWork){
 need(history.audio?.wavMappings?.length===bundle.rows.length,'historical mapping coverage differs');
 for(let i=0;i<bundle.rows.length;i++){const s=bundle.spec.segments[i],r=bundle.rows[i],m=history.audio.wavMappings[i];need(m.id===s.id&&m.page===s.page&&m.title===s.title&&m.spokenTextSha256===sha(Buffer.from(s.spokenText))&&m.captionTextSha256===sha(Buffer.from(s.captionText))&&m.sourceNarrationSha256===s.sourceNarrationSha256&&at(m.path,path.join(oldWork,'audio',s.id+'.wav'))&&m.sha256===sha(r.buffer)&&m.pcmSha256===sha(r.wav.data)&&m.sampleFrames===r.wav.samples&&m.durationSeconds===r.wav.duration,'historical same-ID/text/page/PCM mapping differs: '+s.id);need(historyFile(history,m.path,m.sha256).bytes===r.buffer.length,'historical WAV byte size differs');}return true;
}
export async function createCompleteAudioLedger(revision){
 const E=path.resolve('tmp/physics_courseware_layout_revision_20261024'),roots=[PI_ROOT,LAYOUT_ROOT,A02_ROOT,NEW_ROOT,E,path.resolve('tools'),PUBLIC_ROOT,path.dirname(PROFILE_PATH)];
 return createHistoricalArchiveLedger(roots,{exactExternal:[PROFILE_PATH,revision.newContext.profile.referenceFile]});
}
async function recheckHistory(history,ledger){
 validateArchiveInspectionShape(history);for(const f of history.inputs.files){const b=await ledger.read(f.path,'unchanged-historical-archive-input',f.sha256),s=await fs.lstat(f.path);need(b.length===f.bytes&&String(s.dev)===f.dev&&String(s.ino)===f.ino,'historical byte/inode snapshot changed');}
 for(const d of history.inputs.directories){const ns=await ledger.names(d.path),s=await fs.lstat(d.path);need(same(ns,d.names)&&String(s.dev)===d.dev&&String(s.ino)===d.ino&&at(await fs.realpath(d.path),d.realPath),'historical namespace/inode snapshot changed');}
}
async function assertNoNewAsr(lesson){validateHistoricalAsrNamespaces((await fs.readdir(lesson.workDirectory)).sort(),{inherited:true});const p=path.join(NEW_ROOT,'asr_independent','dawua','lesson'+String(lesson.lessonNo).padStart(2,'0'));need(!await optionalStat(fs,p),'new independent ASR evidence cannot be superseded');}
export async function inspectCompleteAudioBundle(n){
 const loaded=await loadCommittedCompleteAudioContext(n),{revision,row,lesson}=loaded,h=select(n);
 // This is the FIRST archive call, after every actual new source commit passed.
 const history=await inspectCompleteDiagramsHistoricalProvenance(n);validateCompleteDiagramsHistoricalSelection(row,history);const historyBytes=J(history),ledger=await createCompleteAudioLedger(revision),read=ledger.read;
 await recheckHistory(history,ledger);await assertNoNewAsr(lesson);
 for(const b of loaded.baselines)await read(path.join(work(Number(b.key.slice(-2))),'source_commit_receipt.json'),'actual-new-owned-source-commit',b.receiptSha256);
 await read(PROFILE_PATH,'approved-profile',revision.newContext.plan.voiceProfile.sha256);await read(revision.newContext.profile.referenceFile,'approved-reference',REFERENCE_SHA);
 const raws={};for(const k of ['spec','sourceReview','narrationReview']){const a=row.rawText.original[k],b=row.rawText.copied[k],old=await read(a.path,'original-unchanged-'+k,a.sha256),fresh=await read(b.path,'new-identical-'+k,b.sha256);need(old.equals(fresh)&&old.length===a.bytes&&fresh.length===b.bytes,'raw copied review/script bytes differ');raws[k]=old;}
 validateNarrationBundle(revision.newContext,lesson,raws.spec,raws.narrationReview,raws.sourceReview);need(sha(raws.spec)===h.rawScriptSha256,'fixed historical script SHA differs');
 const oldWork=row.baseSelected.workDirectory,voiceBytes=await read(row.upstreamEvidence.voice.path,'actual-completed-historical-voice',h.voiceSha256),spec=JSON.parse(raws.spec),wavs=[];
 for(const s of spec.segments)wavs.push({id:s.id,buffer:await read(path.join(oldWork,'audio',s.id+'.wav'),'source-completed-WAV',history.audio.wavMappings.find(m=>m.id===s.id)?.sha256)});
 const values={};for(const[k,name]of [['timelineBytes','timeline.json'],['captionBytes','captions.json'],['combinedBytes','narration.wav'],['srtBytes','字幕.srt']]){const p=path.join(oldWork,name),entry=history.inputs.files.find(f=>at(f.path,p));need(entry,'historical audio artifact absent');values[k]=await read(p,'source-'+name,entry.sha256);}
 const bundle=buildCompleteAudioBundle({oldSpec:raws.spec,newSpec:raws.spec,voiceBytes,profile:revision.newContext.profile,scopePages:lesson.scopePages,lessonNo:n,expectedSegments:h.segments,expectedSpecSha256:h.rawScriptSha256,expectedVoiceSha256:h.voiceSha256,oldWork,newWork:lesson.workDirectory,wavs,...values});validateCompleteWavHistory(bundle,history,oldWork);
 return {...loaded,history,historyBytes,bundle,ledger,inputSnapshot:await ledger.finish()};
}
export function makeCompleteAudioOperation(x,{createdAt,toolSha256}){
 const {revision,baselines,row,history,historyBytes,bundle,inputSnapshot}=x;validateCompleteAudioContext(revision,baselines,row.lessonNo);validateArchiveInspectionShape(history);need(time(createdAt)&&hash(toolSha256)&&J(history).equals(historyBytes)&&Array.isArray(inputSnapshot?.files)&&inputSnapshot.files.length>0,'actual historical snapshot/time/tool missing');
 return {schemaVersion:1,kind:'owned-complete-diagrams-local-audio-import-operation',revisionId:REVISION_ID,courseId:'dawua',lessonNo:row.lessonNo,createdAt,newRoot:NEW_ROOT,newPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,sourceRoot:row.baseSelected.root,sourcePlanSha256:row.baseSelected.planSha256,allThreeActualSourceCommits:baselines.map(b=>({key:b.key,path:path.join(work(Number(b.key.slice(-2))),'source_commit_receipt.json'),sha256:b.receiptSha256})),rawScriptSha256:sha(bundle.oldSpec),sourceVoiceStateSha256:sha(bundle.voiceBytes),historicalArchiveInspection:ref(path.join(work(row.lessonNo),HISTORY_NAME),historyBytes),sourceInputs:structuredClone(inputSnapshot),segmentIds:bundle.rows.map(r=>r.id),tool:{path:SELF,sha256:toolSha256},remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
export function validateCompleteAudioOperation(op,x,toolSha256){need(same(op,makeCompleteAudioOperation(x,{createdAt:op?.createdAt,toolSha256})),'owned journal differs; no rebind/fallback/foreign partial import');return op;}
export function buildCompleteAudioArtifacts(x,op){
 validateCompleteAudioOperation(op,x,op?.tool?.sha256);const {revision,row,bundle,historyBytes}=x,w=work(row.lessonNo),operationBytes=J(op),operationSha256=sha(operationBytes),receiptPath=path.join(w,RECEIPT_NAME),importedAt=op.createdAt;
 const voice={specSha:canonical(bundle.spec),profile:structuredClone(revision.newContext.profile),createdAt:importedAt,status:'audio_complete',segments:{},cloudServiceCalled:false,completedAt:importedAt,totalDuration:JSON.parse(bundle.newTimelineBytes).durationSeconds,audioImport:{method:'complete-diagrams-historical-independent-byte-identical-audio-copy',revisionId:REVISION_ID,receiptPath,operation:ref(path.join(w,OPERATION_NAME),operationBytes),sourceProductionRoot:row.baseSelected.root,sourceProductionPlanSha256:row.baseSelected.planSha256,sourceVoiceStateSha256:sha(bundle.voiceBytes),historicalArchiveInspection:structuredClone(op.historicalArchiveInspection),remoteTtsCalls:0,newRequestsSubmitted:0,noNewListening:true,noNewInference:true}};
 const mappings=[];for(const [i,r]of bundle.rows.entries()){const s=bundle.spec.segments[i],sourcePath=path.join(row.baseSelected.workDirectory,'audio',r.id+'.wav'),newPath=path.join(w,'audio',r.id+'.wav');voice.segments[r.id]={status:'completed',audioPath:newPath,sha256:sha(r.buffer),inspection:structuredClone(r.inspection),charactersPerSecond:r.charactersPerSecond,transcriptVerified:false,completedAt:r.entry.completedAt,importedAt,reuse:{sourceWorkDirectory:row.baseSelected.workDirectory,sourceSpecRawSha256:sha(bundle.oldSpec),sourceVoiceStateSha256:sha(bundle.voiceBytes),sourceEntrySha256:canonical(r.entry),oldCheckpointEntry:structuredClone(r.entry),newRequestSubmitted:false}};mappings.push({id:s.id,page:s.page,title:s.title,spokenTextSha256:sha(Buffer.from(s.spokenText)),captionTextSha256:sha(Buffer.from(s.captionText)),sourceNarrationSha256:s.sourceNarrationSha256,sourcePath,newPath,sha256:sha(r.buffer),bytes:r.buffer.length,pcmSha256:sha(r.wav.data),sampleFrames:r.wav.samples,durationSeconds:r.wav.duration});}
 const artifacts=[[HISTORY_NAME,historyBytes],['audio_complete_diagrams_source_voice_state.json',bundle.voiceBytes],['audio_complete_diagrams_source_timeline.json',bundle.timelineBytes],['audio_complete_diagrams_source_captions.json',bundle.captionBytes],...bundle.rows.map(r=>['audio/'+r.id+'.wav',r.buffer]),['narration.wav',bundle.combinedBytes],['timeline.json',bundle.newTimelineBytes],['captions.json',bundle.newCaptionBytes],['字幕.srt',bundle.srtBytes],['voice_state.json',J(voice)]];
 const receipt={schemaVersion:1,kind:'complete_diagrams_audio_byte_exact_historical_local_import',revisionId:REVISION_ID,productionId:PRODUCTION_ID,courseId:'dawua',lessonNo:row.lessonNo,createdAt:importedAt,newRoot:NEW_ROOT,newPlanSha256:NEW_PLAN_SHA,manifestSha256:MANIFEST_SHA,selectionSha256:SELECTION_SHA,sourceRoot:row.baseSelected.root,sourcePlanSha256:row.baseSelected.planSha256,allThreeActualSourceCommits:structuredClone(op.allThreeActualSourceCommits),operation:ref(path.join(w,OPERATION_NAME),operationBytes),historicalArchiveInspection:structuredClone(op.historicalArchiveInspection),rawScriptSha256:sha(bundle.oldSpec),sourceVoiceStateSha256:sha(bundle.voiceBytes),newVoiceStateSha256:sha(J(voice)),segmentIds:bundle.rows.map(r=>r.id),wavMappings:mappings,sourceInputs:structuredClone(op.sourceInputs),outputs:artifacts.map(([n,b])=>ref(path.join(w,n),b)),pathOnlyMigrations:['timeline.combinedAudio','timeline.segments[].audioPath','captions.sourceTimelinePath','captions.sourceTimelineSha256','captions.segments[].audioPath'],combinedAudioAndSrtByteIdentical:true,allNewFilesIndependent:true,remoteTtsCalls:0,newRequestsSubmitted:0,noNewInference:true,noNewListening:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,newAsrApprovalCreated:false,visualHoldResolutionGranted:false,publicationAuthorized:false};
 return {operationBytes,operationSha256,voice,artifacts,receipt,receiptBytes:J(receipt)};
}

// Sync + no-replace link is a narrow owned-file transaction, never a link to a
// source WAV. A two-link interrupted OWN stage is the sole allowed link state;
// finish unlinks only the exact stage inode, leaving independent nlink=1 output.
export function ownedCompleteStagePath(file,opSha,data){need(absolute(file)&&hash(opSha)&&Buffer.isBuffer(data),'invalid stage owner');return path.join(path.dirname(file),'.'+path.basename(file)+'.complete-audio-'+opSha+'-'+sha(data)+'.tmp');}
async function optionalStat(io,p){try{return await io.lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
const regular=(s,links=1)=>s?.isFile()&&!s.isSymbolicLink()&&s.nlink===links;
const inode=(a,b)=>String(a.dev)===String(b.dev)&&String(a.ino)===String(b.ino);
export async function inspectOwnedCompleteArtifact(io,file,data,opSha){
 const stage=ownedCompleteStagePath(file,opSha,data),s=await optionalStat(io,file),t=await optionalStat(io,stage);
 if(t)need(regular(t,t.nlink)&&[1,2].includes(t.nlink)&&(await io.readFile(stage)).equals(data),'foreign owned staging file');
 if(!s){if(t)need(t.nlink===1,'orphan stage linked elsewhere');return {exists:false,stage,stageExists:!!t};}
 need(regular(s,s.nlink)&&[1,2].includes(s.nlink)&&(await io.readFile(file)).equals(data),'different/foreign destination');
 if(s.nlink===2)need(t&&t.nlink===2&&inode(s,t),'two-link destination lacks exact owned stage');else if(t)need(t.nlink===1&&!inode(s,t),'unexpected independent stage');
 return {exists:true,stage,stageExists:!!t,twoLink:s.nlink===2};
}
export async function writeOwnedCompleteArtifact(io,file,data,opSha){
 let q=await inspectOwnedCompleteArtifact(io,file,data,opSha);if(!q.exists&&!q.stageExists){const h=await io.open(q.stage,'wx');try{await h.writeFile(data);await h.sync();}finally{await h.close();}}
 q=await inspectOwnedCompleteArtifact(io,file,data,opSha);const stageIdentity=q.stageExists?await io.lstat(q.stage):null;if(!q.exists){try{await io.link(q.stage,file);}catch(e){if(e.code!=='EEXIST')throw e;}q=await inspectOwnedCompleteArtifact(io,file,data,opSha);need(q.exists,'no-replace destination missing');}
 if(q.stageExists){const a=await io.lstat(q.stage),b=await io.lstat(file);need(stageIdentity&&inode(a,stageIdentity)&&regular(a,a.nlink)&&[1,2].includes(a.nlink)&&(await io.readFile(q.stage)).equals(data)&&((a.nlink===2&&b.nlink===2&&inode(a,b))||(a.nlink===1&&b.nlink===1&&!inode(a,b))),'stage ownership changed; retaining evidence');await io.unlink(q.stage);}
 need(regular(await io.lstat(file))&&(await io.readFile(file)).equals(data),'independent committed output readback differs');
}
async function assertDestination(x){const c=x.revision.newContext,real=await fs.realpath(NEW_ROOT);need(at(real,c.rootReal),'destination root physical identity differs');let p=real;for(const n of ['dawua','lesson'+String(x.row.lessonNo).padStart(2,'0')]){p=path.join(p,n);const s=await fs.lstat(p);need(s.isDirectory()&&!s.isSymbolicLink(),'destination parent junction');}need(at(await fs.realpath(x.lesson.workDirectory),p),'work alias');for(const r of [PI_ROOT,LAYOUT_ROOT,A02_ROOT,PUBLIC_ROOT,MATERIAL_ROOT]){const other=await fs.realpath(r);need(!at(real,other)&&!inside(other,real)&&!inside(real,other),'destination overlaps historical/source/material root');}}
async function pendingSentinel(x){const s=x.revision.activeHolds.find(s=>at(s.path,x.row.activeHoldFile));need(s&&Buffer.isBuffer(s.bytes),'fixed new pending visual sentinel required');const b=await x.ledger.read(s.path,'unmodified-pending-new-video-sentinel',s.sha256);need(b.equals(s.bytes)&&JSON.parse(b).holdResolved===false&&JSON.parse(b).actualNewMp4Inspected===false,'import cannot waive/replace visual hold');}
export function validateCompleteOutputNames(audioNames,workNames,artifacts,operationSha256,w){
 need(Array.isArray(audioNames)&&Array.isArray(workNames)&&absolute(w),'actual output namespace required');const expected=new Set(artifacts.filter(([n])=>n.startsWith('audio/')).map(([n])=>n.slice(6)));
 for(const n of audioNames)need(typeof n==='string'&&!/[\\/]/u.test(n)&&(expected.has(n)||artifacts.some(([name,b])=>name.startsWith('audio/')&&path.basename(ownedCompleteStagePath(path.join(w,name),operationSha256,b))===n)),'unknown/event/staging audio entry');
 for(const n of workNames)if(/\.complete-audio-.*\.tmp$/u.test(n))need(artifacts.some(([name,b])=>!name.includes('/')&&path.basename(ownedCompleteStagePath(path.join(w,name),operationSha256,b))===n),'unknown owned temp');return true;
}
async function namespace(x,built){const w=x.lesson.workDirectory,artifacts=[...built.artifacts,[RECEIPT_NAME,built.receiptBytes]],audio=path.join(w,'audio'),s=await optionalStat(fs,audio);let names=[];if(s){need(s.isDirectory()&&!s.isSymbolicLink(),'destination audio alias');names=await fs.readdir(audio);}validateCompleteOutputNames(names,await fs.readdir(w),artifacts,built.operationSha256,w);await assertNoNewAsr(x.lesson);}
async function fresh(x){await x.ledger.finish();await recheckHistory(x.history,x.ledger);const f=await loadCommittedCompleteAudioContext(x.row.lessonNo);need(same(f.baselines.map(b=>b.receiptSha256),x.baselines.map(b=>b.receiptSha256)),'actual source commits changed');await dependencyPins();await assertDestination(f);await x.ledger.finish();}
export async function verifyImportedCompleteAudio(n){
 const x=await inspectCompleteAudioBundle(n);await assertDestination(x);const w=x.lesson.workDirectory,opRaw=await x.ledger.read(path.join(w,OPERATION_NAME),'actual-owned-import-operation'),op=JSON.parse(opRaw),selfSha=sha(await fs.readFile(SELF));validateCompleteAudioOperation(op,x,selfSha);const b=buildCompleteAudioArtifacts(x,op);need(opRaw.equals(b.operationBytes),'operation raw bytes differ');const rp=path.join(w,RECEIPT_NAME),raw=await x.ledger.read(rp,'actual-local-audio-import-receipt',sha(b.receiptBytes));need(raw.equals(b.receiptBytes),'receipt does not reconstruct');
 for(const[name,data]of b.artifacts){const file=path.join(w,name);need((await x.ledger.read(file,'actual-independent-import-output',sha(data))).equals(data),'output bytes differ');if(name.startsWith('audio/')){const source=path.join(x.row.baseSelected.workDirectory,name),a=await fs.lstat(source),s=await fs.lstat(file);need(!inode(a,s)&&await fs.realpath(source)!==await fs.realpath(file),'imported WAV aliases source');}}
 await namespace(x,b);await fresh(x);need(sha(await fs.readFile(SELF))===selfSha,'audio importer changed');return {...x,operation:op,built:b,receipt:b.receipt,receiptPath:rp,receiptSha256:sha(raw),outputEvidence:await x.ledger.finish()};
}
export function parseCompleteAudioArguments(args){need(args.every(a=>/^--lesson=(1|2|4)$/u.test(a)||['--dry-run','--import','--resume-import'].includes(a))&&args.filter(a=>a.startsWith('--lesson=')).length===1&&args.filter(a=>['--dry-run','--import','--resume-import'].includes(a)).length<=1,'explicit one fixed lesson and one mode only');return {lessonNo:Number(args.find(a=>a.startsWith('--lesson=')).slice(9)),mode:args.find(a=>['--dry-run','--import','--resume-import'].includes(a))||'--dry-run'};}
export async function importCompleteAudio({lessonNo,mode='--dry-run'}={}){
 select(lessonNo);need(['--dry-run','--import','--resume-import'].includes(mode),'unsupported mode');const x=await inspectCompleteAudioBundle(lessonNo);await assertDestination(x);if(mode==='--dry-run')return {status:'validated-not-imported',lessonNo,segments:x.bundle.rows.length,noWrites:true,noNetworkCalls:true,noNewInference:true,noNewListening:true};
 await pendingSentinel(x);const w=x.lesson.workDirectory,opPath=path.join(w,OPERATION_NAME),selfSha=sha(await fs.readFile(SELF)),previous=await optionalStat(fs,opPath);let op,opRaw;
 if(previous){need(mode==='--resume-import'&&regular(previous),'existing journal requires explicit resume');opRaw=await fs.readFile(opPath);op=JSON.parse(opRaw);validateCompleteAudioOperation(op,x,selfSha);need(opRaw.equals(J(op)),'noncanonical owned journal bytes');}
 else{need(mode==='--import','resume requires exact existing journal');for(const name of [...fixedNames,RECEIPT_NAME,'audio'])need(!await optionalStat(fs,path.join(w,name)),'fresh import found unowned audio/history artifact');op=makeCompleteAudioOperation(x,{createdAt:new Date().toISOString(),toolSha256:selfSha});opRaw=J(op);}
 const b=buildCompleteAudioArtifacts(x,op),lockPath=path.join(w,LOCK_NAME),lockBytes=J({schemaVersion:1,kind:'owned-complete-diagrams-local-audio-import-lock',pid:process.pid,token:crypto.randomUUID(),operationSha256:sha(opRaw),newPlanSha256:NEW_PLAN_SHA,createdAt:new Date().toISOString()}),lock=await fs.open(lockPath,'wx');let closed=false,lockIdentity;
 try{lockIdentity=await lock.stat();need(regular(lockIdentity),'opened lock not independent regular');await lock.writeFile(lockBytes);await lock.sync();await lock.close();closed=true;
  if(!previous){const h=await fs.open(opPath,'wx');try{await h.writeFile(opRaw);await h.sync();}finally{await h.close();}}
  need(regular(await fs.lstat(opPath))&&(await fs.readFile(opPath)).equals(opRaw),'operation ownership changed');const artifacts=[...b.artifacts,[RECEIPT_NAME,b.receiptBytes]];await namespace(x,b);for(const[name,data]of artifacts)await inspectOwnedCompleteArtifact(fs,path.join(w,name),data,b.operationSha256);
  try{await fs.mkdir(path.join(w,'audio'));}catch(e){if(e.code!=='EEXIST')throw e;}await namespace(x,b);
  for(const[name,data]of artifacts.filter(([name])=>name!=='voice_state.json'))await writeOwnedCompleteArtifact(fs,path.join(w,name),data,b.operationSha256);
  await fresh(x);await pendingSentinel(x);need(sha(await fs.readFile(SELF))===selfSha,'importer drift before complete checkpoint');await writeOwnedCompleteArtifact(fs,path.join(w,'voice_state.json'),b.artifacts.find(([name])=>name==='voice_state.json')[1],b.operationSha256);
  const verified=await verifyImportedCompleteAudio(lessonNo);return {status:'complete-diagrams-local-byte-identical-audio-imported',lessonNo,segments:x.bundle.rows.length,receiptPath:verified.receiptPath,receiptSha256:verified.receiptSha256,noNetworkCalls:true,noNewInference:true,noNewListening:true,newAsrApprovalCreated:false};
 }finally{if(!closed)await lock.close();const s=await fs.lstat(lockPath);need(lockIdentity&&inode(s,lockIdentity)&&regular(s)&&(await fs.readFile(lockPath)).equals(lockBytes),'lock ownership changed; retaining it');await fs.unlink(lockPath);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)try{console.log(JSON.stringify(await importCompleteAudio(parseCompleteAudioArguments(process.argv.slice(2)))));}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

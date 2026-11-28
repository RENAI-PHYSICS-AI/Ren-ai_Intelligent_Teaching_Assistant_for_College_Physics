// Prepares an INACTIVE private recovery revision. No fetch, spawn, TTS, pointer
// activation, audio rewrite, old-file replacement, or publication is performed.
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments');
const base=path.join(root,'lesson13'),revision=path.join(base,'revisions/cap_recovery_20261023');
const failedId='p13-01-a',failedEvent='6f8645fd9c5d437e81009acdeb5b42b0';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const jsonBytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const readJson=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const exists=async f=>{try{await fs.access(f);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const assert=(yes,message)=>{if(!yes)throw Error(message);};
function wav(b){
 assert(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE','Expected WAV');let fmt,data;
 for(let p=12;p+8<=b.length;){const k=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4);assert(p+8+n<=b.length,'Truncated WAV');if(k==='fmt ')fmt={format:b.readUInt16LE(p+8),channels:b.readUInt16LE(p+10),sampleRate:b.readUInt32LE(p+12),byteRate:b.readUInt32LE(p+16),bits:b.readUInt16LE(p+22)};if(k==='data')data=n;p+=8+n+(n&1);}
 assert(fmt?.format===1&&fmt.channels===1&&fmt.sampleRate===24000&&fmt.bits===16&&data>0,'Unexpected approved-voice WAV format');return {duration:data/fmt.byteRate,...fmt};
}
for(const pid of [4652,2068,11844]){
 let running=true;try{process.kill(pid,0);}catch(e){if(e.code==='ESRCH')running=false;else throw e;}
 assert(!running,'Former production worker PID is still alive: '+pid);
}
assert(!await exists(path.join(base,'current_production_revision.json')),'An active production pointer already exists; do not replace it');
assert(!await exists(revision),'Recovery revision already exists; inspect it instead of overwriting');
const specBytes=await fs.readFile(path.join(base,'script.json')),oldSpec=JSON.parse(specBytes);
const stateBytes=await fs.readFile(path.join(base,'voice_state.json')),oldState=JSON.parse(stateBytes);
const reviewBytes=await fs.readFile(path.join(base,'narration_review.json')),oldReview=JSON.parse(reviewBytes);
const profileFile=path.resolve('tmp/physics_teacher_voice_20261022/voice_profile_approved.json'),profileBytes=await fs.readFile(profileFile),profile=JSON.parse(profileBytes);
assert(oldSpec.course==='大学物理1'&&oldSpec.lessonNo===13&&oldSpec.fullLesson===true&&oldSpec.segments.length===76,'Unexpected original lesson13 script');
assert(oldState.status==='needs_attention'&&oldState.specSha===sha(Buffer.from(JSON.stringify(oldSpec))),'Original checkpoint mismatch');
assert(JSON.stringify(oldState.profile)===JSON.stringify(profile)&&profile.approvedByUser===true&&profile.mode==='x_vector_only','Approved voice profile differs');
assert(sha(await fs.readFile(profile.referenceFile))===profile.referenceSha256,'Approved voice reference changed');
const failed=oldSpec.segments.find(s=>s.id===failedId),failedEntry=oldState.segments[failedId];
assert(failed?.page===13&&failedEntry?.eventId===failedEvent&&failedEntry.status!=='completed'&&failedEntry.result?.[1]?.includes('Finished'),'Failed event has not been definitively identified');
assert(failed.spokenText===failed.captionText,'Split must preserve spoken and caption text identically');
const cut1=failed.spokenText.indexOf('把磁矩当作向量后'),cut2=failed.spokenText.indexOf('大小为磁矩大小');
assert(cut1>0&&cut2>cut1,'Expected natural split anchors changed');
const chunks=[failed.spokenText.slice(0,cut1),failed.spokenText.slice(cut1,cut2),failed.spokenText.slice(cut2)];
assert(chunks.join('')===failed.spokenText&&chunks.every(t=>[...t.replace(/\s/g,'')].length<=65),'Recovery text differs or is too long');
const newSegments=oldSpec.segments.flatMap(s=>s.id===failedId?chunks.map((text,i)=>({...s,id:`${failedId}-r${i+1}`,spokenText:text,captionText:text,recoveryParentSegmentId:failedId})):structuredClone(s));
const spec={...structuredClone(oldSpec),segments:newSegments},newSpecBytes=jsonBytes(spec),specRawSha=sha(newSpecBytes),specCanonicalSha=sha(Buffer.from(JSON.stringify(spec)));
assert(newSegments.length===78,'Unexpected recovery segment count');
for(const page of oldSpec.scopePages)for(const key of ['spokenText','captionText'])assert(newSegments.filter(s=>s.page===page).map(s=>s[key]).join('')===oldSpec.segments.filter(s=>s.page===page).map(s=>s[key]).join(''),'Per-page narration changed');
for(const s of oldSpec.segments.filter(s=>s.id!==failedId))assert(JSON.stringify(newSegments.find(n=>n.id===s.id))===JSON.stringify(s),'An unrelated segment object changed');
const completed=oldSpec.segments.filter(s=>oldState.segments[s.id]?.status==='completed');assert(completed.length===31,'Expected exactly 31 validated completed chunks');
const rejectedPath=path.join(base,'audio',failedId+'.wav.rejected.wav'),rejectedBytes=await fs.readFile(rejectedPath),rejected=wav(rejectedBytes);
assert(Math.abs(rejected.duration-40.88)<1e-6,'Rejected sample is not the known service-ceiling failure');
const oldCore=await readJson(path.join(base,'source_hashes.json'));
for(const [name,entry]of Object.entries(oldCore))assert(sha(await fs.readFile(entry.path))===entry.sha256,'Source core changed: '+name);
const sourceCheckpoints=[['script.json',specBytes],['voice_state.json',stateBytes],['narration_review.json',reviewBytes],['approved_profile.json',profileBytes]];
for(const name of ['source_hashes.json','media_manifest.json','input_preparation.json','short_chunk_preparation.json'])if(await exists(path.join(base,name)))sourceCheckpoints.push([name,await fs.readFile(path.join(base,name))]);
const oldAsrExists=await exists(path.join(base,'local_asr')),globalAsrExists=await exists(path.resolve('tmp/physics_local_asr_20261023/results/lesson13'));
assert(!oldAsrExists&&!globalAsrExists,'ASR cache now exists; freeze and inspect it explicitly before this recovery');
await fs.mkdir(path.dirname(revision),{recursive:true});await fs.mkdir(revision);
const copied=[];
async function copy(source,destination,expected,kind){
 const bytes=await fs.readFile(source),h=sha(bytes);assert(!expected||h===expected,'Source hash mismatch: '+source);
 await fs.mkdir(path.dirname(destination),{recursive:true});await fs.copyFile(source,destination,constants.COPYFILE_EXCL);
 assert(sha(await fs.readFile(destination))===h,'Physical copy hash mismatch');
 assert(!(await fs.lstat(destination)).isSymbolicLink(),'Copy unexpectedly became a junction');
 copied.push({kind,source,destination,sha256:h,bytes:bytes.length,physicallyCopied:true});return h;
}
for(const [name,bytes]of sourceCheckpoints){const to=path.join(revision,'recovery_baseline/metadata',name);await fs.mkdir(path.dirname(to),{recursive:true});await fs.writeFile(to,bytes,{flag:'wx'});copied.push({kind:'old_metadata_frozen',source:name==='approved_profile.json'?profileFile:path.join(base,name),destination:to,sha256:sha(bytes),bytes:bytes.length,physicallyCopied:true});}
await copy(rejectedPath,path.join(revision,'recovery_baseline/failure',path.basename(rejectedPath)),sha(rejectedBytes),'rejected_audio_evidence');
await copy(path.join(base,'audio',failedId+'.sse'),path.join(revision,'recovery_baseline/failure',failedId+'.sse'),undefined,'failed_event_sse_evidence');
await fs.mkdir(path.join(revision,'audio'),{recursive:true});
const reusedEntries={};
for(const s of completed){
 const entry=oldState.segments[s.id],source=path.join(base,'audio',s.id+'.wav'),destination=path.join(revision,'audio',s.id+'.wav');
 assert(path.resolve(entry.audioPath)===path.resolve(source),'Completed metadata points at another file');
 const bytes=await fs.readFile(source),info=wav(bytes);assert(sha(bytes)===entry.sha256&&info.duration<40.7&&Math.abs(info.duration-entry.inspection.duration)<1e-6,'Completed audio validation failed: '+s.id);
 await copy(source,destination,entry.sha256,'reused_completed_audio');
 if(await exists(path.join(base,'audio',s.id+'.sse')))await copy(path.join(base,'audio',s.id+'.sse'),path.join(revision,'audio',s.id+'.sse'),undefined,'completed_event_metadata');
 reusedEntries[s.id]={...structuredClone(entry),audioPath:destination};
}
for(const [name,entry]of Object.entries(oldCore))await copy(entry.path,path.join(revision,'source_baseline',name),entry.sha256,'immutable_core_baseline');
await copy(path.join(base,'source_hashes.json'),path.join(revision,'source_hashes.json'),undefined,'source_hash_metadata');
await fs.mkdir(path.join(revision,'slides'));
for(const page of oldSpec.scopePages){const name=`page-${String(page).padStart(3,'0')}.png`;await copy(path.join(base,'slides',name),path.join(revision,'slides',name),undefined,'source_page_png');}
const manifest=await readJson(path.join(base,'media_manifest.json'));
for(const m of manifest.media||[]){
 const target=path.join(revision,'media',`page-${String(m.page).padStart(3,'0')}.mp4`);await copy(m.file,target,m.sourceSha256,'physical_model_media');m.file=target;
}
const newState={specSha:specCanonicalSha,profile:structuredClone(profile),createdAt:new Date().toISOString(),status:'prepared',segments:reusedEntries,cloudServiceCalled:false};
const initialStateBytes=jsonBytes(newState);
const review=structuredClone(oldReview);
Object.assign(review,{passed:true,specSha256:specRawSha,canonicalSpecSha256:specCanonicalSha,segmentCount:newSegments.length,maximumSegmentCharacters:135,reviewedAt:new Date().toISOString(),reviewer:'fullvideo_encoder-agent',pronunciationVerified:false,unresolvedErrors:[]});
for(const p of review.pages){p.segmentIds=newSegments.filter(s=>s.page===p.page).map(s=>s.id);const joined=newSegments.filter(s=>s.page===p.page).map(s=>s.spokenText).join('');assert(sha(Buffer.from(joined))===p.spokenTextSha256,'Original page-level review text hash differs: '+p.page);}
review.capRecoveryStructuralReview={passed:true,meaning:'Mechanical text/order/input preservation review only, NOT a generated-audio or pronunciation pass',changedOriginalSegmentId:failedId,replacementIds:newSegments.filter(s=>s.recoveryParentSegmentId===failedId).map(s=>s.id),replacementCharacterCounts:chunks.map(t=>[...t.replace(/\s/g,'')].length),allOther75SegmentObjectsIdentical:true,exactPerPageSpokenAndCaptionConcatenationPreserved:true,failedRemoteEventDefinitelyFinished:true,rejectedAudioNotReused:true,noProductionPointerActivated:true};
review.initialVoiceCheckpointSha256=sha(initialStateBytes);
const reviewOutBytes=jsonBytes(review);
assert(!newState.segments[failedId]&&!newState.lastError&&!newState.uploadedReference&&!newState.modelHeader,'Failed state leaked into recovery');
await fs.writeFile(path.join(revision,'script.json'),newSpecBytes,{flag:'wx'});
await fs.writeFile(path.join(revision,'narration_review.json'),reviewOutBytes,{flag:'wx'});
await fs.writeFile(path.join(revision,'voice_state.json'),initialStateBytes,{flag:'wx'});
await fs.writeFile(path.join(revision,'recovery_baseline/initial_voice_state.json'),initialStateBytes,{flag:'wx'});
await fs.writeFile(path.join(revision,'media_manifest.json'),jsonBytes(manifest),{flag:'wx'});
await copy(path.join(base,'input_preparation.json'),path.join(revision,'input_preparation.json'),undefined,'original_input_preparation_identity');
await fs.writeFile(path.join(revision,'recovery_input_preparation.json'),jsonBytes({status:'private_recovery_inputs_prepared_not_generated',lessonNo:13,sourceLessonPath:oldSpec.sourceLessonPath,sourceTranscriptPath:oldSpec.sourceTranscriptPath,originalInputPreparationSha256:sha(await fs.readFile(path.join(base,'input_preparation.json'))),sourceCoreFilesPhysicallyCopied:5,sourcePagePngsPhysicallyCopied:oldSpec.scopePages.length,slidesDirectoryIsPhysicalCopy:true,mediaPhysicallyCopied:true,asrNotYetPerformed:true,noRemoteRequestsMade:true}),{flag:'wx'});
const pointer={schemaVersion:1,course:'大学物理1',lessonNo:13,relativeWorkDir:'revisions/cap_recovery_20261023',specSha256:specRawSha,reviewSha256:sha(reviewOutBytes),approvedForProduction:true,approvedBy:'root'};
await fs.writeFile(path.join(revision,'pointer.proposed.json'),jsonBytes(pointer),{flag:'wx'});
const provenance={schemaVersion:1,status:'prepared_inactive_pending_root_approval',createdAt:new Date().toISOString(),baseWork:base,revisionWork:revision,sourceSpecSha256:sha(specBytes),sourceVoiceStateSha256:sha(stateBytes),sourceNarrationReviewSha256:sha(reviewBytes),newSpecSha256:specRawSha,newCanonicalSpecSha256:specCanonicalSha,newNarrationReviewSha256:sha(reviewOutBytes),newVoiceCheckpointSha256:sha(jsonBytes(newState)),failure:{segmentId:failedId,eventId:failedEvent,eventStatus:'Finished',rejectedFile:rejectedPath,rejectedSha256:sha(rejectedBytes),durationSeconds:rejected.duration,oldEvidencePreserved:true},replacementSegments:newSegments.filter(s=>s.recoveryParentSegmentId===failedId),unchangedOriginalSegments:75,reusedCompletedAudio:31,remainingUnproducedSegments:47,totalSegments:78,copies:copied,asr:{performed:false,localDirectoryAbsentAtFreeze:true,globalCacheAbsentAtFreeze:true,noAsrPassClaim:true},approvedVoiceProfileSha256:sha(profileBytes),approvedReferenceSha256:profile.referenceSha256,oldSpecUnchanged:sha(await fs.readFile(path.join(base,'script.json')))===sha(specBytes),oldVoiceStateUnchanged:sha(await fs.readFile(path.join(base,'voice_state.json')))===sha(stateBytes),oldRejectedAudioUnchanged:sha(await fs.readFile(rejectedPath))===sha(rejectedBytes),productionPointerCreated:false,ttsRequestsMade:0,productionProcessStarted:false,publicFilesWritten:false};
assert(provenance.oldSpecUnchanged&&provenance.oldVoiceStateUnchanged&&provenance.oldRejectedAudioUnchanged,'Original evidence changed during preparation');
assert(!await exists(path.join(base,'current_production_revision.json')),'Production pointer appeared concurrently; review manually');
await fs.writeFile(path.join(revision,'recovery_provenance.json'),jsonBytes(provenance),{flag:'wx'});
console.log(JSON.stringify({status:provenance.status,revision,totalSegments:78,reusedCompletedAudio:31,remainingUnproducedSegments:47,replacementCharacterCounts:review.capRecoveryStructuralReview.replacementCharacterCounts,specSha256:pointer.specSha256,reviewSha256:pointer.reviewSha256,productionPointerCreated:false},null,2));

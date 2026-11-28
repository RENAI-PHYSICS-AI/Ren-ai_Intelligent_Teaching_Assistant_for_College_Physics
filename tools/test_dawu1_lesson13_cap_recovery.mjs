// Local-only structural, copy-integrity, and adversarial resolver tests.
// --finalize-inactive binds an immutable initial checkpoint in the already
// prepared private revision; never activates the production pointer.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {inspectDawu1ProductionRevision} from './dawu1_production_revision.mjs';

const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=f=>fs.readFileSync(f),json=f=>JSON.parse(read(f)),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const assert=(c,m)=>{if(!c)throw Error(m);};
const root=path.resolve('tmp/physics_teacher_voice_full_dawu1_20261023/short_segments');
const base=path.join(root,'lesson13'),revision=path.join(base,'revisions/cap_recovery_20261023');
const activePointer=path.join(base,'current_production_revision.json');
assert(!fs.existsSync(activePointer),'Refuse to audit/finalize after activation');
const spec=json(path.join(revision,'script.json')),oldSpec=json(path.join(base,'script.json'));
const state=json(path.join(revision,'voice_state.json')),oldState=json(path.join(base,'voice_state.json'));
const profileFile=path.resolve('tmp/physics_teacher_voice_20261022/voice_profile_approved.json'),profile=json(profileFile);
const reviewFile=path.join(revision,'narration_review.json'),pointerFile=path.join(revision,'pointer.proposed.json');
const baseline=path.join(revision,'recovery_baseline');
if(process.argv.includes('--finalize-inactive')){
 const initialFile=path.join(baseline,'initial_voice_state.json');
 assert(!fs.existsSync(initialFile),'Immutable initial checkpoint already exists; use read-only mode');
 assert(state.status==='prepared'&&Object.keys(state.segments).length===31,'Unexpected initial recovery state');
 const currentReview=json(reviewFile),currentPointer=json(pointerFile),provenance=json(path.join(revision,'recovery_provenance.json'));
 assert(sha(read(reviewFile))===currentPointer.reviewSha256,'Prepared review changed unexpectedly');
 const prebinding=path.join(baseline,'pre_binding_prepared_metadata');fs.mkdirSync(prebinding);
 for(const name of ['narration_review.json','pointer.proposed.json','recovery_provenance.json','input_preparation.json'])fs.copyFileSync(path.join(revision,name),path.join(prebinding,name),fs.constants.COPYFILE_EXCL);
 const initialBytes=read(path.join(revision,'voice_state.json'));fs.writeFileSync(initialFile,initialBytes,{flag:'wx'});
 currentReview.initialVoiceCheckpointSha256=sha(initialBytes);
 currentReview.capRecoveryStructuralReview.immutableInitialCheckpointBound=true;
 const reviewBytes=bytes(currentReview);fs.writeFileSync(reviewFile,reviewBytes);
 currentPointer.reviewSha256=sha(reviewBytes);fs.writeFileSync(pointerFile,bytes(currentPointer));
 const oldInputFile=path.join(base,'input_preparation.json'),oldInputBytes=read(oldInputFile);
 assert(sha(oldInputBytes)===sha(read(path.join(baseline,'metadata/input_preparation.json'))),'Source preparation identity changed');
 const recoveryInput=json(path.join(prebinding,'input_preparation.json'));
 Object.assign(recoveryInput,{sourceLessonPath:oldSpec.sourceLessonPath,sourceTranscriptPath:oldSpec.sourceTranscriptPath,originalInputPreparationSha256:sha(oldInputBytes),originalSourceIdentityRetained:true});
 fs.writeFileSync(path.join(revision,'recovery_input_preparation.json'),bytes(recoveryInput),{flag:'wx'});
 fs.writeFileSync(path.join(revision,'input_preparation.json'),oldInputBytes);
 provenance.copies.push({kind:'original_input_preparation_identity',source:oldInputFile,destination:path.join(revision,'input_preparation.json'),sha256:sha(oldInputBytes),bytes:oldInputBytes.length,physicallyCopied:true});
 Object.assign(provenance,{newNarrationReviewSha256:sha(reviewBytes),initialVoiceCheckpointSha256:sha(initialBytes),mutableCheckpointNotReadByResolver:true,sourceInputPreparationByteIdentical:true,finalizedInactiveAt:new Date().toISOString()});
 fs.writeFileSync(path.join(revision,'recovery_provenance.json'),bytes(provenance));
}

const review=json(reviewFile),provenance=json(path.join(revision,'recovery_provenance.json')),pointer=json(pointerFile);
const initialFile=path.join(baseline,'initial_voice_state.json'),initialBytes=read(initialFile),initial=json(initialFile);
const checks={},reusedAudio=[];
function check(name,condition){assert(condition,name);checks[name]=true;}
check('production_pointer_absent',!fs.existsSync(activePointer));
check('spec_raw_hash',sha(read(path.join(revision,'script.json')))===pointer.specSha256&&pointer.specSha256===provenance.newSpecSha256);
check('review_raw_hash',sha(read(reviewFile))===pointer.reviewSha256&&review.specSha256===pointer.specSha256&&pointer.reviewSha256===provenance.newNarrationReviewSha256);
check('immutable_initial_checkpoint_regular',fs.lstatSync(initialFile).isFile()&&!fs.lstatSync(initialFile).isSymbolicLink());
check('immutable_initial_checkpoint_hash',sha(initialBytes)===review.initialVoiceCheckpointSha256&&sha(initialBytes)===provenance.initialVoiceCheckpointSha256);
check('mutable_and_initial_checkpoint_equal_before_start',sha(initialBytes)===sha(read(path.join(revision,'voice_state.json'))));
check('canonical_JSON_stringify_spec_SHA',state.specSha===sha(Buffer.from(JSON.stringify(spec)))&&initial.specSha===state.specSha&&provenance.newCanonicalSpecSha256===state.specSha);
check('exact_approved_profile',JSON.stringify(state.profile)===JSON.stringify(profile)&&JSON.stringify(initial.profile)===JSON.stringify(profile));
check('approved_reference_unchanged',sha(read(profile.referenceFile))===profile.referenceSha256);
check('original_failed_state_not_inherited',state.status==='prepared'&&!state.segments['p13-01-a']&&!state.lastError&&!state.lastFailureAt&&!state.uploadedReference&&!state.modelHeader);
check('new_78_original_76_segments',spec.segments.length===78&&oldSpec.segments.length===76);
const unaffected=oldSpec.segments.filter(s=>s.id!=='p13-01-a');
check('other_75_segment_objects_and_order_unchanged',unaffected.length===75&&JSON.stringify(spec.segments.filter(s=>!s.recoveryParentSegmentId))===JSON.stringify(unaffected));
const replacements=spec.segments.filter(s=>s.recoveryParentSegmentId==='p13-01-a'),failed=oldSpec.segments.find(s=>s.id==='p13-01-a');
check('only_failed_utterance_split_exactly',replacements.length===3&&['spokenText','captionText'].every(k=>replacements.map(s=>s[k]).join('')===failed[k]));
check('new_chunks_at_most_65_characters',replacements.every(s=>[...s.spokenText.replace(/\s/g,'')].length<=65));
check('all_pages_text_caption_exact',oldSpec.scopePages.every(p=>['spokenText','captionText'].every(k=>spec.segments.filter(s=>s.page===p).map(s=>s[k]).join('')===oldSpec.segments.filter(s=>s.page===p).map(s=>s[k]).join(''))));
const realRevision=fs.realpathSync(revision);
function inside(r,p){const rel=path.relative(r,p);return rel!==''&&rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);}
for(const [id,entry]of Object.entries(state.segments)){
 const audio=entry.audioPath,oldEntry=oldState.segments[id],st=fs.lstatSync(audio),real=fs.realpathSync(audio),h=sha(read(audio));
 assert(entry.status==='completed'&&oldEntry?.status==='completed','Invalid reused completion: '+id);
 assert(path.resolve(audio)===path.join(revision,'audio',id+'.wav')&&inside(realRevision,real)&&st.isFile()&&!st.isSymbolicLink(),'Reused WAV path escaped revision: '+id);
 assert(h===entry.sha256&&h===oldEntry.sha256&&h===sha(read(oldEntry.audioPath)),'Reused WAV mismatch: '+id);
 assert(st.ino!==fs.statSync(oldEntry.audioPath).ino,'Reused WAV is a hardlink, not physical copy: '+id);
 assert(entry.inspection.duration<40.7&&JSON.stringify({...entry,audioPath:oldEntry.audioPath})===JSON.stringify(oldEntry),'Reused metadata changed: '+id);
 reusedAudio.push({id,audioPath:audio,realPath:real,sha256:h,duration:entry.inspection.duration,physicalCopy:true});
}
check('all_31_reused_WAV_paths_hashes_metadata_physical_copies',reusedAudio.length===31);
check('47_segments_not_produced',spec.segments.filter(s=>!state.segments[s.id]).length===47);
for(const c of provenance.copies){assert(sha(read(c.source))===c.sha256&&sha(read(c.destination))===c.sha256,'Copied artifact changed: '+c.destination);assert(fs.lstatSync(c.destination).isFile()&&!fs.lstatSync(c.destination).isSymbolicLink(),'Not physical regular copied artifact');}
check('all_recorded_physical_copies_byte_identical',provenance.copies.length===111);
for(const n of ['script.json','voice_state.json','narration_review.json','source_hashes.json','input_preparation.json','media_manifest.json','short_chunk_preparation.json'])check('original_'+n+'_unchanged',sha(read(path.join(base,n)))===sha(read(path.join(baseline,'metadata',n))));
for(const n of ['source_hashes.json','input_preparation.json'])check(n+'_preserves_original_source_identity_bytes',sha(read(path.join(base,n)))===sha(read(path.join(revision,n))));
const cores=json(path.join(revision,'source_hashes.json'));
check('5_core_source_and_baseline_hashes',Object.keys(cores).length===5&&Object.entries(cores).every(([n,v])=>sha(read(v.path))===v.sha256&&sha(read(path.join(revision,'source_baseline',n)))===v.sha256));
check('all_31_pages_physical_copies',oldSpec.scopePages.length===31&&!fs.lstatSync(path.join(revision,'slides')).isSymbolicLink()&&oldSpec.scopePages.every(p=>{const n=`page-${String(p).padStart(3,'0')}.png`;return sha(read(path.join(base,'slides',n)))===sha(read(path.join(revision,'slides',n)));}));
const media=json(path.join(revision,'media_manifest.json')).media;
check('model_media_locally_copied_hash',media.length===1&&media.every(m=>inside(realRevision,fs.realpathSync(m.file))&&sha(read(m.file))===m.sourceSha256&&!fs.lstatSync(m.file).isSymbolicLink()));
check('failed_rejected_evidence_preserved_not_reused',sha(read(provenance.failure.rejectedFile))===provenance.failure.rejectedSha256&&sha(read(path.join(baseline,'failure/p13-01-a.wav.rejected.wav')))===provenance.failure.rejectedSha256&&!fs.existsSync(path.join(revision,'audio/p13-01-a.wav')));
check('ASR_not_performed_or_claimed',provenance.asr.performed===false&&provenance.asr.noAsrPassClaim===true&&!fs.existsSync(path.join(revision,'local_asr')));

// Fixture roots contain only small metadata; no production pointer is written.
const testRoot=path.resolve('tmp/physics_lesson13_cap_recovery_tests_20261023',new Date().toISOString().replace(/[:.]/g,'-'));
fs.mkdirSync(testRoot,{recursive:true});const tests=[];
function fixture(name){
 const r=path.join(testRoot,name),b=path.join(r,'lesson13'),w=path.join(b,'revisions/cap_recovery_20261023');fs.mkdirSync(path.join(w,'recovery_baseline'),{recursive:true});
 fs.writeFileSync(path.join(b,'script.json'),bytes(oldSpec));
 for(const n of ['script.json','narration_review.json','voice_state.json'])fs.copyFileSync(path.join(revision,n),path.join(w,n));
 fs.copyFileSync(initialFile,path.join(w,'recovery_baseline/initial_voice_state.json'));
 const p=structuredClone(pointer);fs.writeFileSync(path.join(b,'current_production_revision.json'),bytes(p));
 return {r,b,w,p};
}
function bind(f){
 const sBytes=read(path.join(f.w,'script.json')),v=json(path.join(f.w,'narration_review.json'));
 v.specSha256=sha(sBytes);v.initialVoiceCheckpointSha256=sha(read(path.join(f.w,'recovery_baseline/initial_voice_state.json')));
 fs.writeFileSync(path.join(f.w,'narration_review.json'),bytes(v));f.p.specSha256=sha(sBytes);f.p.reviewSha256=sha(read(path.join(f.w,'narration_review.json')));fs.writeFileSync(path.join(f.b,'current_production_revision.json'),bytes(f.p));
}
function test(name,mutation,accept=false){
 const f=fixture(name);let result,error;
 try{mutation?.(f);result=inspectDawu1ProductionRevision(f.r,13);}catch(e){error=e;}
 assert(accept?!error:!!error,'Unexpected resolver result: '+name+(error?' '+error.message:''));
 tests.push({name,passed:true,expected:accept?'accepted':'rejected',error:error?.message,work:result?.work});
}
test('valid_approved_frozen_revision',null,true);
test('absent_pointer_returns_base',f=>fs.unlinkSync(path.join(f.b,'current_production_revision.json')),true);
test('transient_mutable_checkpoint_does_not_break_resolution',f=>fs.writeFileSync(path.join(f.w,'voice_state.json'),'{'),true);
for(const [n,v]of [['traversal','revisions/../outside'],['absolute','D:/outside'],['backslash','revisions\\cap_recovery_20261023'],['nested_child','revisions/a/b']])test(n,f=>{f.p.relativeWorkDir=v;fs.writeFileSync(path.join(f.b,'current_production_revision.json'),bytes(f.p));});
test('missing_root_approval',f=>{f.p.approvedBy='other';fs.writeFileSync(path.join(f.b,'current_production_revision.json'),bytes(f.p));});
test('pointer_course_mismatch',f=>{f.p.course='大学物理2';fs.writeFileSync(path.join(f.b,'current_production_revision.json'),bytes(f.p));});
test('raw_spec_hash_mismatch',f=>fs.appendFileSync(path.join(f.w,'script.json'),' '));
test('raw_review_hash_mismatch',f=>fs.appendFileSync(path.join(f.w,'narration_review.json'),' '));
for(const [n,key,value]of [['spec_course','course','大学物理2'],['spec_lesson','lessonNo',14],['spec_scope','scopePages',[1]],['spec_source_identity','sourceLessonPath','D:/other']])test(n,f=>{const s=json(path.join(f.w,'script.json'));s[key]=value;fs.writeFileSync(path.join(f.w,'script.json'),bytes(s));bind(f);});
test('per_page_text_changed',f=>{const s=json(path.join(f.w,'script.json'));s.segments[0].spokenText+='错';fs.writeFileSync(path.join(f.w,'script.json'),bytes(s));bind(f);});
test('duplicate_segment_id',f=>{const s=json(path.join(f.w,'script.json'));s.segments[1].id=s.segments[0].id;fs.writeFileSync(path.join(f.w,'script.json'),bytes(s));bind(f);});
test('out_of_order_page',f=>{const s=json(path.join(f.w,'script.json'));s.segments[0].page=31;fs.writeFileSync(path.join(f.w,'script.json'),bytes(s));bind(f);});
test('oversize_segment',f=>{const s=json(path.join(f.w,'script.json'));s.segments[0].spokenText='字'.repeat(136);fs.writeFileSync(path.join(f.w,'script.json'),bytes(s));bind(f);});
test('unresolved_review_error',f=>{const v=json(path.join(f.w,'narration_review.json'));v.unresolvedErrors=['unreviewed'];fs.writeFileSync(path.join(f.w,'narration_review.json'),bytes(v));bind(f);});
test('structural_review_not_passed',f=>{const v=json(path.join(f.w,'narration_review.json'));v.passed=false;fs.writeFileSync(path.join(f.w,'narration_review.json'),bytes(v));bind(f);});
test('immutable_initial_checkpoint_hash_mismatch',f=>fs.appendFileSync(path.join(f.w,'recovery_baseline/initial_voice_state.json'),' '));
test('immutable_initial_wrong_profile',f=>{const st=json(path.join(f.w,'recovery_baseline/initial_voice_state.json'));st.profile.mode='changed';fs.writeFileSync(path.join(f.w,'recovery_baseline/initial_voice_state.json'),bytes(st));bind(f);});
test('immutable_initial_wrong_canonical_SHA',f=>{const st=json(path.join(f.w,'recovery_baseline/initial_voice_state.json'));st.specSha='0'.repeat(64);fs.writeFileSync(path.join(f.w,'recovery_baseline/initial_voice_state.json'),bytes(st));bind(f);});
test('immutable_initial_foreign_segment',f=>{const st=json(path.join(f.w,'recovery_baseline/initial_voice_state.json'));st.segments.foreign={};fs.writeFileSync(path.join(f.w,'recovery_baseline/initial_voice_state.json'),bytes(st));bind(f);});
test('revision_junction_escape',f=>{const outside=path.join(testRoot,'junction_target');fs.mkdirSync(outside);fs.symlinkSync(outside,path.join(f.b,'revisions/escape'),'junction');f.p.relativeWorkDir='revisions/escape';fs.writeFileSync(path.join(f.b,'current_production_revision.json'),bytes(f.p));});
const ignored=path.join(testRoot,'ignore_other_lessons');fs.mkdirSync(path.join(ignored,'lesson05'),{recursive:true});fs.writeFileSync(path.join(ignored,'lesson05/current_production_revision.json'),'{invalid');
const ignoredBefore=sha(read(path.join(ignored,'lesson05/current_production_revision.json')));
assert(inspectDawu1ProductionRevision(ignored,5).revisionApplied===false&&sha(read(path.join(ignored,'lesson05/current_production_revision.json')))===ignoredBefore,'Lesson05 pointer not ignored');
tests.push({name:'lesson05_pointer_neither_read_nor_changed',passed:true,expected:'base path returned despite malformed foreign pointer'});
check('real_production_pointer_still_absent',!fs.existsSync(activePointer));
const report={schemaVersion:1,status:'prepared_inactive_static_validation_passed_NOT_audio_ASR_or_publication_approval',createdAt:new Date().toISOString(),baseWork:base,revisionWork:revision,pointerActivated:false,productionProcessesStarted:0,ttsRequestsMade:0,publicFilesWritten:false,specSha256:pointer.specSha256,canonicalSpecSha256:state.specSha,reviewSha256:pointer.reviewSha256,proposedPointerSha256:sha(read(pointerFile)),initialVoiceCheckpointSha256:sha(initialBytes),checks,replacementCharacterCounts:replacements.map(s=>[...s.spokenText.replace(/\s/g,'')].length),reusedAudio,physicalCopyCount:provenance.copies.length,resolverTests:tests,fixtureRoot:testRoot,ASRPerformed:false,pronunciationPassClaimed:false};
const reportFile=path.join(revision,'recovery_static_validation.json');fs.writeFileSync(reportFile,bytes(report));
console.log(JSON.stringify({reportFile,checksPassed:Object.keys(checks).length,resolverTestsPassed:tests.length,specSha256:pointer.specSha256,canonicalSpecSha256:state.specSha,reviewSha256:pointer.reviewSha256,proposedPointerSha256:report.proposedPointerSha256,pointerActivated:false},null,2));

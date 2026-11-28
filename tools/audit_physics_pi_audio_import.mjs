// Independent read-only verification of REAL imports. Only outputs: an audit
// JSON and immutable byte snapshots of initial, still-prepared voice states.
// Never invokes the importer, synthesizer, network, workers or publication.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {loadProductionPlan,lessonNarrationReadiness,hashFile,sha,inside,CORE_NAMES} from './full_physics_production_plan.mjs';
const oldRoot=path.resolve('tmp/physics_teacher_voice_full_2ab_20261024');
const newRoot=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const oldPlanSha='c8f76a814d1c360da57699b35f9bd20f248ef5ef55835cd3ab48bcd305c27599';
const newPlanSha='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const authFile=path.join(oldRoot,'pi_authorized_pending_regeneration.json');
const authSha='ab2524beac834e059efbc4a90f3e385d138f1b5b87775f126152b95a3564a12b';
const eventId='1954b287a26d4400a0769de04a81fea5';
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=o=>structuredClone(o),canon=o=>sha(Buffer.from(JSON.stringify(o))),at=(a,b)=>typeof a==='string'&&path.resolve(a)===path.resolve(b);
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const gate=(c,m)=>{if(!c)throw Error('Independent pi audio import HOLD: '+m);};
const proofFiles=new Map(),snapshots=[],evidenceWritten=[],rows=[];
const startedAt=new Date().toISOString();
async function regular(file){const st=await fs.lstat(file);gate(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'regular independent file required '+file);return st;}
async function directory(root,dir){const st=await fs.lstat(dir);gate(st.isDirectory()&&!st.isSymbolicLink()&&inside(await fs.realpath(root),await fs.realpath(dir)),'physical in-root directory '+dir);}
async function input(file){await regular(file);const b=await fs.readFile(file);proofFiles.set(file,sha(b));return b;}
async function maybe(file){try{return await input(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function independentPcm(wav,entry,speech,label){
 gate(wav.length>=44&&wav.toString('ascii',0,4)==='RIFF'&&wav.toString('ascii',8,12)==='WAVE'&&wav.readUInt32LE(4)+8===wav.length,'complete RIFF WAV '+label);
 let pos=12,fmt=null,data=null;
 while(pos+8<=wav.length){const name=wav.toString('ascii',pos,pos+4),n=wav.readUInt32LE(pos+4),end=pos+8+n;gate(end<=wav.length,'complete WAV chunk '+label);if(name==='fmt '){gate(n>=16&&!fmt,'one PCM fmt chunk '+label);fmt={format:wav.readUInt16LE(pos+8),channels:wav.readUInt16LE(pos+10),sampleRate:wav.readUInt32LE(pos+12),byteRate:wav.readUInt32LE(pos+16),blockAlign:wav.readUInt16LE(pos+20),bits:wav.readUInt16LE(pos+22)};}if(name==='data'){gate(!data,'one WAV data chunk '+label);data=wav.subarray(pos+8,end);}pos=end+(n%2);}
 gate(fmt&&data&&fmt.format===1&&fmt.channels===1&&fmt.sampleRate===24000&&fmt.byteRate===48000&&fmt.blockAlign===2&&fmt.bits===16&&data.length%2===0,'mono PCM16 24k format '+label);
 const duration=data.length/48000;gate(duration>=1&&duration<40.7,'duration below truncation ceiling '+label);
 let peak=0,power=0;for(let i=0;i<data.length;i+=2){const x=data.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(x));power+=x*x;}
 const stats={format:1,channels:1,sampleRate:24000,byteRate:48000,bits:16,duration,peakDbfs:20*Math.log10(peak||1e-12),rmsDbfs:20*Math.log10(Math.sqrt(power/(data.length/2))||1e-12)};
 const cps=speech.replace(/[\s，。！？、；：,.!?]/gu,'').length/duration;
 gate(stats.rmsDbfs>=-50&&cps>=1&&cps<=11,'amplitude/rate sanity '+label);
 for(const [k,v]of Object.entries(stats))gate(Number.isFinite(entry.inspection?.[k])&&Math.abs(v-entry.inspection[k])<1e-8,'stored vs independent PCM inspection '+label+'/'+k);
 gate(Number.isFinite(entry.charactersPerSecond)&&Math.abs(cps-entry.charactersPerSecond)<1e-8,'characters per second '+label);
 return {inspection:stats,charactersPerSecond:cps};
}
async function ensureAuditDirectory(dir){
 const base=path.join(newRoot,'audits');try{await fs.mkdir(base);}catch(e){if(e.code!=='EEXIST')throw e;}await directory(newRoot,base);
 gate(at(dir,base)||inside(base,dir),'audit-only output scope');let current=base;
 for(const p of path.relative(base,dir).split(path.sep).filter(Boolean)){current=path.join(current,p);try{await fs.mkdir(current);}catch(e){if(e.code!=='EEXIST')throw e;}await directory(newRoot,current);}
}
async function exclusive(file,b){await ensureAuditDirectory(path.dirname(file));try{await fs.writeFile(file,b,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;await regular(file);gate((await fs.readFile(file)).equals(b),'immutable initial evidence collision '+file);}await regular(file);gate((await fs.readFile(file)).equals(b),'evidence byte copy drift '+file);}
async function audit(){
 const old=await loadProductionPlan(oldRoot),next=await loadProductionPlan(newRoot);
 gate(old.planSha256===oldPlanSha&&next.planSha256===newPlanSha&&eq(old.profile,next.profile)&&eq(old.plan.voiceProfile,next.plan.voiceProfile),'exact approved plans/profile');
 const approvalBytes=await input(authFile),approval=JSON.parse(approvalBytes);gate(sha(approvalBytes)===authSha,'single-segment authorization raw SHA');
 gate(approval.schemaVersion===1&&approval.productionId==='physics-full-2ab-20261024'&&approval.sourcePlanSha256===oldPlanSha&&approval.approvedBy==='human_user_explicit_reply'&&approval.userReply==='允许，仅重新生成这一段'&&approval.courseId==='dawua'&&approval.lessonNo===2&&approval.segmentId==='p25-01'&&approval.oldEventId===eventId&&at(approval.oldRoot,oldRoot)&&at(approval.newRoot,newRoot)&&approval.previousOutcomeStillUnknown===true&&approval.oldEventRecordMayBeDeleted===false&&approval.approvedReferenceSha256===next.profile.referenceSha256,'exact one-time user authorization scope');
 let imported=0,changed=0,changedOldCompleted=0,notCompleted=0,authorizationCount=0,oldVoiceSnapshots=0;
 for(let i=0;i<56;i++){
  const a=old.plan.lessons[i],b=next.plan.lessons[i],key=`${a.courseId}-${a.lessonNo}`;
  gate(a.courseId===b.courseId&&a.lessonNo===b.lessonNo&&eq(a.sourceHashes,b.sourceHashes),'same exact lesson/source '+key);
  const ar=await lessonNarrationReadiness(old,a),br=await lessonNarrationReadiness(next,b);gate(ar.ready&&br.ready,'full reviewed bundles '+key);
  const oldSpecBytes=await input(path.join(a.workDirectory,'script.json')),newSpecBytes=await input(path.join(b.workDirectory,'script.json')),s=JSON.parse(oldSpecBytes),t=JSON.parse(newSpecBytes);
  const expectedSpec=clone(s);for(const z of expectedSpec.segments){z.spokenText=z.spokenText.replaceAll('圆周率','派');z.captionText=z.captionText.replaceAll('圆周率','派');}gate(eq(expectedSpec,t),'only exact speech/caption replacement and same IDs/metadata '+key);
  const oldNrBytes=await input(path.join(a.workDirectory,'narration_review.json')),newNrBytes=await input(path.join(b.workDirectory,'narration_review.json')),oldSrBytes=await input(a.reviewedNarrationFile),newSrBytes=await input(b.reviewedNarrationFile);
  const deltaFile=path.join(oldRoot,'pi_revision_reviews',a.courseId,`lesson${String(a.lessonNo).padStart(2,'0')}.json`),deltaBytes=await input(deltaFile),delta=JSON.parse(deltaBytes),newSr=JSON.parse(newSrBytes),newNr=JSON.parse(newNrBytes);
  gate(delta.oldSpecSha256===sha(oldSpecBytes)&&delta.oldSourceReviewSha256===sha(oldSrBytes)&&delta.oldNarrationReviewSha256===sha(oldNrBytes)&&delta.passed===true&&delta.allChangedPagesActuallyRead===true&&newSr.pronunciationRevision.deltaReviewSha256===sha(deltaBytes)&&eq(newSr.pronunciationRevision,newNr.pronunciationRevision),'actual delta/raw review bindings '+key);
  const oldVoiceFile=path.join(a.workDirectory,'voice_state.json'),oldVoiceBytes=await maybe(oldVoiceFile),oldVoice=oldVoiceBytes?JSON.parse(oldVoiceBytes):null;
  if(oldVoice)gate(oldVoice.specSha===canon(s)&&eq(oldVoice.profile,next.profile)&&Object.keys(oldVoice.segments).every(id=>s.segments.some(z=>z.id===id)),'old canonical spec/profile/IDs '+key);
  const stateFile=path.join(b.workDirectory,'voice_state.json'),stateBytes=await input(stateFile),state=JSON.parse(stateBytes),receiptFile=path.join(b.workDirectory,'audio_reuse_receipt.json'),receiptBytes=await input(receiptFile),receipt=JSON.parse(receiptBytes);
  gate(state.status==='prepared'&&sha(stateBytes)===receipt.newVoiceStateSha256&&state.specSha===canon(t)&&eq(state.profile,next.profile)&&state.cloudServiceCalled===false,'new untouched prepared state/initial raw SHA '+key);
  gate(receipt.schemaVersion===1&&receipt.method==='approved-pi-revision-exact-local-wav-copy'&&receipt.courseId===a.courseId&&receipt.course===a.course&&receipt.lessonNo===a.lessonNo&&eq(receipt.scopePages,a.scopePages)&&at(receipt.oldRoot,oldRoot)&&at(receipt.newRoot,newRoot),'receipt identity '+key);
  gate(receipt.oldProductionPlanSha256===old.planSha256&&receipt.newProductionPlanSha256===next.planSha256&&receipt.oldSpecRawSha256===sha(oldSpecBytes)&&receipt.newSpecRawSha256===sha(newSpecBytes)&&receipt.oldCanonicalSpecSha256===canon(s)&&receipt.newCanonicalSpecSha256===canon(t)&&receipt.oldSourceReviewSha256===sha(oldSrBytes)&&receipt.newSourceReviewSha256===sha(newSrBytes)&&receipt.approvedProfileSha256===next.plan.voiceProfile.sha256&&receipt.approvedReferenceSha256===next.profile.referenceSha256&&receipt.oldVoiceStateSha256===(oldVoiceBytes?sha(oldVoiceBytes):null),'receipt all raw/canonical/voice/source hashes '+key);
  gate(receipt.remoteTtsCalls===0&&receipt.networkCalls===0&&receipt.publicWrites===0&&receipt.createdTimeline===false&&receipt.createdAsrApproval===false&&receipt.createdVisualApproval===false,'import receipt is local evidence only '+key);
  gate(typeof receipt.importedAt==='string'&&Number.isFinite(Date.parse(receipt.importedAt))&&state.createdAt===receipt.importedAt,'stable import timestamp '+key);
  const snapshotFile=path.join(b.workDirectory,'reused_source_voice_state_snapshot.json');
  if(oldVoiceBytes){const snapshot=await input(snapshotFile);gate(receipt.originalVoiceStateSnapshotFile===snapshotFile&&snapshot.equals(oldVoiceBytes),'old snapshot exact current checkpoint bytes '+key);oldVoiceSnapshots++;}else{gate(receipt.originalVoiceStateSnapshotFile===null&&!await maybe(snapshotFile),'no invented old checkpoint snapshot '+key);}
  const expectedImports=[],expectedSkipped=[],expectedEntries={},auth=[],wavRows=[];
  const expectedLedger=new Map();
  async function ledger(file,expected){const bb=await input(file),h=sha(bb);if(expected)gate(h===expected,'protected source input '+file);expectedLedger.set(file,h);}
  for(const [context,l,sp,nr,sr]of [[old,a,oldSpecBytes,oldNrBytes,oldSrBytes],[next,b,newSpecBytes,newNrBytes,newSrBytes]]){
   await ledger(context.planFile,context.planSha256);await ledger(context.plan.inventory.path,context.plan.inventory.sha256);await ledger(path.join(l.workDirectory,'script.json'),sha(sp));await ledger(path.join(l.workDirectory,'narration_review.json'),sha(nr));await ledger(l.reviewedNarrationFile,sha(sr));for(const name of CORE_NAMES)await ledger(l.sourceHashes[name].path,l.sourceHashes[name].sha256);
  }
  await ledger(next.plan.voiceProfile.path,next.plan.voiceProfile.sha256);await ledger(next.profile.referenceFile,next.profile.referenceSha256);await ledger(deltaFile,sha(deltaBytes));if(oldVoiceBytes)await ledger(oldVoiceFile,sha(oldVoiceBytes));
  for(const [id,e]of Object.entries(oldVoice?.segments||{}))if(e.status!=='completed'&&(e.status==='submitting'||e.eventId||e.result||e.startedAt)){
   gate(a.courseId==='dawua'&&a.lessonNo===2&&id==='p25-01'&&e.eventId===eventId&&e.status!=='completed'&&approval.oldSpecRawSha256===sha(oldSpecBytes),'no other unknown pending event '+key+'/'+id);await ledger(authFile,authSha);
   auth.push({authorizationFile:authFile,authorizationSha256:authSha,courseId:a.courseId,lessonNo:a.lessonNo,segmentId:id,oldEventId:e.eventId,oldCheckpointEntry:clone(e),previousOutcomeStillUnknown:true,maximumNewGenerations:1,oldEventRecordPreserved:true});authorizationCount++;
  }
  await directory(newRoot,path.join(b.workDirectory,'audio'));
  for(let j=0;j<s.segments.length;j++){
   const x=s.segments[j],y=t.segments[j],e=oldVoice?.segments?.[x.id],target=path.join(b.workDirectory,'audio',x.id+'.wav');
   if(auth.some(z=>z.segmentId===x.id)){gate(!Object.hasOwn(state.segments,x.id)&&!await maybe(target),'authorized unknown event not copied/new-generated yet '+key+'/'+x.id);expectedSkipped.push({id:x.id,page:x.page,reason:'explicit-human-one-segment-pending-regeneration',authorizationSha256:authSha,oldEventId:eventId});continue;}
   if(x.spokenText!==y.spokenText){changed++;if(e?.status==='completed')changedOldCompleted++;gate(!Object.hasOwn(state.segments,x.id)&&!await maybe(target),'changed segment must never be copied '+key+'/'+x.id);expectedSkipped.push({id:x.id,page:x.page,reason:'approved-pi-replacement-changed-spoken-text'});continue;}
   if(!e||e.status==='prepared'&&!e.eventId&&!e.result&&!e.startedAt){notCompleted++;gate(!Object.hasOwn(state.segments,x.id)&&!await maybe(target),'uncompleted old segment has no new audio '+key+'/'+x.id);expectedSkipped.push({id:x.id,page:x.page,reason:'source-not-yet-completed'});continue;}
   gate(e.status==='completed'&&x.id===y.id&&x.page===y.page&&x.title===y.title&&x.spokenText===y.spokenText&&x.captionText===y.captionText&&x.sourceNarrationSha256===y.sourceNarrationSha256,'exact same speech/caption/title/page/source SHA required '+key+'/'+x.id);
   const source=path.join(a.workDirectory,'audio',x.id+'.wav');await directory(oldRoot,path.dirname(source));
   const sourceStat=await regular(source),destStat=await regular(target);gate(path.dirname(await fs.realpath(source))===await fs.realpath(path.join(a.workDirectory,'audio'))&&path.dirname(await fs.realpath(target))===await fs.realpath(path.join(b.workDirectory,'audio')),'exact old/new audio course directory '+key+'/'+x.id);
   gate(sourceStat.dev!==destStat.dev||sourceStat.ino!==destStat.ino,'new WAV must not share old file identity '+key+'/'+x.id);
   const sourceBytes=await input(source),destBytes=await input(target);gate(sourceBytes.equals(destBytes)&&sha(sourceBytes)===e.sha256,'real WAV byte-for-byte identity/hash '+key+'/'+x.id);expectedLedger.set(source,e.sha256);
   const stats=independentPcm(destBytes,e,y.spokenText,key+'/'+x.id);
   expectedEntries[y.id]={status:'completed',audioPath:target,sha256:e.sha256,inspection:stats.inspection,charactersPerSecond:stats.charactersPerSecond,transcriptVerified:false,completedAt:e.completedAt,importedAt:receipt.importedAt,reuse:{method:'independent-copy-exact-spoken-caption-source-identity-and-approved-profile',sourceWorkDirectory:a.workDirectory,sourceSegmentId:x.id,sourceSpecRawSha256:sha(oldSpecBytes),sourceCanonicalSpecSha256:oldVoice.specSha,sourceVoiceStateSha256:sha(oldVoiceBytes),sourceEntrySha256:canon(e),sourceAudioSha256:e.sha256,oldCheckpointEntry:clone(e)}};
   expectedImports.push({id:y.id,page:y.page,audioSha256:e.sha256,sourceAudioPath:source,destinationAudioPath:target,sourceEntrySha256:canon(e),spokenTextSha256:sha(Buffer.from(y.spokenText)),captionTextSha256:sha(Buffer.from(y.captionText)),sourceNarrationSha256:y.sourceNarrationSha256});
   wavRows.push({id:y.id,source,destination:target,sha256:e.sha256,duration:stats.inspection.duration,sourceFileId:[sourceStat.dev,String(sourceStat.ino)],destinationFileId:[destStat.dev,String(destStat.ino)],sourceNlink:sourceStat.nlink,destinationNlink:destStat.nlink});imported++;
  }
  gate(eq(receipt.imports,expectedImports)&&eq(receipt.skipped,expectedSkipped)&&receipt.importedSegments===expectedImports.length&&receipt.expectedSegments===t.segments.length&&eq(receipt.authorizationProvenance,auth),'imports/skips/auth complete ordered classification '+key);
  gate(eq(receipt.protectedInputs,[...expectedLedger].map(([file,sha256])=>({file,sha256}))),'exact protected file ledger completeness/current hashes '+key);
  const expectedState={specSha:canon(t),profile:clone(next.profile),createdAt:receipt.importedAt,status:'prepared',segments:expectedEntries,cloudServiceCalled:false,audioImport:{method:'approved-pi-revision-exact-local-wav-copy',receiptPath:receiptFile,oldProductionRoot:oldRoot,oldProductionPlanSha256:oldPlanSha,oldVoiceStateSha256:oldVoiceBytes?sha(oldVoiceBytes):null,remoteTtsCalls:0},provenance:{authorizedPendingRegenerations:auth}};
  gate(eq(state,expectedState)&&bytes(expectedState).equals(stateBytes),'exact initial state, no remote event promoted from provenance '+key);
  const actualWavs=(await fs.readdir(path.join(b.workDirectory,'audio'))).sort(),expectedNames=expectedImports.map(z=>z.id+'.wav').sort();gate(eq(actualWavs,expectedNames),'only expected independently copied WAV files '+key);
  for(const p of receipt.protectedInputs)gate(await hashFile(p.file)===p.sha256,'protected ledger still current '+p.file);
  snapshots.push({source:stateFile,destination:path.join(newRoot,'audits','initial_voice_states',a.courseId,`lesson${String(a.lessonNo).padStart(2,'0')}.json`),bytes:stateBytes,sha256:sha(stateBytes),receiptSha256:sha(receiptBytes)});
  rows.push({courseId:a.courseId,lessonNo:a.lessonNo,preparedVoiceStateSha256:sha(stateBytes),receiptSha256:sha(receiptBytes),oldVoiceStateSha256:oldVoiceBytes?sha(oldVoiceBytes):null,imported:expectedImports.length,skipped:expectedSkipped,independentWavFiles:wavRows,passed:true});
 }
 gate(rows.length===56&&imported===1504&&changed===193&&changedOldCompleted===71&&notCompleted===2901&&authorizationCount===1,'expected total import/no-import classifications');
 for(const [file,h]of proofFiles)gate(await hashFile(file)===h,'source/state/receipt/ledger changed during full audit '+file);
 // Capture evidence only AFTER all 56 passed and all current states still have
 // the exact untouched prepared bytes. No state checkpoint is edited.
 for(const s of snapshots){const current=await fs.readFile(s.source);gate(current.equals(s.bytes)&&JSON.parse(current).status==='prepared','worker began before initial evidence capture '+s.source);await exclusive(s.destination,s.bytes);evidenceWritten.push(s.destination);}
 const initialProof=snapshots.map(({source,destination,sha256,receiptSha256})=>({source,destination,sha256,receiptSha256}));
 const report={schemaVersion:1,passed:true,auditType:'independent-real-pi-audio-import-and-initial-state-evidence',reviewer:'courses_2ab_pipeline_audit',startedAt,finishedAt:new Date().toISOString(),oldPlanSha256:oldPlanSha,newPlanSha256:newPlanSha,totals:{lessons:56,segments:4599,importedWavFiles:imported,changedSegmentsNotCopied:changed,changedOldCompletedToRegenerate:changedOldCompleted,sourceNotCompleted:notCompleted,singleAuthorizedUnknownPending:authorizationCount,oldVoiceSnapshots,immutableInitialStateByteCopies:initialProof.length},approvedPendingAuthorization:{file:authFile,sha256:authSha,courseId:'dawua',lessonNo:2,segmentId:'p25-01',oldEventId:eventId,maximumNewGenerations:1,oldOutcomeStillUnknown:true,newStateEntryAbsentAtAudit:true},initialVoiceStateEvidence:initialProof,rows,protectedUniqueFilesRehashed:proofFiles.size,limitations:'仅对实际字节、PCM格式时长、复用身份/审批/文件证据和仍为prepared的初始化状态做审计；不声称听审、视觉或ASR通过。初始化副本为不可变字节证据，不是生产检查点或成片完成凭证。',ownActions:{ttsCalls:0,workerStarts:0,publicWrites:0,audioEdits:0,sourceOrScriptOrPlanOrReviewOrProductionCheckpointEdits:0,visualPassesCreated:0,asrPassesCreated:0,voicePassesCreated:0}};
 return report;
}
gate(process.argv.length===2,'fixed roots, no command options');
let report;
try{report=await audit();}catch(error){report={schemaVersion:1,passed:false,status:'HOLD',startedAt,finishedAt:new Date().toISOString(),error:String(error.stack||error),initialSnapshotsWritten:evidenceWritten.length,initialSnapshotFiles:evidenceWritten,ownActions:{ttsCalls:0,workerStarts:0,publicWrites:0}};}
await ensureAuditDirectory(path.join(newRoot,'audits'));
const reportFile=path.join(newRoot,'audits','pi_audio_import_audit_'+new Date().toISOString().replace(/[:.]/g,'-')+'_'+crypto.randomBytes(3).toString('hex')+'.json'),reportBytes=bytes(report);await fs.writeFile(reportFile,reportBytes,{flag:'wx'});
console.log(JSON.stringify({passed:report.passed,report:reportFile,sha256:sha(reportBytes),totals:report.totals,error:report.error,ttsCalls:0,publicWrites:0}));if(!report.passed)process.exitCode=1;

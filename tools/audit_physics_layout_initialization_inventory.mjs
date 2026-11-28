// Independent read-only initialization audit. Only its uniquely named private
// audit report is created. No source commit, renderer, importer, review pass,
// queue operation, TTS/ASR request or publication exists in this module.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadLayoutRevision,verifyLayoutLessonBaseline,OLD_ROOT,LAYOUT_ROOT,EVIDENCE_ROOT,readExactFile} from './prepare_physics_layout_revision.mjs';
import {PUBLIC_ROOT,CORE_NAMES} from './full_physics_production_plan.mjs';

const PINS={plan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',selection:'8eaae4395173941e61c4a49102c54e12b7823d7cc965de12c6d082eb0d39bde6',oldPlan:'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',prepCode:'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',priorPublicAudit:'274a4bff8d1765795bf55136a47768e17d605c330d697f6faef1a3148fa8ce40'};
const priorAuditFile=path.join(OLD_ROOT,'audits/independent_stage_A07_current15_2026-10-24T14-59-10-377Z_67b7af30.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=(c,m)=>{if(!c)throw Error('Initialization integrity audit: '+m);};
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const evidence=[];
async function regular(root,file){
 const realRoot=await fs.realpath(root),rootStat=await fs.lstat(root);check(rootStat.isDirectory()&&!rootStat.isSymbolicLink(),'aliased root');
 const relative=path.relative(root,file);check(relative&&relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative),'escaped audit input');let current=root;
 for(const component of relative.split(path.sep).slice(0,-1)){current=path.join(current,component);const st=await fs.lstat(current);check(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(current)===path.join(realRoot,path.relative(root,current)),'aliased ancestor');}
 const st=await fs.lstat(file);check(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&await fs.realpath(file)===path.join(realRoot,relative),'input is not independent regular file');return st;
}
async function actualHash(root,file){const st=await regular(root,file),h=crypto.createHash('sha256');for await(const chunk of createReadStream(file))h.update(chunk);return {path:file,sha256:h.digest('hex'),bytes:st.size};}
async function expectHash(root,file,expected,{record=true}={}){const e=await actualHash(root,file);check(e.sha256===expected,'hash differs '+file);if(record)evidence.push({root,...e});return e;}
async function read(root,file,expected){const b=await readExactFile(root,file,expected);if(expected)evidence.push({root,path:file,sha256:expected,bytes:b.length});return b;}
async function absent(file){try{await fs.lstat(file);throw Error('Unexpected production output exists: '+file);}catch(e){if(e.code!=='ENOENT')throw e;}}

export async function main(args=process.argv.slice(2)){
 check(same(args,['--audit-initialized-root']),'only explicit fixed initialized-root audit is supported');
 const startedAt=new Date().toISOString();
 check(sha(await fs.readFile(path.resolve('tools/prepare_physics_layout_revision.mjs')))===PINS.prepCode,'prep code changed from independently supplied fixed SHA');
 const revision=await loadLayoutRevision(LAYOUT_ROOT),{oldContext,newContext,manifest,selection}=revision;
 check(newContext.planSha256===PINS.plan&&revision.manifestSha256===PINS.manifest&&revision.selectionSha256===PINS.selection&&oldContext.planSha256===PINS.oldPlan,'actual initialized immutable root hashes differ');
 const planEvidence=await expectHash(LAYOUT_ROOT,newContext.planFile,PINS.plan),manifestEvidence=await expectHash(LAYOUT_ROOT,path.join(LAYOUT_ROOT,'layout_revision_manifest.json'),PINS.manifest),selectionEvidence=await expectHash(LAYOUT_ROOT,path.join(LAYOUT_ROOT,'release_selection.json'),PINS.selection);
 await expectHash(OLD_ROOT,oldContext.planFile,PINS.oldPlan);
 check(manifest.lessons.length===56&&selection.lessons.length===56&&selection.fallbackAllowed===false,'selection scope/fallback changed');
 const oldCompleteVoices=[],liveOrNotCompleteVoices=[];
 for(const lesson of oldContext.plan.lessons){
  const file=path.join(lesson.workDirectory,'voice_state.json');let raw;
  try{raw=await read(OLD_ROOT,file);}catch(e){if(e.code!=='ENOENT')throw e;liveOrNotCompleteVoices.push({key:key(lesson),observedStatus:'missing',notFrozen:true});continue;}
  const voice=JSON.parse(raw);
  if(voice.status!=='audio_complete'){liveOrNotCompleteVoices.push({key:key(lesson),observedStatus:voice.status,notFrozen:true});continue;}
  const spec=JSON.parse(await read(OLD_ROOT,path.join(lesson.workDirectory,'script.json')));
  check(voice.specSha===sha(Buffer.from(JSON.stringify(spec)))&&same(voice.profile,oldContext.profile)&&same(Object.keys(voice.segments).sort(),spec.segments.map(s=>s.id).sort()),'completed old voice identity/coverage differs');
  const wavs=[];
  for(const s of spec.segments){const entry=voice.segments[s.id],expected=path.join(lesson.workDirectory,'audio',s.id+'.wav');check(entry.status==='completed'&&entry.audioPath===expected,'completed old WAV identity differs');wavs.push(await expectHash(OLD_ROOT,expected,entry.sha256));}
  const combined=await actualHash(OLD_ROOT,path.join(lesson.workDirectory,'narration.wav'));evidence.push({root:OLD_ROOT,...combined});
  evidence.push({root:OLD_ROOT,path:file,sha256:sha(raw),bytes:raw.length});oldCompleteVoices.push({key:key(lesson),voiceState:{path:file,sha256:sha(raw),bytes:raw.length},segmentCount:wavs.length,completeWavs:wavs,combinedAudio:combined,observedStatus:'audio_complete',beforeAfterStableOnly:true});
 }
 const lessons=[],rawPairs=[],certificates=[],seedRecords=[],holdSnapshots=[],coreSources=[];
 for(const row of manifest.lessons){
  const old=oldContext.plan.lessons.find(l=>key(l)===row.key),fresh=newContext.plan.lessons.find(l=>key(l)===row.key),selected=selection.lessons.find(l=>l.key===row.key);check(old&&fresh&&selected,'missing fixed lesson identity');
  const expectedLayout=row.courseId==='dawua'&&row.lessonNo!==7||row.courseId==='dawub'&&row.lessonNo!==1;
  check(row.selected===(expectedLayout?'layout':'pi')&&selected.selected===row.selected,'38/18 fixed selection differs');
  check(selected.selectedRoot===(expectedLayout?LAYOUT_ROOT:OLD_ROOT)&&selected.selectedPlanSha256===(expectedLayout?PINS.plan:PINS.oldPlan)&&selected.selectedWorkDirectory===(expectedLayout?fresh.workDirectory:old.workDirectory),'selected producer identity differs');
  for(const name of CORE_NAMES){check(same(row.oldSourceHashes[name],old.sourceHashes[name])&&same(row.newSourceHashes[name],fresh.sourceHashes[name]),'manifest source mapping differs');if(name!=='lesson.pdf')check(same(row.oldSourceHashes[name],row.newSourceHashes[name]),'non-PDF source changed');coreSources.push({key:row.key,name,...await expectHash(PUBLIC_ROOT,old.sourceHashes[name].path,old.sourceHashes[name].sha256)});}
  const refs=row.textInheritance,pairs=[['spec',path.join(old.workDirectory,'script.json')],['sourceReview',old.reviewedNarrationFile],['narrationReview',path.join(old.workDirectory,'narration_review.json')]];
  for(const [kind,oldPath]of pairs){const before=await read(OLD_ROOT,oldPath,refs[kind].sha256),after=await read(LAYOUT_ROOT,refs[kind].path,refs[kind].sha256);check(before.equals(after),'raw historical bytes differ');rawPairs.push({key:row.key,kind,oldPath,newPath:refs[kind].path,sha256:sha(before),bytes:before.length,byteIdentical:true});}
  const cb=await read(LAYOUT_ROOT,refs.certificate.path,refs.certificate.sha256),cert=JSON.parse(cb);check(cert.kind==='historical_actual_text_review_inheritance_not_new_reading'&&cert.oldProductionPlanSha256===PINS.oldPlan&&cert.newProductionPlanSha256===PINS.plan&&cert.courseId===row.courseId&&cert.lessonNo===row.lessonNo&&cert.rawScriptBytesUnchanged===true&&cert.rawReviewBytesUnchanged===true&&cert.newTextReadingPerformed===false&&cert.newListeningPerformed===false&&cert.newVisualReviewPerformed===false&&cert.newAsrInferencePerformed===false&&cert.productionApprovalCreated===false,'certificate broadened original review claims');certificates.push({key:row.key,...refs.certificate});
  const readiness=await verifyLayoutLessonBaseline(revision,fresh,{requireCommitted:true});
  if(expectedLayout){
   check(readiness.ready===false&&readiness.currentStatus==='old'&&readiness.reason==='waiting_for_exact_future_pdf_source_commit','future SHA mistaken for committed canonical');check(row.candidatePdf.sha256!==old.sourceHashes['lesson.pdf'].sha256&&fresh.sourceHashes['lesson.pdf'].sha256===row.candidatePdf.sha256,'candidate new PDF identity differs');
   const seed=JSON.parse(await read(LAYOUT_ROOT,row.upstreamHoldSeed.path,row.upstreamHoldSeed.sha256));check(seed.kind==='inherited_layout_revision_pending_actual_new_video_acceptance_seed'&&seed.newProductionPlanSha256===PINS.plan&&seed.actualNewMp4Inspected===false&&seed.holdResolved===false&&seed.publicationApproved===false&&same(seed.targetPages,row.targetPages),'hold seed claim/target differs');
   const activeBytes=await read(LAYOUT_ROOT,row.activeHoldFile),active=JSON.parse(activeBytes),expected=revision.expectedActiveHoldSentinels.find(h=>h.path===row.activeHoldFile);check(expected&&sha(activeBytes)===expected.sha256&&active.actualNewMp4Inspected===false&&active.holdResolved===false&&active.publicationApproved===false,'active pending sentinel missing/changed');evidence.push({root:LAYOUT_ROOT,path:row.activeHoldFile,sha256:sha(activeBytes),bytes:activeBytes.length});seedRecords.push({key:row.key,seed:row.upstreamHoldSeed,activeSentinel:{path:row.activeHoldFile,sha256:sha(activeBytes)},targetPages:row.targetPages});
  }else check(readiness.ready===true&&readiness.currentStatus==='old'&&same(old.sourceHashes,fresh.sourceHashes)&&row.candidatePdf===null&&row.upstreamHoldSeed===null,'unaffected old 18 changed');
  for(const snap of row.rawUpstreamHoldSnapshots){const original=await read(OLD_ROOT,snap.original.path,snap.original.sha256),copy=await read(LAYOUT_ROOT,snap.path,snap.sha256);check(original.equals(copy),'old raw hold bytes not preserved');holdSnapshots.push({key:row.key,original:snap.original,snapshot:{path:snap.path,sha256:snap.sha256},bytes:copy.length,byteIdentical:true});}
  for(const basename of ['source_commit_receipt.json','voice_state.json','audio_reuse_receipt.json','audio_reuse_operation.json','lesson-full.mp4','full_video_report.json','asr_review_full.json','visual_review_full.json','full_publication_receipt.json','publication_quality_gate.json'])await absent(path.join(fresh.workDirectory,basename));
  lessons.push({key:row.key,selected:row.selected,currentCanonicalPdfSha256:old.sourceHashes['lesson.pdf'].sha256,futurePdfSha256:fresh.sourceHashes['lesson.pdf'].sha256,actualReady:readiness.ready,currentStatus:readiness.currentStatus,sourceCommitPerformed:false});
 }
 check(rawPairs.length===168&&certificates.length===56&&seedRecords.length===38&&holdSnapshots.length===6&&coreSources.length===280,'actual initialized evidence count differs');
 const prior=JSON.parse(await read(OLD_ROOT,priorAuditFile,PINS.priorPublicAudit));check(prior.lessons.length===15&&prior.all56CompletionCertified===false,'previous integrity scope differs');
 const publicFiles=[],oldPublications=[];
 for(const priorLesson of prior.lessons){const lesson=oldContext.plan.lessons.find(l=>key(l)===priorLesson.key);check(lesson,'unknown prior published lesson');const receiptFile=path.join(lesson.workDirectory,'full_publication_receipt.json'),qualityFile=path.join(lesson.workDirectory,'publication_quality_gate.json'),receiptBytes=await read(OLD_ROOT,receiptFile,priorLesson.receiptSha256),qualityBytes=await read(OLD_ROOT,qualityFile,priorLesson.qualitySha256),receipt=JSON.parse(receiptBytes),quality=JSON.parse(qualityBytes);
  check(receipt.status==='published'&&receipt.pronunciationVerified===false&&receipt.captionSemanticAlignmentVerified===false&&quality.receiptSha256===sha(receiptBytes)&&quality.productionPlanSha256===PINS.oldPlan&&quality.pronunciationVerified===false&&quality.captionSemanticAlignmentVerified===false&&receipt.files.length===5,'historical publication binding/limitations differ');
  check(same(receipt.files,priorLesson.publicFiles.map(({actualSha256,actualBytes,actualReadSucceeded,...r})=>r)),'prior 75 published identities differ');
  for(const f of receipt.files){const actual=await expectHash(PUBLIC_ROOT,f.path,f.sha256);check(actual.bytes===f.bytes,'public byte size differs');publicFiles.push({key:priorLesson.key,...actual});}
  oldPublications.push({key:priorLesson.key,receipt:{path:receiptFile,sha256:sha(receiptBytes)},quality:{path:qualityFile,sha256:sha(qualityBytes)},unchangedFromPriorPinnedAudit:true});
 }
 check(publicFiles.length===75&&new Set(publicFiles.map(f=>f.path)).size===75,'published scope is not exact original75');
 // Second reads include only immutable originals, initialized evidence, already
 // published files and voices that were audio_complete at audit start. Active
 // partial checkpoints may legitimately grow and are deliberately not frozen.
 const unique=new Map();for(const e of evidence){const saved=unique.get(e.path);check(!saved||saved.sha256===e.sha256,'conflicting protected evidence');unique.set(e.path,e);}
 for(const e of unique.values()){const actual=await actualHash(e.root,e.path);check(actual.sha256===e.sha256&&actual.bytes===e.bytes,'protected input changed during audit: '+e.path);}
 const finishedAt=new Date().toISOString();
 const report={schemaVersion:1,kind:'independent_initialized_layout_revision_integrity_only',reviewer:'courses_2ab_inventory',startedAt,finishedAt,newRoot:LAYOUT_ROOT,oldRoot:OLD_ROOT,allCheckedInvariantsMatched:true,actualInitializationExists:true,newImmutableFiles:{plan:planEvidence,manifest:manifestEvidence,selection:selectionEvidence},priorPinnedPublicAudit:{path:priorAuditFile,sha256:PINS.priorPublicAudit},counts:{lessons:56,layoutSelected:38,piSelected:18,rawByteIdenticalPairs:168,textInheritanceCertificates:56,pendingHoldSeeds:38,pendingActiveSentinels:38,preservedRawUpstreamHoldSnapshots:6,currentCanonicalSourcesStillAtOldHash:280,oldPublishedReceiptQualityPairs:15,oldPublishedFilesUnchanged:75,oldVoicesAudioCompleteAtAuditStart:oldCompleteVoices.length,oldCompletedWavsHashed:oldCompleteVoices.reduce((n,v)=>n+v.segmentCount,0),protectedFilesBeforeAfter:unique.size,sourceCommits:0,audioImports:0,newMp4:0,newProductionPasses:0,ttsCalls:0},lessons,rawPairs,certificates,seedRecords,holdSnapshots,coreSources,oldCompleteVoices,liveOrNotCompleteVoices,oldPublications,publicFiles,sourceCommitsPerformed:false,newListeningPerformed:false,newVisualReviewPerformed:false,newAsrInferencePerformed:false,pronunciationVerified:false,captionSemanticAlignmentVerified:false,all56CompletionCertified:false,productionApprovalCreated:false,limitations:['This certifies only actual immutable initialization and byte/hash preservation, not source PDF commitment, imported audio, new rendering, new ASR, new visual review, hold resolution or release.','Only voices already audio_complete at audit start were captured and double-read; live incomplete or newly completing checkpoints were not frozen and their legitimate growth is not drift.','Historical publications retain their original pronunciationVerified=false and captionSemanticAlignmentVerified=false; no listening, semantic subtitle alignment or whole-course production completion is claimed.'],errors:[],unresolvedErrors:[]};
 const output=path.join(EVIDENCE_ROOT,'audits','independent_initialized_layout_inventory_'+finishedAt.replace(/[:.]/gu,'-')+'_'+crypto.randomBytes(4).toString('hex')+'.json');await regular(EVIDENCE_ROOT,path.join(EVIDENCE_ROOT,'USER_AUTHORIZATION.json'));const audits=await fs.lstat(path.dirname(output));check(audits.isDirectory()&&!audits.isSymbolicLink(),'private audit output directory not physical');const out=Buffer.from(JSON.stringify(report,null,2)+'\n');await fs.writeFile(output,out,{flag:'wx'});const saved=await actualHash(EVIDENCE_ROOT,output);check(saved.sha256===sha(out),'audit report write/read differs');console.log(JSON.stringify({output,...saved,counts:report.counts,scope:'initialization integrity only; no commit/import/render/review/release'}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

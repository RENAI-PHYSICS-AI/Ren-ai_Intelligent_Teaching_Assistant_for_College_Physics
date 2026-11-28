// UNUSED fixed B04 writer; only the unchanged 648b evidence bridge is used.
// No inference, listening, source/audio/hold modification or publication occurs.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,LAYOUT_ROOT} from './prepare_physics_layout_revision.mjs';
import {inspectAudioBundle} from './reuse_physics_layout_audio.mjs';
import {expectedImportedAudio} from './full_physics_layout_publication_gate.mjs';
import {createAsrInheritance,verifyAsrInheritance,validateInheritanceCertificateShape,ASR_INHERITANCE_NAME,OLD_ROOT,OLD_PLAN_SHA} from './physics_layout_asr_inheritance.mjs';

const self=fileURLToPath(import.meta.url),repo=path.dirname(path.dirname(self));
const hash=b=>createHash('sha256').update(b).digest('hex');
const need=(v,m)=>{if(!v)throw Error('Fixed B04 original-ASR inheritance: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const oldWork=path.join(OLD_ROOT,'dawub','lesson04'),newWork=path.join(LAYOUT_ROOT,'dawub','lesson04');
export const B04_CERTIFICATE_PATH=path.join(newWork,ASR_INHERITANCE_NAME);
export const B04_PINS=Object.freeze({
 plan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',
 pdf:'56050f9e41432fc5dbe9fa7851b42d959622b0df0d2e57ed525a38a081bc8dce',
 oldPdf:'07516babcd44dd6aabd685736e1bd3fbc0b15ba906e9d5d36affc5473b377070',
 script:'7fac7e6f474801b77ac446b67b38f28e31d7c632374a59cfa2a919e5942b60e5',
 voice:'c9a59f679c5524cad682e537c146a87fd3c0cbf596a7529557c3e8af826c5dc7',
 narrationReview:'5468255aea4e03f4ca776962782dfb669b12614e291d545f8cfdface7a41e73b',
 sourceReview:'acde03ce7bd1f504949cd0f6dd95011225dffacb70b2a1c92243b0663e0bcb0f',
 asrReview:'19315bc85b272e9aa9552c541eb8014b6df7e6b4bd3e6d38f5269ea7085f96b7',
 asrReport:'a2a6f3849ad526fb0606393ba13fecf73ee6fb275bb89337760c17c801c5346f',
 candidates:'1204559948d60271ff30055b7e7d081f249491e9960aae7d5cf78750eaccfd00',
 combined:'04b15c5604475de2928378d10c94cc4a7c26a4a201b2264b776d206dc2545960',
 timeline:'160fc61f2cf54db39c37b393262dfc28493c9eab04930584d14234fe5de258d7',
 captions:'75ce13f761b1baa8b425a042e999bbcbe9d8e2b57a9fc44a680f1f14e30e7ecc',
 srt:'dc6e46cbc5461df121e0de5c0d59a44723373c36c2bb371cbdef6f3fd0f8b85e',
});
const coreHashes={
 'lesson.md':'852a2a277a3565f6bf83d1244bbd649da2e3041e9717fa609399e2c0e04cf518',
 'lesson.pdf':B04_PINS.pdf,
 'lesson.pptx':'2fae6af23027b30d5fbdbf286d9778d9024702cb28529f67045b2d9d8dd340ce',
 '逐字稿.md':'51fe3c19d10a22609efdff3a4f244f53f5f26fc71c693d337b6231d9e6c9b53e',
 '逐字稿.pdf':'981a03f48f633fe43e6390b0dd0a4910808328541a801a744c1eb18ee5fbb30e',
};
const toolHashes={
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
};
const rawRefs=[
 [OLD_ROOT,path.join(oldWork,'script.json'),B04_PINS.script],
 [LAYOUT_ROOT,path.join(newWork,'script.json'),B04_PINS.script],
 [OLD_ROOT,path.join(oldWork,'voice_state.json'),B04_PINS.voice],
 ...[[OLD_ROOT,oldWork],[LAYOUT_ROOT,newWork]].map(([r,w])=>[r,path.join(w,'narration_review.json'),B04_PINS.narrationReview]),
 ...[OLD_ROOT,LAYOUT_ROOT].map(r=>[r,path.join(r,'reviewed_narration','dawub','lesson04.json'),B04_PINS.sourceReview]),
 [OLD_ROOT,path.join(oldWork,'asr_review_full.json'),B04_PINS.asrReview],
 [OLD_ROOT,path.join(oldWork,'local_asr','local_asr_report.json'),B04_PINS.asrReport],
 [OLD_ROOT,path.join(oldWork,'local_asr','review_candidates.json'),B04_PINS.candidates],
];
export function parseB04Arguments(args){
 need(Array.isArray(args)&&args.length===1&&['--inspect','--create-certificate'].includes(args[0]),'one explicit fixed mode; no root/lesson/model options');return args[0];
}
export function requireExactCopiedBytes(actual,expected){need(Buffer.isBuffer(actual)&&Buffer.isBuffer(expected)&&actual.equals(expected),'actual imported bytes differ');return true;}
export function validateB04Context(revision,oldLesson,newLesson){
 need(revision?.oldContext?.root===OLD_ROOT&&revision.newContext?.root===LAYOUT_ROOT&&revision.oldContext.planSha256===OLD_PLAN_SHA&&revision.newContext.planSha256===B04_PINS.plan&&revision.manifestSha256===B04_PINS.manifest,'fixed immutable roots/plans/manifest differ');
 for(const [ctx,l,w]of [[revision.oldContext,oldLesson,oldWork],[revision.newContext,newLesson,newWork]]){
  need(l?.courseId==='dawub'&&l.lessonNo===4&&l.workDirectory===w&&same(l.scopePages,Array.from({length:30},(_,i)=>i+1)),'fixed B04 exact 30-page scope');
  need(same(ctx.plan.lessons.filter(x=>x.courseId==='dawub'&&x.lessonNo===4),[l]),'not exact unique immutable B04 lesson');
 }
 for(const[n,h]of Object.entries(coreHashes))need(newLesson.sourceHashes?.[n]?.sha256===h&&oldLesson.sourceHashes?.[n]?.sha256===(n==='lesson.pdf'?B04_PINS.oldPdf:h)&&newLesson.sourceHashes[n].path===oldLesson.sourceHashes[n].path,'fixed B04 five-source baseline differs: '+n);
 return true;
}
export function validateB04Baseline(baseline){
 need(baseline?.ready===true&&baseline.currentStatus==='new'&&baseline.sourceCommitRequired===true&&sha(baseline.receiptSha256)&&baseline.row?.key==='dawub-04'&&same(baseline.row.targetPages,[19]),'actual exact single-target source commit required');return true;
}
const bundlePins=[['oldSpec','script'],['newSpec','script'],['voiceBytes','voice'],['combinedBytes','combined'],['timelineBytes','timeline'],['captionBytes','captions'],['srtBytes','srt']];
export function validateB04BundleDigests(digests,ids,specIds){
 for(const[k,h]of bundlePins)need(digests?.[k]===B04_PINS[h],'fixed original audio/text byte binding differs: '+k);
 need(Array.isArray(ids)&&ids.length===88&&new Set(ids).size===88&&same(ids,specIds),'all 88 same-ID original segments required');return true;
}
export function validateB04Bundle(bundle){
 const digests={};for(const[k]of bundlePins){need(Buffer.isBuffer(bundle?.[k]),'fixed original audio/text bytes missing: '+k);digests[k]=hash(bundle[k]);}
 return validateB04BundleDigests(digests,bundle.rows?.map(r=>r.id),bundle.spec?.segments?.map(s=>s.id));
}
export function validateB04Certificate(c){
 validateInheritanceCertificateShape(c);
 need(c.courseId==='dawub'&&c.lessonNo===4&&same(c.scopePages,Array.from({length:30},(_,i)=>i+1))&&c.oldRoot===OLD_ROOT&&c.newRoot===LAYOUT_ROOT&&c.oldProductionPlanSha256===OLD_PLAN_SHA&&c.newProductionPlanSha256===B04_PINS.plan,'certificate fixed B04 identity differs');
 need(c.rawScriptSha256===B04_PINS.script&&c.oldVoiceStateSha256===B04_PINS.voice&&c.narrationReviewSha256===B04_PINS.narrationReview&&c.sourceReviewSha256===B04_PINS.sourceReview,'certificate fixed original raw bytes differ');
 for(const[k,n,h]of [['originalIndependentReview','asr_review_full.json','asrReview'],['originalAsrReport',path.join('local_asr','local_asr_report.json'),'asrReport'],['originalCandidates',path.join('local_asr','review_candidates.json'),'candidates']])need(c[k]?.path===path.join(oldWork,n)&&c[k].sha256===B04_PINS[h],'certificate original ASR reference differs: '+k);
 need(c.originalIndependentReview.wasActuallyPassed===true,'original actually passed review missing');
 need(same(c.holdInheritance,{kind:'no-original-asr-hold',pendingAutomaticallyResolved:false}),'B04 cannot inherit a human-phrase/unknown hold branch');
 need(Array.isArray(c.segmentIds)&&c.segmentIds.length===88&&new Set(c.segmentIds).size===88&&c.wavMappings?.length===88&&same(c.wavMappings.map(r=>r.id),c.segmentIds),'certificate 88 unique exact WAV mappings required');return c;
}
function identity(st){need(st?.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'certificate must be independent regular nlink1');return {dev:st.dev,ino:st.ino,nlink:st.nlink,size:st.size};}
// Fixed-path kernel. Dependency injection is only for RAM fixtures, never CLI.
export async function persistB04Certificate(mode,certificate,{read,open,lstat,reverify,verifyUnchanged}){
 parseB04Arguments([mode]);validateB04Certificate(certificate);const data=bytes(certificate),file=B04_CERTIFICATE_PATH;
 await verifyUnchanged();if(mode==='--inspect')return {written:false,data};
 let existing,expectedIdentity;try{expectedIdentity=identity(await lstat(file));existing=await read(file);}catch(e){if(e.code!=='ENOENT')throw e;}
 let written=false;
 if(existing)need(existing.equals(data),'existing certificate refuses overwrite/rebind');
 else{
  const f=await open(file,'wx');try{await f.writeFile(data);await f.sync();expectedIdentity=identity(await f.stat());}finally{await f.close();}written=true;
 }
 const saved=async()=>{need(same(identity(await lstat(file)),expectedIdentity),'saved certificate identity changed');requireExactCopiedBytes(await read(file),data);};
 await saved();await reverify(certificate);await verifyUnchanged();await saved();return {written,data};
}
async function toolPins(){for(const[n,h]of Object.entries(toolHashes))need(hash(await fs.readFile(path.join(repo,'tools',n)))===h,'frozen helper drift: '+n);}
async function fixedRawAndNoHold(){
 for(const[r,f,h]of rawRefs)await readExactFile(r,f,h);
 // A new/unknown B04 hold must not enter the bridge's unrelated three-phrase route.
 for(const w of [oldWork,newWork]){let st;try{st=await fs.lstat(path.join(w,'asr_review_hold.json'));}catch(e){if(e.code!=='ENOENT')throw e;}need(st===undefined,'B04 original/new ASR hold appeared; stop, do not inherit');}
}
export async function main(args=process.argv.slice(2)){
 const mode=parseB04Arguments(args);await toolPins();const selfHash=hash(await fs.readFile(self)),revision=await loadLayoutRevision();
 const oldLesson=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawub'&&l.lessonNo===4),newLesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawub'&&l.lessonNo===4);validateB04Context(revision,oldLesson,newLesson);
 const baseline=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateB04Baseline(baseline);await fixedRawAndNoHold();
 const input={oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson},bundle=await inspectAudioBundle(input);validateB04Bundle(bundle);
 const receiptPath=path.join(newWork,'audio_reuse_receipt.json'),receiptRaw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=JSON.parse(receiptRaw),expected=expectedImportedAudio(revision,newLesson,bundle,receipt.createdAt);
 need(same(receipt,expected.receipt),'actual imported-audio receipt differs');for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
 const operationPath=path.join(newWork,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 need(same(operation,{schemaVersion:1,createdAt:receipt.createdAt,courseId:'dawub',lessonNo:4,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:B04_PINS.voice,scriptSha256:B04_PINS.script}),'actual owned import operation differs');
 const certificate=validateB04Certificate(await createAsrInheritance(input));
 const verifyUnchanged=async()=>{
  await toolPins();need(hash(await fs.readFile(self))===selfHash,'writer drift');await fixedRawAndNoHold();
  requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,receiptPath,hash(receiptRaw)),receiptRaw);requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,operationPath,hash(operationRaw)),operationRaw);
  for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
  for(const e of bundle.inputs){const root=e.path.startsWith(LAYOUT_ROOT+path.sep)?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,e.path,e.sha256);}
  const again=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateB04Baseline(again);need(again.receiptSha256===baseline.receiptSha256,'source commit drift');
 };
 const result=await persistB04Certificate(mode,certificate,{read:f=>readExactFile(LAYOUT_ROOT,f),open:(f,flags)=>fs.open(f,flags),lstat:f=>fs.lstat(f),reverify:c=>verifyAsrInheritance(c,input),verifyUnchanged});
 return {kind:'fixed_B04_original_evidence_inheritance_not_new_review',mode,segments:88,certificatePath:B04_CERTIFICATE_PATH,certificateSha256:hash(result.data),certificateWritten:result.written,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

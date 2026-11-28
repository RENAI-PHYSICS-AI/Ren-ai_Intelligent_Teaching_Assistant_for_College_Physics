// UNUSED fixed A14 writer; only the unchanged 648b evidence bridge is used.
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
const need=(v,m)=>{if(!v)throw Error('Fixed A14 original-ASR inheritance: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const oldWork=path.join(OLD_ROOT,'dawua','lesson14'),newWork=path.join(LAYOUT_ROOT,'dawua','lesson14');
export const A14_CERTIFICATE_PATH=path.join(newWork,ASR_INHERITANCE_NAME);
export const A14_PINS=Object.freeze({
 plan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',
 pdf:'26eb65257f96a13f5c0dd575b34520e66a2a777fc527093978de8727fab85eec',
 oldPdf:'132df99bec5721165b83467af8e5e81c5e5cfc04d2fa9941fc113f59391a232b',
 script:'4b9b032d7d24cbb85ab5873f675f0a6dff2de638797ee77a768703493b19f358',
 voice:'c2bbf6cb2ec48328e74acb772705093c57c36563c2bf758b029b6e58457cbf09',
 narrationReview:'568133986f3efb27f137718f9143c861d05f73e24cb315bc66dc8421473b4a13',
 sourceReview:'360952a39780b4bddee82ad966b5c462c2c075343bad17660e658d900dd68033',
 asrReview:'45878cd6cf602657dd80c147c8cb0647b065b6ab67efaa6f45bdc9c7776488e3',
 asrReport:'9348293c7309f0efb3b15739813f2167325f93c435a02ad3da799905bfb7a2d7',
 candidates:'cdb178f13c58487f44f58ce110f4482bd8fc23901e656527da1a48cb6ffa83ce',
 combined:'1e5e6a25e8af8898041749bfaa15793d1731c9fd124569be6ef1a12498fcd4c0',
 timeline:'522f8042691e190025d2f046c15d0eee33b38eac7cdf854b86055f588a9f9131',
 captions:'a51c6fe7ee96fc4d78717bf53b73caa412cd9871c37702b7804674e6f80b65a1',
 srt:'d3e84627518726c7b3b521016ae25d4b427e6f594b1abefd312aaf7df44cbd51',
});
const coreHashes={
 'lesson.md':'e3aa4b4ca5ea088c2730470ec5758653fc1ba851f447cc42436b12e62a040856',
 'lesson.pdf':A14_PINS.pdf,
 'lesson.pptx':'a8ab785d47bf1b5e02f7811180e2608b5736b5e5624d856537c29b9938c13049',
 '逐字稿.md':'d85a99afbda873005f3aac287398758043401d1f4259004857004157faf014c6',
 '逐字稿.pdf':'99888440d877d237e271e2604dd23f14b4034f1d46aecefb04dda82b39241872',
};
const toolHashes={
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
};
const rawRefs=[
 [OLD_ROOT,path.join(oldWork,'script.json'),A14_PINS.script],
 [LAYOUT_ROOT,path.join(newWork,'script.json'),A14_PINS.script],
 [OLD_ROOT,path.join(oldWork,'voice_state.json'),A14_PINS.voice],
 ...[[OLD_ROOT,oldWork],[LAYOUT_ROOT,newWork]].map(([r,w])=>[r,path.join(w,'narration_review.json'),A14_PINS.narrationReview]),
 ...[OLD_ROOT,LAYOUT_ROOT].map(r=>[r,path.join(r,'reviewed_narration','dawua','lesson14.json'),A14_PINS.sourceReview]),
 [OLD_ROOT,path.join(oldWork,'asr_review_full.json'),A14_PINS.asrReview],
 [OLD_ROOT,path.join(oldWork,'local_asr','local_asr_report.json'),A14_PINS.asrReport],
 [OLD_ROOT,path.join(oldWork,'local_asr','review_candidates.json'),A14_PINS.candidates],
];
export function parseA14Arguments(args){
 need(Array.isArray(args)&&args.length===1&&['--inspect','--create-certificate'].includes(args[0]),'one explicit fixed mode; no root/lesson/model options');return args[0];
}
export function requireExactCopiedBytes(actual,expected){need(Buffer.isBuffer(actual)&&Buffer.isBuffer(expected)&&actual.equals(expected),'actual imported bytes differ');return true;}
export function validateA14Context(revision,oldLesson,newLesson){
 need(revision?.oldContext?.root===OLD_ROOT&&revision.newContext?.root===LAYOUT_ROOT&&revision.oldContext.planSha256===OLD_PLAN_SHA&&revision.newContext.planSha256===A14_PINS.plan&&revision.manifestSha256===A14_PINS.manifest,'fixed immutable roots/plans/manifest differ');
 for(const [ctx,l,w]of [[revision.oldContext,oldLesson,oldWork],[revision.newContext,newLesson,newWork]]){
  need(l?.courseId==='dawua'&&l.lessonNo===14&&l.workDirectory===w&&same(l.scopePages,Array.from({length:31},(_,i)=>i+1)),'fixed A14 exact 31-page scope');
  need(same(ctx.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===14),[l]),'not exact unique immutable A14 lesson');
 }
 for(const[n,h]of Object.entries(coreHashes))need(newLesson.sourceHashes?.[n]?.sha256===h&&oldLesson.sourceHashes?.[n]?.sha256===(n==='lesson.pdf'?A14_PINS.oldPdf:h)&&newLesson.sourceHashes[n].path===oldLesson.sourceHashes[n].path,'fixed A14 five-source baseline differs: '+n);
 return true;
}
export function validateA14Baseline(baseline){
 need(baseline?.ready===true&&baseline.currentStatus==='new'&&baseline.sourceCommitRequired===true&&sha(baseline.receiptSha256)&&baseline.row?.key==='dawua-14'&&same(baseline.row.targetPages,[14]),'actual exact single-target source commit required');return true;
}
const bundlePins=[['oldSpec','script'],['newSpec','script'],['voiceBytes','voice'],['combinedBytes','combined'],['timelineBytes','timeline'],['captionBytes','captions'],['srtBytes','srt']];
export function validateA14BundleDigests(digests,ids,specIds){
 for(const[k,h]of bundlePins)need(digests?.[k]===A14_PINS[h],'fixed original audio/text byte binding differs: '+k);
 need(Array.isArray(ids)&&ids.length===68&&new Set(ids).size===68&&same(ids,specIds),'all 68 same-ID original segments required');return true;
}
export function validateA14Bundle(bundle){
 const digests={};for(const[k]of bundlePins){need(Buffer.isBuffer(bundle?.[k]),'fixed original audio/text bytes missing: '+k);digests[k]=hash(bundle[k]);}
 return validateA14BundleDigests(digests,bundle.rows?.map(r=>r.id),bundle.spec?.segments?.map(s=>s.id));
}
export function validateA14Certificate(c){
 validateInheritanceCertificateShape(c);
 need(c.courseId==='dawua'&&c.lessonNo===14&&same(c.scopePages,Array.from({length:31},(_,i)=>i+1))&&c.oldRoot===OLD_ROOT&&c.newRoot===LAYOUT_ROOT&&c.oldProductionPlanSha256===OLD_PLAN_SHA&&c.newProductionPlanSha256===A14_PINS.plan,'certificate fixed A14 identity differs');
 need(c.rawScriptSha256===A14_PINS.script&&c.oldVoiceStateSha256===A14_PINS.voice&&c.narrationReviewSha256===A14_PINS.narrationReview&&c.sourceReviewSha256===A14_PINS.sourceReview,'certificate fixed original raw bytes differ');
 for(const[k,n,h]of [['originalIndependentReview','asr_review_full.json','asrReview'],['originalAsrReport',path.join('local_asr','local_asr_report.json'),'asrReport'],['originalCandidates',path.join('local_asr','review_candidates.json'),'candidates']])need(c[k]?.path===path.join(oldWork,n)&&c[k].sha256===A14_PINS[h],'certificate original ASR reference differs: '+k);
 need(c.originalIndependentReview.wasActuallyPassed===true,'original actually passed review missing');
 need(same(c.holdInheritance,{kind:'no-original-asr-hold',pendingAutomaticallyResolved:false}),'A14 cannot inherit a human-phrase/unknown hold branch');
 need(Array.isArray(c.segmentIds)&&c.segmentIds.length===68&&new Set(c.segmentIds).size===68&&c.wavMappings?.length===68&&same(c.wavMappings.map(r=>r.id),c.segmentIds),'certificate 68 unique exact WAV mappings required');return c;
}
function identity(st){need(st?.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'certificate must be independent regular nlink1');return {dev:st.dev,ino:st.ino,nlink:st.nlink,size:st.size};}
// Fixed-path kernel. Dependency injection is only for RAM fixtures, never CLI.
export async function persistA14Certificate(mode,certificate,{read,open,lstat,reverify,verifyUnchanged}){
 parseA14Arguments([mode]);validateA14Certificate(certificate);const data=bytes(certificate),file=A14_CERTIFICATE_PATH;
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
 // A new/unknown A14 hold must not enter the bridge's unrelated three-phrase route.
 for(const w of [oldWork,newWork]){let st;try{st=await fs.lstat(path.join(w,'asr_review_hold.json'));}catch(e){if(e.code!=='ENOENT')throw e;}need(st===undefined,'A14 original/new ASR hold appeared; stop, do not inherit');}
}
export async function main(args=process.argv.slice(2)){
 const mode=parseA14Arguments(args);await toolPins();const selfHash=hash(await fs.readFile(self)),revision=await loadLayoutRevision();
 const oldLesson=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===14),newLesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===14);validateA14Context(revision,oldLesson,newLesson);
 const baseline=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA14Baseline(baseline);await fixedRawAndNoHold();
 const input={oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson},bundle=await inspectAudioBundle(input);validateA14Bundle(bundle);
 const receiptPath=path.join(newWork,'audio_reuse_receipt.json'),receiptRaw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=JSON.parse(receiptRaw),expected=expectedImportedAudio(revision,newLesson,bundle,receipt.createdAt);
 need(same(receipt,expected.receipt),'actual imported-audio receipt differs');for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
 const operationPath=path.join(newWork,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 need(same(operation,{schemaVersion:1,createdAt:receipt.createdAt,courseId:'dawua',lessonNo:14,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:A14_PINS.voice,scriptSha256:A14_PINS.script}),'actual owned import operation differs');
 const certificate=validateA14Certificate(await createAsrInheritance(input));
 const verifyUnchanged=async()=>{
  await toolPins();need(hash(await fs.readFile(self))===selfHash,'writer drift');await fixedRawAndNoHold();
  requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,receiptPath,hash(receiptRaw)),receiptRaw);requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,operationPath,hash(operationRaw)),operationRaw);
  for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
  for(const e of bundle.inputs){const root=e.path.startsWith(LAYOUT_ROOT+path.sep)?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,e.path,e.sha256);}
  const again=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA14Baseline(again);need(again.receiptSha256===baseline.receiptSha256,'source commit drift');
 };
 const result=await persistA14Certificate(mode,certificate,{read:f=>readExactFile(LAYOUT_ROOT,f),open:(f,flags)=>fs.open(f,flags),lstat:f=>fs.lstat(f),reverify:c=>verifyAsrInheritance(c,input),verifyUnchanged});
 return {kind:'fixed_A14_original_evidence_inheritance_not_new_review',mode,segments:68,certificatePath:A14_CERTIFICATE_PATH,certificateSha256:hash(result.data),certificateWritten:result.written,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

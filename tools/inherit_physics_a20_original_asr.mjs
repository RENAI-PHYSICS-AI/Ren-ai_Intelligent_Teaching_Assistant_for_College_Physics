// UNUSED fixed A20 writer; only the unchanged 648b evidence bridge is used.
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
const need=(v,m)=>{if(!v)throw Error('Fixed A20 original-ASR inheritance: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const oldWork=path.join(OLD_ROOT,'dawua','lesson20'),newWork=path.join(LAYOUT_ROOT,'dawua','lesson20');
export const A20_CERTIFICATE_PATH=path.join(newWork,ASR_INHERITANCE_NAME);
export const A20_PINS=Object.freeze({
 plan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',
 pdf:'617115195a46767d5deefff76a6c12b215ffb92105fc7d6bc082842cdac70c88',
 oldPdf:'800e80c64712ed1108de1dd4f35be337d787a15eaba5801ac1988182af621c96',
 script:'63c6b76f7ec5ceabda36e0b511172bacae7cd90cb7c0a763cb99d6f42f893802',
 voice:'251e867b8cff8e70fd57936f0180961caa4583049ea0b5622fb5608e336814dd',
 narrationReview:'4c0cdcac559bc0f24322d70d7b4b054fac069c42c0e22c8f53aa49d2e40ca3d6',
 sourceReview:'91a26b812e0b273224b4c3c31fd3bb43a54c05a051a3051532b03911406fada4',
 asrReview:'c7bcb38d396b4dff220a37f1e657e3e2f00ce3c0a40fa56d9972236ddacdeab7',
 asrReport:'888f6a08d33d07f44d49502e14d80b44a7441b2398d7faad2304972a97242e3b',
 candidates:'14bcac15a4c90f05d2e255ca160392f8cf0882af2bfa636c47bb8e0d50152ef5',
 combined:'0efff20e3f00c18c1c1551aa8bebfcf08cfe248a317bd3af09e6dea6fb1ff451',
 timeline:'8091ea50d8ae484f7a5d20e8b353650bdc40443dbc2743eb4284ca227468498f',
 captions:'0c4475017b7c96cd4e1bc158c8f70cf53cb7777189af6b5270fe745a78ed23a9',
 srt:'bc297cf642632786755b82d126d60c467e412aab13081a32bb981c15ca30a1f5',
});
const coreHashes={
 'lesson.md':'9e231ca6325394dce482cfe911c19b962edf6f3b71421c8ae4869445dd64322d',
 'lesson.pdf':A20_PINS.pdf,
 'lesson.pptx':'3b17c20ff26855b8810c308eda7f489a0dff3dea586ca5f338231f6bf98423e3',
 '逐字稿.md':'4d894409729ccb1215977971dbe30640ebafb9dbdfb336cbfd02ae23dbac31ce',
 '逐字稿.pdf':'6921edbe74b3d7aeda57969b87a11b3fa0f0dd001369437afc2aa7467e812c69',
};
const toolHashes={
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
};
const rawRefs=[
 [OLD_ROOT,path.join(oldWork,'script.json'),A20_PINS.script],
 [LAYOUT_ROOT,path.join(newWork,'script.json'),A20_PINS.script],
 [OLD_ROOT,path.join(oldWork,'voice_state.json'),A20_PINS.voice],
 ...[[OLD_ROOT,oldWork],[LAYOUT_ROOT,newWork]].map(([r,w])=>[r,path.join(w,'narration_review.json'),A20_PINS.narrationReview]),
 ...[OLD_ROOT,LAYOUT_ROOT].map(r=>[r,path.join(r,'reviewed_narration','dawua','lesson20.json'),A20_PINS.sourceReview]),
 [OLD_ROOT,path.join(oldWork,'asr_review_full.json'),A20_PINS.asrReview],
 [OLD_ROOT,path.join(oldWork,'local_asr','local_asr_report.json'),A20_PINS.asrReport],
 [OLD_ROOT,path.join(oldWork,'local_asr','review_candidates.json'),A20_PINS.candidates],
];
export function parseA20Arguments(args){
 need(Array.isArray(args)&&args.length===1&&['--inspect','--create-certificate'].includes(args[0]),'one explicit fixed mode; no root/lesson/model options');return args[0];
}
export function requireExactCopiedBytes(actual,expected){need(Buffer.isBuffer(actual)&&Buffer.isBuffer(expected)&&actual.equals(expected),'actual imported bytes differ');return true;}
export function validateA20Context(revision,oldLesson,newLesson){
 need(revision?.oldContext?.root===OLD_ROOT&&revision.newContext?.root===LAYOUT_ROOT&&revision.oldContext.planSha256===OLD_PLAN_SHA&&revision.newContext.planSha256===A20_PINS.plan&&revision.manifestSha256===A20_PINS.manifest,'fixed immutable roots/plans/manifest differ');
 for(const [ctx,l,w]of [[revision.oldContext,oldLesson,oldWork],[revision.newContext,newLesson,newWork]]){
  need(l?.courseId==='dawua'&&l.lessonNo===20&&l.workDirectory===w&&same(l.scopePages,Array.from({length:31},(_,i)=>i+1)),'fixed A20 exact 31-page scope');
  need(same(ctx.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===20),[l]),'not exact unique immutable A20 lesson');
 }
 for(const[n,h]of Object.entries(coreHashes))need(newLesson.sourceHashes?.[n]?.sha256===h&&oldLesson.sourceHashes?.[n]?.sha256===(n==='lesson.pdf'?A20_PINS.oldPdf:h)&&newLesson.sourceHashes[n].path===oldLesson.sourceHashes[n].path,'fixed A20 five-source baseline differs: '+n);
 return true;
}
export function validateA20Baseline(baseline){
 need(baseline?.ready===true&&baseline.currentStatus==='new'&&baseline.sourceCommitRequired===true&&sha(baseline.receiptSha256)&&baseline.row?.key==='dawua-20'&&same(baseline.row.targetPages,[11,16,18,22,25,28]),'actual exact single-target source commit required');return true;
}
const bundlePins=[['oldSpec','script'],['newSpec','script'],['voiceBytes','voice'],['combinedBytes','combined'],['timelineBytes','timeline'],['captionBytes','captions'],['srtBytes','srt']];
export function validateA20BundleDigests(digests,ids,specIds){
 for(const[k,h]of bundlePins)need(digests?.[k]===A20_PINS[h],'fixed original audio/text byte binding differs: '+k);
 need(Array.isArray(ids)&&ids.length===87&&new Set(ids).size===87&&same(ids,specIds),'all 87 same-ID original segments required');return true;
}
export function validateA20Bundle(bundle){
 const digests={};for(const[k]of bundlePins){need(Buffer.isBuffer(bundle?.[k]),'fixed original audio/text bytes missing: '+k);digests[k]=hash(bundle[k]);}
 return validateA20BundleDigests(digests,bundle.rows?.map(r=>r.id),bundle.spec?.segments?.map(s=>s.id));
}
export function validateA20Certificate(c){
 validateInheritanceCertificateShape(c);
 need(c.courseId==='dawua'&&c.lessonNo===20&&same(c.scopePages,Array.from({length:31},(_,i)=>i+1))&&c.oldRoot===OLD_ROOT&&c.newRoot===LAYOUT_ROOT&&c.oldProductionPlanSha256===OLD_PLAN_SHA&&c.newProductionPlanSha256===A20_PINS.plan,'certificate fixed A20 identity differs');
 need(c.rawScriptSha256===A20_PINS.script&&c.oldVoiceStateSha256===A20_PINS.voice&&c.narrationReviewSha256===A20_PINS.narrationReview&&c.sourceReviewSha256===A20_PINS.sourceReview,'certificate fixed original raw bytes differ');
 for(const[k,n,h]of [['originalIndependentReview','asr_review_full.json','asrReview'],['originalAsrReport',path.join('local_asr','local_asr_report.json'),'asrReport'],['originalCandidates',path.join('local_asr','review_candidates.json'),'candidates']])need(c[k]?.path===path.join(oldWork,n)&&c[k].sha256===A20_PINS[h],'certificate original ASR reference differs: '+k);
 need(c.originalIndependentReview.wasActuallyPassed===true,'original actually passed review missing');
 need(same(c.holdInheritance,{kind:'no-original-asr-hold',pendingAutomaticallyResolved:false}),'A20 cannot inherit a human-phrase/unknown hold branch');
 need(Array.isArray(c.segmentIds)&&c.segmentIds.length===87&&new Set(c.segmentIds).size===87&&c.wavMappings?.length===87&&same(c.wavMappings.map(r=>r.id),c.segmentIds),'certificate 87 unique exact WAV mappings required');return c;
}
function identity(st){need(st?.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'certificate must be independent regular nlink1');return {dev:st.dev,ino:st.ino,nlink:st.nlink,size:st.size};}
// Fixed-path kernel. Dependency injection is only for RAM fixtures, never CLI.
export async function persistA20Certificate(mode,certificate,{read,open,lstat,reverify,verifyUnchanged}){
 parseA20Arguments([mode]);validateA20Certificate(certificate);const data=bytes(certificate),file=A20_CERTIFICATE_PATH;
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
 // A new/unknown A20 hold must not enter the bridge's unrelated three-phrase route.
 for(const w of [oldWork,newWork]){let st;try{st=await fs.lstat(path.join(w,'asr_review_hold.json'));}catch(e){if(e.code!=='ENOENT')throw e;}need(st===undefined,'A20 original/new ASR hold appeared; stop, do not inherit');}
}
export async function main(args=process.argv.slice(2)){
 const mode=parseA20Arguments(args);await toolPins();const selfHash=hash(await fs.readFile(self)),revision=await loadLayoutRevision();
 const oldLesson=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===20),newLesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===20);validateA20Context(revision,oldLesson,newLesson);
 const baseline=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA20Baseline(baseline);await fixedRawAndNoHold();
 const input={oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson},bundle=await inspectAudioBundle(input);validateA20Bundle(bundle);
 const receiptPath=path.join(newWork,'audio_reuse_receipt.json'),receiptRaw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=JSON.parse(receiptRaw),expected=expectedImportedAudio(revision,newLesson,bundle,receipt.createdAt);
 need(same(receipt,expected.receipt),'actual imported-audio receipt differs');for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
 const operationPath=path.join(newWork,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 need(same(operation,{schemaVersion:1,createdAt:receipt.createdAt,courseId:'dawua',lessonNo:20,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:A20_PINS.voice,scriptSha256:A20_PINS.script}),'actual owned import operation differs');
 const certificate=validateA20Certificate(await createAsrInheritance(input));
 const verifyUnchanged=async()=>{
  await toolPins();need(hash(await fs.readFile(self))===selfHash,'writer drift');await fixedRawAndNoHold();
  requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,receiptPath,hash(receiptRaw)),receiptRaw);requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,operationPath,hash(operationRaw)),operationRaw);
  for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
  for(const e of bundle.inputs){const root=e.path.startsWith(LAYOUT_ROOT+path.sep)?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,e.path,e.sha256);}
  const again=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA20Baseline(again);need(again.receiptSha256===baseline.receiptSha256,'source commit drift');
 };
 const result=await persistA20Certificate(mode,certificate,{read:f=>readExactFile(LAYOUT_ROOT,f),open:(f,flags)=>fs.open(f,flags),lstat:f=>fs.lstat(f),reverify:c=>verifyAsrInheritance(c,input),verifyUnchanged});
 return {kind:'fixed_A20_original_evidence_inheritance_not_new_review',mode,segments:87,certificatePath:A20_CERTIFICATE_PATH,certificateSha256:hash(result.data),certificateWritten:result.written,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

// UNUSED fixed A10 writer; only the unchanged 648b evidence bridge is used.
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
const need=(v,m)=>{if(!v)throw Error('Fixed A10 original-ASR inheritance: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const oldWork=path.join(OLD_ROOT,'dawua','lesson10'),newWork=path.join(LAYOUT_ROOT,'dawua','lesson10');
export const A10_CERTIFICATE_PATH=path.join(newWork,ASR_INHERITANCE_NAME);
export const A10_PINS=Object.freeze({
 plan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',
 pdf:'372eb468bbc1339ab75b73476ecc4a6f41937380580cd34518a305a25547fe10',
 oldPdf:'ce8dcb585d5918e730978f7e5376db54d504e105e09edf59346d75d4c920d353',
 script:'167ee572ba7662508e627b5f35bdbafc7648a7013f3b4eeea0ff089b9381f14a',
 voice:'6e79dee2b7a2e324b619a40227470c24f40ca5116209e221bcb131bf71499a66',
 narrationReview:'e9f3f30c3ee711eac75f526d82ed6b4e2a8d449914cd6f10e48d7e42bbf377ba',
 sourceReview:'a3dde6343b96d5f046868b46b021e95b71e9e6cad12ea97a3ba1e6144e6e5eda',
 asrReview:'2de7935fb54127218dc6ad73241fd7abbc4a1b8b01b9ed62903eef47d8215df8',
 asrReport:'8b30ad6306487dd81219392c4303545b0490657b46b9e4206477302013c3dbeb',
 candidates:'f02579b14c97476c16e8bb3b53ab7f40aac98184abc38c07584c54678aaae71b',
 combined:'5a5dcf1a48e3a8a12b268c96428a6729096851280e501f77849d5a2f5245b346',
 timeline:'e0971c34ea51ef05132cc3d3424e5dff3fe049a97c18a51e7917980d22214881',
 captions:'ab4d1be7231ed8cfeef26ed245db2219d332348ff6fb61809f7fe8576bfe3aa5',
 srt:'0d5598cfae466fa59dbdf99c42250d8bb5197fa435e8558ff3c4e021e7538243',
});
const coreHashes={
 'lesson.md':'d940a573afee87875969a1332930447fe09a7fd45a8d5dcbb839799e3b257cd9',
 'lesson.pdf':A10_PINS.pdf,
 'lesson.pptx':'6ca07b2b0a90c614182a57c3e4ee750c84ab1e3bb956e8756794fccc8a857afa',
 '逐字稿.md':'63b6c2032247aa822e68d48df13025c7e526936aba09db06a6107e4e22dd2e59',
 '逐字稿.pdf':'dc4257cc3313e348806a96d1af504b348a871ffb73f4d682aafce7e4d577070d',
};
const toolHashes={
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
};
const rawRefs=[
 [OLD_ROOT,path.join(oldWork,'script.json'),A10_PINS.script],
 [LAYOUT_ROOT,path.join(newWork,'script.json'),A10_PINS.script],
 [OLD_ROOT,path.join(oldWork,'voice_state.json'),A10_PINS.voice],
 ...[[OLD_ROOT,oldWork],[LAYOUT_ROOT,newWork]].map(([r,w])=>[r,path.join(w,'narration_review.json'),A10_PINS.narrationReview]),
 ...[OLD_ROOT,LAYOUT_ROOT].map(r=>[r,path.join(r,'reviewed_narration','dawua','lesson10.json'),A10_PINS.sourceReview]),
 [OLD_ROOT,path.join(oldWork,'asr_review_full.json'),A10_PINS.asrReview],
 [OLD_ROOT,path.join(oldWork,'local_asr','local_asr_report.json'),A10_PINS.asrReport],
 [OLD_ROOT,path.join(oldWork,'local_asr','review_candidates.json'),A10_PINS.candidates],
];
export function parseA10Arguments(args){
 need(Array.isArray(args)&&args.length===1&&['--inspect','--create-certificate'].includes(args[0]),'one explicit fixed mode; no root/lesson/model options');return args[0];
}
export function requireExactCopiedBytes(actual,expected){need(Buffer.isBuffer(actual)&&Buffer.isBuffer(expected)&&actual.equals(expected),'actual imported bytes differ');return true;}
export function validateA10Context(revision,oldLesson,newLesson){
 need(revision?.oldContext?.root===OLD_ROOT&&revision.newContext?.root===LAYOUT_ROOT&&revision.oldContext.planSha256===OLD_PLAN_SHA&&revision.newContext.planSha256===A10_PINS.plan&&revision.manifestSha256===A10_PINS.manifest,'fixed immutable roots/plans/manifest differ');
 for(const [ctx,l,w]of [[revision.oldContext,oldLesson,oldWork],[revision.newContext,newLesson,newWork]]){
  need(l?.courseId==='dawua'&&l.lessonNo===10&&l.workDirectory===w&&same(l.scopePages,Array.from({length:31},(_,i)=>i+1)),'fixed A10 exact 31-page scope');
  need(same(ctx.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===10),[l]),'not exact unique immutable A10 lesson');
 }
 for(const[n,h]of Object.entries(coreHashes))need(newLesson.sourceHashes?.[n]?.sha256===h&&oldLesson.sourceHashes?.[n]?.sha256===(n==='lesson.pdf'?A10_PINS.oldPdf:h)&&newLesson.sourceHashes[n].path===oldLesson.sourceHashes[n].path,'fixed A10 five-source baseline differs: '+n);
 return true;
}
export function validateA10Baseline(baseline){
 need(baseline?.ready===true&&baseline.currentStatus==='new'&&baseline.sourceCommitRequired===true&&sha(baseline.receiptSha256)&&baseline.row?.key==='dawua-10'&&same(baseline.row.targetPages,[10,12,14,21,23]),'actual exact five-target source commit required');return true;
}
const bundlePins=[['oldSpec','script'],['newSpec','script'],['voiceBytes','voice'],['combinedBytes','combined'],['timelineBytes','timeline'],['captionBytes','captions'],['srtBytes','srt']];
export function validateA10BundleDigests(digests,ids,specIds){
 for(const[k,h]of bundlePins)need(digests?.[k]===A10_PINS[h],'fixed original audio/text byte binding differs: '+k);
 need(Array.isArray(ids)&&ids.length===78&&new Set(ids).size===78&&same(ids,specIds),'all 78 same-ID original segments required');return true;
}
export function validateA10Bundle(bundle){
 const digests={};for(const[k]of bundlePins){need(Buffer.isBuffer(bundle?.[k]),'fixed original audio/text bytes missing: '+k);digests[k]=hash(bundle[k]);}
 return validateA10BundleDigests(digests,bundle.rows?.map(r=>r.id),bundle.spec?.segments?.map(s=>s.id));
}
export function validateA10Certificate(c){
 validateInheritanceCertificateShape(c);
 need(c.courseId==='dawua'&&c.lessonNo===10&&same(c.scopePages,Array.from({length:31},(_,i)=>i+1))&&c.oldRoot===OLD_ROOT&&c.newRoot===LAYOUT_ROOT&&c.oldProductionPlanSha256===OLD_PLAN_SHA&&c.newProductionPlanSha256===A10_PINS.plan,'certificate fixed A10 identity differs');
 need(c.rawScriptSha256===A10_PINS.script&&c.oldVoiceStateSha256===A10_PINS.voice&&c.narrationReviewSha256===A10_PINS.narrationReview&&c.sourceReviewSha256===A10_PINS.sourceReview,'certificate fixed original raw bytes differ');
 for(const[k,n,h]of [['originalIndependentReview','asr_review_full.json','asrReview'],['originalAsrReport',path.join('local_asr','local_asr_report.json'),'asrReport'],['originalCandidates',path.join('local_asr','review_candidates.json'),'candidates']])need(c[k]?.path===path.join(oldWork,n)&&c[k].sha256===A10_PINS[h],'certificate original ASR reference differs: '+k);
 need(c.originalIndependentReview.wasActuallyPassed===true,'original actually passed review missing');
 need(same(c.holdInheritance,{kind:'no-original-asr-hold',pendingAutomaticallyResolved:false}),'A10 cannot inherit a human-phrase/unknown hold branch');
 need(Array.isArray(c.segmentIds)&&c.segmentIds.length===78&&new Set(c.segmentIds).size===78&&c.wavMappings?.length===78&&same(c.wavMappings.map(r=>r.id),c.segmentIds),'certificate 78 unique exact WAV mappings required');return c;
}
function identity(st){need(st?.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'certificate must be independent regular nlink1');return {dev:st.dev,ino:st.ino,nlink:st.nlink,size:st.size};}
// Fixed-path kernel. Dependency injection is only for RAM fixtures, never CLI.
export async function persistA10Certificate(mode,certificate,{read,open,lstat,reverify,verifyUnchanged}){
 parseA10Arguments([mode]);validateA10Certificate(certificate);const data=bytes(certificate),file=A10_CERTIFICATE_PATH;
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
 // A new/unknown A10 hold must not enter the bridge's unrelated three-phrase route.
 for(const w of [oldWork,newWork]){let st;try{st=await fs.lstat(path.join(w,'asr_review_hold.json'));}catch(e){if(e.code!=='ENOENT')throw e;}need(st===undefined,'A10 original/new ASR hold appeared; stop, do not inherit');}
}
export async function main(args=process.argv.slice(2)){
 const mode=parseA10Arguments(args);await toolPins();const selfHash=hash(await fs.readFile(self)),revision=await loadLayoutRevision();
 const oldLesson=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===10),newLesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===10);validateA10Context(revision,oldLesson,newLesson);
 const baseline=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA10Baseline(baseline);await fixedRawAndNoHold();
 const input={oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson},bundle=await inspectAudioBundle(input);validateA10Bundle(bundle);
 const receiptPath=path.join(newWork,'audio_reuse_receipt.json'),receiptRaw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=JSON.parse(receiptRaw),expected=expectedImportedAudio(revision,newLesson,bundle,receipt.createdAt);
 need(same(receipt,expected.receipt),'actual imported-audio receipt differs');for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
 const operationPath=path.join(newWork,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 need(same(operation,{schemaVersion:1,createdAt:receipt.createdAt,courseId:'dawua',lessonNo:10,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:A10_PINS.voice,scriptSha256:A10_PINS.script}),'actual owned import operation differs');
 const certificate=validateA10Certificate(await createAsrInheritance(input));
 const verifyUnchanged=async()=>{
  await toolPins();need(hash(await fs.readFile(self))===selfHash,'writer drift');await fixedRawAndNoHold();
  requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,receiptPath,hash(receiptRaw)),receiptRaw);requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,operationPath,hash(operationRaw)),operationRaw);
  for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
  for(const e of bundle.inputs){const root=e.path.startsWith(LAYOUT_ROOT+path.sep)?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,e.path,e.sha256);}
  const again=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA10Baseline(again);need(again.receiptSha256===baseline.receiptSha256,'source commit drift');
 };
 const result=await persistA10Certificate(mode,certificate,{read:f=>readExactFile(LAYOUT_ROOT,f),open:(f,flags)=>fs.open(f,flags),lstat:f=>fs.lstat(f),reverify:c=>verifyAsrInheritance(c,input),verifyUnchanged});
 return {kind:'fixed_A10_original_evidence_inheritance_not_new_review',mode,segments:78,certificatePath:A10_CERTIFICATE_PATH,certificateSha256:hash(result.data),certificateWritten:result.written,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

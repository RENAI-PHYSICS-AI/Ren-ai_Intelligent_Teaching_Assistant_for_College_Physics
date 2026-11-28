// UNUSED fixed A18 writer; only the separately reviewed 73be v2 bridge is used.
// No inference, listening, source/audio/hold modification or publication occurs.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,LAYOUT_ROOT} from './prepare_physics_layout_revision.mjs';
import {inspectAudioBundle} from './reuse_physics_layout_audio.mjs';
import {expectedImportedAudio} from './full_physics_layout_publication_gate.mjs';
import {validateInheritanceCertificateShape} from './physics_layout_asr_inheritance.mjs';
import {createA18AsrInheritance,verifyA18AsrInheritance,A18_SEGMENT_IDS,A18_CANDIDATE_IDS,A18_PATHS,ASR_INHERITANCE_NAME,OLD_ROOT,OLD_PLAN_SHA} from './physics_a18_exact_one_unit_asr_inheritance_v2.mjs';

const self=fileURLToPath(import.meta.url),repo=path.dirname(path.dirname(self));
const hash=b=>createHash('sha256').update(b).digest('hex');
const need=(v,m)=>{if(!v)throw Error('Fixed A18 original-ASR inheritance: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/u.test(s);
const oldWork=path.join(OLD_ROOT,'dawua','lesson18'),newWork=path.join(LAYOUT_ROOT,'dawua','lesson18');
export const A18_CERTIFICATE_PATH=path.join(newWork,ASR_INHERITANCE_NAME);
export const A18_POLICY_ID='fixed-A18-one-exact-unit-v2-closed-known-recognition-namespaces';
export const A18_PINS=Object.freeze({
 plan:'5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09',
 manifest:'0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905',
 pdf:'73f5f3573166822f0b649c79a95931185a5a5a6681c714648d29139b8161fed0',
 oldPdf:'f6ff8afa1d70ac929b350d3b8fec9f9dcf08c0a9c928e0975e57239054e2061d',
 script:'bb13a9f93c5400eb2e954e71af5775381c23ec1b1fff983c30f43f1b099bdafd',
 voice:'cea386cd59a1c61bc8fc94ef78ae69c6ed7230ee6008dd04386671723a3f9c04',
 narrationReview:'c04f43b23de7d3df7e48020a5e848ecad88552262b733f7a0bd54174a5b366e4',
 sourceReview:'79062e3cc99634b3145db2e31e945c1ca276302140672bb671c8f11f71e51650',
 asrReview:'4244f45a2641fe2f77c9f29f18d797d4de71226884f8215a4ee36e61a7f4fa74',
 asrReport:'b2ec63fec90ff334913c7d5006d8471310f416dc6f6a148d63e5267658573464',
 candidates:'cdb1a86b0ee4bffc379f989391ac7b866ab3fb51845d739157417b87ce7e455f',
 hold:'224aace41a00a8f799fe814ba9eb4852004179a7f59842ed6cc3658681ca67b6',
 human:'80cde34db9fa0b0d3955dcad2fc6ed43b13a460ccc32d56fba3fe649ddf56e8e',
 request:'5538287dd26329d9e8326a732580ecba832a7bcf2adbed022c360a6a686e36c7',
 presentation:'35604f54181878b8a43900b87d7c0d786ccfc028657b674b52c2e4254d9edc8d',
 combined:'29be2f2f26f9603e82721e2265baf8ca1757f1faaa492299e1ed5e83c350a620',
 timeline:'681b279256662a2f34769ff9e5ae6a53eef1d6759c31b0a2c883faa23b8881f4',
 captions:'ade5e8b21f4de34020f043bc16ddd4e43bf5b69e06cc65477baecc661fa5799b',
 srt:'420c99f1d4e0b0d089c0ce0a3f33bbc433370ffd5f20bb0e72c9c83040c60e6f',
});
const coreHashes={
 'lesson.md':'8384f1438cbaa241f717a22fc0b00e8588cbdb987de5593a442c837ea0d8afe4',
 'lesson.pdf':A18_PINS.pdf,
 'lesson.pptx':'e98e38b7a2f409e1af35680506822165525319b7ea864bbe82cdbaa0d1fea968',
 '逐字稿.md':'69509a0905d9ee79a8433526444bc847595cc91e8ad6e29b437336876ccbec5b',
 '逐字稿.pdf':'8b079a8d02078d073ba548b3506f193a72d1019e99e1dbdeff53809c262956e5',
};
const toolHashes={
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
 'physics_a18_exact_one_unit_asr_inheritance_v2.mjs':'73be02856ebd5d69ddd69faf9e318442af29781226f27608a07fba1280f3a894',
};
const rawRefs=[
 [OLD_ROOT,path.join(oldWork,'script.json'),A18_PINS.script],
 [LAYOUT_ROOT,path.join(newWork,'script.json'),A18_PINS.script],
 [OLD_ROOT,path.join(oldWork,'voice_state.json'),A18_PINS.voice],
 ...[[OLD_ROOT,oldWork],[LAYOUT_ROOT,newWork]].map(([r,w])=>[r,path.join(w,'narration_review.json'),A18_PINS.narrationReview]),
 ...[OLD_ROOT,LAYOUT_ROOT].map(r=>[r,path.join(r,'reviewed_narration','dawua','lesson18.json'),A18_PINS.sourceReview]),
 [OLD_ROOT,A18_PATHS.full,A18_PINS.asrReview],
 [OLD_ROOT,path.join(oldWork,'local_asr','local_asr_report.json'),A18_PINS.asrReport],
 [OLD_ROOT,path.join(oldWork,'local_asr','review_candidates.json'),A18_PINS.candidates],
 ...['hold','human','request','presentation'].map(k=>[OLD_ROOT,A18_PATHS[k],A18_PINS[k]]),
];
export function parseA18Arguments(args){
 need(Array.isArray(args)&&args.length===1&&['--inspect','--create-certificate'].includes(args[0]),'one explicit fixed mode; no root/lesson/model options');return args[0];
}
export function requireExactCopiedBytes(actual,expected){need(Buffer.isBuffer(actual)&&Buffer.isBuffer(expected)&&actual.equals(expected),'actual imported bytes differ');return true;}
export function validateA18Context(revision,oldLesson,newLesson){
 need(revision?.oldContext?.root===OLD_ROOT&&revision.newContext?.root===LAYOUT_ROOT&&revision.oldContext.planSha256===OLD_PLAN_SHA&&revision.newContext.planSha256===A18_PINS.plan&&revision.manifestSha256===A18_PINS.manifest,'fixed immutable roots/plans/manifest differ');
 for(const [ctx,l,w]of [[revision.oldContext,oldLesson,oldWork],[revision.newContext,newLesson,newWork]]){
  need(l?.courseId==='dawua'&&l.course==='大学物理A'&&l.lessonNo===18&&l.workDirectory===w&&same(l.scopePages,Array.from({length:30},(_,i)=>i+1)),'fixed A18 exact 30-page scope');
  need(same(ctx.plan.lessons.filter(x=>x.courseId==='dawua'&&x.lessonNo===18),[l]),'not exact unique immutable A18 lesson');
 }
 for(const[n,h]of Object.entries(coreHashes))need(newLesson.sourceHashes?.[n]?.sha256===h&&oldLesson.sourceHashes?.[n]?.sha256===(n==='lesson.pdf'?A18_PINS.oldPdf:h)&&newLesson.sourceHashes[n].path===oldLesson.sourceHashes[n].path,'fixed A18 five-source baseline differs: '+n);
 return true;
}
export function validateA18Baseline(baseline){
 need(baseline?.ready===true&&baseline.currentStatus==='new'&&baseline.sourceCommitRequired===true&&sha(baseline.receiptSha256)&&baseline.row?.key==='dawua-18'&&same(baseline.row.targetPages,[17,21,24]),'actual exact three-target source commit required');return true;
}
const bundlePins=[['oldSpec','script'],['newSpec','script'],['voiceBytes','voice'],['combinedBytes','combined'],['timelineBytes','timeline'],['captionBytes','captions'],['srtBytes','srt']];
export function validateA18BundleDigests(digests,ids,specIds){
 for(const[k,h]of bundlePins)need(digests?.[k]===A18_PINS[h],'fixed original audio/text byte binding differs: '+k);
 need(Array.isArray(ids)&&ids.length===85&&new Set(ids).size===85&&same(ids,specIds)&&same(ids,A18_SEGMENT_IDS),'all 85 same-ID original segments required');return true;
}
export function validateA18Bundle(bundle){
 const digests={};for(const[k]of bundlePins){need(Buffer.isBuffer(bundle?.[k]),'fixed original audio/text bytes missing: '+k);digests[k]=hash(bundle[k]);}
 return validateA18BundleDigests(digests,bundle.rows?.map(r=>r.id),bundle.spec?.segments?.map(s=>s.id));
}
export function validateA18Certificate(c){
 validateInheritanceCertificateShape(c);
 need(c.policyId===A18_POLICY_ID&&c.courseId==='dawua'&&c.course==='大学物理A'&&c.lessonNo===18&&same(c.scopePages,Array.from({length:30},(_,i)=>i+1))&&c.oldRoot===OLD_ROOT&&c.newRoot===LAYOUT_ROOT&&c.oldProductionPlanSha256===OLD_PLAN_SHA&&c.newProductionPlanSha256===A18_PINS.plan,'certificate fixed A18 v2 identity differs');
 need(c.rawScriptSha256===A18_PINS.script&&c.oldVoiceStateSha256===A18_PINS.voice&&c.narrationReviewSha256===A18_PINS.narrationReview&&c.sourceReviewSha256===A18_PINS.sourceReview,'certificate fixed original raw bytes differ');
 for(const[k,n,h]of [['originalIndependentReview','asr_review_full.json','asrReview'],['originalAsrReport',path.join('local_asr','local_asr_report.json'),'asrReport'],['originalCandidates',path.join('local_asr','review_candidates.json'),'candidates']])need(c[k]?.path===path.join(oldWork,n)&&c[k].sha256===A18_PINS[h],'certificate original ASR reference differs: '+k);
 need(c.originalIndependentReview.wasActuallyPassed===true,'original actually passed review missing');
 need(same(c.holdInheritance,{kind:'preexisting_A18_one_exact_unit_confirmation_only',priorHoldSha256:A18_PINS.hold,confirmationSha256:A18_PINS.human,requestSha256:A18_PINS.request,presentationSha256:A18_PINS.presentation,segmentIds:['p21-01'],confirmedPhrase:'零点零一米',wholeLessonListeningClaimed:false,pendingAutomaticallyResolved:false}),'A18 must preserve only its fixed original one-unit confirmation');
 need(same(c.candidateSegmentIds,A18_CANDIDATE_IDS)&&c.originalBaseFileCount===87&&c.originalIndependentFileCount===39,'certificate fixed original ASR coverage differs');
 need(same(c.segmentIds,A18_SEGMENT_IDS)&&c.wavMappings?.length===85&&same(c.wavMappings.map(r=>r.id),c.segmentIds),'certificate 85 unique exact WAV mappings required');return c;
}
function identity(st){need(st?.isFile()&&!st.isSymbolicLink()&&st.nlink===1,'certificate must be independent regular nlink1');return {dev:st.dev,ino:st.ino,nlink:st.nlink,size:st.size};}
// Fixed-path kernel. Dependency injection is only for RAM fixtures, never CLI.
export async function persistA18Certificate(mode,certificate,{read,open,lstat,reverify,verifyUnchanged}){
 parseA18Arguments([mode]);validateA18Certificate(certificate);const data=bytes(certificate),file=A18_CERTIFICATE_PATH;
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
async function fixedRawAndOneUnitHold(){
 // The original hold is required at its exact immutable SHA, never removed,
 // converted to generic/no-hold, or resolved by a newly authored formal review.
 for(const[r,f,h]of rawRefs)await readExactFile(r,f,h);
 let st;try{st=await fs.lstat(path.join(newWork,'asr_review_hold.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
 need(st===undefined,'new A18 ASR hold appeared; stop, do not inherit');
}
export async function main(args=process.argv.slice(2)){
 const mode=parseA18Arguments(args);await toolPins();const selfHash=hash(await fs.readFile(self)),revision=await loadLayoutRevision();
 const oldLesson=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===18),newLesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===18);validateA18Context(revision,oldLesson,newLesson);
 const baseline=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA18Baseline(baseline);await fixedRawAndOneUnitHold();
 const input={oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson},bundle=await inspectAudioBundle(input);validateA18Bundle(bundle);
 const receiptPath=path.join(newWork,'audio_reuse_receipt.json'),receiptRaw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=JSON.parse(receiptRaw),expected=expectedImportedAudio(revision,newLesson,bundle,receipt.createdAt);
 need(same(receipt,expected.receipt),'actual imported-audio receipt differs');for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
 const operationPath=path.join(newWork,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 need(same(operation,{schemaVersion:1,createdAt:receipt.createdAt,courseId:'dawua',lessonNo:18,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:A18_PINS.voice,scriptSha256:A18_PINS.script}),'actual owned import operation differs');
 const certificate=validateA18Certificate(await createA18AsrInheritance(input));
 const verifyUnchanged=async()=>{
  await toolPins();need(hash(await fs.readFile(self))===selfHash,'writer drift');await fixedRawAndOneUnitHold();
  requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,receiptPath,hash(receiptRaw)),receiptRaw);requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,operationPath,hash(operationRaw)),operationRaw);
  for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
  for(const e of bundle.inputs){const root=e.path.startsWith(LAYOUT_ROOT+path.sep)?LAYOUT_ROOT:OLD_ROOT;await readExactFile(root,e.path,e.sha256);}
  const again=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});validateA18Baseline(again);need(again.receiptSha256===baseline.receiptSha256,'source commit drift');
 };
 const result=await persistA18Certificate(mode,certificate,{read:f=>readExactFile(LAYOUT_ROOT,f),open:(f,flags)=>fs.open(f,flags),lstat:f=>fs.lstat(f),reverify:c=>verifyA18AsrInheritance(c,input),verifyUnchanged});
 return {kind:'fixed_A18_original_evidence_inheritance_not_new_review',mode,segments:85,certificatePath:A18_CERTIFICATE_PATH,certificateSha256:hash(result.data),certificateWritten:result.written,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

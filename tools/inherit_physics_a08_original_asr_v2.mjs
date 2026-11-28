// A08 V2 certificate writer: same exact local import, separate narrowly pinned junction bridge.
// No ASR, TTS, listening, visual decision, source or public writer.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadLayoutRevision,verifyLayoutLessonBaseline,readExactFile,LAYOUT_ROOT} from './prepare_physics_layout_revision.mjs';
import {inspectAudioBundle} from './reuse_physics_layout_audio.mjs';
import {expectedImportedAudio} from './full_physics_layout_publication_gate.mjs';
import {createA08AsrInheritance as createAsrInheritance,verifyA08AsrInheritance as verifyAsrInheritance,ASR_INHERITANCE_NAME} from './physics_a08_asr_junction_inheritance.mjs';
const self=fileURLToPath(import.meta.url),repo=path.dirname(path.dirname(self));
const pins={
 'prepare_physics_layout_revision.mjs':'bbf2eefa097142a71a8c843caad0318586a07d9e3ebbd1aa1eaabe9489bb0ba9',
 'reuse_physics_layout_audio.mjs':'9a6c6ddd7627848fa6870f4c6bb3742b0d33c03219675a587ca5af736d8b78e4',
 'full_physics_layout_publication_gate.mjs':'a040e1cc866adf9333d9754ef04e4a39f7feb06328f9dbc8fd0ed9ccc599f483',
 'physics_layout_asr_inheritance.mjs':'648b689213f4cd4eb925b79c8277cf22b3d06f55d49fbf511e797dc5040b74ce',
 'physics_a08_asr_junction_inheritance.mjs':'3080075cd89f42d8deb7a9c4265d0d268e0f587dc059184a996c88fe269bc9fc',
};
const hash=b=>createHash('sha256').update(b).digest('hex'),need=(v,m)=>{if(!v)throw Error('Fixed A08 original-ASR inheritance: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
export function requireExactCopiedBytes(actual,expected){need(Buffer.isBuffer(actual)&&Buffer.isBuffer(expected)&&actual.equals(expected),'actual imported bytes differ');return true;}
async function toolPins(){for(const[n,h]of Object.entries(pins))need(hash(await fs.readFile(path.join(repo,'tools',n)))===h,'frozen helper drift');}
export async function main(args=process.argv.slice(2)){
 need(args.length===1&&['--inspect','--create-certificate'].includes(args[0]),'one explicit fixed mode; no root/lesson/model options');
 await toolPins();const selfHash=hash(await fs.readFile(self)),revision=await loadLayoutRevision();
 need(revision.newContext.planSha256==='5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09'&&revision.manifestSha256==='0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905','original immutable layout context');
 const oldLesson=revision.oldContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===8),newLesson=revision.newContext.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===8);
 need(newLesson&&oldLesson&&same(newLesson.scopePages,Array.from({length:27},(_,i)=>i+1)),'fixed A08 exact scope');
 need(newLesson.sourceHashes['lesson.pdf'].sha256==='cd3386732ffda5ec5d2476f9103e00e28b38c1aa36f8c3078a4d41d8f2b6b1b3','exact reviewed PDF');
 const baseline=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});need(baseline.ready===true&&same(baseline.row.targetPages,[10]),'actual exact source commit required');
 const bundle=await inspectAudioBundle({oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson});need(bundle.rows.length===62,'all62 original segments');
 const receiptPath=path.join(newLesson.workDirectory,'audio_reuse_receipt.json'),receiptRaw=await readExactFile(LAYOUT_ROOT,receiptPath),receipt=JSON.parse(receiptRaw);
 const expected=expectedImportedAudio(revision,newLesson,bundle,receipt.createdAt);need(same(receipt,expected.receipt),'actual imported-audio receipt differs');
 for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
 const operationPath=path.join(newLesson.workDirectory,'audio_reuse_operation.json'),operationRaw=await readExactFile(LAYOUT_ROOT,operationPath),operation=JSON.parse(operationRaw);
 need(same(operation,{schemaVersion:1,createdAt:receipt.createdAt,courseId:'dawua',lessonNo:8,newPlanSha256:revision.newContext.planSha256,oldPlanSha256:revision.oldContext.planSha256,oldVoiceSha256:hash(bundle.voiceBytes),scriptSha256:hash(bundle.oldSpec)}),'actual owned import operation differs');
 const input={oldContext:revision.oldContext,newContext:revision.newContext,oldLesson,newLesson},certificate=await createAsrInheritance(input),data=bytes(certificate),file=path.join(newLesson.workDirectory,ASR_INHERITANCE_NAME);
 need(certificate.segmentIds.length===62&&certificate.holdInheritance.kind==='preexisting_exact_phrase_human_confirmation_only'&&same(certificate.holdInheritance.segmentIds,['p10-01','p15-01','p22-01']),'original exact three-phrase hold resolution, no transferred answers');
 const verifyUnchanged=async()=>{
  await toolPins();need(hash(await fs.readFile(self))===selfHash,'writer drift');
  need(hash(await readExactFile(LAYOUT_ROOT,receiptPath))===hash(receiptRaw),'import receipt drift');
  need((await readExactFile(LAYOUT_ROOT,operationPath,hash(operationRaw))).equals(operationRaw),'owned import operation drift');
  for(const o of expected.outputs)requireExactCopiedBytes(await readExactFile(LAYOUT_ROOT,o.path,o.sha256),o.buffer);
  for(const e of bundle.inputs){const root=e.path.startsWith(LAYOUT_ROOT+path.sep)?LAYOUT_ROOT:revision.oldContext.root;await readExactFile(root,e.path,e.sha256);}
  const again=await verifyLayoutLessonBaseline(revision,newLesson,{requireCommitted:true});need(again.ready===true&&again.receiptSha256===baseline.receiptSha256,'source commit drift');
 };
 await verifyUnchanged();let written=false;
 if(args[0]==='--create-certificate'){
  let existing;try{existing=await readExactFile(LAYOUT_ROOT,file);}catch(e){if(e.code!=='ENOENT')throw e;}
  if(existing)need(existing.equals(data),'existing certificate refuses overwrite/rebind');
  else{const f=await fs.open(file,'wx');try{await f.writeFile(data);await f.sync();}finally{await f.close();}written=true;}
  need((await readExactFile(LAYOUT_ROOT,file,hash(data))).equals(data),'saved certificate differs');
  await verifyAsrInheritance(JSON.parse(data),input);await verifyUnchanged();
 }
 return {kind:'fixed_A08_original_evidence_inheritance_not_new_review',mode:args[0],segments:62,certificatePath:file,certificateSha256:hash(data),certificateWritten:written,noNewInference:true,noNewListening:true,visualHoldResolutionGranted:false,publicationAuthorized:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===self)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

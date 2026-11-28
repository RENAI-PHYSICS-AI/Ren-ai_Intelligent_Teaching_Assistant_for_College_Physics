// Exact current A01/A02/A04 preservation. Default is read-only. No author,
// source replacement, production approval, voice work, or index write.
import fs from 'node:fs/promises';
import path from 'node:path';
import {constants} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CORE_NAMES,COURSES,PUBLIC_ROOT,sha,same,hashFile,inside} from './full_physics_production_plan.mjs';
import {readExactFile,physicalRoot} from './prepare_physics_layout_revision.mjs';

export const MATERIAL_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024/amendments/A01_A02_A04_complete_diagrams_20261025');
export const EVIDENCE_ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
export const PI_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
export const LAYOUT_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
export const A02_ROOT=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_a02p13_20261025');
export const RECEIPT=path.join(MATERIAL_ROOT,'BASELINE_BACKUP_RECEIPT.json');
const SELF=fileURLToPath(import.meta.url),REPO=path.dirname(path.dirname(SELF));
export const PDF_SHAS=Object.freeze({
  1:'00f20d0e50a0026102075229a27e032d87add020053f5e08153e1438ff96e1ba',
  2:'8b4ed404a658eb006874c17c9ebcccd30340d8817f759744f9a70428cd75f236',
  4:'bc6267914dd31bc4c527a56b1df92532df8fb1f3e10b7dc37441e83bb6b6e3b0',
});
export const PLAN_PINS=Object.freeze([
  [PI_ROOT,'production_plan.json','990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b'],
  [LAYOUT_ROOT,'production_plan.json','5e947abfcd10bcdcff01f4536320ba1bc19dc2805f1e51849ae73b7383506c09'],
  [LAYOUT_ROOT,'layout_revision_manifest.json','0bce5b291cafa8c60c1b79aac76672231caa42a0d968de36249a39521f85b905'],
  [LAYOUT_ROOT,'release_selection.json','8eaae4395173941e61c4a49102c54e12b7823d7cc965de12c6d082eb0d39bde6'],
  [A02_ROOT,'production_plan.json','7d57824def6495d0fc8fa4955519821b6b19801dd2b2528c3af6d20e3261f177'],
  [A02_ROOT,'amendment_manifest.json','8c31fef5cb89560c6640abd9e9a47f6decb9adb8eeb219bd66dbc377fcccc0e5'],
  [A02_ROOT,'release_selection.json','46d12cd6b1766982ba5c524111764198119840c227fcda3586c1af3ff471561d'],
  [EVIDENCE_ROOT,'USER_AUTHORIZATION.json','6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8'],
]);
const need=(v,m)=>{if(!v)throw Error('Complete-diagram backup: '+m);};
const ref=(p,h,b)=>({path:p,sha256:h,bytes:b});
const order=a=>a.slice().sort((a,b)=>a<b?-1:a>b?1:0);
const at=(a,b)=>typeof a==='string'&&path.isAbsolute(a)&&path.resolve(a)===path.resolve(b);
const digest=h=>typeof h==='string'&&/^[0-9a-f]{64}$/u.test(h);
const raw=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');

export function parseArgs(args){
  need(args.length<=1&&(!args.length||['--inspect','--stage','--verify'].includes(args[0])),'only --inspect/--stage/--verify');
  return args[0]||'--inspect';
}
export function validateRelative(s){
  need(typeof s==='string'&&s.length>0&&!path.isAbsolute(s)&&!/[\x00-\x1f:%]/u.test(s)&&
    !s.split(/[\\/]/u).some(x=>!x||x==='.'||x==='..'),'unsafe relative path');
  return s;
}
export function copyPaths(no,relative,published=false){
  need([1,2,4].includes(no),'not a selected fixed lesson');validateRelative(relative);
  if(published)need(no!==2&&path.basename(relative)===relative,'only A01/A04 exact publication basenames');
  const rel=path.join('A'+String(no).padStart(2,'0'),published?'public-deliverables':'materials',relative);
  return {backup:path.join(MATERIAL_ROOT,'backups',rel),staging:path.join(MATERIAL_ROOT,'staging',rel)};
}
export function validateReceipt(r){
  need(r?.schemaVersion===1&&r.kind==='a01_a02_a04_complete_diagrams_current_dual_backup'&&
    r.canonicalFilesChanged===false&&r.reviewApprovalsCreated===false&&r.workerOrTtsStarted===false,'receipt identity/mutation claims');
  need(at(r.materialRoot,MATERIAL_ROOT)&&at(r.stageTool?.path,SELF)&&digest(r.stageTool.sha256),'fixed root/tool');
  need(Array.isArray(r.lessons)&&same(r.lessons.map(x=>x.lessonNo),[1,2,4]),'exact lesson order');
  const identities=new Set();
  for(const l of r.lessons){
    need(l.courseId==='dawua'&&l.currentPdfSha256===PDF_SHAS[l.lessonNo]&&
      path.dirname(path.resolve(l.sourceDirectory))===path.resolve(PUBLIC_ROOT,'大学物理A和B/大学物理A')&&
      path.basename(l.sourceDirectory).startsWith(String(l.lessonNo).padStart(2,'0')+'_'),'fixed current source identity');
    need(Array.isArray(l.materials)&&l.materials.length>5&&new Set(l.materials.map(x=>x.relative)).size===l.materials.length,'unique complete material closure');
    need(CORE_NAMES.every(n=>l.materials.some(x=>x.relative===n))&&
      l.materials.find(x=>x.relative==='lesson.pdf').sha256===l.currentPdfSha256,'five current cores');
    need(Array.isArray(l.publicDeliverables)&&l.publicDeliverables.length===(l.lessonNo===2?0:5),'exact historical five/no A02 outputs');
    if(l.lessonNo===2)need(l.publicationReceipt===undefined,'A02 has no historical public receipt');
    else need(at(l.publicationReceipt?.path,path.join(LAYOUT_ROOT,'dawua','lesson'+String(l.lessonNo).padStart(2,'0'),'full_publication_receipt.json'))&&digest(l.publicationReceipt.sha256),'exact historical publication receipt reference');
    for(const [rows,pub] of [[l.materials,false],[l.publicDeliverables,true]])for(const f of rows){
      const copies=copyPaths(l.lessonNo,f.relative,pub);
      need(digest(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0&&at(f.path,path.join(l.sourceDirectory,pub?'教学视频':'',f.relative))&&
        at(f.backup,copies.backup)&&at(f.staging,copies.staging),'fixed material record');
      need(!identities.has(path.resolve(f.path)),'duplicate source path');identities.add(path.resolve(f.path));
    }
  }
  need(Array.isArray(r.protectedFiles)&&r.protectedFiles.length>30&&new Set(r.protectedFiles.map(f=>path.resolve(f.path))).size===r.protectedFiles.length,'protected ledger');
  for(const f of r.protectedFiles)need(path.isAbsolute(f.path)&&digest(f.sha256)&&Number.isSafeInteger(f.bytes)&&f.bytes>0,'bad protected record');
  for(const l of r.lessons)if(l.publicationReceipt)need(r.protectedFiles.some(f=>at(f.path,l.publicationReceipt.path)&&f.sha256===l.publicationReceipt.sha256),'historical public receipt must be protected');
  return r;
}
async function roots(){
  const named=[PUBLIC_ROOT,EVIDENCE_ROOT,PI_ROOT,LAYOUT_ROOT,A02_ROOT,path.join(REPO,'tools'),path.resolve('tmp/physics_teacher_voice_20261022')];
  return [...new Set([...named,...await Promise.all(named.map(x=>fs.realpath(x)))])];
}
async function tree(root,dir){
  const realRoot=await physicalRoot(root),result=[];
  async function walk(d){
    const st=await fs.lstat(d);need(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(d)===path.join(realRoot,path.relative(root,d)),'directory alias');
    for(const e of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,e.name);need(!e.isSymbolicLink(),'tree symlink');if(e.isDirectory())await walk(f);else{need(e.isFile(),'nonregular tree entry');result.push(path.relative(dir,f));}}
  }
  need(inside(root,dir),'tree outside fixed root');await walk(dir);return order(result);
}
async function materialNames(source){
  const names=CORE_NAMES.concat((await tree(PUBLIC_ROOT,path.join(source,'assets'))).map(x=>path.join('assets',x)));
  need(new Set(names).size===names.length,'material duplicates');return order(names);
}
async function absent(p){try{await fs.lstat(p);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}}
async function independent(a,b){
  const [sa,sb]=await Promise.all([fs.lstat(a,{bigint:true}),fs.lstat(b,{bigint:true})]);
  need(sa.isFile()&&sb.isFile()&&!sa.isSymbolicLink()&&!sb.isSymbolicLink()&&sa.nlink===1n&&sb.nlink===1n&&
    !(sa.dev===sb.dev&&sa.ino===sb.ino)&&await fs.realpath(a)!==await fs.realpath(b),'copies/source are not physically independent nlink1 files');
}
async function inspect(){
  const approved=await roots(),files=new Map(),buffers=new Map();
  async function read(p,h){const root=approved.find(r=>inside(r,p));need(root,'unapproved input');const b=await readExactFile(root,p,h);const f=ref(p,sha(b),b.length);need(!files.has(p)||same(files.get(p),f),'input changed');files.set(p,f);return b;}
  const plans=[];for(const [root,name,h]of PLAN_PINS)plans.push(JSON.parse(await read(path.join(root,name),h)));
  const pi=plans[0],layout=plans[1],amendment=plans[4];
  const auth=plans[7];need(auth.allowsLayoutOnlySourceCorrection===true&&auth.allowsNarrationRegeneration===false&&auth.allowsChangingExistingFrozenPlanOrEvidence===false,'authority changed');
  const selected=[];
  for(const no of [1,2,4]){
    const plan=no===2?amendment:layout,lesson=plan.lessons.find(x=>x.courseId==='dawua'&&x.lessonNo===no),old=pi.lessons.find(x=>x.courseId==='dawua'&&x.lessonNo===no);
    need(lesson&&old&&at(lesson.sourceDirectory,old.sourceDirectory)&&lesson.sourceHashes['lesson.pdf'].sha256===PDF_SHAS[no],'current exact plan lesson');
    const source=lesson.sourceDirectory,materials=[];
    for(const rel of await materialNames(source)){
      const p=path.join(source,rel),b=await read(p,CORE_NAMES.includes(rel)?lesson.sourceHashes[rel].sha256:undefined);
      if(CORE_NAMES.includes(rel)&&rel!=='lesson.pdf')need(sha(b)===old.sourceHashes[rel].sha256,'non-PDF core differs from pi');
      const f={relative:rel,...ref(p,sha(b),b.length),...copyPaths(no,rel)};materials.push(f);buffers.set(p,b);
    }
    const w=lesson.workDirectory;need(at(w,path.join(no===2?A02_ROOT:LAYOUT_ROOT,'dawua','lesson'+String(no).padStart(2,'0'))),'work namespace mismatch');
    const fixed=['script.json','narration_review.json','source_hashes.json','source_commit_receipt.json',no===2?'audio_amendment_reuse_receipt.json':'audio_reuse_receipt.json','voice_state.json','narration.wav','timeline.json','captions.json','字幕.srt','input_preparation.json','media_manifest.json','full_video_report.json','lesson-full.mp4',no===2?'inherited_asr_amendment_certificate.json':'inherited_asr_certificate.json'];
    for(const n of fixed)await read(path.join(w,n));
    const voice=JSON.parse(await read(path.join(w,'voice_state.json'))),spec=JSON.parse(await read(path.join(w,'script.json')));
    need(voice.status==='audio_complete'&&spec.segments.length>0,'current complete same voice required');
    for(const s of spec.segments){need(voice.segments[s.id]?.status==='completed','unfinished voice');await read(path.join(w,'audio',s.id+'.wav'),voice.segments[s.id].sha256);}
    for(const d of [...new Set([w,old.workDirectory,path.join(LAYOUT_ROOT,'dawua','lesson'+String(no).padStart(2,'0'))])]){
      for(const e of await fs.readdir(d,{withFileTypes:true}))if(e.isFile()&&/\.json$/u.test(e.name)&&(/hold|review|receipt|certificate|resolution|acceptance|operation/u.test(e.name)))await read(path.join(d,e.name));
    }
    const pub=[];let publicationReceipt;
    if(no!==2){
      const receiptPath=path.join(w,'full_publication_receipt.json'),receiptBytes=await read(receiptPath),r=JSON.parse(receiptBytes);
      publicationReceipt=ref(receiptPath,sha(receiptBytes),receiptBytes.length);
      need(r.status==='published'&&r.files?.length===5&&at(r.target,path.join(source,'教学视频')),'historical public five missing');
      for(const f of r.files){need(path.dirname(path.resolve(f.path))===path.resolve(r.target),'public receipt file escaped target');const b=await read(f.path,f.sha256);need(b.length===f.bytes,'public receipt size');const relative=path.basename(f.path);pub.push({relative,...ref(f.path,sha(b),b.length),...copyPaths(no,relative,true)});buffers.set(f.path,b);}
      for(const rel of await tree(PUBLIC_ROOT,r.target))await read(path.join(r.target,rel));
    }else{
      for(const n of ['full_publication_receipt.json','publication_quality_gate.json'])need(await absent(path.join(w,n)),'A02 unexpectedly has a publication');
      need(await absent(path.join(source,'教学视频')),'A02 unexpected public directory');
    }
    selected.push({courseId:'dawua',lessonNo:no,sourceDirectory:source,currentPdfSha256:PDF_SHAS[no],materials,publicDeliverables:pub,...(publicationReceipt?{publicationReceipt}:{})});
  }
  const indexReceipt=JSON.parse(await read(path.join(A02_ROOT,'index_receipt.json'),'4cb1667f5408325b68b44dff4366efea1f21c33b00cef96ed9ccdca3124f82fc'));
  const expectedIndexes=[...COURSES.map(c=>path.join(PUBLIC_ROOT,c.relativeDirectory,'教学视频_课次索引.md')),path.join(PUBLIC_ROOT,'大学物理2AB_教学视频总索引.md')];
  need(indexReceipt.files?.length===4&&same(indexReceipt.files.map(x=>path.resolve(x.path)),expectedIndexes.map(x=>path.resolve(x))),'exact four historical indexes');
  for(const f of indexReceipt.files)await read(f.path,f.sha256);
  await read(SELF);
  const copied=new Set(selected.flatMap(l=>[...l.materials,...l.publicDeliverables].map(f=>f.path)));
  const protectedFiles=[...files.values()].filter(f=>!copied.has(f.path)).sort((a,b)=>a.path<b.path?-1:1);
  const receipt=validateReceipt({schemaVersion:1,kind:'a01_a02_a04_complete_diagrams_current_dual_backup',createdAt:new Date().toISOString(),materialRoot:MATERIAL_ROOT,stageTool:files.get(SELF),lessons:selected,protectedFiles,canonicalFilesChanged:false,reviewApprovalsCreated:false,workerOrTtsStarted:false});
  return {receipt,buffers,files,read};
}
async function mkdirFixed(dir){
  need(at(dir,MATERIAL_ROOT)||inside(MATERIAL_ROOT,dir),'write outside fixed private root');
  const baseReal=await physicalRoot(EVIDENCE_ROOT);let d=EVIDENCE_ROOT;
  for(const part of path.relative(EVIDENCE_ROOT,dir).split(path.sep)){need(part&&part!=='.'&&part!=='..','unsafe output component');d=path.join(d,part);try{await fs.mkdir(d);}catch(e){if(e.code!=='EEXIST')throw e;}const st=await fs.lstat(d);need(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(d)===path.join(baseReal,path.relative(EVIDENCE_ROOT,d)),'output directory alias');}
}
async function verifyContext(c){
  for(const f of c.files.values())await c.read(f.path,f.sha256);
  for(const l of c.receipt.lessons)need(same(await materialNames(l.sourceDirectory),l.materials.map(f=>f.relative)),'material closure changed');
}
export async function verifySavedBackup(){
  const b=await readExactFile(EVIDENCE_ROOT,RECEIPT),r=validateReceipt(JSON.parse(b));
  need(await hashFile(SELF)===r.stageTool.sha256,'stage tool changed after actual backup');
  const approved=await roots();
  for(const f of [...r.lessons.flatMap(l=>[...l.materials,...l.publicDeliverables]),...r.protectedFiles]){
    const root=approved.find(x=>inside(x,f.path));need(root,'protected source escaped roots');const source=await readExactFile(root,f.path,f.sha256);need(source.length===f.bytes,'source size drift');
    if(f.backup){
      for(const p of [f.backup,f.staging]){const copied=await readExactFile(EVIDENCE_ROOT,p,f.sha256);need(copied.equals(source),'copy is not exact source');await independent(p,f.path);}
      await independent(f.backup,f.staging);
    }
  }
  for(const l of r.lessons)need(same(await materialNames(l.sourceDirectory),l.materials.map(f=>f.relative)),'saved material closure differs');
  return {path:RECEIPT,sha256:sha(b),lessons:r.lessons.map(l=>l.lessonNo),materials:r.lessons.reduce((n,l)=>n+l.materials.length,0),publicDeliverables:r.lessons.reduce((n,l)=>n+l.publicDeliverables.length,0),protectedFiles:r.protectedFiles.length,sourceWrites:0,pdfAuthoring:0};
}
async function main(){
  const mode=parseArgs(process.argv.slice(2));
  if(mode==='--verify'){console.log(JSON.stringify(await verifySavedBackup()));return;}
  const c=await inspect();
  if(mode==='--inspect'){console.log(JSON.stringify({readOnly:true,sourceWrites:0,pdfAuthoring:0,lessons:c.receipt.lessons.map(l=>({lessonNo:l.lessonNo,materials:l.materials.length,publicDeliverables:l.publicDeliverables.length})),protectedFiles:c.receipt.protectedFiles.length,receiptWritten:false}));return;}
  for(const p of [RECEIPT,path.join(MATERIAL_ROOT,'backups'),path.join(MATERIAL_ROOT,'staging')])need(await absent(p),'never reuse or overwrite backup attempt');
  await verifyContext(c);await mkdirFixed(MATERIAL_ROOT);
  for(const l of c.receipt.lessons)for(const f of [...l.materials,...l.publicDeliverables]){
    for(const p of [f.backup,f.staging]){await mkdirFixed(path.dirname(p));await fs.copyFile(f.path,p,constants.COPYFILE_EXCL);need(await hashFile(p)===f.sha256,'actual copy hash mismatch');await independent(p,f.path);}
    await independent(f.backup,f.staging);
  }
  await verifyContext(c);
  const h=await fs.open(RECEIPT,'wx');try{await h.writeFile(raw(c.receipt));await h.sync();}finally{await h.close();}
  console.log(JSON.stringify(await verifySavedBackup()));
}
if(process.argv[1]&&at(process.argv[1],SELF))await main();

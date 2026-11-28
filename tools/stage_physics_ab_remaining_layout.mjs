// Exact independent snapshots for the remaining A/B lessons. No source edit,
// no authoring, no voice/worker action; never revisits the four prior snapshots.
import fs from 'node:fs/promises';
import path from 'node:path';
import {constants} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadProductionPlan,hashFile,requireCondition,inside} from './full_physics_production_plan.mjs';

const BASE=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
const REAL_TMP=path.resolve('D:/gittemp/仁爱大学物理智能助教/tmp');
const PLAN='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const AUTH='6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8';
const PRIOR='bdb01aee0bb7b5fc8ff812dce0710273df07c58e81055b089766b448d6341d0d';
const GROUP='remaining_originals_36';
export const SCOPE=Object.freeze([
 ...Array.from({length:16},(_,i)=>Object.freeze({courseId:'dawua',lessonNo:i+5})),
 ...Array.from({length:20},(_,i)=>Object.freeze({courseId:'dawub',lessonNo:i+1})),
]);

export async function exactChild(base,relative){
 requireCondition(typeof relative==='string'&&relative&&!path.isAbsolute(relative)&&!relative.split(/[\\/]/).some(c=>!c||c==='.'||c==='..'),'unsafe relative directory');
 const originalReal=await fs.realpath(base),st=await fs.lstat(base);
 requireCondition(st.isDirectory()&&!st.isSymbolicLink(),'base directory is aliased');
 let current=base;
 for(const c of relative.split(path.sep)){
  current=path.join(current,c);
  try{await fs.mkdir(current);}catch(e){if(e.code!=='EEXIST')throw e;}
  const s=await fs.lstat(current);
  requireCondition(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(current)===path.join(originalReal,path.relative(base,current)),'snapshot directory realpath differs');
 }
 return current;
}
export async function materialFiles(root,dir=root){
 const rows=[];
 for(const name of (await fs.readdir(dir)).sort()){
  const file=path.join(dir,name),s=await fs.lstat(file);
  requireCondition(!s.isSymbolicLink(),'material dependency is an alias');
  if(s.isDirectory())rows.push(...await materialFiles(root,file));
  else {requireCondition(s.isFile(),'unsupported material dependency');rows.push({relative:path.relative(root,file),bytes:s.size,sha256:await hashFile(file)});}
 }
 return rows;
}
export async function independentCopy(source,destination,expected,base){
 const dir=await exactChild(base,path.relative(base,destination)),real=await fs.realpath(dir);
 requireCondition((await fs.readdir(dir)).length===0,'never overwrite or resume a nonempty snapshot target');
 for(const row of expected){
  requireCondition(inside(source,path.join(source,row.relative))&&inside(dir,path.join(dir,row.relative)),'material path escapes exact lesson');
  const from=path.join(source,row.relative),to=path.join(dir,row.relative);
  if(path.dirname(to)!==dir)await exactChild(base,path.relative(base,path.dirname(to)));
  requireCondition(await hashFile(from)===row.sha256,'source changed during copy');
  await fs.copyFile(from,to,constants.COPYFILE_EXCL);
  const st=await fs.lstat(to);
  requireCondition(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&st.size===row.bytes&&await fs.realpath(to)===path.join(real,row.relative)&&await hashFile(to)===row.sha256,'snapshot file is not independent and identical');
 }
 requireCondition(JSON.stringify(await materialFiles(source))===JSON.stringify(expected),'source closure drift');
 requireCondition(JSON.stringify(await materialFiles(dir))===JSON.stringify(expected),'snapshot closure differs');
}
export async function main(args=process.argv.slice(2)){
 requireCondition(args.length===0,'fixed remaining-36 snapshot accepts no arguments');
 const context=await loadProductionPlan(BASE);
 requireCondition(context.planSha256===PLAN,'original pi plan differs');
 const tmpReal=await fs.realpath(path.resolve('tmp')),rootReal=await fs.realpath(ROOT),publicReal=await fs.realpath(context.plan.publicRoot);
 requireCondition(tmpReal===REAL_TMP&&rootReal===path.join(REAL_TMP,path.basename(ROOT))&&!(await fs.lstat(ROOT)).isSymbolicLink(),'snapshot root identity differs');
 for(const other of [context.rootReal,publicReal])requireCondition(!inside(other,rootReal)&&!inside(rootReal,other)&&rootReal!==other,'snapshot root aliases source or production');
 requireCondition(await hashFile(path.join(ROOT,'USER_AUTHORIZATION.json'))===AUTH&&await hashFile(path.join(ROOT,'BACKUP_RECEIPT.json'))===PRIOR,'authority or prior four-lesson backup changed');
 const auth=JSON.parse(await fs.readFile(path.join(ROOT,'USER_AUTHORIZATION.json'),'utf8'));
 requireCondition(auth.userAnswerVerbatim==='允许，修正版式并保留配音'&&auth.allowsNarrationRegeneration===false&&auth.allowsChangingExistingFrozenPlanOrEvidence===false,'not the layout-only user authorization');
 const output=path.join(ROOT,GROUP);
 try{await fs.lstat(output);throw Error('Fixed remaining-36 snapshot already exists; inspect instead of overwriting');}catch(e){if(e.code!=='ENOENT')throw e;}
 await exactChild(ROOT,GROUP);
 const rows=[];
 for(const key of SCOPE){
  const lesson=context.plan.lessons.find(l=>l.courseId===key.courseId&&l.lessonNo===key.lessonNo);
  requireCondition(lesson,'fixed lesson is absent');
  const source=lesson.sourceDirectory,st=await fs.lstat(source);
  requireCondition(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(source)===path.join(publicReal,path.relative(context.plan.publicRoot,source)),'canonical source lesson alias');
  for(const item of Object.values(lesson.sourceHashes))requireCondition(await hashFile(item.path)===item.sha256,'canonical core differs from original plan');
  const files=await materialFiles(source),relative=path.join(lesson.course,path.basename(source));
  const backup=path.join(output,'backups',relative),staging=path.join(output,'staging',relative);
  await independentCopy(source,backup,files,ROOT);
  await independentCopy(source,staging,files,ROOT);
  rows.push({...key,course:lesson.course,source,backup,staging,sourceHashes:lesson.sourceHashes,files});
 }
 requireCondition(rows.length===36,'snapshot scope differs');
 for(const row of rows)for(const dir of [row.source,row.backup,row.staging])requireCondition(JSON.stringify(await materialFiles(dir))===JSON.stringify(row.files),'final material closure drift');
 requireCondition(await fs.realpath(ROOT)===rootReal&&await fs.realpath(path.resolve('tmp'))===REAL_TMP,'root identity drift');
 requireCondition(await hashFile(context.planFile)===PLAN&&await hashFile(path.join(ROOT,'USER_AUTHORIZATION.json'))===AUTH&&await hashFile(path.join(ROOT,'BACKUP_RECEIPT.json'))===PRIOR,'final immutable binding drift');
 const receipt={schemaVersion:1,kind:'remaining_36_independent_original_material_snapshots',createdAt:new Date().toISOString(),basePlanSha256:PLAN,authorizationSha256:AUTH,priorFourLessonReceiptSha256:PRIOR,lessons:rows,canonicalFilesChanged:false,voiceFilesTouched:false,workersStarted:false,pdfFilesAuthored:0,pptxFilesAuthored:0,limitations:['Snapshot scope is all remaining A/B originals, not an assertion that all need repair. Each repair still requires exact defect scope and actual candidate/video review.','The original four-lesson snapshot and every canonical source remain untouched.']};
 const receiptPath=path.join(output,'BACKUP_RECEIPT.json');
 await fs.writeFile(receiptPath,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({lessons:rows.length,files:rows.reduce((n,r)=>n+r.files.length,0),receipt:receiptPath,receiptSha256:await hashFile(receiptPath),publicWrites:0,ttsCalls:0}));
}
if(path.resolve(process.argv[1]||'')===path.resolve(fileURLToPath(import.meta.url)))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

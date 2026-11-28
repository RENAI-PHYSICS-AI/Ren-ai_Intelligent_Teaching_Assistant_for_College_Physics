// Backup and stage only; never mutates canonical lessons, plans, voice or workers.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {constants} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadProductionPlan,hashFile,requireCondition,inside} from './full_physics_production_plan.mjs';
const BASE=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const ROOT=path.resolve('tmp/physics_courseware_layout_revision_20261024');
const PLAN='990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b';
const AUTH_SHA='6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8';
async function exactDirectory(directory){
 const relative=path.relative(ROOT,directory);
 requireCondition(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative),'directory outside exact staging root');
 const rootReal=await fs.realpath(ROOT);let current=ROOT;
 for(const component of relative.split(path.sep)){
  requireCondition(component&&component!=='.'&&component!=='..','unsafe directory component');
  current=path.join(current,component);
  try{const st=await fs.lstat(current);requireCondition(st.isDirectory()&&!st.isSymbolicLink(),'staging component must not be an alias');}
  catch(e){if(e.code!=='ENOENT')throw e;await fs.mkdir(current);}
  const st=await fs.lstat(current);
  requireCondition(st.isDirectory()&&!st.isSymbolicLink()&&await fs.realpath(current)===path.join(rootReal,path.relative(ROOT,current)),'staging directory realpath differs from exact independent path');
 }
 return fs.realpath(directory);
}
async function files(root,dir=root){
 const rows=[];
 for(const name of (await fs.readdir(dir)).sort()){
  const file=path.join(dir,name),st=await fs.lstat(file);
  requireCondition(!st.isSymbolicLink(),'no symlink in material backup');
  if(st.isDirectory())rows.push(...await files(root,file));
  else{requireCondition(st.isFile(),'unsupported source dependency');rows.push({relative:path.relative(root,file),sha256:await hashFile(file),bytes:st.size});}
 }
 return rows;
}
async function copyIndependent(source,destination,expected){
 const destReal=await exactDirectory(destination);
 for(const row of expected){
  const from=path.join(source,row.relative),to=path.join(destination,row.relative);
  requireCondition(inside(destination,to),'unsafe relative backup path');
  if(path.dirname(to)!==destination)await exactDirectory(path.dirname(to));
  requireCondition(await hashFile(from)===row.sha256,'source changed during backup');
  try{await fs.copyFile(from,to,constants.COPYFILE_EXCL);}catch(e){if(e.code!=='EEXIST')throw e;}
  const st=await fs.lstat(to);
  requireCondition(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1&&await fs.realpath(to)===path.join(destReal,row.relative)&&await hashFile(to)===row.sha256,'backup is not an independent exact-byte file');
 }
 requireCondition(JSON.stringify(await files(source))===JSON.stringify(expected),'source material changed while copying');
 requireCondition(JSON.stringify(await files(destination))===JSON.stringify(expected),'destination is not exact material closure');
}
export async function main(){
 requireCondition(process.argv.length===2,'fixed four-lesson backup takes no arguments');
 const context=await loadProductionPlan(BASE);
 requireCondition(context.planSha256===PLAN,'wrong base production');
 const rootStat=await fs.lstat(ROOT),rootReal=await fs.realpath(ROOT),publicReal=await fs.realpath(context.plan.publicRoot);
 requireCondition(rootStat.isDirectory()&&!rootStat.isSymbolicLink(),'task root must be a separate regular directory');
 for(const other of [context.rootReal,publicReal])requireCondition(rootReal!==other&&!inside(other,rootReal)&&!inside(rootReal,other),'task root aliases or encloses production/public source');
 const authPath=path.join(ROOT,'USER_AUTHORIZATION.json');
 requireCondition(await hashFile(authPath)===AUTH_SHA,'layout authorization changed');
 const auth=JSON.parse(await fs.readFile(authPath,'utf8'));
 requireCondition(auth.userAnswerVerbatim==='允许，修正版式并保留配音'&&auth.allowsNarrationRegeneration===false&&auth.allowsChangingExistingFrozenPlanOrEvidence===false,'not the exact layout-only authority');
 const receiptFile=path.join(ROOT,'BACKUP_RECEIPT.json');
 try{await fs.access(receiptFile);throw Error('Backup already receipted; do not restage over revised material');}catch(e){if(e.code!=='ENOENT')throw e;}
 const rows=[];
 for(const lessonNo of [1,2,3,4]){
  const lesson=context.plan.lessons.find(l=>l.courseId==='dawua'&&l.lessonNo===lessonNo);
  const sourceStat=await fs.lstat(lesson.sourceDirectory);
  requireCondition(sourceStat.isDirectory()&&!sourceStat.isSymbolicLink()&&await fs.realpath(lesson.sourceDirectory)===path.join(publicReal,path.relative(context.plan.publicRoot,lesson.sourceDirectory)),'canonical lesson root aliases another directory');
  for(const item of Object.values(lesson.sourceHashes))requireCondition(await hashFile(item.path)===item.sha256,'canonical core changed before backup');
  const closure=await files(lesson.sourceDirectory),relative=path.join('大学物理A',path.basename(lesson.sourceDirectory));
  const backup=path.join(ROOT,'backups',relative),staging=path.join(ROOT,'staging',relative);
  await copyIndependent(lesson.sourceDirectory,backup,closure);
  await copyIndependent(lesson.sourceDirectory,staging,closure);
  rows.push({courseId:'dawua',lessonNo,source:lesson.sourceDirectory,backup,staging,sourceHashes:lesson.sourceHashes,files:closure});
 }
 for(const row of rows)for(const directory of [row.source,row.backup,row.staging])requireCondition(JSON.stringify(await files(directory))===JSON.stringify(row.files),'material closure changed before receipt');
 requireCondition(await fs.realpath(ROOT)===rootReal&&!(await fs.lstat(ROOT)).isSymbolicLink(),'task root identity changed');
 requireCondition(await hashFile(authPath)===AUTH_SHA,'authorization changed during staging');
 requireCondition(await hashFile(context.planFile)===PLAN,'base plan drift');
 const receipt={schemaVersion:1,kind:'independent_original_material_backups_and_staging',createdAt:new Date().toISOString(),basePlanSha256:PLAN,authorizationSha256:AUTH_SHA,lessons:rows,canonicalFilesChanged:false,voiceFilesTouched:false,workersStarted:false};
 const bytes=Buffer.from(JSON.stringify(receipt,null,2)+'\n');
 await fs.writeFile(receiptFile,bytes,{flag:'wx'});
 console.log(JSON.stringify({lessons:rows.length,files:rows.reduce((n,r)=>n+r.files.length,0),receipt:receiptFile,receiptSha256:crypto.createHash('sha256').update(bytes).digest('hex'),canonicalFilesChanged:false,voiceFilesTouched:false}));
}
if(path.resolve(process.argv[1]||'')===path.resolve(fileURLToPath(import.meta.url)))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

// UNUSED fixed PDF-only author. No PPT re-export, old-attempt writes, source/public writes or resume.
import fs from 'node:fs/promises';import path from 'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';import{execFile}from'node:child_process';import{promisify}from'node:util';
const exec=promisify(execFile),SELF=fileURLToPath(import.meta.url),REPO=path.dirname(path.dirname(SELF)),TOOLS=path.join(REPO,'tools');
const M=path.join(REPO,'tmp/physics_courseware_layout_revision_20261024'),BASE=path.join(M,'amendments/SPRING_CENTER_THREE_20261026'),OLD=path.join(BASE,'static-draft-attempt-004');
export const OUT=path.join(BASE,'static-pdf-exact-numbers-attempt-001');
const PI=path.join(REPO,'tmp/physics_teacher_voice_full_2ab_pi_20261024'),PAIR=path.join(PI,'visual_prechecks/repeated_spring_geometry_inventory_20261025_001/STRICT_SPRING_MD_PPT_PAIR_SCOPE_LEDGER_V2.json');
const PY='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',SUPPORT=path.join(TOOLS,'author_physics_spring_center_exact_pdf_support.py');
const SUPPORT_SHA='fa2f27d99bfc76ca4a6f7025edf15c0f6e1ab7af6030ebea0e0a86e6e4b792fb';
const KEYS=['dawu2-01','dawub-01','dawub-02'];
const PINS={
 [path.join(OLD,'operation.json')]:'3fee0cd2a94e34ee42474ad25220ba2aab8793cd12f11c3afe6a53c67c882273',
 [path.join(OLD,'static_plan.json')]:'d8fe8d55e4cbc9911dc1840081b949d1c896b270be6344c69d8362e8328b56f3',
 [path.join(OLD,'PPT_STATIC_DRAFT_NOT_READY.json')]:'15ea850489178bf1fb210328b68215753738ca088f14a4cdc1f1e126b0ff14e9',
 [path.join(TOOLS,'author_physics_spring_center_static_drafts_v5.mjs')]:'d3834ea1fe9b290424bb059113dc4ae8bcbcdc7512b0e390a77e812d46181908',
 [path.join(TOOLS,'author_physics_spring_center_static_support_v5.py')]:'b07cd8b5dd3566c500f78e98c77b5f5d913d96739b1c9310de6670d81c2eba78',
 [path.join(TOOLS,'physics_pdf_roundtrip_float_support.py')]:'773f6ce313b5785b2d4823cde772822c1523bad1e05dc93c1311458a69514314',
};
const need=(v,m)=>{if(!v)throw Error('Exact PDF draft: '+m);},sha=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inside=(r,p)=>{const x=path.relative(r,p);return !x.startsWith('..')&&!path.isAbsolute(x);};
export function assertSameNames(actual,expected){need(actual.length===expected.length&&new Set(actual).size===actual.length&&same([...actual].sort(),[...expected].sort()),'exact evidence/output path set');return true;}
export function assertOriginalIdentity(current,original){const fields=['path','realpath','dev','ino','bytes','nlink','mtimeNs','sha256'];assertSameNames(Object.keys(original),fields);need(fields.every(k=>current[k]===original[k]),'prior Node identity/hash drift');return true;}
export function expectedPptPaths(plan){
 need(same(plan.packages.map(p=>p.key),KEYS)&&plan.rows.length===27&&plan.mdSvgOutputs.length===23&&plan.originalInputs.length===32,'complete fixed original PPT plan');
 const files=['operation.json','static_plan.json','PPT_GRAFT_STRUCTURAL_REPORT_NOT_READY.json'].map(n=>path.join(OLD,n));
 for(const n of ['prepare','validate-plan-before-ppt','assemble-ppt'])for(const ext of ['stdout.txt','stderr.txt'])files.push(path.join(OLD,`support-${n}.${ext}`));
 for(const r of plan.rows)files.push(r.svg.path,r.fallback);for(const r of plan.mdSvgOutputs)files.push(r.path);
 for(const key of KEYS)files.push(...['authored.pptx','authored.pptx.inspect.ndjson','image-edit-properties.json'].map(n=>path.join(OLD,'artifact-tool',key,n)),path.join(OLD,'grafted',key,'lesson.pptx'),path.join(OLD,'static-drafts',key,'lesson.pptx'),path.join(OLD,'validation',key+'.json'));
 need(files.length===104&&files.every(p=>inside(OLD,p)),'104 exact successful PPT files');assertSameNames(files,files);return files;
}
function reader(){
 const files=new Map(),directories=new Map();
 async function dir(p,real){const s=await fs.lstat(p,{bigint:true});need(s.isDirectory()&&!s.isSymbolicLink()&&await fs.realpath(p)===path.resolve(real),'directory alias');const r={path:p,realpath:path.resolve(real),dev:String(s.dev),ino:String(s.ino)};need(!directories.has(p)||same(directories.get(p),r),'directory identity drift');directories.set(p,r);return r;}
 async function parents(p){
  const anchor=inside(M,p)?M:p===PAIR?PI:null;need(anchor,'unknown fixed material path');const physical=path.join('D:/gittemp/仁爱大学物理智能助教/tmp',path.relative(path.join(REPO,'tmp'),anchor));await dir(anchor,physical);let d=anchor;
  for(const item of path.relative(anchor,path.dirname(p)).split(path.sep).filter(Boolean)){d=path.join(d,item);await dir(d,path.join(physical,path.relative(anchor,d)));}
 }
 async function file(p,h,prior){
  p=path.resolve(p);if(path.dirname(p)===TOOLS){need(p===SELF||p===SUPPORT||Object.hasOwn(PINS,p),'unknown tool');await dir(TOOLS,await fs.realpath(TOOLS));}else await parents(p);
  const a=await fs.lstat(p,{bigint:true});need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n,'file alias/hardlink');const realpath=await fs.realpath(p);need(realpath===path.join(await fs.realpath(path.dirname(p)),path.basename(p)),'file realpath');const b=await fs.readFile(p),z=await fs.lstat(p,{bigint:true});
  const identity=s=>({dev:String(s.dev),ino:String(s.ino),bytes:Number(s.size),nlink:Number(s.nlink),mtimeNs:String(s.mtimeNs)});need(same(identity(a),identity(z))&&b.length===Number(a.size),'read drift');const r={path:p,realpath,...identity(a),sha256:sha(b)};need(!h||r.sha256===h,'raw SHA');if(prior)assertOriginalIdentity(r,prior);need(!files.has(p)||same(files.get(p),r),'file identity drift');files.set(p,r);return b;
 }
 async function priorDirectory(r){const p=path.resolve(r.path),anchor=inside(M,p)?M:inside(PI,p)&&inside(p,PAIR)?PI:null;need(anchor,'unknown prior directory');const real=path.join('D:/gittemp/仁爱大学物理智能助教/tmp',path.relative(path.join(REPO,'tmp'),p));need(same(await dir(p,real),r),'original directory identity drift');}
 async function finish(){for(const r of [...files.values()])await file(r.path,r.sha256,r);for(const r of [...directories.values()])await dir(r.path,r.realpath);}
 return {file,parents,dir,priorDirectory,finish,files,directories};
}
async function absent(p){try{await fs.lstat(p);throw Error('Exact PDF draft: pre-existing attempt/output');}catch(e){if(e.code!=='ENOENT')throw e;}}
async function inspect(){
 const io=reader();for(const[p,h]of Object.entries(PINS))await io.file(p,h);need(typeof SUPPORT_SHA==='string'&&/^[a-f0-9]{64}$/u.test(SUPPORT_SHA),'new support unbound');await io.file(SUPPORT,SUPPORT_SHA);await io.file(SELF);
 const plan=JSON.parse(await io.file(path.join(OLD,'static_plan.json'))),receipt=JSON.parse(await io.file(path.join(OLD,'PPT_STATIC_DRAFT_NOT_READY.json'))),op=JSON.parse(await io.file(path.join(OLD,'operation.json')));
 need(receipt.kind==='fixed_three_partial_static_ppt_drafts_only'&&receipt.authorCalled===true&&receipt.pdfAuthorCalled===false&&receipt.sourceReady===false&&receipt.publicationReady===false&&receipt.visualVerified===false&&receipt.fractionChanged===false&&receipt.dynamicChanged===false,'successful partial PPT stage only');
 for(const r of [receipt.authorTool,op.authorTool])need(r.path===path.join(TOOLS,'author_physics_spring_center_static_drafts_v5.mjs')&&r.sha256===PINS[r.path],'fixed V5 author');for(const r of [receipt.supportHelper,op.supportHelper])need(r.path===path.join(TOOLS,'author_physics_spring_center_static_support_v5.py')&&r.sha256===PINS[r.path],'fixed V5 support');
 const ins=path.join(BASE,'static-inspection-001'),expectedInputs=[...new Set([...plan.originalInputs.map(r=>r.path),path.join(ins,'ACTUAL_STATIC_SOURCE_STRUCTURE_NOT_APPROVAL.json'),path.join(ins,'CONTENT_OWNERSHIP_CLIPS_FRACTION_SUPPLEMENT_NOT_APPROVAL.json'),path.join(ins,'INPUT_IDENTITY_SHA_LEDGER.json')])];need(expectedInputs.length===35,'35 prior source/proof files');assertSameNames(receipt.inputEvidence.map(r=>r.path),expectedInputs);assertSameNames(receipt.outputEvidence.map(r=>r.path),expectedPptPaths(plan));
 for(const r of [...receipt.inputEvidence,...receipt.outputEvidence])await io.file(r.path,r.sha256,r);for(const r of receipt.directoryEvidence)await io.priorDirectory(r);
 await io.finish();return {io,plan};
}
export async function main(args=process.argv.slice(2)){
 need(args.length<=1&&['--describe','--preflight','--authoring-authorized'].includes(args[0]??'--describe'),'fixed modes only');const mode=args[0]??'--describe';if(mode==='--describe')return {kind:'unused_fixed_exact_numbers_pdf_only',out:OUT,sourceReady:false,publicationReady:false,visualVerified:false};
 await absent(OUT);const{io}=await inspect();if(mode==='--preflight')return {nodePptEvidenceVerified:true,pythonSourceRederivationCalled:false,pdfAuthorCalled:false,sourceReady:false};
 await io.parents(OUT);await fs.mkdir(OUT);await io.parents(path.join(OUT,'__parent_check__'));await io.finish();
 const result=await exec(PY,['-B','-X','utf8',SUPPORT],{cwd:REPO,windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PYTHONUTF8:'1'}});const proof=JSON.parse(result.stdout);need(proof.kind==='exact_numbers_partial_static_pdf_structure_not_ready'&&proof.sourceReady===false&&proof.publicationReady===false&&proof.visualVerified===false&&proof.fractionChanged===false&&proof.dynamicChanged===false,'partial PDF structure only');
 need(same(proof.outputs.map(r=>r.key),KEYS),'three verified PDF keys');const pdfs=KEYS.map(k=>path.join(OUT,k+'.pdf'));assertSameNames(proof.outputs.map(r=>r.path),pdfs);for(const r of proof.outputs){await io.file(r.path,r.sha256);need(Number.isSafeInteger(r.bytes)&&r.bytes>0&&io.files.get(r.path).bytes===r.bytes,'saved PDF length binding');}assertSameNames(await fs.readdir(OUT),KEYS.map(k=>k+'.pdf'));await io.finish();
 const receiptFile=path.join(OUT,'PDF_STATIC_EXACT_NUMBERS_NOT_READY.json'),record={schemaVersion:1,kind:'partial_static_exact_numbers_pdf_receipt_not_ready',tools:[...io.files.values()].filter(r=>path.dirname(r.path)===TOOLS),oldPptStagePins:PINS,sourceReady:false,publicationReady:false,visualVerified:false,partialStaticRepairOnly:true,fractionChanged:false,dynamicChanged:false,pythonStructure:proof,pythonStderr:result.stderr,inputAndOutputEvidence:[...io.files.values()],limits:['Finite before/after identity/hash observations, not cross-file atomicity.','04 failed PDFs are preserved history only and never sources.','No new visual, fraction, dynamic, source commit or publication acceptance.']};
 const b=Buffer.from(JSON.stringify(record,null,2)+'\n'),f=await fs.open(receiptFile,'wx');try{await f.writeFile(b);await f.sync();}finally{await f.close();}await io.file(receiptFile,sha(b));assertSameNames(await fs.readdir(OUT),[...KEYS.map(k=>k+'.pdf'),path.basename(receiptFile)]);await io.finish();return {pdfs:3,receipt:receiptFile,sourceReady:false,publicationReady:false,visualVerified:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

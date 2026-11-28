// UNUSED fixed private B01 combination/finalization only. Root owns actual authoring.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile),SELF=fileURLToPath(import.meta.url),REPO=path.dirname(path.dirname(SELF)),TOOLS=path.join(REPO,'tools');
const M=path.join(REPO,'tmp/physics_courseware_layout_revision_20261024'),BASE=path.join(M,'amendments/SPRING_CENTER_THREE_20261026');
export const OUT=path.join(BASE,'fraction-static-combined-attempt-001');
const DONOR=path.join(BASE,'fraction-native-donor-attempt-001'),OLD=path.join(BASE,'static-draft-attempt-004');
const SOURCE=path.join(BASE,'backup-attempt-001/copy-a/dawub-01/materials/lesson.pptx');
const SUPPORT=path.join(TOOLS,'combine_b01_p23_native_fraction.py'),SUPPORT_SHA='6fe428d4874303e4205c14741757f12c91a77176c7e2d825ce9bdcaa12e438e4';
const PY='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const SKILL='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1020.11348/skills/presentations';
export const PINS=Object.freeze({
 [SOURCE]:'f21243c00f474846311a7e9d89f20044b40716fe7ab62917991f68d1f842ca96',
 [path.join(OLD,'static-drafts/dawub-01/lesson.pptx')]:'b31f497537645600b7a8dd4ffacb986e3647d11f4889cb5711ffd897d5de131c',
 [path.join(BASE,'static-pdf-exact-numbers-attempt-001/dawub-01.pdf')]:'144f1434ea19359ef52e490d50587a716547fdd1ed410663cb17eb81d726bf86',
 [path.join(DONOR,'artifact-tool-donor.pptx')]:'cff3879b86378cd2f7e17fef81421d6e245adcdeb296b0bdf474d0ceb6fe468d',
 [path.join(DONOR,'ACTUAL_NATIVE_DONOR_NOT_READY.json')]:'166b743296e595aef6025ded05f646619446117b2bf6264a9c09f7d0d67e854a',
 [path.join(OLD,'PPT_STATIC_DRAFT_NOT_READY.json')]:'15ea850489178bf1fb210328b68215753738ca088f14a4cdc1f1e126b0ff14e9',
 [path.join(BASE,'static-pdf-exact-numbers-attempt-001/PDF_STATIC_EXACT_NUMBERS_NOT_READY.json')]:'9a070117b5a1c5fbf773654dba91918ba2b6456c77e30c32ea0d6df325b00850',
 [path.join(OLD,'static_plan.json')]:'d8fe8d55e4cbc9911dc1840081b949d1c896b270be6344c69d8362e8328b56f3',
 [path.join(OLD,'operation.json')]:'3fee0cd2a94e34ee42474ad25220ba2aab8793cd12f11c3afe6a53c67c882273',
 [path.join(TOOLS,'support_b01_p23_native_fraction_reflow_v2.py')]:'9c5d7554da2869035cb390ab54beb2da4ad7e96e1f87ceae73e2378ec869e52c',
 [path.join(TOOLS,'author_physics_spring_center_static_support_v5.py')]:'b07cd8b5dd3566c500f78e98c77b5f5d913d96739b1c9310de6670d81c2eba78',
 [path.join(TOOLS,'author_b01_p23_fraction_native_donor.mjs')]:'752a3fa6ebfa55637acc1acd7d093aeb0fcc9ea17295fe3e8d7a4deb25e5f30c',
 [path.join(M,'design/B01_P23_NATIVE_FRACTION_REFLOW_READONLY_PLAN_ROOT_20261026_001.json')]:'a37802edc20962472f5874890589dbafdeb0e713765f931ef2ba73a05dcea860',
});
const need=(v,m)=>{if(!v)throw Error('B01 fraction combination: '+m);};
const sha=b=>createHash('sha256').update(b).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inside=(r,p)=>{const s=path.relative(r,p);return !s.startsWith('..')&&!path.isAbsolute(s);};
export function exactNames(actual,expected){need(actual.length===expected.length&&new Set(actual).size===actual.length&&same([...actual].sort(),[...expected].sort()),'exact path/name set');return true;}
export function priorIdentity(current,prior){const fields=['path','dev','ino','bytes','mtimeNs','nlink','sha256'];need(fields.every(k=>current[k]===prior[k]),'original Node identity/hash drift');if(Object.hasOwn(prior,'realpath'))need(current.realpath===prior.realpath,'prior realpath drift');return true;}
export function validateProof(proof){need(proof?.kind==='b01_fraction_combined_saved_structure_not_ready'&&proof.fractionChanged===true&&proof.dynamicChanged===false&&['sourceReady','publicationReady','visualVerified'].every(k=>proof[k]===false),'only partial fraction structure, no approval');exactNames(proof.outputs.map(r=>r.path),[path.join(OUT,'grafted/lesson.pptx'),path.join(OUT,'final/lesson.pdf')]);for(const r of proof.outputs)need(/^[a-f0-9]{64}$/u.test(r.sha256)&&Number.isSafeInteger(r.bytes)&&r.bytes>0,'output hash/length');need(proof.structure?.savedPdf?.other24PagesRawDecodedContentsNativePreserved===true&&proof.structure.savedPdf.all25PageResourcesFontsBoxesAnnotationsAndOwnersPreserved===true&&proof.structure.savedPdf.catalogNamesAndEmbeddedMediaPreserved===true,'saved all-pages structure');return true;}
const DONOR_EVIDENCE=[SOURCE,path.join(TOOLS,'support_b01_p23_native_fraction_reflow_v2.py'),path.join(M,'design/B01_P23_NATIVE_FRACTION_REFLOW_READONLY_PLAN_ROOT_20261026_001.json'),path.join(TOOLS,'author_b01_p23_fraction_native_donor.mjs'),...['before-native.png','before-inspect.json','after-inspect.json','after-native.png','artifact-tool-donor.pptx','artifact-tool-donor.pptx.inspect.ndjson'].map(n=>path.join(DONOR,n))];
function reader(){
 const files=new Map(),dirs=new Map();
 async function directory(p){const s=await fs.lstat(p,{bigint:true}),realpath=await fs.realpath(p),expected=p===TOOLS?TOOLS:path.join('D:/gittemp/仁爱大学物理智能助教/tmp',path.relative(path.join(REPO,'tmp'),p));need(s.isDirectory()&&!s.isSymbolicLink()&&realpath===expected,'directory alias');const r={path:p,realpath,dev:String(s.dev),ino:String(s.ino)};need(!dirs.has(p)||same(dirs.get(p),r),'directory identity drift');dirs.set(p,r);}
 async function parents(p){if(path.dirname(p)===TOOLS){await directory(TOOLS);return;}need(inside(M,p),'outside fixed material root');await directory(M);let d=M;for(const n of path.relative(M,path.dirname(p)).split(path.sep).filter(Boolean)){d=path.join(d,n);await directory(d);}}
 async function read(p,h,prior){need(Object.hasOwn(PINS,p)||DONOR_EVIDENCE.includes(p)||p===SELF||p===SUPPORT||inside(OUT,p),'unapproved input');await parents(p);const a=await fs.lstat(p,{bigint:true});need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n,'file alias/hardlink');const realpath=await fs.realpath(p);need(realpath===path.join(await fs.realpath(path.dirname(p)),path.basename(p)),'file physical path');const b=await fs.readFile(p),z=await fs.lstat(p,{bigint:true});const id=s=>({dev:String(s.dev),ino:String(s.ino),bytes:Number(s.size),mtimeNs:String(s.mtimeNs),nlink:Number(s.nlink)});need(same(id(a),id(z))&&b.length===Number(a.size),'read drift');const r={path:p,realpath,...id(a),sha256:sha(b)};need(!h||r.sha256===h,'raw SHA');if(prior)priorIdentity(r,prior);need(!files.has(p)||same(files.get(p),r),'file identity/hash drift');files.set(p,r);return b;}
 async function finish(){for(const r of [...files.values()])await read(r.path,r.sha256,r);for(const p of [...dirs.keys()])await directory(p);}
 async function write(p,b){need(inside(OUT,p)&&p!==OUT,'write outside fresh private root');await parents(p);const h=await fs.open(p,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await read(p,sha(b));}
 return {read,parents,directory,finish,write,files,dirs};
}
async function absent(p){try{await fs.lstat(p);throw Error('B01 fraction combination: existing attempt/output refuses overwrite or resume');}catch(e){if(e.code!=='ENOENT')throw e;}}
async function inspect(){
 const io=reader();for(const[p,h]of Object.entries(PINS))await io.read(p,h);await io.read(SUPPORT,SUPPORT_SHA);await io.read(SELF);
 const donor=JSON.parse(await io.read(path.join(DONOR,'ACTUAL_NATIVE_DONOR_NOT_READY.json')));exactNames(donor.evidence.map(r=>r.path),DONOR_EVIDENCE);for(const r of donor.evidence)await io.read(r.path,r.sha256,r);
 const plan=JSON.parse(await io.read(path.join(OLD,'static_plan.json'))),p=plan.packages.find(r=>r.key==='dawub-01');need(p?.slideCount===25&&p.slideSizeEMU==='12192000,6858000'&&p.sourcePptx===SOURCE&&p.sourceSha256===PINS[SOURCE]&&same(p.fonts,['Microsoft YaHei']),'fixed25 display/font/reference');
 await io.finish();return {io,p};
}
async function helper(mode){const r=await exec(PY,['-B','-X','utf8',SUPPORT,mode],{cwd:REPO,windowsHide:true,encoding:'utf8',maxBuffer:2*1024*1024,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PYTHONUTF8:'1'}});return JSON.parse(r.stdout);}
async function outputClosure(io,receipt=false){exactNames(await fs.readdir(OUT),['operation.json','grafted','final','validation',...(receipt?['FRACTION_STATIC_COMBINED_NOT_READY.json']:[])]);for(const [d,names]of [['grafted',['lesson.pptx']],['final',['lesson.pptx','lesson.pdf']],['validation',['B01.json']]]){const dir=path.join(OUT,d);await io.directory(dir);exactNames(await fs.readdir(dir),names);for(const n of names)await io.read(path.join(dir,n));}}
export async function main(args=process.argv.slice(2)){
 need(args.length<=1&&['--describe','--preflight','--authoring-authorized'].includes(args[0]??'--describe'),'fixed explicit modes');const mode=args[0]??'--describe';if(mode==='--describe')return {kind:'unused_private_B01_fraction_combination',outputRoot:OUT,authorCalled:false,sourceReady:false,publicationReady:false,visualVerified:false};
 await absent(OUT);const {io,p}=await inspect();if(mode==='--preflight'){const r=await helper('--validate-only');need(r.qualifiedInMemoryOnly===true&&r.authorCalled===false&&r.sourceReady===false,'read-only strict RAM qualification');await io.finish();return r;}
 await io.parents(OUT);await fs.mkdir(OUT);await io.directory(OUT);for(const n of ['grafted','final','validation']){const d=path.join(OUT,n);await fs.mkdir(d);await io.directory(d);}await io.finish();
 await io.write(path.join(OUT,'operation.json'),Buffer.from(JSON.stringify({schemaVersion:1,kind:'b01_p23_native_fraction_private_combination_v1',outputRoot:OUT,authorTool:{path:SELF,sha256:sha(await io.read(SELF))},supportHelper:{path:SUPPORT,sha256:SUPPORT_SHA},pins:PINS,sourceReady:false,publicationReady:false,visualVerified:false},null,2)+'\n'));
 let proof;try{proof=await helper('--write-combined');}catch(e){await io.write(path.join(OUT,'PYTHON_FAILURE_NOT_READY.json'),Buffer.from(JSON.stringify({stdout:e.stdout??'',stderr:e.stderr??'',partialAttemptRetained:true,sourceReady:false},null,2)+'\n'));throw e;}
 validateProof(proof);for(const r of proof.outputs){await io.read(r.path,r.sha256);need(io.files.get(r.path).bytes===r.bytes,'saved output byte count');}await io.finish();
 process.env.RUNTIME_NODE_MODULES=MODULES;
 const {finalizePresentation}=await import(pathToFileURL(path.join(SKILL,'container_tools/artifact_tool_utils.mjs')).href);
 const grafted=path.join(OUT,'grafted/lesson.pptx'),final=path.join(OUT,'final/lesson.pptx'),validation=path.join(OUT,'validation/B01.json');await absent(final);await absent(validation);
 await finalizePresentation({workspaceDir:OUT,candidatePath:grafted,finalPath:final,pythonExecutable:PY,integrityValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_layout_geometry.py'),explicitTotalSlideCount:25,sourceTemplatePath:SOURCE,layoutArgs:['--expected-slide-size-emu',p.slideSizeEMU,'--validate-bullet-geometry','--validate-heading-fit'],fontPolicy:{basis:'reference',families:p.fonts,referencePath:SOURCE,referenceSha256:PINS[SOURCE]},verifyArtifactToolImport:true,receiptPath:validation});
 need((await io.read(final)).equals(await io.read(grafted)),'finalizer must preserve grafted bytes');await io.read(validation);await outputClosure(io);await io.finish();
 const record={schemaVersion:1,kind:'b01_fraction_partial_static_combined_not_ready',pythonStructure:proof,inputAndOutputEvidence:[...io.files.values()],directoryEvidence:[...io.dirs.values()],fractionChanged:true,dynamicChanged:false,sourceReady:false,publicationReady:false,visualVerified:false,limits:['Only B01 p23 native line partition added to the pinned10-page-centered PPT/PDF.','Actual donor was viewed upstream; combined saved candidates still require actual rendering/visual review.','No MD, speech, source, dynamic media, production review, hold, public file or index change.','Finite before/after SHA and identity sampling is not a cross-file atomic transaction.']};
 await io.write(path.join(OUT,'FRACTION_STATIC_COMBINED_NOT_READY.json'),Buffer.from(JSON.stringify(record,null,2)+'\n'));await outputClosure(io,true);await io.finish();return {out:OUT,fractionChanged:true,dynamicChanged:false,sourceReady:false,publicationReady:false,visualVerified:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});

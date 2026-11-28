// UNUSED fixed private static draft author. Root review + skill marker precede any actual authoring.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const exec=promisify(execFile);
const SELF=fileURLToPath(import.meta.url),REPO=path.dirname(path.dirname(SELF));
export const MATERIAL=path.join(REPO,'tmp/physics_courseware_layout_revision_20261024');
export const BASE=path.join(MATERIAL,'amendments/SPRING_CENTER_THREE_20261026');
export const OUTPUT_ROOT=path.join(BASE,'static-draft-attempt-004');
const BACK=path.join(BASE,'backup-attempt-001'),INS=path.join(BASE,'static-inspection-001');
const PI=path.join(REPO,'tmp/physics_teacher_voice_full_2ab_pi_20261024');
const PAIR=path.join(PI,'visual_prechecks/repeated_spring_geometry_inventory_20261025_001/STRICT_SPRING_MD_PPT_PAIR_SCOPE_LEDGER_V2.json');
const SUPPORT=path.join(REPO,'tools/author_physics_spring_center_static_support_v5.py');
const SUPPORT_SHA='b07cd8b5dd3566c500f78e98c77b5f5d913d96739b1c9310de6670d81c2eba78';
const PHYSICAL_TMP='D:/gittemp/仁爱大学物理智能助教/tmp';
const RUNTIME='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const PY=path.join(RUNTIME,'python/python.exe'),MODULES=path.join(RUNTIME,'node/node_modules');
const SKILL='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1020.11348/skills/presentations';
export const FIXED_SCOPE=Object.freeze({'dawu2-01':[3,15,16,17,24,25,26,27,33,34],'dawub-01':[3,8,9,10,14,16,18,19,21,22],'dawub-02':[17,18,19,22,23,24,25]});
export const PINS=Object.freeze({
 [path.join(BACK,'BASELINE_BACKUP_RECEIPT.json')]:'7b5ef25b1bf8b2e6e0154d9015f9327359f99b54259394dde81da320410ed510',
 [path.join(INS,'ACTUAL_STATIC_SOURCE_STRUCTURE_NOT_APPROVAL.json')]:'ea1caf151cc81a9a7fbb322def6ec514d96acc02e8525eacaf398999a595a844',
 [path.join(INS,'CONTENT_OWNERSHIP_CLIPS_FRACTION_SUPPLEMENT_NOT_APPROVAL.json')]:'b8415af68b84f803b9cf77b79bae12bc104d17a83e2c4355381ad9147ecdd803',
 [path.join(INS,'INPUT_IDENTITY_SHA_LEDGER.json')]:'ef86d97945c0081c2bef0614b40ac6b8699cee46152a9d69c93aa3f459617153',
 [PAIR]:'2cc15fcc87393ad6d5ed7f8ea1d673c92c3564785a8278b96159a7f321607b92',
});
const need=(v,m)=>{if(!v)throw Error('Static draft: '+m);};
export const hash=b=>createHash('sha256').update(b).digest('hex');
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inside=(root,p)=>{const r=path.relative(root,p);return !r.startsWith('..')&&!path.isAbsolute(r);};
const json=b=>Buffer.from(JSON.stringify(b,null,2)+'\n');
const absent=async p=>{try{await fs.lstat(p);throw Error('Static draft: pre-existing output '+p);}catch(e){if(e.code!=='ENOENT')throw e;}};

export function validateRows(rows){
 need(Array.isArray(rows)&&rows.length===27,'exact 27 target rows');
 for(const [key,pages] of Object.entries(FIXED_SCOPE))need(equal(rows.filter(r=>r.key===key).map(r=>r.page),pages),'fixed static page list '+key);
 need(!rows.some(r=>r.key==='dawu2-01'&&[30,31].includes(r.page)),'D2 30/31 forbidden');return true;
}
export function selectImportedImage(record,row){
 need(record?.index===row.page-1&&Array.isArray(record.elements),'explicit imported display-page record');
 const images=record.elements.filter(e=>e.kind==='image');need(images.length===row.pictureCount,'imported picture count differs');
 const item=images[row.pictureIndexZeroBased];need(item&&/^im\/[A-Za-z0-9]+$/u.test(item.id),'imported exact picture index/anchor');
 const frame=item.position;need(frame&&Object.keys(row.framePx).every(k=>Number.isFinite(frame[k])&&Math.abs(frame[k]-row.framePx[k])<0.01),'original image frame differs');
 need(images.filter(x=>x.position&&Object.keys(row.framePx).every(k=>Math.abs(x.position[k]-row.framePx[k])<0.01)).length===1,'ambiguous imported frame');return item.id;
}
export function ensureSafeSvg(svg,size){
 need(typeof svg==='string'&&Array.isArray(size)&&size.length===2&&size.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096),'fixed original SVG canvas');
 need(!/<(?:\w+:)?(?:script|foreignObject|image)\b/iu.test(svg)&&!/(?:href|src)\s*=\s*["']\s*(?!#)/iu.test(svg)&&!/@import|url\(\s*(?!#)/iu.test(svg),'outlined SVG must not fetch external resources');return true;
}
export function preserveImage(image,nextBytes){
 const properties=['frame','crop','fit','geometry','borderRadius','rotation','flipHorizontal','flipVertical','lockAspectRatio','alt','prompt'];
 const original=Object.fromEntries(properties.map(k=>[k,structuredClone(image[k])]));
 image.replace({blob:nextBytes,contentType:'image/svg+xml',...(original.alt!==undefined?{alt:original.alt}:{}),...(original.fit?{fit:original.fit}:{}),...(original.prompt?{prompt:original.prompt}:{})});
 for(const k of properties)if(original[k]!==undefined)image[k]=structuredClone(original[k]);
 image.fit=structuredClone(original.fit);
 need(properties.every(k=>equal(image[k],original[k])),'imported image property changed');return original;
}
export function validateOriginalInputSet(inputs,report){
 validateRows(report.staticTargets);const set=new Set([path.join(BACK,'BASELINE_BACKUP_RECEIPT.json'),PAIR]);
 for(const key of Object.keys(FIXED_SCOPE))for(const file of ['lesson.pptx','lesson.pdf'])set.add(path.join(BACK,'copy-a',key,'materials',file));
 set.add(path.join(BACK,'copy-a/dawub-02/old94-base/lesson.pdf'));
 for(const r of report.staticTargets)set.add(path.resolve(r.md.sourceCopy));
 need(set.size===32&&inputs.length===32&&new Set(inputs.map(r=>path.resolve(r.path))).size===32&&inputs.every(r=>set.has(path.resolve(r.path))&&/^[a-f0-9]{64}$/u.test(r.sha256)),'exact original 32 source boundary');return true;
}
function reader(){
 const files=new Map(),dirs=new Map();
 async function directory(p,expected){
  const s=await fs.lstat(p,{bigint:true}),real=await fs.realpath(p);need(s.isDirectory()&&!s.isSymbolicLink()&&path.resolve(real)===path.resolve(expected),'directory alias '+p);
  const item={path:p,realpath:real,dev:String(s.dev),ino:String(s.ino)};need(!dirs.has(p)||equal(dirs.get(p),item),'directory identity drift '+p);dirs.set(p,item);
 }
 async function parent(p,create=false){
  p=path.resolve(p);const anchor=inside(MATERIAL,p)?MATERIAL:p===PAIR?PI:null;need(anchor,'unknown fixed private path');
  const physical=path.join(PHYSICAL_TMP,path.relative(path.join(REPO,'tmp'),anchor));await directory(anchor,physical);let current=anchor;
  for(const part of path.relative(anchor,path.dirname(p)).split(path.sep).filter(Boolean)){
   current=path.join(current,part);try{await fs.lstat(current);}catch(e){if(e.code!=='ENOENT')throw e;need(create&&inside(OUTPUT_ROOT,current),'missing readonly parent');await fs.mkdir(current);}
   await directory(current,path.join(physical,path.relative(anchor,current)));
  }return p;
 }
 async function read(p,expected){
  p=await parent(path.resolve(p));const a=await fs.lstat(p,{bigint:true});need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n,'file alias/hardlink '+p);const realpath=await fs.realpath(p);need(realpath===path.join(await fs.realpath(path.dirname(p)),path.basename(p)),'file realpath differs from checked parent');const b=await fs.readFile(p),z=await fs.lstat(p,{bigint:true});
  const identity=s=>({dev:String(s.dev),ino:String(s.ino),bytes:Number(s.size),nlink:Number(s.nlink),mtimeNs:String(s.mtimeNs)});
  need(equal(identity(a),identity(z))&&b.length===Number(a.size),'file read drift '+p);const item={path:p,realpath,...identity(a),sha256:hash(b)};
  need(!expected||item.sha256===expected,'raw SHA differs '+p);need(!files.has(p)||equal(files.get(p),item),'file identity/hash drift '+p);files.set(p,item);return b;
 }
 async function write(p,b){need(inside(OUTPUT_ROOT,p)&&p!==OUTPUT_ROOT,'write outside fixed fresh attempt');await parent(p,true);const h=await fs.open(p,'wx');try{await h.writeFile(b);await h.sync();}finally{await h.close();}await read(p,hash(b));return p;}
 async function verifyDirectory(r){const p=path.resolve(r.path),anchor=inside(MATERIAL,p)?MATERIAL:inside(PI,p)&&inside(p,PAIR)?PI:null;need(anchor,'unknown recorded directory');const physical=path.join(PHYSICAL_TMP,path.relative(path.join(REPO,'tmp'),anchor));await directory(p,path.join(physical,path.relative(anchor,p)));need(equal(dirs.get(p),r),'recorded directory identity drift');}
 async function finish(){for(const r of [...files.values()])await read(r.path,r.sha256);for(const r of [...dirs.values()])await directory(r.path,r.realpath);}
 return {read,write,parent,finish,files,dirs,verifyDirectory};
}
async function toolBytes(p){
 need(path.dirname(p)===path.join(REPO,'tools'),'own fixed tool');const a=await fs.lstat(p,{bigint:true}),b=await fs.readFile(p),z=await fs.lstat(p,{bigint:true});
 need(a.isFile()&&!a.isSymbolicLink()&&a.nlink===1n&&a.dev===z.dev&&a.ino===z.ino&&a.size===z.size&&a.mtimeNs===z.mtimeNs&&await fs.realpath(p)===path.join(await fs.realpath(path.join(REPO,'tools')),path.basename(p)),'tool changed/alias');return b;
}
async function inputs(){
 const io=reader();for(const [p,h] of Object.entries(PINS))await io.read(p,h);
 const report=JSON.parse(await io.read(path.join(INS,'ACTUAL_STATIC_SOURCE_STRUCTURE_NOT_APPROVAL.json'))),ledger=JSON.parse(await io.read(path.join(INS,'INPUT_IDENTITY_SHA_LEDGER.json')));validateOriginalInputSet(ledger.inputs,report);
 for(const r of ledger.inputs)await io.read(r.path,r.sha256);await io.finish();return {io,report,original:ledger.inputs};
}
async function helper(mode,io,label=mode){
 need(hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'frozen support helper SHA');await io.finish();
 let r;try{r=await exec(PY,['-B','-X','utf8',SUPPORT,mode],{cwd:REPO,windowsHide:true,encoding:'utf8',maxBuffer:4*1024*1024,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PYTHONUTF8:'1'}});}catch(e){await io.write(path.join(OUTPUT_ROOT,`support-${label}.failure.json`),json({mode,code:e.code??null,stdout:e.stdout??'',stderr:e.stderr??'',sourceReady:false,partialAttemptRetained:true}));throw e;}
 await io.write(path.join(OUTPUT_ROOT,`support-${label}.stdout.txt`),Buffer.from(r.stdout));await io.write(path.join(OUTPUT_ROOT,`support-${label}.stderr.txt`),Buffer.from(r.stderr));need(hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'helper changed after execution');await io.finish();return r;
}
async function validatedPlan(io,label){const r=await helper('validate-plan',io,label),proof=JSON.parse(r.stdout);need(equal(proof.verifiedPackageKeys,Object.keys(FIXED_SCOPE))&&/^[a-f0-9]{64}$/u.test(proof.staticPlanSha256),'fixed-source plan proof');const plan=JSON.parse(await io.read(path.join(OUTPUT_ROOT,'static_plan.json'),proof.staticPlanSha256));validateRows(plan.rows);need(equal(plan.packages.map(p=>p.key),Object.keys(FIXED_SCOPE))&&plan.mdSvgOutputs.length===23,'three complete packages and23MD');return plan;}
export function validateActualOutputNames(actual,expected){need(equal([...actual].sort(),[...expected].sort())&&new Set(actual).size===actual.length,'actual output closure differs');return true;}
export function validateArtifactSidecar(raw,slideCount){
 need(Buffer.isBuffer(raw)&&Number.isSafeInteger(slideCount)&&slideCount>0,'sidecar bytes/display count');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);need(!text.includes('\uFFFD'),'sidecar invalid replacement character');const lines=text.split(/\r?\n/u);if(lines.at(-1)==='')lines.pop();need(lines.length>0&&lines.every(x=>x.trim().length>0),'nonempty NDJSON records, no blank records');
 const records=lines.map(line=>JSON.parse(line)),kinds=new Set(['deck','layout','slide','notes','image','shape','textbox']);
 for(const r of records){
  need(r!==null&&typeof r==='object'&&!Array.isArray(r)&&Object.getPrototypeOf(r)===Object.prototype&&kinds.has(r.kind)&&typeof r.id==='string'&&r.id.length>0,'sidecar plain known-kind record');
  if(Object.hasOwn(r,'slideIndex')||r.kind==='slide')need(Number.isSafeInteger(r.slideIndex)&&r.slideIndex>=0&&r.slideIndex<slideCount,'sidecar in-range slideIndex');
 }
 const expected=Array.from({length:slideCount},(_,i)=>i),slides=records.filter(r=>r.kind==='slide');need(equal(slides.map(r=>r.slideIndex),expected),'sidecar complete ordered slide indexes');return {recordCount:records.length,displaySlideCount:slides.length,slideIndexes:slides.map(r=>r.slideIndex)};
}
async function exactOutputTree(io,root,expected){
 const files=[],directories=[];async function walk(dir){await io.parent(path.join(dir,'__identity_only__'));for(const name of await fs.readdir(dir)){const p=path.join(dir,name),s=await fs.lstat(p,{bigint:true});need(!s.isSymbolicLink(),'output tree link');if(s.isDirectory()){directories.push(path.relative(root,p));await walk(p);}else{need(s.isFile()&&s.nlink===1n,'output nonregular/hardlink');files.push(p);await io.read(p);}}}
 await walk(root);validateActualOutputNames(files,expected);const expectedDirs=new Set();for(const f of expected){let d=path.dirname(f);while(d!==root){need(inside(root,d),'expected output inside');expectedDirs.add(path.relative(root,d));d=path.dirname(d);}}validateActualOutputNames(directories,[...expectedDirs]);
}
async function verifyPptOutputs(io,plan){
 await exactOutputTree(io,path.join(OUTPUT_ROOT,'md-svg'),plan.mdSvgOutputs.map(r=>r.path));await exactOutputTree(io,path.join(OUTPUT_ROOT,'office-svg'),plan.rows.map(r=>r.svg.path));await exactOutputTree(io,path.join(OUTPUT_ROOT,'fallback'),plan.rows.map(r=>r.fallback));
 const checks=[['artifact-tool',k=>[path.join(OUTPUT_ROOT,'artifact-tool',k,'authored.pptx'),path.join(OUTPUT_ROOT,'artifact-tool',k,'authored.pptx.inspect.ndjson'),path.join(OUTPUT_ROOT,'artifact-tool',k,'image-edit-properties.json')]],['grafted',k=>[path.join(OUTPUT_ROOT,'grafted',k,'lesson.pptx')]],['static-drafts',k=>[path.join(OUTPUT_ROOT,'static-drafts',k,'lesson.pptx')]],['validation',k=>[path.join(OUTPUT_ROOT,'validation',k+'.json')]]];
 for(const [dir,paths]of checks)await exactOutputTree(io,path.join(OUTPUT_ROOT,dir),Object.keys(FIXED_SCOPE).flatMap(paths));
 for(const p of plan.packages)validateArtifactSidecar(await io.read(path.join(OUTPUT_ROOT,'artifact-tool',p.key,'authored.pptx.inspect.ndjson')),p.slideCount);
 const graft=JSON.parse(await io.read(path.join(OUTPUT_ROOT,'PPT_GRAFT_STRUCTURAL_REPORT_NOT_READY.json')));need(equal(graft.outputs.map(r=>r.key),Object.keys(FIXED_SCOPE))&&graft.outputs.every(r=>r.graftedPptx.path===path.join(OUTPUT_ROOT,'grafted',r.key,'lesson.pptx')&&io.files.get(r.graftedPptx.path).sha256===r.graftedPptx.sha256),'three actual graft report refs');
}
async function author(){
 need(/^[a-f0-9]{64}$/u.test(SUPPORT_SHA),'helper has not been frozen');await absent(OUTPUT_ROOT);const {io}=await inputs(),own=hash(await toolBytes(SELF));need(hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'support pin');
 await io.parent(OUTPUT_ROOT);await fs.mkdir(OUTPUT_ROOT);await io.parent(path.join(OUTPUT_ROOT,'operation.json'));
 await io.write(path.join(OUTPUT_ROOT,'operation.json'),json({schemaVersion:1,kind:'fixed_three_static_only_draft_operation_v5',outputRoot:OUTPUT_ROOT,authorTool:{path:SELF,sha256:own},supportHelper:{path:SUPPORT,sha256:SUPPORT_SHA},pins:PINS,sourceReady:false,publicationReady:false,visualVerified:false,limits:['Only a partial static draft; B01 p23 fraction and dynamic media remain unmodified.','Finite before/after samples, not an atomic filesystem or hardware transaction.']}));
 await helper('prepare',io);const plan=await validatedPlan(io,'validate-plan-before-ppt');
 const {FileBlob,PresentationFile}=await import(pathToFileURL(path.join(MODULES,'@oai/artifact-tool/dist/artifact_tool.mjs')).href);
 const {FontLibrary}=await import(pathToFileURL(path.join(MODULES,'@oai/artifact-tool/node_modules/skia-canvas/lib/index.js')).href);FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
 for(const p of plan.packages){
  await io.read(p.sourcePptx,p.sourceSha256);const presentation=await PresentationFile.importPptx(await FileBlob.load(p.sourcePptx));
  const snapshot=await presentation.inspect({select:'$.slides[*]',include:['id','index','elements.id','elements.kind','elements.position']});need(Array.isArray(snapshot.records)&&snapshot.records.length===p.slideCount,'full imported display sequence');
  const before=[];for(const r of plan.rows.filter(x=>x.key===p.key)){
   const record=snapshot.records.find(x=>x.index===r.page-1),id=selectImportedImage(record,r),image=presentation.resolve(id),bytes=await io.read(r.svg.path,r.svg.sha256);ensureSafeSvg(bytes.toString('utf8'),r.originalFallbackSize);before.push({page:r.page,id,properties:preserveImage(image,bytes)});
  }
  const dst=path.join(OUTPUT_ROOT,'artifact-tool',p.key,'authored.pptx');await io.parent(dst,true);await absent(dst);await io.finish();await (await PresentationFile.exportPptx(presentation)).save(dst);await io.read(dst);validateArtifactSidecar(await io.read(dst+'.inspect.ndjson'),p.slideCount);await io.write(path.join(OUTPUT_ROOT,'artifact-tool',p.key,'image-edit-properties.json'),json(before));await io.finish();
 }
 // Separate Edge raster fallback. No Artifact Tool slide bitmap is substituted for source SVG.
 const require=createRequire(path.join(MODULES,'__spring_static__.cjs')),{chromium}=require('playwright');const temp=path.join(OUTPUT_ROOT,'browser-temp');await io.parent(path.join(temp,'x'),true);
 const profile=path.join(OUTPUT_ROOT,'browser-profile');await io.parent(profile);await absent(profile);
 const context=await chromium.launchPersistentContext(profile,{executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false,env:{...process.env,TEMP:temp,TMP:temp},args:['--disable-gpu','--no-first-run','--disable-background-networking']});
 try{
  await context.route('**/*',route=>route.abort());const page=await context.newPage();for(const r of plan.rows){
   const svg=(await io.read(r.svg.path,r.svg.sha256)).toString('utf8');ensureSafeSvg(svg,r.originalFallbackSize);const [width,height]=r.originalFallbackSize;await page.setViewportSize({width,height});
   await page.setContent(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0;width:${width}px;height:${height}px;background:transparent;overflow:hidden}body>svg{display:block;width:${width}px!important;height:${height}px!important}</style><body>${svg.replace(/^\s*<\?xml[^>]*\?>/u,'')}</body>`,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
   const bytes=await page.locator('body > svg').screenshot({omitBackground:true,animations:'disabled'});await io.write(r.fallback,bytes);await io.finish();
  }
 }finally{await context.close();}
 await helper('assemble-ppt',io);
 const {finalizePresentation}=await import(pathToFileURL(path.join(SKILL,'container_tools/artifact_tool_utils.mjs')).href);
 for(const p of plan.packages){
  const candidatePath=path.join(OUTPUT_ROOT,'grafted',p.key,'lesson.pptx'),finalPath=path.join(OUTPUT_ROOT,'static-drafts',p.key,'lesson.pptx'),before=await io.read(candidatePath);await io.parent(finalPath,true);await absent(finalPath);
  const receiptPath=path.join(OUTPUT_ROOT,'validation',p.key+'.json');await io.parent(receiptPath,true);await absent(receiptPath);
  await finalizePresentation({workspaceDir:OUTPUT_ROOT,candidatePath,finalPath,pythonExecutable:PY,integrityValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_layout_geometry.py'),explicitTotalSlideCount:p.slideCount,sourceTemplatePath:p.sourcePptx,layoutArgs:['--expected-slide-size-emu',p.slideSizeEMU,'--validate-bullet-geometry','--validate-heading-fit'],fontPolicy:{basis:'reference',families:p.fonts,referencePath:p.sourcePptx,referenceSha256:p.sourceSha256},verifyArtifactToolImport:true,receiptPath});
  need(hash(await io.read(finalPath))===hash(before),'finalizer may not alter grafted package bytes');await io.read(receiptPath);await io.finish();
 }
 for(const r of plan.mdSvgOutputs)await io.read(r.path,r.sha256);await verifyPptOutputs(io,plan);
 need(hash(await toolBytes(SELF))===own&&hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'author tools drift');await io.finish();
 await io.write(path.join(OUTPUT_ROOT,'PPT_STATIC_DRAFT_NOT_READY.json'),json({schemaVersion:1,kind:'fixed_three_partial_static_ppt_drafts_only',authorTool:{path:SELF,sha256:own},supportHelper:{path:SUPPORT,sha256:SUPPORT_SHA},sourceReady:false,publicationReady:false,visualVerified:false,authorCalled:true,pdfAuthorCalled:false,staticTargetPages:plan.rows.length,mdSvgCount:plan.mdSvgOutputs.length,pptSvgCount:plan.rows.length,fractionChanged:false,dynamicChanged:false,preservedDawu2Pages:[30,31],inputEvidence:[...io.files.values()].filter(r=>!inside(OUTPUT_ROOT,r.path)),outputEvidence:[...io.files.values()].filter(r=>inside(OUTPUT_ROOT,r.path)),directoryEvidence:[...io.dirs.values()],unresolved:['B01 p23 hard fraction line break','spring_energy actual geometry/wall halo cleanup/timing','PDF author not called'],actualNewVisualReviewRequired:true,limits:['Original package other parts preserved by payload checks, not a visual verdict.','Finite observations, not an atomic filesystem transaction.','Separate explicit PDF phase requires its own root skill marker.']}));await verifyPptOutputs(io,plan);await io.finish();return {sourceReady:false,publicationReady:false,visualVerified:false,pdfAuthorCalled:false,outputRoot:OUTPUT_ROOT};
}
async function authorPdf(){
 const {io}=await inputs(),own=hash(await toolBytes(SELF));need(hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'support pin');
 const done=JSON.parse(await io.read(path.join(OUTPUT_ROOT,'PPT_STATIC_DRAFT_NOT_READY.json'))),operation=JSON.parse(await io.read(path.join(OUTPUT_ROOT,'operation.json')));
 need(done.kind==='fixed_three_partial_static_ppt_drafts_only'&&done.pdfAuthorCalled===false&&done.sourceReady===false&&done.publicationReady===false&&done.visualVerified===false,'completed exact PPT-only stage required');
 for(const r of [done.authorTool,operation.authorTool])need(r.path===SELF&&r.sha256===own,'PPT stage author tool drift');
 for(const r of [done.supportHelper,operation.supportHelper])need(r.path===SUPPORT&&r.sha256===SUPPORT_SHA,'PPT stage support tool drift');
 need(equal(operation.pins,PINS)&&operation.outputRoot===OUTPUT_ROOT&&operation.kind==='fixed_three_static_only_draft_operation_v5','original fixed operation');
 for(const r of [...done.inputEvidence,...done.outputEvidence]){await io.read(r.path,r.sha256);need(equal(io.files.get(path.resolve(r.path)),r),'PPT stage byte/identity drift');}
 for(const r of done.directoryEvidence)await io.verifyDirectory(r);
 const plan=await validatedPlan(io,'validate-plan-before-pdf');await verifyPptOutputs(io,plan);
 for(const key of Object.keys(FIXED_SCOPE))await absent(path.join(OUTPUT_ROOT,'static-drafts',key,'lesson.pdf'));
 await absent(path.join(OUTPUT_ROOT,'PDF_STATIC_DRAFT_NOT_READY.json'));await io.finish();await helper('assemble-pdf',io);
 for(const key of Object.keys(FIXED_SCOPE))await io.read(path.join(OUTPUT_ROOT,'static-drafts',key,'lesson.pdf'));await io.read(path.join(OUTPUT_ROOT,'STATIC_DRAFT_STRUCTURAL_REPORT_NOT_READY.json'));
 await exactOutputTree(io,path.join(OUTPUT_ROOT,'static-drafts'),Object.keys(FIXED_SCOPE).flatMap(k=>['lesson.pptx','lesson.pdf'].map(f=>path.join(OUTPUT_ROOT,'static-drafts',k,f))));const pdfProof=JSON.parse(await io.read(path.join(OUTPUT_ROOT,'STATIC_DRAFT_STRUCTURAL_REPORT_NOT_READY.json')));need(equal(pdfProof.outputs.map(r=>r.key),Object.keys(FIXED_SCOPE))&&pdfProof.outputs.every(r=>r.pdf.path===path.join(OUTPUT_ROOT,'static-drafts',r.key,'lesson.pdf')&&io.files.get(r.pdf.path).sha256===r.pdf.sha256),'three actual PDF proof refs');
 need(hash(await toolBytes(SELF))===own&&hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'PDF author tools drift');await io.finish();
 await io.write(path.join(OUTPUT_ROOT,'PDF_STATIC_DRAFT_NOT_READY.json'),json({schemaVersion:1,kind:'fixed_three_partial_static_pdf_drafts_only',sourceReady:false,publicationReady:false,visualVerified:false,pdfAuthorCalled:true,fractionChanged:false,dynamicChanged:false,preservedDawu2Pages:[30,31],pptStageReceipt:{path:path.join(OUTPUT_ROOT,'PPT_STATIC_DRAFT_NOT_READY.json'),sha256:io.files.get(path.join(OUTPUT_ROOT,'PPT_STATIC_DRAFT_NOT_READY.json')).sha256},limits:['Target streams were reserialized after exact m/l point-y edits.','No candidate visual, clearance, whole-repair or publication approval.','Fraction and dynamic repair remain NOT_READY.']}));await io.finish();return {pdfAuthorCalled:true,sourceReady:false,publicationReady:false,visualVerified:false};
}
export async function main(args=process.argv.slice(2)){
 need(args.length<=1&&['--describe','--preflight','--authoring-authorized','--pdf-authoring-authorized'].includes(args[0]??'--describe'),'only fixed static stages');const mode=args[0]??'--describe';
 if(mode==='--describe')return {kind:'unused_fixed_static_draft_author',outputRoot:OUTPUT_ROOT,scope:FIXED_SCOPE,authorCalled:false,sourceReady:false,publicationReady:false,visualVerified:false};
 if(mode==='--preflight'){await absent(OUTPUT_ROOT);const {io}=await inputs();need(hash(await toolBytes(SUPPORT))===SUPPORT_SHA,'support pin');await io.finish();return {preflightOnly:true,authorCalled:false,sourceReady:false};}
 process.env.RUNTIME_NODE_MODULES=MODULES;
 return mode==='--pdf-authoring-authorized'?authorPdf():author();
}
if(process.argv[1]&&path.resolve(process.argv[1])===SELF)main().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.stack);process.exitCode=1;});



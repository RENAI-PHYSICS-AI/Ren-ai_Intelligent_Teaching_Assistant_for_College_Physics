// Pure/MemoryFS fixtures. No real inspect/preflight/stage, source/PDF read,
// production factory, subprocess, model, or filesystem writes.
import assert from 'node:assert/strict';
import path from 'node:path';
import {CORE_NAMES,PUBLIC_ROOT,sha} from './full_physics_production_plan.mjs';
import {MATERIAL_ROOT,EVIDENCE_ROOT,PI_ROOT,BASE_ROOT,RECEIPT,LESSONS,SCOPE,PINS,CODE_PINS,ledgerKey,rememberReadRecord,regularFileObservation,selectedJsonName,selectSelectedEvidenceNames,parseArgs,safeRelative,candidateNames,copyPaths,assertIndependent,validateReceipt,exclusiveCopyTransaction,stagePreparedBackup} from './stage_physics_four_tight_edges_materials_v3.mjs';
let count=0;const yes=f=>{f();count++;},no=f=>{assert.throws(f);count++;},yesA=async f=>{await f();count++;},noA=async f=>{await assert.rejects(f);count++;};
const H='a'.repeat(64),SELF=path.resolve('tools/stage_physics_four_tight_edges_materials_v3.mjs');
let inode=1;const ident=()=>({dev:'1',ino:String(inode++),nlink:1});
function file(p,relative,section,n,h=H){return {path:p,relative,sha256:h,bytes:1,sourceIdentity:ident(),sourceRealPath:p,...copyPaths(section,n,relative),backupIdentity:ident(),stagingIdentity:ident(),backupRealPath:copyPaths(section,n,relative).backup,stagingRealPath:copyPaths(section,n,relative).staging};}
function fixture(){
  const currentSources=LESSONS.map(n=>{const sourceDirectory=path.join(PUBLIC_ROOT,'大学物理A和B/大学物理A',String(n).padStart(2,'0')+'_fixture');return {courseId:'dawua',lessonNo:n,sourceDirectory,pdfSha256:SCOPE[n].sourcePdf,deltaTargetPages:SCOPE[n].delta,carriedForwardTargets:SCOPE[n].carry,files:[...CORE_NAMES,path.join('assets','x.svg')].sort().map(rel=>file(path.join(sourceDirectory,rel),rel,'currentSources',n,rel==='lesson.pdf'?SCOPE[n].sourcePdf:H))};});
  const candidateBases=LESSONS.map(n=>{const sourceDirectory=path.join(BASE_ROOT,'dawua-'+n);return {courseId:'dawua',lessonNo:n,sourceDirectory,pdfSha256:SCOPE[n].candidatePdf,pageCount:SCOPE[n].pages,files:candidateNames(n).map(rel=>file(path.join(sourceDirectory,rel),rel,'candidateBases',n,rel==='lesson.pdf'?SCOPE[n].candidatePdf:H))};});
  const supportingEvidence=PINS.filter(([p])=>p.startsWith(EVIDENCE_ROOT+path.sep)).map(([p,h])=>file(p,path.relative(EVIDENCE_ROOT,p),'supportingEvidence',null,h));
  const protectedStableFiles=[...[...PINS,...CODE_PINS].filter(([p])=>!p.startsWith(EVIDENCE_ROOT+path.sep)).map(([p,h])=>({path:p,sha256:h,bytes:1,sourceIdentity:ident(),sourceRealPath:p})),...Array.from({length:8},(_,i)=>({path:path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024/dawua/lesson11','stable-'+i+'.json'),sha256:H,bytes:1,sourceIdentity:ident(),sourceRealPath:path.resolve('tmp/stable-'+i)}))];
  // PINS has 7 evidence-root refs and one protected PI plan. Extra exact static
  // evidence records make the closed-set validator independent of pin count.
  supportingEvidence.push(file(path.join(EVIDENCE_ROOT,'fixture-evidence.json'),'fixture-evidence.json','supportingEvidence',null));
  return {schemaVersion:1,kind:'a11_a12_a15_four_tight_edges_dual_baseline_preservation',materialRoot:MATERIAL_ROOT,stageTool:{path:SELF,sha256:H},currentSources,candidateBases,supportingEvidence,protectedStableFiles,closures:Array.from({length:9},(_,i)=>({path:path.join(EVIDENCE_ROOT,'fixture-dir-'+i),realPath:path.join(EVIDENCE_ROOT,'fixture-dir-'+i),identity:ident(),files:['a.json'],directories:[]})),selectedEvidenceListings:LESSONS.map(n=>({lessonNo:n,path:path.join(PI_ROOT,'dawua','lesson'+n),files:['asr_review_full.json']})),canonicalWrites:0,pdfAuthoring:0,voiceWrites:0,ttsCalls:0,reviewApprovalsCreated:false,publicationAllowed:false,noWholeQ34NamespaceFreeze:true,crossBaselineTransferProved:false,pixelOrVisualReviewPerformed:false,framePtConvention:'xyxy_bounds_not_xywh',selectedPageCount:96,newDeltaPageCount:4,preservedNonDeltaPageCount:92,carriedForwardPageCount:8};
}
yes(()=>assert.equal(parseArgs([]),'--describe'));for(const m of ['--describe','--preflight','--stage','--verify'])yes(()=>assert.equal(parseArgs([m]),m));
for(const a of [['--root=x'],['--stage','--stage'],['--force'],['--resume'],['--authoring-authorized'],['--preflight','--stage']])no(()=>parseArgs(a));
for(const p of ['lesson.pdf','assets/page.svg','a/b/c.json'])yes(()=>assert.equal(safeRelative(p),p));
for(const p of ['', '../x','a/../x','/x','D:/x','a//b','a\\..\\x','a:%2f','a\nx','a/%2e/x'])no(()=>safeRelative(p));
for(const n of [1,2,4,13,20])no(()=>candidateNames(n));
yes(()=>assert.equal(candidateNames(11).length,14));yes(()=>assert.equal(candidateNames(12).length,11));yes(()=>assert.equal(candidateNames(15).length,16));
no(()=>copyPaths('currentSources',1,'lesson.pdf'));no(()=>copyPaths('other',11,'lesson.pdf'));no(()=>copyPaths('supportingEvidence',11,'x'));no(()=>copyPaths('candidateBases',11,'../x'));
yes(()=>validateReceipt(fixture()));
const bad=f=>no(()=>{const r=fixture();f(r);validateReceipt(r);});
for(const k of ['canonicalWrites','pdfAuthoring','voiceWrites','ttsCalls'])bad(r=>r[k]=1);
for(const k of ['reviewApprovalsCreated','publicationAllowed','crossBaselineTransferProved','pixelOrVisualReviewPerformed'])bad(r=>r[k]=true);
bad(r=>r.noWholeQ34NamespaceFreeze=false);bad(r=>r.framePtConvention='xywh');bad(r=>r.preservedNonDeltaPageCount=94);bad(r=>r.carriedForwardPageCount=9);
bad(r=>r.kind='generic');bad(r=>r.materialRoot=EVIDENCE_ROOT);bad(r=>r.stageTool.path=path.resolve('tools/old.mjs'));bad(r=>r.stageTool.sha256='');
bad(r=>r.currentSources.reverse());bad(r=>r.candidateBases.pop());bad(r=>r.currentSources[0].courseId='dawub');bad(r=>r.currentSources[0].sourceDirectory=BASE_ROOT);
bad(r=>r.currentSources[0].deltaTargetPages=[5]);bad(r=>r.currentSources[1].carriedForwardTargets=[]);bad(r=>r.currentSources[0].files.pop());
bad(r=>r.currentSources[0].files.push(r.currentSources[0].files[0]));bad(r=>r.currentSources[0].files[0].path=path.resolve('tmp/foreign'));
bad(r=>r.currentSources[0].files[0].relative='../x');bad(r=>r.currentSources[0].files[0].sha256='A'.repeat(64));bad(r=>r.currentSources[0].files[0].bytes=0);
bad(r=>r.currentSources[0].files.find(f=>f.relative==='lesson.pdf').sha256=SCOPE[11].candidatePdf);
bad(r=>r.currentSources[0].files[0].backup=r.currentSources[0].files[0].staging);
bad(r=>r.currentSources[0].files[0].backupIdentity=r.currentSources[0].files[0].sourceIdentity);
bad(r=>r.currentSources[0].files[0].stagingIdentity=r.currentSources[0].files[0].backupIdentity);
bad(r=>r.currentSources[0].files[0].backupRealPath=r.currentSources[0].files[0].sourceRealPath);
bad(r=>delete r.currentSources[0].files[0].backupRealPath);bad(r=>r.currentSources[0].files[0].sourceIdentity.nlink=2);
bad(r=>r.candidateBases[0].files.push(file(path.join(BASE_ROOT,'dawua-11','unexpected.txt'),'unexpected.txt','candidateBases',11)));
bad(r=>r.candidateBases[0].files.pop());bad(r=>r.candidateBases[1].pageCount=33);bad(r=>r.candidateBases[2].files.find(f=>f.relative==='lesson.pdf').sha256=SCOPE[15].sourcePdf);
bad(r=>r.supportingEvidence.shift());bad(r=>r.protectedStableFiles=[]);bad(r=>r.closures=[]);bad(r=>r.closures[0].identity.nlink=2);bad(r=>r.closures[0].files=['z','a']);
bad(r=>r.selectedEvidenceListings.pop());bad(r=>r.selectedEvidenceListings[0].path=PI_ROOT);bad(r=>r.selectedEvidenceListings[0].files=['audio.log']);
no(()=>assertIndependent({identity:{dev:'1',ino:'1',nlink:1},realPath:'/a'},{identity:{dev:'1',ino:'1',nlink:1},realPath:'/b'}));
no(()=>assertIndependent({identity:{dev:'1',ino:'1',nlink:1},realPath:'/a'},{identity:{dev:'1',ino:'2',nlink:1},realPath:'/a'}));
yes(()=>{const r=fixture();for(const s of [...r.currentSources,...r.candidateBases])for(const f of s.files){delete f.backupIdentity;delete f.stagingIdentity;}validateReceipt(r,{complete:false});});

class MemoryFS{
  constructor(){this.files=new Map();this.dirs=new Set();this.events=[];this.next=10;this.rechecks=0;this.failCopyAt=0;this.copies=0;this.hook=()=>{};}
  put(p,b,id){this.files.set(p,{b:Buffer.from(b),identity:id||{dev:'7',ino:String(this.next++),nlink:1},realPath:p});}
  async exists(p){return this.files.has(p)||this.dirs.has(p);}
  async mkdir(p){this.events.push('mkdir');this.dirs.add(p);const i=p.indexOf(path.sep+'backups');if(i>=0)this.dirs.add(p.slice(0,i+8));const j=p.indexOf(path.sep+'staging');if(j>=0)this.dirs.add(p.slice(0,j+8));}
  async copyExclusive(a,b){this.events.push('copy');this.copies++;if(this.failCopyAt===this.copies)throw Error('Windows sharing/partial failure');if(this.files.has(b))throw Error('EEXIST');this.put(b,this.files.get(a).b);this.hook('copy',a,b);}
  async read(p){if(!this.files.has(p))throw Error('ENOENT');this.hook('read',p);return Buffer.from(this.files.get(p).b);}
  async info(p){const f=this.files.get(p);return {identity:structuredClone(f.identity),realPath:f.realPath};}
  async writeExclusive(p,b){this.events.push('receipt');if(this.files.has(p))throw Error('EEXIST');this.put(p,b);this.hook('write',p);}
}
function transactionFixture(){const io=new MemoryFS(),source=path.join(PUBLIC_ROOT,'大学物理A和B/大学物理A/11_fixture/lesson.md'),data=Buffer.from('original UTF-8 中文\r\n');io.put(source,data);const f={path:source,relative:'lesson.md',sha256:sha(data),bytes:data.length,sourceIdentity:io.files.get(source).identity,sourceRealPath:source,...copyPaths('currentSources',11,'lesson.md')};const args={receiptPath:RECEIPT,outputRoots:[path.join(MATERIAL_ROOT,'backups'),path.join(MATERIAL_ROOT,'staging')],records:[f],recheck:async()=>{io.events.push('recheck');io.rechecks++;const v=io.files.get(source);assert.equal(sha(v.b),f.sha256);assert.deepEqual(v.identity,f.sourceIdentity);},finalize:files=>({files,canonicalWrites:0,publicationAllowed:false})};return {io,args,f,data};}
await yesA(async()=>{const {io,args,f,data}=transactionFixture();const r=await exclusiveCopyTransaction(args,io);assert.equal(r.files.length,1);assert.deepEqual(io.files.get(f.path).b,data);assert.deepEqual(io.files.get(f.backup).b,data);assert.deepEqual(io.files.get(f.staging).b,data);assert.equal(io.rechecks,2);assert.equal(io.events.at(-1),'receipt');assert(io.files.has(RECEIPT));assert.equal(io.files.size,4);});
for(const kind of ['receipt','backup','staging'])await noA(async()=>{const {io,args}=transactionFixture();if(kind==='receipt')io.put(RECEIPT,'already');else io.dirs.add(path.join(MATERIAL_ROOT,kind==='backup'?'backups':'staging'));await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args}=transactionFixture();args.recheck=async()=>{throw Error('source hash drift before first copy');};await exclusiveCopyTransaction(args,io);});
for(const at of [1,2])await yesA(async()=>{const {io,args,f}=transactionFixture();io.failCopyAt=at;await assert.rejects(()=>exclusiveCopyTransaction(args,io));assert(!io.files.has(RECEIPT));assert.equal(io.files.get(f.path).b.toString(),'original UTF-8 中文\r\n');await assert.rejects(()=>exclusiveCopyTransaction(args,io));});
await noA(async()=>{const {io,args,f}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy'&&b===f.staging)io.files.get(b).b=Buffer.from('corrupt');};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args,f}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy')io.files.get(b).identity=structuredClone(io.files.get(a).identity);};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy')io.files.get(b).identity.nlink=2;};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy')io.files.get(b).realPath=a;};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args,f}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy'&&b===f.staging)io.files.get(f.path).b=Buffer.from('source changed');};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args,f}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy'&&b===f.staging)io.files.get(f.path).identity={dev:'7',ino:'999',nlink:1};};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args,f}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy'&&b===f.staging)io.files.get(f.backup).identity={dev:'7',ino:'999',nlink:1};};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args,f}=transactionFixture();io.hook=(e,a,b)=>{if(e==='copy'&&b===f.staging)io.files.get(f.backup).b=Buffer.from('changed earlier copy');};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const {io,args}=transactionFixture();io.hook=(e,p)=>{if(e==='write')io.files.get(p).b=Buffer.from('bad receipt');};await exclusiveCopyTransaction(args,io);});
await noA(async()=>{const r=fixture();r.kind='other';await stagePreparedBackup({receipt:r},new MemoryFS());});
for(const n of ['ADDITIONAL_VISUAL_HOLD.JSON','ASR_REVIEW_HOLD.json','Review.json','additional_visual_hold.json','Voice_Receipt.JsOn','ASR_CERTIFICATE.JSON'])yes(()=>assert(selectedJsonName(n)));
for(const n of ['hold.txt','HOLD.JSON.bak','audio.log','ordinary.json',''])yes(()=>assert.equal(selectedJsonName(n),false));
const entry=(name,{file=true,symlink=false}={})=>({name,isFile:()=>file,isSymbolicLink:()=>symlink});
yes(()=>assert.deepEqual(selectSelectedEvidenceNames([entry('Review.json'),entry('ADDITIONAL_VISUAL_HOLD.JSON'),entry('ordinary.json')]),['ADDITIONAL_VISUAL_HOLD.JSON','Review.json']));
for(const n of ['ADDITIONAL_VISUAL_HOLD.JSON','ASR_REVIEW_HOLD.json'])for(const options of [{file:false},{symlink:true}])no(()=>selectSelectedEvidenceNames([entry(n,options)]));
no(()=>selectSelectedEvidenceNames([entry('Review.json'),entry('Review.json')]));
no(()=>selectSelectedEvidenceNames(null));no(()=>selectSelectedEvidenceNames([{name:'Review.json'}]));
yes(()=>assert.deepEqual(selectSelectedEvidenceNames([entry('unrelated-dir',{file:false}),entry('ordinary.txt',{symlink:true})]),[]));
yes(()=>assert.deepEqual(selectSelectedEvidenceNames([]),[]));
yes(()=>{const initial=selectSelectedEvidenceNames([entry('asr_review_full.json')]),late=selectSelectedEvidenceNames([entry('asr_review_full.json'),entry('ADDITIONAL_VISUAL_HOLD.JSON')]);assert.notDeepEqual(late,initial);});
yes(()=>{const initial=selectSelectedEvidenceNames([entry('Review.json')]),sameAgain=selectSelectedEvidenceNames([entry('Review.json')]);assert.deepEqual(sameAgain,initial);assert.equal(sameAgain[0],'Review.json');});
yes(()=>{const r=fixture();r.selectedEvidenceListings[0].files=['ADDITIONAL_VISUAL_HOLD.JSON','ASR_REVIEW_HOLD.json','Review.json'];validateReceipt(r);});
const codeFs=await import('node:fs'),v1Code=codeFs.readFileSync(path.resolve('tools/stage_physics_four_tight_edges_materials.mjs'),'utf8'),v2Code=codeFs.readFileSync(path.resolve('tools/stage_physics_four_tight_edges_materials_v3.mjs'),'utf8');
yes(()=>assert.equal(sha(Buffer.from(v1Code)),'af6cbd922cab0e5cdb178919fb431ae39d3bbcb272612a1aa2f2d2b044be4639'));
yes(()=>assert.equal(sha(codeFs.readFileSync(path.resolve('tools/test_stage_physics_four_tight_edges_materials.mjs'))),'691cfae808af3cf9c37dccb2ade77f4735f2f6dcc72d129234c14caf3a319cd1'));
yes(()=>assert.equal(sha(codeFs.readFileSync(path.resolve('tools/stage_physics_four_tight_edges_materials_v2.mjs'))),'840d6746c00ce2f00ca988b9ed60101a25a6d28bb24ae2a6d18d116794445326'));
yes(()=>assert.equal(sha(codeFs.readFileSync(path.resolve('tools/test_stage_physics_four_tight_edges_materials_v2.mjs'))),'ace320ee901b32f7fa31be00c7350837043b381fe67a6f2f5038b5af3a318494'));
const expectedReal=path.resolve('tmp/physical-selected.json'),canonical=path.resolve(PI_ROOT,'asr_independent/dawua/lesson15/p27-01.json'),forward=canonical.replaceAll('\\','/');
const record=(overrides={})=>({path:canonical,sha256:H,bytes:20,sourceIdentity:{dev:'1',ino:'2',nlink:1},sourceRealPath:expectedReal,...overrides});
yes(()=>assert.equal(ledgerKey(forward),canonical));yes(()=>assert.notEqual(ledgerKey(canonical.toLowerCase()),canonical));
no(()=>ledgerKey('relative.json'));no(()=>ledgerKey(null));
no(()=>rememberReadRecord(new Map(),canonical,record({path:path.resolve('tmp/unrelated.json')})));
yes(()=>{const map=new Map(),first=rememberReadRecord(map,canonical,record()),second=rememberReadRecord(map,forward,record({path:forward}));assert.equal(first,second);assert.equal(map.size,1);assert.equal(second.path,canonical);});
for(const [field,changed]of [['sha256','b'.repeat(64)],['bytes',21],['sourceRealPath',path.resolve('tmp/other-real.json')]])no(()=>{const map=new Map();rememberReadRecord(map,canonical,record());rememberReadRecord(map,forward,record({[field]:changed}));});
for(const [field,changed]of [['dev','3'],['ino','99'],['nlink',2]])no(()=>{const map=new Map();rememberReadRecord(map,canonical,record());rememberReadRecord(map,forward,record({sourceIdentity:{...record().sourceIdentity,[field]:changed}}));});
const stat=(overrides={})=>({dev:1n,ino:2n,nlink:1n,isFile:()=>true,isSymbolicLink:()=>false,...overrides});
yes(()=>assert.deepEqual(regularFileObservation(stat(),expectedReal),{identity:{dev:'1',ino:'2',nlink:1},realPath:expectedReal}));
for(const changed of [{isFile:()=>false},{isSymbolicLink:()=>true},{nlink:2n},{ino:undefined},{dev:undefined}])no(()=>regularFileObservation(stat(changed),expectedReal));
yes(()=>{const names=['independent_review-20261024T193802-81837ad1d1.json','p27-01.json','p27-02.json','p29-01.json','p32-01.json','p33-01.json','source_and_asr_coverage_audit.json','audio/p33-01.wav','local_asr/local_asr_report.json','local_asr/p27-01.json','local_asr/p29-01.json','local_asr/p32-01.json','local_asr/p33-01.json','local_asr/review_candidates.json'];const map=new Map();for(const [i,n]of names.entries()){const p=path.resolve(PI_ROOT,'diagnostic14',n),f=record({path:p,sourceIdentity:{dev:'1',ino:String(i+2),nlink:1},sourceRealPath:path.resolve('tmp/physical14',n)});rememberReadRecord(map,p,f);rememberReadRecord(map,p.replaceAll('\\','/'),{...f,path:p.replaceAll('\\','/')});}assert.equal(map.size,14);assert.equal(new Set([...map.values()].map(f=>path.resolve(f.path))).size,14);});
const factBytes=codeFs.readFileSync(path.resolve('tmp/physics_courseware_layout_revision_20261024/amendments/A11_A12_A15_tight_edges_20261025/audits/STAGE_V2_DUPLICATE_LEDGER_READONLY_FACTS_PIPELINE_20261025_001.json'));
yes(()=>assert.equal(sha(factBytes),'698ae289d4a417a2738382ebac0778734dd4203375c823323ec09732595fcc88'));
yes(()=>{const facts=JSON.parse(factBytes),map=new Map();assert.equal(facts.duplicateResolvedPaths.length,14);for(const g of facts.duplicateResolvedPaths)for(const f of g.occurrences)rememberReadRecord(map,f.rawPath,{path:f.rawPath,sha256:f.sha256,bytes:f.bytes,sourceIdentity:f.sourceIdentity,sourceRealPath:f.sourceRealPath});assert.equal(map.size,14);assert.deepEqual([...map.keys()].sort(),facts.duplicateResolvedPaths.map(g=>g.resolvedPath).sort());}); // immutable metadata fixture only, no original file reads
yes(()=>{const map=new Map();rememberReadRecord(map,canonical,record());const alias=path.resolve('tmp/distinct-logical-root/record.json');rememberReadRecord(map,alias,record({path:alias}));assert.equal(map.size,2);}); // no guessed realpath alias coalescing
yes(()=>{assert(v2Code.includes('p=ledgerKey(p);const root=roots.find'));assert(v2Code.includes('b=await readExactFile(root,p,h),after=await statFile(p)'));assert(v2Code.includes('rememberReadRecord(ledger,p,{path:p'));assert(v2Code.includes('protectOnly.add(ledgerKey(copy))'));assert(v2Code.includes('already.has(ledgerKey(f.path))'));assert(v2Code.includes('buffers.set(ledgerKey(f.path),b)'));assert(!v2Code.includes('ledger.set(p,f)'));});
function readerFixture(){const begin=v2Code.indexOf('async function read(p,h){'),end=v2Code.indexOf('async function addTree(',begin);assert(begin>=0&&end>begin);const body=v2Code.slice(begin,end),AsyncFunction=Object.getPrototypeOf(async function(){}).constructor,map=new Map();let stats=0,reads=0,data=Buffer.from('strict actual read seam 中文'),actualStat=stat(),real=expectedReal;const make=new AsyncFunction('roots','ledger','ledgerKey','inside','need','statFile','readExactFile','same','rememberReadRecord','sha',body+'\nreturn read;');const ready=make([PI_ROOT],map,ledgerKey,(root,p)=>{const r=path.relative(root,p);return !!r&&!path.isAbsolute(r)&&!r.startsWith('..');},(v,m)=>{if(!v)throw Error(m);},async()=>{stats++;return regularFileObservation(actualStat,real);},async(root,p,h)=>{reads++;assert.equal(root,PI_ROOT);assert.equal(p,canonical);if(h!==undefined)assert.equal(sha(data),h);return Buffer.from(data);},(a,b)=>JSON.stringify(a)===JSON.stringify(b),rememberReadRecord,sha);return {map,read:async(p,h)=>(await ready)(p,h),stats:()=>stats,reads:()=>reads,change:({bytes,st,realPath}={})=>{if(bytes!==undefined)data=Buffer.from(bytes);if(st)actualStat=stat(st);if(realPath)real=realPath;}};}
await yesA(async()=>{const r=readerFixture();await r.read(canonical);await r.read(forward);assert.equal(r.map.size,1);assert.equal(r.stats(),4);assert.equal(r.reads(),2);});
await noA(async()=>{const r=readerFixture();await r.read(canonical);r.change({bytes:'changed after first read'});await r.read(forward);});
await noA(async()=>{const r=readerFixture();await r.read(canonical);await r.read(forward,H);});
for(const changed of [{dev:3n},{ino:99n},{nlink:2n},{isSymbolicLink:()=>true}])await noA(async()=>{const r=readerFixture();await r.read(canonical);r.change({st:changed});await r.read(forward);});
await noA(async()=>{const r=readerFixture();await r.read(canonical);r.change({realPath:path.resolve('tmp/other-actual-real.json')});await r.read(forward);});

console.log(JSON.stringify({pureAndMemoryFsTestsPassed:count,actualInputReads:0,actualStageOrPreflightCalls:0,filesystemWrites:0,sourceWrites:0,modelOrWorkerCalls:0}));

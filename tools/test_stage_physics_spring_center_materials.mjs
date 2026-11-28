// Pure functions and in-memory filesystem only. No actual inspection, CIM,
// source/audio/asset reads, backup, network, production factory or cleanup.
import assert from 'node:assert/strict';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {PI_ROOT,EVIDENCE_ROOT,ATTEMPT,RECEIPT,OBSERVED_INDEX,parseArgs,safeRelative,copyPaths,classifyProcesses,parseCimBytes,createReader,validateVoice,validatePublicFive,validateSavedCopyBindings,stageKernel} from './stage_physics_spring_center_materials.mjs';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),SELF=path.resolve('tools/stage_physics_spring_center_materials.mjs');
const NODE=path.resolve('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe');
const H='a'.repeat(64),copy=x=>structuredClone(x);let passed=0;
async function yes(f){await f();passed++;}async function no(f){await assert.rejects(async()=>f());passed++;}
for(const mode of [[],['--inspect'],['--stage'],['--verify']])await yes(()=>assert.ok(parseArgs(mode)));
for(const a of [['--force'],['--stage','--stage'],['--root=x'],['--resume'],['--authoring-authorized'],['--verify','--force']])await no(()=>parseArgs(a));
for(const r of ['lesson.pdf','assets/a.svg','assets/deep/media.mp4'])await yes(()=>assert.equal(safeRelative(r),r));
for(const r of ['', '../a','assets/../x','assets//x','assets\\..\\a','D:/a','/x','assets/a:b','assets/%2e%2e/x','a\n.txt'])await no(()=>safeRelative(r));
await yes(()=>assert.equal(copyPaths('dawub-02','old94-base','lesson.pdf')[0],path.join(ATTEMPT,'copy-a/dawub-02/old94-base/lesson.pdf')));
for(const args of [['dawua-01','materials','lesson.pdf'],['dawub-01','public-five','a.mp4'],['dawu2-01','public-five','dir/a.mp4'],['dawu2-01','old94-base','lesson.pdf'],['dawub-02','old94-base','other.pdf']])await no(()=>copyPaths(...args));
const proc=(pid=111,name='node.exe',cmd=`"${NODE}" tools/stage_physics_spring_center_materials.mjs --stage`,exe=NODE)=>({ProcessId:pid,ParentProcessId:22,Name:name,ExecutablePath:exe,CommandLine:cmd,CreationDateUtc:'2026-10-26T01:00:00Z'});
const idle={ProcessId:0,ParentProcessId:0,Name:'System Idle Process',ExecutablePath:null,CommandLine:null};
const index=()=>({...proc(28280,'node.exe',`"${NODE}" tools/update_physics_complete_diagrams_selection_index_v4.mjs --write`),ParentProcessId:29624,CreationDateUtc:'2026-10-25T15:51:48.1012170Z'});
await yes(()=>assert.equal(classifyProcesses([idle,proc()],111).sourceReady,false));
await yes(()=>assert.equal(classifyProcesses([idle,proc(),index()],111).observedIndexPid28280,true));
await yes(()=>assert.equal(classifyProcesses([proc()],111).observedIndexPid28280,false));
for(const change of [p=>p.ParentProcessId++,p=>p.CreationDateUtc='2026-10-25T15:51:48.102Z',p=>p.CreationDateUtc=null,p=>p.CommandLine+=' --force',p=>p.CommandLine=p.CommandLine.replace('--write','--dry-run'),p=>p.ExecutablePath=path.resolve('C:/foreign/node.exe'),p=>p.CommandLine=p.CommandLine.replace('v4.mjs','v3.mjs')])await no(()=>{const p=index();change(p);classifyProcesses([proc(),p],111);});
await no(()=>classifyProcesses([proc(),{...index(),ProcessId:28281}],111));
for(const name of ['python.exe','pythonw.exe','ffmpeg.exe','ffprobe.exe','pdftoppm.exe','mutool.exe','powerpnt.exe','wps.exe','soffice.exe'])await no(()=>classifyProcesses([proc(),proc(9,name,'known.exe --anything',path.resolve('C:/known.exe'))],111));
for(const name of ['node.exe','python.exe','ffmpeg.exe','msedge.exe'])for(const field of ['ExecutablePath','CommandLine'])await no(()=>{const p=proc(9,name);p[field]=null;classifyProcesses([proc(),p],111);});
for(const cmd of [`"${NODE}" tools/run_full_physics_course_batch.mjs --phase=audio`,`"${NODE}" tools/publish_full_physics_course_video.mjs --publish`,`"${NODE}" tools/repair_source.mjs`,`"${NODE}" --eval "anything"`])await no(()=>classifyProcesses([proc(),proc(9,'node.exe',cmd)],111));
for(const flag of ['--headless','--print-to-pdf','--screenshot','--remote-debugging-port=9222'])await no(()=>classifyProcesses([proc(),proc(9,'msedge.exe','edge.exe '+flag,path.resolve('C:/edge.exe'))],111));
await yes(()=>classifyProcesses([proc(),proc(9,'msedge.exe','edge.exe --restart --restore-last-session',path.resolve('C:/edge.exe'))],111));
await yes(()=>classifyProcesses([proc(),proc(9,'node.exe',`"${NODE}" C:/service/server.js`)],111));
for(const cmd of ['unknown.exe lesson.pdf','unknown.exe --authoring-authorized','unknown.exe --publish','unknown.exe physics_teacher_voice_full_2ab_pi_20261024','unknown.exe physics_courseware_layout_revision_20261024'])await no(()=>classifyProcesses([proc(),proc(9,'unknown.exe',cmd,path.resolve('C:/unknown.exe'))],111));
for(const rows of [[],[idle],[proc(),proc()],[proc(),{...idle,Name:'unknown'}],[proc(),{...idle,ProcessId:-1}]])await no(()=>classifyProcesses(rows,111));
for(const value of [[proc()],proc()])await yes(()=>assert.equal(parseCimBytes(Buffer.from('\uFEFF'+JSON.stringify(value)))[0].ProcessId,111));
for(const b of [Buffer.from([0xff]),Buffer.from([0xe4,0xb8]),Buffer.from(''),Buffer.from('{'),Buffer.from('{"path":"\\ufffd"}'),Buffer.from('{"x":"�"}')])await no(()=>parseCimBytes(b));
await no(()=>parseCimBytes('[]'));

class MemoryFs{
 constructor(){this.nodes=new Map();this.next=1;this.events=[];this.hook=null;}
 normalize(p){return path.resolve(p);}
 mkdirs(p){p=this.normalize(p);if(this.nodes.has(p))return;const parent=path.dirname(p);if(parent!==p)this.mkdirs(parent);this.nodes.set(p,{kind:'dir',ino:this.next++,dev:1,nlink:1,data:Buffer.alloc(0)});}
 file(p,b='original'){p=this.normalize(p);this.mkdirs(path.dirname(p));this.nodes.set(p,{kind:'file',ino:this.next++,dev:1,nlink:1,data:Buffer.isBuffer(b)?Buffer.from(b):Buffer.from(b)});return this.nodes.get(p);}
 node(p){const n=this.nodes.get(this.normalize(p));if(!n)throw Object.assign(Error('ENOENT '+p),{code:'ENOENT'});return n;}
 async signal(type,p){this.events.push(type+':'+p);if(this.hook)await this.hook(type,p,this);}
 async lstat(p){const n=this.node(p);return {dev:n.dev,ino:n.ino,nlink:n.nlink,size:n.data.length,isFile:()=>n.kind==='file',isDirectory:()=>n.kind==='dir',isSymbolicLink:()=>n.kind==='link'};}
 async realpath(p){p=this.normalize(p);this.node(p);for(const [q,n]of this.nodes)if(n.real&&(p===q||p.startsWith(q+path.sep)))return path.join(n.real,path.relative(q,p));return p;}
 async readFile(p){const n=this.node(p);assert.equal(n.kind,'file');const b=Buffer.from(n.data);await this.signal('read',p);return b;}
 async digest(p){const n=this.node(p);assert.equal(n.kind,'file');const h=sha(n.data);await this.signal('digest',p);return h;}
 async readdir(p){assert.equal(this.node(p).kind,'dir');const q=this.normalize(p);const names=[...this.nodes.keys()].filter(k=>k!==q&&path.dirname(k)===q).map(k=>path.basename(k));await this.signal('list',p);return names;}
 async mkdir(p){assert.ok(!this.nodes.has(this.normalize(p)));this.mkdirs(p);await this.signal('mkdir',p);}
 async copyFileExclusive(a,b){assert.ok(!this.nodes.has(this.normalize(b)));const n=this.file(b,this.node(a).data),owned={dev:String(n.dev),ino:String(n.ino),nlink:String(n.nlink),bytes:n.data.length};await this.signal('copy',b);await this.signal('sync',b);return owned;}
 async syncFile(p){this.node(p);await this.signal('sync',p);}
 async writeExclusiveSynced(p,b){assert.ok(!this.nodes.has(this.normalize(p)));const n=this.file(p,b),owned={dev:String(n.dev),ino:String(n.ino),nlink:String(n.nlink),bytes:n.data.length};await this.signal('write',p);await this.signal('sync',p);return owned;}
}
const TEST_ROOT=path.resolve('tmp/spring-center-pure-fixture');
async function readerFixture(){const io=new MemoryFs();io.mkdirs(TEST_ROOT);const p=path.join(TEST_ROOT,'nested/a.json');io.file(p,'{"x":1}');const reader=await createReader(io,[TEST_ROOT]);return{io,p,reader};}
await yes(async()=>{const{reader,p}=await readerFixture();assert.equal((await reader.read(p)).sha256,sha(Buffer.from('{"x":1}')));await reader.finish();});
for(const mutate of [n=>n.data=Buffer.from('changed'),n=>n.ino++,n=>n.dev++,n=>n.nlink=2,n=>n.kind='link',n=>n.real=path.resolve('tmp/foreign.json')])await no(async()=>{const{reader,p,io}=await readerFixture();await reader.read(p);mutate(io.node(p));await reader.finish();});
for(const mutate of [n=>n.ino++,n=>n.kind='link',n=>n.real=path.resolve('tmp/other')])await no(async()=>{const{reader,p,io}=await readerFixture();await reader.read(p);mutate(io.node(path.dirname(p)));await reader.finish();});
await no(async()=>{const{reader,p}=await readerFixture();await reader.read(p,H);});
await no(async()=>{const{reader}=await readerFixture();await reader.read(path.resolve('tmp/foreign/a.json'));});
await yes(async()=>{const{reader,io}=await readerFixture();await reader.tree(TEST_ROOT);await reader.finish();assert.equal(io.events.filter(e=>e.startsWith('copy:')).length,0);});
await no(async()=>{const{reader,io}=await readerFixture();await reader.tree(TEST_ROOT);io.file(path.join(TEST_ROOT,'new/HOLD.TXT'));await reader.finish();});
await no(async()=>{const{reader,io,p}=await readerFixture();await reader.tree(TEST_ROOT);io.nodes.delete(p);await reader.finish();});
await yes(async()=>{const{reader}=await readerFixture();assert.equal(await reader.optional(path.join(TEST_ROOT,'absent.json')),null);assert.equal(await reader.optionalTree(path.join(TEST_ROOT,'absent-course/absent-lesson')),null);await reader.finish();});
await no(async()=>{const{reader,io}=await readerFixture(),p=path.join(TEST_ROOT,'absent.json');await reader.optional(p);io.file(p);await reader.finish();});
await no(async()=>{const{reader,io}=await readerFixture(),p=path.join(TEST_ROOT,'absent/child');await reader.optionalTree(p);io.mkdirs(path.dirname(p));await reader.finish();});
await yes(async()=>{const io=new MemoryFs(),logical=path.resolve('tmp/logical'),physical=path.resolve('tmp/actual');io.mkdirs(logical);io.node(logical).real=physical;io.file(path.join(logical,'a.json'),'a');const r=await createReader(io,[{root:logical,real:physical}]);assert.equal((await r.read(path.join(physical,'a.json'))).path,path.join(logical,'a.json'));await r.finish();});
await no(async()=>{const io=new MemoryFs();io.mkdirs(TEST_ROOT);io.node(TEST_ROOT).real=path.resolve('tmp/foreign');await createReader(io,[{root:TEST_ROOT,real:TEST_ROOT}]);});
await no(async()=>{const io=new MemoryFs();io.mkdirs(TEST_ROOT);io.file(path.join(TEST_ROOT,'a')).kind='link';const r=await createReader(io,[TEST_ROOT]);await r.tree(TEST_ROOT);});

function voiceFixture(){const profile={mode:'x_vector_only'},lesson={courseId:'dawub',lessonNo:1,scopePages:[1,2],voiceSource:{segments:2}},spec={courseId:'dawub',lessonNo:1,scopePages:[1,2],fullLesson:true,segments:[{id:'p01-01',page:1},{id:'p02-01',page:2}]},voice={status:'audio_complete',profile:copy(profile),specSha:sha(Buffer.from(JSON.stringify(spec))),segments:{'p01-01':{status:'completed',sha256:H,inspection:{duration:20}},'p02-01':{status:'completed',sha256:H,inspection:{duration:12}}}};return{spec,voice,lesson,profile};}
await yes(()=>{const f=voiceFixture();assert.equal(validateVoice(f.spec,f.voice,f.lesson,f.profile).length,2);});
for(const mutate of [f=>f.voice.status='prepared',f=>f.voice.specSha='b'.repeat(64),f=>f.voice.profile.mode='cloud',f=>f.spec.segments[0].id='../../../a',f=>f.spec.segments[1].id='p01-01',f=>f.spec.segments[0].page=3,f=>f.spec.courseId='dawua',f=>f.spec.scopePages=[1],f=>f.voice.segments.extra={},f=>f.voice.segments['p01-01'].status='submitted',f=>f.voice.segments['p01-01'].inspection.duration=40.88,f=>f.voice.segments['p01-01'].sha256='bad'])await no(()=>{const f=voiceFixture();mutate(f);validateVoice(f.spec,f.voice,f.lesson,f.profile);});
function publicationFixture(){const source=path.resolve('tmp/public-fixture'),lesson={course:'大学物理2',sourceDirectory:source,scopePages:[1]},r={schemaVersion:1,status:'published',course:'大学物理2',lessonNo:1,scopePages:[1],target:path.join(source,'教学视频'),files:['a.mp4','a.wav','a.srt','a.md','b.md'].map(n=>({path:path.join(source,'教学视频',n),sha256:H,bytes:10}))},q={receiptSha256:'2c63895750b0c9cfdacf6d663c0f2cd8520510f4ae90ef0e0fa1a494d913a6d5',productionPlanSha256:'990b3695833e45b93751834b9c9184d84c3422a0bc6fb038728eabc6cc652d3b',status:'passed_after_actual_publication',courseId:'dawu2',lessonNo:1};return{r,q,lesson};}
await yes(()=>{const f=publicationFixture();validatePublicFive(f.r,f.q,f.lesson);});
for(const mutate of [f=>f.r.files.pop(),f=>f.r.files[0].path=path.resolve('tmp/escape.mp4'),f=>f.q.receiptSha256=H,f=>f.q.productionPlanSha256=H,f=>f.r.files[1]=copy(f.r.files[0]),f=>f.r.files[0].bytes=0,f=>f.r.files[0].path=path.join(f.r.target,'a.txt'),f=>f.r.status='pending'])await no(()=>{const f=publicationFixture();mutate(f);validatePublicFive(f.r,f.q,f.lesson);});

async function stageFixture(){const io=new MemoryFs();io.mkdirs(EVIDENCE_ROOT);const source=path.join(EVIDENCE_ROOT,'fixture-input/original.svg');io.file(source,'<svg>unchanged original</svg>');const reader=await createReader(io,[EVIDENCE_ROOT]);const r=await reader.read(source);const c={reader,copies:[{...r,key:'dawub-02',kind:'materials',relative:'assets/a.svg',copies:copyPaths('dawub-02','materials','assets/a.svg')}],lessons:[{key:'dawu2-01'},{key:'dawub-01'},{key:'dawub-02'}],optionalState:[{path:path.join(EVIDENCE_ROOT,'absent-review.json'),present:false}]};await reader.optional(c.optionalState[0].path);let observes=0;const observe=async()=>{observes++;return{sourceReady:false};};return{io,c,source,observe,get observes(){return observes;}};}
await yes(async()=>{const f=await stageFixture(),r=await stageKernel(f.io,f.c,f.observe);assert.equal(r.sourceReady,false);assert.equal(r.backupOnly,true);assert.equal(r.copiedFiles,2);assert.equal(f.observes,3);const b=JSON.parse(f.io.node(RECEIPT).data);assert.equal(b.author,'not_called');assert.equal(b.optionalState[0].present,false);assert.notEqual(b.independentCopies[0].ino,b.independentCopies[1].ino);assert.deepEqual(f.io.node(f.source).data,Buffer.from('<svg>unchanged original</svg>'));assert.ok(f.io.events.every(e=>!e.startsWith('copy:')||e.includes(ATTEMPT)));});
await yes(async()=>{const f=await stageFixture();await stageKernel(f.io,f.c,f.observe);validateSavedCopyBindings(JSON.parse(f.io.node(RECEIPT).data),f.c.copies);});
for(const mutate of [r=>r.independentCopies.pop(),r=>r.independentCopies[0].path=path.resolve('tmp/foreign'),r=>r.independentCopies[0].sha256=H,r=>r.independentCopies[0].bytes++,r=>r.independentCopies[0].nlink='2',r=>r.independentCopies[1].ino=r.independentCopies[0].ino,r=>r.outputDirectoryIdentities.pop(),r=>r.outputDirectoryIdentities.push(r.outputDirectoryIdentities[0])])await no(async()=>{const f=await stageFixture();await stageKernel(f.io,f.c,f.observe);const r=JSON.parse(f.io.node(RECEIPT).data);mutate(r);validateSavedCopyBindings(r,f.c.copies);});
await no(async()=>{const f=await stageFixture();f.io.mkdirs(ATTEMPT);await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();f.c.copies[0].copies[0]=path.resolve('tmp/escape.svg');await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();f.io.node(EVIDENCE_ROOT).kind='link';await stageKernel(f.io,f.c,f.observe);});
for(const mutate of [n=>n.data=Buffer.from('source changed'),n=>n.ino++,n=>n.nlink=2,n=>n.kind='link'])await no(async()=>{const f=await stageFixture();mutate(f.io.node(f.source));await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();f.io.hook=async(type,p,io)=>{if(type==='copy')io.node(p).ino=io.node(f.source).ino;};await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();f.io.hook=async(type,p,io)=>{if(type==='copy')io.node(p).nlink=2;};await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();f.io.hook=async(type,p,io)=>{if(type==='copy')io.node(p).data=Buffer.from('wrong bytes');};await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();f.io.hook=async(type,p,io)=>{if(type==='copy'){io.node(f.source).data=Buffer.from('late source');io.hook=null;}};await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();const original=f.io.copyFileExclusive.bind(f.io);let first=true;f.io.copyFileExclusive=async(a,b)=>{const owned=await original(a,b);if(first){first=false;f.io.node(path.dirname(b)).ino++;}return owned;};await stageKernel(f.io,f.c,f.observe);});
for(const target of ['first-copy-bytes','first-copy-inode','source-bytes','source-inode','receipt-bytes','receipt-inode','absent-review','unknown-output','copy-parent-inode','source-directory-inode'])await no(async()=>{const f=await stageFixture();f.io.hook=async(type,p,io)=>{if(type!=='write'||p!==RECEIPT)return;io.hook=null;const first=f.c.copies[0].copies[0];if(target==='first-copy-bytes')io.node(first).data=Buffer.from('late');if(target==='first-copy-inode')io.node(first).ino++;if(target==='source-bytes')io.node(f.source).data=Buffer.from('late');if(target==='source-inode')io.node(f.source).ino++;if(target==='receipt-bytes')io.node(RECEIPT).data=Buffer.from('{}');if(target==='receipt-inode')io.node(RECEIPT).ino++;if(target==='absent-review')io.file(f.c.optionalState[0].path);if(target==='unknown-output')io.file(path.join(ATTEMPT,'unknown.txt'));if(target==='copy-parent-inode')io.node(path.dirname(first)).ino++;if(target==='source-directory-inode')io.node(path.dirname(f.source)).ino++;};await stageKernel(f.io,f.c,f.observe);});
await no(async()=>{const f=await stageFixture();let n=0;await stageKernel(f.io,f.c,async()=>{n++;if(n===3)f.io.node(f.c.copies[0].copies[0]).data=Buffer.from('last observation window');});});
await yes(async()=>{const f=await stageFixture();let failed=false;f.io.hook=async(type)=>{if(type==='copy'){failed=true;throw Error('simulated interruption');}};await assert.rejects(()=>stageKernel(f.io,f.c,f.observe));assert.equal(failed,true);assert.equal(f.io.nodes.has(ATTEMPT),true);assert.equal(f.io.nodes.has(RECEIPT),false);assert.deepEqual(f.io.node(f.source).data,Buffer.from('<svg>unchanged original</svg>'));await assert.rejects(()=>stageKernel(f.io,f.c,f.observe));});
console.log(JSON.stringify({passed,pureAndMemoryFsOnly:true,actualInspectStageVerifyCimCalls:0,actualSourceAssetVoiceOrPublicReads:0,actualPrivateOrProductionWrites:0,actualFactoryModelNetworkCalls:0,backupOnly:true,sourceReady:false}));

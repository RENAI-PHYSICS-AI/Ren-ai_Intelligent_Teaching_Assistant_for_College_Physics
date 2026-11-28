// Pure/MemoryFS tests. Only four immutable small JSON files are read as fixtures;
// no loader/factory, assets, queues, source/public writes or filesystem cleanup.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {sha,same} from './full_physics_production_plan.mjs';
import {TARGETS,REVISION_ID,TIGHT_ROOT,PI_ROOT,LAYOUT_ROOT,PINS,createStableReader,validateTightOutputSet} from './prepare_physics_remaining_tight_edges_revision_v5.mjs';
import {INITIAL_PINS,tightCommitPaths,validateInitializedFileSet,validateInitializationEnvelope,validateHistoricalPdfRoute,validateTightRow,validateTightSourceCommitEvidence,selectReadinessEvidenceNames,validateReadOnlyTreeTwice,selectLegacyRemainingRows,verifyRecursiveTightEvidenceNamespaces,finalizeTightReadinessSnapshot} from './physics_remaining_tight_edges_readiness_v2.mjs';

const jb=x=>Buffer.from(JSON.stringify(x,null,2)+'\n'),cp=x=>structuredClone(x);let count=0;
function ok(name,fn){fn();count++;}
async function yes(name,fn){await fn();count++;}
function no(name,fn){assert.throws(fn,undefined,name);count++;}
async function nope(name,fn){await assert.rejects(fn,undefined,name);count++;}
// These are raw test data only. Their hashes are verified without production APIs.
const manifestRaw=await fs.readFile(path.join(TIGHT_ROOT,'tight_edges_manifest.json'));
const manifest=JSON.parse(manifestRaw);assert.equal(sha(manifestRaw),INITIAL_PINS.manifest);
const baseReceiptRaw=await fs.readFile(path.join(TIGHT_ROOT,'preparation_receipt.json'));
assert.equal(sha(baseReceiptRaw),INITIAL_PINS.receipt);
const legacyManifestRaw=await fs.readFile(PINS.layoutManifest.path),baseSelectionRaw=await fs.readFile(PINS.baseSelection.path);assert.equal(sha(legacyManifestRaw),PINS.layoutManifest.sha256);assert.equal(sha(baseSelectionRaw),PINS.baseSelection.sha256);const legacyManifest=JSON.parse(legacyManifestRaw),baseSelection=JSON.parse(baseSelectionRaw);
ok('31 original immutable legacy rows',()=>{const rows=selectLegacyRemainingRows(legacyManifest,baseSelection);assert.equal(rows.length,31);assert.ok(rows.some(r=>r.key==='dawua-06'));assert.ok(rows.some(r=>r.key==='dawub-20'));assert.ok(!rows.some(r=>['dawua-01','dawua-02','dawua-04','dawua-07','dawua-11','dawua-12','dawua-15','dawub-01'].includes(r.key)));});
for(const field of ['selected','selectedRoot','selectedWorkDirectory','selectedPlanSha256','sourceHashes'])no('legacy selection drift '+field,()=>{const s=cp(baseSelection);s.lessons.find(r=>r.key==='dawua-05')[field]='bad';selectLegacyRemainingRows(legacyManifest,s);});
no('old A02 or unknown layout context cannot substitute',()=>selectLegacyRemainingRows({...legacyManifest,lessons:legacyManifest.lessons.filter(r=>r.key!=='dawua-02')},baseSelection));
const revision={manifest,manifestSha256:INITIAL_PINS.manifest,selectionSha256:INITIAL_PINS.selection,newContext:{root:TIGHT_ROOT,planSha256:INITIAL_PINS.plan},rows:manifest.rows};
const names=['course_inventory.json','production_plan.json','tight_edges_manifest.json','release_selection.json','preparation_input_ledger.json','preparation_receipt.json',...TARGETS.flatMap(t=>[`dawua/lesson${t.lessonNo}/script.json`,`dawua/lesson${t.lessonNo}/narration_review.json`,`dawua/lesson${t.lessonNo}/inherited_text_review.json`,`reviewed_narration/dawua/lesson${t.lessonNo}.json`])].map(x=>path.normalize(x));
ok('fixed18',()=>assert.equal(validateInitializedFileSet(names).initial.length,18));
for(const p of ['evil.json','dawua/lesson10/script.json','dawua/lesson11/visual_review_hold.json','dawua/lesson11/audio/a.wav','dawua/lesson11/source_commit_journal/other.json','../foreign.json'])no('namespace '+p,()=>validateInitializedFileSet([...names,path.normalize(p)]));
for(const n of [0,1,5,17])no('missing '+n,()=>validateInitializedFileSet(names.filter((_,i)=>i!==n)));
no('duplicate',()=>validateInitializedFileSet([...names,names[0]]));
ok('fixed future9 permitted',()=>assert.equal(validateInitializedFileSet([...names,...TARGETS.flatMap(t=>['source_commit_receipt.json','source_commit_journal/intent.json','source_commit_journal/staged.json'].map(n=>path.join('dawua','lesson'+t.lessonNo,n)))]).future.length,9));
for(const p of ['dawua/lesson10','foreign','.git','dawua/lesson11/audio','dawua/lesson11/inherited_issues'])no('unknown empty dir '+p,()=>validateInitializedFileSet(names,[path.normalize(p)]));
ok('valid known dirs',()=>validateInitializedFileSet(names,['.',path.join('dawua','lesson11','source_commit_journal')]));
for(const input of [null,{},'visual_hold.txt',[null],['../visual_hold.txt'],['a\u0000b']])no('bad evidence name input',()=>selectReadinessEvidenceNames(input));
ok('case insensitive holds and json plus txt/bak',()=>assert.deepEqual(selectReadinessEvidenceNames(['z.txt','ADDITIONAL_VISUAL_HOLD.JSON','visual_hold.txt','hold_visual.json.bak','ASR_REVIEW_HOLD.json','Review.json']),['ADDITIONAL_VISUAL_HOLD.JSON','ASR_REVIEW_HOLD.json','Review.json','hold_visual.json.bak','visual_hold.txt'].sort()));

function sourceFixture(n){const row=revision.rows.find(r=>r.lessonNo===n),t=TARGETS.find(t=>t.lessonNo===n),p=tightCommitPaths(row),old=row.currentMaterials.files.find(f=>f.relative==='lesson.pdf');const canonical={path:old.path,sha256:old.sha256,bytes:old.bytes,identity:cp(old.sourceIdentity),realPath:old.sourceRealPath};const common={schemaVersion:1,revisionId:REVISION_ID,key:row.key,courseId:'dawua',lessonNo:n,manifestSha256:INITIAL_PINS.manifest,newProductionPlanSha256:INITIAL_PINS.plan,baseSelectedPlanSha256:row.baseSelected.selectedPlanSha256,baselineSourceHashes:row.baselineSourceHashes,futureSourceHashes:row.futureSourceHashes,onlyChangedCore:'lesson.pdf',baselineBackupReceipt:PINS.backup,candidatePdf:row.candidate.pdf,sourceDirectory:row.sourceDirectory,sourcePdfPath:row.futureSourceHashes['lesson.pdf'].path,stagePath:p.stage,targetPages:row.deltaTargetPages,carriedForwardTargets:row.carriedForwardTargets};const intent={...common,kind:'tight_edges_source_intent',token:'fixture-owner',createdAt:'2026-10-25T00:00:00Z'},ir=jb(intent),si={dev:old.sourceIdentity.dev,ino:'99112233',nlink:'1',bytes:123456,sha256:t.pdf},staged={...common,kind:'tight_edges_source_staged',intent:{path:p.intent,sha256:sha(ir)},stageIdentity:si,stagedAt:'2026-10-25T00:01:00Z'},sr=jb(staged),receipt={...common,kind:'tight_edges_source_commit',journal:{intent:{path:p.intent,sha256:sha(ir)},staged:{path:p.staged,sha256:sha(sr)}},stageIdentity:si,committed:true,committedAt:'2026-10-25T00:02:00Z',actualCanonicalPdfSha256:t.pdf,recoveredAfterAtomicRename:false};return {row,t,p,old,canonical,common,intent,staged,receipt,ir,sr};}
for(const t of TARGETS){
 const x=sourceFixture(t.lessonNo),args={revision,row:x.row,canonicalRecord:x.canonical};
 ok('baseline no ready '+t.lessonNo,()=>assert.deepEqual(validateTightSourceCommitEvidence(args),{currentStatus:'uncommitted',materialQualified:true,materialOnly:true,ready:false,reason:'waiting_source_commit'}));
 const future={...x.canonical,sha256:t.pdf,bytes:x.staged.stageIdentity.bytes,identity:{dev:x.staged.stageIdentity.dev,ino:x.staged.stageIdentity.ino,nlink:1}};
 const bound={...args,canonicalRecord:future,intentRaw:x.ir,stagedRaw:x.sr};
 ok('owned pending receipt '+t.lessonNo,()=>{const r=validateTightSourceCommitEvidence(bound);assert.equal(r.ready,false);assert.equal(r.currentStatus,'owned_pending_receipt');});
 ok('pure full schema writer unbound '+t.lessonNo,()=>{const r=validateTightSourceCommitEvidence({...bound,receiptRaw:jb(x.receipt)});assert.equal(r.ready,false);assert.equal(r.reason,'writer_unbound');assert.equal(r.pureSourceCommitEvidenceVerified,true);});
 for(const missing of ['intentRaw','stagedRaw'])no('future missing '+missing,()=>{const v={...bound};delete v[missing];validateTightSourceCommitEvidence(v);});
 no('future hash alone',()=>validateTightSourceCommitEvidence({...args,canonicalRecord:future}));
 no('old94 is never intermediate',()=>validateTightSourceCommitEvidence({...args,canonicalRecord:{...x.canonical,sha256:t.old94}}));
 no('third pdf',()=>validateTightSourceCommitEvidence({...args,canonicalRecord:{...x.canonical,sha256:'f'.repeat(64)}}));
 for(const [prop,val] of [['path',x.p.stage],['realPath',path.join(TIGHT_ROOT,'foreign.pdf')],['bytes',1],['sha256',t.pdf]])no('baseline drift '+prop,()=>validateTightSourceCommitEvidence({...args,canonicalRecord:{...x.canonical,[prop]:val}}));
 for(const [prop,val] of [['dev','foreign'],['ino','777'],['nlink',2]])no('baseline inode '+prop,()=>validateTightSourceCommitEvidence({...args,canonicalRecord:{...x.canonical,identity:{...x.canonical.identity,[prop]:val}}}));
 no('baseline rolled back receipt',()=>validateTightSourceCommitEvidence({...args,intentRaw:x.ir,stagedRaw:x.sr,receiptRaw:jb(x.receipt)}));
 no('future another inode',()=>validateTightSourceCommitEvidence({...bound,canonicalRecord:{...future,identity:{...future.identity,ino:'777'}}}));
 no('future alias path',()=>validateTightSourceCommitEvidence({...bound,canonicalRecord:{...future,realPath:path.join(TIGHT_ROOT,'foreign.pdf')}}));
 no('receipt missing stage',()=>validateTightSourceCommitEvidence({...bound,stagedRaw:null,receiptRaw:jb(x.receipt)}));
 no('unknown raw key',()=>validateTightSourceCommitEvidence({...bound,intentRaw:jb({...x.intent,extra:true})}));
 no('noncanonical raw journal',()=>validateTightSourceCommitEvidence({...bound,intentRaw:Buffer.from(JSON.stringify(x.intent))}));
 for(const field of ['manifestSha256','newProductionPlanSha256','baseSelectedPlanSha256','courseId','lessonNo','stagePath','sourcePdfPath','targetPages','carriedForwardTargets','candidatePdf','baselineBackupReceipt','onlyChangedCore'])no('intent field '+field,()=>validateTightSourceCommitEvidence({...bound,intentRaw:jb({...x.intent,[field]:'wrong'})}));
 for(const field of ['bytes','dev','ino','nlink','sha256'])no('stage identity '+field,()=>validateTightSourceCommitEvidence({...bound,stagedRaw:jb({...x.staged,stageIdentity:{...x.staged.stageIdentity,[field]:field==='bytes'?0:'bad'}})}));
 for(const field of ['kind','journal','stageIdentity','committed','committedAt','actualCanonicalPdfSha256','recoveredAfterAtomicRename'])no('receipt '+field,()=>validateTightSourceCommitEvidence({...bound,receiptRaw:jb({...x.receipt,[field]:'bad'})}));
 const stageRecord={path:x.p.stage,realPath:path.join(path.dirname(x.old.sourceRealPath),path.basename(x.p.stage)),sha256:t.pdf,bytes:x.staged.stageIdentity.bytes,identity:{dev:x.old.sourceIdentity.dev,ino:x.staged.stageIdentity.ino,nlink:1}};
 ok('owned pre-rename stage',()=>assert.equal(validateTightSourceCommitEvidence({...args,intentRaw:x.ir,stagedRaw:x.sr,stageRecord}).ready,false));
 no('unowned stage',()=>validateTightSourceCommitEvidence({...args,stageRecord}));
 no('new canonical with leftover stage',()=>validateTightSourceCommitEvidence({...bound,stageRecord}));
 no('pre-rename stage missing',()=>validateTightSourceCommitEvidence({...args,intentRaw:x.ir,stagedRaw:x.sr}));
 no('stage physical alias',()=>validateTightSourceCommitEvidence({...args,intentRaw:x.ir,stagedRaw:x.sr,stageRecord:{...stageRecord,realPath:x.old.sourceRealPath}}));
 const historical={path:x.old.path,sha256:x.old.sha256,bytes:x.old.bytes,identity:cp(x.old.sourceIdentity),realPath:x.old.sourceRealPath},backup={currentSources:revision.rows.map(r=>r.currentMaterials)};
 ok('exact historical route '+t.lessonNo,()=>assert.equal(validateHistoricalPdfRoute(historical,backup).backup,x.old.backup));
 for(const prop of ['path','sha256','bytes','realPath','identity'])no('history descriptor '+prop,()=>validateHistoricalPdfRoute({...historical,[prop]:prop==='bytes'?1:prop==='identity'?{...historical.identity,ino:'777'}:'bad'},backup));
}
for(const n of [1,2,4,5,6,10,13,14,16,20])no('wrong lesson '+n,()=>validateTightRow(revision,{...revision.rows[0],lessonNo:n,key:'dawua-'+n}));
for(const f of ['manifestSha256','selectionSha256','newContext','rows','manifest'])no('caller authority '+f,()=>validateTightRow({...revision,[f]:f==='manifest'?{...manifest,sourceCommitsCreated:true}:'bad'},revision.rows[0]));

// Initialization envelope synthetic data uses an explicit pure expected-hash
// argument; the actual loader never accepts such overrides and uses INITIAL_PINS.
const outputs=names.filter(n=>n!=='preparation_receipt.json').map((n,i)=>[path.join(TIGHT_ROOT,n),Buffer.from('fixture-'+i)]);validateTightOutputSet(outputs);
function envelope(){const files=outputs.map(([p,b],i)=>({path:p,sha256:sha(b),bytes:b.length,identity:{dev:'1',ino:String(i+1),nlink:1}})),rr={schemaVersion:1,kind:'tight_edges_exclusive_private_metadata_initialization',revisionId:REVISION_ID,manifest:{path:path.join(TIGHT_ROOT,'tight_edges_manifest.json'),sha256:'a'.repeat(64)},productionPlan:{path:path.join(TIGHT_ROOT,'production_plan.json'),sha256:'b'.repeat(64)},selection:{path:path.join(TIGHT_ROOT,'release_selection.json'),sha256:'c'.repeat(64)},files,sourceWrites:0,holdWrites:0,voiceWrites:0,ttsCalls:0,publicWrites:0,noProductionReadinessOrApprovalGranted:true,limits:'pure fixture'},raw=jb(rr),pins={receipt:sha(raw),manifest:rr.manifest.sha256,plan:rr.productionPlan.sha256,selection:rr.selection.sha256},audit={path:path.join(TIGHT_ROOT,'preparation_receipt.json'),sha256:sha(raw),bytes:raw.length,realPath:path.join(TIGHT_ROOT,'preparation_receipt.json'),identity:{dev:'1',ino:'100',nlink:1}};return {rr,raw,pins,audit};}
ok('initial17 and own identity',()=>{const x=envelope();validateInitializationEnvelope({receiptRaw:x.raw,outputs,auditedReceipt:x.audit},x.pins);});
for(const change of [r=>r.files.pop(),r=>r.files.push(r.files[0]),r=>r.extra=true,r=>r.publicWrites=1,r=>r.files[0].identity.nlink=2,r=>r.files[1].identity=r.files[0].identity,r=>r.files[0].sha256='f'.repeat(64),r=>r.files[0].bytes++,r=>r.files[0].path=path.join(TIGHT_ROOT,'foreign')])no('bad initial receipt',()=>{const x=envelope();change(x.rr);x.raw=jb(x.rr);validateInitializationEnvelope({receiptRaw:x.raw,outputs,auditedReceipt:{...x.audit,sha256:sha(x.raw),bytes:x.raw.length}},{...x.pins,receipt:sha(x.raw)});});
for(const field of ['path','sha256','bytes','identity'])no('receipt own authority '+field,()=>{const x=envelope();validateInitializationEnvelope({receiptRaw:x.raw,outputs,auditedReceipt:{...x.audit,[field]:field==='bytes'?1:field==='identity'?{dev:'1',ino:'0',nlink:1}:'bad'}},x.pins);});
no('metadata bytes late change',()=>{const x=envelope(),v=outputs.map(([p,b])=>[p,Buffer.from(b)]);v[0][1][0]^=1;validateInitializationEnvelope({receiptRaw:x.raw,outputs:v,auditedReceipt:x.audit},x.pins);});

class Memory {
 constructor(){this.rows=new Map();this.hook=null;this.calls=0;}
 add(p,{directory=false,raw=Buffer.from('bytes'),ino='1',dev='1',nlink=1,symlink=false,real=p}={}){this.rows.set(p,{directory,raw:Buffer.from(raw),ino,dev,nlink,symlink,real});return this;}
 async lstat(p){const r=this.rows.get(p);if(!r)throw Object.assign(Error('missing'),{code:'ENOENT'});return {dev:r.dev,ino:r.ino,nlink:r.nlink,size:r.raw.length,isFile:()=>!r.directory,isDirectory:()=>r.directory,isSymbolicLink:()=>r.symlink};}
 async realpath(p){if(!this.rows.has(p))throw Error('missing real');return this.rows.get(p).real;}
 async readStrict(root,p){assert.ok(p.startsWith(root+path.sep));this.calls++;const b=Buffer.from(this.rows.get(p).raw);if(this.hook)this.hook(this,p);return b;}
 async readdir(p){return [...this.rows.keys()].filter(k=>path.dirname(k)===p&&k!==p).map(k=>path.basename(k));}
}
const fixtureRoot=path.join(TIGHT_ROOT,'memory_fixture'),f=path.join(fixtureRoot,'x.json');
await yes('stable reader two passes',async()=>{const io=new Memory().add(f,{ino:'2'}),r=await createStableReader({io,approvedRoots:[fixtureRoot]});await r.read(f,sha(Buffer.from('bytes')),5);assert.equal((await r.finish()).length,1);});
for(const mutate of [r=>r.raw=Buffer.from('other'),r=>r.ino='99',r=>r.dev='9',r=>r.nlink=2,r=>r.symlink=true,r=>r.real=path.join(fixtureRoot,'foreign')])await nope('same-path post-read drift',async()=>{const io=new Memory().add(f,{ino:'2'}),r=await createStableReader({io,approvedRoots:[fixtureRoot]});await r.read(f);mutate(io.rows.get(f));await r.finish();});
await nope('during-read identity change',async()=>{const io=new Memory().add(f,{ino:'2'});io.hook=x=>x.rows.get(f).ino='77';const r=await createStableReader({io,approvedRoots:[fixtureRoot]});await r.read(f);});
await nope('unapproved root',async()=>{const io=new Memory().add(f),r=await createStableReader({io,approvedRoots:[path.join(fixtureRoot,'other')]});await r.read(f);});
await nope('expected hash/size',async()=>{const io=new Memory().add(f),r=await createStableReader({io,approvedRoots:[fixtureRoot]});await r.read(f,'f'.repeat(64),5);});
function memoryTree(){return new Memory().add(path.dirname(fixtureRoot),{directory:true,ino:'100'}).add(fixtureRoot,{directory:true}).add(f,{ino:'2'});}
await yes('tree two passes',async()=>{const io=memoryTree();assert.deepEqual((await validateReadOnlyTreeTwice(io,fixtureRoot,fixtureRoot,['x.json'])).files,['x.json']);});
for(const change of [io=>io.rows.get(f).symlink=true,io=>io.rows.get(fixtureRoot).symlink=true,io=>io.rows.get(fixtureRoot).real=path.join(TIGHT_ROOT,'alias'),io=>io.add(path.join(fixtureRoot,'extra'))])await nope('tree aliases/late extra',async()=>{const io=memoryTree();change(io);await validateReadOnlyTreeTwice(io,fixtureRoot,fixtureRoot,['x.json']);});
await nope('tree samebytes directory inode swap',async()=>{const io=memoryTree(),old=io.readdir.bind(io);let n=0;io.readdir=async p=>{const a=await old(p);if(++n===1)io.rows.get(fixtureRoot).ino='99';return a;};await validateReadOnlyTreeTwice(io,fixtureRoot,fixtureRoot,['x.json']);});

// V2 F1: actual exported recursive adapter, no extracted or rewritten function.
// Only fixed roots are MemoryFS values. No physical directories/assets are read.
class NamespaceMemory extends Memory{
 constructor(){super();this.next=1000;this.reads=[];}
 add(p,options={}){p=path.resolve(p);const parent=path.dirname(p);if(parent!==p&&!this.rows.has(parent))this.add(parent,{directory:true});return super.add(p,{ino:String(this.next++),...options});}
 async readStrict(root,p){this.reads.push(p);return super.readStrict(root,p);}
}
function namespaces(){
 const io=new NamespaceMemory(),roots=[PI_ROOT,LAYOUT_ROOT].flatMap(root=>[path.join(root,'dawua/lesson11'),path.join(root,'dawua/lesson11/inherited_issues')]);
 for(const p of roots)io.add(p,{directory:true});
 const refs=[path.join(roots[0],'visual_review_hold.json'),path.join(roots[2],'asr_review_hold.json')].map(p=>{const raw=Buffer.from('original-known-raw');io.add(p,{raw});return {path:p,sha256:sha(raw),bytes:raw.length};});
 const row={lessonNo:11,upstreamEvidenceRefs:refs};
 return {io,roots,row,refs};
}
async function evidenceStart(x,inputFiles=[]){const r=await createStableReader({io:x.io,approvedRoots:[PI_ROOT,LAYOUT_ROOT,TIGHT_ROOT]});return {r,recheck:await verifyRecursiveTightEvidenceNamespaces({io:x.io,read:r.read,rows:[x.row],inputFiles})};}
ok('any extension evidence selection',()=>assert.deepEqual(selectReadinessEvidenceNames(['ASR_HOLD.TXT','asr_review_hold.json.bak','review.tmp','STARTED','certification.dat','receipt.old','visual','plain.txt']),['ASR_HOLD.TXT','STARTED','asr_review_hold.json.bak','certification.dat','receipt.old','review.tmp','visual'].sort()));
await yes('recursive exact upstream evidence',async()=>{const x=namespaces(),s=await evidenceStart(x);await s.recheck();await s.r.finish();assert.equal(s.r.records.size,2);});
for(const location of [0,1,2,3])for(const phase of ['initial','late'])await nope('original nested visual counterexample '+location+phase,async()=>{const x=namespaces(),f=path.join(x.roots[location],'extra/visual_hold.json');if(phase==='initial')x.io.add(f);const s=await evidenceStart(x);if(phase==='late')x.io.add(f);await s.recheck();});
for(const name of ['ASR_HOLD.TXT','asr_review_hold.json.bak','ordinary-folder/more/visual_hold_notes.txt'])for(const phase of ['initial','late'])await nope('original any-extension counterexample '+name+phase,async()=>{const x=namespaces(),f=path.join(x.roots[0],name);if(phase==='initial')x.io.add(f);const s=await evidenceStart(x);if(phase==='late')x.io.add(f);await s.recheck();});
for(const name of ['STARTED','CERT.old','REVIEW.bin','receipt.bak','visual.NOTJSON','asr.json.bak','hold','sub/visual_hold.json'])await nope('new sensitive file always exact authority '+name,async()=>{const x=namespaces();x.io.add(path.join(x.roots[1],name));await evidenceStart(x);});
await nope('sensitive ancestor generic child cannot hide',async()=>{const x=namespaces();x.io.add(path.join(x.roots[0],'review-result/generic.bin'));await evidenceStart(x);});
await nope('unknown sensitive empty directory',async()=>{const x=namespaces();x.io.add(path.join(x.roots[0],'ASR_RESULT'),{directory:true});await evidenceStart(x);});
await yes('nested exact manifest-input path and raw SHA not basename',async()=>{
 const x=namespaces(),p=path.join(x.roots[0],'review-result/generic.bin'),raw=Buffer.from('known-nested-original');x.io.add(p,{raw});
 const f={path:p,sha256:sha(raw),bytes:raw.length,identity:{dev:'1',ino:x.io.rows.get(p).ino,nlink:1},realPath:p};
 const s=await evidenceStart(x,[f]);await s.recheck();assert(s.r.records.has(p));assert(x.io.reads.includes(p));
});
for(const mutation of ['same-basename-other-directory','hash','size','identity','realPath','duplicate-conflict'])await nope('exact authority '+mutation,async()=>{
 const x=namespaces(),p=path.join(x.roots[0],'extra/review.json'),raw=Buffer.from('known-nested-original');x.io.add(p,{raw});
 const f={path:p,sha256:sha(raw),bytes:raw.length,identity:{dev:'1',ino:x.io.rows.get(p).ino,nlink:1},realPath:p};
 let inputs=[f];if(mutation==='same-basename-other-directory')f.path=path.join(x.roots[0],'other/review.json');
 if(mutation==='hash')f.sha256='a'.repeat(64);if(mutation==='size')f.bytes++;if(mutation==='identity')f.identity.ino='new';
 if(mutation==='realPath')f.realPath=path.join(PI_ROOT,'foreign');if(mutation==='duplicate-conflict')inputs.push({...f,sha256:'b'.repeat(64)});
 await evidenceStart(x,inputs);
});
for(const location of [0,1,2,3])for(const field of ['ino','dev','real','symlink','nlink'])await nope('recursive directory late identity '+location+field,async()=>{
 const x=namespaces(),s=await evidenceStart(x),d=x.io.rows.get(x.roots[location]);d[field]=field==='symlink'?true:field==='nlink'?2:'drift';await s.recheck();
});
for(const field of ['ino','dev','real','symlink','nlink','raw'])await nope('same-name upstream file change '+field,async()=>{
 const x=namespaces(),s=await evidenceStart(x),f=x.io.rows.get(x.refs[0].path);f[field]=field==='raw'?Buffer.from('new-bytes'):field==='symlink'?true:field==='nlink'?2:'drift';await s.recheck();
});
await nope('ordinary nested directory same inode replacement rejected',async()=>{const x=namespaces(),d=path.join(x.roots[0],'ordinary/nested');x.io.add(d,{directory:true});const s=await evidenceStart(x);x.io.rows.get(d).ino='changed';await s.recheck();});
await nope('ordinary file samebytes new inode rejected',async()=>{const x=namespaces(),p=path.join(x.roots[0],'ordinary.bin');x.io.add(p);const s=await evidenceStart(x);x.io.rows.get(p).ino='changed';await s.recheck();});
await nope('late ordinary filename also closes sampled namespace',async()=>{const x=namespaces(),s=await evidenceStart(x);x.io.add(path.join(x.roots[0],'ordinary.bin'));await s.recheck();});
await nope('late ordinary empty folder rejected',async()=>{const x=namespaces(),s=await evidenceStart(x);x.io.add(path.join(x.roots[0],'ordinary'),{directory:true});await s.recheck();});
await nope('previously absent inherited namespace appears',async()=>{const x=namespaces();x.io.rows.delete(x.roots[1]);const s=await evidenceStart(x);x.io.add(x.roots[1],{directory:true});await s.recheck();});
await nope('known upstream evidence removed',async()=>{const x=namespaces();x.io.rows.delete(x.refs[0].path);await evidenceStart(x);});
await nope('work tree directory alias initially',async()=>{const x=namespaces();x.io.rows.get(x.roots[0]).real=path.join(PI_ROOT,'foreign');await evidenceStart(x);});
await nope('unknown lesson or foreign upstream root',async()=>{const x=namespaces();x.row.upstreamEvidenceRefs[0].path=path.join(TIGHT_ROOT,'foreign.json');await evidenceStart(x);});
await nope('same inode under two names rejected',async()=>{const x=namespaces(),p=path.join(x.roots[0],'ordinary.bin');x.io.add(p,{ino:x.io.rows.get(x.refs[0].path).ino});await evidenceStart(x);});
await nope('during recursive read parent identity changes',async()=>{const x=namespaces();x.io.hook=io=>{io.hook=null;io.rows.get(x.roots[0]).ino='changed';};await evidenceStart(x);});

// V2 F2: whole exported terminal adapter, using actual recursive evidence adapter,
// actual stable reader and actual initialized-tree implementation in MemoryFS.
async function terminalFixture(){
 const x=namespaces(),s=await evidenceStart(x),io=x.io;
 io.add(TIGHT_ROOT,{directory:true});for(let i=0;i<18;i++)io.add(path.join(TIGHT_ROOT,i<9?'dawua/lesson11':'reviewed_narration/dawua','fixture'+i+'.json'),{raw:Buffer.from('metadata-'+i)});
 const initFiles=[...io.rows.keys()].filter(p=>p.startsWith(TIGHT_ROOT+path.sep)&&!io.rows.get(p).directory);
 for(const p of initFiles)await s.r.read(p); // same reader includes initialized originals
 const initNames=initFiles.map(p=>path.relative(TIGHT_ROOT,p)).sort();
 const originalTree=await validateReadOnlyTreeTwice(io,TIGHT_ROOT,TIGHT_ROOT,initNames);
 const originalDirs=originalTree.dirs.map(d=>structuredClone(d));
 const stableMetadata=async()=>{for(const p of initFiles)await s.r.read(p);};
 const checkDirs=async()=>{for(const d of originalDirs){const t=await io.lstat(d.path);assert.equal(String(t.ino),d.identity.ino);assert.equal(String(t.dev),d.identity.dev);assert.equal(t.nlink,1);assert(!t.isSymbolicLink());assert.equal(await io.realpath(d.path),d.realPath);}};
 const capture=async()=>{const a=await validateReadOnlyTreeTwice(io,TIGHT_ROOT,TIGHT_ROOT,initNames);return a;};
 const callbacks={finishFiles:()=>s.r.finish(),checkMetadata:stableMetadata,checkSources:async()=>{},checkClosures:async()=>{},checkEvidence:s.recheck,checkOriginalDirectories:checkDirs,captureInitializedTree:capture,expectedTree:originalTree};
 return {x,s,io,callbacks,initFiles,originalTree};
}
// Reader approved roots also include NewT for terminal fixture; injected only by this test helper.


await yes('whole terminal adapter finite success preserves non-ready',async()=>{const f=await terminalFixture(),r=await finalizeTightReadinessSnapshot(f.callbacks);assert.deepEqual(r,{stableTerminalSamples:2,atomicSnapshotClaimed:false,sourceReadyGranted:false});});
await yes('terminal exact finite ordering has no finish after final directory tree',async()=>{const trace=[],cb={};for(const n of ['finishFiles','checkMetadata','checkSources','checkClosures','checkEvidence','checkOriginalDirectories'])cb[n]=async()=>trace.push(n);cb.captureInitializedTree=async()=>{trace.push('captureInitializedTree');return {original:true};};cb.expectedTree={original:true};await finalizeTightReadinessSnapshot(cb);assert.deepEqual(trace,Array(2).fill(['finishFiles','checkMetadata','checkSources','finishFiles','checkClosures','checkEvidence','checkOriginalDirectories','captureInitializedTree']).flat());});
for(const finishCall of [1,2,3,4])await nope('F2 original final-file read directory window rejected '+finishCall,async()=>{
 const f=await terminalFixture(),victim=path.join(TIGHT_ROOT,'reviewed_narration/dawua'),prior=f.callbacks.finishFiles;let n=0;
 f.callbacks.finishFiles=async()=>{if(++n===finishCall)f.io.hook=io=>{io.hook=null;io.rows.get(victim).ino='new-directory-inode';};return prior();};await finalizeTightReadinessSnapshot(f.callbacks);
});
for(const [label,mutate] of [
 ['samebytes metadata inode',(f)=>f.io.rows.get(f.initFiles[0]).ino='new-file-inode'],
 ['metadata bytes',(f)=>f.io.rows.get(f.initFiles[0]).raw=Buffer.from('changed')],
 ['late nested visual txt',(f)=>f.io.add(path.join(f.x.roots[0],'more/visual_hold.txt'))],
 ['samebytes Pi work directory',(f)=>f.io.rows.get(f.x.roots[0]).ino='new-work-inode'],
 ['NewT tree extra file',(f)=>f.io.add(path.join(TIGHT_ROOT,'ordinary.new'))]
])for(const phase of ['checkMetadata','checkSources','finishFiles'])await nope('whole adapter '+phase+' late '+label,async()=>{
 const f=await terminalFixture(),prior=f.callbacks[phase];let done=false;f.callbacks[phase]=async()=>{await prior();if(!done){done=true;mutate(f);}};await finalizeTightReadinessSnapshot(f.callbacks);
});
for(const name of ['finishFiles','checkMetadata','checkSources','checkClosures','checkEvidence','checkOriginalDirectories','captureInitializedTree'])await nope('terminal missing callback '+name,async()=>{const f=await terminalFixture();delete f.callbacks[name];await finalizeTightReadinessSnapshot(f.callbacks);});
assert.equal(typeof validateTightSourceCommitEvidence,'function');
console.log(JSON.stringify({passed:count,onlyPureAndMemoryFs:true,rawFixtureFiles:4,loaderFactoriesInvoked:0,assetsRead:0,sourceWrites:0,publicWrites:0,modelsOrCimOrLocks:0}));


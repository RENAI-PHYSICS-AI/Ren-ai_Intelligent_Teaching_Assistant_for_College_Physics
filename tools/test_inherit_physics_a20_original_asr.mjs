// Pure/RAM only, plus static source-file byte-identity read. No main/inspect/creator/loader/factory or actual certificate I/O.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {A20_PINS as P,A20_CERTIFICATE_PATH,parseA20Arguments,requireExactCopiedBytes,validateA20Context,validateA20Baseline,validateA20BundleDigests,validateA20Bundle,validateA20Certificate,persistA20Certificate} from './inherit_physics_a20_original_asr.mjs';
import {OLD_ROOT,NEW_ROOT,OLD_PLAN_SHA} from './physics_layout_asr_inheritance.mjs';
const clone=o=>structuredClone(o),ids=Array.from({length:87},(_,i)=>'fixture-'+i),scope=Array.from({length:31},(_,i)=>i+1);
const h='1'.repeat(64),oldWork=path.join(OLD_ROOT,'dawua','lesson20'),newWork=path.join(NEW_ROOT,'dawua','lesson20');
const encode=c=>Buffer.from(JSON.stringify(c,null,2)+'\n');
function cert(){return {schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',status:'original-passed-asr-evidence-inherited-not-new-inference',courseId:'dawua',lessonNo:20,scopePages:scope.slice(),oldRoot:OLD_ROOT,newRoot:NEW_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,newProductionPlanSha256:P.plan,rawScriptSha256:P.script,oldVoiceStateSha256:P.voice,narrationReviewSha256:P.narrationReview,sourceReviewSha256:P.sourceReview,segmentIds:ids.slice(),wavMappings:ids.map(id=>({id})),originalIndependentReview:{path:path.join(oldWork,'asr_review_full.json'),sha256:P.asrReview,wasActuallyPassed:true},originalAsrReport:{path:path.join(oldWork,'local_asr','local_asr_report.json'),sha256:P.asrReport},originalCandidates:{path:path.join(oldWork,'local_asr','review_candidates.json'),sha256:P.candidates},holdInheritance:{kind:'no-original-asr-hold',pendingAutomaticallyResolved:false},noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false};}
function context(){
 const hashes={'lesson.md':'9e231ca6325394dce482cfe911c19b962edf6f3b71421c8ae4869445dd64322d','lesson.pdf':P.pdf,'lesson.pptx':'3b17c20ff26855b8810c308eda7f489a0dff3dea586ca5f338231f6bf98423e3','逐字稿.md':'4d894409729ccb1215977971dbe30640ebafb9dbdfb336cbfd02ae23dbac31ce','逐字稿.pdf':'6921edbe74b3d7aeda57969b87a11b3fa0f0dd001369437afc2aa7467e812c69'};
 const l={courseId:'dawua',lessonNo:20,workDirectory:newWork,scopePages:scope,sourceHashes:Object.fromEntries(Object.entries(hashes).map(([n,sha256])=>[n,{path:path.resolve('fixture-source',n),sha256}]))};
 const old=clone(l);old.workDirectory=oldWork;old.sourceHashes['lesson.pdf'].sha256=P.oldPdf;
 return {revision:{oldContext:{root:OLD_ROOT,planSha256:OLD_PLAN_SHA,plan:{lessons:[old]}},newContext:{root:NEW_ROOT,planSha256:P.plan,plan:{lessons:[l]}},manifestSha256:P.manifest},oldLesson:old,newLesson:l};
}
function baseline(){return {ready:true,currentStatus:'new',sourceCommitRequired:true,receiptSha256:h,row:{key:'dawua-20',targetPages:[11,16,18,22,25,28]}};}
function digests(){return {oldSpec:P.script,newSpec:P.script,voiceBytes:P.voice,combinedBytes:P.combined,timelineBytes:P.timeline,captionBytes:P.captions,srtBytes:P.srt};}
function ram({existing,fail={},mutate}={}){
 const files=new Map(),events=[];let inode=1;
 if(existing)files.set(A20_CERTIFICATE_PATH,{data:Buffer.from(existing),ino:inode++});
 const stats=row=>({dev:7,ino:row.ino,nlink:1,size:row.data.length,isFile:()=>true,isSymbolicLink:()=>false});
 const missing=()=>Object.assign(Error('missing'),{code:'ENOENT'});
 const api={
  read:async f=>{events.push('read');if(!files.has(f))throw missing();const b=Buffer.from(files.get(f).data);mutate?.('read',files,events);return b;},
  lstat:async f=>{events.push('stat');if(!files.has(f))throw missing();const s=stats(files.get(f));mutate?.('stat',files,events);return s;},
  open:async(f,mode)=>{events.push('open:'+mode);assert.equal(f,A20_CERTIFICATE_PATH);assert.equal(mode,'wx');if(files.has(f))throw Object.assign(Error('exists'),{code:'EEXIST'});const row={data:Buffer.alloc(0),ino:inode++};files.set(f,row);return {writeFile:async b=>{events.push('write');row.data=Buffer.from(b);if(fail.write)throw Error('write interrupted');},sync:async()=>{events.push('sync');if(fail.sync)throw Error('sync interrupted');},stat:async()=>stats(row),close:async()=>{events.push('close');}};},
  reverify:async c=>{events.push('bridge-reverify');assert.equal(validateA20Certificate(c),c);mutate?.('reverify',files,events);if(fail.verify)throw Error('bridge rejected');},
  verifyUnchanged:async()=>{events.push('inputs');mutate?.('inputs',files,events);if(fail.inputs)throw Error('input drift');},
 };return {files,events,api};
}
for(const args of [[],['--publish'],['--create-certificate','--course=dawua'],['--root=foreign'],['--inspect','--inspect'],['--retry'],['--describe'],['--create-certificate=1']])test('invalid CLI stops before any I/O '+JSON.stringify(args),()=>assert.throws(()=>parseA20Arguments(args),/one explicit fixed mode/u));
for(const mode of ['--inspect','--create-certificate'])test('only explicit mode '+mode,()=>assert.equal(parseA20Arguments([mode]),mode));
test('context exact immutable A20',()=>{const f=context();assert.equal(validateA20Context(f.revision,f.oldLesson,f.newLesson),true);});
for(const [name,change]of [
 ['old root',f=>f.revision.oldContext.root+='x'],['new plan',f=>f.revision.newContext.planSha256=h],['manifest',f=>f.revision.manifestSha256=h],['other lesson',f=>f.newLesson.lessonNo=8],['missing page',f=>f.newLesson.scopePages=f.newLesson.scopePages.slice(1)],['foreign work',f=>f.newLesson.workDirectory=oldWork],['duplicate lesson',f=>f.revision.newContext.plan.lessons.push(clone(f.newLesson))],['nonPDF drift',f=>f.newLesson.sourceHashes['lesson.md'].sha256=h],['old PDF',f=>f.oldLesson.sourceHashes['lesson.pdf'].sha256=P.pdf],['source path',f=>f.newLesson.sourceHashes['lesson.pdf'].path+='x'],
])test('context rejects '+name,()=>{const f=context();change(f);assert.throws(()=>validateA20Context(f.revision,f.oldLesson,f.newLesson));});
test('baseline requires actual single-target commit',()=>assert.equal(validateA20Baseline(baseline()),true));
for(const change of [b=>b.ready=false,b=>delete b.receiptSha256,b=>b.receiptSha256='candidate',b=>b.currentStatus='old',b=>b.sourceCommitRequired=false,b=>b.row.targetPages=[10],b=>b.row.targetPages=[10,12,14,21,23,24],b=>b.row.key='dawua-08'])test('unowned/incomplete source state rejects '+change,()=>{const b=baseline();change(b);assert.throws(()=>validateA20Baseline(b));});
test('all seven actual-byte digest bindings and87IDs',()=>assert.equal(validateA20BundleDigests(digests(),ids,ids),true));
for(const key of Object.keys(digests()))test('bundle digest drift '+key,()=>{const d=digests();d[key]=h;assert.throws(()=>validateA20BundleDigests(d,ids,ids));});
for(const bad of [[],ids.slice(1),[...ids.slice(0,86),ids[0]],ids.slice().reverse()])test('bundle count/order/identity rejects '+bad.length,()=>assert.throws(()=>validateA20BundleDigests(digests(),bad,ids)));
test('actual bundle cannot provide digest claims instead of raw bytes',()=>assert.throws(()=>validateA20Bundle({...digests(),rows:ids.map(id=>({id})),spec:{segments:ids.map(id=>({id}))}}),/bytes missing/u));
test('copied bytes exact',()=>assert.equal(requireExactCopiedBytes(Buffer.from('a'),Buffer.from('a')),true));
for(const bad of [Buffer.from('b'),Buffer.alloc(0),'a',null])test('copied bytes altered/nonbuffer rejects '+String(bad),()=>assert.throws(()=>requireExactCopiedBytes(bad,Buffer.from('a'))));
test('original no-hold certificate accepted',()=>{const c=cert();assert.equal(validateA20Certificate(c),c);});
for(const [name,change]of [
 ['passed claim',c=>c.passed=true],['new listening',c=>c.noNewListening=false],['pronunciation',c=>c.pronunciationVerified=true],['visual pass',c=>c.visualHoldResolutionGranted=true],['publication',c=>c.publicationAuthorized=true],['A08 course lesson',c=>c.lessonNo=8],['scope',c=>c.scopePages=c.scopePages.slice(1)],['old plan',c=>c.oldProductionPlanSha256=h],['new root',c=>c.newRoot=OLD_ROOT],['script',c=>c.rawScriptSha256=h],['voice',c=>c.oldVoiceStateSha256=h],['review sha',c=>c.originalIndependentReview.sha256=h],['review path',c=>c.originalIndependentReview.path=path.join(oldWork,'other.json')],['base report',c=>c.originalAsrReport.sha256=h],['candidates',c=>c.originalCandidates.sha256=h],['unpassed old',c=>c.originalIndependentReview.wasActuallyPassed=false],['A08 threephrase',c=>c.holdInheritance={kind:'preexisting_exact_phrase_human_confirmation_only',segmentIds:['p10-01','p15-01','p22-01']}],['hold extra',c=>c.holdInheritance.confirmationSha256=h],['pending',c=>c.holdInheritance.pendingAutomaticallyResolved=true],['missing mapping',c=>c.wavMappings.pop()],['mapping order',c=>c.wavMappings.reverse()],['duplicate ID',c=>c.segmentIds[86]=c.segmentIds[0]],
])test('certificate rejects '+name,()=>{const c=cert();change(c);assert.throws(()=>validateA20Certificate(c));});
test('RAM inspect never opens/writes even when certificate absent',async()=>{const r=ram();const result=await persistA20Certificate('--inspect',cert(),r.api);assert.equal(result.written,false);assert.deepEqual(r.events,['inputs']);assert.equal(r.files.size,0);});
test('RAM new certificate wx write sync close readback bridge and terminal identity',async()=>{const r=ram();const result=await persistA20Certificate('--create-certificate',cert(),r.api);assert.equal(result.written,true);assert.ok(r.events.indexOf('write')<r.events.indexOf('sync'));assert.ok(r.events.indexOf('sync')<r.events.indexOf('close'));assert.ok(r.events.indexOf('close')<r.events.indexOf('bridge-reverify'));assert.equal(r.files.get(A20_CERTIFICATE_PATH).data.equals(encode(cert())),true);assert.equal(r.events.filter(x=>x==='inputs').length,2);});
test('RAM existing exact certificate reverified, never overwritten',async()=>{const r=ram({existing:encode(cert())});assert.equal((await persistA20Certificate('--create-certificate',cert(),r.api)).written,false);assert.equal(r.events.some(x=>x.startsWith('open')),false);assert.ok(r.events.includes('bridge-reverify'));});
test('RAM existing foreign certificate refuses before write',async()=>{const r=ram({existing:Buffer.from('foreign')});await assert.rejects(persistA20Certificate('--create-certificate',cert(),r.api),/overwrite\/rebind/u);assert.equal(r.events.some(x=>x.startsWith('open')),false);});
for(const key of ['write','sync','verify','inputs'])test('RAM '+key+' failure is retained, never retried/deleted',async()=>{const r=ram({fail:{[key]:true}});await assert.rejects(persistA20Certificate('--create-certificate',cert(),r.api));assert.ok(r.events.filter(x=>x.startsWith('open')).length<=1);if(key!=='inputs')assert.equal(r.files.size,1);});
for(const kind of ['bytes','inode'])test('RAM terminal '+kind+' mutation rejects after verifier',async()=>{const r=ram({mutate:(point,files)=>{if(point==='reverify'){const row=files.get(A20_CERTIFICATE_PATH);if(kind==='bytes')row.data=Buffer.from('late');else row.ino+=100;}}});await assert.rejects(persistA20Certificate('--create-certificate',cert(),r.api),/saved certificate|imported bytes/u);assert.equal(r.files.size,1);});
test('RAM late input mutation rejects without removing saved evidence',async()=>{let calls=0;const r=ram();r.api.verifyUnchanged=async()=>{if(++calls===2)throw Error('late original evidence drift');};await assert.rejects(persistA20Certificate('--create-certificate',cert(),r.api),/late original/u);assert.equal(r.files.size,1);});
for(const mutation of [s=>s.nlink=2,s=>s.isSymbolicLink=()=>true,s=>s.isFile=()=>false])test('RAM non-independent saved identity rejects',async()=>{const r=ram({existing:encode(cert())}),normal=r.api.lstat;r.api.lstat=async f=>{const s=await normal(f);mutation(s);return s;};await assert.rejects(persistA20Certificate('--create-certificate',cert(),r.api),/independent/u);});

const PIN_SUBSTITUTIONS={
  "26eb65257f96a13f5c0dd575b34520e66a2a777fc527093978de8727fab85eec": "617115195a46767d5deefff76a6c12b215ffb92105fc7d6bc082842cdac70c88",
  "132df99bec5721165b83467af8e5e81c5e5cfc04d2fa9941fc113f59391a232b": "800e80c64712ed1108de1dd4f35be337d787a15eaba5801ac1988182af621c96",
  "4b9b032d7d24cbb85ab5873f675f0a6dff2de638797ee77a768703493b19f358": "63c6b76f7ec5ceabda36e0b511172bacae7cd90cb7c0a763cb99d6f42f893802",
  "c2bbf6cb2ec48328e74acb772705093c57c36563c2bf758b029b6e58457cbf09": "251e867b8cff8e70fd57936f0180961caa4583049ea0b5622fb5608e336814dd",
  "568133986f3efb27f137718f9143c861d05f73e24cb315bc66dc8421473b4a13": "4c0cdcac559bc0f24322d70d7b4b054fac069c42c0e22c8f53aa49d2e40ca3d6",
  "360952a39780b4bddee82ad966b5c462c2c075343bad17660e658d900dd68033": "91a26b812e0b273224b4c3c31fd3bb43a54c05a051a3051532b03911406fada4",
  "45878cd6cf602657dd80c147c8cb0647b065b6ab67efaa6f45bdc9c7776488e3": "c7bcb38d396b4dff220a37f1e657e3e2f00ce3c0a40fa56d9972236ddacdeab7",
  "9348293c7309f0efb3b15739813f2167325f93c435a02ad3da799905bfb7a2d7": "888f6a08d33d07f44d49502e14d80b44a7441b2398d7faad2304972a97242e3b",
  "cdb178f13c58487f44f58ce110f4482bd8fc23901e656527da1a48cb6ffa83ce": "14bcac15a4c90f05d2e255ca160392f8cf0882af2bfa636c47bb8e0d50152ef5",
  "1e5e6a25e8af8898041749bfaa15793d1731c9fd124569be6ef1a12498fcd4c0": "0efff20e3f00c18c1c1551aa8bebfcf08cfe248a317bd3af09e6dea6fb1ff451",
  "522f8042691e190025d2f046c15d0eee33b38eac7cdf854b86055f588a9f9131": "8091ea50d8ae484f7a5d20e8b353650bdc40443dbc2743eb4284ca227468498f",
  "a51c6fe7ee96fc4d78717bf53b73caa412cd9871c37702b7804674e6f80b65a1": "0c4475017b7c96cd4e1bc158c8f70cf53cb7777189af6b5270fe745a78ed23a9",
  "d3e84627518726c7b3b521016ae25d4b427e6f594b1abefd312aaf7df44cbd51": "bc297cf642632786755b82d126d60c467e412aab13081a32bb981c15ca30a1f5",
  "e3aa4b4ca5ea088c2730470ec5758653fc1ba851f447cc42436b12e62a040856": "9e231ca6325394dce482cfe911c19b962edf6f3b71421c8ae4869445dd64322d",
  "a8ab785d47bf1b5e02f7811180e2608b5736b5e5624d856537c29b9938c13049": "3b17c20ff26855b8810c308eda7f489a0dff3dea586ca5f338231f6bf98423e3",
  "d85a99afbda873005f3aac287398758043401d1f4259004857004157faf014c6": "4d894409729ccb1215977971dbe30640ebafb9dbdfb336cbfd02ae23dbac31ce",
  "99888440d877d237e271e2604dd23f14b4034f1d46aecefb04dda82b39241872": "6921edbe74b3d7aeda57969b87a11b3fa0f0dd001369437afc2aa7467e812c69"
};
function forwardA20(source){let s=source.replaceAll('A14','A20').replaceAll('lesson14','lesson20').replaceAll('lessonNo===14','lessonNo===20').replaceAll('lessonNo:14','lessonNo:20').replaceAll('dawua-14','dawua-20').replaceAll('===68','===87').replaceAll('segments:68','segments:87').replaceAll('all 68','all 87').replaceAll('certificate 68','certificate 87').replace('same(baseline.row.targetPages,[14])','same(baseline.row.targetPages,[11,16,18,22,25,28])');for(const[a,b]of Object.entries(PIN_SUBSTITUTIONS))s=s.replaceAll(a,b);return s;}
function reverseA14(source){let s=source.replaceAll('A20','A14').replaceAll('lesson20','lesson14').replaceAll('lessonNo===20','lessonNo===14').replaceAll('lessonNo:20','lessonNo:14').replaceAll('dawua-20','dawua-14').replaceAll('===87','===68').replaceAll('segments:87','segments:68').replaceAll('all 87','all 68').replaceAll('certificate 87','certificate 68').replace('same(baseline.row.targetPages,[11,16,18,22,25,28])','same(baseline.row.targetPages,[14])');for(const[a,b]of Object.entries(PIN_SUBSTITUTIONS))s=s.replaceAll(b,a);return s;}
test('whole A20 module exact forward and inverse bytes restore frozen A14',async()=>{const base=await fs.readFile(new URL('./inherit_physics_a14_original_asr.mjs',import.meta.url)),actual=await fs.readFile(new URL('./inherit_physics_a20_original_asr.mjs',import.meta.url));assert.equal(createHash('sha256').update(base).digest('hex'),'592ba1e474732d54dd051e2b6cf5f5bbb4758ac366281b8e4a7d477daec453ed');assert.deepEqual(actual,Buffer.from(forwardA20(base.toString('utf8'))));assert.deepEqual(Buffer.from(reverseA14(actual.toString('utf8'))),base);});
for(const targetPages of [[14],[11,16,18,22,25],[11,16,18,22,28,25],[11,16,18,22,25,'28'],[11,16,18,22,25,28,31]])test('A20 exact six-target source rejects scope '+targetPages,()=>{const b=baseline();b.row.targetPages=targetPages;assert.throws(()=>validateA20Baseline(b));});
for(const lessonNo of [1,8,10,13,14,18,19])test('A20 certificate rejects foreign existing lesson '+lessonNo,()=>{const c=cert();c.lessonNo=lessonNo;assert.throws(()=>validateA20Certificate(c));});
test('unknown future source/import receipt SHA not hardcoded into fixed pins',()=>{assert.equal(Object.hasOwn(P,'sourceCommitReceipt'),false);assert.equal(Object.hasOwn(P,'audioReuseReceipt'),false);});

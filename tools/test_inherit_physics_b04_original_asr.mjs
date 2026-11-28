// Pure/RAM only, plus static source-file byte-identity read. No main/inspect/creator/loader/factory or actual certificate I/O.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {B04_PINS as P,B04_CERTIFICATE_PATH,parseB04Arguments,requireExactCopiedBytes,validateB04Context,validateB04Baseline,validateB04BundleDigests,validateB04Bundle,validateB04Certificate,persistB04Certificate} from './inherit_physics_b04_original_asr.mjs';
import {OLD_ROOT,NEW_ROOT,OLD_PLAN_SHA} from './physics_layout_asr_inheritance.mjs';
const clone=o=>structuredClone(o),ids=Array.from({length:88},(_,i)=>'fixture-'+i),scope=Array.from({length:30},(_,i)=>i+1);
const h='1'.repeat(64),oldWork=path.join(OLD_ROOT,'dawub','lesson04'),newWork=path.join(NEW_ROOT,'dawub','lesson04');
const encode=c=>Buffer.from(JSON.stringify(c,null,2)+'\n');
function cert(){return {schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',status:'original-passed-asr-evidence-inherited-not-new-inference',courseId:'dawub',lessonNo:4,scopePages:scope.slice(),oldRoot:OLD_ROOT,newRoot:NEW_ROOT,oldProductionPlanSha256:OLD_PLAN_SHA,newProductionPlanSha256:P.plan,rawScriptSha256:P.script,oldVoiceStateSha256:P.voice,narrationReviewSha256:P.narrationReview,sourceReviewSha256:P.sourceReview,segmentIds:ids.slice(),wavMappings:ids.map(id=>({id})),originalIndependentReview:{path:path.join(oldWork,'asr_review_full.json'),sha256:P.asrReview,wasActuallyPassed:true},originalAsrReport:{path:path.join(oldWork,'local_asr','local_asr_report.json'),sha256:P.asrReport},originalCandidates:{path:path.join(oldWork,'local_asr','review_candidates.json'),sha256:P.candidates},holdInheritance:{kind:'no-original-asr-hold',pendingAutomaticallyResolved:false},noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false};}
function context(){
 const hashes={'lesson.md':'852a2a277a3565f6bf83d1244bbd649da2e3041e9717fa609399e2c0e04cf518','lesson.pdf':P.pdf,'lesson.pptx':'2fae6af23027b30d5fbdbf286d9778d9024702cb28529f67045b2d9d8dd340ce','逐字稿.md':'51fe3c19d10a22609efdff3a4f244f53f5f26fc71c693d337b6231d9e6c9b53e','逐字稿.pdf':'981a03f48f633fe43e6390b0dd0a4910808328541a801a744c1eb18ee5fbb30e'};
 const l={courseId:'dawub',lessonNo:4,workDirectory:newWork,scopePages:scope,sourceHashes:Object.fromEntries(Object.entries(hashes).map(([n,sha256])=>[n,{path:path.resolve('fixture-source',n),sha256}]))};
 const old=clone(l);old.workDirectory=oldWork;old.sourceHashes['lesson.pdf'].sha256=P.oldPdf;
 return {revision:{oldContext:{root:OLD_ROOT,planSha256:OLD_PLAN_SHA,plan:{lessons:[old]}},newContext:{root:NEW_ROOT,planSha256:P.plan,plan:{lessons:[l]}},manifestSha256:P.manifest},oldLesson:old,newLesson:l};
}
function baseline(){return {ready:true,currentStatus:'new',sourceCommitRequired:true,receiptSha256:h,row:{key:'dawub-04',targetPages:[19]}};}
function digests(){return {oldSpec:P.script,newSpec:P.script,voiceBytes:P.voice,combinedBytes:P.combined,timelineBytes:P.timeline,captionBytes:P.captions,srtBytes:P.srt};}
function ram({existing,fail={},mutate}={}){
 const files=new Map(),events=[];let inode=1;
 if(existing)files.set(B04_CERTIFICATE_PATH,{data:Buffer.from(existing),ino:inode++});
 const stats=row=>({dev:7,ino:row.ino,nlink:1,size:row.data.length,isFile:()=>true,isSymbolicLink:()=>false});
 const missing=()=>Object.assign(Error('missing'),{code:'ENOENT'});
 const api={
  read:async f=>{events.push('read');if(!files.has(f))throw missing();const b=Buffer.from(files.get(f).data);mutate?.('read',files,events);return b;},
  lstat:async f=>{events.push('stat');if(!files.has(f))throw missing();const s=stats(files.get(f));mutate?.('stat',files,events);return s;},
  open:async(f,mode)=>{events.push('open:'+mode);assert.equal(f,B04_CERTIFICATE_PATH);assert.equal(mode,'wx');if(files.has(f))throw Object.assign(Error('exists'),{code:'EEXIST'});const row={data:Buffer.alloc(0),ino:inode++};files.set(f,row);return {writeFile:async b=>{events.push('write');row.data=Buffer.from(b);if(fail.write)throw Error('write interrupted');},sync:async()=>{events.push('sync');if(fail.sync)throw Error('sync interrupted');},stat:async()=>stats(row),close:async()=>{events.push('close');}};},
  reverify:async c=>{events.push('bridge-reverify');assert.equal(validateB04Certificate(c),c);mutate?.('reverify',files,events);if(fail.verify)throw Error('bridge rejected');},
  verifyUnchanged:async()=>{events.push('inputs');mutate?.('inputs',files,events);if(fail.inputs)throw Error('input drift');},
 };return {files,events,api};
}
for(const args of [[],['--publish'],['--create-certificate','--course=dawua'],['--root=foreign'],['--inspect','--inspect'],['--retry'],['--describe'],['--create-certificate=1']])test('invalid CLI stops before any I/O '+JSON.stringify(args),()=>assert.throws(()=>parseB04Arguments(args),/one explicit fixed mode/u));
for(const mode of ['--inspect','--create-certificate'])test('only explicit mode '+mode,()=>assert.equal(parseB04Arguments([mode]),mode));
test('context exact immutable B04',()=>{const f=context();assert.equal(validateB04Context(f.revision,f.oldLesson,f.newLesson),true);});
for(const [name,change]of [
 ['old root',f=>f.revision.oldContext.root+='x'],['new plan',f=>f.revision.newContext.planSha256=h],['manifest',f=>f.revision.manifestSha256=h],['other lesson',f=>f.newLesson.lessonNo=8],['missing page',f=>f.newLesson.scopePages=f.newLesson.scopePages.slice(1)],['foreign work',f=>f.newLesson.workDirectory=oldWork],['duplicate lesson',f=>f.revision.newContext.plan.lessons.push(clone(f.newLesson))],['nonPDF drift',f=>f.newLesson.sourceHashes['lesson.md'].sha256=h],['old PDF',f=>f.oldLesson.sourceHashes['lesson.pdf'].sha256=P.pdf],['source path',f=>f.newLesson.sourceHashes['lesson.pdf'].path+='x'],
])test('context rejects '+name,()=>{const f=context();change(f);assert.throws(()=>validateB04Context(f.revision,f.oldLesson,f.newLesson));});
test('baseline requires actual single-target commit',()=>assert.equal(validateB04Baseline(baseline()),true));
for(const change of [b=>b.ready=false,b=>delete b.receiptSha256,b=>b.receiptSha256='candidate',b=>b.currentStatus='old',b=>b.sourceCommitRequired=false,b=>b.row.targetPages=[10],b=>b.row.targetPages=[10,12,14,21,23,24],b=>b.row.key='dawua-08'])test('unowned/incomplete source state rejects '+change,()=>{const b=baseline();change(b);assert.throws(()=>validateB04Baseline(b));});
test('all seven actual-byte digest bindings and88IDs',()=>assert.equal(validateB04BundleDigests(digests(),ids,ids),true));
for(const key of Object.keys(digests()))test('bundle digest drift '+key,()=>{const d=digests();d[key]=h;assert.throws(()=>validateB04BundleDigests(d,ids,ids));});
for(const bad of [[],ids.slice(1),[...ids.slice(0,87),ids[0]],ids.slice().reverse()])test('bundle count/order/identity rejects '+bad.length,()=>assert.throws(()=>validateB04BundleDigests(digests(),bad,ids)));
test('actual bundle cannot provide digest claims instead of raw bytes',()=>assert.throws(()=>validateB04Bundle({...digests(),rows:ids.map(id=>({id})),spec:{segments:ids.map(id=>({id}))}}),/bytes missing/u));
test('copied bytes exact',()=>assert.equal(requireExactCopiedBytes(Buffer.from('a'),Buffer.from('a')),true));
for(const bad of [Buffer.from('b'),Buffer.alloc(0),'a',null])test('copied bytes altered/nonbuffer rejects '+String(bad),()=>assert.throws(()=>requireExactCopiedBytes(bad,Buffer.from('a'))));
test('original no-hold certificate accepted',()=>{const c=cert();assert.equal(validateB04Certificate(c),c);});
for(const [name,change]of [
 ['passed claim',c=>c.passed=true],['new listening',c=>c.noNewListening=false],['pronunciation',c=>c.pronunciationVerified=true],['visual pass',c=>c.visualHoldResolutionGranted=true],['publication',c=>c.publicationAuthorized=true],['A08 course lesson',c=>c.lessonNo=8],['scope',c=>c.scopePages=c.scopePages.slice(1)],['old plan',c=>c.oldProductionPlanSha256=h],['new root',c=>c.newRoot=OLD_ROOT],['script',c=>c.rawScriptSha256=h],['voice',c=>c.oldVoiceStateSha256=h],['review sha',c=>c.originalIndependentReview.sha256=h],['review path',c=>c.originalIndependentReview.path=path.join(oldWork,'other.json')],['base report',c=>c.originalAsrReport.sha256=h],['candidates',c=>c.originalCandidates.sha256=h],['unpassed old',c=>c.originalIndependentReview.wasActuallyPassed=false],['A08 threephrase',c=>c.holdInheritance={kind:'preexisting_exact_phrase_human_confirmation_only',segmentIds:['p10-01','p15-01','p22-01']}],['hold extra',c=>c.holdInheritance.confirmationSha256=h],['pending',c=>c.holdInheritance.pendingAutomaticallyResolved=true],['missing mapping',c=>c.wavMappings.pop()],['mapping order',c=>c.wavMappings.reverse()],['duplicate ID',c=>c.segmentIds[87]=c.segmentIds[0]],
])test('certificate rejects '+name,()=>{const c=cert();change(c);assert.throws(()=>validateB04Certificate(c));});
test('RAM inspect never opens/writes even when certificate absent',async()=>{const r=ram();const result=await persistB04Certificate('--inspect',cert(),r.api);assert.equal(result.written,false);assert.deepEqual(r.events,['inputs']);assert.equal(r.files.size,0);});
test('RAM new certificate wx write sync close readback bridge and terminal identity',async()=>{const r=ram();const result=await persistB04Certificate('--create-certificate',cert(),r.api);assert.equal(result.written,true);assert.ok(r.events.indexOf('write')<r.events.indexOf('sync'));assert.ok(r.events.indexOf('sync')<r.events.indexOf('close'));assert.ok(r.events.indexOf('close')<r.events.indexOf('bridge-reverify'));assert.equal(r.files.get(B04_CERTIFICATE_PATH).data.equals(encode(cert())),true);assert.equal(r.events.filter(x=>x==='inputs').length,2);});
test('RAM existing exact certificate reverified, never overwritten',async()=>{const r=ram({existing:encode(cert())});assert.equal((await persistB04Certificate('--create-certificate',cert(),r.api)).written,false);assert.equal(r.events.some(x=>x.startsWith('open')),false);assert.ok(r.events.includes('bridge-reverify'));});
test('RAM existing foreign certificate refuses before write',async()=>{const r=ram({existing:Buffer.from('foreign')});await assert.rejects(persistB04Certificate('--create-certificate',cert(),r.api),/overwrite\/rebind/u);assert.equal(r.events.some(x=>x.startsWith('open')),false);});
for(const key of ['write','sync','verify','inputs'])test('RAM '+key+' failure is retained, never retried/deleted',async()=>{const r=ram({fail:{[key]:true}});await assert.rejects(persistB04Certificate('--create-certificate',cert(),r.api));assert.ok(r.events.filter(x=>x.startsWith('open')).length<=1);if(key!=='inputs')assert.equal(r.files.size,1);});
for(const kind of ['bytes','inode'])test('RAM terminal '+kind+' mutation rejects after verifier',async()=>{const r=ram({mutate:(point,files)=>{if(point==='reverify'){const row=files.get(B04_CERTIFICATE_PATH);if(kind==='bytes')row.data=Buffer.from('late');else row.ino+=100;}}});await assert.rejects(persistB04Certificate('--create-certificate',cert(),r.api),/saved certificate|imported bytes/u);assert.equal(r.files.size,1);});
test('RAM late input mutation rejects without removing saved evidence',async()=>{let calls=0;const r=ram();r.api.verifyUnchanged=async()=>{if(++calls===2)throw Error('late original evidence drift');};await assert.rejects(persistB04Certificate('--create-certificate',cert(),r.api),/late original/u);assert.equal(r.files.size,1);});
for(const mutation of [s=>s.nlink=2,s=>s.isSymbolicLink=()=>true,s=>s.isFile=()=>false])test('RAM non-independent saved identity rejects',async()=>{const r=ram({existing:encode(cert())}),normal=r.api.lstat;r.api.lstat=async f=>{const s=await normal(f);mutation(s);return s;};await assert.rejects(persistB04Certificate('--create-certificate',cert(),r.api),/independent/u);});


const PIN_SUBSTITUTIONS={
  "617115195a46767d5deefff76a6c12b215ffb92105fc7d6bc082842cdac70c88": "56050f9e41432fc5dbe9fa7851b42d959622b0df0d2e57ed525a38a081bc8dce",
  "800e80c64712ed1108de1dd4f35be337d787a15eaba5801ac1988182af621c96": "07516babcd44dd6aabd685736e1bd3fbc0b15ba906e9d5d36affc5473b377070",
  "63c6b76f7ec5ceabda36e0b511172bacae7cd90cb7c0a763cb99d6f42f893802": "7fac7e6f474801b77ac446b67b38f28e31d7c632374a59cfa2a919e5942b60e5",
  "251e867b8cff8e70fd57936f0180961caa4583049ea0b5622fb5608e336814dd": "c9a59f679c5524cad682e537c146a87fd3c0cbf596a7529557c3e8af826c5dc7",
  "4c0cdcac559bc0f24322d70d7b4b054fac069c42c0e22c8f53aa49d2e40ca3d6": "5468255aea4e03f4ca776962782dfb669b12614e291d545f8cfdface7a41e73b",
  "91a26b812e0b273224b4c3c31fd3bb43a54c05a051a3051532b03911406fada4": "acde03ce7bd1f504949cd0f6dd95011225dffacb70b2a1c92243b0663e0bcb0f",
  "c7bcb38d396b4dff220a37f1e657e3e2f00ce3c0a40fa56d9972236ddacdeab7": "19315bc85b272e9aa9552c541eb8014b6df7e6b4bd3e6d38f5269ea7085f96b7",
  "888f6a08d33d07f44d49502e14d80b44a7441b2398d7faad2304972a97242e3b": "a2a6f3849ad526fb0606393ba13fecf73ee6fb275bb89337760c17c801c5346f",
  "14bcac15a4c90f05d2e255ca160392f8cf0882af2bfa636c47bb8e0d50152ef5": "1204559948d60271ff30055b7e7d081f249491e9960aae7d5cf78750eaccfd00",
  "0efff20e3f00c18c1c1551aa8bebfcf08cfe248a317bd3af09e6dea6fb1ff451": "04b15c5604475de2928378d10c94cc4a7c26a4a201b2264b776d206dc2545960",
  "8091ea50d8ae484f7a5d20e8b353650bdc40443dbc2743eb4284ca227468498f": "160fc61f2cf54db39c37b393262dfc28493c9eab04930584d14234fe5de258d7",
  "0c4475017b7c96cd4e1bc158c8f70cf53cb7777189af6b5270fe745a78ed23a9": "75ce13f761b1baa8b425a042e999bbcbe9d8e2b57a9fc44a680f1f14e30e7ecc",
  "bc297cf642632786755b82d126d60c467e412aab13081a32bb981c15ca30a1f5": "dc6e46cbc5461df121e0de5c0d59a44723373c36c2bb371cbdef6f3fd0f8b85e",
  "9e231ca6325394dce482cfe911c19b962edf6f3b71421c8ae4869445dd64322d": "852a2a277a3565f6bf83d1244bbd649da2e3041e9717fa609399e2c0e04cf518",
  "3b17c20ff26855b8810c308eda7f489a0dff3dea586ca5f338231f6bf98423e3": "2fae6af23027b30d5fbdbf286d9778d9024702cb28529f67045b2d9d8dd340ce",
  "4d894409729ccb1215977971dbe30640ebafb9dbdfb336cbfd02ae23dbac31ce": "51fe3c19d10a22609efdff3a4f244f53f5f26fc71c693d337b6231d9e6c9b53e",
  "6921edbe74b3d7aeda57969b87a11b3fa0f0dd001369437afc2aa7467e812c69": "981a03f48f633fe43e6390b0dd0a4910808328541a801a744c1eb18ee5fbb30e"
};
const IDENTITY_SUBSTITUTIONS=[
  [
    "A20",
    "B04"
  ],
  [
    "lesson20",
    "lesson04"
  ],
  [
    "lessonNo===20",
    "lessonNo===4"
  ],
  [
    "lessonNo:20",
    "lessonNo:4"
  ],
  [
    "'dawua'",
    "'dawub'"
  ],
  [
    "dawua-20",
    "dawub-04"
  ],
  [
    "===87",
    "===88"
  ],
  [
    "segments:87",
    "segments:88"
  ],
  [
    "all 87",
    "all 88"
  ],
  [
    "certificate 87",
    "certificate 88"
  ],
  [
    "length:31",
    "length:30"
  ],
  [
    "same(baseline.row.targetPages,[11,16,18,22,25,28])",
    "same(baseline.row.targetPages,[19])"
  ],
  [
    "31-page",
    "30-page"
  ]
];
function forwardB04(source){let s=source;for(const[a,b]of IDENTITY_SUBSTITUTIONS)s=s.replaceAll(a,b);for(const[a,b]of Object.entries(PIN_SUBSTITUTIONS))s=s.replaceAll(a,b);return s;}
function reverseA20(source){let s=source;for(const[a,b]of Object.entries(PIN_SUBSTITUTIONS))s=s.replaceAll(b,a);for(const[a,b]of IDENTITY_SUBSTITUTIONS.slice().reverse())s=s.replaceAll(b,a);return s;}

test('whole B04 module exact forward and inverse bytes restore frozen A20 only',async()=>{const base=await fs.readFile(new URL('./inherit_physics_a20_original_asr.mjs',import.meta.url)),actual=await fs.readFile(new URL('./inherit_physics_b04_original_asr.mjs',import.meta.url));assert.equal(createHash('sha256').update(base).digest('hex'),'2200cafe5bdcfbbce9d93a334a08618fd9d3a70a9d268b86e63073a3accdf1fb');assert.deepEqual(actual,Buffer.from(forwardB04(base.toString('utf8'))));assert.deepEqual(Buffer.from(reverseA20(actual.toString('utf8'))),base);});
for(const targetPages of [[],[4],[17,21,24],[19,30],['19']])test('B04 exact single-target source rejects scope '+targetPages,()=>{const b=baseline();b.row.targetPages=targetPages;assert.throws(()=>validateB04Baseline(b));});
for(const lessonNo of [1,3,5,8,10,13,14,18,19,20])test('B04 certificate rejects foreign existing lesson '+lessonNo,()=>{const c=cert();c.lessonNo=lessonNo;assert.throws(()=>validateB04Certificate(c));});
for(const courseId of ['dawua','dawu2'])test('B04 certificate cannot borrow course '+courseId,()=>{const c=cert();c.courseId=courseId;assert.throws(()=>validateB04Certificate(c));});
test('B04 exact context cannot borrow dawua04 despite same lesson number',()=>{const f=context();f.oldLesson.courseId=f.newLesson.courseId='dawua';assert.throws(()=>validateB04Context(f.revision,f.oldLesson,f.newLesson));});
test('B04 certificate does not admit A18 single-unit hold or its claimed confirmation',()=>{const c=cert();c.holdInheritance={kind:'preexisting_A18_one_exact_unit_confirmation_only',segmentIds:['p21-01'],confirmedPhrase:'零点零一米',wholeLessonListeningClaimed:false,pendingAutomaticallyResolved:false};assert.throws(()=>validateB04Certificate(c));});
test('unknown future source/import receipt SHA not hardcoded into fixed pins',()=>{assert.equal(Object.hasOwn(P,'sourceCommitReceipt'),false);assert.equal(Object.hasOwn(P,'audioReuseReceipt'),false);});
test('static B04 readiness snapshot raw pin and exact writer authority aliases match',async()=>{const b=await fs.readFile(new URL('../tmp/physics_courseware_layout_revision_20261024/audits/NEXT_ORIGINAL648B_NOHOLD_READINESS_FOCUS_B04_20261026_1115_001.json',import.meta.url));assert.equal(createHash('sha256').update(b).digest('hex'),'a3d7603d6972fbbfcc88fe847b164127e3201d396f318f33a55494e525a9ec7e');const report=JSON.parse(b),files=new Map(report.b04.pins.map(x=>[x.file,x.sha256]));for(const[k,file]of [['script','PI/dawub/lesson04/script.json'],['voice','PI/dawub/lesson04/voice_state.json'],['asrReview','PI/dawub/lesson04/asr_review_full.json'],['asrReport','PI/dawub/lesson04/local_asr/local_asr_report.json'],['candidates','PI/dawub/lesson04/local_asr/review_candidates.json'],['narrationReview','PI/dawub/lesson04/narration_review.json'],['sourceReview','PI/reviewed_narration/dawub/lesson04.json']])assert.equal(P[k],files.get(file));assert.equal(P.pdf,report.b04.candidate.sha256);assert.equal(P.oldPdf,report.b04.currentSourceFive.find(x=>x.name==='lesson.pdf').sha256);assert.equal(report.conclusion.segments,88);assert.deepEqual(report.conclusion.targetPages,[19]);assert.match(report.b04.formalShape.limits,/small omits 每米/u);assert.equal(report.b04.formalShape.perceptualListeningPerformed,false);});
test('B04 static main retains generic648b/nohold, no v2 or modified publisher route',async()=>{const s=await fs.readFile(new URL('./inherit_physics_b04_original_asr.mjs',import.meta.url),'utf8');assert.match(s,/validateB04Certificate\(await createAsrInheritance\(input\)\)/u);assert.match(s,/reverify:c=>verifyAsrInheritance\(c,input\)/u);assert.match(s,/for\(const w of \[oldWork,newWork\]\)/u);assert.match(s,/same\(receipt,expected.receipt\)/u);assert.match(s,/for\(const o of expected.outputs\)requireExactCopiedBytes/u);assert.equal(s.includes('createA18AsrInheritance'),false);assert.equal(s.includes("'dawua'"),false);assert.equal(s.includes('fs.unlink('),false);assert.equal(s.includes('fs.writeFile('),false);});

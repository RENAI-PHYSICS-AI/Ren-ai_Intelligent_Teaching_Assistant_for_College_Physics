// Pure/RAM A08-only compatibility tests. No production factory, filesystem
// evidence reader, certificate creator, ASR, subprocess or output is invoked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {sha} from './full_physics_production_plan.mjs';
import {ASR_INHERITANCE_NAME,OLD_ROOT,NEW_ROOT,OLD_PLAN_SHA,A08_PINS,A08_PHYSICAL_OLD_ROOT,A08_CLIPS,assertA08FactoryInput,qualifyA08ExactAliasPlan,validateA08AliasObservations,inspectA08ExactAliasPaths,recheckA08ExactAliasPaths,validateInheritanceCertificateShape} from './physics_a08_asr_junction_inheritance.mjs';

const clone=x=>structuredClone(x),pages=Array.from({length:27},(_,i)=>i+1);
function scopeFixture(){return {oldContext:{root:OLD_ROOT,planSha256:OLD_PLAN_SHA},newContext:{root:NEW_ROOT,planSha256:A08_PINS.newPlanSha256},oldLesson:{courseId:'dawua',lessonNo:8,scopePages:pages},newLesson:{courseId:'dawua',lessonNo:8,scopePages:pages}};}
function metadataFixture(fixed=A08_CLIPS[0]){
 const segments=pages.map(page=>({id:'p'+String(page).padStart(2,'0')+'-01',page}));
 for(let i=0;i<35;i++)segments.push({id:'synthetic-'+i,page:1});
 const clipRelative=['asr_independent','dawua','lesson08','listening_hold_clips',fixed.name].join('/');
 return {oldContext:{root:OLD_ROOT,rootReal:A08_PHYSICAL_OLD_ROOT},spec:{courseId:'dawua',lessonNo:8,scopePages:pages,segments},rawSpecSha256:A08_PINS.rawSpecSha256,oldVoiceStateSha256:A08_PINS.oldVoiceStateSha256,confirmationSha256:A08_PINS.confirmationSha256,manifestSha256:A08_PINS.manifestSha256,
  m:{segmentId:fixed.id,sourceAudio:path.join(A08_PHYSICAL_OLD_ROOT,'dawua','lesson08','audio',fixed.id+'.wav'),clip:path.join(A08_PHYSICAL_OLD_ROOT,...clipRelative.split('/')),sourceAudioSha256:fixed.wavSha256,clipSha256:fixed.clipSha256,firstFrame:fixed.firstFrame,exclusiveLastFrame:fixed.exclusiveLastFrame},
  h:{segmentId:fixed.id,clip:clipRelative,confirmed:true,sourceAudioSha256:fixed.wavSha256,clipSha256:fixed.clipSha256},
  oldPath:path.join(OLD_ROOT,'dawua','lesson08','audio',fixed.id+'.wav'),clipPath:path.join(OLD_ROOT,...clipRelative.split('/'))};
}
function observations(plan){return plan.pairs.map((p,i)=>{const stat={realpath:p.real,dev:'22',ino:String(100+i),nlink:'1',bytes:12,mtimeNs:'123456789',regular:true,symbolicLink:false};return {actual:{path:p.actual,...stat},expected:{path:p.expected,...stat}};});}
function ramFixture(){
 // Synthetic bytes deliberately do not claim to be the pinned production WAVs.
 // The production factory can only use qualifyA08ExactAliasPlan's fixed hashes.
 const plan=qualifyA08ExactAliasPlan(metadataFixture()),data=Buffer.from('RAM-fixture!');
 for(const p of plan.pairs)p.sha256=sha(data);
 const obs=observations(plan),records=new Map(obs.flatMap(o=>[[o.actual.path,clone(o.actual)],[o.expected.path,clone(o.expected)]]));
 const blobs=new Map([...records.keys()].map(p=>[p,Buffer.from(data)]));
 let real=A08_PHYSICAL_OLD_ROOT;
 const io={rootReal:async()=>real,observe:async p=>clone(records.get(p)),read:async p=>Buffer.from(blobs.get(p))};
 return {plan,obs,records,blobs,io,setRoot:x=>real=x};
}

test('original certificate filename and the three fixed original IDs are retained',()=>{assert.equal(ASR_INHERITANCE_NAME,'inherited_asr_certificate.json');assert.deepEqual(A08_CLIPS.map(x=>x.id),['p10-01','p15-01','p22-01']);});
test('fixed A08 context scope accepted without invoking a factory',()=>assert.equal(assertA08FactoryInput(scopeFixture()),true));
for(const [name,mutate] of [
 ['wrong old course',x=>x.oldLesson.courseId='dawub'],['wrong new lesson',x=>x.newLesson.lessonNo=9],['old pages changed',x=>x.oldLesson.scopePages=[1,2]],['new pages reordered',x=>x.newLesson.scopePages=pages.toReversed()],['old root neighbor',x=>x.oldContext.root+='-other'],['new root physical alias',x=>x.newContext.root=path.join(A08_PHYSICAL_OLD_ROOT,'..','physics_teacher_voice_full_2ab_layout_20261024')],['old plan changed',x=>x.oldContext.planSha256='0'.repeat(64)],['new plan changed',x=>x.newContext.planSha256='0'.repeat(64)],
])test('context refuses '+name,()=>{const x=scopeFixture();mutate(x);assert.throws(()=>assertA08FactoryInput(x));});
for(const f of A08_CLIPS)test('three exact raw authorities qualify '+f.id,()=>{const p=qualifyA08ExactAliasPlan(metadataFixture(f));assert.equal(p.id,f.id);assert.equal(p.pairs.length,2);assert.equal(p.pairs[0].sha256,f.wavSha256);assert.equal(p.pairs[1].sha256,f.clipSha256);assert.notEqual(p.pairs[0].actual,p.pairs[0].expected);});
for(const [name,mutate] of [
 ['logical root changed',x=>x.oldContext.root+='-copy'],['physical root changed',x=>x.oldContext.rootReal+='-copy'],['course changed',x=>x.spec.courseId='dawub'],['lesson changed',x=>x.spec.lessonNo=9],['scope dropped',x=>x.spec.scopePages=pages.slice(1)],['segment missing',x=>x.spec.segments.pop()],['duplicate ID',x=>x.spec.segments[61].id=x.spec.segments[0].id],['raw script changed',x=>x.rawSpecSha256='0'.repeat(64)],['voice checkpoint changed',x=>x.oldVoiceStateSha256='0'.repeat(64)],['human raw changed',x=>x.confirmationSha256='0'.repeat(64)],['manifest raw changed',x=>x.manifestSha256='0'.repeat(64)],['foreign ID',x=>x.m.segmentId='p11-01'],['human ID differs',x=>x.h.segmentId='p15-01'],['segment page differs',x=>x.spec.segments.find(s=>s.id===x.m.segmentId).page=11],['physical source replaced by logical',x=>x.m.sourceAudio=x.oldPath],['physical clip replaced by logical',x=>x.m.clip=x.clipPath],['logical source replaced by physical',x=>x.oldPath=x.m.sourceAudio],['logical clip replaced by physical',x=>x.clipPath=x.m.clip],['source neighbor',x=>x.m.sourceAudio+='.bak'],['clip neighbor',x=>x.m.clip+='.bak'],['unknown dot spelling',x=>x.m.sourceAudio=path.dirname(x.m.sourceAudio)+path.sep+'.'+path.sep+path.basename(x.m.sourceAudio)],['human relative clip changed',x=>x.h.clip+='.bak'],['human confirmation missing',x=>x.h.confirmed=false],['manifest WAV SHA changed',x=>x.m.sourceAudioSha256='0'.repeat(64)],['human WAV SHA changed',x=>x.h.sourceAudioSha256='0'.repeat(64)],['manifest clip SHA changed',x=>x.m.clipSha256='0'.repeat(64)],['human clip SHA changed',x=>x.h.clipSha256='0'.repeat(64)],['frame first changed',x=>x.m.firstFrame++],['frame last changed',x=>x.m.exclusiveLastFrame++],
])test('qualification refuses '+name,()=>{const x=metadataFixture();mutate(x);assert.throws(()=>qualifyA08ExactAliasPlan(x));});
test('same native regular file observations accepted',()=>{const p=qualifyA08ExactAliasPlan(metadataFixture());assert.equal(validateA08AliasObservations(p,observations(p)),true);});
for(const [name,mutate] of [
 ['missing pair',(p,o)=>o.pop()],['unknown observed path',(p,o)=>o[0].actual.path+='-other'],['not regular',(p,o)=>o[0].actual.regular=false],['symlink',(p,o)=>o[1].expected.symbolicLink=true],['hardlink',(p,o)=>o[0].expected.nlink='2'],['escaped realpath',(p,o)=>o[0].actual.realpath+='-other'],['different device',(p,o)=>o[0].actual.dev='23'],['different inode',(p,o)=>o[0].expected.ino='999'],['different size',(p,o)=>o[1].expected.bytes++],['different mtime',(p,o)=>o[0].expected.mtimeNs+='1'],['zero bytes',(p,o)=>o[0].actual.bytes=o[0].expected.bytes=0],['unsafe bytes',(p,o)=>o[0].actual.bytes=o[0].expected.bytes=Number.MAX_SAFE_INTEGER+1],
])test('native observation refuses '+name,()=>{const p=qualifyA08ExactAliasPlan(metadataFixture()),o=observations(p);mutate(p,o);assert.throws(()=>validateA08AliasObservations(p,o));});
test('RAM read and final recheck accept unchanged exact pairs',async()=>{const x=ramFixture(),proof=await inspectA08ExactAliasPaths(x.plan,x.io);assert.equal(await recheckA08ExactAliasPaths(proof,x.io),true);});
test('RAM observer alone cannot overrule current bytes/SHA',async()=>{const x=ramFixture();x.blobs.set(x.plan.pairs[0].expected,Buffer.from('RAM-different'));await assert.rejects(inspectA08ExactAliasPaths(x.plan,x.io),/bytes\/SHA/);});
test('RAM wrong raw length is rejected even with its matching synthetic hash',async()=>{const x=ramFixture(),b=Buffer.from('longer RAM fixture');x.plan.pairs[0].sha256=sha(b);x.blobs.set(x.plan.pairs[0].actual,b);x.blobs.set(x.plan.pairs[0].expected,b);await assert.rejects(inspectA08ExactAliasPaths(x.plan,x.io),/bytes\/SHA/);});
test('RAM root drift before read refuses',async()=>{const x=ramFixture();x.setRoot(A08_PHYSICAL_OLD_ROOT+'-neighbor');await assert.rejects(inspectA08ExactAliasPaths(x.plan,x.io),/junction changed/);});
test('RAM root drift after read refuses',async()=>{const x=ramFixture(),read=x.io.read;x.io.read=async p=>{const b=await read(p);x.setRoot(A08_PHYSICAL_OLD_ROOT+'-neighbor');return b;};await assert.rejects(inspectA08ExactAliasPaths(x.plan,x.io),/junction changed after/);});
test('RAM same-byte inode substitution during read refuses',async()=>{const x=ramFixture(),read=x.io.read;x.io.read=async p=>{const b=await read(p);for(const r of x.records.values())r.ino+='9';return b;};await assert.rejects(inspectA08ExactAliasPaths(x.plan,x.io),/changed during native read/);});
test('RAM both aliases substituted after first inspection refuse final proof',async()=>{const x=ramFixture(),p=await inspectA08ExactAliasPaths(x.plan,x.io);for(const r of x.records.values())r.ino+='9';await assert.rejects(recheckA08ExactAliasPaths(p,x.io),/identity changed before final/);});
test('RAM same-byte mtime substitution refuses final proof',async()=>{const x=ramFixture(),p=await inspectA08ExactAliasPaths(x.plan,x.io);for(const r of x.records.values())r.mtimeNs+='9';await assert.rejects(recheckA08ExactAliasPaths(p,x.io),/identity changed before final/);});

const certificate=()=>({schemaVersion:1,kind:'byte-identical-audio-original-asr-evidence-inheritance',status:'original-passed-asr-evidence-inherited-not-new-inference',noNewInference:true,noNewListening:true,noNewCandidateReadingClaimed:true,pronunciationVerified:false,captionSemanticAlignmentVerified:false,visualHoldResolutionGranted:false,publicationAuthorized:false});
test('unchanged honest certificate shape accepted',()=>assert.equal(validateInheritanceCertificateShape(certificate()).publicationAuthorized,false));
for(const [key,value] of [['passed',true],['noNewInference',false],['noNewListening',false],['noNewCandidateReadingClaimed',false],['pronunciationVerified',true],['captionSemanticAlignmentVerified',true],['visualHoldResolutionGranted',true],['publicationAuthorized',true]])test('certificate refuses overclaim '+key,()=>assert.throws(()=>validateInheritanceCertificateShape({...certificate(),[key]:value})));

test('all frozen original bodies outside the narrow branch remain byte-equivalent after inverse edits',async()=>{
 const originalRaw=await fs.readFile(new URL('./physics_layout_asr_inheritance.mjs',import.meta.url));assert.equal(sha(originalRaw),A08_PINS.frozenOriginalBridgeSha256);
 let actual=(await fs.readFile(new URL('./physics_a08_asr_junction_inheritance.mjs',import.meta.url),'utf8')).replace(/\r\n/gu,'\n');
 actual=actual.replace('// UNUSED A08-only fork of frozen 648b; original ASR gates remain intact.\n// Only the three pinned original logical/physical confirmation paths are compatible.','// Read-only ASR evidence bridge for the separate, fixed PDF-layout revision.');
 actual=actual.replace("import {physicalRoot} from './prepare_physics_layout_revision.mjs';\n",'');
 const start=actual.indexOf('\n\n// A08-only compatibility'),end=actual.indexOf('\n// Pure guards and read-only ledger/verifier helpers');assert.ok(start>=0&&end>start);actual=actual.slice(0,start)+actual.slice(end);
 actual=actual.replaceAll('createA08AsrInheritance','createAsrInheritance').replaceAll('verifyA08AsrInheritance','verifyAsrInheritance');
 actual=actual.replace(' assertA08FactoryInput(input);\n','').replace(',read=ledger.read,aliasIo=a08AliasIo(oldContext,read),aliasProofs=[];',',read=ledger.read;');
 actual=actual.replace(" check(specSha256===A08_PINS.rawSpecSha256&&spec.segments.length===62,'fixed A08 raw script/62 segments differ');\n",'').replace(" check(sha(oldVoiceBytes)===A08_PINS.oldVoiceStateSha256,'fixed A08 original voice checkpoint differs');\n",'');
 actual=actual.replace("   const aliasPlan=qualifyA08ExactAliasPlan({oldContext,spec,rawSpecSha256:specSha256,oldVoiceStateSha256:sha(oldVoiceBytes),confirmationSha256:confirmationRef.sha256,manifestSha256:sha(manifestBytes),m,h,oldPath,clipPath});\n   aliasProofs.push(await inspectA08ExactAliasPaths(aliasPlan,aliasIo));", "   check(at(m.sourceAudio,oldPath)&&at(m.clip,clipPath),'human clip paths differ from exact original source');");
 actual=actual.replace(" check(same(aliasProofs.map(p=>p.plan.id),A08_CLIPS.map(x=>x.id)),'all three original A08 alias proofs are required');\n for(const proof of aliasProofs)await recheckA08ExactAliasPaths(proof,aliasIo);\n",'');
 assert.equal(actual.trimEnd(),originalRaw.toString('utf8').replace(/\r\n/gu,'\n').trimEnd());
});

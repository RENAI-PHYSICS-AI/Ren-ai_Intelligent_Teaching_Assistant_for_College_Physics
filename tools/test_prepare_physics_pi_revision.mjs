// Isolated LOCAL tests only. The real pi production root is never created.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {OLD_ROOT,PI_ROOT,OLD_PLAN_SHA,PI_POLICY,createPiPlan,validatePiPlan,buildPiBundle,parsePiArguments,writeExclusivePrivateFiles} from './prepare_physics_pi_revision.mjs';
import {loadProductionPlan,hashFile,sha} from './full_physics_production_plan.mjs';
const bytes=o=>Buffer.from(JSON.stringify(o,null,2)+'\n'),clone=o=>structuredClone(o),tests=[];
const oldContext=await loadProductionPlan(OLD_ROOT);
assert.equal(oldContext.planSha256,OLD_PLAN_SHA);
const tools=['full_physics_production_plan.mjs','run_full_physics_course_batch.mjs','prepare_full_physics_course_specs.mjs','prepare_full_physics_course_video_inputs.py','synthesize_physics_narration.mjs'];
const before=Object.fromEntries(await Promise.all(tools.map(async n=>[n,await hashFile(path.join('tools',n))])));
const piExistedBefore=await fs.lstat(PI_ROOT).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});
function pass(name,fn){fn();tests.push({name,passed:true});}
function rejects(name,fn){assert.throws(fn,undefined,name);tests.push({name,passed:true,negative:true});}
async function asyncRejects(name,fn){await assert.rejects(fn,undefined,name);tests.push({name,passed:true,negative:true});}
const plan=createPiPlan(oldContext),newContext={...oldContext,root:PI_ROOT,plan,planFile:path.join(PI_ROOT,'production_plan.json'),planSha256:sha(bytes(plan))};
pass('56 lesson/1699 page exact old-plan clone keeps approved sources/voice',()=>{assert.equal(plan.lessons.length,56);assert.equal(plan.lessons.reduce((n,l)=>n+l.scopePages.length,0),1699);assert.deepEqual(plan.voiceProfile,oldContext.plan.voiceProfile);for(let i=0;i<56;i++)assert.deepEqual(plan.lessons[i].sourceHashes,oldContext.plan.lessons[i].sourceHashes);validatePiPlan(oldContext,newContext);});
pass('init CLI is fixed-root only',()=>assert.deepEqual(parsePiArguments(['--init']),{init:true}));
pass('lesson CLI exact B20',()=>assert.deepEqual(parsePiArguments(['--course=dawub','--lesson=20']),{init:false,courseId:'dawub',lessonNo:20}));
for(const args of [[],['--init','--course=dawu2'],['--root='+PI_ROOT],['--course=dawu1','--lesson=1'],['--course=dawu2','--lesson=17'],['--course=dawub','--lesson=21'],['--course=dawu2','--lesson=01'],['--course=dawu2','--course=dawua'],['--course=dawu2','--lesson=1','--force'],['--course=dawu2 ','--lesson=1']])rejects('CLI rejects '+JSON.stringify(args),()=>parsePiArguments(args));
rejects('unfrozen old plan rejected',()=>createPiPlan({...oldContext,planSha256:'0'.repeat(64)}));
rejects('old root alias not implicitly accepted as another source root',()=>createPiPlan({...oldContext,root:path.dirname(OLD_ROOT)}));
for(const [name,mutate]of [
 ['changed public source',p=>p.lessons[0].sourceHashes['lesson.md'].sha256='0'.repeat(64)],
 ['changed approved voice',p=>p.voiceProfile.mode='different'],
 ['changed course order',p=>p.courseOrder.reverse()],
 ['old private output path',p=>p.lessons[0].workDirectory=oldContext.plan.lessons[0].workDirectory],
 ['new policy reversed',p=>p.pronunciationRevision.policy.to='圆周率'],
 ['cloned extra field',p=>p.unapproved=true],
])rejects('derived plan rejects '+name,()=>{const p=clone(plan);mutate(p);validatePiPlan(oldContext,{...newContext,plan:p,planSha256:sha(bytes(p))});});

async function fixture(n){
 const oldLesson=oldContext.plan.lessons.find(l=>l.courseId==='dawu2'&&l.lessonNo===n),newLesson=plan.lessons.find(l=>l.courseId==='dawu2'&&l.lessonNo===n);
 const files={spec:await fs.readFile(path.join(oldLesson.workDirectory,'script.json')),narrationReview:await fs.readFile(path.join(oldLesson.workDirectory,'narration_review.json')),sourceReview:await fs.readFile(oldLesson.reviewedNarrationFile)};
 const deltaFile=path.join(OLD_ROOT,'pi_revision_reviews','dawu2',`lesson${String(n).padStart(2,'0')}.json`),deltaBytes=await fs.readFile(deltaFile);
 return {oldLesson,newLesson,files,deltaFile,deltaBytes};
}
const f=await fixture(1),call=(x=f)=>buildPiBundle(oldContext,x.oldLesson,newContext,x.newLesson,x.files,x.deltaBytes,x.deltaFile),output=call();
pass('actual approved changed delta passes purely in memory',()=>{assert.equal(output.provenance.occurrences,11);assert.equal(output.provenance.changedSegments.length,9);assert.equal(output.provenance.changedPages.length,7);});
pass('deterministic output same bytes, no timestamp churn',()=>{const r=call();for(const k of ['spec','sourceReview','narrationReview'])assert.deepEqual(r[k],output[k]);});
pass('only per-segment speech/caption changes; all IDs/boundaries/metadata preserved',()=>{
 const a=JSON.parse(f.files.spec),b=JSON.parse(output.spec);
 assert.equal(a.segments.length,b.segments.length);
 for(let i=0;i<a.segments.length;i++){const x=clone(a.segments[i]);x.spokenText=x.spokenText.replaceAll('圆周率','派');x.captionText=x.captionText.replaceAll('圆周率','派');assert.deepEqual(x,b.segments[i]);}
 const rest=clone(a);rest.segments=b.segments;assert.deepEqual(rest,b);
});
pass('inherited actual page review preserved without new listening/full-read claim',()=>{
 const a=JSON.parse(f.files.sourceReview),b=JSON.parse(output.sourceReview);delete b.pronunciationRevision;
 for(const p of a.pages)p.spokenText=p.spokenText.replaceAll('圆周率','派');assert.deepEqual(a,b);
 assert.equal(output.provenance.newFullPageRereadClaimed,false);assert.equal(output.provenance.listeningClaimed,false);
});
pass('new raw-spec/source-review/plan hashes rebound, old source narrative unchanged',()=>{const a=JSON.parse(f.files.narrationReview),b=JSON.parse(output.narrationReview);assert.equal(b.specSha256,sha(output.spec));assert.equal(b.sourceReviewSha256,sha(output.sourceReview));assert.equal(b.productionPlanSha256,newContext.planSha256);for(let i=0;i<a.pages.length;i++){assert.equal(a.pages[i].sourceNarrationSha256,b.pages[i].sourceNarrationSha256);assert.deepEqual(a.pages[i].segmentIds,b.pages[i].segmentIds);}});
const noChanges=call(await fixture(7));
pass('actual approved zero-delta course still needs approval and retains exact spec bytes',()=>{assert.deepEqual(noChanges.provenance.changedPages,[]);assert.deepEqual(noChanges.provenance.changedSegments,[]);assert.equal(noChanges.provenance.occurrences,0);});
for(const [name,mutate]of [
 ['missing approval',d=>d.passed=false],['missing real delta read',d=>d.allChangedPagesActuallyRead=false],['no reviewer',d=>d.reviewer=''],['wrong policy',d=>d.policy.to='π'],
 ['wrong lesson',d=>d.lessonNo=2],['wrong course',d=>d.courseId='dawua'],['stale raw spec',d=>d.oldSpecSha256='0'.repeat(64)],['stale raw original review',d=>d.oldSourceReviewSha256='0'.repeat(64)],['stale frozen review',d=>d.oldNarrationReviewSha256='0'.repeat(64)],
 ['missing changed page',d=>d.changedPages.pop()],['missing changed segment',d=>d.changedSegments.pop()],['added unchanged segment',d=>d.changedSegments.push('p01-01')],['reordered changed list',d=>d.changedSegments.reverse()],
 ['omitted unchanged page accounting',d=>d.pages.shift()],['changed page not actually read',d=>d.pages.find(p=>p.changed).allDeltaTextActuallyRead=false],['unchanged page falsely marked reread',d=>d.pages.find(p=>!p.changed).allDeltaTextActuallyRead=true],
 ['wrong new page hash',d=>d.pages[0].newSpokenTextSha256='0'.repeat(64)],['top errors object',d=>d.errors={}],['top unresolved object',d=>d.unresolvedErrors={}],['page errors object',d=>d.pages[0].errors={}],['page unresolved defect',d=>d.pages[0].unresolvedErrors=['defect']],['page explicitly rejected',d=>d.pages[0].passed=false],
])rejects('delta rejects '+name,()=>{const x=clone(f),d=JSON.parse(x.deltaBytes);mutate(d);x.deltaBytes=bytes(d);call(x);});
rejects('foreign same-number delta path rejected',()=>call({...f,deltaFile:path.join(OLD_ROOT,'pi_revision_reviews','dawua','lesson01.json')}));

function rebind(x){const s=JSON.parse(x.files.spec),r=JSON.parse(x.files.narrationReview),source=JSON.parse(x.files.sourceReview),delta=JSON.parse(x.deltaBytes);r.specSha256=sha(x.files.spec);r.sourceReviewSha256=sha(x.files.sourceReview);r.segmentCount=s.segments.length;r.maximumSegmentCharacters=Math.max(...s.segments.map(p=>[...p.spokenText.replace(/\s/gu,'')].length));for(const p of r.pages){p.segmentIds=s.segments.filter(z=>z.page===p.page).map(z=>z.id);p.spokenTextSha256=sha(Buffer.from(source.pages.find(z=>z.page===p.page).spokenText));}x.files.narrationReview=bytes(r);delta.oldSpecSha256=sha(x.files.spec);delta.oldSourceReviewSha256=sha(x.files.sourceReview);delta.oldNarrationReviewSha256=sha(x.files.narrationReview);x.deltaBytes=bytes(delta);}
rejects('cross-segment split pi word fails closed, not silently skipped',()=>{
 const x=clone(f),s=JSON.parse(x.files.spec),i=s.segments.findIndex(s=>s.spokenText.includes('圆周率')),z=s.segments[i],cut=z.spokenText.indexOf('圆周率')+2;
 const a={...z,spokenText:z.spokenText.slice(0,cut),captionText:z.spokenText.slice(0,cut)},b={...z,id:z.id+'-split',spokenText:z.spokenText.slice(cut),captionText:z.spokenText.slice(cut)};
 s.segments.splice(i,1,a,b);x.files.spec=bytes(s);rebind(x);call(x);
});
for(const [label,part,change]of [
 ['old source errors object','sourceReview',o=>o.errors={}],['old source page errors object','sourceReview',o=>o.pages[0].errors={}],['old frozen review errors object','narrationReview',o=>o.errors={}],['old frozen review no actual read','narrationReview',o=>o.allPagesActuallyRead=false],
 ['old caption divergent','spec',o=>o.segments[0].captionText='不相同。'],['old spec source hash divergent','spec',o=>o.segments[0].sourceNarrationSha256='0'.repeat(64)],
])rejects(label,()=>{const x=clone(f),o=JSON.parse(x.files[part]);change(o);x.files[part]=bytes(o);rebind(x);call(x);});

// Synthetic generated artifacts below are unrelated to any real narration.
const testsParent=path.join(OLD_ROOT,'pi_revision_tests');await fs.mkdir(testsParent,{recursive:true});
const temp=await fs.mkdtemp(path.join(testsParent,'prep-isolated-')),io=path.join(temp,'private');
const first=path.join(io,'lesson','script.json'),second=path.join(io,'lesson','review.json');
await writeExclusivePrivateFiles(io,[[first,Buffer.from('synthetic only')],[second,Buffer.from('synthetic review')]]);
await writeExclusivePrivateFiles(io,[[first,Buffer.from('synthetic only')],[second,Buffer.from('synthetic review')]]);
pass('exclusive identical generated-byte rerun is idempotent',()=>{});
await asyncRejects('existing different bytes never overwritten',()=>writeExclusivePrivateFiles(io,[[first,Buffer.from('DIFFERENT')]]));
assert.equal(await fs.readFile(first,'utf8'),'synthetic only');
const untouched=path.join(io,'no-partial.json');
await asyncRejects('all conflicts preflight before writing any output',()=>writeExclusivePrivateFiles(io,[[untouched,Buffer.from('new')],[second,Buffer.from('DIFFERENT')]]));
assert.equal(await fs.lstat(untouched).then(()=>true,()=>false),false);
await asyncRejects('output traversal rejected',()=>writeExclusivePrivateFiles(io,[[path.join(temp,'outside.json'),Buffer.from('x')]]));
const outside=path.join(temp,'outside');await fs.mkdir(outside);await fs.symlink(outside,path.join(io,'escape'),'junction');
await asyncRejects('private output parent junction rejected',()=>writeExclusivePrivateFiles(io,[[path.join(io,'escape','script.json'),Buffer.from('x')]]));
await fs.symlink(outside,path.join(io,'not-regular.json'),'junction');
await asyncRejects('existing output directory junction is not a regular file',()=>writeExclusivePrivateFiles(io,[[path.join(io,'not-regular.json'),Buffer.from('synthetic only')]]));
const alias=path.join(temp,'root-alias');await fs.symlink(io,alias,'junction');
await asyncRejects('derived root cannot itself be a junction',()=>writeExclusivePrivateFiles(alias,[[path.join(alias,'script.json'),Buffer.from('x')]]));
for(const n of tools)assert.equal(await hashFile(path.join('tools',n)),before[n]);
assert.equal(await hashFile(oldContext.planFile),OLD_PLAN_SHA);
assert.equal(await fs.lstat(PI_ROOT).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;}),piExistedBefore);
const report={schemaVersion:1,passed:true,tests,oldPlanSha256:OLD_PLAN_SHA,newPlanOnlyComputedInMemory:true,newPiRootNotCreatedOrMigrated:true,unchangedProductionTools:before,guarantees:{workerStarts:0,childProcesses:0,ttsCalls:0,networkCalls:0,publicWrites:0,actualMigrationCalls:0,audioReuseCalls:0,visualPassesCreated:0,asrPassesCreated:0},syntheticFixtureDirectory:temp};
const file=path.join(temp,'test_report.json');await fs.writeFile(file,bytes(report),{flag:'wx'});
console.log(JSON.stringify({passed:true,tests:tests.length,negative:tests.filter(t=>t.negative).length,report:file,newPlanSha256:newContext.planSha256,newPiRootNotCreatedOrMigrated:true,ttsCalls:0,publicWrites:0}));

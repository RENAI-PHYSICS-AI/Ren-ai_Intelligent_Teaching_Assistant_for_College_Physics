// Synthetic/pure and isolated tmp-directory tests only. No production CLI,
// production root creation, PDF renderer, source commit, network, audio or ASR.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {COURSES,CORE_NAMES,PUBLIC_ROOT,PROFILE_PATH,REFERENCE_SHA,PRODUCTION_ID,sha} from './full_physics_production_plan.mjs';
import {OLD_ROOT,LAYOUT_ROOT,EVIDENCE_ROOT,OLD_PLAN_SHA,REVISION_ID,TARGETS,
 buildCandidateCatalog,validateScope,validateHistoricalText,createLayoutPlanAndInventory,
 buildLayoutArtifacts,makeTextInheritance,makeReleaseSelection,validateCommitReceipt,canonicalPdfStatus,
 parseLayoutArguments,writeIndependentFiles,readExactFile,physicalRoot,assertDisjointRealOutput,loadLayoutRevision,
 prepareLayoutRevision} from './prepare_physics_layout_revision.mjs';
const jb=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const cp=o=>structuredClone(o);
const hash=s=>sha(Buffer.from(s));
const key=l=>`${l.courseId}-${String(l.lessonNo).padStart(2,'0')}`;
const ref=(p,h=hash(p))=>({path:p,sha256:h});
const pins={authorization:'6b3e35f0ffe5f4e5f9db91d4e7debc62f9bb3b611851beb5652712c90fc6cee8',structuralFour:'9be9d14e38bda355ba90abf6815d7cb3d1b9004acf7c3fde2e3254e9b3247c1a',structuralThirtyFour:'880b9b9c78ce98067a64726c97178ba50776a8d65bc15810a9b749ba2f91d4e1'};

function fixture(){
 const plan={schemaVersion:1,productionId:PRODUCTION_ID,createdAt:'synthetic-only',publicRoot:PUBLIC_ROOT,inventory:{path:path.join(OLD_ROOT,'course_inventory.json'),sha256:hash('original inventory')},voiceProfile:{path:PROFILE_PATH,sha256:hash('profile'),referenceFile:path.resolve('tmp/synthetic-reference.wav'),referenceSha256:REFERENCE_SHA,serviceOrigin:'http://192.168.1.237:8001',model:'Qwen3-TTS-12Hz-1.7B-Base',mode:'x_vector_only',use_xvec:true},maxUtteranceCharacters:100,courseOrder:COURSES.map(c=>c.id),courses:COURSES.map(c=>({...c,sourceDirectory:path.join(PUBLIC_ROOT,c.relativeDirectory),workDirectory:path.join(OLD_ROOT,c.id)})),lessons:[],pronunciationRevision:{synthetic:true}};
 const inventory={lessons:[]},textFiles=new Map(),auditRows=new Map(),catalog=[],evidenceRefs={},evidence={backupFour:{lessons:[]},backupThirtySix:{lessons:[]}};
 for(const n of ['authorization','scope','backupFour','backupThirtySix','structuralFour','staticFour','structuralThirtyFour','staticNinetyFour'])evidenceRefs[n]=ref(path.join(EVIDENCE_ROOT,n+'.json'),pins[n]||hash(n));
 for(const c of COURSES)for(let n=1;n<=c.lessonCount;n++){
  const number=String(n).padStart(2,'0'),directory=path.join(PUBLIC_ROOT,c.relativeDirectory,number+'_合成测试'),scopePages=Array.from({length:36},(_,i)=>i+1);
  const l={globalOrder:plan.lessons.length+1,courseId:c.id,course:c.course,lessonNo:n,title:'合成测试',sourceDirectory:directory,workDirectory:path.join(OLD_ROOT,c.id,'lesson'+number),reviewedNarrationFile:path.join(OLD_ROOT,'reviewed_narration',c.id,'lesson'+number+'.json'),scopePages,sourceHashes:Object.fromEntries(CORE_NAMES.map(name=>[name,ref(path.join(directory,name),hash(key({courseId:c.id,lessonNo:n})+name))]))};plan.lessons.push(l);
  const pages=scopePages.map(page=>({page,title:'第'+page+'页',role:page===2?'题目':page===3?'题目与参考答案':'讲解',sourceNarrationSha256:hash(key(l)+'-'+page),spokenText:'这是合成测试文本。',changes:[],unresolvedErrors:[]}));
  const source={schemaVersion:1,course:c.course,courseId:c.id,lessonNo:n,scopePages,pages,reviewer:'historical synthetic reader',passed:true,allPagesActuallyRead:true,sourceLessonMarkdownSha256:l.sourceHashes['lesson.md'].sha256,sourceTranscriptMarkdownSha256:l.sourceHashes['逐字稿.md'].sha256,errors:[],unresolvedErrors:[]};
  const segments=pages.map(p=>({id:`p${String(p.page).padStart(2,'0')}-01`,page:p.page,title:p.title,spokenText:p.spokenText,captionText:p.spokenText,sourceNarrationSha256:p.sourceNarrationSha256}));
  const spec={course:c.course,courseId:c.id,lessonNo:n,scopePages,fullLesson:true,moduleTitle:l.title,outputStem:'合成测试_'+c.id+'_'+number,sourceLessonPath:l.sourceHashes['lesson.md'].path,sourceTranscriptPath:l.sourceHashes['逐字稿.md'].path,segments};
  const files={spec:jb(spec),sourceReview:jb(source)};
  const review={schemaVersion:1,course:c.course,courseId:c.id,lessonNo:n,scopePages,passed:true,allPagesReviewed:true,allPagesActuallyRead:true,questionAnswerPageBoundariesPreserved:true,productionPlanSha256:OLD_PLAN_SHA,sourceReviewFile:l.reviewedNarrationFile,segmentCount:segments.length,specSha256:sha(files.spec),sourceReviewSha256:sha(files.sourceReview),unresolvedErrors:[],pages:pages.map(p=>({page:p.page,unresolvedErrors:[]}))};files.narrationReview=jb(review);textFiles.set(key(l),files);
  auditRows.set(key(l),{courseId:c.id,lessonNo:n,pages:36,segments:36,passed:true,sourceHashes:Object.fromEntries(CORE_NAMES.map(name=>[name,l.sourceHashes[name].sha256])),rawInputSha256:{newSpec:sha(files.spec),newSourceReview:sha(files.sourceReview),newNarrationReview:sha(files.narrationReview)}});
  inventory.lessons.push({course:c.course,lesson_order:n,title:l.title,directory,actual_markdown_slide_count:36,pages:pages.map(p=>({title:p.title,role:p.role,narration_sha256:p.sourceNarrationSha256})),source_paths:{},source_sha256:{},candidate_metadata_retained:true});
  const t=TARGETS.find(t=>key(t)===key(l));
  if(t){
   const first=c.id==='dawua'&&n<=4,branch=first?EVIDENCE_ROOT:path.join(EVIDENCE_ROOT,'remaining_originals_36');
   const backup={courseId:c.id,lessonNo:n,source:directory,backup:path.join(branch,'backups',c.course,path.basename(directory)),staging:path.join(branch,'staging',c.course,path.basename(directory)),sourceHashes:cp(l.sourceHashes),files:[]};evidence[first?'backupFour':'backupThirtySix'].lessons.push(backup);
   const candidatePdf=ref(path.join(EVIDENCE_ROOT,'candidates',first?'original-svg-001':'remaining94-form-002',first?'A'+number:key(l),'lesson.pdf'),hash('new pdf '+key(l)));
   catalog.push({courseId:c.id,lessonNo:n,targetPages:cp(t.pages),candidatePdf,structuralReport:evidenceRefs[first?'structuralFour':'structuralThirtyFour'],staticQa:evidenceRefs[first?'staticFour':'staticNinetyFour'],pages:[]});
  }
 }
 const oldContext={root:OLD_ROOT,planFile:path.join(OLD_ROOT,'production_plan.json'),planSha256:OLD_PLAN_SHA,plan,inventory};
 return {oldContext,evidence,evidenceRefs,catalog,textFiles,auditRows};
}

function catalogEvidence(f){
 const scope={schemaVersion:1,basePlanSha256:OLD_PLAN_SHA,authorizationSha256:pins.authorization,lessonCount:38,pageCount:102,lessons:cp(TARGETS),publicationAllowed:false,publicWrites:0,ttsCalls:0};
 const first={basePlanSha256:OLD_PLAN_SHA,lessons:[],publicationAllowed:false,visualReviewPassed:false},rest=cp(first),observed={actuallyViewed:true,structuralReportSha256:pins.structuralFour,observations:[],candidateOutcome:'target_clipping_restored_in_all_eight_viewed_pairs',fullVideoReviewPassed:false};
 const coverage={structuralReportSha256:pins.structuralThirtyFour,candidateLessonCount:34,targetPageCount:94,uniqueActuallyViewedTargetPages:94,missingTargetPages:[],duplicateTargetPages:[],allObservationCandidatePngAndPdfBindingsMatch:true,newMp4VisualReviewPerformed:false,visualHoldsResolved:false,entries:[]};
 for(const c of f.catalog){
  const l=f.oldContext.plan.lessons.find(l=>key(l)===key(c)),isFirst=c.courseId==='dawua'&&c.lessonNo<=4;
  const r={courseId:c.courseId,lessonNo:c.lessonNo,targetPages:cp(c.targetPages),pageCount:36,sourcePdfSha256:l.sourceHashes['lesson.pdf'].sha256,candidatePdf:c.candidatePdf.path,candidatePdfSha256:c.candidatePdf.sha256,pages:[]};
  if(isFirst)Object.assign(r,{nonTargetContentsResourcesIdentical:true,nativeGlyphBytesAndPhysicalFontsPreserved:true,allAnnotationsCatalogNamesAndEmbeddedMp4Preserved:true});else r.originalNativeFontsResourcesMediaBoxesPreserved=true;
  for(const page of c.targetPages){
   const dir=path.dirname(c.candidatePdf.path),source=ref(path.join(dir,'p'+page+'-source.png')),candidate=ref(path.join(dir,'p'+page+'-candidate.png'));
   if(isFirst){r.pages.push({page,sourcePngComparison:{originalPng:source.path,originalPngSha256:source.sha256,candidatePng:candidate.path,candidatePngSha256:candidate.sha256,changedOutsideDiagramEnvelope:0}});observed.observations.push({lesson:'A'+String(c.lessonNo).padStart(2,'0'),page,sourcePngSha256:source.sha256,candidatePng:path.relative(path.join(EVIDENCE_ROOT,'candidates/original-svg-001'),candidate.path),candidatePngSha256:candidate.sha256});}
   else{r.pages.push({page,pngDifference:{sourcePng:source.path,sourcePngSha256:source.sha256,candidatePng:candidate.path,candidatePngSha256:candidate.sha256,changedOutsideOldClipUnionNewFrame:0,addedPaddingPixels:0}});coverage.entries.push({courseId:c.courseId,lessonNo:c.lessonNo,page,candidatePdfSha256:c.candidatePdf.sha256,candidatePngSha256:candidate.sha256});}
  }
  (isFirst?first:rest).lessons.push(r);
 }
 return {scope,structuralFour:first,structuralThirtyFour:rest,staticFour:observed,staticNinetyFour:coverage};
}

test('argument parser offers only exact init or real read-only preflight',()=>{
 assert.deepEqual(parseLayoutArguments(['--init']),{init:true});assert.deepEqual(parseLayoutArguments(['--preflight']),{init:false});
 for(const a of [[],['--init','--commit'],['--root=other'],['--init=true'],['--phase=audio'],['--preflight','--init']])assert.throws(()=>parseLayoutArguments(a));
});
test('read-only API refuses writes before reading any actual inputs',async()=>{await assert.rejects(()=>prepareLayoutRevision({write:true}));});
test('loader rejects foreign root before touching any production bytes',async()=>{await assert.rejects(()=>loadLayoutRevision(path.resolve('tmp/foreign-layout')));});
test('fixed scope is exactly 38 lessons / 102 pages, excludes 2/A07/B01',()=>{
 assert.equal(TARGETS.length,38);assert.equal(TARGETS.reduce((n,t)=>n+t.pages.length,0),102);assert(!TARGETS.some(t=>t.courseId==='dawu2'||t.courseId==='dawua'&&t.lessonNo===7||t.courseId==='dawub'&&t.lessonNo===1));
 const f=fixture(),e=catalogEvidence(f);assert.equal(buildCandidateCatalog(f.oldContext,e).length,38);
});
for(const [name,mutate]of [
 ['missing target',e=>e.scope.lessons.pop()],['wrong pi plan',e=>e.scope.basePlanSha256=hash('x')],['scope claims production approval',e=>e.scope.publicationAllowed=true],
 ['missing candidate lesson',e=>e.structuralThirtyFour.lessons.pop()],['foreign candidate path',e=>e.structuralThirtyFour.lessons[0].candidatePdf=path.join(EVIDENCE_ROOT,'failed','lesson.pdf')],
 ['wrong source PDF',e=>e.structuralFour.lessons[0].sourcePdfSha256=hash('x')],['candidate has old SHA',e=>e.structuralFour.lessons[0].candidatePdfSha256=e.structuralFour.lessons[0].sourcePdfSha256],
 ['target reordered',e=>e.structuralFour.lessons[0].targetPages.reverse()],['missing protected glyph proof',e=>e.structuralFour.lessons[0].nativeGlyphBytesAndPhysicalFontsPreserved=false],
 ['outside pixel change',e=>e.structuralThirtyFour.lessons[0].pages[0].pngDifference.changedOutsideOldClipUnionNewFrame=1],['extra padding',e=>e.structuralThirtyFour.lessons[0].pages[0].pngDifference.addedPaddingPixels=1],
 ['first observation not actually viewed',e=>e.staticFour.actuallyViewed=false],['94 coverage incomplete',e=>e.staticNinetyFour.uniqueActuallyViewedTargetPages=93],
 ['wrong observed PNG',e=>e.staticNinetyFour.entries[0].candidatePngSha256=hash('x')],['static evidence claimed video hold resolution',e=>e.staticNinetyFour.visualHoldsResolved=true],
])test('reject candidate evidence: '+name,()=>{const f=fixture(),e=catalogEvidence(f);mutate(e);assert.throws(()=>buildCandidateCatalog(f.oldContext,e));});

test('56-plan/inventory transforms only future PDF/private paths; 38/18 selection fixed',()=>{
 const f=fixture(),before=jb(f.oldContext.plan),r=buildLayoutArtifacts(f.oldContext,f);
 assert(before.equals(jb(f.oldContext.plan)));assert.equal(r.plan.lessons.length,56);assert.equal(r.inventory.lessons.length,56);assert.equal(r.inventory.summary.course_count,3);
 assert.equal(r.selection.lessons.filter(l=>l.selected==='layout').length,38);assert.equal(r.selection.lessons.filter(l=>l.selected==='pi').length,18);assert.equal(r.selection.fallbackAllowed,false);
 for(const [i,l]of r.plan.lessons.entries()){
  const old=f.oldContext.plan.lessons[i],row=r.manifest.lessons[i],inv=r.inventory.lessons[i],changed=!!TARGETS.find(t=>key(t)===key(l));
  for(const n of CORE_NAMES)if(n!=='lesson.pdf'||!changed)assert.deepEqual(l.sourceHashes[n],old.sourceHashes[n]);else assert.notEqual(l.sourceHashes[n].sha256,old.sourceHashes[n].sha256);
  assert.equal(Object.keys(inv.source_paths).length,5);assert.equal(Object.keys(inv.source_sha256).length,5);assert.equal(inv.source_sha256.pdf,l.sourceHashes['lesson.pdf'].sha256);
  assert.equal(row.selected,changed?'layout':'pi');assert.equal(r.selection.lessons[i].selectedRoot,changed?LAYOUT_ROOT:OLD_ROOT);
 }
});
for(const [name,mutate]of [
 ['old plan changed',f=>f.oldContext.planSha256=hash('x')],['old root foreign',f=>f.oldContext.root=path.resolve('tmp/foreign')],['missing target catalog',f=>f.catalog.pop()],['catalog reorders fixed targets',f=>f.catalog.reverse()],['old source review missing',f=>f.textFiles.delete('dawua-01')],['catalog adds d1',f=>f.catalog[0].courseId='dawu1'],
])test('reject derived preparation: '+name,()=>{const f=fixture();mutate(f);assert.throws(()=>buildLayoutArtifacts(f.oldContext,f));});
test('all 168 raw script/review files byte-identical; certificates explicitly do not claim new reading',()=>{
 const f=fixture(),r=buildLayoutArtifacts(f.oldContext,f);
 for(const row of r.manifest.lessons){
  const original=f.textFiles.get(row.key);
  for(const n of ['spec','sourceReview','narrationReview'])assert(r.outputs.find(([p])=>p===row.textInheritance[n].path)[1].equals(original[n]));
  const cert=JSON.parse(r.outputs.find(([p])=>p===row.textInheritance.certificate.path)[1]);
  assert.equal(cert.inheritedPriorActualTextReview,true);for(const k of ['newTextReadingPerformed','newListeningPerformed','newVisualReviewPerformed','newAsrInferencePerformed','productionApprovalCreated'])assert.equal(cert[k],false);
  assert.equal(JSON.parse(original.narrationReview).productionPlanSha256,OLD_PLAN_SHA);
 }
});
test('38 pending sentinels not immutable active-path requirements and no production pass',()=>{
 const f=fixture(),r=buildLayoutArtifacts(f.oldContext,f);assert.equal(r.activeHoldOutputs.length,38);
 assert(!r.outputs.some(([p])=>path.basename(p)==='visual_review_hold.json'));
 for(const [p,b]of r.activeHoldOutputs){const s=JSON.parse(b);assert.equal(s.kind,'inherited_layout_revision_pending_actual_new_video_acceptance');assert.equal(s.manifest.sha256,sha(r.manifestBytes));assert.equal(s.holdResolved,false);assert.equal(s.actualNewMp4Inspected,false);assert.equal(path.basename(p),'visual_review_hold.json');assert(r.outputs.some(([p,b])=>p===s.immutableSeed.path&&sha(b)===s.immutableSeed.sha256));}
 assert.equal(r.manifest.newReviewApprovalsCreated,false);assert.equal(r.manifest.visualHoldsResolved,false);assert.equal(r.manifest.lateUpstreamVisualHoldsMustBeEnumeratedAtRelease,true);
});
test('deterministic artifacts and no hidden timestamp churn on rerun',()=>{const f=fixture(),a=buildLayoutArtifacts(f.oldContext,f),b=buildLayoutArtifacts(f.oldContext,f);assert(a.planBytes.equals(b.planBytes));assert(a.manifestBytes.equals(b.manifestBytes));assert(a.selectionBytes.equals(b.selectionBytes));});
test('actual canonical PDF is only the old baseline or exact future PDF, never a third hash',()=>{
 const f=fixture(),r=buildLayoutArtifacts(f.oldContext,f),changed=r.manifest.lessons[16],pi=r.manifest.lessons[0];
 assert.equal(canonicalPdfStatus(changed,changed.oldSourceHashes['lesson.pdf'].sha256),'old');assert.equal(canonicalPdfStatus(changed,changed.newSourceHashes['lesson.pdf'].sha256),'new');assert.equal(canonicalPdfStatus(pi,pi.newSourceHashes['lesson.pdf'].sha256),'old');
 assert.throws(()=>canonicalPdfStatus(changed,hash('foreign')));assert.throws(()=>canonicalPdfStatus(changed,'not a hash'));assert.throws(()=>canonicalPdfStatus({...changed,candidatePdf:pi.candidatePdf},changed.newSourceHashes['lesson.pdf'].sha256));assert.throws(()=>canonicalPdfStatus({...pi,backup:changed.backup},pi.newSourceHashes['lesson.pdf'].sha256));
});

test('historical audit accepts exact normalized raw bundle without pretending reread',()=>{const f=fixture(),l=f.oldContext.plan.lessons[0],files=f.textFiles.get(key(l));assert.equal(validateHistoricalText(f.oldContext,l,files,f.auditRows.get(key(l))).spec.segments.length,36);});
for(const [name,mutate]of [
 ['raw whitespace mutation',({files})=>files.spec=Buffer.concat([files.spec,Buffer.from(' ')])],
 ['audit wrong original source',({audit})=>audit.sourceHashes['lesson.pdf']=hash('x')],
 ['audit missing pass',({audit})=>audit.passed=false],
 ['nonempty historical source errors',({source})=>source.errors=['problem']],['malformed historical source errors',({source})=>source.errors={}],
 ['malformed historical page errors',({source})=>source.pages[0].errors={}],['historical page explicit failed',({source})=>source.pages[0].passed=false],
 ['malformed narration errors',({review})=>review.errors={}],['review wrong old-plan claim',({review})=>review.productionPlanSha256=hash('x')],
 ['review no actual-reading provenance',({review})=>review.allPagesActuallyRead=false],['caption changed',({spec})=>spec.segments[0].captionText+='不同'],
 ['speech over 100',({spec,source})=>{spec.segments[0].spokenText='字'.repeat(101);spec.segments[0].captionText=spec.segments[0].spokenText;source.pages[0].spokenText=spec.segments[0].spokenText;}],
 ['pi pronunciation old text restored',({spec,source})=>{spec.segments[0].spokenText='圆周率';spec.segments[0].captionText='圆周率';source.pages[0].spokenText='圆周率';}],
])test('reject historical text inheritance: '+name,()=>{
 const f=fixture(),l=f.oldContext.plan.lessons[0],files=f.textFiles.get(key(l)),audit=f.auditRows.get(key(l));const spec=JSON.parse(files.spec),source=JSON.parse(files.sourceReview),review=JSON.parse(files.narrationReview);
 mutate({files,audit,spec,source,review});
 if(name!=='raw whitespace mutation'){
  files.spec=jb(spec);files.sourceReview=jb(source);review.specSha256=sha(files.spec);review.sourceReviewSha256=sha(files.sourceReview);files.narrationReview=jb(review);
  audit.rawInputSha256={newSpec:sha(files.spec),newSourceReview:sha(files.sourceReview),newNarrationReview:sha(files.narrationReview)};
 }
 assert.throws(()=>validateHistoricalText(f.oldContext,l,files,audit));
});
test('text certificate refuses changes to PPT, Markdown or narration source',()=>{const f=fixture(),r=createLayoutPlanAndInventory(f.oldContext,f.catalog,f.evidenceRefs),old=f.oldContext.plan.lessons[16],l=cp(r.plan.lessons[16]);l.sourceHashes['lesson.pptx'].sha256=hash('x');assert.throws(()=>makeTextInheritance(f.oldContext,{planSha256:sha(r.planBytes)},old,l,f.textFiles.get(key(l))));});

function receiptFixture(){const f=fixture(),r=buildLayoutArtifacts(f.oldContext,f),row=r.manifest.lessons[16];const revision={newContext:r.newContext,manifest:r.manifest,manifestSha256:sha(r.manifestBytes)};const receipt={schemaVersion:1,kind:'physics_layout_source_commit',revisionId:REVISION_ID,key:row.key,courseId:row.courseId,lessonNo:row.lessonNo,committed:true,onlyChangedCore:'lesson.pdf',otherFourCoreUnchanged:true,manifestSha256:revision.manifestSha256,newProductionPlanSha256:r.newContext.planSha256,oldProductionPlanSha256:OLD_PLAN_SHA,authorizationSha256:r.manifest.authorization.sha256,sourceDirectory:row.sourceDirectory,sourcePdfPath:row.newSourceHashes['lesson.pdf'].path,candidatePdf:cp(row.candidatePdf),oldSourceHashes:cp(row.oldSourceHashes),newSourceHashes:cp(row.newSourceHashes),journal:{intent:ref(path.join(row.newWorkDirectory,'source_commit_journal/intent.json')),staged:ref(path.join(row.newWorkDirectory,'source_commit_journal/staged.json'))}};return {receipt,revision,row};}
test('commit receipt requires exact future five-source and journal binding',()=>{const x=receiptFixture();assert.equal(validateCommitReceipt(x.receipt,x.revision,x.row).committed,true);});
for(const [name,mutate]of [
 ['just passed/status is not commit',r=>{r.passed=true;delete r.committed;}],['foreign key',r=>r.key='dawua-99'],['wrong manifest',r=>r.manifestSha256=hash('x')],['wrong new plan',r=>r.newProductionPlanSha256=hash('x')],['wrong authority',r=>r.authorizationSha256=hash('x')],
 ['different candidate',r=>r.candidatePdf.sha256=hash('x')],['old core substitution',r=>r.oldSourceHashes['lesson.pptx'].sha256=hash('x')],['new nonPDF source changed',r=>r.newSourceHashes['逐字稿.pdf'].sha256=hash('x')],
 ['wrong commit basename',r=>r.onlyChangedCore='lesson.pptx'],['foreign canonical path',r=>r.sourcePdfPath=path.join(LAYOUT_ROOT,'lesson.pdf')],['missing staged journal',r=>delete r.journal.staged],['extra journal',r=>r.journal.foreign=ref(path.resolve('tmp/foreign'))],['foreign intent',r=>r.journal.intent.path=path.resolve('tmp/foreign.json')],
])test('reject unsafe commit receipt: '+name,()=>{const x=receiptFixture();mutate(x.receipt);assert.throws(()=>validateCommitReceipt(x.receipt,x.revision,x.row));});
test('selection refuses missing plan/hash/rows',()=>{assert.throws(()=>makeReleaseSelection(hash('x'),hash('y'),[]));assert.throws(()=>makeReleaseSelection('bad',hash('y'),Array(56).fill({})));});

test('exclusive independent copies, idempotence, collision preflight, hardlink rejection',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout-prepare-test-')),root=path.join(base,'private'),a=path.join(root,'child/a.json'),b=path.join(root,'child/b.json');
 await writeIndependentFiles(root,[[a,Buffer.from('a')],[b,Buffer.from('b')]]);await writeIndependentFiles(root,[[a,Buffer.from('a')],[b,Buffer.from('b')]]);
 assert.equal((await fs.stat(a)).nlink,1);assert.equal((await readExactFile(root,a,hash('a'))).toString(),'a');
 const never=path.join(root,'never.json');await assert.rejects(()=>writeIndependentFiles(root,[[never,Buffer.from('new')],[a,Buffer.from('wrong')]]));await assert.rejects(()=>fs.access(never));assert.equal((await fs.readFile(a)).toString(),'a');
 const link=path.join(root,'hardlink');await fs.link(a,link);await assert.rejects(()=>readExactFile(root,a));await assert.rejects(()=>readExactFile(root,link));
});
test('safe parent junction allowed, named root or descendant junction rejected',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout-alias-test-')),realParent=path.join(base,'realParent'),aliasParent=path.join(base,'aliasParent');await fs.mkdir(realParent);await fs.symlink(realParent,aliasParent,process.platform==='win32'?'junction':'dir');
 const root=path.join(aliasParent,'physical');await writeIndependentFiles(root,[[path.join(root,'ok.json'),Buffer.from('ok')]]);assert.equal(await physicalRoot(root),path.join(await fs.realpath(realParent),'physical'));
 const aliasRoot=path.join(base,'aliasRoot');await fs.symlink(path.join(realParent,'physical'),aliasRoot,process.platform==='win32'?'junction':'dir');await assert.rejects(()=>physicalRoot(aliasRoot));
 const external=path.join(base,'external');await fs.mkdir(external);await fs.writeFile(path.join(external,'x'),Buffer.from('x'));await fs.symlink(external,path.join(root,'aliasChild'),process.platform==='win32'?'junction':'dir');await assert.rejects(()=>readExactFile(root,path.join(root,'aliasChild/x')));await assert.rejects(()=>writeIndependentFiles(root,[[path.join(root,'aliasChild/never'),Buffer.from('x')]]));await assert.rejects(()=>fs.access(path.join(external,'never')));
});
test('protected real roots cannot be reached through an alternate parent junction',async()=>{
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout-realrange-test-')),protectedParent=path.join(base,'protectedParent'),protectedRoot=path.join(protectedParent,'original'),alias=path.join(base,'alias');
 await fs.mkdir(protectedRoot,{recursive:true});await fs.symlink(protectedParent,alias,process.platform==='win32'?'junction':'dir');
 await assert.rejects(()=>assertDisjointRealOutput(path.join(alias,'original'),[protectedRoot]));
 await assert.rejects(()=>assertDisjointRealOutput(path.join(alias,'original/not-created-child'),[protectedRoot]));
 await assert.rejects(()=>assertDisjointRealOutput(alias,[protectedRoot]));
 assert.equal(await assertDisjointRealOutput(path.join(base,'safeSibling'),[protectedRoot]),path.join(await fs.realpath(base),'safeSibling'));
 await assert.rejects(()=>fs.access(path.join(protectedRoot,'not-created-child')));
});
test('output writer refuses public, old-pi, evidence roots and escaped/duplicate files',async()=>{
 for(const r of [PUBLIC_ROOT,OLD_ROOT,EVIDENCE_ROOT,path.join(PUBLIC_ROOT,'private')])await assert.rejects(()=>writeIndependentFiles(r,[[path.join(r,'never.json'),Buffer.from('x')]]));
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'physics-layout-range-test-')),root=path.join(base,'private');await assert.rejects(()=>writeIndependentFiles(root,[[path.join(base,'escaped'),Buffer.from('x')]]));
 const f=path.join(root,'dup');await assert.rejects(()=>writeIndependentFiles(root,[[f,Buffer.from('a')],[f,Buffer.from('b')]]));await assert.rejects(()=>fs.access(f));
});

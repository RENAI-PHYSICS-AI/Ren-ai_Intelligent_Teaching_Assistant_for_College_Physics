import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {constants} from 'node:fs';

// Integrate already-finalized bytes. No authoring, target writes, or source edits.
const workspace = process.cwd();
const base = path.join(workspace, 'tmp/physics_pptx_20261003');
const stage = path.join(workspace, 'output/pptx/大学物理32次课_含逐字稿_20261003_v2');
const qaFinal = path.join(base, 'qa_integrated');
const reviewsFinal = path.join(base, 'reviews_integrated');
const backup = path.join(base, 'before_scriptfix_integration');
const json = async file => JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/u, ''));
const hash = async file => crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
async function assertAbsent(file) {
  try { await fs.lstat(file); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  throw new Error(`Refusing existing integration destination: ${file}`);
}
const key = a => `${a.course}:${a.lessonNo}`;
const requireOk = (x, label) => {
  if (!Array.isArray(x.errors) || x.errors.length) throw new Error(`Errors or missing status: ${label}`);
};
const identityFields = ['course','lessonNo','title','directory','pptx','slideCount','sourceFont',
  'sourceMarkdownSha256','sourcePdfSha256','notesSourceSha256','nativeTextObjects','figureObjects','equationObjects'];
const plan = [
  {group:'a', course:'大学物理2', lessons:[1,4,8,10], proof:'reviews_scriptfix_a/visual_scriptfix_a.json'},
  {group:'b', course:'大学物理1', lessons:[5,6,7,8,10], proof:'qa_scriptfix_b/visual_scriptfix_b.json'},
  {group:'c', course:'大学物理1', lessons:[11,14,16], proof:'reviews_v2/visual_scriptfix_c.json'},
  {group:'d', course:'大学物理2', lessons:[11,12,15], proof:'qa_scriptfix_d/visual_scriptfix_d.json'},
];
const oldManifest = await json(path.join(stage, 'pptx_manifest.json'));
const oldProgress = await json(path.join(stage, 'pptx_manifest_progress.json'));
const oldManifestSha = await hash(path.join(stage, 'pptx_manifest.json'));
const oldProgressSha = await hash(path.join(stage, 'pptx_manifest_progress.json'));
if (JSON.stringify(oldProgress.artifacts) !== JSON.stringify(oldManifest.artifacts))
  throw new Error('Base manifest progress is stale');
const oldRender = await json(path.join(base, 'qa_v2/render_audit.json'));
const oldMap = new Map(oldManifest.artifacts.map(a => [key(a), a]));
if (oldMap.size !== 32 || oldManifest.artifacts.reduce((s,a) => s+a.slideCount,0) !== 935)
  throw new Error('Base must contain exactly 32 decks / 935 slides');
const replacements = new Map();
const renders = new Map();
const preparedReviews = [];
for (const p of plan) {
  const groupStage = path.join(workspace, `output/pptx/大学物理32次课_含逐字稿_20261003_scriptfix_${p.group}`);
  const groupQA = path.join(base, `qa_scriptfix_${p.group}`);
  const m = await json(path.join(groupStage, 'pptx_manifest.json'));
  const r = await json(path.join(groupQA, 'render_audit.json'));
  const v = await json(path.join(base, p.proof));
  requireOk(r, p.group); requireOk(v, `visual ${p.group}`);
  if (v.confirmation !== 'all-slides-opened-and-reviewed') throw new Error(`Unconfirmed review ${p.group}`);
  const expected = p.lessons.map(n => `${p.course}:${n}`).sort();
  for (const [label, records] of [['manifest',m.artifacts],['render',r.artifacts],['visual',v.coverage]])
    if (JSON.stringify(records.map(key).sort()) !== JSON.stringify(expected))
      throw new Error(`Wrong ${label} group coverage ${p.group}`);
  for (const a of m.artifacts) {
    const id = key(a), prior = oldMap.get(id);
    if (replacements.has(id) || !prior) throw new Error(`Invalid replacement ${id}`);
    for (const field of identityFields) if (JSON.stringify(a[field]) !== JSON.stringify(prior[field]))
      throw new Error(`Unrequested source or object change ${id}:${field}`);
    const sourceFile = path.resolve(groupStage, a.pptx);
    if (!sourceFile.startsWith(groupStage + path.sep) || await hash(sourceFile) !== a.pptxSha256)
      throw new Error(`Replacement PPTX changed ${id}`);
    const receipt = await json(a.validationReport), fallback = await json(a.fallbackReport);
    if (receipt.finalSha256 !== a.pptxSha256 || receipt.packageIntegrity.exitCode !== 0
        || receipt.presentationLayout.exitCode !== 0 || receipt.firstPartyImport.passed !== true
        || fallback.outputSha256 !== a.pptxSha256 || fallback.allPngVerified !== true)
      throw new Error(`Replacement not finalized ${id}`);
    const ra = r.artifacts.find(x => key(x) === id), va = v.coverage.find(x => key(x) === id);
    requireOk(ra,id); requireOk(va,id);
    if (ra.pptxSha256 !== a.pptxSha256 || va.pptxSha256 !== a.pptxSha256
        || ra.slideCount !== a.slideCount || va.slideCount !== a.slideCount
        || ra.pngs.length !== a.slideCount || JSON.stringify(ra.pngs) !== JSON.stringify(va.pngs))
      throw new Error(`Stale reviewed output ${id}`);
    for (const [i,png] of ra.pngs.entries())
      if (png.page !== i+1 || await hash(png.path) !== png.sha256) throw new Error(`Viewed PNG changed ${id}:${i+1}`);
    replacements.set(id, {artifact:a, sourceFile}); renders.set(id,ra);
  }
  preparedReviews.push({name:`visual_scriptfix_${p.group}.json`, data:v});
}
if (replacements.size !== 15 || [...replacements.values()].reduce((s,x) => s+x.artifact.slideCount,0) !== 438)
  throw new Error('Exactly 15 changed decks / 438 re-viewed slides required');
const stableIds = new Set([...oldMap.keys()].filter(id => !replacements.has(id)));
const stableSeen = new Set();
for (const name of ['visual_c1_01_08.json','visual_c1_09_12_13_15_stable.json',
  'visual_c2_01_08.json','visual_c2_09_16.json']) {
  const v = await json(path.join(base, 'reviews_v2', name)); requireOk(v,name);
  if (v.confirmation !== 'all-slides-opened-and-reviewed') throw new Error(`Unconfirmed stable ${name}`);
  const coverage = v.coverage.filter(x => stableIds.has(key(x)));
  for (const a of coverage) {
    const id=key(a), prior=oldMap.get(id), r=oldRender.artifacts.find(x => key(x) === id);
    requireOk(a,id); requireOk(r,id);
    if (stableSeen.has(id) || a.pptxSha256 !== prior.pptxSha256 || r.pptxSha256 !== prior.pptxSha256
        || a.slideCount !== prior.slideCount || r.slideCount !== prior.slideCount
        || a.pngs.length !== prior.slideCount || JSON.stringify(a.pngs) !== JSON.stringify(r.pngs))
      throw new Error(`Stable evidence stale or duplicate ${id}`);
    for (const [i,p] of a.pngs.entries())
      if (p.page !== i+1 || await hash(p.path) !== p.sha256) throw new Error(`Stable PNG changed ${id}:${p.page}`);
    stableSeen.add(id); renders.set(id,r);
  }
  preparedReviews.push({name:name.replace('.json','_filtered.json'), data:{...v, coverage,
    reviewedSlideCount:coverage.reduce((s,a) => s+a.slideCount,0),
    retainedBecause:'Final PPTX bytes and every actual-viewed PNG remain unchanged; replaced decks excluded.'}});
}
if (stableSeen.size !== 17 || renders.size !== 32) throw new Error('Stable coverage incomplete');
// Check every old byte before starting mechanical copies, and refuse repeat integration.
for (const destination of [backup, qaFinal, reviewsFinal, path.join(base,'scriptfix_integration_receipt.json')])
  await assertAbsent(destination);
for (const a of oldManifest.artifacts)
  if (await hash(path.join(stage,a.pptx)) !== a.pptxSha256) throw new Error(`Base changed ${key(a)}`);
if (await hash(path.join(stage,oldManifest.index.file)) !== oldManifest.index.sha256) throw new Error('Index changed');
if (process.argv.includes('--check')) {
  console.log(JSON.stringify({status:'integration-ready',changedDecks:15,reViewedSlides:438,
    unchangedDecks:17,unchangedReviewedSlides:497,totalDecks:32,totalSlides:935,targetUntouched:true}));
  process.exit(0);
}
await fs.mkdir(backup, {recursive:false});
await fs.copyFile(path.join(stage,'pptx_manifest.json'),path.join(backup,'pptx_manifest.json'),constants.COPYFILE_EXCL);
await fs.copyFile(path.join(stage,'pptx_manifest_progress.json'),path.join(backup,'pptx_manifest_progress.json'),constants.COPYFILE_EXCL);
if (await hash(path.join(backup,'pptx_manifest.json')) !== oldManifestSha
    || await hash(path.join(backup,'pptx_manifest_progress.json')) !== oldProgressSha)
  throw new Error('Manifest backup mismatch');
// Finish all recoverable backups before replacing any staged deck.
for (const id of replacements.keys()) {
  const old=oldMap.get(id), dest=path.join(stage,old.pptx), saved=path.join(backup,old.pptx);
  await fs.mkdir(path.dirname(saved),{recursive:true});
  await fs.copyFile(dest,saved,constants.COPYFILE_EXCL);
  if (await hash(saved) !== old.pptxSha256) throw new Error(`Backup failed ${id}`);
}
await fs.mkdir(qaFinal,{recursive:false}); await fs.mkdir(reviewsFinal,{recursive:false});
for (const [id,replacement] of replacements) {
  const dest = path.join(stage,oldMap.get(id).pptx);
  await fs.copyFile(replacement.sourceFile,dest);
  if (await hash(dest) !== replacement.artifact.pptxSha256) throw new Error(`Copy mismatch ${id}`);
}
const merged = {...oldManifest, artifacts:oldManifest.artifacts.map(a => replacements.get(key(a))?.artifact ?? a)};
for (const a of merged.artifacts)
  if (await hash(path.join(stage,a.pptx)) !== a.pptxSha256) throw new Error(`Final integrated byte mismatch ${key(a)}`);
await fs.writeFile(path.join(stage,'pptx_manifest.json'),JSON.stringify(merged,null,2)+'\n');
await fs.writeFile(path.join(stage,'pptx_manifest_progress.json'),JSON.stringify(merged,null,2)+'\n');
await fs.writeFile(path.join(qaFinal,'render_audit.json'),JSON.stringify({...oldRender,
  artifacts:merged.artifacts.map(a => renders.get(key(a))), errors:[]},null,2)+'\n',{flag:'wx'});
for (const r of preparedReviews)
  await fs.writeFile(path.join(reviewsFinal,r.name),JSON.stringify(r.data,null,2)+'\n',{flag:'wx'});
const receipt={status:'integrated-not-published',changedDecks:15,reViewedSlides:438,
  unchangedDecks:17,unchangedReviewedSlides:497,totalDecks:32,totalSlides:935,
  backup,qaFinal,reviewsFinal,targetUntouched:true,errors:[]};
await fs.writeFile(path.join(base,'scriptfix_integration_receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(receipt));

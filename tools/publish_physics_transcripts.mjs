import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const [mode, sourceRoot, targetRoot, baselineFile, qaRoot, reviewDir] = process.argv.slice(2);
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
async function inventory(root) {
  const found = [];
  async function walk(dir) {
    for (const item of await fs.readdir(dir, {withFileTypes:true})) {
      const full = path.join(dir,item.name);
      if (item.isDirectory()) await walk(full);
      else if(item.isFile()) found.push({relative:path.relative(root,full),sha256:sha(await fs.readFile(full))});
    }
  }
  await walk(root);
  return found.sort((a,b)=>a.relative.localeCompare(b.relative));
}
if (mode === 'snapshot') {
  if (!targetRoot || !baselineFile) throw new Error('snapshot needs placeholder source, target, baseline');
  const files = await inventory(targetRoot);
  if (files.some(x => /(?:^|[\\/])逐字稿\.(md|pdf)$/.test(x.relative))) throw new Error('Existing transcripts require conflict review');
  await fs.writeFile(baselineFile,JSON.stringify({targetRoot:path.resolve(targetRoot),files},null,2)+'\n');
  console.log(JSON.stringify({baselineFiles:files.length}));
} else if (mode === 'publish') {
  const baseline = JSON.parse(await fs.readFile(baselineFile,'utf8'));
  if (path.resolve(targetRoot) !== baseline.targetRoot) throw new Error('Target changed');
  const before = await inventory(targetRoot);
  if (JSON.stringify(before) !== JSON.stringify(baseline.files)) throw new Error('Existing target files changed while authoring');
  const manifest = JSON.parse(await fs.readFile(path.join(sourceRoot,'transcript_manifest.json'),'utf8'));
  if (manifest.artifacts.length !== 32 || manifest.artifacts.reduce((s,x)=>s+x.sourcePages,0) !== 935) throw new Error('Missing transcripts');
  const audit = JSON.parse(await fs.readFile(path.join(qaRoot,'render_audit.json'),'utf8'));
  if (audit.artifacts.length !== 32 || audit.errors.length) throw new Error('Render audit incomplete');
  const reviews = [];
  for (const name of await fs.readdir(reviewDir)) {
    if (/^visual_.*\.json$/.test(name)) reviews.push(JSON.parse(await fs.readFile(path.join(reviewDir,name),'utf8')));
  }
  const reviewed = new Map();
  for (const review of reviews) {
    if (review.errors.length || review.confirmation !== 'all-contact-sheets-opened-and-reviewed') throw new Error('Unconfirmed visual review');
    for (const lesson of review.coverage) reviewed.set(`${lesson.course}:${lesson.lessonNo}`,lesson);
  }
  const outputs = [];
  for (const artifact of manifest.artifacts) {
    const key = `${artifact.course}:${artifact.lessonNo}`;
    const pageAudit = audit.artifacts.find(x => `${x.course}:${x.lessonNo}` === key);
    const review = reviewed.get(key);
    if (!review || review.pngs.length !== artifact.pdfPages || review.pdfPages !== artifact.pdfPages) throw new Error(`Missing visual coverage ${key}`);
    for (let p=0;p<review.pngs.length;p++) {
      if (review.pngs[p].sha256 !== pageAudit.pngs[p].sha256 || sha(await fs.readFile(pageAudit.pngs[p].path)) !== pageAudit.pngs[p].sha256) throw new Error(`Stale rendered evidence ${key}`);
    }
    for (const [filename, expected] of [['逐字稿.md',artifact.markdownSha256],['逐字稿.pdf',artifact.pdfSha256]]) {
      const relative = path.join(artifact.course,artifact.folder,filename);
      const file = path.join(sourceRoot,relative);
      if (sha(await fs.readFile(file)) !== expected) throw new Error('Staging hash changed');
      outputs.push({relative,sha256:expected});
    }
  }
  const index = '教师逐字稿索引.md';
  outputs.push({relative:index,sha256:sha(await fs.readFile(path.join(sourceRoot,index)))});
  for (const output of outputs) {
    const destination = path.join(targetRoot,output.relative);
    try { await fs.access(destination); throw new Error(`Existing output conflict: ${destination}`); }
    catch(error) { if(error.code !== 'ENOENT') throw error; }
  }
  for (const output of outputs) await fs.copyFile(path.join(sourceRoot,output.relative),path.join(targetRoot,output.relative));
  for (const output of outputs) if (sha(await fs.readFile(path.join(targetRoot,output.relative))) !== output.sha256) throw new Error('Published hash mismatch');
  for (const old of baseline.files) if (sha(await fs.readFile(path.join(targetRoot,old.relative))) !== old.sha256) throw new Error('Original artifact modified');
  const after = await inventory(targetRoot);
  if (after.length !== baseline.files.length+65) throw new Error('Unexpected output count');
  await fs.writeFile(path.join(reviewDir,'publish_receipt.json'),JSON.stringify({targetRoot,addedFiles:65,unchangedOriginalFiles:baseline.files.length,
     transcriptCount:32,sourcePageCount:935,pdfPageCount:manifest.artifacts.reduce((s,x)=>s+x.pdfPages,0),outputs,errors:[]},null,2)+'\n');
  console.log(JSON.stringify({publishedTranscripts:32,addedFiles:65,originalsUnchanged:baseline.files.length}));
} else throw new Error('Use snapshot or publish');

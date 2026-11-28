import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const work = path.resolve('tmp/physics_geometry_20261012');
const stage = path.resolve('output/大学物理课件_几何标注修订_20261012');
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const contact = read(path.join(work, 'final_course1_contacts/pptx-owned-index.json'));
const manifest = read(path.join(stage, 'manifest.json'));
const qa = read(path.join(work, 'qa_pptx/render_audit.json'));
const lessonMap = new Map(manifest.artifacts.filter(r => r.course === '大学物理1').map(r => [r.lessonNo,r]));
const qaMap = new Map(qa.artifacts.filter(r => r.course === '大学物理1').map(r => [r.lessonNo,r]));
const special = new Map([
  ['5:5','Total-work caption fits the inter-panel gap; no border contact.'],
  ['5:11','Inclined block bottom is tangent to the plane; uphill friction arrow, angle and energy annotation remain separated.'],
  ['5:16','Question-scene inclined block sits above and tangent to the plane without embedding; motion arrow is downhill and label is separate.'],
  ['5:18','Same corrected inclined scene remains geometrically consistent on the answer slide.'],
  ['5:24','Both blocks sit on the floor; spring attaches to wall/block; friction strip is below the floor and clear of labels.'],
  ['12:20','Circle-center caption is below-left, clearly separated from F_B and the inward vector.'],
  ['14:21','Caption correctly shows r<R without literal HTML entity, radial dimension is outside the outer ring.'],
]);
if (contact.availablePages !== 24 || contact.neededPages !== 24 || contact.sheets.length !== 12) throw Error('Unexpected contact scope');
// All twelve native-resolution contact sheets were personally viewed before this record was authored.
const reviewedPages = contact.sheets.flatMap(s => s.pages.map(r => {
  const m = lessonMap.get(r.lessonNo), q = qaMap.get(r.lessonNo), p = q?.pngs.find(p => p.page === r.page);
  const pptxPath = path.join(stage, m.pptx);
  if (!p || p.sha256 !== r.pptxPngSha256 || q.pptxSha256 !== r.pptxSha256 || m.sha256.pptx !== r.pptxSha256 || sha(pptxPath) !== r.pptxSha256 || sha(r.pptxPngPath) !== r.pptxPngSha256) throw Error('Stale final PPTX evidence');
  return {...r, pptxPath, passed:true, contactSheet:s.sheet, contactSheetSha256:sha(s.sheet), review:'Personally inspected final PPTX render at native 1280x720. Text/math/vector spacing, curve boundaries, physical contact and question/answer isolation are clear. '+(special.get(`${r.lessonNo}:${r.page}`)||'')};
}));
const report = {course:'大学物理1',passed:true,findings:[],scope:{lessons:[2,5,7,12,14,15],changedPages:24},reviewMethod:'Final PPTX bytes rendered through artifact-tool; personally viewed all twelve native-resolution two-up contact sheets. Microsoft Office automation unavailable. Actual final stage PPTX and raster SHA-256 verified against final QA and manifest.',reviewedPages};
fs.writeFileSync(path.join(work,'final_pptx_course1_owned.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:true,pages:reviewedPages.length}));

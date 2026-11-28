import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const work = path.resolve('tmp/physics_geometry_20261012');
const read = n => JSON.parse(fs.readFileSync(path.join(work, n), 'utf8'));
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const key = r => `${r.lessonNo}:${r.page}`;
const qa = read('qa_pdf/render_audit.json');
const old = new Map(read('final_pdf_course1_initial_review.json').reviewedPages.map(r => [key(r),r]));
const reviews = new Map([
  ['5:5', 'Personally re-viewed the final Poppler page at native 1280x720. Total-work caption fits between both panel borders with visible margin; body/floor contact and force labels remain clear.'],
  ['12:20', 'Personally re-viewed the final Poppler page at native 1280x720. Circle-center caption is below-left of the center, fully separated from the inward magnetic-force vector and its math label; orbit geometry is unchanged.'],
  ['14:21', 'Personally re-viewed the final Poppler page at native 1280x720. Caption now correctly displays r<R without a literal HTML entity; ring, radial dimension and all labels remain clear.'],
]);
const rows = qa.artifacts.filter(r => r.course === '大学物理1');
let unchanged = 0;
for (const r of rows) {
  if (sha(r.pdfPath) !== r.pdfSha256 || sha(r.pngPath) !== r.pngSha256) throw Error('Stale final PDF evidence ' + key(r));
  if (!reviews.has(key(r))) {
    if (old.get(key(r))?.pdfPngSha256 !== r.pngSha256) throw Error('Unexpected changed PDF page ' + key(r));
    unchanged++;
  }
}
if (rows.length !== 80 || unchanged !== 77) throw Error('Wrong scope');
const reviewedPages = rows.filter(r => reviews.has(key(r))).map(r => ({
  lessonNo: r.lessonNo, page: r.page, passed: true,
  pdfPath: r.pdfPath, pdfSha256: r.pdfSha256,
  pdfPngPath: r.pngPath, pdfPngSha256: r.pngSha256,
  review: reviews.get(key(r)),
}));
const report = {course:'大学物理1',passed:true,findings:[],reviewedPages,verification:{unchangedPriorReviewedPngHashes:unchanged,actualCurrentFinalPdfAndPngHashesVerified:true}};
fs.writeFileSync(path.join(work,'final_pdf_course1_revised_review.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:true,revisedPages:reviewedPages.length,unchangedReviewedPages:unchanged}));

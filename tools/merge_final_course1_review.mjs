import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// This only combines completed visual-review evidence. It never renders or edits artifacts.
const work = path.resolve('tmp/physics_geometry_20261012');
const read = name => JSON.parse(fs.readFileSync(path.join(work, name), 'utf8'));
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const key = r => `${r.lessonNo}:${r.page}`;
const initial = read('final_pdf_course1_initial_review.json');
const pdfQa = read('qa_pdf/render_audit.json');
const parallel = read('final_pptx_course1_parallel.json');
const owned = read('final_pptx_course1_owned.json');
const revisedPdf = read('final_pdf_course1_revised_review.json');
const finalPptxQa = read('qa_pptx/render_audit.json');
const stage = path.resolve('output/大学物理课件_几何标注修订_20261012');
const manifest = JSON.parse(fs.readFileSync(path.join(stage,'manifest.json'),'utf8'));
const manifestMap = new Map(manifest.artifacts.filter(r => r.course === '大学物理1').map(r => [r.lessonNo,r]));
const pptQaMap = new Map(finalPptxQa.artifacts.filter(r => r.course === '大学物理1').map(r => [r.lessonNo,r]));
if (!parallel.passed || !owned.passed || !revisedPdf.passed) throw Error('Incomplete visual review');
const pdfMap = new Map(pdfQa.artifacts.filter(r => r.course === '大学物理1').map(r => [key(r), r]));
const pptRows = [...parallel.reviewedPages, ...owned.reviewedPages];
const pptMap = new Map(pptRows.map(r => [key(r), r]));
const revisedMap = new Map(revisedPdf.reviewedPages.map(r => [key(r), r]));
if (initial.reviewedPages.length !== 80 || pdfMap.size !== 80 || pptRows.length !== 80 || pptMap.size !== 80 || revisedMap.size !== 3) {
  throw Error(`Wrong scope: ${initial.reviewedPages.length}/${pdfMap.size}/${pptRows.length}/${pptMap.size}/${revisedMap.size}`);
}
const checkedSha = new Map();
function verify(file, expected) {
  if (!file || !expected) throw Error('Missing evidence path/hash');
  if (!checkedSha.has(file)) checkedSha.set(file, sha(file));
  if (checkedSha.get(file) !== expected) throw Error('Stale evidence: ' + file);
}
const reviewedPages = initial.reviewedPages.map(old => {
  const id = key(old), pdf = pdfMap.get(id), ppt = pptMap.get(id), revised = revisedMap.get(id);
  if (!pdf || !ppt || !ppt.passed) throw Error('Missing page: ' + id);
  verify(pdf.pdfPath, pdf.pdfSha256);
  verify(pdf.pngPath, pdf.pngSha256);
  verify(ppt.pptxPath, ppt.pptxSha256);
  verify(ppt.pptxPngPath, ppt.pptxPngSha256);
  const m = manifestMap.get(old.lessonNo), q = pptQaMap.get(old.lessonNo), png = q?.pngs.find(p => p.page === old.page);
  const finalPptxPath = path.join(stage,m.pptx);
  if (!png || q.pptxSha256 !== ppt.pptxSha256 || m.sha256.pptx !== ppt.pptxSha256 || png.sha256 !== ppt.pptxPngSha256) throw Error('Final QA / manifest mismatch: '+id);
  verify(finalPptxPath,ppt.pptxSha256);
  verify(png.path,png.sha256);
  if (revised) {
    if (!revised.passed || revised.pdfSha256 !== pdf.pdfSha256 || revised.pdfPngSha256 !== pdf.pngSha256) throw Error('Stale revised PDF review: ' + id);
  } else if (!old.pdfVisuallyReviewed || !old.pdfPassed || old.pdfPngSha256 !== pdf.pngSha256) {
    throw Error('Non-revised page changed after visual review: ' + id);
  }
  return {
    lessonNo: old.lessonNo, page: old.page, passed: true,
    pptxPath: finalPptxPath, pptxSha256: ppt.pptxSha256,
    pptxPngPath: png.path, pptxPngSha256: ppt.pptxPngSha256,
    pdfPath: pdf.pdfPath, pdfSha256: pdf.pdfSha256,
    pdfPngPath: pdf.pngPath, pdfPngSha256: pdf.pngSha256,
    pdfReviewEvidence: revised ? 'Final revised PDF page personally viewed after rerender.' : 'Personally viewed PDF page; final rerender PNG is SHA-256 identical to reviewed raster.',
    pptxReviewer: owned.reviewedPages.some(r => key(r) === id) ? 'geometry_c2_audit' : 'geometry_c1_audit',
    ...(revised ? {pdfRevisionReview: revised.review} : {}),
  };
});
const out = {
  course: '大学物理1', passed: true, findings: [],
  scope: {changedPages: 80, pdfPagesVisuallyReviewed: 80, pptxPagesVisuallyReviewed: 80, finalPdfRevisedPagesRechecked: 3, ownPptxPages: 24, parallelPptxPages: 56},
  reviewMethod: 'Every changed PDF and PPTX page actually viewed. PDF rendered from final merged files with Poppler. PPTX imported from the final file bytes by artifact-tool; Microsoft Office automation unavailable. Unchanged PDF rerenders retain exact SHA-256 raster evidence; three revised PDF pages reviewed again.',
  reviewedPages,
  sources: ['final_pdf_course1_initial_review.json', 'final_pdf_course1_revised_review.json', 'final_pptx_course1_parallel.json', 'final_pptx_course1_owned.json', 'qa_pdf/render_audit.json', 'qa_pptx/render_audit.json'],
  verification: {allFinalArtifactAndPngHashesChecked: true, distinctEvidenceFilesVerified: checkedSha.size},
};
fs.writeFileSync(path.join(work, 'final_visual_course1.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({passed: out.passed, pages: reviewedPages.length, filesVerified: checkedSha.size}));

import fs from 'node:fs';
import path from 'node:path';
const work=path.resolve('tmp/physics_geometry_20261012');
const index=JSON.parse(fs.readFileSync(path.join(work,'final_course1_contacts/index.json'),'utf8'));
const findings=[{lessonNo:5,page:5,issue:'Total-work label touches both panel borders.',resolution:'Fixed original SVG font size 44 to 32 and confirmed full-size raster; needs final PDF rerender.'},{lessonNo:12,page:20,issue:'Circle-center caption intersects F_B math glyph.',resolution:'Fixed original SVG caption placement and confirmed full-size raster; needs final PDF rerender.'},{lessonNo:14,page:21,issue:'Caption displays HTML entity r&lt;R literally.',resolution:'Root/pipeline preparing one-caption Markdown correction; needs final PDF rerender.'}];
const records=index.sheets.flatMap(s=>s.pages.map(r=>({...r,pdfContactSheet:s.sheet,pdfVisuallyReviewed:true,pdfPassed:!findings.some(f=>f.lessonNo===r.lessonNo&&f.page===r.page),pdfReview:'Personally inspected the complete actual Poppler-rendered PDF page, label/vector/curve spacing, physical support and question/answer isolation.'})));
fs.writeFileSync(path.join(work,'final_pdf_course1_initial_review.json'),JSON.stringify({course:'大学物理1',scope:'All 80 changed PDF pages, before last two geometry refinements and one caption correction.',passed:false,findings,reviewedPages:records},null,2)+'\n');
console.log(JSON.stringify({reviewedPages:records.length,findings:findings.length}));

#!/usr/bin/env node
// Default preflight is read-only. --complete requires real human approvals and
// writes only the private, frozen publication audit report.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {captionDisplayFix,isCaptionLesson,correctedCaptionBlock,correctedCaptionHtml} from './physics_caption_display_allowlist.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),complete=args.includes('--complete');
if(args.some(a=>a!=='--complete'))throw new Error('Only --complete is supported');
const work=path.join(root,'tmp/physics_geometry_20261012'),oldWork=path.join(root,'tmp/physics_scene_20261012');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),slash=s=>s.replaceAll('\\','/'),key=a=>`${a.course}:${a.lessonNo}`;
const evidenceFiles={};
const read=async file=>{const bytes=await fs.readFile(file);evidenceFiles[path.resolve(file)]=sha(bytes);return bytes;};
const json=async file=>JSON.parse((await read(file)).toString('utf8').replace(/^\uFEFF/u,''));
const hash=async file=>sha(await fs.readFile(file));
const report={schemaVersion:'physics-geometry-audit.v1',mode:complete?'complete':'preflight',auditedAt:new Date().toISOString(),passed:false,errors:[],warnings:[],checks:{},limitations:['The final PPTX renderer is artifact-tool import, not an unperformed native Microsoft PowerPoint inspection.','A candidate intersection is not an error by itself. Only the actual recorded human asset and final-page reviews are accepted.']};
const check=(condition,code,context={})=>{if(!condition)report.errors.push({code,...context});return !!condition;};
function contained(base,relative){if(typeof relative!=='string'||path.isAbsolute(relative))throw new Error('Expected relative file path');const file=path.resolve(base,relative),r=path.relative(base,file);if(!r||r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))throw new Error('Escaping staged file path');return file;}
async function snapshot(dir){const result={},top=await fs.lstat(dir);if(top.isSymbolicLink()||!top.isDirectory())throw new Error('Linked/non-directory snapshot root');async function visit(d){for(const entry of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,entry.name);if(entry.isSymbolicLink())throw new Error('Linked snapshot entry');if(entry.isDirectory())await visit(f);else if(entry.isFile())result[slash(path.relative(dir,f))]=await hash(f);else throw new Error('Unsupported snapshot entry');}}await visit(dir);return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)));}
const diff=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);
function map(rows,label){const result=new Map();check(Array.isArray(rows),'missing-array',{label});for(const row of rows??[]){const id=key(row);check(!result.has(id),'duplicate-lesson',{label,id});result.set(id,row);}return result;}
const equalJson=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function png(file,digest,label){const b=await read(file),valid=b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));check(valid&&sha(b)===digest,'png-hash',{label,file});return valid?[b.readUInt32BE(16),b.readUInt32BE(20)]:null;}
const dataURI=(file,bytes)=>`data:${/\.png$/i.test(file)?'image/png':'image/svg+xml'};base64,${bytes.toString('base64')}`;
// Positioning attributes may change; the authored visible labels and formula
// sources must not. Strip only inner markup so moving a tspan is not a text edit.
function svgSemantics(bytes){const source=bytes.toString('utf8');return {text:[...source.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m=>m[1].replace(/<[^>]*>/g,'')),math:[...source.matchAll(/\bdata-math-tex\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m=>m[1]??m[2])};}

try{
  const plan=await json(path.join(work,'revision_plan.json')),baseline=await json(path.join(work,'target_baseline.json'));
  const target=path.resolve(plan.target),stage=path.resolve(plan.stage);
  report.target=target;report.stage=stage;
  check(target===path.resolve('D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new')&&stage===path.join(root,'output/大学物理课件_几何标注修订_20261012')&&path.resolve(baseline.target)===target,'exact-roots');
  check(Object.keys(baseline.files).length===753&&plan.baselineFiles===753,'baseline-753-files');
  const beforeTarget=await snapshot(target),beforeStage=await snapshot(stage);
  check(diff(baseline.files,beforeTarget).length===0,'target-baseline-conflict',{files:diff(baseline.files,beforeTarget)});
  check(Object.keys(beforeStage).length===753&&Object.keys(baseline.files).every(f=>f in beforeStage),'unchanged-file-set');
  const manifestFile=path.join(stage,'manifest.json'),manifest=await json(manifestFile),oldManifest=await json(path.join(target,'manifest.json'));
  const artifacts=map(manifest.artifacts,'stage manifest'),oldArtifacts=map(oldManifest.artifacts,'published manifest');
  const expectedKeys=new Set(['大学物理1','大学物理2'].flatMap(course=>Array.from({length:16},(_,i)=>`${course}:${i+1}`)));
  check(artifacts.size===32&&[...expectedKeys].every(k=>artifacts.has(k)),'lesson-grid');
  check(manifest.totalSlides===967&&manifest.artifacts.reduce((n,a)=>n+a.slideCount,0)===967,'967-slide-coverage');
  const updates=map(plan.updates,'revision plan'),modifiedAssets=new Map(),modifiedPages=new Set();
  for(const u of plan.updates??[]){
    const a=artifacts.get(key(u));check(Boolean(a)&&u.directory===a?.directory,'planned-directory',{id:key(u)});
    check(Array.isArray(u.pages)&&u.pages.length>0&&new Set(u.pages).size===u.pages.length,'unique-planned-pages',{id:key(u)});
    for(const n of u.pages??[]){check(Number.isInteger(n)&&n>=1&&n<=a?.slideCount,'planned-page-range',{id:key(u),page:n});modifiedPages.add(`${key(u)}:${n}`);}
    check(Array.isArray(u.files)&&u.files.length>0,'planned-asset-files',{id:key(u)});
    for(const file of u.files??[]){if(modifiedAssets.has(file.file))check(equalJson(modifiedAssets.get(file.file),file),'consistent-cross-lesson-asset',{file:file.file});modifiedAssets.set(file.file,file);}
  }
  check(updates.size>0&&updates.size<=32&&plan.changedPages===modifiedPages.size&&plan.changedAssets===modifiedAssets.size,'revision-plan-counts');
  const allAssets=new Map(),assetPlacements=new Map();let markdownPreserved=0,transcriptsPreserved=0,timingPreserved=0;
  for(const [id,a]of artifacts){
    const old=oldArtifacts.get(id);if(!old)continue;
    const md=await read(contained(stage,a.markdown));
    if(check(sha(md)===baseline.files[slash(a.markdown)]&&sha(md)===a.sha256.markdown,'markdown-byte-preservation',{id}))markdownPreserved++;
    check(a.slideCount===old.slideCount&&equalJson(a.pageRoles,old.pageRoles),'page-order-and-answer-roles-preserved',{id});
    const t=a.transcript;let teacherExact=!!t;
    for(const relative of [t?.markdown,t?.pdf].filter(Boolean)){const b=await read(contained(stage,relative));teacherExact=teacherExact&&sha(b)===baseline.files[slash(relative)];}
    if(check(teacherExact,'teacher-transcript-byte-preservation',{id}))transcriptsPreserved++;
    if(check(a.durationMinutes===90&&a.slideTimings.reduce((n,t)=>n+t.minutes,0)===90&&equalJson(a.slideTimings,old.slideTimings),'ninety-minute-timing-preservation',{id}))timingPreserved++;
    for(const kind of ['pdf','pptx']){const relative=a[kind],b=await read(contained(stage,relative));check(sha(b)===a.sha256[kind]&&b.length===a.bytes[kind],'final-artifact-manifest-hash',{id,kind});if(!updates.has(id))check(sha(b)===baseline.files[slash(relative)],'unmodified-lesson-artifact-preserved',{id,kind});}
    const uses=[];
    for(const visual of a.visuals??[]){
      const b=await read(contained(stage,visual.file));check(sha(b)===visual.sha256&&b.length===visual.bytes,'visual-manifest-hash',{id,page:visual.slide,file:visual.file});
      if(allAssets.has(visual.file))check(allAssets.get(visual.file).sha256===sha(b),'shared-asset-hash',{file:visual.file});
      else allAssets.set(visual.file,{file:visual.file,sha256:sha(b),bytes:b,baselineSha256:baseline.files[slash(visual.file)]});
      if(!assetPlacements.has(visual.file))assetPlacements.set(visual.file,[]);assetPlacements.get(visual.file).push({course:a.course,lessonNo:a.lessonNo,page:visual.slide});
      if(modifiedAssets.has(visual.file))uses.push(visual.slide);
    }
    const planned=updates.get(id)?.pages??[];check(equalJson([...new Set(uses)].sort((a,b)=>a-b),[...planned].sort((a,b)=>a-b)),'actual-changed-placements-match-plan',{id});
  }
  check(allAssets.size===550&&[...allAssets.keys()].filter(f=>f.endsWith('.svg')).length===523,'exact-550-asset-scope');
  let changedSvgSemantics=0,svgSemanticsPassed=true;
  for(const [file,asset]of allAssets){const changed=asset.sha256!==asset.baselineSha256,planned=modifiedAssets.get(file);check(changed===!!planned,'asset-change-plan-scope',{file});if(planned)check(planned.sha256===asset.sha256&&planned.bytes===asset.bytes.length,'asset-change-plan-hash',{file});
    if(changed&&file.endsWith('.svg')){const original=await read(contained(target,file));if(!check(equalJson(svgSemantics(original),svgSemantics(asset.bytes)),'svg-visible-text-and-formula-sources-preserved',{file}))svgSemanticsPassed=false;changedSvgSemantics++;}
  }
  Object.assign(report.checks,{lessons:artifacts.size,slides:manifest.totalSlides,changedPages:modifiedPages.size,changedAssets:modifiedAssets.size,changedPptxDecks:updates.size,sourceMarkdownLessonsPreserved:markdownPreserved,transcriptLessonsPreserved:transcriptsPreserved,preservedTimingLessons:timingPreserved,changedSvgSemanticsChecked:changedSvgSemantics,svgTextAndMathSourcesPreserved:svgSemanticsPassed});

  // Strict source layout comparison is structural, not a regeneration heuristic.
  const syncFile=path.join(work,'geometry_sync/sync_receipt.json'),sync=await json(syncFile),syncArtifacts=map(sync.artifacts,'geometry sync receipt');
  check(path.resolve(sync.stage)===stage&&path.resolve(sync.target)===target&&syncArtifacts.size===updates.size,'sync-receipt-roots-and-coverage');
  check(sync.captionFixes?.length===1,'single-approved-caption-display-repair');
  let layoutCount=0,captionFixesChecked=0,layoutFailuresBefore=report.errors.length;
  for(const [id,a]of artifacts){
    const oldDir=path.join(oldWork,'source_layout',a.directory),dir=path.join(work,'source_layout',a.directory);
    const oldLayoutBytes=await read(path.join(oldDir,'layout.json')),oldLayout=JSON.parse(oldLayoutBytes),layoutBytes=await read(path.join(dir,'layout.json')),layout=JSON.parse(layoutBytes);
    const oldHtml=await read(path.join(oldDir,'source.html')),html=await read(path.join(dir,'source.html'));
    check(sha(oldHtml)===oldLayout.sourceHtmlSha256&&sha(html)===layout.sourceHtmlSha256,'source-html-hash',{id});
    const expected=structuredClone(oldLayout);let expectedHtml=oldHtml.toString('utf8');
    const lessonChanges=new Set(a.visuals.filter(v=>modifiedAssets.has(v.file)).map(v=>v.file));
    for(const visual of a.visuals){
      const before=await read(contained(target,visual.file)),asset=allAssets.get(visual.file),oldURI=dataURI(visual.file,before),newURI=dataURI(visual.file,asset.bytes);
      const originals=expected.pages[visual.slide-1]?.images.filter(i=>i.kind==='diagram'&&i.dataURI===oldURI)??[];
      check(originals.length===1,'layout-original-raw-asset-match',{id,page:visual.slide,file:visual.file});
      if(originals.length===1&&modifiedAssets.has(visual.file))originals[0].dataURI=newURI;
    }
    for(const file of lessonChanges){const before=await read(contained(target,file)),oldURI=dataURI(file,before),newURI=dataURI(file,allAssets.get(file).bytes);expectedHtml=expectedHtml.split(`src="${oldURI}"`).join(`src="${newURI}"`);}
    if(isCaptionLesson(a)){
      const f=captionDisplayFix,index=expected.pages[f.page-1].textBlocks.findIndex(t=>t.id===f.blockId),beforeBlock=expected.pages[f.page-1].textBlocks[index],afterBlock=correctedCaptionBlock(beforeBlock),proof=sync.captionFixes?.[0],record=syncArtifacts.get(id);
      expected.pages[f.page-1].textBlocks[index]=afterBlock;expectedHtml=correctedCaptionHtml(expectedHtml);
      check(!!proof&&Object.entries(f).every(([k,v])=>proof[k]===v)&&proof.beforeBlockSha256===sha(JSON.stringify(beforeBlock))&&proof.afterBlockSha256===sha(JSON.stringify(afterBlock))&&proof.sourceMarkdownSha256===a.sha256.markdown&&proof.beforeHtmlSha256===sha(oldHtml)&&proof.afterHtmlSha256===sha(html)&&proof.afterPdfSha256===a.sha256.pdf&&proof.baselineLayoutPath===record?.baselineLayoutPath&&modifiedPages.has(`${id}:${f.page}`),'approved-caption-exact-provenance',{id,page:f.page});captionFixesChecked++;
      const domBefore=proof?.domGeometry?.before,domAfter=proof?.domGeometry?.after;
      check(domBefore?.length===2&&domAfter?.length===2&&equalJson(domBefore.map(r=>r.tag).sort(),['FIGURE','SPAN'])&&domBefore.every((r,i)=>r.text===f.beforeText&&domAfter[i].tag===r.tag&&domAfter[i].text===f.afterText&&equalJson(r.box,domAfter[i].box)),'approved-caption-dom-geometry-exact',{id,page:f.page});
    }
    check(expectedHtml===html.toString('utf8'),'source-html-only-asset-uri-and-approved-caption-changes',{id});
    if(updates.has(id)){
      expected.sourceHtmlSha256=sha(html);expected.sourcePdfSha256=a.sha256.pdf;
      if(expected.lineBreakCapture)expected.lineBreakCapture.sourceHtmlSha256=sha(html);
      const record=syncArtifacts.get(id),privateLayout=await read(record?.baselineLayoutPath??path.join(work,'missing'));
      check(record.beforeHtmlSha256===sha(oldHtml)&&record.afterHtmlSha256===sha(html)&&record.beforePdfSha256===baseline.files[slash(a.pdf)]&&record.afterPdfSha256===a.sha256.pdf&&record.sourceMarkdownSha256===a.sha256.markdown&&equalJson(record.pages,updates.get(id).pages),'sync-lesson-provenance',{id});
      check(sha(privateLayout)===sha(oldLayoutBytes),'sync-original-layout-exact',{id});
      check(sha(await read(record.baselinePdfPath))===baseline.files[slash(a.pdf)],'sync-original-pdf-exact',{id});
      const pageRecords=new Map((record.pageReceipts??[]).map(r=>[r.page,r]));check(pageRecords.size===updates.get(id).pages.length,'sync-isolated-page-coverage',{id});
      for(const n of updates.get(id).pages){const r=pageRecords.get(n);check(!!r,'sync-page-receipt',{id,page:n});if(!r)continue;
        check(sha(await read(r.pdfPath))===r.pdfSha256,'sync-isolated-pdf-hash',{id,page:n});
        check(equalJson(await png(r.pngPath,r.pngSha256,`${id}:${n}`),[1280,720]),'sync-reference-png-size',{id,page:n});
        check((r.frozen??[]).every(f=>Math.abs(f.figureHeight-f.figureAfter)<=.1&&Math.abs(f.frameHeight-f.frameAfter)<=.1),'sync-print-frame-stable',{id,page:n});
        check(sha(await read(path.join(dir,layout.pages[n-1].referenceFile)))===r.pngSha256,'updated-source-reference-bound',{id,page:n});
      }
    }
    check(equalJson(expected,layout),'strict-layout-only-allowed-datauri-provenance-change',{id});
    check(layout.sourceMarkdownSha256===a.sha256.markdown&&layout.sourceFont==='Microsoft YaHei'&&layout.width===1280&&layout.height===720,'source-layout-invariants',{id});
    for(const p of layout.pages){
      const old=oldLayout.pages[p.page-1];check(sha(await read(path.join(dir,p.backgroundFile)))===sha(await read(path.join(oldDir,old.backgroundFile))),'background-byte-preservation',{id,page:p.page});
      if(!modifiedPages.has(`${id}:${p.page}`))check(sha(await read(path.join(dir,p.referenceFile)))===sha(await read(path.join(oldDir,old.referenceFile))),'unmodified-reference-byte-preservation',{id,page:p.page});
      for(const t of p.textBlocks)check(Array.isArray(t.sourceLines)&&t.sourceLines.join('')===t.sourceText,'preserved-source-soft-wrap',{id,page:p.page,block:t.id});
    }
    layoutCount++;
  }
  report.checks.sourceLayoutGeometryPreserved=layoutCount===32&&report.errors.length===layoutFailuresBefore;
  report.checks.captionDisplayFixesChecked=captionFixesChecked;

  if(complete){
    const initialFile=path.join(work,'svg_label_candidates.json'),initial=await json(initialFile),initialCandidates=new Map();
    for(const asset of initial.candidates??[])for(let i=0;i<asset.candidates.length;i++)initialCandidates.set(`${asset.file}#${i}`,asset.candidates[i]);
    check(initial.scannedFiles===523&&initialCandidates.size===133,'initial-candidate-scope');
    const coverage=new Map(),reviewedCandidates=new Set();
    const ellipseStart=report.errors.length;let ellipseCourses=0,ellipseReviews=0;
    for(const course of ['大学物理1','大学物理2']){
      const qa=await json(path.join(work,course==='大学物理1'?'audit_course1.json':'audit_course2.json'));
      check(qa.course===course&&qa.passed===true,'asset-human-review-complete',{course});
      if(qa.verification?.afterRasterReview)check(qa.verification.afterRasterReview==='passed','changed-asset-raster-review-complete',{course});
      for(const row of qa.assetCoverage??[]){
        const asset=allAssets.get(row.file),currentHash=row.finalSHA256??row.sha256;
        check(Boolean(asset)&&!coverage.has(row.file)&&row.reviewed===true&&row.passed!==false&&currentHash===asset?.sha256,'asset-human-review-current-binding',{course,file:row.file});
        coverage.set(row.file,row);
        if(row.preview){check(sha(await read(row.preview))===row.previewSha256,'human-asset-preview-hash',{file:row.file});}
        if(row.baselineSha256)check(row.baselineSha256===asset?.baselineSha256,'human-asset-baseline-hash',{file:row.file});
      }
      for(const row of qa.candidateReviews??[]){
        const id=`${row.file}#${row.candidateIndex}`,initialRow=initialCandidates.get(id),resolution=row.resolution??row.disposition;
        check(!!initialRow&&!reviewedCandidates.has(id)&&(row.text??row.label)===initialRow?.text&&['repaired','acceptable','fixed','false_positive'].includes(resolution)&&row.reviewed!==false&&typeof row.reason==='string'&&row.reason.trim().length>0,'human-candidate-explicit-review',{id});
        if(['repaired','fixed'].includes(resolution))check(modifiedAssets.has(row.file),'human-candidate-repair-present',{id});
        reviewedCandidates.add(id);
      }
      // The later round-outline sweep is separate from the original 133 items.
      const roundFile=path.join(work,course==='大学物理1'?'svg_label_candidates_ellipse_current_course1.json':'svg_label_candidates_ellipse_current_c2_course2.json');
      const roundScan=await json(roundFile),roundAll=new Map(),roundExpected=new Map();
      for(const asset of roundScan.candidates??[])for(let index=0;index<asset.candidates.length;index++){
        const candidate=asset.candidates[index],id=`${asset.file}#${index}`;roundAll.set(id,{asset,candidate});
        if(candidate.hits.some(h=>['circle','ellipse'].includes(h.tag)))roundExpected.set(id,{asset,candidate});
      }
      const roundRows=qa.roundCandidateReviews??qa.circleEllipseCandidateReviews??[],roundSeen=new Set();
      check(roundScan.course===course&&roundExpected.size===(course==='大学物理1'?75:3),'ellipse-supplement-scan-scope',{course,expected:roundExpected.size});
      for(const row of roundRows){
        const id=`${row.file}#${row.candidateIndex}`,item=roundAll.get(id),resolution=row.resolution??row.disposition;
        check(!!item&&(row.text??row.label)===item?.candidate.text&&row.reviewed!==false&&typeof row.reason==='string'&&row.reason.trim().length>0&&['repaired','acceptable','fixed','false_positive'].includes(resolution),'ellipse-supplement-explicit-review',{id});
        if(row.scannedSHA256)check(row.scannedSHA256===item?.asset.sha256,'ellipse-supplement-original-scan-binding',{id});
        if(row.currentSHA256)check(row.currentSHA256===allAssets.get(row.file)?.sha256,'ellipse-supplement-current-asset-binding',{id});
        if(roundExpected.has(id)){check(!roundSeen.has(id),'ellipse-supplement-duplicate',{id});roundSeen.add(id);if(['repaired','fixed'].includes(resolution))check(modifiedAssets.has(row.file),'ellipse-supplement-repair-present',{id});}
      }
      check(roundSeen.size===roundExpected.size&&[...roundExpected.keys()].every(k=>roundSeen.has(k)),'ellipse-supplement-human-coverage',{course,expected:roundExpected.size,reviewed:roundSeen.size});
      ellipseCourses++;ellipseReviews+=roundSeen.size;
      for(const repair of qa.repairs??[]){if(repair.afterPng)check(sha(await read(repair.afterPng))===repair.afterPngSHA256,'changed-asset-raster-proof',{file:repair.file});}
    }
    check(coverage.size===550&&[...allAssets.keys()].every(f=>coverage.has(f)),'all-assets-manually-reviewed');
    check(reviewedCandidates.size===133&&[...initialCandidates.keys()].every(k=>reviewedCandidates.has(k)),'all-candidates-manually-reviewed');
    Object.assign(report.checks,{assetCoverageChecked:coverage.size,svgLabelCandidatesReviewed:reviewedCandidates.size,ellipseSupplementCoursesChecked:ellipseCourses,ellipseSupplementCandidatesReviewed:ellipseReviews,ellipseSupplementPassed:ellipseCourses===2&&ellipseReviews===78&&report.errors.length===ellipseStart});
    const contact=await json(path.join(work,'contact_geometry_review.json'));
    check(contact.passed===true&&Array.isArray(contact.records)&&contact.records.length===17,'independent-contact-review-summary');
    for(const row of [...(contact.records??[]),...(contact.additionalReviews??[])]){
      check(row.passed===true&&row.sha256===allAssets.get(row.file)?.sha256,'independent-contact-review-current-asset',{file:row.file});
      if(row.pngPath)await png(row.pngPath,row.pngSha256,'contact '+row.file);
      if(row.geometryChecks)check(row.geometryChecks.length>0&&row.geometryChecks.every(g=>g.passed===true),'independent-contact-geometry-checks',{file:row.file});
    }
    report.checks.physicalContactGeometryReviewed=(contact.records??[]).length;
    const followup=await json(path.join(work,'final_pdf_geometry_repairs.json'));
    check(followup.passed===true&&followup.records?.length===2,'final-pdf-two-followup-repairs-reviewed');
    for(const row of followup.records??[]){check(row.passed===true&&row.afterSha256===allAssets.get(row.file)?.sha256,'final-pdf-followup-current-asset',{file:row.file});await png(row.preview,row.previewSha256,'final PDF followup '+row.file);}

    const notesFile=path.join(work,'notes_inputs.json'),notes=await json(notesFile),notesAudit=await json(path.join(work,'notes_audit.json'));
    const lessons=map(notes.lessons,'notes inputs'),notesResults=map(notesAudit.artifacts,'notes audit');
    check(path.resolve(notes.targetRoot)===stage&&notes.sourcePageCount===967&&lessons.size===32,'notes-input-scope');
    check(notesAudit.inputsSha256===evidenceFiles[path.resolve(notesFile)]&&notesAudit.checkedPages===967&&notesAudit.expectedPages===967&&notesAudit.expectedLessons===32&&notesAudit.errors?.length===0&&notesResults.size===32,'exact-notes-audit-summary');
    let exactNotes=0;
    for(const [id,a]of artifacts){const l=lessons.get(id),r=notesResults.get(id);if(!l||!r)continue;
      check(l.pages.length===a.slideCount&&l.sourcePageCount===a.slideCount&&l.sourceLessonMarkdownSha256===a.sha256.markdown&&l.sourceMarkdownSha256===a.transcript.markdownSha256,'notes-source-identity',{id});
      for(const [file,digest]of [[l.sourceMarkdown,l.sourceMarkdownSha256],[l.sourceLessonMarkdown,l.sourceLessonMarkdownSha256]])check(sha(await read(file))===digest,'notes-original-source-hash',{id,file});
      check(r.pptxSha256===a.sha256.pptx&&r.expectedPages===a.slideCount&&r.checkedPages===a.slideCount&&r.errors?.length===0&&path.resolve(r.pptx)===contained(stage,a.pptx),'notes-final-pptx-binding',{id});
      for(let i=0;i<l.pages.length;i++){const p=l.pages[i],actual=r.pages?.[i];check(p.page===i+1&&sha(p.noteText.replace(/\r\n?/g,'\n').replace(/^\n+|\n+$/g,''))===p.notesSha256&&actual?.page===p.page&&actual?.notesSha256===p.notesSha256&&actual?.role===p.role,'exact-per-page-notes',{id,page:i+1});exactNotes++;}
    }
    report.checks.exactSpeakerNotesChecked=exactNotes;

    const pptManifest=await json(path.join(plan.pptxBuild,'pptx_manifest.json')),ppt=map(pptManifest.artifacts,'final PPTX manifest');
    check(ppt.size===32&&pptManifest.totalSlides===967,'pptx-manifest-coverage');
    let changedFinalizers=0;
    for(const [id,a]of artifacts){
      const record=ppt.get(id);if(!record)continue;
      check(record.pptx===a.pptx&&record.pptxSha256===a.sha256.pptx&&record.slideCount===a.slideCount&&record.sourceMarkdownSha256===a.sha256.markdown,'final-pptx-build-manifest-binding',{id});
      const receipt=await json(record.validationReport);
      check(receipt.schemaVersion==='presentation-finalization.v1'&&receipt.finalSha256===a.sha256.pptx&&receipt.byteCount===a.bytes.pptx&&receipt.packageIntegrity?.exitCode===0&&receipt.packageIntegrity?.findingCount===0&&receipt.presentationLayout?.exitCode===0&&receipt.presentationLayout?.findingCount===0&&receipt.fontSelection?.passed===true&&receipt.firstPartyImport?.passed===true&&receipt.firstPartyImport?.sha256===a.sha256.pptx&&receipt.firstPartyImport?.slideCount===a.slideCount,'finalizer-receipt-current-success',{id});
      if(updates.has(id)){
        check(record.sourcePdfSha256===a.sha256.pdf,'changed-pptx-source-current-pdf',{id});
        const fallback=await json(record.fallbackReport),linebreak=await json(record.lineBreakReport);
        check(fallback.outputSha256===a.sha256.pptx&&fallback.allPngVerified===true&&fallback.nonFallbackPartsByteIdentical===true&&fallback.sourceUnchanged===true,'changed-pptx-portable-fallback-validation',{id});
        check(linebreak.checkedPages===a.slideCount&&linebreak.textPreserved===true&&linebreak.runPropertiesPreserved===true&&linebreak.paragraphCountPreserved===true&&linebreak.otherPackagePartsByteIdentical===true,'changed-pptx-preserved-linebreak-validation',{id});
        changedFinalizers++;
      }
    }
    report.checks.changedFinalizersChecked=changedFinalizers;

    const renderFile=path.join(work,'qa_pptx/render_audit.json'),render=await json(renderFile),renders=map(render.artifacts,'final PPTX render audit');
    check(render.errors?.length===0&&renders.size===32,'final-render-coverage');
    for(const [id,a]of artifacts){const r=renders.get(id);check(r?.pptxSha256===a.sha256.pptx&&r?.pngs?.length===a.slideCount&&r.errors?.length===0,'final-render-pptx-binding',{id});if(!r)continue;
      for(let i=0;i<r.pngs.length;i++){const p=r.pngs[i];check(p.page===i+1,'render-page-order',{id,page:p.page});check(equalJson(await png(p.path,p.sha256,`${id}:${p.page}`),[1280,720]),'render-page-dimensions',{id,page:p.page});}
    }
    let pptVisual=0,pdfVisual=0;const seenVisual=new Set();
    for(const course of ['大学物理1','大学物理2']){
      const qa=await json(path.join(work,course==='大学物理1'?'final_visual_course1.json':'final_visual_course2.json'));
      check(qa.course===course&&qa.passed===true&&(qa.findings??qa.errors??[]).length===0,'final-human-visual-summary',{course});
      if(qa.renderAuditSha256)check(qa.renderAuditSha256===evidenceFiles[path.resolve(renderFile)],'final-visual-render-audit-hash',{course});
      const rows=qa.reviewedPages??qa.records??qa.pages??[];
      for(const row of rows){
        const id=`${course}:${row.lessonNo}`,pageKey=`${id}:${row.page}`,a=artifacts.get(id),r=renders.get(id),p=r?.pngs.find(p=>p.page===row.page);
        check(modifiedPages.has(pageKey)&&!seenVisual.has(pageKey)&&row.passed===true&&row.reviewed!==false,'final-human-visual-page-scope',{pageKey});seenVisual.add(pageKey);
        const pptPath=row.pptxPngPath??row.pngPath,pptHash=row.pptxPngSha256??row.pngSha256;
        check(!!p&&row.pptxSha256===a?.sha256.pptx&&pptHash===p?.sha256&&typeof pptPath==='string'&&path.resolve(pptPath)===path.resolve(p?.path??work),'final-human-pptx-visual-binding',{pageKey});
        if(pptPath)await png(pptPath,pptHash,pageKey+' PPT');pptVisual++;
        const pdfPath=row.pdfPngPath??row.pdf?.pngPath,pdfHash=row.pdfPngSha256??row.pdf?.pngSha256;
        check(row.pdfSha256===a?.sha256.pdf&&typeof pdfPath==='string'&&typeof pdfHash==='string','final-human-pdf-visual-binding',{pageKey});
        if(pdfPath){const dimensions=await png(pdfPath,pdfHash,pageKey+' PDF');check(dimensions?.[0]>=1280&&dimensions?.[1]>=720&&Math.abs(dimensions[0]/dimensions[1]-16/9)<.01,'final-human-pdf-visual-size',{pageKey});}
        pdfVisual++;
      }
    }
    check(seenVisual.size===modifiedPages.size&&[...modifiedPages].every(k=>seenVisual.has(k)),'all-changed-final-pages-manually-reviewed');
    Object.assign(report.checks,{changedPptxPagesVisuallyReviewed:pptVisual,changedPdfPagesVisuallyReviewed:pdfVisual});

    const binary=await json(path.join(work,'binary_audit.json'));
    check(binary.passed===true&&binary.pixelRegressionPassed===true&&binary.unexpectedPixelFindings===0&&binary.nativeTextGeometrySlidesPreserved===967&&binary.pdfResourceClosuresVerified===967&&binary.captionDisplayFixesVerified===1,'binary-preservation-summary');
    check(binary.pdfUnchangedStreamsVerified===967-modifiedPages.size&&binary.pdfReplacedStreamsVerified===modifiedPages.size&&binary.unchangedPptxPagesCompared===967-modifiedPages.size&&binary.pixelExactPages===967-modifiedPages.size,'binary-preservation-exact-counts');
    const baselineRenderFile=path.join(oldWork,'qa_pptx/render_audit.json');await read(baselineRenderFile);
    check(binary.inputs?.planSha256===evidenceFiles[path.join(work,'revision_plan.json')]&&binary.inputs?.manifestSha256===evidenceFiles[path.resolve(manifestFile)]&&binary.inputs?.renderAuditSha256===evidenceFiles[path.resolve(renderFile)]&&binary.inputs?.baselineRenderAuditSha256===evidenceFiles[path.resolve(baselineRenderFile)],'binary-input-report-hash-binding');
    check(binary.evidenceFiles&&Object.keys(binary.evidenceFiles).length>100,'binary-evidence-file-coverage');
    for(const [file,digest]of Object.entries(binary.evidenceFiles??{}))check(sha(await read(file))===digest,'binary-input-evidence-current-hash',{file});
    Object.assign(report.checks,{pixelRegressionPassed:binary.pixelRegressionPassed,unexpectedPixelFindings:binary.unexpectedPixelFindings,unchangedPptxPagesCompared:binary.unchangedPptxPagesCompared,pdfUnchangedStreamsVerified:binary.pdfUnchangedStreamsVerified,pdfReplacedStreamsVerified:binary.pdfReplacedStreamsVerified,pdfResourceClosuresVerified:binary.pdfResourceClosuresVerified});
  }

  const afterTarget=await snapshot(target),afterStage=await snapshot(stage);
  check(diff(beforeTarget,afterTarget).length===0,'target-changed-during-audit');check(diff(beforeStage,afterStage).length===0,'stage-changed-during-audit');
  for(const [file,digest]of Object.entries(evidenceFiles))check(await hash(file)===digest,'audit-evidence-changed',{file});
  report.stageFiles=afterStage;report.stageSnapshotSha256=sha(JSON.stringify(afterStage));report.baselineFiles=baseline.files;report.publicationChanges=diff(baseline.files,afterStage).sort();report.evidenceFiles=evidenceFiles;
}catch(error){report.errors.push({code:'audit-execution',error:error.message,stack:error.stack});}
report.passed=report.errors.length===0;
if(complete)await fs.writeFile(path.join(work,'audit_report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({mode:report.mode,passed:report.passed,errors:report.errors,checks:report.checks,report:complete?path.join(work,'audit_report.json'):null}));
if(!report.passed)process.exitCode=1;

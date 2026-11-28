// One-time root observations of actually viewed ORIGINAL-pi decoded material.
// Diagnostic only: cannot resolve a layout hold or approve a future video.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha,same} from './full_physics_production_plan.mjs';
const SELF=fileURLToPath(import.meta.url);
const root=path.resolve('tmp/physics_teacher_voice_full_2ab_pi_20261024');
const base=path.resolve('tmp/physics_teacher_voice_full_2ab_layout_20261024');
const need=(v,m)=>{if(!v)throw Error('Initial diagnostic recording rejected: '+m);};
const targets={10:[10,12,14,21,23],11:[5,20,24],12:[21,27],13:[10,17,21],14:[14]};
const zooms={10:[],11:[13,27,30],12:[17,24],13:[24,27],14:[14,21,25]};
const descriptions={
  10:'Actually viewed all31 pages in four decoded contact sheets. Reconfirmed answer-diagram truncation/missing lower details in the already scoped answer containers, including wheel/person lower regions. Outside that known scope no additional clipping was confirmed from this contact-scale sweep. Three actual media30 phases show different arm radii/orientation and changing inertia/angular speed/energy while L stays2.405; this is not a static poster.',
  11:'Actually viewed all33 pages in five decoded contact sheets, including the Coulomb portrait/apparatus layout. Reconfirmed existing scoped answer-image truncation, notably the apparatus base on5 and lower diagram material on20/24. Individually opened13/27/30: full charge signs and lower dimensions/labels visible, with the27 dimension line close to the image edge; not claiming a new original-asset comparison of those borderline pages. Media32 has three truly different point-charge separations and force readouts.',
  12:'Actually viewed all30 pages in four decoded contact sheets. Reconfirmed already scoped cylinder/bottom-circle loss on answer21/27. Individually opened17/24: piecewise formula and graph labels readable, arrowheads on24 at a tight bottom margin; no new confirmed missing object from this limited full-size check. Media29 shows increasing Gaussian radius and decreasing field, with normalized enclosed flux1.000 in all three phases.',
  13:'Actually viewed all30 pages in four decoded contact sheets. Reconfirmed already scoped answer-container clipping on10/17/21. Individually opened24/27: derivative formula/graph and lower potential labels readable, with the27 lower labels close to the image edge. Media29 shows the positive test charge at three positions with changing speed/kinetic/potential readouts and K+U0.200. No acoustic listening or pending ASR resolution was performed.',
  14:'Actually viewed all31 pages in four decoded contact sheets plus full-size14/21/25. The metal-shell lower arc is visibly cut on14, already covered by the immutable layout seed target14; it is not a new separately cleared issue. The D=epsilon E=epsilon0 epsilon_r E vector formula is readable on21 and the coaxial example on25 is legible. Media30 shows three charge distances and induced-charge values, with conductor interior E0. No source was repaired or hold cleared by this observation.'
};
async function reference(file){const bytes=await fs.readFile(file);return {path:path.resolve(file),sha256:sha(bytes),bytes:bytes.length};}
export async function main(args=process.argv.slice(2)){
  need(same(args,['--record-actually-viewed']),'explicit fixed recording action required');
  const rows=[];
  for(let n=10;n<=14;n++){
    const work=path.join(root,'dawua',`lesson${n}`),reportFile=path.join(work,'full_video_report.json');
    const reportRef=await reference(reportFile),report=JSON.parse(await fs.readFile(reportFile));
    need(report.passed===true&&Object.keys(report.checks||{}).length===11&&Object.values(report.checks).every(v=>v===true),'all eleven automated checks required');
    need(same(report.scopePages,Array.from({length:n===11?33:n===10||n===14?31:30},(_,i)=>i+1)),'unexpected original scope');
    const video=await reference(path.join(work,'lesson-full.mp4'));need(video.sha256===report.outputSha256,'actual original MP4 drift');
    const seedFile=path.join(base,'dawua',`lesson${n}`,'inherited_issues/layout_revision_hold_seed.json');
    const seedRef=await reference(seedFile),seed=JSON.parse(await fs.readFile(seedFile));need(same(seed.targetPages,targets[n]),'known clipping scope changed');
    const contactDir=path.join(work,'review_sheets_full'),indexFile=path.join(contactDir,'index.json');
    const index=JSON.parse(await fs.readFile(indexFile));need(same(index.files.flatMap(s=>s.pages),report.scopePages),'contact pages do not cover current report');
    const contacts=[];
    for(const sheet of index.files)contacts.push({...await reference(sheet.file),pages:sheet.pages,actuallyViewed:true});
    const firstFrames=[];
    for(const page of report.scopePages){const frame=report.decodeVerification.find(d=>d.page===page);need(!!frame,'missing actual decoded frame');firstFrames.push({...await reference(frame.file),page,at:frame.at,viewedViaContact:true,individuallyOpened:zooms[n].includes(page)});}
    const individualFrames=firstFrames.filter(d=>d.individuallyOpened);
    const mediaFile=path.join(contactDir,'media_frames_index.json'),mediaRef=await reference(mediaFile),media=JSON.parse(await fs.readFile(mediaFile));
    need(media.videoSha256===video.sha256&&media.automatedReportSha256===reportRef.sha256,'media index is not bound to current original MP4');
    const mediaSamples=[];
    for(const sample of media.samples){const actual=await reference(sample.file);need(actual.sha256===sample.sha256,'media frame drift');mediaSamples.push({...sample,...actual,actuallyViewed:true});}
    need(mediaSamples.length===3&&new Set(mediaSamples.map(m=>m.sha256)).size===3&&new Set(mediaSamples.map(m=>m.time)).size===3,'three distinct actual media phases required');
    rows.push({courseId:'dawua',lessonNo:n,originalVideo:video,automatedReport:reportRef,scopePages:report.scopePages,contactIndex:await reference(indexFile),contactSheets:contacts,allFirstPageFrames:firstFrames,individuallyOpenedStaticFrames:individualFrames,actualMediaFramesIndex:mediaRef,actualMediaFrames:mediaSamples,knownLayoutSeed:seedRef,knownTargetPages:targets[n],observations:descriptions[n],sourceFooterAndSeparate80pxSubtitleBarVisuallyObserved:true,originalVideoStillHasKnownClipping:true,newLayoutVideoActuallyViewed:false,holdResolved:false,passed:false,publicationAllowed:false});
  }
  const value={schemaVersion:1,kind:'root_actual_initial_original_pi_decoded_visual_diagnostic_not_acceptance',reviewer:'root',recordedAt:new Date().toISOString(),recorder:await reference(SELF),productionRoot:root,rootPlan:await reference(path.join(root,'production_plan.json')),lessons:rows,pageCount:rows.reduce((s,r)=>s+r.scopePages.length,0),mediaPhaseImagesActuallyViewed:15,newVisualPassesCreated:0,sourceCommits:0,remoteCalls:0,publications:0,limitations:['This records actual diagnostic image viewing only, not continuous video playback, acoustic listening or a new production visual pass.','Contact-scale checks do not prove every tiny label readable at every projection distance. Only the explicitly listed static frames were opened individually.','All original videos still inherit already-known answer-diagram clipping. Immutable upstream safety holds and future new-video resolution requirements remain active.','No private candidate, repaired source PDF, new-layout MP4 or ASR hold was approved or resolved here. Future changed-video hashes require genuinely new visual inspection.']};
  // Reopen actual MP4/report/seed inputs before the exclusive diagnostic save.
  for(const row of rows)for(const ref of [row.originalVideo,row.automatedReport,row.knownLayoutSeed])need((await reference(ref.path)).sha256===ref.sha256,'input changed during recording');
  const out=path.join(root,'visual_diagnostics','ROOT_A10_A14_INITIAL_DECODED_REVIEW_001.json');
  await fs.mkdir(path.dirname(out),{recursive:true});const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');await fs.writeFile(out,bytes,{flag:'wx'});
  console.log(JSON.stringify({file:out,sha256:sha(bytes),lessons:5,pages:value.pageCount,mediaFramesActuallyViewed:15,visualPasses:0,publicationAllowed:false}));
}
if(path.resolve(process.argv[1]||'')===path.resolve(SELF))try{await main();}catch(e){console.error(String(e.stack||e));process.exitCode=1;}

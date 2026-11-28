// Preserve the already-reviewed 2,122 original slides. Authoring is restricted
// to the donor media page, footer numbers and authoritative speaker notes.
// Do not run the operation marker here; the root task marked all 72 edits once.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {FileBlob, PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';

process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const python='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations';
const args=process.argv.slice(2),opt=(key,fallback=null)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const course=opt('--course'),only=opt('--only'),revision=opt('--revision','r1');
if(!/^[a-zA-Z0-9_-]+$/.test(revision))throw new Error('Unsafe --revision');
const workspace=await fs.realpath(process.cwd()),work=await fs.realpath(path.resolve('tmp/physics_complete_20261018'));
const data=JSON.parse(await fs.readFile(path.join(work,'completion_inputs.json'),'utf8'));
const selected=data.lessons.filter(x=>(!course||x.course===course)&&(!only||`${x.course}:${x.lessonNo}`===only));
if(!selected.length)throw new Error('No matching lessons');
const output=path.join(workspace,'output/大学物理四门课_完成版_20261018');
const privateRoot=path.join(workspace,'output/.physics_complete_20261018_build');
const manifestKey=only?only.replaceAll(':','_'):(course||'all');
const manifestFile=path.join(work,`pptx_completion_${manifestKey}.json`);
const qaRoot=path.join(work,'pptx_qa');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const fileSha=async p=>sha(await fs.readFile(p));
const exists=async p=>fs.access(p).then(()=>true,()=>false);
const runPython=argv=>new Promise((resolve,reject)=>{
 const child=spawn(python,['-X','utf8',...argv],{cwd:workspace,windowsHide:true,stdio:['ignore','pipe','pipe']});
 let stdout='',stderr='';child.stdout.on('data',x=>stdout+=x);child.stderr.on('data',x=>stderr+=x);
 child.on('error',reject);child.on('close',code=>code===0?resolve(stdout):reject(new Error(`${argv[0]} (${code})\n${stderr}\n${stdout}`)));
});
const writeJSON=async(p,value)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,JSON.stringify(value,null,2)+'\n');};
const render=async(p,slide,file)=>{const blob=await p.export({slide:p.slides.items[slide-1],format:'png',scale:1});const bytes=Buffer.from(await blob.arrayBuffer());await fs.writeFile(file,bytes);return {page:slide,path:file,sha256:sha(bytes)};};
const manifest={schema:'physics.completed-pptx/v1',revision,requested:selected.length,artifacts:[],errors:[],
 powerPointPlayback:{tested:false,status:'static_only',reason:'Computer-use cursor access denied; no COM workaround used.'}};
await fs.mkdir(output,{recursive:true});await fs.mkdir(privateRoot,{recursive:true});

for(const lesson of selected){
 const key=`${lesson.course}:${lesson.lessonNo}`;
 try{
  if(lesson.newSlideCount!==lesson.oldSlideCount+1||lesson.insertBefore!==lesson.mediaPage)throw new Error('One-page insertion metadata is inconsistent');
  if(lesson.pages[lesson.mediaPage-1]?.role!=='媒体观察'||lesson.media.preserves_original_question_answer_order!==true)throw new Error('Insertion must preserve original question/answer adjacency');
  if(Math.abs(lesson.pages.reduce((total,page)=>total+Number(page.minutes),0)-90)>1e-6)throw new Error('Class duration must remain exactly 90 minutes');
  const base=path.join(lesson.sourceDirectory,'lesson.pptx');
  const donor=path.join(lesson.stageDirectory,'media-page.pptx');
  const video=path.join(lesson.stageDirectory,'assets/media-observation.mp4');
  const finalPath=path.join(output,lesson.directory,'lesson.pptx');
  const stagePath=path.join(lesson.stageDirectory,'lesson.pptx');
  const receiptDir=path.join(work,'pptx_receipts',lesson.directory);
  const stableReceipt=path.join(receiptDir,'completed.json');
  const sourceSignature={baseSha256:await fileSha(base),donorSha256:await fileSha(donor),videoSha256:await fileSha(video),
   notesSha256:sha(Buffer.from(JSON.stringify(lesson.pages.map(x=>x.noteText)))),insertBefore:lesson.insertBefore,
   slideCount:lesson.newSlideCount,integratorSha256:await fileSha(path.join(workspace,'tools/integrate_physics_pptx_media.py'))};
  if(args.includes('--resume')&&await exists(stableReceipt)){
   const previous=JSON.parse(await fs.readFile(stableReceipt,'utf8'));
   if(JSON.stringify(previous.sourceSignature)===JSON.stringify(sourceSignature)&&await exists(finalPath)&&await fileSha(finalPath)===previous.finalSha256){
    const merge=JSON.parse(await fs.readFile(previous.integrationReceipt,'utf8'));
    const finalizer=JSON.parse(await fs.readFile(previous.finalizerReceipt,'utf8'));
    const compare=JSON.parse(await fs.readFile(previous.neighborComparison,'utf8'));
    if(!merge.passed||!finalizer.firstPartyImport.passed||!compare.passed||finalizer.finalSha256!==previous.finalSha256)throw new Error('Stale pass evidence');
    for(const image of previous.rendered){if(await fileSha(image.path)!==image.sha256)throw new Error('Stale render');}
    await fs.copyFile(finalPath,stagePath);
    if(await fileSha(stagePath)!==previous.finalSha256)throw new Error('Resume stage copy changed bytes');
    manifest.artifacts.push(previous);await writeJSON(manifestFile,manifest);console.log(JSON.stringify({key,resumed:true}));continue;
   }
  }
  const privateDir=path.join(privateRoot,revision,lesson.directory);
  const candidate=path.join(privateDir,'candidate.pptx'),notesFile=path.join(privateDir,'notes.json');
  const integrationReceipt=path.join(privateDir,'integration.json'),finalizerReceipt=path.join(privateDir,'finalizer.json');
  await fs.mkdir(privateDir,{recursive:true});await fs.mkdir(path.dirname(finalPath),{recursive:true});
  await writeJSON(notesFile,lesson.pages);
  if(await exists(candidate))throw new Error(`Candidate exists; use a new --revision: ${candidate}`);
  console.log(JSON.stringify({key,phase:'merge'}));
  await runPython(['tools/integrate_physics_pptx_media.py','--base',base,'--onepage',donor,'--video',video,
   '--insert-before',String(lesson.insertBefore),'--out',candidate,'--notes-json',notesFile,'--receipt',integrationReceipt,'--media-action-id','omit']);
  const merge=JSON.parse(await fs.readFile(integrationReceipt,'utf8'));
  if(!merge.passed||!merge.allOriginalAssetsByteIdentical||merge.slideCount!==lesson.newSlideCount)throw new Error('Merge contract failed');
  const replacing=await exists(finalPath);
  if(replacing&&!args.includes('--replace'))throw new Error(`Output exists with new inputs; use a new revision plus --replace after review: ${finalPath}`);
  const validatedPath=replacing?path.join(privateDir,'validated','lesson.pptx'):finalPath;
  await fs.mkdir(path.dirname(validatedPath),{recursive:true});
  console.log(JSON.stringify({key,phase:'finalize'}));
  const finalized=await finalizePresentation({workspaceDir:workspace,candidatePath:candidate,finalPath:validatedPath,
   pythonExecutable:python,integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
   layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
   explicitTotalSlideCount:lesson.newSlideCount,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],
   layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
   fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:base,referenceSha256:sourceSignature.baseSha256},
   verifyArtifactToolImport:true,receiptPath:finalizerReceipt});
  if(finalized.finalSha256!==merge.outputSha256)throw new Error('Finalizer changed candidate bytes');
  if(replacing)await fs.copyFile(validatedPath,finalPath);
  if(await fileSha(finalPath)!==finalized.finalSha256)throw new Error('Final copy changed bytes');
  // The required exact final bytes are imported and rendered, never re-exported.
  console.log(JSON.stringify({key,phase:'inspect-and-render'}));
  const p=await PresentationFile.importPptx(await FileBlob.load(finalPath));
  if(p.slides.items.length!==lesson.newSlideCount)throw new Error('Final import count changed');
  const inspection=await p.inspect({select:'$.slides[*]',include:['id','index','title','notes.text','elements.id','elements.kind','elements.text','elements.alt']});
  if(inspection.records.length!==lesson.pages.length)throw new Error('Inspection records differ');
  for(let i=0;i<lesson.pages.length;i++)if(inspection.records[i].notes?.text!==lesson.pages[i].noteText)throw new Error(`Imported notes differ at page ${i+1}`);
  const qaDir=path.join(qaRoot,lesson.directory);await fs.mkdir(qaDir,{recursive:true});
  await fs.writeFile(path.join(qaDir,'final.inspect.ndjson'),inspection.ndjson+'\n');
  const old=await PresentationFile.importPptx(await FileBlob.load(base));
  const oldInspection=await old.inspect({select:'$.slides[*]',include:['id','index','title']});
  await fs.writeFile(path.join(qaDir,'source.inspect.ndjson'),oldInspection.ndjson+'\n');
  const selectedPages=[lesson.mediaPage-1,lesson.mediaPage,lesson.mediaPage+1].filter(x=>x>=1&&x<=lesson.newSlideCount);
  const rendered=[];
  for(const page of selectedPages)rendered.push(await render(p,page,path.join(qaDir,`final-${String(page).padStart(2,'0')}.png`)));
  const pairs=[];
  for(const finalPage of selectedPages.filter(x=>x!==lesson.mediaPage)){
   const sourcePage=finalPage<lesson.mediaPage?finalPage:finalPage-1;
   const sourceImage=await render(old,sourcePage,path.join(qaDir,`source-${String(sourcePage).padStart(2,'0')}.png`));
   pairs.push({sourcePage,finalPage,source:sourceImage.path,sourceSha256:sourceImage.sha256,
    final:rendered.find(x=>x.page===finalPage).path});
  }
  const normalizedDonor=path.join(privateDir,'donor-normalized.pptx');
  await runPython(['tools/prepare_physics_media_donor.py',donor,normalizedDonor,'--page',String(lesson.mediaPage),'--total',String(lesson.newSlideCount)]);
  const donorPresentation=await PresentationFile.importPptx(await FileBlob.load(normalizedDonor));
  const donorImage=await render(donorPresentation,1,path.join(qaDir,'donor-normalized.png'));
  pairs.push({purpose:'new-media-vs-normalized-donor',sourcePage:1,finalPage:lesson.mediaPage,
   source:donorImage.path,sourceSha256:donorImage.sha256,final:rendered.find(x=>x.page===lesson.mediaPage).path,
   comparedRect:[0,0,1280,720]});
  const compareSpec=path.join(qaDir,'neighbor_spec.json'),neighborComparison=path.join(qaDir,'neighbor_comparison.json');
  await writeJSON(compareSpec,{pairs});
  await runPython(['tools/compare_physics_media_neighbors.py',compareSpec,'--out',neighborComparison]);
  const comparison=JSON.parse(await fs.readFile(neighborComparison,'utf8'));
  if(!comparison.passed)throw new Error('Unchanged original slide body pixels differ');
  if(await fileSha(base)!==sourceSignature.baseSha256||await fileSha(donor)!==sourceSignature.donorSha256||await fileSha(video)!==sourceSignature.videoSha256)throw new Error('Inputs changed during finalization');
  if(await fileSha(finalPath)!==finalized.finalSha256)throw new Error('Final PPT changed during inspection/render');
  await fs.copyFile(finalPath,stagePath);
  if(await fileSha(stagePath)!==finalized.finalSha256)throw new Error('Stage copy changed bytes');
  await fs.mkdir(receiptDir,{recursive:true});
  const integrationCopy=path.join(receiptDir,'integration.json'),finalizerCopy=path.join(receiptDir,'finalizer.json');
  await fs.copyFile(integrationReceipt,integrationCopy);await fs.copyFile(finalizerReceipt,finalizerCopy);
  const artifact={course:lesson.course,lessonNo:lesson.lessonNo,title:lesson.title,directory:lesson.directory,
   slideCount:lesson.newSlideCount,originalSlideCount:lesson.oldSlideCount,mediaPage:lesson.mediaPage,
   finalPath,stagePath,finalSha256:finalized.finalSha256,byteCount:finalized.byteCount,sourceSignature,
   integrationReceipt:integrationCopy,finalizerReceipt:finalizerCopy,neighborComparison,rendered,
   originalSlideBodiesUnchanged:merge.footers.every(x=>x.onlyFooterChanged),
   onlyApprovedOriginalSlideChanges:merge.footers.every(x=>x.onlyAllowedChanges),
   approvedCoverCountCorrections:merge.footers.filter(x=>x.approvedCoverCountCorrection).map(x=>({oldPage:x.oldPage,part:x.part,...x.approvedCoverCountCorrection})),
   allOriginalAssetsByteIdentical:merge.allOriginalAssetsByteIdentical,
   notesVerbatim:merge.notes.every(x=>x.exactText),artifactImportNotesVerbatim:true,
   nativePowerPointPlaybackVerified:false,revision};
  await writeJSON(stableReceipt,artifact);manifest.artifacts.push(artifact);await writeJSON(manifestFile,manifest);
  console.log(JSON.stringify({key,phase:'passed',slides:artifact.slideCount,sha256:artifact.finalSha256}));
 }catch(error){manifest.errors.push({course:lesson.course,lessonNo:lesson.lessonNo,error:error.stack??String(error)});await writeJSON(manifestFile,manifest);throw error;}
}
manifest.passed=manifest.artifacts.length===selected.length&&manifest.errors.length===0;
await writeJSON(manifestFile,manifest);
console.log(JSON.stringify({passed:manifest.passed,completed:manifest.artifacts.length,manifest:manifestFile}));

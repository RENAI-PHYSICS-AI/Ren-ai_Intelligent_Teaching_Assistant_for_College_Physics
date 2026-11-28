import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { Presentation, PresentationFile } from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import { FontLibrary } from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';

const workspace = await fs.realpath(process.cwd());
const args = process.argv.slice(2);
const opt = key => {const i=args.indexOf(key);return i<0?null:args[i+1];};
const buildRoot = path.resolve(opt('--build-root') ?? path.join(workspace, 'tmp/physics_pptx_20261003'));
const skill = 'D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.11113/skills/presentations';
const python = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
process.env.RUNTIME_NODE_MODULES = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const {makeNativeBulletParagraphs, finalizePresentation} = await import(pathToFileURL(path.join(skill, 'container_tools/artifact_tool_utils.mjs')));
FontLibrary.use('Microsoft YaHei', ['C:/Windows/Fonts/msyh.ttc', 'C:/Windows/Fonts/msyhbd.ttc']);
const out = path.resolve(opt('--out') ?? path.join(workspace,'output/pptx/大学物理32次课_含逐字稿_20261003_v1'));
const only = opt('--only');
const onlyKeys = new Set(only ? only.split(',').map(key => key.trim()) : []);
if ([...onlyKeys].some(key => !/^大学物理[AB]:\d+$/.test(key))) throw new Error('Use --only 大学物理1:1,大学物理2:1');
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const portable = p => p.replaceAll('\\','/');
const notes = JSON.parse(await fs.readFile(path.join(buildRoot,'notes_inputs.json'),'utf8'));
const pdfRepairFile=opt('--pdf-repair-receipt');
const pdfRepair=pdfRepairFile?JSON.parse(await fs.readFile(pdfRepairFile,'utf8')):null;
if(pdfRepair&&(!pdfRepair.applied||pdfRepair.artifacts.length!==32))throw new Error('Incomplete post-layout PDF repair receipt');
const selected = notes.lessons.filter(l => !only || onlyKeys.has(`${l.course}:${l.lessonNo}`));
if (!selected.length) throw new Error('No matching lesson');
await fs.mkdir(out,{recursive:true});

function runPython(argv) {
  return new Promise((resolve,reject)=>{
    const child=spawn(python,['-X','utf8',...argv],{cwd:workspace,windowsHide:true,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';
    child.stdout.on('data',x=>stdout+=x);child.stderr.on('data',x=>stderr+=x);
    child.on('error',reject);child.on('close',code=>code===0?resolve(stdout):reject(new Error(`${argv[0]} (${code}): ${stderr}\n${stdout}`)));
  });
}
function runNode(argv) {
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,argv,{cwd:workspace,windowsHide:true,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';
    child.stdout.on('data',x=>stdout+=x);child.stderr.on('data',x=>stderr+=x);
    child.on('error',reject);child.on('close',code=>code===0?resolve(stdout):reject(new Error(`${argv[0]} (${code}): ${stderr}\n${stdout}`)));
  });
}
function hex(value) {
  if (value.startsWith('#')) return value;
  const parts=value.match(/[\d.]+/g)?.map(Number);
  if (!parts || parts.length<3) throw new Error(`Unsupported CSS color ${value}`);
  return '#'+parts.slice(0,3).map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
}
const normalizedImages=new Map();
async function vectorBytes(dataURI,assetRoot) {
  const encoded=dataURI.split(',')[1];
  // The Office outlining helper expects explicit tspan positions. Derive an
  // equivalent serialization for simple SVG text without changing the source
  // diagrams, their geometry, or any finalizer-approved package.
  const raw=Buffer.from(encoded,'base64');
  const bytes=Buffer.from(raw.toString('utf8').replace(/<text\b([^>]*)>([^<]*)<\/text>/g,(_all,attrs,label)=>{
    const x=attrs.match(/\bx="([^"]*)"/)?.[1]??'0';
    return `<text${attrs}><tspan x="${x}" dy="0">${label}</tspan></text>`;
  }));
  const digest=sha(bytes);
  if (normalizedImages.has(digest)) return normalizedImages.get(digest);
  const input=path.join(assetRoot,`${digest}.svg`), explicit=path.join(assetRoot,`${digest}-explicit.svg`),output=path.join(assetRoot,`${digest}-office.svg`);
  await fs.writeFile(input,bytes);
  await runPython(['tools/prepare_physics_ab_svg.py',input,explicit]);
  await runPython(['tools/normalize_physics_pptx_xml.py','svg',explicit,output]);
  const next=await fs.readFile(output);
  normalizedImages.set(digest,next);
  return next;
}

const titleKey=x=>x.replace(/[‐‑‒–—−]/gu,'-');
let artifacts=[];
if(args.includes('--resume')) {
  for(const name of ['pptx_manifest_progress.json','pptx_manifest_partial.json','pptx_manifest.json']) {
    try {artifacts=JSON.parse(await fs.readFile(path.join(out,name),'utf8')).artifacts;break;}
    catch(error){if(error.code!=='ENOENT')throw error;}
  }
}
for (const lesson of selected) {
  const directory=portable(path.join(lesson.course,lesson.folder));
  const sourceDir=path.join(buildRoot,'source_layout',lesson.course,lesson.folder);
  const layoutPath=path.join(sourceDir,'layout.json');
  const layout=JSON.parse(await fs.readFile(layoutPath,'utf8'));
  if (layout.slideCount!==lesson.sourcePageCount || layout.width!==1280 || layout.height!==720) throw new Error('Source geometry changed');
  let sourcePdf=path.join(notes.targetRoot,layout.sourcePdf);
  if(pdfRepair){
    const r=pdfRepair.artifacts.find(a=>a.course===lesson.course&&a.lessonNo===lesson.lessonNo);
    if(!r||path.resolve(r.currentPdfPath)!==path.resolve(sourcePdf)||sha(await fs.readFile(sourcePdf))!==r.currentPdfSha256||r.originalPdfSha256!==layout.sourcePdfSha256||r.sourceMarkdownSha256!==layout.sourceMarkdownSha256||r.sourceHtmlSha256!==layout.sourceHtmlSha256||sha(await fs.readFile(r.sourceHtmlPath))!==layout.sourceHtmlSha256)throw new Error('PDF repair provenance mismatch');
    // PPT is authored from the unchanged saved DOM. Retain the exact pre-print-
    // repair PDF snapshot as its recorded build input; the current published PDF
    // is linked to that snapshot through the separately audited one-page repair.
    sourcePdf=r.originalPdfPath;
  }
  if (sha(await fs.readFile(sourcePdf))!==layout.sourcePdfSha256) throw new Error('Source PDF changed');
  const prior=artifacts.find(a=>a.course===lesson.course&&a.lessonNo===lesson.lessonNo);
  if(prior) {
    if(prior.slideCount!==lesson.sourcePageCount || prior.sourceMarkdownSha256!==layout.sourceMarkdownSha256 || prior.sourcePdfSha256!==layout.sourcePdfSha256 || prior.notesSourceSha256!==lesson.sourceMarkdownSha256 || sha(await fs.readFile(path.join(out,prior.pptx)))!==prior.pptxSha256)throw new Error('Resume evidence changed');
    const receipt=JSON.parse(await fs.readFile(prior.validationReport,'utf8'));
    if(receipt.finalSha256!==prior.pptxSha256 || receipt.firstPartyImport.passed!==true)throw new Error('Resume receipt changed');
    continue;
  }
  const draftDir=path.join(out,'_candidates',lesson.course,lesson.folder);
  await fs.mkdir(draftDir,{recursive:true});
  // Separate normalization files for concurrently built lesson groups.
  const assetRoot=path.join(out,'_office_svg');await fs.mkdir(assetRoot,{recursive:true});
  const p=Presentation.create({slideSize:{width:1280,height:720}});
  let textCount=0,figureCount=0,equationCount=0;
  for (const page of layout.pages) {
    const note=lesson.pages[page.page-1];
    if (note.page!==page.page || titleKey(note.title)!==titleKey(page.title)) throw new Error(`Notes mapping failed ${directory}:${page.page}`);
    const slide=p.slides.add();
    slide.background.fill='#07172a';
    slide.images.add({blob:await fs.readFile(path.join(sourceDir,page.backgroundFile)),contentType:'image/png',alt:'原课件背景与版式线条，不含正文或物理图景',fit:'contain',position:{left:0,top:0,width:1280,height:720}});
    for (const image of page.images) {
      const r=image.rect;
      const contentType=image.contentType??image.dataURI.match(/^data:([^;,]+)/)?.[1]??'image/svg+xml';
      const blob=contentType==='image/svg+xml'?await vectorBytes(image.dataURI,assetRoot):Buffer.from(image.dataURI.split(',')[1],'base64');
      slide.images.add({blob,contentType,alt:image.alt,fit:'contain',position:{left:r.x,top:r.y,width:r.width,height:r.height}});
      if(image.kind==='equation')equationCount++;else figureCount++;
    }
    for (let i=0;i<page.textBlocks.length;i++) {
      const block=page.textBlocks[i],r=block.rect;
      const margin=block.isBullet?29*4/3:0;
      const name=`native-${block.isBullet?'bullet':'text'}-${i}`;
      const position={left:r.x-margin,top:r.y,width:r.width+margin+1,height:Math.min(720-r.y,Math.max(r.height,block.fontSize*1.65)+3)};
      if(block.kind==='duration-badge') {
        position.left=block.textStart.x;
        position.top=r.y+(r.height-block.lineHeight)/2;
        position.width=r.width-2*(block.textStart.x-r.x)+1;
      }
      const shape=slide.shapes.add({geometry:'textbox',name,position,fill:'none',line:{fill:'none',width:0}});
      const runs=block.richText.map(run=>({run:run.text,textStyle:{typeface:'Microsoft YaHei',fontSize:`${run.fontSize}px`,bold:run.bold,italic:run.italic,color:hex(run.color),...(run.underline?{underline:'sng'}:{})}}));
      if (runs.map(x=>x.run).join('')!==block.text) throw new Error('Rich text lost source characters');
      if (block.isBullet) {
        const paragraph=makeNativeBulletParagraphs([block.text],{marginLeftPoints:29,hangingPoints:18,spaceAfterPoints:0})[0];
        paragraph.runs=runs;shape.text=[paragraph];
      } else shape.text=[{runs}];
      shape.text.style={typeface:'Microsoft YaHei',fontSize:block.fontSize,bold:block.bold,color:hex(block.color),alignment:block.alignment==='start'?'left':block.alignment,lineSpacing:block.lineHeight/block.fontSize,autoFit:'none',wrap:'none',verticalAlignment:'top',insets:{top:0,right:0,bottom:0,left:0}};
      textCount++;
    }
    slide.speakerNotes.textFrame.setText(note.noteText);
    slide.speakerNotes.setVisible(true);
  }
  const candidate=path.join(draftDir,'candidate.pptx');
  await (await PresentationFile.exportPptx(p)).save(candidate);
  const officeCandidate=path.join(draftDir,'candidate-office.pptx');
  await runPython(['tools/normalize_physics_pptx_xml.py','pptx',candidate,officeCandidate,layoutPath]);
  const lineCandidate=path.join(draftDir,'candidate-linebreaks.pptx');
  await runPython(['tools/fix_physics_pptx_linebreaks.py',officeCandidate,lineCandidate,layoutPath]);
  const entityCandidate=path.join(draftDir,'candidate-entityfix.pptx');
  await runPython(['tools/fix_physics_pptx_html_entity.py',lineCandidate,entityCandidate]);
  const portableCandidate=path.join(draftDir,'candidate-portable.pptx');
  await runNode(['tools/rebuild_physics_pptx_fallbacks.mjs','--input',entityCandidate,'--output',portableCandidate,'--cache',path.join(buildRoot,'raster_fallback')]);
  const final=path.join(out,directory,'lesson.pptx');await fs.mkdir(path.dirname(final),{recursive:true});
  const receipt=path.join(draftDir,'validation.json');
  const result=await finalizePresentation({workspaceDir:workspace,candidatePath:portableCandidate,finalPath:final,pythonExecutable:python,
    integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
    layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
    layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
    explicitTotalSlideCount:lesson.sourcePageCount,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],
    // The PDF encodes the PostScript alias "MicrosoftYaHei"; retain the installed
    // family name verified in the source browser instead of treating aliases as different fonts.
    fontPolicy:{basis:'design',families:['Microsoft YaHei']},
    verifyArtifactToolImport:true,receiptPath:receipt});
  const pptxSha256=sha(await fs.readFile(final));
  const record={course:lesson.course,lessonNo:lesson.lessonNo,title:lesson.title,directory,pptx:`${directory}/lesson.pptx`,slideCount:lesson.sourcePageCount,pptxSha256,validationReport:receipt,fallbackReport:`${portableCandidate}.fallbacks.json`,lineBreakReport:`${lineCandidate}.linebreaks.json`,sourceFont:layout.sourceFont,sourceMarkdownSha256:layout.sourceMarkdownSha256,sourcePdfSha256:layout.sourcePdfSha256,notesSourceSha256:lesson.sourceMarkdownSha256,nativeTextObjects:textCount,figureObjects:figureCount,equationObjects:equationCount};
  artifacts.push(record);
  artifacts.sort((a,b)=>a.course.localeCompare(b.course)||a.lessonNo-b.lessonNo);
  await fs.writeFile(path.join(out,only?'pptx_manifest_partial.json':'pptx_manifest_progress.json'),JSON.stringify({artifacts},null,2)+'\n');
  console.log(JSON.stringify({course:record.course,lessonNo:record.lessonNo,slideCount:record.slideCount,textObjects:textCount,figures:figureCount,equations:equationCount,pptxSha256}));
}
if (!only) {
  const totalSlides=artifacts.reduce((s,x)=>s+x.slideCount,0);
  if (artifacts.length!==notes.lessons.length || totalSlides!==notes.sourcePageCount) throw new Error('Final slide coverage mismatch');
  const index=['# 大学物理PowerPoint课件索引','',`${artifacts.length}份课件，共${totalSlides}页。每页已加入对应逐字稿，包含讲述及教师操作提示。现有Markdown和PDF保留。`,'','## 使用备注','','在PowerPoint中打开课件，点击“视图 → 备注”可编辑逐字稿。授课时使用“幻灯片放映 → 使用演讲者视图”查看，学生看到的幻灯片不显示备注。“教师操作（不朗读）”用于板书、停顿和互动安排。','','标题和正文为可编辑文本；图景及公式为独立矢量图对象，图示SVG源仍保留在各课assets目录。',''];
  for (const course of ['大学物理A','大学物理B']) {
    index.push(`## ${course}`,'');
    for(const a of artifacts.filter(x=>x.course===course)) index.push(`- 第${String(a.lessonNo).padStart(2,'0')}次课 ${a.title}：[打开PowerPoint](${a.pptx})`,'');
  }
  const file='PowerPoint课件索引.md';await fs.writeFile(path.join(out,file),index.join('\n'),'utf8');
  await fs.writeFile(path.join(out,'pptx_manifest.json'),JSON.stringify({version:1,artifactCount:artifacts.length,totalSlides,artifacts,index:{file,sha256:sha(await fs.readFile(path.join(out,file)))}},null,2)+'\n');
}



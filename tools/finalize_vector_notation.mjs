import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const w=await fs.realpath('tmp/physics_vector_notation_20261021');
const inv=JSON.parse(await fs.readFile(path.join(w,'inventory.json'),'utf8'));
const plan=JSON.parse(await fs.readFile(path.join(w,'shape_plan.json'),'utf8'));
const svgMode=process.argv.includes('--svg');
const course=process.argv.slice(2).find(a=>!a.startsWith('--'));
const svgProof=svgMode?JSON.parse(await fs.readFile(path.join(w,'svg_label_repair_proof.json'),'utf8')):null;
const dirs=new Set(svgMode?svgProof.records.map(p=>p.directory):plan.pages.map(p=>p.directory));
const skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations';
const py='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const report={passed:false,lessons:[]};
for(const l of inv.lessons.filter(l=>dirs.has(l.directory)&&(!course||course===l.course))){
 const preferred=path.join(w,'candidates',l.directory,'lesson.pptx');
 const src=svgMode&&await fs.access(preferred).then(()=>true,()=>false)?preferred:path.join(w,'baseline',l.directory,'lesson.pptx');
 const cand=path.join(w,svgMode?'svg_candidates':'candidates',l.directory,'lesson.pptx');
 const final=path.join(w,svgMode?'validated-svg':'validated',l.directory,'lesson.pptx');
 const qa=path.join(w,svgMode?'pptx_qa-svg':'pptx_qa',l.directory);await fs.mkdir(qa,{recursive:true});await fs.mkdir(path.dirname(final),{recursive:true});
 const hash=sha(await fs.readFile(cand));const receipt=path.join(qa,'finalizer.json');
 if(!await fs.access(final).then(()=>true,()=>false))await finalizePresentation({workspaceDir:w,candidatePath:cand,finalPath:final,
  pythonExecutable:py,integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
  layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),explicitTotalSlideCount:l.slides,
  requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
  fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:src,referenceSha256:sha(await fs.readFile(src))},
  verifyArtifactToolImport:true,receiptPath:receipt});
 if(sha(await fs.readFile(final))!==hash)throw new Error('Candidate changed through finalization');
 const verified=JSON.parse(await fs.readFile(receipt,'utf8'));
 if(verified.finalSha256!==hash||verified.firstPartyImport?.passed!==true)throw new Error('Stale validation receipt');
 const p=await PresentationFile.importPptx(await FileBlob.load(final));
 const inspect=await p.inspect({select:'$.slides[*]',include:['id','index','title','elements.id','elements.kind','elements.text','notes.text']});await fs.writeFile(path.join(qa,'inspect.ndjson'),inspect.ndjson+'\n');
 const rendered=[];
 for(let i=0;i<p.slides.items.length;i++){
  const out=path.join(qa,`slide-${String(i+1).padStart(2,'0')}.png`);
  if(!await fs.access(out).then(()=>true,()=>false))await fs.writeFile(out,Buffer.from(await(await p.export({slide:p.slides.items[i],format:'png',scale:1})).arrayBuffer()));
  rendered.push({page:i+1,path:out,sha256:sha(await fs.readFile(out)),pptxSha256:hash,modified:(svgMode?svgProof.records:plan.pages).some(pg=>pg.directory===l.directory&&pg.page===i+1)});
 }
 report.lessons.push({directory:l.directory,course:l.course,lessonNo:l.lessonNo,slides:p.slides.items.length,sha256:hash,finalizerReceipt:receipt,rendered});
 await fs.writeFile(path.join(w,`pptx_validation_${svgMode?'svg_':''}${course||'all'}.json`),JSON.stringify(report,null,2));
 console.log(JSON.stringify({phase:'finalized-rendered',course:l.course,lessonNo:l.lessonNo,slides:p.slides.items.length}));
}
report.passed=true;await fs.writeFile(path.join(w,`pptx_validation_${svgMode?'svg_':''}${course||'all'}.json`),JSON.stringify(report,null,2));

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const work=await fs.realpath('tmp/physics_notation_20261018');
const plan=JSON.parse(await fs.readFile(path.join(work,'plan.json'),'utf8'));
const course=process.argv[2];
const revision=process.argv[3]||'text';
if(!['text','media'].includes(revision))throw new Error('Invalid revision');
const lessons=plan.lessons.filter(l=>(!course||l.course===course)&&(revision==='media'?l.notationMediaUpdated:l.records.length>0));
const skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations';
const python='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const report={passed:false,lessons:[]};
for(const l of lessons){
  const src=path.join(work,'baseline',l.directory,'lesson.pptx');
  const candidate=path.join(work,revision==='text'?'candidates':'media_candidates',l.directory,'lesson.pptx');
  const final=path.join(work,revision==='text'?'validated':'validated-media',l.directory,'lesson.pptx');
  const qa=path.join(work,revision==='text'?'pptx_qa':'pptx_qa-media',l.directory);
  await fs.mkdir(qa,{recursive:true});await fs.mkdir(path.dirname(final),{recursive:true});
  const hash=sha(await fs.readFile(candidate));
  const receipt=path.join(qa,'finalizer.json');
  if(!await fs.access(final).then(()=>true,()=>false))await finalizePresentation({workspaceDir:work,candidatePath:candidate,finalPath:final,
    pythonExecutable:python,integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),
    layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
    explicitTotalSlideCount:l.slides,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],
    layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
    fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:src,referenceSha256:sha(await fs.readFile(src))},
    verifyArtifactToolImport:true,receiptPath:receipt});
  if(sha(await fs.readFile(final))!==hash)throw new Error('Finalizer changed preservation-first candidate');
  const verified=JSON.parse(await fs.readFile(receipt,'utf8'));
  if(verified.finalSha256!==hash||verified.firstPartyImport?.passed!==true)throw new Error('Stale finalizer receipt');
  const p=await PresentationFile.importPptx(await FileBlob.load(final));
  const inspected=await p.inspect({select:'$.slides[*]',include:['id','index','title','elements.id','elements.kind','elements.text','notes.text']});
  await fs.writeFile(path.join(qa,'inspect.ndjson'),inspected.ndjson+'\n');
  const rendered=[];
  for(let i=0;i<p.slides.items.length;i++){
    const blob=await p.export({slide:p.slides.items[i],format:'png',scale:1});
    const out=path.join(qa,`slide-${String(i+1).padStart(2,'0')}.png`);
    const bytes=Buffer.from(await blob.arrayBuffer());await fs.writeFile(out,bytes);
    rendered.push({page:i+1,path:out,sha256:sha(bytes),pptxSha256:hash});
  }
  report.lessons.push({course:l.course,lessonNo:l.lessonNo,directory:l.directory,sha256:hash,
    slideCount:p.slides.items.length,rendered,finalizerReceipt:receipt});
  await fs.writeFile(path.join(work,`pptx_validation_${revision}_${course||'all'}.json`),JSON.stringify(report,null,2));
  console.log(JSON.stringify({course:l.course,lessonNo:l.lessonNo,phase:'passed',slides:p.slides.items.length}));
}
report.passed=true;
await fs.writeFile(path.join(work,`pptx_validation_${revision}_${course||'all'}.json`),JSON.stringify(report,null,2));

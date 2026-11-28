import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const W=await fs.realpath('tmp/physics_history_layout_recheck_20261019'),R=path.join(W,'repair'),spec=JSON.parse(await fs.readFile(path.join(R,'repair_spec.json'),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations';
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const candidate=path.join(R,'candidate/lesson.pptx'),final=path.join(R,'final/lesson.pptx'),src=path.join(R,'baseline',spec.directory,'lesson.pptx'),qa=path.join(R,'qa');await fs.mkdir(qa,{recursive:true});await fs.mkdir(path.dirname(final),{recursive:true});
await finalizePresentation({workspaceDir:R,candidatePath:candidate,finalPath:final,pythonExecutable:'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 explicitTotalSlideCount:32,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
 fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:src,referenceSha256:sha(await fs.readFile(src))},verifyArtifactToolImport:true,receiptPath:path.join(qa,'finalizer.json')});
const hash=sha(await fs.readFile(final));if(hash!==sha(await fs.readFile(candidate)))throw new Error('Finalizer changed exact candidate');
const p=await PresentationFile.importPptx(await FileBlob.load(final)),rendered=[];
for(let i=0;i<p.slides.items.length;i++){const out=path.join(qa,`slide-${String(i+1).padStart(2,'0')}.png`),b=Buffer.from(await(await p.export({slide:p.slides.items[i],format:'png',scale:i===3?2:1})).arrayBuffer());await fs.writeFile(out,b);rendered.push({page:i+1,path:out,sha256:sha(b)});}
await fs.writeFile(path.join(qa,'history.layout.json'),await(await p.slides.items[3].export({format:'layout'})).text());
const montage=await p.export({format:'webp',montage:true,scale:.25});await fs.writeFile(path.join(qa,'whole-deck.webp'),Buffer.from(await montage.arrayBuffer()));
await fs.writeFile(path.join(R,'pptx_validation.json'),JSON.stringify({passed:true,pptxSha256:hash,slideCount:p.slides.items.length,rendered,receiptPath:path.join(qa,'finalizer.json')},null,2));
console.log(JSON.stringify({passed:true,renderedPages:rendered.length,pptxSha256:hash}));

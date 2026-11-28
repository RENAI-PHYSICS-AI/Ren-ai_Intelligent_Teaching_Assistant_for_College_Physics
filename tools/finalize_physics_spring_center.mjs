// Validate the preservation-first package, not the private authoring round trip.
import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
import {finalizePresentation} from 'file:///D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations/container_tools/artifact_tool_utils.mjs';
process.env.RUNTIME_NODE_MODULES='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const w=await fs.realpath('tmp/physics_spring_center_20261019'),b=JSON.parse(await fs.readFile(path.join(w,'baseline.json'),'utf8')),
 skill='D:/Data_Codex/.codex/plugins/cache/openai-primary-runtime/presentations/26.1011.51657/skills/presentations',sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const src=path.join(w,'baseline',b.directory,'lesson.pptx'),candidate=path.join(w,'candidate-r3','lesson.pptx'),final=path.join(w,'final-r3','lesson.pptx');
await fs.mkdir(path.join(w,'final-r3'),{recursive:true});await fs.mkdir(path.join(w,'qa-r3'),{recursive:true});
await finalizePresentation({workspaceDir:w,candidatePath:candidate,finalPath:final,pythonExecutable:'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',
 integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),
 explicitTotalSlideCount:36,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
 fontPolicy:{basis:'reference',families:['Microsoft YaHei'],referencePath:src,referenceSha256:sha(await fs.readFile(src))},verifyArtifactToolImport:true,receiptPath:path.join(w,'qa-r3','finalizer.json')});
if(sha(await fs.readFile(final))!==sha(await fs.readFile(candidate)))throw new Error('Unexpected final mutation');
const p=await PresentationFile.importPptx(await FileBlob.load(final));if(p.slides.items.length!==36)throw new Error('Slide count');
for(let i=0;i<36;i++)await fs.writeFile(path.join(w,'qa-r3',`slide-${String(i+1).padStart(2,'0')}.png`),Buffer.from(await(await p.export({slide:p.slides.items[i],format:'png',scale:1})).arrayBuffer()));
console.log('Finalized and rendered all 36 slides.');

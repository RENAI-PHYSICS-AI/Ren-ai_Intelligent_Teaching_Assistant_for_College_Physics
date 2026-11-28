import fs from 'node:fs/promises';import path from 'node:path';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const w=await fs.realpath('tmp/physics_spring_center_20261019'),b=JSON.parse(await fs.readFile(path.join(w,'baseline.json'),'utf8'));
const p=await PresentationFile.importPptx(await FileBlob.load(path.join(w,'baseline',b.directory,'lesson.pptx')));
await fs.mkdir(path.join(w,'before'),{recursive:true});
const inspect=await p.inspect({select:'$.slides[29,30]',include:['id','index','layout','elements.id','elements.kind','elements.name','elements.position','elements.alt','elements.text']});
await fs.writeFile(path.join(w,'before','inspect.ndjson'),inspect.ndjson+'\n');
for(const index of [29,30]){const s=p.slides.items[index];await fs.writeFile(path.join(w,'before',`slide-${index+1}.png`),Buffer.from(await(await p.export({slide:s,format:'png',scale:1})).arrayBuffer()));await fs.writeFile(path.join(w,'before',`slide-${index+1}.layout.json`),await(await s.export({format:'layout'})).text());}
console.log(inspect.ndjson);

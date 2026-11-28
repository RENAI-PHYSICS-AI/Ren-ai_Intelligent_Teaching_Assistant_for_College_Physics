import fs from 'node:fs/promises';import path from 'node:path';import crypto from 'node:crypto';
import {FileBlob,PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
const W=await fs.realpath('tmp/physics_history_layout_recheck_20261019'),inventory=JSON.parse(await fs.readFile(path.join(W,'inventory.json'),'utf8'));
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const courses=process.argv.find(x=>x.startsWith('--courses='))?.slice(10).split(',');const report={passed:false,pages:[]};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const r of inventory.pages){if(courses&&!courses.includes(r.course))continue;
 const bytes=await fs.readFile(r.pptxPath);if(sha(bytes)!==r.pptxSha256)throw new Error('Concurrent public edit');
 const p=await PresentationFile.importPptx(await FileBlob.load(r.pptxPath)),s=p.slides.items[r.page-1],out=path.join(W,'renders',r.directory);await fs.mkdir(out,{recursive:true});
 const png=path.join(out,'pptx-history.png'),layout=path.join(out,'pptx-history.layout.json'),buffer=Buffer.from(await(await p.export({slide:s,format:'png',scale:2})).arrayBuffer());
 await fs.writeFile(png,buffer);await fs.writeFile(layout,await(await s.export({format:'layout'})).text());
 const inspected=await p.inspect({select:`$.slides[${r.page-1}]`,include:['id','index','title','layout','elements.id','elements.kind','elements.text','elements.position']});await fs.writeFile(path.join(out,'inspect.ndjson'),inspected.ndjson+'\n');
 report.pages.push({...r,png,layout,pngSha256:sha(buffer)});console.log(JSON.stringify({course:r.course,lesson:r.lessonNo,page:r.page,phase:'rendered'}));
}
report.passed=true;await fs.writeFile(path.join(W,'render_receipt_'+(courses?.join('_')??'all')+'.json'),JSON.stringify(report,null,2));

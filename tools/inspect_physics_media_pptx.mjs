// Read-only Artifact Tool import/inspection and optional PNG export. This tool
// never re-exports PPTX; unsupported media import cannot damage the package.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {FileBlob, PresentationFile} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import {FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';

const args=process.argv.slice(2);
const opt=(key,fallback=null)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const file=path.resolve(opt('--file'));
const source=opt('--source')?path.resolve(opt('--source')):null;
const out=path.resolve(opt('--out-dir'));
const pages=String(opt('--slides','')).split(',').filter(Boolean).map(Number);
const expected=Number(opt('--expected-count','0'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
if(pages.some(x=>!Number.isSafeInteger(x)||x<1))throw new Error('--slides must be 1-based comma-separated numbers');
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
await fs.mkdir(out,{recursive:true});
const report={schema:'physics.media.artifact-inspection/v1',passed:false,finalPath:file,sourcePath:source,checks:[],
 limitations:['Static Artifact Tool rendering verifies the poster/layout, not actual PowerPoint video playback.'],rendered:[]};
async function inspect(input,label){
 const before=await fs.readFile(input),p=await PresentationFile.importPptx(await FileBlob.load(input));
 const result=await p.inspect({select:'$.slides[*]',include:['id','index','title','notes.text','elements.id','elements.kind','elements.alt','elements.text']});
 await fs.writeFile(path.join(out,`${label}.inspect.ndjson`),result.ndjson+'\n');
 const layouts=await p.inspect({kind:'layout',maxChars:12000});
 await fs.writeFile(path.join(out,`${label}.layouts.ndjson`),layouts.ndjson+'\n');
 const after=await fs.readFile(input);
 if(sha(before)!==sha(after))throw new Error(`Read-only import changed ${input}`);
 report.checks.push({label,path:input,sha256:sha(before),slideCount:p.slides.items.length,imported:true,inspectionRecords:result.recordCount,
   masters:p.masters.items.map(m=>({id:m.id,name:m.name})),unchangedOnDisk:true});
 return p;
}
if(source)await inspect(source,'source');
const p=await inspect(file,'final');
if(expected&&p.slides.items.length!==expected)throw new Error(`Expected ${expected}, got ${p.slides.items.length}`);
for(const page of pages){
 const slide=p.slides.items[page-1];if(!slide)throw new Error(`No page ${page}`);
 const rendered=await p.export({slide,format:'png',scale:1});
 const bytes=Buffer.from(await rendered.arrayBuffer()),target=path.join(out,`slide-${String(page).padStart(2,'0')}.png`);
 await fs.writeFile(target,bytes);
 const layout=await slide.export({format:'layout'});
 await fs.writeFile(target.replace(/\.png$/,'.layout.json'),await layout.text());
 report.rendered.push({page,path:target,sha256:sha(bytes)});
}
report.passed=true;
await fs.writeFile(path.join(out,'artifact_inspection.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:report.passed,checks:report.checks.map(x=>({label:x.label,slideCount:x.slideCount})),rendered:report.rendered.map(x=>x.page)}));

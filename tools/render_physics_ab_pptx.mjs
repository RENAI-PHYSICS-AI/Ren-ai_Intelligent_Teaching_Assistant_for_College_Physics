import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { PresentationFile, FileBlob } from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
import { FontLibrary } from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';

FontLibrary.use('Microsoft YaHei', ['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const args=process.argv.slice(2),get=key=>args[args.indexOf(key)+1];
const stage=path.resolve(get('--stage')), qa=path.resolve(get('--qa'));
const only=args.includes('--only')?get('--only'):null;
const onlyKeys=new Set(only?only.split(',').map(x=>x.trim()):[]);
const manifestName=args.includes('--partial')?'pptx_manifest_partial.json':args.includes('--progress')?'pptx_manifest_progress.json':'pptx_manifest.json';
const manifest=JSON.parse(await fs.readFile(path.join(stage,manifestName),'utf8'));
const selected=manifest.artifacts.filter(x=>!only || onlyKeys.has(`${x.course}:${x.lessonNo}`));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const report={renderer:'artifact-tool import of final PPTX; Microsoft Office automation unavailable',width:1280,height:720,artifacts:[],errors:[]};
await fs.mkdir(qa,{recursive:true});
if(args.includes('--resume')) {
  try { const previous=JSON.parse(await fs.readFile(path.join(qa,'render_audit.json'),'utf8'));report.artifacts=previous.artifacts; }
  catch(e) {if(e.code!=='ENOENT')throw e;}
}
for (const a of selected) {
  const file=path.join(stage,a.pptx), bytes=await fs.readFile(file), hash=sha(bytes);
  if(hash!==a.pptxSha256)throw new Error('Final PPTX hash changed');
  const prior=report.artifacts.find(x=>x.course===a.course&&x.lessonNo===a.lessonNo);
  if(prior) {
    if(prior.pptxSha256!==hash || prior.pngs.length!==a.slideCount)throw new Error('Stale render audit');
    for(const png of prior.pngs)if(sha(await fs.readFile(png.path))!==png.sha256)throw new Error('Stale rendered PNG');
    continue;
  }
  const p=await PresentationFile.importPptx(await FileBlob.load(file));
  if(p.slides.items.length!==a.slideCount)throw new Error('Final PPTX slide count changed');
  const dir=path.join(qa,a.directory);await fs.mkdir(dir,{recursive:true});
  const record={course:a.course,lessonNo:a.lessonNo,slideCount:a.slideCount,pptxSha256:hash,pngs:[],errors:[]};
  for(let i=0;i<p.slides.items.length;i++) {
    const png=await p.export({slide:p.slides.items[i],format:'png',scale:1});
    const data=Buffer.from(await png.arrayBuffer()), output=path.join(dir,`slide-${String(i+1).padStart(2,'0')}.png`);
    await fs.writeFile(output,data);
    record.pngs.push({page:i+1,path:output,sha256:sha(data)});
  }
  if(sha(await fs.readFile(file))!==hash)throw new Error('Rendering changed final PPTX');
  report.artifacts.push(record);
  await fs.writeFile(path.join(qa,'render_audit.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({course:a.course,lessonNo:a.lessonNo,rendered:record.pngs.length}));
}



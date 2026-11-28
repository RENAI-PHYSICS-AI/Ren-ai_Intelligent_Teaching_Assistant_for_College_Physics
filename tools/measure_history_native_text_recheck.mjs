import fs from 'node:fs/promises';
import path from 'node:path';
import {Canvas,FontLibrary} from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';
const work=await fs.realpath(process.argv[2]||'tmp/physics_history_layout_recheck_20261019');
const input=JSON.parse(await fs.readFile(path.join(work,'geometry_inputs.json'),'utf8'));
FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
const canvas=new Canvas(1,1),ctx=canvas.getContext('2d'),records=[];
for(const page of input.records)for(const shape of page.nativeTextShapes){
 ctx.font=`${shape.bold?'bold ':'normal '}${shape.fontSize}px "Microsoft YaHei"`;
 const lines=shape.lines.map(text=>{const m=ctx.measureText(text);return {text,width:m.width,
  actualLeft:m.actualBoundingBoxLeft,actualRight:m.actualBoundingBoxRight,
  actualAscent:m.actualBoundingBoxAscent,actualDescent:m.actualBoundingBoxDescent};});
 const maxLineWidth=Math.max(...lines.map(x=>x.width));
 const ascent=Math.max(...lines.map(x=>x.actualAscent)),descent=Math.max(...lines.map(x=>x.actualDescent));
 records.push({id:shape.id,font:ctx.font,maxLineWidth,inkHeightEstimate:Math.max(0,lines.length-1)*shape.fontSize*shape.lineSpacing+ascent+descent,lines});
}
await fs.writeFile(path.join(work,'native_text_metrics.json'),JSON.stringify({fontFamily:'Microsoft YaHei',measurement:'Native installed font through skia-canvas; no slide rendering or edits',records},null,2)+'\n');
console.log(JSON.stringify({measuredTextShapes:records.length}));

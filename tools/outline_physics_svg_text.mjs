// Companion to normalize_physics_pptx_xml.py: outline existing SVG labels.
// Input / output are JSON over standard input / output, never asset files.
import fs from 'node:fs';
import { Canvas, FontLibrary, Path2D } from 'file:///C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js';

FontLibrary.use('Microsoft YaHei',['C:/Windows/Fonts/msyh.ttc','C:/Windows/Fonts/msyhbd.ttc']);
FontLibrary.use('Cambria',['C:/Windows/Fonts/cambria.ttc']);
FontLibrary.use('Segoe UI Symbol',['C:/Windows/Fonts/seguisym.ttf']);
const request=JSON.parse(fs.readFileSync(0,'utf8'));
const context=new Canvas(1,1).getContext('2d');
context.textBaseline='alphabetic';
context.textWrap=false;
context.fontHinting=false;
const result=[];
for (const label of request.labels) {
  context.font=`normal ${label.weight??400} ${label.fontSize}px "Microsoft YaHei", "Segoe UI Symbol", "Cambria", sans-serif`;
  const fraction=({start:0,middle:0.5,end:1})[label.anchor];
  if (fraction===undefined) throw new Error(`Unsupported SVG anchor: ${label.anchor}`);
  context.textAlign='left';
  const width=context.measureText(label.text).width;
  const outlined=new Path2D();
  const missing=[];
  const tofu=context.outlineText('\uFFFF').d;
  let prefix='';
  // Skia outlineText of a mixed-font run can double its fallback-run offset.
  // Outline one Unicode scalar at a time, using shaped prefix advances for the
  // positions. Existing Unicode subscript glyphs come from Segoe UI Symbol.
  for (const character of [...label.text]) {
    prefix+=character;
    const glyph=context.outlineText(character);
    if (glyph.d && glyph.d===tofu && character!=='\uFFFF') missing.push(character);
    const offset=context.measureText(prefix).width-context.measureText(character).width-width*fraction;
    outlined.addPath(glyph,{a:1,b:0,c:0,d:1,e:offset,f:0});
  }
  result.push({d:outlined.d,width,bounds:outlined.bounds,font:context.font,missing});
}
process.stdout.write(JSON.stringify({labels:result}));

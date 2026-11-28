#!/usr/bin/env node
// Capture the saved source DOM's soft wraps; never alter published content.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let layoutRoot=path.join(root,'tmp/physics_pptx_20261003/source_layout');
let sourceRoot='D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const moduleRoot='C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const posix=value=>value.split(path.sep).join('/');
const args=process.argv.slice(2);
let only=null;
for(let i=0;i<args.length;i++) {
  if(args[i]==='--only') only=args[++i];
  else if(args[i]==='--layout-root') layoutRoot=args[++i];
  else if(args[i]==='--source-root') sourceRoot=args[++i];
  else throw new Error(`Unknown argument ${args[i]}`);
}
layoutRoot=path.resolve(layoutRoot);
sourceRoot=path.resolve(sourceRoot);
const onlyKeys=new Set(only?only.split(',').map(key=>key.trim()):[]);
if([...onlyKeys].some(key=>!/^大学物理[12]:\d+$/.test(key))) throw new Error('Use --only 大学物理1:2,大学物理2:1');

async function sourceSnapshot(manifest) {
  const files=new Set(['manifest.json','build-report.json']);
  for(const artifact of manifest.artifacts) {
    files.add(artifact.markdown);files.add(artifact.pdf);
    const assets=path.join(artifact.directory,'assets');
    for(const name of await fs.readdir(path.join(sourceRoot,assets))) {
      const relative=path.join(assets,name);
      if((await fs.stat(path.join(sourceRoot,relative))).isFile()) files.add(posix(relative));
    }
  }
  const hashes={};
  for(const relative of [...files].sort()) hashes[relative]=sha(await fs.readFile(path.join(sourceRoot,relative)));
  return hashes;
}

function unchanged(before,after,label) {
  const changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k]);
  if(changed.length) throw new Error(`${label} changed: ${changed.join(', ')}`);
}

function originalLayoutView(layout) {
  const copy=structuredClone(layout);delete copy.lineBreakCapture;
  for(const page of copy.pages) for(const block of page.textBlocks) {
    delete block.sourceLines;delete block.lineBreakOffsets;
  }
  return JSON.stringify(copy);
}

async function capture(page) {
  return page.evaluate(()=> {
    const round=n=>Math.round(n*1000)/1000;
    const candidatesFor=slide=>[...slide.querySelectorAll('h1,h3,p,li,.slide__title,.slide__page-role,figcaption>span,footer>span,.slide__duration-badge')]
      .filter(node=>!node.closest('.sr-only')&&!(node.tagName==='LI'&&node.querySelector('p')));
    return [...document.querySelectorAll('.slide')].map(slide=> {
      const origin=slide.getBoundingClientRect();
      const blocks=candidatesFor(slide).map((element,index)=> {
        const sourceText=element.textContent.trim();if(!sourceText) return null;
        const style=getComputedStyle(element);
        const fontSize=parseFloat(style.fontSize);
        const lineHeight=style.lineHeight==='normal'?fontSize*1.2:parseFloat(style.lineHeight);
        // A script glyph can shift vertically by a fraction of a line. A new
        // baseline requires a >0.6 main-line-height transition, not a new rect.
        const threshold=Math.max(lineHeight*.6,fontSize*.65);
        const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
        const nodes=[];let raw='';
        for(let node=walker.nextNode();node;node=walker.nextNode()) {
          if(node.parentElement.closest('.sr-only')) continue;
          nodes.push({node,start:raw.length});raw+=node.textContent;
        }
        if(raw.trim()!==sourceText) throw new Error('DOM walker text differs from source block');
        const trimStart=raw.search(/\S/u),trimEnd=raw.length-(raw.match(/\s*$/u)?.[0].length??0);
        const glyphs=[],nodeRects=[];
        for(const item of nodes) {
          const range=document.createRange();range.selectNodeContents(item.node);
          const script=!!item.node.parentElement.closest('sub,sup');
          for(const rect of range.getClientRects()) if(rect.width>0&&rect.height>0) nodeRects.push({top:rect.top,height:rect.height,script});
          let local=0;
          for(const character of item.node.textContent) {
            const end=local+character.length,absolute=item.start+local;
            if(absolute>=trimStart&&absolute<trimEnd) {
              range.setStart(item.node,local);range.setEnd(item.node,end);
              const rect=range.getBoundingClientRect();
              glyphs.push({offset:absolute-trimStart,end:Math.min(item.start+end,trimEnd)-trimStart,character,
                top:rect.top,left:rect.left,width:rect.width,height:rect.height,script});
            }
            local=end;
          }
        }
        const visible=glyphs.filter(g=>/\S/u.test(g.character)&&g.height>0&&g.width>0);
        if(!visible.length) throw new Error(`No visible source glyphs: ${sourceText}`);
        const groups=[];
        for(const glyph of visible) {
          let current=groups.at(-1);
          if(!current||glyph.top-current.anchor>threshold) {
            current={anchor:glyph.top,start:glyph.offset,glyphs:[]};groups.push(current);
          } else if(current.anchor-glyph.top>threshold) {
            throw new Error(`Nonmonotonic source line order: ${sourceText}`);
          }
          current.glyphs.push(glyph);
          // Prefer a full-sized normal glyph as the stable line baseline.
          if(!glyph.script) current.anchor=glyph.top;
        }
        // A wrap's preceding whitespace belongs to the previous line. This
        // preserves every source character while putting the new run exactly
        // at the first visible glyph on the next CSS line.
        const offsets=groups.slice(1).map(group=>group.start);
        const bounds=[0,...offsets,sourceText.length];
        const lines=bounds.slice(0,-1).map((start,i)=>sourceText.slice(start,bounds[i+1]));
        if(lines.join('')!==sourceText) throw new Error('Captured lines changed text');
        if(offsets.some((n,i)=>n<=0||n>=sourceText.length||(i&&n<=offsets[i-1]))) throw new Error('Invalid UTF-16 line offsets');
        const rects=groups.map(group=> {
          const left=Math.min(...group.glyphs.map(g=>g.left));
          const top=Math.min(...group.glyphs.map(g=>g.top));
          const right=Math.max(...group.glyphs.map(g=>g.left+g.width));
          const bottom=Math.max(...group.glyphs.map(g=>g.top+g.height));
          return {x:round(left-origin.left),y:round(top-origin.top),width:round(right-left),height:round(bottom-top)};
        });
        // Independently inspect Range rectangles for each whole text node.
        // Script-only boxes must not manufacture extra lines.
        const normalRects=nodeRects.filter(r=>!r.script).sort((a,b)=>a.top-b.top);
        const anchors=[];
        for(const rect of normalRects) if(!anchors.length||rect.top-anchors.at(-1)>threshold) anchors.push(rect.top);
        if(anchors.length&&anchors.length!==groups.length) throw new Error(`Range line-count mismatch ${anchors.length}/${groups.length}: ${sourceText}`);
        const box=element.getBoundingClientRect();
        if(rects.some(rect=>rect.y<box.top-origin.top-lineHeight*.6||rect.y+rect.height>box.bottom-origin.top+lineHeight*.6)) throw new Error('Captured source line lies outside its block');
        return {id:`text-${String(index+1).padStart(2,'0')}`,sourceText,sourceLines:lines,lineBreakOffsets:offsets,
          evidence:{lineCount:groups.length,rangeLineCount:anchors.length||groups.length,utf16Length:sourceText.length,
            glyphCount:glyphs.length,scriptGlyphs:glyphs.filter(g=>g.script).length,lineHeight:round(lineHeight),lineRects:rects}};
      }).filter(Boolean);
      return {page:Number(slide.dataset.slide),blocks};
    });
  });
}

const manifest=JSON.parse(await fs.readFile(path.join(sourceRoot,'manifest.json'),'utf8'));
const before=await sourceSnapshot(manifest);
const selected=manifest.artifacts.filter(a=>!only||onlyKeys.has(`${a.course}:${a.lessonNo}`));
if(!selected.length) throw new Error('No selected lessons');
const require=createRequire(path.join(moduleRoot,'package.json'));
const {chromium}=require('playwright');
const browser=await chromium.launch({executablePath:edge,headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run']});
const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});
const page=await context.newPage();await page.emulateMedia({media:'print'});
await page.route('**/*',async route=>/^https?:/i.test(route.request().url())?route.abort('blockedbyclient'):route.continue());
const results=[];
try {
  for(const artifact of selected) {
    const dir=path.join(layoutRoot,artifact.directory),layoutPath=path.join(dir,'layout.json'),htmlPath=path.join(dir,'source.html');
    const layout=JSON.parse(await fs.readFile(layoutPath,'utf8'));
    const original=originalLayoutView(layout);
    const html=await fs.readFile(htmlPath,'utf8'),htmlSha=sha(html);
    if(layout.sourceHtmlSha256!==htmlSha) throw new Error(`Saved HTML checksum mismatch ${artifact.directory}`);
    await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
    const captured=await capture(page);
    if(captured.length!==layout.pages.length) throw new Error('Page count mismatch');
    let blocks=0,multilineBlocks=0,lines=0,scriptBlocks=0;
    const evidence=[];
    for(let pi=0;pi<layout.pages.length;pi++) {
      const target=layout.pages[pi],fresh=captured[pi];
      if(target.page!==fresh.page||target.textBlocks.length!==fresh.blocks.length) throw new Error('DOM/layout block count mismatch');
      for(let bi=0;bi<target.textBlocks.length;bi++) {
        const block=target.textBlocks[bi],record=fresh.blocks[bi];
        if(block.id!==record.id||block.sourceText!==record.sourceText||block.text!==record.sourceText) throw new Error(`DOM/layout text mismatch ${artifact.directory} P${target.page} B${bi}`);
        block.sourceLines=record.sourceLines;block.lineBreakOffsets=record.lineBreakOffsets;
        blocks++;lines+=record.sourceLines.length;if(record.sourceLines.length>1) multilineBlocks++;if(record.evidence.scriptGlyphs) scriptBlocks++;
        evidence.push({page:target.page,blockId:block.id,kind:block.kind,textSha256:sha(block.sourceText),...record.evidence});
      }
    }
    if(originalLayoutView(layout)!==original) throw new Error('Capture changed an existing layout field');
    if(sha(await fs.readFile(htmlPath))!==htmlSha) throw new Error('Capture changed saved HTML');
    layout.lineBreakCapture={method:'saved fitted DOM per-codepoint Range rectangles',offsetEncoding:'UTF-16',
      offsetsMeaning:'internal starts of subsequent source CSS lines, excluding 0 and text length',
      sourceLinesType:'string[]; concatenation exactly equals sourceText',sourceHtmlSha256:htmlSha,capturedAt:new Date().toISOString(),
      blocks,multilineBlocks,lines,scriptBlocks};
    await fs.writeFile(layoutPath,JSON.stringify(layout,null,2)+'\n');
    const result={course:artifact.course,lessonNo:artifact.lessonNo,directory:artifact.directory,pages:layout.pages.length,
      blocks,multilineBlocks,lines,scriptBlocks,sourceHtmlSha256:htmlSha,evidence};
    results.push(result);
    console.log(JSON.stringify({phase:'lesson',course:result.course,lessonNo:result.lessonNo,pages:result.pages,blocks,multilineBlocks,lines,scriptBlocks}));
  }
} finally {await browser.close();}
const after=await sourceSnapshot(manifest);unchanged(before,after,'Published source');
const report={schemaVersion:1,capturedAt:new Date().toISOString(),selected:only??'all',lessons:results.length,
  pages:results.reduce((n,r)=>n+r.pages,0),blocks:results.reduce((n,r)=>n+r.blocks,0),multilineBlocks:results.reduce((n,r)=>n+r.multilineBlocks,0),
  lines:results.reduce((n,r)=>n+r.lines,0),sourceIntegrity:{checkedFiles:Object.keys(before).length,changedFiles:[],before,after},results};
const reportPath=path.join(layoutRoot,only?'linebreak-smoke-report.json':'linebreak-report.json');
await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({phase:'done',lessons:report.lessons,pages:report.pages,blocks:report.blocks,multilineBlocks:report.multilineBlocks,
  unchangedSourceFiles:report.sourceIntegrity.checkedFiles,report:reportPath}));

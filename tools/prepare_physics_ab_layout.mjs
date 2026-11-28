#!/usr/bin/env node
// Read the published Markdown, never rebuild or alter the published lessons.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  EquationRenderer, fitDenseText, inspectDom, validateDomReport,
} from './build_physics_lessons.mjs';

const root = path.resolve(process.cwd());
let outputRoot = path.join(root, 'tmp/physics_pptx_20261003/source_layout');
const defaultSource = 'D:/OneDrive/桌面/仁爱学院/2_自己的教学文档/00_长期教学资源/大学物理与实验/01_大学物理/05_个人维护课件/new';
const moduleRoot = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const cacheDir = path.join(root, 'tmp/.physics-equation-cache');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// The published PDF embeds MicrosoftYaHei. Noto may have become available since
// publication; pin the original PDF font in this new HTML only, not in the theme.
const sourceFontCss = 'html,body{font-family:"Microsoft YaHei",sans-serif}.answer-columns--with-visual .slide__visual{min-height:130pt}.answer-columns--with-visual .slide__visual-frame{min-height:128pt}';
const sha = value => createHash('sha256').update(value).digest('hex');
const posix = value => value.split(path.sep).join('/');
const htmlEscape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const round = value => Math.round(value * 1000) / 1000;

function args() {
  const result = { source: defaultSource, out: outputRoot, only: null, refreshLetterSpacing:false, skipCapture:false, resume:false };
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--source') result.source = process.argv[++i];
    else if (arg === '--out') result.out = process.argv[++i];
    else if (arg === '--only') result.only = process.argv[++i];
    else if (arg === '--refresh-letter-spacing') result.refreshLetterSpacing = true;
    else if (arg === '--skip-capture') result.skipCapture = true;
    else if (arg === '--resume') result.resume = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  result.source = path.resolve(result.source);
  result.out = path.resolve(result.out);
  const onlyKeys = result.only ? result.only.split(',').map(key => key.trim()) : [];
  if (onlyKeys.some(key => !/^大学物理[AB]:\d+$/.test(key))) throw new Error('Use --only 大学物理1:1,大学物理2:1');
  result.onlyKeys = new Set(onlyKeys);
  return result;
}

function safeOutput(relative) {
  const target = path.resolve(outputRoot, relative);
  const rel = path.relative(outputRoot, target);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`Unsafe output: ${relative}`);
  return target;
}

async function save(relative, content) {
  const target = safeOutput(relative);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content);
  return target;
}

function normalizeEquation(source) {
  let value = source.trim();
  for (const pattern of [/^\$\$([\s\S]*)\$\$$/, /^\\\[([\s\S]*)\\\]$/, /^\\\(([\s\S]*)\\\)$/]) {
    const match = value.match(pattern);
    if (match) { value = match[1].trim(); break; }
  }
  return value;
}

function splitMarkdown(markdown, artifact) {
  const clean = markdown.replace(/^\uFEFF/, '').replace(/^---\s*\r?\n[\s\S]*?\r?\n---\s*\r?\n/, '');
  const starts = [...clean.matchAll(/<!--\s*slide:\s*(\d+);\s*type:\s*([a-z]+)\s*-->/g)];
  if (starts.length !== artifact.slideCount) throw new Error(`${artifact.course} L${artifact.lessonNo}: Markdown page count mismatch`);
  return starts.map((match, index) => {
    if (Number(match[1]) !== index + 1) throw new Error('Markdown pages are not sequential');
    const raw = clean.slice(match.index, starts[index + 1]?.index ?? clean.length)
      .replace(/(?:\r?\n\s*)---\s*$/, '');
    const heading = raw.match(/^#{1,2}[ \t]+(.+)$/m);
    if (!heading) throw new Error(`Missing heading: ${artifact.course} L${artifact.lessonNo} P${index + 1}`);
    const role = raw.match(/<!--\s*page-role:\s*(.*?)\s*-->/)?.[1] ?? '';
    const speaker = raw.match(/<!--\s*speaker:\s*([\s\S]*?)\s*-->/)?.[1] ?? '';
    const body = raw.replace(/<!--[\s\S]*?-->/g, '').trim();
    const equations = [...body.matchAll(/^\$\$[ \t]*\r?\n([\s\S]*?)\r?\n\$\$[ \t]*$/gm)].map(m => m[1].trim());
    return { page: index + 1, type: match[2], sourceHeading: heading[1], role, speaker, body, equations };
  });
}

async function sourceSnapshot(source, manifest) {
  const files = new Set([path.join(source, 'manifest.json'), path.join(source, 'build-report.json')]);
  for (const artifact of manifest.artifacts) {
    files.add(path.join(source, artifact.markdown));
    // PDFs are newly authored in this workflow, not immutable inputs.
    const assetDir = path.join(source, artifact.directory, 'assets');
    for (const name of await fs.readdir(assetDir)) {
      const asset = path.join(assetDir, name);
      if ((await fs.stat(asset)).isFile()) files.add(asset);
    }
  }
  const snapshot = {};
  for (const file of [...files].sort()) snapshot[posix(path.relative(source, file))] = sha(await fs.readFile(file));
  return snapshot;
}

function assertUnchanged(before, after) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed = [...keys].filter(key => before[key] !== after[key]);
  if (changed.length) throw new Error(`Published sources changed: ${changed.join(', ')}`);
}

function equationHtml(result) {
  if (result.status !== 'svg') throw new Error('Formula must compile as SVG');
  const svg = result.svg.replace(/^<svg\b/, '<svg fill="#f7fbff"');
  const dataURI = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  const extra = /\\begin\{(?:cases|aligned|array)\}/u.test(result.source) ? ' equation--multiline' : '';
  const label = `公式：${result.source}`;
  return `<div class="equation-block${extra}" data-equation-status="svg"><img class="equation-svg" src="${dataURI}" alt="${htmlEscape(label)}"><span class="sr-only">${htmlEscape(label)}</span></div>`;
}

function headingHtml(slide, marked) {
  const role = slide.role
    ? `<span class="slide__page-role${slide.role.includes('参考答案') ? ' slide__page-role--answer' : ''}">${htmlEscape(slide.role)}</span>`
    : '';
  return `<h2><span class="slide__title">${marked.parseInline(slide.sourceHeading)}</span>${role}</h2>`;
}

function visualHtml(visual, compact=false) {
  return `<figure class="slide__visual slide__visual--${visual.layout}"><div class="slide__visual-frame"><img src="${visual.dataURI}" alt="${htmlEscape(visual.alt)}"></div>${compact?'':`<figcaption><span>${htmlEscape(visual.caption)}</span></figcaption>`}</figure>`;
}

function lessonHtmlFromPublishedMarkdown(artifact, slides, visuals, formulaMap, css, marked) {
  const sections = slides.map(slide => {
    const visual = visuals.get(slide.page);
    let body = slide.body;
    if (slide.type !== 'cover') body = body.replace(/^##[ \t]+[^\r\n]+(?:\r?\n)?/m, '').trim();
    body = body.replace(/^\$\$[ \t]*\r?\n([\s\S]*?)\r?\n\$\$[ \t]*$/gm, (_, equation) => equationHtml(formulaMap.get(equation.trim())));
    const imageLines = [...body.matchAll(/^!\[[^\r\n]*\]\(([^\r\n]+)\)[ \t]*$/gm)];
    if (imageLines.length > 1) throw new Error(`Multiple Markdown images: ${artifact.course} L${artifact.lessonNo} P${slide.page}`);
    if (Boolean(imageLines.length) !== Boolean(visual)) throw new Error(`Markdown/manifest visual mismatch: ${artifact.course} L${artifact.lessonNo} P${slide.page}`);
    if (visual) {
      const linked = path.resolve(path.dirname(artifact.markdownPath), imageLines[0][1]);
      if (linked !== visual.sourcePath) throw new Error(`Published SVG link does not match manifest: ${linked}`);
      body = body.replace(/^!\[[^\r\n]*\]\([^\r\n]+\)[ \t]*(?:\r?\n[ \t]*)*\*([^\r\n]+)\*[ \t]*(?=\r?\n|$)/gm, (_, caption) => {
        // Read the actual Markdown caption too, so a local text correction is retained.
        visual.caption = marked.parseInline(caption).replace(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');
        return '';
      }).replace(/^!\[[^\r\n]*\]\([^\r\n]+\)[ \t]*$/gm, '').trim();
    }
    let content;
    const mainAnswer = body.match(/^### 题目[ \t]*\r?\n([\s\S]*?)^### (?:解题过程|参考答案)[ \t]*\r?\n([\s\S]*)$/m);
    if (mainAnswer) {
      content = `${headingHtml(slide, marked)}<div class="answer-columns${visual ? ' answer-columns--with-visual' : ''}"><div class="answer-question">${marked.parse('### 题目\n\n' + mainAnswer[1])}${visual ? visualHtml(visual,true) : ''}</div><div class="answer-solution">${marked.parse('### 参考答案\n\n' + mainAnswer[2])}</div></div>`;
    } else if (visual) {
      content = `${headingHtml(slide, marked)}<div class="slide__body slide__body--${visual.layout}"><div class="slide__text">${marked.parse(body, {gfm:true,breaks:false})}</div>${visualHtml(visual)}</div>`;
    } else if (slide.type === 'cover') {
      content = marked.parse(body, {gfm:true,breaks:false});
    } else content = `${headingHtml(slide, marked)}${marked.parse(body, {gfm:true,breaks:false})}`;
    const badge = slide.type === 'cover' ? '<div class="slide__duration-badge">2课时 · 90分钟</div>' : '';
    return `<section class="slide slide--${slide.type}${visual ? ' slide--has-visual' : ''}" data-slide="${slide.page}" data-slide-type="${slide.type}" data-slide-role="${htmlEscape(slide.role)}"><div class="slide__content">${content}</div>${badge}<footer class="slide__footer" aria-label="页脚"><span class="slide__footer-course">${htmlEscape(artifact.course)}</span><span class="slide__footer-lesson">第${String(artifact.lessonNo).padStart(2, '0')}课 · ${htmlEscape(artifact.title)}</span><span class="slide__footer-page">${slide.page}/${slides.length}</span></footer></section>`;
  });
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${htmlEscape(artifact.course)} 第${artifact.lessonNo}课 ${htmlEscape(artifact.title)}</title><style>${css}</style><style data-source-font="published-pdf">${sourceFontCss}</style></head><body><main class="deck">${sections.join('\n')}</main></body></html>`;
}

async function extractLayout(page) {
  return page.evaluate(() => {
    const round = value => Math.round(value * 1000) / 1000;
    const color = value => value;
    const fontFamily = style => style.fontFamily.split(',')[0].replaceAll('"', '').replaceAll("'", '').trim();
    const styleInfo = style => ({
      fontSize: round(parseFloat(style.fontSize)), fontFamily: style.fontFamily,
      typeface: fontFamily(style), color: color(style.color), bold: Number(style.fontWeight) >= 600,
      fontWeight: style.fontWeight, italic: style.fontStyle === 'italic',
      underline: style.textDecorationLine.includes('underline'), strikeThrough: style.textDecorationLine.includes('line-through'),
      lineHeight: style.lineHeight === 'normal' ? null : round(parseFloat(style.lineHeight)),
      letterSpacing: style.letterSpacing === 'normal' ? 0 : round(parseFloat(style.letterSpacing)),
      alignment: ['start','normal'].includes(style.textAlign) ? 'left' : style.textAlign,
    });
    return [...document.querySelectorAll('.slide')].map(slide => {
      const origin = slide.getBoundingClientRect();
      const rect = box => ({x:round(box.left-origin.left), y:round(box.top-origin.top), width:round(box.width), height:round(box.height)});
      const candidates = [...slide.querySelectorAll('h1,h3,p,li,.slide__title,.slide__page-role,figcaption>span,footer>span,.slide__duration-badge')]
        .filter(node => !node.closest('.sr-only') && !(node.tagName === 'LI' && node.querySelector('p')));
      const textBlocks = candidates.map((node, index) => {
        const sourceText = node.textContent.trim();
        if (!sourceText) return null;
        const nodeStyle = getComputedStyle(node);
        const baseStyle = styleInfo(nodeStyle);
        const box = node.getBoundingClientRect();
        const li = node.closest('li');
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        const runs = [];
        let firstTextRect = null;
        for (let textNode = walker.nextNode(); textNode; textNode = walker.nextNode()) {
          if (!textNode.textContent.trim() || textNode.parentElement.closest('.sr-only')) continue;
          const parent = textNode.parentElement;
          const style = getComputedStyle(parent);
          const range = document.createRange(); range.selectNodeContents(textNode);
          const runRects = [...range.getClientRects()].map(rect);
          if (!firstTextRect) {
            const firstCharacter = textNode.textContent.search(/\S/u);
            range.setStart(textNode, firstCharacter); range.setEnd(textNode, firstCharacter + 1);
            firstTextRect = rect(range.getBoundingClientRect());
          }
          runs.push({text:textNode.textContent, ...styleInfo(style), subscript:!!parent.closest('sub'),
            superscript:!!parent.closest('sup'), verticalAlign:style.verticalAlign,
            fontScale:round(parseFloat(style.fontSize)/baseStyle.fontSize), rects:runRects});
        }
        const markerStyle = li ? getComputedStyle(li, '::marker') : null;
        const classification = node.matches('.slide__title') ? 'title' : node.matches('.slide__page-role') ? 'page-role'
          : node.matches('h1') ? 'cover-title' : node.matches('h3') ? 'subheading'
          : node.matches('figcaption>span') ? 'caption' : node.matches('footer>span') ? 'footer'
          : node.matches('.slide__duration-badge') ? 'duration-badge' : li ? 'bullet' : node.closest('blockquote') ? 'answer' : 'paragraph';
        return {id:`text-${String(index + 1).padStart(2,'0')}`, kind:classification, tag:node.tagName.toLowerCase(),
          className:node.className, sourceText, text:sourceText, rect:rect(box), ...baseStyle,
          isBullet:!!li, isAnswer:!!node.closest('blockquote'), textStart:firstTextRect,
          richText:runs, bullet:li ? {style:getComputedStyle(li).listStyleType, color:markerStyle.color,
            fontSize:round(parseFloat(markerStyle.fontSize)), listItemRect:rect(li.getBoundingClientRect()),
            paddingLeft:round(parseFloat(getComputedStyle(li).paddingLeft))} : null};
      }).filter(Boolean);
      const images = [...slide.querySelectorAll('img')].map((img,index) => {
        const box=img.getBoundingClientRect(),style=getComputedStyle(img);
        let intrinsicWidth=img.naturalWidth,intrinsicHeight=img.naturalHeight;
        if (img.src.startsWith('data:image/svg+xml;base64,')) {
          const svg=new DOMParser().parseFromString(atob(img.src.split(',')[1]),'image/svg+xml').documentElement;
          const viewBox=svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
          if (viewBox?.length===4&&viewBox[2]>0&&viewBox[3]>0) [intrinsicWidth,intrinsicHeight]=viewBox.slice(2);
        }
        // naturalWidth/naturalHeight round SVG dimensions to integers. The exact
        // viewBox ratio avoids shrinking short formulas by several percent.
        const scale=Math.min(box.width/intrinsicWidth,box.height/intrinsicHeight);
        const width=intrinsicWidth*scale,height=intrinsicHeight*scale;
        const drawing=style.objectFit==='contain' ? {left:box.left+(box.width-width)/2,top:box.top+(box.height-height)/2,width,height} : box;
        const kind=img.matches('.equation-svg')?'equation':'diagram';
        return {id:`image-${String(index+1).padStart(2,'0')}`,kind,alt:img.alt,dataURI:img.src,
          contentType:img.src.match(/^data:([^;,]+)/)?.[1]??null,elementRect:rect(box),rect:rect(drawing),
          naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,intrinsicAspectRatio:round(intrinsicWidth/intrinsicHeight),
          objectFit:style.objectFit,objectPosition:style.objectPosition};
      });
      return {page:Number(slide.dataset.slide),type:slide.dataset.slideType,role:slide.dataset.slideRole,
        title:slide.querySelector('.slide__title,h1')?.textContent.trim()??'',width:round(origin.width),height:round(origin.height),textBlocks,images};
    });
  });
}

async function platformFonts(context, page) {
  const cdp = await context.newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const {root:documentRoot} = await cdp.send('DOM.getDocument');
    const samples = [];
    for (const selector of ['.slide h1','.slide li p','.slide__title','.slide__page-role']) {
      const {nodeId} = await cdp.send('DOM.querySelector',{nodeId:documentRoot.nodeId,selector});
      if (!nodeId) continue;
      const result = await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
      samples.push({selector,fonts:result.fonts});
    }
    const families = [...new Set(samples.flatMap(sample=>sample.fonts.map(font=>font.familyName)))];
    if (!families.some(name=>/Microsoft YaHei/i.test(name))) throw new Error(`Unexpected source platform font: ${families.join(', ')}`);
    return {sourceFont:'Microsoft YaHei',families,samples};
  } finally { await cdp.detach(); }
}

async function refreshLetterSpacing(options) {
  const manifest=JSON.parse(await fs.readFile(path.join(options.source,'manifest.json'),'utf8'));
  const before=await sourceSnapshot(options.source,manifest);
  const selected=manifest.artifacts.filter(a=>!options.only||options.onlyKeys.has(`${a.course}:${a.lessonNo}`));
  const require=createRequire(path.join(moduleRoot,'package.json'));
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:edge,headless:true,args:['--disable-background-networking','--no-first-run']});
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});
  const page=await context.newPage();await page.emulateMedia({media:'print'});
  const results=[];
  try {
    for(const artifact of selected) {
      const relativeDir=artifact.directory;
      const layout=JSON.parse(await fs.readFile(safeOutput(path.join(relativeDir,'layout.json')),'utf8'));
      const html=await fs.readFile(safeOutput(path.join(relativeDir,'source.html')),'utf8');
      await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
      const measured=await extractLayout(page);
      let blocks=0,runs=0;
      for(let pi=0;pi<layout.pages.length;pi++) {
        const original=layout.pages[pi],current=measured[pi];
        if(original.textBlocks.length!==current.textBlocks.length) throw new Error('Typography refresh block count changed');
        for(let ti=0;ti<original.textBlocks.length;ti++) {
          const block=original.textBlocks[ti],fresh=current.textBlocks[ti];
          if(block.sourceText!==fresh.sourceText||block.richText.length!==fresh.richText.length) throw new Error('Typography refresh content changed');
          block.letterSpacing=fresh.letterSpacing;blocks++;
          for(let ri=0;ri<block.richText.length;ri++) {
            if(block.richText[ri].text!==fresh.richText[ri].text) throw new Error('Typography refresh rich run changed');
            block.richText[ri].letterSpacing=fresh.richText[ri].letterSpacing;runs++;
          }
        }
      }
      layout.typographyRefresh={field:'letterSpacing',method:'actual getComputedStyle from saved fitted source.html',refreshedAt:new Date().toISOString()};
      await save(path.join(relativeDir,'layout.json'),JSON.stringify(layout,null,2)+'\n');
      results.push({course:artifact.course,lessonNo:artifact.lessonNo,pages:layout.pages.length,blocks,runs});
    }
  } finally {await browser.close();}
  const after=await sourceSnapshot(options.source,manifest);assertUnchanged(before,after);
  const report={schemaVersion:1,field:'letterSpacing',results,lessons:results.length,pages:results.reduce((n,r)=>n+r.pages,0),
    sourceIntegrity:{checkedFiles:Object.keys(before).length,changedFiles:[]}};
  await save(options.only?'typography-smoke-report.json':'typography-report.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({phase:'typography-refresh',...report}));
}

async function main() {
  const options=args();
  outputRoot=options.out;
  if(options.refreshLetterSpacing) return refreshLetterSpacing(options);
  const manifest=JSON.parse(await fs.readFile(path.join(options.source,'manifest.json'),'utf8'));
  const initialSnapshot=await sourceSnapshot(options.source,manifest);
  const selected=manifest.artifacts.filter(a=>!options.only||options.onlyKeys.has(`${a.course}:${a.lessonNo}`));
  if (!selected.length) throw new Error('No selected lesson');
  const require=createRequire(path.join(moduleRoot,'package.json'));
  const markedModule=await import(pathToFileURL(require.resolve('marked')));
  const marked=markedModule.marked??markedModule.default?.marked??markedModule.default;
  const {chromium}=require('playwright');
  const css=await fs.readFile(path.join(root,'tools/physics_theme.css'),'utf8');
  const allInputs=[];
  const equationSources=[];
  // Count/cache-verify all actual published Markdown, even for a single-lesson smoke.
  for (const artifact of manifest.artifacts) {
    const markdownPath=path.join(options.source,artifact.markdown);
    const bytes=await fs.readFile(markdownPath);
    const slides=splitMarkdown(bytes.toString('utf8'),artifact);
    equationSources.push(...slides.flatMap(s=>s.equations));
    allInputs.push({artifact:{...artifact,markdownPath},slides,markdownSha256:sha(bytes)});
  }
  const uniqueEquations=[...new Set(equationSources)];
  const renderer=new EquationRenderer(cacheDir);
  await renderer.initialize();
  renderer.stats.references=equationSources.length;
  renderer.stats.unique=uniqueEquations.length;
  const formulaMap=new Map();
  for (const source of uniqueEquations) {
    const result=await renderer.render(source);
    if (result.status!=='svg') throw new Error('Formula compilation failed: '+source+' '+result.reason);
    formulaMap.set(source,result);
  }
  console.log(JSON.stringify({phase:'cache',references:equationSources.length,unique:formulaMap.size,cacheHits:renderer.stats.cacheHits,compiled:renderer.stats.compiled,fallbacks:renderer.stats.fallbacks}));
  const browser=await chromium.launch({executablePath:edge,headless:true,args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-default-browser-check']});
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});
  const page=await context.newPage();
  await page.route('**/*',async route=>/^https?:/i.test(route.request().url())?route.abort('blockedbyclient'):route.continue());
  await page.emulateMedia({media:'print'});
  const results=[];
  try {
    for (const artifact of selected) {
      const input=allInputs.find(i=>i.artifact.course===artifact.course&&i.artifact.lessonNo===artifact.lessonNo);
      if(options.resume) {
        try {
          const existing=JSON.parse(await fs.readFile(safeOutput(path.join(artifact.directory,'layout.json')),'utf8'));
          if(existing.sourceMarkdownSha256!==input.markdownSha256||existing.themeSha256!==sha(css)||existing.sourcePdfSha256!==sha(await fs.readFile(path.join(options.source,artifact.pdf)))||existing.sourceHtmlSha256!==sha(await fs.readFile(safeOutput(path.join(artifact.directory,'source.html'))))||JSON.stringify(existing.visualInputs)!==JSON.stringify(artifact.visuals.map(v=>({file:v.file,sha256:v.sha256}))))throw new Error('Resume source changed '+artifact.directory);
          for(const visual of artifact.visuals)if(sha(await fs.readFile(path.join(options.source,visual.file)))!==visual.sha256)throw new Error('Resume visual changed');
          results.push({course:artifact.course,lessonNo:artifact.lessonNo,directory:artifact.directory,pages:existing.pages.length,textBlocks:existing.pages.reduce((n,p)=>n+p.textBlocks.length,0),equations:existing.pages.reduce((n,p)=>n+p.images.filter(i=>i.kind==='equation').length,0),diagrams:artifact.visuals.length,pdfSha256:existing.sourcePdfSha256,resumed:true});
          console.log(JSON.stringify({phase:'resumed',course:artifact.course,lessonNo:artifact.lessonNo,pages:existing.pages.length}));continue;
        }catch(error){if(error.code!=='ENOENT')throw error;}
      }
      const visuals=new Map();
      for (const visual of artifact.visuals) {
        const sourcePath=path.join(options.source,visual.file);
        const bytes=await fs.readFile(sourcePath);
        if (sha(bytes)!==visual.sha256) throw new Error(`Published visual checksum mismatch: ${visual.file}`);
        const contentType={'.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'}[path.extname(sourcePath).toLowerCase()];
        if (!contentType) throw new Error(`Unsupported visual format: ${visual.file}`);
        visuals.set(visual.slide,{...visual,sourcePath,contentType,dataURI:`data:${contentType};base64,${bytes.toString('base64')}`});
      }
      const html=lessonHtmlFromPublishedMarkdown(input.artifact,input.slides,visuals,formulaMap,css,marked);
      await page.setContent(html,{waitUntil:'load'});
      await page.evaluate(()=>document.fonts.ready);
      const fittedText=await fitDenseText(page);
      const dom=await inspectDom(page);
      validateDomReport(dom,`${artifact.course} L${artifact.lessonNo}`,artifact.slideCount,visuals.size);
      const actualFonts=await platformFonts(context,page);
      await page.pdf({path:path.join(options.source,artifact.pdf),preferCSSPageSize:true,printBackground:true,margin:{top:0,right:0,bottom:0,left:0}});
      const authoredPdfSha=sha(await fs.readFile(path.join(options.source,artifact.pdf)));
      const pages=await extractLayout(page);
      for (const item of pages) for (const block of item.textBlocks) {
        block.sourceFont=actualFonts.sourceFont;
        for (const run of block.richText) run.sourceFont=actualFonts.sourceFont;
      }
      const relativeDir=artifact.directory;
      const savedHtml=await page.content();
      await save(path.join(relativeDir,'source.html'),savedHtml);
      for (const item of pages) {
        const num=String(item.page).padStart(2,'0');
        item.referenceFile=`source-slide-${num}.png`;
        item.backgroundFile=`background-${num}.png`;
        const reference=safeOutput(path.join(relativeDir,item.referenceFile));
        if (!options.skipCapture) await page.locator(`.slide[data-slide="${item.page}"]`).screenshot({path:reference,animations:'disabled',scale:'css'});
      }
      const hiddenStyle=await page.addStyleTag({content:'.slide *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.slide li::marker{color:transparent!important}.slide img{visibility:hidden!important}'});
      const backgroundAudit=await page.evaluate(()=>({
        visibleImages:[...document.images].filter(img=>getComputedStyle(img).visibility!=='hidden').length,
        visibleText:[...document.querySelectorAll('.slide h1,.slide h3,.slide p,.slide li,.slide span,.slide__duration-badge')]
          .filter(el=>!el.closest('.sr-only')&&el.textContent.trim()&&getComputedStyle(el).color!=='rgba(0, 0, 0, 0)').length,
      }));
      if (backgroundAudit.visibleImages||backgroundAudit.visibleText) throw new Error('Background contains source text or images');
      const hiddenLayout=await extractLayout(page);
      if (JSON.stringify(hiddenLayout.map(p=>p.textBlocks.map(t=>t.rect)))!==JSON.stringify(pages.map(p=>p.textBlocks.map(t=>t.rect)))) throw new Error('Hiding content changed background layout');
      for (const item of pages) {
        const background=safeOutput(path.join(relativeDir,item.backgroundFile));
        if (!options.skipCapture) await page.locator(`.slide[data-slide="${item.page}"]`).screenshot({path:background,animations:'disabled',scale:'css'});
      }
      await hiddenStyle.evaluate(el=>el.remove());
      const layout={schemaVersion:1,coordinateSystem:'slide-relative CSS pixels',width:1280,height:720,
        sourceRoot:options.source,sourceMarkdown:artifact.markdown,sourceMarkdownSha256:input.markdownSha256,visualInputs:artifact.visuals.map(v=>({file:v.file,sha256:v.sha256})),
        sourcePdf:artifact.pdf,sourcePdfSha256:authoredPdfSha,themeSha256:sha(css),
        sourceHtmlSha256:sha(savedHtml),sourceFont:actualFonts.sourceFont,sourceFontCss,platformFonts:actualFonts,
        course:artifact.course,lessonNo:artifact.lessonNo,title:artifact.title,
        slideCount:artifact.slideCount,slideTimings:artifact.slideTimings,fittedText,backgroundAudit,
        domAudit:{slideCount:dom.slideCount,visualCount:dom.visualCount,overflow:dom.overflow,outOfBounds:dom.outOfBounds,
          brokenImages:dom.brokenImages,badSvg:dom.badSvg,badVisuals:dom.badVisuals,fontChecks:dom.fontChecks},pages};
      await save(path.join(relativeDir,'layout.json'),JSON.stringify(layout,null,2)+'\n');
      const result={course:artifact.course,lessonNo:artifact.lessonNo,directory:posix(relativeDir),pages:pages.length,
        textBlocks:pages.reduce((n,p)=>n+p.textBlocks.length,0),equations:pages.reduce((n,p)=>n+p.images.filter(i=>i.kind==='equation').length,0),
        diagrams:pages.reduce((n,p)=>n+p.images.filter(i=>i.kind==='diagram').length,0),fittedText,sourceMarkdownSha256:input.markdownSha256,
        sourceHtmlSha256:sha(savedHtml),sourceFont:actualFonts.sourceFont,platformFontFamilies:actualFonts.families,backgroundAudit};
      result.pdfSha256=authoredPdfSha;
      results.push(result);console.log(JSON.stringify({phase:'lesson',...result}));
    }
  } finally { await browser.close(); }
  const finalSnapshot=await sourceSnapshot(options.source,manifest);
  assertUnchanged(initialSnapshot,finalSnapshot);
  const report={schemaVersion:1,preparedAt:new Date().toISOString(),sourceRoot:options.source,outputRoot,
    selected:options.only??'all',lessons:results.length,pages:results.reduce((n,r)=>n+r.pages,0),
    textBlocks:results.reduce((n,r)=>n+r.textBlocks,0),equations:results.reduce((n,r)=>n+r.equations,0),
    diagrams:results.reduce((n,r)=>n+r.diagrams,0),equationCache:{references:equationSources.length,unique:formulaMap.size,...renderer.stats},
    sourceIntegrity:{checkedFiles:Object.keys(initialSnapshot).length,changedFiles:[],before:initialSnapshot,after:finalSnapshot},results};
  await save(options.only?'smoke-report.json':'prepare-report.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({phase:'done',lessons:report.lessons,pages:report.pages,textBlocks:report.textBlocks,equations:report.equations,diagrams:report.diagrams,unchangedSourceFiles:report.sourceIntegrity.checkedFiles}));
}

await main();





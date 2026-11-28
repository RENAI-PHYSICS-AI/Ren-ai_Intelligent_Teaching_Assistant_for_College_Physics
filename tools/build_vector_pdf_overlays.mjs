#!/usr/bin/env node
/**
 * Build private transparent, vector-only PDF fragment donors after root markers.
 * Never removes text, edits an existing PDF, reads public lessons or publishes.
 *
 * node tools/build_vector_pdf_overlays.mjs --authoring-authorized
 * node tools/build_vector_pdf_overlays.mjs --only=大学物理1_13_p15 --authoring-authorized
 * node tools/build_vector_pdf_overlays.mjs --preflight-only --authoring-authorized
 *
 * Sources: W/fragment_receipt.json, shape_plan.json, inventory.json and baseline/.
 * Outputs: W/overlays/<keyhash>.pdf and W/pdf_plan.json, overlay_receipt.json,
 * pdf_exact_preflight.json.  The default pilot has an actual transparent PDF
 * raster and a dark-backed inspection PNG; the donor itself has no background.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const PYTHON = `${RUNTIME}/python/python.exe`, NODE_MODULES = `${RUNTIME}/node/node_modules`;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PDFTOCAIRO = 'C:/texlive/2026/bin/windows/pdftocairo.exe';
const run = promisify(execFile);
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

function cli(argv) {
  const values = {}, flags = new Set(), boolean = new Set(['authoring-authorized', 'preflight-only', 'help']);
  const valued = new Set(['work', 'fragments', 'shape-plan', 'inventory', 'output', 'plan', 'receipt', 'preflight', 'only', 'pilot']);
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new Error(`Unexpected argument: ${argv[i]}`);
    const [name, ...rest] = argv[i].slice(2).split('=');
    if (boolean.has(name)) {
      if (rest.length) throw new Error(`--${name} does not take a value`);
      flags.add(name);
    } else if (valued.has(name)) {
      const value = rest.length ? rest.join('=') : argv[++i];
      if (value === undefined || value.startsWith('--')) throw new Error(`Missing --${name} value`);
      values[name] = value;
    } else throw new Error(`Unknown --${name}`);
  }
  return { values, flags };
}

function within(work, filename, label) {
  const relative = path.relative(work, filename);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error(`${label} must stay under private work: ${filename}`);
  return filename;
}

async function canonicalPrivate(work, value, label) {
  const absolute = path.resolve(value); let ancestor = absolute;
  while (true) {
    try { return within(work, path.join(await fs.realpath(ancestor), path.relative(ancestor, absolute)), label); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(ancestor); if (parent === ancestor) throw error; ancestor = parent;
    }
  }
}

async function jsonFile(filename) {
  const bytes = await fs.readFile(filename);
  return { path: filename, bytes, sha256: sha(bytes), value: JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, '')) };
}

async function save(filename, value) {
  await fs.mkdir(path.dirname(filename), { recursive: true });
  await fs.writeFile(filename, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

const PY_PREFLIGHT = String.raw`
import sys,json,hashlib
from pathlib import Path
sys.path.insert(0,sys.argv[2])
import patch_vector_pdf_fragments as agentpatch
from pypdf import PdfReader
job=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
results=[]; failures=[]
for lesson in job['lessons']:
 source=Path(lesson['sourcePdf']); before=agentpatch.file_sha(source)
 if before!=lesson['sourceSha256']:
  failures.append({'directory':lesson['directory'],'type':'source_sha_mismatch','expected':lesson['sourceSha256'],'actual':before});continue
 try:reader=PdfReader(source)
 except Exception as e:
  failures.append({'directory':lesson['directory'],'type':'source_read_failed','error':repr(e)});continue
 for spec in lesson['pages']:
  rec={'key':spec['key'],'directory':lesson['directory'],'page':spec['page'],'sourcePdf':str(source),'sourceSha256':before}
  try:
   page=reader.pages[spec['page']-1]
   media=[float(v) for v in page.mediabox];crop=[float(v) for v in page.cropbox]
   rec.update({'mediaBox':media,'cropBox':crop,'rotate':int(page.get('/Rotate',0))})
   if any(abs(a-b)>.01 for a,b in zip(media,[0,0,960,540])) or any(abs(a-b)>.01 for a,b in zip(crop,media)) or rec['rotate']:
    raise ValueError('Source page must have unrotated zero-origin 960x540pt MediaBox/CropBox')
   cs,fonts,glyphs,whole=agentpatch.page_model(page,reader)
   rec.update({'nativeTextSha256':hashlib.sha256(whole.encode('utf8')).hexdigest(),'nativeCharacters':len(whole),'nativeGlyphs':len(glyphs)})
   try:
    selected,matches=agentpatch.exact_targets(glyphs,whole,spec['removeTexts'])
   except Exception:
    # This is diagnostic evidence, never a normalization/fuzzy-match fallback.
    rec['nativeWholeText']=whole
    rec['requestedTextCodepoints']=[{'shapeId':r['shapeId'],'text':r['text'],'glyphText':r['glyphText'],'codepoints':['U+%04X'%ord(c) for c in r['glyphText']]} for r in spec['removeTexts']]
    raise
   rec.update({'status':'passed','exactMatches':matches,'selectedGlyphs':len(selected),'fuzzyMatchingUsed':False})
  except Exception as e:
   rec.update({'status':'needs_revision','error':repr(e)})
   failures.append({'key':spec['key'],'directory':lesson['directory'],'page':spec['page'],'error':repr(e)})
  results.append(rec)
 if agentpatch.file_sha(source)!=before:raise ValueError('Source changed during read-only preflight')
report={'status':'passed' if not failures else 'needs_revision','method':'agentpatch.page_model + exact_targets; CR/LF removal only; no Unicode/space normalization','publicFilesRead':0,'sourcePages':len(results),'records':results,'findings':failures}
Path(job['report']).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(json.dumps({'status':report['status'],'pages':len(results),'findings':len(failures)},ensure_ascii=False))
`;

const PY_OVERLAY_QA = String.raw`
import sys,json
from pathlib import Path
sys.path.insert(0,sys.argv[2])
import patch_vector_pdf_fragments as agentpatch
from pypdf import PdfReader
job=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
source=PdfReader(job['sourcePdf']);overlay=PdfReader(job['overlayPdf'])
if len(overlay.pages)!=1:raise ValueError('Overlay must have exactly one page')
proof=agentpatch.check_overlay(overlay.pages[0],source.pages[job['page']-1],overlay)
print(json.dumps({'status':'passed','pageCount':1,'mediaBox':[float(x) for x in overlay.pages[0].mediabox],'cropBox':[float(x) for x in overlay.pages[0].cropbox],**proof}))
`;

const PY_ALPHA_QA = String.raw`
import sys,json
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGBA');a=im.getchannel('A');hist=a.histogram()
if hist[0]==0 or sum(hist[1:])==0:raise ValueError('Pilot raster must contain transparent pixels and visible fragments')
print(json.dumps({'status':'passed','pixels':list(im.size),'alphaExtrema':list(a.getextrema()),'transparentPixelFraction':hist[0]/(im.width*im.height),'nonzeroAlphaPixels':sum(hist[1:])}))
`;

function formulaFragment(svg, object, index) {
  svg = svg.replace(/<\?xml[\s\S]*?\?>/gu, '').replace(/<!--[\s\S]*?-->/gu, '').trim();
  const root = svg.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>$/u);
  if (!root || /<(?:text|use|image|foreignObject|script)\b/iu.test(svg)) throw new Error(`Equation asset is not a standalone path SVG: ${object.name}`);
  const viewBox = root[1].match(/\bviewBox=["']([^"']+)["']/u)?.[1];
  if (!viewBox || viewBox.trim().split(/[\s,]+/u).length !== 4) throw new Error(`Equation SVG has no valid viewBox: ${object.name}`);
  const prefix = `overlay-${index}-`;
  let body = root[2].replace(/\bid=["']([^"']+)["']/gu, (_, id) => `id="${prefix}${id}"`)
    .replace(/(?:xlink:)?href=["']#([^"']+)["']/gu, (_, id) => `href="#${prefix}${id}"`)
    .replace(/url\(\s*["']?#([^\s)'";]+)["']?\s*\)/gu, (_, id) => `url(#${prefix}${id})`);
  const [x, y, width, height] = object.bounds;
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${xml(viewBox)}" preserveAspectRatio="none" fill="${xml(object.style.color)}" overflow="visible">${body}</svg>`;
}

async function evidenceSvg(record, assets, work) {
  const pieces = [], names = new Set(), fonts = new Set(); let index = 0;
  for (const shape of record.shapes) for (const object of shape.objects) {
    if (names.has(object.name)) throw new Error(`Duplicate fragment object name: ${record.key}:${object.name}`);
    names.add(object.name);
    if (!Array.isArray(object.bounds) || object.bounds.length !== 4 || !object.bounds.every(Number.isFinite)) throw new Error('Invalid fragment object bounds');
    if (object.kind === 'text') {
      if (typeof object.text !== 'string' || !Number.isFinite(object.baseline)) throw new Error('Invalid native fragment text/baseline');
      const style = object.style;
      if (!style || !Number.isFinite(style.sizePx) || style.sizePx <= 0 || typeof style.family !== 'string') throw new Error('Invalid native text style');
      fonts.add(style.family);
      pieces.push(`<text x="${object.bounds[0]}" y="${object.baseline}" font-family="${xml(style.family)}" font-size="${style.sizePx}" font-weight="${style.bold ? 700 : 400}" font-style="${style.italic ? 'italic' : 'normal'}" fill="${xml(style.color)}" xml:space="preserve">${xml(object.text)}</text>`);
    } else if (object.kind === 'math') {
      const asset = assets.get(object.formulaKey);
      if (!asset || asset.tex !== object.tex) throw new Error(`Missing/mismatched formula asset: ${object.name}`);
      const filename = await canonicalPrivate(work, asset.svgPath, 'formula SVG');
      const bytes = await fs.readFile(filename);
      if (sha(bytes) !== asset.svgSha256) throw new Error(`Formula SVG hash changed: ${filename}`);
      pieces.push(formulaFragment(bytes.toString('utf8'), object, ++index));
    } else throw new Error(`Unexpected fragment kind: ${object.kind}`);
  }
  if (!names.size) throw new Error(`No fragment objects in page ${record.key}`);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" style="display:block;overflow:visible" data-page-key="${xml(record.key)}">${pieces.join('')}</svg>`, memberNames: [...names], fonts: [...fonts] };
}

function htmlPage(svg) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:1280px 720px;margin:0}html,body{margin:0;padding:0;width:1280px;height:720px;background:transparent!important;overflow:hidden}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}svg{display:block}text{font-kerning:normal}</style></head><body>${svg}</body></html>`;
}

export async function buildVectorPdfOverlays(argv = process.argv.slice(2)) {
  const { values, flags } = cli(argv);
  if (flags.has('help')) { console.log('Private vector-only PDF overlays; requires --authoring-authorized. Optional --only=<key>, --pilot=<key>, --preflight-only, --work, --fragments, --shape-plan, --inventory.'); return; }
  if (!flags.has('authoring-authorized')) throw new Error('Run root PDF edit markers first, then pass --authoring-authorized. No implicit authoring.');
  const work = await fs.realpath(path.resolve(values.work ?? path.join(REPO, 'tmp/physics_vector_notation_20261021')));
  if (work.replaceAll('\\', '/').toLowerCase().includes('/05_个人维护课件/new')) throw new Error('Work directory must not be public');
  const locations = {};
  for (const [name, fallback] of Object.entries({ fragments: 'fragment_receipt.json', 'shape-plan': 'shape_plan.json', inventory: 'inventory.json', output: 'overlays', plan: 'pdf_plan.json', receipt: 'overlay_receipt.json', preflight: 'pdf_exact_preflight.json' })) locations[name] = await canonicalPrivate(work, values[name] ?? path.join(work, fallback), name);
  const fragments = await jsonFile(locations.fragments), shapePlan = await jsonFile(locations['shape-plan']), inventory = await jsonFile(locations.inventory);
  if (fragments.value.status !== 'prepared') throw new Error('Fragment receipt is not prepared');
  if (fragments.value.planSha256 !== shapePlan.sha256) throw new Error('Fragment receipt belongs to a different shape plan');
  const plans = new Map(shapePlan.value.pages.map(page => [page.key, page])), sourceLessons = new Map(inventory.value.lessons.map(lesson => [`${lesson.course}:${lesson.lessonNo}`, lesson]));
  const only = values.only ? new Set(values.only.split(',').filter(Boolean)) : null;
  const records = fragments.value.records.filter(record => !only || only.has(record.key));
  if (!records.length) throw new Error('No selected prepared fragment pages');
  if (new Set(records.map(record => record.key)).size !== records.length) throw new Error('Duplicate fragment page keys');
  if (only) for (const key of only) if (!records.some(record => record.key === key)) throw new Error(`Selected page missing from prepared receipt: ${key}`);
  const assetMap = new Map(fragments.value.assets.map(asset => [asset.key, asset])), lessons = new Map(), pageSpecs = new Map();
  for (const record of records) {
    const plan = plans.get(record.key), source = sourceLessons.get(`${record.course}:${record.lessonNo}`);
    if (!plan || !source || plan.course !== record.course || plan.lessonNo !== record.lessonNo || plan.page !== record.page || plan.directory !== source.directory) throw new Error(`Page binding differs: ${record.key}`);
    const originalPage = source.pages[record.page - 1];
    if (!originalPage || originalPage.page !== record.page) throw new Error(`Source inventory has no target page: ${record.key}`);
    const requests = [];
    for (const shape of record.shapes) {
      const original = plan.shapes.find(s => String(s.shapeId) === String(shape.shapeId)), inventoried = originalPage.shapes.find(s => String(s.id) === String(shape.shapeId));
      if (!original || !inventoried || typeof original.originalText !== 'string' || !original.originalText || original.originalText !== inventoried.text) throw new Error(`Original removal shape/text binding differs: ${record.key}:${shape.shapeId}`);
      requests.push({ shapeId: String(shape.shapeId), text: original.originalText, glyphText: original.originalText.replaceAll('\r', '').replaceAll('\n', '') });
    }
    if (requests.length !== plan.shapes.length) throw new Error(`Target shape coverage differs: ${record.key}`);
    let lesson = lessons.get(source.directory);
    if (!lesson) {
      lesson = { course: source.course, lessonNo: source.lessonNo, directory: source.directory, sourcePdf: await canonicalPrivate(work, path.join(work, 'baseline', source.directory, 'lesson.pdf'), 'source baseline PDF'), sourceSha256: source.coreSha256['lesson.pdf'], pages: [] };
      lessons.set(source.directory, lesson);
    }
    const spec = { key: record.key, page: record.page, removeTexts: requests };
    lesson.pages.push(spec); pageSpecs.set(record.key, { lesson, spec, record });
  }
  await fs.mkdir(locations.output, { recursive: true });
  const preflightJob = path.join(locations.output, 'preflight-job.json');
  await save(preflightJob, { lessons: [...lessons.values()], report: locations.preflight });
  const preflightOutput = await run(PYTHON, ['-X', 'utf8', '-B', '-c', PY_PREFLIGHT, preflightJob, path.join(REPO, 'tools')], { cwd: REPO, windowsHide: true, maxBuffer: 16_000_000 });
  console.log(preflightOutput.stdout.trim());
  const preflight = await jsonFile(locations.preflight);
  if (preflight.value.status !== 'passed') {
    const failed = { status: 'needs_revision', schema: 'physics-vector-pdf-plan-v1', fragmentReceiptSha256: fragments.sha256, shapePlanSha256: shapePlan.sha256, inventorySha256: inventory.sha256, preflight: locations.preflight, preflightSha256: preflight.sha256, overlaysExported: 0, findings: preflight.value.findings };
    await save(locations.plan, failed);
    await save(locations.receipt, { ...failed, schema: 'physics-vector-pdf-overlays-v1', publicFilesWritten: 0 });
    throw new Error(`Exact PDF preflight needs revision. No overlays exported. See ${locations.preflight}`);
  }
  if (flags.has('preflight-only')) return { status: 'preflight_passed', preflight: locations.preflight, pages: records.length };
  const receipt = { status: 'preparing', schema: 'physics-vector-pdf-overlays-v1', fragmentReceipt: locations.fragments, fragmentReceiptSha256: fragments.sha256, shapePlan: locations['shape-plan'], shapePlanSha256: shapePlan.sha256, inventory: locations.inventory, inventorySha256: inventory.sha256, preflight: locations.preflight, preflightSha256: preflight.sha256, sourceCoordinatePx: [1280, 720], pdfCoordinatePt: [960, 540], scalePxToPt: .75, originalPagesRebuilt: false, publicFilesRead: 0, publicFilesWritten: 0, records: [] };
  let browser;
  try {
    const require = createRequire(path.join(NODE_MODULES, '__vector_pdf_overlay__.cjs')), { chromium } = require('playwright');
    browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-first-run', '--disable-background-networking'] });
    const browserPage = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    for (const record of records) {
      const { lesson, spec } = pageSpecs.get(record.key), evidence = await evidenceSvg(record, assetMap, work), stem = path.join(locations.output, sha(record.key).slice(0, 16)), svgPath = stem + '.svg', htmlPath = stem + '.html', pdfPath = stem + '.pdf';
      await fs.writeFile(svgPath, evidence.svg, 'utf8'); await fs.writeFile(htmlPath, htmlPage(evidence.svg), 'utf8');
      await browserPage.setContent(htmlPage(evidence.svg));
      await browserPage.evaluate(async fonts => {
        await Promise.all(fonts.map(family => document.fonts.load(`24px "${family}"`)));
        await document.fonts.ready;
        for (const family of fonts) if (!document.fonts.check(`24px "${family}"`)) throw new Error('Native overlay font failed to load: ' + family);
      }, evidence.fonts);
      await browserPage.pdf({ path: pdfPath, width: '1280px', height: '720px', margin: { top: 0, right: 0, bottom: 0, left: 0 }, printBackground: true, preferCSSPageSize: true, tagged: false, outline: false });
      const qaJob = stem + '.qa-job.json';
      await save(qaJob, { sourcePdf: lesson.sourcePdf, page: spec.page, overlayPdf: pdfPath });
      const qaResult = await run(PYTHON, ['-X', 'utf8', '-B', '-c', PY_OVERLAY_QA, qaJob, path.join(REPO, 'tools')], { cwd: REPO, windowsHide: true, maxBuffer: 8_000_000 });
      const qa = JSON.parse(qaResult.stdout.trim());
      spec.overlayPdf = pdfPath; spec.overlayPage = 1; spec.overlaySha256 = sha(await fs.readFile(pdfPath));
      receipt.records.push({ key: record.key, course: record.course, lessonNo: record.lessonNo, directory: lesson.directory, page: record.page, svg: svgPath, svgSha256: sha(await fs.readFile(svgPath)), html: htmlPath, htmlSha256: sha(await fs.readFile(htmlPath)), overlayPdf: pdfPath, overlayPdfSha256: spec.overlaySha256, memberNames: evidence.memberNames, nativeFontFamilies: evidence.fonts, qa });
      console.log(JSON.stringify({ phase: 'transparent_overlay', key: record.key, page: record.page, overlayPdf: pdfPath, mediaBox: qa.mediaBox, vectorOnly: qa.vectorOnly }));
    }
    const pilotKey = values.pilot ?? records[0].key, pilot = receipt.records.find(record => record.key === pilotKey);
    if (!pilot) throw new Error(`Pilot key is not in selected overlay records: ${pilotKey}`);
    const pilotStem = path.join(locations.output, 'pilot-' + sha(pilotKey).slice(0, 16)), transparentPng = pilotStem + '.transparent.png', previewPng = pilotStem + '.on-dark.png';
    await run(PYTHON, ['-c', 'import sys,pypdfium2 as p; d=p.PdfDocument(sys.argv[1]); b=d[0].render(scale=96/72,fill_color=(0,0,0,0)); b.to_pil().save(sys.argv[2]); b.close(); d.close()', pilot.overlayPdf, transparentPng], { cwd: REPO, windowsHide: true, maxBuffer: 8_000_000 });
    const alphaResult = await run(PYTHON, ['-X', 'utf8', '-B', '-c', PY_ALPHA_QA, transparentPng], { cwd: REPO, windowsHide: true, maxBuffer: 4_000_000 });
    const alphaQa = JSON.parse(alphaResult.stdout.trim());
    const pngBytes = await fs.readFile(transparentPng);
    await browserPage.setContent(`<!doctype html><html><head><style>html,body{margin:0;padding:0;width:1280px;height:720px;background:#0b2037}img{display:block;width:1280px;height:720px}</style></head><body><img src="data:image/png;base64,${pngBytes.toString('base64')}" alt="Actual transparent donor PDF raster on a dark inspection background"/></body></html>`);
    await browserPage.locator('img').screenshot({ path: previewPng });
    receipt.pilot = { key: pilotKey, overlayPdf: pilot.overlayPdf, transparentPng, transparentPngSha256: sha(pngBytes), previewPng, previewPngSha256: sha(await fs.readFile(previewPng)), alphaQa, previewBackgroundOnly: '#0b2037', donorBackgroundPainted: false, visualInspectionRequired: true };
    for (const input of [fragments, shapePlan, inventory]) if (sha(await fs.readFile(input.path)) !== input.sha256) throw new Error('An input plan/receipt changed during overlay authoring');
    for (const lesson of lessons.values()) if (sha(await fs.readFile(lesson.sourcePdf)) !== lesson.sourceSha256) throw new Error('A baseline source PDF changed during overlay authoring');
    const plan = { status: 'prepared', schema: 'physics-vector-pdf-plan-v1', fragmentReceiptSha256: fragments.sha256, shapePlanSha256: shapePlan.sha256, inventorySha256: inventory.sha256, preflightSha256: preflight.sha256, coordinateScale: .75, lessons: [...lessons.values()].map(lesson => ({ ...lesson, pages: lesson.pages.slice().sort((a, b) => a.page - b.page) })) };
    await save(locations.plan, plan);
    receipt.status = 'prepared'; receipt.plan = locations.plan; receipt.planSha256 = sha(await fs.readFile(locations.plan));
    await save(locations.receipt, receipt);
    console.log(JSON.stringify({ status: 'prepared', lessons: lessons.size, pages: records.length, plan: locations.plan, receipt: locations.receipt, pilot: receipt.pilot }));
    return receipt;
  } catch (error) {
    receipt.status = 'failed'; receipt.error = { message: error.message, stack: error.stack };
    await save(locations.receipt, receipt); throw error;
  } finally { if (browser) await browser.close(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildVectorPdfOverlays().catch(error => { console.error(error.stack ?? error.message); process.exitCode = 1; });
}

#!/usr/bin/env node
/**
 * Private, additive donor builder for approved inline-notation repairs.
 *
 * This module never reads or writes a public lesson.  Every donor contains only
 * native text fragments and independent equation pictures.  The caller must
 * retain the original bullet carrier, apparatus, notes, media and slide order.
 *
 * Usage (paths may use either --flag=value or --flag value):
 *   node tools/build_vector_inline_fragments.mjs --validate-only
 *   node tools/build_vector_inline_fragments.mjs --layout-only --authoring-authorized
 *   node tools/build_vector_inline_fragments.mjs --authoring-authorized
 *   node tools/build_vector_inline_fragments.mjs --only=COURSE_13_p15 --authoring-authorized
 *
 * Defaults: --work=tmp/physics_vector_notation_20261021
 *           --plan=<work>/shape_plan.json --output=<work>/fragments
 *           --receipt=<work>/fragment_receipt.json
 *
 * Paragraph marL/indent/lineHeightPx and every frame use CSS px.  The original
 * bullet is deliberately NOT generated.  Positive OOXML style.baseline raises
 * text (units 1/1000 percent); baselinePx instead directly raises CSS px.
 * Supported token styles: sizePx/fontSizePx/fontSize, family/fontFamily,
 * bold, italic, color, baseline, baselinePx, subscript, superscript.
 * fontSize is a numeric CSS-px alias, never a point/unit string.
 *
 * A caller-provided height gutter is only a collision tolerance, not permission
 * to cover adjacent content.  The default is 6px.  No font or equation shrinks.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DiagramMathRenderer } from './physics_diagrams/render_math_labels.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies';
const NODE_MODULES = `${RUNTIME}/node/node_modules`;
const ARTIFACT_URL = pathToFileURL(`${NODE_MODULES}/@oai/artifact-tool/dist/artifact_tool.mjs`).href;
const SKIA_URL = pathToFileURL(`${NODE_MODULES}/@oai/artifact-tool/node_modules/skia-canvas/lib/index.js`).href;
const PYTHON = `${RUNTIME}/python/python.exe`;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const run = promisify(execFile);
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const round = value => Math.round(value * 1000000) / 1000000;
const styleKeys = new Set(['sizePx', 'fontSizePx', 'fontSize', 'family', 'fontFamily', 'bold', 'italic', 'color', 'baseline', 'baselinePx', 'subscript', 'superscript']);
const closePunctuation = /^[，。；：！？、）】》〉”’」』〕］｝,.!?;:%‰)\]}]$/u;
const openPunctuation = /^[（【《〈“‘「『〔［｛(\[{]$/u;
const graphemes = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });

function options(argv) {
  const values = {}, flags = new Set();
  const boolean = new Set(['validate-only', 'layout-only', 'prepare-tex', 'authoring-authorized', 'no-preview', 'help']);
  const valued = new Set(['work', 'plan', 'tex-input', 'output', 'receipt', 'only', 'height-gutter', 'line-gap', 'fallback-scale']);
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new Error(`Unexpected argument: ${argv[i]}`);
    const [key, ...rest] = argv[i].slice(2).split('=');
    if (boolean.has(key)) {
      if (rest.length) throw new Error(`--${key} does not take a value`);
      flags.add(key);
    } else if (valued.has(key)) {
      const value = rest.length ? rest.join('=') : argv[++i];
      if (value === undefined || value.startsWith('--')) throw new Error(`Missing --${key} value`);
      values[key] = value;
    } else throw new Error(`Unknown option --${key}`);
  }
  if (flags.has('validate-only') && flags.has('layout-only')) throw new Error('Choose one of --validate-only/--layout-only');
  return { values, flags };
}

function finite(value, label, { min = -Infinity, positive = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || (positive && value <= 0)) throw new Error(`${label}: invalid number ${value}`);
  return value;
}

function numericOption(value, fallback, label, min = 0) {
  return finite(value === undefined ? fallback : Number(value), label, { min });
}

function solidColor(value, label) {
  if (typeof value !== 'string' || !/^#?[0-9a-f]{6}$/i.test(value)) throw new Error(`${label}: expected six-digit RGB color`);
  return '#' + value.replace(/^#/, '').toLowerCase();
}

function within(root, candidate, label) {
  const relative = path.relative(root, candidate);
  if (!relative || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) return;
  throw new Error(`${label} must stay inside the private work directory: ${candidate}`);
}

async function resolvedOutput(work, candidate, label) {
  const absolute = path.resolve(candidate);
  // Check existing ancestor symlinks as well as the lexical path.  No public
  // destination can be reached by adding a junction under the private folder.
  let ancestor = absolute;
  while (true) {
    try {
      const canonical = path.join(await fs.realpath(ancestor), path.relative(ancestor, absolute));
      within(work, canonical, `${label} real path`);
      return canonical;
    }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(ancestor);
      if (parent === ancestor) throw error;
      ancestor = parent;
    }
  }
}

function normalizeStyle(base, override = {}, label) {
  if (!override || typeof override !== 'object' || Array.isArray(override)) throw new Error(`${label}: style must be an object`);
  for (const key of Object.keys(override)) if (!styleKeys.has(key)) throw new Error(`${label}: unsupported style ${key}`);
  const sizePx = override.sizePx ?? override.fontSizePx ?? override.fontSize ?? base.sizePx;
  const family = override.family ?? override.fontFamily ?? base.family;
  if (typeof family !== 'string' || !family.trim() || /[\n\r"']/u.test(family)) throw new Error(`${label}: invalid font family`);
  const subscript = Boolean(override.subscript), superscript = Boolean(override.superscript);
  if (subscript && superscript) throw new Error(`${label}: simultaneous subscript and superscript`);
  if (override.baseline !== undefined && override.baselinePx !== undefined) throw new Error(`${label}: provide only baseline or baselinePx`);
  let raisePx = base.raisePx ?? 0;
  if (override.baseline !== undefined) raisePx = finite(override.baseline, `${label}.baseline`) * finite(sizePx, `${label}.sizePx`, { positive: true }) / 100000;
  else if (override.baselinePx !== undefined) raisePx = finite(override.baselinePx, `${label}.baselinePx`);
  else if (subscript) raisePx = -sizePx * .25;
  else if (superscript) raisePx = sizePx * .3;
  return {
    sizePx: finite(sizePx, `${label}.sizePx`, { positive: true }), family,
    bold: override.bold === undefined ? Boolean(base.bold) : Boolean(override.bold),
    italic: override.italic === undefined ? Boolean(base.italic) : Boolean(override.italic),
    color: solidColor(override.color ?? base.color, `${label}.color`), raisePx,
  };
}

function validatePlan(plan, only) {
  if (!plan || !Array.isArray(plan.pages) || !plan.pages.length) throw new Error('shape_plan must contain nonempty pages[]');
  const keys = new Set(), all = [];
  for (let pi = 0; pi < plan.pages.length; pi++) {
    const page = plan.pages[pi], label = `pages[${pi}]`;
    if (typeof page.key !== 'string' || !page.key || keys.has(page.key)) throw new Error(`${label}: key must be nonempty and unique`);
    keys.add(page.key);
    if (typeof page.course !== 'string' || !page.course) throw new Error(`${label}: course required`);
    finite(page.lessonNo, `${label}.lessonNo`, { positive: true });
    finite(page.page, `${label}.page`, { positive: true });
    if (!Number.isInteger(page.page) || !Number.isInteger(page.lessonNo)) throw new Error(`${label}: lessonNo/page must be integers`);
    if (!Array.isArray(page.shapes) || !page.shapes.length) throw new Error(`${label}: nonempty shapes[] required`);
    const shapeIds = new Set(), shapes = [];
    for (let si = 0; si < page.shapes.length; si++) {
      const shape = page.shapes[si], sl = `${label}.shapes[${si}]`;
      if (!['string', 'number'].includes(typeof shape.shapeId) || !String(shape.shapeId) || shapeIds.has(String(shape.shapeId))) throw new Error(`${sl}: unique shapeId required`);
      if (!/^[\w.:-]+$/u.test(String(shape.shapeId))) throw new Error(`${sl}: shapeId contains unsafe name characters`);
      shapeIds.add(String(shape.shapeId));
      if (!Array.isArray(shape.frame) || shape.frame.length !== 4) throw new Error(`${sl}: frame must be [x,y,w,h]`);
      const [x, y, w, h] = shape.frame.map((n, i) => finite(n, `${sl}.frame[${i}]`, { min: 0, positive: i > 1 }));
      if (x + w > 1280.01 || y + h > 720.01) throw new Error(`${sl}: original frame is outside the 1280x720 slide`);
      if (!shape.font || typeof shape.font !== 'object') throw new Error(`${sl}: font required`);
      const font = normalizeStyle({ sizePx: shape.font.sizePx, family: shape.font.family ?? 'Microsoft YaHei', bold: shape.font.bold, italic: shape.font.italic, color: shape.font.color ?? '#eef8ff', raisePx: 0 }, {}, `${sl}.font`);
      const paragraph = shape.paragraph ?? {};
      const marL = finite(paragraph.marL ?? 0, `${sl}.paragraph.marL`, { min: 0 });
      const indent = finite(paragraph.indent ?? 0, `${sl}.paragraph.indent`);
      const lineHeightPx = finite(paragraph.lineHeightPx ?? font.sizePx * 1.45, `${sl}.paragraph.lineHeightPx`, { positive: true });
      if (marL >= w) throw new Error(`${sl}: marL consumes the entire frame width`);
      if (!Array.isArray(shape.tokens) || !shape.tokens.length) throw new Error(`${sl}: nonempty tokens[] required`);
      const tokens = shape.tokens.map((token, ti) => {
        const tl = `${sl}.tokens[${ti}]`, text = Object.hasOwn(token, 'text'), math = Object.hasOwn(token, 'math');
        if (text === math || typeof token[text ? 'text' : 'math'] !== 'string') throw new Error(`${tl}: exactly one string text/math required`);
        const value = token[text ? 'text' : 'math'];
        if (math && (!value.trim() || /[\r\n]/u.test(value) || /[\u3400-\u9fff]|\\(?:input|include|write|openout|read|catcode|special)\b/u.test(value))) throw new Error(`${tl}: unsafe or multiline TeX`);
        if (text && /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)) throw new Error(`${tl}: control characters are not supported`);
        return { kind: text ? 'text' : 'math', value, style: normalizeStyle(font, token.style ?? {}, tl), tokenIndex: ti };
      });
      if (!tokens.some(token => token.kind === 'math')) throw new Error(`${sl}: target shape has no approved math fragment`);
      shapes.push({ ...shape, frame: [x, y, w, h], font, paragraph: { ...paragraph, marL, indent, lineHeightPx }, tokens });
    }
    all.push({ ...page, shapes });
  }
  if (only) for (const key of only) if (!keys.has(key)) throw new Error(`--only page key not found: ${key}`);
  return all.filter(page => !only || only.has(page.key));
}

function styleId(style) { return JSON.stringify(style); }
function publicStyle(style) { return { ...style }; }
function formulaKey(tex, style) { return sha(JSON.stringify({ tex, sizePx: style.sizePx, color: style.color })); }

async function nativeMeasurer() {
  const { Canvas, FontLibrary } = await import(SKIA_URL);
  FontLibrary.use('Microsoft YaHei', ['C:/Windows/Fonts/msyh.ttc', 'C:/Windows/Fonts/msyhbd.ttc']);
  const ctx = new Canvas(1, 1).getContext('2d'), cache = new Map(), verified = new Set();
  const measure = (text, style) => {
    if (!verified.has(style.family)) {
      if (!FontLibrary.has(style.family)) throw new Error(`Requested native font is not installed: ${style.family}`);
      verified.add(style.family);
    }
    const key = styleId(style) + '\0' + text;
    if (cache.has(key)) return cache.get(key);
    ctx.font = `${style.italic ? 'italic ' : ''}${style.bold ? 'bold ' : 'normal '}${style.sizePx}px "${style.family}"`;
    const m = ctx.measureText(text);
    const result = {
      width: m.width, ascent: m.actualBoundingBoxAscent || 0, descent: m.actualBoundingBoxDescent || 0,
      left: m.actualBoundingBoxLeft || 0, right: m.actualBoundingBoxRight || 0,
      fontAscent: m.fontBoundingBoxAscent ?? style.sizePx,
      fontDescent: m.fontBoundingBoxDescent ?? style.sizePx * .3,
    };
    if (!Object.values(result).every(Number.isFinite)) throw new Error(`Non-finite native font metrics: ${text}`);
    cache.set(key, result); return result;
  };
  return { measure, fontFamilies: verified, cache };
}

function formulaMetric(token, renderer) {
  const m = renderer.cache.get(token.value);
  if (!m || !['x', 'y', 'width', 'height', 'ascent', 'descent', 'em'].every(k => Number.isFinite(m[k]))) throw new Error(`Missing valid TeX metrics: ${token.value}`);
  const scale = token.style.sizePx / m.em;
  return { metric: m, width: m.width * scale, ascent: m.ascent * scale, descent: m.descent * scale, scale };
}

function splitAtoms(shape, renderer) {
  const atoms = [];
  for (const token of shape.tokens) {
    if (token.kind === 'math') { atoms.push({ ...token, ...formulaMetric(token, renderer) }); continue; }
    let offset = 0;
    for (const part of graphemes.segment(token.value.replaceAll('\r\n', '\n').replaceAll('\r', '\n'))) {
      const value = part.segment;
      atoms.push({ ...token, value, kind: value === '\n' ? 'break' : 'text', sourceOffset: offset });
      offset += value.length;
    }
  }
  return atoms;
}

function runsFromAtoms(atoms, measure) {
  const runs = [];
  for (const atom of atoms) {
    const previous = runs.at(-1), id = styleId(atom.style);
    if (atom.kind === 'text' && previous?.kind === 'text' && previous.styleId === id) {
      previous.text += atom.value;
      previous.sources.push({ tokenIndex: atom.tokenIndex, offset: atom.sourceOffset, length: atom.value.length });
      previous.metrics = measure(previous.text, previous.style); previous.width = previous.metrics.width;
    } else if (atom.kind === 'text') {
      const metrics = measure(atom.value, atom.style);
      runs.push({ kind: 'text', text: atom.value, style: atom.style, styleId: id, metrics, width: metrics.width, sources: [{ tokenIndex: atom.tokenIndex, offset: atom.sourceOffset, length: atom.value.length }] });
    } else runs.push({ kind: 'math', tex: atom.value, style: atom.style, metric: atom.metric, width: atom.width, ascent: atom.ascent, descent: atom.descent, scale: atom.scale, sources: [{ tokenIndex: atom.tokenIndex }] });
  }
  return runs;
}

function lineWidth(atoms, measure) { return runsFromAtoms(atoms, measure).reduce((sum, run) => sum + run.width, 0); }

function wrapAtoms(atoms, available, measure) {
  const lines = [], queue = atoms.slice(); let current = [];
  while (queue.length) {
    const atom = queue.shift();
    if (atom.kind === 'break') { lines.push({ atoms: current, explicitBreak: true }); current = []; continue; }
    if (lineWidth([...current, atom], measure) <= available + .01) { current.push(atom); continue; }
    if (!current.length) throw new Error(`A single ${atom.kind} fragment exceeds the original line width: ${atom.value}`);
    const carry = [];
    // Do not place a closing mark at a new line or strand an opening mark.
    if (atom.kind === 'text' && closePunctuation.test(atom.value)) carry.unshift(current.pop());
    while (current.at(-1)?.kind === 'text' && openPunctuation.test(current.at(-1).value)) carry.unshift(current.pop());
    if (!current.length) throw new Error(`Kinsoku-safe wrap cannot fit this original column: ${atom.value}`);
    lines.push({ atoms: current, explicitBreak: false }); current = [];
    queue.unshift(...carry, atom);
  }
  if (current.length || !lines.length || lines.at(-1)?.explicitBreak) lines.push({ atoms: current, explicitBreak: false });
  return lines;
}

function union(boxes) {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map(b => b[0])), y = Math.min(...boxes.map(b => b[1]));
  return [x, y, Math.max(...boxes.map(b => b[0] + b[2])) - x, Math.max(...boxes.map(b => b[1] + b[3])) - y].map(round);
}

function shapeLayout(shape, renderer, measure, config) {
  const [fx, fy, fw, fh] = shape.frame, left = fx + shape.paragraph.marL, available = fw - shape.paragraph.marL;
  const lines = wrapAtoms(splitAtoms(shape, renderer), available, measure);
  const minLineHeight = Math.max(shape.paragraph.lineHeightPx, shape.font.sizePx * 1.45);
  const prepared = lines.map(line => {
    const runs = runsFromAtoms(line.atoms, measure);
    const ascent = Math.max(shape.font.sizePx, ...runs.map(r => (r.kind === 'math' ? r.ascent : r.metrics.ascent) + r.style.raisePx));
    const descent = Math.max(0, ...runs.map(r => (r.kind === 'math' ? r.descent : r.metrics.descent) - r.style.raisePx));
    return { ...line, runs, ascent, descent, width: runs.reduce((s, r) => s + r.width, 0) };
  });
  let baseline = fy + shape.font.sizePx, serial = 0;
  const objects = [], lineRecords = [], groupName = `notation-${shape.shapeId}`;
  for (let li = 0; li < prepared.length; li++) {
    const line = prepared[li];
    if (li) baseline += Math.max(minLineHeight, prepared[li - 1].descent + line.ascent + config.lineGap);
    let cursor = left;
    for (const run of line.runs) {
      const name = `${groupName}-${++serial}`, localBaseline = baseline - run.style.raisePx;
      if (run.kind === 'text') {
        const h = Math.max(run.style.sizePx * 1.5, run.metrics.fontAscent + run.metrics.fontDescent);
        const box = [cursor, localBaseline - run.style.sizePx, Math.max(.1, run.width + .8), h];
        const ink = [cursor - run.metrics.left, localBaseline - run.metrics.ascent, run.metrics.left + run.metrics.right, run.metrics.ascent + run.metrics.descent];
        objects.push({ name, kind: 'text', shapeGroup: groupName, line: li + 1, text: run.text, style: publicStyle(run.style), baseline: round(localBaseline), advance: round(run.width), bounds: box.map(round), inkBounds: ink.map(round), sources: run.sources });
      } else {
        const paddingPx = Math.max(.5, run.style.sizePx * .035);
        const box = [cursor - paddingPx, localBaseline - run.ascent - paddingPx, run.width + 2 * paddingPx, run.ascent + run.descent + 2 * paddingPx];
        objects.push({ name, kind: 'math', shapeGroup: groupName, line: li + 1, tex: run.tex, style: publicStyle(run.style), baseline: round(localBaseline), advance: round(run.width), bounds: box.map(round), inkBounds: [cursor, localBaseline - run.ascent, run.width, run.ascent + run.descent].map(round), paddingPx, formulaKey: formulaKey(run.tex, run.style), sources: run.sources });
      }
      cursor += run.width;
    }
    lineRecords.push({ line: li + 1, baseline: round(baseline), width: round(line.width), availableWidth: round(available), explicitBreak: line.explicitBreak, ascent: round(line.ascent), descent: round(line.descent) });
  }
  const usedBounds = union(objects.filter(o => o.kind === 'math' || o.text.trim()).map(o => o.inkBounds)), findings = [];
  if (usedBounds) {
    const [x, y, w, h] = usedBounds, tolerance = .6;
    if (x < left - tolerance || x + w > fx + fw + tolerance) findings.push({ type: 'horizontal_overflow', inkBounds: usedBounds, allowed: [left, fx + fw] });
    if (y < fy - config.heightGutter - tolerance || y + h > fy + fh + config.heightGutter + tolerance) findings.push({ type: 'vertical_overflow', inkBounds: usedBounds, allowed: [fy - config.heightGutter, fy + fh + config.heightGutter] });
    if (x < -.01 || y < -.01 || x + w > 1280.01 || y + h > 720.01) findings.push({ type: 'slide_overflow', inkBounds: usedBounds });
  }
  return { shapeId: shape.shapeId, originalFrame: shape.frame, paragraph: shape.paragraph, originalFont: shape.font, groupName, nativeTextEditable: true, bulletGenerated: false, baselinePolicy: 'first baseline = frame.y + original font.sizePx; text top = baseline - token sizePx', sourceTokensSha256: sha(JSON.stringify(shape.tokens)), minLineHeight: round(minLineHeight), usedBounds, lines: lineRecords, memberNames: objects.map(o => o.name), objects, findings };
}

async function writeFormulaAsset(object, renderer, assetsDir, rasterPage, config) {
  const m = renderer.cache.get(object.tex), scale = object.style.sizePx / m.em, pad = object.paddingPx / scale;
  const box = [m.x - pad, m.y - pad, m.width + pad * 2, m.height + pad * 2];
  const key = object.formulaKey, sourcePath = path.join(assetsDir, key + '.source.svg'), svgPath = path.join(assetsDir, key + '.svg'), pngPath = path.join(assetsDir, key + '.png'), texPath = path.join(assetsDir, key + '.tex');
  const source = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${object.bounds[2]}" height="${object.bounds[3]}" viewBox="${box.map(round).join(' ')}" fill="${object.style.color}" role="img" aria-label="${xml(object.tex)}" data-source-tex="${xml(object.tex)}">${m.body}</svg>`;
  await fs.writeFile(sourcePath, source, 'utf8'); await fs.writeFile(texPath, object.tex + '\n', 'utf8');
  const normalized = await run(PYTHON, ['-X', 'utf8', '-B', path.join(REPO, 'tools/normalize_physics_pptx_xml.py'), 'svg', sourcePath, svgPath], { cwd: REPO, windowsHide: true, maxBuffer: 8_000_000 });
  const normalization = JSON.parse(normalized.stdout.trim()), svg = await fs.readFile(svgPath, 'utf8');
  if (/<(?:text|use|image|foreignObject|script)\b/iu.test(svg)) throw new Error(`Formula is not path-only after normalization: ${object.tex}`);
  const width = Math.max(1, Math.ceil(object.bounds[2] * config.fallbackScale)), height = Math.max(1, Math.ceil(object.bounds[3] * config.fallbackScale));
  await rasterPage.setViewportSize({ width, height });
  await rasterPage.setContent(`<html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent;width:${width}px;height:${height}px}svg{display:block;width:${width}px!important;height:${height}px!important}</style></head><body>${svg}</body></html>`);
  await rasterPage.locator('svg').screenshot({ path: pngPath, omitBackground: true });
  return { key, tex: object.tex, sizePx: object.style.sizePx, color: object.style.color, sourcePath, svgPath, pngPath, texPath, viewBox: box.map(round), svgSha256: sha(await fs.readFile(svgPath)), pngSha256: sha(await fs.readFile(pngPath)), texSha256: sha(await fs.readFile(texPath)), pngPixels: [width, height], normalization, metrics: { x: m.x, y: m.y, width: m.width, height: m.height, ascent: m.ascent, descent: m.descent, em: m.em }, compatibility: 'expanded paths; explicit same-source transparent PNG fallback' };
}

// This operates ONLY on a newly ArtifactTool-authored private donor.  It binds
// every formula picture to the supplied SVG and exact same-source PNG fallback.
// It never opens an existing lesson, modifies a device diagram or copies a
// historical/public baseline into the output.
const PATCH_DONOR = String.raw`
import sys,json,zipfile,posixpath,hashlib
from pathlib import Path
from lxml import etree as E
job=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
A='http://schemas.openxmlformats.org/drawingml/2006/main';P='http://schemas.openxmlformats.org/presentationml/2006/main';R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
REL='http://schemas.openxmlformats.org/package/2006/relationships';CT='http://schemas.openxmlformats.org/package/2006/content-types';ASVG='http://schemas.microsoft.com/office/drawing/2016/SVG/main'
ns={'a':A,'p':P,'r':R}; q=lambda n,l:'{'+n+'}'+l
parser=E.XMLParser(resolve_entities=False,no_network=True,remove_blank_text=False)
source=Path(job['rawPptx']);target=Path(job['pptx']); result=[]
with zipfile.ZipFile(source) as z:
 if z.testzip():raise ValueError('Donor ZIP corruption')
 if len(set(z.namelist()))!=len(z.namelist()):raise ValueError('Duplicate donor ZIP entries')
 part='ppt/slides/slide1.xml';rp='ppt/slides/_rels/slide1.xml.rels'
 root=E.fromstring(z.read(part),parser);rels=E.fromstring(z.read(rp),parser);types=E.fromstring(z.read('[Content_Types].xml'),parser)
 pictures=root.findall('p:cSld/p:spTree/p:pic',ns)
 expected=job['mathObjects']
 if len(pictures)!=len(expected):raise ValueError('Donor formula picture count differs')
 modifications={}; used={n.get('Id') for n in rels}
 ordered=[];remaining=list(pictures)
 for obj in expected:
  candidates=[]
  wanted=hashlib.sha256(Path(obj['svgPath']).read_bytes()).hexdigest()
  for pic in remaining:
   tr=pic.find('p:spPr/a:xfrm',ns)
   off=tr.find(q(A,'off'));extent=tr.find(q(A,'ext'))
   actual=[int(off.get('x')),int(off.get('y')),int(extent.get('cx')),int(extent.get('cy'))]
   if any(abs(a-round(b*9525))>2 for a,b in zip(actual,obj['bounds'])):continue
   sb=pic.find('.//'+q(ASVG,'svgBlip'))
   if sb is None:continue
   rid=sb.get(q(R,'embed'));rr=next((x for x in rels if x.get('Id')==rid),None)
   if rr is None:continue
   uri=rr.get('Target');asset=posixpath.normpath(uri.lstrip('/') if uri.startswith('/') else posixpath.join('ppt/slides',uri))
   if hashlib.sha256(z.read(asset)).hexdigest()==wanted:candidates.append(pic)
  if len(candidates)!=1:raise ValueError('Formula bbox/SVG-SHA binding is not unique: '+obj['name'])
  pic=candidates[0];remaining.remove(pic);ordered.append(pic)
 for i,(pic,obj) in enumerate(zip(ordered,expected),1):
  c=pic.find('p:nvPicPr/p:cNvPr',ns)
  if c is None:raise ValueError('Formula picture metadata missing')
  c.set('name',obj['name'])
  c.set('descr',obj['name']+' | '+obj['tex'])
  stem='notation-'+obj['formulaKey'];svgpart='ppt/media/'+stem+'.svg';pngpart='ppt/media/'+stem+'.png'
  for partname,asset in [(svgpart,obj['svgPath']),(pngpart,obj['pngPath'])]:
   data=Path(asset).read_bytes()
   if partname in z.namelist() and z.read(partname)!=data:raise ValueError('Unexpected donor media collision')
   if partname in modifications and modifications[partname]!=data:raise ValueError('Inconsistent formula media')
   modifications[partname]=data
  ids=[]
  for suffix,media in [('Png',pngpart),('Svg',svgpart)]:
   rid='rIdNotation'+str(i)+suffix
   if rid in used:raise ValueError('Donor relationship ID collision')
   used.add(rid);E.SubElement(rels,q(REL,'Relationship'),Id=rid,Type=R+'/image',Target=posixpath.relpath(media,'ppt/slides'));ids.append(rid)
  blip=pic.find('p:blipFill/a:blip',ns)
  if blip is None:raise ValueError('Missing donor a:blip')
  blip.set(q(R,'embed'),ids[0]);blip.attrib.pop(q(R,'link'),None)
  exts=blip.find(q(A,'extLst'))
  if exts is None:exts=E.SubElement(blip,q(A,'extLst'))
  for ext in list(exts):
   if ext.find('.//'+q(ASVG,'svgBlip')) is not None:exts.remove(ext)
  ext=E.SubElement(exts,q(A,'ext'),uri='{96DAC541-7B7A-43D3-8B79-37D633B846F1}')
  E.SubElement(ext,q(ASVG,'svgBlip'),{q(R,'embed'):ids[1]},nsmap={'asvg':ASVG})
  result.append({'name':obj['name'],'svgPart':svgpart,'pngPart':pngpart,'svgRelationship':ids[1],'pngRelationship':ids[0]})
 for extension,ctype in [('svg','image/svg+xml'),('png','image/png')]:
  existing=[n for n in types if n.tag==q(CT,'Default') and n.get('Extension','').lower()==extension]
  if existing and any(n.get('ContentType')!=ctype for n in existing):raise ValueError('Wrong donor content type')
  if not existing:E.SubElement(types,q(CT,'Default'),Extension=extension,ContentType=ctype)
 names=[n.get('name') for n in root.findall('p:cSld/p:spTree/p:sp/p:nvSpPr/p:cNvPr',ns)]+[n.get('name') for n in root.findall('p:cSld/p:spTree/p:pic/p:nvPicPr/p:cNvPr',ns)]
 if sorted(names)!=sorted(job['memberNames']):raise ValueError('Donor contains missing/extra objects')
 if len(names)!=len(set(names)):raise ValueError('Duplicate donor fragment names')
 for n in root.findall('p:cSld/p:spTree/p:sp',ns):
  for ppr in n.findall('p:txBody/a:p/a:pPr',ns):
   if any(E.QName(c).localname in {'buChar','buAutoNum','buBlip'} for c in ppr):raise ValueError('Unexpected bullet in fragment donor')
 for name,node in [(part,root),(rp,rels),('[Content_Types].xml',types)]:modifications[name]=E.tostring(node,encoding='UTF-8',xml_declaration=True,standalone=True)
 target.parent.mkdir(parents=True,exist_ok=True)
 with zipfile.ZipFile(target,'w') as out:
  out.comment=z.comment
  for info in z.infolist():out.writestr(info,modifications.pop(info.filename,z.read(info.filename)))
  for name,data in modifications.items():out.writestr(name,data,compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(target) as z:
 if z.testzip():raise ValueError('Patched donor ZIP corruption')
 for rec,obj in zip(result,expected):
  for kind in ['svg','png']:
   if z.read(rec[kind+'Part'])!=Path(obj[kind+'Path']).read_bytes():raise ValueError('Donor asset bytes differ')
print(json.dumps({'status':'prepared','formulaPictures':len(result),'objects':len(names),'parts':result},ensure_ascii=False))
`;

function pageEvidenceSvg(page, layouts, assets) {
  const elements = [];
  for (const shape of layouts) for (const o of shape.objects) {
    if (o.kind === 'text') elements.push(`<text x="${o.bounds[0]}" y="${o.baseline}" font-family="${xml(o.style.family)}" font-size="${o.style.sizePx}" font-weight="${o.style.bold ? 700 : 400}" font-style="${o.style.italic ? 'italic' : 'normal'}" fill="${o.style.color}" xml:space="preserve">${xml(o.text)}</text>`);
    else {
      const a = assets.get(o.formulaKey);
      elements.push(`<image x="${o.bounds[0]}" y="${o.bounds[1]}" width="${o.bounds[2]}" height="${o.bounds[3]}" preserveAspectRatio="none" href="data:image/svg+xml;base64,${a.svgBase64}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" data-page-key="${xml(page.key)}">${elements.join('')}</svg>`;
}

async function authorPage(page, layouts, assets, config, Presentation, PresentationFile) {
  const presentation = Presentation.create({ slideSize: { width: 1280, height: 720 } }), slide = presentation.slides.add();
  slide.background.fill = page.previewBackground ? solidColor(page.previewBackground, 'previewBackground') : '#0b2037';
  const mathObjects = [], memberNames = [];
  for (const shape of layouts) for (const object of shape.objects) {
    memberNames.push(object.name);
    const [left, top, width, height] = object.bounds;
    if (object.kind === 'text') {
      const native = slide.shapes.add({ geometry: 'textbox', name: object.name, position: { left, top, width, height }, fill: 'none', line: { fill: 'none', width: 0 } });
      native.text = object.text;
      native.text.style = { fontFamily: object.style.family, typeface: object.style.family, fontSize: object.style.sizePx, color: object.style.color, bold: object.style.bold, italic: object.style.italic, alignment: 'left', verticalAlignment: 'top', wrap: 'none', autoFit: 'none', insets: 0, lineSpacing: 1 };
    } else {
      const asset = assets.get(object.formulaKey);
      slide.images.add({ blob: await fs.readFile(asset.svgPath), contentType: 'image/svg+xml', alt: `${object.name} | ${object.tex}`, fit: 'contain', position: { left, top, width, height } });
      mathObjects.push({ ...object, svgPath: asset.svgPath, pngPath: asset.pngPath });
    }
  }
  const stem = path.join(config.output, 'pages', sha(page.key).slice(0, 16)), rawPptx = stem + '.artifact.pptx', pptx = stem + '.pptx', layoutPath = stem + '.artifact.layout.json', geometryPath = stem + '.geometry.json', svgPath = stem + '.svg', pngPath = config.preview ? stem + '.png' : null, bindingPath = stem + '.binding.json';
  await fs.mkdir(path.dirname(stem), { recursive: true });
  await (await PresentationFile.exportPptx(presentation)).save(rawPptx);
  await fs.writeFile(layoutPath, await (await slide.export({ format: 'layout' })).text());
  await fs.writeFile(geometryPath, JSON.stringify({ key: page.key, course: page.course, lessonNo: page.lessonNo, page: page.page, shapes: layouts }, null, 2) + '\n');
  await fs.writeFile(svgPath, pageEvidenceSvg(page, layouts, assets), 'utf8');
  if (pngPath) await fs.writeFile(pngPath, Buffer.from(await (await presentation.export({ slide, format: 'png', scale: 2 })).arrayBuffer()));
  await fs.writeFile(bindingPath, JSON.stringify({ rawPptx, pptx, mathObjects, memberNames }, null, 2) + '\n');
  const patched = await run(PYTHON, ['-X', 'utf8', '-B', '-c', PATCH_DONOR, bindingPath], { cwd: REPO, windowsHide: true, maxBuffer: 12_000_000 });
  const packageBinding = JSON.parse(patched.stdout.trim());
  const files = { pptx, rawPptx, layout: layoutPath, geometry: geometryPath, svg: svgPath, ...(pngPath ? { png: pngPath } : {}) }, hashes = {};
  for (const [kind, filename] of Object.entries(files)) hashes[kind] = sha(await fs.readFile(filename));
  return { key: page.key, course: page.course, lessonNo: page.lessonNo, page: page.page, status: 'prepared', slideSize: [1280, 720], files, sha256: hashes, pptx, pptxSha256: hashes.pptx, shapes: layouts, memberNames, packageBinding, originalSlideRebuilt: false, bulletGenerated: false };
}

async function prepareTexOnly(work, values, flags) {
  if (flags.has('layout-only') || values.only) throw new Error('--prepare-tex cannot be combined with --layout-only/--only');
  const inputPath = path.resolve(values['tex-input'] ?? path.join(work, 'teacher_math_requests.json'));
  const inputBytes = await fs.readFile(inputPath), input = JSON.parse(inputBytes.toString('utf8').replace(/^\uFEFF/, ''));
  const requests = input.requests ?? (input.sources ?? []).map(tex => ({ tex, sizePx: 14, color: '#000000' }));
  if (!Array.isArray(requests)) throw new Error('TeX input requires requests[] or sources[]');
  const unique = new Map();
  for (const [index, request] of requests.entries()) {
    if (!request || typeof request.tex !== 'string' || !request.tex.trim() || /[\r\n\u3400-\u9fff]|\\(?:input|include|write|openout|read|catcode|special)\b/u.test(request.tex)) throw new Error(`Invalid prepare-tex requests[${index}]`);
    const style = normalizeStyle({ sizePx: 14, family: 'Microsoft YaHei', bold: false, italic: false, color: '#000000', raisePx: 0 }, { sizePx: request.sizePx ?? 14, color: request.color ?? '#000000' }, `requests[${index}]`);
    const key = formulaKey(request.tex, style);
    unique.set(key, { tex: request.tex, style, key });
  }
  if (flags.has('validate-only')) {
    const result = { status: 'schema_validated', mode: 'prepare-tex', inputPath, inputSha256: sha(inputBytes), uniqueAssets: unique.size, authoringExecuted: false, filesWritten: 0 };
    console.log(JSON.stringify(result)); return result;
  }
  if (!flags.has('authoring-authorized')) throw new Error('TeX asset preparation requires root markers and --authoring-authorized');
  const config = {
    output: await resolvedOutput(work, values.output ?? path.join(work, 'teacher_math'), 'output'),
    receipt: await resolvedOutput(work, values.receipt ?? path.join(work, 'teacher_math_receipt.json'), 'receipt'),
    fallbackScale: numericOption(values['fallback-scale'], 4, 'fallback-scale', 1),
  };
  await fs.mkdir(config.output, { recursive: true }); await fs.mkdir(path.dirname(config.receipt), { recursive: true });
  const receipt = { status: 'preparing', schema: 'physics-vector-teacher-math-assets-v1', mode: 'prepare-tex', inputPath, inputSha256: sha(inputBytes), publicFilesWritten: 0, pptxAuthoringExecuted: false, assets: [] };
  let browser;
  try {
    const renderer = new DiagramMathRenderer(), sources = [...new Set([...unique.values()].map(r => r.tex))];
    await renderer.prepare(sources.map((tex, i) => ({ svg: `<svg><text x="0" y="0"><tspan>teacher-${i}</tspan></text></svg>`, mathLabels: { [`teacher-${i}`]: tex } })));
    if (unique.size) {
      const require = createRequire(path.join(NODE_MODULES, '__vector_teacher_math__.cjs')), { chromium } = require('playwright');
      browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-first-run', '--disable-background-networking'] });
      const rasterPage = await browser.newPage({ viewport: { width: 1, height: 1 }, deviceScaleFactor: 1 });
      for (const request of unique.values()) {
        const m = renderer.cache.get(request.tex), scale = request.style.sizePx / m.em, paddingPx = Math.max(.5, request.style.sizePx * .035);
        const object = { tex: request.tex, style: request.style, formulaKey: request.key, paddingPx, bounds: [0, 0, m.width * scale + 2 * paddingPx, m.height * scale + 2 * paddingPx] };
        receipt.assets.push(await writeFormulaAsset(object, renderer, config.output, rasterPage, config));
      }
    }
    if (sha(await fs.readFile(inputPath)) !== receipt.inputSha256) throw new Error('Teacher math requests changed during preparation');
    receipt.mathCache = renderer.stats(); receipt.status = 'prepared';
    await fs.writeFile(config.receipt, JSON.stringify(receipt, null, 2) + '\n');
    console.log(JSON.stringify({ status: 'prepared', mode: 'prepare-tex', uniqueAssets: unique.size, receipt: config.receipt }));
    return receipt;
  } catch (error) {
    receipt.status = 'failed'; receipt.error = { message: error.message, stack: error.stack };
    await fs.writeFile(config.receipt, JSON.stringify(receipt, null, 2) + '\n'); throw error;
  } finally { if (browser) await browser.close(); }
}

export async function buildVectorInlineFragments(argv = process.argv.slice(2)) {
  const { values, flags } = options(argv);
  if (flags.has('help')) {
    console.log('Private vector-inline donor builder. --validate-only | --layout-only --authoring-authorized | --authoring-authorized | --prepare-tex --authoring-authorized. See source header for schema/paths.');
    return { status: 'help' };
  }
  const work = await fs.realpath(path.resolve(values.work ?? path.join(REPO, 'tmp/physics_vector_notation_20261021')));
  const lower = work.replaceAll('\\', '/').toLowerCase();
  if (lower.includes('/05_个人维护课件/new')) throw new Error('The work directory must not be the public courseware tree');
  if (flags.has('prepare-tex')) return prepareTexOnly(work, values, flags);
  const planPath = path.resolve(values.plan ?? path.join(work, 'shape_plan.json')), planBytes = await fs.readFile(planPath), plan = JSON.parse(planBytes.toString('utf8').replace(/^\uFEFF/, ''));
  const only = values.only ? new Set(values.only.split(',').filter(Boolean)) : null;
  const pages = validatePlan(plan, only);
  const config = {
    work, planPath, planSha256: sha(planBytes),
    output: await resolvedOutput(work, values.output ?? path.join(work, 'fragments'), 'output'),
    receipt: await resolvedOutput(work, values.receipt ?? path.join(work, 'fragment_receipt.json'), 'receipt'),
    heightGutter: numericOption(values['height-gutter'], 6, 'height-gutter'), lineGap: numericOption(values['line-gap'], 2, 'line-gap'),
    fallbackScale: numericOption(values['fallback-scale'], 4, 'fallback-scale', 1), preview: !flags.has('no-preview'),
  };
  if (!pages.length) throw new Error('No selected pages');
  const counts = { pages: pages.length, shapes: pages.reduce((s, p) => s + p.shapes.length, 0), mathTokens: pages.reduce((n, p) => n + p.shapes.reduce((s, sh) => s + sh.tokens.filter(t => t.kind === 'math').length, 0), 0) };
  if (flags.has('validate-only')) {
    const result = { status: 'schema_validated', planPath, planSha256: config.planSha256, ...counts, publicFilesRead: 0, filesWritten: 0, authoringExecuted: false };
    console.log(JSON.stringify(result)); return result;
  }
  if (!flags.has('authoring-authorized')) throw new Error('Authoring is disabled. Run the root operation marker first, then explicitly pass --authoring-authorized.');
  await fs.mkdir(config.output, { recursive: true }); await fs.mkdir(path.dirname(config.receipt), { recursive: true });
  const receipt = { status: 'preparing', schema: 'physics-vector-inline-fragments-v1', createdAt: new Date().toISOString(), planPath, planSha256: config.planSha256, ...counts, policy: { publicFilesRead: 0, publicFilesWritten: 0, originalSlideRebuilt: false, bulletsGenerated: false, nativeChineseEditable: true, formulaFormat: 'TeX path-only SVG + exact-source transparent PNG fallback', noFontShrink: true, heightGutterPx: config.heightGutter, minLineHeightFactor: 1.45, overwriteScope: 'private donor files only' }, records: [], assets: [], findings: [] };
  let browser;
  try {
    const renderer = new DiagramMathRenderer(), mathSources = [...new Set(pages.flatMap(p => p.shapes.flatMap(sh => sh.tokens.filter(t => t.kind === 'math').map(t => t.value))))];
    await renderer.prepare(mathSources.map((tex, i) => ({ svg: `<svg><text x="0" y="0"><tspan>formula-${i}</tspan></text></svg>`, mathLabels: { [`formula-${i}`]: tex } })));
    const native = await nativeMeasurer(), layoutsByKey = new Map();
    for (const page of pages) {
      const layouts = [];
      for (const shape of page.shapes) {
        try {
          const layout = shapeLayout(shape, renderer, native.measure, config); layouts.push(layout);
          for (const finding of layout.findings) receipt.findings.push({ key: page.key, shapeId: shape.shapeId, ...finding });
        } catch (error) { receipt.findings.push({ key: page.key, shapeId: shape.shapeId, type: 'layout_failed', message: error.message }); }
      }
      layoutsByKey.set(page.key, layouts);
    }
    receipt.mathCache = renderer.stats(); receipt.fontFamilies = [...native.fontFamilies];
    receipt.layout = pages.map(page => ({ key: page.key, shapes: layoutsByKey.get(page.key) }));
    if (receipt.findings.length) {
      receipt.status = 'needs_revision';
      await fs.writeFile(config.receipt, JSON.stringify(receipt, null, 2) + '\n');
      throw new Error(`Inline layout failed with ${receipt.findings.length} finding(s); no donors exported. See ${config.receipt}`);
    }
    if (flags.has('layout-only')) {
      receipt.status = 'layout_ready'; receipt.authoringExecuted = false;
      await fs.writeFile(config.receipt, JSON.stringify(receipt, null, 2) + '\n');
      console.log(JSON.stringify({ status: receipt.status, receipt: config.receipt, ...counts })); return receipt;
    }
    const require = createRequire(path.join(NODE_MODULES, '__vector_inline__.cjs')), { chromium } = require('playwright');
    browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-first-run', '--disable-background-networking'] });
    const rasterPage = await browser.newPage({ viewport: { width: 1, height: 1 }, deviceScaleFactor: 1 }), assets = new Map(), assetsDir = path.join(config.output, 'assets');
    await fs.mkdir(assetsDir, { recursive: true });
    for (const page of pages) for (const shape of layoutsByKey.get(page.key)) for (const object of shape.objects) if (object.kind === 'math' && !assets.has(object.formulaKey)) {
      const asset = await writeFormulaAsset(object, renderer, assetsDir, rasterPage, config);
      assets.set(asset.key, { ...asset, svgBase64: (await fs.readFile(asset.svgPath)).toString('base64') });
      receipt.assets.push(asset);
    }
    const { Presentation, PresentationFile } = await import(ARTIFACT_URL);
    for (const page of pages) {
      const record = await authorPage(page, layoutsByKey.get(page.key), assets, config, Presentation, PresentationFile);
      receipt.records.push(record);
      console.log(JSON.stringify({ phase: 'fragment_donor', key: page.key, objects: record.memberNames.length, mathPictures: record.packageBinding.formulaPictures, pptx: record.pptx }));
    }
    if (sha(await fs.readFile(planPath)) !== config.planSha256) throw new Error('shape_plan changed while authoring; do not merge these donors');
    receipt.status = 'prepared'; receipt.authoringExecuted = true;
    await fs.writeFile(config.receipt, JSON.stringify(receipt, null, 2) + '\n');
    console.log(JSON.stringify({ status: 'prepared', receipt: config.receipt, ...counts, uniqueAssets: assets.size }));
    return receipt;
  } catch (error) {
    if (receipt.status !== 'needs_revision') {
      receipt.status = 'failed'; receipt.error = { message: error.message, stack: error.stack };
      await fs.writeFile(config.receipt, JSON.stringify(receipt, null, 2) + '\n');
    }
    throw error;
  } finally { if (browser) await browser.close(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildVectorInlineFragments().catch(error => { console.error(error.stack ?? error.message); process.exitCode = 1; });
}

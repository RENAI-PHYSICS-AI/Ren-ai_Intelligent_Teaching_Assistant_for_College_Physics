import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { escapeXml } from './common.mjs';

const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cacheDir = path.join(root, 'tmp/.physics-diagram-math-cache-v2');
const pt = 72 / 72.27;
const digest = source => createHash('sha256').update(source).digest('hex');
const decode = text => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
const attribute = (source, name) => source.match(new RegExp(`\\b${name}=["']([^"']*)["']`))?.[1];
const labelsIn = svg => [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)]
  .map(match => ({ source: match[0], attributes: match[1], rows: [...match[2].matchAll(/<tspan\b[^>]*>([\s\S]*?)<\/tspan>/g)].map(row => decode(row[1])) }))
  .filter(label => label.rows.length === 1);

async function compileBatch(sources, batch) {
  const work = await fs.mkdtemp(path.join(cacheDir, `batch-${batch}-`));
  const document = String.raw`\documentclass{article}
\usepackage{amsmath,amssymb,bm}
\pagestyle{empty}
\begin{document}
` + sources.map((source, i) => String.raw`
\setbox0=\hbox{$\displaystyle ${source}$}
\typeout{PHYSICSBOX-${i}:\the\wd0;\the\ht0;\the\dp0}
\noindent\hbox{\copy0\kern10pt\hbox{X}}
${i === sources.length - 1 ? '' : String.raw`\newpage`}
`).join('\n') + String.raw`\end{document}`;
  await fs.writeFile(path.join(work, 'labels.tex'), document, 'utf8');
  let compiled;
  try {
    compiled = await run('C:/texlive/2026/bin/windows/latex.exe', ['-interaction=nonstopmode', '-halt-on-error', '-no-shell-escape', 'labels.tex'], { cwd: work, maxBuffer: 4_000_000 });
    await run('C:/texlive/2026/bin/windows/dvisvgm.exe', ['--no-fonts', '--exact-bbox', '--page=1-', '--output=label-%p.svg', 'labels.dvi'], { cwd: work, maxBuffer: 4_000_000 });
  } catch (error) {
    throw new Error(`Diagram-label TeX failed in batch ${batch}: ${error.stdout ?? ''}\n${error.stderr ?? ''}`);
  }
  const pages = new Map((await fs.readdir(work)).flatMap(name => {
    const match = name.match(/^label-(\d+)\.svg$/);
    return match ? [[Number(match[1]), name]] : [];
  }));
  if (pages.size !== sources.length) throw new Error(`SVG page count mismatch in batch ${batch}: ${pages.size}/${sources.length}`);
  for (let i = 0; i < sources.length; i++) {
    const metrics = compiled.stdout.match(new RegExp(`PHYSICSBOX-${i}:([\\d.]+)pt;([\\d.]+)pt;([\\d.]+)pt`));
    if (!metrics) throw new Error(`Missing TeX box metrics: ${sources[i]}`);
    let svg = (await fs.readFile(path.join(work, pages.get(i + 1)), 'utf8'))
      .replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').trim();
    const page = svg.match(/<g\b[^>]*id=['"]page\d+['"][^>]*>([\s\S]*?)<\/g>/)?.[1];
    const uses = [...(page ?? '').matchAll(/<use\b[^>]*\/>/g)];
    const marker = uses.at(-1)?.[0];
    if (!marker) throw new Error(`Missing baseline marker: ${sources[i]}`);
    const markerX = Number(attribute(marker, 'x')), baseline = Number(attribute(marker, 'y'));
    const [width, ascent, descent] = metrics.slice(1).map(value => Number(value) * pt);
    const x = markerX - width - 10 * pt, y = baseline - ascent;
    const padding = .15;
    svg = svg.replace(marker, '').replace(/(?:xlink:)?href=/g, 'href=');
    const body = svg.replace(/^<svg\b[^>]*>/, '').replace(/<\/svg>$/, '');
    const result = { source: sources[i], body, x: x - padding, y: y - padding,
      width: width + padding * 2, height: ascent + descent + padding * 2,
      ascent: ascent + padding, descent: descent + padding, em: 10 * pt };
    await fs.writeFile(path.join(cacheDir, `${digest(sources[i])}.json`), JSON.stringify(result), 'utf8');
  }
}

export class DiagramMathRenderer {
  constructor() { this.cache = new Map(); this.count = 0; this.figures = new Set(); this.compiled = 0; }

  async prepare(diagrams) {
    await fs.mkdir(cacheDir, { recursive: true });
    const required = new Set();
    for (const diagram of diagrams) for (const label of labelsIn(diagram.svg)) {
      const tex = diagram.mathLabels?.[label.rows[0]];
      if (tex) required.add(tex);
    }
    const missing = [];
    for (const source of required) {
      if (/[\u4e00-\u9fff]|\\(?:input|include|write|openout|read|catcode|special)\b/.test(source)) throw new Error(`Unsafe or non-math label: ${source}`);
      try { this.cache.set(source, JSON.parse(await fs.readFile(path.join(cacheDir, `${digest(source)}.json`), 'utf8'))); }
      catch (error) { if (error.code !== 'ENOENT') throw error; missing.push(source); }
    }
    const batches = [];
    for (let i = 0; i < missing.length; i += 32) batches.push(missing.slice(i, i + 32));
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(4, batches.length) }, async () => {
      while (cursor < batches.length) { const index = cursor++; await compileBatch(batches[index], index); }
    }));
    for (const source of missing) this.cache.set(source, JSON.parse(await fs.readFile(path.join(cacheDir, `${digest(source)}.json`), 'utf8')));
    this.compiled = missing.length;
  }

  render(diagram) {
    let svg = diagram.svg;
    let index = 0;
    for (const label of labelsIn(svg)) {
      const text = label.rows[0], tex = diagram.mathLabels?.[text];
      if (!tex) continue;
      const formula = this.cache.get(tex);
      if (!formula) throw new Error(`Uncompiled formula: ${tex}`);
      const x = Number(attribute(label.attributes, 'x')), baseline = Number(attribute(label.attributes, 'y'));
      const size = Number(attribute(label.attributes, 'font-size'));
      const anchor = attribute(label.attributes, 'text-anchor') ?? 'start';
      const estimatedWidth = [...text].reduce((sum, char) => sum + (/[^\x00-\xff]/.test(char) ? .99 : /[MW@]/.test(char) ? .85 : .59) * size, 0);
      const explicitWidth = Number(attribute(label.attributes, 'data-label-width'));
      const allocatedWidth = explicitWidth || Math.max(size * 2, estimatedWidth * 1.08, formula.width * 30 / formula.em);
      const available = anchor === 'middle' ? 2 * Math.min(x - 28, 1572 - x) : anchor === 'end' ? x - 28 : 1572 - x;
      const scale = Math.min(size / formula.em, Math.min(available, allocatedWidth) / formula.width,
        size * 1.55 / formula.height);
      const width = formula.width * scale, height = formula.height * scale;
      const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
      const top = baseline - formula.ascent * scale;
      const prefix = `math-${index++}-`;
      const body = formula.body.replace(/\bid=['"]([^'"]+)['"]/g, (_, id) => `id="${prefix}${id}"`)
        .replace(/href=['"]#([^'"]+)['"]/g, (_, id) => `href="#${prefix}${id}"`);
      const transform = attribute(label.attributes, 'transform');
      const color = attribute(label.attributes, 'fill');
      const replacement = `<g data-math-label="${escapeXml(text)}" data-math-tex="${escapeXml(tex)}" data-font-size="${scale * formula.em}"${transform ? ` transform="${transform}"` : ''}><svg x="${left}" y="${top}" width="${width}" height="${height}" viewBox="${formula.x} ${formula.y} ${formula.width} ${formula.height}" fill="${color}" role="img" aria-label="${escapeXml(tex)}">${body}</svg></g>`;
      svg = svg.replace(label.source, replacement);
      this.count++;
      this.figures.add(`${diagram.course}|${diagram.lessonNo}|${diagram.slide}`);
    }
    return svg;
  }

  stats() { return { uniqueFormulas: this.cache.size, compiled: this.compiled, labels: this.count, figures: this.figures.size, failures: 0 }; }
}

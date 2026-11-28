import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { Diagram } from './physics_diagrams/common.mjs';
import { DiagramMathRenderer } from './physics_diagrams/render_math_labels.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const d = new Diagram('图内公式排版验证');
const mathLabels = {
  'F_A→B': String.raw`\vec{F}_{A\to B}`,
  'U_s = ½kx²': String.raw`U_s=\tfrac12 kx^2`,
  'I_O = I_C + Md² = ML²/3': String.raw`I_O=I_C+Md^2=\tfrac13 ML^2`,
  'CV,m = 3R/2': String.raw`C_{V,m}=\tfrac32 R`,
  'εL = −L dI/dt': String.raw`\varepsilon_L=-L\,\tfrac{dI}{dt}`,
  'λ = 600 nm': String.raw`\lambda=600\,\mathrm{nm}`,
};
Object.keys(mathLabels).forEach((label, i) => d.text(100, 250 + i * 130, label));
const diagram = { course: 'test', lessonNo: 1, slide: 1, svg: d.finish(), mathLabels };
const renderer = new DiagramMathRenderer();
await renderer.prepare([diagram]);
const svg = renderer.render(diagram);
const dir = path.join(root, 'tmp/math_label_test');
await fs.mkdir(dir, { recursive: true });
await fs.writeFile(path.join(dir, 'test.svg'), svg, 'utf8');
const require = createRequire('C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
  await page.setContent(`<html><meta charset="utf-8"><body style="margin:0">${svg}</body></html>`);
  await page.screenshot({ path: path.join(dir, 'test.png') });
} finally { await browser.close(); }
console.log(JSON.stringify(renderer.stats()));

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const argv = process.argv.slice(2);
const opt = flag => { const index = argv.indexOf(flag); return index < 0 ? null : argv[index + 1]; };
const inputArg = opt('--input'), outputArg = opt('--output');
if (!inputArg || !outputArg) throw new Error('Use --input candidate-office.pptx --output candidate-portable.pptx [--cache DIRECTORY]');
const input = path.resolve(inputArg), output = path.resolve(outputArg);
if (input.toLowerCase() === output.toLowerCase()) throw new Error('Source will not be overwritten');
const cache = path.resolve(opt('--cache') ?? 'tmp/physics_pptx_20261003/raster_fallback');
const runtimePackages = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const python = 'C:/Users/junmo/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const helper = path.join(path.dirname(fileURLToPath(import.meta.url)), 'rebuild_physics_pptx_fallbacks.py');
const require = createRequire(path.join(runtimePackages, 'physics-fallback-loader.cjs'));
const {chromium} = require('playwright');
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
async function exists(file) {
  try { await fs.access(file); return true; } catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
if (await exists(output)) throw new Error(`Output exists: ${output}`);
await fs.mkdir(cache, {recursive: true});
function runPython(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(python, ['-X', 'utf8', '-B', helper, ...args], {
      windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, PYTHONDONTWRITEBYTECODE: '1'},
    });
    let stdout = '', stderr = '';
    child.stdout.on('data', value => stdout += value);
    child.stderr.on('data', value => stderr += value);
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0) reject(new Error(`Fallback ZIP helper failed (${code}): ${stderr}`));
      else { try { resolve(JSON.parse(stdout)); } catch { reject(new Error(`Invalid ZIP helper output: ${stdout}`)); } }
    });
  });
}

const plan = await runPython(['inspect', '--input', input, '--cache', cache]);
const inputBytes = await fs.readFile(input);
if (sha(inputBytes) !== plan.inputSha256) throw new Error('Input changed before rendering');
const browser = await chromium.launch({executablePath: edge, headless: true, args: ['--disable-gpu']});
let rendered = 0, reused = 0;
try {
  const context = await browser.newContext({deviceScaleFactor: 1, serviceWorkers: 'block'});
  await context.route('**/*', route => route.abort());
  const page = await context.newPage();
  const done = new Map();
  for (const job of plan.jobs) {
    const cacheKey = sha(`svg-png-edge-v1\0${job.svgSha256}\0${job.width}\0${job.height}`);
    const pngFile = path.join(cache, `${cacheKey}.png`), recordFile = path.join(cache, `${cacheKey}.json`);
    job.pngFile = pngFile;
    if (done.has(cacheKey)) continue;
    done.set(cacheKey, pngFile);
    let cached = false;
    if (await exists(pngFile) && await exists(recordFile)) {
      const record = JSON.parse(await fs.readFile(recordFile, 'utf8'));
      cached = record.svgSha256 === job.svgSha256 && record.width === job.width && record.height === job.height
        && record.pngSha256 === sha(await fs.readFile(pngFile));
    }
    if (cached) { reused++; continue; }
    const svg = await fs.readFile(job.svgFile, 'utf8');
    if (sha(Buffer.from(svg, 'utf8')) !== job.svgSha256) throw new Error('Embedded SVG cache changed');
    if (/<(?:script|foreignObject)\b|<!DOCTYPE|<!ENTITY|\bon\w+\s*=/iu.test(svg)
        || /(?:href|src)\s*=\s*['"](?:https?:|file:|javascript:)/iu.test(svg)) throw new Error('Active or external SVG content is not allowed');
    await page.setViewportSize({width: job.width, height: job.height});
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      html,body{margin:0;padding:0;width:${job.width}px;height:${job.height}px;background:transparent;overflow:hidden}
      body>svg{display:block;width:${job.width}px!important;height:${job.height}px!important}
      </style></head><body>${svg.replace(/^\s*<\?xml[^>]*\?>/u, '')}</body></html>`, {waitUntil: 'load'});
    await page.evaluate(() => document.fonts.ready);
    const data = await page.locator('body > svg').screenshot({omitBackground: true, animations: 'disabled'});
    await fs.writeFile(pngFile, data);
    await fs.writeFile(recordFile, JSON.stringify({svgSha256: job.svgSha256, width: job.width, height: job.height,
      pngSha256: sha(data), browser: 'Microsoft Edge headless SVG-only raster', browserVersion: browser.version()}, null, 2) + '\n');
    rendered++;
  }
} finally {
  await browser.close();
}
if (sha(await fs.readFile(input)) !== plan.inputSha256) throw new Error('Input changed while rasterizing');
const manifest = path.join(cache, `${plan.inputSha256}-fallback-plan.json`);
await fs.writeFile(manifest, JSON.stringify(plan, null, 2) + '\n');
const report = await runPython(['replace', '--input', input, '--output', output, '--manifest', manifest]);
report.rasterizer = 'Microsoft Edge / Playwright; individual embedded SVG, transparent canvas';
report.rendered = rendered;
report.cacheHits = reused;
const receipt = `${output}.fallbacks.json`;
await fs.writeFile(receipt, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
console.log(JSON.stringify({input, output, fallbackCount: report.fallbackCount, rendered, cacheHits: reused,
  allPngVerified: report.allPngVerified, nonFallbackPartsByteIdentical: report.nonFallbackPartsByteIdentical,
  sourceUnchanged: report.sourceUnchanged, inputSha256: report.inputSha256, outputSha256: report.outputSha256, receipt}));

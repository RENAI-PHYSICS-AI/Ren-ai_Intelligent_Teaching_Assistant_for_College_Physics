#!/usr/bin/env node

import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { readFile } from "node:fs/promises";

const [sourcePage, outputFile] = process.argv.slice(2);
if (!sourcePage || !outputFile) {
  process.stderr.write("Usage: node tools/make_diver_composite.mjs <rendered-source-page.png> <output.png>\n");
  process.exit(2);
}

const moduleRoot = path.join(
  homedir(),
  ".cache",
  "codex-runtimes",
  "codex-primary-runtime",
  "dependencies",
  "node",
  "node_modules",
);
const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [moduleRoot] }));

const source = sharp(await readFile(path.resolve(sourcePage)));
const metadata = await source.metadata();
if (metadata.width !== 2400 || metadata.height !== 1800) {
  throw new Error(`Expected a 2400x1800 rendering of PDF page 58; got ${metadata.width}x${metadata.height}`);
}

// Full photo rectangles on the original 4:3 teaching slide.  Keeping them
// separate avoids retaining the source slide's clipped explanatory paragraph.
const extended = await source
  .clone()
  .extract({ left: 218, top: 578, width: 722, height: 906 })
  .resize({ width: 520, height: 470, fit: "contain", background: "#ffffff" })
  .png()
  .toBuffer();
const tucked = await source
  .clone()
  .extract({ left: 1226, top: 160, width: 878, height: 922 })
  .resize({ width: 520, height: 470, fit: "contain", background: "#ffffff" })
  .png()
  .toBuffer();

const overlay = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#17324d" flood-opacity="0.18"/>
    </filter>
    <marker id="arrow" markerWidth="20" markerHeight="20" refX="18" refY="10" orient="auto" markerUnits="userSpaceOnUse">
      <path d="M0,0 L20,10 L0,20 Z" fill="#0c88a6"/>
    </marker>
    <marker id="curveArrow" markerWidth="18" markerHeight="18" refX="16" refY="9" orient="auto" markerUnits="userSpaceOnUse">
      <path d="M0,0 L18,9 L0,18 Z" fill="#f59e0b"/>
    </marker>
  </defs>

  <rect width="1600" height="900" fill="#eef6fb"/>
  <rect x="0" y="0" width="1600" height="112" fill="#0b2741"/>
  <rect x="0" y="108" width="1600" height="5" fill="#20c4d9"/>
  <text x="54" y="73" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="48" font-weight="700" fill="#ffffff">跳水姿态改变：转动惯量如何控制转速</text>

  <rect x="48" y="142" width="610" height="580" rx="22" fill="#ffffff" stroke="#b9d8e7" stroke-width="3" filter="url(#shadow)"/>
  <rect x="942" y="142" width="610" height="580" rx="22" fill="#ffffff" stroke="#b9d8e7" stroke-width="3" filter="url(#shadow)"/>
  <rect x="74" y="165" width="558" height="58" rx="14" fill="#e4f5fb"/>
  <rect x="968" y="165" width="558" height="58" rx="14" fill="#fff3d9"/>
  <text x="353" y="205" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="34" font-weight="700" fill="#0b647d">① 展开身体</text>
  <text x="1247" y="205" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="34" font-weight="700" fill="#b56205">② 抱膝收拢</text>

  <rect x="92" y="238" width="522" height="472" rx="12" fill="#ffffff" stroke="#d7e6ee" stroke-width="2"/>
  <rect x="986" y="238" width="522" height="472" rx="12" fill="#ffffff" stroke="#d7e6ee" stroke-width="2"/>

  <path d="M675 430 H914" stroke="#0c88a6" stroke-width="15" stroke-linecap="round" marker-end="url(#arrow)"/>
  <text x="795" y="365" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="34" font-weight="700" fill="#0b526b">收拢四肢</text>
  <text x="795" y="405" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="25" fill="#31566c">质量向转轴靠近</text>
  <path d="M716 525 C754 475 838 475 876 525" fill="none" stroke="#f59e0b" stroke-width="9" stroke-linecap="round" marker-end="url(#curveArrow)"/>
  <text x="796" y="575" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="27" font-weight="700" fill="#b56205">旋转加快</text>

  <rect x="70" y="735" width="670" height="116" rx="20" fill="#0b2741"/>
  <rect x="860" y="735" width="670" height="116" rx="20" fill="#0b2741"/>
  <text x="405" y="786" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="36" font-weight="700" fill="#ffffff">转动惯量 I 较大</text>
  <text x="405" y="829" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="31" fill="#aeeaf2">角速度 ω 较小</text>
  <text x="1195" y="786" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="36" font-weight="700" fill="#ffffff">转动惯量 I 减小</text>
  <text x="1195" y="829" text-anchor="middle" font-family="Microsoft YaHei, SimHei, sans-serif" font-size="31" fill="#ffd477">角速度 ω 增大</text>

  <rect x="585" y="755" width="430" height="74" rx="37" fill="#20c4d9" stroke="#eef6fb" stroke-width="7"/>
  <text x="800" y="804" text-anchor="middle" font-family="Cambria Math, Times New Roman, serif" font-size="37" font-weight="700" fill="#08263d">L = Iω ≈ 常量</text>
</svg>
`);

await sharp({
  create: { width: 1600, height: 900, channels: 4, background: "#eef6fb" },
})
  .composite([
    { input: overlay, left: 0, top: 0 },
    { input: extended, left: 93, top: 239 },
    { input: tucked, left: 987, top: 239 },
  ])
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toFile(path.resolve(outputFile));

process.stdout.write(`${path.resolve(outputFile)}\n`);

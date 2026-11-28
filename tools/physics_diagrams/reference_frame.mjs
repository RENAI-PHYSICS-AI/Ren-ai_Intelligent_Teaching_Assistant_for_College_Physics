import { readFileSync } from 'node:fs';
import { Diagram, P, escapeXml } from './common.mjs';

const formulas = Object.fromEntries(['ground', 'train'].map(name => [
  name, readFileSync(new URL(`../../assets/physics_math/reference_frame/${name}.svg`, import.meta.url), 'utf8'),
]));

function math(d, name, cx, top, height, color) {
  const svg = formulas[name];
  const [, viewBox] = svg.match(/viewBox=['"]([^'"]+)['"]/);
  const [, , w, h] = viewBox.split(/\s+/).map(Number);
  const width = height * w / h;
  const body = svg.replace(/^<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, '')
    .replace(/\bid=['"]([^'"]+)['"]/g, (_, id) => `id="ref-${name}-${id}"`)
    .replace(/(?:xlink:)?href=['"]#([^'"]+)['"]/g, (_, id) => `href="#ref-${name}-${id}"`);
  d.raw(`<svg x="${cx - width / 2}" y="${top}" width="${width}" height="${height}" viewBox="${viewBox}" fill="${color}" role="img" aria-label="${escapeXml(name === 'ground' ? '乘客相对地面原点的位置矢量' : '乘客相对车厢原点的位置矢量')}">${body}</svg>`);
}

function person(d, x, feet, color, scale) {
  d.circle(x, feet - 190 * scale, 28 * scale, { stroke: color, width: 6 });
  d.line(x, feet - 158 * scale, x, feet - 77 * scale, { color, width: 7 });
  for (const side of [-1, 1]) {
    d.line(x, feet - 77 * scale, x + side * 40 * scale, feet, { color, width: 7 });
    d.line(x, feet - 132 * scale, x + side * 55 * scale, feet - 97 * scale, { color, width: 7 });
  }
}

export function referenceFrameDiagram() {
  const d = new Diagram('参考系与位置');
  // A side cutaway places the passenger inside the carriage, on its floor.
  d.path('M 815 405 H 1355 Q 1410 405 1435 480 L 1470 690 Q 1480 735 1440 775 H 815 Q 790 775 790 750 V 430 Q 790 405 815 405 Z', { fill: P.panel, stroke: P.cyan, width: 6 });
  d.rect(830, 445, 175, 135, { fill: P.bg, stroke: P.cyan, width: 4, rx: 12 });
  d.rect(1060, 475, 205, 265, { fill: P.bg, stroke: P.muted, width: 3, rx: 10 });
  d.path('M 1295 445 H 1355 Q 1380 445 1390 480 L 1405 570 H 1295 Z', { fill: P.bg, stroke: P.cyan, width: 4 });
  d.line(812, 740, 1440, 740, { color: P.muted, width: 4 });
  d.line(810, 793, 1420, 793, { color: P.cyan, width: 5 });
  for (const x of [955, 1025, 1330, 1400]) d.circle(x, 840, 37, { fill: P.bg, stroke: P.cyan, width: 5 });
  for (const x of [910, 1290]) d.line(x, 820, x + 160, 820, { color: P.muted, width: 8 });
  for (let x = 100; x < 1520; x += 90) d.line(x, 880, x + 35, 900, { color: P.muted, width: 4 });
  d.line(90, 880, 1510, 880, { color: P.muted, width: 5 });
  d.line(90, 900, 1510, 900, { color: P.muted, width: 3 });

  person(d, 240, 830, P.muted, 0.95);
  person(d, 1170, 740, P.white, 0.9);
  d.text(240, 540, '地面观察者', { anchor: 'middle', color: P.muted, size: 42 });
  d.line(1192, 620, 1290, 650, { color: P.white, width: 2 });
  d.text(1345, 695, '乘客 A', { anchor: 'middle', color: P.white, size: 42 });

  const O = [240, 860], Op = [850, 740], A = [1170, 620];
  // Both arrows start at their actual reference origin and share endpoint A.
  d.arrow(...O, ...A, { color: P.cyan, width: 7 });
  d.arrow(...Op, ...A, { color: P.gold, width: 7 });
  math(d, 'ground', 590, 655, 82, P.cyan);
  math(d, 'train', 920, 476, 76, P.gold);
  d.circle(...A, 12, { fill: P.white, stroke: P.white });
  d.circle(...O, 12, { fill: P.cyan, stroke: P.cyan });
  d.circle(...Op, 12, { fill: P.gold, stroke: P.gold });
  d.line(...Op, 850, 918, { color: P.gold, width: 3, dash: '8 10' });
  d.text(240, 964, 'O 地面原点', { anchor: 'middle', color: P.cyan, size: 42 });
  d.text(850, 964, 'O′ 车厢原点', { anchor: 'middle', color: P.gold, size: 42 });
  d.arrow(950, 285, 1410, 285, { color: P.cyan, width: 7 });
  d.text(1180, 245, '列车速度', { anchor: 'middle', color: P.cyan, size: 44 });
  d.text(800, 1050, '乘客站定：车内位置不变，地面位置随列车改变', { anchor: 'middle', color: P.muted, size: 38 });
  return d.finish();
}

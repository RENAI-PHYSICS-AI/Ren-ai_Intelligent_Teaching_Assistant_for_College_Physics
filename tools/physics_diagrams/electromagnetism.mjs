import { Diagram, P } from './common.mjs';

// Original, editable scientific drawings. All coordinates refer to a 1600 × 1100 canvas.
// Screen y increases downward; physical vector signs are checked in each scene.
const TAU = Math.PI * 2;
const imageSlides = [3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 21, 23];
const T = (d, x, y, s, color = P.white, size = 44, anchor = 'start') =>
  d.text(x, y, s, { color, size, anchor });
const A = (d, x1, y1, x2, y2, color = P.cyan, width = 6) =>
  d.arrow(x1, y1, x2, y2, { color, width });
const L = (d, x1, y1, x2, y2, color = P.muted, width = 4, dash = '') =>
  d.line(x1, y1, x2, y2, { color, width, dash });
function charge(d, x, y, sign, label = '', r = 44, symbol = '') {
  d.circle(x, y, r, { fill: P.panel, stroke: sign > 0 ? P.red : P.cyan, width: 5 });
  T(d, x, y + 15, symbol || (sign > 0 ? '+' : '−'), sign > 0 ? P.red : P.cyan, symbol ? 44 : 56, 'middle');
  if (label) T(d, x, y + r + 65, label, P.white, 42, 'middle');
}
function point(d, x, y, label = 'P', color = P.gold) {
  d.circle(x, y, 11, { fill: color, stroke: color });
  T(d, x + 23, y - 20, label, color);
}
function dot(d, x, y, dir = 1, size = 27, color = P.muted) {
  d.circle(x, y, size, { stroke: color, width: 3 });
  if (dir > 0) d.circle(x, y, 7, { fill: color, stroke: color });
  else { L(d, x - 12, y - 12, x + 12, y + 12, color, 4); L(d, x - 12, y + 12, x + 12, y - 12, color, 4); }
}
function fieldGrid(d, x, y, w, h, dir = -1, step = 115, clear = []) {
  // Omit only background symbols near reserved label/foreground regions.
  // The 32 px allowance includes the 20 px symbol radius and a small reading gap.
  for (let xx = x + 40; xx < x + w; xx += step)
    for (let yy = y + 40; yy < y + h; yy += step) {
      if (clear.some(([left, top, right, bottom]) =>
        xx + 32 >= left && xx - 32 <= right && yy + 32 >= top && yy - 32 <= bottom)) continue;
      dot(d, xx, yy, dir, 20);
    }
}
function arcArrow(d, cx, cy, r, dir = 1, a0 = 0.15, span = 1.65, color = P.cyan, width = 6) {
  const pts = Array.from({ length: 31 }, (_, i) => {
    const a = a0 + dir * span * i / 30; return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  });
  d.polyline(pts, { stroke: color, width });
  const a = pts.at(-3), b = pts.at(-1); A(d, ...a, ...b, color, width);
}
function loop(d, cx, cy, r, dir = 1, color = P.cyan) {
  d.circle(cx, cy, r, { stroke: color, width: 6 });
  arcArrow(d, cx, cy, r, dir, 0.25, 1.15, color);
  arcArrow(d, cx, cy, r, dir, Math.PI + 0.25, 1.15, color);
}
function axis(d, x, y, w, h, xlabel = 'x', ylabel = 'y', opts = {}) {
  A(d, x, y, x + w, y, P.muted, 4); A(d, x, y, x, y - h, P.muted, 4);
  T(d, x + w - 10, y + 62, xlabel, P.muted, 42, 'end');
  T(d, opts.ylabelX ?? x - 25, opts.ylabelY ?? y - h + 20, ylabel, P.muted, 42, opts.ylabelAnchor ?? 'end');
  T(d, x - 22, y + 52, '0', P.muted, 38, 'end');
}
function dim(d, x1, y1, x2, y2, text, color = P.muted) {
  L(d, x1, y1, x2, y2, color, 3);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len * 13, ny = dx / len * 13;
  L(d, x1 - nx, y1 - ny, x1 + nx, y1 + ny, color, 3);
  L(d, x2 - nx, y2 - ny, x2 + nx, y2 + ny, color, 3);
  if (text) T(d, (x1 + x2) / 2 + (Math.abs(dx) < 20 ? 65 : 0), (y1 + y2) / 2 - 22, text, color, 42, 'middle');
}
function panel(d, x, y, w, h, title) {
  d.rect(x, y, w, h, { fill: P.panel, stroke: P.panel, rx: 24 });
  if (title) T(d, x + w / 2, y + 60, title, P.gold, 44, 'middle');
}
function coil(d, x, y, w, h, turns = 8, color = P.cyan) {
  const pts = [], step = w / turns;
  for (let i = 0; i <= turns * 36; i++) {
    const a = TAU * i / 36; pts.push([x + w * i / (turns * 36), y + h / 2 * Math.sin(a)]);
  }
  d.polyline(pts, { stroke: color, width: 6 });
  L(d, x - 55, y, x, y, color, 6); L(d, x + w, y, x + w + 55, y, color, 6);
}
function resistor(d, x, y, w = 140, h = 36) {
  const pts = [[x, y]];
  for (let i = 1; i <= 8; i++) pts.push([x + i * w / 9, y + (i % 2 ? -h : h)]);
  pts.push([x + w, y]); d.polyline(pts, { stroke: P.gold, width: 5 });
}
function verticalResistor(d, x, y, h = 115, w = 25) {
  const pts = [[x, y]];
  for (let i = 1; i <= 8; i++) pts.push([x + (i % 2 ? -w : w), y + i * h / 9]);
  pts.push([x, y + h]); d.polyline(pts, { stroke: P.gold, width: 5 });
}
function radial(d, cx, cy, sign = 1, start = 65, end = 255, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n, co = Math.cos(a), si = Math.sin(a);
    const x1 = cx + start * co, y1 = cy + start * si;
    const boundX = Math.abs(co) < 1e-6 ? end : (co > 0 ? 1490 - cx : cx - 110) / Math.abs(co);
    const boundY = Math.abs(si) < 1e-6 ? end : (si > 0 ? 970 - cy : cy - 190) / Math.abs(si);
    const safeEnd = Math.min(end, boundX, boundY);
    const x2 = cx + safeEnd * co, y2 = cy + safeEnd * si;
    A(d, ...(sign > 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]), P.cyan, 5);
  }
}
function dipole(d, cx = 800, cy = 580, sep = 270, small = false) {
  const a = cx - sep / 2, b = cx + sep / 2, rr = small ? 30 : 44;
  charge(d, a, cy, 1, '', rr); charge(d, b, cy, -1, '', rr);
  A(d, a + rr + 12, cy, b - rr - 12, cy, P.cyan);
  for (const h of [120, 230, 340]) {
    for (const sg of [-1, 1]) {
      d.path(`M ${a - 10} ${cy + sg * rr} C ${a - 90} ${cy + sg * h * 1.45} ${b + 90} ${cy + sg * h * 1.45} ${b + 10} ${cy + sg * rr}`, { stroke: P.cyan, width: 4 });
      A(d, cx - 30, cy + sg * h * 1.085, cx + 30, cy + sg * h * 1.085, P.cyan, 4);
    }
  }
}
function parallelWires(d, { same = true, numeric = false, step = false } = {}) {
  const x1 = 480, x2 = 1080, top = 300, bottom = 840;
  L(d, x1, top, x1, bottom, P.cyan, 12); L(d, x2, top, x2, bottom, P.cyan, 12);
  A(d, x1, 730, x1, 440, P.gold, 8);
  A(d, x2, same ? 730 : 440, x2, same ? 440 : 730, P.gold, 8);
  T(d, x1 - 100, 260, numeric ? 'I₁ = 5.0 A' : 'I₁ ↑', P.gold);
  T(d, x2 - 110, 260, numeric ? 'I₂ = 3.0 A' : same ? 'I₂ ↑' : 'I₂ ↓', P.gold);
  A(d, x1 + 16, 620, same ? x1 + 195 : x1 - 195, 620, P.red, 8);
  A(d, x2 - 16, 620, same ? x2 - 195 : x2 + 195, 620, P.red, 8);
  T(d, x1 + (same ? 70 : -170), 575, 'F₁', P.red);
  T(d, x2 + (same ? -130 : 110), 575, 'F₂', P.red);
  dim(d, x1, 900, x2, 900, numeric ? 'd = 0.10 m' : '间距 d');
  if (step) { dot(d, x2 + 90, 410, -1, 27, P.white); T(d, numeric ? x2 + 90 : x2 + 140, numeric ? 330 : 424, numeric ? 'B₁ = 10⁻⁵ T' : 'B₁', P.white, 38); if (!numeric) T(d, x2 + 140, 485, '向内', P.white, 38); }
  if (numeric) { dim(d, x2 + 250, 370, x2 + 250, 820, ''); T(d,x2+230,595,'L = 0.50 m',P.muted,42,'end'); }
}
function solenoid(d, { numeric = false, amp = false, energy = false } = {}) {
  d.rect(280, 455, 1020, 240, { fill: P.panel, stroke: P.muted, width: 3 });
  coil(d, 270, 575, 1040, 245, 12);
  for (const yy of [515, 575, 635]) A(d, 390, yy, 1200, yy, P.gold, 6);
  T(d, 810, 390, numeric ? 'n = 1000 m⁻¹   I = 0.50 A' : energy ? 'n = 1000 m⁻¹   I = 2.0 A' : '长螺线管：管内近似匀强', P.white, 44, 'middle');
  T(d, 1130, 765, 'B →', P.gold);
  T(d, 800, 860, numeric ? 'B_in = 6.28 × 10⁻⁴ T；B_out ≈ 0' : energy ? 'B = 2.51 × 10⁻³ T' : 'B_in ≈ μ₀nI；B_out ≈ 0', P.gold, 44, 'middle');
  if (amp) {
    d.rect(470, 320, 620, 255, { fill: 'none', stroke: P.red, width: 5, dash: '16 10' });
    A(d, 630, 575, 930, 575, P.red, 7); T(d, 760, 780, '有效边 ℓ', P.red, 42, 'middle');
    T(d, 820, 268, 'B_out ≈ 0', P.red, 40, 'middle');
  }
}
function toroid(d, { labels = true, plasma = false } = {}) {
  const cx = 800, cy = 610, rx = 480, ry = 310;
  d.ellipse(cx, cy, rx, ry, { fill: P.panel, stroke: P.cyan, width: 9 });
  d.ellipse(cx, cy, 240, 150, { fill: P.bg, stroke: P.cyan, width: 9 });
  for (let i = 0; i < 24; i++) {
    const a = TAU * i / 24;
    L(d, cx + 247 * Math.cos(a), cy + 154 * Math.sin(a), cx + 473 * Math.cos(a), cy + 305 * Math.sin(a), plasma ? P.muted : P.gold, 6);
  }
  d.ellipse(cx, cy, 360, 232, { stroke: P.red, width: 5, dash: '16 10' });
  A(d, cx - 70, cy - 232, cx + 100, cy - 232, P.red, 6);
  A(d, cx + 70, cy + 232, cx - 100, cy + 232, P.red, 6);
  if (plasma) { d.ellipse(cx, cy, 360, 210, { stroke: P.cyan, width: 22 }); T(d, 800, 250, '环向场 + 极向场：实际约束需组合', P.gold, 44, 'middle'); }
  if (labels) { T(d, cx, cy + 15, '中央孔', P.muted, 42, 'middle'); T(d, 1310, 620, 'N匝', P.gold); T(d, 800, 990, 'B = μ₀NI / (2πr)', P.gold, 44, 'middle'); }
}
function movingRod(d, { numeric = false, force = false, micro = false, open = false, varying = false } = {}) {
  const clear = [[1040, 475, 1370, 540]]; // Velocity label, between symbol rows.
  if (!open) clear.push([278, 505, 355, 652]); // Keep the resistor zigzag distinct.
  if (!(micro || open)) clear.push([670, 480, 910, 545]); // Current label.
  fieldGrid(d, 260, 290, 1000, 520, -1, 135, clear);
  if (!open) {
    L(d, 320, 380, 1230, 380, P.cyan, 7); L(d, 320, 770, 1230, 770, P.cyan, 7);
    L(d, 320, 380, 320, 520, P.cyan, 7); L(d, 320, 635, 320, 770, P.cyan, 7);
    verticalResistor(d, 320, 520, 115, 25);
    T(d, 160, 635, numeric ? '2.0 Ω' : 'R', P.gold, 42);
  }
  L(d, 960, 380, 960, 770, P.gold, 17);
  A(d, 1000, 580, 1400, 580, P.gold, 8); T(d, 1190, 525, numeric ? 'v = 4.0 m/s' : 'v →', P.gold, 42, 'middle');
  T(d, 760, 260, numeric ? 'B = 0.80 T' : varying ? '磁场向纸内，并随时间增大' : '恒定磁场：叉圈指向纸内', P.muted, 42, 'middle');
  if (micro || open) {
    charge(d, 960, 380, 1, '', 27); charge(d, 960, 770, -1, '', 27);
    A(d, 875, 650, 875, 480, P.red, 7); T(d, 840, 555, 'qv×B', P.red, 40, 'end');
    A(d, 1060, 480, 1060, 680, P.cyan, 7); T(d, 1100, 700, 'E', P.cyan);
    T(d, 800, 925, 'E = vB', P.white, 44, 'middle');
    T(d, 800, 1000, '上端电势高；电荷分离达到平衡', P.white, 40, 'middle');
  } else {
    A(d, 960, 660, 960, 480, P.red, 8); T(d, 890, 535, numeric ? 'I = 0.80 A' : 'I ↑', P.red, 40, 'end');
    A(d, 740, 380, 540, 380, P.red, 6); A(d, 540, 770, 740, 770, P.red, 6);
    T(d, 1070, 845, numeric ? 'l = 0.50 m' : '棒长 l', P.gold, 42);
  }
  if (force) { A(d, 890, 640, 620, 640, P.red, 8); T(d, 760, 690, numeric ? 'F_B = 0.32 N' : '磁阻力 ←', P.red, 42, 'middle'); }
}
function lenzPair(d, decreasing = false) {
  const titles = decreasing ? ['向内磁通减小', '感应场向内，维持原磁通'] : ['向内磁通增大', '感应场向外，抵消增量'];
  panel(d, 100, 210, 660, 715, titles[0]); panel(d, 840, 210, 660, 715, titles[1]);
  fieldGrid(d, 190, 370, 470, 405, -1, 135); loop(d, 430, 600, 235, decreasing ? -1 : 1, P.gold);
  loop(d, 1170, 600, 235, decreasing ? -1 : 1, P.gold); dot(d, 1170, 600, decreasing ? -1 : 1, 70, P.red);
  T(d, 430, 895, decreasing ? 'd|Φ|/dt < 0' : 'd|Φ|/dt > 0', P.white, 42, 'middle');
  T(d, 1170, 895, decreasing ? '顺时针电流' : '逆时针电流', P.gold, 42, 'middle');
}
function energyBars(d, initial = 5, final = .2) {
  axis(d, 850, 900, 620, 510, '状态', 'W / J');
  const h1 = 410, h2 = h1 * final / initial;
  d.rect(990, 900 - h1, 150, h1, { fill: P.cyan, stroke: P.cyan });
  d.rect(1280, 900 - h2, 150, h2, { fill: P.gold, stroke: P.gold });
  T(d, 1065, 900 - h1 - 35, `${initial.toFixed(1)} J`, P.cyan, 42, 'middle');
  T(d, 1355, 900 - h2 - 35, `${final.toFixed(2)} J`, P.gold, 42, 'middle');
  T(d, 1065, 970, '初态', P.white, 42, 'middle'); T(d, 1355, 970, '末态', P.white, 42, 'middle');
}

const DRAWINGS = {
  9: {
    3: ['两点电荷的相互作用', '同号相斥，异号相吸；两力大小相等、方向相反。', d => {
      panel(d, 100, 210, 660, 710, '同号：相斥'); panel(d, 840, 210, 660, 710, '异号：相吸');
      charge(d, 270, 565, 1, 'q₁'); charge(d, 580, 565, 1, 'q₂');
      A(d, 215, 565, 120, 565, P.red, 8); A(d, 635, 565, 735, 565, P.red, 8);
      charge(d, 1010, 565, 1, 'q₁'); charge(d, 1320, 565, -1, 'q₂');
      A(d, 1065, 565, 1160, 565, P.red, 8); A(d, 1265, 565, 1170, 565, P.red, 8);
      dim(d, 270, 760, 580, 760, 'R'); dim(d, 1010, 760, 1320, 760, 'R');
      T(d, 800, 1010, '连线方向从电荷1指向电荷2；两力方向相反', P.muted, 42, 'middle');
    }],
    5: ['电场强度与正试探电荷', '正场源的场线向外；正试探电荷所受力与电场同向。', d => {
      charge(d, 560, 590, 1, '', 62, '+Q'); radial(d, 560, 590, 1, 85, 295, 12);
      point(d, 1150, 590, '场点 P'); charge(d, 1150, 590, 1, '小试探电荷 q₀', 37);
      A(d, 1200, 590, 1490, 590, P.gold, 9); T(d, 1300, 510, 'E →', P.gold);
      A(d, 1190, 720, 1410, 720, P.red, 8); T(d, 1290, 790, 'F = q₀E', P.red, 42, 'middle');
      dim(d, 560, 930, 1150, 930, '距离 r');
    }],
    6: ['电偶极子的电场线', '场线由正电荷出发、指向负电荷；场点的场强是各分场的矢量和。', d => {
      dipole(d, 800, 585, 550); T(d, 500, 725, '+q', P.red); T(d, 1060, 725, '−q', P.cyan);
      T(d, 800, 1015, '场线切线：方向；场线疏密：相对强弱', P.muted, 42, 'middle');
    }],
    8: ['对称分场的矢量合成', '等量正电荷对上方对称场点的水平分量相消，竖直分量相加。', d => {
      charge(d, 450, 820, 1, '+q'); charge(d, 1150, 820, 1, '+q'); point(d, 800, 500);
      L(d, 450, 820, 800, 500, P.muted, 4, '12 10'); L(d, 1150, 820, 800, 500, P.muted, 4, '12 10');
      A(d, 800, 500, 1030, 290, P.cyan, 8); A(d, 800, 500, 570, 290, P.cyan, 8);
      L(d, 1030, 290, 800, 290, P.cyan, 4, '12 10'); L(d, 570, 290, 800, 290, P.cyan, 4, '12 10');
      A(d, 800, 500, 800, 180, P.gold, 10); T(d, 1080, 305, 'E₁', P.cyan); T(d, 530, 305, 'E₂', P.cyan, 44, 'end');
      T(d, 855, 215, '合场 E', P.gold); T(d, 800, 990, 'E₁x + E₂x = 0；E₁y + E₂y > 0', P.white, 44, 'middle');
    }],
    10: ['非共线电荷的场强分解', '每个分场先按电荷符号判向，再在同一坐标系分解与相加。', d => {
      charge(d, 250, 750, 1, '+q₁'); charge(d, 1350, 820, -1, '−q₂'); point(d, 750, 540);
      axis(d, 750, 540, 420, 330); L(d, 250, 750, 750, 540, P.muted, 3, '12 10'); L(d, 750, 540, 1350, 820, P.muted, 3, '12 10');
      A(d, 750, 540, 1050, 414, P.cyan, 8); A(d, 750, 540, 1040, 675, P.red, 8);
      A(d, 750, 540, 1315, 549, P.gold, 10); T(d, 1110, 398, 'E₁', P.cyan); T(d, 1090, 730, 'E₂', P.red); T(d, 1360, 550, 'E', P.gold);
      L(d, 1050, 414, 1050, 540, P.cyan, 3, '12 8'); L(d, 1040, 675, 1040, 540, P.red, 3, '12 8');
      T(d, 800, 1010, '在同一坐标系内分别相加横向与竖向分量', P.white, 44, 'middle');
    }],
    12: ['偶极矩从负电荷指向正电荷', '电偶极矩p=qℓ的方向由负电荷指向正电荷，与两电荷间电场方向相反。', d => {
      charge(d, 400, 580, -1, '−q', 64); charge(d, 1200, 580, 1, '+q', 64);
      A(d, 480, 380, 1120, 380, P.gold, 10); T(d, 800, 300, 'p = qℓ →', P.gold, 48, 'middle'); T(d, 220, 300, '偶极矩', P.gold, 42);
      A(d, 1120, 580, 480, 580, P.cyan, 7); T(d, 800, 675, 'E ←', P.cyan, 44, 'middle'); T(d, 220, 755, '中间区域电场', P.cyan, 40);
      dim(d, 400, 820, 1200, 820, '电荷间距 ℓ'); T(d, 800, 980, '远场偶极场按距离的三次方反比衰减', P.muted, 44, 'middle');
    }],
    14: ['异号电荷中点：位置图', '原点位于等量异号电荷中间；两分场都沿+x方向。', d => {
      A(d,260,610,1410,610,P.muted,4);T(d,1435,675,'x',P.muted,42); charge(d, 380, 610, 1, '+2.0 μC'); charge(d, 1220, 610, -1, '−2.0 μC'); point(d, 800, 610, 'O');
      T(d, 380, 790, 'x = −0.10 m', P.white, 42, 'middle'); T(d, 1220, 790, 'x = +0.10 m', P.white, 42, 'middle');
      dim(d, 380, 390, 800, 390, '0.10 m'); dim(d, 800, 390, 1220, 390, '0.10 m');
      A(d, 790, 470, 1010, 470, P.cyan, 7); A(d, 790, 860, 1010, 860, P.red, 7);
      T(d, 860, 310, '求 O 点场强', P.gold, 46, 'middle'); T(d, 790, 960, 'E₁ →     E₂ →', P.gold, 44, 'middle');
    }],
    15: ['中点分场：同向相加', '同向分场各1.8×10⁶ N/C，合场为3.6×10⁶ N/C。', d => {
      charge(d, 250, 580, 1, '+2.0 μC'); charge(d, 1400, 580, -1, '−2.0 μC'); point(d, 610, 580, 'O');
      A(d, 610, 450, 920, 450, P.cyan, 8); T(d, 785, 380, 'E₁ = 1.8×10⁶', P.cyan, 42, 'middle');
      A(d, 610, 700, 920, 700, P.red, 8); T(d, 785, 790, 'E₂ = 1.8×10⁶', P.red, 42, 'middle');
      A(d, 610, 580, 1230, 580, P.gold, 10); T(d, 800, 950, 'E = 3.6 × 10⁶ N/C', P.gold, 46, 'middle'); T(d, 800, 1030, '方向沿横轴正向', P.gold, 40, 'middle');
    }],
    18: ['等边三角形顶点场强', '底边两端各带+1.0 μC；顶点的水平分量抵消，合场沿高向上。', d => {
      const a = [540, 890], b = [1060, 890], p = [800, 440];
      L(d, ...a, ...b, P.muted, 4); L(d, ...a, ...p, P.muted, 4); L(d, ...b, ...p, P.muted, 4);
      charge(d, ...a, 1, '+1.0 μC'); charge(d, ...b, 1, '+1.0 μC'); point(d, ...p, 'P');
      A(d, 800, 440, 905, 258, P.cyan, 7); A(d, 800, 440, 695, 258, P.cyan, 7);
      A(d, 800, 440, 800, 175, P.gold, 10);
      T(d,945,265,'E₁',P.cyan,42);T(d,645,265,'E₂',P.cyan,42,'end');
      dim(d, 540, 1050, 1060, 1050, 'a = 0.30 m'); T(d, 1180, 490, 'E = 1.73×10⁵', P.gold, 40); T(d, 1200, 555, 'N/C', P.gold, 40); T(d, 1380, 555, '向上', P.gold, 40);
    }],
    20: ['q与4q之间的零场点', '两个同号电荷之间的分场相反；零场点离较小电荷q更近，距离d/3。', d => {
      charge(d, 250, 600, 1, 'q'); charge(d, 1350, 600, 1, '4q', 72); point(d, 617, 600, 'P：E = 0');
      A(d, 617, 430, 890, 430, P.cyan, 8); A(d, 617, 770, 344, 770, P.red, 8);
      T(d, 970, 446, 'E₁ →', P.cyan); T(d, 430, 855, '← E₂', P.red, 44, 'middle');
      dim(d, 250, 950, 617, 950, 'd/3'); dim(d, 617, 950, 1350, 950, '2d/3');
      T(d, 800, 245, '两分场等大、反向', P.gold, 48, 'middle');
    }],
    21: ['导电液中的电极与场线', '异号电极间的电场方向从正电极到负电极，粒子取向可以显示局部场线。', d => {
      d.ellipse(800, 590, 640, 350, { fill: P.panel, stroke: P.muted, width: 7 }); dipole(d, 800, 580, 530, true);
      T(d, 510, 700, '正电极', P.red, 42); T(d, 1010, 700, '负电极', P.cyan, 42);
      for (const p of [[650,440,690,420],[910,420,950,440],[640,710,680,730],[915,730,955,710],[750,580,790,580],[810,580,850,580]]) L(d, ...p, P.gold, 10);
      T(d, 800, 1000, '粒子取向显示方向；定量数值仍需计算', P.white, 44, 'middle');
    }],
    23: ['从场源到受力粒子', '场源电荷产生电场；场点的正试探电荷所受力为q₀E。', d => {
      charge(d, 390, 620, 1, '', 60, '+Q'); radial(d, 390, 620, 1, 90, 270, 8);
      charge(d, 1130, 620, 1, 'q₀', 40); A(d, 1190, 620, 1460, 620, P.red, 9);
      A(d, 840, 620, 1040, 620, P.cyan, 7); T(d, 910, 545, 'E', P.cyan); T(d, 1320, 545, 'F', P.red);
      dim(d, 390, 920, 1130, 920, 'r'); T(d, 800, 270, '场强取决于场源和场点；受力还取决于 q₀', P.gold, 42, 'middle');
    }],
  },
  10: {
    3: ['电通量与外法线', '均匀场穿过闭合面时，入射面通量为负、出射面为正；侧面为零。', d => {
      d.rect(480, 355, 660, 390, { fill: P.panel, stroke: P.cyan, width: 5 });
      for (const yy of [425,550,675]) A(d, 130, yy, 1460, yy, P.gold, 7);
      A(d, 480, 810, 285, 810, P.red, 7); A(d, 1140, 810, 1335, 810, P.red, 7);
      A(d, 800, 355, 800, 200, P.red, 7); T(d, 870, 230, '外法线 n', P.red, 42);
      T(d, 330, 870, '入射面', P.red, 40, 'middle'); T(d, 1250, 870, '出射面', P.red, 40, 'middle');
      T(d, 330, 950, 'E·n < 0', P.red, 42, 'middle'); T(d, 1250, 950, 'E·n > 0', P.red, 42, 'middle');
      T(d, 800, 1030, '侧面与电场平行，通量为零', P.muted, 42, 'middle');
    }],
    5: ['高斯面内外的电荷', '闭合面内净电荷决定净通量；面外电荷的场线进入后离开，净贡献为零。', d => {
      d.ellipse(630, 600, 420, 310, { stroke: P.gold, width: 5, dash: '16 10' }); charge(d, 570, 600, 1, '', 50, '+q'); radial(d, 570, 600, 1, 75, 360, 8);
      charge(d, 1360, 600, -1, '', 50, '−Q'); T(d,1360,770,'面外电荷',P.white,42,'middle'); A(d, 970, 350, 1290, 510, P.cyan, 6); A(d, 970, 850, 1290, 690, P.cyan, 6);
      T(d, 500, 230, '闭合高斯面 S', P.gold, 44); T(d, 800, 955, 'ΦE = q / ε₀', P.white, 42, 'middle'); T(d, 800, 1035, '面外电荷可改变局部场强，但不改变净通量', P.white, 40, 'middle');
    }],
    6: ['三种可简化积分的对称性', '球、柱、平面对称性分别对应球面、圆柱面和薄柱高斯面。', d => {
      panel(d, 70, 230, 450, 690, '球对称'); panel(d, 575, 230, 450, 690, '柱对称'); panel(d, 1080, 230, 450, 690, '平面对称');
      charge(d, 295, 585, 1, '', 32); d.circle(295,585,145,{stroke:P.gold,width:4,dash:'14 8'}); radial(d,295,585,1,55,205,6);
      L(d,800,405,800,820,P.red,10); d.ellipse(800,445,150,55,{stroke:P.gold,width:4});d.ellipse(800,760,150,55,{stroke:P.gold,width:4});L(d,650,445,650,760,P.gold);L(d,950,445,950,760,P.gold); A(d,805,585,1000,585,P.cyan);A(d,795,585,600,585,P.cyan);
      L(d,1125,585,1480,585,P.red,13);d.rect(1225,435,155,300,{fill:'none',stroke:P.gold,width:4,dash:'14 8'});A(d,1302,435,1302,355,P.cyan);A(d,1302,735,1302,835,P.cyan);
      T(d,295,870,'E·4πr²',P.white,42,'middle');T(d,800,870,'E·2πrL',P.white,42,'middle');T(d,1305,870,'2EA',P.white,42,'middle');
    }],
    8: ['任意高斯面：通量已知，场强未必已知', '偏心电荷仍满足高斯定理，但各面元场强大小和夹角不同。', d => {
      d.path('M 290 335 C 620 180 1120 270 1300 520 C 1480 880 900 1030 500 865 C 190 765 105 520 290 335 Z',{stroke:P.gold,width:6,dash:'18 10'});
      charge(d,550,550,1,'',52,'+q'); radial(d,550,550,1,85,365,10);
      d.circle(1160,790,11,{fill:P.gold,stroke:P.gold}); T(d,1050,735,'面元 1',P.gold); point(d,310,390,'面元 2');
      T(d,1130,1010,'E₁ ≠ E₂',P.gold,46,'middle');T(d,1060,265,'非对称闭合面',P.gold,44,'middle');
    }],
    10: ['球对称高斯法的几何关系', '同心球面上场强等大且沿外法线方向，通量可写为E·4πr²。', d => {
      charge(d,740,590,1,'',50,'+Q');d.circle(740,590,315,{stroke:P.gold,width:5,dash:'16 9'});radial(d,740,590,1,75,385,10);
      point(d,1055,590,'面元 dS');A(d,1070,590,1375,590,P.red,8);T(d,1250,510,'E ∥ n',P.red,44,'middle');
      dim(d,740,1015,1055,1015,'半径 r');T(d,550,220,'同心球面：场强大小处处相等',P.gold,44);T(d,1120,795,'有效面积',P.white,40);T(d,1120,865,'4πr²',P.white,40);
    }],
    12: ['导体表面的薄柱高斯面', '静电平衡导体内部E=0；薄柱只有外侧底面贡献电通量。', d => {
      d.rect(150,650,1300,280,{fill:P.panel,stroke:P.muted,width:4});T(d,800,760,'导体内部',P.white,42,'middle');T(d,800,850,'E = 0',P.white,48,'middle');
      for(let xx=230;xx<=1370;xx+=135){T(d,xx,635,'+',P.red,50,'middle');A(d,xx,590,xx,280,P.cyan,6);}
      d.rect(600,490,360,265,{fill:'none',stroke:P.gold,width:5,dash:'14 10'});T(d,1050,530,'薄柱高斯面',P.gold,44);T(d,810,370,'E_out = σ/ε₀',P.gold,46,'middle');
      T(d,800,1000,'Q_enc = σA',P.white,44,'middle');
    }],
    14: ['均匀带电实心球：内外高斯面', 'r<R时只包围内球电荷；r>R时包围全部电荷，必须分区求解。', d => {
      panel(d,80,215,700,710,'球内 r < R');panel(d,820,215,700,710,'球外 r > R');
      for(const cx of [430,1170]){d.circle(cx,590,230,{fill:P.panel,stroke:P.cyan,width:5});for(let i=0;i<7;i++)T(d,cx+140*Math.cos(TAU*i/7),603+140*Math.sin(TAU*i/7),'+',P.red,38,'middle');T(d,cx,605,'+',P.red,45,'middle');}
      d.circle(430,590,130,{stroke:P.gold,width:5,dash:'14 10'});d.circle(1170,590,290,{stroke:P.gold,width:5,dash:'14 10'});
      A(d,430,590,555,590,P.gold,5);T(d,490,540,'r',P.gold);A(d,1170,590,1450,590,P.gold,5);T(d,1310,540,'r',P.gold);
      T(d,430,875,'Q_enc = ρ·4πr³/3',P.white,40,'middle');T(d,1170,930,'Q_enc = ρ·4πR³/3',P.white,40,'middle');
    }],
    15: ['均匀带电球的场强曲线', '球内E随r线性增大，球外按1/r²衰减；r=R处连续。', d => {
      axis(d,230,850,1210,550,'r','E');const xr=650,peakY=330;L(d,xr,850,xr,peakY,P.muted,3,'12 10');
      d.polyline([[230,850],[xr,peakY]],{stroke:P.cyan,width:9});const pts=[];for(let t=1;t<=3;t+=.025)pts.push([230+420*t,850-520/(t*t)]);d.polyline(pts,{stroke:P.gold,width:9});
      T(d,xr,925,'R',P.white,44,'middle');T(d,430,570,'E ∝ r',P.cyan,46);T(d,1010,460,'E ∝ 1/r²',P.gold,46);point(d,xr,peakY,'最大值');
      T(d,800,1020,'球内包围电荷随半径三次方增大；球外为常量',P.white,42,'middle');
    }],
    18: ['无限长线电荷的圆柱高斯面', '侧面场强沿径向且等大；两个端面与电场垂直，通量为零。', d => {
      L(d,800,200,800,950,P.red,14);for(const yy of [300,430,560,690,820])T(d,800,yy,'+',P.red,40,'middle');
      d.ellipse(800,360,370,110,{stroke:P.gold,width:5});d.ellipse(800,820,370,110,{stroke:P.gold,width:5});L(d,430,360,430,820,P.gold,5);L(d,1170,360,1170,820,P.gold,5);
      for(const yy of [460,590,720]){A(d,850,yy,1350,yy,P.cyan,6);A(d,750,yy,250,yy,P.cyan,6);}
      dim(d,1250,360,1250,820,'L');A(d,810,890,1170,890,P.gold,5);T(d,1010,970,'r',P.gold,44,'middle');T(d,420,235,'λ > 0',P.red,46);T(d,1290,270,'E = λ/(2πε₀r)',P.white,38,'end');
    }],
    20: ['无限大正电荷平面的双侧场', '正电荷平面两侧的电场背离平面；薄柱两底面都贡献EA。', d => {
      d.rect(300,560,1000,95,{fill:P.panel,stroke:P.red,width:5});for(let xx=360;xx<=1260;xx+=130)T(d,xx,625,'+',P.red,52,'middle');
      for(let xx=400;xx<=1200;xx+=200){A(d,xx,520,xx,245,P.cyan,7);A(d,xx,690,xx,965,P.cyan,7);}
      d.rect(630,405,340,410,{fill:'none',stroke:P.gold,width:5,dash:'15 10'});T(d,1080,435,'底面 A',P.gold,42);T(d,1080,795,'底面 A',P.gold,42);T(d,800,205,'|E| = |σ|/(2ε₀)',P.gold,46,'middle');
    }],
    21: ['导体空腔的静电屏蔽', '无内部电荷的封闭导体腔中E=0，外场使表面电荷重新分布。', d => {
      for(const yy of [330,490,650,810])A(d,100,yy,410,yy,P.gold,7);
      d.ellipse(850,585,420,340,{fill:P.panel,stroke:P.cyan,width:20});d.ellipse(850,585,330,255,{fill:P.bg,stroke:P.muted,width:4});
      for(const yy of [385,520,660,800]){T(d,440,yy,'−',P.cyan,52,'middle');T(d,1260,yy,'+',P.red,52,'middle');A(d,1310,yy,1490,yy,P.gold,7);}
      T(d,850,560,'封闭空腔',P.white,48,'middle');T(d,850,645,'E = 0',P.gold,60,'middle');T(d,850,995,'条件：静电平衡、完整封闭、腔内无电荷',P.muted,40,'middle');
    }],
    23: ['从包围电荷到场的边界检查', '均匀球的高斯面分别位于球内、球面和远处；场强的分区结果在球面连续。', d => {
      d.circle(520,600,170,{fill:P.panel,stroke:P.cyan,width:6});for(const r of [90,170,300])d.circle(520,600,r,{stroke:P.gold,width:4,dash:'13 8'});charge(d,520,600,1,'',35);
      A(d,520,600,820,600,P.gold,6);T(d,620,690,'r',P.gold);
      axis(d,940,860,520,460,'r','E');d.polyline([[940,860],[1110,430]],{stroke:P.cyan,width:7});const pts=[];for(let t=1;t<3;t+=.03)pts.push([940+170*t,860-430/(t*t)]);d.polyline(pts,{stroke:P.gold,width:7});T(d,1110,930,'R',P.white,42,'middle');
      T(d,800,230,'高斯面 → 分区结果 → 边界与远场检验',P.gold,44,'middle');
    }],
  },
  11: {
    3: ['静电场中两条路径的功', 'A到B的电场功仅由初末位置决定，与路径形状无关。', d => {
      for(const yy of [350,500,650,800])A(d,180,yy,1450,yy,P.cyan,6);
      point(d,380,580,'A');point(d,1210,580,'B');d.path('M 380 580 C 600 240 1020 250 1210 580',{stroke:P.gold,width:8});d.path('M 380 580 C 520 900 1030 860 1210 580',{stroke:P.red,width:8});
      A(d,725,325,820,325,P.gold,7);A(d,725,818,820,818,P.red,7);T(d,800,255,'路径 1',P.gold,44,'middle');T(d,800,975,'W₁ = W₂ = q(VA − VB)',P.white,46,'middle');
    }],
    5: ['从高电势到低电势', '均匀电场由高电势指向低电势；正电荷沿场运动时电势能减少。', d => {
      L(d,260,270,260,885,P.red,15);L(d,1320,270,1320,885,P.cyan,15);T(d,260,190,'高电势',P.red,40,'middle');T(d,1320,190,'低电势',P.cyan,40,'middle');T(d,260,245,'VA',P.red,42,'middle');T(d,1320,245,'VB',P.cyan,42,'middle');
      for(const yy of [400,570,740])A(d,330,yy,1250,yy,P.cyan,7);charge(d,600,570,1,'q > 0',45);A(d,670,650,1090,650,P.gold,8);T(d,900,735,'电场功为正',P.gold,44,'middle');
      T(d,800,1000,'VA − VB = WAB/q；ΔU = −WAB',P.white,44,'middle');
    }],
    6: ['正点电荷的等势面与场线', '同心球面具有相同电势；电场沿径向向外，垂直等势面。', d => {
      charge(d,740,600,1,'',52,'+Q');for(const r of [145,260,375])d.circle(740,600,r,{stroke:P.gold,width:4,dash:'15 10'});radial(d,740,600,1,78,405,8);
      L(d,1005,335,1125,365,P.muted,3);L(d,965,470,1120,475,P.muted,3);L(d,885,600,1120,625,P.muted,3);
      T(d,1150,385,'V₁',P.gold);T(d,1150,500,'V₂',P.gold);T(d,1150,650,'V₃',P.gold);T(d,1460,725,'半径越大，电势越低',P.gold,40,'end');T(d,800,1040,'V = kQ/r',P.white,42,'middle');
    }],
    8: ['电势零点改变：曲线整体平移', '改变零电势基准只给V增加常量；斜率与电势差不变。', d => {
      axis(d,230,850,1180,550,'x','V');const pts1=[],pts2=[];for(let t=0;t<=1;t+=.025){const x=260+1090*t,y=760-330*(1-t)**2;pts1.push([x,y]);pts2.push([x,y-180]);}
      d.polyline(pts1,{stroke:P.cyan,width:8});d.polyline(pts2,{stroke:P.gold,width:8});T(d,1170,475,'V + C',P.gold);T(d,1170,740,'V',P.cyan);
      dim(d,940,675,940,495,'C');L(d,590,835,590,360,P.muted,3,'13 9');L(d,1040,835,1040,360,P.muted,3,'13 9');T(d,590,925,'A',P.white,42,'middle');T(d,1040,925,'B',P.white,42,'middle');T(d,800,1020,'电场与电势差均不变',P.white,44,'middle');
    }],
    10: ['电势差与粒子动能', '正电荷从高电势向低电势运动时，电势能转化为动能。', d => {
      d.rect(210,315,40,520,{fill:P.red,stroke:P.red});d.rect(1350,315,40,520,{fill:P.cyan,stroke:P.cyan});T(d,250,255,'VA',P.red,48);T(d,1340,255,'VB < VA',P.cyan,42,'end');
      for(const yy of [420,560,700])A(d,315,yy,1290,yy,P.cyan,6);charge(d,470,560,1,'初态',38);charge(d,1090,560,1,'末态',38);A(d,500,810,650,810,P.gold,7);A(d,1030,810,1320,810,P.gold,7);T(d,800,960,'ΔK = q(VA − VB) > 0',P.gold,46,'middle');
    }],
    12: ['电势曲线的负斜率给电场', '电势沿+x降低时Ex为正；电势曲线水平的极值点对应Ex=0。', d => {
      axis(d,220,870,1220,610,'x','V');const pts=[];for(let t=-1;t<=1;t+=.025)pts.push([800+510*t,790-430*t*t]);d.polyline(pts,{stroke:P.gold,width:8});
      point(d,800,790,'dV/dx = 0');L(d,1080,680,1300,397,P.red,6);
      A(d,1290,715,1040,715,P.cyan,8);T(d,1160,920,'正斜率',P.cyan,40,'middle');T(d,1160,1000,'E ←',P.cyan,40,'middle');
      A(d,360,710,590,710,P.cyan,8);T(d,430,920,'负斜率',P.cyan,40,'middle');T(d,430,1000,'E →',P.cyan,40,'middle');
    }],
    14: ['零电势点的电荷位置', 'P在异号电荷之间；两分场均向右，电势贡献则异号。', d => {
      charge(d,230,590,1,'+2.0 μC',55);charge(d,1370,590,-1,'',45);T(d,1370,750,'−1.0 μC',P.white,42,'middle');point(d,990,590,'P');dim(d,230,360,990,360,'0.20 m');dim(d,990,820,1370,820,'0.10 m');
      A(d,990,475,1180,475,P.cyan,7);A(d,990,690,1330,690,P.red,7);T(d,1150,405,'E₁ →',P.cyan,42,'middle');T(d,1160,955,'E₂ →',P.red,42,'middle');T(d,800,1050,'V按代数相加；E按矢量相加',P.gold,46,'middle');
    }],
    15: ['V为零，E仍可不为零', '电势贡献相消；同向分场合成1.35×10⁶ N/C。', d => {
      panel(d,70,230,670,700,'电势：代数相消');panel(d,810,230,720,700,'场强：同向相加');
      axis(d,160,640,500,300,'贡献','V');d.rect(250,440,105,200,{fill:P.red,stroke:P.red});d.rect(465,640,105,200,{fill:P.cyan,stroke:P.cyan});T(d,300,390,'+9.0×10⁴',P.red,38,'middle');T(d,525,925,'−9.0×10⁴',P.cyan,38,'middle');
      point(d,900,560,'P');A(d,900,430,1070,430,P.cyan,7);A(d,900,680,1240,680,P.red,7);A(d,900,560,1410,560,P.gold,10);T(d,1210,355,'E₁',P.cyan);T(d,1270,760,'E₂',P.red);T(d,1130,895,'E = 1.35×10⁶ N/C',P.gold,38,'middle');
    }],
    18: ['电子在200 V电压下加速', '电子从低电势向高电势加速；电场力与E反向，获得200 eV动能。', d => {
      L(d,250,290,250,850,P.cyan,15);L(d,1350,290,1350,850,P.red,15);T(d,250,190,'负极',P.cyan,40,'middle');T(d,1350,190,'正极',P.red,40,'middle');T(d,250,245,'0 V',P.cyan,42,'middle');T(d,1350,245,'200 V',P.red,42,'middle');
      for(const yy of [405,570,735])A(d,1270,yy,330,yy,P.cyan,6);charge(d,620,570,-1,'电子',40);A(d,690,570,1180,570,P.gold,9);T(d,930,495,'F、v →',P.gold,44,'middle');T(d,800,965,'K = 200 eV；v ≈ 8.39×10⁶ m/s',P.gold,46,'middle');
    }],
    20: ['电势函数的局部电场', 'x=1 m处电势曲线斜率为−4 V/m，因此Ex=+4 V/m。', d => {
      axis(d,250,870,1150,580,'x / m','V / V');const pts=[];for(let x=0;x<=2;x+=.025)pts.push([250+520*x,870-52*(10-2*x*x)]);d.polyline(pts,{stroke:P.gold,width:8});
      const x=770,y=454;point(d,x,y,'x = 1 m；V = 8 V');L(d,520,354,1020,554,P.red,6);L(d,x,870,x,y,P.muted,3,'12 9');T(d,x,935,'1',P.white,44,'middle');T(d,1350,230,'V(x)=10−2x²',P.gold,42,'end');
      A(d,x,700,x+350,700,P.cyan,9);T(d,x+200,785,'Ex = +4 V/m',P.cyan,46,'middle');T(d,1210,300,'负斜率',P.red,44);
    }],
    21: ['1电子伏特的物理图景', '元电荷大小的粒子通过1 V电势差，可获得1 eV的动能变化。', d => {
      panel(d,110,220,1380,700,'电子从低电势向高电势加速');L(d,300,360,300,760,P.cyan,14);L(d,1300,360,1300,760,P.red,14);
      T(d,300,315,'0 V',P.cyan,44,'middle');T(d,1300,315,'1 V',P.red,44,'middle');A(d,1200,470,400,470,P.cyan,7);T(d,800,405,'E ←',P.cyan,44,'middle');charge(d,500,630,-1,'e⁻',40);A(d,580,630,1180,630,P.gold,9);T(d,910,720,'1 eV',P.gold,50,'middle');
      T(d,800,1010,'1 eV = 1.602 × 10⁻¹⁹ J',P.white,46,'middle');
    }],
    23: ['场、势、能量的一幅图', '平行板间E由高电势指向低电势；正电荷向低电势移动时动能增加。', d => {
      for(const x of [250,500,750,1000,1250]){L(d,x,320,x,850,P.gold,4,'13 9');T(d,x,280,`${100-(x-250)/10} V`,P.gold,38,'middle');}
      A(d,250,530,1440,530,P.cyan,8);charge(d,550,680,1,'+q',42);A(d,620,680,1210,680,P.red,9);T(d,1250,605,'F →',P.red,44);T(d,1000,430,'E →',P.cyan,46);T(d,800,1000,'场 → 积分得到势差；势 → 负梯度得到场',P.white,42,'middle');
    }],
  },
  12: {
    3: ['洛伦兹力：正负电荷相反', 'v向右、B向纸内时，正电荷受力向上，负电荷受力向下。', d => {
      panel(d,90,225,675,720,'正电荷');panel(d,835,225,675,720,'负电荷');fieldGrid(d,170,360,505,420,-1,130,[[470,330,635,420]]);fieldGrid(d,915,360,505,420,-1,130,[[1220,785,1395,875]]);
      charge(d,410,600,1,'',40);charge(d,1160,600,-1,'',40);A(d,470,600,685,600,P.gold,8);A(d,1220,600,1435,600,P.gold,8);
      A(d,410,545,410,315,P.red,9);A(d,1160,655,1160,865,P.red,9);T(d,480,390,'F ↑',P.red,44);T(d,1230,850,'F ↓',P.red,44);T(d,800,955,'F = qv×B',P.muted,44,'middle');T(d,800,1035,'叉圈表示磁场指向纸内',P.muted,40,'middle');
    }],
    5: ['磁场中的三种轨迹', '垂直入射为圆周，平行入射为直线，斜入射为螺旋；速率不变。', d => {
      panel(d,70,210,450,750,'v ⊥ B');panel(d,575,210,450,750,'v ∥ B');panel(d,1080,210,450,750,'斜入射');
      fieldGrid(d,130,390,320,350,-1,115);loop(d,295,620,150,1,P.gold);T(d,295,900,'圆周',P.gold,44,'middle');
      A(d,800,840,800,390,P.cyan,7);A(d,745,840,745,390,P.gold,8);T(d,820,475,'B',P.cyan);T(d,700,590,'v',P.gold);T(d,800,900,'直线',P.gold,44,'middle');
      const pts=[];for(let t=0;t<5*TAU;t+=.09)pts.push([1135+11*t,620+110*Math.sin(t)]);d.polyline(pts,{stroke:P.gold,width:7});A(d,1140,430,1460,430,P.cyan,7);T(d,1300,490,'B →',P.cyan,44,'middle');T(d,1305,900,'螺旋',P.gold,44,'middle');
    }],
    6: ['条形磁铁的闭合磁场线', '外部磁场从N到S；磁铁内部从S回到N，整条场线闭合。', d => {
      d.rect(450,520,350,130,{fill:P.red,stroke:P.red});d.rect(800,520,350,130,{fill:P.cyan,stroke:P.cyan});T(d,625,605,'N',P.bg,64,'middle');T(d,975,605,'S',P.bg,64,'middle');
      for(const h of [140,245,350])for(const sg of [-1,1]){d.path(`M 455 585 C 140 ${585+sg*h*1.45} 1460 ${585+sg*h*1.45} 1145 585`,{stroke:P.gold,width:5});A(d,750,585+sg*h*1.075,850,585+sg*h*1.075,P.gold,5);}
      A(d,1080,585,520,585,P.white,7);T(d,800,1020,'外部 N→S；内部 S→N',P.white,46,'middle');
    }],
    8: ['速度分解与螺距', '平行分量沿B前进，垂直分量绕B旋转，一周期前进的距离为螺距v∥T。', d => {
      A(d,230,760,1430,760,P.cyan,7);T(d,1350,835,'B →',P.cyan,44);const pts=[];for(let t=0;t<=4*TAU;t+=.07)pts.push([300+40*t,585+145*Math.sin(t)]);d.polyline(pts,{stroke:P.gold,width:8});
      A(d,300,585,535,390,P.red,8);A(d,300,585,535,585,P.gold,6);A(d,535,585,535,390,P.cyan,6);T(d,360,400,'v',P.red);T(d,465,665,'v∥',P.gold);T(d,580,500,'v⊥',P.cyan);
      dim(d,300,935,300+40*TAU,935,'h = v∥T');T(d,1140,285,'速度大小恒定',P.white,46,'middle');
    }],
    10: ['闭合面的净磁通为零', '均匀磁场穿入闭合面的通量与穿出通量相等，合计为零。', d => {
      d.ellipse(800,590,440,300,{fill:P.panel,stroke:P.gold,width:5,dash:'16 10'});for(const yy of [380,490,600,710,820])A(d,130,yy,1470,yy,P.cyan,7);
      A(d,365,590,230,590,P.red,7);A(d,1235,590,1370,590,P.red,7);T(d,285,935,'Φ_in < 0',P.red,44,'middle');T(d,1310,935,'Φ_out > 0',P.red,44,'middle');T(d,800,260,'任意闭合面 S',P.gold,46,'middle');T(d,800,1020,'Φ_in + Φ_out = 0',P.gold,50,'middle');
    }],
    12: ['开曲面磁通取法向分量', '穿过平面的磁通为BS cosθ；闭合面净磁通为零是另一种积分。', d => {
      d.path('M 450 800 L 1150 800 L 1320 420 L 620 420 Z',{fill:P.panel,stroke:P.gold,width:5});
      A(d,820,610,820,225,P.red,8);A(d,820,610,1170,260,P.cyan,8);T(d,865,250,'n',P.red,46);T(d,1210,250,'B',P.cyan,46);arcArrow(d,820,610,170,1,Math.PI/4,.76,P.muted,4);T(d,900,420,'θ',P.white,50);
      for(const p of [[500,620,710,410],[810,790,1060,540],[1050,780,1270,560]])A(d,...p,P.cyan,5);
      T(d,800,955,'ΦB = BS cosθ',P.gold,46,'middle');T(d,800,1040,'∮ B·dS = 0',P.white,48,'middle');
    }],
    14: ['质子圆轨道的已知量', '质子垂直进入0.20 T磁场，洛伦兹力始终指向圆心。', d => {
      fieldGrid(d,150,260,1250,630,-1,140,[[865,705,1030,775],[803,545,895,615]]);d.circle(820,600,270,{stroke:P.gold,width:7});charge(d,820,870,1,'质子',34);point(d,820,600,'O');
      A(d,865,870,1260,870,P.gold,9);T(d,1080,975,'v = 3.0×10⁶ m/s',P.gold,42,'middle');A(d,820,820,820,640,P.red,9);T(d,880,755,'F_B',P.red,44);dim(d,820,600,1090,600,'r');T(d,800,210,'B = 0.20 T',P.muted,44,'middle');
    }],
    15: ['磁力提供向心力', '质子半径约0.157 m，周期约3.28×10⁻⁷ s；磁力不改变速率。', d => {
      d.circle(720,590,285,{stroke:P.gold,width:7});point(d,720,590,'圆心');charge(d,1005,590,1,'质子',35);A(d,1005,545,1005,255,P.gold,9);A(d,950,590,745,590,P.red,9);dot(d,370,350,-1,42,P.muted);
      T(d,1080,420,'v ↑',P.gold,44);T(d,780,510,'F_B ←',P.red,44);T(d,720,940,'r = 0.157 m',P.gold,46,'middle');T(d,1190,835,'T = 3.28×10⁻⁷ s',P.white,42,'middle');T(d,800,1020,'|q|vB = mv²/r',P.white,48,'middle');
    }],
    18: ['斜入射电子的螺旋轨迹', '电子成60°入射；半径1.23 mm，螺距4.47 mm。', d => {
      A(d,190,760,1440,760,P.cyan,8);T(d,1180,850,'B = 0.020 T →',P.cyan,44,'middle');const pts=[];for(let t=0;t<=3.5*TAU;t+=.06)pts.push([320+47*t,540-135*Math.sin(t)]);d.polyline(pts,{stroke:P.gold,width:8});charge(d,320,540,-1,'电子',32);
      A(d,320,540,470,280,P.red,8);T(d,390,235,'v = 5.0×10⁶ m/s',P.red,42,'middle');A(d,320,540,590,540,P.cyan,5);T(d,440,620,'60°',P.white,44);
      dim(d,320,950,320+47*TAU,950,'4.47 mm');dim(d,1310,405,1310,540,'');T(d,1310,355,'r = 1.23 mm',P.muted,40,'middle');
    }],
    20: ['由v与F反推B', '正电荷v向右、F向上要求B向纸内；相同v和B下电子受力向下。', d => {
      fieldGrid(d,280,310,1080,540,-1,145,[[985,475,1110,540],[1110,245,1455,345],[500,642,720,705],[970,735,1070,830]]);charge(d,600,580,1,'正电荷',44);A(d,660,580,1120,580,P.gold,9);A(d,600,520,600,250,P.red,9);T(d,685,320,'F ↑',P.red,46);T(d,1000,525,'v →',P.gold,46);dot(d,1180,310,-1,48,P.cyan);T(d,1290,325,'B 向内',P.cyan,44,'middle');
      charge(d,1020,780,-1,'',35);T(d,1110,865,'电子',P.white,40);A(d,1020,830,1020,970,P.red,8);T(d,1110,970,'F ↓',P.red,44);T(d,380,970,'负电荷反向',P.white,44);
    }],
    21: ['速度选择器与质谱分析', '速度选择器内正电荷的电场力向下、磁场力向上；通过后按m/q在磁场中分开。', d => {
      d.rect(140,430,620,360,{fill:P.panel,stroke:P.muted,width:4});L(d,150,430,750,430,P.red,10);L(d,150,790,750,790,P.cyan,10);T(d,400,355,'速度选择器',P.gold,44,'middle');fieldGrid(d,180,455,520,270,-1,120,[[438,465,590,525],[325,575,395,650]]);charge(d,360,610,1,'',28);A(d,400,610,820,610,P.gold,8);A(d,360,565,360,470,P.red,7);A(d,360,655,360,750,P.cyan,7);T(d,450,505,'FB ↑',P.red,38);T(d,450,735,'FE ↓',P.cyan,38);
      fieldGrid(d,890,260,545,555,-1,135);L(d,820,175,820,370,P.muted,8);d.path('M 820 610 A 140 140 0 0 0 820 330',{stroke:P.gold,width:7});d.path('M 820 610 A 210 210 0 0 0 820 190',{stroke:P.red,width:7});T(d,1180,915,'质荷比不同，半径不同',P.white,42,'middle');T(d,450,915,'v = E/B',P.gold,42,'middle');
    }],
    23: ['磁场约束改变方向而非速率', '正电荷在向纸内的磁场中逆时针运动；速度切向、受力指向圆心。', d => {
      fieldGrid(d,160,275,1260,625,-1,140);loop(d,760,585,285,1,P.gold);point(d,760,585,'O');
      for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const x=760+285*Math.cos(a),y=585-285*Math.sin(a);charge(d,x,y,1,'',25);A(d,x,y,x-145*Math.sin(a),y-145*Math.cos(a),P.gold,7);A(d,x,y,760+120*Math.cos(a),585-120*Math.sin(a),P.red,7);}
      T(d,800,940,'切向速度，径向磁力',P.white,40,'middle');T(d,800,1010,'F_B·v = 0',P.white,46,'middle');
    }],
  },
  13: {
    3: ['载流导线受安培力', '电流向右、磁场向纸内时，直导线受力向上。', d => {
      fieldGrid(d,250,310,1090,520,-1,135,[[865,280,1050,375]]);L(d,250,610,1370,610,P.cyan,16);A(d,410,610,1070,610,P.gold,10);T(d,740,720,'I、dℓ →',P.gold,48,'middle');A(d,800,560,800,235,P.red,10);T(d,875,350,'F ↑',P.red,48);T(d,800,940,'导线与磁场垂直',P.white,40,'middle');T(d,800,1030,'F = IℓB',P.white,46,'middle');
    }],
    5: ['电流元的毕奥—萨伐尔几何', '电流元向右，场点位于上方时，dℓ×R指向纸外。', d => {
      L(d,180,800,1380,800,P.muted,7);L(d,520,800,690,800,P.gold,14);A(d,525,800,685,800,P.gold,9);point(d,1110,330,'P');A(d,600,785,1100,340,P.cyan,7);T(d,915,650,'R = r − r′',P.cyan,44);T(d,570,915,'I dℓ′ →',P.gold,46,'middle');dot(d,1110,330,1,48,P.red);T(d,1250,405,'dB',P.red,44,'middle');T(d,1250,470,'向外',P.red,40,'middle');T(d,350,500,'电流元',P.white,44);T(d,800,1020,'|dB| ∝ I dℓ sinθ / R²',P.white,44,'middle');
    }],
    6: ['直电流与圆电流的典型场', '长直导线磁场绕轴成圆；逆时针圆电流的中心场指向观察者。', d => {
      panel(d,70,220,710,720,'长直导线：右手螺旋');panel(d,820,220,710,720,'圆电流：中心沿轴线');
      dot(d,425,595,1,43,P.gold);for(const r of [110,190,275])loop(d,425,595,r,1,P.cyan);T(d,425,895,'I 向外；B 逆时针',P.gold,38,'middle');
      loop(d,1175,595,250,1,P.gold);dot(d,1175,595,1,60,P.cyan);T(d,1175,895,'I 逆时针；B 向外',P.gold,38,'middle');
    }],
    8: ['有限直导线的端点夹角', '场点到导线的垂距为a；端点连线与垂线夹角为θ₁、θ₂。', d => {
      L(d,370,240,370,905,P.cyan,13);A(d,370,810,370,365,P.gold,9);T(d,265,390,'I ↑',P.gold,44);point(d,1150,600,'P');L(d,370,600,1150,600,P.muted,4,'13 9');L(d,370,240,1150,600,P.gold,5);L(d,370,905,1150,600,P.gold,5);
      T(d,910,540,'θ₁',P.gold,44);T(d,910,750,'θ₂',P.gold,44);dim(d,370,1020,1150,1020,'垂距 a');dot(d,1260,600,-1,45,P.red);T(d,1260,710,'B向内',P.red,42,'middle');
    }],
    10: ['平行电流：同向相吸、反向相斥', '由另一根导线的磁场再用安培力判断，两根导线受到相反的力。', d => {
      panel(d,70,220,710,735,'同向相吸');panel(d,820,220,710,735,'反向相斥');
      for(const base of [0,750])for(const x of [280,590])L(d,x+base,360,x+base,800,P.cyan,12);
      A(d,280,725,280,420,P.gold,8);A(d,590,725,590,420,P.gold,8);A(d,1030,725,1030,420,P.gold,8);A(d,1340,420,1340,725,P.gold,8);
      A(d,295,600,445,600,P.red,9);A(d,575,600,425,600,P.red,9);A(d,1015,600,875,600,P.red,9);A(d,1355,600,1490,600,P.red,9);T(d,435,890,'F →   ← F',P.red,42,'middle');T(d,1185,890,'← F   F →',P.red,42,'middle');
    }],
    12: ['先求B，再求另一根导线受力', '电流1向上，在右侧产生向纸内的B₁；电流2向上，受到向左的安培力。', d => {
      parallelWires(d,{same:true,step:true});T(d,800,190,'导线1 → B₁ → 导线2的安培力',P.gold,46,'middle');
    }],
    14: ['平行载流导线的数值模型', '同向电流相吸；0.50 m长导线2的受力指向导线1。', d => {parallelWires(d,{same:true,numeric:true});}],
    15: ['导线2处的磁场与吸引力', 'B₁=1.0×10⁻⁵ T，F₂=1.5×10⁻⁵ N；右侧导线受力向左。', d => {
      parallelWires(d,{same:true,numeric:true,step:true});T(d,800,950,'F₂ = 1.5 × 10⁻⁵ N',P.gold,44,'middle');T(d,800,1030,'指向导线1',P.gold,40,'middle');
    }],
    18: ['单匝圆线圈的中心磁场', '逆时针电流的中心场向外；B≈1.26×10⁻⁵ T。', d => {
      loop(d,760,600,310,1,P.gold);dot(d,760,600,1,75,P.cyan);A(d,760,600,1060,600,P.muted,5);T(d,920,690,'R = 0.10 m',P.white,42,'middle');T(d,430,280,'I = 2.0 A',P.gold,46);T(d,1220,560,'B 向外',P.cyan,46,'middle');T(d,800,1030,'B = 1.26 × 10⁻⁵ T',P.gold,48,'middle');
    }],
    20: ['线圈电流反向：磁矩也反向', '从正面看逆时针电流对应B和磁矩向外；反向电流对应二者向内。', d => {
      panel(d,80,220,700,745,'逆时针');panel(d,820,220,700,745,'顺时针');loop(d,430,610,240,1,P.gold);loop(d,1170,610,240,-1,P.gold);dot(d,430,610,1,70,P.cyan);dot(d,1170,610,-1,70,P.cyan);T(d,430,915,'磁场、磁矩向外',P.cyan,42,'middle');T(d,1170,915,'磁场、磁矩向内',P.cyan,42,'middle');
    }],
    21: ['电动机中的线圈磁力矩', '两侧电流方向相反，在外磁场中受相反的力，形成使线圈转动的力偶。', d => {
      for(const yy of [350,620,860])A(d,300,yy,1320,yy,P.cyan,6);T(d,1340,340,'B →',P.cyan,46,'middle');
      d.rect(520,455,560,330,{fill:'none',stroke:P.gold,width:8});A(d,520,705,520,510,P.gold,8);A(d,1080,510,1080,705,P.gold,8);dot(d,520,620,-1,45,P.red);dot(d,1080,620,1,45,P.red);
      T(d,390,740,'F向内',P.red,42,'middle');T(d,1200,740,'F向外',P.red,42,'middle');L(d,800,290,800,900,P.muted,4,'12 9');arcArrow(d,800,610,210,1,.2,1.4,P.red,7);T(d,800,1000,'力偶使线圈转动；换向器维持同向转矩',P.white,42,'middle');
    }],
    23: ['产生磁场与受到磁力', '左侧直导线在右侧产生向内磁场，右侧同向电流因此受力向左。', d => {
      L(d,390,300,390,900,P.cyan,13);A(d,390,780,390,390,P.gold,8);T(d,250,290,'场源 I₁',P.gold,46);dot(d,1100,560,-1,70,P.cyan);T(d,1100,435,'B₁ 向内',P.cyan,44,'middle');
      L(d,1110,680,1110,940,P.gold,12);A(d,1110,900,1110,720,P.gold,8);A(d,1060,800,800,800,P.red,9);T(d,875,880,'F₂ ←',P.red,48,'middle');T(d,800,190,'毕奥—萨伐尔产场；安培力描述受力',P.white,44,'middle');
    }],
  },
  14: {
    3: ['环流的电流正负约定', '逆时针环路对应外法线向纸外；向外电流取正，向内电流取负。', d => {
      loop(d,780,605,310,1,P.gold);dot(d,650,545,1,62,P.red);dot(d,965,680,-1,62,P.cyan);dot(d,1380,385,1,58,P.muted);T(d,610,445,'+I₁',P.red,44,'middle');T(d,965,810,'−I₂',P.cyan,44,'middle');T(d,1350,510,'环外电流',P.muted,38,'middle');
      T(d,780,230,'环路逆时针 ↔ 面法线向纸外',P.gold,44,'middle');T(d,1200,940,'环外电流不计入代数和',P.white,38,'middle');T(d,800,1010,'I_enc = I₁ − I₂',P.white,42,'middle');
    }],
    5: ['长直电流的同心圆环路', '电流向纸外，B按逆时针绕轴；同心圆环路上B等大且与dℓ平行。', d => {
      dot(d,760,590,1,55,P.gold);for(const r of [140,260,390])loop(d,760,590,r,1,P.cyan);d.circle(760,590,260,{stroke:P.red,width:5,dash:'15 10'});A(d,1020,580,1020,370,P.red,7);T(d,1210,435,'dℓ ∥ B',P.red,44);dim(d,760,960,1020,960,'r');T(d,800,1050,'B·2πr = μ₀I',P.gold,48,'middle');
    }],
    6: ['三种高对称磁场模型', '长导线、长螺线管和环形线圈分别具有柱对称、近似平移对称和环形对称。', d => {
      panel(d,65,220,455,730,'直导线');panel(d,575,220,455,730,'长螺线管');panel(d,1085,220,455,730,'环形线圈');
      dot(d,295,575,1,35,P.gold);loop(d,295,575,145,1,P.cyan);loop(d,295,575,205,1,P.cyan);T(d,295,875,'B ∝ 1/r',P.white,40,'middle');
      coil(d,650,590,310,190,6);A(d,655,590,955,590,P.gold,7);T(d,800,875,'B ≈ μ₀nI',P.white,40,'middle');
      d.circle(1310,575,190,{stroke:P.cyan,width:12});d.circle(1310,575,100,{stroke:P.cyan,width:10});for(let i=0;i<14;i++){const a=i*TAU/14;L(d,1310+110*Math.cos(a),575+110*Math.sin(a),1310+180*Math.cos(a),575+180*Math.sin(a),P.gold,5);}arcArrow(d,1310,575,145,1,.2,1.3,P.red,5);T(d,1310,875,'B ∝ N/r',P.white,40,'middle');
    }],
    8: ['沿场与垂场的有效环路段', '长螺线管内的长边贡献Bl；外侧近零，短边与B垂直不贡献环流。', d => {solenoid(d,{amp:true});}],
    10: ['圆环路的有效长度为2πr', '长直导线的磁场与同心圆环路相切，环流为B乘以圆周长度。', d => {
      dot(d,760,585,1,65,P.gold);loop(d,760,585,300,1,P.cyan);for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const x=760+300*Math.cos(a),y=585-300*Math.sin(a);A(d,x,y,x-110*Math.sin(a),y-110*Math.cos(a),P.red,7);}
      A(d,760,585,1045,585,P.muted,5);T(d,900,665,'r',P.white,44);T(d,1230,420,'B ∥ dℓ',P.red,44,'middle');T(d,800,1010,'B·2πr = μ₀I；B = μ₀I/(2πr)',P.gold,46,'middle');
    }],
    12: ['螺线管与环形线圈的场分布', '螺线管内部场近似均匀，环形内部场随半径增大而减弱。', d => {
      panel(d,70,230,710,720,'长螺线管');panel(d,820,230,710,720,'环形线圈');coil(d,165,610,510,220,9);for(const yy of [570,610,650])A(d,190,yy,640,yy,P.gold,6);T(d,425,850,'管内磁场近似均匀',P.white,42,'middle');
      d.ellipse(1175,585,275,190,{stroke:P.cyan,width:12});d.ellipse(1175,585,140,90,{stroke:P.cyan,width:10});for(let i=0;i<18;i++){const a=i*TAU/18;L(d,1175+150*Math.cos(a),585+100*Math.sin(a),1175+268*Math.cos(a),585+185*Math.sin(a),P.gold,5);}arcArrow(d,1175,585,210,1,.3,1.4,P.red,5);T(d,1175,850,'B_in ∝ 1/r',P.white,42,'middle');
    }],
    14: ['空气芯长螺线管的数值', '管内B≈6.28×10⁻⁴ T；忽略边缘效应和外场。', d => {solenoid(d,{numeric:true});}],
    15: ['矩形环路：只有内侧长边有效', '矩形环路穿过nl匝电流，内侧长边的Bl等于μ₀nlI。', d => {solenoid(d,{numeric:true,amp:true});}],
    18: ['均匀载流圆柱的内部环路', 'r<R时只包围I·r²/R²；在r=1.0 cm处B=2.0×10⁻⁵ T。', d => {
      d.circle(620,610,310,{fill:P.panel,stroke:P.cyan,width:6});d.circle(620,610,155,{stroke:P.gold,width:5,dash:'14 10'});for(let i=0;i<12;i++){const a=i*TAU/12;dot(d,620+230*Math.cos(a),610+230*Math.sin(a),1,19,P.muted);}dot(d,620,610,1,38,P.red);loop(d,620,610,155,1,P.gold);
      dim(d,620,970,930,970,'R = 2.0 cm');A(d,620,610,775,610,P.red,6);T(d,680,550,'r = 1.0 cm',P.red,38,'middle');T(d,1200,440,'I = 4.0 A',P.white,46,'middle');T(d,1200,560,'I_enc = 1.0 A',P.gold,44,'middle');T(d,1200,745,'B = 2.0×10⁻⁵ T',P.cyan,40,'middle');
    }],
    20: ['环形线圈：同心环路', '理想环形线圈内部的环路包围NI；中央孔和外部近似无场。', d => {toroid(d);}],
    21: ['环形磁约束的几何示意', '托卡马克的环形真空室由多组线圈共同产生环向与极向磁场。', d => {toroid(d,{plasma:true});T(d,800,1060,'环形场几何示意；实际约束需多组线圈',P.muted,38,'middle');}],
    23: ['均匀载流圆柱的B(r)', '柱内B与r成正比，柱外B与1/r成正比；在柱面连续。', d => {
      axis(d,220,850,1230,550,'r','B');const xr=650,yp=330;d.polyline([[220,850],[xr,yp]],{stroke:P.cyan,width:8});const pts=[];for(let t=1;t<=2.8;t+=.025)pts.push([220+430*t,850-520/t]);d.polyline(pts,{stroke:P.gold,width:8});L(d,xr,850,xr,yp,P.muted,3,'12 8');T(d,xr,930,'R',P.white,44,'middle');T(d,365,455,'内部',P.cyan,40);T(d,365,535,'B ∝ r',P.cyan,44);T(d,960,350,'外部',P.gold,40);T(d,960,430,'B ∝ 1/r',P.gold,44);T(d,800,1020,'环路法同样需要分区计算包围电流',P.white,44,'middle');
    }],
  },
  15: {
    3: ['磁通量由法向投影决定', '平面线圈的面积法线与B成θ时，磁通为BS cosθ。', d => {
      d.path('M 350 830 L 1050 830 L 1300 450 L 600 450 Z',{fill:P.panel,stroke:P.gold,width:6});A(d,800,650,800,230,P.red,9);A(d,800,650,1180,270,P.cyan,9);T(d,840,230,'n',P.red,48);T(d,1225,280,'B',P.cyan,48);arcArrow(d,800,650,200,1,Math.PI/4,.76,P.muted,4);T(d,885,410,'θ',P.white,50);T(d,1000,760,'面积 S',P.gold,46);T(d,800,1000,'B、S、角度任一变化，都可能改变磁通',P.white,42,'middle');
    }],
    5: ['变化磁通产生电动势', '向纸内磁通增大时，感应电流逆时针，产生向纸外的感应场。', d => {
      fieldGrid(d,170,270,1000,670,-1,145);loop(d,650,600,300,1,P.gold);d.circle(650,600,72,{fill:P.bg,stroke:'none',width:0});dot(d,650,600,1,68,P.red);T(d,1240,395,'B向内',P.cyan,44,'middle');T(d,1240,495,'正在增大',P.cyan,44,'middle');T(d,1240,695,'感应场向外',P.red,44,'middle');T(d,1240,855,'反抗磁通增量',P.white,40,'middle');T(d,800,1030,'ε = −N dΦ/dt',P.white,44,'middle');
    }],
    6: ['楞次定律反抗变化', '向纸内磁通增加时感应场向外；原磁通减少时感应场仍向内。', d => {lenzPair(d,false);}],
    8: ['磁通减小：感应场维持原方向', '向纸内磁通减小，感应电流顺时针，产生向内感应磁场。', d => {lenzPair(d,true);}],
    10: ['运动导体中的电荷分离', '棒向右运动、B向纸内时，正电荷受到向上的磁力，上端电势较高。', d => {movingRod(d,{micro:true,open:true});}],
    12: ['发电导体棒受到磁阻力', '棒向右拉动时感应电流向上，安培力向左；机械功转化为焦耳热。', d => {movingRod(d,{force:true});T(d,800,990,'F_ext v = Iε = I²R',P.gold,48,'middle');}],
    14: ['导体棒发电的数值模型', '0.50 m长棒以4.0 m/s在0.80 T磁场中运动，回路电阻2.0 Ω。', d => {movingRod(d,{numeric:true});T(d,800,990,'ε = 1.6 V；I = 0.80 A',P.gold,46,'middle');}],
    15: ['电流、阻力与功率核验', '感应电流0.80 A使棒受到0.32 N磁阻力；匀速外力功率为1.28 W。', d => {movingRod(d,{numeric:true,force:true});T(d,800,990,'P_ext = 0.32×4.0 = 1.28 W = I²R',P.gold,44,'middle');}],
    18: ['转动导体棒：速度随r增大', 'B向纸外、棒逆时针转动时，正电荷被推向外端；每个棒元贡献Bωr dr。', d => {
      fieldGrid(d,200,250,1200,610,1,150,[[420,710,580,770],[500,375,755,435],[1135,390,1325,452]]);point(d,400,780,'转轴 O');L(d,400,780,1160,780,P.gold,17);arcArrow(d,400,780,360,1,.1,1.3,P.red,7);T(d,520,425,'ω',P.red,42);T(d,585,425,'逆时针',P.red,42);A(d,760,760,760,480,P.cyan,7);A(d,1120,755,1120,240,P.cyan,8);T(d,810,520,'v = ωr',P.cyan,42);T(d,1230,440,'外端更快',P.cyan,40,'middle');L(d,810,780,885,780,P.red,23);dim(d,400,920,850,920,'r');T(d,860,860,'dr',P.red,42);T(d,800,1040,'ε = ∫₀ᴸ Bωr dr = BωL²/2',P.white,48,'middle');
    }],
    20: ['转动线圈的磁通与电动势', '初始法线与B同向时磁通是余弦，电动势是正弦；二者相差四分之一周期。', d => {
      panel(d,60,220,520,720,'转动线圈');d.ellipse(310,600,190,115,{stroke:P.gold,width:7});A(d,140,600,520,600,P.cyan,7);A(d,310,600,425,400,P.red,7);T(d,470,375,'n',P.red,44);arcArrow(d,310,600,165,1,.2,1.1,P.red,5);T(d,310,890,'θ = ωt',P.white,44,'middle');
      axis(d,750,635,730,310,'ωt','归一化');const c=[],s=[];for(let t=0;t<=TAU;t+=.045){c.push([750+t*108,635-220*Math.cos(t)]);s.push([750+t*108,635-220*Math.sin(t)]);}d.polyline(c,{stroke:P.cyan,width:7});d.polyline(s,{stroke:P.gold,width:7});T(d,1120,275,'Φ ∝ cosωt',P.cyan,44,'middle');T(d,1120,355,'ε ∝ sinωt',P.gold,44,'middle');T(d,1110,1000,'εm = NBSω',P.gold,44,'middle');
    }],
    21: ['变化磁通激发金属涡流', '磁铁接近金属板时，板中闭合涡流产生反抗接近运动的磁作用。', d => {
      d.rect(660,240,280,160,{fill:P.red,stroke:P.red});d.rect(660,400,280,160,{fill:P.cyan,stroke:P.cyan});T(d,800,340,'N',P.bg,60,'middle');T(d,800,500,'S',P.bg,60,'middle');A(d,1060,310,1060,595,P.gold,8);T(d,1200,470,'接近 ↓',P.gold,44,'middle');
      d.ellipse(800,795,570,150,{fill:P.panel,stroke:P.muted,width:8});for(const r of [150,265,390]){d.ellipse(800,795,r,r*.32,{stroke:P.gold,width:6});A(d,800-r*.2,795-r*.32,800+r*.2,795-r*.32,P.gold,5);}
      A(d,800,660,800,580,P.cyan,7);A(d,560,520,560,250,P.red,7);T(d,345,420,'磁力阻碍接近',P.red,40,'middle');T(d,800,1015,'金属内部形成闭合电流 → 磁阻尼与发热',P.white,42,'middle');
    }],
    23: ['机械输入转化为电路热', '拉动导体棒时，磁力反向、电流闭合；外力持续输入的能量成为电阻中的热。', d => {
      movingRod(d,{force:true});T(d,800,995,'外力做功 → 电能 → 电阻热',P.gold,46,'middle');
    }],
  },
  16: {
    3: ['变化磁场中的闭合感生电场', '向纸内B增大时，感生电场逆时针；感生电场无需导线也存在。', d => {
      d.circle(760,605,185,{fill:P.panel,stroke:P.muted,width:4,dash:'12 8'});fieldGrid(d,620,465,270,260,-1,110);for(const r of [245,350])loop(d,760,605,r,1,P.gold);T(d,1300,425,'磁场向内增大',P.cyan,44,'middle');T(d,1300,605,'感生电场逆时针',P.gold,44,'middle');T(d,800,1035,'闭合电场线；沿闭合路径的环流不为零',P.white,42,'middle');
    }],
    5: ['动生与感生的两种机制', '运动棒由qv×B分离电荷；静止回路由变化B产生的感生电场驱动电荷。', d => {
      panel(d,70,220,710,725,'动生：导体运动');panel(d,820,220,710,725,'感生：磁场变化');fieldGrid(d,150,370,550,420,-1,135,[[555,665,715,730],[382,385,470,460]]);L(d,425,430,425,800,P.gold,15);A(d,480,600,710,600,P.gold,8);charge(d,425,430,1,'',28);charge(d,425,800,-1,'',28);T(d,570,715,'v →',P.gold,44);T(d,425,895,'qv×B ↑',P.white,40,'middle');
      fieldGrid(d,955,460,360,290,-1,140);loop(d,1175,610,235,1,P.gold);T(d,1175,345,'磁场向内增大',P.cyan,42,'middle');T(d,1175,895,'感生电场驱动电荷',P.white,40,'middle');
    }],
    6: ['电流变化引起自感', '电流增大时，自感电动势反向；电流减小时，自感电动势维持原方向。', d => {
      panel(d,80,220,700,740,'电流增大');panel(d,820,220,700,740,'电流减小');for(const x of [170,910])coil(d,x,610,500,170,7);
      A(d,220,420,640,420,P.gold,8);A(d,960,420,1380,420,P.gold,8);T(d,430,345,'I → 增大',P.gold,44,'middle');T(d,1170,345,'I → 减小',P.gold,44,'middle');
      A(d,640,790,220,790,P.red,8);A(d,960,790,1380,790,P.red,8);T(d,430,900,'εL ←',P.red,48,'middle');T(d,1170,900,'εL →',P.red,48,'middle');
    }],
    8: ['运动与变化磁场可以同时发生', '棒向右运动且B向内增大，两种机制在图示回路中均驱动逆时针电流。', d => {
      movingRod(d,{force:false,varying:true});T(d,800,210,'变化磁场与运动导体共同产生电动势',P.gold,42,'middle');arcArrow(d,640,575,170,1,.2,1.5,P.red,6);T(d,670,925,'总电动势 = 感生贡献 + 动生贡献',P.white,44,'middle');
    }],
    10: ['建立电流时能量进入磁场', '电源克服自感电动势做功，线圈内部磁场储能随I²增加。', d => {
      coil(d,660,560,640,220,9);for(const yy of [500,560,620])A(d,710,yy,1240,yy,P.gold,6);d.rect(130,420,250,270,{fill:P.panel,stroke:P.cyan,width:5});T(d,255,530,'电源',P.white,46,'middle');T(d,255,625,'做功',P.gold,44,'middle');A(d,390,550,590,550,P.red,9);T(d,980,340,'建立磁场',P.gold,48,'middle');T(d,980,850,'Wm = ½LI²',P.gold,56,'middle');T(d,800,935,'真空中的磁场能量密度',P.white,40,'middle');T(d,800,1015,'wm = B²/(2μ₀)',P.white,42,'middle');
    }],
    12: ['RL电流逐渐建立', '直流源接通后I从0指数趋近ε/R，时间常量τ=L/R；约5τ接近稳态。', d => {
      panel(d,70,225,580,710,'串联RL');L(d,150,420,245,420,P.cyan,6);resistor(d,245,420,170,25);L(d,415,420,565,420,P.cyan,6);L(d,565,420,565,735,P.cyan,6);coil(d,200,735,300,90,5);L(d,150,735,200,735,P.cyan,6);L(d,500,735,565,735,P.cyan,6);L(d,150,735,150,570,P.cyan,6);L(d,120,525,180,525,P.gold,6);L(d,135,570,165,570,P.gold,6);L(d,150,525,150,420,P.cyan,6);T(d,335,370,'R',P.gold,44,'middle');T(d,350,845,'L',P.gold,44,'middle');
      axis(d,780,825,700,490,'t','I');L(d,780,335,1440,335,P.muted,3,'13 9');T(d,1230,280,'ε/R',P.muted,44);const pts=[];for(let t=0;t<=5;t+=.025)pts.push([780+127*t,825-490*(1-Math.exp(-t))]);d.polyline(pts,{stroke:P.gold,width:8});L(d,907,825,907,515,P.red,4,'12 8');T(d,907,900,'τ',P.red,44,'middle');T(d,1415,900,'5τ',P.white,44,'middle');T(d,800,1030,'I(τ) = 0.632 ε/R',P.white,44,'middle');
    }],
    14: ['电流减小的时间图', '0.40 H线圈的电流在0.020 s内从5.0 A线性降到1.0 A。', d => {
      coil(d,180,590,450,190,7);T(d,405,330,'L = 0.40 H',P.gold,48,'middle');A(d,200,800,610,800,P.gold,8);T(d,405,915,'正电流方向 →',P.gold,42,'middle');axis(d,850,845,600,540,'t / s','I / A',{ylabelX:1040,ylabelY:255,ylabelAnchor:'middle'});d.polyline([[850,345],[1370,745]],{stroke:P.cyan,width:9});T(d,810,365,'5.0',P.cyan,42,'end');T(d,1400,765,'1.0',P.cyan,42);L(d,1370,745,1370,845,P.muted,3,'12 8');T(d,1370,975,'0.020',P.white,42,'middle');T(d,800,1060,'dI/dt = −200 A/s',P.white,44,'middle');
    }],
    15: ['减流时自感维持原电流', '电流正向但正在减小，因此εL=+80 V，沿原正电流方向。', d => {
      coil(d,320,575,950,240,12);A(d,380,330,1220,330,P.gold,9);T(d,800,255,'原正电流 I →，正在减小',P.gold,44,'middle');A(d,380,820,1220,820,P.red,10);T(d,800,920,'εL = +80 V →',P.red,48,'middle');T(d,800,1030,'εL = −L dI/dt',P.white,44,'middle');
    }],
    18: ['长螺线管的磁场储能', '管内B≈2.51 mT；磁场能量密度乘体积得约2.51 mJ。', d => {
      coil(d,250,570,1030,280,12);d.rect(260,440,1010,260,{fill:'none',stroke:P.gold,width:4,dash:'15 10'});for(const yy of [500,570,640])A(d,360,yy,1190,yy,P.gold,6);dim(d,260,890,1270,890,'ℓ = 0.50 m');T(d,800,250,'n = 1000 m⁻¹；I = 2.0 A',P.white,46,'middle');T(d,1280,360,'S = 2.0×10⁻³ m²',P.white,38,'end');T(d,800,1020,'W = wm Sℓ ≈ 2.51 × 10⁻³ J',P.gold,46,'middle');
    }],
    20: ['电流加倍：磁通链与能量', '线性电感L不变时，磁通链加倍，磁场储能增至四倍。', d => {
      panel(d,80,220,700,745,'原电流 I');panel(d,820,220,700,745,'加倍电流 2I');coil(d,165,540,530,160,8);coil(d,905,540,530,160,8);A(d,215,540,655,540,P.cyan,6);A(d,955,540,1395,540,P.cyan,12);
      d.rect(290,860,240,70,{fill:P.gold,stroke:P.gold});d.rect(1030,650,240,280,{fill:P.gold,stroke:P.gold});T(d,430,785,'Ψ，W',P.gold,44,'middle');T(d,1170,810,'2Ψ，4W',P.bg,44,'middle');T(d,800,1040,'Ψ ∝ I；Wm ∝ I²',P.white,44,'middle');
    }],
    21: ['断开电感回路时的电弧', '开关断开使电流快速下降，线圈磁场能量通过高电压电弧等途径释放。', d => {
      L(d,250,340,630,340,P.cyan,7);L(d,930,340,1340,340,P.cyan,7);L(d,1340,340,1340,800,P.cyan,7);coil(d,350,800,850,180,10);L(d,1200,800,1340,800,P.cyan,7);L(d,250,800,350,800,P.cyan,7);L(d,250,340,250,800,P.cyan,7);
      d.circle(630,340,14,{fill:P.gold,stroke:P.gold});d.circle(930,340,14,{fill:P.gold,stroke:P.gold});L(d,630,340,840,205,P.gold,10);d.polyline([[650,340],[710,280],[740,385],[800,305],[830,380],[900,340]],{stroke:P.red,width:10});T(d,800,485,'电弧：磁场能量释放',P.red,44,'middle');A(d,1130,340,1230,340,P.gold,7);T(d,1120,275,'原 I →',P.gold,44);T(d,800,1015,'|εL| = L|dI/dt|',P.white,46,'middle');
    }],
    23: ['从带电粒子到电磁场能量', '同一带电粒子在电场中改变速率，在磁场中改变方向；线圈建立磁场时储存能量。', d => {
      panel(d,60,220,480,750,'电场：改变动能');panel(d,565,220,480,750,'磁场：改变方向');panel(d,1070,220,480,750,'线圈：储存场能');
      for(const yy of [425,575,725])A(d,115,yy,485,yy,P.cyan,6);charge(d,220,575,1,'',30);A(d,270,575,490,575,P.gold,8);T(d,300,895,'ΔK = −qΔV',P.gold,38,'middle');
      fieldGrid(d,620,385,365,385,-1,125);loop(d,805,590,145,1,P.gold);T(d,805,895,'磁力不做功',P.gold,40,'middle');
      coil(d,1130,590,345,180,6);A(d,1150,590,1440,590,P.gold,7);T(d,1310,895,'Wm = ½LI²',P.gold,40,'middle');
    }],
  },
};

export function generate(courseData, visuals) {
  const result = [];
  const known = Array.isArray(visuals) ? visuals : visuals?.visuals || [];
  for (const lesson of courseData.lessons.filter(l => l.no >= 9 && l.no <= 16)) {
    for (const slide of imageSlides) {
      const def = DRAWINGS[lesson.no]?.[slide];
      if (!def) throw new Error(`Missing electromagnetic scene: ${lesson.no}/${slide}`);
      if (known.length && !known.some(v => v.course === '大学物理1' && v.lessonNo === lesson.no && v.slide === slide))
        throw new Error(`Missing original visual target: ${lesson.no}/${slide}`);
      const [title, caption, draw] = def;
      const d = new Diagram(title); draw(d);
      result.push({ course: '大学物理1', lessonNo: lesson.no, slide, svg: d.finish(), alt: title, caption,
        sceneType: `original-electromagnetism-${lesson.no}-${slide}` });
    }
  }
  return result;
}

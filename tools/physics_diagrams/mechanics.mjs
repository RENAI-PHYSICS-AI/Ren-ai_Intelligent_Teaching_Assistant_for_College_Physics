import { Diagram, P } from './common.mjs';
import { rocketDiagram } from './rocket.mjs';
import { referenceFrameDiagram } from './reference_frame.mjs';

// Original, editable scientific drawings. Coordinates and examples are derived
// from the lesson text, never from a raster crop or a reference-slide image.
const VISUAL_SLIDES = [3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 21, 23];
const C = P.cyan, G = P.gold, W = P.white, M = P.muted, R = P.red;
const label = (d, x, y, t, color = W, size = 44, anchor = 'start') => d.text(x, y, t, { color, size, anchor });
const note = (d, t) => label(d, 800, 1035, t, M, 40, 'middle');
const point = (d, x, y, t = '', color = C) => { d.circle(x, y, 12, { fill: color, stroke: color }); if (t) label(d, x + 22, y - 20, t, color); };
const vector = (d, x1, y1, x2, y2, t, color = G, tx, ty) => { d.arrow(x1, y1, x2, y2, { color, width: 7 }); if (t) label(d, tx ?? (x1 + x2) / 2, ty ?? (y1 + y2) / 2 - 20, t, color, 44, 'middle'); };
function panel(d, x, y, w, h, t) { d.rect(x, y, w, h, { fill: P.panel, stroke: M, width: 2, rx: 20 }); label(d, x + w / 2, y + 60, t, W, 44, 'middle'); }
function axes(d, x, y, w, h, xl = 'x', yl = 'y') { d.arrow(x, y, x + w, y, { color: M }); d.arrow(x, y, x, y - h, { color: M }); label(d, x + w, y + 105, xl, M, 40, 'end'); label(d, x + 5, y - h - 55, yl, M, 40); label(d, x - 15, y + 50, 'O', M, 38, 'end'); }
function graph(d, x, y, w, h, xmin, xmax, ymin, ymax, xl, yl) {
  const g = { x: n => x + (n - xmin) / (xmax - xmin) * w, y: n => y - (n - ymin) / (ymax - ymin) * h };
  g.zeroX = xmin <= 0 && xmax >= 0 ? g.x(0) : x;
  g.zeroY = ymin <= 0 && ymax >= 0 ? g.y(0) : y;
  d.arrow(x, g.zeroY, x + w, g.zeroY, {color:M});
  d.arrow(g.zeroX, y, g.zeroX, y - h, {color:M});
  label(d, x + w, y + 105, xl, M, 40, 'end');
  label(d, g.zeroX + 5, y - h - 55, yl, M, 40);
  if (xmin <= 0 && ymin <= 0) label(d,g.zeroX-15,g.zeroY+50,'O',M,38,'end');
  return g;
}
function tick(d, g, axis, value, text, baseline, color = M) {
  if (axis === 'x') { const b=g.zeroY??baseline; d.line(g.x(value), b - 9, g.x(value), b + 9, { color }); label(d, g.x(value), b + 55, text, color, 38, 'middle'); }
  else { const b=g.zeroX??baseline; d.line(b - 9, g.y(value), b + 9, g.y(value), { color }); label(d, b - 20, g.y(value) + 12, text, color, 38, 'end'); }
}
function curve(d, g, fn, a, b, color = C, count = 90, opts = {}) { const pts = Array.from({ length: count + 1 }, (_, i) => { const t = a + (b - a) * i / count; return [g.x(t), g.y(fn(t))]; }); d.polyline(pts, { stroke: color, width: 6, ...opts }); }
function fillPoly(d, pts, color = C, opacity = .16) { d.raw(`<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="${color}" opacity="${opacity}"/>`); }
function car(d, cx, ground, color = C, width = 210) { const x = cx - width / 2; d.rect(x, ground - 86, width, 59, { fill: P.panel, stroke: color, rx: 15 }); d.path(`M ${x + 38} ${ground - 86} L ${x + 65} ${ground - 129} L ${x + width - 65} ${ground - 129} L ${x + width - 35} ${ground - 86}`, { stroke: color }); for (const q of [x + 42, x + width - 42]) d.circle(q, ground - 22, 24, { fill: P.bg, stroke: color, width: 5 }); }
function cart(d, cx, ground, color = C, width = 310) { const deck = ground - 110; d.rect(cx - width / 2, deck, width, 35, {fill:P.panel,stroke:color,width:5,rx:8}); for (const q of [cx-width*.3,cx+width*.3]) { d.line(q,deck+35,q,ground-55,{color,width:5}); d.circle(q,ground-28,28,{fill:P.bg,stroke:color,width:5}); } return deck; }
function person(d, x, feet, color = W, scale = 1, arms = 'normal') { const s = scale; d.circle(x, feet - 190 * s, 28 * s, { stroke: color, width: 6 }); d.line(x, feet - 158 * s, x, feet - 77 * s, { color, width: 7 }); d.line(x, feet - 77 * s, x - 40 * s, feet, { color, width: 7 }); d.line(x, feet - 77 * s, x + 40 * s, feet, { color, width: 7 }); if (arms === 'wide') { d.line(x, feet - 132 * s, x - 125 * s, feet - 130 * s, { color, width: 7 }); d.line(x, feet - 132 * s, x + 125 * s, feet - 130 * s, { color, width: 7 }); } else if (arms === 'tuck') { d.polyline([[x, feet - 134 * s], [x - 43 * s, feet - 116 * s], [x - 28 * s, feet - 88 * s]], { stroke: color, width: 7 }); d.polyline([[x, feet - 134 * s], [x + 43 * s, feet - 116 * s], [x + 28 * s, feet - 88 * s]], { stroke: color, width: 7 }); } else { d.line(x, feet - 132 * s, x - 55 * s, feet - 97 * s, { color, width: 7 }); d.line(x, feet - 132 * s, x + 55 * s, feet - 97 * s, { color, width: 7 }); } }
function block(d, x, y, w = 150, h = 110, t = 'm', color = C) { d.rect(x, y, w, h, { fill: P.panel, stroke: color, width: 5, rx: 10 }); label(d, x + w / 2, y + h / 2 + 15, t, color, 44, 'middle'); }
function spring(d, x1, x2, y, color = C) { const pts = [[x1, y], [x1 + 22, y]]; const n = 10, a = x1 + 22, b = x2 - 22; for (let i = 0; i <= n * 2; i++) pts.push([a + (b - a) * i / (n * 2), y + (i % 2 ? 25 : -25)]); pts.push([x2 - 22, y], [x2, y]); d.polyline(pts, { stroke: color, width: 5 }); }
function arcArrow(d, cx, cy, radius, start, end, color = G, width = 6) { const rad = a => a * Math.PI / 180, p = a => [cx + radius * Math.cos(rad(a)), cy + radius * Math.sin(rad(a))]; const a = p(start), b = p(end); const span = end - start; d.path(`M ${a[0]} ${a[1]} A ${radius} ${radius} 0 ${Math.abs(span) > 180 ? 1 : 0} ${span > 0 ? 1 : 0} ${b[0]} ${b[1]}`, { stroke: color, width }); const q = p(end - Math.sign(span) * 9); d.arrow(q[0], q[1], b[0], b[1], { color, width }); }
function wheel(d, cx, cy, radius = 170, color = C, spokes = true) { d.circle(cx, cy, radius, { fill: P.panel, stroke: color, width: 7 }); if (spokes) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; d.line(cx, cy, cx + radius * Math.cos(a), cy + radius * Math.sin(a), { color, width: 3 }); } d.circle(cx, cy, 12, { fill: W, stroke: W }); }
function turntable(d, cx, y, spread, t, omega, color = C) { d.ellipse(cx, y, 245, 85, { fill: P.panel, stroke: color, width: 5 }); d.line(cx, y - 270, cx, y + 115, { color: M, dash: '12 12' }); person(d, cx, y - 4, W, 1.2, spread ? 'wide' : 'tuck'); const r = spread ? 150 : 51; for (const dir of [-1, 1]) d.circle(cx + dir * r, y - 160, 22, { fill: G, stroke: G }); arcArrow(d, cx, y, 270, 210, 335, color); label(d, cx, y + 180, t, color, 42, 'middle'); label(d, cx, y + 245, omega, G, 44, 'middle'); }
function pulley(d, cx = 810, cy = 405, left = 'm₁', right = 'm₂', leftDown = true, inertia = true) { d.line(cx, 200, cx, cy - 135, { color: M, width: 9 }); wheel(d, cx, cy, 130, C); d.line(cx - 130, cy, cx - 130, 720, { color: G, width: 5 }); d.line(cx + 130, cy, cx + 130, 620, { color: G, width: 5 }); block(d, cx - 205, 720, 150, 120, left); block(d, cx + 55, 620, 150, 120, right); vector(d, cx - 130, 707, cx - 130, 568, 'T₁', C, cx - 230, 620); vector(d, cx + 130, 607, cx + 130, 477, 'T₂', C, cx + 225, 540); vector(d, cx - 130, 841, cx - 130, 962, 'm₁g', R, cx - 242, 925); vector(d, cx + 130, 742, cx + 130, 870, 'm₂g', R, cx + 245, 830); vector(d, cx - 265, 580, cx - 265, leftDown ? 730 : 420, 'a', G, cx - 300, 580); vector(d, cx + 275, 790, cx + 275, leftDown ? 640 : 940, 'a', G, cx + 310, 730); label(d, cx, cy + 30, inertia ? 'I ≠ 0' : 'I = 0', W, 40, 'middle'); }
function collision(d, stages, masses = ['m₁', 'm₂'], speeds = ['v₁', 'v₂'], final = 'v', numeric = false) {
  for (let i = 0; i < stages.length; i++) { const y = 330 + i * 300; label(d, 130, y - 20, stages[i], M, 40); d.line(260, y + 125, 1470, y + 125, { color: M, width: 4 }); if (i === 0) { block(d, 440, y, 210, 110, masses[0]); block(d, 1080, y, 240, 110, masses[1]); vector(d, 465, y - 70, 770, y - 70, speeds[0], C); if (speeds[1] !== '0') vector(d, 1150, y - 70, 985, y - 70, speeds[1], G); else label(d, 1200, y - 47, '静止', M, 40, 'middle'); } else { block(d, 680, y, 210, 110, masses[0]); block(d, 890, y, 240, 110, masses[1]); vector(d, 755, y - 70, 1110, y - 70, final, G); } }
}
function displacement(d, variant = 'curves') { axes(d, 260, 860, 1030, 570, 'x', 'y'); const A = [500, 720], B = [1220, 355]; point(d, ...A, 'A'); point(d, ...B, 'B'); d.path(`M ${A[0]} ${A[1]} C 520 290 800 890 ${B[0]} ${B[1]}`, { stroke: C, width: 6, dash: variant === 'dual' ? '16 10' : '' }); vector(d, ...A, ...B, 'Δr', G, 820, 460); if (variant === 'positions') { vector(d, 260, 860, ...A, 'r₁', M, 350, 720); vector(d, 260, 860, ...B, 'r₂', C, 700, 550); } if (variant === 'dual') d.path(`M ${A[0]} ${A[1]} C 950 920 1250 750 ${B[0]} ${B[1]}`, { stroke: R, width: 6 }); label(d, 800, 230, variant === 'dual' ? '两条轨迹，同一个位移' : '轨迹长度与初末位置变化', W, 44, 'middle'); }
function ramp(d, friction = true, labels = true) { const A = [280, 895], B = [1260, 895], T = [1260, 330]; d.path(`M ${A.join(' ')} L ${B.join(' ')} L ${T.join(' ')} Z`, { fill: P.panel, stroke: M, width: 5 }); const bx = 880, by = 470; d.raw(`<g transform="translate(${bx} ${by}) rotate(-30)"><rect x="-90" y="-60" width="180" height="120" rx="8" fill="${P.panel}" stroke="${C}" stroke-width="5"/></g>`); if (labels) { vector(d, bx, by, bx, by + 280, 'mg', R, bx + 105, by + 185); vector(d, bx, by, bx - 115, by - 198, 'N', C, bx - 125, by - 110); if (friction) vector(d, bx, by, bx + 182, by - 105, 'f', G, bx + 105, by - 105); vector(d, 610, 610, 385, 740, '下滑', C, 440, 625); } d.path('M 420 895 A 140 140 0 0 0 400 825', { stroke: G }); label(d, 450, 855, '30°', G); }

function lesson1(d, slide) {
  switch (slide) {
    case 3: {
      panel(d, 90, 220, 640, 690, '真实运动：地球绕太阳'); panel(d, 870, 220, 640, 690, '理想模型：质量与位置');
      d.ellipse(410, 580, 230, 160, { stroke: M, width: 4, dash: '12 10' }); d.circle(410, 580, 60, { fill: G, stroke: G }); d.circle(625, 524, 40, { fill: C, stroke: C }); d.path('M 615 496 Q 640 513 616 540', { stroke: W, width: 3 }); arcArrow(d, 410, 580, 245, 15, 95, C); label(d, 330, 730, '太阳', G); label(d, 568, 430, '地球', C);
      d.ellipse(1180, 580, 230, 160, { stroke: M, dash: '12 10' }); point(d, 1180, 580, 'M', G); point(d, 1395, 524, 'm', C); vector(d, 1180, 580, 1395, 524, 'r', W, 1290, 480); label(d, 1190, 790, '大小远小于轨道尺度', M, 40, 'middle'); note(d, '模型选择取决于所研究的问题'); break;
    }
    case 5: {
      panel(d, 90, 230, 665, 695, '公转问题：可采用质点'); panel(d, 835, 230, 675, 695, '车轮转动：必须保留形状');
      d.ellipse(420, 565, 245, 175, { stroke: M, dash: '14 12' }); d.circle(420, 565, 45, { fill: G, stroke: G }); point(d, 665, 565, '地球', C); arcArrow(d, 420, 565, 260, 28, 130, C);
      wheel(d, 1170, 575, 210); point(d, 1380, 575, 'A', G); point(d, 1170, 480, 'B', R); vector(d, 1380, 575, 1380, 385, 'vₐ', G, 1440, 455); vector(d, 1170, 480, 1070, 480, 'vᵦ', R, 1080, 420); label(d, 1170, 865, '各点线速度不同', M, 42, 'middle'); note(d, '同一物体在不同问题中，模型可能不同'); break;
    }
    case 6: {
      // The dedicated referenceFrameDiagram supplies compiled math labels.
      break;
    }
    case 8: displacement(d, 'positions'); note(d, '位移箭头必须从起点 A 指向终点 B'); break;
    case 10: displacement(d, 'dual'); note(d, '路程依赖路径，位移只由初末位置决定'); break;
    case 12: {
      const ox = 880, oy = 800, u = 120; d.arrow(380,oy,1450,oy,{color:M}); d.arrow(ox,950,ox,265,{color:M}); label(d,1430,855,'x / m',M,40,'end'); label(d,915,300,'y / m',M,40); label(d,ox-25,oy+50,'O',M,38,'end');
      const A = [ox + 2 * u, oy + u], B = [ox - u, oy - 3 * u]; point(d, ...A, 'A(2, −1) m'); point(d, ...B); label(d,740,420,'B(−1, 3) m',C,44,'end'); vector(d, ...A, ...B, 'Δr', G, 935, 590); d.polyline([A, [B[0], A[1]], B], { stroke: M, width: 4, dash: '10 10' }); label(d, 950, 975, 'Δx = −3 m', M, 40, 'middle'); label(d, 545, 695, 'Δy = 4 m', M, 40, 'middle'); label(d, 330, 320, '|Δr| = 5 m', G); note(d, '3–4–5 直角三角形，位移方向在第二象限'); break;
    }
    case 14: {
      const g = graph(d, 260, 835, 1000, 530, 0, 5, -10, 40, 't / s', 'x / m'); d.polyline([[g.x(0), g.y(-10)], [g.x(5), g.y(40)]], { stroke: C, width: 7 }); point(d, g.x(0), g.y(-10)); point(d, g.x(5), g.y(40)); tick(d, g, 'x', 5, '5', 835); tick(d, g, 'y', -10, '−10', 260); tick(d, g, 'y', 40, '40', 260); d.polyline([[g.x(0), g.y(-10)], [g.x(5), g.y(-10)], [g.x(5), g.y(40)]], { stroke: M, width: 4, dash: '12 12' }); label(d, 740, 770, 'Δt = 5 s', M); label(d, 1320, 580, '50 m', G, 44, 'middle'); label(d, 660, 440, '平均斜率 10 m/s', G); note(d, '连接初末位置的割线斜率给出平均速度'); break;
    }
    case 15: {
      d.arrow(150, 825, 1460, 825, { color: M }); label(d, 1455, 890, '+x', M); car(d, 400, 710); car(d, 1180, 710, G); vector(d, 400, 480, 1180, 480, 'Δx = 50 m', G); for (const [x, t] of [[400, '−10 m'], [556, '0'], [1180, '40 m']]) { d.line(x, 810, x, 845, { color: M }); label(d, x, 910, t, M, 44, 'middle'); } label(d, 400, 360, 't = 0', C, 44, 'middle'); label(d, 1180, 360, 't = 5 s', G, 44, 'middle'); note(d, '研究对象是汽车；参考系是地面'); break;
    }
    case 18: {
      d.arrow(170, 805, 1460, 805, { color: M }); label(d, 1440, 865, '东', M); const A = 300, B = 1240, F = 925; for (const [x,t] of [[A,'起点 0'],[B,'30 m'],[F,'终点 20 m']]) { point(d, x, 805); label(d, x, 925, t, M, 42, 'middle'); } vector(d, A, 480, B, 480, '① 向东 30 m', C); vector(d, B, 610, F, 610, '② 向西 10 m', R, 1120, 560); vector(d, A, 730, F, 730, '位移 20 m', G); person(d, A, 405, W, .85); label(d, 820, 290, '全程用时 40 s', W, 44, 'middle'); note(d, '路程 40 m；平均速度 0.50 m/s 向东'); break;
    }
    case 20: {
      const A = 500, B = 1170; vector(d, A, 360, B, 360, '同一段位移 Δr', G); for (const [y,o,t] of [[570,300,'原坐标系'],[820,560,'原点向右移动 5 m']]) { d.arrow(180,y,1440,y,{color:M}); point(d,o,y,'O',C); point(d,A,y); point(d,B,y); label(d,240,y-90,t,W); d.line(A,y-30,A,y+30,{color:C}); d.line(B,y-30,B,y+30,{color:C}); } d.line(500,400,500,850,{color:M,dash:'8 12'}); d.line(1170,400,1170,850,{color:M,dash:'8 12'}); note(d, '位置坐标整体改变，初末位置差保持不变'); break;
    }
    case 21: {
      axes(d,240,870,1100,570,'东 / m','北 / m'); const pts=[[360,780],[570,680],[700,520],[1010,480],[1250,290]]; d.polyline(pts,{stroke:M,width:4,dash:'12 12'}); pts.forEach((p,i)=>{point(d,...p,'',C); label(d,i===4?1370:p[0]+22,i===4?270:p[1]+70,`t${i}`,C); if(i<4) vector(d,...p,...pts[i+1],'',G);}); label(d,440,280,'定位点与相邻位移',W); d.circle(1250,290,35,{stroke:C,width:4}); d.circle(1250,290,62,{stroke:C,width:2,dash:'6 10'}); note(d,'固定采样时刻后，由相邻位置差估计速度'); break;
    }
    case 23: {
      panel(d,90,220,440,715,'模型'); panel(d,580,220,440,715,'坐标与位置'); panel(d,1070,220,440,715,'位移');
      d.circle(300,540,130,{stroke:M}); point(d,300,540,'m',C); label(d,310,785,'保留质量和位置',M,38,'middle'); axes(d,655,785,300,400); vector(d,655,785,900,460,'r',C,805,570); point(d,900,460); point(d,1150,760,'A'); point(d,1430,440,'B'); d.path('M 1150 760 Q 1460 790 1430 440',{stroke:C}); vector(d,1150,760,1430,440,'Δr',G,1310,585); note(d,'研究目的 → 参考系与坐标 → 初末位置变化'); break;
    }
  }
}

function lesson2(d, slide) {
  switch (slide) {
    case 3: {
      axes(d,200,900,1200,620); d.path('M 280 830 Q 420 640 600 650 C 760 660 850 725 990 585 Q 1140 435 1300 310',{stroke:C,width:6}); point(d,600,650,'A'); point(d,990,585); label(d,1012,655,'B',C); vector(d,600,650,990,585,'Δr / Δt',G,820,575); vector(d,990,585,1190,385,'瞬时 v',R,1270,455); label(d,400,360,'区间变化与局部切线',W); note(d,'平均速度沿位移；瞬时速度沿轨迹切线'); break;
    }
    case 5: {
      panel(d,80,210,670,730,'直线变速'); panel(d,850,210,670,730,'匀速圆周：改变方向'); car(d,320,640,C,185); vector(d,300,440,620,440,'v',C); vector(d,580,760,330,760,'a：减速',R); d.circle(1180,620,190,{stroke:M,width:4,dash:'10 10'}); point(d,1370,620); vector(d,1370,620,1370,390,'v',C,1440,480); vector(d,1370,620,1180,620,'a',G,1260,560); note(d,'加速度由速度矢量变化决定'); break;
    }
    case 6: {
      panel(d,65,210,705,730,'x–t：斜率'); panel(d,830,210,705,730,'v–t：斜率与面积'); const g1=graph(d,175,810,495,410,0,4,0,8,'t','x'); curve(d,g1,t=>.5*t*t,0,4,C); vector(d,g1.x(2),g1.y(2),g1.x(3),g1.y(4),'切线 v',G,440,555); const g2=graph(d,945,810,480,410,0,4,0,4,'t','v'); fillPoly(d,[[g2.x(0),g2.y(0)],[g2.x(4),g2.y(4)],[g2.x(4),g2.y(0)]],C); curve(d,g2,t=>t,0,4,C); label(d,1190,715,'面积 = Δx',G,40,'middle'); label(d,1150,405,'斜率 = a',C,40,'middle'); note(d,'曲线几何信息必须结合坐标轴和单位解释'); break;
    }
    case 8: {
      panel(d,80,215,660,710,'最高点：速度为零'); panel(d,850,215,665,710,'转弯：速率不变'); d.line(220,850,670,850,{color:M}); d.arrow(450,870,450,350,{color:M}); d.circle(450,390,26,{fill:C,stroke:C}); vector(d,450,430,450,675,'a = −g',R,570,570); label(d,450,350,'v = 0',G,44,'middle'); d.path('M 1020 820 Q 1020 460 1395 460',{stroke:C,width:6}); point(d,1075,590); vector(d,1075,590,1140,435,'v',C,1100,405); vector(d,1075,590,1225,650,'a',G,1250,615); note(d,'v 暂时为零，或速率恒定，都不意味着 a = 0'); break;
    }
    case 10: {
      d.line(150,820,1480,820,{color:M}); car(d,290,820,C,180); car(d,735,820,C,180); car(d,1330,820,G,180); vector(d,200,400,390,400,'v₀',C); vector(d,625,400,910,400,'v₀ + at',C); vector(d,1130,400,1510,400,'v',G); vector(d,450,620,1090,620,'恒定加速度 a',R); label(d,300,935,'t = 0',M,42,'middle'); label(d,740,935,'t',M,42,'middle'); label(d,1330,935,'2t',M,42,'middle'); note(d,'等时间间隔内，速度增量相同，位置间隔逐渐增大'); break;
    }
    case 12: {
      const g=graph(d,250,850,1080,530,0,5,0,4,'t / s','v / (m/s)'); const pts=[[g.x(0),g.y(0)],[g.x(2),g.y(4)],[g.x(5),g.y(4)],[g.x(5),g.y(0)]]; fillPoly(d,pts,C); d.polyline(pts.slice(0,3),{stroke:C,width:7}); d.line(g.x(2),g.y(4),g.x(2),g.y(0),{color:M,dash:'12 12'}); tick(d,g,'x',2,'2',850); tick(d,g,'x',5,'5',850); tick(d,g,'y',4,'4',250); label(d,g.x(1.25),750,'4 m',G,44,'middle'); label(d,g.x(3.5),640,'12 m',G,44,'middle'); label(d,1320,245,'三角形 + 矩形 = 16 m',W,44,'end'); note(d,'前 2 s 的斜率为 2 m/s²'); break;
    }
    case 14: {
      d.line(120,780,1470,780,{color:M}); car(d,350,780,C,270); car(d,1250,780,G,270); vector(d,260,440,650,440,'20 m/s',C); vector(d,990,545,735,545,'a = −4.0 m/s²',R,915,480); label(d,1240,440,'v = 0',G,48,'middle'); vector(d,350,900,1250,900,'制动距离 50 m',G,800,970); label(d,820,295,'5.0 s 内持续向前减速',W,44,'middle'); note(d,'停车后，原来的匀减速运动模型终止'); break;
    }
    case 15: {
      const g=graph(d,240,850,1060,550,0,7,0,20,'t / s','v / (m/s)'); fillPoly(d,[[g.x(0),g.y(0)],[g.x(0),g.y(20)],[g.x(5),g.y(0)]],C); d.line(g.x(0),g.y(20),g.x(5),g.y(0),{color:C,width:7}); d.line(g.x(5),g.y(0),g.x(7),g.y(0),{color:G,width:7}); d.line(g.x(5),g.y(0),g.x(7),g.y(0)+120,{color:R,width:4,dash:'14 12'}); tick(d,g,'x',5,'5',850); tick(d,g,'y',20,'20',240); label(d,650,600,'50 m',G,52); label(d,1210,650,'停车',G,44,'middle'); label(d,955,975,'虚线延伸无效',R,40,'middle'); note(d,'有效时段 0 ≤ t ≤ 5 s；后续速度保持零'); break;
    }
    case 18: {
      d.line(240,900,830,900,{color:M}); d.arrow(380,950,380,280,{color:M}); label(d,335,300,'+y',M,40,'end'); d.circle(570,835,27,{fill:C,stroke:C}); d.circle(570,310,27,{fill:G,stroke:G}); vector(d,570,780,570,530,'v₀ = 19.6 m/s',C,860,645); vector(d,570,355,570,500,'a = −9.8 m/s²',R,910,415); label(d,700,315,'v = 0；t = 2.0 s',G); d.line(1060,850,1060,320,{color:M,dash:'10 10'}); label(d,1170,625,'h = 19.6 m',W,44,'middle'); note(d,'上升阶段速度减小，加速度始终向下'); break;
    }
    case 20: {
      const g=graph(d,260,870,1040,560,0,3,0,4.5,'t / s','x / m'); curve(d,g,t=>2+3*t-t*t,0,3,C); point(d,g.x(1),g.y(4),'t = 1 s'); point(d,g.x(1.5),g.y(4.25),'最高位置',G); d.line(g.x(.9),g.y(4.25),g.x(2.1),g.y(4.25),{color:G,dash:'8 8'}); tick(d,g,'x',1.5,'1.5',870); tick(d,g,'y',2,'2',260); label(d,980,680,'v = 0',G); label(d,580,270,'x = 2 + 3t − t²',W); note(d,'顶点时刻 t = 1.5 s；加速度恒为 −2 m/s²'); break;
    }
    case 21: {
      const g=graph(d,250,850,1080,520,0,6,0,8,'采样时刻 t','位置 x'); const samples=[.3,1.2,1.8,3.4,4,6.1,7]; curve(d,g,t=>.2*t*t+.1*t,0,6,C); samples.forEach((v,i)=>point(d,g.x(i),g.y(v),'',G)); d.rect(g.x(2)-28,g.y(4)-25,235,235,{fill:'none',stroke:G,dash:'8 8'}); vector(d,g.x(2),g.y(samples[2]),g.x(3),g.y(samples[3]),'Δx',G,835,550); label(d,650,260,'离散点 → 相邻差分',W); note(d,'采样越密，局部平均速度越接近瞬时速度'); break;
    }
    case 23: {
      const configs=[{x:160,title:'位置',yl:'x',fn:t=>t*t/4,c:C},{x:675,title:'速度',yl:'v',fn:t=>t/2,c:G},{x:1190,title:'加速度',yl:'a',fn:()=>.5,c:R}]; configs.forEach(o=>{label(d,o.x+100,300,o.title,W,44,'middle'); const g=graph(d,o.x,830,300,420,0,4,0,4,'t',o.yl); curve(d,g,o.fn,0,4,o.c);}); d.arrow(510,560,605,560,{color:M}); d.arrow(1030,560,1125,560,{color:M}); label(d,565,505,'求导',M,38,'middle'); label(d,1080,505,'求导',M,38,'middle'); note(d,'用曲线斜率理解导数，用面积理解运动的累积'); break;
    }
  }
}

function lesson3(d, slide) {
  switch (slide) {
    case 3: {
      const o=[760,650],r=290; d.circle(...o,r,{stroke:M,dash:'12 10'}); const q=[1050,650]; point(d,...q); vector(d,...q,1050,325,'v',C,1120,380); vector(d,...q,1050,470,'aₜ',R,982,510); vector(d,...q,760,650,'aₙ',G,870,600); vector(d,...q,760,470,'a',W,815,435); label(d,500,675,'曲率中心',M,42,'middle'); label(d,420,270,'切向改速率，法向改方向',W); note(d,'加速度是切向分量与法向分量的矢量和'); break;
    }
    case 5: {
      panel(d,70,220,700,710,'合外力决定本体加速度'); panel(d,840,220,690,710,'第三定律：两个不同物体'); block(d,275,565,200,140,'m'); vector(d,475,635,650,635,'F',C,575,555); vector(d,300,380,550,380,'a',G); block(d,930,600,175,130,'A'); block(d,1230,600,175,130,'B'); point(d,1017.5,620,'',R); point(d,1317.5,620,'',C); vector(d,1317.5,620,1465,620,'F_A→B',C,1320,800); vector(d,1017.5,620,870,620,'F_B→A',R,1000,800); note(d,'作用力与反作用力分别作用在 B、A 上，等大反向'); break;
    }
    case 6: {
      panel(d,90,220,600,730,'物体与接触环境'); panel(d,820,220,690,730,'隔离物体的受力图'); d.line(165,795,620,795,{color:M,width:8}); block(d,305,675,160,120,'物块'); vector(d,465,735,630,735,'F',C,560,680); block(d,1080,525,160,120,'m'); vector(d,1160,525,1160,330,'N',C,1245,405); vector(d,1160,645,1160,880,'mg',R,1250,790); vector(d,1240,585,1450,585,'F',C,1370,535); vector(d,1080,585,885,585,'f',G,965,530); note(d,'只画物体所受外力：重力、支持力、拉力、摩擦力'); break;
    }
    case 8: {
      axes(d,390,820,920,530); block(d,620,555,160,140,'m'); vector(d,700,625,1110,315,'合外力',C,1180,300); vector(d,700,625,1110,625,'Fₓ',G,920,690); vector(d,1110,625,1110,315,'Fᵧ',R,1190,485); d.line(1110,315,700,315,{color:M,dash:'12 12'}); vector(d,570,790,855,575,'a',W,665,735); label(d,450,245,'在各坐标方向分别列方程',W); note(d,'合外力与加速度同向；分量方程必须一致'); break;
    }
    case 10: {
      panel(d,80,225,670,705,'系统与运动约束'); panel(d,850,225,670,705,'隔离后的方程信息'); block(d,160,620,160,110,'m₁'); block(d,500,620,160,110,'m₂'); d.line(320,680,500,680,{color:G,width:5}); vector(d,570,500,730,500,'F',C); d.line(125,740,700,740,{color:M}); label(d,415,845,'a₁ = a₂',G,44,'middle'); block(d,1010,540,170,115,'m₁'); vector(d,1180,600,1410,600,'T',G); vector(d,1040,430,1280,430,'a',C); label(d,1185,830,'T = m₁a',W,44,'middle'); note(d,'先用整体求 a，再用隔离法求内力 T'); break;
    }
    case 12: {
      d.line(120,795,1480,795,{color:M,width:7}); block(d,300,635,210,150,'m₁'); block(d,940,635,235,150,'m₂'); d.line(510,710,940,710,{color:G,width:7}); vector(d,510,710,720,710,'T',G,620,645); vector(d,940,710,755,710,'T',G,850,645); vector(d,1175,710,1440,710,'F',C,1310,645); vector(d,400,430,650,430,'a',W); vector(d,1050,430,1300,430,'a',W); label(d,820,275,'光滑平面；轻绳不可伸长',W,44,'middle'); note(d,'a = F/(m₁ + m₂)；后方物块的 T = m₁a'); break;
    }
    case 14: {
      panel(d,70,220,730,720,'俯视：水平弯道'); panel(d,850,220,680,720,'侧视：竖直方向平衡'); d.circle(420,600,235,{stroke:M,dash:'16 10'}); car(d,655,610,C,160); vector(d,655,480,655,320,'v = 10 m/s',C,450,355); vector(d,655,605,420,605,'fₛ',G,535,550); point(d,420,600); label(d,430,825,'R = 50 m',M,44,'middle'); car(d,1190,720,C,220); vector(d,1190,630,1190,380,'N',C,1280,430); vector(d,1190,720,1190,900,'mg',R,1275,860); note(d,'静摩擦提供向心力：μₛ,min = v²/(Rg) ≈ 0.204'); break;
    }
    case 15: {
      axes(d,330,835,980,540,'指向圆心','竖直'); block(d,730,560,180,140,'汽车'); vector(d,820,560,820,300,'N',C,915,390); vector(d,820,700,820,940,'mg',R,925,795); vector(d,910,630,1300,630,'fₛ = mv²/R',G,1140,570); label(d,550,250,'N − mg = 0',W); label(d,460,910,'fₛ,max = μₛN',W); note(d,'向心力是合外力的径向作用，不另画一种力'); break;
    }
    case 18: {
      ramp(d,true,true); label(d,400,265,'m = 2.0 kg',W); label(d,1130,250,'μₖ = 0.20',G,44,'middle'); label(d,170,390,'沿斜面：',W,40); label(d,170,455,'mg sin30° − f',W,40); note(d,'a ≈ 3.20 m/s²，沿斜面向下'); break;
    }
    case 20: {
      d.rect(360,240,620,650,{fill:P.panel,stroke:M,width:5,rx:20}); d.rect(470,825,400,55,{fill:P.bg,stroke:C,width:5,rx:10}); person(d,670,825,W,1.7); vector(d,670,630,670,340,'N = 708 N',C,1020,425); vector(d,670,640,670,850,'mg = 588 N',R,1080,790); vector(d,1230,700,1230,350,'a = 2.0 m/s²',G,1230,275); label(d,670,965,'体重秤读数是支持力 N',W,42,'middle'); note(d,'向上加速时 N > mg；向上减速时 a 向下'); break;
    }
    case 21: {
      d.path('M 270 860 L 1240 615 L 1370 860 Z',{fill:P.panel,stroke:M,width:5}); d.raw(`<g transform="translate(850 670) rotate(-14)"><rect x="-120" y="-90" width="240" height="100" rx="18" fill="${P.panel}" stroke="${C}" stroke-width="6"/><circle cx="-75" cy="15" r="25" fill="${P.bg}" stroke="${C}" stroke-width="5"/><circle cx="75" cy="15" r="25" fill="${P.bg}" stroke="${C}" stroke-width="5"/></g>`); vector(d,850,645,750,260,'N',C,680,330); vector(d,850,645,850,955,'mg',R,955,890); vector(d,850,260,750,260,'水平分量',G,940,235); d.line(850,645,850,260,{color:M,dash:'12 10'}); label(d,430,535,'倾角 θ',M); vector(d,850,720,450,720,'指向圆心',G,565,680); note(d,'理想设计速度下，支持力的水平分量提供向心力'); break;
    }
    case 23: {
      panel(d,60,220,470,730,'运动学'); panel(d,565,220,470,730,'受力'); panel(d,1070,220,470,730,'方程与检验');
      d.path('M 170 800 Q 180 500 440 430',{stroke:C}); point(d,240,570); vector(d,240,570,270,410,'v',C,190,475); vector(d,240,570,420,600,'aₙ',G,395,650); block(d,735,555,140,115,'m'); vector(d,805,555,805,340,'N',C,895,430); vector(d,805,670,805,865,'mg',R,905,750); vector(d,875,615,1010,615,'F',G,930,570); axes(d,1160,810,290,380); vector(d,1160,810,1400,525,'F = ma',C,1310,460); note(d,'隔离对象、画力、选轴，并用方向与极限核验'); break;
    }
  }
}

function lesson4(d, slide) {
  switch (slide) {
    case 3: {
      panel(d,70,220,650,720,'动量：状态'); panel(d,810,220,720,720,'冲量：时间累积'); d.circle(280,590,65,{fill:P.panel,stroke:C,width:5}); vector(d,350,590,650,590,'p = mv',C); label(d,290,760,'质量 m',M,42,'middle'); const g=graph(d,920,830,485,425,0,4,0,3,'t','F'); fillPoly(d,[[g.x(0),g.y(0)],[g.x(2),g.y(3)],[g.x(4),g.y(0)]],G); d.polyline([[g.x(0),g.y(0)],[g.x(2),g.y(3)],[g.x(4),g.y(0)]],{stroke:G,width:6}); label(d,1155,730,'面积 = J',G,44,'middle'); note(d,'力的冲量等于动量变化 Δp'); break;
    }
    case 5: {
      d.ellipse(830,600,620,260,{stroke:M,width:4,dash:'15 12'}); d.path('M 490 535 L 1110 535 Q 1215 570 1250 600 Q 1215 630 1110 665 L 490 665 Z',{fill:P.panel,stroke:C,width:6}); d.path('M 490 535 L 415 490 L 440 565 L 420 635 L 490 665',{fill:P.panel,stroke:C,width:5}); d.rect(880,550,105,100,{fill:P.bg,stroke:C,width:4,rx:15}); for(let i=0;i<5;i++){const yy=555+i*24; d.path(`M 440 ${yy} Q 340 ${yy-40} 240 ${yy}`,{stroke:G,width:7});} vector(d,1060,430,1390,430,'火箭 v',C); vector(d,440,785,160,785,'喷气 u',G); label(d,970,735,'剩余质量 m',C); label(d,285,485,'排出 dm',G,44,'middle'); label(d,800,250,'系统 = 火箭 + 本次喷出的气体',W,44,'middle'); note(d,'喷气内力成对；合外冲量可忽略时系统动量守恒'); break;
    }
    case 6: {
      collision(d,['碰撞前','碰撞后'],['m₁','m₂'],['v₁','0'],'共同 v'); d.ellipse(870,682,525,145,{stroke:M,width:3,dash:'10 10'}); note(d,'在短暂碰撞时段内，系统合外冲量可近似忽略'); break;
    }
    case 8: {
      d.line(210,820,1430,820,{color:M,width:5}); d.path('M 550 645 L 850 645 L 850 685 L 655 685 L 625 785 L 540 785 L 580 685 L 500 685 Z',{fill:P.panel,stroke:C,width:6}); d.circle(1120,665,20,{fill:G,stroke:G}); vector(d,580,455,325,455,'枪反冲',C); vector(d,1070,455,1390,455,'子弹向右',G); vector(d,650,730,650,520,'支持力 N',M,925,560); vector(d,650,750,650,950,'重力 Mg',R,875,915); label(d,805,275,'水平方向外冲量近似为零',W,44,'middle'); note(d,'竖直外力可存在，但不破坏水平方向动量守恒'); break;
    }
    case 10: {
      panel(d,80,225,670,705,'第一步：带符号的速度'); panel(d,850,225,670,705,'第二步：碰撞类型'); block(d,185,600,160,110,'m₁'); block(d,505,600,160,110,'m₂'); vector(d,180,425,375,425,'v₁ > 0',C); vector(d,650,485,465,485,'v₂ < 0',R); d.arrow(130,810,680,810,{color:M}); label(d,645,875,'+x',M); block(d,1050,565,155,115,'m₁'); block(d,1205,565,175,115,'m₂'); vector(d,1070,425,1430,425,'粘连后共同 v',G); label(d,1180,830,'动能一般不守恒',M,40,'middle'); note(d,'统一参考系和正向；动量方程要用代数量'); break;
    }
    case 12: {
      const g=graph(d,260,850,1060,520,0,.02,0,600,'t / s','F / N'); fillPoly(d,[[g.x(0),g.y(0)],[g.x(.01),g.y(600)],[g.x(.02),g.y(0)]],G); d.polyline([[g.x(0),g.y(0)],[g.x(.01),g.y(600)],[g.x(.02),g.y(0)]],{stroke:G,width:7}); tick(d,g,'x',.02,'0.020',850); tick(d,g,'x',.01,'0.010',850); tick(d,g,'y',600,'600',260); label(d,795,720,'J = 6.0 N·s',G,50,'middle'); label(d,760,260,'0.15 kg 球：Δv = 40 m/s',W,44,'middle'); note(d,'冲量是三角形面积，与速度改变量同向'); break;
    }
    case 14: collision(d,['碰撞前','粘连后'],['0.50 kg','1.50 kg'],['4.0 m/s','0'],'v = 1.0 m/s',true); note(d,'初动能 4.0 J；末动能 1.0 J；损失 3.0 J'); break;
    case 15: {
      collision(d,['系统初态','系统末态'],['0.50 kg','1.50 kg'],['+4.0 m/s','0'],'共同 v = 1.0 m/s'); label(d,905,795,'粘连总质量 2.0 kg',W,42,'middle'); d.arrow(240,940,1450,940,{color:M}); label(d,1450,990,'+x',M); label(d,780,875,'总动量始终为 +2.0 kg·m/s',G,44,'middle'); note(d,'水平外冲量忽略；两车内部相互作用不改变总动量'); break;
    }
    case 18: {
      panel(d,75,220,660,715,'初态：系统静止'); panel(d,845,220,680,715,'跳下后的地面系速度'); d.line(125,860,685,860,{color:M}); d.line(885,860,1490,860,{color:M}); const deck=cart(d,400,860,C,350); person(d,400,deck,W,1.2); label(d,400,440,'60 kg 人 + 120 kg 车',W,40,'middle'); cart(d,1100,860,C,310); person(d,1400,860,W,.95); vector(d,1170,465,900,465,'车 −1.5 m/s',C,1040,405); vector(d,1240,385,1490,385,'人 +3.0 m/s',G,1360,345); note(d,'60 × 3.0 + 120 × (−1.5) = 0'); break;
    }
    case 20: {
      panel(d,65,220,700,715,'子弹飞来'); panel(d,835,220,700,715,'嵌入木块后'); d.circle(210,610,22,{fill:G,stroke:G}); block(d,515,490,200,240,'M'); vector(d,230,420,500,420,'v',G); label(d,210,725,'m',G,44,'middle'); block(d,1110,490,230,240,'M + m'); d.circle(1150,610,16,{fill:G,stroke:G}); vector(d,1070,415,1420,415,'共同 v′',C); label(d,1200,835,'v′ = mv/(M + m)',W,40,'middle'); note(d,'动量守恒；嵌入过程的动能转为形变和内能'); break;
    }
    case 21: {
      const g=graph(d,220,860,1180,530,0,5,0,4,'停止时间 t','力 F'); const p1=[[g.x(.6),g.y(0)],[g.x(1),g.y(4)],[g.x(1.4),g.y(0)]]; const p2=[[g.x(1.7),g.y(0)],[g.x(3),g.y(1.23)],[g.x(4.3),g.y(0)]]; fillPoly(d,p1,R); fillPoly(d,p2,C); d.polyline(p1,{stroke:R,width:6}); d.polyline(p2,{stroke:C,width:6}); label(d,455,270,'硬碰撞',R,44,'middle'); label(d,980,535,'缓冲停止',C,44,'middle'); label(d,925,700,'面积相同：Δp 相同',G,44,'middle'); note(d,'延长停止时间可减小平均作用力'); break;
    }
    case 23: {
      panel(d,60,215,470,725,'单体：冲量'); panel(d,565,215,470,725,'系统：内力抵消'); panel(d,1070,215,470,725,'碰撞：初末状态');
      d.circle(200,650,50,{stroke:C,fill:P.panel}); vector(d,255,650,455,650,'J',G); vector(d,150,440,390,440,'Δp',C); block(d,635,570,130,115,'A'); block(d,850,570,130,115,'B'); vector(d,765,615,845,615,'',C); vector(d,845,725,765,725,'',R); label(d,800,840,'成对的内力冲量',M,38,'middle'); block(d,1150,570,125,115,'m₁'); block(d,1275,570,145,115,'m₂'); vector(d,1190,435,1475,435,'共同 v',G); note(d,'冲量改变状态；完整系统总动量由合外冲量决定'); break;
    }
  }
}

function lesson5(d, slide) {
  switch (slide) {
    case 3: {
      d.line(160,835,1450,835,{color:M}); block(d,530,640,210,150,'m'); vector(d,635,715,1140,390,'F',C,1110,350); vector(d,635,715,1270,715,'位移 Δr',G,1090,785); d.path('M 835 715 A 200 200 0 0 0 808 610',{stroke:M}); label(d,875,630,'θ',M); d.line(1140,390,1140,715,{color:M,dash:'12 10'}); label(d,740,940,'做功分量',C,44,'middle'); label(d,1110,940,'F cosθ',C,44,'middle'); note(d,'恒力功由力与位移的点积决定'); break;
    }
    case 5: {
      panel(d,80,220,680,710,'初态'); panel(d,840,220,680,710,'末态'); d.line(130,790,710,790,{color:M}); d.line(890,790,1470,790,{color:M}); block(d,260,650,190,125,'m'); block(d,1060,650,190,125,'m'); vector(d,240,420,475,420,'v₁',C); vector(d,960,420,1390,420,'v₂',G); vector(d,470,590,655,590,'合外力',C); label(d,800,545,'总功',W,44,'middle'); d.arrow(710,660,895,660,{color:G}); label(d,420,910,'K₁ = ½mv₁²',C,42,'middle'); label(d,1175,910,'K₂ = ½mv₂²',G,42,'middle'); note(d,'合外力总功 W = K₂ − K₁'); break;
    }
    case 6: {
      panel(d,75,220,700,720,'重力势能：高度'); panel(d,845,220,680,720,'弹性势能：形变'); d.line(180,860,685,860,{color:M}); d.circle(435,425,45,{fill:C,stroke:C}); d.circle(435,820,45,{stroke:M,width:4,dash:'10 10'}); vector(d,435,470,435,730,'mg',R,550,600); d.line(260,430,260,860,{color:G,width:4}); label(d,200,650,'h',G); label(d,440,355,'U_g = mgh',W,44,'middle'); d.line(920,775,1450,775,{color:M}); d.line(930,460,930,775,{color:M,width:8}); spring(d,930,1160,630); block(d,1160,565,170,130,'m'); vector(d,1240,390,1405,390,'形变量 x',G); label(d,1195,880,'U_s = ½kx²',W,44,'middle'); note(d,'保守力做正功时，所对应势能减少'); break;
    }
    case 8: {
      panel(d,70,225,700,710,'同样的力：低速'); panel(d,830,225,700,710,'同样的力：高速'); car(d,390,790,C,260); car(d,1130,790,C,260); vector(d,310,445,530,445,'v',G); vector(d,955,445,1410,445,'2v',G); vector(d,525,675,710,675,'F',C); vector(d,1265,675,1450,675,'F',C); label(d,420,900,'P = Fv',W,44,'middle'); label(d,1180,900,'P′ = 2Fv',W,44,'middle'); note(d,'瞬时功率取决于力与速度的方向及大小'); break;
    }
    case 10: {
      ramp(d,false,false); d.circle(1200,350,22,{fill:C,stroke:C}); d.circle(360,850,22,{fill:G,stroke:G}); vector(d,1160,450,600,773,'机械能转化',C,1090,730); label(d,1160,250,'初态：K₁ + U₁',C,44,'middle'); label(d,470,960,'末态：K₂ + U₂',G,44,'middle'); d.line(220,900,1440,900,{color:G,width:4,dash:'14 14'}); label(d,1385,970,'U = 0',G,40,'middle'); vector(d,690,680,840,592,'摩擦',R,725,505); note(d,'选定零势能面后，用非保守功审计机械能变化'); break;
    }
    case 12: {
      const g=graph(d,240,850,1110,540,-2,2,0,4,'位置 x','势能 U'); curve(d,g,x=>x*x,-1.9,1.9,C); d.line(g.x(-1.4),g.y(2),g.x(1.4),g.y(2),{color:G,width:5}); label(d,1090,480,'总能量 E',G,40,'middle'); point(d,g.x(0),g.y(0)); label(d,g.x(0),970,'稳定平衡',C,44,'middle'); vector(d,g.x(-1.25),g.y(1.5625),g.x(-.6),g.y(1.5625),'F > 0',R,550,550); vector(d,g.x(1.25),g.y(1.5625),g.x(.6),g.y(1.5625),'F < 0',R,1040,550); d.line(g.x(-Math.sqrt(2)),g.y(2),g.x(-Math.sqrt(2)),850,{color:M,dash:'10 10'}); d.line(g.x(Math.sqrt(2)),g.y(2),g.x(Math.sqrt(2)),850,{color:M,dash:'10 10'}); note(d,'力指向势能下降方向；U ≤ E 决定可达区域'); break;
    }
    case 14: {
      ramp(d,true,false); vector(d,1040,460,650,685,'s = 5.0 m',C,620,430); vector(d,900,540,1120,413,'f = 4.0 N',R,1090,340); label(d,1100,260,'m = 2.0 kg；由静止释放',W,40,'middle'); label(d,1090,935,'h = 2.5 m',M,42,'middle'); label(d,460,965,'底端 v ≈ 5.39 m/s',G,44,'middle'); note(d,'重力功 49 J，摩擦功 −20 J，末动能 29 J'); break;
    }
    case 15: {
      panel(d,75,220,700,710,'沿粗糙斜面下降'); panel(d,845,220,680,710,'能量分配'); d.path('M 180 815 L 675 815 L 675 410 Z',{fill:P.panel,stroke:M}); d.circle(630,440,30,{stroke:C,fill:P.panel}); d.circle(265,748,30,{stroke:G,fill:P.panel}); d.arrow(605,490,305,730,{color:C,width:7}); label(d,440,330,'重力势能 49 J',C,40,'middle'); const base=840; d.rect(975,base-490,120,490,{fill:C,stroke:C}); d.rect(1170,base-290,120,290,{fill:G,stroke:G}); d.rect(1365,base-200,120,200,{fill:R,stroke:R}); label(d,1035,920,'势能',C,40,'middle'); label(d,1230,920,'动能',G,40,'middle'); label(d,1425,920,'内能',R,40,'middle'); label(d,1035,310,'49 J',C,42,'middle'); label(d,1230,515,'29 J',G,42,'middle'); label(d,1425,605,'20 J',R,42,'middle'); note(d,'机械能减少 20 J，与克服摩擦所做的功相同'); break;
    }
    case 18: {
      panel(d,65,215,700,725,'压缩弹簧：储存势能'); panel(d,835,215,700,725,'恢复原长：获得动能'); for(const x of [160,930]){d.line(x,440,x,820,{color:M,width:8});d.line(x,820,x+550,820,{color:M});} spring(d,160,405,660); block(d,405,590,175,145,'0.50 kg'); spring(d,930,1200,660); block(d,1350,590,150,145,'m'); vector(d,1310,450,1505,450,'2.0 m/s',G,1405,385); label(d,420,375,'k = 200 N/m',C,44,'middle'); label(d,420,910,'压缩量 0.10 m',G,42,'middle'); label(d,1180,910,'弹性势能 1.0 J → 动能',W,40,'middle'); note(d,'水平面光滑，弹簧的势能全部转化为物块动能'); break;
    }
    case 20: {
      d.line(170,800,1460,800,{color:M,width:6}); d.line(200,420,200,800,{color:M,width:8}); spring(d,200,505,660); block(d,505,585,190,145,'0.50 kg'); block(d,1170,585,190,145,'m',G); vector(d,800,480,1390,480,'离开弹簧 v ≈ 1.79 m/s',G); vector(d,960,705,730,705,'摩擦',R,845,650); d.line(710,810,1170,810,{color:R,width:10,dash:'16 16'}); label(d,465,345,'初弹性势能 1.0 J',C,44,'middle'); label(d,1040,905,'耗散 0.20 J；末动能 0.80 J',W,42,'middle'); note(d,'摩擦功降低末动能，但总能量仍可审计'); break;
    }
    case 21: {
      panel(d,70,225,1460,690,'同样平均制动力的两次制动'); car(d,310,535,C,230); car(d,310,820,G,230); vector(d,440,460,720,460,'初速 v',C); vector(d,440,745,990,745,'初速 2v',G); vector(d,500,620,730,620,'s',C); vector(d,500,900,1420,900,'4s',G); d.line(735,515,735,650,{color:C,dash:'10 10'}); d.line(1420,775,1420,950,{color:G,dash:'10 10'}); note(d,'速度加倍 → 初动能变为 4 倍 → 制动距离变为 4 倍'); break;
    }
    case 23: {
      panel(d,60,220,470,725,'力沿路程做功'); panel(d,565,220,470,725,'总功改变动能'); panel(d,1070,220,470,725,'摩擦耗散机械能'); block(d,190,635,135,100,'m'); vector(d,320,585,485,450,'F',C); vector(d,190,795,440,795,'Δr',G); d.circle(710,630,50,{stroke:C}); vector(d,770,630,980,630,'v',G); label(d,795,820,'K 增加',G,40,'middle'); rampMini(d,1155,840,280,220); label(d,1280,905,'U → K + 内能',R,38,'middle'); note(d,'功、动能和机械能关系可在同一物理过程里检验'); break;
    }
  }
}
function rampMini(d,x,y,w,h){d.path(`M ${x} ${y} L ${x+w} ${y} L ${x+w} ${y-h} Z`,{fill:P.panel,stroke:M});d.circle(x+w-30,y-h+20,20,{stroke:C});d.arrow(x+w-45,y-h+55,x+50,y-35,{color:G});}

function lesson6(d,slide){
  switch(slide){
    case 3:{wheel(d,760,625,270);point(d,1030,625,'A',G);point(d,895,625,'B',R);arcArrow(d,760,625,310,-5,-70,C);label(d,1090,325,'共同角位移 θ',C);vector(d,1030,625,1030,350,'v_A',G,1140,460);vector(d,895,625,895,490,'v_B',R,950,535);label(d,450,960,'同一角速度',W,44,'middle');label(d,990,960,'v = ωr',W,44,'middle');note(d,'刚体各点的角运动相同，线量随离轴距离改变');break;}
    case 5:{point(d,365,780,'转轴 O',W);d.line(365,780,1220,480,{color:M,width:10});vector(d,900,593,900,300,'F',C,975,350);vector(d,365,780,900,593,'r',G,665,610);d.line(900,300,900,875,{color:C,width:3,dash:'12 12'});d.line(365,780,900,780,{color:R,width:4,dash:'12 12'});label(d,650,865,'垂直力臂',R,44,'middle');arcArrow(d,365,780,150,-20,-90,G);d.path('M 900 503 A 90 90 0 0 1 985 563',{stroke:G,width:4});label(d,1010,485,'θ',G);label(d,1150,960,'M = rF sinθ',W,48,'middle');note(d,'力臂是转轴到力的作用线的垂直距离');break;}
    case 6:{panel(d,70,220,700,720,'质量靠近轴');panel(d,835,220,700,720,'相同质量远离轴');[420,1180].forEach((cx,i)=>{d.line(cx,335,cx,880,{color:M,dash:'12 12'});d.line(cx-255,610,cx+255,610,{color:C,width:8});const rr=i?230:85;for(const s of[-1,1])d.circle(cx+s*rr,610,40,{fill:G,stroke:G});vector(d,cx,745,cx+rr,745,'r',C);label(d,cx,865,i?'I 较大':'I 较小',G,46,'middle');});note(d,'每个质量元贡献 dm·r²，r 为到转轴的垂直距离');break;}
    case 8:{panel(d,65,220,700,725,'圆环');panel(d,835,220,700,725,'均匀圆盘');d.circle(415,585,200,{stroke:C,width:32});point(d,415,585,'O',W);d.circle(1180,585,200,{fill:P.panel,stroke:C,width:7});for(let r=50;r<200;r+=50)d.circle(1180,585,r,{stroke:M,width:2,dash:'8 10'});point(d,1180,585,'O',W);vector(d,415,585,615,585,'R',G,515,540);vector(d,1180,585,1380,585,'R',G,1280,540);label(d,415,855,'I = MR²',C,46,'middle');label(d,1180,855,'I = ½MR²',C,46,'middle');note(d,'同质量同半径：圆环的质量更远离轴，I 更大');break;}
    case 10:{panel(d,75,220,670,715,'切向力矩使轮转动');panel(d,845,220,680,715,'M–θ 曲线下面积');wheel(d,405,600,180);vector(d,585,600,585,355,'F',C,630,340);arcArrow(d,405,600,225,20,-60,G);const g=graph(d,955,825,460,390,0,4,0,3,'θ','M');fillPoly(d,[[g.x(0),g.y(0)],[g.x(0),g.y(2)],[g.x(4),g.y(2)],[g.x(4),g.y(0)]],G);curve(d,g,()=>2,0,4,G);label(d,1200,745,'面积 = 转动功',G,38,'middle');note(d,'力矩做功等于转动动能的增量');break;}
    case 12:{d.line(275,600,1340,600,{color:C,width:34});const c=807.5;d.line(c,290,c,920,{color:G,width:5,dash:'12 10'});d.line(275,290,275,920,{color:R,width:5,dash:'12 10'});label(d,c,245,'中心轴 C',G,44,'middle');label(d,275,245,'端点轴 O',R,44,'middle');vector(d,275,825,c,825,'d = L/2',M);label(d,1110,435,'均匀细杆 M、L',C,44,'middle');label(d,1040,965,'I_O = I_C + Md² = ML²/3',W,42,'middle');note(d,'平行轴定理的中心轴必须通过质心');break;}
    case 14:{wheel(d,790,620,250);arcArrow(d,790,620,310,15,-80,G);vector(d,1040,620,1040,345,'切向力',C,1230,450);label(d,330,305,'M = 4.0 kg',W);label(d,325,390,'R = 0.50 m',W);label(d,1225,650,'力矩 2.0 N·m',G,40,'middle');label(d,790,960,'t = 3.0 s；由静止开始',W,44,'middle');note(d,'I = 0.50 kg·m²；α = 4.0 rad/s²');break;}
    case 15:{panel(d,75,220,680,715,'几何给出惯量');panel(d,845,220,680,715,'角速度随时间增加');wheel(d,415,585,190);label(d,415,865,'I = ½MR² = 0.50',C,40,'middle');const g=graph(d,970,815,430,390,0,3,0,12,'t / s','ω / (rad/s)');curve(d,g,t=>4*t,0,3,G);tick(d,g,'x',3,'3',815);tick(d,g,'y',12,'12',970);label(d,1170,470,['α = 4.0','rad/s²'],G,42,'middle');note(d,'末角速度 12 rad/s；转动动能 36 J');break;}
    case 18:{pulley(d,800,405,'3 kg','2 kg',true,true);label(d,280,280,'R = 0.20 m',W);label(d,1170,310,'I = 0.10 kg·m²',W,42,'middle');label(d,415,440,'T₁ > T₂',G,44,'middle');note(d,'a ≈ 1.31 m/s²；张力差提供滑轮所需力矩');break;}
    case 20:{pulley(d,800,405,'3 kg','2 kg',true,false);label(d,280,280,'忽略滑轮惯量',W);label(d,1200,310,'T₁ = T₂',G,48,'middle');note(d,'a = 1.96 m/s²；去掉转动惯量后加速度增大');break;}
    case 21:{wheel(d,670,605,265);d.circle(670,605,220,{stroke:C,width:20});arcArrow(d,670,605,315,15,-105,G);label(d,1250,380,'储能随 I 增大',C,44,'middle');label(d,1250,495,'储能随 ω² 增大',G,44,'middle');d.line(400,920,950,920,{color:M,width:10});d.line(550,920,550,885,{color:M,width:10});d.line(790,920,790,885,{color:M,width:10});label(d,1240,730,'K = ½Iω²',W,54,'middle');note(d,'飞轮把机械能储存在高速转动中');break;}
    case 23:{panel(d,60,220,470,725,'角运动');panel(d,565,220,470,725,'力矩与惯量');panel(d,1070,220,470,725,'转动能量');wheel(d,295,625,140);arcArrow(d,295,625,180,15,-80,G);label(d,295,885,'θ → ω → α',W,42,'middle');wheel(d,800,625,140);vector(d,940,625,940,400,'F',C,975,345);label(d,800,885,'M = Iα',W,44,'middle');wheel(d,1305,625,140);arcArrow(d,1305,625,180,10,-100,G);label(d,1305,885,'K = ½Iω²',W,42,'middle');note(d,'所有力矩、惯量与角量必须对应同一根轴');break;}
  }
}

function lesson7(d,slide){
  switch(slide){
    case 3:{axes(d,350,850,1000,550);point(d,350,850);point(d,1010,575);label(d,1050,635,'m',C);vector(d,350,850,1010,575,'r',M,650,680);vector(d,1010,575,1210,290,'p = mv',C,1300,270);d.circle(590,365,55,{stroke:G,width:5});d.circle(590,365,10,{fill:G,stroke:G});label(d,690,375,'L = r × p',G,42);label(d,690,440,'垂直纸面向外',G,42);note(d,'俯视平面运动；⊙ 表示矢量指向观察者');break;}
    case 5:{wheel(d,680,625,230);vector(d,910,625,910,340,'切向外力',C,1170,400);arcArrow(d,680,625,300,0,-90,G);label(d,410,270,'合外力矩 M',C);label(d,1175,680,'L 随时间改变',G,44,'middle');d.circle(1190,800,43,{stroke:G});d.circle(1190,800,9,{fill:G,stroke:G});note(d,'力矩的时间累积是角冲量：∫M dt = ΔL');break;}
    case 6:{const g=graph(d,250,815,1080,475,0,5,-2,4,'t','M');const z=g.y(0);d.line(250,z,1330,z,{color:M,width:4});fillPoly(d,[[g.x(0),z],[g.x(0),g.y(3)],[g.x(2),g.y(3)],[g.x(2),z]],C);fillPoly(d,[[g.x(2),z],[g.x(2),g.y(-1)],[g.x(5),g.y(-1)],[g.x(5),z]],R);d.polyline([[g.x(0),g.y(3)],[g.x(2),g.y(3)],[g.x(2),g.y(-1)],[g.x(5),g.y(-1)]],{stroke:G,width:6});label(d,500,415,'正面积：L 增加',C,42,'middle');label(d,1000,910,'负面积：L 减少',R,42,'middle');note(d,'角冲量由力矩图像的有向面积给出');break;}
    case 8:{point(d,330,820,'O');point(d,1000,580);label(d,1000,665,'m',C,44,'middle');vector(d,330,820,1000,580,'r',M,650,660);vector(d,1000,580,1200,330,'p',C,1100,310);vector(d,1000,580,1320,290,'外力 F',G,1370,245);vector(d,1000,580,1375,446,'径向分量',R,1280,630);d.circle(600,360,55,{stroke:G});d.circle(600,360,10,{fill:G,stroke:G});label(d,700,370,'r × F',G,42);label(d,700,435,'改变角动量',G,42);note(d,'通过参考点的径向力分量不产生力矩');break;}
    case 10:{panel(d,70,220,710,720,'选轴、系统和正方向');panel(d,835,220,700,720,'由角冲量确定末态');wheel(d,420,610,200);arcArrow(d,420,610,250,0,-85,C);label(d,420,855,'逆时针为正',C,42,'middle');const g=graph(d,945,810,480,400,0,4,0,3,'t','M');fillPoly(d,[[g.x(0),g.y(0)],[g.x(0),g.y(2)],[g.x(4),g.y(2)],[g.x(4),g.y(0)]],G);curve(d,g,()=>2,0,4,G);label(d,1190,730,'ΔL',G,48,'middle');note(d,'初角动量加角冲量得到末角动量，再除以 I 求角速度');break;}
    case 12:{const g=graph(d,260,820,1060,530,0,5,-2,4,'t / s','M / (N·m)');const z=g.y(0);d.line(260,z,1320,z,{color:M});fillPoly(d,[[g.x(0),z],[g.x(0),g.y(4)],[g.x(2),g.y(4)],[g.x(2),z]],C);fillPoly(d,[[g.x(2),z],[g.x(2),g.y(-1)],[g.x(5),g.y(-1)],[g.x(5),z]],R);d.polyline([[g.x(0),g.y(4)],[g.x(2),g.y(4)],[g.x(2),g.y(-1)],[g.x(5),g.y(-1)]],{stroke:G,width:6});tick(d,g,'x',2,'2',820);tick(d,g,'x',5,'5',820);tick(d,g,'y',4,'4',260);tick(d,g,'y',-1,'−1',260);label(d,485,500,'+8',C,52,'middle');label(d,1010,755,'−3',R,52,'middle');note(d,'净角冲量 5 N·m·s；末角动量 2 + 5 = 7 kg·m²/s');break;}
    case 14:{wheel(d,715,625,250);arcArrow(d,715,625,310,15,-90,C);d.rect(970,555,85,140,{fill:P.panel,stroke:R,width:5,rx:10});vector(d,965,625,965,865,'制动力',R,1190,830);label(d,350,270,'I = 2.0 kg·m²',W);label(d,1160,380,'ω₀ = 6.0 rad/s',C,42,'middle');label(d,1175,530,'力矩 −3.0 N·m',R,42,'middle');note(d,'作用 2.0 s 后 ω = 3.0 rad/s，仍保持原方向');break;}
    case 15:{const g=graph(d,260,840,1060,520,0,4,0,12,'t / s','L / (kg·m²/s)');curve(d,g,t=>12-3*t,0,4,C);point(d,g.x(2),g.y(6),'2 s 后：L = 6',G);tick(d,g,'x',2,'2',840);tick(d,g,'y',12,'12',260);tick(d,g,'y',6,'6',260);label(d,820,270,'负力矩使正角动量逐渐减小',W,44,'middle');note(d,'在本例的 2 s 时段内尚未发生方向反转');break;}
    case 18:{panel(d,65,220,725,720,'短时外力矩');panel(d,845,220,690,720,'冲击后的运动');const g=graph(d,180,825,480,430,0,.1,0,12,'t / s','M / (N·m)');fillPoly(d,[[g.x(0),g.y(0)],[g.x(0),g.y(12)],[g.x(.1),g.y(12)],[g.x(.1),g.y(0)]],G);curve(d,g,()=>12,0,.1,G);label(d,430,730,'1.2 N·m·s',G,42,'middle');tick(d,g,'x',.1,'0.10',825);wheel(d,1190,580,185);arcArrow(d,1190,580,230,10,-100,C);label(d,1190,865,'ω = 1.5 rad/s',C,44,'middle');note(d,'I = 0.80 kg·m²；初静止，角冲量全部成为末角动量');break;}
    case 20:{const g=graph(d,260,840,1070,520,0,3,-1,2,'t / s','ω / (rad/s)');const z=g.y(0);d.line(260,z,1330,z,{color:M});curve(d,g,t=>2-t,0,3,C);point(d,g.x(2),g.y(0),'停止',G);point(d,g.x(3),g.y(-1),'',R);label(d,1120,885,'反向 −1 rad/s',R,44,'middle');tick(d,g,'x',2,'2',840);tick(d,g,'x',3,'3',840);tick(d,g,'y',2,'2',260);label(d,900,255,'恒力矩 −1 N·m；I = 1 kg·m²',W,42,'middle');note(d,'负角速度表示方向反转，不表示速率为负');break;}
    case 21:{panel(d,70,220,700,715,'制动器：持续反向力矩');panel(d,835,220,700,715,'冲击扳手：短时大力矩');wheel(d,420,595,185);d.rect(610,520,60,155,{fill:P.panel,stroke:R,width:5});vector(d,605,595,605,810,'制动力',R,525,860);arcArrow(d,420,595,240,20,-80,C);d.line(1030,735,1320,430,{color:C,width:32});d.circle(1040,725,75,{stroke:G,width:12});d.path('M 1350 330 L 1420 390 L 1370 445 L 1300 385 Z',{fill:P.panel,stroke:C});vector(d,1370,450,1450,560,'冲击 F',G,1310,645);label(d,1170,865,'转轴附近的螺母',M,38,'middle');note(d,'工程系统通过力矩的时间历程控制角动量变化');break;}
    case 23:{panel(d,60,220,470,725,'状态：角动量');panel(d,565,220,470,725,'原因：外力矩');panel(d,1070,220,470,725,'过程：角冲量');wheel(d,295,600,145);arcArrow(d,295,600,180,0,-85,C);label(d,295,865,'L = Iω',C,44,'middle');wheel(d,800,600,145);vector(d,945,600,945,385,'F',G,985,355);label(d,800,865,'M = dL/dt',G,40,'middle');const g=graph(d,1160,790,275,320,0,3,0,2,'t','M');fillPoly(d,[[g.x(0),g.y(0)],[g.x(0),g.y(1.4)],[g.x(3),g.y(1.4)],[g.x(3),g.y(0)]],R);curve(d,g,()=>1.4,0,3,R);label(d,1305,885,'面积 = ΔL',R,40,'middle');note(d,'同一转轴的状态、原因和过程量构成完整描述');break;}
  }
}

function lesson8(d,slide){
  switch(slide){
    case 3:{turntable(d,450,700,true,'外力矩近似为零','初态 L',C);turntable(d,1180,700,false,'内部质量重新分布','末态 L 相同',G);d.arrow(760,515,890,515,{color:M});note(d,'轴承支持力可存在，但对竖直轴的外力矩近似为零');break;}
    case 5:{turntable(d,450,710,true,'I 大','ω 小',C);turntable(d,1180,710,false,'I 小','ω 大',G);d.arrow(760,450,890,450,{color:M});note(d,'质量靠轴时 I 减小；Iω 保持不变');break;}
    case 6:{panel(d,70,220,700,720,'伸臂：质量离轴远');panel(d,835,220,700,720,'收臂：人体内部做功');turntable(d,420,690,true,'转动动能较小','慢转',C);turntable(d,1180,690,false,'转动动能较大','快转',G);vector(d,940,440,1110,440,'内力',R,1025,390);vector(d,1420,440,1250,440,'内力',R,1335,390);note(d,'角动量守恒时，内部做功仍可改变转动动能');break;}
    case 8:{const g=graph(d,265,840,1060,530,1,6,0,4,'转动惯量 I','转动动能 K');curve(d,g,i=>4/i,1,6,C);point(d,g.x(1.5),g.y(4/1.5),'收臂',G);point(d,g.x(4.5),g.y(4/4.5),'伸臂',C);vector(d,g.x(4.5),g.y(4/4.5),g.x(1.5),g.y(4/1.5),'',G);label(d,655,320,'固定角动量',W,44,'middle');label(d,1080,320,'K = L²/(2I)',W,44,'middle');note(d,'固定角动量时，惯量越小，转动动能越大');break;}
    case 10:{turntable(d,440,700,true,'初态：I₁','ω₁',C);turntable(d,1180,700,false,'末态：I₂','ω₂',G);d.ellipse(810,655,730,315,{stroke:M,width:3,dash:'16 12'});label(d,800,230,'完整系统：人 + 转台 + 手持物',W,44,'middle');note(d,'先计算同轴初末惯量，再列 I₁ω₁ = I₂ω₂');break;}
    case 12:{panel(d,60,220,715,725,'初态：r₁ = 0.60 m');panel(d,835,220,700,725,'缩短绳长：r₂ = 0.30 m');for(const [cx,r,c,t] of[[420,225,C,'ω₁ = 2.0 rad/s'],[1180,112.5,G,'ω₂ = 8.0 rad/s']]){d.circle(cx,600,r,{stroke:M,dash:'12 12'});point(d,cx,600,'',W);label(d,cx,700,'孔',W,44,'middle');d.line(cx,600,cx+r,600,{color:c,width:6});d.circle(cx+r,600,28,{fill:c,stroke:c});vector(d,cx+r,600,cx+30,600,'T',R,cx+r/2,565);arcArrow(d,cx,600,r+50,10,-80,c);label(d,cx,860,t,c,42,'middle');}note(d,'绳的拉力通过轴：L = mr²ω 守恒');break;}
    case 14:{turntable(d,450,715,true,'r₁ = 1.5 m','ω₁ = 1.0 rad/s',C);turntable(d,1180,715,false,'r₂ = 0.5 m','ω₂ ≈ 1.89 rad/s',G);label(d,800,245,'固定部分 I₀ = 4.0；每个手持物 1.0 kg',W,42,'middle');note(d,'I₁ = 8.5，I₂ = 4.5 kg·m²；角动量 8.5 不变');break;}
    case 15:{turntable(d,800,740,true,'系统：人、台、两物体','对竖直轴取矩',C);d.ellipse(800,675,520,315,{stroke:M,width:4,dash:'15 12'});d.line(800,190,800,970,{color:G,width:4,dash:'12 12'});label(d,930,325,'竖直转轴',G);label(d,1260,655,'外力矩 ≈ 0',W,42,'middle');label(d,350,270,'两侧内力可改变 r',R,40);note(d,'相互作用物体必须全部包含在系统内');break;}
    case 18:{d.circle(770,640,270,{fill:P.panel,stroke:C,width:6});point(d,770,640,'轴 O',W);arcArrow(d,770,640,315,20,-75,C);d.line(770,640,1040,640,{color:M,dash:'12 10'});person(d,1250,780,W,1.2);vector(d,1090,645,1090,350,'切向 v = 1.0 m/s',G,1190,285);label(d,475,305,'转台 I = 4.0 kg·m²',C,42,'middle');label(d,450,870,'ω₀ = 2.0 rad/s',C,44,'middle');label(d,1150,945,'人：60 kg；r = 1.0 m',W,40,'middle');note(d,'同向跳上：初 L = 8 + 60；共同 ω ≈ 1.06 rad/s');break;}
    case 20:{panel(d,70,220,700,720,'反向跳上：初态');panel(d,835,220,700,720,'共同末态：方向反转');wheel(d,420,620,200);arcArrow(d,420,620,250,20,-80,C);point(d,620,620,'',G);label(d,685,650,'人',G);vector(d,620,620,620,850,'反向 v',R,470,895);wheel(d,1180,620,200);arcArrow(d,1180,620,250,-80,60,R);label(d,420,325,'L_i = 8 − 60 = −52',W,40,'middle');label(d,1180,895,'ω_f = −0.8125 rad/s',R,42,'middle');note(d,'总角动量为负，粘连后共同转动方向随之反转');break;}
    case 21:{panel(d,70,220,700,720,'内部转子：重新分配');panel(d,835,220,700,720,'外部喷气：产生外力矩');d.rect(275,440,280,320,{fill:P.panel,stroke:C,width:5,rx:20});wheel(d,415,600,90,G);arcArrow(d,415,600,125,20,-80,G);arcArrow(d,415,600,230,-90,30,C);label(d,420,865,'卫星 + 转子总 L 不变',W,38,'middle');d.rect(1075,440,260,320,{fill:P.panel,stroke:C,width:5,rx:20});d.path('M 1075 470 L 990 430 L 990 535 Z',{fill:P.panel,stroke:G});for(let i=0;i<4;i++)d.line(970-i*20,470+i*8,880-i*20,440+i*8,{color:R,width:6});arcArrow(d,1200,600,215,-75,20,R);label(d,1180,865,'喷气外力矩改变 L',R,40,'middle');note(d,'守恒条件必须针对所选系统及所选轴检查');break;}
    case 23:{panel(d,60,220,470,725,'条件：外力矩为零');panel(d,565,220,470,725,'关系：Iω 不变');panel(d,1070,220,470,725,'能量：可由内部改变');wheel(d,295,620,145);vector(d,440,620,315,620,'径向力',C,340,560);label(d,295,860,'轴向力矩为零',M,38,'middle');d.line(800,410,800,805,{color:M,dash:'12 10'});d.line(640,610,960,610,{color:C,width:7});d.circle(640,610,25,{fill:G,stroke:G});d.circle(960,610,25,{fill:G,stroke:G});d.arrow(665,730,750,730,{color:R});d.arrow(935,730,850,730,{color:R});label(d,800,860,'r 减小 → ω 增大',W,38,'middle');person(d,1305,805,W,1.3,'tuck');arcArrow(d,1305,720,190,0,-95,G);label(d,1305,910,'内力做功 → K 增加',G,38,'middle');note(d,'角动量守恒与动能守恒是不同的物理条件');break;}
  }
}

const DRAWERS = {1:lesson1,2:lesson2,3:lesson3,4:lesson4,5:lesson5,6:lesson6,7:lesson7,8:lesson8};

export function generate(courseData, visuals) {
  const result = [];
  for (const lesson of courseData.lessons.filter(l => l.no >= 1 && l.no <= 8)) {
    for (const slide of VISUAL_SLIDES) {
      const content = lesson.slides[slide - 1];
      const d = new Diagram(content.title);
      DRAWERS[lesson.no](d, slide);
      const referenceFrame = lesson.no === 1 && slide === 6;
      const svg = referenceFrame ? referenceFrameDiagram() : lesson.no === 4 && slide === 8 ? rocketDiagram() : d.finish();
      result.push({course:'大学物理1',lessonNo:lesson.no,slide,svg,alt:`${content.title}的原绘物理示意图`,caption:referenceFrame ? '两条位矢从各自原点指向同一乘客 A；乘客站定于车厢。' : `${content.title}：方向与条件见图中标注。`,sceneType:'original-scientific-svg'});
    }
  }
  return result;
}

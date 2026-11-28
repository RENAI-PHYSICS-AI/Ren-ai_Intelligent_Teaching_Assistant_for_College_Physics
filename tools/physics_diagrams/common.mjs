// Shared geometry and typography for original, editable scientific figures.
export const P = Object.freeze({
  bg: '#0a1f38', panel: '#103454', cyan: '#20c9d8', gold: '#f4c95d',
  white: '#f7fbff', muted: '#b8c9d9', red: '#ff8e83',
});

export function escapeXml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

const num = value => Number(value).toFixed(2).replace(/\.00$/, '');
const attr = (name, value) => value === undefined || value === '' ? '' : ` ${name}="${escapeXml(value)}"`;
const textWidth = (text, size) => [...String(text)].reduce((sum, char) =>
  sum + (/[^\x00-\xff]/.test(char) ? 0.99 : /[MW@]/.test(char) ? 0.85 : 0.59) * size, 0);

export class Diagram {
  constructor(title, subtitle = '') {
    this.parts = [];
    this.title = title;
    this.rect(0, 0, 1600, 1100, { fill: P.bg, stroke: 'none', width: 0 });
    this.text(72, 87, title, { size: 49, weight: 700, maxWidth: 1456 });
    this.line(72, 126, 1528, 126, { color: P.cyan, width: 3 });
    if (subtitle) this.text(72, 184, subtitle, { size: 36, color: P.muted, maxWidth: 1456 });
  }

  raw(svg) { this.parts.push(svg); return this; }

  text(x, y, text, opts = {}) {
    let { size = 44, color = P.white, anchor = 'start', weight = 400, maxWidth,
      rotate, opacity, family = 'Microsoft YaHei, Noto Sans SC, sans-serif' } = opts;
    const rows = Array.isArray(text) ? text : String(text).split('\n');
    const available = maxWidth ?? (anchor === 'middle' ? Math.min(x - 28, 1572 - x) * 2
      : anchor === 'end' ? x - 28 : 1572 - x);
    const widest = Math.max(...rows.map(row => textWidth(row, size)));
    if (widest > available && available > 0) size = Math.max(30, size * available / widest);
    const transform = rotate === undefined ? '' : ` transform="rotate(${num(rotate)} ${num(x)} ${num(y)})"`;
    this.parts.push(`<text x="${num(x)}" y="${num(y)}" fill="${color}" font-family="${family}" font-size="${num(size)}" font-weight="${weight}" text-anchor="${anchor}"${transform}${attr('opacity', opacity)}${attr('data-label-width', maxWidth)}>${rows.map((row, i) => `<tspan x="${num(x)}" dy="${i ? num(size * 1.35) : 0}">${escapeXml(row)}</tspan>`).join('')}</text>`);
    return this;
  }

  line(x1, y1, x2, y2, opts = {}) {
    const { color = opts.stroke ?? P.muted, width = 5, dash = '', opacity } = opts;
    this.parts.push(`<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${color}" stroke-width="${num(width)}" stroke-linecap="round"${attr('stroke-dasharray', dash)}${attr('opacity', opacity)}/>`);
    return this;
  }

  arrow(x1, y1, x2, y2, opts = {}) {
    const color = opts.color ?? opts.stroke ?? P.cyan;
    const width = opts.width ?? 6;
    const head = opts.head ?? Math.max(20, width * 3.6);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    this.line(x1, y1, x2, y2, { ...opts, color, width });
    const xA = x2 - head * Math.cos(angle - Math.PI / 7);
    const yA = y2 - head * Math.sin(angle - Math.PI / 7);
    const xB = x2 - head * Math.cos(angle + Math.PI / 7);
    const yB = y2 - head * Math.sin(angle + Math.PI / 7);
    return this.path(`M${num(x2)},${num(y2)} L${num(xA)},${num(yA)} L${num(xB)},${num(yB)} Z`, { fill: color, stroke: color, width: 1 });
  }

  rect(x, y, w, h, opts = {}) {
    const { fill = P.panel, stroke = opts.color ?? P.cyan, width = 4, rx = 0, opacity, rotate } = opts;
    const transform = rotate === undefined ? '' : ` transform="rotate(${num(rotate)} ${num(x + w / 2)} ${num(y + h / 2)})"`;
    this.parts.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${num(rx)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}"${transform}${attr('opacity', opacity)}/>`);
    return this;
  }

  circle(cx, cy, r, opts = {}) {
    const { fill = 'none', stroke = opts.color ?? P.cyan, width = 4, dash = '', opacity } = opts;
    this.parts.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}"${attr('stroke-dasharray', dash)}${attr('opacity', opacity)}/>`);
    return this;
  }

  ellipse(cx, cy, rx, ry, opts = {}) {
    const { fill = 'none', stroke = opts.color ?? P.cyan, width = 4, dash = '', opacity, rotate } = opts;
    const transform = rotate === undefined ? '' : ` transform="rotate(${num(rotate)} ${num(cx)} ${num(cy)})"`;
    this.parts.push(`<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}"${transform}${attr('stroke-dasharray', dash)}${attr('opacity', opacity)}/>`);
    return this;
  }

  path(d, opts = {}) {
    const { fill = 'none', stroke = opts.color ?? P.cyan, width = 5, dash = '', opacity } = opts;
    this.parts.push(`<path d="${escapeXml(d)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}" stroke-linejoin="round" stroke-linecap="round"${attr('stroke-dasharray', dash)}${attr('opacity', opacity)}/>`);
    return this;
  }

  polyline(points, opts = {}) {
    const list = Array.isArray(points) ? points.map(p => Array.isArray(p) ? `${num(p[0])},${num(p[1])}` : `${num(p.x)},${num(p.y)}`).join(' ') : points;
    const { fill = 'none', stroke = opts.color ?? P.cyan, width = 5, dash = '', opacity } = opts;
    this.parts.push(`<polyline points="${list}" fill="${fill}" stroke="${stroke}" stroke-width="${num(width)}" stroke-linejoin="round" stroke-linecap="round"${attr('stroke-dasharray', dash)}${attr('opacity', opacity)}/>`);
    return this;
  }

  finish() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1100" viewBox="0 0 1600 1100" role="img"><title>${escapeXml(this.title)}</title>${this.parts.join('\n')}</svg>\n`;
  }
}

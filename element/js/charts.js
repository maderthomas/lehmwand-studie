// Small SVG charts, redrawn at the real width of their box.
import { N, T, $ } from './util.js';

export function ticks(a, b, n = 5) { const s = (b - a) / n, p = 10 ** Math.floor(Math.log10(s)), q = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= s * .8), out = []; for (let v = Math.ceil(a / q - 1e-9) * q; v <= b + 1e-9; v += q) out.push(+v.toFixed(8)); return out; }
export const digits = t => { const s = t.length > 1 ? Math.abs(t[1] - t[0]) : 1; return s >= 1 && t.every(v => Math.abs(v - Math.round(v)) < 1e-9) ? 0 : s >= .1 && t.every(v => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6) ? 1 : s >= .0099 && t.every(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6) ? 2 : 3; };
export function onSize(svg, fn) { const ro = new ResizeObserver(() => { if (svg.clientWidth) fn(svg.clientWidth); }); ro.observe(svg); return ro; }

export function lineChart(svg, { series, xl, x0, x1, y0, y1, xt }) {
  const hi = y1 ?? Math.max(...series.flatMap(s => s.y)) * 1.12; let X = () => 0, cur = null; const H = +svg.getAttribute('height');
  const near = (s, h) => { let k = 0; while (k < s.x.length - 2 && s.x[k + 1] <= h) k++; const f = Math.max(0, Math.min(1, (h - s.x[k]) / (s.x[k + 1] - s.x[k]))); return s.y[k] * (1 - f) + s.y[k + 1] * f; };
  let Y = () => 0, pos = x0;
  const cursor = h => { pos = h; if (!cur) return; cur.setAttribute('transform', `translate(${X(h)} 0)`); series.forEach((s, i) => cur.children[i + 1].setAttribute('cy', Y(near(s, h)))); };
  onSize(svg, w => {
    const L = 40, R = 14, t = 14, b = H - 40, yt = ticks(y0, hi, 4), d = digits(yt); X = v => L + (v - x0) / (x1 - x0) * (w - L - R); Y = v => b - (v - y0) / (hi - y0) * (b - t); svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
    svg.innerHTML = yt.map(v => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text class="m" x="${L - 8}" y="${Y(v) + 5}" text-anchor="end" font-size="14">${N(v, d, true)}</text>`).join('')
      + (xt || ticks(x0, x1, 6)).map(v => `<text class="m" x="${X(v)}" y="${b + 20}" text-anchor="${v === x0 ? 'start' : v >= x1 - 1e-6 ? 'end' : 'middle'}" font-size="14">${N(v, 0, true)}</text>`).join('')
      + `<text class="m" x="${w - R}" y="${H - 4}" text-anchor="end" font-size="14">${T(xl[0], xl[1], true)}</text>`
      + series.map(s => `<path fill="none" stroke="${s.c}" stroke-width="3" stroke-linejoin="round" d="M${s.x.map((v, i) => X(v).toFixed(1) + ' ' + Y(s.y[i]).toFixed(1)).join('L')}"/>`).join('')
      + series.map((s, i) => { const v = near(s, x0 + .8 * (x1 - x0)), up = series.every(o => o === s || near(o, x0 + .8 * (x1 - x0)) <= v); return `<text x="${X(x0 + .98 * (x1 - x0))}" y="${Y(v) + (up ? -12 : 24)}" text-anchor="end" font-size="15" font-weight="650" style="fill:${s.c}">${s.label}</text>`; }).join('')
      + `<g><line y1="${t}" y2="${b}" stroke="var(--ink)" stroke-width="1.5"/>${series.map(s => `<circle r="5.5" fill="${s.c}" stroke="var(--bg)" stroke-width="2"/>`).join('')}</g>`;
    cur = svg.lastElementChild; cursor(pos);
  });
  return { cursor };
}

// horizontal bars as HTML rows: [{label, value, text, cls}]
export const bars = (rows, max, mark) => `<div class="bars" ${mark ? `style="--mark:${mark / max * 100}%"` : ''}>${rows.map(r => `<div class="bar ${r.cls || ''}"><span>${r.label}</span><i><b style="width:${Math.max(.4, Math.min(100, r.value / max * 100))}%;margin-left:${(r.from || 0) / max * 100}%"></b></i><em>${r.text}</em></div>`).join('')}</div>`;

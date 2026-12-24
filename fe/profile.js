// Profile through the wall, drawn on the cut itself: an SVG that follows the camera. The mesh is extruded, so the line runs through one column of elements and the values are the finite element interpolation.
import { esc, nf, MATC, MATN } from './util.js?v=244da236';
import { psat } from './viewer.js?v=244da236';
const SOLID = ['steel', 'basalt'], H = .15, S1 = 'var(--s1)', S2 = 'var(--s2)';
export const CQ = { T: ['Temperatur', '°C', 1], rh: ['Feuchte', '%', 1], p: ['Dampfdruck', 'Pa', 0], q: ['Wärmestrom', 'W/m²', 1], g: ['Feuchtestrom', 'g/m² am Tag', 1] };
const nice = x => { const e = 10 ** Math.floor(Math.log10(x)), r = x / e; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * e; };
/* plane element that contains (x, y) and the local coordinates there */
function locate(m, x, y) {
  const { xy, quads } = m.a; let best = 0, bd = 1e9;
  for (let j = 0; j < m.nq; j++) { let inside = true, cx = 0, cy = 0; for (let c = 0; c < 4; c++) { const a = quads[4 * j + c], b = quads[4 * j + (c + 1) % 4]; cx += xy[2 * a] / 4; cy += xy[2 * a + 1] / 4; if ((xy[2 * b] - xy[2 * a]) * (y - xy[2 * a + 1]) - (xy[2 * b + 1] - xy[2 * a + 1]) * (x - xy[2 * a]) < -1e-9) inside = false; } const d = inside ? -1 : Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = j; if (inside) break; } }
  const Q = [0, 1, 2, 3].map(c => quads[4 * best + c]), X = Q.map(n => xy[2 * n]), Y = Q.map(n => xy[2 * n + 1]); let u = .5, v = .5;
  for (let i = 0; i < 12; i++) { const N = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], f = N.reduce((s, n, c) => s + n * X[c], 0) - x, g = N.reduce((s, n, c) => s + n * Y[c], 0) - y, a = (1 - v) * (X[1] - X[0]) + v * (X[2] - X[3]), b = (1 - u) * (X[3] - X[0]) + u * (X[2] - X[1]), c = (1 - v) * (Y[1] - Y[0]) + v * (Y[2] - Y[3]), d = (1 - u) * (Y[3] - Y[0]) + u * (Y[2] - Y[1]), D = a * d - b * c; u -= (f * d - g * b) / D; v -= (g * a - f * c) / D; }
  u = Math.max(0, Math.min(1, u)); v = Math.max(0, Math.min(1, v)); return { j: best, Q, N: [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v] };
}
/* first point of the visible body at height y, seen from the cut side; null if nothing is there */
export function surface(m, cx, cy, y) {
  const { xy, quads } = m.a; let r = null;
  for (let j = 0; j < m.nq; j++) { if (m.cen[3 * j] <= cx || m.cen[3 * j + 1] >= cy) continue; for (let c = 0; c < 4; c++) { const a = quads[4 * j + c], b = quads[4 * j + (c + 1) % 4], ya = xy[2 * a + 1], yb = xy[2 * b + 1]; if ((ya - y) * (yb - y) > 0) continue; const x = ya === yb ? Math.min(xy[2 * a], xy[2 * b]) : xy[2 * a] + (y - ya) / (yb - ya) * (xy[2 * b] - xy[2 * a]); if (r === null || x < r) r = x; } }
  return r;
}
export function column(m, x, y) {
  const { j, Q, N } = locate(m, x, y), z = Array.from(m.a.z), at = A => A && z.map((_, k) => N.reduce((s, n, c) => s + n * A[Q[c] + k * m.n2], 0)), el = A => A && z.slice(1).map((_, k) => -A[3 * (j + k * m.nq) + 2]), mat = z.slice(1).map((_, k) => m.legend[m.mat[j + k * m.nq]]), L = [];
  mat.forEach((k, i) => { const q = L.at(-1); if (q?.k === k) q.b = z[i + 1]; else L.push({ k, a: z[i], b: z[i + 1] }); });
  const T = at(m.a.T), rh = at(m.a.rh), sd = at(m.a.drh), dT = at(m.a.dT); return { x, y, z, mat, L, T, rh, Ta: T.map((t, i) => t + dT[i]), rha: rh?.map((f, i) => f + sd[i]), ps: rh && T.map(psat), p: rh?.map((f, i) => f / 100 * psat(T[i])), q: el(m.q), g: el(m.g), qm: m.qm, gm: m.gm };
}
const step = q => q === 'q' || q === 'g', dead = (c, q, i) => (q === 'rh' || q === 'p') && SOLID.includes(c.mat[i]);
export function value(c, q, z) { let i = 0; while (i < c.mat.length - 1 && z > c.z[i + 1]) i++; if (dead(c, q, i)) return null; if (step(q)) return c[q][i]; const t = (z - c.z[i]) / (c.z[i + 1] - c.z[i]); return c[q][i] * (1 - t) + c[q][i + 1] * t; }
function range(cs, q) {
  if (q === 'T') return [-5, 20, 5]; const v = cs.flatMap(c => (c[q] ?? []).filter((_, i) => step(q) || !dead(c, q, Math.min(i, c.mat.length - 1))).concat(q === 'p' ? c.ps : step(q) ? [c[q + 'm']] : [])).filter(x => x != null); const hi = Math.max(...v), lo = Math.min(...v);
  if (q === 'rh') return [40, Math.max(120, Math.ceil(hi / 20) * 20), 20]; const s = nice((hi * 1.08 - Math.min(0, lo)) / 4.2); return [lo < -.02 * hi ? Math.floor(lo / s) * s : 0, Math.ceil(hi * 1.02 / s) * s, s];
}
export const text = (c, q, z) => { const v = value(c, q, z), k = c.L.find(l => z <= l.b + 1e-9)?.k; return v === null ? `${nf(z * 1000)} mm: ${MATN[k] ?? k}, dampfdicht` : `${nf(z * 1000)} mm: ${nf(v, CQ[q][2])} ${CQ[q][1]}`; };
export class Profile {
  constructor(view) { this.v = view; const s = this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'prof'); s.setAttribute('role', 'img'); view.host.append(s); this.on = true; this.cur = null; view.after = () => this.draw(); }
  set(c, q, old) { this.c = c; this.q = c.rh || q === 'T' || q === 'q' ? q : 'T'; this.old = old; this.v.draw(); }
  P(z, t) { return this.v.project(this.c.x - .002, this.c.y + H * t, z); }
  inside(e) { if (!this.on || !this.c) return null; const b = this.v.host.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, W = this.c.z.at(-1), A = this.P(0, 0), B = this.P(W, 0), C = this.P(0, 1), ux = B[0] - A[0], uy = B[1] - A[1], vx = C[0] - A[0], vy = C[1] - A[1], D = ux * vy - uy * vx; if (Math.abs(D) < 400) return null; const s = ((x - A[0]) * vy - (y - A[1]) * vx) / D, t = (ux * (y - A[1]) - uy * (x - A[0])) / D; return { s, t, z: Math.max(0, Math.min(1, s)) * W }; }
  hit(e) { const h = this.inside(e); if (!h || !this.v.drag && (h.s < 0 || h.s > 1 || h.t < 0 || h.t > 1)) return false; this.cur = h.z; this.v.draw(); this.onread?.(h.z); return true; }
  draw() {
    const { c, q, svg } = this; if (!this.on || !c || !this.v.m) { svg.innerHTML = ''; return; } const W = c.z.at(-1), old = this.old, [lo, hi, st] = range(old?.[q] ? [c, old] : [c], q), Y = v => (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo), f = a => a.map(x => x.toFixed(1)).join(' '), pt = (z, v) => f(this.P(z, Y(v))), poly = (a, x) => `<polygon points="${a.map(p => f(this.P(...p))).join(' ')}" ${x}/>`, ln = (a, b, x) => { const p = this.P(...a), r = this.P(...b); return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${r[0].toFixed(1)}" y2="${r[1].toFixed(1)}" ${x}/>`; };
    const wide = Math.hypot(this.P(W, 0)[0] - this.P(0, 0)[0], this.P(W, 0)[1] - this.P(0, 0)[1]), big = wide > 170, left = this.P(W, 0)[0] < this.P(0, 0)[0], tx = (p, s, an, x = '') => `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" text-anchor="${an}" ${x}>${esc(s)}</text>`, sh = (p, x, y) => [p[0] + x, p[1] + y];
    let g = poly([[-.003, -.05], [W + .003, -.05], [W + .003, 1.03], [-.003, 1.03]], 'fill="var(--bg)" fill-opacity=".88" stroke="var(--ink)" stroke-opacity=".35"');
    for (let v = lo; v <= hi + st / 1e3; v += st) { g += ln([0, Y(v)], [W, Y(v)], `stroke="var(--ink)" stroke-opacity="${Math.abs(v) < 1e-9 && lo < 0 ? .55 : .16}"`); if (big || v === lo || v + st > hi + st / 1e3) g += tx(sh(this.P(W, Y(v)), left ? -9 : 9, 5), nf(v, st < 1 ? 1 : st === 2.5 ? 1 : 0), left ? 'end' : 'start'); }
    for (const l of c.L) { g += poly([[l.a, -.05], [l.b, -.05], [l.b, 0], [l.a, 0]], `fill="${MATC[l.k] ?? '#999'}"`); if (l.a) g += ln([l.a, 0], [l.a, 1], 'stroke="var(--ink)" stroke-opacity=".3" stroke-dasharray="2 3"'); const n = MATN[l.k] ?? l.k, a = this.P(l.a, 0), b = this.P(l.b, 0); if (big && Math.abs(a[0] - b[0]) > n.length * 7.6 + 8) { const p = this.P((l.a + l.b) / 2, -.05); g += tx(sh(p, 0, 17), n, 'middle'); } }
    const path = (c, k) => { if (!c[k]) return ''; let d = '', up = true; for (let i = 0; i < c.mat.length; i++) { if (dead(c, k === 'ps' ? '' : k, i)) { up = true; continue; } if (step(k)) d += `${i ? 'L' : 'M'}${pt(c.z[i], c[k][i])}L${pt(c.z[i + 1], c[k][i])}`; else { if (up) d += 'M' + pt(c.z[i], c[k][i]); d += 'L' + pt(c.z[i + 1], c[k][i + 1]); } up = false; } return d; }, curve = (c, k, x) => `<path d="${path(c, k)}" fill="none" stroke-linejoin="round" ${x}/>`;
    if (q === 'rh') g += ln([0, Y(100)], [W, Y(100)], 'stroke="var(--bad)" stroke-width="2"');
    if (step(q) && c[q + 'm']) g += ln([0, Y(c[q + 'm'])], [W, Y(c[q + 'm'])], 'stroke="var(--s2)" stroke-width="2" stroke-dasharray="7 4"');
    if (old?.[q]) g += curve(old, q, 'stroke="var(--mute)" stroke-width="2.4" stroke-dasharray="5 4"');
    if (q === 'p') g += curve(c, 'ps', `stroke="${S2}" stroke-width="2.4"`); g += curve(c, q, `stroke="${S1}" stroke-width="3"`);
    const ab = q === 'T' ? c.Ta : q === 'rh' ? c.rha : null; if (ab && big) ab.forEach((v, i) => { if (dead(c, q, Math.min(i, c.mat.length - 1)) || i && dead(c, q, i - 1)) return; const p = this.P(c.z[i], Y(v)); g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.3"/>`; });
    const e = left ? ['start', 'end'] : ['end', 'start']; if (big) g += tx(sh(this.P(W, -.05), 0, 36), 'Raum', e[0], 'class="m"') + tx(sh(this.P(0, -.05), 0, 36), 'außen', e[1], 'class="m"'); g += tx(sh(this.P(W, 1.03), 0, -9), `${CQ[q][0]}${big ? ' in ' + CQ[q][1] : ''}`, left ? 'start' : 'end');
    if (this.cur !== null) { const v = value(c, q, this.cur), t = text(c, q, this.cur); g += ln([this.cur, 0], [this.cur, 1], 'stroke="var(--ink)" stroke-width="1.5"'); if (v !== null) { const p = this.P(this.cur, Y(v)); g += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5.5" fill="${S1}" stroke="var(--bg)" stroke-width="2"/>`; } if (big) { const p = this.P(this.cur, .93), r = this.v.host.clientWidth, w = t.length * 7.6 / 2; g += tx([Math.max(w + 6, Math.min(r - w - 6, p[0])), p[1]], t, 'middle'); } }
    svg.innerHTML = g; svg.setAttribute('aria-label', `${CQ[q][0]} durch die Wand, von ${nf(c[q][0], CQ[q][2])} außen bis ${nf(c[q].at(-1), CQ[q][2])} ${CQ[q][1]} innen`);
  }
}

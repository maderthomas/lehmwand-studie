// Cold snap: section through the bolt axis over 48 h for two designs, with play / pause / scrub and the heat-loss curve.
import { $, T, N, fix, load, esc, isEN, VAR } from './util.js';
import { STOPS, lut, css } from './field.js';
import { still } from './stage.js';
import { lineChart } from './charts.js';

export async function transient() {
  const D = await load('designs'), host = $('#transient'), names = (D.files || []).filter(f => /^transient_/.test(f)), opt = D.designs.find(d => d.key === 'optimised');
  const pick = [names.find(n => n === 'transient_steel_wf'), names.find(n => n === 'transient_' + opt.field) || names.find(n => /opt|final|best/.test(n))].filter(Boolean);
  if (!pick.length) throw new Error('no transient_*.json yet');
  const runs = await Promise.all(pick.map(load)), P = lut(STOPS), W = 620, Hh = 200, tEnd = runs[0].t[runs[0].t.length - 1];
  const title = i => pick[i] === 'transient_steel_wf' ? T('Vorgabe ', 'Brief, ') + T(...VAR.steel) : T('Optimiert', 'Optimised');
  host.innerHTML = `<div class="play"><button type="button" class="btn" id="t-play"></button><input type="range" id="t-scrub" min="0" max="${tEnd}" step="0.1" value="0" aria-label="Zeit in Stunden" data-aria-en="Time in hours"><output id="t-out" for="t-scrub"></output></div>
    <div class="twin">${runs.map((r, i) => `<figure><figcaption><span>${title(i)}</span><b id="t-q${i}"></b></figcaption><canvas width="${W}" height="${Hh}" id="t-c${i}" role="img" aria-label="Temperaturschnitt" data-aria-en="Temperature section"></canvas></figure>`).join('')}</div>
    <div class="scale"><i style="background:${css(STOPS)}"></i><div><span>−10 °C</span><span>0 °C</span><span>10 °C</span><span>20 °C</span></div></div>
    <h3 class="gap">${T('Wärmestrom, den der Raum nachliefert, W/m²', 'Heat flow the room has to supply, W/m²')}</h3><svg class="chart" id="t-chart" height="250"></svg>`;
  runs.forEach((r, i) => {
    r.U_inst ??= r.q_int;
    r.cx = $('#t-c' + i).getContext('2d'); r.im = r.cx.createImageData(W, Hh); const loc = (g, v) => { let k = 0; while (k < g.length - 2 && g[k + 1] < v) k++; return [k, Math.max(0, Math.min(1, (v - g[k]) / (g[k + 1] - g[k])))]; };
    const y = r.y, z = r.z, ny = r.ny = y.length; r.ly = Array.from({ length: W }, (_, a) => loc(y, y[0] + (y[ny - 1] - y[0]) * a / (W - 1))); r.lz = Array.from({ length: Hh }, (_, b) => loc(z, z[z.length - 1] * b / (Hh - 1)));
    r.val = new Float32Array(W * Hh); r.edge = new Uint8Array(W * Hh); const m = (a, b) => r.mat[r.lz[b][0] * (ny - 1) + r.ly[a][0]];
    for (let b = 0; b < Hh - 1; b++) for (let a = 0; a < W - 1; a++) r.edge[b * W + a] = m(a, b) !== m(a + 1, b) || m(a, b) !== m(a, b + 1);
  });
  const at = (r, h) => { let k = 0; while (k < r.t.length - 2 && r.t[k + 1] <= h) k++; return [k, Math.max(0, Math.min(1, (h - r.t[k]) / (r.t[k + 1] - r.t[k])))]; };
  function paint(r, h) {
    const [k, f] = at(r, h), A = r.T[k], B = r.T[k + 1] || A, v = r.val, d = r.im.data, ny = r.ny;
    for (let b = 0; b < Hh; b++) { const [kz, fz] = r.lz[b], o = kz * ny, p = o + ny; for (let a = 0; a < W; a++) { const [ky, fy] = r.ly[a], q = X => (X[o + ky] * (1 - fy) + X[o + ky + 1] * fy) * (1 - fz) + (X[p + ky] * (1 - fy) + X[p + ky + 1] * fy) * fz; v[b * W + a] = q(A) * (1 - f) + q(B) * f; } }
    for (let b = 0; b < Hh; b++) for (let a = 0; a < W; a++) {
      const i = b * W + a, t = v[i], o = Math.max(0, Math.min(511, (t + 10) / 30 * 511 | 0)) * 4, e = 4 * i, s = r.edge[i] ? .6 : 1; let w = 0;
      if (b < Hh - 1 && a < W - 1 && ((t < 0) !== (v[i + W] < 0) || (t < 0) !== (v[i + 1] < 0) || (b > 0 && (t < 0) !== (v[i - W] < 0)))) w = 1;
      d[e] = w ? 255 : P[o] * s; d[e + 1] = w ? 255 : P[o + 1] * s; d[e + 2] = w ? 255 : P[o + 2] * s; d[e + 3] = 255;
    }
    r.cx.putImageData(r.im, 0, 0); const j = Math.min(k + 1, r.U_inst.length - 1); return r.U_inst[k] * (1 - f) + r.U_inst[j] * f;
  }
  const sc = $('#t-scrub'), btn = $('#t-play'), out = $('#t-out'); let h = 0, run = false, last = 0, seen = false;
  const col = ['var(--bad)', 'var(--acc)'];
  const chart = lineChart($('#t-chart'), { series: runs.map((r, i) => ({ x: r.t, y: r.U_inst, c: col[i], label: title(i).replace(/span/g, 'tspan') })), xl: ['Stunden', 'hours'], x0: 0, x1: tEnd, y0: 0, xt: [0, 12, 24, 36, 48].filter(q => q <= tEnd + .1) });
  const show = () => { runs.forEach((r, i) => { $('#t-q' + i).innerHTML = N(paint(r, h), 1) + ' W/m²'; }); sc.value = h; const te = runs[0].Te[Math.min(runs[0].Te.length - 1, at(runs[0], h)[0] + (at(runs[0], h)[1] > .5 ? 1 : 0))]; out.innerHTML = `${N(h, 1)} h, ${T('außen', 'outside')} ${N(te, 0)} °C`; chart.cursor(h); };
  const label = () => { btn.innerHTML = run ? T('Pause', 'Pause') : T('Abspielen', 'Play'); };
  const tick = now => { if (!run) return; h += Math.min(.1, (now - last) / 1000) * 3.2; last = now; if (h >= tEnd) { h = tEnd; run = false; label(); } show(); requestAnimationFrame(tick); };
  const play = () => { if (h >= tEnd - .05) h = 0; run = true; last = performance.now(); label(); requestAnimationFrame(tick); };
  btn.onclick = () => { if (run) { run = false; label(); } else play(); };
  sc.oninput = () => { run = false; h = +sc.value; label(); show(); };
  label(); show();
  const io = new IntersectionObserver(e => { const on = e[e.length - 1].isIntersecting; if (on && !seen && !still.matches) { seen = true; play(); } if (!on && run) { run = false; label(); } }, { threshold: .35 }); io.observe($('.twin', host));
  return { seek: v => { run = false; h = v; label(); show(); } };
}

// Live design explorer: sliders -> surrogate of the 3D FE runs (js/surrogate.js, copied from results/web/surrogate.mjs) -> U and kg.
import { wallModel } from './surrogate.js';
import { $, $$, T, N, load, tryLoad, segmented, VAR, INS, esc } from './util.js';
import { ticks, digits, onSize } from './charts.js';

const mm = v => N(v * 1000, 0) + ' mm', FILL = ['clay600', 'clay800', 'clay1000', 'clay1200', 'clay1400', 'clay1800'], WALL = [0, .12, .25, .38, .51, .64];
// id, label, values or [min,max,step], format
const CTL = [
  ['t_ins', 'Dämmzone mit Schilf', 'Insulation zone with reed', [.11, .18, .005], mm], ['fill', 'Dichte der Hinterfüllung', 'Backfill density', FILL, v => v.slice(4) + ' kg/m³'], ['t_fill', 'Dicke der Hinterfüllung', 'Backfill thickness', [.035, .06, .005], mm],
  ['rod_d', 'Stabdurchmesser', 'Rod diameter', [.004, .012, .001], mm], ['plate_t', 'Dicke der L-Platte', 'L plate thickness', [.0015, .005, .0005], v => N(v * 1000, 1) + ' mm'], ['leg', 'Schenkellänge', 'Leg length', [.07, .15, .005], mm], ['n_ties', 'Putzanker je Element', 'Plaster ties per element', [0, 4, 8, 12, 16], v => N(v, 0)],
  ['t_brick', 'Mauerwerk dahinter', 'Masonry behind', WALL, v => v ? N(v * 100, 0) + ' cm' : T('keines', 'none')], ['lam_brick', 'Leitfähigkeit des Mauerwerks', 'Masonry conductivity', [.35, 1, .01], v => N(v, 2) + ' W/mK'],
];

export async function explorer() {
  const [D, X, P] = await Promise.all([load('designs'), load('explorer'), tryLoad('pareto')]), host = $('#explorer'), o = D.designs.find(d => d.key === 'optimised');
  const KEEP = ['variant', 'insulation', 'fill', 't_fill', 'leg', 'width', 'plate_t', 'bolt_d', 'bolt_through', 'corner_rod', 'rod_d', 'rod_mat', 'n_ties', 'tie_d', 'mesh_kg_m2'];
  const from = d => ({ ...X.defaults, ...Object.fromEntries(KEEP.map(k => [k, d.design[k]])), t_ins: d.design.t_ins_zone, lam_brick: X.materials.brick.lam, t_brick: 0 });
  const PRE = [['wood_wf', T('Vorgabe Holz', 'Brief, wood')], ['steel_wf', T('Vorgabe Stahl', 'Brief, steel')], ['hybrid_wf', T('Vorgabe Hybrid', 'Brief, hybrid')], ['optimised', T('Optimiert', 'Optimised')]];
  let q = from(o);
  host.innerHTML = `<div class="ex"><div class="ctl"><div id="x-pre" aria-label="Voreinstellung" data-aria-en="Preset"></div><div class="pick"><div id="x-var" aria-label="Variante" data-aria-en="Variant"></div><div id="x-ins" aria-label="Dämmstoff" data-aria-en="Insulation"></div></div>
    <label class="tick"><input type="checkbox" id="x-bolt"><span>${T('M12 geht durch die Dämmung bis zur Außenplatte', 'M12 runs through the insulation to the outer plate')}</span></label>
    <label class="tick"><input type="checkbox" id="x-frame" checked><span>${T('Leiterrahmen und Kleinteile mitrechnen', 'Include ladder frame and small parts')}</span></label>
    <div class="slide wide">${CTL.map(([k, de, en, v]) => `<label for="x-${k}">${T(de, en)}</label><input type="range" id="x-${k}" min="0" max="${typeof v[0] === 'string' || v.length > 3 ? v.length - 1 : Math.round((v[1] - v[0]) / v[2])}" step="1"><output id="x-${k}-v" for="x-${k}"></output>`).join('')}</div></div>
    <div class="res"><div class="read"><div><b id="x-u"></b>W/m²K</div><div><b id="x-m"></b>${T('kg je Element', 'kg per element')}</div></div><div id="x-lim" class="lim" aria-live="polite"></div><svg class="chart" id="x-chart" height="430"></svg><p class="small" id="x-note"></p></div></div>`;
  const list = v => typeof v[0] === 'string' || v.length > 3, val = (v, i) => list(v) ? v[i] : +(v[0] + i * v[2]).toFixed(5), idx = (v, x) => list(v) ? Math.max(0, v.indexOf(x)) : Math.round((x - v[0]) / v[2]);
  const setVar = segmented($('#x-var'), ['wood', 'steel', 'hybrid'].map(k => [k, T(...VAR[k])]), v => { q.variant = v; q.rod_mat = v === 'steel' ? 'steel' : 'basalt'; mark(); draw(); });
  const setIns = segmented($('#x-ins'), Object.keys(INS).map(k => [k, T(...INS[k])]), v => { q.insulation = v; mark(); draw(); });
  const setPre = segmented($('#x-pre'), PRE.filter(([k]) => D.designs.some(d => d.key === k)), v => { const b = q.t_brick; q = from(D.designs.find(d => d.key === v)); q.t_brick = b; sync(); draw(); });
  const mark = () => setPre('');
  const sync = () => { setVar(q.variant); setIns(q.insulation); $('#x-bolt').checked = q.bolt_through; $('#x-frame').checked = !q.bolt_through && q.n_ties >= 16; CTL.forEach(([k, , , v]) => { $('#x-' + k).value = idx(v, q[k]); }); };
  CTL.forEach(([k, , , v]) => { $('#x-' + k).oninput = e => { q[k] = val(v, +e.target.value); if (k !== 't_brick' && k !== 'lam_brick') mark(); draw(); }; });
  $('#x-bolt').onchange = e => { q.bolt_through = e.target.checked; q.corner_rod = !q.bolt_through; mark(); draw(); };
  $('#x-frame').onchange = draw;

  const cloud = P ? (Array.isArray(P) ? P : Object.values(P).find(Array.isArray) || []).flatMap(s => s.cloud || []) : [], xy = c => [c[0], c[1]];
  let view = null; const svg = $('#x-chart');
  function draw() {
    const fr = $('#x-frame').checked, r = wallModel(X, { ...q, frame: fr }), t = r.thickness;
    const metal = q.variant !== 'wood', lim = [
      [r.U <= .2005, `U ${N(r.U, 3)} ${r.U <= .2005 ? '≤' : '&gt;'} ${N(.2, 2)}`], [t <= .2001, T('Element ', 'Element ') + mm(t) + (t <= .2001 ? ' ≤ ' : ' &gt; ') + '200'], [q.t_ins <= .1501, T('Dämmzone ', 'Insulation zone ') + mm(q.t_ins) + (q.t_ins <= .1501 ? ' ≤ ' : ' &gt; ') + '150'],
      [!(q.fill === 'clay600'), T('Hinterfüllung ', 'Backfill ') + q.fill.slice(4) + (q.fill === 'clay600' ? T(' kg/m³ hat keine Festigkeitsklasse', ' kg/m³ has no strength class') : T(' kg/m³ ist ausführbar', ' kg/m³ can be built'))]];
    if (!fr) lim.push([false, T('ohne Leiterrahmen nicht nachgewiesen', 'without ladder frame: not verified')]); if (q.n_ties < 16) lim.push([false, T('unter 16 Putzankern nicht nachgewiesen', 'fewer than 16 plaster ties: not verified')]);
    if (q.bolt_through) lim.push([false, T('Mutter liegt im Putz', 'nut sits in the plaster')]); if (metal && q.plate_t < .003) lim.push([false, T('Platte unter 3 mm trägt nicht', 'plate below 3 mm fails')]); if (metal && q.rod_d < .008) lim.push([false, T('Stäbe unter 8 mm: Außenschale sackt ab', 'rods below 8 mm: outer shell sags')]);
    if (r.warnings.length) lim.push([false, T('außerhalb des gerechneten Bereichs', 'outside the computed range')]);
    $('#x-u').innerHTML = N(r.U, 3); $('#x-u').className = r.U <= .2005 ? 'ok' : 'no'; $('#x-m').innerHTML = N(r.mass.total, 1);
    $('#x-lim').innerHTML = lim.map(([ok, h]) => `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✕'} ${h}</span>`).join('');
    CTL.forEach(([k, , , , f]) => { $(`#x-${k}-v`).innerHTML = f(q[k]); }); for (const k of ['rod_d', 'plate_t']) $('#x-' + k).disabled = !metal; $('#x-lam_brick').disabled = !q.t_brick;
    view = r; plot();
  }
  function plot() {
    const w = svg.clientWidth, H = 430; if (!w || !view) return; const L = 48, R = 12, t = 16, b = H - 44, brick = q.t_brick > 0, c38 = q.t_brick === .38 && Math.abs(q.lam_brick - .58) < .001;
    const pts = D.designs.map(d => { const m = wallModel(X, { ...from(d), t_brick: q.t_brick, lam_brick: q.lam_brick, frame: d.key === 'optimised' }); return { x: d.total.kg, y: !brick ? d.total.U : c38 ? d.total.U_wall : m.U, d }; });
    const C = cloud.map(xy).filter(p => p[0] > 0 && p[1] > 0), x0 = 35, x1 = Math.max(90, view.mass.total + 5), y0 = .17, y1 = Math.max(.33, view.U + .01), sx = v => L + (v - x0) / (x1 - x0) * (w - L - R), sy = v => b - (v - y0) / (y1 - y0) * (b - t);
    const tx = ticks(x0, x1, w < 420 ? 4 : 6), ty = ticks(y0, y1, 6), dy = digits(ty); svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
    const nm = d => d.key === 'optimised' ? T('Optimiert', 'Optimised', true) : ({ wood_wf: T('Holz', 'Wood', true), steel_wf: T('Stahl', 'Steel', true), hybrid_wf: 'Hybrid' })[d.key] || '';
    svg.innerHTML = `<rect x="${L}" y="${sy(.2)}" width="${w - L - R}" height="${b - sy(.2)}" fill="var(--good)" opacity=".16"/>`
      + ty.map(v => `<line x1="${L}" x2="${w - R}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--line)"/><text class="m" x="${L - 8}" y="${sy(v) + 5}" text-anchor="end" font-size="14">${N(v, dy, true)}</text>`).join('')
      + tx.map(v => `<text class="m" x="${sx(v)}" y="${b + 20}" text-anchor="middle" font-size="14">${N(v, 0, true)}</text>`).join('')
      + `<text class="m" x="${w - R}" y="${H - 6}" text-anchor="end" font-size="14">${T('Masse je Element, kg', 'Mass per element, kg', true)}</text><text class="m" x="${L + 6}" y="${t + 4}" font-size="14">${T('U in W/m²K', 'U in W/m²K', true)}</text>`
      + ((brick && !c38 ? [] : c38 ? cloud.map(c => [c[0], c[2]]) : C).filter(p => p[0] < x1 && p[1] < y1).map(p => `<circle cx="${sx(p[0]).toFixed(1)}" cy="${sy(p[1]).toFixed(1)}" r="2.6" fill="var(--straw)" opacity=".6"/>`).join(''))
      + `<line x1="${L}" x2="${w - R}" y1="${sy(.2)}" y2="${sy(.2)}" stroke="var(--good)" stroke-width="2.5"/><text x="${w - R - 4}" y="${sy(.2) + 20}" text-anchor="end" font-size="14" font-weight="650">${T('Ziel 0,20', 'Target 0.20', true)}</text>`
      + pts.map(p => { const s = p.d.design.insulation === 'straw', op = p.d.key === 'optimised', X0 = sx(p.x), Y0 = sy(p.y), up = p.d.key !== 'wood_wf'; return `<circle cx="${X0}" cy="${Y0}" r="6" fill="${s ? 'var(--bg)' : 'var(--ink)'}" stroke="var(--ink)" stroke-width="2"/>` + (nm(p.d) && !(s) ? `<text x="${X0 - 11}" y="${Y0 + (up ? 5 : 17)}" text-anchor="end" font-size="14" font-weight="${op ? 700 : 500}">${nm(p.d)}</text>` : ''); }).join('')
      + `<circle cx="${sx(view.mass.total)}" cy="${sy(view.U)}" r="12" fill="none" stroke="var(--acc)" stroke-width="4"/><circle cx="${sx(view.mass.total)}" cy="${sy(view.U)}" r="3.5" fill="var(--acc)"/>`;
    $('#x-note').innerHTML = T(`Blauer Ring: Ihr Entwurf. Volle Punkte Holzfaser, offene Stroh${C.length && (!brick || c38) ? ', kleine Punkte ausführbare Entwürfe aus der Optimierung' : ''}. Der U-Wert kommt aus einer Anpassung an 3D-FE-Rechnungen, die Masse ist exakt.`, `Blue ring: your design. Solid dots wood fibre, open dots straw${C.length && (!brick || c38) ? ', small dots buildable designs from the optimiser' : ''}. The U-value comes from a fit to 3D FE runs, the mass is exact.`);
  }
  onSize(svg, plot); sync(); setPre('optimised'); draw();
  return { get q() { return q; }, draw };
}

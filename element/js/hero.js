// Hero: the 3D element with layer list, explode, cut-away and variant switch.
import { Stage, still } from './stage.js';
import { Element, ORDER } from './element.js';
import { $, $$, T, N, load, segmented, VAR, INS, matName } from './util.js';

export async function hero() {
  const data = await load('designs'), host = $('#hero3d'), list = $('#layers'), svg = $('#leaders');
  const st = new Stage(host, { pos: [-1.42, .5, 1.94], target: [.02, -.02, 0], fov: 32, fit: 1.12 });
  const has = k => data.designs.find(d => d.key === k);
  const S = { v: has('optimised') ? 'optimised' : 'steel', ins: 'woodfibre', exp: 0, cut: .62, off: new Set(['pipes']) };
  let el = null, rec = null;
  const mm = q => N(q * 1000, 0);
  const rows = r => {
    const g = r.geom, d = r.design, L = g.layers, wood = d.variant === 'wood', rod = d.rod_mat === 'steel' ? ['Stahl', 'steel'] : ['Basalt', 'basalt'];
    const t = m => { const l = L.find(q => q[0] === m); return l ? l[2] - l[1] : 0; };
    return [
      ['fine', ...matName(L[0][0]), L[0][2] - L[0][1]], ['base', ...matName(L[1][0]), L[1][2] - L[1][1]], ['reed', ...matName('reed'), t('reed')],
      ['meshO', 'Trägergitter außen', 'Outer carrier mesh'], ['insulation', ...matName(d.insulation), t(d.insulation)],
      ['meshI', 'Trägergitter innen', 'Inner carrier mesh'],
      ['fill', matName(d.fill)[0], matName(d.fill)[1], d.t_fill], ['pipes', 'Heiz-/Kühlrohre', 'Heating/cooling pipes'],
      ...(g.detail ? [['frame', 'Leiterrahmen, schräge Anker', 'Ladder frame, inclined ties']] : []),
      ['bracket', wood ? 'L-Hölzer, Fichte' : `L-Platten, Stäbe ${rod[0]}`, wood ? 'L blocks, spruce' : `L plates, ${rod[1]} rods`],
      ['bolts', g.detail ? 'M12 mit Hakenkopf' : 'Ankerstange M12, Muttern', g.detail ? 'M12 with hook head' : 'M12 anchor rod, nuts'],
      ['rail', 'Schiene 80 × 2', 'Rail 80 × 2'], ['wall', 'Bestandsmauerwerk', 'Existing masonry']];
  };
  function draw() {
    list.innerHTML = rows(rec).map(([k, de, en, t]) => `<button type="button" id="ly-${k}" data-k="${k}" aria-pressed="${!S.off.has(k)}"><b>${T(de, en)}</b>${t ? `<em>${mm(t)} mm</em>` : ''}</button>`).join('');
    svg.innerHTML = ORDER.map(k => `<path data-k="${k}"/><circle data-k="${k}" r="3.2"/>`).join('');
    $('#k-u').innerHTML = N(rec.total.U, 3); $('#k-uw').innerHTML = N(rec.total.U_wall, 3); $('#k-m').innerHTML = N(rec.total.kg, 1);
    $('#k-loss').innerHTML = N(100 * (rec.total.U / rec.fe.U1D - 1), 0) + ' %';
  }
  function leaders() {
    if (!el || getComputedStyle(svg).display === 'none') return;
    const hb = host.getBoundingClientRect(), sb = svg.getBoundingClientRect();
    for (const k of ORDER) {
      if (!$('#ly-' + k)) { $(`path[data-k=${k}]`, svg).style.display = $(`circle[data-k=${k}]`, svg).style.display = 'none'; continue; }
      const p = $(`path[data-k=${k}]`, svg), c = $(`circle[data-k=${k}]`, svg), vis = !S.off.has(k) && el.parts[k].children.length;
      p.style.display = c.style.display = vis ? '' : 'none'; if (!vis) continue;
      const a = st.project(el.anchor(k)), r = $('#ly-' + k).getBoundingClientRect();
      if (a.x < 0 || a.y < 0 || a.x > hb.width || a.y > hb.height) { p.style.display = c.style.display = 'none'; continue; }
      const x1 = r.left - sb.left, y1 = r.top + r.height / 2 - sb.top, x0 = a.x + hb.left - sb.left, y0 = a.y + hb.top - sb.top;
      p.setAttribute('d', `M${x1} ${y1}H${Math.max(x1 - 34, x0)}L${x0} ${y0}`); c.setAttribute('cx', x0); c.setAttribute('cy', y0);
    }
  }
  const vis = () => { for (const k of ORDER) el.parts[k].visible = !S.off.has(k); st.shadow(); };
  function build() {
    rec = has(S.v === 'optimised' ? 'optimised' : `${S.v}_${S.ins === 'straw' ? 'st' : 'wf'}`);
    if (el) { st.scene.remove(el.root); el.dispose(); }
    el = new Element(rec.design, rec.geom); st.scene.add(el.root); el.setCut(S.cut); el.setExplode(S.exp); vis(); draw();
    $$('#ins button').forEach(b => { b.disabled = S.v === 'optimised'; });
  }
  const a = has('steel_wf'), o = has('optimised'), cm = data.need && Math.round(data.need.thickness_at_0_58 * 100);
  const Q = data.sens?.HY, r = q => `${N(q.p50, 3)} (${N(q.p5, 3)}–${N(q.p95, 3)})`;
  if (Q) $('#k-range').innerHTML = T(`Alle U-Werte hier sind Bestwerte ohne Feuchte, Fugen und Luftspalte. Mit realistisch gestreuten Materialwerten liegt das optimierte Element bei ${r(Q.alone)} allein und ${r(Q.masonry)} mit 38 cm Ziegel; in Klammern der Bereich für 90 % der Fälle.`, `All U-values here are best-case values without moisture, joints and air gaps. With realistically scattered material values the optimised element has ${r(Q.alone)} alone and ${r(Q.masonry)} with 38 cm brick; the brackets hold 90 % of the cases.`);
  $('#verdict').innerHTML = T(`${N(o.total.kg, 0)} kg je Element, U ${N(o.total.U, 3)} W/m²K. Die Vorgabe in Stahl käme auf ${N(a.total.kg, 0)} kg und ${N(a.total.U, 3)}, hält aber die Statiknachweise nicht ein. ${cm ? `Für das Ziel 0,20 braucht das neue Element mindestens ${cm} cm Ziegel dahinter` : 'Das Ziel 0,20 erreicht das neue Element nicht allein'}.`, `${N(o.total.kg, 0)} kg per element, U ${N(o.total.U, 3)} W/m²K. The brief in steel would weigh ${N(a.total.kg, 0)} kg at ${N(a.total.U, 3)}, but fails the structural checks. The new element meets the 0.20 target ${cm ? `only with at least ${cm} cm of brick wall behind it` : 'not on its own'}.`);
  st.after = leaders;
  segmented($('#variant'), Object.keys(VAR).filter(k => k !== 'optimised' || has(k)).map(k => [k, T(...VAR[k])]), v => { S.v = v; build(); }, S.v);
  segmented($('#ins'), Object.keys(INS).map(k => [k, T(...INS[k])]), v => { S.ins = v; build(); }, S.ins);
  const ex = $('#explode'), cu = $('#cut'), setE = q => { S.exp = q; el.setExplode(q); ex.value = q * 100; }, setC = q => { S.cut = q; el.setCut(q); cu.value = q * 100; };
  ex.oninput = () => { S.exp = +ex.value / 100; el.setExplode(S.exp); st.shadow(); };
  cu.oninput = () => { S.cut = +cu.value / 100; el.setCut(S.cut); st.shadow(); };
  list.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (S.off.has(k)) S.off.delete(k); else S.off.add(k); b.setAttribute('aria-pressed', !S.off.has(k)); vis(); };
  $('#zin').onclick = () => st.zoom(.8); $('#zout').onclick = () => st.zoom(1.25);
  const go = (p, t, e, c) => { st.fly(p, t); st.tween(S.exp, e, 900, setE); st.tween(S.cut, c, 900, setC); };
  const VIEW = {
    all: () => go([-1.42, .5, 1.94], [.02, -.02, 0], 0, .62), explode: () => go([-2.3, .72, 1.85], [0, -.02, .16], 1, 0),
    corner: () => go([-.78, -.22, .62], [-.2, -.47, .02], 0, 1), back: () => { S.off.add('wall'); vis(); draw(); go([-1.5, .5, -2.3], [0, 0, 0], 0, 0); },
  };
  $('#views').onclick = e => VIEW[e.target.closest('button')?.dataset.view]?.();
  build(); document.body.classList.add('ready');
  if (!still.matches) { const c = S.cut; setC(0); st.tween(0, c, 1900, setC); }   // the wall opens up once, then rests
  return { st, S, VIEW };
}

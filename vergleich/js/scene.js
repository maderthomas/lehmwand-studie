// Two stages: the comparison on top (one or two variants) and the step-by-step assembly.
import * as THREE from 'three';
import { Stage, still } from './stage.js';
import { build as old, LABELS as LB, STEPS, ON_WALL } from './walls.js';
import { Wall, labels } from './wall3d.js';

/* shingle walls come from the part lists of results/neu, the six older ones from walls.js */
const build = (id, geo) => geo.neu[id] ? new Wall(geo.neu[id]) : old(id, geo), LABELS = (id, geo) => geo.neu[id] ? labels(geo.neu[id]) : LB[id];

const S0 = { pos: [-1.55, .75, 2.5], target: [0, 0, 0], fov: 30, fit: 1.35 };
export class Hero {
  constructor(host, geo, cut, exp) {
    this.st = new Stage(host, S0); this.geo = geo; this.host = host; this.cache = new Map(); this.now = { A: null, B: null }; this.cut = cut; this.exp = exp; this.drawn = exp;
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.box = document.createElement('div'); this.svg.setAttribute('class', 'lead'); this.box.className = 'tags'; host.append(this.svg, this.box); this.st.after = () => this.label(); this.ro = new ResizeObserver(() => this.frame()); this.ro.observe(host);
  }
  get(id) { if (!this.cache.has(id)) this.cache.set(id, build(id, this.geo)); return this.cache.get(id); }
  apply(e = this.exp) { this.drawn = e; for (const k of 'AB') { const m = this.now[k] && this.get(this.now[k]); if (m) { m.setExplode(e); if (m.cut !== this.cut) m.setCut(this.cut); } } this.st.shadow(); }
  place(a, b) {
    for (const m of this.cache.values()) this.st.scene.remove(m.root);
    this.now = { A: a, B: b }; const d = b ? .56 : 0; [[a, -d], [b, d]].forEach(([id, x]) => { if (id) { const m = this.get(id); m.root.position.x = x; this.st.scene.add(m.root); } });
    this.frame(); this.tags(b ? [] : LABELS(a, this.geo));
  }
  frame() {                                          // leave room for the labels on the right; two models use the full width
    const w = this.host.clientWidth, h = this.host.clientHeight, one = !this.now.B; if (!w) return; this.hs = null; this.st.fit = one ? (w < 640 ? .92 : S0.fit) : .66;
    if (one) this.st.cam.setViewOffset(w, h, Math.min(w * .12, 70), 0, w, h); else this.st.cam.clearViewOffset(); this.st.size();
  }
  show(a, b, anim = true) {                          // pull the old one apart, swap the parts, put the new one together
    if (a === this.now.A && b === this.now.B) return; this.stop?.();
    if (!anim || still.matches || !this.now.A) { this.place(a, b); this.apply(); return; }
    this.stop = this.st.tween(this.drawn, 1, 420, v => this.apply(v), () => { this.place(a, b); this.apply(1); this.stop = this.st.tween(1, this.exp, 850, v => this.apply(v)); });
  }
  set(c, e) { this.stop?.(); this.cut = c; this.exp = e; this.apply(); }
  tags(L) { this.L = L; this.box.innerHTML = L.map(q => `<span>${q[0]}</span>`).join(''); this.svg.innerHTML = L.map(() => '<path/><circle r="3.5"/>').join(''); this.hs = null; }
  label() {
    const L = this.L; if (!L?.length) return; const m = this.get(this.now.A), W = this.host.clientWidth, H = this.host.clientHeight, tag = [...this.box.children], v = new THREE.Vector3(); this.hs ??= tag.map(t => [t.offsetHeight, t.offsetWidth]);
    const P = L.map((q, i) => { this.st.project(v.set(Math.max(q[2], m.edge?.(q[1]) ?? -1), q[3], m.Z(q[4]) + (m.parts[q[1]]?.position.z || 0)), P0); return { i, x: P0.x, y: P0.y }; }).sort((a, b) => a.y - .5 * a.x - b.y + .5 * b.x);
    let y = 8; for (const p of P) { p.t = Math.max(y, p.y - 12); y = p.t + this.hs[p.i][0] + 6; } let over = y - H + 6; for (let j = P.length - 1; j >= 0 && over > 0; j--) { const lim = j === P.length - 1 ? H - 6 - this.hs[P[j].i][0] : P[j + 1].t - 6 - this.hs[P[j].i][0]; P[j].t = Math.min(P[j].t, lim); }
    for (const p of P) { const [h, w] = this.hs[p.i], x = W - w; tag[p.i].style.transform = `translate(${x.toFixed(1)}px,${p.t.toFixed(1)}px)`; const s = this.svg.children[2 * p.i], c = this.svg.children[2 * p.i + 1]; s.setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${(x - 14).toFixed(1)} ${(p.t + h / 2).toFixed(1)}H${(x - 4).toFixed(1)}`); c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); }
  }
}
const AWAY = .32, P0 = { x: 0, y: 0 };

export class Assembly {
  constructor(host, geo, on) { this.st = new Stage(host, { pos: [-1.7, .85, 2.35], target: [0, 0, .14], fov: 32, fit: 1.2 }); this.geo = geo; this.m = {}; this.on = on; this.i = 0; }
  pick(id) { if (this.cur) this.st.scene.remove(this.cur.root); this.id = id; this.cur = this.m[id] ??= build(id, this.geo); this.st.scene.add(this.cur.root); this.go(0); }
  pose(i, k) {                                       // state of step i at progress k
    const S = STEPS[this.id], m = this.cur, hang = S.findIndex(s => s[2] === 'HANG'), seen = new Set(); for (let j = 0; j < i; j++) if (S[j][2] !== 'HANG') S[j][2].forEach(g => seen.add(g));
    const now = S[i][2] === 'HANG' ? [] : S[i][2], q = 1 - k, away = hang < 0 ? 0 : i < hang ? AWAY : i === hang ? AWAY * Math.max(0, 1 - k * 1.6) : 0, lift = i === hang ? .065 * Math.min(1, Math.max(0, (1 - k) * 2.6)) : 0;
    for (const g in m.parts) { const p = m.parts[g], on = now.includes(g), el = !ON_WALL.includes(g); p.visible = seen.has(g) || on || (g === 'lock' && i === hang && k > .85); p.position.set(0, el ? (hang >= 0 && i < hang ? .065 : lift) : 0, (el ? away : 0) + (on ? S[i][3][2] * q : 0)); }
    m.setCut(this.id === 'ST' ? 0 : 0); this.st.shadow();
  }
  go(i, anim = true) { this.i = i; this.stop?.(); this.on(i); if (anim) this.stop = this.st.tween(0, 1, STEPS[this.id][i][2] === 'HANG' ? 1900 : 1100, v => this.pose(i, v)); else this.pose(i, 1); }
}

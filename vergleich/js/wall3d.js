// Builds one wall variant from the part list of results/neu/geometry.json (data.json, V[id].parts). Millimetres in, metres out.
// Local frame: x = width (centre 0), y = height (centre 0), z = distance from the masonry, + = outside. Every solid is cut analytically, so sections are closed.
import * as THREE from 'three';
import { material } from './textures.js';

const own = new Map(), std = o => new THREE.MeshStandardMaterial(o);
const OWN = { membrane: () => std({ color: 0x3f4a55, roughness: .6 }), plywood: () => { const m = material('spruce').clone(); m.color.set(0xe9b877); return m; }, hardboard: () => { const m = material('spruce').clone(); m.color.set(0x8a5a30); return m; }, aerogel: () => std({ color: 0xeef3f7, roughness: .85 }), wf_board: () => { const m = material('woodfibre').clone(); m.color.set(0xffd9a0); return m; }, gap: () => std({ color: 0x9fd4ff, transparent: true, opacity: .35, roughness: 1, depthWrite: false }) };
export function mat(n) { if (!OWN[n]) return material(n); if (!own.has(n)) own.set(n, OWN[n]()); return own.get(n); }
/* box in mm -> geometry with texture coordinates in metres; along = 'x' turns the wood grain */
export function boxGeo([x0, x1, y0, y1, z0, z1], along) {
  const g = new THREE.BoxGeometry((x1 - x0) / 1e3, (y1 - y0) / 1e3, (z1 - z0) / 1e3); g.translate(((x0 + x1) / 2 - 300) / 1e3, ((y0 + y1) / 2 - 625) / 1e3, (200 - (z0 + z1) / 2) / 1e3); return uv(g, along);
}
function uv(g, along) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], k = a.indexOf(Math.max(...a)); let s = k === 0 ? p.getZ(i) : p.getX(i), t = k === 1 ? p.getZ(i) : p.getY(i); if (along === 'x') [s, t] = [t, s]; u.setXY(i, s + .13 * k, t); } return g; }
const V3 = (x, y, z) => new THREE.Vector3((x - 300) / 1e3, (y - 625) / 1e3, (200 - z) / 1e3), UP = new THREE.Vector3(0, 1, 0);
export function rod(a, b, d, seg = 14) { const v = b.clone().sub(a), g = new THREE.CylinderGeometry(d / 2, d / 2, v.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, v.clone().normalize())); const c = a.clone().add(b).multiplyScalar(.5); return g.translate(c.x, c.y, c.z); }
function merge(L) { const P = [], N = [], U = [], I = []; let o = 0; for (const g of L) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); U.push(...g.attributes.uv.array); I.push(...[...g.index.array].map(i => i + o)); o += g.attributes.position.count; g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
/* box minus boxes: cells between all faces, merged along x and then y */
export function subtract(b, cut, extraX = []) {
  const C = cut.filter(c => [0, 2, 4].every(i => c[i] < b[i + 1] - 1e-6 && c[i + 1] > b[i] + 1e-6)), ax = (i, more = []) => [...new Set([b[i], b[i + 1], ...C.flatMap(c => [c[i], c[i + 1]]), ...more].filter(v => v >= b[i] && v <= b[i + 1]))].sort((p, q) => p - q);
  const X = ax(0, extraX), Y = ax(2), Z = ax(4), hard = new Set(extraX), out = [];
  for (let k = 0; k + 1 < Z.length; k++) { let last = null; for (let j = 0; j + 1 < Y.length; j++) { const y = (Y[j] + Y[j + 1]) / 2, z = (Z[k] + Z[k + 1]) / 2, run = []; for (let i = 0; i + 1 < X.length; i++) { const x = (X[i] + X[i + 1]) / 2; if (C.some(c => x > c[0] && x < c[1] && y > c[2] && y < c[3] && z > c[4] && z < c[5])) continue; const q = run[run.length - 1]; if (q && q[1] === X[i] && !hard.has(X[i])) q[1] = X[i + 1]; else run.push([X[i], X[i + 1]]); }
    const key = JSON.stringify(run); if (last && last.key === key) last.bs.forEach(q => { q[3] = Y[j + 1]; }); else { last = { key, bs: run.map(r => [r[0], r[1], Y[j], Y[j + 1], Z[k], Z[k + 1]]) }; out.push(...last.bs); } } }
  return out;
}
const TAN = Math.tan(Math.PI / 6), OPEN = { clip: 1, panel: 1, plaster: 1, reed: .86, membrane: .82, board: .74, ins: .56, aero: .46, mat: .2, pipe: .1 };       // how early each layer is cut back
const EX = { clip: .60, panel: .52, plaster: .52, reed: .40, membrane: .37, board: .35, lscrew: .30, lath: .22, joist: .12, ins: 0, aero: .0, pad: .0, screw: -.09, stripE: -.09, mat: -.21, pipe: -.28, stripW: -.29, anchor: -.22, brick: -.46 };
export function brickWall(x0, x1, y0, y1, depth = .115, edge = null) {      // running bond, back of the wall at z = -depth
  const L = .24, H = .065, J = .01, M = new THREE.Matrix4(), S = [], g = uv(new THREE.BoxGeometry(L, H, depth)), rows = Math.round((y1 - y0) / (H + J)); let k = 0;
  for (let r = 0; r < rows; r++) for (let x = x0 - (r % 2 ? (L + J) / 2 : 0); x < x1 - .02; x += L + J) { let a = Math.max(x, x0), b = Math.min(x + L, x1); if (edge) a = x < x0 ? a : x; if (b - a > .03) S.push([(a + b) / 2, y0 + r * (H + J) + H / 2 + J / 2, (b - a) / L, k++]); }
  const G = new THREE.Group(), m = new THREE.InstancedMesh(g, material('brick'), S.length), c = new THREE.Color(); S.forEach(([x, y, s, i], n) => { m.setMatrixAt(n, M.makeScale(s, 1, 1).setPosition(x, y, -depth / 2)); m.setColorAt(n, c.setHSL(.03, .1 + .1 * ((i * 7) % 5) / 5, .72 + .2 * ((i * 13) % 7) / 7)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  const q = new THREE.Mesh(uv(new THREE.BoxGeometry(x1 - x0 - .01, y1 - y0, depth - .012)), material('mortar')); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, -depth / 2 - .004); q.receiveShadow = true; G.add(m, q); return G;
}
export class Wall {
  constructor(def, { brick = true, anim = false } = {}) {
    this.def = def; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.inner.position.z = -.1; this.root.add(this.inner); this.parts = {}; this.items = []; this.cut = -1; this.anim = anim; const P = def.parts, hard = P.filter(p => p.b && ['lath', 'joist', 'pad'].includes(p.k)).map(p => p.b);
    P.forEach((p, i) => {
      const it = { i, p, k: p.k, meshes: [], solids: [], x: p.c ? (p.c[0] + p.c[3]) / 2 : 0 }, wood = p.m === 'spruce' || p.m === 'plywood' || p.m === 'hardboard', along = wood && p.b && p.b[1] - p.b[0] > p.b[3] - p.b[2] ? 'x' : 'y';
      if (p.k === 'ins' || p.k === 'aero') { const xs = anim ? [...new Set(hard.flatMap(b => [b[0], b[1]]))].filter(x => x > 0 && x < 600) : []; it.solids = subtract(p.b, hard, xs).map(b => ({ b, tuck: hard.some(h => h[0] < b[1] - .1 && h[1] > b[0] + .1 && h[2] < b[3] - .1 && h[3] > b[2] + .1 && h[4] >= b[5] - .1) })); }
      else if (p.bevel) it.solids = [{ bev: p.b, el: p.b[5] < 190 }]; else if (p.k === 'clip') it.solids = this.clip(p.b); else if (p.b) it.solids = [{ b: p.b }];
      else if (p.k === 'pipe') it.solids = [{ pipe: p.c }]; else it.solids = [{ rod: p.c }];
      it.along = along; const g = this.group(p.k); it.g = new THREE.Group(); g.add(it.g); for (const s of it.solids) { const m = s.m = new THREE.Mesh(new THREE.BufferGeometry(), mat(p.m)); m.castShadow = m.receiveShadow = true; m.userData.item = it; it.g.add(m); it.meshes.push(m); } this.items.push(it);
    });
    if (brick) { const b = brickWall(-.3, .3, -.625, .625, .115, true); this.group('brick').add(b); }
    this.setCut(0);
  }
  group(k) { if (!this.parts[k]) { this.parts[k] = new THREE.Group(); this.inner.add(this.parts[k]); } return this.parts[k]; }
  edge(k) { return (this.cut * (this.flat ? 1 : OPEN[k] ?? 0) * 575 - 300) / 1e3 + .006; }   // left end of a part after the cut
  Z(z) { return .1 - z; }                              // depth from the outer face in metres -> z in the scene (used by the labels)
  clip([x0, x1, y0, y1, z0, z1]) {                    // front plate, web in the joint, spacer behind the panel (only where there is a gap)
    const y = y0 <= 0 ? .75 : y1 >= 1250 ? 1249.25 : (y0 + y1) / 2, o = [{ b: [x0, x1, y0, y1, z0, 0] }, { b: [x0, x1, y - .75, y + .75, 0, z1 - .6] }]; if (z1 > 16) o.push({ b: [x0, x1, y0, y1, 15, 16.5] }, { b: [x0, x1, y0, y1, z1 - 2, z1 - .6] }); return o;
  }
  /* c = 0..1 how far, flat: every part cut on one plane, otherwise layer by layer */
  setCut(c, flat = false) {
    if (c === this.cut && flat === this.flat) return; this.cut = c; this.flat = flat;
    for (const it of this.items) for (const s of it.solids) {
      const f = flat ? 1 : OPEN[it.k] ?? 0, a = c * f * 575; if (s.a === a) continue; s.a = a; let g = null;
      if (s.b) { const b = [Math.max(s.b[0], a), ...s.b.slice(1)]; if (b[1] - b[0] > .5) g = boxGeo(b, it.along); }
      else if (s.bev) { const [x0, x1, y0, y1] = s.bev, X = Math.max(x0, a), m = (y0 + y1) / 2, h = 17.5 / TAN, e = .15, zi = .035, S = new THREE.Shape(), q = s.el ? [[zi, m + h + e], [0, m - h + e], [0, y1], [zi, y1]] : [[zi, m + h - e], [0, m - h - e], [0, y0], [zi, y0]]; if (x1 - X > .5) { q.forEach(([z, y], i) => S[i ? 'lineTo' : 'moveTo'](z, (y - 625) / 1e3)); S.closePath(); g = new THREE.ExtrudeGeometry(S, { depth: (x1 - X) / 1e3, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate((x1 - 300) / 1e3, 0, 0); g = uv(g.index ? g : idx(g), 'x'); } }
      else if (s.pipe) { const [, y, z, , , , d] = s.pipe, x0 = flat ? a : a - 14; if (a < 590) g = rod(V3(x0, y, z), V3(614, y, z), d / 1e3, 18); }
      else { const [x0, y0, z0, x1, y1, z1, d] = s.rod; if (x0 - d / 2 >= a) { let A = V3(x0, y0, z0), B = V3(x1, y1, z1); const L = [], ax = B.clone().sub(A).normalize(); if (it.k === 'anchor') { A = V3(x0, y0, z0 + (z0 > 175 ? 5.5 : 0)); L.push(rod(A, A.clone().addScaledVector(ax, .003), .018, 20)); } else L.push(rod(A, A.clone().addScaledVector(ax, .003), d / 1e3 * 2, 16)); L.push(rod(A, B, d / 1e3)); g = merge(L); } }
      s.m.geometry.dispose(); s.m.visible = !!g; s.m.geometry = g || new THREE.BufferGeometry();
    }
    if (this.parts.brick) { this.parts.brick.visible = true; }
  }
  setExplode(e) { this.exp = e; for (const k in this.parts) this.parts[k].position.z = (EX[k] || 0) * e; }
  /* outline of one item or of all items with the same name */
  mark(list) { this.lines?.forEach(l => { l.parent.remove(l); l.geometry.dispose(); }); this.lines = []; this.lm ??= new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }); for (const it of list) for (const m of it.meshes) if (m.visible && m.geometry.attributes.position) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), this.lm); l.renderOrder = 9; m.add(l); this.lines.push(l); } }
}
function idx(g) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return g; }
/* leader labels: [text, group, x, y, depth from outside] in metres, on the top edge or on a visible face */
export function labels(def) {
  const P = def.parts, f = k => P.find(p => p.k === k), mid = p => (p.b[4] + p.b[5]) / 2e3, T = .625, o = [], th = p => Math.round(p.b[5] - p.b[4]), add = (k, t, x, y = T, z) => { const p = f(k); if (p) o.push([typeof t === 'function' ? t(p) : t, k, x, y, z ?? mid(p)]); };
  add('panel', p => `Lehmschindel ${th(p)} mm`, .20); add('plaster', p => `Lehmputz ${th(p)} mm`, .2); const m = f('membrane'), pa = f('panel'); if (m && pa && m.b[4] - pa.b[5] > 5) o.push([`Luftspalt ${Math.round(m.b[5] - pa.b[5])} mm`, 'membrane', .25, T, (m.b[4] + pa.b[5]) / 2e3 - .002]);
  add('membrane', 'Fassadenbahn', .16); add('reed', 'Schilfmatte', .24); add('board', p => `Holzfaserplatte ${th(p)} mm`, .2); const l = f('lath'), hz = l.b[1] - l.b[0] > 100; if (hz) add('lath', 'Latte', -.1, T - .02, l.b[4] / 1e3); else add('lath', 'Latte', -.2, .3, l.b[4] / 1e3); add('joist', 'Stegträger', -.22, T); add('pad', 'Klotz aus Holzfaser', -.2, (P.filter(p => p.k === 'pad').at(-1)?.b[3] ?? 0) / 1e3 - .7, .06); add('ins', p => `${p.m === 'straw' ? 'Stroh' : 'Holzfaser'} ${th(p)} mm`, .1); add('aero', 'Aerogel 40 mm', .1); add('stripE', f('joist') ? 'Keilleiste' : 'Hängeleiste', -.295, P.filter(p => p.k === 'stripE').at(-1).b[3] / 1e3 - .65); add('mat', 'Lehmmatte, Heizrohre', -.29, .25);
  return o;
}

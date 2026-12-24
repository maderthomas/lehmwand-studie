// Builds the wall element from a design record (web/data/designs.json, written from src/wall.py). Units: metres.
// three axes: X = element width, Y = up, Z = outwards (exterior face looks towards +Z). z of wall.py runs the other way.
import * as THREE from 'three';
import { material, rng } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// box with UVs in metres
export function box(w, h, d, x = 0, y = 0, z = 0, grainX = false) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  g.translate(x, y, z);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    let a = nx > .5 ? p.getZ(i) : p.getX(i), b = ny > .5 ? p.getZ(i) : p.getY(i);
    if (grainX) [a, b] = [b, a];
    u.setXY(i, a, b);
  }
  return g;
}
const lathe = (pts, seg) => { const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg); g.rotateX(Math.PI / 2); return g; };
// threaded rod along Z, centred at 0
export function threaded(d, L, pitch = .00175) {
  const n = Math.round(L / pitch), p = [[0, -L / 2]], r = d / 2;
  for (let i = 0; i < n; i++) { const y = -L / 2 + i * L / n; p.push([r * .87, y + 1e-5], [r, y + L / n / 2]); }
  p.push([r * .87, L / 2], [0, L / 2]); return lathe(p, 14);
}
export const rodGeo = (d, L, seg = 14, n = 30) => { const g = new THREE.CylinderGeometry(d / 2, d / 2, L, seg, n); g.rotateX(Math.PI / 2); return g; };
export function hexNut(af, h, hole) {
  const s = new THREE.Shape(), R = af / Math.sqrt(3);
  for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](R * Math.cos(i * Math.PI / 3), R * Math.sin(i * Math.PI / 3));
  s.closePath(); const c = new THREE.Path(); c.absarc(0, 0, hole / 2, 0, 7, true); s.holes.push(c);
  const g = new THREE.ExtrudeGeometry(s, { depth: h * .86, bevelEnabled: true, bevelSize: af * .035, bevelThickness: h * .07, bevelSegments: 2, curveSegments: 18 });
  g.translate(0, 0, -h * .43); return g;
}
const washer = (D, h, hole) => { const s = new THREE.Shape(); s.absarc(0, 0, D / 2, 0, 7); const c = new THREE.Path(); c.absarc(0, 0, hole / 2, 0, 7, true); s.holes.push(c); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 28 }); g.translate(0, 0, -h / 2); return g; };

// L outline of the lower left corner, rounded like the drawing; holes = [[x,y,d]]
function Lshape(e, L, w, r, holes = []) {
  const s = new THREE.Shape(); r = Math.min(r, w / 2 - 1e-4); const E = e + L, i = e + w;
  s.moveTo(e + r, e); s.lineTo(E - r, e); s.quadraticCurveTo(E, e, E, e + r); s.lineTo(E, i - r); s.quadraticCurveTo(E, i, E - r, i);
  s.lineTo(i + r * .5, i); s.quadraticCurveTo(i, i, i, i + r * .5); s.lineTo(i, E - r); s.quadraticCurveTo(i, E, i - r, E);
  s.lineTo(e + r, E); s.quadraticCurveTo(e, E, e, E - r); s.lineTo(e, e + r); s.quadraticCurveTo(e, e, e + r, e);
  for (const [x, y, d] of holes) { const h = new THREE.Path(); h.absarc(x, y, d / 2, 0, 7, true); s.holes.push(h); }
  return s;
}

export const ORDER = ['fine', 'base', 'reed', 'meshO', 'bracket', 'frame', 'insulation', 'meshI', 'fill', 'pipes', 'rail', 'bolts', 'wall'];
const EXPLODE = { fine: .66, base: .56, reed: .475, meshO: .40, bracket: .20, frame: .20, insulation: 0, meshI: -.045, fill: -.105, pipes: -.155, bolts: -.20, rail: -.215, wall: -.36 };
const CUT = { fine: 1, base: .88, reed: .76, meshO: .66, insulation: .50, meshI: .32, fill: .22, fill_wall: .10, pipes: .12 };

export class Element {
  constructor(design, geom, { strands = 1, wall = true, nuts = true, bare = false, frame = false } = {}) {
    this.d = design; this.withNuts = nuts; this.truss = !bare && geom.detail; this.lad = this.truss || (frame && geom.detail); this.bare = bare; this.g = geom; this.root = new THREE.Group(); this.parts = {}; this.cut = 0; this.exp = 0; this.clips = {};
    this.B = geom.B; this.H = geom.H; this.t = geom.marks.elem;
    for (const k of ORDER) { const G = new THREE.Group(); G.name = k; this.parts[k] = G; this.root.add(G); }
    this.boxes = [];
    this._layers(strands); this._brackets(); this._frame(); this._wall(wall); this.setCut(0);
  }
  Z(z) { return this.t / 2 - z; }
  tag(t, m) { m.userData.tag = t; return m; }
  add(k, geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(geo, typeof mat === 'string' ? material(mat) : mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; this.parts[k].add(m); return m; }
  corners(f) { const { B, H } = this; for (const sx of [0, 1]) for (const sy of [0, 1]) f((x, y) => [(sx ? B - x : x) - B / 2, (sy ? H - y : y) - H / 2], sx, sy); }
  clipMat(name, k) { // per-layer clone with its own cutting plane
    this.clips[k] ??= new THREE.Plane(V(1, 0, 0), this.B); const m = material(name).clone(); m.clippingPlanes = [this.clips[k]]; m.clipShadows = true; return m;
  }
  _layers(strands) {
    const { B, H, d } = this, L = this.g.layers;
    const keyOf = { reed: 'reed', [d.insulation]: 'insulation', [d.fill]: 'fill' };
    let first = true;
    for (const [mat, z0, z1] of L) {
      if (mat === d.brick) continue;
      const k = first ? 'fine' : (keyOf[mat] || 'base'); first = false;
      if (k === 'reed') { this.reed(z0, z1); continue; }
      this[k + 'Z'] = [z0, z1]; const zs = k === 'fill' && this.truss ? [[z0, z0 + this.truss.tube - .0004, 'fill_frame'], [z0 + this.truss.tube, z1, 'fill_wall']] : [[z0, z1, k]];
      for (const [a, b, t] of zs) this.boxes.push({ k: t === 'fill_wall' ? t : k, m: this.tag(t, this.add(k, box(B, H, b - a), mat)), z0: a, z1: b });
    }
    if (this.insulationZ) this.strands(strands);
    if (!this.bare) this.meshes();
  }
  reed(z0, z1) {                                    // about 70 stalks per metre, bound with wire
    const { B, H } = this, n = Math.round(B * 70), g = new THREE.CylinderGeometry(1, 1, 1, 7), m = new THREE.InstancedMesh(g, this.clipMat('reed', 'reed'), n), r = rng(5), M = new THREE.Matrix4(), c = new THREE.Color();
    const R = Math.min((z1 - z0) / 2, .0024) || .0015;
    for (let i = 0; i < n; i++) { const q = R * (.8 + .5 * r()); M.makeScale(q * 1.6, H * (.985 + .015 * r()), q); M.setPosition((i + .5) / n * B - B / 2, 0, this.Z((z0 + z1) / 2)); m.setMatrixAt(i, M); m.setColorAt(i, c.setHSL(.115 + .02 * r(), .42, .52 + .22 * r())); }
    m.castShadow = m.receiveShadow = true; this.parts.reed.add(m); this.reedZ = [z0, z1];
    for (let j = 0; j < 7; j++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.0009, .0009, B, 5).rotateZ(Math.PI / 2), this.clipMat('wire', 'reed')); w.position.set(0, (j + .5) / 7 * H - H / 2, this.Z(z0) + .001); this.parts.reed.add(w); }
  }
  meshes() {                                        // carrier mesh on both faces of the insulation, drawn schematically
    const { B, H } = this, p = this.truss ? .025 : .05, dia = this.truss ? .0011 : .0018, [z0, z1] = this.insulationZ;
    for (const [k, z] of [['meshO', z0 + .001], ['meshI', z1 - .001]]) {
      const nx = Math.round(B / p) + 1, ny = Math.round(H / p) + 1, mt = this.clipMat('wire', k), M = new THREE.Matrix4();
      const a = new THREE.InstancedMesh(new THREE.CylinderGeometry(dia / 2, dia / 2, H - .01, 6), mt, nx), b = new THREE.InstancedMesh(new THREE.CylinderGeometry(dia / 2, dia / 2, B - .01, 6).rotateZ(Math.PI / 2), mt, ny);
      for (let i = 0; i < nx; i++) a.setMatrixAt(i, M.makeTranslation((i / (nx - 1) - .5) * (B - .012), 0, this.Z(z)));
      for (let i = 0; i < ny; i++) b.setMatrixAt(i, M.makeTranslation(0, (i / (ny - 1) - .5) * (H - .012), this.Z(z) + dia));
      a.castShadow = b.castShadow = true; this.parts[k].add(a, b);
    }
  }
  strands(q) {                                      // loose stalks / fibres on the insulation faces
    if (!q) return;
    const { B, H } = this, [z0, z1] = this.insulationZ, straw = this.d.insulation === 'straw', r = rng(11), T = z1 - z0;
    const geo = new THREE.CylinderGeometry(1, 1, 1, straw ? 5 : 3, 1), col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0);
    const faces = [ // [count per m2, area, point(), normal, clip]
      ['front', B * H, () => V((r() - .5) * B, (r() - .5) * H, this.Z(z0)), V(0, 0, 1)],
      ['top', B * T, () => V((r() - .5) * B, H / 2, this.Z(z0 + r() * T)), V(0, 1, 0)],
      ['bottom', B * T, () => V((r() - .5) * B, -H / 2, this.Z(z0 + r() * T)), V(0, -1, 0)],
      ['right', H * T, () => V(B / 2, (r() - .5) * H, this.Z(z0 + r() * T)), V(1, 0, 0)],
      ['cutface', H * T, () => V(0, (r() - .5) * H, this.Z(z0 + r() * T)), V(-1, 0, 0)]];
    for (const [name, A, pt, nrm] of faces) {
      const n = Math.round(A * (straw ? 3600 : 9000) * q), base = material(straw ? 'reed' : 'reed').clone(); base.color.set(0xffffff); base.roughness = .8;
      if (name !== 'cutface') { this.clips.insulation ??= new THREE.Plane(V(1, 0, 0), B); base.clippingPlanes = [this.clips.insulation]; }
      const m = new THREE.InstancedMesh(geo, base, n);
      for (let i = 0; i < n; i++) {
        const L = straw ? .02 + .05 * r() : .008 + .018 * r(), w = straw ? .0011 + .0011 * r() : .0004 + .0004 * r();
        const dir = V(r() - .5, r() - .5, r() - .5).projectOnPlane(nrm).normalize().addScaledVector(nrm, (r() - .35) * (straw ? .16 : .45)).normalize();
        const p = pt(); p.addScaledVector(nrm, w * .5); // keep stalks inside the element outline
        const lim = (v, c, half) => Math.max(-half, Math.min(half, c)); if (!nrm.x) p.x = lim(0, p.x, B / 2 - L * Math.abs(dir.x) / 2); if (!nrm.y) p.y = lim(0, p.y, H / 2 - L * Math.abs(dir.y) / 2);
        if (!nrm.z) { const zc = this.Z((z0 + z1) / 2), h = T / 2 - L * Math.abs(dir.z) / 2; p.z = zc + lim(0, p.z - zc, h); }
        M.compose(p, Q.setFromUnitVectors(up, dir), V(w, L, w)); m.setMatrixAt(i, M);
        m.setColorAt(i, straw ? col.setHSL(.115 + .025 * r(), .5 + .2 * r(), .42 + .3 * r()) : col.setHSL(.085 + .02 * r(), .38, .32 + .28 * r()));
      }
      m.receiveShadow = true; m.castShadow = false; this.parts.insulation.add(m); if (name === 'cutface') this.cutStrands = m;
    }
  }
  _brackets() {
    const { d, g } = this, m = g.marks, e = d.edge, L = d.leg, w = d.width, wood = d.variant === 'wood', C = g.circles, bolt = C.find(c => c[0] === 'bolt');
    this.nuts = [];
    this.corners((P, sx, sy) => {
      const mirror = geo => { geo.scale(sx ? -1 : 1, sy ? -1 : 1, 1); if (sx ^ sy) { const i = geo.index; if (i) for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } else for (const at of Object.values(geo.attributes)) { const s = at.itemSize; for (let k = 0; k < at.count; k += 3) for (let q = 0; q < s; q++) { const a = at.array[k * s + q]; at.array[k * s + q] = at.array[(k + 1) * s + q]; at.array[(k + 1) * s + q] = a; } } geo.computeVertexNormals(); } geo.translate(sx ? this.B / 2 : -this.B / 2, sy ? this.H / 2 : -this.H / 2, 0); return geo; };
      const holes = C.filter(c => c[0] === 'bolt' && (wood || d.bolt_through)).map(c => [c[1], c[2], c[3]]);
      if (wood) {
        const T = m.ins1 - m.ins0, geo = new THREE.ExtrudeGeometry(Lshape(e, L, w, .0012, holes), { depth: T, bevelEnabled: false, curveSegments: 14 });
        geo.translate(0, 0, this.Z(m.ins1)); this.tag('plate_in', this.add('bracket', mirror(geo), 'spruce'));
      } else for (const z of [m.ins0 + d.plate_t, m.ins1]) {
        const h = z === m.ins1 ? C.filter(c => c[0] === 'bolt').map(c => [c[1], c[2], c[3] + (this.truss ? .002 : 0)]) : holes;
        const geo = new THREE.ExtrudeGeometry(Lshape(e, L, w, .0085, h), { depth: d.plate_t, bevelEnabled: false, curveSegments: 10 });
        geo.translate(0, 0, this.Z(z)); this.tag(z === m.ins1 ? 'plate_in' : 'plate_out', this.add('bracket', mirror(geo), 'steel'));
      }
      const T = m.ins1 - m.ins0;
      for (const [tag, x, y, dia] of C) {
        const [X, Y] = P(x, y);
        if (tag === 'rod') {
          this.tag('rods', this.add('bracket', rodGeo(dia, T), d.rod_mat, X, Y, this.Z(m.ins0 + T / 2)));
          if (this.truss) { // glued sleeves on the rod ends, clip washers that clamp the outer mesh
            for (const z of [m.ins0 + d.plate_t + .0125, m.ins1 - d.plate_t - .0125]) this.tag('rods', this.add('bracket', rodGeo(.012, .025, 16, 1), 'steel', X, Y, this.Z(z)));
            this.tag('discs', this.add('bracket', rodGeo(.040, .001, 28, 1), 'steel', X, Y, this.Z(m.ins0) + .001)); this.tag('discs', this.add('bracket', rodGeo(.0105, .003, 16, 1), 'steel_dark', X, Y, this.Z(m.ins0) + .003));
          }
          else for (const z of [m.ins0 + d.plate_t, m.ins1 - d.plate_t]) this.add('bracket', rodGeo(dia * 1.5, .0016, 14, 1), 'steel_dark', X, Y, this.Z(z) + (z < m.ins0 + T / 2 ? -.0008 : .0008));
        } else if (tag === 'tie') { if (!this.truss) this.add('bracket', rodGeo(dia, T, 8), d.tie_mat, X, Y, this.Z(m.ins0 + T / 2)); }
        else {
          const z0 = d.bolt_through ? m.ins0 : m.ins1 - (wood ? .06 : this.truss ? .012 : .016), z1 = m.elem + d.embed;
          this.tag('studs', this.add('bolts', threaded(dia, z1 - z0), 'steel_dark', X, Y, this.Z((z0 + z1) / 2)));
          const af = .019 * dia / .012, hn = (this.truss ? .006 : .0108) * dia / .012, pt = wood ? 0 : d.plate_t, zn = [m.ins1 - pt - hn / 2, m.ins1 + hn / 2];
          if (d.bolt_through) zn.push(m.ins0 + pt + hn / 2); if (wood) zn.shift();
          if (this.withNuts) for (const z of zn) this.tag('nuts', this.add('bolts', hexNut(af, hn, dia), 'steel', X, Y, this.Z(z)));
          if (this.withNuts) this.tag('nuts', this.add('bolts', washer(.024 * dia / .012, .0025, dia), 'steel', X, Y, this.Z(this.truss ? m.ins1 + hn + .00125 : m.elem - d.rail_t - .00125)));
        }
      }
      this.boltAt = P(bolt[1], bolt[2]);
    });
  }
  _frame() {                                        // ladder frame in the backfill zone, inclined ties to the plaster, head plates
    const q = this.lad; if (!q) return; const { B, H, d } = this, m = this.g.marks, z = this.Z(m.ins1 + q.tube / 2), a = q.tube, up = V(0, 1, 0);
    for (const s of [-1, 1]) {
      const x = s * (B / 2 - q.stile_x);
      this.tag('frame', this.add('frame', box(a, H - 2 * q.rail_y + a, a), 'steel', x, 0, z)); this.tag('frame', this.add('frame', box(B - 2 * q.head_x, a, a), 'steel', 0, s * (H / 2 - q.rail_y), z));
      const inn = q.inner.map(y => V(x, y - H / 2, z)), out = q.outer.map(y => V(x, y - H / 2, this.Z(m.ins0) + .001));
      if (this.truss) out.forEach((o, i) => { for (const p of [inn[i], inn[i + 1]]) { const v = o.clone().sub(p), g = new THREE.CylinderGeometry(d.tie_d / 2, d.tie_d / 2, v.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.clone().normalize())); const c = p.clone().add(o).multiplyScalar(.5); this.tag('ties', this.add('frame', g, d.tie_mat, c.x, c.y, c.z)); } this.tag('discs', this.add('frame', rodGeo(q.disc, .0015, 32, 1), 'steel', o.x, o.y, o.z)); });
    }
    // head plate: the stud head passes the 24 mm hole, then the element drops 20 mm and the stud sits at the top of the 14 mm slot
    const [hw, hh] = q.head, R = q.hole / 2, w = q.slot / 2, a0 = Math.asin(w / R);
    this.corners((P, sx) => {
      const [X, Y] = P(d.edge + d.bolt_offset, d.edge + d.bolt_offset), s = new THREE.Shape(), k = new THREE.Path(), dx = sx ? -1 : 1, x0 = -hw / 2 + dx * .007, y0 = w + .002 - hh;
      s.moveTo(x0, y0); s.lineTo(x0 + hw, y0); s.lineTo(x0 + hw, y0 + hh); s.lineTo(x0, y0 + hh); s.closePath();
      k.absarc(0, 0, w, 0, Math.PI, false); k.absarc(0, -q.drop, R, Math.PI / 2 + a0, Math.PI / 2 - a0 + 2 * Math.PI, false); k.closePath(); s.holes.push(k);
      const g = new THREE.ExtrudeGeometry(s, { depth: d.plate_t, bevelEnabled: false, curveSegments: 20 }); this.tag('head_plate', this.add('bracket', g, 'steel', X, Y, this.Z(m.ins1) - .0003));
    });
  }
  _wall(show) {
    const { B, H, d, g } = this, m = g.marks, z = this.Z(m.elem), W = this.bare ? B : .90;
    if (d.rail) for (const s of [1, -1]) { const yc = d.edge + d.bolt_offset; this.add('rail', box(W, d.rail_h, d.rail_t), 'steel', 0, s * (H / 2 - yc), z + d.rail_t / 2); }
    // heating / cooling pipes: shown in the brief's drawing, dimensions not given -> schematic
    const [f0, f1] = this.fillZ || [0, 0], dia = .016;
    if (f1) { const ys = this.truss ? this.truss.pipes.flatMap(y => [y - H / 2, H / 2 - y]) : Array.from({ length: 6 }, (_, i) => ((i + .5) / 6 - .5) * (H - .24)); for (const yp of ys) { const p = new THREE.Mesh(new THREE.CylinderGeometry(dia / 2, dia / 2, W, 16).rotateZ(Math.PI / 2), material('pipe')); p.position.set(0, yp, this.Z(f1) + dia / 2 + .001); p.castShadow = true; this.parts.pipes.add(p); } }
    if (!show) return;
    const bl = .25, bh = .065, bd = .12, j = .01, rows = 19, r = rng(3), xs = [], c = new THREE.Color(), Hh = rows * (bh + j);
    for (let i = 0; i < rows; i++) for (const lay of [0, 1]) for (let k = -3; k < 3; k++) { const x = (k + .5 + (i % 2 ? .5 : 0)) * (bl + j) - .06; if (Math.abs(x) < .44) xs.push([x, (i + .5) * (bh + j) - Hh / 2, z - .001 - bd / 2 - lay * (bd + j)]); }
    const im = new THREE.InstancedMesh(box(bl, bh, bd), material('brick').clone(), xs.length), M = new THREE.Matrix4();
    xs.forEach((p, i) => { im.setMatrixAt(i, M.makeTranslation(...p)); im.setColorAt(i, c.setHSL(.05 + .03 * r(), .10 + .16 * r(), .60 + .28 * r())); });
    im.castShadow = im.receiveShadow = true; this.parts.wall.add(im);
    for (let i = 0; i < rows; i++) for (const lay of [0, 1]) {      // mortar bed, a little behind the brick faces
      const y = (i + .5) * (bh + j) - Hh / 2, zz = z - .001 - bd / 2 - lay * (bd + j), x = xs.filter(p => Math.abs(p[1] - y) < 1e-6 && Math.abs(p[2] - zz) < 1e-6).map(p => p[0]), a = Math.min(...x) - bl / 2, b = Math.max(...x) + bl / 2;
      this.add('wall', box(b - a - .008, bh + j, bd + (lay ? j - .004 : -.006)), 'mortar', (a + b) / 2, y, zz + (lay ? j / 2 : -.001));
    }
  }
  setCut(c) {
    this.cut = c; const { B, H } = this, at = k => (CUT[k] || 0) * c * B * .97;
    for (const b of this.boxes) { const x = at(b.k), w = Math.max(B - x, 1e-3); b.m.geometry.dispose(); b.m.geometry = box(w, H, b.z1 - b.z0, x / 2, 0, this.Z((b.z0 + b.z1) / 2)); }
    for (const k in this.clips) this.clips[k].constant = B / 2 - at(k) + 1e-4;
    if (this.cutStrands) this.cutStrands.position.x = -B / 2 + at('insulation');
  }
  setExplode(e) { this.exp = e; for (const k of ORDER) this.parts[k].position.z = (EXPLODE[k] || 0) * e; }
  // world point a label should point at
  anchor(k) {
    const { B, H, d, g } = this, m = g.marks, c = this.cut, off = (EXPLODE[k] || 0) * this.exp, x0 = -B / 2, at = q => x0 + (CUT[q] || 0) * c * B * .97;
    const y = { fine: .40, base: .30, reed: .2, meshO: .1, insulation: -.02, frame: -.06, bracket: -.36, bolts: -.45, meshI: -.14, fill: -.2, pipes: -.3, rail: -.47, wall: -.56 }[k] * H;
    const z = { fine: 0, base: this.baseZ?.[0], reed: this.reedZ?.[0], meshO: m.ins0, insulation: this.insulationZ?.[0], bracket: m.ins0, frame: m.ins1, bolts: d.bolt_through ? m.ins0 + .02 : m.ins1, meshI: m.ins1, fill: m.ins1 + .01, pipes: m.elem - .01, rail: m.elem - d.rail_t, wall: m.elem }[k] || 0;
    let x = { fine: B * .28, bracket: x0 + d.edge + d.width / 2, frame: x0 + .165, bolts: this.boltAt ? x0 + d.edge + d.bolt_offset : 0, rail: .43, wall: .44, pipes: .43 }[k];
    x ??= Math.min(at(k) + B * .05, B / 2);
    if (this.exp > .15 && !['rail', 'wall', 'pipes', 'bracket', 'frame', 'bolts'].includes(k)) x = B * .5;
    let yy = y; if (k === 'bracket') yy = -H / 2 + d.edge + d.leg * .7; if (k === 'bolts') yy = -H / 2 + d.edge + d.bolt_offset; if (k === 'rail') yy = -H / 2 + d.edge + d.bolt_offset;
    return V(x, yy, this.Z(z) + off);
  }
  dispose() { this.root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
}

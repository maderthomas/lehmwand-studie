// The six ways to build the element as 3D models. Steel and hybrid: Element from web/js (copied by sync.py). The others: same layers, own fasteners,
// dimensions from src/konventionell.py and src/faden.py (data.json, geo). Metres; X = width, Y = up, +Z = outside.
import * as THREE from 'three';
import { Element, box, rodGeo, ORDER } from './element.js';
import { material } from './textures.js';

const CUT = { fine: 1, base: .88, reed: .76, meshO: .66, insulation: .5, fillE: .22, fillW: .1 };
const EX = {                                         // how far each group moves when the model is pulled apart
  wood: { fine: .66, base: .58, reed: .50, screws: .42, lath: .32, joist: .20, insulation: 0, cleatE: -.07, fillE: -.07, fillW: -.17, cleatW: -.17, lock: -.12, pipes: -.15, anchor: -.235, wall: -.38 },
  board: { fine: .70, base: .62, reed: .54, plug: .44, screws: .24, insulation: 0, fillE: -.07, fillW: -.17, pipes: -.15, wall: -.38 },
  faden: { fine: .66, base: .56, reed: .475, meshO: .42, hooks: .40, thread: .22, dowel: .20, insulation: 0, fillE: -.07, fillW: -.17, pipes: -.15, stud: -.24, wall: -.38 } };
export const ON_WALL = ['fillW', 'pipes', 'cleatW', 'anchor', 'stud', 'wall', 'rail', 'bolts'];
const wedge = (B, pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: B, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(B / 2, 0, 0); return g; };
const tint = (n, c) => { const m = material(n).clone(); m.color.set(c); return m; };

class Alt extends Element {
  get ex() { return EX[this.d.family]; }
  grp(k) { if (!this.parts[k]) { const g = new THREE.Group(); g.name = k; this.parts[k] = g; this.root.add(g); } return k; }
  seg(k, mat, x0, x1, y0, y1, z0, z1) { this.segs ??= []; const m = this.add(this.grp(k), new THREE.BufferGeometry(), mat); this.segs.push({ k, m, b: [x0, x1, y0, y1, z0, z1] }); }
  four(f) { for (const sx of [1, -1]) for (const sy of [1, -1]) f((x, y) => [sx * (x - this.B / 2), sy * (y - this.H / 2)], sx, sy); }
  meshes() { if (this.d.family === 'faden') super.meshes(); }
  _frame() {}
  _brackets() {
    const { B, H } = this, q = this.d.geo, fam = this.d.family, X = B / 2, Y = H / 2, wf = 'woodfibre';
    for (const b of this.boxes.filter(b => b.k === 'insulation' || b.k === 'fill')) { b.m.parent.remove(b.m); b.m.geometry.dispose(); }
    this.boxes = this.boxes.filter(b => b.k !== 'insulation' && b.k !== 'fill');
    const yb = fam === 'wood' ? [[-Y + q.cleat[1], Y - q.cleat[1]], [-Y, -Y + q.cleat[0]], [Y - q.cleat[0], Y]] : [[-Y, Y]];
    for (const [a, b] of yb) this.seg('fillE', 'clay800', -X, X, a, b, .165, .1798);
    for (const [a, b] of fam === 'wood' ? [[-Y, -Y + q.cleat[0]], [-Y + q.cleat[1] + .065, Y - q.cleat[1]]] : yb) this.seg('fillW', 'clay800', -X, X, a, b, .180, .200);   // free strip above each wall cleat: room to lower the hook
    if (fam === 'wood') this.wood(q, X, Y, wf); else if (fam === 'board') this.board(q, X, Y); else this.faden(q, X, Y, wf);
  }
  wood(q, X, Y, wf) {
    const { B, H } = this, solid = this.d.solid, zl = q.Z0 + (solid ? .075 : q.LT), c = q.KW / 2, wd = 'spruce', ys = [...new Set(q.KY.flatMap(y => [y - Y, Y - y]).map(v => +v.toFixed(5) + 0))].sort((a, b) => a - b), xs = [q.KX - X, X - q.KX];
    for (const y of ys) this.add(this.grp('lath'), box(B, q.KW, zl - q.Z0, 0, 0, 0, true), wd, 0, y, this.Z((q.Z0 + zl) / 2));
    for (let i = 0; i <= ys.length; i++) { const a = i ? ys[i - 1] + c : -Y, b = i < ys.length ? ys[i] - c : Y; if (b - a > .001) this.seg('insulation', wf, -X, X, a, b, q.Z0, zl); }
    const hb = tint('spruce', 0x9a6a3c), w = q.WEB / 2;
    for (const x of xs) {
      if (solid) this.add(this.grp('joist'), box(q.KW, H, q.Z1 - zl), wd, x, 0, this.Z((zl + q.Z1) / 2));
      else { for (const [a, b] of [[zl, zl + q.FL], [q.Z1 - q.FL, q.Z1]]) this.add(this.grp('joist'), box(q.KW, H, b - a), wd, x, 0, this.Z((a + b) / 2)); this.add('joist', box(q.WEB, H, q.Z1 - zl - 2 * q.FL), hb, x, 0, this.Z((zl + q.Z1) / 2)); }
      for (const y of ys) { const L = solid ? .13 : .055, d = solid ? .006 : .005; this.add(this.grp('screws'), rodGeo(d, L, 10, 1), 'steel', x, y, this.Z(q.Z0 + L / 2)); this.add('screws', rodGeo(.012, .003, 16, 1), 'steel', x, y, this.Z(q.Z0) + .001); }
    }
    const bays = solid ? [[[-X, xs[0] - c], [xs[0] + c, xs[1] - c], [xs[1] + c, X], zl, q.Z1]] : [[[-X, xs[0] - c], [xs[0] + c, xs[1] - c], [xs[1] + c, X], zl, zl + q.FL], [[-X, xs[0] - w], [xs[0] + w, xs[1] - w], [xs[1] + w, X], zl + q.FL, q.Z1 - q.FL], [[-X, xs[0] - c], [xs[0] + c, xs[1] - c], [xs[1] + c, X], q.Z1 - q.FL, q.Z1]];
    for (const [a, b, e, z0, z1] of bays) for (const s of [a, b, e]) this.seg('insulation', wf, s[0], s[1], -Y, Y, z0, z1);
    // batten sawn at 30 degrees from the wall plane: the upper half hangs on the element, the lower half sits on the wall; its high edge is on the element side
    const [y0, y1] = q.cleat, zi = this.Z(q.Z1), ze = this.Z(q.ZE), [c0, c1] = q.cleat_cut, L2 = new THREE.Shape();
    for (const o of [-Y, Y - y0 - y1]) {
      this.add(this.grp('cleatE'), wedge(B - .004, [[zi, o + c1 + .0005], [ze, o + c0 + .0005], [ze, o + y1], [zi, o + y1]]), tint('spruce', 0xffe2b8));
      this.add(this.grp('cleatW'), wedge(B - .004, [[zi, o + c1 - .0005], [ze, o + c0 - .0005], [ze, o + y0], [zi, o + y0]]), tint('spruce', 0xd89a55));
      this.add(this.grp('lock'), box(.002, .070, .026), 'steel', -X + .001, o + (c0 + c1) / 2, this.Z((q.Z1 + q.ZE) / 2)); for (const s of [1, -1]) this.add('lock', rodGeo(.008, .004, 12, 1).rotateY(Math.PI / 2), 'steel_dark', -X + .0005, o + (c0 + c1) / 2 + s * .025, this.Z((q.Z1 + q.ZE) / 2 + s * .003));
      for (const x of [-X + .12, 0, X - .12]) { this.add(this.grp('anchor'), rodGeo(.010, .0975, 14, 1), 'steel', x, o + y0 + .020, this.Z(q.Z1 + .0175 + .04875)); this.add('anchor', rodGeo(.022, .004, 20, 1), 'steel', x, o + y0 + .020, this.Z(q.Z1 + .0165)); }
    }
  }
  board(q, X, Y) {
    this.seg('insulation', tint('woodfibre', 0xffe3b5), -X, X, -Y, Y, q.Z0, q.Z1); const P = new Set();
    for (const [x, y] of q.DX) for (const sx of [1, -1]) for (const sy of [1, -1]) P.add((sx * (x - X)).toFixed(4) * 1 + ',' + (sy * (y - Y)).toFixed(4) * 1);
    for (const p of P) { const [x, y] = p.split(',').map(Number), z0 = q.Z0 + .030, z1 = q.ZE + .06;
      this.add(this.grp('screws'), rodGeo(.006, z1 - z0, 12, 1), 'steel', x, y, this.Z((z0 + z1) / 2)); this.add('screws', rodGeo(.060, .003, 36, 1), 'steel_dark', x, y, this.Z(z0)); this.add('screws', rodGeo(.010, .060, 14, 1), 'rubber', x, y, this.Z(q.ZE + .03));
      this.add(this.grp('plug'), rodGeo(.0605, .0285, 36, 1), tint('woodfibre', 0xffc98a), x, y, this.Z(q.Z0 + .0140)); }
    this.nScrew = P.size;
  }
  faden(q, X, Y, wf) {
    const { B, H } = this, air = this.d.air, M = new THREE.Matrix4();
    if (air) {
      const n = q.n_leaf, dz = .147 / n, lm = new THREE.MeshStandardMaterial({ color: 0xf4e6c4, metalness: .35, roughness: .4 });
      for (let i = 1; i < n; i++) this.seg('insulation', lm, -X, X, -Y, Y, .018 + i * dz - .0004, .018 + i * dz + .0004);
      this.air = n; const r = dz / 2 * .95, s = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, H - .004, 7), this.clipMat('reed', 'insulation'), n * 6);
      for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) s.setMatrixAt(i * 6 + j, M.makeTranslation(-X + .1 * j + (i % 2 ? .075 : .025), 0, this.Z(.018 + (i + .5) * dz)));
      s.castShadow = s.receiveShadow = true; this.parts.insulation.add(s);
    } else this.seg('insulation', wf, -X, X, -Y, Y, .018, .165);
    const P = ([x, y], z) => new THREE.Vector3(x - X, y - Y, this.Z(z)), up = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
    for (const h of q.hubs) { const a = P(h, 0); this.add(this.grp('thread'), rodGeo(q.hub_d, q.hub_t, 40, 1), 'steel', a.x, a.y, this.Z(q.zhub)); this.add(this.grp('stud'), rodGeo(.012, .128, 16, 1), 'steel_dark', a.x, a.y, this.Z(.162 + .064)); }
    for (const d of q.dow) { const a = P(d, 0); this.add(this.grp('dowel'), rodGeo(q.dow_d, .147, 18, 1), 'spruce', a.x, a.y, this.Z(.0915)); if (q.dow_disc) this.add('dowel', rodGeo(q.dow_disc, .003, 28, 1), 'spruce', a.x, a.y, this.Z(.0195)); }
    const T = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0013, .0013, 1, 5), new THREE.MeshStandardMaterial({ color: 0x2f3b40, roughness: .45 }), q.route.length);
    q.route.forEach(([p, h], i) => { const a = P(q.hubs[h], q.zhub), b = P(q.points[p], q.zout), v = b.clone().sub(a), L = v.length(); T.setMatrixAt(i, M.compose(a.clone().addScaledVector(v, .5), Q.setFromUnitVectors(up, v.divideScalar(L)), new THREE.Vector3(1, L, 1))); });
    T.castShadow = true; T.frustumCulled = false; this.parts.thread.add(T);
    const C = new THREE.InstancedMesh(new THREE.CylinderGeometry(.015, .015, .002, 18).rotateX(Math.PI / 2), material('steel'), q.points.length); q.points.forEach((p, i) => C.setMatrixAt(i, M.makeTranslation(...P(p, .0135)))); C.frustumCulled = false; this.parts[this.grp('hooks')].add(C);
  }
  setCut(c) {
    super.setCut(c); const { B } = this;
    for (const { k, m, b: [x0, x1, y0, y1, z0, z1] } of this.segs || []) { const a = Math.max(x0, -B / 2 + (CUT[k] || 0) * c * B * .97), w = x1 - a; m.visible = w > .002; m.geometry.dispose(); m.geometry = m.visible ? box(w, y1 - y0, z1 - z0, (a + x1) / 2, (y0 + y1) / 2, this.Z((z0 + z1) / 2)) : new THREE.BufferGeometry(); }
  }
  setExplode(e) { this.exp = e; for (const k in this.parts) this.parts[k].position.z = (this.ex[k] || 0) * e; }
}

const FAM = { ST: 'wood', KL: 'wood', DP: 'board', faden_wf: 'faden', faden_air: 'faden' };
export function build(id, geo) {
  if (id === 'steel') return new Element(geo.steel.design, geo.steel.geom, { strands: 0, bare: true });
  if (id === 'hybrid') return new Element(geo.hybrid.design, geo.hybrid.geom, { strands: 0 });
  const h = geo.hybrid, family = FAM[id], g = { B: h.geom.B, H: h.geom.H, marks: h.geom.marks, layers: h.geom.layers, circles: [] };
  return new Alt({ ...h.design, rail: false, family, solid: id === 'KL', air: id === 'faden_air', geo: geo[family === 'faden' ? 'faden' : 'wood'] }, g, { strands: 0 });
}
// labels: [text, group, x, y, z]; layers are pointed at on the top edge, which the camera sees
const T = .625, lay = (ins, z = .09) => [['Lehmputz 15 mm', 'fine', .1, T, .006], ['Schilfmatte 3 mm', 'reed', .14, T, .0165], [ins, 'insulation', .2, T, z]];
export const LABELS = {
  steel: [...lay('Holzfaser 147 mm'), ['L-Blech Stahl 3 mm', 'bracket', -.241, -.47, .018], ['M12 geht durch', 'bolts', -.241, -.566, .1], ['Lehm 35 mm, 1800 kg/m³', 'fill', .24, T, .18]],
  hybrid: [...lay('Holzfaser 147 mm'), ['Basaltstäbe', 'frame', -.135, .1, .09], ['M12 endet innen', 'bolts', -.241, -.566, .166], ['Leichtlehm 35 mm', 'fill', .24, T, .185]],
  ST: [['Lehmputz 15 mm', 'fine', .1, T, .006], ['Schilfmatte 3 mm', 'reed', .14, T, .0165], ['Latte 24 × 40 mm', 'lath', .16, .6, .02], ['Stegträger', 'joist', -.22, T, .06], ['Holzfaser dazwischen', 'insulation', .1, T, .1], ['Keilleiste 30°', 'cleatE', .26, .605, .18]],
  KL: [['Lehmputz 15 mm', 'fine', .1, T, .006], ['Latte 75 × 40 mm', 'lath', .16, .6, .03], ['Latte 72 × 40 mm', 'joist', -.22, T, .12], ['Holzfaser dazwischen', 'insulation', .1, T, .13], ['Keilleiste 30°', 'cleatE', .26, .605, .18]],
  DP: [...lay('Holzfaserplatte 147 mm'), ['Stopfen', 'plug', -.2, .505, .018], ['10 Schraubdübel', 'screws', -.2, .165, .048], ['Leichtlehm 35 mm', 'fillE', .24, T, .17]],
  faden_wf: [['Lehmputz 15 mm', 'fine', .1, T, .006], ['45 Putzhaken', 'hooks', -.12, .56, .013], ['Holzfaser lose', 'insulation', .2, T, .09], ['Basaltfaden', 'thread', -.18, .3, .09], ['Holzdübel', 'dowel', -.217, -.192, .03], ['Nabe Ø 80 mm', 'thread', -.241, -.566, .162]],
  faden_air: [['Lehmputz 15 mm', 'fine', .1, T, .006], ['45 Putzhaken', 'hooks', -.12, .56, .013], ['17 Papierblätter', 'insulation', .2, T, .09], ['Basaltfaden', 'thread', -.18, .3, .09], ['Holzdübel', 'dowel', -.217, -.192, .03], ['Nabe Ø 80 mm', 'thread', -.241, -.566, .162]] };

// assembly: [title, text, groups that arrive, from (x, y, z)]; 'HANG' moves the whole prefabricated element to the wall
export const STEPS = {
  ST: [
    ['Rahmen legen', 'Werkstatt: zwei Stegträger parallel auflegen. Oben und unten die obere Hälfte der Keilleiste quer aufschrauben. Sie verbindet die Träger und wird später zum Haken.', ['joist', 'cleatE'], [0, 0, .3]],
    ['Dämmen und innen schließen', 'Holzfasermatten zwischen die Träger klemmen. Auf der Rückseite 15 mm Leichtlehm zwischen den Leisten einbringen und liegend trocknen lassen.', ['insulation', 'fillE'], [0, 0, .3]],
    ['Fünf Latten quer', 'Wenden. Latten 24 × 40 mm waagrecht auflegen, jede Kreuzung mit einer Schraube fixieren. Weil sie nur an den Kreuzungen aufliegen, kommt wenig Kälte zum Träger.', ['lath', 'screws'], [0, 0, .35]],
    ['Schilf und Lehmputz', 'Schilfmatte alle 10 cm auf die Latten klammern, nicht weiter: Bei 20 cm reißen die Klammern aus. 10 mm Unterputz, Gewebe, 5 mm Feinputz. Liegend trocknen, dann stehend transportieren.', ['reed', 'base', 'fine'], [0, 0, .35]],
    ['Wand vorbereiten', 'Untere Hälften der Keilleisten waagrecht andübeln, drei Anker je Leiste. Heizrohre und 20 mm Lehm dazwischen aufbringen und trocknen lassen. Über jeder Leiste bleiben 65 mm frei, sonst passt der Haken nicht hinein.', ['wall', 'anchor', 'cleatW', 'fillW', 'pipes'], [0, 0, -.35]],
    ['Einhängen', 'Zu zweit etwa 65 mm zu hoch ansetzen, an die Wand drücken, absenken. Der Schnitt mit 30 Grad zieht das Element an die Mauer. Danach an der offenen Seitenfuge je Leiste ein Blech über beide Hälften schrauben. Es verhindert, dass Sturm das Element anhebt (Detail: mein Vorschlag).', 'HANG', [0, .065, .55]]],
  DP: [
    ['Wand vorbereiten', 'Heizrohre verlegen und 20 mm Lehm auftragen. Die Lage der Rohre auf einer Schablone festhalten, denn später wird dort gebohrt.', ['wall', 'fillW', 'pipes'], [0, 0, -.35]],
    ['Platte ansetzen', 'Druckfeste Holzfaserplatte mit 15 mm Leichtlehm auf der Rückseite in frischen Lehm drücken, bis sie überall satt aufliegt. Dieser Lehm trägt das Gewicht, die Schrauben allein können es nicht.', ['insulation', 'fillE'], [0, 0, .45]],
    ['Zehn Schraubdübel', 'Nach Schablone durch Platte und Lehm in die Mauer bohren. Schrauben setzen und die Teller 30 mm tief in die Platte versenken.', ['screws'], [0, 0, .55]],
    ['Stopfen', 'Runde Holzfaserstopfen über die Teller kleben. So sitzt kein kaltes Metall direkt unter dem Putz.', ['plug'], [0, 0, .4]],
    ['Schilf und Lehmputz', 'Schilfmatte aufkleben, dann 10 mm Unterputz, Gewebe und 5 mm Feinputz auf der Baustelle. Die Fläche kann über mehrere Platten ohne Fuge durchlaufen.', ['reed', 'base', 'fine'], [0, 0, .4]]] };

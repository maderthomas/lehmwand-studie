// The building sequence for one person. pose(t) is a pure function of t (whole number = step, fraction = progress), so play, step and scrub share it.
// Workshop: the core lies on a bench. Site: the element sits 0.30 m above the ground (assumed plinth). World: x along the wall, y up, z out of the wall, metres.
import * as THREE from 'three';
import { Wall, brickWall, boxGeo, mat, rod } from './wall3d.js';
import { material } from './textures.js';
import { Worker } from './worker.js';

const E0 = .30, YB = .82, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = v => Math.max(0, Math.min(1, v)), es = t => t * t * (3 - 2 * t), sg = (k, a, b) => es(cl((k - a) / (b - a))), mix = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const LIE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)));      // element x -> world z, y -> x, z(out) -> up
const std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });
const bx = (w, h, d, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; return q; };

export class Build {
  constructor(stage) {
    this.st = stage; this.root = new THREE.Group(); stage.scene.add(this.root); this.man = new Worker(); this.root.add(this.man.root); this.M = {};
    const wood = material('spruce'), S = this.shop = new THREE.Group(), T = this.site = new THREE.Group(), fl = std(0x3c5ddb, { roughness: 1 }); this.root.add(S, T);
    this.floor = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, .03, 72), fl); this.floor.position.y = -.015; this.floor.receiveShadow = true; this.root.add(this.floor);
    S.add(bx(1.55, .04, .78, wood, 0, YB - .02, 0)); for (const x of [-.68, .68]) for (const z of [-.32, .32]) S.add(bx(.07, YB - .04, .07, wood, x, (YB - .04) / 2, z)); S.add(bx(1.36, .06, .03, wood, 0, .3, -.32));
    this.rack = new THREE.Group(); for (let i = 0; i < 5; i++) this.rack.add(bx(.66, .015, .30, wood, 0, .30 + .16 * i, 0)); for (const x of [-.34, .34]) for (const z of [-.14, .14]) this.rack.add(bx(.025, 1.1, .025, wood, x, .55, z)); this.rack.position.set(1.32, 0, .1); S.add(this.rack);
    this.mould = new THREE.Group(); for (const z of [-.1375, .1375]) this.mould.add(bx(.66, .02, .025, std(0xb98a52), 0, YB + .01, z)); for (const x of [-.3125, .3125]) this.mould.add(bx(.025, .02, .25, std(0xb98a52), x, YB + .01, 0)); S.add(this.mould);
    const w = brickWall(-1.45, 1.45, 0, 2.1, .16); T.add(w); this.trestle = new THREE.Group(); T.add(this.trestle);
    this.tool = new THREE.Group(); const y = std(0x222a33), o = std(0x35c2b0); this.tool.add(bx(.05, .06, .17, o, 0, 0, .06), bx(.035, .13, .045, y, 0, -.08, .11), bx(.06, .045, .075, y, 0, -.16, .11)); const bit = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .09, 10).rotateX(PI / 2), material('steel')); bit.position.z = -.07; this.tool.add(bit); this.root.add(this.tool);      // tip at z = -0.115
    this.trowel = new THREE.Group(); this.trowel.add(bx(.60, .012, .05, wood, 0, .006, 0), bx(.03, .05, .03, y, -.12, .035, 0), bx(.03, .05, .03, y, .12, .035, 0)); this.root.add(this.trowel);
    this.roll = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .6, 24).rotateX(PI / 2), mat('membrane')); this.roll.castShadow = true; this.root.add(this.roll);
    this.air = new THREE.Group(); const am = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: .95 }); for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.013, .06, 10).scale(1, 1, .3), am); this.air.add(c); } T.add(this.air);
  }
  model(id, def) {
    if (this.M[id]) return this.M[id]; const w = new Wall(def, { brick: false, anim: true }), m = this.M[id] = { id, w, G: {} }, it = w.items, by = (k, f = () => true) => it.filter(q => q.k === k && f(q.p)), yc = q => q.p.b ? (q.p.b[2] + q.p.b[3]) / 2 : (q.p.c[1] + q.p.c[4]) / 2;
    m.stl = id === 'STL'; m.core = new THREE.Group(); m.wall = new THREE.Group(); m.skin = new THREE.Group(); const own = { core: ['lath', 'joist', 'lscrew', 'pad', 'ins', 'aero', 'stripE', 'screw', 'membrane'], wall: ['stripW', 'anchor', 'mat', 'pipe'], skin: ['panel', 'clip'] }; for (const g in own) for (const k of own[g]) for (const q of by(k)) m[g].add(q.g);
    const rows = [...new Set(by('stripE').map(q => (q.p.b[3])))].sort((a, b) => a - b), near = (q, L) => L.reduce((a, r, i) => Math.abs(r - yc(q)) < Math.abs(L[a] - yc(q)) ? i : a, 0);
    m.joists = [by('joist', p => p.b[0] < 300), by('joist', p => p.b[0] > 300)]; m.laths = by('lath'); m.lscr = by('lscrew').sort((a, b) => a.p.c[1] - b.p.c[1] || a.p.c[0] - b.p.c[0]); m.pads = by('pad'); m.ins = [...by('ins'), ...by('aero')]; m.stripE = rows.map((r, i) => by('stripE').filter(q => near(q, rows) === i)); m.screws = by('screw'); m.memb = by('membrane')[0];
    const wr = [...new Set(by('stripW').map(q => q.p.b[2]))].sort((a, b) => a - b); m.stripW = wr.map(r => by('stripW', p => p.b[2] === r)); m.wy = m.stripW.map(L => (L[0].p.b[2] + L[0].p.b[3]) / 2); m.anch = wr.map((r, i) => by('anchor').filter(q => near(q, m.wy) === i)); m.mats = by('mat').sort((a, b) => a.p.b[2] - b.p.b[2]); m.pipes = by('pipe').sort((a, b) => a.p.c[1] - b.p.c[1]);
    m.panels = by('panel').sort((a, b) => a.p.b[2] - b.p.b[2]); m.clips = [0, 1, 2, 3, 4, 5].map(j => by('clip').filter(q => Math.round(yc(q) / 250) === j)); m.lift = (m.stl ? 61 : 20) / 1e3; m.free = m.stl ? 61 : 64;
    // extras that geometry.json does not list: locking screws, sealing tape, spacer blocks under the mats
    const st = material('steel'), scr = (y, z) => { const g = new THREE.Mesh(rod(V(-.302, (y - 625) / 1e3, (200 - z) / 1e3), V(-.24, (y - 625) / 1e3, (200 - z) / 1e3), .006), st); g.castShadow = true; m.core.add(g); return g; }; m.lock = m.stl ? [scr(60, 182.5), scr(1190, 182.5)] : [scr(614, 182.5)];
    m.tape = [-1, 1].map(s => { const q = bx(.008, 1.25, .035, std(0x20262e), s * .304, 0, .13); m.core.add(q); return q; });
    const top = m.stripW.map(L => Math.max(...L.map(q => q.p.b[3]))); m.block = []; m.mats.forEach((q, i) => { const y0 = q.p.b[2], t = Math.max(-1, ...top.filter(v => v < y0 + 1)); if (t > 0 && y0 - t < 90) m.block.push([i, [-.2, .2].map(x => { const b = bx(.09, (y0 - t) / 1e3 - .001, .022, std(0xffca6e), x, ((y0 + t) / 2 - 625) / 1e3, .012); m.wall.add(b); return b; })]); });
    this.root.add(m.core, m.wall, m.skin); return m;
  }
  show(id, def) { for (const k in this.M) for (const g of ['core', 'wall', 'skin']) this.M[k][g].visible = false; this.m = this.model(id, def); this.m.wall.position.set(0, E0 + .625, 0); this.m.skin.position.copy(this.m.wall.position); this.trestle.clear(); const h = E0 + this.m.lift, w = material('spruce'); for (const x of [-.2, .2]) { this.trestle.add(bx(.06, .04, .34, w, x, h - .02, 0)); for (const z of [-.13, .13]) this.trestle.add(bx(.04, h - .04, .04, w, x, (h - .04) / 2, z)); } this.trestle.add(bx(.44, .04, .03, w, 0, h * .5, -.13)); this.trestle.position.set(0, 0, .43); }
  /* core on the bench, turned by a (0 = outside up, PI = outside down) */
  lay(a, zlo, zhi, y = YB, x = 0) { const m = this.m, c = m.core, q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a), zc = (200 - (zlo + zhi) / 2) / 1e3, h = (zhi - zlo) / 2e3; c.quaternion.copy(q).multiply(LIE); const off = V(0, 0, zc).applyQuaternion(c.quaternion), low = Math.abs(h * Math.cos(a)) + Math.abs(.3 * Math.sin(a)); c.position.set(x, y + low, 0).sub(off); c.updateMatrixWorld(true); }
  wp(g, x, y, z) { return g.localToWorld(V((x - 300) / 1e3, (y - 625) / 1e3, (200 - z) / 1e3)); }                          // element millimetres -> world
  off(q, g, dx, dy, dz) { q.g.visible = true; q.g.position.copy(V(dx, dy, dz).applyQuaternion(g.quaternion.clone().invert())); }     // shift an item by a world vector
  put(L, on = true) { for (const q of L) { q.g.visible = on; q.g.position.set(0, 0, 0); q.g.scale.set(1, 1, 1); for (const s of q.solids) if (s.tuck !== undefined) s.m.visible = true; } }
  drill(p, dir) { this.tool.visible = true; this.tool.quaternion.setFromUnitVectors(V(0, 0, -1), dir.clone().normalize()); this.tool.position.copy(p).addScaledVector(dir.clone().normalize(), -.118); return this.tool.localToWorld(V(0, -.08, .11)); }
  pose(t) {
    const m = this.m, n = this.n = 14; t = Math.max(0, Math.min(n - 1e-6, t)); const i = Math.floor(t), k = t - i, s = i + 1, shop = s <= 5; this.t = t;
    this.shop.visible = shop; this.site.visible = !shop; this.tool.visible = this.trowel.visible = this.roll.visible = false; this.trestle.visible = s === 8; this.air.visible = s === 14 && k > .8; this.rack.visible = this.mould.visible = s === 5; m.core.visible = true; m.wall.visible = !shop || s === 5; m.skin.visible = !shop || s === 5; m.wall.quaternion.identity(); m.wall.position.set(0, E0 + .625, 0); m.skin.position.set(0, E0 + .625, 0);
    this.tool.quaternion.identity(); this.root.updateMatrixWorld(true);
    const coreAll = [...m.laths, ...m.lscr, ...m.joists.flat(), ...m.pads, ...m.ins, ...m.stripE.flat(), ...m.screws, m.memb]; this.put(coreAll, false); this.put([...m.stripW.flat(), ...m.anch.flat(), ...m.mats, ...m.pipes, ...m.panels, ...m.clips.flat()], false); m.lock.forEach(q => { q.visible = s > 9; q.position.set(0, 0, 0); }); m.tape.forEach(q => { q.visible = s > 9; q.position.set(0, 0, 0); q.scale.set(1, 1, 1); }); m.block.forEach(b => b[1].forEach(q => { q.visible = false; q.position.z = .012; }));
    m.panels.forEach(q => q.g.quaternion.identity()); m.mats.forEach(q => q.g.quaternion.identity()); let H = null, pos = [0, -.62], yaw = PI, walk = 0; const phase = (d, on) => on ? 1e-3 + d * 7 : 0;
    /* the worker stands behind the bench and looks at the viewer; on site he looks at the wall (yaw 0) */
    if (s === 1) {
      this.lay(m.stl ? (k > .8 ? PI * sg(k, .82, 1) : 0) : PI, 25, m.stl ? 165 : 49); const c = m.core, up = m.stl && k <= .8, drop = (L, q, side) => { const h = .38 * (1 - q) + (q < 1 ? .0 : 0), d = side * .75 * (1 - es(cl(q * 1.6))); L.forEach(o => this.off(o, c, d, h * (q < .6 ? 1 : (1 - (q - .6) / .4) / 1) + (q < .6 ? 0 : 0), 0)); };
      if (m.stl) {
        const mv = (L, q, X, Z, y) => { if (q <= 0) return; drop(L, q, -1); if (q < 1) { const o = L[0].g.position.clone().applyQuaternion(c.quaternion); H = [V(X + o.x + .22, y + o.y, Z + o.z), V(X + o.x - .22, y + o.y, Z + o.z)]; pos[0] = X + o.x; } };
        m.joists.forEach((L, j) => mv(L, cl((k - .14 * j) / .14), 0, (j ? .22 : -.22), YB + .125)); m.laths.forEach((q, j) => { const g = cl((k - .28 - .055 * j) / .055); if (g <= 0) return; drop([q], g, -1); const y = (q.p.b[2] + q.p.b[3]) / 2e3 - .625; if (g < 1) { const o = q.g.position.clone().applyQuaternion(c.quaternion); H = [V(y + o.x, YB + .15 + o.y, .10), V(y + o.x, YB + .15 + o.y, -.16)].map((v, a) => v.setX(v.x + (a ? -.0 : .0))); pos[0] = y + o.x; } });
        m.lscr.forEach((q, j) => { const g = cl((k - .61 - .015 * j) / .015); if (g <= 0) return; this.off(q, c, 0, .06 * (1 - g), 0); if (g < 1) { const p = this.wp(c, q.p.c[0], q.p.c[1], 25).add(V(0, .06 * (1 - g), 0)); H = [V(p.x + .16, YB + .15, p.z - .08), this.drill(p, V(0, -1, 0))]; pos[0] = p.x; } });
        if (k > .8) { this.put([...m.laths, ...m.lscr, ...m.joists.flat()]); H = this.edge(.3); }
      } else { const w = .3; m.laths.forEach((q, j) => { const g = cl((k - .06 - w * j) / w); if (g <= 0) return; drop([q], g, -1); if (g < 1) { const o = q.g.position.clone().applyQuaternion(c.quaternion), z = -((q.p.b[0] + q.p.b[1]) / 2 - 300) / 1e3; H = [V(o.x + .28, YB + .03 + o.y, z), V(o.x - .28, YB + .03 + o.y, z)]; pos[0] = o.x; } }); }
      walk = 0;
    } else if (s === 2) {
      const c = m.core; this.lay(PI, 25, m.stl ? 165 : 49); this.put([...m.laths, ...m.lscr, ...m.joists.flat()]); const w = .45 / Math.max(1, m.pads.length); m.pads.forEach((q, j) => { const g = cl((k - w * j) / w); if (g <= 0) return; this.off(q, c, 0, .25 * (1 - es(g)), 0); if (g < 1) { const p = this.wp(c, q.p.b[0], (q.p.b[2] + q.p.b[3]) / 2, 165), y = p.y + .25 * (1 - es(g)) - .03; H = [V(p.x + .07, y, p.z - .03), V(p.x - .07, y, p.z - .03)]; pos[0] = p.x; } });
      const a = m.pads.length ? .47 : 0, top = m.stl ? 165 : 165; m.ins.forEach((q, j) => { const g = cl((k - a - j * .25) / ((.84 - a) / (m.ins.length > 1 ? 2 : 1))); if (g <= 0) return; this.off(q, c, 0, .5 * (1 - es(g)), 0); const fin = sg(k, .86, .97); for (const o of q.solids) if (o.tuck) o.m.visible = fin > .02; if (g < 1 && j === 0) { const y = YB + .11 + .5 * (1 - es(g)); H = [V(.3, y, -.285), V(-.3, y, -.285)]; } });
      if (!H) { const x = .4 * Math.cos(k * 40); H = [V(.2 + x * .5, YB + .15, -.05), V(-.2 + x * .5, YB + .15, -.05)]; } this.push = H;
    } else if (s === 3) {
      const c = m.core; this.lay(PI, 25, m.stl ? 182.5 : 200); if (!m.stl) this.lay(PI, 25, 200); else this.lay(PI, 25, 200); this.put([...m.laths, ...m.lscr, ...m.joists.flat(), ...m.pads, ...m.ins]); const N = m.stripE.length, w = m.stl ? .5 : .16; let d = 0;
      m.stripE.forEach((L, j) => { const g = cl((k - w * j) / (w * .7)); if (g <= 0) return; const h = .35 * (1 - es(g)); L.forEach(q => this.off(q, c, 0, h, 0)); const p = this.wp(c, 300, (L[0].p.b[2] + L[0].p.b[3]) / 2, 190); if (g < 1) { H = [V(p.x, p.y + h, -.02), V(p.x, p.y + h, -.27)]; pos[0] = p.x; } else if (m.stl && k < w * (j + 1)) { const e = cl((k - w * j - w * .7) / (w * .3)), z = e < .5 ? -.22 : .22, a = this.wp(c, 300, 60 + j * 1130, 200).setZ(z); H = [V(a.x + .14, a.y, -.2), this.drill(a.add(V(0, .03 * Math.abs(Math.cos(e * 2 * PI)), 0)), V(0, -1, 0))]; pos[0] = a.x; } });
      if (!m.stl) m.screws.forEach((q, j) => { const g = cl((k - .5 - .04 * j) / .04); if (g <= 0) return; const A = this.wp(c, ...q.p.c.slice(0, 3)), B = this.wp(c, ...q.p.c.slice(3, 6)), dir = B.sub(A).normalize(), o = dir.clone().multiplyScalar(-.17 * (1 - g)); this.off(q, c, o.x, o.y, o.z); if (g < 1) { const p = A.add(o); H = [V(p.x + .15, YB + .19, p.z - .1), this.drill(p, dir)]; pos[0] = p.x; } });
      if (!H) H = [V(.3, YB + .18, -.24), V(-.3, YB + .18, -.24)];
    } else if (s === 4) {
      const c = m.core, a = PI * (1 - sg(k, 0, .45)); this.lay(a, 25, 200); this.put(coreAll); m.memb.g.visible = false; if (k < .5) H = this.edge(.3); else { const g = sg(k, .52, .95); m.memb.g.visible = g > .01; m.memb.g.scale.set(1, Math.max(.01, g), 1); m.memb.g.position.y = -.625 * (1 - g); this.roll.visible = k < .97; const x = -.625 + 1.25 * g, y = YB + .176 + .03; this.roll.position.set(x, y, 0); this.roll.rotation.z = -g * 20; H = [V(x, y, .12), V(x, y, -.2)]; pos[0] = x; }
    } else if (s === 5) {
      this.lay(0, 24.5, 200, .12, -1.62); m.core.position.z += .1; this.put(coreAll); m.core.visible = false; this.put(m.panels); this.put(m.mats, false); m.skin.position.set(0, 0, 0); m.wall.position.set(0, 0, 0); const flat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2), w = .15;
      const place = (q, x, y, z) => { const b = q.p.b, cz = (200 - (b[4] + b[5]) / 2) / 1e3, cy = ((b[2] + b[3]) / 2 - 625) / 1e3; q.g.quaternion.copy(flat); q.g.position.copy(V(x, y, z)).sub(V(0, cy, cz).applyQuaternion(flat)); };
      m.panels.forEach((q, j) => { const g = cl((k - w * j) / w); q.g.visible = g > 0; if (g <= 0) return; const yr = .30 + .16 * j + .016, mv = sg(g, .55, 1), x = mix(0, 1.32, mv), z = mix(0, .1, mv), y = mix(YB + .008, yr, sg(g, .7, 1)) + .16 * Math.sin(PI * mv) * (g < 1 ? 1 : 0); place(q, x, y, z); q.g.scale.setScalar(1);
        if (g < .55) { const p = g / .55, zz = .11 * Math.cos(p * 12); this.trowel.visible = true; this.trowel.position.set(0, YB + .021, zz); H = [V(.12, YB + .075, zz), V(-.12, YB + .075, zz)]; } else if (g < 1) { H = [V(x + .2, y + .01, z - .125), V(x - .2, y + .01, z - .125)]; pos = [x, -.56]; walk = phase(x, mv > .05 && mv < .95); } });
      this.mould.visible = k < .75; if (k >= .75) { m.mats.forEach((q, j) => { const L = m.mats.length, g = cl((k - .75 - j * .22 / L) / (.2 / L)); q.g.visible = g > 0; place(q, 0, YB + .018 + .037 * j + .15 * (1 - es(g)), 0); }); const x = .2 * Math.sin(k * 90); H = [V(.18 + x, YB + .17, -.06), V(-.12 + x, YB + .17, -.06)]; }
    } else {
      yaw = 0; pos = [0, .8]; const W = m.wall, K = m.skin; this.put([...m.laths, ...m.lscr, ...m.joists.flat(), ...m.pads, ...m.ins, ...m.stripE.flat(), ...m.screws, m.memb]); const c = m.core; c.quaternion.identity(); c.position.set(1.15, .625, .38); W.updateMatrixWorld(true); K.updateMatrixWorld(true);
      // stacks on the ground, upright on their long edge
      const matHome = (q, j) => { const b = q.p.b; return V(1.15, -(E0 + b[2] / 1e3) + .002, .68 + .055 * j - (200 - b[5]) / 1e3); }, panHome = (q, j) => { const b = q.p.b; return V(1.15, -(E0 + b[2] / 1e3) + .002, .12 + .03 * (4 - j) - .1925); };
      const hold = (q, G, o, dx, zz) => { const b = q.p.b, y = (b[2] + b[3]) / 2; return [-1, 1].map(a => V(a * dx, G.position.y + (y - 625) / 1e3, (200 - zz) / 1e3).add(o)); };
      this.put(m.panels); m.panels.forEach((q, j) => q.g.position.copy(panHome(q, j))); if (s === 6 || s === 7) { this.put(m.mats); m.mats.forEach((q, j) => q.g.position.copy(matHome(q, j))); }
      if (s === 6) {
        const R = m.stripW.length, w = 1 / R; m.stripW.forEach((L, j) => { const g = cl((k - w * j) / w); if (g <= 0) return; const a = sg(g, 0, .35), o = V(.35 * (1 - es(cl(a * 1.4))), 0, .62 * (1 - a)); L.forEach(q => { q.g.visible = true; q.g.position.copy(o); }); const y = E0 + m.wy[j] / 1e3; pos = [o.x, .62 + o.z * .5]; if (g < .35) { H = [V(o.x - .2, y, .04 + o.z), V(o.x + .2, y, .04 + o.z)]; walk = phase(o.x, o.x > .05); }
          const A = m.anch[j], ord = [...A.keys()].sort((p, q) => Math.abs(A[p].p.c[0] - 300) - Math.abs(A[q].p.c[0] - 300)); ord.forEach((r, e) => { const u = cl((g - .37 - e * .62 / A.length) / (.6 / A.length)); if (u <= 0) return; const q = A[r]; q.g.visible = true; q.g.position.set(0, 0, .13 * (1 - u)); if (u < 1) { const p = this.wp(W, ...q.p.c.slice(0, 3)).add(V(0, 0, .13 * (1 - u))); H = [V(p.x - .16, y, .045), this.drill(p, V(0, 0, -1))]; pos = [p.x - .05, .68]; } }); });
      } else {
        this.put([...m.stripW.flat(), ...m.anch.flat()]);
        if (s === 7) {
          const w = .3 / m.pipes.length; m.pipes.forEach((q, j) => { const g = cl((k - w * j) / w); if (g <= 0) return; const o = .5 * (1 - es(g)); q.g.visible = true; q.g.position.set(0, 0, o); if (g < 1) { const y = E0 + q.p.c[1] / 1e3; H = [V(-.22, y, .02 + o), V(.22, y, .02 + o)]; pos = [0, .62]; } });
          const u = .62 / m.mats.length; m.mats.forEach((q, j) => { const g = cl((k - .31 - u * j) / u); if (g <= 0) return; const h = matHome(q, j), a = sg(g, .05, .55), b = sg(g, .6, .95), o = V(mix(h.x, 0, a), mix(h.y, 0, es(cl(a * 1.6))), mix(h.z, .5, a) * (1 - b)); if (a === 0) o.copy(h); q.g.position.copy(o); const small = q.p.b[3] - q.p.b[2] < 60; if (g < 1) { H = hold(q, W, o, small ? .2 : .301, small ? 170 : 178); pos = [o.x, .52 + o.z]; walk = phase(o.x, a > .02 && a < .98); } });
          m.block.forEach(([i, B]) => B.forEach(q => { const at = .31 + u * i; q.visible = k > at - .01 && k < .985; q.position.z = .012 + .3 * (1 - sg(k, at - .01, at + .02)) + .35 * sg(k, .945, .985); })); if (k > .94) { const b = m.block[0][1], y = E0 + .625 + b[0].position.y; H = b.map(q => V(q.position.x, y, q.position.z + .02)); pos = [0, .62]; }
        } else {
          this.put([...m.mats, ...m.pipes]);
          if (s === 8) {
            const a = sg(k, .04, .42), b = sg(k, .5, .78), d = sg(k, .82, .97), L = m.lift, y0 = .625, y1 = E0 + .625 + L, y = mix(mix(y0, y1 + .03, es(cl(a * 2.2))), y1, sg(k, .42, .48)) - L * d, z = mix(.30, mix(.36, 0, b), a > 0 ? 1 : 0); c.position.set(mix(1.15, 0, a), y, mix(mix(.38, .36, a), 0, b)); const hy = Math.max(.1, 0); H = [-1, 1].map(q => V(c.position.x + q * .315, Math.min(1.08, c.position.y + .12), c.position.z + .10)); pos = [c.position.x, c.position.z + .60]; walk = phase(c.position.x, a > .02 && a < .97); this.trestle.visible = true;
          } else {
            c.position.set(0, E0 + .625, 0); c.updateMatrixWorld(true);
            if (s === 9) { m.lock.forEach((q, j) => { const N = m.lock.length, w = .5 / N, g = cl((k - w * j) / w); q.visible = g > 0; q.position.x = -.12 * (1 - g); if (g > 0 && g < 1) { q.geometry.computeBoundingSphere(); const cy = E0 + .625 + q.geometry.boundingSphere.center.y, p = V(-.302 - .12 * (1 - g), cy, .0175); yaw = -PI / 2; pos = [-.86, .14]; { const h = this.drill(p, V(1, 0, 0)); H = [h, V(-.305, cy + .16, .15)]; }; } });
              m.tape.forEach((q, j) => { const g = cl((k - .52 - .24 * j) / .22); q.visible = g > 0; q.scale.y = Math.max(.02, g); q.position.y = -.625 * (1 - g); if (g > 0 && g < 1) { const y = E0 + 1.25 * g; yaw = j ? PI / 2 : -PI / 2; pos = [j ? .82 : -.82, .2]; const X = j ? .312 : -.312; H = [V(X, y + .04, .12), V(X, Math.max(E0, y - .16), .14)]; } }); if (!H) { H = [V(.312, 1.5, .12), V(.312, 1.35, .14)]; yaw = PI / 2; pos = [.82, .2]; }
            } else {
              const J = s - 10; for (let j = 0; j < J; j++) { this.put([m.panels[j], ...m.clips[j + 1]]); } if (J > 0) this.put(m.clips[0]);
              const clipIn = (j, a, b) => m.clips[j].forEach((q, e) => { const w = (b - a) / 3, g = cl((k - a - w * e) / w); if (g <= 0) return; q.g.visible = true; const up = j ? .010 : 0; q.g.position.set(0, up * (1 - sg(g, .3, .7)), .12 * (1 - sg(g, 0, .3))); if (g < 1) { const x = (q.p.b[0] + q.p.b[1]) / 2e3 - .3, y = E0 + (q.p.b[2] + q.p.b[3]) / 2e3 + (j < 5 ? .004 : -.002), p = V(x, y, .2 + q.g.position.z + .006); H = [V(x - .12, y, .22), this.drill(p, V(0, 0, -1))]; pos = [x - .05, .78]; } });
              const a0 = J ? 0 : .18; if (!J) clipIn(0, 0, .18); const g = cl((k - a0) / (.72 - a0)), q = m.panels[J], h = panHome(q, J), a = sg(g, .05, .5), b = sg(g, .55, .8), d = sg(g, .84, .98); if (g > 0) { const o = V(mix(h.x, 0, a), mix(h.y, .009, es(cl(a * 1.7))) - .009 * d * 1, mix(h.z, .22, es(cl(a * 2.2))) * (1 - b)); if (a === 0) o.copy(h); q.g.position.copy(o); if (g < 1) { H = hold(q, K, o, .302, 7.5); pos = [o.x, .72 + Math.max(0, o.z)]; walk = phase(o.x, a > .02 && a < .98); } } clipIn(J + 1, .74, J === 4 ? .9 : .98);
              if (s === 14 && k > .9) { const r = sg(k, .9, 1); pos = [mix(.1, 1.0, r), mix(.78, 1.25, r)]; yaw = mix(0, .5, r); const f = V(pos[0] - Math.sin(yaw) * .1, .85, pos[1] - Math.cos(yaw) * .1), e = V(Math.cos(yaw), 0, -Math.sin(yaw)); H = [f.clone().addScaledVector(e, -.24), f.clone().addScaledVector(e, .24)]; this.tool.visible = false; walk = phase(pos[0], r > .05 && r < .95); }
            }
          }
        }
      }
    }
    if (!H) H = [V(pos[0] + (yaw ? .22 : -.22), 1.0, pos[1] + (yaw ? .35 : -.35)), V(pos[0] + (yaw ? -.22 : .22), 1.0, pos[1] + (yaw ? .35 : -.35))];
    this.H = H; this.man.pose({ pos, yaw, hands: H, walk, stop: shop ? -.50 : Math.abs(yaw) > 1 ? 0 : s === 8 ? .62 : .46 }); this.miss = this.man.reach;
  }
  edge(dx) { const c = this.m.core, a = this.wp(c, 0, 625, 95), b = this.wp(c, 600, 625, 95), p = a.z < b.z ? a : b, q = a.z < b.z ? b : a, e = p.y > q.y ? p : p; return [V(dx, e.y, e.z), V(-dx, e.y, e.z)]; }
  tickAir(t) { if (!this.air.visible) return false; this.air.children.forEach((c, i) => { const f = (t * .35 + i * .37) % 1; c.position.set(-.27 + .09 * i, E0 - .06 + f * 1.4, .18); c.scale.setScalar(Math.min(1, 6 * f, 6 * (1 - f)) + .01); }); return true; }
}

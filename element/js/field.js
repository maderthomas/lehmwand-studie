// FE temperature field on movable section planes, two designs side by side, with heat-flow particles.
// Data: field_*.json (quarter model, mm). Everything shown is interpolated from the nodal temperatures of that file.
import * as THREE from 'three';
import { Stage, still } from './stage.js';
import { Element } from './element.js';
import { rng } from './textures.js';
import { $, T, N, load, segmented, VAR, esc } from './util.js';

export const STOPS = [[0, '#14265c'], [.17, '#2458a8'], [.33, '#6fb0d8'], [.42, '#d3e6e6'], [.55, '#f6dca2'], [.75, '#e88b45'], [1, '#a62a18']];
const FLUX = [[0, '#101416'], [.25, '#3a2a4a'], [.5, '#a13d3a'], [.75, '#f0903a'], [1, '#fff3c4']];
export function lut(stops, n = 512) {
  const c = document.createElement('canvas'); c.width = n; c.height = 1; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, n, 0);
  for (const [p, q] of stops) g.addColorStop(p, q); x.fillStyle = g; x.fillRect(0, 0, n, 1); return x.getImageData(0, 0, n, 1).data;
}
export const css = stops => `linear-gradient(90deg,${stops.map(([p, c]) => `${c} ${p * 100}%`).join(',')})`;
const X = 300, Y = 625, NX = X + 1, NY = Y + 1, WATT = .002;            // section raster 1 mm; every particle line carries 2 mW

export class Field {
  constructor(j, mats) {
    this.j = j; const { x, y, quads, z, mat, T: t, legend } = j, n2 = this.n2 = x.length, nq = this.nq = quads.length / 4; this.zt = z[z.length - 1];
    this.lam = legend.map(m => mats[m].lam);
    const nd = this.nd = new Int32Array(NX * NY * 3), wt = this.wt = new Float32Array(NX * NY * 3), qi = this.qi = new Int32Array(NX * NY).fill(-1);
    for (let q = 0; q < nq; q++) for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {      // rasterise the plane mesh once
      const A = quads[4 * q + a], B = quads[4 * q + b], C = quads[4 * q + c], ax = x[A], ay = y[A], bx = x[B], by = y[B], cx = x[C], cy = y[C], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue;
      for (let j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 1e-3)); j0 <= Math.min(Y, Math.max(ay, by, cy) + 1e-3); j0++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 1e-3)); i <= Math.min(X, Math.max(ax, bx, cx) + 1e-3); i++) {
        const u = ((i - ax) * (cy - ay) - (cx - ax) * (j0 - ay)) / D, v = ((bx - ax) * (j0 - ay) - (i - ax) * (by - ay)) / D; if (u < -.002 || v < -.002 || u + v > 1.002) continue;
        const k = j0 * NX + i; if (qi[k] >= 0) continue; qi[k] = q; nd.set([A, B, C], 3 * k); wt.set([1 - u - v, u, v], 3 * k);
      }
    }
    for (let k = 0; k < qi.length; k++) if (qi[k] < 0) { const s = k % NX ? k - 1 : k - NX; qi[k] = qi[s]; for (let a = 0; a < 3; a++) { nd[3 * k + a] = nd[3 * s + a]; wt[3 * k + a] = wt[3 * s + a]; } }
    // z lookup per mm
    this.zi = new Int16Array(this.zt + 1); this.zf = new Float32Array(this.zt + 1);
    for (let m = 0, k = 0; m <= this.zt; m++) { while (k < z.length - 2 && z[k + 1] < m) k++; this.zi[m] = k; this.zf[m] = (m - z[k]) / (z[k + 1] - z[k]); }
    // heat flux per hex from the gradient at its centre, W/m2
    const nz = z.length - 1, Q = this.q = new Float32Array(nq * nz * 3);
    for (let q = 0; q < nq; q++) {
      const n = [0, 1, 2, 3].map(a => quads[4 * q + a]), xs = n.map(a => x[a]), ys = n.map(a => y[a]);
      const J = [(xs[1] + xs[2] - xs[0] - xs[3]) / 4, (ys[1] + ys[2] - ys[0] - ys[3]) / 4, (xs[2] + xs[3] - xs[0] - xs[1]) / 4, (ys[2] + ys[3] - ys[0] - ys[1]) / 4], D = J[0] * J[3] - J[1] * J[2];
      for (let k = 0; k < nz; k++) {
        const v = n.map(a => (t[k * n2 + a] + t[(k + 1) * n2 + a]) / 2), a = (v[1] + v[2] - v[0] - v[3]) / 4, b = (v[2] + v[3] - v[0] - v[1]) / 4, up = n.reduce((s, i) => s + t[(k + 1) * n2 + i] - t[k * n2 + i], 0) / 4;
        const L = -this.lam[mat[k * nq + q]] * 1000, o = 3 * (k * nq + q);
        Q[o] = L * (J[3] * a - J[1] * b) / D; Q[o + 1] = L * (-J[2] * a + J[0] * b) / D; Q[o + 2] = L * up / (z[k + 1] - z[k]);
      }
    }
  }
  T(i, j, m) { const k = 3 * (j * NX + i), z = this.zi[m], f = this.zf[m], n = this.nd, w = this.wt, t = this.j.T, a = z * this.n2, b = a + this.n2; let s = 0; for (let c = 0; c < 3; c++) s += w[k + c] * (t[a + n[k + c]] * (1 - f) + t[b + n[k + c]] * f); return s; }
  hex(i, j, m) { return this.zi[Math.min(m, this.zt - 1)] * this.nq + this.qi[j * NX + i]; }
  flux(h) { const q = this.q, o = 3 * h; return Math.hypot(q[o], q[o + 1], q[o + 2]); }
  // heat lines from the room face to the outside; every line carries the same power
  lines(seed = 1) {
    if (this._l) return this._l; const r = rng(seed), out = [], z1 = this.zt, q = this.q, clampI = v => Math.max(0, Math.min(X, Math.round(v))), clampJ = v => Math.max(0, Math.min(Y, Math.round(v)));
    const top = 3 * (this.j.z.length - 2) * this.nq; let acc = r();
    for (let j = 0; j < Y; j += 2) for (let i = 0; i < X; i += 2) {
      acc += -q[top + 3 * this.qi[(j + 1) * NX + i + 1] + 2] * 4e-6 / (WATT / 4);         // quarter model: 4 mirror images share the lines
      while (acc >= 1) {
        acc--; let x = i + 2 * r(), y = j + 2 * r(), z = z1 - .3; const p = [x, y, z]; let L = 0, nxt = 3;
        for (let s = 0; s < 1600 && z > 0; s++) {
          const h = 3 * this.hex(clampI(x), clampJ(y), Math.max(0, Math.floor(z))), a = q[h], b = q[h + 1], c = q[h + 2], g = Math.hypot(a, b, c) || 1;
          x += a / g; y += b / g; z += c / g; if (x < 0) x = -x; if (y < 0) y = -y; if (x > X) x = 2 * X - x; if (y > Y) y = 2 * Y - y; L++;
          if (L >= nxt) { p.push(x, y, Math.max(0, z)); nxt += 3; }
        }
        out.push({ p: Float32Array.from(p), n: p.length / 3, mx: r() < .5, my: r() < .5, ph: r() });
      }
    }
    return this._l = out;
  }
}

function tex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return { c, x: c.getContext('2d'), t, d: null }; }

class Block {
  constructor(st, off) { this.st = st; this.g = new THREE.Group(); this.g.position.copy(off); st.scene.add(this.g); this.L = lut(STOPS); this.F = lut(FLUX); }
  set(f, rec) {
    this.f = f; this.rec = rec; this.g.traverse(o => o.geometry?.dispose()); this.g.clear(); const H = f.zt;
    this.tx = { front: tex(NX, NY), side: tex(H + 1, NY), top: tex(NX, H + 1) };
    const mk = t => new THREE.MeshBasicMaterial({ map: t.t, toneMapped: false, transparent: true });
    this.m = { front: mk(this.tx.front), side: mk(this.tx.side), top: mk(this.tx.top) };
    this.fr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.m.front); this.si = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.m.side); this.to = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.m.top);
    this.g.add(this.fr, this.si, this.to);
    this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.6, 1.25, H / 1000)), new THREE.LineBasicMaterial({ color: 0x93a1a6, transparent: true, opacity: .55 })); this.g.add(this.edges);
    // steel, rods and rail of the same design, painted with the same field
    const g = rec.geom, geom = { ...g, layers: [] }, d = { ...rec.design, embed: 0 }, el = new Element({ ...d }, geom, { wall: false, nuts: false, strands: 0, bare: true, frame: f.j.includes_frame });
    this.metal = new THREE.Group(); const v = new THREE.Vector3();
    for (const k of ['bracket', 'frame', 'bolts', 'rail']) for (const m of [...el.parts[k].children]) {
      const p = m.geometry.attributes.position, nn = m.geometry.attributes.normal, col = new Float32Array(p.count * 3), sh = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) sh[i] = .74 + .26 * Math.max(0, -.5 * nn.getX(i) + .5 * nn.getY(i) + .7 * nn.getZ(i));
      m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.userData.sh = sh;
      const s = m.userData.s = new Int16Array(p.count * 3); m.updateMatrix();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); let a = Math.round((v.x + .3) * 1000), b = Math.round((v.y + .625) * 1000); a = a > 300 ? 600 - a : a; b = b > 625 ? 1250 - b : b; s[3 * i] = Math.max(0, Math.min(300, a)); s[3 * i + 1] = Math.max(0, Math.min(625, b)); s[3 * i + 2] = Math.max(0, Math.min(H, Math.round(H / 2 - v.z * 1000))); }
      m.castShadow = m.receiveShadow = false; this.metal.add(m);
    }
    this.g.add(this.metal);
    this.li = f.lines(); const n = this.li.length; this.pp = new Float32Array(n * 3).fill(99); this.pg = new THREE.BufferGeometry(); this.pg.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); this.pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9);
    this.pt = new THREE.Points(this.pg, new THREE.PointsMaterial({ size: .05, map: dot(), color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.pt.renderOrder = 5; this.g.add(this.pt);
  }
  col(mode, i, j, m) { // LUT offset
    const f = this.f; if (mode === 'flux') return Math.max(0, Math.min(511, Math.log10(Math.max(1, f.flux(f.hex(i, j, m)))) / 4 * 511 | 0)) * 4;
    return Math.max(0, Math.min(511, (f.T(i, j, m) + 10) / 30 * 511 | 0)) * 4;
  }
  paint(mode, cx, cy) {
    const f = this.f, H = f.zt, P = mode === 'flux' ? this.F : this.L, t = this.tx, mat = f.j.mat;
    const put = (q, w, h, at) => { const im = q.d ||= q.x.createImageData(w, h), d = im.data; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const [i, j, m] = at(a, b), o = this.col(mode, i, j, m), e = 4 * ((h - 1 - b) * w + a), h0 = mat[f.hex(i, j, m)]; let s = 1; const [i2, j2, m2] = at(Math.min(w - 1, a + 1), b), [i3, j3, m3] = at(a, Math.min(h - 1, b + 1)); if (h0 !== mat[f.hex(i2, j2, m2)] || h0 !== mat[f.hex(i3, j3, m3)]) s = mode === 'flux' ? 1.35 : .62; d[e] = P[o] * s; d[e + 1] = P[o + 1] * s; d[e + 2] = P[o + 2] * s; d[e + 3] = 255; } q.x.putImageData(im, 0, 0); q.t.needsUpdate = true; };
    if (this.lm !== mode) put(t.front, NX, NY, (a, b) => [a, b, 0]);
    if (this.lm !== mode || this.lx !== cx) put(t.side, H + 1, NY, (a, b) => [cx, b, a]);
    if (this.lm !== mode || this.ly !== cy) put(t.top, NX, H + 1, (a, b) => [a, cy, b]);
    if (this.lm !== mode) for (const m of this.metal.children) { const s = m.userData.s, h = m.userData.sh, c = m.geometry.attributes.color; for (let i = 0; i < c.count; i++) { const o = this.col(mode, s[3 * i], s[3 * i + 1], s[3 * i + 2]), k = h[i]; c.setXYZ(i, (P[o] / 255) ** 2.2 * k, (P[o + 1] / 255) ** 2.2 * k, (P[o + 2] / 255) ** 2.2 * k); } c.needsUpdate = true; }
    this.lm = mode; this.lx = cx; this.ly = cy; this.mode = mode; this.cx = cx; this.cy = cy;
    // planes: the block that remains is x > cx, y < 1250 - cy
    const w = 600 - cx, h = 1250 - cy, uv = (g, u0, u1, v0, v1) => { g.attributes.uv.array.set([u0, v1, u1, v1, u0, v0, u1, v0]); g.attributes.uv.needsUpdate = true; };
    this.fr.scale.set(w / 1000, h / 1000, 1); this.fr.position.set(cx / 2000, -cy / 2000, H / 2000); uv(this.fr.geometry, cx / X, 2, 0, h / Y);
    this.si.rotation.y = -Math.PI / 2; this.si.scale.set(H / 1000, h / 1000, 1); this.si.position.set(-.3 + cx / 1000, -cy / 2000, 0); uv(this.si.geometry, 1, 0, 0, h / Y); // local +x of the rotated plane points to +Z (outside), where z = 0
    this.to.rotation.x = -Math.PI / 2; this.to.scale.set(w / 1000, H / 1000, 1); this.to.position.set(cx / 2000, .625 - cy / 1000, 0);
    uv(this.to.geometry, cx / X, 2, 0, 1); // after rotation local +y points to -Z (room)
    const o = mode === 'flux' ? .5 : 1; for (const k in this.m) { this.m[k].opacity = o; this.m[k].depthWrite = o === 1; }
    this.pt.material.color.set(mode === 'flux' ? 0xffd9a0 : 0xffffff);
  }
  move(time) {
    const p = this.pp, H = this.f.zt, L = this.li, all = this.mode === 'flux', cx = this.cx, cy = this.cy;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], s = ((time * .055 / (l.n * .003) + l.ph) % 1) * (l.n - 1), a = s | 0, f = s - a, b = Math.min(a + 1, l.n - 1), q = l.p; let x = q[3 * a] + (q[3 * b] - q[3 * a]) * f, y = q[3 * a + 1] + (q[3 * b + 1] - q[3 * a + 1]) * f; const z = q[3 * a + 2] + (q[3 * b + 2] - q[3 * a + 2]) * f;
      if (l.mx) x = 600 - x; if (l.my) y = 1250 - y;
      if (all || x < cx + 16 || y > 1250 - cy - 16) { p[3 * i] = x / 1000 - .3; p[3 * i + 1] = y / 1000 - .625; p[3 * i + 2] = (H / 2 - z) / 1000; } else p[3 * i] = 99;
    }
    this.pt.material.size = .05 * Math.min(1, .35 + .65 * this.st.cam.zoom); this.pg.attributes.position.needsUpdate = true;
  }
}
let _dot; function dot() { if (_dot) return _dot; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return _dot = new THREE.CanvasTexture(c); }

const VIEW = { corner: { pos: [-2.2, .1, 1.3], target: [-.08, -.46, -.03] }, all: { pos: [-5.2, 1.3, 2.45], target: [0, -.06, .02] } };
export async function field() {
  const D = await load('designs'), R = k => D.designs.find(d => d.key === k), opt = R('optimised');
  const st = new Stage($('#field3d'), { ...VIEW.corner, fov: 14, shadows: false, fit: .52 }), V = new THREE.Vector3(.13, 0, .30);
  const bl = new Block(st, V.clone().negate()), br = new Block(st, V), fx = $('#f-x'), fy = $('#f-y'), tags = $('#f-tags');
  const S = { left: 'steel', mode: 'temp' };
  const get = async r => new Field(await load('field_' + r.field), D.materials);
  br.set(await get(opt), opt); bl.set(await get(R('steel_wf')), R('steel_wf'));
  const label = b => `<div class="tag">${b === br ? T('Optimiert', 'Optimised') + (opt.total.simplified_field ? T(', vereinfachtes Modell', ', simplified model') : '') : T('Vorgabe ', 'Brief, ') + T(...VAR[b.rec.design.variant])}<b>U ${N(b.f.j.U3D, 3)}</b>${N(b.f.j.U3D * D.area * 30, 1)} W ${T('Verlust', 'loss')}</div>`;
  const tag = () => { tags.innerHTML = label(bl) + label(br); };
  const place = () => { [bl, br].forEach((b, i) => { const e = tags.children[i]; if (!e) return; const a = st.project(new THREE.Vector3(-.1, -.70, 0).add(b.g.position)); e.style.left = a.x + 'px'; e.style.top = Math.min(a.y, st.host.clientHeight - 84) + 'px'; }); };
  const draw = () => {
    const cx = +fx.value, cy = +fy.value; for (const b of [bl, br]) { b.paint(S.mode, cx, cy); b.move(time); } $('#f-xo').innerHTML = cx + ' mm'; $('#f-yo').innerHTML = cy + ' mm'; st.dirty = true;
    $('#f-scale').innerHTML = S.mode === 'flux' ? `<i style="background:${css(FLUX)}"></i><div><span>1</span><span>10</span><span>100</span><span>1000</span><span>10 000 W/m²</span></div>`
      : `<i style="background:${css(STOPS)}"></i><div><span>−10 °C</span><span>0 °C</span><span>10 °C</span><span>20 °C</span></div>`;
  };
  let time = 3; st.after = place;
  segmented($('#f-left'), ['wood', 'steel', 'hybrid'].map(k => [k, T('Vorgabe ', 'Brief, ') + T(...VAR[k])]), async v => { S.left = v; const r = R(v + '_wf'), f = await get(r); if (S.left !== v) return; bl.lm = null; bl.set(f, r); tag(); draw(); }, 'steel');
  segmented($('#f-mode'), [['temp', T('Temperatur', 'Temperature')], ['flux', T('Wärmestrom', 'Heat flow')]], v => { S.mode = v; draw(); }, 'temp');
  segmented($('#f-view'), [['corner', T('Ecke', 'Corner')], ['all', T('Ganzes Element', 'Whole element')]], v => st.fly(VIEW[v].pos, VIEW[v].target), 'corner');
  fx.oninput = fy.oninput = draw; tag(); draw();
  if (!still.matches) st.ticks.add((now, dt) => { time += dt; bl.move(time); br.move(time); st.dirty = true; });
  return { st, bl, br };
}

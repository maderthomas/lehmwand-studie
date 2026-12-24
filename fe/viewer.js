// Real finite element meshes in the browser. Elements can be cut away; faces are drawn only where the neighbour is hidden.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const T = { float32: Float32Array, int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array };
export async function load(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), m = { ...h, a: {} };
  for (const [k, q] of Object.entries(h.arrays)) { const v = new T[q.t](b, 4 + n + q.o, q.n); m.a[k] = q.t === 'int16' ? Float32Array.from(v, x => x * q.s) : v; }
  for (const k of ['T', 'rh']) if (m.a[k + 'r']) { const R = m.a[k + 'r'], c = h.arrays[k + 'r'].s, A = m.a[k]; for (let i = 0; i < A.length; i++) A[i] += R[i] * c; }
  if (m.nz) {                                            // extruded mesh: plane quads times layers
    const { xy, z, quads } = m.a, N = m.nn, P = m.pos = new Float32Array(N * 3), H = m.hex = new Uint32Array(m.ne * 8);
    for (let k = 0, i = 0; k < m.nz; k++) for (let j = 0; j < m.n2; j++, i++) { P[3 * i] = xy[2 * j]; P[3 * i + 1] = xy[2 * j + 1]; P[3 * i + 2] = z[k]; }
    for (let k = 0, e = 0; k < m.nz - 1; k++) for (let j = 0; j < m.nq; j++, e++) for (let c = 0; c < 4; c++) { H[8 * e + c] = quads[4 * j + c] + k * m.n2; H[8 * e + 4 + c] = H[8 * e + c] + m.n2; }
  } else { m.pos = Float32Array.from(m.a.xyz, x => x / 1000); m.hex = m.a.hex; }
  m.mat = m.a.mat; const C = m.cen = new Float32Array(m.ne * 3); m.box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
  for (let e = 0; e < m.ne; e++) for (let d = 0; d < 3; d++) { let s = 0; for (let c = 0; c < 8; c++) { const x = m.pos[3 * m.hex[8 * e + c] + d]; s += x; if (x < m.box[0][d]) m.box[0][d] = x; if (x > m.box[1][d]) m.box[1][d] = x; } C[3 * e + d] = s / 8; }
  m.nb = neighbours(m); if (m.lam) flux(m); return m;
}
/* heat flux W/m2 and vapour flux g/(m2 d) at the element centres, from the nodal fields of the run: q = -lam grad T, g = -delta grad(phi ps(T)) */
const TH = .01801528 * 2.45e6 / 8.314462618, P20 = 610.5 * Math.exp(17.269 * 20 / 257.3); export const psat = t => P20 * Math.exp(TH * (1 / 293.15 - 1 / (t + 273.15)));
const S = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
function flux(m) {
  const { T, rh, pr } = m.a, q = m.q = new Float32Array(3 * m.ne), g = m.g = rh && new Float32Array(3 * m.ne), J = new Float64Array(9), a = new Float64Array(3), b = new Float64Array(3);
  for (let e = 0; e < m.ne; e++) {
    J.fill(0); a.fill(0); b.fill(0); let t = 0, f = 0;
    for (let c = 0; c < 8; c++) { const n = m.hex[8 * e + c]; t += T[n] / 8; if (rh) f += rh[n] / 800; for (let i = 0; i < 3; i++) { const d = S[c][i] / 8; a[i] += d * T[n]; if (rh) b[i] += d * rh[n] / 100; for (let j = 0; j < 3; j++) J[3 * i + j] += d * m.pos[3 * n + j]; } }
    const [A, B, C, D, E, F, G, H, I] = J, x = E * I - F * H, y = F * G - D * I, z = D * H - E * G, d = A * x + B * y + C * z, V = [x, C * H - B * I, B * F - C * E, y, A * I - C * G, C * D - A * F, z, B * G - A * H, A * E - B * D], l = m.lam[pr[e]], k = rh ? -864e5 * m.dl[pr[e]] * psat(t) : 0, w = f * TH / (t + 273.15) ** 2;
    for (let j = 0; j < 3; j++) { const gt = (V[3 * j] * a[0] + V[3 * j + 1] * a[1] + V[3 * j + 2] * a[2]) / d; q[3 * e + j] = -l * gt; if (rh) g[3 * e + j] = k * ((V[3 * j] * b[0] + V[3 * j + 1] * b[1] + V[3 * j + 2] * b[2]) / d + w * gt); }
  }
}
/* flow lines from the room face to the outside through the element fluxes; every line carries the same share. Quarter model: lines are reflected at the symmetry planes */
export function lines(m, vec, N = 650) {
  const { xy, quads, z } = m.a, h = .002, bx = m.box[1][0], by = m.box[1][1], nx = Math.round(bx / h), ny = Math.round(by / h), Q = m._ras ??= (() => { const R = new Int32Array(nx * ny).fill(-1); for (let j = 0; j < m.nq; j++) { const X = [0, 1, 2, 3].map(c => xy[2 * quads[4 * j + c]]), Y = [0, 1, 2, 3].map(c => xy[2 * quads[4 * j + c] + 1]); for (let b = Math.max(0, Math.floor(Math.min(...Y) / h - .5)); b <= Math.min(ny - 1, Math.max(...Y) / h); b++) for (let a = Math.max(0, Math.floor(Math.min(...X) / h - .5)); a <= Math.min(nx - 1, Math.max(...X) / h); a++) { const x = (a + .5) * h, y = (b + .5) * h; let ok = true; for (let c = 0; c < 4 && ok; c++) { const d = (c + 1) % 4; ok = (X[d] - X[c]) * (y - Y[c]) - (Y[d] - Y[c]) * (x - X[c]) >= -1e-9; } if (ok) R[b * nx + a] = j; } } for (let i = 1; i < R.length; i++) if (R[i] < 0) R[i] = R[i - 1]; return R; })();
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, top = (m.nz - 2) * m.nq, W = z[m.nz - 1], cell = (x, y) => Q[Math.min(ny - 1, y / h | 0) * nx + Math.min(nx - 1, x / h | 0)], out = []; let sum = 0; for (let i = 0; i < Q.length; i++) sum += Math.max(0, -vec[3 * (top + Q[i]) + 2]);
  let acc = rnd(); for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) { acc += Math.max(0, -vec[3 * (top + Q[b * nx + a]) + 2]) / sum * N; while (acc >= 1) { acc--; let x = (a + rnd()) * h, y = (b + rnd()) * h, zz = W - 1e-4, k = m.nz - 2; const p = [x, y, W], ds = .001;
    for (let s = 1; s < 1500 && zz > 0; s++) { while (k > 0 && zz < z[k]) k--; while (k < m.nz - 2 && zz > z[k + 1]) k++; const e = 3 * (k * m.nq + cell(x, y)), l = Math.hypot(vec[e], vec[e + 1], vec[e + 2]); if (!(l > 0)) break; x = Math.abs(x + vec[e] / l * ds); y = Math.abs(y + vec[e + 1] / l * ds); zz += vec[e + 2] / l * ds; if (x > bx) x = 2 * bx - x; if (y > by) y = 2 * by - y; if (zz > W) break; if (s % 3 === 0) p.push(x, y, Math.max(0, zz)); }
    if (p.length > 90) out.push({ p, n: p.length / 3, len: p.length / 3 * .003, ph: rnd() }); } }
  return out;
}
const F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
function neighbours(m) {
  const nb = new Int32Array(m.ne * 6).fill(-1), M = new Map(), N = m.nn;
  for (let e = 0; e < m.ne; e++) for (let f = 0; f < 6; f++) {
    let lo = 1e9, hi = -1, s = 0; for (const c of F[f]) { const n = m.hex[8 * e + c]; if (n < lo) lo = n; if (n > hi) hi = n; s += n; }
    const k = (lo * N + hi) * 4 * N + s, o = M.get(k); if (o === undefined) M.set(k, 6 * e + f); else { nb[6 * e + f] = o / 6 | 0; nb[o] = e; M.delete(k); }
  }
  return nb;
}
const lut = c => { const n = 256, d = new Uint8Array(n * 4), P = c.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))); for (let i = 0; i < n; i++) { const t = i / (n - 1) * (P.length - 1), a = Math.min(P.length - 2, t | 0), u = t - a; for (let k = 0; k < 3; k++) d[4 * i + k] = P[a][k] * (1 - u) + P[a + 1][k] * u; d[4 * i + 3] = 255; } return tex(d, n); };
const tex = (d, n) => { const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
let _dot; const dot = () => { if (_dot) return _dot; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return _dot = new THREE.CanvasTexture(c); };
export class View {
  constructor(host, dir, probe) {
    this.host = host; this.probe = probe; const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); host.prepend(r.domElement); r.domElement.setAttribute('aria-hidden', 'true');
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, .02, 30); this.dir = new THREE.Vector3(...dir).normalize();
    const c = this.ctl = new OrbitControls(this.cam, r.domElement); r.domElement.style.touchAction = 'pan-y'; c.enablePan = false; c.enableZoom = false; c.addEventListener('change', () => this.draw());
    r.domElement.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .003)); } }, { passive: false });
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tx: { value: null }, lo: { value: 0 }, hi: { value: 1 }, bands: { value: 0 }, iso: { value: 1e9 }, mesh: { value: 1 }, op: { value: 1 }, ink: { value: new THREE.Color(.06, .08, .15) } },
      vertexShader: 'attribute float val;attribute vec2 q;varying float v;varying vec2 u;varying vec3 p;void main(){v=val;u=q;vec4 a=modelViewMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*a;}',
      fragmentShader: `uniform sampler2D tx;uniform float lo,hi,bands,iso,mesh,op;uniform vec3 ink;varying float v;varying vec2 u;varying vec3 p;
      void main(){float t=(v-lo)/(hi-lo);if(bands>0.)t=(floor(clamp(t,0.,.9999)*bands)+.5)/bands;vec3 c=texture2D(tx,vec2(clamp(t,.002,.998),.5)).rgb;
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));float l=.80+.20*abs(dot(n,normalize(vec3(-.35,.55,.75))));c*=l;
      float f=fwidth(v);if(iso<1e8&&f>0.)c=mix(vec3(.80,.08,.12),c,smoothstep(.8,1.8,abs(v-iso)/f));
      vec2 w=fwidth(u);vec2 d=min(u,1.-u)/max(w,vec2(1e-5));float e=1.-smoothstep(.35,1.15,min(d.x,d.y));e*=1.-smoothstep(.12,.34,max(w.x,w.y));float k=e*.5*mesh;gl_FragColor=vec4(mix(c,ink,k),mix(op,max(op,.55),op<1.?k*1.4:0.));}` });
    this.g = new THREE.Group(); this.scene.add(this.g); this.mesh = null; this.ray = new THREE.Raycaster();
    new ResizeObserver(() => this.size()).observe(host); this.size();
    const pick = e => { if (this.hit?.(e)) return; if (e.pointerType === 'mouse' && e.buttons) return; this._e = e; if (!this._p) this._p = requestAnimationFrame(() => { this._p = 0; this.pick(this._e); }); };
    r.domElement.addEventListener('pointermove', e => e.pointerType === 'mouse' && pick(e)); r.domElement.addEventListener('click', e => { this.tap = true; pick(e); });
    host.addEventListener('pointerdown', e => { if (e.target === r.domElement && this.hit?.(e)) { c.enabled = false; this.drag = true; } }, true); r.domElement.addEventListener('pointermove', e => { if (this.drag) this.hit(e); }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (this.drag) { c.enabled = true; this.drag = false; } });
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.m && !this.touched) this.home(); this.draw(); }
  draw() { if (this._d) return; this._d = requestAnimationFrame(() => { this._d = 0; this.r.render(this.scene, this.cam); this.after?.(); }); }
  centre() { return this.m.box[0].map((x, i) => (x + this.m.box[1][i]) / 2); }
  project(x, y, z) { const c = this.centre(), v = this._v ??= new THREE.Vector3(); v.set(x - c[0], y - c[1], c[2] - z).project(this.cam); return [(v.x + 1) / 2 * this.host.clientWidth, (1 - v.y) / 2 * this.host.clientHeight]; }
  /* fly to a point of the model; w, h = size in m that has to fit */
  look(p, dir, w, h) {
    this.touched = true; const c = this.centre(), t = new THREE.Vector3(p[0] - c[0], p[1] - c[1], c[2] - p[2]), k = Math.tan(this.cam.fov * Math.PI / 360), d = Math.max(h / 2 / k, w / 2 / k / this.cam.aspect), to = new THREE.Vector3(...dir).normalize().multiplyScalar(d).add(t), p0 = this.cam.position.clone(), t0 = this.ctl.target.clone(), T0 = performance.now(), id = this._l = (this._l ?? 0) + 1, D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600;
    const step = n => { if (id !== this._l) return; const s = D ? Math.min(1, Math.max(0, (n - T0) / D)) : 1, u = s * s * (3 - 2 * s); this.cam.position.lerpVectors(p0, to, u); this.ctl.target.lerpVectors(t0, t, u); this.ctl.update(); this.draw(); if (s < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  /* flux arrows on the side and cut faces: one per 25 mm field, where most flows; t(e) = 0..1 gives the length */
  arrows(o, X) {
    if (this.arr) { this.g.remove(this.arr); this.arr.geometry.dispose(); this.arr = null; } if (!o) return; const B = new Map(), n = [0, 0, 0], G = .025;
    for (let f = 0; f < this.el.length; f++) { const i = 18 * f, u = [0, 1, 2].map(k => X[i + 3 + k] - X[i + k]), v = [0, 1, 2].map(k => X[i + 6 + k] - X[i + k]); n[0] = u[1] * v[2] - u[2] * v[1]; n[1] = u[2] * v[0] - u[0] * v[2]; n[2] = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(...n); if (!l || Math.abs(n[2]) > .3 * l) continue;
      const N = n.map(x => -x / l), c = [0, 1, 2].map(k => (X[i + k] + X[i + 6 + k]) / 2), e = this.el[f], V = [o.vec[3 * e], o.vec[3 * e + 1], -o.vec[3 * e + 2]], s = V[0] * N[0] + V[1] * N[1] + V[2] * N[2], t = V.map((x, k) => x - s * N[k]), a = Math.hypot(...t); if (!(a > 0)) continue;
      const ax = Math.abs(N[0]) > Math.abs(N[1]) ? 0 : 1, k = `${ax}${N[ax] > 0}${Math.floor(c[1 - ax] / G)},${Math.floor(c[2] / G)}`, q = B.get(k); if (!q || a > q.a * 1.02) B.set(k, { a, c, N, t: t.map(x => x / a) }); }
    const P = [], C = [], tri = (q, L, w, d, col) => { const s = [q.N[1] * q.t[2] - q.N[2] * q.t[1], q.N[2] * q.t[0] - q.N[0] * q.t[2], q.N[0] * q.t[1] - q.N[1] * q.t[0]], pt = (a, b) => { for (let k = 0; k < 3; k++) P.push(q.c[k] + q.t[k] * a + s[k] * b + q.N[k] * d); C.push(...col); }, h = L * .5, H = Math.min(L * .55, .009) + (w - .0012), y = w * 2.6; pt(-h, -w); pt(h - H, -w); pt(h - H, w); pt(-h, -w); pt(h - H, w); pt(-h, w); pt(h - H, -y); pt(h, 0); pt(h - H, y); };
    for (const q of B.values()) { const L = .010 + .013 * Math.max(0, Math.min(1, o.t(q.a))); tri(q, L + .003, .0022, .0016, [.05, .07, .16]); tri(q, L, .0012, .0022, [1, 1, 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); this.arr = new THREE.Mesh(g, this.amat ??= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.arr.frustumCulled = false; this.g.add(this.arr);
  }
  zoom(f) { this.touched = true; const v = this.cam.position.clone().sub(this.ctl.target); v.setLength(Math.max(.15, Math.min(8, v.length() * f))); this.cam.position.copy(this.ctl.target).add(v); this.ctl.update(); this.draw(); }
  home(dir) { if (dir) this.dir.set(...dir).normalize(); const [a, b] = this.m.box, s = b.map((x, i) => x - a[i] + (i === 1 ? this.head ?? 0 : 0)), R = Math.hypot(...s) / 2, t = Math.tan(this.cam.fov * Math.PI / 360), d = R / Math.sin(Math.atan(t * Math.min(1, this.cam.aspect * 1.25))) * 1.02; this._l = (this._l ?? 0) + 1; this.ctl.target.set(0, (this.head ?? 0) / 2, 0); this.cam.position.copy(this.dir).multiplyScalar(d).add(this.ctl.target); this.ctl.update(); this.draw(); }
  // o: {show(e), val(node) | cell(e), colors, lo, hi, bands, iso, mesh, pos}
  geom(m, o, vis) {
    const P = o.pos ?? m.pos, H = m.hex; let n = 0; for (let i = 0; i < m.nb.length; i++) if (vis[i / 6 | 0] && (m.nb[i] < 0 || !vis[m.nb[i]])) n++;
    const X = new Float32Array(n * 18), V = new Float32Array(n * 6), Q = new Float32Array(n * 12), E = new Uint32Array(n), I = new Uint32Array(n * 6), c0 = this.centre(), K = [0, 1, 2, 0, 2, 3], UV = [0, 0, 1, 0, 1, 1, 0, 1]; let f = 0;
    for (let e = 0; e < m.ne; e++) if (vis[e]) for (let s = 0; s < 6; s++) { const b = m.nb[6 * e + s]; if (b >= 0 && vis[b]) continue;
      for (let k = 0; k < 6; k++) { const c = K[k], nd = H[8 * e + F[s][c]], i = 6 * f + k; I[i] = nd; X[3 * i] = P[3 * nd] - c0[0]; X[3 * i + 1] = P[3 * nd + 1] - c0[1]; X[3 * i + 2] = c0[2] - P[3 * nd + 2]; V[i] = o.cell ? o.cell(e) : o.val[nd]; Q[2 * i] = UV[2 * c]; Q[2 * i + 1] = UV[2 * c + 1]; } E[f++] = e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('val', new THREE.BufferAttribute(V, 1)); g.setAttribute('q', new THREE.BufferAttribute(Q, 2)); return { g, X, E, I, n };
  }
  /* new node positions for the same picture (animation) */
  move(P) { const a = this.mesh?.geometry.attributes.position, I = this.I, c0 = this.centre(); if (!a) return; for (let i = 0; i < I.length; i++) { const n = 3 * I[i]; a.array[3 * i] = P[n] - c0[0]; a.array[3 * i + 1] = P[n + 1] - c0[1]; a.array[3 * i + 2] = c0[2] - P[n + 2]; } a.needsUpdate = true; this.o.pos = P; this.draw(); }
  /* loads and supports: arrows {p, d, l, c}, cones {p, d, c}, planes {p, n, w, h, c}; model coordinates in m */
  decor(L) {
    if (this.dec) { this.g.remove(this.dec); this.dec.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } const G = this.dec = new THREE.Group(), c = this.centre(), at = p => new THREE.Vector3(p[0] - c[0], p[1] - c[1], c[2] - p[2]), dir = d => new THREE.Vector3(d[0], d[1], -d[2]).normalize(), up = new THREE.Vector3(0, 1, 0), M = (col, o = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: o < 1, opacity: o, side: THREE.DoubleSide, depthWrite: o === 1 });
    for (const q of L) { let g; if (q.t === 'arrow') { g = new THREE.Group(); const r = q.r ?? .004, h = r * 5, a = new THREE.Mesh(new THREE.CylinderGeometry(r, r, q.l - h, 10).translate(0, (q.l - h) / 2, 0), M(q.c)), b = new THREE.Mesh(new THREE.ConeGeometry(r * 2.8, h, 14).translate(0, q.l - h / 2, 0), M(q.c)); g.add(a, b); g.quaternion.setFromUnitVectors(up, dir(q.d)); g.userData.w = q.wind; }
      if (q.t === 'cone') { g = new THREE.Mesh(new THREE.ConeGeometry(.022, .045, 4).translate(0, -.0225, 0), M(q.c)); g.quaternion.setFromUnitVectors(up, dir(q.d)); g.material.depthTest = false; g.renderOrder = 4; }
      if (q.t === 'plane') { g = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), M(q.c, q.o ?? .16)); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir(q.n)); }
      g.position.copy(at(q.p)); G.add(g); }
    this.g.add(G); this.draw();
  }
  /* light points on flow lines; L = [{p, n, ph}] in model coordinates, keep(x, y, z) = inside the visible part */
  points(L, col, keep) {
    if (this.pt) { this.g.remove(this.pt); this.pt.geometry.dispose(); this.pt = null; } this.fl = L && { L, keep }; if (!L) return this.draw(); const k = 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.length * k * 3).fill(99), 3)); const C = new Float32Array(L.length * k * 3), q = new THREE.Color(col); for (let i = 0; i < L.length * k; i++) { const f = [1, .5, .22][i % k]; C.set([q.r * f, q.g * f, q.b * f], 3 * i); } g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    this.pt = new THREE.Points(g, new THREE.PointsMaterial({ size: .02, map: dot(), vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.pt.frustumCulled = false; this.pt.renderOrder = 5; this.g.add(this.pt); this.flow(this.ft ?? 0);
  }
  flow(t) {
    this.ft = t; if (!this.pt) return; const { L, keep } = this.fl, a = this.pt.geometry.attributes.position, A = a.array, c = this.centre(); let i = 0;
    for (const l of L) for (let k = 0; k < 3; k++, i += 3) { const s = ((t * .06 / l.len + l.ph) % 1) * (l.n - 1) - k * .006 / .003; if (s < 0) { A[i] = 99; continue; } const j = s | 0, f = s - j, q = l.p, b = Math.min(j + 1, l.n - 1), x = q[3 * j] + (q[3 * b] - q[3 * j]) * f, y = q[3 * j + 1] + (q[3 * b + 1] - q[3 * j + 1]) * f, z = q[3 * j + 2] + (q[3 * b + 2] - q[3 * j + 2]) * f; if (keep(x, y, z)) { A[i] = x - c[0]; A[i + 1] = y - c[1]; A[i + 2] = c[2] - z; } else A[i] = 99; }
    a.needsUpdate = true; this.draw();
  }
  /* run f(seconds) while the picture is on the screen */
  play(f) { const id = this._a = (this._a ?? 0) + 1; if (!f) return; if (!this._io) { this.seen = true; this._io = new IntersectionObserver(e => { this.seen = e.at(-1).isIntersecting; }); this._io.observe(this.host); } let s = 0, last = performance.now(); const step = n => { if (id !== this._a) return; const d = Math.min(.05, (n - last) / 1000); last = n; if (this.seen) { s += d; f(s); } requestAnimationFrame(step); }; requestAnimationFrame(step); }
  set(m, o) {
    const nw = this.m !== m; this.m = m; this.o = o; const vis = new Uint8Array(m.ne); for (let e = 0; e < m.ne; e++) vis[e] = o.show(e) ? 1 : 0; const { g, X, E, I, n } = this.geom(m, o, vis); this.el = E; this.I = I;
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.g.add(this.mesh); }
    const u = this.mat.uniforms; u.tx.value?.dispose(); if (o.palette) { const d = new Uint8Array(o.palette.length * 4); o.palette.forEach((h, i) => { for (let k = 0; k < 3; k++) d[4 * i + k] = parseInt(h.slice(1 + 2 * k, 3 + 2 * k), 16); d[4 * i + 3] = 255; }); u.tx.value = tex(d, o.palette.length); u.lo.value = -.5; u.hi.value = o.palette.length - .5; u.bands.value = 0; } else { u.tx.value = lut(o.colors); u.lo.value = o.lo; u.hi.value = o.hi; u.bands.value = o.bands ?? 0; }
    u.iso.value = o.iso ?? 1e9; u.mesh.value = o.mesh ? 1 : 0; const gl = !!o.glass; u.op.value = gl ? .26 : 1; u.ink.value.set(gl ? 0xc6d4ff : 0x0f1426); this.mat.transparent = gl; this.mat.depthWrite = !gl;
    if (this.core) { this.g.remove(this.core); this.core.geometry.dispose(); this.core = null; }
    if (gl && o.core) { const cv = vis.map((x, e) => x && o.core(e) ? 1 : 0), k = this.geom(m, o, cv); if (k.n) { const M = this.cmat ??= this.mat.clone(); for (const q of ['tx', 'lo', 'hi', 'bands', 'iso']) M.uniforms[q].value = u[q].value; M.uniforms.op.value = .8; M.uniforms.mesh.value = 0; M.transparent = true; M.depthWrite = true; this.core = new THREE.Mesh(k.g, M); this.core.frustumCulled = false; this.core.renderOrder = -1; this.g.add(this.core); } else k.g.dispose(); } this.faces = n; this.arrows(o.arrows, X); if (nw && !this.touched) this.home(); this.draw();
  }
  pick(e) {
    if (!this.mesh) return; const b = this.host.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const h = this.ray.intersectObject(this.mesh, false)[0]; if (!h) { this.tap = false; return; }
    const f = h.faceIndex >> 1, el = this.el[f], P = this.mesh.geometry.attributes.position.array, k = h.faceIndex * 9; let bi = 0, bd = 1e9; for (let i = 0; i < 3; i++) { const d = Math.hypot(P[k + 3 * i] - h.point.x, P[k + 3 * i + 1] - h.point.y, P[k + 3 * i + 2] - h.point.z); if (d < bd) { bd = d; bi = i; } }
    const m = this.m, o = this.o, c0 = m.box[0].map((x, i) => (x + m.box[1][i]) / 2), x = [P[k + 3 * bi] + c0[0], P[k + 3 * bi + 1] + c0[1], c0[2] - P[k + 3 * bi + 2]], q = o.pos ?? m.pos; let nd = 0; bd = 1e9; for (let c = 0; c < 8; c++) { const n = m.hex[8 * el + c], d = Math.hypot(q[3 * n] - x[0], q[3 * n + 1] - x[1], q[3 * n + 2] - x[2]); if (d < bd) { bd = d; nd = n; } } const tap = this.tap; this.tap = false; this.probe(el, nd, [h.point.x + c0[0], h.point.y + c0[1], c0[2] - h.point.z], tap);
  }
}

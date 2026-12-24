// Real finite element meshes in the browser. Elements can be cut away; faces are drawn only where the neighbour is hidden.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const T = { float32: Float32Array, int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array };
export async function load(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), m = { ...h, a: {} };
  for (const [k, q] of Object.entries(h.arrays)) { const v = new T[q.t](b, 4 + n + q.o, q.n); m.a[k] = q.t === 'int16' ? Float32Array.from(v, x => x * q.s) : v; }
  if (m.nz) {                                            // extruded mesh: plane quads times layers
    const { xy, z, quads } = m.a, N = m.nn, P = m.pos = new Float32Array(N * 3), H = m.hex = new Uint32Array(m.ne * 8);
    for (let k = 0, i = 0; k < m.nz; k++) for (let j = 0; j < m.n2; j++, i++) { P[3 * i] = xy[2 * j]; P[3 * i + 1] = xy[2 * j + 1]; P[3 * i + 2] = z[k]; }
    for (let k = 0, e = 0; k < m.nz - 1; k++) for (let j = 0; j < m.nq; j++, e++) for (let c = 0; c < 4; c++) { H[8 * e + c] = quads[4 * j + c] + k * m.n2; H[8 * e + 4 + c] = H[8 * e + c] + m.n2; }
  } else { m.pos = Float32Array.from(m.a.xyz, x => x / 1000); m.hex = m.a.hex; }
  m.mat = m.a.mat; const C = m.cen = new Float32Array(m.ne * 3); m.box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
  for (let e = 0; e < m.ne; e++) for (let d = 0; d < 3; d++) { let s = 0; for (let c = 0; c < 8; c++) { const x = m.pos[3 * m.hex[8 * e + c] + d]; s += x; if (x < m.box[0][d]) m.box[0][d] = x; if (x > m.box[1][d]) m.box[1][d] = x; } C[3 * e + d] = s / 8; }
  m.nb = neighbours(m); return m;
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
export class View {
  constructor(host, dir, probe) {
    this.host = host; this.probe = probe; const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); host.prepend(r.domElement); r.domElement.setAttribute('aria-hidden', 'true');
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 1, .02, 30); this.dir = new THREE.Vector3(...dir).normalize();
    const c = this.ctl = new OrbitControls(this.cam, r.domElement); r.domElement.style.touchAction = 'pan-y'; c.enablePan = false; c.enableZoom = false; c.addEventListener('change', () => this.draw());
    r.domElement.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .003)); } }, { passive: false });
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tx: { value: null }, lo: { value: 0 }, hi: { value: 1 }, bands: { value: 0 }, iso: { value: 1e9 }, mesh: { value: 1 } },
      vertexShader: 'attribute float val;attribute vec2 q;varying float v;varying vec2 u;varying vec3 p;void main(){v=val;u=q;vec4 a=modelViewMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*a;}',
      fragmentShader: `uniform sampler2D tx;uniform float lo,hi,bands,iso,mesh;varying float v;varying vec2 u;varying vec3 p;
      void main(){float t=(v-lo)/(hi-lo);if(bands>0.)t=(floor(clamp(t,0.,.9999)*bands)+.5)/bands;vec3 c=texture2D(tx,vec2(clamp(t,.002,.998),.5)).rgb;
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));float l=.80+.20*abs(dot(n,normalize(vec3(-.35,.55,.75))));c*=l;
      float f=fwidth(v);if(iso<1e8&&f>0.)c=mix(vec3(.80,.08,.12),c,smoothstep(.8,1.8,abs(v-iso)/f));
      vec2 w=fwidth(u);vec2 d=min(u,1.-u)/max(w,vec2(1e-5));float e=1.-smoothstep(.35,1.15,min(d.x,d.y));e*=1.-smoothstep(.12,.34,max(w.x,w.y));gl_FragColor=vec4(mix(c,vec3(.06,.08,.15),e*.5*mesh),1.);}` });
    this.g = new THREE.Group(); this.scene.add(this.g); this.mesh = null; this.ray = new THREE.Raycaster();
    new ResizeObserver(() => this.size()).observe(host); this.size();
    const pick = e => { if (e.pointerType === 'mouse' && e.buttons) return; this._e = e; if (!this._p) this._p = requestAnimationFrame(() => { this._p = 0; this.pick(this._e); }); };
    r.domElement.addEventListener('pointermove', e => e.pointerType === 'mouse' && pick(e)); r.domElement.addEventListener('click', pick);
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.m && !this.touched) this.home(); this.draw(); }
  draw() { if (this._d) return; this._d = requestAnimationFrame(() => { this._d = 0; this.r.render(this.scene, this.cam); }); }
  zoom(f) { this.touched = true; const v = this.cam.position.clone().sub(this.ctl.target); v.setLength(Math.max(.15, Math.min(8, v.length() * f))); this.cam.position.copy(this.ctl.target).add(v); this.ctl.update(); this.draw(); }
  home(dir) { if (dir) this.dir.set(...dir).normalize(); const [a, b] = this.m.box, s = b.map((x, i) => x - a[i]), R = Math.hypot(...s) / 2, t = Math.tan(this.cam.fov * Math.PI / 360), d = R / Math.sin(Math.atan(t * Math.min(1, this.cam.aspect * 1.25))) * 1.02; this.ctl.target.set(0, 0, 0); this.cam.position.copy(this.dir).multiplyScalar(d); this.ctl.update(); this.draw(); }
  // o: {show(e), val(node) | cell(e), colors, lo, hi, bands, iso, mesh, pos}
  set(m, o) {
    const nw = this.m !== m; this.m = m; this.o = o; const P = o.pos ?? m.pos, H = m.hex, vis = new Uint8Array(m.ne); for (let e = 0; e < m.ne; e++) vis[e] = o.show(e) ? 1 : 0;
    let n = 0; for (let i = 0; i < m.nb.length; i++) if (vis[i / 6 | 0] && (m.nb[i] < 0 || !vis[m.nb[i]])) n++;
    const X = new Float32Array(n * 18), V = new Float32Array(n * 6), Q = new Float32Array(n * 12), E = this.el = new Uint32Array(n), c0 = m.box[0].map((x, i) => (x + m.box[1][i]) / 2), K = [0, 1, 2, 0, 2, 3], UV = [0, 0, 1, 0, 1, 1, 0, 1]; let f = 0;
    for (let e = 0; e < m.ne; e++) if (vis[e]) for (let s = 0; s < 6; s++) { const b = m.nb[6 * e + s]; if (b >= 0 && vis[b]) continue;
      for (let k = 0; k < 6; k++) { const c = K[k], nd = H[8 * e + F[s][c]], i = 6 * f + k; X[3 * i] = P[3 * nd] - c0[0]; X[3 * i + 1] = P[3 * nd + 1] - c0[1]; X[3 * i + 2] = c0[2] - P[3 * nd + 2]; V[i] = o.cell ? o.cell(e) : o.val[nd]; Q[2 * i] = UV[2 * c]; Q[2 * i + 1] = UV[2 * c + 1]; } E[f++] = e; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('val', new THREE.BufferAttribute(V, 1)); g.setAttribute('q', new THREE.BufferAttribute(Q, 2));
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.g.add(this.mesh); }
    const u = this.mat.uniforms; u.tx.value?.dispose(); if (o.palette) { const d = new Uint8Array(o.palette.length * 4); o.palette.forEach((h, i) => { for (let k = 0; k < 3; k++) d[4 * i + k] = parseInt(h.slice(1 + 2 * k, 3 + 2 * k), 16); d[4 * i + 3] = 255; }); u.tx.value = tex(d, o.palette.length); u.lo.value = -.5; u.hi.value = o.palette.length - .5; u.bands.value = 0; } else { u.tx.value = lut(o.colors); u.lo.value = o.lo; u.hi.value = o.hi; u.bands.value = o.bands ?? 0; }
    u.iso.value = o.iso ?? 1e9; u.mesh.value = o.mesh ? 1 : 0; this.faces = n; if (nw && !this.touched) this.home(); this.draw();
  }
  pick(e) {
    if (!this.mesh) return; const b = this.host.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const h = this.ray.intersectObject(this.mesh, false)[0]; if (!h) return;
    const f = h.faceIndex >> 1, el = this.el[f], P = this.mesh.geometry.attributes.position.array, k = h.faceIndex * 9; let bi = 0, bd = 1e9; for (let i = 0; i < 3; i++) { const d = Math.hypot(P[k + 3 * i] - h.point.x, P[k + 3 * i + 1] - h.point.y, P[k + 3 * i + 2] - h.point.z); if (d < bd) { bd = d; bi = i; } }
    const m = this.m, o = this.o, c0 = m.box[0].map((x, i) => (x + m.box[1][i]) / 2), x = [P[k + 3 * bi] + c0[0], P[k + 3 * bi + 1] + c0[1], c0[2] - P[k + 3 * bi + 2]], q = o.pos ?? m.pos; let nd = 0; bd = 1e9; for (let c = 0; c < 8; c++) { const n = m.hex[8 * el + c], d = Math.hypot(q[3 * n] - x[0], q[3 * n + 1] - x[1], q[3 * n + 2] - x[2]); if (d < bd) { bd = d; nd = n; } } this.probe(el, nd);
  }
}

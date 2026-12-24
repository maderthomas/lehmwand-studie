// Procedural canvas textures. Every texture covers a square of `size` metres and repeats in metres (UVs are in metres).
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export { rng };

const cache = new Map();
let aniso = 4;
export function setAnisotropy(a) { aniso = a; }

function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
function finish(c, size, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// tileable value noise drawn as soft blotches
function blotches(x, n, r, count, colours, alpha, rad) {
  for (let i = 0; i < count; i++) {
    const cx = r() * n, cy = r() * n, R = rad * (.5 + r()) * n, col = colours[(r() * colours.length) | 0];
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (cx + dx + R < 0 || cx + dx - R > n || cy + dy + R < 0 || cy + dy - R > n) continue;
      const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, R);
      g.addColorStop(0, `rgba(${col},${alpha})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.fillRect(cx + dx - R, cy + dy - R, 2 * R, 2 * R);
    }
  }
}
function grain(x, n, r, amp) {
  const d = x.getImageData(0, 0, n, n), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = (r() - .5) * amp; p[i] += v; p[i + 1] += v; p[i + 2] += v; }
  x.putImageData(d, 0, 0);
}
function strands(x, bx, n, r, { count, len, w, colours, angle = () => r() * Math.PI, bend = .15 }) {
  for (let i = 0; i < count; i++) {
    const cx = r() * n, cy = r() * n, a = angle(), L = len * n * (.5 + r()), c = colours[(r() * colours.length) | 0], b = (r() - .5) * bend * L;
    const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2, lw = w * (.6 + .8 * r());
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      const X = cx + ox, Y = cy + oy; if (X < -L || X > n + L || Y < -L || Y > n + L) continue;
      for (const [q, st, o] of [[x, 'rgba(40,24,8,.35)', lw * .5], [x, c, 0], [bx, `rgb(${120 + 130 * r() | 0},0,0)`.replace(/rgb\((\d+),0,0\)/, 'rgb($1,$1,$1)'), 0]]) {
        q.strokeStyle = st; q.lineWidth = lw; q.beginPath(); q.moveTo(X - dx + o, Y - dy + o);
        q.quadraticCurveTo(X - dy / L * b * 2 + o, Y + dx / L * b * 2 + o, X + dx + o, Y + dy + o); q.stroke();
      }
    }
  }
}

const make = {
  fine_plaster(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#b48a64'; x.fillRect(0, 0, n, n); y.fillStyle = '#808080'; y.fillRect(0, 0, n, n);
    blotches(x, n, r, 50, ['206,168,128', '150,108,76', '176,134,100'], .22, .2);
    blotches(y, n, r, 90, ['160,160,160', '96,96,96'], .3, .07);
    strands(x, y, n, r, { count: 70, len: .025, w: 1.1, colours: ['#e6cf9a', '#a98152', '#d8b97d'] });
    grain(x, n, r, 20); grain(y, n, r, 46); return [c, b, .30, { roughness: .96, bumpScale: .9 }]; },
  base_plaster(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#a5794f'; x.fillRect(0, 0, n, n); y.fillStyle = '#777'; y.fillRect(0, 0, n, n);
    blotches(x, n, r, 60, ['190,146,100', '128,88,58'], .28, .14);
    strands(x, y, n, r, { count: 420, len: .06, w: 1.8, colours: ['#dcbd7c', '#c79f5f', '#8a6238'] });
    grain(x, n, r, 44); grain(y, n, r, 90); return [c, b, .30, { roughness: 1, bumpScale: 1.6 }]; },
  clay(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#9b7454'; x.fillRect(0, 0, n, n); y.fillStyle = '#707070'; y.fillRect(0, 0, n, n);
    blotches(x, n, r, 70, ['172,132,96', '116,82,58', '150,120,98'], .3, .12);
    for (let i = 0; i < 900; i++) { const s = 1 + 5 * r() ** 3, a = r() * n, d = r() * n, g = 110 + 90 * r();
      x.fillStyle = `rgba(${g + 18 | 0},${g | 0},${g - 22 | 0},.75)`; x.beginPath(); x.ellipse(a, d, s, s * (.6 + .4 * r()), r() * 3, 0, 7); x.fill();
      y.fillStyle = `rgba(210,210,210,.8)`; y.beginPath(); y.arc(a, d, s, 0, 7); y.fill(); }
    grain(x, n, r, 40); grain(y, n, r, 70); return [c, b, .30, { roughness: 1, bumpScale: 1.6 }]; },
  lightclay(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);     // light clay with straw / expanded aggregate
    x.fillStyle = '#9c7f5e'; x.fillRect(0, 0, n, n); y.fillStyle = '#707070'; y.fillRect(0, 0, n, n);
    blotches(x, n, r, 70, ['176,146,110', '126,96,70'], .3, .1);
    for (let i = 0; i < 520; i++) { const s = 3 + 8 * r() ** 2, a = r() * n, d = r() * n, g = 70 + 40 * r();
      x.fillStyle = `rgba(${g + 26 | 0},${g + 6 | 0},${g - 14 | 0},.8)`; x.beginPath(); x.ellipse(a, d, s, s * .75, r() * 3, 0, 7); x.fill();
      x.fillStyle = 'rgba(226,202,166,.45)'; x.beginPath(); x.arc(a - s * .25, d - s * .25, s * .5, 0, 7); x.fill();
      y.fillStyle = 'rgba(30,30,30,.8)'; y.beginPath(); y.arc(a, d, s, 0, 7); y.fill(); }
    strands(x, y, n, r, { count: 260, len: .07, w: 2, colours: ['#e3c987', '#cfae6c'] });
    grain(x, n, r, 36); return [c, b, .30, { roughness: 1, bumpScale: 2 }]; },
  woodfibre(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#a07a4b'; x.fillRect(0, 0, n, n); y.fillStyle = '#505050'; y.fillRect(0, 0, n, n);
    strands(x, y, n, r, { count: 5200, len: .055, w: 1.2, bend: .5, colours: ['#c39a62', '#b58a52', '#8d673a', '#d2ae78', '#a97f4a'] });
    grain(x, n, r, 26); return [c, b, .16, { roughness: 1, bumpScale: 2.2 }]; },
  straw(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#a98534'; x.fillRect(0, 0, n, n); y.fillStyle = '#404040'; y.fillRect(0, 0, n, n);
    strands(x, y, n, r, { count: 1500, len: .16, w: 5, bend: .08, colours: ['#e2be5d', '#d3a944', '#f0d487', '#b98d30', '#c9a043', '#e9ca72'] });
    grain(x, n, r, 18); return [c, b, .22, { roughness: .8, bumpScale: 3 }]; },
  spruce(r) { const n = 512, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#d9b47c'; x.fillRect(0, 0, n, n); y.fillStyle = '#808080'; y.fillRect(0, 0, n, n);
    for (let i = 0; i < 44; i++) { const X = i * n / 44, w = 2 + 5 * r();
      x.fillStyle = `rgba(150,96,46,${.18 + .3 * r()})`; x.beginPath(); x.moveTo(X, 0);
      for (let t = 0; t <= n; t += 16) x.lineTo(X + 5 * Math.sin(t / n * 6.283 + i * .35), t);
      for (let t = n; t >= 0; t -= 16) x.lineTo(X + w + 5 * Math.sin(t / n * 6.283 + i * .35), t); x.fill(); }
    grain(x, n, r, 14); return [c, b, .10, { roughness: .75, bumpScale: .3 }]; },
  brick(r) { const n = 256, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#94503c'; x.fillRect(0, 0, n, n); y.fillStyle = '#888'; y.fillRect(0, 0, n, n);
    blotches(x, n, r, 60, ['168,98,74', '112,56,42', '88,48,40', '178,120,92'], .3, .12);
    blotches(y, n, r, 60, ['60,60,60', '200,200,200'], .4, .05);
    grain(x, n, r, 40); grain(y, n, r, 60); return [c, b, .25, { roughness: 1, bumpScale: 2 }]; },
  mortar(r) { const n = 256, [c, x] = canvas(n), [b, y] = canvas(n);
    x.fillStyle = '#b8ada0'; x.fillRect(0, 0, n, n); y.fillStyle = '#888'; y.fillRect(0, 0, n, n);
    grain(x, n, r, 50); grain(y, n, r, 90); return [c, b, .2, { roughness: 1, bumpScale: 1.4 }]; },
};

const PLAIN = {
  steel: { color: 0xe2e6e8, metalness: .92, roughness: .3, envMapIntensity: 2.6 },
  steel_dark: { color: 0xc4cacd, metalness: .92, roughness: .34, envMapIntensity: 2.2 },
  basalt: { color: 0x24292b, metalness: .1, roughness: .42, envMapIntensity: 1.2 },
  reed: { color: 0xcdb168, metalness: 0, roughness: .65 },
  wire: { color: 0x8a8f90, metalness: 1, roughness: .4 },
  pipe: { color: 0x2f8fe0, metalness: 0, roughness: .35 },
  rubber: { color: 0x33363a, metalness: 0, roughness: .8 },
};
const ALIAS = m => /^clay(1800|1400|1600|2000)/.test(m) ? 'clay' : /^clay/.test(m) ? 'lightclay' : m;

export function material(name) {
  const key = ALIAS(name);
  if (cache.has(key)) return cache.get(key);
  let m;
  if (make[key]) {
    let h = 7; for (const ch of key) h = h * 31 + ch.charCodeAt(0) | 0;
    const [c, b, size, o] = make[key](rng(h));
    m = new THREE.MeshStandardMaterial({ map: finish(c, size), bumpMap: finish(b, size, false), metalness: 0, ...o });
  } else m = new THREE.MeshStandardMaterial(PLAIN[key] || { color: 0xff00ff });
  m.name = key; cache.set(key, m); return m;
}

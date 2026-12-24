// Decoder of series_<variant>.json (format: src/hygro_web.py)
export function decode(S, q, y) {
  const b = Uint8Array.from(atob(q['y' + y]), c => c.charCodeAt(0)), n = S.frames, Z = S.z_mm.length; let p = 0;
  const u8 = (m, f) => { const o = []; for (let i = 0; i < n; i++) { const r = []; for (let j = 0; j < m; j++) r.push(f(b[p++])); o.push(r); } return o; }, one = f => u8(1, f).map(r => r[0]);
  const u16 = (m, k) => { const o = []; for (let i = 0; i < n; i++) { const r = []; for (let j = 0; j < m; j++, p += 2) r.push((b[p] + 256 * b[p + 1]) * k); o.push(r); } return o; };
  const T = u8(Z, v => v / 3.5 - 15), F = u8(Z, v => v / 250), W = u16(q.nl ?? q.layers.length, .05), tot = u16(1, .002).map(r => r[0]), mo = one(v => v / 40), mi = one(v => v / 40), rot = one(v => v), frost = one(v => v);
  return { T, F, W, tot, mo, mi, rot, frost };
}

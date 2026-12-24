// Glaser by hand: 90 cold days, vapour pressure as a taut string under the saturation curve. Same steps as src/hygro_hand.py.
export const DA = 2e-10, DAY = 86400;
export const ps = T => 610.5 * (T >= 0 ? Math.exp(17.269 * T / (237.3 + T)) : Math.exp(21.875 * T / (265.5 + T)));   // EN ISO 13788, below 0 C over ice
export const STD = { Te: -5, fe: 80, Ti: 20, fi: 50, days: 90 };
// L: [[material, mm, lambda, mu or null, mu of the standard case]]; null = clay plaster whose mu is chosen
export function glaser(L, mu, c = STD, Rse = .04, Rsi = .25, n = 20) {
  const rows = L.map(([m, t, lam, k, k0]) => { const u = k === null ? (m.startsWith('clay1800') && mu === 8 ? k0 : mu) : k; return { m, t, lam, mu: u, R: t / 1e3 / lam, sd: t / 1e3 * u }; });
  const RT = Rse + Rsi + rows.reduce((s, r) => s + r.R, 0), q = (c.Ti - c.Te) / RT, sd = [0], T = [c.Te + q * Rse], face = [0];
  for (const r of rows) { for (let i = 0; i < n; i++) { sd.push(sd.at(-1) + r.sd / n); T.push(T.at(-1) + q * r.R / n); } face.push(sd.length - 1); }
  const sat = T.map(ps), pe = c.fe / 100 * ps(c.Te), pi = c.fi / 100 * ps(c.Ti), P = [...sat], N = sd.length - 1; P[0] = Math.min(P[0], pe); P[N] = Math.min(P[N], pi);
  const h = [0]; for (let i = 1; i <= N; i++) { while (h.length > 1) { const a = h.at(-2), b = h.at(-1); if ((P[b] - P[a]) * (sd[i] - sd[b]) >= (P[i] - P[b]) * (sd[b] - sd[a])) h.pop(); else break; } h.push(i); }
  const sl = h.slice(1).map((b, k) => (P[b] - P[h[k]]) / (sd[b] - sd[h[k]])), S = sd[N], sec = c.days * DAY; let Mc = 0, best = 0, at = -1; const wet = [];
  for (let k = 0; k < sl.length - 1; k++) { const g = DA * (sl[k + 1] - sl[k]); if (g * sec > 1e-5) { Mc += g * sec; wet.push(h[k + 1]); if (g > best) { best = g; at = h[k + 1]; } } }
  const pv = []; for (let k = 0; k < h.length - 1; k++) for (let i = h[k]; i < h[k + 1]; i++) pv.push(P[h[k]] + sl[k] * (sd[i] - sd[h[k]])); pv.push(P[N]);
  const o = { rows, RT, q, sd, T, sat, pv, face, pe, pi, S, Mc, wet, at, phiMax: Math.max(...pv.slice(1, -1).map((p, i) => p / sat[i + 1])) };
  if (at >= 0) { const s = sd[at], p = sat[at]; o.gin = DA * (pi - p) / (S - s); o.gout = DA * (p - pe) / s; o.hand = (o.gin - o.gout) * sec; o.evap = DA * 500 * (1 / s + 1 / (S - s)) * 90 * DAY; }
  o.ok = at < 0 || (Mc <= 1 && o.evap > Mc); return o;
}

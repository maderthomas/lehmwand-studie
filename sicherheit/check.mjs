// Utilisation of one check from the fitted cubic surface of results/sens/structure.json (docs/sensitivity_structure.md)
export function check(m, x) {
  const z = m.params.map(p => ((p.tr === 'sqrt' ? Math.sqrt(x[p.id] + .01) : p.lin ? x[p.id] : Math.log(x[p.id])) - p.m) / p.s), n = z.length; let s = m.c0, k = 0, l = 0;
  for (let i = 0; i < n; i++) { s += m.a[i] * z[i]; for (let j = i; j < n; j++) { const q = z[i] * z[j]; s += m.b[k++] * q; if (m.c?.length) for (let h = j; h < n; h++) s += m.c[l++] * q * z[h]; } }
  return Math.exp(s);
}

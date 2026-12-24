// Language, number format, data loading, small DOM helpers.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ENT[c]);
// Both languages are in the document; CSS shows the one of <html lang>. svg = true for use inside SVG <text>.
export const T = (de, en, svg = false) => { const t = svg ? 'tspan' : 'span'; return `<${t} class="de">${de}</${t}><${t} class="en">${en}</${t}>`; };
export const fix = (v, n = 2) => Number(v).toFixed(n).replace('-', '\u2212');
export const N = (v, n = 2, svg = false) => { const s = fix(v, n); return n ? T(s.replace('.', ','), s, svg) : s; };
export const isEN = () => document.documentElement.lang === 'en';

const store = new Map();
export function load(name) {
  if (!store.has(name)) store.set(name, fetch('data/' + encodeURIComponent(name) + '.json').then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); }));
  return store.get(name);
}
export const tryLoad = name => load(name).catch(() => null);
export function pending(el, name) { el.innerHTML = `<p class="pending">${T('Datensatz fehlt noch: ', 'Dataset still missing: ')}${esc(name)}.json</p>`; }

export function setLang(l) {
  document.documentElement.lang = l; try { localStorage.setItem('lang', l); } catch { /* private mode */ }
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
  $$('[data-aria-en]').forEach(e => { e.dataset.ariaDe ??= e.getAttribute('aria-label'); e.setAttribute('aria-label', l === 'en' ? e.dataset.ariaEn : e.dataset.ariaDe); });
  dispatchEvent(new Event('langchange'));
}
export function segmented(host, items, on, cur) { // items [[value, html]]
  host.classList.add('seg'); host.setAttribute('role', 'group');
  host.innerHTML = items.map(([v, h]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === cur}">${h}</button>`).join('');
  const set = v => $$('button', host).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  host.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { set(b.dataset.v); on(b.dataset.v); } };
  return set;
}
export const VAR = { wood: ['Holz', 'Wood'], steel: ['Stahl', 'Steel'], hybrid: ['Hybrid', 'Hybrid'], optimised: ['Optimiert', 'Optimised'] };
export const INS = { woodfibre: ['Holzfaser', 'Wood fibre'], straw: ['Stroh', 'Straw'] };
export const MAT = {
  fine_plaster: ['Lehm-Feinputz', 'Fine clay plaster'], base_plaster: ['Lehm-Unterputz', 'Base clay plaster'], reed: ['Schilfrohrmatte', 'Reed mat'],
  woodfibre: ['Holzfaserdämmung', 'Wood-fibre insulation'], straw: ['Strohhäcksel (LOPAS)', 'Chopped straw (LOPAS)'], steel: ['Edelstahl 1.4404', 'Stainless steel 1.4404'],
  basalt: ['Basaltfaserstab', 'Basalt fibre rod'], spruce: ['Fichte', 'Spruce'], brick: ['Ziegelmauerwerk', 'Brick masonry'],
};
export const matName = m => MAT[m] || (/^clay/.test(m) ? [`Lehm ${m.slice(4)} kg/m³`, `Clay ${m.slice(4)} kg/m³`] : [m, m]);

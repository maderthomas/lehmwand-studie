// Starts every part on its own, so one missing file or error never blanks the rest.
import { $, $$, setLang, pending } from './util.js';

let lang = 'de'; try { lang = localStorage.getItem('lang') || 'de'; } catch { /* private mode */ }
setLang(lang); $$('[data-lang]').forEach(b => { b.onclick = () => setLang(b.dataset.lang); });

const parts = [['hero', '#hero3d'], ['field', '#field3d'], ['transient', '#transient'], ['assembly', '#assembly'], ['explorer', '#explorer'], ['report', '#solvers']];
const begun = new Map(), start = p => { if (!begun.has(p)) begun.set(p, run(p)); return begun.get(p); };
const run = async ([name, sel]) => {
  try { const m = await import(`./${name}.js`); window.__parts ??= {}; window.__parts[name] = await m[name](); }
  catch (e) { console.error(name, e); const h = $(sel); if (h) pending(h, name); }
};
const near = (p, el) => { const io = new IntersectionObserver(e => { if (e.some(q => q.isIntersecting)) { io.disconnect(); start(p); } }, { rootMargin: '900px' }); io.observe(el); };
start(parts[0]).then(() => parts.slice(1).forEach(p => near(p, $(p[1]))));
// A jump past parts that are still empty would land short once they fill: fill them all, then settle on the target.
async function jump(hash) {
  const el = hash.length > 1 && document.getElementById(hash.slice(1)); if (!el) return;
  let moved = false; const stop = () => { moved = true; }, ev = ['wheel', 'touchstart', 'keydown']; ev.forEach(k => addEventListener(k, stop, { passive: true, once: true }));
  await Promise.all(parts.map(start)); if (!moved) el.scrollIntoView(); ev.forEach(k => removeEventListener(k, stop));
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', () => jump(a.hash)));
jump(location.hash);

/* shared: data, number format, bars, colours, "is it on screen" */
export const $ = s => document.querySelector(s), N = (v, d = 1) => v.toFixed(d).replace('.', ',').replace('-', '−');
export const D = await (await fetch('data.json')).json(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const mk = (l, v, max, t, me, mark) => `<div class="bar ${me ? 'me' : ''}"><span>${l}</span><i><b style="width:${Math.min(100, v / max * 100)}%"></b>${mark ? `<u style="left:${mark / max * 100}%"></u>` : ''}</i><em>${t}</em></div>`;
export const css = (el, name) => { const p = document.createElement('i'); p.style.cssText = `display:none;color:var(${name})`; el.append(p); const c = getComputedStyle(p).color; p.remove(); return c; };
export const watch = (el, f) => { let on = false; new IntersectionObserver(e => { on = e[e.length - 1].isIntersecting; f?.(on); }, { rootMargin: '60px' }).observe(el); return () => on; };
export const DZ = D.zhub - D.zout, HUB = 'ABCD';
export async function copy(text, btn, src) {           // clipboard may be refused: then select the visible text
  const t = btn.textContent; try { await navigator.clipboard.writeText(text); btn.textContent = 'Kopiert'; }
  catch { getSelection().selectAllChildren(src); btn.textContent = 'Markiert, jetzt kopieren'; } setTimeout(() => { btn.textContent = t; }, 2200); }

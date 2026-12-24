// Assembly, step by step, from results/structure/assembly.json. The whole scene is a function of one number, t in [0, steps].
import * as THREE from 'three';
import { Stage, still, ease } from './stage.js';
import { Element, box } from './element.js';
import { material } from './textures.js';
import { $, $$, T, load, esc } from './util.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

export async function assembly() {
  const [steps, D] = await Promise.all([load('assembly'), load('designs')]), rec = D.designs.find(d => d.key === 'optimised'), host = $('#assembly'), n = steps.length;
  const place = { workshop: T('Werkstatt', 'Workshop'), site: T('Baustelle', 'On site') };
  host.innerHTML = `<div class="asm"><div><div id="a3d" class="stage"><p id="a-cap"></p></div><div class="play"><button type="button" id="a-prev" class="ghost" aria-label="Schritt zurück" data-aria-en="Previous step">‹</button><button type="button" class="btn" id="a-play"></button><button type="button" id="a-next" class="ghost" aria-label="Schritt weiter" data-aria-en="Next step">›</button><input type="range" id="a-scrub" min="0" max="${n * 100}" value="0" aria-label="Montagefortschritt" data-aria-en="Assembly progress"></div></div>
    <ol id="a-list">${steps.map((s, i) => `${i === 0 || steps[i - 1].place !== s.place ? `<li class="ph">${place[s.place] || esc(s.place)}</li>` : ''}<li><button type="button" data-i="${i}"><b>${i + 1}</b><span>${T(esc(s.title_de), esc(s.title_en))}</span></button><p>${T(esc(s.text_de), esc(s.text_en))}</p></li>`).join('')}</ol></div>`;
  const st = new Stage($('#a3d'), { pos: [-1.5, 1.25, 1.9], target: [0, 0, 0], fov: 30, fit: .95 });
  const el = new Element(rec.design, rec.geom, { strands: .5 }), m = rec.geom.marks, { B, H } = el, Z = z => el.Z(z);
  const panel = new THREE.Group(), wall = new THREE.Group(); st.scene.add(panel, wall);
  const P = {}, add = (name, objs, parent) => { const g = P[name] = new THREE.Group(); objs.forEach(o => g.add(o)); parent.add(g); return g; };
  const tag = k => { const out = []; for (const G of Object.values(el.parts)) for (const c of G.children) if (c.userData.tag === k) out.push(c); return out; };
  const all = k => [...el.parts[k].children], mesh = (g, mt) => { const q = new THREE.Mesh(g, typeof mt === 'string' ? material(mt) : mt); q.castShadow = q.receiveShadow = true; return q; };
  const sheet = (z, c, h = .0012) => mesh(box(B - .004, H - .004, h, 0, 0, Z(z)), new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  for (const k of ['frame', 'plate_in', 'head_plate', 'rods', 'ties', 'discs', 'plate_out']) add(k, tag(k), panel);
  add('fleece', [sheet(m.ins1 + .0006, 0xd8d0bd)], panel); add('mesh_in', all('meshI'), panel); add('insulation', all('insulation'), panel);
  add('fill_frame', tag('fill_frame'), panel); add('reed', all('reed'), panel); add('mesh_out', all('meshO'), panel); add('plaster_base', all('base'), panel);
  add('fabric', [sheet(rec.design.t_fine + .0003, 0xe9e4d6, .0006)], panel); add('plaster_fine', all('fine'), panel);
  const foam = new THREE.MeshStandardMaterial({ color: 0x2b2d2e, roughness: .95 }), tw = .01, ring = (h, z) => [box(tw, H, h, B / 2 + tw / 2, 0, z), box(tw, H, h, -B / 2 - tw / 2, 0, z), box(B + 2 * tw, tw, h, 0, H / 2 + tw / 2, z), box(B + 2 * tw, tw, h, 0, -H / 2 - tw / 2, z)];
  add('joint_tape', ring(.03, Z(.05)).map(g => mesh(g, foam)), panel); add('joint_clay', ring(.012, Z(.007)).map(g => mesh(g, 'base_plaster')), panel);
  add('masonry', all('wall'), wall); add('rail', all('rail'), wall); add('studs', tag('studs'), wall); add('nuts', tag('nuts'), wall); add('pipes', all('pipes'), wall); add('fill_wall', tag('fill_wall'), wall);
  // where each part comes from (local axes: +z outside, -z towards the wall)
  const IN = { frame: -.5, plate_in: -.3, head_plate: -.3, rods: .45, fleece: -.35, mesh_in: -.45, fill_frame: -.55, insulation: .5, ties: .35, reed: .42, plate_out: .5, mesh_out: .56, discs: .64, plaster_base: .4, fabric: .48, plaster_fine: .56, rail: .45, studs: .6, pipes: .35, fill_wall: .5, nuts: .6, joint_tape: .3, joint_clay: .4 };
  const at = {}; steps.forEach((s, i) => s.parts.forEach((p, j) => { at[p] = [i, j, s.parts.length]; }));
  const iE = at.element?.[0] ?? 8, iFlip = at.fleece?.[0] ?? 2, iBack = at.insulation?.[0] ?? 3, iWall = at.rail?.[0] ?? 6, up = -Math.PI / 2, v3 = (...a) => new THREE.Vector3(...a);
  const CAM = { w: [v3(-1.28, 1.24, 1.53), v3(0, -.02, 0)], s: [v3(-1.5, .75, 3.1), v3(.4, 0, .05)], e: [v3(-2.1, .4, 2.6), v3(.1, 0, .1)], hook: [v3(-.86, -.27, .50), v3(-.235, -.545, -.05)], end: [v3(-1.45, .5, 2.2), v3(0, 0, 0)] };
  const XR = new Set(['insulation', 'plaster_base', 'plaster_fine', 'fabric', 'reed', 'mesh_out', 'mesh_in', 'fleece', 'fill_frame', 'fill_wall', 'pipes', 'ties']); // hidden while the hook closes, so the head and keyhole can be seen
  let t = 0, run = false, cur = -1, camKey = null, goal = n, capT = '';
  function pose() {
    const i = Math.min(n - 1, Math.floor(t)), f = t - i, turn = q => ease(clamp((t - q) / .3)), stand = turn(iWall);
    let rx = up; if (t >= iFlip) rx = mix(up, -up, turn(iFlip)); if (t >= iBack) rx = mix(-up, up, turn(iBack)); if (t >= iWall) rx = mix(up, 0, stand);
    // hook-on: in front of the wall and 20 mm too high -> push over the heads -> lower 20 mm
    const h = clamp(t - iE), side = t < iWall ? 0 : t < iE ? stand : 1 - ease(clamp(h / .22)), out = t < iE ? 1 : mix(1 - .68 * ease(clamp((h - .1) / .16)), 0, ease(clamp((h - .42) / .22))), high = t < iE ? 1 : 1 - ease(clamp((h - .70) / .18)), xray = h > .3 && h < .985;
    panel.rotation.x = rx; panel.position.set(1.05 * side, t < iWall ? 0 : .02 * high * (t < iE ? stand : 1), t < iWall ? 0 : .38 * out * (t < iE ? stand : 1));
    for (const k in P) {
      const s = at[k], g = P[k]; if (!s) { if (k === 'masonry') { g.visible = t > iWall; g.position.z = -.9 * (1 - ease(clamp((t - iWall) / .3))); } continue; }
      const lead = [iFlip, iBack, iWall].includes(s[0]) ? .3 : .02, span = (1 - lead - .08) / s[2], q = clamp((t - s[0] - lead - s[1] * span) / Math.max(span, .22));
      g.visible = q > 0 && !(xray && XR.has(k)); g.position.z = (IN[k] || 0) * (1 - ease(q));
    }
    const key = t < iWall ? 'w' : t < iE ? 's' : i === iE ? (h > .3 ? 'hook' : 'e') : 'end'; // the camera moves only when the phase changes, the viewer may orbit
    if (key !== camKey) { st.fly(...CAM[key], camKey ? 1100 : 0); camKey = key; }
    const C = xray ? (h < .42 ? ['20 mm zu hoch vor den Ankerköpfen', '20 mm too high in front of the anchor heads'] : h < .68 ? ['Köpfe durch die Schlüssellöcher', 'Heads pass through the keyholes'] : h < .9 ? ['20 mm absenken', 'Lower by 20 mm'] : ['Eingehängt', 'Hooked on']) : [`${i + 1}. ${steps[i].title_de}`, `${i + 1}. ${steps[i].title_en}`];
    if (C[0] !== capT) { capT = C[0]; $('#a-cap').innerHTML = T(esc(C[0]), esc(C[1])) + (xray ? `<small>${T('Dämmung, Putz und Lehm ausgeblendet', 'Insulation, plaster and clay hidden')}</small>` : ''); }
    if (i !== cur) { cur = i; $$('#a-list button').forEach(b => { const on = +b.dataset.i === i; b.parentElement.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }
    $('#a-scrub').value = t * 100; st.shadow();
  }
  const btn = $('#a-play'), label = () => { btn.innerHTML = run ? T('Pause', 'Pause') : T('Abspielen', 'Play'); };
  st.ticks.add((now, dt) => { if (!run) return; t = Math.min(goal, t + dt / (Math.floor(t) === iE ? 9 : 4.2)); if (t >= goal) { run = false; label(); } pose(); });
  const play = to => { goal = to; if (t >= goal - .001) t = 0; run = true; label(); };
  const jump = i => { i = clamp(i, 0, n - 1); t = still.matches ? i + .999 : i; run = false; if (!still.matches) play(i + .999); label(); pose(); };
  btn.onclick = () => { if (run) { run = false; label(); } else { goal = n; play(n); } };
  $('#a-prev').onclick = () => jump(cur - 1); $('#a-next').onclick = () => jump(cur + 1);
  $('#a-scrub').oninput = e => { run = false; t = e.target.value / 100; label(); pose(); };
  $('#a-list').onclick = e => { const b = e.target.closest('button'); if (b) jump(+b.dataset.i); };
  t = iBack + .999; label(); pose();                                        // rests on a half-built element until it is played
  let seen = false; const io = new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting && !seen && !still.matches) { seen = true; t = 0; play(n); } }, { threshold: .6 }); io.observe($('#a3d'));
  return { st, seek: v => { seen = true; run = false; t = v; label(); pose(); } };
}

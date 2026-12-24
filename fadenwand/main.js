/* hero model, calculator, comparison */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $, N, D, mk, calm } from './u.js';
{
const H = D.heat;
$('#keys').innerHTML = [[N(D.thread_m, 0) + ' m', 'ein Faden, 3 mm² dick, ohne Schnitt'], [N(D.mass.airleaves.total, 0) + ' kg', 'je Element, davon ' + N(D.mass.airleaves.lifted, 0) + ' kg zu heben'], [N(H.airleaves.U, 3), `W/m²K ohne Mauer im besten Fall, mit Luftblättern. Realistisch ${N(D.sens.F2.alone.p5, 2)} bis ${N(D.sens.F2.alone.p95, 2)}`], [N(H.airleaves.U - H.airleaves.U1D, 4), 'W/m²K Verlust durch die ganze Befestigung']].map(q => `<div><b>${q[0]}</b><span>${q[1]}</span></div>`).join('');
{ let s = '<circle cx="150" cy="95" r="82" stroke-width="5"/><circle cx="150" cy="95" r="9" fill="currentColor"/>'; for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9, b = a + (i % 2 ? .5 : -.5); s += `<path stroke="var(--hot)" d="M${150 + 9 * Math.cos(b)} ${95 + 9 * Math.sin(b)}L${150 + 80 * Math.cos(a)} ${95 + 80 * Math.sin(a)}"/>`; } $('#wheel').innerHTML = s;
  let l = ''; for (let i = 0; i < 9; i++) { l += `<path d="M${30 + i * 30} 15V175" stroke="var(--hot)" stroke-width="2.5"/>`; if (i < 8) for (let j = 0; j < 4; j++) l += `<circle cx="${45 + i * 30}" cy="${32 + j * 40 + (i % 2) * 14}" r="10.5" fill="none" stroke="currentColor" stroke-width="3"/>`; } $('#leafico').innerHTML = l; }

/* core calculator: same formula as src/faden.py leaf_core(), surcharge from the FE */
{ let wall = 0; const dU = { 0: H.airleaves, 25: H['airleaves+brick25'], 38: H['airleaves+brick38'] };
  const R0 = 1 / H.airleaves.U1D - .147 / H.lambda_leaf_core['0.05'];
  const lam = (n, e) => { const d = .147 / n, ha = Math.max(1.25, .025 / d), hr = 4 * 5.67e-8 * 278 ** 3 / (1 / e + 1 / .9 - 1); return 1.1 * (.98 * d * (ha + hr) + .02 * .08); };
  const calc = () => { const n = +$('#n').value, e = +$('#eps').value / 100, L = lam(n, e), q = dU[wall], U = 1 / (R0 + wall / 58 + .147 / L) + q.U - q.U1D, k1 = H[wall ? 'woodfibre+brick' + wall : 'woodfibre'].U;
    $('#nO').textContent = n + ' zu je ' + N(147 / n, 1) + ' mm'; $('#eO').textContent = N(e, 2) + (e <= .06 ? ', neue Metallschicht' : e < .3 ? ', gealtert oder staubig' : e > .8 ? ', blankes Papier' : '');
    $('#uO').textContent = N(U, 3); $('#uT').textContent = 'W/m²K, ' + (U <= .2 ? 'im besten Fall unter 0,20' : 'schon im besten Fall über 0,20') + '. Kern: λ = ' + N(L, 4) + ' W/mK, Holzfaser hat 0,038.';
    $('#uB').innerHTML = mk('Mit Luftblättern', U, .36, N(U, 3), 1, .2) + mk('Faden, Holzfaser', k1, .36, N(k1, 3), 0, .2);
    document.querySelectorAll('#wall button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.w === wall)); };
  $('#n').oninput = $('#eps').oninput = calc; $('#wall').onclick = e => { if (e.target.dataset.w) { wall = +e.target.dataset.w; calc(); } }; calc(); }
{ const lo = .15, hi = .32, x = v => (v - lo) / (hi - lo) * 100, rg = (l, q, me) => `<div class="bar rg ${me ? 'me' : ''}"><span>${l}</span><i><b style="left:${x(q.p5)}%;width:${x(q.p95) - x(q.p5)}%"></b><s style="left:${x(q.best)}%"></s><u style="left:${x(.2)}%"></u></i><em>${N(q.p5, 3)} bis ${N(q.p95, 3)}</em></div>`, S1 = D.sens.F1, S2 = D.sens.F2;
  $('#rgB').innerHTML = rg('Luftblätter, ohne Mauer', S2.alone, 1) + rg('Luftblätter, 38 cm Ziegel', S2.masonry, 1) + rg('Holzfaser, ohne Mauer', S1.alone) + rg('Holzfaser, 38 cm Ziegel', S1.masonry);
  $('#rgT').textContent = `Mit 38 cm Ziegel liegt die Mitte bei ${N(S2.masonry.p50, 3)} für Luftblätter und ${N(S1.masonry.p50, 3)} für Holzfaser. U ≤ 0,20 gelingt mit Ziegel nur in ${N(S2.masonry.ok * 100, 0)} % der Fälle mit Luftblättern und in unter 1 % mit Holzfaser.`; }
$('#risk1').textContent = `Der Wert ${N(H.airleaves.U, 3)} gilt für eine neue Metallschicht. Verstaubt oder oxidiert sie (Emissionsgrad 0,2), steigt U auf ${N(H['airleaves eps 0.2'].U, 3)} ohne Mauer und ${N(H['airleaves+brick38 eps 0.2'].U, 3)} mit 38 cm Ziegel. Die Leitfähigkeit des Kerns ist gerechnet, nicht gemessen.`;
{ const m = D.mass, g = (h, r, max, u, d, mark) => `<h3 style="margin-top:22px">${h}</h3>` + r.map(q => mk(q[0], q[1], max, N(q[1], d) + u, q[2], mark)).join('');
  $('#cmp').innerHTML = '<div>' + g('Masse je Element', [['Vorgabe Stahl', 76.1], ['Optimierter Hybrid', 53.1], ['Faden, Holzfaser', m.woodfibre.total, 1], ['Faden, Luftblätter', m.airleaves.total, 1]], 80, ' kg', 1) + g('U-Wert ohne Mauer, bester Fall, Strich = 0,20', [['Vorgabe Stahl', .301], ['Optimierter Hybrid', .247], ['Faden, Holzfaser', H.woodfibre.U, 1], ['Faden, Luftblätter', H.airleaves.U, 1]], .32, '', 3, .2) + '</div><div>'
    + g('Zugspannung im Putz bei Windsog, Strich = Grenze 0,7 MPa', [['Vorgabe Stahl', 4.58 * .7], ['Optimierter Hybrid', .71 * .7], ['Fadenwand', D.cases.sog_sls.plaster_sigma1, 1]], 3.3, '', 2, .7)
    + `<p style="margin-top:22px">45 Haltepunkte statt 12 oder 20 entlasten den Putz bei Sog deutlich. Beim optimierten Hybrid lag die Spitze neben den Klammern über der Haarrissgrenze, hier bleibt sie darunter.</p><p><b>Schwachstelle Winddruck:</b> Bei erhöhtem Winddruck drücken 20 Holzdübel mit Scheiben Ø 40 mm auf den Putz. Das ergibt ${N(D.v2.dowels.factored_pressure_even_load, 2)} MPa, wenn die Scheibe gleichmäßig drückt, und ${N(D.v2.dowels.factored_pressure_rigid_disc, 2)} MPa, wenn sie starr ist. Damit liegt der Putz genau an der Grenze 0,7. Ohne Scheiben wären es im ersten Entwurf ${N(D.v2.point, 2)} MPa gewesen.</p><p>Selbst wenn die 18 am stärksten belasteten Fäden reißen, bleibt der Putz unter erhöhtem Sturmsog bei ${N(D.cases.gerissen.plaster_sigma1, 2)} MPa.</p><p class="small">Die Vergleichswerte der ersten beiden stammen aus der Hauptstudie und einem etwas anderen Modell (Werte im Feld). Fadenwand: Abaqus 2026, Schale mit Fäden, die nur Zug aufnehmen. Mit feinerem Netz steigt ihre Spitze von ${N(D.cases.sog_sls.plaster_sigma1, 2)} auf 0,19 MPa.</p></div>`; }

/* 3D */
const host = $('#stage'), R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio)); host.prepend(R.domElement);
const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 10, 9000), C = new OrbitControls(cam, R.domElement); C.enableDamping = true; C.enablePan = false; C.enableZoom = false; R.domElement.style.touchAction = 'pan-y';
S.add(new THREE.HemisphereLight(0xffffff, 0x5a1a22, 2.1)); const sun = new THREE.DirectionalLight(0xfff0dc, 2.6); sun.position.set(-900, 1100, -1500); S.add(sun);
const G = new THREE.Group(); S.add(G); const X = x => x - 300, Y = y => y - 625, Z = z => z - 90, M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });
const wallG = new THREE.Group(), leafG = new THREE.Group(), dowG = new THREE.Group(); G.add(wallG, leafG, dowG);
const fill = new THREE.Mesh(new THREE.BoxGeometry(600, 1250, 35), M(0xb98a63)); fill.position.z = Z(182.5); wallG.add(fill);
const steel = M(0xd7dde0, { metalness: .75, roughness: .3 }), hubG = new THREE.Group(); G.add(hubG);
for (const [x, y] of D.hubs) { const h = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 5, 40), steel); h.rotation.x = Math.PI / 2; h.position.set(X(x), Y(y), Z(162)); const b = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 130, 16), steel); b.rotation.x = Math.PI / 2; b.position.set(X(x), Y(y), Z(222)); hubG.add(h, b); }
for (const [x, y] of D.dowels) { const d = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 150, 16), M(0xe6c48c)); d.rotation.x = Math.PI / 2; d.position.set(X(x), Y(y), Z(90)); const c = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 10, 28), M(0xe6c48c)); c.rotation.x = Math.PI / 2; c.position.set(X(x), Y(y), Z(20)); dowG.add(d, c); }
const leafM = new THREE.MeshStandardMaterial({ color: 0xf6dfae, metalness: .5, roughness: .35, transparent: true, opacity: .05, side: THREE.DoubleSide, depthWrite: false });
for (let i = 1; i < 18; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(600, 1250), leafM); l.position.z = Z(18 + 147 * i / 18); l.userData.i = i; leafG.add(l); }
const pg = new THREE.PlaneGeometry(600, 1250, D.nx - 1, D.ny - 1), skinM = M(0xd9a981, { transparent: true, side: THREE.DoubleSide }), skin = new THREE.Mesh(pg, skinM); skin.renderOrder = 5; G.add(skin);
const edge = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd9c2 })); G.add(edge);
const T = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.7, 1, 6), new THREE.MeshBasicMaterial(), D.route.length), clip = new THREE.InstancedMesh(new THREE.SphereGeometry(6, 14, 10), M(0xffffff), 45); T.frustumCulled = clip.frustumCulled = false; G.add(T, clip);
const eIdx = {}; D.edges.forEach((e, k) => { eIdx[e[0] + '_' + e[1]] = k; });
let cs = 'sog_sls', amp = 0, shown = D.route.length, playing = false, pull = .3; const cold = new THREE.Color(0xe7b9b4), hot = new THREE.Color(0xffd84a), dead = new THREE.Color(0x4d0d18), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), o = new THREE.Object3D(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
const wAt = (x, y) => { const W = D.cases[cs].w, fx = x / 600 * (D.nx - 1), fy = y / 1250 * (D.ny - 1), i = Math.min(D.nx - 2, fx | 0), j = Math.min(D.ny - 2, fy | 0), p = fx - i, q = fy - j, g = (m, n) => W[n * D.nx + m]; return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q; };
function pose() {
  const s = 110 * amp, off = -pull * 260, P = pg.attributes.position; for (let j = 0; j < D.ny; j++) for (let i = 0; i < D.nx; i++) P.setZ((D.ny - 1 - j) * D.nx + i, Z(7.5) + off + s * D.cases[cs].w[j * D.nx + i]); P.needsUpdate = true; pg.computeVertexNormals();
  edge.geometry.setFromPoints([[0, 0], [600, 0], [600, 1250], [0, 1250]].map(q => new THREE.Vector3(X(q[0]), Y(q[1]), Z(7.5) + off + s * wAt(...q))));
  const F = D.cases[cs].f, max = cs === 'eigen' ? 8 : 60, tmp = D.points.map(([x, y]) => [X(x), Y(y), Z(D.zout) + off + s * wAt(x, y)]);
  tmp.forEach((p, i) => { o.position.set(...p); o.quaternion.identity(); o.scale.setScalar(1); o.updateMatrix(); clip.setMatrixAt(i, o.matrix); }); clip.instanceMatrix.needsUpdate = true;
  D.route.forEach(([p, h, dir], i) => { a.set(X(D.hubs[h][0]), Y(D.hubs[h][1]), Z(D.zhub)); b.set(...tmp[p]); if (!dir) { v.copy(a); a.copy(b); b.copy(v); }
    const part = Math.max(0, Math.min(1, shown - i)), f = F[eIdx[p + '_' + h]], torn = cs === 'gerissen' && torn18.has(eIdx[p + '_' + h]); b.lerpVectors(a, b, torn ? part * .22 : part); v.subVectors(b, a); const L = v.length() || .001; o.position.copy(a).addScaledVector(v, .5); o.quaternion.setFromUnitVectors(up, v.divideScalar(L)); const t = Math.min(1, f / max); o.scale.set(part ? .7 + .9 * t * amp : 0, part ? L : 0, part ? .7 + .9 * t * amp : 0); o.updateMatrix(); T.setMatrixAt(i, o.matrix); T.setColorAt(i, torn ? dead : col.lerpColors(cold, hot, amp ? Math.sqrt(t) * amp : .35)); });
  T.instanceMatrix.needsUpdate = true; T.instanceColor.needsUpdate = true; dowG.position.z = off / 2; leafG.children.forEach(l => { l.position.z = Z(18 + 147 * l.userData.i / 18) + off * (1 - l.userData.i / 18) * .9; });
  wallG.position.z = pull * 170;
}
/* the 18 threads that are cut = the most loaded ones under suction (same rule as in faden.py) */
const torn18 = new Set(D.cases.gerissen.f.map((f, i) => [f, D.cases.sog_sls.f[i], i]).filter(q => q[0] === 0).sort((p, q) => q[1] - p[1]).slice(0, 18).map(q => q[2]));
const text = () => { const c = D.cases[cs], n = $('#note'); n.innerHTML = playing || shown < D.route.length ? `<b>${N(D.thread_m * shown / D.route.length, 0)} m</b>Faden gewickelt` : { eigen: `<b>${N(c.thread_max, 1)} N</b>größte Fadenkraft. Die Schale sackt ${N(c.sag, 2)} mm ab.`, sog_sls: `<b>${N(c.thread_max, 0)} N</b>größte Fadenkraft bei Sturmsog. Schale ${N(c.w_out, 2)} mm nach außen, hier 110-fach überhöht.`, druck_uls: `<b>${N(c.dowel_max, 0)} N</b>drückt der höchstbelastete Holzdübel, bei erhöhtem Winddruck. Viele Fäden werden schlaff.`, gerissen: `<b>${N(c.thread_max, 0)} N</b>nach dem Riss von 18 Fäden, bei erhöhtem Sog. Schale ${N(c.w_out, 2)} mm nach außen, 110-fach überhöht.` }[cs]; };
const press = () => document.querySelectorAll('#cases button').forEach(q => q.setAttribute('aria-pressed', !playing && q.dataset.c === cs));
$('#cases').onclick = e => { const c = e.target.dataset.c; if (!c) return; cs = c; playing = false; shown = D.route.length; amp = calm ? 1 : 0; press(); text(); pose(); };
$('#wind').onclick = () => { playing = !calm; shown = calm ? D.route.length : 0; amp = 0; press(); text(); };
const skinF = () => { const q = 1 - $('#skin').value / 100; skinM.opacity = q; skinM.depthWrite = q > .95; skin.visible = q > .01; }; $('#skin').oninput = skinF; $('#pull').oninput = e => { pull = e.target.value / 100; pose(); };
const size = () => { const w = host.clientWidth, h = host.clientHeight; R.setSize(w, h); cam.aspect = w / h; const d = Math.max(2900, 1950 / cam.aspect); cam.position.set(-.8, .2, -1).normalize().multiplyScalar(d); cam.updateProjectionMatrix(); C.update(); }; const sizeRO = new ResizeObserver(size); sizeRO.observe(host); size();
skinF(); press(); text(); if (calm) amp = 1; pose(); let last = performance.now(), vis = true; new IntersectionObserver(e => { vis = e[0].isIntersecting; }).observe(host);
R.setAnimationLoop(t => { const dt = Math.min(.05, (t - last) / 1000); last = t; if (!vis) return;
  if (playing) { shown = Math.min(D.route.length, shown + dt * 16); if (shown >= D.route.length) { playing = false; press(); } text(); pose(); } else if (amp < 1) { amp = Math.min(1, amp + dt * 1.1); pose(); }
  C.update(); R.render(S, cam); });
}

/* tension of a hand-wound thread: same formulas as src/konventionell.py thread(); jig forces and play per hook come from data.json */
import { $, N, D, DZ, mk } from './u.js';
const EA = 150e3, L = D.edges.map(([p, h]) => Math.hypot(D.points[p][0] - D.hubs[h][0], D.points[p][1] - D.hubs[h][1], DZ)), Lm = L.reduce((a, b) => a + b) / L.length, Lx = Math.max(...L), MU = 3e-6 * 2900;
{ const pts = D.points.map(([x, y], i) => `<circle cx="${x}" cy="${1250 - y}" r="10" data-i="${i}"/>`).join('') + D.hubs.map(([x, y]) => `<circle cx="${x}" cy="${1250 - y}" r="40" fill="none" stroke="currentColor" stroke-width="4"/>`).join('');
  $('#playmap').innerHTML = `<rect x="2" y="2" width="596" height="1246" fill="none" stroke="var(--line)" stroke-width="4"/>` + pts; const dots = [...document.querySelectorAll('#playmap [data-i]')];
  const V = D.v2, K = V.kept, pc = (l, v, me) => mk(l, v, 1, N(v * 100, 0) + ' %', me);
  $('#tKept').innerHTML = pc('Naben und Dübel starr gehalten', K.rigid, 1) + pc('Latten im Kern', K.laths) + pc('Bretter innen', K.boards) + pc('nur innere Lehmschicht', K.clay);
  $('#tSlack').innerHTML = [['kein Schlupf', '0'], ['bis 0,1 mm', '0.1'], ['bis 0,3 mm', '0.3'], ['bis 1 mm', '1']].map(([l, k]) => mk(l, V.slack[k][0], 1.1, N(V.slack[k][0], 2) + ' MPa', 1, .7)).join('');
  $('#tSlackT').textContent = `Zugspannung im Putz bei Sturmsog, wenn jeder Faden zufällig bis zu diesem Maß zu lang ist, schlechtester von vier Versuchen. Strich = Grenze 0,7 MPa. Bei bis zu 1 mm Schlupf wächst die größte Fadenkraft von ${N(V.slack['0'][2], 0)} auf ${N(V.slack['1'][2], 0)} N, weil nur noch wenige Fäden tragen.`;
  $('#risk4').textContent = `Lehmputz schrumpft beim Trocknen, die Fäden halten ihn fest. Schon 0,1 mm je Meter ergeben auf der Wand rechnerisch ${N(V.shrink['0.1'], 2)} MPa, 0,5 mm je Meter ${N(V.shrink['0.5'], 2)} MPa und damit Risse. Der Putz muss schwindarm sein, und starkes Vorspannen verschärft das Problem.`;
  $('#preN').textContent = `Etwa 10 N genügen, also 1 kg. Bleiben Naben und Dübel starr, zieht das dauerhaft mit ${N(V.cast10, 2)} MPa am Putz. Mit 25 N wären es schon ${N(V.cast25, 2)} MPa von erlaubten 0,7.`;
  const draw = () => {
    const T = +$('#tN').value, cut = +$('#tCut').value / 100, sl = +$('#tSl').value / 10;
    $('#tNo').textContent = `${T} N, wie ${N(T / 9.81, 1)} kg am Faden`; $('#tCuto').textContent = N(cut, 2) + ' mm'; $('#tSlo').textContent = N(sl, 1) + ' mm';
    $('#tOut').innerHTML = mk('Dehnung, mittlerer Faden', T * Lm / EA, .42, N(T * Lm / EA, 2) + ' mm', 1) + mk('Dehnung, längster Faden', T * Lx / EA, .42, N(T * Lx / EA, 2) + ' mm', 1);
    $('#tSag').textContent = N(MU * 9.81 * (Lx / 1e3) ** 2 / 8 / T * 1e3, 1) + ' mm'; $('#tDef').textContent = N(.981 * Lm / 4 / T, 0) + ' mm';
    $('#tHub').textContent = N(D.pull[0] * T, 0) + ' N'; $('#tBoard').textContent = N(4 * D.pull[1] * T, 0) + ' N';
    const rest = L.map(l => Math.max(0, T - EA * cut / l)), n = rest.filter(q => q > 0).length;
    $('#tRest').innerHTML = mk('Mittlerer Faden', Math.max(0, T - EA * cut / Lm), 50, N(Math.max(0, T - EA * cut / Lm), 0) + ' N', 1) + mk('Längster Faden', Math.max(0, T - EA * cut / Lx), 50, N(Math.max(0, T - EA * cut / Lx), 0) + ' N', 1);
    $('#tRt').textContent = n === 180 ? 'Alle 180 Fäden stehen noch unter Spannung.' : n ? `Nur noch ${n} von 180 Fäden stehen unter Spannung.` : 'Kein Faden steht mehr unter Spannung. Er liegt trotzdem gerade.';
    dots.forEach((c, i) => { const q = D.play[i] * sl; c.setAttribute('r', 6 + Math.min(54, q * 9)); c.setAttribute('fill', 'var(--hot)'); });
    $('#tPlay').textContent = N(sl * Math.max(...D.play), 1) + ' mm'; $('#tPlayT').textContent = `Spiel nach außen an Haken 23 in der Mitte. An den Eckhaken sind es ${N(sl * Math.min(...D.play), 1)} mm. Zum Vergleich: Straffe Fäden geben bei Sturmsog rechnerisch ${N(D.cases.sog_sls.w_out, 2)} mm nach.`; };
  for (const i of ['tN', 'tCut', 'tSl']) $('#' + i).oninput = draw; draw(); }

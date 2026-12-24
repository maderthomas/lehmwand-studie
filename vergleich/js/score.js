// Ranking. Four criteria are calculated: mass and U (best of the nine = 5, worst = 1), dryness (mould index in rain) and the heaviest part.
// The other three are judgement, 1 to 5, with a reason.
export const IDS = ['steel', 'hybrid', 'ST', 'STL', 'N2L', 'N3L', 'DP', 'faden_wf', 'faden_air'], RANKED = IDS.slice(1);
export const CRIT = [['leicht', 'Leicht'], ['warm', 'Warm'], ['trocken', 'Bleibt trocken'], ['allein', 'Allein zu bauen'], ['erprobt', 'Erprobt'], ['einfach', 'Einfache Arbeit'], ['zerlegbar', 'Zerlegbar']], NCALC = 4;
export const JUDGE = {
  hybrid: { erprobt: [2, 'Einzelteile gibt es, die Fachwerkbindung aus Basaltstäben ist neu.'], einfach: [2, 'Schweißen, kleben und viele kleine Hülsen.'], zerlegbar: [4, 'Aushängen am Schlüsselloch, danach viel Kleinstahl sortieren.'] },
  ST: { erprobt: [4, 'Stegträger, Latten, Schilf und Keilleiste sind üblich, nur nicht zusammen mit Lehm außen.'], einfach: [4, 'Sägen, schrauben, klammern. Normale Zimmererarbeit.'], zerlegbar: [4, 'Fast alles ist geschraubt oder geklammert. Vor dem Anheben muss man seitlich an die Sicherung kommen.'] },
  STL: { erprobt: [3, 'Holzkern und Luftspalt sind üblich. Eine Lehmplatte mit Zulassung für draußen habe ich nicht gefunden.'], einfach: [4, 'Der Kern ist normale Zimmererarbeit. Dazu kommen 15 mm dünne Schindeln, die leicht brechen.'], zerlegbar: [5, 'Schindeln einzeln abnehmen, Kern aushängen. Nichts ist verputzt.'] },
  N2L: { erprobt: [2, 'Dieselbe offene Frage bei der Lehmplatte, und die gekreuzten Schrauben brauchen einen Dauerversuch.'], einfach: [3, 'Wenige Teile, aber die schrägen Schrauben brauchen eine genaue Bohrlehre.'], zerlegbar: [5, 'Schindeln einzeln abnehmen, Kern aushängen, Schrauben lösen.'] },
  N3L: { erprobt: [2, 'Wie die Schindelwand, dazu Aerogel hinter Lehm.'], einfach: [3, 'Wie die Schindelwand. Aerogel staubt beim Schneiden, eine Maske ist nötig.'], zerlegbar: [4, 'Gut zu zerlegen, aber Aerogel ist ein eigener Abfallstoff.'] },
  DP: { erprobt: [3, 'Aufbau wie eine Außendämmung. Zulassungen gelten nicht für Lehmputz, und das Durchziehen der Teller muss erst geprüft werden.'], einfach: [5, 'Platte satt in Lehm setzen, zehn Schrauben, verputzen.'], zerlegbar: [2, 'Die Schrauben liegen unter dem Putz. Abnehmen zerstört ihn.'] },
  faden_wf: { erprobt: [1, 'So noch nie gebaut. Faden, Haken und Naben brauchen Versuche.'], einfach: [1, 'Rund 125 m Faden wickeln, jeder Strang auf etwa 0,3 mm genau und nur 2 mm neben den Dübeln. Der Innenrahmen ist erst ein Vorschlag.'], zerlegbar: [3, 'Element lässt sich aushängen, der verharzte Faden muss geschnitten werden.'] },
  faden_air: { erprobt: [1, 'Reine Forschung. Dazu ist die Dämmung aus Luftblättern nie gemessen worden.'], einfach: [1, 'Rund 3100 Fadenlöcher durch 17 Blätter. Kein praktikabler Weg, sie dicht zu bekommen.'], zerlegbar: [2, 'Metallschicht, Papier und Harz sind schwer zu trennen.'] } };
export const dry = i => 5 - 4 * Math.min(1, i / 3), alone = kg => 5 - 4 * Math.min(1, Math.max(0, (kg - 15) / 20));     // index 3 = failed; 15 kg = one woman, 35 kg = clearly two people
/* rain = true: clay faces the weather. false: something keeps the rain off; then every wall stays dry and the criterion decides nothing */
export function scores(V, { wall = true, rain = true, strict = 0, core = 0 } = {}) {
  const lin = f => { const v = IDS.map(f), a = Math.min(...v), b = Math.max(...v); return id => 5 - 4 * (f(id) - a) / (b - a); }, u = id => wall ? V[id].U38 : V[id].U;
  const m = lin(id => V[id].mass), q = lin(u), S = {}; for (const id of RANKED) S[id] = [m(id), q(id), rain ? dry(Math.max(...V[id].mould.bare)) : 5, alone(core && id === 'ST' ? core : V[id].lifted), ...CRIT.slice(NCALC).map(c => JUDGE[id][c[0]][0] - (id === 'STL' ? strict : 0))]; return S;
}
export const total = (s, w) => { const W = w.reduce((a, b) => a + b, 0); return W ? s.reduce((a, v, i) => a + v * w[i], 0) / W : 0; };
export function shares(S, top = 5, RK = RANKED) {                  // how often each variant wins over all weightings 0..top of the seven wishes
  const n = RK.map(() => 0), K = CRIT.length, R = RK.map(id => S[id]), t = R.map(() => new Float64Array(K + 1)); let N = -1;
  const go = d => { if (d < K) { for (let w = 0; w <= top; w++) { for (let j = 0; j < R.length; j++) t[j][d + 1] = t[j][d] + w * R[j][d]; go(d + 1); } return; }
    if (++N === 0) return; let b = -1, c = 0; for (let j = 0; j < R.length; j++) { const v = t[j][K]; if (v > b + 1e-7) { b = v; c = 1; } else if (v > b - 1e-7) c++; } for (let j = 0; j < R.length; j++) if (t[j][K] > b - 1e-7) n[j] += 1 / c; };
  go(0); return { N, share: Object.fromEntries(RK.map((id, j) => [id, n[j] / N])) };
}

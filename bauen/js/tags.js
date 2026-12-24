// Labels with leader lines beside a stage. Same look as on the comparison page.
import * as THREE from 'three';
export class Tags {
  constructor(st) { this.st = st; this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'lead'); this.box = document.createElement('div'); this.box.className = 'tags'; st.host.append(this.svg, this.box); st.after = () => this.draw(); }
  set(L, wall) { this.L = L; this.w = wall; this.box.innerHTML = L.map(q => `<span>${q[0]}</span>`).join(''); this.svg.innerHTML = L.map(() => '<path/><circle r="3.5"/>').join(''); this.st.dirty = true; }
  draw() {
    const L = this.L; if (!L) return; const W = this.st.host.clientWidth, H = this.st.host.clientHeight, tag = [...this.box.children], v = new THREE.Vector3(), o = {}, h = tag.map(t => [t.offsetHeight, t.offsetWidth]);
    const P = L.map((q, i) => { this.st.project(v.set(Math.max(q[2], this.w.edge(q[1])), q[3], this.w.Z(q[4]) + (this.w.parts[q[1]]?.position.z || 0)), o); return { i, x: o.x, y: o.y }; }).sort((a, b) => a.y - .5 * a.x - b.y + .5 * b.x);
    let y = 4; for (const p of P) { p.t = Math.max(y, p.y - 12); y = p.t + h[p.i][0] + 5; } let over = y - H + 4; for (let j = P.length - 1; j >= 0 && over > 0; j--) { const lim = (j === P.length - 1 ? H - 4 : P[j + 1].t - 5) - h[P[j].i][0]; P[j].t = Math.min(P[j].t, lim); }
    for (const p of P) { const [a, w] = h[p.i], x = W - w; tag[p.i].style.transform = `translate(${x.toFixed(1)}px,${p.t.toFixed(1)}px)`; const s = this.svg.children[2 * p.i], c = this.svg.children[2 * p.i + 1]; s.setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${(x - 14).toFixed(1)} ${(p.t + a / 2).toFixed(1)}H${(x - 4).toFixed(1)}`); c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); }
  }
}

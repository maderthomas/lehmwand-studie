// A simple figure, 1.75 m tall (assumed), posed from two hand targets. Arms and legs are two-link chains, so the hands really touch the part.
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0), v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), S = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
const UA = .30, FA = .30, TH = .45, SH = .45, HIP = .93, TOR = .50;
export class Worker {
  constructor() {
    const R = this.root = new THREE.Group(), cloth = S(0xff9f45), trousers = S(0x16204a), skin = S(0xe0ac82), boot = S(0x2a2a2e), hat = S(0xffd873); this.reach = 0;
    const limb = (r, l, m) => { const g = new THREE.CapsuleGeometry(r, l, 6, 14), q = new THREE.Mesh(g, m); q.castShadow = true; R.add(q); return q; }, ball = (r, m) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), m); q.castShadow = true; R.add(q); return q; };
    this.arm = [0, 1].map(() => ({ u: limb(.047, UA, cloth), f: limb(.040, FA - .05, skin), h: ball(.047, skin) })); this.leg = [0, 1].map(() => ({ u: limb(.075, TH, trousers), f: limb(.06, SH, trousers), b: limb(.05, .13, boot) }));
    this.torso = limb(.135, TOR - .10, cloth); this.torso.scale.set(1.18, 1, .82); this.hips = ball(.145, trousers); this.hips.scale.set(1.1, .8, .85); this.neck = limb(.05, .08, skin); this.head = ball(.105, skin); this.head.scale.set(.92, 1.12, 1); this.hat = new THREE.Mesh(new THREE.SphereGeometry(.122, 24, 12, 0, 7, 0, Math.PI / 2), hat); this.brim = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .012, 28), hat); this.hat.castShadow = true; R.add(this.hat, this.brim);
  }
  put(m, a, b) { const d = b.clone().sub(a); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); }
  /* two links from a towards t; pole = side to which the joint bends */
  bend(a, t, l1, l2, pole) { const d = t.clone().sub(a); let L = d.length(); const max = l1 + l2 - .004, miss = Math.max(0, L - max); L = Math.min(L, max); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return { joint: a.clone().addScaledVector(d, x).addScaledVector(p, h), end: a.clone().addScaledVector(d, L), miss }; }
  /* pos: where the feet stand [x, z]; yaw: 0 = looks at -z; hands: two targets, left one first as the figure sees it; walk: phase, 0 = stands */
  pose(o) {                                            // stand where the caller says, then step closer (at most to o.stop) or sideways until both hands reach
    const pos = [...o.pos]; this.dip = this.over = 0; for (let i = 0; i < 26; i++) { this.set({ ...o, pos }); const D = this.need, L = Math.hypot(D[0], D[1]); if (this.reach < .004 || L < 1e-4) break; pos[0] += D[0] * 1.05; pos[1] += D[1] * 1.05; if (o.stop) pos[1] = o.stop > 0 ? Math.max(o.stop, pos[1]) : Math.min(o.stop, pos[1]); if (o.hands[0].y + o.hands[1].y < 2.2) { this.dip = o.stop > 0 ? Math.min(.24, this.dip + this.reach * .35) : 0; this.over = Math.min(o.stop > 0 ? .5 : .8, this.over + this.reach * .8); } }
    this.at = pos;
  }
  set({ pos, yaw = 0, hands, walk = 0, floor = 0 }) {
    const f = v(-Math.sin(yaw), 0, -Math.cos(yaw)), r = v(Math.cos(yaw), 0, -Math.sin(yaw)), base = v(pos[0], floor, pos[1]), m = hands[0].clone().add(hands[1]).multiplyScalar(.5), low = THREE.MathUtils.clamp((1.02 - (m.y - floor)) / .95, 0, 1);
    const ahead = m.clone().sub(base).dot(f); let hip = Math.max(.34, HIP - .42 * low - (walk ? .02 : 0) - this.dip), lean = .06 + .62 * low + this.over; const need = ahead - .42 - Math.sin(lean) * TOR; if (need > 0) lean += need * 1.7; lean = Math.min(lean, 1.25);
    const pel = base.clone().addScaledVector(UP, hip).addScaledVector(f, -.10 * low - .10 * Math.max(0, lean - .3)), ax = f.clone().multiplyScalar(Math.sin(lean)).addScaledVector(UP, Math.cos(lean)), sh = pel.clone().addScaledVector(ax, TOR); this.hips.position.copy(pel); this.hips.rotation.set(0, yaw, 0);
    this.put(this.torso, pel.clone().addScaledVector(ax, .06), sh.clone().addScaledVector(ax, -.02)); this.torso.rotateY(yaw);
    const nod = ax.clone().multiplyScalar(.6).addScaledVector(UP, .55).normalize(), hd = sh.clone().addScaledVector(nod, .205); this.put(this.neck, sh, hd); this.head.position.copy(hd); const q = new THREE.Quaternion().setFromUnitVectors(UP, nod); this.head.quaternion.copy(q); this.hat.quaternion.copy(q); this.brim.quaternion.copy(q); this.hat.position.copy(hd).addScaledVector(nod, .025); this.brim.position.copy(hd).addScaledVector(nod, .035).addScaledVector(f, .03);
    this.reach = 0; this.need = [0, 0]; [-1, 1].forEach((s, i) => {
      const S0 = sh.clone().addScaledVector(r, s * .175).addScaledVector(ax, -.02), A = this.bend(S0, hands[i], UA, FA, UP.clone().multiplyScalar(-1).addScaledVector(r, s * .55).addScaledVector(f, -.25)), a = this.arm[i]; this.put(a.u, S0, A.joint); this.put(a.f, A.joint, A.end); a.h.position.copy(A.end); if (A.miss > this.reach) { this.reach = A.miss; const d = hands[i].clone().sub(A.end), h = Math.hypot(d.x, d.z) || 1, g = A.miss + .004; this.need = [d.x / h * g, d.z / h * g]; }
      const w = walk ? Math.sin(walk + (i ? Math.PI : 0)) : 0, H = pel.clone().addScaledVector(r, s * .09), F = base.clone().addScaledVector(r, s * .115).addScaledVector(f, w * .2 + (walk ? 0 : s * .05)).addScaledVector(UP, .085 + Math.max(0, walk ? Math.cos(walk + (i ? Math.PI : 0)) : 0) * .06), K = this.bend(H, F, TH, SH, f.clone().addScaledVector(r, s * .25)), l = this.leg[i]; this.put(l.u, H, K.joint); this.put(l.f, K.joint, K.end); this.put(l.b, F.clone().addScaledVector(f, -.045).setY(F.y - .035), F.clone().addScaledVector(f, .12).setY(F.y - .035));
    });
  }
}

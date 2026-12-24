// One WebGL stage: renderer, light, orbit control. Draws only when something changed and only while on screen.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setAnisotropy } from './textures.js';

export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export class Stage {
  constructor(host, { pos = [-1.5, .7, 2.3], target = [0, 0, 0], fov = 30, shadows = true, exposure = 1, fit = 1.5 } = {}) {
    this.host = host; this.dirty = true; this.on = true; this.ticks = new Set(); this.fit = fit;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.localClippingEnabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = exposure;
    r.shadowMap.enabled = shadows; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    setAnisotropy(Math.min(8, r.capabilities.getMaxAnisotropy()));
    host.prepend(r.domElement); r.domElement.style.touchAction = 'pan-y'; r.domElement.setAttribute('aria-hidden', 'true');
    this.scene = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); this.scene.environmentIntensity = .55;
    this.cam = new THREE.PerspectiveCamera(fov, 1, .05, 30); this.home = { pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target) };
    const sun = this.sun = new THREE.DirectionalLight(0xfff0dc, 3.1); sun.position.set(-2.1, 2.6, 2.6); sun.castShadow = shadows; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .0025;
    Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: .5, far: 8 }); this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0xbfd8ff, .7); rim.position.set(3, .6, -1.5); this.scene.add(rim);
    const back = new THREE.DirectionalLight(0xffe9d0, 1.5); back.position.set(-1.6, 1.4, -2.6); this.scene.add(back);
    const c = this.ctl = new OrbitControls(this.cam, r.domElement); r.domElement.style.touchAction = 'pan-y'; c.enableDamping = true; c.dampingFactor = .09; c.enablePan = false; c.enableZoom = false; c.minDistance = .35; c.maxDistance = 7; c.maxPolarAngle = Math.PI * .92;
    c.addEventListener('change', () => { this.dirty = true; });
    r.domElement.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.zoom(Math.exp(e.deltaY * .003)); }, { passive: false });
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host);
    this.io = new IntersectionObserver(e => { this.on = e[e.length - 1].isIntersecting; if (this.on) { this.dirty = true; this.loop(); } }, { rootMargin: '80px' }); this.io.observe(host);
    this.size(); this.reset(false); this.t = performance.now(); this.loop();
  }
  size() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, w * h > 9e5 ? 1.5 : 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.cam.zoom = Math.min(1, w / h * this.fit); this.cam.updateProjectionMatrix(); this.dirty = true;
  }
  shadow() { this.r.shadowMap.needsUpdate = true; this.dirty = true; }
  zoom(f) { const v = this.cam.position.clone().sub(this.ctl.target); v.setLength(Math.max(.35, Math.min(7, v.length() * f))); this.fly(this.ctl.target.clone().add(v), this.ctl.target, 180); }
  reset(anim = true) { this.fly(this.home.pos, this.home.target, anim ? 900 : 0); }
  fly(p, t, ms = 900) {
    p = p.clone ? p.clone() : new THREE.Vector3(...p); t = t.clone ? t.clone() : new THREE.Vector3(...t);
    if (!ms || still.matches) { this.cam.position.copy(p); this.ctl.target.copy(t); this.ctl.update(); this.dirty = true; return; }
    const p0 = this.cam.position.clone(), t0 = this.ctl.target.clone(), s = performance.now(); if (this._fly) this.ticks.delete(this._fly);
    const f = this._fly = now => { const k = Math.min(1, (now - s) / ms), q = ease(k); this.cam.position.lerpVectors(p0, p, q); this.ctl.target.lerpVectors(t0, t, q); this.dirty = true; if (k >= 1) this.ticks.delete(f); };
    this.ticks.add(f);
  }
  tween(from, to, ms, fn, done) {
    if (still.matches || !ms) { fn(to); this.shadow(); done?.(); return () => {}; }
    const s = performance.now(), f = now => { const k = Math.min(1, (now - s) / ms); fn(from + (to - from) * ease(k)); this.shadow(); if (k >= 1) { this.ticks.delete(f); done?.(); } };
    this.ticks.add(f); return () => this.ticks.delete(f);
  }
  loop() {
    if (this.running) return; this.running = true;
    const step = now => {
      if (!this.on) { this.running = false; return; }
      requestAnimationFrame(step); const dt = Math.min(.1, (now - this.t) / 1000); this.t = now;
      for (const f of [...this.ticks]) f(now, dt); this.ctl.update();
      if (!this.dirty) return; this.dirty = false; this.r.render(this.scene, this.cam); this.after?.();
    };
    requestAnimationFrame(step);
  }
  project(v, out = { x: 0, y: 0 }) { const p = v.clone().project(this.cam); out.x = (p.x + 1) / 2 * this.host.clientWidth; out.y = (1 - p.y) / 2 * this.host.clientHeight; return out; }
}

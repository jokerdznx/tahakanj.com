// The page changes: he swallows the screen and the next page opens through his skull, or holo stickers cover everything and fall off again.
import * as THREE from 'three';
import { ask, pic, sticker } from './gun.js';

const io = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, out = t => 1 - (1 - t) ** 3;
export class Fx {
  constructor(app) {
    this.app = app; this.tweens = []; this.flat = new THREE.Scene(); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const t = pic('skull'); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    this.hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: t }, size: { value: 9 }, aspect: { value: 1 }, turn: { value: 0 }, rim: { value: .035 }, ink: { value: new THREE.Color('#0b0a10') }, edge: { value: new THREE.Color('#8d35e2') } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float size, aspect, turn, rim; uniform vec3 ink, edge; void main() { vec2 p = ( u - .5 ) * vec2( aspect, 1. ); p = mat2( cos( turn ), - sin( turn ), sin( turn ), cos( turn ) ) * p; vec2 q = p / max( size, .0001 ) + vec2( .5, .60 ), o = max( abs( q - .5 ) - .497, 0. ); float d = ( texture2D( t, clamp( q, .003, .997 ) ).r - .5 ) * .25 * size - length( o ) * size, a = fwidth( d ) + .00001; vec3 c = mix( ink, edge, smoothstep( - a, a, d + min( rim, size * .05 ) ) * step( .002, size ) ); gl_FragColor = vec4( c, 1. - smoothstep( - a, a, d ) ); if ( gl_FragColor.a < .003 ) discard; \n#include <colorspace_fragment>\n }` })); this.hole.frustumCulled = false; this.flat.add(this.hole); this.hole.visible = false;
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ color: '#12081f', transparent: true, opacity: 0, toneMapped: false })); this.wall = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 40); this.cam.position.z = 12; this.wall.add(this.veil); this.veil.position.z = -.2;
    const l = new THREE.DirectionalLight('#ffffff', 2.4); l.position.set(-4, 6, 6); this.wall.add(l, new THREE.AmbientLight('#cfc4ff', 1.1)); this.pile = []; this.paper = null;
  }
  warm() {                                      // the stickers for the way into the museum, ready before anyone goes there
    return this.ready ??= (async () => { const box = { wait: [] }, r = this.app.renderer; this.paper = sticker(box, { coat: .2 }); ask(this.paper); for (const t of await Promise.all(box.wait)) r.initTexture(t); this.fill(); this.wall.environment ??= this.app.room.scene.environment; await r.compileAsync(this.wall, this.cam); })();
  }
  fill() { const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('uv1', g.attributes.uv); while (this.pile.length < 34) { const m = new THREE.Mesh(g, this.paper); m.visible = false; this.pile.push(m); this.wall.add(m); } }
  tween(seconds, f) { return new Promise(done => this.tweens.push({ t: 0, seconds, f, done })); }
  step(dt) { for (const w of [...this.tweens]) { w.t += dt; w.f(Math.min(1, w.t / w.seconds), w.t); if (w.t >= w.seconds) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done(); } } }
  draw(r) { const any = this.hole.visible || this.pile.some(s => s.visible); if (!any) return; r.autoClear = false; r.clearDepth(); if (this.pile.some(s => s.visible)) { this.wall.environment ??= this.app.room.scene.environment; r.render(this.wall, this.cam); } if (this.hole.visible) { this.hole.material.uniforms.aspect.value = this.app.size.w / this.app.size.h; r.render(this.flat, this.eye); } r.autoClear = true; }
  async open() { const u = this.hole.material.uniforms; this.hole.visible = true; await this.tween(.85, k => { const e = io(Math.floor(k * 20) / 20); u.size.value = e * e * 11; u.turn.value = Math.sin(Math.floor(k * 20) * 1.9) * .035 * (1 - k); }); this.hole.visible = false; }
  async shut() { const u = this.hole.material.uniforms; this.hole.visible = true; await this.tween(.55, k => { const e = 1 - out(Math.floor(k * 14) / 14); u.size.value = e * e * 11; u.turn.value = Math.sin(Math.floor(k * 14) * 1.9) * .035; }); u.size.value = 0; }
  async skull(change) { await this.shut(); await change(); await this.open(); }
  async swallow(home, change) {                 // the camera goes right into his mouth
    const s = home.skele, c = home.camera, from = c.position.clone(), aim = home.aim.clone(), to = new THREE.Vector3(), look = new THREE.Vector3(), u = this.hole.material.uniforms; home.busy = true; home.up(); home.ride?.quit(); home.stage.w = 0; home.stage.a = 0; s.stand = 0; s.work = null; s.rise(.34); s.gape = .72; s.wave = 0;
    s.beat = -1; await this.tween(1.05, k => {
      to.set(s.position.x + .08, 2.05 + s.lift, .20); const e = Math.max(0, (k - .30) / .70) ** 2.8; look.copy(aim).lerp(to, Math.min(1, k * 2.4)); c.position.copy(from).lerp(to, e); c.lookAt(look.x, look.y, look.z - 1.2);
      if (k > .84) { this.hole.visible = true; u.size.value = Math.max(0, (1 - k) / .16) * 2.4; } });
    this.hole.visible = true; u.size.value = 0; await change(); s.gape = null; home.busy = false; await this.open();
  }
  async slap(change) {
    await Promise.race([this.warm(), new Promise(f => setTimeout(f, 900))]); this.fill(); const n = 34, a = this.app.size.w / this.app.size.h, H = 2 * Math.tan(15 * Math.PI / 180) * 12, W = H * a; this.cam.aspect = a; this.cam.updateProjectionMatrix();
    const cols = Math.max(3, Math.round(Math.sqrt(n * a))), rows = Math.ceil(n / cols), size = Math.max(W / cols, H / rows) * 1.75, order = Array.from({ length: n }, (_, i) => i).sort((p, q) => Math.sin(p * 91.7) - Math.sin(q * 91.7)); this.pile.forEach((m, i) => { const j = order[i], x = (j % cols + .5) / cols - .5, y = (Math.floor(j / cols) + .5) / rows - .5; m.userData = { x: x * W * 1.08 + Math.sin(i * 7.1) * .3, y: y * H * 1.08 + Math.cos(i * 5.3) * .3 + size * .06, r: Math.sin(i * 3.7) * .55, at: i * .021, s: size, z: i * .012, v: 0 }; m.renderOrder = i; });
    const last = n * .021 + .17; await this.tween(last + .16, (k, t) => { this.veil.material.opacity = Math.min(1, Math.max(0, (t - last * .45) / (last * .5))); for (const m of this.pile) { const d = m.userData, e = Math.min(1, Math.max(0, (t - d.at) / .15)); m.visible = e > 0; const f = e * e, hit = e >= 1 ? Math.max(0, 1 - (t - d.at - .15) / .12) : 0; m.position.set(d.x, d.y, d.z + (1 - f) * 5); m.rotation.set((1 - f) * .9, (1 - f) * -.7, d.r + (1 - f) * .5); m.scale.setScalar(d.s * (1 + (1 - f) * .5 + hit * .07)); } });
    await change(); await this.tween(.22, () => 0); await this.tween(1.25, (k, t) => { this.veil.material.opacity = Math.max(0, 1 - t / .4); this.pile.forEach((m, i) => { const d = m.userData, s = t - .012 * ((i * 13) % n) - .02; if (s < 0) return; const e = s * s; m.position.set(d.x + Math.sin(i * 4.1) * s * 1.4, d.y - e * 17, d.z + s * 2.2); m.rotation.set(-s * (2.4 + i % 3), Math.sin(i * 2.3) * s * 2.6, d.r + Math.sin(i * 1.7) * s * 2); m.visible = m.position.y > -H; }); }); this.pile.forEach(m => m.visible = false);
  }
}

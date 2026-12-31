// The two inner rooms. In both of them one thing stands in the middle, big, and one can take it in the hand; the next ones wait at the sides.
import * as THREE from 'three';
import { clay, plain, sky } from './clay.js';
import { EMBER, backdrop, spring, toy } from './home.js';
import { Wisp } from './show.js';
import { KEY, forget, page, sharpen, skin, slabbed } from './gun.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), FLOOR = -1.95, HALF = Math.tan(13 * Math.PI / 180), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), RAY = new THREE.Ray(), BOX = new THREE.Box3(), P = V(0, 0, 0);
const hull = o => { const b = new THREE.Box3().setFromObject(o); return { b, mid: b.getCenter(V(0, 0, 0)), half: b.getSize(V(0, 0, 0)).multiplyScalar(.5) }; };      // the box a thing fits in
function words(text, colour) {                  // the name, painted on the wall
  const c = document.createElement('canvas'), x = c.getContext('2d'), size = 420; x.font = `${size}px Lilita`; const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = size * 1.08; x.font = `${size}px Lilita`; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(text, 20, size * .86); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w / size, 1.08), new THREE.MeshStandardMaterial({ alphaMap: t, color: colour, transparent: true, roughness: .8 })); m.receiveShadow = true; m.userData.w = w / size; return m;
}

class Show {
  constructor(app, { walls, floor = FLOOR, power = 3, rim = 1.5, lamp = '#fff4e4' }) {
    this.app = app; const s = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(26, 1, .05, 80); this.items = []; this.i = 0; this.slide = 0; this.zoom = this.near = 1; this.to = V(0, 0, 0); this.clock = 0; this.mx = this.my = 0; this.q = new THREE.Quaternion(); this.w = V(0, 0, 0); this.held = false; this.free = 9; this.pop = 0; this.quiet = 0; this.near_ = 0; this.x = 0; this.rear = -3.2;
    this.wall = backdrop('#ffffff', { floor, back: -4.2, bend: 2.4 }); s.add(this.wall); this.wall.material.userData.u.uBump.value = .22; this.tint = this.wall.material.userData.u.uTint.value; this.tint.set(walls); const k = this.key = new THREE.DirectionalLight(lamp, power); k.position.set(-4.6, 7.6, 6.8); k.castShadow = true; Object.assign(k.shadow.camera, { left: -5.5, right: 5.5, top: 4.6, bottom: -4.6, near: 2, far: 22 }); k.shadow.mapSize.setScalar(app.small ? 2048 : 4096); k.shadow.radius = 5; k.shadow.normalBias = .02; k.shadow.bias = -.0004; s.add(k, k.target); const r = this.rim = new THREE.DirectionalLight('#ffffff', rim); r.position.set(6, 5, -4); s.add(r);
  }
  get item() { return this.items[this.i]; }
  index(key) { return Math.max(0, this.items.findIndex(t => t.key === key)); }
  async want(i) { const t = this.items[(i + this.items.length) % this.items.length]; t.ready ??= t.make().then(g => { t.spin = new THREE.Group(); t.hull = hull(g); t.spin.add(g); t.g = new THREE.Group(); t.g.add(t.spin); this.scene.add(t.g); t.g.visible = false; if (t.title) { t.words = words(t.title, t.ink); this.scene.add(t.words); } this.app.renderer.initTexture && this.resize(this.app.size.w, this.app.size.h); }); return t.ready; }
  async show(key, at_once) { const n = this.items.length, i = this.index(key), d = i - this.i; if (this.item?.g) this.item.back = this.q.clone(); this.i = i; if (at_once) this.slide = i; else if (Math.abs(d) > n / 2) this.slide += n * Math.sign(d); this.q.identity(); this.w.set(0, at_once ? 3 : 7 * Math.sign(d || 1), 0); this.free = -.7; this.near = 1; await this.want(i); if (at_once) this.x = this.item.x || 0; this.want(i + 1); this.want(i - 1); }
  resize(w, h) { const a = w / h, c = this.camera; this.tall = a < .95; this.dist = this.tall ? 13.6 : 11.2; c.aspect = a; c.updateProjectionMatrix(); this.seen = { h: 2 * HALF * this.dist, w: 2 * HALF * this.dist * a }; this.unit = h / this.seen.h; for (const t of this.items) if (t.g) this.fit(t); this.x = this.item?.x || 0; }
  down() { this.held = true; this.free = this.quiet = 0; } up() { this.held = false; this.free = 0; const l = this.w.length(); if (l > 22) this.w.multiplyScalar(22 / l); }
  move(dx, dy, dt) { this.quiet = 0; const r = this.unit * (this.item.reach || 1.5) * this.zoom, x = dx / r, y = dy / r, l = Math.hypot(x, y); if (l < 1e-6) return; this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(y / l, x / l, 0), l)); this.w.lerp(V(y, x, 0).divideScalar(Math.max(dt, .008)), .45); }
  point(x, y) { this.mx = x; this.my = y; this.quiet = 0; }
  poke() { this.held = false; this.free = -.7; this.w.set((Math.random() - .5) * 3, 8, 0); this.vpop = 2; }
  low() { return FLOOR + .06; }
  clear(t) {                                    // however one turns a thing, it never goes through what is behind it or under it: it comes forward, or up, by as much as it needs
    Q.setFromEuler(t.g.rotation).multiply(t.spin.quaternion); if (t.frame) Q.multiply(t.frame.quaternion); const e = M.makeRotationFromQuaternion(Q).elements, s = t.g.scale.x, p = t.g.position, c = t.hull.mid, h = t.hull.half, least = r => (e[r] * c.x + e[r + 4] * c.y + e[r + 8] * c.z - Math.abs(e[r]) * h.x - Math.abs(e[r + 4]) * h.y - Math.abs(e[r + 8]) * h.z) * s, w = t.own?.swing, hangs = r => w ? (e[r] * w.position.x + e[r + 4] * w.position.y + e[r + 8] * w.position.z - w.userData.far) * s : 9;
    p.z += Math.max(0, this.rear - p.z - Math.min(least(2), hangs(2))); p.y += Math.max(0, this.low(t) - p.y - Math.min(least(1), hangs(1)));      // a charm may swing anywhere around its hook
  }
  ahead(t, x, y) {                              // how far it reaches towards the people, there where one looks
    if (!t.hull) return -9; const o = t.frame || t.spin; o.updateWorldMatrix(true, false); BOX.copy(t.hull.b).expandByScalar(.3 / t.g.scale.x); RAY.origin.set(x, y, 40); RAY.direction.set(0, 0, -1); RAY.applyMatrix4(M.copy(o.matrixWorld).invert()); return RAY.intersectBox(BOX, P) ? P.applyMatrix4(o.matrixWorld).z - .3 : -9;
  }
  step(dt) {
    this.clock += dt; this.free += dt; this.quiet += dt; if (this.quiet > 8 && !this.held) this.near = 1; const n = this.items.length, now = this.item; spring(this, 'slide', this.i, dt, 95, 15);
    if (!this.held) { this.w.multiplyScalar(Math.exp(-dt * .85)); const k = this.w.length() * dt; if (k > 1e-6) this.q.premultiply(new THREE.Quaternion().setFromAxisAngle(this.w.clone().normalize(), k)); const home = now.sway(this.clock), d = home.multiply(this.q.clone().invert()), f = Math.min(1, Math.max(0, (this.free - (this.near > 1.25 ? 3 : .5)) / 1.1));      // let go, it swings on for a moment and then home. From close by one gets longer to look
      if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const s = Math.sqrt(Math.max(0, 1 - d.w * d.w)), a = 2 * Math.acos(Math.min(1, d.w)); if (s > 1e-4) this.w.addScaledVector(V(d.x / s, d.y / s, d.z / s), a * 16 * f * dt); this.w.multiplyScalar(Math.exp(-dt * 5.4 * f)); this.q.normalize(); } else this.w.multiplyScalar(Math.exp(-dt * 7));
    this.x += ((now.x || 0) - this.x) * (1 - Math.exp(-dt * 7)); spring(this, 'pop', 0, dt, 170, 7); this.items.forEach((t, i) => { if (!t.g || t.here === false) return; let d = i - this.slide; d -= Math.round(d / n) * n * (n > 2 ? 1 : 0); const far = Math.min(1, Math.abs(d)); t.g.visible = Math.abs(d) < 1.45 && this.zoom < 2.2 || i === this.i; t.g.position.set(d * this.gap(t) + this.x, t.y + (i === this.i ? this.pop * .1 : 0), -far * 1.3); t.g.scale.setScalar(t.size * (1 - .42 * far)); t.g.rotation.y = -Math.sign(d) * far * .5; const near = far < .5; if (t.near !== near) { t.near = near; t.g.traverse(o => { if (o.isMesh) o.castShadow = near; }); } t.spin.quaternion.copy(i === this.i ? this.q : t.sway(0)); if (far < .95 && t.hull) this.clear(t); if (t.words) { t.words.visible = Math.abs(d) < .98; t.words.position.set(d * this.seen.w * 1.5, t.wy, -3.5); } t.live?.(dt, i === this.i, this); });
    if (this.item.wall) this.tint.lerp(this.colour ??= new THREE.Color(), 0).lerp(this.colour.set(this.item.wall), 1 - Math.exp(-dt * 5));
    this.zoom += (this.near - this.zoom) * (1 - Math.exp(-dt * 8)); const c = this.camera, on = 1 - 1 / this.zoom, far_ = this.dist / this.zoom + .35 * on; this.to.lerp(V(this.fx || 0, this.fy || 0, 0), 1 - Math.exp(-dt * 8)); const x = this.to.x * on * 1.25 + this.x * on, y = this.to.y * on * 1.25 + (now.y || 0) * on;
    const more = now.g ? Math.max(0, this.ahead(now, x, y) + .75 - far_) : 0; this.near_ += (more - this.near_) * (1 - Math.exp(-dt * (more > this.near_ ? 30 : 5))); c.position.set(x + this.mx * .18 / this.zoom, y + this.my * .10 / this.zoom + .10, far_ + this.near_); c.lookAt(x, y, 0);      // what is turned towards the camera pushes it back
  }
  gap() { return this.seen.w * (this.tall ? .92 : .50); }
}

const FACE = { axle: -.90 };                    // the tractor shows its nose
export class Work extends Show {
  constructor(app) {
    super(app, { walls: '#ffc23d' }); this.scene.environment = sky(app.renderer, { wall: '#fff1dc', top: 8, side: 4, floor: .95 }); this.scene.environmentIntensity = .62; const look = clay({ bump: .62 }), base = this.base = new THREE.Mesh(plain(new THREE.CylinderGeometry(1.34, 1.42, .34, 90, 3), '#ffffff'), clay({ scale: .4, bump: .45 })); base.castShadow = base.receiveShadow = true; this.scene.add(base); this.baseTint = base.material.userData.u.uTint.value;
    const add = (key, title, wall, ink, disc, foot) => this.items.push({ key, title, wall, ink, disc, reach: 1.3, wy: .55, sway: t => new THREE.Quaternion().setFromEuler(new THREE.Euler(.02, (FACE[key] ?? .42) + Math.sin(t * .8) * (key in FACE ? .07 : .16), 0)), make: async () => { const g = await toy(key, look); g.position.y = -.5; return g; }, live(dt, on, room) { if (key === 'axle') { this.roll = (this.roll || 0) + dt * (on ? 3 : 0); this.spin?.children[0].userData.wheels.forEach(w => w.rotation.z = -Math.floor(this.roll * 14) / 14 * .36 / w.userData.r); } if (key === 'oasis') { this.time = (this.time || 0) + dt; this.spin?.children[0].userData.discs.spin(dt, this.time, on && room.free < 2.4); } } });
    this.wisp = new Wisp(this.scene);
    add('reformed', 'PLAYHOUSE', '#a01a33', '#780f26', '#f2b32c'); add('axle', 'AXLE', '#ffc23d', '#f39a17', '#fff3dc'); add('oasis', 'OASIS', '#ff9d7e', '#f2734f', '#fff3dc');
  }
  low(t) { return t.y - t.size * .5 - .004; }
  fit(t) { const s = Math.min(3.1, this.seen.w * (this.tall ? .55 : .62)); t.size = s; t.y = this.tall ? .55 : .10; const w = t.words.userData.w, k = Math.min(this.seen.w * 1.22 / w, 4.2); t.words.scale.setScalar(k); t.wy = (this.tall ? 1.25 : .62); t.x = 0; if (this.tall) return; for (let i = 0; i < 12; i++) { const { need, right } = this.beside(t); t.x = need / this.unit; if (right + need < this.app.size.w - 20) return; t.size *= .95; } }
  beside(t) {                                   // how many pixels a thing has to go to the right to leave its text alone, and how far to the right it reaches
    const o = this.app.renderer.domElement.getBoundingClientRect(), lines = (this.app.text?.(t.key) || []).flatMap(e => { const r = document.createRange(); r.selectNodeContents(e); return [...(e.matches('.btn') ? [e.getBoundingClientRect()] : r.getClientRects())]; }).filter(b => b.width).map(b => [b.right - o.left + 26, b.top - o.top - 8, b.bottom - o.top + 8]), c = this.camera.clone(), { w, h } = this.app.size; let need = 0, right = 0; c.position.set(0, .10, this.dist); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    t.g.position.set(0, t.y, 0); t.g.rotation.set(0, 0, 0); t.g.scale.setScalar(t.size); t.spin.quaternion.copy(t.sway(0)); this.clear(t); t.g.updateMatrixWorld(true); this.stand(t, 0); this.base.updateMatrixWorld(true);
    const see = m => { const p = m.geometry?.attributes.position; if (!p || !m.visible) return; const n = Math.ceil(p.count / 5000); for (let i = 0; i < p.count; i += n) { P.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(c); const x = (P.x * .5 + .5) * w, y = (.5 - P.y * .5) * h; right = Math.max(right, x); for (const [r, a, b] of lines) if (y > a && y < b) need = Math.max(need, r - x); } }; t.spin.traverse(see); see(this.base); return { need, right };
  }
  stand(t, x = this.x) { this.base.position.set(x, t.y - t.size * .5 - .19 * t.size / 3.1, 0); this.base.scale.setScalar(t.size / 3.1); }
  step(dt) { super.step(dt); const t = this.item; if (t.g) { this.stand(t); this.baseTint.lerp(new THREE.Color(t.disc), 1 - Math.exp(-dt * 5)); } this.smoke(dt); }
  smoke(dt) {                                   // the Doctor's cigarette
    const t = this.items.find(t => t.key === 'reformed'), lit = !!t?.g && this.item === t && Math.abs(this.slide - this.i) < .2; if (lit) { t.g.updateMatrixWorld(true); t.spin.children[0].userData.body.localToWorld(P.copy(EMBER)); } this.wisp.step(dt, this.clock, P, t?.size || 1, lit);
  }
}

function rosette() {                             // number one in the world, pinned to the disc
  const ring = (r, deep, z, colour, wave) => { const g = new THREE.CylinderGeometry(1, 1, deep, 160, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getZ(i), a = Math.atan2(y, x), k = r * (1 + wave * Math.cos(a * 14) + Math.sin(a * 3 + 1) * .008); p.setX(i, x * k); p.setZ(i, y * k); } g.rotateX(Math.PI / 2); g.translate(0, 0, z); g.computeVertexNormals(); const m = new THREE.Mesh(plain(g, colour), clay({ scale: .55, bump: .5 })); m.castShadow = m.receiveShadow = true; return m; };
  const g = new THREE.Group(), n = words('#1', '#3a1168'); g.add(ring(1, .16, 0, '#ffc22e', .055), ring(.80, .12, .10, '#ffe27a', 0), n); n.scale.setScalar(.98); n.position.set(0, -.02, .175); n.renderOrder = 1; g.userData.in = 0; g.visible = false; return g;
}

const FLAT = [0, 0, Math.PI / 2 - .32], OVER = [0, Math.PI, Math.PI / 2 - .32, 'ZYX'];             // knives are stored standing up. The Ursus has its name on the other side
const inCase = who => ({ slab: true, reach: 1.2, make: () => slabbed(who), sway: t => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * .9) * .20, Math.sin(t * .7) * .52, 0)) });      // it leans about more than a gun, so that the holo plays
// the museum, in the order one walks through it: name, wall, disc, how wide, and what is special about hanging it (tall: its share of a phone's width)
const PIECES = [
  ['rox', '#141b52', '#8d35e2', 2.95, inCase('rox')],
  ['deagle', '#3a1168', '#ff6fd0', 3.7], ['usps', '#6a1024', '#f0552d', 4.5], ['ak-midnight', '#43210a', '#ff9d2e', 5.4], ['glock', '#171046', '#f7d24a', 3.3], ['mp7', '#0b3b3a', '#46cdb8', 4.2], ['mac10', '#0e2a56', '#ffd84a', 3.1], ['tec9', '#0d3b28', '#1fb883', 3.7], ['p90', '#4b0f33', '#ff8fb8', 4.7], ['mp9', '#41190f', '#ffe2b8', 4.7],
  ['sawedoff', '#07383f', '#ff7a2f', 5.0, { first: true }], ['bizon', '#2e2c33', '#f4f1e6', 5.2, { first: true }],
  ['m4a4', '#123118', '#ffd21f', 5.3], ['p250', '#470b22', '#cfe07a', 3.4], ['galil', '#2b1257', '#ffbf2e', 5.3], ['ump45', '#3c0e1c', '#e9b44c', 5.0],
  ['ak-neon', '#10124a', '#18d3c5', 5.4], ['m4a1s', '#46112c', '#ffb3c7', 5.6], ['ssg08', '#231038', '#ffe04a', 5.7], ['awp', '#0c2946', '#57c7ff', 5.9], ['cloud9', '#0a3a68', '#f2f7fb', 2.95, inCase('cloud9')], ['sg553', '#1a3a1c', '#b6e34b', 5.3],
  ['nomad', '#3d0b24', '#f3e9d8', 4.3, { axis: 2, tilt: FLAT }], ['ursus', '#0a2b45', '#ff6d4d', 4.5, { axis: 2, tilt: OVER }], ['gloves', '#3b210d', '#f7b267', 3.7], ['pin', '#16323b', '#d9304a', 2.8, { reach: 1.2, tall: .58, sway: t => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * .8) * .16, Math.sin(t * .62) * .42, 0)) }],
];
export class Skins extends Show {
  constructor(app) {
    super(app, { walls: PIECES[0][1], power: 3.8, rim: 4.0, lamp: '#fffcf8' }); this.rear = -1.70; page.half = app.small; this.scene.environment = sky(app.renderer, { wall: '#3a2a66', top: 15, side: 11, floor: .8, haze: .09 }); this.scene.environmentIntensity = 1.15; page.light = sky(app.renderer, { wall: '#b8b8bc', top: 15, side: 11, floor: .85, haze: .07, glow: '#ffffff' }); KEY.value.copy(this.key.position).normalize();
    const g = new THREE.CylinderGeometry(1, 1, .16, 140, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 4 + 1) * .004 + Math.sin(a * 9) * .0025; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.rotateX(Math.PI / 2); g.computeVertexNormals(); this.disc = new THREE.Mesh(plain(g, '#ffffff', 1, 1), clay({ scale: .34, bump: .30 })); this.disc.castShadow = this.disc.receiveShadow = true; this.disc.position.z = -1.9; this.scene.add(this.disc); this.discTint = this.disc.material.userData.u.uTint.value;
    this.medal = rosette(); this.scene.add(this.medal);
    this.lump = new THREE.Mesh(plain(new THREE.IcosahedronGeometry(.42, 12), '#ffffff'), clay({ scale: .5, bump: .5 })); this.lump.castShadow = this.lump.receiveShadow = true; this.lump.visible = false; this.scene.add(this.lump);      // what is not here yet is still being kneaded
    for (const [key, wall, disc, wide, o = {}] of PIECES) this.items.push({ key, wall, disc, wide, reach: 1.7, wy: 0, grow: 0, axis: 1, sway: t => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * .53) * .05 + .03, Math.sin(t * .62) * .24, Math.sin(t * .41) * .02)), make: () => skin(key), live: this.charm, ...o });
  }
  charm(dt, on, room) {                         // what hangs, hangs
    const s = this.own?.swing; if (!s || !on) return; const down = V(0, -1, 0).applyQuaternion(room.q.clone().invert()), v = room.w; this.a ??= V(0, 0, 0); this.v ??= V(0, 0, 0); this.v.x += (- down.z - this.a.x) * 60 * dt - v.x * dt * 6; this.v.z += (down.x - this.a.z) * 60 * dt - v.y * dt * 5; this.v.multiplyScalar(Math.exp(-dt * 3)); this.a.addScaledVector(this.v, dt); this.a.clampScalar(-1.5, 1.5); s.rotation.set(Math.min(.04, this.a.x), 0, s.userData.back ? Math.max(s.userData.back, this.a.z) : this.a.z);      // it never swings into the gun
  }
  want(i) {
    const n = this.items.length, t = this.items[(i + n) % n]; return t.ready ??= (async () => {
      const own = await t.make(), spin = new THREE.Group(), g = new THREE.Group(), tilt = new THREE.Group(), r = this.app.renderer; if (t.tilt) tilt.rotation.set(...t.tilt); const box = hull(own.g); tilt.add(own.g); spin.add(tilt); g.add(spin); g.visible = false;
      for (const h of new Set(own.box.wait)) { r.initTexture(await h); await new Promise(f => setTimeout(f, 4)); }                  // one picture at a time, so nothing stutters
      Object.assign(t, { own, spin, g, frame: tilt, hull: box, grow: 0 }); this.fit(t); this.scene.add(g); g.visible = true; await r.compileAsync(g, this.camera, this.scene); t.here = true;
    })().catch(e => { t.ready = null; console.error('piece', t.key, e); });
  }
  tidy() { const n = this.items.length; this.items.forEach((t, i) => { const d = Math.abs(((i - this.i) % n + n * 1.5) % n - n / 2); if (d > (this.app.small ? 1 : 2) && t.here) { this.scene.remove(t.g); forget(t.own.box, t.g); t.own = t.g = t.spin = t.frame = t.hull = t.ready = null; t.here = false; } }); }
  async show(key, at_once) {                    // the first piece is waited for, a little; after that one can always go on
    const n = this.items.length, i = this.index(key), d = i - this.i; this.i = i; if (at_once) this.slide = i; else if (Math.abs(d) > n / 2) this.slide += n * Math.sign(d); if (Math.abs(this.slide - i) > 2) this.slide = i - 2 * Math.sign(i - this.slide); this.q.identity(); this.w.set(0, at_once ? 3 : 7 * Math.sign(d || 1), 0); this.free = 0; this.near = 1;
    const mine = this.want(i); const still = () => this.i === i; mine.then(async () => { if (!still()) return; this.tidy(); await this.want(i + 1); if (still()) await this.want(i - 1); if (still() && this.items[i].own) sharpen(this.items[i].own.box, this.app.renderer, still); }); if (at_once) await Promise.race([mine, new Promise(f => setTimeout(f, 2500))]);
  }
  fit(t) { if (!t.own || !this.seen) return; const s = t.own.size, long = s[t.axis], high = t.axis === 1 ? s[2] : s[1]; t.size = Math.min(t.wide, this.seen.w * (t.slab ? .95 : t.own.swing?.userData.back ? (this.tall ? .60 : .74) : this.tall ? t.tall || .90 : .84), long / Math.max(high, .001) * this.seen.h * .60) / long; t.y = this.tall ? .75 : .42; }
  wheel(d, x, y) { this.near = Math.min(4.6, Math.max(1, this.near * Math.exp(-d * .0016))); this.fx = x * this.seen.w / 2; this.fy = y * this.seen.h / 2 - (this.item.y || 0); }
  gap() { return this.side; }
  apart(dt) {                                   // the neighbours stand clear of the one in front, however long it is, and of a charm that hangs out at the back
    const n = this.items.length, half = t => t.own ? t.size * t.own.size[t.axis] / 2 : 0, to = Math.max(this.seen.w * (this.tall ? .96 : .56), ...[1, n - 1].map(d => (half(this.item) * (this.item.own?.swing?.userData.back ? 1.46 : 1) + .36) * (1 + 1.3 / this.dist) + half(this.items[(this.i + d) % n]) * .51)); this.side = this.side ? this.side + (to - this.side) * (1 - Math.exp(-dt * 8)) : to;
  }
  leave() { document.body.classList.remove('close'); }
  pinch(k, x, y) { this.wheel(-Math.log(k) / .0016, x, y); }
  step(dt) {
    this.apart(dt); super.step(dt); const t = this.item, y = this.tall ? .75 : .42, r = Math.min(2.05, this.seen.w * .40); this.disc.position.y = y; document.body.classList.toggle('close', this.near > 1.25); spring(this, 'dr', r * (1 + .10 * Math.min(1, Math.abs(this.slide - this.i))), dt, 90, 9); this.disc.scale.set(this.dr, this.dr, 1); this.discTint.lerp(new THREE.Color(t.disc), 1 - Math.exp(-dt * 5));
    for (const q of this.items) if (q.g) { if (q.here && q === t) spring(q, 'grow', 1, dt, 210, 15); else if (q.here) q.grow = 1; q.g.scale.multiplyScalar(Math.max(.001, q.grow)); }
    const m = this.medal, turn = Math.sin(Math.floor(this.clock * 12) / 12 * 1.1) * .10; spring(m.userData, 'in', t.first && t.here && Math.abs(this.slide - this.i) < .4 ? 1 : 0, dt, 190, 10); m.visible = m.userData.in > .01; m.scale.setScalar(Math.max(.001, m.userData.in) * this.dr * .25); m.position.set(this.dr * .80, y + this.dr * .78, -1.72); m.rotation.z = -.16 + turn;      // the best one there is wears a rosette
    const k = Math.floor(this.clock * 12) / 12, w = Math.sin(k * 9) * .16; this.idle = t.here ? 0 : (this.idle || 0) + dt; this.lump.visible = this.idle > .12; if (this.lump.visible) { this.lump.position.set(0, y + Math.abs(Math.sin(k * 4.5)) * .16 - .1, 0); this.lump.scale.set(1 + w, 1 - w, 1 + Math.sin(k * 7 + 1) * .10); this.lump.rotation.set(k * 1.3, k * 2.1, 0); this.lump.material.userData.u.uTint.value.set(t.disc); }
  }
}

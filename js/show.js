// What the four figures on the start page do for their names: the Doctor and the tractor write theirs in smoke, Oasis plays its own, and out of the museum's door look a few of its pieces.
import * as THREE from 'three';
import { clay, model, plain } from './clay.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, RAD = Math.PI / 180, GREEN = new THREE.Color('#35e08e'), BLUE = new THREE.Color('#2f9bff');
const soft = (o, k, to, dt, stiff, loose) => { const v = o['v' + k] = ((o['v' + k] || 0) + (to - (o[k] || 0)) * stiff * dt) * Math.exp(-dt * loose); return o[k] = (o[k] || 0) + v * dt; };

// ---- the light discs of Oasis, each a thing of its own that can be turned. x and y on its wall
export const DISCS = [[-.27, .62], [-.27, .335], [0, .62], [0, .335], [.27, .62], [.27, .335]];
export function discs(body) {
  const face = new THREE.Group(), rim = clay({ scale: 1.2, bump: .4 }), cast = m => { m.castShadow = m.receiveShadow = true; return m; }; face.position.set(0, .06, -.02); face.rotation.x = -9 * RAD; body.add(face);
  const all = DISCS.map(([x, y], i) => {
    const g = new THREE.Group(), glow = clay({ scale: 1.2, bump: .35, glow: .3 }), dome = cast(new THREE.Mesh(plain(new THREE.SphereGeometry(1, 40, 20), '#ffffff', 1, 8), glow)), ring = cast(new THREE.Mesh(plain(new THREE.CylinderGeometry(.127, .131, .052, 48).rotateX(Math.PI / 2), '#f7f4ec', 1, 3), rim)), hand = cast(new THREE.Mesh(plain(new THREE.CapsuleGeometry(.0135, .050, 5, 12), '#f7f4ec', 1, 3), rim));
    dome.scale.set(.108, .108, .046); dome.position.z = .038; hand.position.set(0, .062, .076); hand.rotation.x = -24 * RAD; g.add(ring, dome, hand); g.position.set(x, y, .112); face.add(g); return { g, i, a: 0, w: 0, tint: glow.userData.u.uTint.value, glow: glow.userData.u.uGlow };
  });
  const breathe = (clock, more = i => 0) => { const beat = Math.floor(clock * 14) / 14; for (const d of all) { const b = .5 + .5 * Math.sin(beat * .9 + d.i * 1.1); d.tint.copy(GREEN).lerp(BLUE, .5 + .5 * Math.sin(beat * .35 + d.i * .9)); d.glow.value = .10 + .16 * b + more(d.i) * (.8 + .2 * b); } };
  return { all, face, breathe, spin(dt, clock, on) { for (const d of all) { const way = d.i % 2 ? -1 : 1; if (on) { d.w += (way * (5.2 + d.i % 3) - d.w) * (1 - Math.exp(-dt * 5)); d.a += d.w * dt; } else { const home = Math.round(d.a / TAU) * TAU; d.w = (d.w + (home - d.a) * 26 * dt) * Math.exp(-dt * 6); d.a += d.w * dt; } d.g.rotation.z = d.a; } breathe(clock, () => on ? .55 : 0); } };
}

// ---- a word of clay smoke. Every puff leaves the mouth or the pipe by itself and finds its place in a letter
export class Smoke {
  constructor(scene, text, wide, colour) {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), S = 150; x.font = `${S}px Lilita`; const w = Math.ceil(x.measureText(text).width), h = Math.ceil(S * 1.25); c.width = w; c.height = h; x.font = `${S}px Lilita`; x.fillText(text, 0, S); const d = x.getImageData(0, 0, w, h).data, step = 9.6, pts = [];
    for (let j = 0, y = 4; y < h; j++, y += step * .866) for (let u = 3 + (j % 2) * step / 2; u < w; u += step) if (d[((y | 0) * w + (u | 0)) * 4 + 3] > 140) pts.push([(u - w / 2) / w, (S * .64 - y) / w]);
    this.dots = pts.map(([u, v]) => ({ u, v, at: .02 + (u + .5) * .60 + Math.random() * .18, go: Math.random() * .35, s: .86 + Math.random() * .32, q: Math.random() * TAU, z: (Math.random() - .5) * .05 })); this.r = step / w * .86; this.wide = wide; this.t = 0; this.leave = 9; this.m = new THREE.InstancedMesh(plain(new THREE.IcosahedronGeometry(1, 2), colour, 1, 1), clay({ scale: .8, bump: .55 }), pts.length); this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m); this.M = new THREE.Matrix4(); this.on = false;
  }
  step(dt, clock, from, at, size, on) {          // from: where it comes out. at: the middle of the word. on: somebody points at the figure. Otherwise it drifts apart
    if (on && (!this.on || this.leave < 8)) { this.on = true; this.t = 0; this.leave = 9; } else if (!on && this.on && this.leave > 8) this.leave = 0; if (this.leave < 8 && (this.leave += dt) > 1.15) { this.leave = 9; this.on = false; }
    this.m.visible = this.on; if (!this.on) return; this.t += dt; const { M } = this, W = this.wide * size;
    this.dots.forEach((b, i) => {
      const a = this.leave < 8 && this.t - this.leave < b.at ? 0 : (this.t - b.at) / .80; let s = 0, x = 0, y = -99, z = 0;
      if (a > 0) {
        const k = Math.min(1, a), e = 1 - (1 - k) ** 3, tx = at.x + b.u * W, ty = at.y + b.v * W + Math.sin(clock * 1.7 + b.u * 5) * .018 * size, tz = at.z + b.z, mx = from.x + (tx - from.x) * .25, my = Math.max(from.y, ty) - (ty - from.y) * .10; x = (1 - e) ** 2 * from.x + 2 * e * (1 - e) * mx + e * e * tx; y = (1 - e) ** 2 * from.y + 2 * e * (1 - e) * my + e * e * ty; z = (1 - e) ** 2 * from.z + 2 * e * (1 - e) * from.z + e * e * tz; s = this.r * W * b.s * (.45 + .55 * k) * Math.min(1, a * 6) * (1 + .22 * Math.sin(k * Math.PI)); x += Math.sin(clock * 1.3 + b.q) * .004 * size; y += Math.cos(clock * 1.1 + b.q) * .004 * size;
        if (this.leave < 8) { const l = Math.max(0, Math.min(1, (this.leave - b.go) / .75)); s *= (1 - l) ** 1.4; y += l * l * .34 * size; x += Math.sin(b.q) * l * .16 * size; }
      } M.makeScale(s || 1e-4, s || 1e-4, s || 1e-4).setPosition(x, y, z); this.m.setMatrixAt(i, M);
    }); this.m.instanceMatrix.needsUpdate = true;
  }
}

// ---- oasis, written in notes. They come out of the speakers and keep time
export async function notes(scene) {
  const look = clay({ bump: .5 }), one = async n => { const m = new THREE.Mesh(await model(n), look); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return m; }, kinds = { o: ['noteo', .66], a: ['notea', .66], s: ['notes', .50], i: ['notei', .24] }, letters = []; let w = 0; for (const c of 'oasis') { const [n, wide] = kinds[c]; letters.push({ m: await one(n), x: w + wide / 2 - (c === 'a' ? .02 : 0), s: 0, k: 0 }); w += wide + .10; } w -= .10; for (const l of letters) l.x -= w / 2; const loose = await Promise.all([0, 1, 2, 3, 4, 5].map(async i => ({ m: await one(i % 2 ? 'note2' : 'note1'), t: 9, i }))); let next = 0, turn = 0;
  return { t: 0, step(dt, clock, from, at, size, wide, busy) {
    this.t = busy ? this.t + dt : 0; const k = wide * size / w; letters.forEach((l, i) => { const go = busy && this.t > i * .09; soft(l, 's', go ? 1 : 0, dt, go ? 150 : 260, go ? 9 : 22); soft(l, 'k', go ? 1 : 0, dt, go ? 80 : 160, go ? 10 : 18); const beat = Math.max(0, Math.sin(clock * 6.2 - i * 1.05)) ** 3; l.m.visible = l.s > .01; l.m.scale.setScalar(Math.max(.001, l.s) * k); l.m.position.set(from.x + (at.x + l.x * k - from.x) * l.k, from.y + (at.y - from.y) * l.k + beat * .09 * size, from.z + (at.z - from.z) * l.k); l.m.rotation.set(0, Math.sin(clock * 1.1 + i) * .22, Math.sin(clock * 1.6 + i * 1.3) * .07 + beat * .10 * (i % 2 ? 1 : -1)); });
    if (busy && (next -= dt) < 0) { next = .24; const b = loose[turn++ % 6]; b.t = 0; b.x = (Math.random() - .5) * .5; b.w = Math.random() < .5 ? -1 : 1; } for (const b of loose) { b.t += dt; const a = b.t / 1.5; b.m.visible = a < 1; if (a >= 1) continue; b.m.scale.setScalar(size * .24 * Math.min(1, a * 5) * Math.min(1, (1 - a) * 4)); b.m.position.set(from.x + b.x * size * (1 + a * 1.4), from.y + a * 1.35 * size, from.z + .10 + a * .15); b.m.rotation.set(0, Math.sin(a * 6) * .4, Math.sin(a * 9 + b.i) * .3 * b.w); }
  } };
}

// ---- who looks out of the museum: file, how long, which way it points, how far out of the door, and what lies in front of what
const PEEK = [['nomad', .66, 129, .06, .30], ['ursus', .66, 97, .06, .31], ['ak-midnight', .94, 158, .04, .34], ['awp', .98, 43, .04, .35]];      // no name tag stands on its head
export async function peek(body) {
  const load = new THREE.TextureLoader(), all = await Promise.all(PEEK.map(async ([n, long, way, out, z], i) => {
    const t = await load.loadAsync(`tex/plan/peek-${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const left = way > 90, high = long * t.image.height / t.image.width, g = new THREE.PlaneGeometry(long, high); g.translate((left ? -1 : 1) * long * .46, 0, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .25, toneMapped: false })), h = new THREE.Group(); h.add(m); h.position.set(0, .34, z); h.visible = false; body.add(h); return { h, i, s: 0, r: 0, way: (left ? way - 180 : way) * RAD, x: Math.cos(way * RAD) * out, y: Math.sin(way * RAD) * out };
  })); let t = 0;
  return { step(dt, clock, on) { t = on ? t + dt : 0; for (const p of all) { soft(p, 's', on && t > p.i * .07 ? 1 : 0, dt, on ? 190 : 320, on ? 10 : 22); const s = Math.max(0, p.s); p.h.visible = s > .02; p.h.scale.setScalar(Math.max(.001, s)); p.h.position.x = p.x * s; p.h.position.y = .34 + p.y * s; p.h.rotation.z = p.way * Math.min(1, s) + Math.sin(clock * 3.2 + p.i * 1.9) * .05 * s; } } };
}

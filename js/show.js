// What the four figures on the start page do for their names: the Doctor and the tractor write theirs in smoke, Oasis has a scroll of music (scroll.js), and out of the museum's door look a few of its pieces.
import * as THREE from 'three';
import { clay, model, plain } from './clay.js';
import { file } from './files.js';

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

// ---- smoke: soft little clouds, pictures that always face the people (names.py works them out). Neither purple nor black, just smoke
const cloud = { value: null }; let coming = null;
class Puffs {
  constructor(scene, n, shade) {
    coming ??= new THREE.TextureLoader().loadAsync(file('tex/puff.webp')).then(t => { cloud.value = t; }); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = 0; this.n = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uCloud: cloud, uDark: { value: new THREE.Color(shade) } },
      vertexShader: 'attribute vec4 at; attribute vec4 how; varying vec2 vAt; varying vec2 vA; void main() { float c = cos( how.x ), s = sin( how.x ); vec4 m = viewMatrix * vec4( at.xyz, 1. ); m.xy += mat2( c, s, - s, c ) * position.xy * at.w; gl_Position = projectionMatrix * m; vAt = ( vec2( mod( how.z, 2. ), floor( how.z / 2. ) ) + position.xy * .49 + .5 ) * .5; vA = how.yw; }',
      fragmentShader: 'uniform sampler2D uCloud; uniform vec3 uDark; varying vec2 vAt; varying vec2 vA; void main() { vec4 t = texture2D( uCloud, vAt ); float a = t.a * vA.x; if ( a < .004 ) discard; gl_FragColor = vec4( mix( uDark, vec3( 1.5 ), smoothstep( .34, .94, t.r ) * vA.y ), 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor = vec4( gl_FragColor.rgb * a, a ); }' });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 3; scene.add(this.m);
  }
  put(x, y, z, size, turn, a, kind, light = 1) { const i = this.n++; this.at.setXYZW(i, x, y, z, size); this.how.setXYZW(i, turn, a, kind, light); }
  show() { this.g.instanceCount = this.n; this.m.visible = this.n > 0 && !!cloud.value; if (this.n) this.at.needsUpdate = this.how.needsUpdate = true; this.n = 0; }
}
export class Wisp {                             // what rises from a cigarette all the time
  constructor(scene) { this.p = new Puffs(scene, 48, '#a19ea4'); this.all = Array.from({ length: 48 }, () => ({ t: 9 })); this.next = 0; this.k = 0; }
  step(dt, clock, from, size, lit) {
    if (lit && (this.next -= dt) < 0) { this.next = .052; Object.assign(this.all[this.k = (this.k + 1) % 48], { t: 0, big: .8 + Math.random() * .5, x: from.x, y: from.y, z: from.z, q: Math.random() * TAU, i: this.k % 4 }); }
    for (const b of this.all) { b.t += dt; const a = b.t / 2.4; if (a >= 1) continue; const sway = Math.sin(clock * 1.4 + b.t * 2.6) * .055 * a + Math.sin(b.q) * .050 * a * a; this.p.put(b.x + sway * size * 1.6, b.y + a * (1.1 - .35 * a) * .72 * size, b.z, size * (.017 + .082 * a) * b.big, b.q + a * .6, .40 * Math.min(1, a * 9) * (1 - a) ** 1.4, b.i); } this.p.show();
  }
}
export class Smoke {                            // it rises, writes the name from the left, hangs there for a moment and drifts apart. As long as a hand is there it does so again and again
  constructor(scene, word, high, shade) {
    const R = this.r = .108 * high, any = (a, b) => a + Math.random() * (b - a); this.wide = word.wide * high; this.high = high;      // three layers: a grey underside, the line itself, and loose fluff around it
    this.all = [0, 1, 2].flatMap(k => word.at.map(([u, v]) => { const q = any(0, TAU), far = k === 2 ? R * any(.35, .95) : R * .12; return { u: u * high + Math.cos(q) * far + (k ? 0 : R * .16), v: v * high + Math.sin(q) * far - (k ? 0 : R * .34), e: .04 + (u / word.wide + .5) * 1.25 + any(0, .14) + k * .03, s: [any(1.05, 1.3), any(.85, 1.15), any(.45, .85)][k], a: [.72, .96, .60][k], l: k ? 1 : .34, z: k * .004, q, r: Math.random(), i: Math.floor(Math.random() * 4) }; })); this.p = new Puffs(scene, this.all.length, shade); this.t = -1; this.off = 99;
  }
  step(dt, clock, from, at, size, on) {
    const FULL = 2.6, HOLD = 2.4; if (on && this.t < 0) { this.t = 0; this.off = 99; } if (this.t < 0) return; this.t += dt; if (this.off > 90 && (!on || this.t > FULL + HOLD)) this.off = this.t; if (this.t > this.off + 2.6) { this.t = on ? 0 : -1; this.off = 99; if (!on) { this.p.show(); return; } }
    const { t, off } = this, R = this.r * size;
    for (const b of this.all) {
      if (t < b.e || off < b.e) continue; const a = Math.min(1, (t - b.e) / 1.18), up = 1 - (1 - a) ** 1.9, m = Math.max(0, (a - .22) / .78), over = m * m * (3 - 2 * m), still = a * a, tx = at.x + b.u * size, ty = at.y + b.v * size; let x = from.x + (tx - from.x) * over + Math.sin(a * 6.5 + b.e * 3.2) * .05 * size * (1 - a), y = from.y + (ty - from.y) * up + Math.sin(a * Math.PI) * .07 * size, s = R * b.s * (.55 + .9 * Math.sin(a * Math.PI) * .7 + .45 * still), al = Math.min(1, a * 6) * b.a * (.6 + .4 * still);
      x += Math.sin(clock * .9 + b.v * 9) * .007 * size * still; y += Math.cos(clock * .75 + b.u * 3) * .010 * size * still; s *= 1 + .07 * Math.sin(clock * 1.3 + b.q); const d = Math.max(0, Math.min(1, (t - off - (b.u / this.wide + .5) * .55 - b.r * .35) / 1.6)); if (d) { y += (.14 * d + .40 * d * d) * size; x += (Math.sin(b.q) * .16 + Math.sin(ty * 5 + b.u * 2) * .12 + .10) * d * d * size + Math.sin(d * 5 + b.q) * .03 * d * size; s *= 1 + 2.4 * d; al *= (1 - d) ** 1.7; }
      if (al > .004) this.p.put(x, y, at.z + b.z, s, Math.sin(b.q) * .55 + Math.sin(clock * .4 + b.q) * .10 + d * .5, al, b.i, b.l);
    } this.p.show();
  }
}

// ---- who looks out of the museum: file, how long, which way it points, how far out of the door, and what lies in front of what
const PEEK = [['nomad', .66, 129, .06, .30], ['ursus', .66, 97, .06, .31], ['ak-midnight', .94, 158, .04, .34], ['awp', .98, 43, .04, .35]];      // no name tag stands on its head
export async function peek(body) {
  const load = new THREE.TextureLoader(), all = await Promise.all(PEEK.map(async ([n, long, way, out, z], i) => {
    const t = await load.loadAsync(file(`tex/plan/peek-${n}.webp`)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const left = way > 90, high = long * t.image.height / t.image.width, g = new THREE.PlaneGeometry(long, high); g.translate((left ? -1 : 1) * long * .46, 0, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .25, toneMapped: false })), h = new THREE.Group(); h.add(m); h.position.set(0, .34, z); h.visible = false; body.add(h); return { h, i, s: 0, r: 0, way: (left ? way - 180 : way) * RAD, x: Math.cos(way * RAD) * out, y: Math.sin(way * RAD) * out };
  })); let t = 0;
  return { step(dt, clock, on) { t = on ? t + dt : 0; for (const p of all) { soft(p, 's', on && t > p.i * .07 ? 1 : 0, dt, on ? 190 : 320, on ? 10 : 22); const s = Math.max(0, p.s); p.h.visible = s > .02; p.h.scale.setScalar(Math.max(.001, s)); p.h.position.x = p.x * s; p.h.position.y = .34 + p.y * s; p.h.rotation.z = p.way * Math.min(1, s) + Math.sin(clock * 3.2 + p.i * 1.9) * .05 * s; } } };
}

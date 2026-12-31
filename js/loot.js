// What else comes off his anvil: the diamond axe from Minecraft and seven things from League of Legends (modelled in cs2-renders/scripts/loot.py). When one is done, it does what it is known for
import * as THREE from 'three';
import { clay, plain } from './clay.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, SMALL = 1.12, C = .062, UP = V(0, 1, 0);
const ease = (a, b, x) => (x = Math.max(0, Math.min(1, (x - a) / (b - a))), x * x * (3 - 2 * x)), soft = (o, k, to, dt, stiff, loose) => { const v = o['v' + k] = ((o['v' + k] || 0) + (to - (o[k] || 0)) * stiff * dt) * Math.exp(-dt * loose); return o[k] = (o[k] || 0) + v * dt; };

// how high every piece lifts the next one. Some turn around a point of their own: PIVOT
export const LOOT = { bf: [.30, .29, .13, .26], ie: [.165, .075, .285, .400], ga: [.25, .24, .18, .23, 0, 0], roa: [.34, .115, .200, .290], cap: [.062, .124, .186, .165], zh: [.096, .254, .254, .150], tri: [.430, 0, .230, .020], axe: [4 * C, 3 * C, 4 * C, 3 * C] };
export const PIVOT = { ga4: [-.055, .610], ga5: [.055, .610], tri0: [0, .430], tri1: [0, .430], tri2: [0, .430], tri3: [0, .430] };
export const REST = { bf: 3.4, ie: 4.2, ga: 3.4, roa: 1.9, cap: 2.6, zh: 2.4, tri: 4.2, axe: 3.9 };      // for how long he watches before he goes on

export class Dust {                             // golden specks that hang in the air for a moment
  constructor(scene, n = 160) { this.m = new THREE.InstancedMesh(plain(new THREE.IcosahedronGeometry(.030, 1), '#ffe135', 1, 8), clay({ glow: .45 }), n); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.all = Array.from({ length: n }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), t: 9, long: 1, s: 1 })); this.k = 0; }
  add(p, long = 1, s = 1, v) { const b = this.all[this.k = (this.k + 1) % this.all.length]; b.p.copy(p); v ? b.v.copy(v) : b.v.set(0, 0, 0); Object.assign(b, { t: 0, long, s }); }
  ring(p, n, r, up = .6) { for (let i = 0; i < n; i++) { const a = TAU * i / n; this.add(V(p.x + Math.cos(a) * r * .4, p.y, p.z + Math.sin(a) * r * .4), .7 + Math.random() * .3, 1.1, V(Math.cos(a) * r * 1.6, up * Math.random(), Math.sin(a) * r * 1.6)); } }
  step(dt) { let any = false; const M = this.M ??= new THREE.Matrix4(), q = this.q ??= new THREE.Quaternion(), s = V(1, 1, 1); this.all.forEach((b, i) => { b.t += dt; const k = b.t / b.long; if (k < 1) { any = true; b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.exp(-dt * 2)); } M.compose(b.p, q, s.setScalar(k < 1 ? b.s * Math.min(1, k * 12) * (1 - k * k) + .001 : .001)); this.m.setMatrixAt(i, M); }); this.m.visible = any; if (any) this.m.instanceMatrix.needsUpdate = true; }
}

const arc = (g, from, to, u, high) => { g.position.lerpVectors(from, to, u); g.position.y += high * 4 * u * (1 - u); };
const watch = (h, p) => { const s = h.skele; h.star = V(Math.max(-1, Math.min(1, (p.x - s.position.x) / 1.2)), Math.max(-.7, Math.min(.8, (p.y - 2) / 1.5)), 0); };
const middle = (g, p, turn, high) => { const c = high * g.scale.x; g.rotation.z = turn; g.position.set(p.x + Math.sin(turn) * c, p.y - Math.cos(turn) * c, p.z); };      // turned around its middle, which is so high above its foot
const idle = (h, a, long) => { watch(h, a.from); if (a.t < long) { a.g.scale.setScalar(SMALL * (1 + .05 * Math.sin(Math.min(1, a.t / .3) * Math.PI))); return true; } };

// true: it goes on. false: it is over. null: he has it on now
export const END = {
  bf(h, a, dt) {                                // big: it leaps, turns over, and the stage shakes
    const { g, t } = a, s = h.skele, big = h.tall ? 1.42 : 1.80, to = a.to ??= V(h.tall ? -.86 : -1.04, -.30, h.tall ? .86 : .62); if (idle(h, a, .55)) return true;
    if (t < 1.30) { const u = (t - .55) / .75; arc(g, a.from, to, u, 1.0); g.scale.setScalar(SMALL + (big - SMALL) * ease(.1, .9, u)); middle(g, g.position.clone().add(V(0, .49 * g.scale.x, 0)), TAU * ease(0, .94, u), .49); watch(h, g.position); return true; }
    if (!a.hit) { a.hit = true; h.bump(9, V(to.x, .05, to.z), .34); h.spark(V(to.x, .10, to.z)); h.shake = 1.1; s.vj += 10; if (!s.busy) s.vy = 2.5; h.table.attach(g); a.spot = g.position.clone(); a.turn = g.rotation.y; } if (Math.abs(h.stage.w) > 2.5) { h.break_(a, 5); return false; }
    const w = t - 1.30, off = Math.max(0, w - 3.6); g.position.copy(a.spot).setY(to.y + (off ? Math.max(-.04, off * off * 11 - off * .6) : 0)); g.rotation.set(0, a.turn + off * off * 14, .30 * Math.exp(-2.6 * w) * Math.sin(w * 16)); if (off && !a.off) { a.off = true; h.puff(8, V(to.x, .05, to.z), 1.8, .16); } if (w < 2.2) h.star = V(-.95, -.35, 0); return g.position.y < 6;
  },
  axe(h, a) {                                   // it floats and turns until somebody picks it up
    const { g, t } = a, b = ease(.1, .8, t); if (t < 3.1) { g.position.set(a.from.x, a.from.y + b * (.15 + Math.sin(t * 2.6) * .05), a.from.z); g.rotation.y = 1.5 * Math.max(0, t - .2); g.scale.setScalar(SMALL * (1 - .08 * b)); watch(h, a.from); a.was = g.position.clone(); return true; }
    const s = h.skele, u = Math.min(1, (t - 3.1) / .26), to = V(s.position.x + .05, 1.15, .50); g.position.lerpVectors(a.was, to, u * u); g.scale.setScalar(SMALL * .92 * (1 - .85 * u)); g.rotation.y += .1; if (u < 1) return true; h.spark(to); h.dust.ring(to, 10, .5); s.vj += 5; s.vs += 1.6; if (!s.busy) s.vy = 1.5; return false;
  },
  roa(h, a, dt) {                               // it gets better the longer one has it
    const { g } = a; if (idle(h, a, 1.0)) return true; const from = a.i ? a.way[a.i - 1] : a.from, to = a.way[a.i], drop = from.y - to.y; a.u += dt / (.50 + drop * .10); const v = Math.min(1, Math.max(0, (a.u - .22) / .78)); arc(g, from, to, v, .34); g.position.y = from.y + (to.y - from.y) * v * v + .42 * 4 * v * (1 - v); a.big = a.big || 1; const now = a.big + .10 * ease(0, 1, v); g.scale.set(SMALL * now * (1 + (a.u < .22 ? .10 : 0)), SMALL * now * (1 - (a.u < .22 ? .16 * Math.sin(a.u / .22 * Math.PI) : 0)), SMALL * now); g.rotation.set(0, Math.sin(a.t * 3) * .35, -.16 * Math.cos(v * Math.PI) * (a.u > .22 ? 1 : 0)); if (a.i < 2) watch(h, g.position);
    if (a.u >= 1) { a.u = 0; a.i++; a.big += .10; h.puff(4, to, 1.3, .14); h.dust.ring(V(to.x, to.y + .06, to.z), 14, .34 * a.big); h.nudge(.18 + drop * .2); if (a.i >= a.way.length) return false; } return true;
  },
  cap(h, a) {                                   // a hat belongs on a head
    const { g, t } = a, s = h.skele; if (idle(h, a, .6)) return true; const m = s.limbs.head.children.find(c => c.isMesh), b = m.geometry.boundingBox, big = 1.13, at = a.at ??= V((b.min.x + b.max.x) / 2 + m.position.x - .01, b.max.y + m.position.y - .115, (b.min.z + b.max.z) / 2 + m.position.z); if (s.mode !== 'stand') { h.break_(a, 3); return false; }
    s.updateMatrixWorld(true); const u = Math.min(1, (t - .6) / .78), to = s.limbs.head.localToWorld(at.clone()); arc(g, a.from, to, u, .95); g.scale.setScalar(SMALL + (big - SMALL) * ease(0, 1, u)); g.rotation.set(-.05 * u, -.20 * u, TAU * ease(0, .95, u) + .17 * u); h.star = V(.4 * (1 - u), .8, 0); if (u < 1) return true;
    h.drop_('hat'); s.limbs.head.attach(g); g.position.copy(at); h.worn.hat = { g, parts: a.parts, t: 0, big, r: 0, vr: 3 }; s.vs += 3.2; s.vj += 6; h.puff(5, to, 1.2, .3); h.dust.ring(to, 14, .8); return null;
  },
  zh(h, a, dt) {                                // two and a half seconds in which nothing can happen to him
    const { g, t } = a, s = h.skele; if (idle(h, a, .5)) return true; const up = ease(.5, 1.05, t), hover = Math.sin(t * 3) * .03 * up; middle(g, V(a.from.x, a.from.y + .377 * SMALL + up * .30 + hover, a.from.z), Math.PI * ease(.55, 1.15, t), .377); g.rotation.y = 0;
    if (t > 1.15 && !a.on) { a.on = true; if (s.mode === 'stand' && !s.held) { a.his = true; h.gild(true); h.dust.ring(V(s.position.x, 1.2, .3), 26, 1.0, 1.4); } h.spark(g.position); h.shake = .35; } if (a.his && s.gold && Math.random() < dt * 22) { const r = Math.random() * TAU; h.dust.add(V(s.position.x + Math.cos(r) * .75, .3 + Math.random() * 2.4, .55 + Math.random() * .3), .8, .8, V(0, .35, 0)); }
    if (t < 3.65) return true; if (a.his && s.gold) { h.gild(false); s.vj += 7; s.vs += 1.5; s.vy = 1.7; h.dust.ring(V(s.position.x, 1.4, .3), 26, 1.2, 1); } h.break_(a, 2.2); return false;
  },
  tri(h, a, dt) {                               // three blades that circle him and go into his hammer
    const { g, t, parts: P } = a, s = h.skele; if (idle(h, a, .55)) return true; const mid = a.mid ??= P.slice(0, 3).map(p => p.m.getWorldPosition(V(0, 0, 0))); if (!a.loose) { a.loose = a.air = true; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); for (const p of P) { p.m.position.copy(mid[0]); p.m.scale.setScalar(SMALL); } h.spark(mid[0]); h.dust.ring(mid[0], 18, .7); }
    const f = P[3].m, open = ease(.55, .95, t); f.scale.setScalar(Math.max(.001, SMALL * (1 + open) * (1 - ease(.6, .95, t)))); f.visible = open < .98; const w = t - .55, R = h.tall ? .98 : 1.22, turn = -5.2 * w; let left = 0;
    for (let i = 0; i < 3; i++) { const m = P[i].m, q = turn + i * TAU / 3 + .4, on = ease(0, .55, w), ring = V(s.position.x + Math.cos(q) * R, 1.30 + Math.sin(q * 1.5 + i) * .16, .10 + Math.sin(q) * R * .85), home = ease(0, .22, w - 2.45 - i * .20); m.position.lerpVectors(mid[i], ring, on); if (home > 0) { s.fist.updateWorldMatrix(true, false); m.position.lerp(s.fist.localToWorld(V(.26, .22, .06)), home); if (home >= 1 && !P[i].in) { P[i].in = true; h.spark(m.position); h.shake = Math.max(h.shake, .25); s.vj += 2; } } m.scale.setScalar(SMALL * (1 + .75 * on) * (1 - .9 * home)); m.visible = home < 1; m.rotation.z += dt * (3 + 13 * on); m.rotation.y = -.45 * Math.sin(q) * on; left += home < 1; if (on > .5 && home < 1 && Math.random() < dt * 26) h.dust.add(m.position, .55, .9); }
    if (left) return true; h.power = 1; return false;
  },
  ga(h, a, dt) {                                // it flies to his back and waits there until he needs it
    const { g, t, parts: P } = a, s = h.skele, beat = Math.sin(t * 15) * .42 * ease(.25, .7, t); P[4].m.rotation.z = -beat; P[5].m.rotation.z = beat; if (idle(h, a, .8)) return true; a.air = true; if (s.mode !== 'stand') { h.break_(a, 3); return false; }
    const u = Math.min(1, (t - .8) / 1.75), big = h.tall ? 2.4 : 2.7, k = ease(.35, .95, u); s.updateMatrixWorld(true); const back = s.trunk.localToWorld(V(...BACK)), way = a.way_ ??= new THREE.CatmullRomCurve3([a.from.clone(), V(a.from.x + .25, 2.1, -.1), V(.75, 2.75, -1.05), back.clone()]); way.points[3].copy(back); way.getPoint(ease(0, 1, u), g.position); g.scale.setScalar(SMALL + (big - SMALL) * k); g.rotation.set(0, 0, -.30 * Math.sin(u * Math.PI)); if (u < .6) watch(h, g.position); if (Math.random() < dt * 20) h.dust.add(g.position.clone().add(V((Math.random() - .5) * .6, .5, 0)), .7, .8, V(0, -.3, 0)); if (u < 1) return true;
    h.drop_('angel'); s.trunk.attach(g); g.position.set(...BACK); g.rotation.set(0, 0, 0); h.worn.angel = { g, parts: P, t: 0, big }; s.vs += 1.6; h.dust.ring(back, 18, .9); return null;
  },
  ie(h, a, dt) {                                // it writes its name into the air
    const { g, t } = a; if (idle(h, a, .5)) return true; a.air = true; const A = h.tall ? .92 : 1.62, B = h.tall ? .40 : .56, c = V(0, 1.62, 1.12), at = q => V(c.x + A * Math.cos(q), c.y + B * Math.sin(2 * q), c.z), w = t - .5, go = ease(0, .55, w), q = Math.max(0, w - .45) * 4.9, p = at(-q), d = at(-q - .02).sub(p), turn = Math.atan2(d.y, d.x) - Math.PI / 2; const off = Math.max(0, q - TAU * 1.75) / 4.9;
    a.r ??= 0; const near = turn + TAU * Math.round((a.r - turn) / TAU); a.r += (near - a.r) * (1 - Math.exp(-dt * 16)) * go; const m = a.from.clone().add(V(0, .46 * SMALL, 0)).lerp(p, go); if (off) { a.last ??= { p: a.p.clone(), v: V(Math.sin(-a.r), Math.cos(a.r), 0) }; m.copy(a.last.p).addScaledVector(a.last.v, off * 3 + off * off * 9); } a.p = m.clone(); g.scale.setScalar(SMALL); middle(g, m, a.r, .46); if (go > .9 && !off) { a.s = (a.s || 0) + dt * 58; while (a.s > 1) { a.s--; h.dust.add(m.clone().add(V((Math.random() - .5) * .05, (Math.random() - .5) * .05, 0)), 2.3, 1.7); } } if (!off) watch(h, m); return off < 1.1;
  },
};
const BACK = [0, -1.42, -.50];

// what he has on. false: it is gone
export const WORN = {
  hat(h, w, dt) { const s = h.skele; w.t += dt; soft(w, 'r', -s.lean * 1.2 - s.vs * .03, dt, 120, 6); soft(w, 'big_', 1, dt, 200, 10); w.g.rotation.set(-.05, -.20, .17 + w.r); w.g.scale.setScalar(w.big * (.85 + .15 * w.big_)); if (s.mode === 'limp' || h.tall && w.t > 7) { h.fling(w.g, w.big); return false; } },      // on narrow screens it covers his name, so not for long
  angel(h, w, dt) {                             // thrown, he is not left lying: it takes him home, and then it is used up
    const s = h.skele, up = s.mode === 'rise' && w.called; soft(w, 'much', up ? .62 : s.mode === 'limp' ? .06 : .13, dt, 60, 9); w.f = (w.f || 0) + dt * (up ? 14 : 2.3); const f = Math.sin(w.f) * w.much; w.parts[4].m.rotation.z = -f - .05; w.parts[5].m.rotation.z = f + .05; if (up) { w.was = true; if (Math.random() < dt * 60) { const p = w.g.getWorldPosition(V(0, 0, 0)); h.dust.add(p.add(V((Math.random() - .5) * 1.5, Math.random() * .9, .2)), 1, 1.1, V(0, -.5, 0)); } }
    if (w.was && !up) { h.scene.attach(w.g); const a = { g: w.g, parts: w.parts, kind: 'ga' }; h.dust.ring(w.g.position, 26, 1.2, 1); h.break_(a, 4); return false; }
  },
};

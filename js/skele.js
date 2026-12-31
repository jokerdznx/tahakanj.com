// The skele. While he stands he is a stop-motion puppet with a hammer; when somebody takes hold of him he goes limp (ragdoll.js), and when they let go he falls, lies in a heap for a moment and hops back to his place.
import * as THREE from 'three';
import { clay, model } from './clay.js';
import { Ragdoll } from './ragdoll.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), MID = V(.05, 1.5, .02), RAD = Math.PI / 180; export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const JOINT = { head: V(.045, 1.90, 0), armr: V(.300, 1.64, .05), arml: V(-.245, 1.64, .02), legl: V(-.17, 1.03, 0), legr: V(.21, 1.03, 0) }, WRIST = V(.90, 1.49, .205), HAND = V(1.143, 1.430, .268), REACH = HAND.clone().sub(JOINT.armr);
const PARTS = {
  torso: { mass: 4.0, size: .38, at: V(.04, 1.40, 0), balls: [[.02, 1.64, 0, .29], [.03, 1.18, .02, .39]] }, head: { mass: 2.4, size: .36, at: V(-.02, 2.40, -.04), balls: [[-.02, 2.42, -.05, .50]] },
  armr: { mass: .8, size: .24, at: V(.60, 1.56, .13), balls: [[.76, 1.52, .17, .18]] }, hand: { mass: 1.5, size: .27, at: V(1.16, 1.54, .27), balls: [[1.12, 1.44, .27, .10], [1.25, 1.77, .27, .09], [1.17, 1.12, .27, .05]] }, arml: { mass: .9, size: .28, at: V(-.41, 1.22, .08), balls: [[-.50, 1.02, .12, .18], [-.57, .80, .16, .07]] },
  legl: { mass: 1.5, size: .36, at: V(-.24, .45, .08), balls: [[-.40, .17, .30, .17], [-.20, .14, -.06, .13]] }, legr: { mass: 1.5, size: .36, at: V(.28, .45, .08), balls: [[.43, .17, .30, .17], [.23, .14, -.06, .13]] } };
const JOINTS = [['torso', 'head', JOINT.head, 64, 60], ['torso', 'armr', JOINT.armr, 128, 60], ['armr', 'hand', WRIST, 78, 50], ['torso', 'arml', JOINT.arml, 150, 80], ['torso', 'legl', JOINT.legl, 98, 45], ['torso', 'legr', JOINT.legr, 98, 45]];
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), ORDER = ['torso', 'head', 'jaw', 'hand', 'armr', 'arml', 'legl', 'legr'];

export class Skele extends THREE.Group {
  constructor() {
    super(); this.look = clay({ bump: .60 }); this.tumble = new THREE.Group(); this.tumble.position.copy(MID); this.add(this.tumble); this.limbs = {}; this.mode = 'stand'; this.since = 9; this.rag = new Ragdoll(PARTS, JOINTS); this.rag.thud = (v, at, thing) => { this.vj += Math.min(9, v * .9); this.thud(v, at, thing); };
    Object.assign(this, { lift: 0, vy: 0, squash: 0, vs: 0, jaw: 0, vj: 0, gape: null, gaze: V(0, 0, 0), eyes: V(0, 0, 0), t: 0, arm: 0, wrist: 0, wave: 0, waving: 0, lean: 0, work: null, step_: 0, stand: 0, carried: 0, dizzy: 0, spot: null, gold: false, gentle: () => [], tilt: V(0, 0, 0), ride: 0, crouch: 0, air: 0, landed() {}, thud() {}, world: null });
  }
  async load(tick = () => 0) {
    const put = async (name, into, hinge) => { const m = new THREE.Mesh(await model(name), this.look); m.castShadow = m.receiveShadow = true; m.position.copy(hinge).negate(); into.add(m); tick(); }, group = (parent, at) => { const g = new THREE.Group(); g.position.copy(at); parent.add(g); return g; };
    this.trunk = group(this.tumble, V(0, 0, 0)); for (const [k, p] of Object.entries(JOINT)) this.limbs[k] = group(this.tumble, p.clone().sub(MID)); this.chin = group(this.limbs.head, V(.08, 2.26, .02).sub(JOINT.head)); this.fist = group(this.limbs.armr, WRIST.clone().sub(JOINT.armr));
    const where = { torso: [this.trunk, MID], jaw: [this.chin, V(.08, 2.26, .02)], hand: [this.fist, WRIST] }; for (const k in JOINT) where[k] = [this.limbs[k], JOINT[k]]; this.where = where; this.nodes = [this.tumble, this.trunk, ...Object.values(this.limbs), this.chin, this.fist]; await Promise.all(ORDER.map(k => put(k, ...where[k]))); return this;
  }
  get busy() { return this.gold || this.mode !== 'stand' || this.lift > .01 || this.since < .35; }
  get speed() { return this.mode === 'limp' ? this.rag.b.torso.v.length() : 0; } get whirl() { return this.mode === 'limp' ? this.rag.b.torso.o.y : 0; }

  // ---- limp
  body(k) { const [g, p] = this.where[k], b = this.rag.b[k]; g.getWorldQuaternion(b.q); b.x.copy(b.c).sub(p); g.localToWorld(b.x); b.v.set(0, 0, 0); b.o.set(0, 0, 0); return b; }
  limp() { if (this.mode === 'limp') return; this.squash = this.vs = 0; this.scale.set(1, 1, 1); this.updateMatrixWorld(true); for (const k in PARTS) this.body(k); this.mode = 'limp'; this.spot = null; this.quiet = this.free = 0; this.work = null; this.arm = this.wrist = this.lean = this.lift = this.vy = 0; }
  reach(ray, spare = .20) { if (this.mode !== 'limp') { this.updateMatrixWorld(true); } let best = null; const c = V(0, 0, 0); for (const k in PARTS) { if (this.mode !== 'limp') this.body(k); const b = this.rag.b[k]; for (const o of b.balls) { c.copy(o.p).applyQuaternion(b.q).add(b.x); const d = ray.distanceToPoint(c) - o.r; if (d < spare && (!best || d - (k === 'torso' ? 0 : .10) < best.d)) best = { d: d - (k === 'torso' ? 0 : .10), b, r: o.p.clone(), at: c.clone() }; } } return best; }
  take(what, to) { this.limp(); this.rag.hold = { b: what.b, r: what.r, to }; this.quiet = this.free = 0; this.vj += 5; } get held() { return !!this.rag.hold; }
  drop() { if (!this.rag.hold) return; this.rag.hold = null; this.quiet = this.free = 0; for (const b of this.rag.all) b.v.multiplyScalar(1.12); }
  toss(up = 8) { this.limp(); this.free = this.quiet = 0; const x = (Math.random() - .5) * 3.4; for (const b of this.rag.all) { b.v.set(x, up * (.85 + Math.random() * .3), .6 + Math.random()); b.o.set((Math.random() - .5) * 12, (Math.random() - .5) * 9, (Math.random() - .5) * 14); } this.vj += 6; }
  follow() {
    const b = this.rag.b, T = b.torso, inv = T.q.clone().conjugate(); this.position.set(0, 0, 0); this.rotation.set(0, 0, 0); this.tumble.quaternion.copy(T.q); this.tumble.position.copy(MID).sub(T.c).applyQuaternion(T.q).add(T.x); this.trunk.position.set(0, 0, 0); this.trunk.quaternion.identity(); this.trunk.scale.set(1, 1, 1);
    for (const k in JOINT) { this.limbs[k].position.copy(JOINT[k]).sub(MID); this.limbs[k].quaternion.copy(inv).multiply(b[k].q); } this.fist.quaternion.copy(b.armr.q).conjugate().multiply(b.hand.q);
  }
  rise(seconds = .85, spot = null, hop = 1) {   // spot: where he gets up, if it is not his place on the stage. hop: how high he jumps for it
    if (this.mode === 'stand') return; if (this.mode === 'limp') this.follow(); this.updateMatrixWorld(true); this.rag.hold = null; this.from = this.nodes.map(g => [g.position.clone(), g.quaternion.clone()]); const at = this.tumble.getWorldPosition(V(0, 0, 0)); this.tumble.getWorldQuaternion(this.from[0][1]); this.from[0][0].copy(at).sub(spot || V(this.stand, 0, 0)); this.spot = spot; this.hop = hop; this.step_ = this.stand; this.mode = 'rise'; this.up = 0; this.upFor = seconds; this.lift = this.vy = 0;
  }

  // ---- the hammer. A blow on something that is `high` above the podium: where he has to stand for it, and how his arm goes
  aim(high) { const s = Math.min(.96, Math.max(-.2, (JOINT.armr.y - .262 - high) / REACH.length())), a = Math.asin(s), rest = Math.atan2(-REACH.y, REACH.x); return { arm: rest - a, x: JOINT.armr.x + Math.cos(a) * REACH.length() * .966 + .318 }; }
  hit(high, then, pace = 1) { this.work = { t: 0, to: this.aim(high).arm, then, pace }; }
  swing(dt) {                                   // up slowly, a moment's rest, down fast, a small rebound
    const k = this.work; if (!k) { const e = 1 - Math.exp(-dt * 7); this.arm -= this.arm * e; this.wrist -= this.wrist * e; this.lean -= this.lean * e; return; }
    k.t += dt * k.pace; const up = 46 * RAD, back = 30 * RAD, down = -Math.PI / 2 - k.to; k.from ??= [this.arm, this.wrist, this.lean];
    if (k.t < .34) { const e = ease(0, .34, k.t); this.arm = k.from[0] + (up - k.from[0]) * e; this.wrist = k.from[1] + (back - k.from[1]) * e; this.lean = k.from[2] + (.07 - k.from[2]) * e; } else if (k.t < .40) { this.arm = up; } else if (k.t < .50) { const e = ((k.t - .40) / .10) ** 2; this.arm = up + (k.to - up) * e; this.wrist = back + (down - back) * e; this.lean = .07 - .16 * e; }
    else { if (!k.done) { k.done = true; this.arm = k.to; this.wrist = down; this.vj += 1.6; this.vs += .55; k.then?.(); } const e = k.t - .50; this.arm = k.to + Math.sin(Math.min(1, e / .16) * Math.PI) * .13; this.wrist = down + Math.sin(Math.min(1, e / .16) * Math.PI) * .22; this.lean = -.09; if (e > .17) this.work = null; }
  }

  step(dt) {
    if (this.gold) { this.position.set(this.step_ * Math.cos(this.carried), 0, -this.step_ * Math.sin(this.carried)); this.rotation.set(0, this.carried, 0); return; }      // nothing moves him
    this.t += dt; const still = matchMedia('(prefers-reduced-motion: reduce)').matches, limp = this.mode === 'limp', u = this.look.userData.u; this.since = this.mode === 'stand' ? this.since + dt : 0;
    const wish = this.gape ?? (limp ? (this.held ? .30 : .12) + Math.min(.42, this.speed * .05) : 0); this.vj += ((wish - this.jaw) * 160 - this.vj * 13) * dt; this.jaw += this.vj * dt;
    if (limp) {
      this.rag.step(dt, this.world); this.follow(); this.chinup(); this.free += dt; if (this.world.whirl) this.free = Math.min(this.free, 5); if (this.held) this.quiet = 0; else { this.quiet = this.rag.fast < 1.0 ? this.quiet + dt : 0; if ((this.quiet > .55 || this.free > 7) && !this.world.whirl) this.rise(...this.gentle()); }
      u.uBoil.value = Math.floor(this.t * 7) % 61; return;
    }
    if (this.lift > 0 || this.vy > 0) this.vy -= 15 * dt; this.lift += this.vy * dt; if (this.lift <= 0) { if (this.vy < -.7) { this.landed(-this.vy); this.vs -= this.vy * 1.5; this.vj += 3; } this.lift = 0; this.vy = Math.max(0, -this.vy * .22 - .12); }
    this.vs += (-this.squash * 210 - this.vs * 13) * dt; this.squash += this.vs * dt; const go = this.stand - this.step_; this.step_ += go * (1 - Math.exp(-dt * 6)); this.walk = Math.abs(go) > .02 ? 1 : 0; if (this.busy) this.work = null; this.swing(dt); this.eyes.lerp(this.gaze, 1 - Math.exp(-dt * 6)); this.waving += (this.wave - this.waving) * (1 - Math.exp(-dt * 9));
    // the pose is only taken so many times a second, as an animator would
    const rate = this.dizzy > .05 || this.ride > .05 ? 24 : this.work && this.work.t > .38 && this.work.t < .62 ? 30 : 15, beat = Math.floor(this.t * rate); if (beat !== this.beat || still || this.mode === 'rise') { this.beat = beat; this.pose(still ? 0 : this.t); u.uBoil.value = Math.floor(this.t * 7) % 61; u.uAlive.value = still ? 0 : .011; }
    this.tumble.quaternion.identity(); this.tumble.position.copy(MID); this.tumble.position.y += this.lift; const s = Math.max(-.22, Math.min(.30, this.squash)); this.scale.set(1 + s * .45, 1 - s, 1 + s * .45); if (this.spot) { this.position.copy(this.spot); if (this.mode === 'skate') this.rotation.copy(this.lean3 ??= new THREE.Euler()).set(this.tilt.x, this.tilt.y, this.tilt.z); else this.rotation.set(0, 0, 0); } else { this.position.set(this.step_ * Math.cos(this.carried), 0, -this.step_ * Math.sin(this.carried)); this.rotation.set(0, this.carried, 0); }
    if (this.mode === 'rise') {                 // out of the heap: he gathers himself, hops, and is back
      this.up += dt; const k = Math.min(1, this.up / this.upFor), flown = this.hop > 1.5, move = ease(flown ? .16 : .24, 1, k), turn = ease(flown ? .20 : .08, .88, k), limb = ease(0, .62, k), [p0, q0] = this.from[0], far = p0.distanceTo(this.tumble.position); this.nodes.forEach((g, i) => { const [p, q] = this.from[i], e = i ? limb : 0; if (i) { g.position.lerpVectors(p, g.position.clone(), e); g.quaternion.copy(q.clone().slerp(g.quaternion, e)); } });
      this.tumble.position.lerpVectors(p0, this.tumble.position.clone(), move); this.tumble.position.y += (this.spot ? .30 + far * .13 : .55 + far * .30) * this.hop * 4 * move * (1 - move) + (flown ? .95 * ease(0, .24, k) * (1 - ease(.5, 1, k)) : 0);      // carried, he is lifted before he is turned upright
      this.tumble.quaternion.copy(q0.clone().slerp(new THREE.Quaternion(), turn)); if (k >= 1) { this.mode = this.spot ? 'skate' : 'stand'; this.since = 0; this.landed(1.7); this.vs += 2.4; this.vj += 3; this.beat = -1; }
    }
  }
  chinup() { const j = Math.max(-.02, Math.min(1.1, this.jaw)); this.chin.rotation.x = j * .34; this.chin.position.y = 2.26 - JOINT.head.y - j * .24; }
  pose(t) {
    const calm = ease(.4, 0, this.lift), sway = Math.sin(t * 1.7), Z = this.dizzy, R = this.ride, L = this.lean * calm + Z * Math.sin(t * 12) * .16 + R * (.05 * Math.sin(t * 3.3) - this.tilt.z * .7), bow = E(Math.abs(L) * .3 + this.crouch * .8, 0, L), low = V(0, -.45, 0), l = this.limbs, fly = Math.min(.8, Math.max(0, this.lift * 3) * (1 - R * .6) + Z * .8 + this.air * .35); this.trunk.quaternion.copy(bow); this.trunk.position.copy(V(0, .45, 0).applyQuaternion(bow)).sub(V(0, .45, 0));
    for (const k in l) l[k].position.copy(JOINT[k]).sub(MID); for (const k of ['head', 'armr', 'arml']) l[k].position.sub(low).applyQuaternion(bow).add(low); if (this.crouch > .001) for (const g of [this.trunk, l.head, l.armr, l.arml]) g.position.y -= this.crouch;      // his legs don't bend, his jacket comes down over them
    l.head.quaternion.copy(bow).multiply(E((-this.eyes.y * .40 + .02 * sway) * calm, this.eyes.x * .66 * calm, (-.05 * this.eyes.x + .025 * Math.sin(t * .9)) * calm)); l.armr.quaternion.copy(bow).multiply(E(0, 0, this.arm + .02 * sway + fly * .5 + R * (.34 + .13 * Math.sin(t * 2.9)))); this.fist.quaternion.copy(E(0, 0, this.wrist + .04 * Math.sin(t * 1.7 + 1)));
    const w = this.waving, flap = w * Math.sin(t * 9) * .30; l.arml.quaternion.copy(bow).multiply(E(w * -.25 * (1 - R), 0, Math.max(-2.6, -(w * 2.15 + flap) * (1 - R) + .035 * sway - fly * 1.3 - R * (1.05 + .20 * Math.sin(t * 2.9 + 1.3))))); const trot = this.walk * Math.sin(t * 22) * .22; l.legl.quaternion.copy(E(trot, 0, -fly * .3 - R * .08)); l.legr.quaternion.copy(E(-trot, 0, fly * .3 + R * .08)); this.chinup(); const b = 1 + .008 * sway * calm; this.trunk.scale.set(b, 1, b);
  }
}

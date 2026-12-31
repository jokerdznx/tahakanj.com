// The pilot of the saucer. He waves to everybody; whoever tries to catch him sees his tongue, gets laughed at, or is shown how he looks himself: like a mouse pointer that never gets there
import * as THREE from 'three';
import { clay, model } from './clay.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), BIG = 1.3, UP = V(0, 1, 0), REST = V(.095, -.175, .135).normalize();
const soft = (o, k, to, dt, stiff, loose) => { const v = o['v' + k] = ((o['v' + k] || 0) + (to - (o[k] || 0)) * stiff * dt) * Math.exp(-dt * loose); return o[k] = (o[k] || 0) + v * dt; };

export class Pilot {
  static async load(scene) {
    const p = new Pilot(), look = clay({ bump: .5 }), cast = (g, to) => { const m = new THREE.Mesh(g, look); m.castShadow = m.receiveShadow = true; to.add(m); return m; }, box = (to, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    const [body, head, smile, laugh, shut, tongue, arm, hand, pointer, ...say] = await Promise.all(['alien', 'ahead', 'asmile', 'alaugh', 'ashut', 'atongue', 'aarm', 'ahand', 'cursor', 'H', 'A1', 'H', 'A3'].map(model));
    p.g = new THREE.Group(); p.g.scale.setScalar(BIG); p.g.position.y = .20; p.body = box(p.g); cast(body, p.body); p.head = box(p.body, 0, .355, 0); cast(head, p.head); p.face = { smile: cast(smile, p.head), laugh: cast(laugh, p.head), shut: cast(shut, p.head), tongue: cast(tongue, box(p.head, 0, .072, .172)) };
    p.arms = [-1, 1].map(s => { const g = box(p.body, s * .125, .275, 0), i = box(g); i.scale.set(-s, 1.12, 1); cast(arm, i); const w = box(i, 0, .235, 0); cast(hand, w); return { s, g, w, d: REST.clone().setX(REST.x * s), turn: 0, fold: .5 }; }); p.pointer = new THREE.Mesh(pointer, clay({ bump: .5, tint: new THREE.Color(1.3, 1.3, 1.3) })); p.pointer.castShadow = true; p.pointer.visible = false; p.body.add(p.pointer); p.put = { smile: 1, laugh: 0, shut: 0, tongue: 0, rx: 0, ry: 0, rz: 0, y: 0, lean: 0, hold: 0 };
    const now = [0, 0, 0], c0 = say[0].attributes.paint; for (let i = 0; i < c0.count; i++) for (let k = 0; k < 3; k++) now[k] += c0.array[i * 4 + k] / 255 / c0.count; const want = [.76, .93, .16], lime = clay({ bump: .8, tint: new THREE.Color(...want.map((v, k) => (v / now[k]) ** 2.2)) }); p.say = say.map((g, i) => { const m = new THREE.Mesh(g, lime), c = g.boundingBox.getCenter(V(0, 0, 0)), o = box(scene); m.position.copy(c).negate(); m.castShadow = true; o.add(m); o.visible = false; return { o, i, k: 0, x: [-1.20, -.76, .76, 1.20][i], y: [.66, .84, .84, .66][i], r: [.26, .10, -.10, -.26][i] }; }); return p;
  }
  // mood: wave, nyah, laugh, copy, ouch. t: since when. to: where the hand of the visitor is, seen from him. side: on which side he has room
  step(dt, clock, mood, t, to, side) {
    const { put: q, face } = this, nyah = mood === 'nyah', laugh = mood === 'laugh', copy = mood === 'copy', ouch = mood === 'ouch', wave = mood === 'wave' && t % 4.4 < 3.1, ha = Math.abs(Math.sin(clock * 11)), beat = Math.sin(clock * 9.5);
    soft(q, 'smile', mood === 'wave' ? 1 : 0, dt, 420, 24); soft(q, 'laugh', laugh || ouch ? 1 : 0, dt, 420, 22); soft(q, 'shut', laugh ? 1 : 0, dt, 600, 34); soft(q, 'tongue', nyah || copy ? 1 : 0, dt, 300, 13); soft(q, 'hold', copy ? 1 : 0, dt, 240, 14);
    soft(q, 'rx', laugh ? -.24 + ha * .20 : copy ? -.10 : -to.y * .12, dt, 160, 16); soft(q, 'ry', laugh ? 0 : copy ? -.42 : Math.max(-.6, Math.min(.6, to.x * .22)), dt, 90, 13); soft(q, 'rz', nyah ? beat * .30 : laugh ? Math.sin(clock * 5.5) * .10 : copy ? .16 + beat * .06 : mood === 'wave' ? Math.sin(clock * 2.4) * .07 : Math.sin(clock * 21) * .14, dt, 260, 20); soft(q, 'y', laugh ? ha * .055 : nyah ? Math.abs(beat) * .030 : 0, dt, 400, 24);
    this.body.position.y = q.y; this.body.rotation.z = q.rz * .35; this.body.rotation.x = q.rx * .4; this.head.rotation.set(q.rx, q.ry, q.rz);
    const show = (m, k, x = 1, y = 1) => { m.visible = k > .03; m.scale.set(Math.max(.001, k) * x, Math.max(.001, k) * y, Math.max(.001, k)); }; show(face.smile, Math.min(1.15, q.smile)); show(face.laugh, q.laugh, 1, .78 + ha * .42); face.laugh.position.y = -.02 * ha * q.laugh; show(face.shut, q.shut > .5 ? 1 : 0); show(face.tongue, q.tongue, 1, 1 + .12 * Math.sin(clock * 19)); face.tongue.rotation.set(-.10, 0, Math.sin(clock * 15) * .42);
    for (const a of this.arms) {
      const s = a.s, D = this.tmp ??= V(0, 0, 0), mine = s === (copy ? -1 : side); let turn = 0, fold = .5; D.copy(REST).setX(REST.x * s);
      if (wave && mine) { const w = Math.sin(clock * 9.5); D.set((.80 + .24 * w) * s, .66, .16); turn = (-.30 + .52 * w) * s; fold = 0; } else if (nyah) { D.set(.64 * s, .77, .06); turn = (.42 + .40 * Math.sin(clock * 19 + s)) * s; fold = 0; } else if (laugh) { const w = Math.abs(Math.sin(clock * 5.5 + (s > 0 ? 0 : 1.57))); D.lerp(V(.55 * s, .45, .55), w * .8); fold = .5 - w * .3; }
      else if (copy && mine) { D.set((.78 + .26 * Math.sin(clock * 6.3)) * s, .34 + .24 * Math.cos(clock * 6.3), .42); turn = 0; fold = 0; } else if (ouch) { D.set((.5 + .4 * Math.sin(clock * 23 + s)) * s, .86, .2 * Math.cos(clock * 19 + s)); turn = Math.sin(clock * 26 + s) * .5; fold = 0; }
      a.d.lerp(D.normalize(), 1 - Math.exp(-dt * 17)).normalize(); a.turn += (turn - a.turn) * (1 - Math.exp(-dt * 24)); a.fold += (fold - a.fold) * (1 - Math.exp(-dt * 12)); a.g.quaternion.setFromUnitVectors(UP, a.d); a.w.rotation.set(a.fold, 0, a.turn);      // his hands are mirrored, so a turn outwards is the same for both
    }
    this.pointer.visible = q.hold > .02; this.pointer.scale.setScalar(Math.max(.001, q.hold) * .92); this.pointer.position.set(-.125, .275, .05).addScaledVector(this.arms[0].d, .33); this.pointer.rotation.z = .10 + .26 * Math.sin(clock * 6.3 + 1);
  }
  talk(dt, clock, on, t, x, y, z, big, tall) {  // HA HA, on both sides of his head, on narrow screens above it
    for (const l of this.say) { const go = on && t > .20 + l.i * .15 + (l.i > 1 ? .12 : 0); soft(l, 'k', go ? 1 : 0, dt, go ? 240 : 420, go ? 11 : 34); const k = Math.max(0, l.k), hop = Math.abs(Math.sin(clock * 5.5 - (l.i >> 1) * 1.57)); l.o.visible = k > .03; const lx = tall ? l.x * .84 - Math.sign(l.x) * .26 : l.x, ly = tall ? l.y * .5 + 1.24 : l.y; l.o.scale.setScalar(Math.max(.001, k) * (tall ? .50 : .56) * big); l.o.position.set(x + lx * big * k, y + (.62 + (ly - .62) * k + hop * .11) * big, z + .25); l.o.rotation.z = l.r + Math.sin(clock * 11 + l.i) * .05; }
  }
}

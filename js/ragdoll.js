// A small ragdoll: solid parts with weight, held together by loose joints ("extended position based dynamics", many small steps). Every part turns as easily one way as the other, which is close enough for clay.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V(), C = V(), D = V(), F = V(), G = V(), N = V(), P = V(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), S = new THREE.Quaternion();
const spin = (b, v, k) => { S.set(v.x * k * .5, v.y * k * .5, v.z * k * .5, 0).multiply(b.q); b.q.set(b.q.x + S.x, b.q.y + S.y, b.q.z + S.z, b.q.w + S.w).normalize(); };

export class Ragdoll {
  constructor(parts, joints) {                  // parts: weight, how far out it lies, its middle, and balls that stand for its outline. joints: two parts, the place, how far it swings and twists
    this.b = {}; for (const [k, o] of Object.entries(parts)) this.b[k] = { k, w: 1 / o.mass, i: 1 / (o.mass * o.size * o.size), c: o.at, x: V(), q: new THREE.Quaternion(), v: V(), o: V(), px: V(), pq: new THREE.Quaternion(), balls: o.balls.map(([x, y, z, r]) => ({ p: V(x, y, z).sub(o.at), r })) }; this.all = Object.values(this.b);
    this.j = joints.map(([a, b, at, swing, twist]) => { const m = this.b[a], n = this.b[b]; return { a: m, b: n, ra: at.clone().sub(m.c), rb: at.clone().sub(n.c), axis: n.c.clone().sub(at).normalize(), swing: swing * Math.PI / 180, twist: twist * Math.PI / 180 }; }); this.hold = null; this.felt = [];
  }
  get fast() { let m = 0; for (const b of this.all) m = Math.max(m, b.v.length(), b.o.length() * .33); return m; }
  joint(j) {
    const { a, b } = j; A.copy(j.ra).applyQuaternion(a.q); B.copy(j.rb).applyQuaternion(b.q); N.copy(a.x).add(A).sub(b.x).sub(B); const c = N.length();
    if (c > 1e-7) { N.divideScalar(c); C.crossVectors(A, N); D.crossVectors(B, N); const l = c / (a.w + C.lengthSq() * a.i + b.w + D.lengthSq() * b.i); a.x.addScaledVector(N, -l * a.w); spin(a, C, -l * a.i); b.x.addScaledVector(N, l * b.w); spin(b, D, l * b.i); }
    A.copy(j.axis).applyQuaternion(a.q); B.copy(j.axis).applyQuaternion(b.q); const t = Math.acos(Math.min(1, Math.max(-1, A.dot(B)))); if (t > j.swing) { N.crossVectors(A, B); const s = N.length(); if (s > 1e-5) { const l = .6 * (t - j.swing) / (a.i + b.i) / s; spin(a, N, l * a.i); spin(b, N, -l * b.i); } }
    Q.copy(a.q).conjugate().multiply(b.q); let w = 2 * Math.atan2(Q.x * j.axis.x + Q.y * j.axis.y + Q.z * j.axis.z, Q.w); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI; const over = Math.abs(w) - j.twist; if (over > 0) { N.copy(j.axis).applyQuaternion(b.q); const l = .6 * over * Math.sign(w) / (a.i + b.i); spin(a, N, l * a.i); spin(b, N, -l * b.i); }
  }
  touch(b, ball, n, deep, back, thing, carry) {         // something is in the way: out of it, with friction, and remember how hard it was
    const r = P.clone().addScaledVector(n, -ball.r).sub(b.x), c = C.crossVectors(r, n).clone(), w = b.w + c.lengthSq() * b.i, l = Math.min(deep, .10) / w, pre = G.crossVectors(b.o, r).add(b.v).dot(n); b.x.addScaledVector(n, l * b.w); spin(b, c, l * b.i);
    F.copy(r).applyQuaternion(R.copy(b.q).conjugate()).applyQuaternion(b.pq).add(b.px).negate().add(b.x).add(r); if (carry) F.sub(carry); F.addScaledVector(n, -F.dot(n)); const t = F.length(); if (t > 1e-6) { F.divideScalar(t); D.crossVectors(r, F); const k = Math.min(t / (b.w + D.lengthSq() * b.i), .55 * l); b.x.addScaledVector(F, -k * b.w); spin(b, D, -k * b.i); }
    this.felt.push({ b, r, n: n.clone(), c, w, pre, back }); if (pre < -2.2) { const at = P.clone().addScaledVector(n, -ball.r); if (thing) thing.hit(-pre, n, at); this.thud?.(-pre, at, thing); }
  }
  collide(world, h) {
    for (const b of this.all) for (const ball of b.balls) {
      const at = () => P.copy(ball.p).applyQuaternion(b.q).add(b.x), r = ball.r; at(); if (P.y - r < world.floor) { this.touch(b, ball, N.set(0, 1, 0).clone(), world.floor + r - P.y, .30); at(); }
      const arc = world.arc; if (arc && P.z < arc.z && P.y < arc.y) { const y = arc.y - P.y, z = arc.z - P.z, d = Math.hypot(y, z); if (d + r > arc.r) { this.touch(b, ball, V(0, y / d, z / d), d + r - arc.r, .30); at(); } }      // where the floor curves up into the wall
      const far = Math.hypot(P.x, P.z), top = world.top, wide = world.round, ride = world.whirl ? V(world.whirl * P.z * h, 0, -world.whirl * P.x * h) : null; if (P.y - r < top && far < wide + r) { if (far < wide && P.y > top - .5) this.touch(b, ball, V(0, 1, 0), top + r - P.y, .30, null, ride); else if (P.y >= top) { const n = V(P.x * (1 - wide / far), P.y - top, P.z * (1 - wide / far)), d = n.length(); if (d < r && d > 1e-5) this.touch(b, ball, n.divideScalar(d), r - d, .25, null, ride); } else this.touch(b, ball, V(P.x / far, 0, P.z / far), wide + r - far, .25, null, ride); at(); }
      if (P.x + r > world.x) { this.touch(b, ball, V(-1, 0, 0), P.x + r - world.x, .62); at(); } if (P.x - r < -world.x) { this.touch(b, ball, V(1, 0, 0), -world.x - P.x + r, .62); at(); } if (P.z - r < world.back) { this.touch(b, ball, V(0, 0, 1), world.back - P.z + r, .45); at(); } if (P.z + r > world.front) { this.touch(b, ball, V(0, 0, -1), P.z + r - world.front, .30); at(); }
      for (const t of world.things) { const n = P.clone().sub(t.p), d = n.length(), m = r + t.r; if (d < m && d > 1e-5) { this.touch(b, ball, n.divideScalar(d), (m - d) * .5, .35, t); at(); } }
    }
  }
  step(dt, world) {
    const n = 10, h = dt / n; for (let s = 0; s < n; s++) {
      this.felt.length = 0; for (const b of this.all) { b.px.copy(b.x); b.pq.copy(b.q); b.v.y -= world.pull * h; b.x.addScaledVector(b.v, h); spin(b, b.o, h); }
      const k = this.hold; if (k) { A.copy(k.r).applyQuaternion(k.b.q); N.copy(k.b.x).add(A).sub(k.to); const c = N.length(); if (c > 1e-6) { N.divideScalar(c); C.crossVectors(A, N); const l = Math.min(c * .25, 30 * h) / (k.b.w + C.lengthSq() * k.b.i); k.b.x.addScaledVector(N, -l * k.b.w); spin(k.b, C, -l * k.b.i); } }
      for (const j of this.j) this.joint(j); this.collide(world, h); for (const j of this.j) this.joint(j);
      for (const b of this.all) { b.v.copy(b.x).sub(b.px).divideScalar(h); Q.copy(b.q).multiply(R.copy(b.pq).conjugate()); const g = (Q.w < 0 ? -2 : 2) / h; b.o.set(Q.x * g, Q.y * g, Q.z * g); }
      for (const f of this.felt) if (f.pre < -1.3) { const now = G.crossVectors(f.b.o, f.r).add(f.b.v).dot(f.n), want = -f.back * f.pre; if (want > now) { const p = (want - now) / f.w; f.b.v.addScaledVector(f.n, p * f.b.w); f.b.o.addScaledVector(f.c, p * f.b.i); } }
      const loose = 1 - Math.exp(-1.9 * h); for (const j of this.j) { F.copy(j.b.o).sub(j.a.o).multiplyScalar(loose / (j.a.i + j.b.i)); j.a.o.addScaledVector(F, j.a.i); j.b.o.addScaledVector(F, -j.b.i); }
      const air = Math.exp(-.10 * h), turn = Math.exp(-.7 * h); for (const b of this.all) { b.v.multiplyScalar(air); b.o.multiplyScalar(turn); const l = b.v.length(), m = b.o.length(); if (l > 26) b.v.multiplyScalar(26 / l); if (m > 34) b.o.multiplyScalar(34 / m); }
    }
  }
}

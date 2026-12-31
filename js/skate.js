// Whoever keeps the stage spinning gets to see this: he gets up, a skateboard rolls in, he jumps on it and up onto the stage, and there he skates until it stands still. Then he kicks the board away and is himself again.
import * as THREE from 'three';
import { clay, model } from './clay.js';
import { ease } from './skele.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, HIGH = .215, WHEEL = .078, SHOES = .14, FLOOR = -1;      // HIGH: how far above its wheels he stands. SHOES: they reach further forward than back, the board lies under their middle
const TRICKS = ['flip', 'ollie', 'shove', 'spin', 'flip', 'manual'];

export class Skate {
  static async load(home) {
    const s = new Skate(), look = clay({ bump: .5 }), [deck, wheel] = await Promise.all([model('board'), model('wheel')]), cast = g => { const m = new THREE.Mesh(g, look); m.castShadow = m.receiveShadow = true; return m; };
    s.h = home; s.g = new THREE.Group(); s.g.visible = false; s.inner = new THREE.Group(); s.inner.position.y = .17; const d = cast(deck); d.position.y = -.17; s.inner.add(d); s.wheels = [[-.415, .172], [-.415, -.172], [.415, .172], [.415, -.172]].map(([x, z]) => { const m = cast(wheel); m.position.set(x, WHEEL - .17, z); s.inner.add(m); return m; }); s.g.add(s.inner); home.scene.add(s.g);
    Object.assign(s, { phase: null, t: 0, p: V(0, 0, 0), from: V(0, 0, 0), wait: V(0, 0, 0), last: V(0, 0, 0), gaze: V(0, 0, 0), side: 1, roll: 0, yaw: 0, n: 0 }); return s;
  }
  get riding() { return !!this.phase && this.phase !== 'away'; }
  to(phase) { this.phase = phase; this.t = 0; }

  start() {
    const h = this.h, s = h.skele, x = s.rag.b.torso.x.x, side = this.side = Math.abs(x) > .7 ? Math.sign(x) : Math.sign(h.stage.w) || 1, z = h.tall ? 1.98 : 1.30; h.scraps = h.scraps.filter(c => c.m !== this.g); this.from.set(side * (h.half + 1.5), FLOOR, z); this.wait.set(side * (h.tall ? .82 : 2.72), FLOOR, z); this.p.copy(this.from); this.last.copy(this.p);
    h.scene.add(this.g); this.g.visible = true; this.g.scale.set(1, 1, 1); this.trick = null; this.slow = 0; this.yaw = 0; this.v = 0; this.vx = this.vz = this.vyaw = 0; s.tilt.set(0, 0, 0); this.to('come'); s.rise(.98, V(this.wait.x, FLOOR + HIGH, z - SHOES));
  }
  lose() {                                      // somebody has taken him off it
    const h = this.h; this.phase = null; h.skele.spot = null; this.inner.rotation.set(0, 0, 0); h.scraps.push({ m: this.g, size: 1, v: V((Math.random() - .5) * 3, 3.2, .8 + Math.random()), o: V(5, 3, 7 * (Math.random() < .5 ? -1 : 1)), t: 0 });
  }
  quit() { if (!this.riding) return; this.h.skele.spot = null; this.v = 0; this.out = this.p.x > .3 ? 1 : -1; this.to('away'); }      // a page change: he has to be himself at once

  step(dt) {
    const h = this.h, s = h.skele, P = this.p, w = h.stage.w, tilt = s.tilt, side = this.side; s.ride += ((this.riding ? 1 : 0) - s.ride) * (1 - Math.exp(-dt * 9)); if (!this.phase) { s.crouch *= Math.exp(-dt * 9); s.air = 0; return; } this.t += dt; const t = this.t;
    if (this.riding && s.mode === 'limp') return this.lose(); let crouch = .10, air = 0, flip = 0, turn = 0, nose = 0, drop = 0, yaw = 0, leanx = 0, leanz = 0, speed = 0;
    const near = (k, to, stiff, loose) => { this['v' + k] = (this['v' + k] + (to - P[k]) * stiff * dt) * Math.exp(-dt * loose); P[k] += this['v' + k] * dt; };
    if (this.phase === 'come') {                // the board arrives as he lands on it
      P.lerpVectors(this.from, this.wait, 1 - (1 - Math.min(1, t / .86)) ** 3); crouch = 0; this.gaze.set(side * .2, -.3, 0); if (s.mode === 'skate') this.to('push');
    } else if (this.phase === 'push') {
      const k = Math.min(1, t / .40); P.x = this.wait.x - side * (h.tall ? .10 : .34) * k * k; crouch = .24 * ease(0, .8, k); leanz = side * .10 * k; this.gaze.set(-side * .8, .2, 0); if (k >= 1) { this.from.copy(P); this.to('leap'); s.vj += 6; h.puff(5, V(P.x + side * .5, FLOOR + .05, P.z), 1.5, .15); }
    } else if (this.phase === 'leap') {         // up onto the stage, and the board turns once under his feet
      const u = Math.min(1, t / .74), e = u ** 1.35, high = h.tall ? 1.16 : 1.04; P.set(this.from.x + (side * .20 - this.from.x) * e, FLOOR + u + 4 * high * u * (1 - u), this.from.z + (.76 - this.from.z) * e); air = Math.sin(u * Math.PI); crouch = .20; flip = side * TAU * ease(.16, .76, u); drop = .24 * Math.sin(Math.PI * ease(.10, .82, u)); leanz = -side * .30 * Math.cos(u * Math.PI) * (1 - u ** 5); this.gaze.set(-side * .7, -.2, 0);
      if (u >= 1) { this.to('skate'); this.vx = -side * 1.6; this.vz = -.5; this.next = 1.3; s.vs += 3.0; s.vj += 6; h.bump(4.4, V(P.x, .05, P.z), .5); const b = h.block; if (b.shown) { h.smash(5); b.shown = false; b.vy = 2.8; const a = h.anvilAt?.p; if (a) h.puff(9, V(a.x, .05, a.z), 1.9, .25); } }
    } else if (this.phase === 'skate' || this.phase === 'slide') {
      const way = Math.sign(w) || 1, much = Math.min(1, Math.abs(w) / 6), T = t * 1; speed = w * P.z;
      if (this.phase === 'skate') {             // the stage runs away under him, he stays where he is, more or less
        near('x', -way * .10 + (h.tall ? .20 : .44) * Math.sin(T * .95), 13, 5); near('z', .76 + .13 * Math.sin(T * 1.37 + .8), 13, 5); yaw = .15 * Math.sin(T * 1.37 + 2.2) + way * .05; leanz = -this.vx * .10 + way * .045; leanx = -.05; crouch = .10 + .045 * Math.sin(T * 2.3); P.y = Math.abs(Math.sin(T * 34)) * .007 * much; this.gaze.set(-way * (.45 + .35 * Math.sin(T * .7)), .05, 0);
        if (Math.random() < dt * Math.min(5, Math.abs(w)) * .55) h.puff(1, V(P.x + way * .55, .03, P.z), 1.0, .07); this.slow = Math.abs(w) < 1.9 ? this.slow + dt : 0; if (this.slow > .15 && !this.trick && s.lift < .01) { this.to('slide'); this.way = way; h.puff(8, V(P.x, .03, P.z + .1), 1.5, .3); }
        const k = this.trick; if (!k && (this.next -= dt) < 0 && this.phase === 'skate') { let name; do name = TRICKS[Math.floor(Math.random() * TRICKS.length)]; while (name === this.did); this.trick = { name, t: 0, up: false, d: Math.random() < .5 ? -1 : 1 }; this.did = name; }
        if (k) {
          k.t += dt; if (k.name === 'manual') { const m = ease(0, .25, k.t) * ease(1.5, 1.2, k.t); nose = way * .27 * m; P.y += .41 * Math.sin(.27 * m); leanz -= way * .12 * m; if (k.t > 1.5) { this.trick = null; this.next = 1.2 + Math.random() * 1.6; } }
          else if (k.t < .17) crouch = .10 + .16 * ease(0, .15, k.t); else {
            if (!k.up) { k.up = true; s.vy = 3.75; s.vs -= 1.6; h.puff(3, V(P.x, .03, P.z), 1.1, .12); } const u = Math.min(1, (k.t - .17) / .49); air = Math.sin(u * Math.PI); crouch = .20 * air; nose = way * (k.name === 'ollie' ? .42 : .20) * Math.sin(u * TAU) * -1;
            if (k.name === 'flip') { flip = k.d * TAU * ease(.10, .80, u); drop = .17 * Math.sin(Math.PI * ease(.06, .86, u)); } if (k.name === 'shove') { turn = k.d * TAU * ease(.08, .84, u); drop = .10 * air; } if (k.name === 'spin') yaw += k.d * TAU * ease(.02, .96, u); if (u >= 1 && s.lift < .01) { this.trick = null; this.next = 1.1 + Math.random() * 1.7; }
          }
        }
      } else {                                  // it stops: he puts the board across, it scrapes, and he waits until all is still
        const k = ease(0, .16, t) * ease(.85, .55, t); near('x', this.way * .12, 9, 5); near('z', .72, 9, 5); P.y = 0; yaw = -this.way * 1.05 * k; leanz = this.way * .20 * k; leanx = -.12 * k; crouch = .06 + .16 * k; if (t < .55 && Math.random() < dt * 40) h.puff(1, V(P.x + (Math.random() - .5) * .7, .03, P.z + .15), 1.2, .1); this.gaze.set(0, .1, 0);
        if (Math.abs(w) > 2.6) this.to('skate'); else if (t > .95 && Math.abs(w) < .45) { this.out = -1; this.v = 0; s.spot = null; s.rise(.62, null, .5); s.vj += 4; this.to('away'); }
      }
    } else {                                    // away: he has kicked it, it rolls off the stage and out of the picture
      this.v += (this.out * 4.6 - this.v) * (1 - Math.exp(-dt * 4.5)); P.x += this.v * dt; const on = Math.hypot(P.x, P.z) < 1.60, ground = on ? 0 : FLOOR; if (P.y > ground) { this.vy = (this.vy || 0) - 15 * dt; P.y += this.vy * dt; if (P.y <= ground) { P.y = ground; if (this.vy < -1.5) h.puff(4, P, 1.3, .2); this.vy = this.vy < -1.5 ? -this.vy * .28 : 0; } } else this.vy = Math.max(0, this.vy || 0) && this.vy; nose = P.y > ground + .02 ? this.out * -.22 : 0; crouch = 0; if (Math.abs(P.x) > h.half + 1.6) { this.phase = null; this.g.visible = false; return; }
    }
    this.yaw = this.phase === 'skate' && this.trick?.name === 'spin' ? yaw : this.yaw + (yaw - this.yaw) * (1 - Math.exp(-dt * 14)); if (Math.abs(this.yaw) > Math.PI) this.yaw -= TAU * Math.sign(this.yaw) * (this.trick ? 0 : 1); const soft = 1 - Math.exp(-dt * 13); s.crouch += (crouch - s.crouch) * soft; s.air = air; this.nose = (this.nose || 0) + (nose - (this.nose || 0)) * (1 - Math.exp(-dt * 22));
    if (this.riding) { tilt.x += (leanx - tilt.x) * soft; tilt.z += (leanz + (this.trick?.name === 'manual' ? this.nose * .55 : 0) - tilt.z) * soft; tilt.y = this.yaw; if (s.spot) s.spot.set(P.x - SHOES * Math.sin(this.yaw), P.y + HIGH, P.z - SHOES * Math.cos(this.yaw)); }
    const lift = this.riding && s.mode === 'skate' ? s.lift : 0, r = Math.max(-46, Math.min(46, (speed - (P.x - this.last.x) / Math.max(dt, 1e-4)) / WHEEL)); this.last.copy(P); this.roll += r * dt; for (const m of this.wheels) m.rotation.z = this.roll; const g = this.g; g.position.set(P.x, P.y + lift - drop * (lift > .02 || this.phase === 'leap' ? 1 : 0), P.z); g.rotation.set(this.riding ? tilt.x : 0, this.yaw + turn, this.phase === 'leap' || this.trick ? this.nose + (this.phase === 'leap' ? tilt.z : 0) : this.riding ? tilt.z * .35 + this.nose : this.nose); this.inner.rotation.x = flip;
  }
}

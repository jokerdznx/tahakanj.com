// Oasis, playable: six light discs, and each brings in one note over the calmed noise of the street, as in the project itself (C, E and G, high on the left, low on the right).
import * as THREE from 'three';
import { DISCS } from './show.js';

const RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), NOTES = [392.0, 329.6, 261.6, 196.0, 164.8, 130.8], OFF = 95, FULL = -95;      // a disc turns half-way round, no further

function sound() {
  const c = new AudioContext(), out = c.createGain(), soft = c.createDynamicsCompressor(), far = c.createConvolver(), n = c.sampleRate * 3.6 | 0, room = c.createBuffer(2, n, c.sampleRate); out.gain.value = .26; out.connect(soft).connect(c.destination);
  for (let k = 0; k < 2; k++) { const d = room.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.8; } far.buffer = room; far.connect(out);
  const m = c.sampleRate * 7 | 0, street = c.createBuffer(2, m, c.sampleRate); for (let k = 0; k < 2; k++) { const d = street.getChannelData(k); let v = 0; for (let i = 0; i < m; i++) d[i] = (v = (v + (Math.random() * 2 - 1) * .02) / 1.02) * 3.2 * (.72 + .28 * Math.sin(i / m * Math.PI * 4 + k)); for (let i = 0; i < 9000; i++) d[i] = d[i] * i / 9000 + d[m - 9000 + i] * (1 - i / 9000); }
  const src = c.createBufferSource(), low = c.createBiquadFilter(), hush = c.createGain(); src.buffer = street; src.loop = true; src.loopEnd = (m - 9000) / c.sampleRate; low.type = 'lowpass'; low.frequency.value = 380; hush.gain.value = 0; src.connect(low).connect(hush); hush.connect(out); hush.connect(far); src.start();
  const notes = NOTES.map((f, i) => {
    const loud = c.createGain(), near = c.createGain(), swell = c.createGain(), slow = c.createOscillator(), deep = c.createGain(); loud.gain.value = 0; near.gain.value = .5; swell.gain.value = .8; slow.frequency.value = .09 + i * .017; deep.gain.value = .2; slow.connect(deep).connect(swell.gain); slow.start();
    for (const [type, k, g] of [['sine', 1, .8], ['triangle', 1.003, .22], ['sine', 2.001, .07]]) { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f * k; a.gain.value = g; o.connect(a).connect(swell); o.start(); } swell.connect(loud); loud.connect(near).connect(out); loud.connect(far); return loud.gain;
  });
  return { c, set(i, v, most) { c.state === 'suspended' && c.resume(); notes[i].setTargetAtTime(v * v * .15, c.currentTime, .10); hush.gain.setTargetAtTime(most > .01 ? .10 + .16 * most : 0, c.currentTime, .5); } };
}

export async function wall(room) {
  const toy = room.item.spin.children[0], { all, face, breathe } = toy.userData.discs, ray = new THREE.Raycaster(), inputs = [...document.querySelectorAll('.discs input')]; toy.userData.discs.spin = () => {}; room.item.sway = t => new THREE.Quaternion().setFromEuler(new THREE.Euler(.03, Math.sin(t * .5) * .07, 0));
  const hits = DISCS.map(([x, y], i) => { const h = new THREE.Mesh(new THREE.CircleGeometry(.142, 24), new THREE.MeshBasicMaterial({ visible: false })); h.position.set(x, y, .15); h.userData.i = i; face.add(h); Object.assign(all[i], { v: 0, show: 0, size: 1 }); return h; });
  let held = -1, was = 0, hover = -1, song = null, clock = 0; const mid = V(0, 0, 0), find = (x, y) => { ray.setFromCamera({ x, y }, room.camera); return ray.intersectObjects(hits, false)[0]?.object.userData.i ?? -1; }, bearing = (x, y) => { all[held].g.getWorldPosition(mid).project(room.camera); return Math.atan2(y - mid.y, (x - mid.x) * room.camera.aspect); };
  const set = (i, v, quiet) => { all[i].v = Math.min(1, Math.max(0, v)); if (inputs[i] && !quiet) inputs[i].value = Math.round(all[i].v * 100); song ??= sound(); song.set(i, all[i].v, Math.max(...all.map(d => d.v))); };
  inputs.forEach((e, i) => { e.addEventListener('input', () => set(i, e.value / 100, true)); e.addEventListener('focus', () => hover = i); e.addEventListener('blur', () => hover = -1); }); document.addEventListener('visibilitychange', () => song && (document.hidden ? song.c.suspend() : song.c.resume()));
  return {
    all, over(x, y) { return (hover = find(x, y)) >= 0; }, grab(x, y) { held = find(x, y); if (held < 0) return false; was = bearing(x, y); if (!all[held].v) set(held, .04); return true; },
    turn(x, y) { const b = bearing(x, y); let d = b - was; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; was = b; set(held, all[held].v - d / ((OFF - FULL) * RAD)); }, drop() { held = -1; },
    step(dt) { clock += dt; breathe(clock, i => .62 * all[i].show); all.forEach((d, i) => { d.show += (d.v - d.show) * (1 - Math.exp(-dt * 18)); d.size += ((held === i ? 1.10 : hover === i ? 1.06 : 1) - d.size) * (1 - Math.exp(-dt * 12)); d.g.rotation.z = (OFF + (FULL - OFF) * d.show) * RAD; d.g.scale.setScalar(d.size); }); },
  };
}

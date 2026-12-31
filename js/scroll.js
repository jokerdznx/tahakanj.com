// Oasis has its name in music: a scroll comes up behind its wall, rolls open to the right and shows it, note by note. The paper really rolls: the shader knows for every point how far it is wound up
import * as THREE from 'three';
import { clay, model, plain } from './clay.js';

const HIGH = .82, THICK = .022, LAYER = .030, CORE = .044, WOUND = .46, SHUT = .27, LINE = .088, INK = '#4A1796';      // LINE: from one line of the staff to the next. WOUND: what stays on the rods when it is open
const SET = [['clef', .25, -LINE, .88], ['noteo', .625, 0, .52], ['notea', 1.02, -.005, .52], ['notes', 1.385, 0, .52], ['notei', 1.665, -.012, .52], ['notes', 1.94, 0, .52], ['bars', 2.235, 0, .88]], LONG = 2.44;
const curl = `uniform vec4 uRoll; uniform vec2 uWave;
  vec4 curl( vec3 p ) {                         // where a point of the flat paper lies now, and how far it has turned. uRoll: where the right roll touches, its size, the size of the left one, the thickness of a layer
    bool left = p.x < 0.; float side = left ? - 1. : 1., away = left ? - p.x : p.x - uRoll.x, R = left ? uRoll.z : uRoll.y;
    if ( away <= 0. ) { float hold = smoothstep( 0., .5, p.x ) * smoothstep( 0., .5, uRoll.x - p.x ), at = p.x * 3.1 - uWave.y, k = cos( at ) * 3.1 * uWave.x * hold; return vec4( p.x - p.z * k, p.y, sin( at ) * uWave.x * hold + p.z, - atan( k ) ); }
    float t = ( R - sqrt( max( R * R - uRoll.w * away / 3.14159265, 1e-6 ) ) ) * 6.2831853 / uRoll.w, r = R - uRoll.w * t / 6.2831853 - p.z; return vec4( ( left ? 0. : uRoll.x ) + side * r * sin( t ), p.y, R - r * cos( t ), - side * t );
  }`;
const soft = (o, k, to, dt, stiff, loose) => { const v = o['v' + k] = ((o['v' + k] || 0) + (to - o[k]) * stiff * dt) * Math.exp(-dt * loose); return o[k] += v * dt; }, size = left => Math.sqrt(CORE * CORE + LAYER * left / Math.PI), smooth = (a, b, x) => (x = Math.max(0, Math.min(1, (x - a) / (b - a))), x * x * (3 - 2 * x));

function sheet() {                              // the paper, lying flat, with hand-cut edges
  const ring = [[-1, 0, 0, -1, 0], [-1, .010, 1, -.4, .9], [-1, .05, 1, 0, 1], [1, .05, 1, 0, 1], [1, .010, 1, .4, .9], [1, 0, 0, 1, 0], [1, .010, -1, .4, -.9], [1, .05, -1, 0, -1], [-1, .05, -1, 0, -1], [-1, .010, -1, -.4, -.9]], n = 170, m = ring.length, p = [], q = [], ix = [], a = -WOUND, b = LONG + WOUND;
  for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; for (const [e, into, h, ny, nz] of ring) { const cut = e * (HIGH / 2 - into) + .007 * Math.sin(s * 8.3 + e) + .004 * Math.sin(s * 21 + e * 2) + .003 * Math.sin(s * 47 + e * 5); p.push(s, cut, h * THICK / 2); q.push(0, ny, nz); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const u = i * m + k, v = i * m + (k + 1) % m; ix.push(u, u + m, v, v, u + m, v + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); return plain(g, '#FFFBEA', 1, 7);
}

export async function scroll(scene, scale) {
  const u = { uRoll: { value: new THREE.Vector4(SHUT, .1, size(WOUND), LAYER) }, uWave: { value: new THREE.Vector2(0, 0) }, uInk: { value: new THREE.Color('#7E57B5') }, uStaff: { value: new THREE.Vector4(LINE, .0068, .075, LONG - .075) } };
  const paper = new THREE.Mesh(sheet(), clay({ bump: .55, also: { key: 'scroll', uniforms: u, head: curl + ' varying float vTurn, vNear;', bend: 'vec4 laid = curl( position ); transformed = laid.xyz; vTurn = laid.w; vNear = position.x < 0. || position.x > uRoll.x ? 0. : min( position.x / uRoll.z, ( uRoll.x - position.x ) / uRoll.y );',
    look: 'varying float vTurn, vNear; uniform vec3 uInk; uniform vec4 uStaff;', paint: 'float ridge = 0.; if ( vOut.z > .5 ) { shade *= 1. - .62 * exp( - vNear * 1.25 ); float g = vAt.y / uStaff.x, k = clamp( floor( g + 2.5 ), 0., 4. ) - 2., d = ( g - k ) * uStaff.x + .0024 * sin( vAt.x * 7. + k * 2.3 ), aa = max( fwidth( vAt.y ), 1e-5 ) * .75, on = ( 1. - smoothstep( uStaff.y - aa, uStaff.y + aa, abs( d ) ) ) * step( uStaff.z, vAt.x ) * step( vAt.x, uStaff.w ); diffuseColor.rgb = mix( diffuseColor.rgb, uInk, on ); ridge = on * clamp( d / uStaff.y, - 1., 1. ); }',
    normal: 'leaf = normalize( leaf + vec3( 0., ridge * .8, 0. ) ); float ct = cos( vTurn ), st = sin( vTurn ); leaf = vec3( leaf.x * ct + leaf.z * st, leaf.y, leaf.z * ct - leaf.x * st );' } }));
  const dark = paper.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dark.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + curl).replace('#include <begin_vertex>', 'vec3 transformed = curl( position ).xyz;'); };
  const g = new THREE.Group(), look = clay({ bump: .45 }), cast = q => { const m = new THREE.Mesh(q, look); m.castShadow = m.receiveShadow = true; g.add(m); return m; }, rods = [await model('rod'), await model('rod')].map(cast), notes = await Promise.all(SET.map(async ([name, s, y, big]) => ({ m: cast(await model(name)), s, y, big, k: 0 }))); paper.castShadow = paper.receiveShadow = true; paper.frustumCulled = false; g.add(paper); g.visible = false; scene.add(g);
  const o = { up: 0, c: SHUT, wave: 0, dry: 3 };
  return { g, wide: (LONG + .24) * scale, step(dt, clock, from, at, big, on) {
    if (o.dry-- > 0) { g.visible = true; g.scale.setScalar(1e-4); g.position.copy(from); return; }      // seen once, too small to be noticed, so that nothing has to be prepared when it is wanted
    if (!on && o.up < .004 && o.c < SHUT + .01) { g.visible = false; o.up = 0; o.vup = 0; return; } const z = scale * big, was = o.c;
    soft(o, 'up', on || o.c > SHUT + .12 ? 1 : 0, dt, on ? 95 : 70, on ? 10 : 13); if (o.up < 0) o.up = o.vup = 0; soft(o, 'c', on && o.up > .90 ? LONG : SHUT, dt, on ? 26 : 75, on ? 6.4 : 13); if (o.c > LONG) { if (o.vc > .4) o.wave = Math.min(1, o.vc * .5); o.c = LONG; o.vc = 0; } if (o.c < SHUT) { o.c = SHUT; o.vc = 0; } o.wave *= Math.exp(-dt * 1.6);
    const R = size(LONG + WOUND - o.c), L = u.uRoll.value.z, A = .016 + .030 * o.wave, F = clock * 1.9; u.uRoll.value.x = o.c; u.uRoll.value.y = R; u.uWave.value.set(A, F); rods[0].position.set(0, 0, L); rods[1].position.set(o.c, 0, R); rods[1].rotation.y += (o.c - was) / R;
    for (const n of notes) { const seen = o.c > n.s + .11 + R * .4; soft(n, 'k', seen ? 1 : 0, dt, seen ? 260 : 900, seen ? 13 : 50); const k = Math.max(0, n.k), hold = smooth(0, .5, n.s) * smooth(0, .5, o.c - n.s), w = n.s * 3.1 - F, lean = Math.cos(w) * 3.1 * A * hold; n.m.visible = k > .02 && o.c > n.s + .08; n.m.position.set(n.s, n.y, Math.sin(w) * A * hold + THICK / 2 + .012); n.m.rotation.y = -Math.atan(lean); n.m.scale.set(n.big * k, n.big * k, n.big * Math.min(1, k) * .8); }
    const front = smooth(.84, 1, o.up); g.visible = true; g.scale.setScalar(z); g.position.set(at.x + (from.x - at.x) * (1 - front) - o.c / 2 * z, from.y + (at.y - from.y) * o.up + Math.sin(clock * 1.5) * .012 * front, from.z + (at.z - from.z) * front); g.rotation.set(-.05, 0, .018 * Math.sin(clock * 1.1) * front);
  } };
}

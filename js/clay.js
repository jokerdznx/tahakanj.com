// Clay in the browser: the packed models (cs2-renders/scripts/live.py) and the material they are made of.
import * as THREE from 'three';
import { file } from './files.js';

const wide = (s, n) => { const o = new Int32Array(n); let v = 0; for (let i = 0; i < n; i++) o[i] = v = v + s[i] | 0; return o; };
const cache = new Map();
export function model(name) {
  if (!cache.has(name)) cache.set(name, (async () => {
    const [info, res] = await Promise.all([fetch(file(`models/${name}.json`)).then(r => r.json()), fetch(file(`models/${name}.bin`))]);
    const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = info.corners, m = info.triangles * 3; let at = 0;
    const take = k => b.subarray(at, at += k), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), paint = new Uint8Array(n * 4), stuff = new Uint8Array(n * 4);
    const low = take(n * 3), high = take(n * 3); for (let k = 0; k < 3; k++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + (low[k * n + i] | high[k * n + i] << 8)) << 16 >> 16; pos[i * 3 + k] = v / 32767 * info.half + info.mid[k]; } }
    const plane = (out, k) => { const s = take(n); let v = 0; for (let i = 0; i < n; i++) out[i * 4 + k] = v = v + s[i] & 255; };
    for (let k = 0; k < 3; k++) plane(nor, k); for (let k = 0; k < 4; k++) plane(paint, k); plane(stuff, 0); plane(stuff, 1);
    const q = [take(m), take(m), take(m), take(m)], index = new Uint32Array(m); let v = 0; for (let i = 0; i < m; i++) { const z = (q[0][i] | q[1][i] << 8 | q[2][i] << 16 | q[3][i] << 24) >>> 0; v = v + (z >>> 1 ^ -(z & 1)) | 0; index[i] = v; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('paint', new THREE.BufferAttribute(paint, 4, true)); g.setAttribute('stuff', new THREE.BufferAttribute(stuff, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  })());
  return cache.get(name);
}

export function plain(g, colour, rough = 1, kind = 0) {           // the same two attributes for shapes that are made here
  const c = new THREE.Color(colour).convertLinearToSRGB(), n = g.attributes.position.count, p = new Uint8Array(n * 4), s = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { p.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); s.set([rough * 127, kind, 0, 0], i * 4); }
  g.setAttribute('paint', new THREE.BufferAttribute(p, 4, true)); g.setAttribute('stuff', new THREE.BufferAttribute(s, 4, true)); return g;
}

// light goes a little way round clay and comes out warmer
const soft = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', chunk = THREE.ShaderChunk.lights_physical_pars_fragment;
if (!chunk.includes(soft)) console.warn('clay: three.js has changed its light code, the soft edge of shadows is off');
const physical = chunk.replace(soft, 'float into = dot( geometryNormal, directLight.direction ); vec3 around = mix( vec3( saturate( into ) ), vec3( saturate( ( into + .42 ) / 1.42 ) ), vec3( .62, .40, .44 ) * uSoft ); reflectedLight.directDiffuse += around * directLight.color * BRDF_Lambert( material.diffuseColor );');

export const shared = { clay: { value: null } };
export function clay({ scale = .82, bump = 1, softness = 1, tint = '#ffffff', glow = 1, also = null, ...rest } = {}) {      // also: shader lines of its own for a piece that needs them (scroll.js)
  const m = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, ...rest }), u = m.userData.u = { uClay: shared.clay, uScale: { value: scale }, uBump: { value: bump }, uBoil: { value: 0 }, uAlive: { value: 0 }, uSoft: { value: softness }, uGlow: { value: glow }, uGild: { value: 0 }, uTint: { value: new THREE.Color(tint) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, also?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 paint, stuff; varying vec4 vPaint; varying vec2 vStuff; varying vec3 vAt, vOut; uniform float uBoil, uAlive;
      float h3( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float n3( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
      ${also?.head ?? ''}`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vPaint = paint; vStuff = stuff.xy * vec2( 2., 255. ); vAt = position; vOut = normal.xyz; if ( uAlive > 0. ) transformed += normal.xyz * ( n3( position * 3.1 + uBoil * 7.13 ) - .5 ) * uAlive; ${also?.bend ?? ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vPaint; varying vec2 vStuff; varying vec3 vAt, vOut; uniform sampler2D uClay; uniform float uScale, uBump, uBoil, uSoft, uGlow, uGild; uniform vec3 uTint; uniform mat3 normalMatrix;
      float is( float k ) { return step( abs( vStuff.y - k ), .5 ); }
      ${also?.look ?? ''}`)
      .replace('#include <lights_physical_pars_fragment>', physical)
      .replace('#include <color_fragment>', `vec3 painted = pow( vPaint.rgb, vec3( 2.2 ) ) * uTint; painted = mix( painted, vec3( 1., .60, .10 ) * ( .62 + .5 * dot( painted, vec3( .33 ) ) ), uGild ); diffuseColor.rgb = painted; float shade = vPaint.a; ${also?.paint ?? ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = ( .60 + .22 * is( 1. ) - .10 * is( 2. ) - .24 * is( 3. ) - .17 * is( 4. ) + .36 * is( 5. ) + .30 * is( 7. ) - .30 * is( 8. ) ) * clamp( vStuff.x, .5, 1.5 ); roughnessFactor = mix( roughnessFactor, .30, uGild );`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = max( .62 * is( 4. ), .78 * uGild );`)
      .replace('#include <normal_fragment_maps>', `{ vec3 o = normalize( vOut ), w = pow( abs( o ), vec3( 5. ) ); w /= w.x + w.y + w.z; vec3 at = vAt * uScale + fract( uBoil * vec3( .37, .61, .83 ) ) * .035; vec2 a = texture2D( uClay, at.zy ).xy * 2. - 1., b = texture2D( uClay, at.xz + .37 ).xy * 2. - 1., c = texture2D( uClay, at.xy + .71 ).xy * 2. - 1.;
        vec3 p = vec3( 0., a.y, a.x ) * w.x + vec3( b.x, 0., b.y ) * w.y + vec3( c.x, c.y, 0. ) * w.z; float much = uBump * ( 1. - .45 * is( 3. ) - .35 * is( 4. ) - .9 * is( 8. ) ); vec3 leaf = normalize( o + p * much ); ${also?.normal ?? ''} vec3 turned = normalize( normalMatrix * leaf ); normal = gl_FrontFacing ? turned : - turned; }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += painted * is( 8. ) * uGlow * 2.2;`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= mix( vec3( shade ), vec3( 1. ), painted * shade * .55 ); reflectedLight.indirectSpecular *= saturate( pow( shade + .1, 1.6 ) ); reflectedLight.directDiffuse *= mix( 1., shade, .35 ); reflectedLight.directSpecular *= shade;`);
  };
  m.customProgramCacheKey = () => 'clay' + (also?.key ?? ''); return m;
}

export function sky(renderer, { wall = '#ffb9f8', top = 9, side = 5, floor = 1, haze = .02, glow = '#fff4e6' } = {}) {      // the light in a room: a big soft lamp above on the left, a strip on the right, and the colour of the walls
  const s = new THREE.Scene(), c = new THREE.Color(wall), box = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(floor), side: THREE.BackSide })); s.add(box);
  const lamp = (x, y, z, w, h, power, col = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(-5, 6, 5, 6, 4, top, glow); lamp(8, 2.5, 3, 1.6, 7, side, '#ffffff'); lamp(-8, 1, -2, 1.2, 6, side * .5, '#ffe3fb'); lamp(0, 6.5, -5, 8, 1.4, side * .8); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, haze).texture; p.dispose(); return t;
}

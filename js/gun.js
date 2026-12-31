// The real things: Taha's skins as the game draws them. Every formula here is one of csgo_weapon.vfx or csgo_weapon_sticker.vfx; the pictures come from cs2-renders/scripts (painter.py, stickers.py, webmaps.py), the shapes from liveskin.py.
import * as THREE from 'three';
import { shared } from './clay.js';
import { file } from './files.js';

export const SHINE = { value: 1.7 }, KEY = { value: new THREE.Vector3(-.45, .64, .62).normalize() }, page = { half: false, light: null };     // KEY: where the big lamp is. half: a phone keeps the pictures of half the size, everyone else gets the full ones after a moment. light: a neutral studio around the guns, so that metal shows its own colour and not that of the room
const NEW = /[?&]v=/.test(location.search) ? { cache: 'no-cache' } : {};      // ?v=1 asks for everything again, while working on it
const V = (x, y, z) => new THREE.Vector3(x, y, z), held = new Map(), HALF = /^(?!stk|slab|module|chain).*-(paint|orm|mask|normal)$/;

// ---- pictures. how: c colour, r repeats, n unmixed, l mixed but never made smaller. Each belongs to the pieces that use it and goes when the last of them goes
const open_ = (name, half) => fetch(file(`tex/${half && HALF.test(name) ? 's/' : ''}${name}.webp`), NEW).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
export function pic(name, how = '', box) {
  const key = name + ' ' + how; let h = held.get(key);
  if (!h) {
    const t = new THREE.Texture(); t.flipY = false; t.anisotropy = 16; if (how.includes('c')) t.colorSpace = THREE.SRGBColorSpace; if (how.includes('r')) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (how.includes('n')) { t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; } if (how.includes('l')) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    h = { t, name, sharp: !HALF.test(name), users: new Set(), ready: open_(name, true).then(i => { t.image = i; t.needsUpdate = true; return t; }) }; held.set(key, h);
  }
  if (box) { h.users.add(box); box.wait.push(h.ready); } else h.users.add('page'); return h.t;
}
export async function sharpen(box, renderer, still) {      // the piece one looks at gets its pictures in full size, one after the other
  if (page.half) return; for (const h of [...held.values()]) { if (h.sharp || !h.users.has(box)) continue; const i = await open_(h.name, false); if (h.sharp || !h.users.has(box) || !still()) { i.close(); return; } h.sharp = true; h.t.dispose(); h.t.image.close?.(); h.t.image = i; h.t.needsUpdate = true; renderer.initTexture(h.t); await new Promise(f => setTimeout(f, 90)); }
}
export function forget(box, g) {                // makes room on the graphics card
  for (const [k, h] of held) if (h.users.delete(box) && !h.users.size) { h.ready.then(t => { t.dispose(); t.image?.close?.(); }); held.delete(k); } g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [o.material].flat().forEach(m => m.dispose()); } });
}

export async function shape(name) {
  const [info, res] = await Promise.all([fetch(file(`guns/${name}.json`), NEW).then(r => r.json()), fetch(file(`guns/${name}.bin`), NEW)]), b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = info.corners, m = info.triangles * 3, col = [];
  for (let k = 0; k < 10; k++) { const o = new Float32Array(n), a = k * n, h = 10 * n + a; let v = 0; for (let i = 0; i < n; i++) { v = (v + (b[a + i] | b[h + i] << 8)) << 16 >> 16; o[i] = v; } col.push(o); }
  const g = new THREE.BufferGeometry(), put = (name, ks, f) => { const o = new Float32Array(n * ks.length); ks.forEach((k, j) => { const c = col[k], u = f(j); for (let i = 0; i < n; i++) o[i * ks.length + j] = u(c[i]); }); g.setAttribute(name, new THREE.BufferAttribute(o, ks.length)); }, box = info.uv;
  put('position', [0, 1, 2], () => v => v / 32767 * info.span); put('normal', [3, 4, 5], () => v => v / 32767); put('uv', [6, 7], j => v => (v + 32768) / 65535 * box[j][1] + box[j][0]); put('uv1', [8, 9], j => v => (v + 32768) / 65535 * box[2 + j][1] + box[2 + j][0]);
  const at = 20 * n, index = new Uint32Array(m); let v = 0; for (let i = 0; i < m; i++) { const z = (b[at + i] | b[at + m + i] << 8 | b[at + 2 * m + i] << 16 | b[at + 3 * m + i] << 24) >>> 0; v = v + (z >>> 1 ^ -(z & 1)) | 0; index[i] = v; } g.setIndex(new THREE.BufferAttribute(index, 1)); let s = 0; for (const [k, c] of info.groups) { g.addGroup(s, c * 3, k); s += c * 3; } return g;
}

// ---- how light falls on them
const TOOLS = `
  varying vec2 vTwo, vOne; uniform vec3 uKey; uniform float uShine; const vec3 LUMA = vec3( .2125, .7154, .0721 );
  mat3 frame_( vec3 p, vec3 n, vec2 s0, vec2 s1 ) { vec3 q0 = dFdx( p ), q1 = dFdy( p ), a = cross( q1, n ), b = cross( n, q0 ), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max( dot( T, T ), dot( B, B ) ), k = d == 0. ? 0. : inversesqrt( d ); return mat3( T * k, B * k, n ); }
  vec3 oct_( vec2 e ) { float a = e.x + e.y - 1.00392, b = e.x - e.y; return normalize( vec3( a, b, 1. - abs( a ) - abs( b ) ) ); }
  vec3 spark_( vec3 see, vec3 n, float many, float edge, float bal, float spread ) { vec3 r = sin( reflect( see, n ) * many ), a = max( vec3( 0. ), r - edge ) / ( 1. - edge ), b = max( vec3( 0. ), - r - edge ) / ( 1. - edge ) * max( 0., - bal ); return vec3( pow( dot( clamp( - r, 0., 1. ), LUMA ), 4. ) + dot( clamp( .15 - r, 0., 1. ), LUMA ) * max( 0., bal ) ) + ( a + pow( a.yzx + b, vec3( 4. - 3.5 * max( 0., spread ) ) ) ) * 4. * max( 0., 1. - bal ); }
  vec3 hue_( float h ) { return clamp( abs( mod( h * 6. + vec3( 0., 4., 2. ), 6. ) - 3. ) - 1., 0., 1. ); }`;
const PLACE = `vec2 spot_( vec2 u, vec4 o ) { float x = ( u.x - .5 - o.x ) * o.z, y = ( .5 - u.y - o.y ) * o.z, c = cos( o.w * 6.2831853 ), s = sin( o.w * 6.2831853 ); return vec2( x * c - y * s + .5, .5 - x * s - y * c ); }
  float in_( vec2 s ) { return step( 0., s.x ) * step( s.x, 1. ) * step( 0., s.y ) * step( s.y, 1. ); }`;
const HOLO = `vec3 holo_( sampler2D fx, sampler2D spectrum, vec2 st, vec2 dx, vec2 dy, vec3 base, float turn ) { vec3 sum = vec3( 0. );      // nine looks for every point: next to each other lie fields of quite different colours
  for ( int i = 0; i < 9; i ++ ) { vec2 q = st + dx * ( float( i % 3 ) - 1. ) * .3333 + dy * ( float( i / 3 ) - 1. ) * .3333; vec3 m = textureLod( fx, q, 0. ).rgb; sum += mix( base, textureLod( spectrum, vec2( m.g + turn, 1. - m.b ), 0. ).rgb, m.r ); } return sum / 9.; }`;
const SAME = { 'stk-skadoodle-gold-lift': 'stk-skadoodle-foil-lift' };

function dress(s, box, { stickers = [], quick = 1, front = '1.' }) {     // the uniforms and lines for a row of stickers
  const names = {}, need = (kind, file, how) => { const f = SAME[file] || file; if (!names[f]) { names[f] = 'uS' + Object.keys(names).length; s.uniforms[names[f]] = { value: pic(f, how, box) }; } return names[f]; }; let lines = '', kinds = new Set();
  stickers.forEach((k, i) => {
    kinds.add(k.kind); const a = need('art', k.art + '-art', 'c'), lift = k.flat ? null : need('lift', k.art + '-lift', ''), fx = k.kind === 'holo' ? need('fx', k.art + '-fx', k.soft ? 'l' : 'n') : k.kind === 'glitter' ? need('fx', k.art + '-fx', '') : null, sp = k.kind === 'holo' ? need('sp', k.art + '-spectrum', 'cr') : null;
    lines += `{ vec2 st = spot_( vTwo, uAt[ ${i} ] ), dx = dFdx( st ), dy = dFdy( st ); mat3 T = frame_( - vViewPosition, flat_, dx, dy ); float there = in_( st ) * ${front};
      if ( there > 0. ) { vec4 c = textureGrad( ${a}, st, dx * .5, dy * .5 ); there *= c.a; cover_ = max( cover_, there ); vec3 up = flat_; float grit = ${k.rough.toFixed(3)};
        ${lift ? `{ vec3 u = textureGrad( ${lift}, st, dx * .6, dy * .6 ).rgb; vec2 n = u.xy * 2. - 1.; up = normalize( T * vec3( n, sqrt( max( .0001, 1. - dot( n, n ) ) ) ) ); grit = u.z; }` : ''}
        ${k.kind === 'holo' ? `c.rgb = holo_( ${fx}, ${sp}, st, dx, dy, c.rgb, ( dot( see_, flat_ ) + dot( see_, normalize( up * .45 + key_ ) ) ) * ${quick.toFixed(2)} );` : ''}
        ${k.kind === 'glitter' ? `float g = 1. - textureGrad( ${fx}, st, dx, dy ).r; if ( g > .01 ) { vec2 q = st * ${(2.5 * (k.glitter || 1)).toFixed(3)}; vec4 s1 = texture2D( uSquares, vec2( q.x, q.y ) ), s2 = texture2D( uSquares, q + ${(1.25 * (k.glitter || 1)).toFixed(3)} ); vec3 n1 = oct_( s1.xy ), n2 = oct_( s2.xy ); n1 *= n1.z; shine_ = mix( shine_, max( spark_( see_, normalize( T * n1 ), 12., .99, .25, 0. ) * s1.a, spark_( see_, normalize( T * n2 ), 12., .99, .25, 0. ) * s2.a ) * c.rgb * g, there ); up = normalize( up + T * vec3( n1.xy + n2.xy * s2.a, 0. ) * .04 * g ); } metalnessFactor = mix( metalnessFactor, g * .5, there );` : `metalnessFactor = mix( metalnessFactor, ${k.kind === 'metal' ? '1.' : '0.'}, there );`}
        diffuseColor.rgb = mix( diffuseColor.rgb, c.rgb, there ); roughnessFactor = mix( roughnessFactor, grit, there ); normal = normalize( mix( normal, up, there ) ); mask_ *= 1. - there; ${k.kind === 'glitter' ? '' : 'shine_ *= 1. - there;'} } }\n`;
  });
  if (kinds.has('glitter')) s.uniforms.uSquares ??= { value: pic('squares', 'rn', box) }; if (stickers.length) s.uniforms.uAt = { value: stickers.map(k => new THREE.Vector4(...k.at, k.turn)) };
  return { lines, head: (stickers.length ? PLACE + `uniform vec4 uAt[ ${stickers.length} ];` : '') + (kinds.has('holo') ? HOLO : '') + Object.values(names).map(n => `uniform sampler2D ${n};`).join(' '), glitter: kinds.has('glitter') };
}

/* A surface of the game: paint, shading-roughness-metal in one picture, relief, a mask for the effects.
   fx: { pearl, glitter: [strength, scale, balance, spread], irid: [strength, scale, turn] }. extra: { head, vertex, lines, uniforms } for things with a look of their own */
export function coat(box, { paint, orm, normal = null, mask = null }, { fx = {}, stickers = [], quick = 1, front, gaps = false, grain = .045, squares = 'squares', extra = {}, ...rest } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ map: pic(paint, 'cr', box), normalMap: normal ? pic(normal, 'r', box) : null, roughness: 1, metalness: 1, ior: 1.33, envMap: page.light, ...rest }), glit = fx.glitter, irid = fx.irid;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uKey: KEY, uShine: SHINE, uOrm: { value: pic(orm, 'r', box) } }, grain ? { uGrain: shared.clay } : {}, mask ? { uMask: { value: pic(mask, 'r', box) } } : {}, glit ? { uGlit: { value: new THREE.Vector4(...glit) }, uSquares: { value: pic(squares, 'rn', box) } } : {}, extra.uniforms || {}); const d = dress(s, box, { stickers, quick, front });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 uv1; varying vec2 vTwo, vOne; ${extra.head || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvTwo = uv1; vOne = uv; ${extra.vertex || ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${TOOLS} uniform sampler2D uOrm; ${grain ? 'uniform sampler2D uGrain;' : ''} ${mask ? 'uniform sampler2D uMask;' : ''} ${glit ? 'uniform vec4 uGlit;' : ''} ${glit || d.glitter ? 'uniform sampler2D uSquares;' : ''} ${d.head} ${extra.head || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 orm_ = texture2D( uOrm, vOne ).rgb, see_ = normalize( vViewPosition ), flat_ = nonPerturbedNormal, key_ = normalize( ( viewMatrix * vec4( uKey, 0. ) ).xyz ), shine_ = vec3( 0. ); float cover_ = 0., mask_ = ${mask ? 'texture2D( uMask, vOne ).r' : '1.'}; roughnessFactor *= orm_.g; metalnessFactor *= orm_.b;
      ${front ? `{ float f = ${front}; diffuseColor.rgb *= mix( 1., .72, f ); metalnessFactor *= 1. - f; }` : ''}
      ${grain ? `{ vec2 fine = texture2D( uGrain, vOne * 46. ).xy * 2. - 1.; normal = normalize( normal + vec3( fine, 0. ) * ${grain.toFixed(3)} ); }` : ''}
      ${fx.pearl ? `{ float a = ( 1. - dot( see_, normal ) ) * ${fx.pearl.toFixed(2)} * mask_; vec3 k = vec3( .57735 ), c = diffuseColor.rgb, t = c * cos( a ) + cross( k, c ) * sin( a ) + k * dot( k, c ) * ( 1. - cos( a ) ); float top = max( c.r, max( c.g, c.b ) ), low = min( c.r, min( c.g, c.b ) ); diffuseColor.rgb = max( vec3( 0. ), mix( vec3( dot( c, LUMA ) ), t, pow( clamp( ( top - low ) / max( top, .0001 ), 0., 1. ), .125 ) ) ); }` : ''}
      ${glit ? `{ float q = mask_ * min( 1., uGlit.x ); vec2 u = vec2( vOne.x, 1. - vOne.y ) * 2.5 * uGlit.y, dx = dFdx( vOne ), dy = dFdy( vOne ); vec4 s = texture2D( uSquares, vec2( u.x + .0005, .9995 - u.y ) ); mat3 T = frame_( - vViewPosition, flat_, dx, dy ); vec3 t = oct_( s.xy ); t *= t.z; float e = q * s.a * abs( 1. - t.z );
        vec3 g = spark_( see_, normalize( T * vec3( t.xy, t.z ) + normal ), mix( 12., 5.6, uGlit.w ), mix( .99, .8, uGlit.w ), uGlit.z, uGlit.w ), c = diffuseColor.rgb; shine_ = ( g * .05 + g * normalize( max( c, vec3( .0003 ) ) ) * 1.06 * .95 ) * s.a * dot( see_, normal ) * uGlit.x * mask_;
        diffuseColor.rgb = c * mix( 1. + e * 2.5, 1., smoothstep( 0., .8, dot( c, LUMA ) ) ); roughnessFactor *= 1. - e * .25; metalnessFactor = max( metalnessFactor, e * .5 * q ); normal = normalize( normal + T * vec3( t.xy, 0. ) * .04 * q ); }` : ''}
      ${d.lines} ${gaps ? 'if ( cover_ < .5 ) discard;' : ''} ${extra.lines || ''} totalEmissiveRadiance += shine_ * ( .45 + 1.5 * max( 0., dot( normal, key_ ) ) );`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.diffuseColor = diffuseColor.rgb * pow2( 1. - metalnessFactor ); ${irid ? `{ vec3 f = material.specularColor, h = hue_( fract( ( dot( see_, flat_ ) + dot( see_, key_ ) ) * ${irid[1].toFixed(4)} + ${irid[2].toFixed(4)} ) ), n = normalize( max( h, vec3( .001 ) ) ); float l = dot( f, LUMA ); material.specularColor = clamp( mix( f, n * min( l / dot( n, LUMA ), 3. * l * max( h.r, max( h.g, h.b ) ) ), ${irid[0].toFixed(4)} * mask_ ), 0., 1. ); }` : ''}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nradiance *= uShine;`)      // how brightly the room mirrors in them, measured on Taha's own pictures from the game
      .replace('#include <aomap_fragment>', `{ float ao = mix( orm_.r, 1., cover_ * .5 ); reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix( 1., ao, .45 ); reflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( normal, see_ ) ), ao, material.roughness ); }`);
  };
  const key = JSON.stringify([fx.pearl, !!glit, irid, !!mask, !!grain && grain, front, gaps, quick, extra.key, stickers.map(k => [k.kind, k.rough, k.flat, k.glitter, stickers.findIndex(q => q.art === k.art), SAME[k.art + '-lift']])]); m.customProgramCacheKey = () => 'coat ' + key; return m;
}

const metal = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#c9ccd6', roughness: .3, metalness: 1, envMap: page.light, ...o }), glass = () => new THREE.MeshPhysicalMaterial({ envMap: page.light, color: '#0b0d14', roughness: .06, metalness: .2, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.7 }), mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
// soft: its holo map is one smooth field, so it may be mixed; in the others quite different fields lie side by side
const CASE = { rox: ['stk-rox-holo', 'slab-paint'], cloud9: ['stk-cloud9-holo', 'slab-cloud9-paint'] }, holo = art => ({ art, kind: 'holo', at: [0, 0, 1], turn: 0, rough: .098, flat: true, soft: art === 'stk-cloud9-holo' }), ROX = holo('stk-rox-holo'), FRONT = 'step( vOne.x, .4975 ) * step( .396, vOne.y )', slab = (box, quick, coat_, [art, paint] = CASE.rox) => [coat(box, { paint, orm: 'slab-orm', normal: 'slab-normal' }, { stickers: [holo(art)], quick, front: FRONT, clearcoat: coat_, clearcoatRoughness: .1, grain: 0 }), metal()];
export const ask = m => m.onBeforeCompile?.({ uniforms: {}, vertexShader: '', fragmentShader: '' });       // so that a surface's pictures are fetched now and not when it is first seen
export const sticker = (box, { coat: c = .35, quick = 1.9 } = {}) => {     // a holo by itself, as it comes off the sheet: white behind
  const m = coat(box, { paint: 'stk-rox-holo-art', orm: 'stk-plain' }, { stickers: [ROX], quick, grain: 0, side: THREE.DoubleSide, transparent: true, clearcoat: c, clearcoatRoughness: .12, extra: { key: 'loose', lines: 'diffuseColor.a = smoothstep( .3, .6, cover_ ); if ( diffuseColor.a < .02 ) discard; if ( ! gl_FrontFacing ) diffuseColor.rgb = vec3( .82, .80, .86 );' } }); return m;
};

// ---- charms, each with what its own pattern number makes of it
const chain = (box, kind = 'charm-chain') => coat(box, { paint: kind + '-paint', orm: kind + '-orm' }, { grain: 0 });
const LIQUID = ([r, g, b], full) => ({ key: 'liquid', uniforms: { uInk: { value: new THREE.Color(r, g, b) }, uFull: { value: full }, uHook: { value: V(0, 0, 0) } }, head: 'varying float vUp; uniform vec3 uHook, uInk; uniform float uFull;', vertex: 'vUp = ( ( modelMatrix * vec4( position, 1. ) ).y - ( modelMatrix * vec4( uHook, 1. ) ).y ) / length( modelMatrix[ 1 ].xyz ) / .0254 + 1.3;',
  lines: `{ float wet_ = orm_.r, wet = 1. - smoothstep( uFull - .015, uFull + .015, vUp ), line = exp( - pow( ( vUp - uFull ) * 26., 2. ) ), rim = pow( 1. - abs( dot( see_, normal ) ), 2. ); vec3 ink = uInk * mix( 1.5, .55, rim ), dry = mix( uInk, vec3( 1. ), .55 ) * .5; vec3 c = mix( dry, ink, wet ) + line * .5; diffuseColor.rgb = mix( diffuseColor.rgb, c * .55, wet_ ); roughnessFactor = mix( roughnessFactor, .1, wet_ ); metalnessFactor *= 1. - wet_; totalEmissiveRadiance += c * wet_ * .34; }` });
const CHARM = {
  crystal: (box, n) => [coat(box, { paint: n + '-charm-paint', orm: 'charm-crystal-orm', normal: 'charm-crystal-normal' }, { grain: 0, emissive: '#5a10ff', emissiveIntensity: .12 }), chain(box, 'chain')],
  brain: (box, n) => [chain(box), coat(box, { paint: n + '-charm-paint', orm: 'charm-brain-orm', normal: 'charm-brain-normal' }, { grain: 0 })],
  eyes: (box, n) => [chain(box), coat(box, { paint: n + '-charm-paint', orm: 'charm-eyes-orm', normal: 'charm-eyes-normal', mask: 'charm-eyes-mask' }, { grain: 0, squares: 'squares-eyes', fx: { glitter: [.718, 1.905, .581, .19], irid: [.75, 2, .5] } })],
  pop: (box, n) => [coat(box, { paint: n + '-charm-paint', orm: 'charm-pop-orm', normal: 'charm-pop-normal', mask: 'charm-pop-mask' }, { grain: 0, fx: { glitter: [.1, 16, -.67, .267] } })],
  cologne: (box, n) => [coat(box, { paint: n + '-charm-paint', orm: 'charm-cologne-orm', normal: 'charm-cologne-normal' }, { grain: 0 })],
  lighter: (box, n, c) => { const all = { paint: 'charm-lighter-paint', orm: 'charm-lighter-orm', normal: 'charm-lighter-normal' }, x = LIQUID(c.ink, c.full); x.uniforms.uHook.value.set(...c.hook); return [chain(box), coat(box, all, { grain: 0, extra: x, clearcoat: 1, clearcoatRoughness: .05 }), coat(box, all, { grain: 0, extra: x, clearcoat: 1, clearcoatRoughness: .05 })]; },
  slab: box => slab(box, 1, .6),
};

export async function skin(name) {
  const info = await fetch(file(`guns/${name}.json`), NEW).then(r => r.json()), box = { name, wait: [] }, g = new THREE.Group(), swing = new THREE.Group(), [plate, ...shapes] = await Promise.all([info.tag && shape('tag'), ...info.parts.map(p => shape(p.file))]), look = info.look || {}, relief = k => look[k]?.relief ? k + '-normal' : null, main = r => coat(box, { paint: name + '-paint', orm: name + '-orm', normal: relief(name), mask: look[name]?.effects ? name + '-mask' : null }, { fx: info.fx, stickers: info.stickers, gaps: r === 'gaps', grain: look[name]?.relief === 4096 ? 0 : .045 });
  const ROLE = { paint: main, gaps: main, scope: () => coat(box, { paint: name + '-scope-paint', orm: name + '-scope-orm', normal: relief(name + '-scope') }), lens: glass, back: () => metal({ color: '#c4c6cb', roughness: .30 }), shell: () => coat(box, { paint: 'shell-paint', orm: 'shell-orm' }, { grain: 0 }) };
  info.parts.forEach((p, i) => {
    if (p.what === 'body') g.add(mesh(shapes[i], p.roles.map(r => ROLE[r](r))));
    if (p.what === 'stattrak') { const lit = pic('digits', 'cr', box); g.add(mesh(shapes[i], [coat(box, { paint: 'module-paint', orm: 'module-orm' }, { grain: 0 }), new THREE.MeshPhysicalMaterial({ map: lit, emissiveMap: lit, emissive: '#ffffff', emissiveIntensity: 2.4, roughness: .3 })])); }
    if (p.what === 'glove') { const n = p.file; g.add(mesh(shapes[i], coat(box, { paint: n + '-paint', orm: n + '-orm', normal: n + '-normal' }, { grain: 0, sheen: 1, sheenRoughness: .42, sheenColor: '#b9a9d6', sheenColorMap: pic(n + '-mask', 'cr', box) }))); }      // cloth catches the light at its edges
    if (p.what === 'charm') { const c = info.charm, o = mesh(shapes[i], CHARM[c.kind](box, name, c)); swing.position.set(...c.hook); o.position.copy(swing.position).negate(); swing.position.z += c.out || 0; swing.userData.back = c.back || 0; const q = shapes[i].attributes.position, v = V(0, 0, 0); let far = 0; for (let k = 0; k < q.count; k++) far = Math.max(far, v.fromBufferAttribute(q, k).add(o.position).lengthSq()); swing.userData.far = Math.sqrt(far); swing.add(o); g.add(swing); }      // out, back: it rests on the gun and does not hang in it
  });
  if (plate) { const o = mesh(plate, coat(box, { paint: 'tag-' + name, orm: 'module-tag-orm' }, { grain: 0 })); o.position.set(...info.tag.at); o.quaternion.set(...info.tag.turn); g.add(o); }      // its name, on the plate the game puts there (cs2-renders/scripts/tags.py)
  g.traverse(o => { if (o.isMesh) [o.material].flat().forEach(ask); });
  await Promise.all(box.wait); return { g, size: info.size, swing: info.charm ? swing : null, box };
}
export async function slabbed(who = 'rox') {    // a holo in its case, big. The case is the same model that hangs on the Deagle
  const box = { name: who, wait: [] }, all = await shape('deagle-charm'), g = new THREE.Group(), b = new THREE.Box3(), v = V(0, 0, 0), p = all.attributes.position, c = all; for (let i = 0; i < all.groups[0].count; i++) b.expandByPoint(v.fromBufferAttribute(p, all.index.array[i])); b.getCenter(v); c.translate(-v.x, -v.y, -v.z); const size = b.getSize(V(0, 0, 0)), m = slab(box, 1.6, .9, CASE[who]);
  ask(m[0]); await Promise.all(box.wait); g.add(mesh(c, m)); return { g, size: size.toArray(), box };
}

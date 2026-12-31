// The pages about one project (axle.html, oasis.html): its clay piece on top, the same room as on the start page, and under it the story on paper.
import * as THREE from 'three';
import { shared } from './clay.js';
import { file } from './files.js';
import { Work } from './rooms.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], canvas = $('#world'), key = document.body.dataset.item, stage = $('.stage');
const app = window.app = { text: () => $$('.stage h1, .stage p'), size: { w: 1, h: 1 }, small: Math.min(innerWidth, innerHeight) < 700 };
const r = app.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
shared.clay.value = await new THREE.TextureLoader().loadAsync(file('tex/clay.webp')); Object.assign(shared.clay.value, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 }); await document.fonts.load('40px Lilita');
const room = app.room = new Work(app); room.items = room.items.filter(t => t.key === key);
function fit() { const w = stage.clientWidth, h = stage.clientHeight; app.size = { w, h }; r.setPixelRatio(Math.min(devicePixelRatio, app.small ? 1.75 : 2)); r.setSize(w, h, false); room.resize(w, h); } addEventListener('resize', fit);
fit(); await room.show(key, true); room.tint.set(room.item.wall); const wall = key === 'oasis' ? await (await import('./wall.js')).wall(room) : null; document.body.classList.add('up');

// ---- the hand. A disc of the wall is turned, everything else is the piece itself
let hand = null; const xy = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; };
canvas.addEventListener('pointerdown', e => { const at = xy(e), disc = wall?.grab(...at); hand = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0, vx: 0, vy: 0, disc }; canvas.setPointerCapture(e.pointerId); if (!disc) room.down(...at); document.body.classList.add('holding'); });
addEventListener('pointermove', e => {
  const at = xy(e); room.point(...at); if (!hand) { canvas.classList.toggle('near', !!wall?.over(...at)); return; } if (hand.disc) return wall.turn(...at);
  const now = performance.now(), dt = Math.max(1, now - hand.t) / 1000, dx = e.clientX - hand.x, dy = e.clientY - hand.y; hand.far += Math.hypot(dx, dy); hand.vx = hand.vx * .6 + dx / dt * .4; hand.vy = hand.vy * .6 + dy / dt * .4; room.move(dx, e.pointerType === 'touch' ? 0 : dy, dt); Object.assign(hand, { x: e.clientX, y: e.clientY, t: now });
});
const drop = () => { if (!hand) return; if (hand.disc) wall.drop(); else if (hand.far < 6) room.poke(); else room.up(); hand = null; document.body.classList.remove('holding'); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

// ---- it only moves while one can see it
let seen = true, last = performance.now(); new IntersectionObserver(([e]) => seen = e.isIntersecting && scrollY < stage.clientHeight).observe(stage); let was = scrollY; addEventListener('scroll', () => { seen = scrollY < stage.clientHeight * .98; const y = scrollY, end = y + innerHeight > document.documentElement.scrollHeight - 160; if (Math.abs(y - was) > 6 || end) { document.body.classList.toggle('reading', y > was && !end && y > stage.clientHeight * .5); was = y; } }, { passive: true });
r.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!seen) return; room.step(dt / 2); room.step(dt / 2); wall?.step(dt); r.render(room.scene, room.camera); });
app.run = async s => { for (let i = 0; i < s * 60; i++) { room.step(1 / 120); room.step(1 / 120); wall?.step(1 / 60); if (i % 6 === 0) await 0; } r.render(room.scene, room.camera); }; app.wall = wall;      // for tests

// ---- films start when one asks for them, and only then does YouTube hear about it
$$('.film').forEach(f => f.querySelector('button').addEventListener('click', () => { const i = document.createElement('iframe'); i.src = `https://www.youtube-nocookie.com/embed/${f.dataset.film}?autoplay=1&rel=0`; i.title = f.dataset.title; i.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; i.allowFullscreen = true; f.querySelector('button').replaceWith(i); i.focus(); }));

// ---- the app: every page has its hexagon
const phone = $('.phone'); if (phone) {
  const track = phone.querySelector('.pages'), names = $$('.tabs button'), n = names.length, at = () => Math.round(track.scrollLeft / track.clientWidth), go = i => track.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), mark = () => { const i = at(); names.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); phone.querySelector('.prev').hidden = i === 0; phone.querySelector('.next').hidden = i === n - 1; };
  names.forEach((b, i) => b.addEventListener('click', () => go(i))); phone.querySelector('.prev').addEventListener('click', () => go(at() - 1)); phone.querySelector('.next').addEventListener('click', () => go(at() + 1)); track.addEventListener('scroll', mark, { passive: true }); track.scrollLeft = 2 * track.clientWidth; mark();
}

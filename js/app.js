import * as THREE from 'three';
import { shared } from './clay.js';
import { file } from './files.js';
import { Fx } from './fx.js';
import { Home } from './home.js';
import { Skins, Work } from './rooms.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], canvas = $('#world'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const app = window.app = { text: k => $$(`.card[data-item="${k}"] > *`),
  near(yes) { canvas.classList.toggle('near', !!yes); },      // something to take hold of is under the hand
  size: { w: innerWidth, h: innerHeight }, small: Math.min(innerWidth, innerHeight) < 700, tags: {},
  tag(k, x, y) { const e = this.tags[k] ??= $(`[data-to="${k}"]`); if (!e) return; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; const half = e.firstElementChild.offsetWidth / 2 + 4; e.style.setProperty('--dx', (Math.max(0, half - x) + Math.min(0, this.size.w - half - x)).toFixed(1) + 'px'); },      // a name never leaves the screen
  box(k, w, h) { const e = this.tags[k]; if (e) { e.style.setProperty('--w', w.toFixed(0) + 'px'); e.style.setProperty('--h', h.toFixed(0) + 'px'); } },
};
const r = app.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
shared.clay.value = await new THREE.TextureLoader().loadAsync(file('tex/clay.webp')); Object.assign(shared.clay.value, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });

// ---- where one is: #axle, #skins/deagle ...
const PLACES = { reformed: 'work', axle: 'work', oasis: 'work', skins: 'skins' }, NAMES = Object.fromEntries($$('article[data-item]').map(e => [e.dataset.item, e.querySelector('h2').textContent]));
function route() { const [a, b] = location.hash.slice(1).split('/'), room = PLACES[a] || 'home'; return { room, item: room === 'skins' ? (NAMES[b] ? b : 'rox') : room === 'work' ? a : null }; }
const rooms = { home: app.home = new Home(app) }, get = k => rooms[k] ??= new (k === 'work' ? Work : Skins)(app), fx = app.fx = new Fx(app); let here = null, changing = false;
function label(p) { const b = document.body; b.dataset.room = p.room; b.dataset.item = p.item || ''; $$('article[data-item]').forEach(e => { const on = e.dataset.item === p.item; e.classList.toggle('on', on); e.inert = !on; }); document.title = p.item ? `${NAMES[p.item]} | Taha Kanj` : 'Taha Kanj'; $$('.home-only').forEach(e => e.inert = p.room !== 'home'); $$('.room-only').forEach(e => e.inert = p.room === 'home'); }
async function enter(p) { const room = get(p.room); if (p.room === 'home') await room.load(); if (p.item) await room.show(p.item, app.room !== room); if (app.room !== room) { app.room.leave?.(); app.room = room; fit(); } label(p); here = p; if (p.room === 'home') calm.matches ? rooms.home.skip() : rooms.home.begin(); }
async function go() {
  const p = route(); if (changing || (here && p.room === here.room && p.item === here.item)) return; changing = true; const from = here, far = !from || p.room !== from.room; document.body.classList.toggle('moving', far);
  if (from && p.room === from.room) await enter(p); else if (!from || calm.matches) await enter(p); else if (p.room === 'skins') { get('skins').want(get('skins').index(p.item)); await fx.slap(() => enter(p)); } else if (from.room === 'home') { get('work').want(get('work').index(p.item)); await fx.swallow(rooms.home, () => enter(p)); } else await fx.skull(() => enter(p));
  changing = false; document.body.classList.remove('moving'); const q = route(); if (q.room !== here.room || q.item !== here.item) go();
}
// ---- the floor plan
const sheet = $('#plan'), all = $('.all'), total = all.textContent; function plan(open) { document.body.classList.toggle('plan', open); sheet.inert = !open; all.setAttribute('aria-expanded', open); all.textContent = open ? 'Close' : total; if (!open) return; $$('#plan img').forEach(i => { if (!i.src) i.src = i.dataset.src; }); $$('#plan a').forEach(a => { const mine = a.hash === '#skins/' + here.item; mine ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); if (mine) a.scrollIntoView({ block: 'center' }); }); }
all.addEventListener('click', () => plan(!document.body.classList.contains('plan'))); sheet.addEventListener('click', e => { if (e.target.closest('a')) plan(false); });
addEventListener('hashchange', () => { plan(false); go(); }); const turn = d => { const room = app.room; if (!here || !room?.items) return; const n = room.items.length, k = room.items[(room.i + d + n) % n].key; location.hash = here.room === 'skins' ? '#skins/' + k : '#' + k; }; $$('[data-turn]').forEach(b => b.addEventListener('click', () => turn(+b.dataset.turn)));
addEventListener('keydown', e => { if (document.body.classList.contains('plan')) { if (e.key === 'Escape') { plan(false); all.focus(); } return; } if (e.key === 'Escape' && here?.room !== 'home') location.hash = ''; if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); if ((e.key === ' ' || e.key === 'Enter') && document.activeElement === canvas) { e.preventDefault(); app.room.poke?.(); } });

function fit() { const w = innerWidth, h = innerHeight; app.size = { w, h }; r.setPixelRatio(Math.min(devicePixelRatio, app.small ? 1.75 : 2)); r.setSize(w, h, false); app.room.resize(w, h); } addEventListener('resize', fit);

// ---- the hand
let hand = null; const fingers = new Map(), xy = (x, y) => [x / app.size.w * 2 - 1, 1 - y / app.size.h * 2];
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) return; hand = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0, vx: 0, vy: 0 }; app.room.down?.(...xy(e.clientX, e.clientY)); document.body.classList.add('holding'); });
addEventListener('pointermove', e => {
  app.room.point?.(...xy(e.clientX, e.clientY)); if (fingers.has(e.pointerId) && fingers.size === 2) { const span = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, was = span(); fingers.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...fingers.values()]; app.room.pinch?.(span() / Math.max(1, was), ...xy((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); if (hand) hand.far = 99; return; }
  if (!hand) return; const now = performance.now(), dt = Math.max(1, now - hand.t) / 1000, dx = e.clientX - hand.x, dy = e.clientY - hand.y; hand.far += Math.hypot(dx, dy); hand.vx = hand.vx * .6 + dx / dt * .4; hand.vy = hand.vy * .6 + dy / dt * .4; app.room.move?.(dx, dy, dt); Object.assign(hand, { x: e.clientX, y: e.clientY, t: now });
});
const drop = e => { fingers.delete(e.pointerId); if (!hand || fingers.size) return; const still = performance.now() - hand.t > 90; if (hand.far < 6) app.room.poke?.(); else app.room.up?.(still ? 0 : hand.vx, still ? 0 : hand.vy); hand = null; document.body.classList.remove('holding'); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
addEventListener('wheel', e => { if (document.body.classList.contains('plan')) return; e.preventDefault(); if (changing) return; const room = app.room; if (room.wheel) return room.wheel(e.deltaY, ...xy(e.clientX, e.clientY)); if (room.items && Math.abs(e.deltaY) + Math.abs(e.deltaX) > 12 && performance.now() - (room.turned || 0) > 620) { room.turned = performance.now(); turn(Math.sign(e.deltaY || e.deltaX)); } }, { passive: false });
$$('[data-to]').forEach(a => { const k = a.dataset.to, on = () => rooms.home.over(k), off = () => rooms.home.over(null); a.addEventListener('pointerenter', on); a.addEventListener('pointerleave', off); a.addEventListener('focus', on); a.addEventListener('blur', off); });

// ---- and off
app.draw = () => { r.render(app.room.scene, app.room.camera); fx.draw(r); }; app.step = dt => { for (let k = 0; k < 2; k++) app.room.step(dt / 2); fx.step(dt); };
app.run = async seconds => { for (let i = 0, n = Math.round(seconds * 60); i < n; i++) { app.step(1 / 60); if (i % 6 === 0) await 0; } app.draw(); };      // for tests: time passes at once
const first = route(); let done = 0; const tick = () => document.documentElement.style.setProperty('--loaded', Math.min(1, ++done / 8)); await document.fonts.load('40px Lilita');
if (first.room === 'home') { app.room = rooms.home; await rooms.home.load(tick); } else { rooms.home.load(tick); app.room = get(first.room); await app.room.want(app.room.index(first.item)); }
fit(); label(first); document.body.classList.add('up'); await enter(first);
let last = performance.now(); r.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; app.step(dt); app.draw(); });
setTimeout(() => fx.warm(), 2500);

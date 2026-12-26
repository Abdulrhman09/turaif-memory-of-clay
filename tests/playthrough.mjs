/* Plays the whole browser chapter with a bot, without a browser, and fails on any error or dead end.
   Run: npm install && npm test          Save frames: npm test -- --shots <folder>            */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
GlobalFonts.registerFromPath(path.join(root, 'fonts/NotoKufiArabic-arabic.woff2'), 'Noto Kufi Arabic');
const fail = (m) => { console.error('FAIL ' + m); process.exit(1); };

async function boot(lang) {
  const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script src.*<\/script>/g, ''), { runScripts: 'outside-only', url: 'http://localhost/', pretendToBeVisual: false });
  const w = dom.window, real = new WeakMap();
  const back = (el) => { let c = real.get(el); if (!c || c.width !== el.width || c.height !== el.height) { c = createCanvas(el.width, el.height); real.set(el, c); } return c; };
  w.HTMLCanvasElement.prototype.getContext = function () {
    const el = this;
    return new Proxy({}, {
      get(_, k) { const c = back(el).getContext('2d'), v = c[k]; if (typeof v !== 'function') return v; return (...a) => v.apply(c, a.map((x) => (x instanceof w.HTMLCanvasElement ? back(x) : x))); },
      set(_, k, v) { back(el).getContext('2d')[k] = v; return true; }
    });
  };
  w.requestAnimationFrame = () => 0; w.matchMedia = () => ({ matches: false }); w.localStorage.setItem('turaif-lang', lang);
  w.navigator.getGamepads = () => []; Object.defineProperty(w, 'devicePixelRatio', { value: 2 });
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get: () => 640 });
  let api; w.TURAIF_TEST = (a) => { api = a; };
  for (const f of ['strings', 'sound', 'game']) w.eval(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'));
  return { w, api, png: () => { api.render(); return back(api.canvas).toBuffer('image/png'); } };
}

async function play(lang) {
  const { w, api, png } = await boot(lang), doc = w.document, DT = 1 / 60;
  const key = (type, code) => w.dispatchEvent(new w.KeyboardEvent(type, { code, cancelable: true }));
  const held = new Set(), set = (code, on) => { if (on !== held.has(code)) { key(on ? 'keydown' : 'keyup', code); on ? held.add(code) : held.delete(code); } };
  const tap = (code) => { set(code, false); key('keydown', code); key('keyup', code); };
  const taken = new Set(), shot = (n) => { if (shots && !taken.has(n)) { taken.add(n); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, `${lang}-${n}.png`), png()); } };
  doc.querySelector('[data-do="start"]').click();
  let sec = 0, deaths = 0, was = '', fed = false, restarts = 0;
  const gaps = [[980, 1060], [1880, 1960], [2620, 2720]];
  while (sec < 150) {
    const s = api.state(), p = s.p, b = s.L.boss; api.step(DT); sec += DT;
    if (Math.round(sec * 60) % 30 === 0) api.render();
    if (![p.x, p.y, p.vx, p.vy, s.cam].every(Number.isFinite)) fail('position is not a number');
    if (s.mode === 'dead' && was !== 'dead') deaths++; was = s.mode;
    if (s.mode === 'end') break;
    if (s.mode === 'prologue') { if (s.dialog) { shot('1-workshop'); if (Math.round(sec * 60) % 20 === 0) tap('Enter'); } continue; }
    if (s.dialog || s.memOpen) { held.forEach((c) => set(c, false)); if (Math.round(sec * 60) % 20 === 0) tap('Enter'); continue; }
    if (s.mode !== 'play') continue;
    if (!fed) { fed = true; s.paused || tap('KeyP'); const x = p.x; for (let i = 0; i < 30; i++) api.step(DT); if (!s.paused || p.x !== x) fail('pause does not hold the world'); tap('KeyP'); if (s.paused) fail('resume'); }
    const want = !s.L.ustad.talked ? s.L.ustad : s.L.mems.find((m) => !m.got && p.x > m.x - 300 && p.x < m.x + 60) || (!s.L.hearth.used && p.x > 1960 ? s.L.hearth : null);
    if (want && Math.abs(want.x - p.x) < 20) { ['ArrowRight', 'ArrowLeft'].forEach((c) => set(c, false)); if (Math.round(sec * 60) % 12 === 0) tap2('KeyE'); }
    let dir = 1; if (want && want.x < p.x - 10) dir = -1;
    if (b.awake && !b.dead) { const d = b.x - p.x; const a = Math.abs(d); if (!p.on) dir = a < 90 ? -Math.sign(d) : 0; else if (b.state === 'tele') dir = -Math.sign(d); else if (b.state === 'charge') dir = Math.sign(d); else dir = a > 58 ? Math.sign(d) : a < 50 ? -Math.sign(d) : 0; if (p.on && b.state !== 'tele' && a < 62 && Math.sign(d) !== p.face) dir = Math.sign(d);  const through = p.on && p.dashCd <= 0 && (a < 44 || (b.state === 'charge' && a < 80)); if (through) dir = Math.sign(d); set('ShiftLeft', through); shot('5-warden-' + (b.state === 'tele' ? 'windup' : 'fight')); }
    if (!(want && Math.abs(want.x - p.x) < 20)) { set('ArrowRight', dir > 0); set('ArrowLeft', dir < 0); }
    const foe = s.L.foes.find((e) => !e.dead && Math.abs(e.x - p.x) < 60) || (b.awake && !b.dead && Math.abs(b.x - p.x) < 64 ? b : null);
    set('KeyJ', !!foe && Math.floor(sec * 8) % 2 === 0);
    const gap = gaps.some((g) => p.x > g[0] - 26 && p.x < g[0]), wave = b.waves.some((q) => (q.x - p.x) * q.v < 0 && Math.abs(q.x - p.x) < 70);
    set('Space', (gap || wave || (!p.on && p.vy < 0)) && true);
    if (p.x > 600) shot('2-wadi'); if (p.x > 1405) shot('3-well'); if (p.x > 1990) shot('4-hearth'); if (p.x > 2820) shot('4b-walls');
  }
  function tap2(c) { key('keydown', c); api.step(DT); key('keyup', c); }
  const s = api.state();
  if (s.mode !== 'end') fail(`${lang}: stuck at x=${Math.round(s.p.x)} mode=${s.mode} after ${Math.round(sec)}s`);
  if (s.memories !== 2) fail(`${lang}: memories ${s.memories}/2`);
  if (!doc.querySelector('.end .btn')) fail('no ending card');
  api.setLang(lang === 'ar' ? 'en' : 'ar'); if (!doc.querySelector('.end h2').textContent) fail('language switch on the ending card');
  doc.querySelector('.end .btn').click(); if (api.state().mode !== 'prologue') fail('replay'); for (let i = 0; i < 400; i++) api.step(DT);
  if (api.state().mode !== 'prologue') fail('a stray timer from the first run');
  doc.querySelector('[data-do="skip"]').click(); if (api.state().mode !== 'play') fail('skip intro');
  console.log(`ok ${lang}: finished in ${Math.round(sec)}s of play, deaths ${deaths}, dates ${s.dates}, memories ${s.memories}/2`);
}

const A = {}; const ctx = {}; new Function('window', fs.readFileSync(path.join(root, 'js/strings.js'), 'utf8'))(ctx);
const { ar, en } = ctx.TURAIF_STRINGS; for (const k of new Set([...Object.keys(ar), ...Object.keys(en)])) if (typeof ar[k] !== typeof en[k] || (Array.isArray(ar[k]) && ar[k].length !== en[k].length)) fail('text missing in one language: ' + k);
await play('ar'); await play('en'); process.exit(0);

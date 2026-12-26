/* الطريف: ذاكرة الطين. The browser chapter: the prologue and Wadi Hanifa.
   Everything on screen is drawn in code on one canvas; the interface is HTML above it. */
(function () {
  'use strict';
  var W = 640, H = 360, GROUND = 300, WORLD = 4300;
  var STR = window.TURAIF_STRINGS, SFX = window.TuraifSound;
  var INK = '#1c1412';
  var CALM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

  var root = document.getElementById('game'), cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  var $ = function (s) { return root.querySelector(s); };
  var ui = {
    hud: $('.hud'), hp: $('.hp'), dates: $('.dates'), mems: $('.mems'), boss: $('.boss'), bossBar: $('.boss i'),
    card: $('.card'), title: $('.title'), fade: $('.fade'), prompt: $('.prompt'), toast: $('.toast'),
    dlg: $('.dlg'), who: $('.who'), txt: $('.txt'), mem: $('.mem'), end: $('.end'), menu: $('.menu'), pause: $('.pause'), skip: $('.skip')
  };
  var lang = 'ar', T = STR.ar, S = null, scale = 1, last = 0, now = 0;
  var keys = {}, touch = {}, pad = {}, bg = {};

  /* ---------- helpers ---------- */
  var R = Math.random;
  function seeded(n) { return function () { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(a, b, k) { a = hex(a); b = hex(b); return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * k); }).join(',') + ')'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function show(el, v) { el.hidden = !v; }

  /* Timers live inside the run, so a restart or a pause can never leave a stray one behind. */
  function after(sec, fn) { S.timers.push({ t: sec, fn: fn }); }
  function runTimers(dt) {
    var run = S, due = [];
    run.timers = run.timers.filter(function (q) { q.t -= dt; if (q.t <= 0) { due.push(q.fn); return false; } return true; });
    due.forEach(function (fn) { if (S === run) fn(); });
  }

  /* ---------- level ---------- */
  function buildLevel() {
    var L = { plats: [], dates: [], foes: [], mems: [], palms: [] }, rnd = seeded(1744);
    [[0, 980], [1060, 1880], [1960, 2620], [2720, WORLD]].forEach(function (s) { L.plats.push({ x: s[0], y: GROUND, w: s[1] - s[0], h: 80, ground: true }); });
    [[700, 240, 90], [860, 200, 80], [1100, 230, 100], [1290, 190, 70], [1520, 235, 110], [1700, 200, 80], [2150, 240, 90], [2330, 205, 80], [2500, 170, 90], [2780, 235, 100], [2960, 200, 90], [3150, 240, 120], [3320, 210, 80]]
      .forEach(function (p) { L.plats.push({ x: p[0], y: p[1], w: p[2], h: 16 }); });
    [[560, 270], [880, 180], [1130, 210], [1310, 170], [1540, 215], [1720, 180], [2180, 220], [2350, 185], [2530, 150], [2800, 215], [2990, 180], [3180, 220], [3340, 190]]
      .forEach(function (d) { L.dates.push({ x: d[0] + 20, y: d[1] - 4, got: false }); });
    [[1150, 1380], [1600, 1860], [2050, 2300], [2380, 2600], [2800, 3000], [3050, 3350]]
      .forEach(function (e, i) { L.foes.push({ x: (e[0] + e[1]) / 2, y: GROUND - 26, a: e[0], b: e[1], dir: i % 2 ? 1 : -1, hp: 2, t: i, hit: 0, dead: false }); });
    L.ustad = { x: 420, y: GROUND, talked: 0 };
    L.hearth = { x: 2020, y: GROUND, used: false };
    L.mems = [{ x: 1440, y: GROUND, id: 'MEM_SAWANI', got: false, well: true }, { x: 3480, y: GROUND, id: 'MEM_TURAIF', got: false }];
    L.arena = { x0: 3600, x1: 4280 };
    L.boss = { x: 4050, y: GROUND, hp: 12, max: 12, dir: -1, state: 'idle', t: 1.6, flash: 0, dead: false, awake: false, fade: 1, waves: [] };
    for (var x = 80; x < WORLD; x += 150 + rnd() * 120) L.palms.push({ x: x, h: 90 + rnd() * 70, lean: (rnd() - 0.5) * 0.25 });
    // Palms that stand in front leave the well, the fire, the Ustad and the gaps clear.
    var busy = [L.ustad.x, L.hearth.x, L.mems[0].x, L.mems[1].x, 1020, 1920, 2670];
    L.palms.forEach(function (p, i) { p.near = i % 3 === 0 && busy.every(function (b) { return Math.abs(b - p.x) > 70; }); });
    return L;
  }

  /* ---------- background layers, painted once per size ---------- */
  function layer(draw) {
    var c = document.createElement('canvas'); c.width = Math.ceil(1400 * scale); c.height = Math.ceil(H * scale);
    var g = c.getContext('2d'); g.scale(scale, scale); draw(g); return c;
  }
  function house(g, x, base, w, h, c, shade) {
    var y = base - h;
    g.fillStyle = c; g.fillRect(x, y, w, h);
    g.fillStyle = shade; g.fillRect(x + w - 6, y, 6, h);
    g.fillStyle = c;
    for (var k = x + 1; k < x + w - 6; k += 8) { g.beginPath(); g.moveTo(k, y); g.lineTo(k + 3.5, y - 7); g.lineTo(k + 7, y); g.fill(); }
    g.fillStyle = 'rgba(45,22,14,.55)';
    for (k = x + 8; k < x + w - 10; k += 6) g.fillRect(k, y + 9, 2, 2);
    for (k = x + 8; k < x + w - 10; k += 6) g.fillRect(k, y + 14, 2, 2);
    if (h > 46) for (k = x + 12; k < x + w - 18; k += 26) { g.fillRect(k, y + 26, 2, 7); g.fillRect(k + 4, y + 26, 2, 7); g.fillRect(k + 8, y + 26, 2, 7); }
    if (w > 46) { g.fillStyle = 'rgba(40,20,14,.75)'; g.fillRect(x + w * 0.45, base - 17, 10, 17); }
  }
  function buildBackground() {
    bg.far = layer(function (g) {
      var r = seeded(1818), x = 6;
      while (x < 1330) {
        var w = 40 + r() * 62, h = 28 + r() * 48;
        house(g, x, 236, w, h, r() < 0.5 ? '#a5705a' : '#9b6853', 'rgba(255,190,140,.16)');
        if (r() < 0.3) house(g, x + w / 2 - 10, 236 - h + 4, 20, 38, '#a87460', 'rgba(255,190,140,.16)');
        x += w + 4 + r() * 24;
      }
    });
    bg.cliff = layer(function (g) {
      var y = function (x) { return 226 + Math.sin(x / 1400 * Math.PI * 6) * 6 + Math.sin(x / 1400 * Math.PI * 22) * 2.5; };
      g.fillStyle = '#8a5642'; g.beginPath(); g.moveTo(0, H);
      for (var x = 0; x <= 1400; x += 10) g.lineTo(x, y(x));
      g.lineTo(1400, H); g.fill();
      var r = seeded(77); g.fillStyle = 'rgba(60,28,20,.22)';
      for (var i = 0; i < 90; i++) { x = r() * 1360; g.fillRect(x, y(x) + 8 + r() * 60, 14 + r() * 26, 2); }
      g.fillStyle = 'rgba(255,205,150,.35)'; for (x = 0; x < 1400; x += 2) g.fillRect(x, y(x), 2, 1.6);
    });
  }

  /* ---------- drawing ---------- */
  function shape(fill, pts, line) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (line !== 0) { ctx.strokeStyle = INK; ctx.lineWidth = line || 2; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function ball(fill, x, y, rx, ry, line, rot) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry === undefined ? rx : ry, rot || 0, 0, 7); ctx.fillStyle = fill; ctx.fill();
    if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke(); }
  }
  function shadow(w) { ball('rgba(20,8,4,.28)', 0, 0, w, 3); }

  function drawSky() {
    var k = S.storm, g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix('#3a2b45', '#7a4a34', k)); g.addColorStop(0.35, mix('#7d4147', '#a4663d', k));
    g.addColorStop(0.62, mix('#cf7f4c', '#b87445', k)); g.addColorStop(1, '#d9985c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ball('rgba(255,214,150,.18)', 468, 128, 52); ball('rgba(255,228,178,.95)', 468, 128, 24);
    ctx.strokeStyle = 'rgba(40,18,30,.12)'; ctx.lineWidth = 3;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      for (var x = 0; x <= W; x += 32) ctx.lineTo(x, 44 + i * 30 + Math.sin(x * 0.012 + i * 1.7 + S.t * 0.05) * 5);
      ctx.stroke();
    }
  }
  function drawTiled(img, off) {
    var x = -(((off % 1400) + 1400) % 1400);
    ctx.drawImage(img, x, 0, 1400, H); if (x + 1400 < W) ctx.drawImage(img, x + 1400, 0, 1400, H);
  }
  function palm(x, base, h, lean) {
    var tx = x + lean * 90, ty = base - h, sw = Math.sin(S.t * 1.2 + x) * 0.05;
    [['#2c1a12', 8], ['#7a5234', 5]].forEach(function (s) {
      ctx.strokeStyle = s[0]; ctx.lineWidth = s[1]; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + lean * 30, base - h / 2, tx, ty); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(44,26,18,.5)'; ctx.lineWidth = 1.4;
    for (var k = 10; k < h - 4; k += 8) { var q = k / h, px = x + lean * 90 * q * q; ctx.beginPath(); ctx.moveTo(px - 2.5, base - k); ctx.lineTo(px + 2.5, base - k - 2); ctx.stroke(); }
    ball('#8c4522', tx - 4, ty + 7, 4); ball('#a5562b', tx + 4, ty + 8, 4);
    [['#22351f', 6], ['#4f7d43', 3.4]].forEach(function (s) {
      ctx.strokeStyle = s[0]; ctx.lineWidth = s[1]; ctx.lineCap = 'round';
      for (var f = 0; f < 9; f++) {
        var an = -Math.PI * (0.02 + f / 8 * 0.96) + sw, c = Math.cos(an), n = Math.sin(an);
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + c * 22, ty + n * 20 - 5, tx + c * 38, ty + n * 8 + 12); ctx.stroke();
      }
    });
  }
  function drawPlat(p, cam) {
    var x = p.x - cam, a = Math.max(0, -x - 40), b = Math.min(p.w, W - x + 40), i;
    if (p.ground) {
      ctx.fillStyle = '#b9814f'; ctx.fillRect(x + a, p.y, b - a, H - p.y);
      ctx.fillStyle = '#e0ab70'; ctx.fillRect(x + a, p.y, b - a, 5);
      ctx.fillStyle = 'rgba(70,34,18,.28)'; ctx.fillRect(x + a, p.y + 5, b - a, 2);
      for (i = Math.floor(a / 26) * 26; i < b - 14; i += 26) ctx.fillRect(x + i, p.y + 18 + ((i * 7) % 30), 14, 2.5);
      ctx.fillStyle = INK; if (p.x > 0) ctx.fillRect(x - 1, p.y, 2, H - p.y); if (p.x + p.w < WORLD) ctx.fillRect(x + p.w - 1, p.y, 2, H - p.y);
    } else {
      for (i = x + 3; i < x + p.w - 8; i += 11) shape('#c58d5c', [i, p.y + 1, i + 5, p.y - 7, i + 10, p.y + 1], 1.4);
      ctx.fillStyle = INK; ctx.fillRect(x - 1.5, p.y - 1.5, p.w + 3, p.h + 3);
      ctx.fillStyle = '#b57b4d'; ctx.fillRect(x, p.y, p.w, p.h);
      ctx.fillStyle = '#dca46b'; ctx.fillRect(x, p.y, p.w, 4);
      ctx.fillStyle = 'rgba(70,34,18,.35)'; for (i = 8; i < p.w - 6; i += 14) ctx.fillRect(x + i, p.y + 9, 6, 2);
    }
  }
  function eyes(x, y) { ball(INK, x, y, 1.7, 2.6); ball(INK, x + 5.6, y, 1.7, 2.6); ctx.fillStyle = '#fff'; ctx.fillRect(x, y - 1.8, 1, 1); ctx.fillRect(x + 5.6, y - 1.8, 1, 1); }

  /* Rashid: white turban, indigo jacket, palm-rib staff, as in the game's key art. */
  function drawRashid(x, y, face, p) {
    if (p && p.inv > 0 && Math.floor(p.inv * 18) % 2) return;
    var step = p && p.on ? Math.sin(p.anim) * 3 : 0, atk = p ? p.atk : 0, air = p && !p.on ? 2 : 0;
    ctx.save(); ctx.translate(x, y); shadow(12); ctx.translate(0, -air); ctx.scale(face, 1);
    ball('#5b3a26', -4 + step, -1.5, 4.6, 2.4, 1.4); ball('#5b3a26', 5 - step, -1.5, 4.6, 2.4, 1.4);
    shape('#eee3cd', [-7, -20, 7, -20, 11, -3, -11, -3], 2);
    shape('#cdbfa4', [3, -19, 7, -20, 11, -3, 5, -3], 0);
    shape('#2b3a6b', [-7, -31, 7, -31, 8, -18, -8, -18], 2);
    ctx.fillStyle = '#a9793f'; ctx.fillRect(-7.5, -20, 15, 3);
    if (!atk) { ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(8, -26); ctx.lineTo(15, -3); ctx.stroke(); ctx.strokeStyle = '#b98a4a'; ctx.lineWidth = 2.6; ctx.stroke(); }
    shape('#eee3cd', [-7, -42, -13, -36, -15 - step, -26, -10, -28], 1.6);
    ball('#a9693f', 1, -38, 9.5, 9, 2);
    ball('#f4ecdb', -0.5, -44.5, 10.5, 5.6, 2, -0.08);
    ctx.strokeStyle = 'rgba(120,100,70,.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-8, -45); ctx.quadraticCurveTo(0, -42, 9, -45.5); ctx.stroke();
    eyes(2.4, -37.5);
    if (atk > 0) {
      var a = -1.7 + (1 - atk / 0.22) * 2.7, c = Math.cos(a), n = Math.sin(a);
      ctx.fillStyle = 'rgba(255,232,180,.35)'; ctx.beginPath(); ctx.moveTo(3, -25); ctx.arc(3, -25, 31, -1.7, a); ctx.fill();
      ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(3 + c * 6, -25 + n * 6); ctx.lineTo(3 + c * 31, -25 + n * 31); ctx.stroke(); ctx.strokeStyle = '#b98a4a'; ctx.lineWidth = 2.6; ctx.stroke();
      ball('#a9693f', 3 + c * 8, -25 + n * 8, 3.4, 3.4, 1.4);
    } else ball('#a9693f', 9, -23, 3.4, 3.4, 1.4);
    ctx.restore();
  }
  /* Noura: dark headscarf, teal sash. */
  function drawNoura(x, y, face) {
    ctx.save(); ctx.translate(x, y); shadow(12); ctx.scale(face, 1);
    ball('#5b3a26', -4, -1.5, 4.6, 2.4, 1.4); ball('#5b3a26', 5, -1.5, 4.6, 2.4, 1.4);
    shape('#eee3cd', [-7, -20, 7, -20, 11, -3, -11, -3], 2);
    shape('#221c35', [-7, -32, 7, -32, 8, -18, -9, -18], 2);
    ctx.fillStyle = '#2f8a8c'; ctx.fillRect(-8, -21, 16, 4);
    ball('#221c35', -0.5, -39, 11.5, 11.5, 2); ball('#a9693f', 2.5, -37.5, 7.4, 7.6, 1.4); eyes(1.6, -37);
    ball('#a9693f', 10, -25, 3.4, 3.4, 1.4); ctx.restore();
  }
  /* The Ustad: an old builder made of clay and memory. */
  function drawUstad(x, y) {
    var glow = 0.5 + Math.sin(S.t * 2) * 0.12;
    ctx.save(); ctx.translate(x, y); shadow(13);
    ball('rgba(255,210,140,' + glow * 0.28 + ')', 0, -26, 30, 34);
    shape('#a06a42', [-8, -30, 8, -30, 12, -2, -12, -2], 2);
    ctx.fillStyle = 'rgba(60,30,16,.4)'; [[-5, -22], [3, -16], [-2, -9], [6, -24]].forEach(function (c) { ctx.fillRect(c[0], c[1], 1.8, 6); });
    ctx.fillStyle = '#d9b679'; ctx.fillRect(-9, -18, 18, 3);
    ball('#b67c50', 0, -38, 9.5, 9.5, 2); ball('#e9ddc6', 0, -45, 10.5, 5, 2);
    shape('#e9ddc6', [-6, -34, 6, -34, 0, -25], 1.6); eyes(-3, -38);
    shape('#8f9196', [12, -22, 22, -19, 13, -14], 1.6);
    ctx.fillStyle = '#ffe1a0'; ctx.font = '700 11px "Noto Kufi Arabic", sans-serif'; ctx.textAlign = 'center';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 4 * scale; ctx.fillText(T.USTAD, 0, -58 + Math.sin(S.t * 3) * 1.5); ctx.restore();
  }
  function drawFoe(e, cam) {
    var x = e.x - cam, y = e.y + Math.sin(S.t * 3 + e.t) * 4;
    if (x < -40 || x > W + 40) return;
    for (var i = 0; i < 8; i++) { var a = S.t * 4 + i * 0.8, r = 9 + Math.sin(S.t * 5 + i) * 2.5; ball('rgba(' + (e.hit > 0 ? '240,210,170,' : '120,84,66,') + (0.3 + i * 0.05) + ')', x + Math.cos(a) * 7, y + Math.sin(a) * 5, r); }
    ball('#2a1a16', x, y, 9, 8); ball('#ffcf7a', x - 3.4 + e.dir * 2, y - 1, 1.9, 2.6); ball('#ffcf7a', x + 3.4 + e.dir * 2, y - 1, 1.9, 2.6);
  }
  function drawBoss(b, cam) {
    if (b.dead && b.fade <= 0) return;
    var x = b.x - cam; if (x < -120 || x > W + 120) return;
    var tele = b.state === 'tele', lit = b.flash > 0, clay = lit ? '#ffe9c4' : '#8a5836', clay2 = lit ? '#ffe9c4' : '#9d6841', k;
    ctx.save(); ctx.translate(x + (tele && !CALM ? Math.sin(S.t * 60) * 1.5 : 0), b.y); if (b.dead) ctx.globalAlpha = clamp(b.fade, 0, 1);
    shadow(40);
    for (k = 0; k < 10; k++) { var a = S.t * 1.5 + k; ball('rgba(120,78,58,.16)', Math.cos(a) * 32, -55 + Math.sin(a * 1.3) * 30, 18); }
    var arm = b.state === 'slam' ? 1.2 : tele ? -1.1 : Math.sin(S.t * 2) * 0.2;
    [-1, 1].forEach(function (s) {
      var hx = s * (24 + Math.cos(arm) * 36), hy = -68 + Math.sin(arm) * 36;
      ctx.lineCap = 'round'; ctx.strokeStyle = '#22351f'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(s * 22, -68); ctx.lineTo(hx, hy); ctx.stroke(); ctx.strokeStyle = '#5a8a4b'; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = '#22351f'; ctx.lineWidth = 2; for (var q = 0.35; q < 1; q += 0.2) { var lx = s * 22 + (hx - s * 22) * q, ly = -68 + (hy + 68) * q; ctx.beginPath(); ctx.moveTo(lx, ly - 7); ctx.lineTo(lx + s * 5, ly + 7); ctx.stroke(); }
    });
    shape(clay, [-24, -82, 24, -82, 31, 0, -31, 0], 3);
    ctx.fillStyle = 'rgba(50,24,12,.4)'; for (k = 0; k < 6; k++) ctx.fillRect(-20 + k * 7, -70 + ((k * 17) % 46), 3, 11);
    ctx.fillStyle = 'rgba(45,22,14,.75)'; ctx.fillRect(-7, -26, 14, 26);
    for (k = -17; k < 14; k += 11.4) shape(clay2, [k, -104, k + 5.6, -115, k + 11.2, -104], 2);
    shape(clay2, [-18, -105, 18, -105, 18, -80, -18, -80], 3);
    ball(tele ? '#ffd36b' : '#f1d79a', -7, -93, 3.6, 4.4, 1.6); ball(tele ? '#ffd36b' : '#f1d79a', 7, -93, 3.6, 4.4, 1.6);
    if (tele) { ctx.strokeStyle = 'rgba(255,211,107,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -52, 62 + Math.sin(S.t * 20) * 3, 0, 7); ctx.stroke(); }
    ctx.restore();
    b.waves.forEach(function (w) {
      var wx = w.x - cam; ctx.beginPath(); ctx.moveTo(wx - 15, GROUND); ctx.quadraticCurveTo(wx, GROUND - 44, wx + 15, GROUND); ctx.fillStyle = '#d79a5e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ball('rgba(255,226,172,.7)', wx, GROUND - 9, 5, 6);
    });
  }
  function drawDate(d, cam) { var x = d.x - cam, y = d.y + Math.sin(S.t * 3 + d.x) * 2; ball('rgba(255,210,150,.22)', x, y, 11); ball('#8a3d1a', x, y, 5, 7.4, 1.6, 0.3); ball('rgba(255,220,170,.8)', x - 1.6, y - 2.6, 1.1, 2); }
  function drawMem(m, cam) {
    var x = m.x - cam, y = m.y; if (x < -60 || x > W + 60) return;
    if (m.well) {
      ctx.lineCap = 'butt'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x - 15, y - 14); ctx.lineTo(x - 11, y - 52); ctx.moveTo(x + 15, y - 14); ctx.lineTo(x + 11, y - 52); ctx.stroke(); ctx.strokeStyle = '#8a5d38'; ctx.lineWidth = 3; ctx.stroke();
      shape('#8a5d38', [x - 18, y - 55, x + 18, y - 55, x + 18, y - 50, x - 18, y - 50], 1.6); ball('#a9764a', x, y - 47, 6, 6, 2);
      ctx.strokeStyle = '#e5cf9c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 41); ctx.lineTo(x, y - 24); ctx.stroke(); shape('#6d4427', [x - 5, y - 26, x + 5, y - 26, x + 3, y - 17, x - 3, y - 17], 1.4);
      shape('#b98055', [x - 22, y - 16, x + 22, y - 16, x + 24, y, x - 24, y], 2);
    }
    if (m.got) return;
    var cy = y - (m.well ? 78 : 58), r = 13 + Math.sin(S.t * 4) * 2.5;
    ball('rgba(255,226,160,.2)', x, cy, r + 9); ctx.strokeStyle = 'rgba(255,226,160,.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.stroke(); ball('#fff1cf', x, cy, 4);
    ctx.fillStyle = '#ffe9bd'; for (var i = 0; i < 5; i++) { var a = S.t * 2 + i * 1.3; ctx.fillRect(x + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * 1.4, 2, 2); }
  }
  function drawHearth(h, cam) {
    var x = h.x - cam, y = h.y, i; if (x < -70 || x > W + 70) return;
    ball('rgba(255,180,80,.16)', x, y - 14, 44 + Math.sin(S.t * 7) * 2);
    [-14, -7, 0, 7, 14].forEach(function (k) { ball('#6e6259', x + k, y - 3, 5, 3.6, 1.6); });
    for (i = 0; i < 6; i++) { var f = 13 + Math.sin(S.t * 12 + i) * 5; ctx.fillStyle = i % 2 ? '#ff9c3a' : '#ffd977'; ctx.beginPath(); ctx.moveTo(x - 11 + i * 4, y - 5); ctx.lineTo(x - 8.5 + i * 4, y - 5 - f); ctx.lineTo(x - 6 + i * 4, y - 5); ctx.fill(); }
    shape('#d0a94f', [x + 24, y, x + 38, y, x + 34, y - 11, x + 36, y - 17, x + 26, y - 17, x + 28, y - 11], 1.8);
    shape('#d0a94f', [x + 27, y - 17, x + 31, y - 24, x + 35, y - 17], 1.6); shape('#d0a94f', [x + 26, y - 13, x + 16, y - 18, x + 26, y - 8], 1.4);
  }
  function drawWorkshop() {
    var i;
    ctx.fillStyle = '#5d3b2a'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(30,14,8,.35)';
    for (var r = 0; r < 7; r++) for (i = -1; i < 9; i++) ctx.fillRect(i * 84 + (r % 2) * 42, 20 + r * 42, 80, 2);
    var g = ctx.createLinearGradient(440, 60, 520, 190); g.addColorStop(0, '#ffd9a0'); g.addColorStop(1, '#c9743f');
    ctx.fillStyle = INK; ctx.fillRect(446, 66, 108, 98); ctx.fillStyle = g; ctx.fillRect(451, 71, 98, 88); ctx.fillStyle = INK; ctx.fillRect(498, 71, 4, 88);
    ctx.fillStyle = 'rgba(255,205,140,.10)'; ctx.beginPath(); ctx.moveTo(451, 71); ctx.lineTo(549, 71); ctx.lineTo(420, GROUND); ctx.lineTo(210, GROUND); ctx.fill();
    ctx.fillStyle = INK; ctx.fillRect(58, 118, 150, 6); [[72, 26, '#a9764a'], [98, 34, '#c58d5c'], [128, 20, '#8a5836'], [156, 30, '#b57b4d'], [182, 18, '#d0a94f']].forEach(function (p) { shape(p[2], [p[0] + 3, 117, p[0] + 13, 117, p[0] + 17, 117 - p[1] * 0.6, p[0] + 11, 117 - p[1], p[0] + 5, 117 - p[1], p[0] - 1, 117 - p[1] * 0.6], 2); });
    ctx.fillStyle = '#3f281c'; ctx.fillRect(0, GROUND, W, H - GROUND); ctx.fillStyle = '#7a4f34'; ctx.fillRect(0, GROUND, W, 4);
    [[272, 256], [402, 256]].forEach(function (l) { shape('#5b3a26', [l[0], l[1], l[0] + 9, l[1], l[0] + 9, GROUND, l[0], GROUND], 2); });
    shape('#7a5234', [258, 248, 426, 248, 426, 257, 258, 257], 2);
    shape('#6e4a24', [276, 224, 408, 224, 408, 248, 276, 248], 2.4);
    var c = ['#b3322c', '#2f7f82', '#e0ad43', '#f3eee0']; for (i = 0; i < 10; i++) shape(c[i % 4], [280 + i * 12.6, 244, 286 + i * 12.6, 228, 291 + i * 12.6, 244], 1.2);
    var touchGlow = S.pro.phase >= 1 ? clamp(S.pro.t / 1.2, 0, 1) : 0;
    if (touchGlow) ball('rgba(255,236,190,' + touchGlow * 0.45 + ')', 342, 236, 60 + touchGlow * 120, 34 + touchGlow * 80);
    drawRashid(214, GROUND, 1, null); if (S.pro.phase < 1 || S.pro.t < 1) drawNoura(446, GROUND, -1);
  }

  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.globalAlpha = 1;
    var L = S.L, cam = S.cam, intro = S.mode === 'prologue';
    if (intro) drawWorkshop();
    else {
      drawSky(); drawTiled(bg.far, cam * 0.12); drawTiled(bg.cliff, cam * 0.2);
      ctx.fillStyle = 'rgba(222,150,96,.28)'; ctx.fillRect(0, 214, W, 90);
      ctx.globalAlpha = 0.6; L.palms.forEach(function (p) { var x = p.x - cam * 0.55; if (x > -60 && x < W + 60) palm(x, GROUND + 6, p.h * 0.75, p.lean); }); ctx.globalAlpha = 1;
      L.palms.forEach(function (p) { if (!p.near) return; var x = p.x - cam; if (x > -60 && x < W + 60) palm(x, GROUND + 2, p.h, p.lean); });
      var pit = ctx.createLinearGradient(0, GROUND, 0, H); pit.addColorStop(0, '#4a2a20'); pit.addColorStop(1, INK); ctx.fillStyle = pit; ctx.fillRect(0, GROUND, W, H - GROUND);
      L.plats.forEach(function (p) { if (p.x - cam < W + 4 && p.x + p.w - cam > -4) drawPlat(p, cam); });
      drawHearth(L.hearth, cam); L.mems.forEach(function (m) { drawMem(m, cam); });
      if (Math.abs(L.ustad.x - cam - W / 2) < W) drawUstad(L.ustad.x - cam, L.ustad.y);
      L.dates.forEach(function (d) { if (!d.got && Math.abs(d.x - cam - W / 2) < W) drawDate(d, cam); });
      L.foes.forEach(function (e) { if (!e.dead) drawFoe(e, cam); });
      drawBoss(L.boss, cam); drawRashid(S.p.x - cam, S.p.y, S.p.face, S.p);
      S.parts.forEach(function (q) { ctx.globalAlpha = clamp(q.l, 0, 1); ctx.fillStyle = q.c; ctx.fillRect(q.x - cam, q.y, 3, 3); }); ctx.globalAlpha = 1;
      // The Afa drains the wadi of colour. Each memory, and the Warden's rest, brings some back.
      if (S.grey > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = S.grey; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    }
    ctx.fillStyle = 'rgba(236,190,132,' + (0.22 + S.storm * 0.5) + ')'; S.dust.forEach(function (d) { ctx.fillRect(d.x, d.y, d.s * (1 + S.storm * 6), d.s); });
    if (S.storm > 0) { ctx.fillStyle = 'rgba(176,114,68,' + S.storm * 0.7 + ')'; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- interface ---------- */
  function say(seq, done) { S.dialog = { seq: seq, i: 0, j: 0, done: done }; renderDialog(); }
  function renderDialog() {
    var d = S && S.dialog; show(ui.dlg, !!d); if (!d) return;
    var s = d.seq[d.i]; ui.who.textContent = T[s[0]]; ui.txt.textContent = T[s[1]][d.j];
  }
  function advance() {
    var d = S && S.dialog; if (!d || S.paused) return;
    d.j++; if (d.j >= T[d.seq[d.i][1]].length) { d.i++; d.j = 0; }
    if (d.i >= d.seq.length) { S.dialog = null; hold(); show(ui.dlg, false); if (d.done) d.done(); } else renderDialog();
  }
  // Whatever key closed a box must be released before it can act in the world again.
  function hold() { var p = S.p; p.jheld = p.aheld = p.iheld = p.dheld = true; }
  function openMemory(m) {
    m.got = true; S.memories++; S.memOpen = m.id; SFX.play('memory'); renderMemory();
  }
  function renderMemory() {
    show(ui.mem, !!(S && S.memOpen)); if (!S || !S.memOpen) return;
    var M = T[S.memOpen];
    ui.mem.innerHTML = '<div class="paper"><span class="kick">' + esc(T.MEM_NEW) + '</span><h2>' + esc(M.t) + '</h2>' + M.l.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '<small>' + esc(M.f) + '</small><button type="button" class="btn">' + esc(T.MEM_CLOSE) + '</button></div>';
    var b = ui.mem.querySelector('button'); b.onclick = closeMemory; b.focus({ preventScroll: true });
  }
  function closeMemory() { S.memOpen = null; show(ui.mem, false); hold(); focusStage(); }
  function toast(key, sec) { S.toast = { key: key, t: sec || 2.6 }; ui.toast.textContent = T[key]; show(ui.toast, true); }
  function bigTitle(key, sub) {
    S.title = { key: key, sub: sub, t: 3.2 }; renderTitle(); ui.title.classList.remove('go'); void ui.title.offsetWidth; ui.title.classList.add('go');
  }
  function renderTitle() { var t = S && S.title; show(ui.title, !!t); if (t) ui.title.innerHTML = '<b>' + esc(T[t.key]) + '</b>' + (t.sub ? '<span>' + esc(T[t.sub]) + '</span>' : ''); }
  function hud() {
    var p = S.p, key = [p.hp, S.dates, S.memories, lang].join(); if (key === S.hudKey) return; S.hudKey = key;
    var h = ''; for (var i = 0; i < p.max; i++) h += '<i class="' + (i < p.hp ? 'on' : '') + '"></i>';
    ui.hp.innerHTML = h; ui.dates.innerHTML = esc(T.DATES) + ' <b>' + S.dates + '</b>'; ui.mems.innerHTML = esc(T.MEMS) + ' <b>' + S.memories + '/2</b>';
  }
  function renderEnd() {
    show(ui.end, !!S && S.mode === 'end'); if (!S || S.mode !== 'end') return;
    ui.end.innerHTML = '<div class="paper"><span class="kick">' + esc(T.END_KICK) + '</span><h2>' + esc(T.END) + '</h2><p>' + esc(T.END_SUM(S.dates, S.memories)) + '</p><p class="more">' + esc(T.END_MORE) + '</p><div class="row"><button type="button" class="btn">' + esc(T.REPLAY) + '</button><a class="btn ghost" href="https://www.tiktok.com/@darna.studios" target="_blank" rel="noopener">' + esc(T.TIKTOK) + '</a></div></div>';
    ui.end.querySelector('button').onclick = newGame;
  }
  function setLang(l) {
    lang = STR[l] ? l : 'ar'; T = STR[lang]; try { localStorage.setItem('turaif-lang', lang); } catch (e) { /* storage can be off */ }
    document.documentElement.lang = lang; document.documentElement.dir = T.dir;
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = T[el.dataset.t]; });
    document.querySelectorAll('[data-a]').forEach(function (el) { el.setAttribute('aria-label', T[el.dataset.a]); el.title = T[el.dataset.a]; });
    if (!S) return;
    S.hudKey = ''; renderDialog(); renderMemory(); renderTitle(); renderEnd();
    ui.card.textContent = T.CARD_TODAY; ui.fade.textContent = T.PRO_FALL; if (S.toast) ui.toast.textContent = T[S.toast.key];
  }
  function focusStage() { root.focus({ preventScroll: true }); }

  /* ---------- run ---------- */
  function newGame() {
    S = {
      mode: 'prologue', L: buildLevel(), t: 0, cam: 0, storm: 0, grey: 0.62, dates: 0, memories: 0, check: 120, timers: [], parts: [], dust: [], pro: { phase: 0, t: 0 }, paused: false, dialog: null, memOpen: null, hinted: false,
      p: { x: 120, y: GROUND, vx: 0, vy: 0, face: 1, on: true, hp: 5, max: 5, anim: 0, inv: 0, atk: 0, atkCd: 0, dash: 0, dashCd: 0, coy: 0, jb: 0 }
    };
    var n = CALM ? 30 : 90; for (var i = 0; i < n; i++) S.dust.push({ x: R() * W, y: R() * H, v: 30 + R() * 80, s: 1 + R() * 1.6 });
    [ui.menu, ui.end, ui.hud, ui.mem, ui.dlg, ui.pause, ui.toast, ui.title, ui.prompt, ui.boss, ui.fade].forEach(function (e) { show(e, false); });
    ui.fade.classList.remove('on'); ui.card.textContent = T.CARD_TODAY; show(ui.card, true); show(ui.skip, true); hold(); focusStage();
    after(2.2, function () {
      show(ui.card, false);
      say([['RASHID', 'PRO_R_1'], ['NOURA', 'PRO_N_1'], ['RASHID', 'PRO_R_2']], function () { S.pro.phase = 1; S.pro.t = 0; SFX.play('slam'); });
    });
  }
  function startStage() {
    S.mode = 'play'; S.storm = 0; S.timers = []; S.dialog = null; hold();
    [ui.card, ui.dlg, ui.skip].forEach(function (e) { show(e, false); });
    ui.fade.classList.remove('on'); after(0.8, function () { show(ui.fade, false); });
    show(ui.hud, true); bigTitle('STAGE', 'STAGE_SUB'); after(3.3, function () { toast(TOUCH ? 'HINT_MOVE_T' : 'HINT_MOVE', 4); }); focusStage();
  }
  function setPaused(v) {
    if (!S || S.mode === 'end' || S.paused === v) return;
    S.paused = v; show(ui.pause, v); keys = {}; touch = {}; if (v) { SFX.suspend(); ui.pause.querySelector('button').focus({ preventScroll: true }); } else { SFX.start(); hold(); focusStage(); }
  }

  function solid(x, y, w, h) { var P = S.L.plats; for (var i = 0; i < P.length; i++) { var p = P[i]; if (x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y) return p; } return null; }
  function burst(x, y, c, n) { for (var i = 0; i < n; i++) S.parts.push({ x: x, y: y, vx: (R() - 0.5) * 240, vy: -R() * 220, l: 0.6 + R() * 0.4, c: c }); }
  function hurt(fromX) {
    var p = S.p; if (S.mode !== 'play' || p.inv > 0 || p.dash > 0) return;
    p.hp--; p.inv = 1.1; p.stun = 0.24; p.vx = (p.x < fromX ? -1 : 1) * 220; p.vy = -260; p.on = false; burst(p.x, p.y - 20, '#c8473a', 8); SFX.play('hurt');
    if (p.hp <= 0) die();
  }
  function die() {
    S.mode = 'dead'; toast('DEATH', 1.8);
    after(1.4, function () {
      var p = S.p, b = S.L.boss; p.hp = p.max; p.x = S.check; p.y = GROUND; p.vx = p.vy = p.atk = p.dash = 0; p.inv = 1.5; p.stun = 0;
      if (b.awake && !b.dead) { b.hp = b.max; b.awake = false; b.x = 4050; b.state = 'idle'; b.t = 1.6; b.waves = []; show(ui.boss, false); }
      S.mode = 'play';
    });
  }

  function update(dt) {
    var s = S; if (s.paused) return;
    s.t += dt; runTimers(dt); if (S !== s) return;
    if (s.toast && (s.toast.t -= dt) <= 0) { s.toast = null; show(ui.toast, false); }
    if (s.title && (s.title.t -= dt) <= 0) { s.title = null; show(ui.title, false); }
    if (s.mode === 'prologue' && s.pro.phase === 1) {
      s.pro.t += dt; s.storm = Math.min(1, s.pro.t / 2.2);
      if (s.pro.t > 2.4) { s.pro.phase = 2; ui.fade.textContent = T.PRO_FALL; show(ui.fade, true); void ui.fade.offsetWidth; ui.fade.classList.add('on'); after(2.6, startStage); }
    }
    s.dust.forEach(function (d) { d.x -= d.v * dt * (0.4 + s.storm * 3); d.y += Math.sin(s.t + d.x) * 12 * dt; if (d.x < -8) { d.x = W + 5; d.y = R() * H; } });
    s.parts = s.parts.filter(function (q) { q.l -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 600 * dt; return q.l > 0; });
    var b = s.L.boss, want = b.dead ? 0 : 0.62 - s.memories * 0.18; s.grey += (want - s.grey) * Math.min(1, dt * 0.8);
    if (b.dead && b.fade > 0) b.fade -= dt * 0.5; if (b.flash > 0) b.flash -= dt;
    if (s.mode !== 'play' || s.dialog || s.memOpen) { show(ui.prompt, false); return; }
    play(dt);
  }

  function play(dt) {
    var p = S.p, L = S.L, b = L.boss, c, pw = 14, ph = 44;
    var left = keys.ArrowLeft || keys.KeyA || touch.l || pad.l, right = keys.ArrowRight || keys.KeyD || touch.r || pad.r;
    var jump = !!(keys.Space || keys.ArrowUp || keys.KeyW || touch.j || pad.j), hit = !!(keys.KeyJ || keys.KeyX || touch.a || pad.a);
    var dash = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyK || touch.d || pad.d), use = !!(keys.KeyE || keys.ArrowDown || touch.i || pad.i);
    if (p.dash > 0) { p.dash -= dt; p.vx = p.face * 430; p.vy = 0; }
    else if (p.stun > 0) { p.stun -= dt; } // thrown back: a moment without steering, clear of what hit you
    else { var tv = (right ? 1 : 0) - (left ? 1 : 0); if (tv) p.face = tv; p.vx += (tv * 175 - p.vx) * Math.min(1, dt * (p.on ? 14 : 6)); }
    if (dash && !p.dheld && p.dashCd <= 0 && p.dash <= 0) { p.dash = 0.17; p.dashCd = 0.65; burst(p.x, p.y - 14, '#e5c07a', 5); SFX.play('dash'); }
    p.dheld = dash; p.dashCd -= dt;
    p.coy = p.on ? 0.1 : p.coy - dt; if (jump && !p.jheld) { p.jb = 0.12; p.cut = true; } p.jheld = jump; p.jb -= dt;
    if (p.jb > 0 && p.coy > 0) { p.vy = -520; p.on = false; p.coy = 0; p.jb = 0; SFX.play('jump'); }
    if (!jump && p.cut && p.vy < -200) p.vy = -200;
    if (p.dash <= 0) p.vy = Math.min(900, p.vy + 1450 * dt);
    p.x += p.vx * dt; c = solid(p.x - pw / 2, p.y - ph, pw, ph - 2); if (c) { p.x = p.vx > 0 ? c.x - pw / 2 : c.x + c.w + pw / 2; p.vx = 0; }
    p.x = clamp(p.x, b.awake && !b.dead ? L.arena.x0 + 10 : 20, WORLD - 20);
    p.y += p.vy * dt; p.on = false; c = solid(p.x - pw / 2, p.y - ph, pw, ph); if (c) { if (p.vy > 0) { p.y = c.y; p.on = true; } else p.y = c.y + c.h + ph; p.vy = 0; }
    if (p.y > H + 60) { p.inv = p.dash = 0; hurt(p.x); if (S.mode !== 'play') return; p.x = S.check; p.y = GROUND; p.vx = p.vy = 0; p.on = true; }
    // Solid ground after a gap becomes the new return point, so a fall never costs the whole walk.
    if (p.on && p.y === GROUND && !b.awake) L.plats.forEach(function (g) { if (g.ground && p.x > g.x + 30 && p.x < g.x + g.w && g.x + 40 > S.check) S.check = g.x + 40; });
    p.anim += Math.abs(p.vx) * dt * 0.1; p.inv -= dt; p.atkCd -= dt; if (p.atk > 0) p.atk -= dt;
    if (hit && !p.aheld && p.atkCd <= 0) { p.atk = 0.22; p.atkCd = 0.32; p.landed = false; SFX.play('swing'); } p.aheld = hit;
    if (p.atk > 0 && !p.landed) strike(p, L, b);
    L.foes.forEach(function (e) {
      if (e.dead) return; e.hit -= dt; e.x += e.dir * 55 * dt; if (e.x < e.a) { e.x = e.a; e.dir = 1; } if (e.x > e.b) { e.x = e.b; e.dir = -1; }
      if (Math.abs(e.x - p.x) < 18 && Math.abs(e.y - (p.y - 22)) < 26) hurt(e.x);
    });
    L.dates.forEach(function (d) { if (!d.got && Math.abs(d.x - p.x) < 16 && Math.abs(d.y - (p.y - 22)) < 28) { d.got = true; S.dates++; if (p.hp < p.max) p.hp++; burst(d.x, d.y, '#ffd296', 6); SFX.play('date'); } });
    if (S.mode !== 'play') return;
    interact(use, p, L); if (S.dialog || S.memOpen) return;
    if (!b.awake && !b.dead && p.x > L.arena.x0 + 60) { b.awake = true; S.check = L.arena.x0 - 60; bigTitle('BOSS'); show(ui.boss, true); }
    if (b.awake && !b.dead) { bossAI(b, p, dt); ui.bossBar.style.width = b.hp / b.max * 100 + '%'; }
    var target = p.x - W * 0.42; if (b.awake && !b.dead) target = Math.max(target, L.arena.x0 - 20);
    S.cam = clamp(S.cam + (target - S.cam) * Math.min(1, dt * 6), 0, WORLD - W);
  }
  function strike(p, L, b) {
    var hx = p.x + p.face * 18, hy = p.y - 28;
    L.foes.forEach(function (e) {
      if (e.dead || p.landed || Math.abs(e.x - hx) >= 28 || Math.abs(e.y - hy) >= 30) return;
      e.hp--; e.hit = 0.25; e.x += p.face * 18; p.landed = true; burst(e.x, e.y, '#b9875c', 7); SFX.play('hit'); if (e.hp <= 0) { e.dead = true; burst(e.x, e.y, '#ffe1a0', 14); }
    });
    if (b.awake && !b.dead && !p.landed && Math.abs(b.x - hx) < 46 && hy > b.y - 110) { b.hp--; b.flash = 0.12; p.landed = true; burst(hx, hy, '#ffe6aa', 6); SFX.play('hit'); if (b.hp <= 0) bossDown(b); }
  }
  function interact(use, p, L) {
    var near = null; if (Math.abs(L.ustad.x - p.x) < 40) near = 'ustad'; else if (Math.abs(L.hearth.x - p.x) < 40) near = 'hearth'; else L.mems.forEach(function (m) { if (!m.got && Math.abs(m.x - p.x) < 34) near = m; });
    show(ui.prompt, !!near); if (near) { var k = near === 'ustad' ? T.P_TALK : near === 'hearth' ? T.P_REST : T.P_MEM; if (ui.prompt.dataset.k !== k) { ui.prompt.dataset.k = k; ui.prompt.innerHTML = esc(k) + ' <kbd>E</kbd>'; } }
    if (near && use && !p.iheld) {
      if (near === 'ustad') say(L.ustad.talked++ ? [['USTAD', 'USTAD_AGAIN']] : [['USTAD', 'USTAD_1'], ['USTAD', 'USTAD_2'], ['USTAD', 'USTAD_3']], function () { if (!S.hinted) { S.hinted = true; toast(TOUCH ? 'HINT_FIGHT_T' : 'HINT_FIGHT', 5); } });
      else if (near === 'hearth') {
        p.hp = p.max; S.check = Math.max(S.check, L.hearth.x); burst(L.hearth.x, GROUND - 20, '#ffbe5a', 12); SFX.play('rest');
        if (L.hearth.used) toast('RESTED'); else { L.hearth.used = true; say([['USTAD', 'USTAD_REST']], function () { toast('RESTED', 3.4); }); }
      } else openMemory(near);
    }
    p.iheld = use;
  }
  function bossAI(b, p, dt) {
    b.t -= dt; var d = p.x - b.x; if (b.state !== 'charge') b.dir = d > 0 ? 1 : -1;
    if (b.state === 'idle') { b.x += b.dir * 60 * dt; if (b.t <= 0) { b.state = Math.abs(d) < 160 ? 'tele' : 'charge'; b.t = b.state === 'tele' ? 0.65 : 0.5; } }
    else if (b.state === 'tele') { if (b.t <= 0) { b.state = 'slam'; b.t = 0.35; b.waves.push({ x: b.x - 44, v: -240 }, { x: b.x + 44, v: 240 }); burst(b.x, GROUND - 6, '#d79a5e', 16); SFX.play('slam'); } }
    else if (b.state === 'slam') { if (b.t <= 0) { b.state = 'idle'; b.t = 1 + R() * 0.6; } }
    else { b.x += b.dir * 260 * dt; if (b.t <= 0) { b.state = 'idle'; b.t = 0.9; } }
    b.x = clamp(b.x, S.L.arena.x0 + 40, S.L.arena.x1 - 40);
    b.waves = b.waves.filter(function (w) { w.x += w.v * dt; if (Math.abs(w.x - p.x) < 14 && p.y > GROUND - 22) hurt(w.x); return w.x > S.L.arena.x0 && w.x < S.L.arena.x1; });
    if (Math.abs(b.x - p.x) < 32 && p.y > b.y - 100) hurt(b.x);
  }
  function bossDown(b) {
    b.dead = true; b.fade = 1; b.waves = []; burst(b.x, b.y - 50, '#ffe1a0', 40); show(ui.boss, false); bigTitle('BOSS_DOWN'); SFX.play('down');
    after(1.8, function () { say([['USTAD', 'USTAD_AFTER']], function () { S.mode = 'end'; show(ui.hud, false); renderEnd(); }); });
  }

  /* ---------- input ---------- */
  var GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter'];
  addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !S || S.mode === 'end') return;
    var onButton = e.target && e.target.closest && e.target.closest('button, a');
    if (onButton && (e.code === 'Enter' || e.code === 'Space')) return;
    if (GAME_KEYS.indexOf(e.code) > -1) e.preventDefault();
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { if (S.memOpen) closeMemory(); else setPaused(!S.paused); return; }
    if (S.paused) return;
    var go = e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE';
    if (S.dialog) { if (go && !e.repeat) advance(); keys[e.code] = true; return; }
    if (S.memOpen) { if (go && !e.repeat) closeMemory(); keys[e.code] = true; return; }
    keys[e.code] = true;
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; });
  addEventListener('blur', function () { keys = {}; touch = {}; });
  document.addEventListener('visibilitychange', function () { if (document.hidden) setPaused(true); });
  ui.dlg.addEventListener('click', advance);
  root.querySelectorAll('.touch button').forEach(function (b) {
    var k = b.dataset.k;
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (S && S.dialog && 'jai'.indexOf(k) > -1) { advance(); return; } touch[k] = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { b.addEventListener(n, function () { touch[k] = false; }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  function readPad() {
    var g = navigator.getGamepads && Array.prototype.filter.call(navigator.getGamepads(), Boolean)[0]; if (!g) { pad = {}; return; }
    var b = function (i) { return !!(g.buttons[i] && g.buttons[i].pressed); }, x = g.axes[0] || 0, was = pad;
    pad = { l: x < -0.35 || b(14), r: x > 0.35 || b(15), j: b(0), a: b(2), d: b(1) || b(7), i: b(3), s: b(9) };
    if (pad.s && !was.s && S) setPaused(!S.paused);
    if (!S || S.paused) return;
    if ((pad.j && !was.j) || (pad.i && !was.i)) { if (S.dialog) { advance(); hold(); } else if (S.memOpen) closeMemory(); }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-do]'); if (!b) return;
    var act = b.dataset.do;
    if (act === 'start') { SFX.start(); newGame(); }
    if (act === 'lang') setLang(lang === 'ar' ? 'en' : 'ar');
    if (act === 'pause' && S) setPaused(!S.paused);
    if (act === 'resume') setPaused(false);
    if (act === 'restart') { SFX.start(); newGame(); }
    if (act === 'skip' && S && S.mode === 'prologue') startStage();
    if (act === 'sound') { SFX.start(); b.classList.toggle('off', !SFX.toggle()); }
    if (act === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(function () {}); }
  });

  /* ---------- frame ---------- */
  function resize() {
    var w = root.clientWidth || W, k = clamp(Math.round(w * (window.devicePixelRatio || 1) / W * 4) / 4, 1, 3);
    if (k !== scale || !bg.far) { scale = k; cv.width = W * k; cv.height = H * k; buildBackground(); }
  }
  function step(dt) { readPad(); update(dt); if (S.mode === 'play' || S.mode === 'dead') hud(); }
  function frame(t) { now = t; var dt = Math.min(0.033, (t - last) / 1000 || 0); last = t; if (S) { step(dt); render(); } requestAnimationFrame(frame); }

  var saved = null; try { saved = localStorage.getItem('turaif-lang'); } catch (e) { /* storage can be off */ }
  setLang(saved || (/^ar/i.test(navigator.language || 'ar') ? 'ar' : 'en'));
  resize(); addEventListener('resize', resize); requestAnimationFrame(frame);
  if (window.TURAIF_TEST) window.TURAIF_TEST({ step: step, render: render, state: function () { return S; }, canvas: cv, setLang: setLang });
})();

/* Torchbound — drag the light, burn the ghosts, oil is your life. */
'use strict';
(() => {
const $ = s => document.querySelector(s);
const stage = $('#stage'), cv = $('#c'), ctx = cv.getContext('2d'), ui = $('#ui');
const TEST = /[?&]test/.test(location.search);

// ---------- assets ----------
const IMG = {}, SND = {};
const imgList = ['bg1.jpg','bg2.jpg','bg3.jpg','village.jpg','village_lit.jpg','logo0.webp','hand0.webp','hand1.webp'];
['hero','wisp','wraith','brute','twin','hound'].forEach(n => { for (let i = 0; i < 4; i++) imgList.push(n + i + '.webp'); });
['boss1','boss2','boss3'].forEach(n => { for (let i = 0; i < 3; i++) imgList.push(n + i + '.webp'); });
for (let i = 0; i < 16; i++) imgList.push('items' + i + '.webp');
for (let i = 0; i < 10; i++) imgList.push('ui1' + i + '.webp');
for (let i = 0; i < 7; i++) imgList.push('ui2' + i + '.webp');
const sndList = ['burn0','burn1','burn2','hit','oil','bell','roar','music_crypt','music_village'];

let AC = null, master = null, musicNode = null, musicName = '', muted = false;
function loadAll(done) {
  let n = 0; const total = imgList.length;
  const tick = () => { n++; $('#lp').textContent = Math.round(n / total * 100); if (n === total) done(); };
  imgList.forEach(f => { const im = new Image(); im.onload = tick; im.onerror = () => { console.warn('missing', f); tick(); }; im.src = 'a/' + f; IMG[f.replace(/\.\w+$/, '')] = im; });
}
function initAudio() {
  if (AC) return;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
  sndList.forEach(n => fetch('a/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(buf => { SND[n] = buf; if (n === wantMusic) playMusic(n); }).catch(() => {}));
}
function sfx(n, vol = 1, rate = 1) {
  if (!AC || !SND[n] || muted || TEST) return;
  const s = AC.createBufferSource(); s.buffer = SND[n]; s.playbackRate.value = rate;
  const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}
let wantMusic = '';
function playMusic(n) {
  wantMusic = n;
  if (!AC || !SND[n] || musicName === n) return;
  if (musicNode) { const old = musicNode; old.g.gain.linearRampToValueAtTime(0, AC.currentTime + 0.8); setTimeout(() => { try { old.s.stop(); } catch (e) {} }, 900); }
  const s = AC.createBufferSource(); s.buffer = SND[n]; s.loop = true;
  const g = AC.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(muted ? 0 : 0.42, AC.currentTime + 1.2);
  s.connect(g); g.connect(master); s.start(); musicNode = { s, g }; musicName = n;
}

// ---------- save ----------
const SAVE_KEY = 'torchbound_v1';
const DEF = { embers: 0, up: { watch: 0, forge: 0, chandler: 0, library: 0, shrine: 0, inn: 0 }, beacon: false, cleared: 0, best: [0, 0, 0], seen: {}, tut: false, daily: { date: '', best: 0 }, runs: 0 };
let S = load();
function load() { try { const o = JSON.parse(localStorage.getItem(SAVE_KEY)); if (o) return Object.assign(JSON.parse(JSON.stringify(DEF)), o, { up: Object.assign({}, DEF.up, o.up) }); } catch (e) {} return JSON.parse(JSON.stringify(DEF)); }
function save() { if (!TEST) try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

// ---------- data ----------
const TYPES = {
  wisp:   { name: 'Wisp',        pips: 1, speed: 93, h: 118,  eye: '120,255,255', info: '1 flame. Steals 1 oil if it reaches you.' },
  wraith: { name: 'Wraith',      pips: 3, speed: 72, h: 172, eye: '120,255,255', info: '3 flames. Steals 3 oil if it reaches you.' },
  twin:   { name: 'Twin Shade',  pips: 2, speed: 82, h: 142, eye: '200,150,255', info: '2 flames. Splits into 2 Wisps when it burns.' },
  hound:  { name: 'Grave Hound', pips: 2, speed: 180, h: 96, w: 1.45, eye: '150,255,150', info: '2 flames. Very fast, almost invisible in the dark.' },
  brute:  { name: 'Ghost Knight',pips: 5, speed: 50, h: 212, eye: '120,255,255', info: '5 flames. Slow. Drops an oil flask.' },
  boss1:  { name: 'Bone Matriarch', pips: 36, speed: 24, h: 360, eye: '120,255,255', boss: 1, info: 'Calls 3 Wisps every 6 s.' },
  boss2:  { name: 'Drowned Abbot',  pips: 44, speed: 24, h: 350, eye: '120,255,230', boss: 2, info: 'Censer smoke shrinks your light for 3 s.' },
  boss3:  { name: 'Ash King',       pips: 52, speed: 26, h: 370, eye: '230,230,230', boss: 3, info: 'Puts out braziers and calls Hounds.' },
};
const RELICS = [
  { id: 'lens',   ic: 4,  name: 'Wide Lens',     d: 'Light circle +15% bigger.' },
  { id: 'wick',   ic: 5,  name: 'Hot Wick',      d: 'Light burns flames 25% faster.' },
  { id: 'burst',  ic: 6,  name: 'Ember Burst',   d: 'Burst ring +40% wider.' },
  { id: 'chain',  ic: 7,  name: 'Chain Spark',   d: 'Bursts take 2 flames instead of 1.', max: 1 },
  { id: 'salt',   ic: 8,  name: 'Holy Salt',     d: 'A ghost entering the light loses 1 flame at once.', max: 1 },
  { id: 'ward',   ic: 9,  name: 'Iron Ward',     d: 'Blocks the first theft each chamber.' },
  { id: 'sun',    ic: 10, name: 'Sun Shard',     d: 'Every 15 kills: a flash takes 1 flame from every ghost.' },
  { id: 'moth',   ic: 11, name: 'Moth Lure',     d: 'Ghosts in the light move at 30% speed (not 55%).', max: 1 },
  { id: 'halo',   ic: 12, name: 'Hearth Halo',   d: 'The glow around you burns ghosts too.', max: 1 },
  { id: 'ash',    ic: 13, name: 'Ash Ring',      d: 'Your light leaves burning ash for 1 s.', max: 1 },
  { id: 'bell',   ic: 14, name: 'Bell of Dread', d: 'All ghosts move 12% slower.' },
  { id: 'vial',   ic: 15, name: 'Spare Wick',    d: '+3 max oil and refill 3.' },
  { id: 'flask',  ic: 0,  name: 'Oil Flask',     d: 'Refill 5 oil now.', heal: 1 },
  { id: 'tithe',  ic: 1,  name: 'Ember Tithe',   d: '+30% embers this run.' },
];
const BLD = {
  watch:    { name: 'Watchtower', ic: 4,  r: [1024, 910, 1268, 1300], eff: l => `Light circle +${l * 8}%`, step: '+8% light circle' },
  forge:    { name: 'Forge',      ic: 1,  r: [65, 748, 488, 1121],    eff: l => `Burn speed +${l * 12}%`, step: '+12% burn speed' },
  chandler: { name: 'Chandler',   ic: 0,  r: [650, 764, 1024, 1089],  eff: l => `Max oil ${10 + l * 2}`, step: '+2 max oil' },
  library:  { name: 'Library',    ic: 14, r: [309, 1089, 780, 1463],  eff: l => `${l} relic reroll${l === 1 ? '' : 's'} per run`, step: '+1 reroll per run' },
  shrine:   { name: 'Shrine',     ic: 10, r: [49, 1365, 488, 1804],   eff: l => l ? `Revive once at ${40 + l * 10}% oil` : 'No revive', step: l => l ? '+10% revive oil' : 'Revive once per run' },
  inn:      { name: 'Inn',        ic: 12, r: [699, 1365, 1251, 1885], eff: l => `Embers +${l * 15}%`, step: '+15% embers' },
};
const BEACON = { r: [423, 195, 975, 764], cost: 2500 };
const OILBOX = [0.115, 0.28, 0.77, 0.42];
const upCost = l => Math.round(30 * Math.pow(l + 1, 1.75));
const MAXUP = 5;
const CRYPTS = [
  { name: 'Bone Catacombs', bg: 'bg1', boss: 'boss1' },
  { name: 'Drowned Crypt',  bg: 'bg2', boss: 'boss2' },
  { name: 'Ashen Nave',     bg: 'bg3', boss: 'boss3' },
];
const ROMAN = ['I', 'II', 'III'];

// ---------- canvas ----------
let W = 540, H = 960, SC = 1, DPR = 1;
function resize() {
  const r = stage.getBoundingClientRect();
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = 540; H = Math.max(860, Math.min(1180, 540 * r.height / r.width));
  cv.width = Math.round(r.width * DPR); cv.height = Math.round(r.height * DPR);
  SC = cv.width / W;
  mask.width = cv.width; mask.height = cv.height;
}
const mask = document.createElement('canvas'), mctx = mask.getContext('2d');
window.addEventListener('resize', resize);

// ---------- rng ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- state ----------
let screen = 'load';
let R = null; // current run
let G = null; // current chamber
let time = 0, shake = 0, slow = 1, slowT = 0;
const P = { x: 270, y: 520, tx: 270, ty: 520, down: false };
const HERO = { x: 270, y: 800 };

function newRun(crypt, daily) {
  const u = S.up;
  R = {
    crypt, daily: !!daily, chamber: 0, relics: {}, maxOil: 10 + u.chandler * 2, oil: 10 + u.chandler * 2,
    embers: 0, kills: 0, rerolls: u.library, revive: u.shrine > 0 ? 1 : 0,
    seed: daily ? dateSeed() : 1000 + crypt * 97,
  };
  S.runs++; save();
  nextChamber();
}
function dateSeed() { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
function todayStr() { const d = new Date(); return d.toISOString().slice(0, 10); }
function rel(id) { return R ? (R.relics[id] || 0) : 0; }
function radiusBase() { return 125 * (1 + S.up.watch * 0.08) * (1 + rel('lens') * 0.15); }
function burnRate() { return 1.25 * (1 + S.up.forge * 0.12) * (1 + rel('wick') * 0.25); }
function emberMult() { return (1 + S.up.inn * 0.15) * (1 + rel('tithe') * 0.3); }

function chamberPlan(k, c, daily) {
  // deterministic list of spawns: {t, type, x, y}
  const rnd = mulberry(R.seed * 31 + c * 7 + k * 1000);
  const spawns = [];
  const isBoss = !daily && c === 8;
  let budget = daily ? 14 + c * 7 : 12 + c * 6 + k * 21;
  let pool;
  if (daily) pool = ['wisp', 'wraith', 'twin', 'hound', 'brute'].slice(0, Math.min(5, 2 + Math.floor(c / 2)));
  else if (k === 0) pool = c < 2 ? ['wisp'] : c < 5 ? ['wisp', 'wraith'] : ['wisp', 'wraith', 'brute'];
  else if (k === 1) pool = c < 3 ? ['wisp', 'wraith', 'twin'] : ['wisp', 'wraith', 'twin', 'hound', 'brute'];
  else pool = ['wisp', 'wraith', 'twin', 'hound', 'brute'];
  if (isBoss) budget = 16 + k * 10;
  const waves = isBoss ? 2 : 3;
  let t = isBoss ? 3 : 1.2;
  for (let w = 0; w < waves; w++) {
    let b = Math.round(budget / waves);
    while (b > 0) {
      let ty = pool[Math.floor(rnd() * pool.length)];
      if (TYPES[ty].pips > b) ty = 'wisp';
      b -= TYPES[ty].pips;
      const side = rnd();
      let x, y;
      if (side < 0.5) { x = 40 + rnd() * (W - 80); y = -60; }
      else if (side < 0.75) { x = -50; y = 60 + rnd() * H * 0.62; }
      else { x = W + 50; y = 60 + rnd() * H * 0.62; }
      spawns.push({ t, type: ty, x, y, wave: w });
      t += 0.35 + rnd() * 0.5;
    }
    t += 2.5;
  }
  if (isBoss) spawns.push({ t: 0.5, type: CRYPTS[k].boss, x: W / 2, y: -140, wave: 0 });
  spawns.sort((a, b) => a.t - b.t);
  const braziers = (c % 3 === 2 || isBoss) ? [{ x: W * 0.2, y: H * 0.46, lit: 0, prog: 0 }, { x: W * 0.8, y: H * 0.46, lit: 0, prog: 0 }] : [];
  return { spawns, braziers, isBoss };
}

function nextChamber() {
  R.chamber++;
  const k = R.daily ? (R.chamber - 1) % 3 : R.crypt;
  const tut = !S.tut && !R.daily && R.crypt === 0 && R.chamber === 1;
  const plan = tut ? tutorialPlan() : chamberPlan(k, R.chamber, R.daily);
  G = {
    k, bg: CRYPTS[k].bg, spawns: plan.spawns, braziers: plan.braziers, isBoss: plan.isBoss,
    t: 0, ghosts: [], fx: [], bursts: [], items: [], floats: [], ash: [], pending: [],
    combo: 0, comboT: 0, comboShow: null, ward: rel('ward'), smoke: 0, killsSun: 0,
    tut, tutStep: 0, demo: tut, done: false, clearT: 0, intro: null,
  };
  P.x = P.tx = W / 2; P.y = P.ty = H * 0.55;
  HERO.x = W / 2; HERO.y = H - 60; HERO.hurt = 0;
  screen = 'play'; showHUD();
  playMusic('music_crypt');
}

function tutorialPlan() {
  return { spawns: [], braziers: [], isBoss: false };
}
function tutStep(n) {
  G.tutStep = n;
  if (n === 1) { S.seen.wisp = 1; G.ghosts.push(makeGhost('wisp', W / 2, H * 0.46)); G.ghosts[0].frozen = true; banner('DRAG TO MOVE THE LIGHT', 'Burn the ghost: each flame above it burns off in the light'); }
  if (n === 2) { [[-55, 0], [0, -45], [55, 0]].forEach(o => G.ghosts.push(makeGhost('wisp', W / 2 + o[0], H * 0.4 + o[1]))); banner('BURSTS CHAIN', 'A ghost that burns bursts: -1 flame to every ghost in the ring'); }
  if (n === 3) { if (!S.seen.wraith && !TEST) { S.seen.wraith = 1; save(); introCard('wraith'); } G.ghosts.push(makeGhost('wraith', W / 2, -80)); G.ghosts.push(makeGhost('wisp', -40, H * 0.32)); G.ghosts.push(makeGhost('wisp', W + 40, H * 0.36)); banner('OIL IS YOUR LIFE', 'A ghost that reaches you steals oil = its flames left'); }
  if (n === 4) { G.spawns = chamberPlan(0, 1, false).spawns.map(s => (s.t += G.t + 1.5, s)); banner('HOLD THE CRYPT', 'Less oil = smaller light'); }
}
let bannerObj = null;
function banner(a, b, dur = 4.2) { bannerObj = { a, b, t: 0, dur }; }

function makeGhost(type, x, y) {
  const T = TYPES[type];
  return { type, T, x, y, pips: T.pips, max: T.pips, heat: 0, inLight: false, lit: false, salted: false, flash: 0, ph: Math.random() * 6.28, dead: 0, boss: T.boss || 0, act: 4 + Math.random() * 2, pose: 0, poseT: 0, kb: 0, zig: Math.random() * 6.28, steal: 0 };
}

// ---------- input ----------
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
const FINGER_OFF = 78;
cv.addEventListener('pointerdown', e => {
  initAudio();
  if (screen !== 'play' || G.intro) return;
  const p = toLogical(e); P.down = true; P.tx = p.x; P.ty = p.y - FINGER_OFF;
  if (G.demo) { G.demo = false; }
  if (G.tut && G.tutStep === 1) { G.ghosts.forEach(g => g.frozen = false); }
});
window.addEventListener('pointermove', e => { if (!P.down || screen !== 'play') return; const p = toLogical(e); P.tx = p.x; P.ty = p.y - FINGER_OFF; });
window.addEventListener('pointerup', () => { P.down = false; });
window.addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') toggleMute(); if (e.key === 'Escape' && screen === 'play') pause(); });
function toggleMute() { muted = !muted; if (musicNode) musicNode.g.gain.value = muted ? 0 : 0.42; }

// ---------- update ----------
function update(dt) {
  time += dt;
  if (screen !== 'play' || !G) return;
  if (G.intro) return;
  if (slowT > 0) { slowT -= dt; slow = 0.35; } else slow = 1;
  dt *= slow;
  G.t += dt;
  if (bannerObj) { bannerObj.t += dt; if (bannerObj.t > bannerObj.dur) bannerObj = null; }

  // tutorial driver
  if (G.tut) {
    if (G.tutStep === 0) tutStep(1);
    else if (G.ghosts.length === 0 && G.pending.length === 0) {
      if (G.tutStep < 4) tutStep(G.tutStep + 1);
    }
  }
  // demo hand drives the light
  if (G.demo) {
    const g = G.ghosts[0];
    const cyc = (G.t % 3.2) / 3.2;
    const k = cyc < 0.15 ? 0 : cyc < 0.65 ? ease((cyc - 0.15) / 0.5) : cyc < 0.85 ? 1 : 1 - (cyc - 0.85) / 0.15;
    const sx = W / 2, sy = H * 0.66;
    P.tx = sx; P.ty = sy + ((g ? g.y : H * 0.3) - sy) * k;
    G.demoK = k;
  }

  // light follow
  const f = 1 - Math.exp(-dt * (P.down ? 28 : 12));
  P.x += (P.tx - P.x) * f; P.y += (P.ty - P.y) * f;
  P.x = clamp(P.x, 0, W); P.y = clamp(P.y, 40, H - 60);

  // spawns
  while (G.spawns.length && G.spawns[0].t <= G.t) {
    const s = G.spawns.shift();
    const g = makeGhost(s.type, s.x, s.y);
    G.ghosts.push(g);
    if (!S.seen[s.type] && !TEST) { S.seen[s.type] = 1; save(); introCard(s.type); }
    if (g.boss) { sfx('roar', 0.9); shake = 14; banner(TYPES[s.type].name.toUpperCase(), TYPES[s.type].info, 3.2); }
  }
  // pending chain hits
  for (let i = G.pending.length - 1; i >= 0; i--) {
    const p = G.pending[i]; p.t -= dt;
    if (p.t <= 0) { G.pending.splice(i, 1); if (G.ghosts.includes(p.g) && !p.g.dead) hitPip(p.g, p.n, true); }
  }

  const rad = lightRadius();
  const rate = burnRate();
  const slowLit = rel('moth') ? 0.3 : 0.55;
  const bell = Math.pow(0.88, rel('bell'));
  let anyLit = false;
  for (const g of G.ghosts) {
    if (g.dead) { g.dead += dt; continue; }
    g.ph += dt * 3; g.flash = Math.max(0, g.flash - dt * 4); g.poseT -= dt;
    const dx = HERO.x - g.x, dy = HERO.y - 50 - g.y, d = Math.hypot(dx, dy) || 1;
    const dl = Math.hypot(P.x - g.x, (P.y - (g.y - g.T.h * 0.2)) / 0.8);
    g.inLight = dl < rad + g.T.h * 0.15;
    // brazier light
    let bz = 0;
    for (const b of G.braziers) if (b.lit && Math.hypot(b.x - g.x, b.y - g.y) < 86) bz = 1;
    const halo = rel('halo') && d < 140;
    let ashHit = 0;
    for (const a of G.ash) if (Math.hypot(a.x - g.x, a.y - g.y) < a.r) ashHit = 1;
    if (G.demo) g.inLight = false;
    g.lit = g.inLight || bz || halo || ashHit;
    if (g.inLight) anyLit = true;
    if (g.inLight && rel('salt') && !g.salted) { g.salted = true; hitPip(g, 1); if (g.dead) continue; }
    if (g.lit) {
      const r = (g.inLight ? rate : 0) + (bz ? 1 : 0) + (halo ? 1 : 0) + (ashHit && !g.inLight ? 1 : 0);
      g.heat += r * dt;
      while (g.heat >= 1 && !g.dead) { g.heat -= 1; hitPip(g, 1); }
      if (g.dead) continue;
    } else g.heat = Math.max(0, g.heat - dt * 0.5);
    if (g.frozen) continue;
    // move
    let sp = g.T.speed * bell * (g.inLight ? slowLit : 1);
    if (g.boss) {
      bossAI(g, dt, d);
      if (d < 200) sp = 0;
    }
    if (g.kb > 0) { g.kb -= dt; g.x -= dx / d * 160 * dt; g.y -= dy / d * 160 * dt; continue; }
    let mx = dx / d, my = dy / d;
    if (g.type === 'hound') { g.zig += dt * 3.2; const z = Math.sin(g.zig) * 0.75; const ox = -my * z, oy = mx * z; mx += ox; my += oy; const m = Math.hypot(mx, my); mx /= m; my /= m; }
    g.x += mx * sp * dt; g.y += my * sp * dt;
    g.face = mx;
    // reach hero
    if (!g.boss && d < 70) theft(g, g.pips, true);
    if (g.boss && d < 210) { g.steal += dt; if (g.steal > 1.2) { g.steal = 0; theft(g, 1, false); g.kb = 0.5; g.pose = 1; g.poseT = 0.6; } }
  }
  G.ghosts = G.ghosts.filter(g => !(g.dead && g.dead > 0.7) && !g.gone);

  // burn sound loop-ish
  if (anyLit && Math.random() < dt * 5) sfx('burn' + (Math.random() * 3 | 0), 0.16, 0.9 + Math.random() * 0.3);

  if (Math.random() < dt * 30) { const a = Math.random() * 6.28, r = lightRadius() * 0.9; G.fx.push({ x: P.x + Math.cos(a) * r, y: P.y + Math.sin(a) * r * 0.8, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 50, t: 0, life: 0.6 + Math.random() * 0.6, sz: 1.5 + Math.random() * 2 }); }
  // braziers
  for (const b of G.braziers) {
    if (b.lit) continue;
    if (Math.hypot(P.x - b.x, P.y - b.y) < rad * 0.8) { b.prog += dt; if (b.prog >= 1) { b.lit = 1; sfx('oil', 0.6, 0.8); floatText(b.x, b.y - 60, 'LIT!', '#ffb050', 30); burstFx(b.x, b.y - 20, 60); } }
    else b.prog = Math.max(0, b.prog - dt);
  }
  // ash trail
  if (rel('ash')) { G.ashT = (G.ashT || 0) - dt; if (G.ashT <= 0) { G.ashT = 0.12; G.ash.push({ x: P.x, y: P.y, r: rad * 0.55, t: 1 }); } }
  G.ash.forEach(a => a.t -= dt); G.ash = G.ash.filter(a => a.t > 0);
  G.smoke = Math.max(0, G.smoke - dt);

  // items
  for (const it of G.items) {
    it.t += dt;
    if (it.fly) { const k = Math.min(1, it.fly += dt * 2.2); it.x += (HERO.x - it.x) * k * 0.3; it.y += (HERO.y - 70 - it.y) * k * 0.3; if (k >= 1 || Math.hypot(HERO.x - it.x, HERO.y - 70 - it.y) < 20) { it.gone = 1; addOil(it.v, '+' + it.v + ' OIL'); sfx('oil', 0.7); } }
    else if (Math.hypot(P.x - it.x, P.y - it.y) < rad) it.fly = 0.01;
    else if (it.t > 12) it.gone = 1;
  }
  G.items = G.items.filter(i => !i.gone);

  // combo
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  if (G.comboShow) { G.comboShow.t += dt; if (G.comboShow.t > 1.4) G.comboShow = null; }

  // fx
  G.fx.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 30 * dt; p.vx *= 0.98; });
  G.fx = G.fx.filter(p => p.t < p.life);
  G.bursts.forEach(b => b.t += dt); G.bursts = G.bursts.filter(b => b.t < 0.5);
  G.floats.forEach(f => f.t += dt); G.floats = G.floats.filter(f => f.t < 1.3);
  HERO.hurt = Math.max(0, HERO.hurt - dt);
  shake = Math.max(0, shake - dt * 30);

  // chamber end
  if (!G.done && !G.tut && G.spawns.length === 0 && G.ghosts.length === 0 && G.pending.length === 0 && G.t > 1) chamberClear();
  if (G.tut && G.tutStep === 4 && G.spawns.length === 0 && G.ghosts.length === 0 && !G.done) { S.tut = true; save(); chamberClear(); }
  if (G.done) { G.clearT += dt / slow; if (G.clearT > 1.6 && screen === 'play') afterClear(); }
}
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function lightRadius() { return radiusBase() * (0.55 + 0.45 * clamp(R.oil / R.maxOil, 0, 1)) * (G.smoke > 0 ? 0.65 : 1); }

function bossAI(g, dt, d) {
  g.act -= dt;
  if (g.act > 0) return;
  g.pose = 1; g.poseT = 0.9;
  if (g.boss === 1) { g.act = 6; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.9; G.ghosts.push(makeGhost('wisp', g.x + Math.cos(a) * 110, g.y + Math.sin(a) * 60 + 40)); } sfx('roar', 0.5, 1.3); floatText(g.x, g.y - 160, 'SCREAM!', '#9ff', 30); }
  if (g.boss === 2) { g.act = 7; G.smoke = 3; for (let i = 0; i < 2; i++) G.ghosts.push(makeGhost('wisp', g.x + (i ? 90 : -90), g.y + 30)); sfx('roar', 0.5, 0.8); floatText(P.x, P.y - 40, 'SMOKE: LIGHT -35%', '#9fe', 26); }
  if (g.boss === 3) { g.act = 6.5; let any = 0; G.braziers.forEach(b => { if (b.lit) any = 1; b.lit = 0; b.prog = 0; }); for (let i = 0; i < 2; i++) G.ghosts.push(makeGhost('hound', g.x + (i ? 100 : -100), g.y + 20)); sfx('roar', 0.6, 0.7); floatText(g.x, g.y - 170, any ? 'BRAZIERS OUT!' : 'HOUNDS!', '#eee', 30); }
}

function hitPip(g, n, chain) {
  if (g.dead) return;
  g.pips -= n; g.flash = 1;
  if (g.boss) floatText(g.x + (Math.random() - 0.5) * 60, g.y - g.T.h * 0.6, '-' + n, '#ffb050', 22);
  for (let i = 0; i < 4; i++) G.fx.push(ember(g.x, g.y - g.T.h * 0.4, 70));
  if (g.pips <= 0) die(g);
}
function die(g) {
  g.dead = 0.001; g.pips = 0;
  R.kills++; G.killsSun++;
  const gain = Math.max(1, Math.round(g.max * emberMult()));
  R.embers += gain;
  for (let i = 0; i < Math.min(5, 1 + g.max); i++) G.fx.push(Object.assign(ember(g.x, g.y - g.T.h * 0.4, 180), { home: 1, life: 0.9 + Math.random() * 0.3 }));
  for (let i = 0; i < 18; i++) G.fx.push(ember(g.x, g.y - g.T.h * 0.4, 200));
  sfx('burn' + (Math.random() * 3 | 0), 0.55, 0.85 + Math.random() * 0.3);
  // burst ring chain
  const br = (g.boss ? 150 : 74) * (1 + rel('burst') * 0.4);
  G.bursts.push({ x: g.x, y: g.y - g.T.h * 0.3, r: br, t: 0 });
  const n = rel('chain') ? 2 : 1;
  for (const o of G.ghosts) if (o !== g && !o.dead && Math.hypot(o.x - g.x, (o.y - g.y)) < br + o.T.h * 0.2) G.pending.push({ g: o, n, t: 0.12 });
  // combo
  G.combo++; G.comboT = 1.2;
  if (G.combo >= 3) {
    const c = G.combo;
    const word = c >= 12 ? 'DAWNBREAK!' : c >= 8 ? 'SANCTIFIED!' : c >= 5 ? 'INFERNO!' : 'PURGE!';
    G.comboShow = { n: c, word, t: 0 };
    if (c === 5 || c === 8 || c === 12) { slowT = 0.35; shake = 8; sfx('bell', 0.35, 1.3); }
  }
  // drops
  if (g.type === 'brute' || (g.type === 'wisp' && Math.random() < 0.06) || g.boss) G.items.push({ x: g.x, y: g.y - 30, t: 0, v: g.boss ? 5 : 2 });
  if (g.type === 'twin') { G.ghosts.push(Object.assign(makeGhost('wisp', g.x - 30, g.y), { kb: 0.25 })); G.ghosts.push(Object.assign(makeGhost('wisp', g.x + 30, g.y), { kb: 0.25 })); }
  if (g.boss) { G.ghosts.forEach(o => { if (o !== g && !o.dead) G.pending.push({ g: o, n: 99, t: 0.2 + Math.random() * 0.4 }); }); slowT = 1.2; shake = 20; sfx('roar', 0.8, 1.4); }
  if (rel('sun') && G.killsSun >= 15) { G.killsSun = 0; floatText(W / 2, H * 0.4, 'SUN FLASH!', '#fff2a0', 40); G.flashT = 0.4; G.ghosts.forEach(o => { if (!o.dead && o !== g) G.pending.push({ g: o, n: rel('sun'), t: 0.05 }); }); }
  shake = Math.max(shake, g.max >= 3 ? 6 : 3);
}
function ember(x, y, sp) { const a = Math.random() * 6.28, s = sp * (0.3 + Math.random() * 0.7); return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, life: 0.5 + Math.random() * 0.6, sz: 2 + Math.random() * 3 }; }
function burstFx(x, y, n) { for (let i = 0; i < n; i++) G.fx.push(ember(x, y, 160)); }
function floatText(x, y, s, col, sz) { G.floats.push({ x, y, s, col, sz, t: 0 }); }
function addOil(v, label) { R.oil = Math.min(R.maxOil, R.oil + v); floatText(HERO.x, HERO.y - 250, label, '#ffc24a', 30); }
function theft(g, n, remove) {
  if (remove) { g.gone = 1; }
  if (G.ward > 0) { G.ward--; floatText(HERO.x, HERO.y - 250, 'BLOCKED!', '#ddd', 32); sfx('bell', 0.4, 1.6); return; }
  R.oil -= n; R.lost = (R.lost || 0) + n; HERO.hurt = 0.5; shake = 12;
  floatText(HERO.x, HERO.y - 250, '-' + n + ' OIL', '#ff5a3a', 36);
  sfx('hit', 0.8);
  if (R.oil <= 0) {
    if (R.revive > 0) { R.revive--; R.oil = Math.ceil(R.maxOil * (0.4 + S.up.shrine * 0.1)); floatText(HERO.x, HERO.y - 200, 'SECOND WICK!', '#ffd27a', 38); sfx('bell', 0.7); G.ghosts.forEach(o => { if (!o.boss && !o.dead) o.kb = 0.8; }); slowT = 0.8; }
    else { R.oil = 0; defeat(); }
  }
}
function chamberClear() {
  G.done = true; G.clearT = 0; slowT = 0.6;
  sfx('bell', 0.7);
}
function afterClear() {
  screen = 'between';
  if (!R.daily && R.chamber >= 8) return victory();
  R.oil = Math.min(R.maxOil, R.oil + 3);
  relicPick();
}

// ---------- render ----------
function drawImg(im, x, y, w, h, flip) {
  if (!im || !im.naturalWidth) return;
  if (flip) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w, h); ctx.restore(); }
  else ctx.drawImage(im, x, y, w, h);
}
function cover(im, alpha = 1) {
  if (!im || !im.naturalWidth) return;
  const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
  ctx.globalAlpha = alpha; ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); ctx.globalAlpha = 1;
}
function burnImg(g) { return IMG[(g.boss ? 'boss' + g.boss : g.type) + '2']; }
function ghostSprite(g) {
  const base = g.boss ? 'boss' + g.boss : g.type;
  let pose;
  if (g.boss) pose = g.lit && g.heat > 0.05 ? 2 : (g.poseT > 0 ? 1 : 0);
  else if (g.lit && (g.heat > 0.05 || g.flash > 0)) pose = 2;
  else if (Math.hypot(HERO.x - g.x, HERO.y - g.y) < 120) pose = 3;
  else pose = (Math.sin(g.ph * 0.8) > 0) ? 0 : 1;
  return IMG[base + pose];
}
function drawGhost(g, mode) {
  const im = ghostSprite(g); if (!im || !im.naturalWidth) return;
  const h = g.T.h * (g.dead ? 1 + g.dead * 0.6 : 1), w = h * im.naturalWidth / im.naturalHeight;
  const bob = Math.sin(g.ph) * 5;
  const x = g.x - w / 2, y = g.y - h + bob;
  const flip = g.type === 'hound' ? (g.face || 0) < 0 : false;
  if (mode === 'shadow') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 4, w * 0.3, 10, 0, 0, 7); ctx.fill(); return;
  }
  ctx.globalAlpha = g.dead ? Math.max(0, 1 - g.dead / 0.6) : (mode === 'ghostly' ? (g.type === 'hound' ? 0.1 : 0.24) : 1);
  if (im === burnImg(g) && !g.dead && mode === 'full') {
    // keep the ghost readable: pale body + flames over it
    const base = IMG[(g.boss ? 'boss' + g.boss : g.type) + '0'];
    const bh = g.T.h, bw = bh * base.naturalWidth / base.naturalHeight;
    drawImg(base, g.x - bw / 2, g.y - bh + bob, bw, bh, flip);
    ctx.globalAlpha = 0.6;
  }
  drawImg(im, x, y, w, h, flip);
  if (g.flash > 0 && mode !== 'ghostly' && !g.dead) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = g.flash * 0.6; drawImg(im, x, y, w, h, flip); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1;
}
function render() {
  const cw = cv.width, ch = cv.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
  if (screen === 'home' || screen === 'title' || screen === 'shop' || screen === 'select') return renderHome();
  if (!G) return;
  const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
  ctx.setTransform(SC, 0, 0, SC, sx * SC, sy * SC);
  // lit world
  cover(IMG[G.bg]);
  // braziers
  for (const b of G.braziers) {
    const im = IMG[b.lit ? 'items3' : 'items2'], h = 92, w = h * (im.naturalWidth / im.naturalHeight || 1);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 2, 40, 12, 0, 0, 7); ctx.fill();
    drawImg(im, b.x - w / 2, b.y - h + 10, w, h);
  }
  for (const a of G.ash) { ctx.globalAlpha = a.t * 0.35; ctx.fillStyle = '#ff6a1a'; ctx.beginPath(); ctx.arc(a.x, a.y, a.r * 0.5, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // items
  for (const it of G.items) { const im = IMG.items0, h = 54, w = h * im.naturalWidth / im.naturalHeight; drawImg(im, it.x - w / 2, it.y - h / 2 + Math.sin(it.t * 4) * 4, w, h); }
  // ghosts and hero sorted by y
  const list = G.ghosts.slice().sort((a, b) => a.y - b.y);
  list.forEach(g => drawGhost(g, 'shadow'));
  // hero
  const hp = R.oil <= 0 ? 3 : HERO.hurt > 0 ? 2 : (P.down || G.demo) ? 1 : 0;
  const him = IMG['hero' + hp], hh = 235, hw = hh * him.naturalWidth / him.naturalHeight;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(HERO.x, HERO.y + 2, 70, 18, 0, 0, 7); ctx.fill();
  drawImg(him, HERO.x - hw / 2, HERO.y - hh + 6, hw, hh);
  list.forEach(g => { if (!g.dead) drawGhost(g, 'full'); });

  // darkness mask
  const rad = lightRadius();
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.globalCompositeOperation = 'source-over';
  mctx.clearRect(0, 0, cw, ch);
  mctx.fillStyle = 'rgba(4,7,16,0.72)'; mctx.fillRect(0, 0, cw, ch);
  mctx.setTransform(SC, 0, 0, SC, sx * SC, sy * SC);
  mctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a = 1) => { const gr = mctx.createRadialGradient(x, y, r * 0.55, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); mctx.fillStyle = gr; mctx.beginPath(); mctx.arc(x, y, r, 0, 7); mctx.fill(); };
  const flick = 1 + Math.sin(time * 13) * 0.012 + Math.sin(time * 7.3) * 0.015;
  mctx.save(); mctx.translate(P.x, P.y); mctx.scale(1, 0.8); hole(0, 0, rad * 1.1 * flick); mctx.restore();
  hole(HERO.x, HERO.y - 110, (rel('halo') ? 170 : 130) * flick, 0.9);
  for (const b of G.braziers) if (b.lit) hole(b.x, b.y - 30, 120 * flick, 0.95); else hole(b.x, b.y - 30, 40, 0.35);
  for (const it of G.items) hole(it.x, it.y, 46, 0.7);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(mask, 0, 0);
  ctx.setTransform(SC, 0, 0, SC, sx * SC, sy * SC);
  { const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = vg; ctx.fillRect(-20, -20, W + 40, H + 40); }

  // warm light: beam + pool glow + fiery rim
  ctx.globalCompositeOperation = 'lighter';
  const lx = HERO.x + 40, ly = HERO.y - 205;
  const ang = Math.atan2(P.y - ly, P.x - lx), dist = Math.hypot(P.x - lx, P.y - ly);
  ctx.save(); ctx.translate(lx, ly); ctx.rotate(ang);
  const bg = ctx.createLinearGradient(0, 0, dist, 0); bg.addColorStop(0, 'rgba(255,190,90,0.38)'); bg.addColorStop(1, 'rgba(255,150,60,0.06)');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(dist, -rad * 0.7); ctx.lineTo(dist, rad * 0.7); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(P.x, P.y); ctx.scale(1, 0.8);
  let gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rad * flick);
  gr.addColorStop(0, 'rgba(255,175,85,0.34)'); gr.addColorStop(0.62, 'rgba(255,125,45,0.14)'); gr.addColorStop(0.86, 'rgba(255,120,35,0.42)'); gr.addColorStop(0.93, 'rgba(255,200,110,0.55)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rad * flick, 0, 7); ctx.fill();
  // fiery rim: flickering flame tongues on the edge
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2 + time * 0.4, fl = 0.5 + 0.5 * Math.sin(time * 9 + i * 2.3);
    const rx = Math.cos(a) * rad * 0.9, ry = Math.sin(a) * rad * 0.9, rr = 10 + fl * 12;
    const g2 = ctx.createRadialGradient(rx, ry, 0, rx, ry, rr); g2.addColorStop(0, `rgba(255,190,90,${0.35 + fl * 0.3})`); g2.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 7); ctx.fill();
  }
  ctx.restore();
  gr = ctx.createRadialGradient(lx, ly, 0, lx, ly, 70); gr.addColorStop(0, 'rgba(255,200,110,0.55)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(lx, ly, 70, 0, 7); ctx.fill();
  for (const b of G.braziers) if (b.lit) { gr = ctx.createRadialGradient(b.x, b.y - 40, 0, b.x, b.y - 40, 110); gr.addColorStop(0, 'rgba(255,170,70,0.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y - 40, 110, 0, 7); ctx.fill(); }
  // lit ghosts glow pale-white in the torchlight
  for (const g of list) if (!g.dead && g.lit) { ctx.globalAlpha = 0.3; const im = IMG[(g.boss ? 'boss' + g.boss : g.type) + '0']; const h = g.T.h, w = h * im.naturalWidth / im.naturalHeight; drawImg(im, g.x - w / 2, g.y - h + Math.sin(g.ph) * 5, w, h, g.type === 'hound' && (g.face || 0) < 0); ctx.globalAlpha = 1; }
  // ghosts outside light: ghostly glow so they read in the dark
  for (const g of list) if (!g.dead && !g.lit) { drawGhost(g, 'ghostly'); }
  // eyes glow
  for (const g of list) if (!g.dead && !g.lit) {
    const ey = g.y - g.T.h * (g.type === 'hound' ? 0.55 : 0.8) + Math.sin(g.ph) * 5, ex = g.x + (g.type === 'hound' ? (g.face < 0 ? -1 : 1) * g.T.h * 0.45 : 0);
    gr = ctx.createRadialGradient(ex, ey, 0, ex, ey, 22); gr.addColorStop(0, `rgba(${g.T.eye},0.75)`); gr.addColorStop(1, `rgba(${g.T.eye},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ex, ey, 22, 0, 7); ctx.fill();
  }
  // dying ghosts burn bright
  for (const g of list) if (g.dead) drawGhost(g, 'full');
  // bursts
  for (const b of G.bursts) {
    const k = b.t / 0.5, r = b.r * (0.4 + k * 0.6);
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = 'rgba(255,150,50,0.95)'; ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,160,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.96, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // embers fx
  for (const p of G.fx) {
    let x = p.x, y = p.y;
    if (p.home) { const k = Math.min(1, p.t / p.life); const k2 = k * k; x = p.x + (W - 70 - p.x) * k2; y = p.y + (36 - p.y) * k2; }
    const a = 1 - p.t / p.life;
    ctx.fillStyle = `rgba(255,${140 + (p.sz * 20 | 0)},60,${a})`; ctx.beginPath(); ctx.arc(x, y, p.sz * (p.home ? 1.6 : 1), 0, 7); ctx.fill();
  }
  if (G.flashT > 0) { G.flashT -= 1 / 60; ctx.fillStyle = `rgba(255,240,200,${G.flashT})`; ctx.fillRect(0, 0, W, H); }
  ctx.globalCompositeOperation = 'source-over';
  if (G.smoke > 0) { ctx.fillStyle = `rgba(20,40,40,${Math.min(0.35, G.smoke * 0.2)})`; ctx.fillRect(0, 0, W, H); }

  // brazier progress
  for (const b of G.braziers) if (!b.lit && b.prog > 0) ringProgress(b.x, b.y - 50, 26, b.prog);
  // pips
  for (const g of list) if (!g.dead) drawPips(g);
  // floats
  for (const f of G.floats) {
    const k = f.t / 1.3; ctx.globalAlpha = 1 - k * k;
    txt(f.s, f.x, f.y - k * 50, f.sz * (k < 0.15 ? 0.7 + k * 2 : 1), f.col, 'center');
  }
  ctx.globalAlpha = 1;
  // demo hand
  if (G.demo && G.ghosts[0]) {
    const im = IMG[G.demoK > 0.02 && G.demoK < 0.98 ? 'hand1' : 'hand0'], h = 120, w = h * im.naturalWidth / im.naturalHeight;
    // fingertip at bottom-centre of the sprite ~ (0.62w, 0.98h); finger sits FINGER_OFF under the light
    drawImg(im, P.x - w * 0.6, P.y + FINGER_OFF - h * 0.96, w, h);
  }
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  // combo
  if (G.comboShow) {
    const c = G.comboShow, k = c.t, s = k < 0.12 ? 0.6 + k * 4 : 1, a = k > 1 ? 1 - (k - 1) / 0.4 : 1;
    ctx.globalAlpha = Math.max(0, a);
    const cy = clamp(P.y - lightRadius() * 0.8 - 110, 190, H - 300);
    fireText('x' + c.n, W / 2, cy, 66 * s);
    fireText(c.word, W / 2, cy + 62 * s, 52 * s);
    ctx.globalAlpha = 1;
  }
  drawHUD();
  if (bannerObj) drawBanner();
  if (G.done) { const k = Math.min(1, G.clearT * 2); ctx.globalAlpha = k; fireText('CHAMBER', W / 2, H * 0.42, 54); fireText('CLEARED', W / 2, H * 0.42 + 58, 54); ctx.globalAlpha = 1; }
}
function ringProgress(x, y, r, k) {
  ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffb040'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
}
function drawPips(g) {
  const bob = Math.sin(g.ph) * 5;
  if (g.boss) return;
  const n = g.pips, s = 26, gap = 2, tw = n * s + (n - 1) * gap;
  const x0 = g.x - tw / 2, y0 = g.y - g.T.h - 26 + bob;
  for (let i = 0; i < n; i++) {
    const im = IMG.ui16; const w = s, h = s * im.naturalHeight / im.naturalWidth;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    drawImg(im, x0 + i * (s + gap), y0 - h / 2, w, h); ctx.restore();
  }
  if (g.lit && g.heat > 0) { // progress on the next flame
    const i = n - 1; const cx = x0 + i * (s + gap) + s / 2;
    ctx.strokeStyle = '#fff1c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, y0, s * 0.62, -Math.PI / 2, -Math.PI / 2 + g.heat * Math.PI * 2); ctx.stroke();
  }
}
function txt(s, x, y, size, col, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px Cinzel, Georgia, serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.16); ctx.strokeStyle = 'rgba(10,4,2,0.95)'; ctx.strokeText(s, x, y);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function fireText(s, x, y, size) {
  ctx.font = `900 ${size}px Cinzel, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.save(); ctx.shadowColor = 'rgba(255,90,20,0.9)'; ctx.shadowBlur = size * 0.35;
  ctx.lineWidth = size * 0.14; ctx.strokeStyle = '#2a0800'; ctx.strokeText(s, x, y); ctx.restore();
  const gr = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.45, '#ffb340'); gr.addColorStop(1, '#e2400e');
  ctx.fillStyle = gr; ctx.fillText(s, x, y);
}
function drawHUD() {
  // oil bar
  const bw = 300, bh = bw * 376 / 2138, bx = 8, by = 12;
  const fim = IMG.ui11;
  const k = clamp(R.oil / R.maxOil, 0, 1);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  drawImg(IMG.ui10, bx, by, bw, bh); ctx.restore();
  if (fim.naturalWidth) {
    const ix = bx + bw * OILBOX[0], iy = by + bh * OILBOX[1], iw = bw * OILBOX[2], ih = bh * OILBOX[3];
    const sx0 = fim.naturalWidth * 0.045, sw = fim.naturalWidth * 0.91, sy0 = fim.naturalHeight * 0.30, sh = fim.naturalHeight * 0.40;
    ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw * k, ih); ctx.clip();
    ctx.drawImage(fim, sx0, sy0, sw, sh, ix, iy, iw, ih);
    if (R.oil / R.maxOil < 0.3) { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 8); ctx.fillStyle = '#ff2a10'; ctx.fillRect(ix, iy, iw, ih); ctx.globalAlpha = 1; }
    ctx.restore();
  }
  txt(Math.max(0, Math.ceil(R.oil)) + ' / ' + R.maxOil, bx + bw * 0.52, by + bh * 0.5, 22, '#fff2d0');
  txt('OIL', bx + bw * 0.105, by + bh + 12, 15, '#ffcf8a', 'left');
  // ember counter
  const cw2 = 160, chh = cw2 * 289 / 624, cx = W - cw2 - 8, cy = 8;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  drawImg(IMG.ui13, cx, cy, cw2, chh); ctx.restore();
  const ei = IMG.items1; drawImg(ei, cx + cw2 * 0.05, cy + chh * 0.14, chh * 0.72, chh * 0.72 * ei.naturalHeight / ei.naturalWidth);
  txt(String(R.embers), cx + cw2 * 0.66, cy + chh * 0.5, 24, '#ffe2b0');
  // plaque
  const pw = 250, ph = pw * 313 / 1116, px = W / 2 - pw / 2, py = 70;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  drawImg(IMG.ui12, px, py, pw, ph); ctx.restore();
  const label = R.daily ? `VIGIL · ${R.chamber}` : G.tut ? 'FIRST LIGHT' : `${ROMAN[R.crypt]} · ${G.isBoss ? 'BOSS' : R.chamber + ' / 8'}`;
  txt(label, W / 2, py + ph * 0.5, 22, '#f5dcb0');
  // pause
  drawImg(IMG.ui14, W - 58, 84, 48, 48);
  // boss bar
  const boss = G.ghosts.find(g => g.boss && !g.dead);
  if (boss) {
    const bw2 = 380, bh2 = bw2 * 221 / 2147, bx2 = W / 2 - bw2 / 2, by2 = py + ph + 8;
    const kk = boss.pips / boss.max;
    ctx.fillStyle = '#100808'; ctx.fillRect(bx2 + bw2 * 0.04, by2 + bh2 * 0.3, bw2 * 0.92, bh2 * 0.4);
    ctx.save(); ctx.beginPath(); ctx.rect(bx2, by2, bw2 * (0.04 + 0.92 * kk), bh2); ctx.clip();
    ctx.filter = 'hue-rotate(-25deg) saturate(1.4)'; drawImg(IMG.ui11, bx2, by2, bw2, bh2); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(bx2 + bw2 * (0.04 + 0.92 * kk), by2, bw2, bh2); ctx.clip(); ctx.globalAlpha = 0.9; ctx.filter = 'grayscale(1) brightness(0.45)'; drawImg(IMG.ui11, bx2, by2, bw2, bh2); ctx.restore();
    txt(boss.T.name.toUpperCase() + '  ·  ' + boss.pips + ' FLAMES', W / 2, by2 + bh2 + 14, 16, '#ffd9a0');
  }
}
function drawBanner() {
  const b = bannerObj, k = b.t < 0.3 ? b.t / 0.3 : b.t > b.dur - 0.4 ? (b.dur - b.t) / 0.4 : 1;
  ctx.globalAlpha = k;
  const y = H * 0.2 + 70;
  const gr = ctx.createLinearGradient(0, y - 50, 0, y + 50); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,0.72)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.72)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y - 50, W, 100);
  fireText(b.a, W / 2, y - 14, 30);
  wrapText(b.b, W / 2, y + 22, 18, '#f2e4cc', W - 60);
  ctx.globalAlpha = 1;
}
function wrapText(s, x, y, size, col, maxW) {
  ctx.font = `700 ${size}px Cinzel, Georgia, serif`;
  const words = s.split(' '); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  lines.forEach((l, i) => txt(l, x, y + i * (size + 4), size, col, 'center', 700));
}

// ---------- home (sanctuary) ----------
let villageMask = null;
function renderHome() {
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  const im = IMG.village, lit = IMG.village_lit;
  if (!im.naturalWidth) return;
  const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s, ox = (W - w) / 2, oy = (H - h) / 2;
  ctx.drawImage(im, ox, oy, w, h);
  // restored buildings from the lit painting, soft-edged
  const parts = Object.keys(BLD).map(k => ({ r: BLD[k].r, a: S.up[k] ? 0.55 + S.up[k] * 0.09 : 0 }));
  parts.push({ r: BEACON.r, a: S.beacon ? 1 : 0 });
  if (S.beacon) { ctx.drawImage(lit, ox, oy, w, h); }
  else for (const p of parts) if (p.a > 0) {
    const [x0, y0, x1, y1] = p.r; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) * 0.62, ry = (y1 - y0) * 0.62;
    ctx.save(); ctx.globalAlpha = p.a;
    ctx.beginPath(); ctx.ellipse(ox + cx * s, oy + cy * s, rx * s, ry * s, 0, 0, 7); ctx.clip();
    ctx.drawImage(lit, ox, oy, w, h); ctx.restore();
  }
  // embers drifting
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const t = (time * 0.07 + i * 0.137) % 1; const x = (i * 97.3 % W) + Math.sin(time + i) * 14, y = H * (1 - t); ctx.fillStyle = `rgba(255,150,60,${0.5 * (1 - t)})`; ctx.beginPath(); ctx.arc(x, y, 1.5 + (i % 3), 0, 7); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createLinearGradient(0, H * 0.7, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = vg; ctx.fillRect(0, H * 0.7, W, H * 0.3);
  homeGeom = { s, ox, oy };
}
let homeGeom = { s: 1, ox: 0, oy: 0 };

// ---------- DOM screens ----------
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
function clearUI() { ui.innerHTML = ''; }
function showHUD() {
  clearUI();
  const pb = el(`<div style="position:absolute;right:0;top:${84 / 9.6}%;width:${68 / 5.4}%;aspect-ratio:1;cursor:pointer"></div>`);
  pb.style.top = (84 / H * 100) + '%'; pb.onclick = pause; ui.appendChild(pb);
}
function pause() {
  if (screen !== 'play') return;
  screen = 'paused';
  clearUI();
  const s = el(`<div class="scr on" style="justify-content:center;background:rgba(0,0,0,.55)"><div class="popup"><div class="ttl">PAUSED</div><div class="body" style="justify-content:center;gap:4cqw">
    <div class="txt">Relics this run:</div><div id="rl" style="display:flex;flex-wrap:wrap;gap:1.5cqw;justify-content:center"></div>
    <div class="btn red" id="res" style="width:80%">RESUME</div><div class="btn dark" id="ab" style="width:70%">LEAVE RUN</div><div class="btn dark" id="mu" style="width:70%">${muted ? 'SOUND ON' : 'SOUND OFF'}</div></div></div></div>`);
  ui.appendChild(s);
  const rl = s.querySelector('#rl');
  Object.keys(R.relics).forEach(id => { const r = RELICS.find(x => x.id === id); rl.appendChild(el(`<div style="position:relative;width:11cqw"><img src="a/items${r.ic}.webp" style="width:100%"><span style="position:absolute;right:0;bottom:0;font-weight:900;font-size:3.4cqw;text-shadow:0 2px 0 #000">${R.relics[id]}</span></div>`)); });
  if (!Object.keys(R.relics).length) rl.appendChild(el('<div class="txt" style="opacity:.7">none yet</div>'));
  s.querySelector('#res').onclick = () => { screen = 'play'; showHUD(); };
  s.querySelector('#ab').onclick = () => { defeat(true); };
  s.querySelector('#mu').onclick = () => { toggleMute(); pause.call(null, screen = 'play'); };
}
function introCard(type) {
  const T = TYPES[type];
  G.intro = type;
  const im = T.boss ? `boss${T.boss}0` : type + '0';
  const pips = T.boss ? `<div class="big" style="font-size:6cqw">${T.pips} FLAMES</div>` : '<div style="display:flex;gap:1cqw;justify-content:center">' + Array(T.pips).fill('<img src="a/ui16.webp" style="width:8cqw">').join('') + '</div>';
  const s = el(`<div class="scr on" style="justify-content:center;background:rgba(0,0,0,.6)"><div class="popup" style="width:80%"><div class="ttl">NEW GHOST</div><div class="body" style="justify-content:center;gap:2.5cqw">
    <img src="a/${im}.webp" style="height:36cqw;filter:drop-shadow(0 8px 10px rgba(0,0,0,.8))">
    <div class="big" style="font-size:6.4cqw">${T.name.toUpperCase()}</div>${pips}<div class="txt">${T.info}</div>
    <div class="btn red" style="width:80%">FIGHT</div></div></div></div>`);
  s.querySelector('.btn').onclick = () => { G.intro = null; showHUD(); };
  ui.appendChild(s);
}
function pickRelics() {
  const rnd = mulberry((R.seed + R.chamber * 131 + (R.rerolled || 0) * 7) | 0);
  const pool = RELICS.filter(r => !(r.max && rel(r.id) >= r.max));
  const out = [];
  while (out.length < 3 && pool.length) { const i = Math.floor(rnd() * pool.length); out.push(pool.splice(i, 1)[0]); }
  return out;
}
function relicPick() {
  screen = 'pick'; clearUI();
  const opts = pickRelics();
  const s = el(`<div class="scr on" style="justify-content:center;gap:3cqw;background:radial-gradient(circle at 50% 45%,rgba(60,20,5,.55),rgba(0,0,0,.85))">
    <div class="ribbon">CHOOSE A RELIC</div>
    <div class="txt">Oil refilled +3 · ${R.oil} / ${R.maxOil}</div>
    <div class="cards"></div>
    <div class="btn dark ${R.rerolls > 0 ? '' : 'off'}" id="rr">REROLL (${R.rerolls})</div></div>`);
  const cards = s.querySelector('.cards');
  opts.forEach(r => {
    const c = el(`<div class="card"><img src="a/items${r.ic}.webp"><div class="nm">${r.name}</div><div class="ds">${r.d}</div><div class="st">${rel(r.id) ? 'owned ×' + rel(r.id) : ''}</div></div>`);
    c.onclick = () => { takeRelic(r); sfx('bell', 0.5, 1.2); nextChamber(); };
    cards.appendChild(c);
  });
  s.querySelector('#rr').onclick = () => { if (R.rerolls > 0) { R.rerolls--; R.rerolled = (R.rerolled || 0) + 1; relicPick(); } };
  ui.appendChild(s);
}
function takeRelic(r) {
  if (r.heal) { R.oil = Math.min(R.maxOil, R.oil + 5); return; }
  R.relics[r.id] = (R.relics[r.id] || 0) + 1;
  if (r.id === 'vial') { R.maxOil += 3; R.oil = Math.min(R.maxOil, R.oil + 3); }
}
function bankEmbers() { S.embers += R.embers; save(); }
function victory() {
  screen = 'over'; bankEmbers();
  const first = S.cleared <= R.crypt;
  if (first) S.cleared = R.crypt + 1;
  S.best[R.crypt] = 8; save();
  sfx('bell', 0.8);
  endPopup('CRYPT CLEARED', `${CRYPTS[R.crypt].name} is purified.`, first && R.crypt < 2 ? `New crypt open: ${CRYPTS[R.crypt + 1].name}` : first && R.crypt === 2 ? 'All crypts purified. Light the Beacon in the Sanctuary!' : '');
}
function defeat(left) {
  screen = 'over'; bankEmbers();
  if (R.daily) { if (S.daily.date !== todayStr()) S.daily = { date: todayStr(), best: 0 }; S.daily.best = Math.max(S.daily.best, R.chamber - 1); }
  else S.best[R.crypt] = Math.max(S.best[R.crypt], R.chamber - 1);
  save();
  endPopup(left ? 'RUN ENDED' : 'THE LANTERN DIES', R.daily ? `Vigil: ${R.chamber - 1} chambers held (today's best ${S.daily.best}).` : `You reached chamber ${R.chamber} of ${CRYPTS[R.crypt].name}.`, 'Embers are kept. Spend them in the Sanctuary.');
}
function endPopup(title, line, extra) {
  clearUI();
  const s = el(`<div class="scr on" style="justify-content:center;background:rgba(0,0,0,.6)"><div class="popup"><div class="ttl">${title.length > 14 ? 'RESULT' : title}</div><div class="body" style="justify-content:center;gap:3cqw">
    <div class="big">${title}</div><div class="txt">${line}</div>
    <div style="display:flex;align-items:center;gap:2cqw"><img src="a/items1.webp" style="width:12cqw"><span class="big" style="font-size:9cqw">+${R.embers}</span></div>
    <div class="txt" style="color:#ffcf8a">${extra}</div>
    <div class="btn red" id="hm" style="width:80%">SANCTUARY</div></div></div></div>`);
  s.querySelector('#hm').onclick = goHome;
  ui.appendChild(s);
}
function goHome() {
  screen = 'home'; G = null; R = null; clearUI(); playMusic('music_village');
  const s = el(`<div class="scr on"></div>`);
  const ctr = el(`<div class="counter" style="right:2%;top:1.2%"><img src="a/items1.webp"><span>${S.embers}</span></div>`);
  s.appendChild(ctr);
  s.appendChild(el(`<img src="a/logo0.webp" style="position:absolute;left:2%;top:0.5%;width:58%;filter:drop-shadow(0 6px 8px rgba(0,0,0,.7))">`));
  // building hotspots
  const g = homeGeom;
  const place = (key, r, label, lvl) => {
    const [x0, y0, x1, y1] = r;
    let L = (g.ox + x0 * g.s) / W * 100, T = (g.oy + y0 * g.s) / H * 100, Wd = (x1 - x0) * g.s / W * 100, Ht = (y1 - y0) * g.s / H * 100;
    const L2 = Math.max(0, Math.min(L, 100 - Wd)); L = L2;
    const b = el(`<div class="bld" style="left:${L}%;top:${T}%;width:${Wd}%;height:${Ht}%"><div class="badge">${lvl}</div><div class="bname">${label}</div></div>`);
    b.onclick = () => key === 'beacon' ? beaconPopup() : bldPopup(key);
    s.appendChild(b);
  };
  Object.keys(BLD).forEach(k => place(k, BLD[k].r, BLD[k].name, S.up[k] + '/' + MAXUP));
  place('beacon', BEACON.r, 'Beacon', S.beacon ? '★' : '?');
  const bottom = el(`<div style="position:absolute;bottom:3%;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:2cqw"></div>`);
  const d = el(`<div class="btn red">DESCEND</div>`); d.onclick = cryptSelect; bottom.appendChild(d);
  const dv = el(`<div class="btn dark ${S.cleared >= 1 ? '' : 'off'}">${S.cleared >= 1 ? 'DAILY VIGIL' + (S.daily.date === todayStr() ? ' · BEST ' + S.daily.best : '') : 'VIGIL: CLEAR CRYPT I'}</div>`);
  dv.onclick = () => { if (S.cleared >= 1) { clearUI(); newRun(0, true); } };
  bottom.appendChild(dv);
  s.appendChild(bottom);
  ui.appendChild(s);
}
function cryptSelect() {
  const s = el(`<div class="scr on" style="justify-content:center;background:rgba(0,0,0,.6)"><div class="popup"><div class="ttl">DESCEND</div><div class="close"></div><div class="body" style="justify-content:center;gap:4cqw">
    <div class="crypts"></div><div class="txt" id="cinfo"></div><div class="btn red" id="go" style="width:80%">ENTER</div></div></div></div>`);
  let sel = Math.min(S.cleared, 2);
  const box = s.querySelector('.crypts');
  const draw = () => {
    box.innerHTML = '';
    CRYPTS.forEach((c, i) => {
      const lock = i > S.cleared;
      const d = el(`<div class="crypt ${lock ? 'lock' : ''} ${i === sel ? 'sel' : ''}" style="background-image:url(a/${c.bg}.jpg)"><div class="cs">${lock ? 'LOCKED' : S.best[i] >= 8 ? '★ CLEARED' : 'BEST ' + S.best[i] + '/8'}</div><div class="cn">${ROMAN[i]}<br>${c.name}</div></div>`);
      d.onclick = () => { if (!lock) { sel = i; draw(); } };
      box.appendChild(d);
    });
    s.querySelector('#cinfo').innerHTML = `8 chambers. Chamber 8: <b style="color:#ffb560">${TYPES[CRYPTS[sel].boss].name}</b>.<br>A relic after every chamber.`;
  };
  draw();
  s.querySelector('#go').onclick = () => { clearUI(); newRun(sel, false); };
  s.querySelector('.close').onclick = () => s.remove();
  ui.appendChild(s);
}
function bldPopup(key) {
  const B = BLD[key], l = S.up[key], max = l >= MAXUP, cost = upCost(l);
  const step = typeof B.step === 'function' ? B.step(l) : B.step;
  const s = el(`<div class="scr on" style="justify-content:center;background:rgba(0,0,0,.55)"><div class="popup" style="width:84%"><div class="ttl">${B.name.toUpperCase()}</div><div class="close"></div><div class="body" style="justify-content:center;gap:3cqw">
    <div style="position:relative;width:30cqw;aspect-ratio:1;background:url(a/ui25.webp) center/100% 100%"><img src="a/items${B.ic}.webp" style="position:absolute;left:18%;top:18%;width:64%;height:64%;object-fit:contain"></div>
    <div class="badge" style="width:14cqw;font-size:5cqw">${l}</div>
    <div class="txt">Now: <b>${B.eff(l)}</b></div>
    <div class="txt" style="color:#ffcf8a">${max ? 'Fully restored' : 'Next: ' + step}</div>
    <div class="btn red ${max || S.embers < cost ? 'off' : ''}" id="buy" style="width:84%">${max ? 'MAX' : 'RESTORE · ' + cost}</div>
    <div class="txt" style="font-size:3.2cqw;opacity:.85">You have ${S.embers} embers</div></div></div></div>`);
  s.querySelector('#buy').onclick = () => { if (!max && S.embers >= cost) { S.embers -= cost; S.up[key]++; save(); sfx('bell', 0.6); goHome(); bldPopup(key); } };
  s.querySelector('.close').onclick = () => s.remove();
  ui.appendChild(s);
}
function beaconPopup() {
  const can = S.cleared >= 3 && !S.beacon && S.embers >= BEACON.cost;
  const s = el(`<div class="scr on" style="justify-content:center;background:rgba(0,0,0,.55)"><div class="popup" style="width:84%"><div class="ttl">THE BEACON</div><div class="close"></div><div class="body" style="justify-content:center;gap:3cqw">
    <img src="a/items3.webp" style="width:34cqw;filter:drop-shadow(0 8px 10px rgba(0,0,0,.8))">
    <div class="txt">${S.beacon ? 'The Beacon burns. The dead rest.' : 'Purify all 3 crypts, then pay ' + BEACON.cost + ' embers to light the Beacon and bring dawn back to the valley.'}</div>
    <div class="txt" style="color:#ffcf8a">Crypts purified: ${S.cleared} / 3</div>
    <div class="btn red ${can ? '' : 'off'}" id="lb" style="width:84%">${S.beacon ? 'LIT' : 'LIGHT · ' + BEACON.cost}</div></div></div></div>`);
  s.querySelector('#lb').onclick = () => { if (can) { S.embers -= BEACON.cost; S.beacon = true; save(); sfx('bell', 0.9); goHome(); } };
  s.querySelector('.close').onclick = () => s.remove();
  ui.appendChild(s);
}
function titleScreen() {
  screen = 'title'; clearUI();
  const s = el(`<div class="scr on" style="justify-content:center;gap:6cqw;background:rgba(0,0,0,.35)">
    <img src="a/logo0.webp" style="width:92%;filter:drop-shadow(0 10px 14px rgba(0,0,0,.8))">
    <div class="txt" style="font-size:4.2cqw">Drag the light. Burn the dead.<br>Your lantern oil is your life.</div>
    <div class="btn red" id="st">${S.tut ? 'ENTER' : 'BEGIN'}</div></div>`);
  s.querySelector('#st').onclick = () => { initAudio(); if (!S.tut) { clearUI(); newRun(0, false); } else goHome(); };
  ui.appendChild(s);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
  requestAnimationFrame(frame);
}
resize();
loadAll(() => { $('#load').remove(); titleScreen(); requestAnimationFrame(frame); });

// ---------- test hooks ----------
window.__tb = {
  get S() { return S; }, get R() { return R; }, get G() { return G; }, P, HERO,
  newRun, goHome, relicPick, takeRelic, RELICS, TYPES, render, update, resize,
  setScreen: s => screen = s,
  step(dt, bot) { if (bot) botMove(); update(dt); },
  simRun(crypt, ups, daily) {
    S = JSON.parse(JSON.stringify(DEF)); S.tut = true; Object.assign(S.up, ups || {}); Object.keys(TYPES).forEach(k => S.seen[k] = 1);
    newRun(crypt, daily); let steps = 0, retarget = 0;
    while (steps < 60 * 60 * 30) {
      if (screen === 'play') { retarget -= 1 / 60; if (retarget <= 0) { botMove(); P.tx += (Math.random() - 0.5) * 2 * (window.__noise || 40); P.ty += (Math.random() - 0.5) * 2 * (window.__noise || 40); retarget = window.__react || 0.45; } update(1 / 60); steps++; }
      else if (screen === 'pick') { const o = pickRelics(); takeRelic(o[0]); nextChamber(); }
      else break;
    }
    return { crypt, chamber: R.chamber, lost: R.lost || 0, kills: R.kills, oil: R.oil, embers: R.embers, win: R.chamber >= 8 && R.oil > 0, mins: +(steps / 3600).toFixed(1) };
  },
  reset() { S = JSON.parse(JSON.stringify(DEF)); save(); },
};
function botMove() {
  if (!G) return;
  let best = null, bs = -1e9;
  for (const g of G.ghosts) { if (g.dead || g.y < 90 || g.x < 15 || g.x > W - 15) continue; const d = Math.hypot(HERO.x - g.x, HERO.y - g.y); const sc = -d + g.max * 8; if (sc > bs) { bs = sc; best = g; } }
  if (!best) { P.tx = W / 2; P.ty = H * 0.42; }
  if (best) { P.down = true; P.tx = best.x; P.ty = best.y - best.T.h * 0.25; G.demo = false; G.ghosts.forEach(g => g.frozen = false); }
}
})();

import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/environments/RoomEnvironment.js';
import { R, levelFor, daily, createWorld, step, centroid, aliveBlue, stars, applyCal, calibrate, worldOf, botInput } from './sim.js';
import { CAL } from './cal.js';

const $ = id => document.getElementById(id);
const TEST = /[?&]test/.test(location.search);
const TILT_VIS = 0.13; // radians of visible tilt at full input

// ---------- save ----------
const DEF = { level: 1, coins: 0, up: { start: 0, reach: 0, grip: 0 }, pop: 0, tut: 0, daily: { day: -1, streak: 0, last: -2 } };
let save;
try { save = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem('crowdtide') || '{}')); } catch (e) { save = structuredClone(DEF); }
save.up = Object.assign({ start: 0, reach: 0, grip: 0 }, save.up); save.daily = Object.assign(structuredClone(DEF.daily), save.daily);
const persist = () => { try { localStorage.setItem('crowdtide', JSON.stringify(save)); } catch (e) {} };
window.claude?.hot?.snapshot?.(() => save);

const UPS = [
  { k: 'start', name: 'CROWD', ic: 'a/ui/ic_start.webp', desc: l => `start +${l * 2}` },
  { k: 'reach', name: 'MAGNET', ic: 'a/ui/ic_reach.webp', desc: l => `grab grey +${l * 15}%` },
  { k: 'grip', name: 'GRIP', ic: 'a/ui/ic_grip.webp', desc: l => `edge grip +${l}` },
];
const cost = l => Math.round(60 * Math.pow(1.55, l));
const MAXUP = 10;
const BUILD = [
  ['tent', 'TENT', 15], ['cottage', 'COTTAGE', 40], ['windmill', 'WINDMILL', 80], ['fountain', 'FOUNTAIN', 140], ['bakery', 'BAKERY', 220], ['park', 'PARK', 320],
  ['market', 'MARKET', 450], ['lighthouse', 'LIGHTHOUSE', 600], ['balloon', 'BALLOON DOCK', 800], ['tower', 'TOWER', 1050], ['townhall', 'TOWN HALL', 1350], ['statue', 'GOLD STATUE', 1700],
];
const built = () => BUILD.filter(b => save.pop >= b[2]).length;
const dayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

// ---------- renderer ----------
const cv = $('cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; }
const camera = new THREE.PerspectiveCamera(40, 9 / 16, 1, 140);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8e96c8, 0.85));
const sun = new THREE.DirectionalLight(0xfff6e8, 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 13, bottom: -13, near: 1, far: 70 });
sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
let camK = 1;
function resize() {
  const r = $('app').getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height; camK = Math.max(1, 0.5625 / camera.aspect);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- loading ----------
const mgr = new THREE.LoadingManager();
const tl = new THREE.TextureLoader(mgr), gl = new GLTFLoader();
const tex = (u, srgb = true) => { const t = tl.load(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
const T = { tile: tex('a/tile.jpg'), cliff: tex('a/cliff.jpg'), puff: tex('a/ui/puff.webp'), poof: tex('a/ui/poof.webp'), conf: tex('a/ui/confetti.webp') };
const MODELS = {};
mgr.itemStart('models');
(async () => {
  const r = await fetch('a/m/models.json'); const total = +r.headers.get('content-length') || 1450000; const rd = r.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; const p = Math.min(99, got / total * 100); $('lpct').textContent = `Loading ${Math.round(p)}%`; $('lbar').firstChild.style.width = p + '%'; }
  const data = JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
  await Promise.all(Object.entries(data).map(([n, b64]) => new Promise((ok, bad) => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); gl.parse(bin.buffer, '', g => { MODELS[n] = g.scene; ok(); }, bad); })));
  mgr.itemEnd('models');
})().catch(e => { $('lpct').textContent = 'Could not load models'; console.error(e); });

// model normalised to height h, feet at y=0, centred
function makeModel(name, h, opts = {}) {
  const m = MODELS[name].clone(true);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  let s = h / size.y, sx = s, sz = s, turn = 0;
  if (opts.w) { // fit width (gates/castle): the wide side becomes x
    if (size.z > size.x * 1.3) turn = Math.PI / 2;
    const wide = turn ? size.z : size.x; sx = opts.w / wide; s = opts.h ? opts.h / size.y : sx; sz = Math.min(sx, s);
    if (turn) { const t = sx; sx = sz; sz = t; }
  }
  m.scale.set(sx, s, sz); m.position.set(-c.x * sx, -box.min.y * s, -c.z * sz);
  let mesh = null;
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = o.material.clone(); o.material.roughness = 0.38; o.material.metalness = 0; o.material.envMapIntensity = 0.35; mesh = o; } });
  const inner = new THREE.Group(); inner.add(m); inner.rotation.y = turn;
  const g = new THREE.Group(), pivot = new THREE.Group(); pivot.add(inner); pivot.rotation.y = opts.rot || 0; g.add(pivot); g.userData.mesh = mesh; g.userData.pivot = pivot;
  return g;
}

// ---------- scene graph: tilt pivot -> island ----------
const tiltRoot = new THREE.Group(), island = new THREE.Group();
tiltRoot.add(island); scene.add(tiltRoot);
let W = null, LV = null, levelNo = 1, isDaily = false, objs = null, crowdMesh = null;
const BLUE = new THREE.Color(0x1f86ff), GREY = new THREE.Color(0xb4bcc8), RED = new THREE.Color(0xff2f24);

function buildCrowdMesh() {
  const src = makeModel('person', 0.7, { rot: 0 }); const mesh = src.userData.mesh;
  src.updateMatrixWorld(true);
  const g2 = mesh.geometry.clone(); g2.applyMatrix4(mesh.matrixWorld); // bake the model transform into the geometry
  const mat = mesh.material.clone(); mat.roughness = 0.3; mat.envMapIntensity = 0.5;
  crowdMesh = new THREE.InstancedMesh(g2, mat, 900);
  crowdMesh.castShadow = true; crowdMesh.receiveShadow = false; crowdMesh.frustumCulled = false; crowdMesh.count = 0;
  crowdMesh.setColorAt(0, BLUE); island.add(crowdMesh);
}

function clearIsland() { for (const c of [...island.children]) if (c !== crowdMesh) { island.remove(c); c.traverse?.(o => { if (o.geometry && o !== crowdMesh) o.geometry.dispose?.(); }); } }

function buildLevel(lv, world) {
  clearIsland();
  const tint = new THREE.Color(world.tint).multiply(new THREE.Color(0xdfe4ee));
  const topMat = (w, d, x0, z0) => { const t = T.tile.clone(); t.needsUpdate = true; t.repeat.set(w / 5.2, d / 5.2); t.offset.set(x0 / 5.2, -z0 / 5.2); return new THREE.MeshStandardMaterial({ map: t, color: tint, roughness: 0.62, envMapIntensity: 0.25 }); };
  const sideMat = len => { const t = T.cliff.clone(); t.needsUpdate = true; t.repeat.set(len / 4.6, 1); return new THREE.MeshStandardMaterial({ map: t, color: tint.clone().lerp(new THREE.Color(0xd8d4ff), 0.25), roughness: 0.8, envMapIntensity: 0.2 }); };
  const H = 2.6;
  for (const r of lv.rects) {
    const w = r[2] - r[0], d = r[3] - r[1];
    const geo = new THREE.BoxGeometry(w, H, d);
    const mx = sideMat(d), mz = sideMat(w), top = topMat(w, d, r[0], r[1]);
    const m = new THREE.Mesh(geo, [mx, mx, top, mz, mz, mz]);
    m.position.set((r[0] + r[2]) / 2, -H / 2, (r[1] + r[3]) / 2); m.receiveShadow = true; island.add(m);
    // rocky underside so it reads as a floating island
    const under = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 1.4, d * 0.85), [sideMat(d * 0.85), sideMat(d * 0.85), mz, mz, sideMat(w * 0.8), sideMat(w * 0.8)]);
    under.position.set(m.position.x, -H - 0.7, m.position.z); island.add(under);
  }
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf2c46e, roughness: 0.42, envMapIntensity: 0.4 });
  for (const wl of lv.walls) {
    const w = wl[2] - wl[0], d = wl[3] - wl[1];
    const m = new THREE.Mesh(new RoundedBoxGeometry(Math.max(w, 0.3), 0.5, Math.max(d, 0.3), 2, 0.1), wallMat);
    m.position.set((wl[0] + wl[2]) / 2, 0.25, (wl[1] + wl[3]) / 2); m.castShadow = m.receiveShadow = true; island.add(m);
  }
  objs = { gates: [], brutes: [], king: null, castle: null };
  for (const g of W.gates) {
    const grp = new THREE.Group(); grp.position.set(g.x, 0, g.z);
    const frame = makeModel('gate', 1.7, { w: g.w + 0.1, h: 1.7 });
    frame.scale.y = 1; grp.add(frame);
    const col = g.op === 'x' ? 0x2a8dff : g.op === '+' ? 0x2fc94a : 0xff3b30;
    if (g.op !== 'x') frame.traverse(o => { if (o.isMesh) { o.material.map = null; o.material.color.set(col); o.material.needsUpdate = true; } });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(g.w - 0.35, 1.45), new THREE.MeshPhysicalMaterial({ color: col, transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.y = 0.8; grp.add(glass);
    island.add(grp); objs.gates.push({ g, grp, glass });
  }
  for (const b of W.brutes) { const m = makeModel('brute', 1.35); m.position.set(b.x, 0, b.z); island.add(m); objs.brutes.push({ b, m }); }
  if (W.king) { const m = makeModel('king', 1.95); m.position.set(W.king.x, 0, W.king.z); island.add(m); objs.king = m;
    const sh = new THREE.Mesh(new THREE.SphereGeometry(2.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x9b6bff, transparent: true, opacity: 0.22, roughness: 0.1, envMapIntensity: 1.4, depthWrite: false }));
    sh.scale.set(1, 0.85, 0.85); sh.position.set(W.castle.x, 0, W.castle.z); island.add(sh); objs.shield = sh; }
  { const m = makeModel('castle', 2, { w: W.castle.hw * 2 + 0.2 }); m.position.set(W.castle.x, 0, W.castle.z); island.add(m); objs.castle = m; }
}

// ---------- labels (DOM, crisp at any pixel density) ----------
const labelsEl = $('labels'); const pool = new Map(); let usedL = new Set();
function label(key, cls, text, x, y, z, extra = '') {
  let el = pool.get(key); if (!el) { el = document.createElement('div'); labelsEl.appendChild(el); pool.set(key, el); }
  const c = cls + extra; if (el._c !== c) { el.className = c; el._c = c; }
  if (el._t !== text) { el.textContent = text; el._t = text; }
  _v.set(x, y, z); island.localToWorld(_v); _v.project(camera);
  const r = labelsEl.getBoundingClientRect();
  const sx = (_v.x * 0.5 + 0.5) * r.width, sy = (-_v.y * 0.5 + 0.5) * r.height;
  el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`; el.style.display = _v.z < 1 ? '' : 'none';
  usedL.add(key); return el;
}
const _v = new THREE.Vector3();
function endLabels() { for (const [k, el] of pool) if (!usedL.has(k)) el.style.display = 'none'; usedL = new Set(); }
// floating "+1 / -1" numbers
const flies = [];
function fly(text, x, z, red) { if (flies.length > 24) return; const el = document.createElement('div'); el.className = 'fly' + (red ? ' r' : ''); el.textContent = text; labelsEl.appendChild(el); flies.push({ el, x, z, t: 0 }); }

// ---------- FX sprites ----------
const fxs = [];
function puff(x, y, z, size = 0.6, tx = T.puff, life = 0.5, opts = {}) {
  if (fxs.length > 140) return;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  s.position.set(x, y, z); s.scale.setScalar(size * 0.4); island.add(s); fxs.push({ s, t: 0, life, size, vy: opts.vy ?? 0.8, grow: opts.grow ?? 1 });
}
function stepFx(dt) {
  for (let i = fxs.length - 1; i >= 0; i--) { const f = fxs[i]; f.t += dt; const k = f.t / f.life;
    f.s.position.y += f.vy * dt; f.s.scale.setScalar(f.size * (0.4 + 0.6 * Math.min(1, k * 3) * f.grow)); f.s.material.opacity = 1 - Math.max(0, (k - 0.5) * 2);
    if (k >= 1) { island.remove(f.s); f.s.material.dispose(); fxs.splice(i, 1); } }
  for (let i = flies.length - 1; i >= 0; i--) { const f = flies[i]; f.t += dt; _v.set(f.x, 0.9 + f.t * 1.6, f.z); island.localToWorld(_v); _v.project(camera); const r = labelsEl.getBoundingClientRect();
    f.el.style.transform = `translate(${((_v.x * 0.5 + 0.5) * r.width).toFixed(1)}px,${((-_v.y * 0.5 + 0.5) * r.height).toFixed(1)}px) translate(-50%,-100%) scale(${1 + f.t * 0.3})`; f.el.style.opacity = 1 - f.t / 0.8;
    if (f.t > 0.8) { f.el.remove(); flies.splice(i, 1); } }
}

// ---------- sound (tiny synth blips) ----------
let AC = null; const snd = (f, d = 0.08, type = 'sine', v = 0.05, slide = 0) => { try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, AC.currentTime + d); g.gain.value = v; g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d); } catch (e) {} };
let sndT = 0;
const buzz = ms => { try { navigator.vibrate?.(ms); } catch (e) {} };

// ---------- game flow ----------
let mode = 'home', intro = 0, camZ = 0, camX = 0, shake = 0, endT = 0, tutStage = 0, tipT = 0, demoT = 0, lastCent = null, paused = false;
const TIPS = {
  tilt: 'DRAG TO TILT THE ISLAND', grey: 'GREY PEOPLE JOIN YOUR CROWD', edge: 'NO WALL = PEOPLE FALL OFF!', red: '1 BLUE KNOCKS OUT 1 RED',
  big: 'BIG RED 5 NEEDS 5 BLUES', king: 'BEAT THE KING TO OPEN THE CASTLE', trap: 'RED GATES TAKE PEOPLE AWAY', march: 'THESE REDS WALK TOWARD YOU',
};
let tipQueue = [];
function showTip(text, t = 3.2) { const el = $('tip'); el.textContent = text; el.classList.add('on'); tipT = t; }
function bigText(text, t = 1) { const el = $('big'); el.textContent = text; el.classList.add('on'); clearTimeout(bigText.h); bigText.h = setTimeout(() => el.classList.remove('on'), t * 1000); }
const show = id => { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); };

function startLevel(n, dailyRun = false) {
  isDaily = dailyRun; levelNo = n;
  const world = dailyRun ? worldOf(1) : worldOf(n);
  let lv = dailyRun ? daily(dayNum()) : levelFor(n);
  const cal = dailyRun ? (startLevel.dcal ||= calibrate(lv, 0.7, 0.4, world.fric)) : (CAL[n] || calibrate(lv, 0.66, 0.4, world.fric));
  LV = applyCal(lv, cal);
  W = createWorld(LV, { start: save.up.start * 2 + built(), reach: save.up.reach, grip: save.up.grip, fric: world.fric });
  buildLevel(LV, world);
  $('sky').style.filter = world.sky || '';
  $('lvl').textContent = dailyRun ? 'DAILY TIDE' : `LEVEL ${n}`;
  $('hud').style.display = 'flex'; show(null); mode = 'play'; paused = false; endT = 0;
  for (const el of pool.values()) el.remove(); pool.clear();
  intro = TEST ? 0 : 2.3; camZ = LV.castle.z + 4; camX = 0;
  tipQueue = [];
  if (!dailyRun && (n - 1) % 10 === 0 && n > 1) tipQueue.push(`WORLD ${Math.floor((n - 1) / 10) + 1}: ${world.name}${world.note ? ' · ' + world.note : ''}`);
  for (const t of LV.tips || []) if (TIPS[t]) tipQueue.push(TIPS[t]);
  if (LV.king && !LV.tips.includes('king')) tipQueue.push(TIPS.king);
  tutStage = (n === 1 && !dailyRun && save.tut < 1) ? 1 : 0; demoT = 0;
  lastCent = centroid(W);
}

function toHome() {
  // the home screen shows the next level's island behind the menu
  const n = save.level, world = worldOf(n);
  LV = applyCal(levelFor(n), CAL[n]); W = createWorld(LV, { fric: world.fric }); buildLevel(LV, world); $('sky').style.filter = world.sky || '';
  for (const el of pool.values()) el.remove(); pool.clear(); intro = 0; camZ = LV.start.z - 3; camX = 0; tutStage = 0;
  mode = 'home'; $('hud').style.display = 'none'; show('home'); renderHome();
  $('hand').style.display = $('htxt').style.display = 'none';
}

function renderHome() {
  $('play').textContent = `LEVEL ${save.level}`; $('coins').textContent = save.coins;
  const d = dayNum(); $('dtxt').textContent = save.daily.day === d ? 'DONE ✓' : `DAILY${save.daily.streak ? ' 🔥' + save.daily.streak : ''}`;
  $('ups').innerHTML = UPS.map(u => { const l = save.up[u.k], c = cost(l), mx = l >= MAXUP;
    return `<button class="card" data-k="${u.k}"><b>${u.name} ${l}</b><div class="ic" style="background-image:url(${u.ic})"></div><small>${u.desc(l)}</small><div class="cost${mx || save.coins < c ? ' no' : ''}">${mx ? 'MAX' : `<i></i>${c}`}</div></button>`; }).join('');
}
$('ups').addEventListener('click', e => { const b = e.target.closest('.card'); if (!b) return; const k = b.dataset.k, l = save.up[k], c = cost(l);
  if (l >= MAXUP || save.coins < c) { snd(180, 0.12, 'square', 0.03); return; } save.coins -= c; save.up[k]++; persist(); snd(660, 0.1, 'triangle', 0.06, 1.5); renderHome(); });
$('play').onclick = () => startLevel(save.level);
$('bdaily').onclick = () => { if (save.daily.day === dayNum()) { snd(180, 0.12, 'square', 0.03); return; } startLevel(14, true); };
$('bvill').onclick = () => { renderVillage(); show('vill'); };
$('vback').onclick = toHome;
$('pause').onclick = () => { if (mode !== 'play') return; paused = true; show('paused'); };
$('resume').onclick = () => { paused = false; show(null); };
$('quit').onclick = () => { paused = false; toHome(); };
$('retry').onclick = () => startLevel(levelNo, isDaily);
$('next').onclick = () => { if (isDaily) toHome(); else startLevel(save.level); };
$('wx2').onclick = () => { if ($('wx2').disabled) return; save.coins += lastGain; persist(); $('wgain').textContent = lastGain * 2; $('coins').textContent = save.coins; $('wx2').disabled = true; $('wx2').style.visibility = 'hidden'; snd(880, 0.15, 'triangle', 0.06, 1.4); };
$('revive').onclick = () => { if (!W || $('revive').disabled) return; const c = lastCent || { x: LV.start.x, z: LV.start.z };
  let x = c.x, z = c.z; if (!onIsland(x, z)) { x = LV.path[0] ? LV.start.x : 0; z = LV.start.z; }
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.33 * Math.sqrt(i); W.blue.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, px: x, pz: z, vx: 0, vz: 0, y: 0, vy: 0, mask: 0, fall: false, dead: false, ph: i, spawn: 0.3 }); }
  W.state = 'play'; W.t = Math.min(W.t, 100); mode = 'play'; show(null); $('revive').disabled = true; $('revive').style.display = 'none'; };
const onIsland = (x, z) => LV.rects.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);

function renderVillage() {
  const n = built(); $('vpop').lastChild.textContent = save.pop;
  $('vgrid').innerHTML = BUILD.map((b, i) => `<div class="vb ${i < n ? '' : i === n ? 'next' : 'lock'}"><i style="background-image:url(a/v/${b[0]}.webp)"></i><span>${i < n ? b[1] : i === n ? `${b[2]} 👤` : ''}</span></div>`).join('');
  const nx = BUILD[n], pv = n ? BUILD[n - 1][2] : 0;
  $('vbar').firstChild.style.width = nx ? `${Math.min(100, (save.pop - pv) / (nx[2] - pv) * 100)}%` : '100%';
  $('vbar').lastChild.textContent = nx ? `${save.pop} / ${nx[2]} → ${nx[1]}` : 'VILLAGE COMPLETE!';
}

let lastGain = 0;
function finish(won) {
  mode = 'end'; tutStage = 0;
  $('hand').style.display = $('htxt').style.display = $('stick').style.display = $('knob').style.display = 'none';
  if (won) {
    const st = stars(W), left = aliveBlue(W), before = built();
    const mult = (1 + built() * 0.05) * (isDaily ? 3 : 1);
    lastGain = Math.round((20 + levelNo * 4 + left + st * 10) * mult);
    save.coins += lastGain; save.pop += left;
    if (isDaily) { const d = dayNum(); save.daily.streak = save.daily.last === d - 1 ? save.daily.streak + 1 : 1; save.daily.last = d; save.daily.day = d; }
    else save.level = Math.max(save.level, levelNo + 1);
    if (levelNo === 1) save.tut = 1;
    persist();
    document.querySelectorAll('#win .stars i').forEach((s, i) => s.classList.toggle('on', i < st));
    $('wsaved').textContent = `+${left} to your sky village`;
    $('wgain').textContent = lastGain; $('wx2').disabled = false; $('wx2').style.visibility = '';
    const after = built(), nb = $('wnew');
    if (after > before) { const b = BUILD[after - 1]; nb.style.display = 'flex'; nb.firstChild.style.backgroundImage = `url(a/v/${b[0]}.webp)`; nb.lastChild.textContent = `NEW: ${b[1]}! (+1 crowd)`; } else nb.style.display = 'none';
    $('next').textContent = isDaily ? 'HOME' : 'NEXT';
    $('coins').textContent = save.coins;
    setTimeout(() => show('win'), TEST ? 0 : 1300);
  } else {
    $('lwhy').textContent = W.fallen > W.killed * 0.5 ? `${W.fallen} people slid off the edge. Tilt gently where there are no walls.` : 'Go through gates that multiply before you fight. Bigger number wins.';
    $('revive').disabled = false; $('revive').style.display = '';
    setTimeout(() => show('lose'), TEST ? 0 : 700);
  }
}

// ---------- input: drag = tilt ----------
let drag = null;
const MAXD = 80;
cv.addEventListener('pointerdown', e => { if (mode !== 'play' || paused || intro > 0) return; drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId);
  if (tutStage === 1) { tutStage = 2; $('hand').style.display = $('htxt').style.display = 'none'; } });
cv.addEventListener('pointermove', e => { if (!drag) return; drag.x = e.clientX; drag.y = e.clientY; });
const endDrag = () => { if (!drag) return; drag = null; if (tutStage === 2 && W && W.t > 0.5) { tutStage = 3; showTip('LET GO = ISLAND FLATTENS, CROWD STOPS', 2.6); } };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
function readInput() {
  if (!drag) return { x: 0, z: 0 };
  let dx = drag.x - drag.x0, dy = drag.y - drag.y0; const d = Math.hypot(dx, dy);
  if (d > MAXD) { drag.x0 = drag.x - dx / d * MAXD; drag.y0 = drag.y - dy / d * MAXD; dx = dx / d * MAXD; dy = dy / d * MAXD; } // the stick follows the finger
  const m = Math.min(1, d / MAXD); return d < 4 ? { x: 0, z: 0 } : { x: dx / Math.max(d, 1) * m, z: dy / Math.max(d, 1) * m };
}
function drawStick(inp) {
  const st = $('stick'), kb = $('knob');
  if (!drag) { st.style.display = kb.style.display = 'none'; return; }
  const r = $('app').getBoundingClientRect(), x0 = drag.x0 - r.left, y0 = drag.y0 - r.top, m = Math.hypot(inp.x, inp.z);
  kb.style.display = 'block'; kb.style.transform = `translate(${x0 - 13}px,${y0 - 13}px)`;
  if (m < 0.05) { st.style.display = 'none'; return; }
  st.style.display = 'block'; const a = Math.atan2(inp.z, inp.x);
  st.style.transform = `translate(${x0 - 11}px,${y0 - 23}px) rotate(${a}rad) scale(${0.7 + m * 0.6})`;
}

// ---------- main loop ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'play' && !paused) tick(dt); else if (mode === 'end') { acc = 0; if (W) { step(W, dt); handleFx(); } }
  render(dt);
  if (!TEST) requestAnimationFrame(frame);
}
function tick(dt) {
  if (intro > 0) { intro -= dt; if (intro <= 0) { if (tipQueue.length) { showTip(tipQueue.shift()); } } W.input = { x: 0, z: 0 }; return; }
  if (tipT > 0) { tipT -= dt; if (tipT <= 0) { $('tip').classList.remove('on'); if (tipQueue.length) setTimeout(() => { if (mode === 'play') showTip(tipQueue.shift()); }, 350); } }
  const inp = window.__bot ? botInput(W, window.__bot) : readInput(); W.input = inp; drawStick(inp);
  acc += dt; let n = 0; while (acc >= 1 / 60 && n < 4) { step(W, 1 / 60); acc -= 1 / 60; n++; handleFx(); }
  const c = centroid(W); if (c) lastCent = c;
  if (W.state !== 'play') finish(W.state === 'won');
}
function handleFx() {
  for (const f of W.fx) {
    if (f.type === 'clash') { puff(f.x, 0.35, f.z, 0.55, T.poof, 0.4); if (sndT <= 0) { snd(320 + Math.random() * 80, 0.06, 'square', 0.025); sndT = 0.04; } }
    else if (f.type === 'join') { fly('+1', f.x, f.z); snd(740, 0.07, 'triangle', 0.04, 1.3); }
    else if (f.type === 'poof') puff(f.x, 0.3, f.z, 0.5, T.poof, 0.4);
    else if (f.type === 'gatepop') { puff(f.x, 0.8, f.z, 1.6, T.puff, 0.6); bigText(f.op === '-' ? `-${f.v}` : `+${f.v}`, 0.8); snd(f.op === '-' ? 200 : 600, 0.2, 'triangle', 0.07, f.op === '-' ? 0.5 : 1.8); buzz(20); }
    else if (f.type === 'castlehit') { if (sndT <= 0) { snd(150, 0.08, 'square', 0.03); sndT = 0.05; } shake = Math.max(shake, 0.06); }
    else if (f.type === 'bigpop') { puff(f.x, 0.8, f.z, f.king ? 2.6 : 1.8, T.puff, 0.7); bigText(f.king ? 'KING DOWN!' : 'BOOM!', 1); snd(120, 0.35, 'sawtooth', 0.06, 0.4); shake = 0.25; buzz(40); }
    else if (f.type === 'fall') { if (sndT <= 0) { snd(500, 0.25, 'sine', 0.03, 0.4); sndT = 0.08; } }
    else if (f.type === 'win') { for (let i = 0; i < 10; i++) puff(f.x + (Math.random() - 0.5) * 3, 0.8 + Math.random(), f.z + (Math.random() - 0.5) * 2, 1.4, i % 3 ? T.puff : T.conf, 0.9, { vy: 1.5 }); bigText('CASTLE DOWN!', 1.3); snd(523, 0.15, 'triangle', 0.07); setTimeout(() => snd(784, 0.3, 'triangle', 0.07), 140); shake = 0.4; buzz(60); }
  }
  W.fx.length = 0;
}

function render(dt) {
  if (sndT > 0) sndT -= dt;
  if (!W) { renderer.render(scene, camera); return; }
  if (mode === 'home') W.t += dt;
  const c = centroid(W) || lastCent || { x: LV.start.x, z: LV.start.z };
  // camera: intro glides from the castle to the crowd
  let tz = c.z, tx = c.x * 0.3;
  if (intro > 0) { const k = Math.min(1, Math.max(0, (2.3 - intro - 0.8) / 1.3)); const e = k * k * (3 - 2 * k); tz = THREE.MathUtils.lerp(LV.castle.z + 3.5, c.z, e); camZ = tz; camX = 0; }
  else if (mode === 'home') { camZ = LV.start.z - 3 + Math.sin(W.t * 0.3) * 1.5; }
  else { camZ += (tz - camZ) * (1 - Math.exp(-dt * 3)); camX += (tx - camX) * (1 - Math.exp(-dt * 2)); }
  shake = Math.max(0, shake - dt);
  const sx = (Math.random() - 0.5) * shake * 0.6, sz = (Math.random() - 0.5) * shake * 0.6;
  camera.position.set(camX + sx, 11.4 * camK, camZ + 8.4 * camK + sz); camera.lookAt(camX, 0, camZ - 3.1);
  sun.position.set(camX - 5, 22, camZ + 8); sun.target.position.set(camX, 0, camZ - 2); sun.target.updateMatrixWorld();
  // island tilt around the crowd
  let vtx = W.tilt.x, vtz = W.tilt.z;
  if (tutStage === 1 && intro <= 0) { demoT += dt; const p = (demoT % 2.2) / 2.2, k = p < 0.15 ? 0 : p < 0.45 ? (p - 0.15) / 0.3 : p < 0.8 ? 1 : 0; vtz = -k * 0.8; tutHand(p, c); }
  tiltRoot.position.set(c.x, 0, c.z); island.position.set(-c.x, 0, -c.z);
  tiltRoot.rotation.set(vtz * TILT_VIS, 0, -vtx * TILT_VIS);
  // gates / brutes / king / castle
  for (const o of objs.gates) { o.grp.visible = o.g.alive; const p = o.g.pulse > 0 ? 1 + o.g.pulse * 0.4 : 1; o.grp.scale.set(p, 1, 1); o.glass.material.opacity = 0.34 + (o.g.pulse > 0 ? 0.3 : 0); }
  for (const o of objs.brutes) { o.m.visible = o.b.alive; const h = o.b.hit > 0 ? 1 + o.b.hit * 1.2 : 1; o.m.scale.set(h, 2 - h, h); faceTo(o.m, c, o.b.x, o.b.z); }
  if (objs.king) { const K = W.king; objs.king.visible = K.alive; objs.king.position.set(K.x, 0, K.z); const h = K.hit > 0 ? 1 + K.hit : 1; objs.king.scale.set(h, 2 - h, h); faceTo(objs.king, c, K.x, K.z); objs.shield.visible = K.alive; objs.shield.material.opacity = 0.16 + Math.sin(W.t * 4) * 0.05; }
  { const C = W.castle, h = C.hit > 0 ? 1 + C.hit * 0.5 : 1; objs.castle.scale.set(h, W.state === 'won' ? Math.max(0.05, objs.castle.scale.y - dt * 1.6) : 2 - h, h); }
  syncCrowd(dt, c);
  // labels
  if (mode === 'home') { endLabels(); renderer.render(scene, camera); return; }
  const n = aliveBlue(W);
  if (n > 0) label('crowd', 'bd b', String(n), c.x, 1.25, c.z);
  W.squads.forEach((s, i) => { if (s.alive <= 0) return; let x = 0, z = 0, k = 0; for (const r of W.red) if (r.alive && r.sq === i) { x += r.x; z += r.z; k++; } if (k) label('sq' + i, 'bd', String(s.alive), x / k, 0.95, z / k, n >= s.alive ? ' ok' : ''); });
  W.brutes.forEach((b, i) => { if (b.alive) label('br' + i, 'bd big', String(b.hp), b.x, 1.8, b.z); });
  if (W.king && W.king.alive) label('king', 'bd king', '👑 ' + W.king.hp, W.king.x, 2.45, W.king.z);
  if (W.castle.hp > 0) label('castle', 'bd castle', (W.king && W.king.alive ? '🔒 ' : '') + W.castle.hp, W.castle.x, 2.35, W.castle.z, W.king && W.king.alive ? ' shield' : '');
  for (const o of objs.gates) if (o.g.alive) label('g' + o.g.id, 'gl' + (o.g.op === '+' ? ' g' : o.g.op === '-' ? ' r' : ''), o.g.op === 'x' ? 'x' + o.g.v : o.g.op === '+' ? '+' + o.g.v : '-' + o.g.v, o.g.x, 0.95, o.g.z);
  if (intro > 0.2) label('goal', 'pill tag bob', 'SMASH IT!', W.castle.x, 3.4, W.castle.z);
  endLabels();
  stepFx(dt);
  renderer.render(scene, camera);
}
function faceTo(m, c, x, z) { if (!c) return; m.userData.pivot.rotation.y = Math.atan2(c.x - x, c.z - z); }

function syncCrowd(dt, c) {
  let i = 0; const t = W.t;
  const put = (x, y, z, ry, sc, col, lean = 0, roll = 0) => { _e.set(lean, ry, roll); _q.setFromEuler(_e); _p.set(x, y, z); _s.setScalar(sc); _m4.compose(_p, _q, _s); crowdMesh.setMatrixAt(i, _m4); crowdMesh.setColorAt(i, col); i++; };
  for (const b of W.blue) { if (b.dead || i >= 880) continue; const sp = Math.hypot(b.vx, b.vz);
    const ry = sp > 0.3 ? Math.atan2(b.vx, b.vz) : (b.ry ?? 0); b.ry = ry;
    const bob = Math.abs(Math.sin(t * 13 + b.ph)) * Math.min(1, sp / 2) * 0.07;
    const sc = b.spawn > 0 ? 1 - b.spawn * 2 : 1;
    if (b.fall) put(b.x, b.y, b.z, ry + t * 3, 1, BLUE, t * 6 + b.ph, 0.5);
    else put(b.x, bob, b.z, ry, Math.max(0.3, sc), BLUE, Math.min(0.35, sp * 0.06)); }
  for (const g of W.grey) if (g.alive) put(g.x, Math.abs(Math.sin(t * 3 + g.a)) * 0.08, g.z, Math.sin(t * 1.5 + g.a) * 0.8 + Math.PI, 1, GREY);
  for (const r of W.red) if (r.alive) put(r.x, 0, r.z, c ? Math.atan2(c.x - r.x, c.z - r.z) : 0, 1, RED, 0, Math.sin(t * 6 + r.ph) * 0.06);
  crowdMesh.count = i; crowdMesh.instanceMatrix.needsUpdate = true; if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
}

function tutHand(p, c) {
  const hand = $('hand'), txt = $('htxt'); hand.style.display = txt.style.display = 'block';
  _v.set(c.x, 0, c.z + 2.6); island.localToWorld(_v); _v.project(camera); const r = $('app').getBoundingClientRect();
  const x = (_v.x * 0.5 + 0.5) * r.width, y = Math.min(r.height - 90, (-_v.y * 0.5 + 0.5) * r.height);
  const k = p < 0.15 ? 0 : p < 0.45 ? (p - 0.15) / 0.3 : p < 0.8 ? 1 : 1, up = k * 80, press = p > 0.1 && p < 0.8;
  hand.style.transform = `translate(${x - 18}px,${y - up}px) scale(${press ? 0.88 : 1})`; hand.style.opacity = p > 0.85 ? 0.4 : 1;
  txt.style.top = (y + 60) + 'px';
}

// ---------- boot ----------
mgr.onLoad = () => {
  buildCrowdMesh(); resize(); $('load').style.display = 'none';
  if (TEST) { window.__ct = { startLevel, step: (dt = 1 / 60) => frame(last + dt * 1000), W: () => W, save, tick, render, frame }; startLevel(+(new URLSearchParams(location.search).get('lv') || 1)); return; }
  toHome(); requestAnimationFrame(frame);
};
resize();
